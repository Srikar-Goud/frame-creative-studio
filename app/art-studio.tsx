"use client";
import "./art.css";
import { useState, useEffect, useRef, useMemo, type PointerEvent } from "react";
import {
  Pencil,
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Trash2,
  RotateCw,
  Undo2,
  Redo2,
  Download,
  MoveDiagonal2,
} from "lucide-react";
import type { Project } from "./workspace";
import {
  designFor,
  formats,
  fonts,
  styles,
  initialEffects,
  layer,
  model,
  canCaption,
  projectPrompt,
  transform,
  clamp,
  type Design,
  type Layer,
} from "./art-model";
import { Surface, sourceFor } from "./artwork";
import { saveAsset } from "./art-render";
import { fileStem } from "./ux";
import { ArtTools } from "./art-tools";
import { Grow } from "./controls";

function Range({
  name,
  value,
  set,
  min = 0,
  max = 100,
  step = 1,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label>
      {name}
      <span>{value}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function Color({
  name,
  value,
  set,
}: {
  name: string;
  value: string;
  set: (v: string) => void;
}) {
  return (
    <label>
      {name}
      <input type="color" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );
}
export function ArtStudio({
  p,
  edit,
  travel,
  toast,
}: {
  p: Project;
  edit: (patch: Partial<Project>, group?: string) => void;
  travel: (redo: boolean) => void;
  toast: (s: string) => void;
}) {
  const design = useMemo(() => designFor(p), [p.design, p.artwork]);
  const latest = useRef(design);
  latest.current = design;
  const [selected, select] = useState("");
  const [width, height] = formats[design.format];
  const active = design.layers.find((l) => l.id === selected);
  const [zoom, scale] = useState(1),
    [safe, guide] = useState(false),
    [snap, magnet] = useState(true);
  const [drag, move] = useState<Layer | null>(null);
  const [canvas, ready] = useState<HTMLCanvasElement | null>(null);
  const [type, output] = useState("png");
  const [provider, status] = useState<boolean | null>(null),
    [loading, busy] = useState(false),
    [error, fail] = useState("");
  const stage = useRef<HTMLDivElement>(null),
    text = useRef<HTMLTextAreaElement>(null),
    properties = useRef<HTMLDetailsElement>(null);
  const alive = useRef(true);
  const prompt = design.prompt ?? projectPrompt(p);
  useEffect(() => {
    alive.current = true;
    fetch("/api/artwork")
      .then((r) => r.json())
      .then((d) => status(d.enabled === true))
      .catch(() => status(false));
    return () => {
      alive.current = false;
    };
  }, []);
  function save(patch: Partial<Design>, group?: string) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    edit({ design: next }, group);
  }
  function patch(l: Layer, values: Partial<Layer>, group?: string) {
    save(
      {
        layers: latest.current.layers.map((item) =>
          item.id === l.id ? { ...item, ...values } : item,
        ),
      },
      group,
    );
  }
  function add(l: Layer) {
    if (latest.current.layers.length >= 32) {
      toast("Limit of 32 layers reached.");
      return;
    }
    save({ layers: [...latest.current.layers, l] });
    select(l.id);
    requestAnimationFrame(() => stage.current?.focus({ preventScroll: true }));
  }
  function duplicate(l: Layer) {
    add({
      ...l,
      id: crypto.randomUUID(),
      name: (l.name + " copy").slice(0, 80),
      x: clamp(l.x + 0.03),
      y: clamp(l.y + 0.03),
      locked: false,
    });
  }
  function remove(l: Layer) {
    if (l.locked) return;
    save({ layers: design.layers.filter((item) => item.id !== l.id) });
    if (l.id === selected) {
      select("");
      stage.current?.focus({ preventScroll: true });
    }
  }
  function reorder(index: number, by: number) {
    const layers = [...design.layers];
    layers.splice(index + by, 0, ...layers.splice(index, 1));
    save({ layers });
  }
  function focusText() {
    properties.current!.open = true;
    requestAnimationFrame(() => {
      text.current?.focus();
      text.current?.select();
    });
  }
  function addText() {
    const item = layer("text", crypto.randomUUID());
    add({
      ...item,
      name: "Title",
      text: p.kit.titles[p.selected],
    });
    if (latest.current.layers.some((l) => l.id === item.id)) focusText();
  }
  function place(id: string, aspect: number, overlay: boolean, name: string) {
    if (overlay) {
      const ratio = (aspect * height) / width;
      add({
        ...layer("image", crypto.randomUUID()),
        name,
        asset: id,
        w: clamp(0.5 * ratio, 0.04, 0.65),
        h: clamp(0.65 / ratio, 0.04, 0.5),
      });
    } else {
      save({ asset: id });
      select("");
    }
  }
  async function generate() {
    if (
      loading ||
      !provider ||
      !confirm(
        "Generate one image with " +
          model +
          "? Google charges about $0.067 for 1K image output plus tokens. Retrying can incur another charge.",
      )
    )
      return;
    fail("");
    busy(true);
    try {
      const response = await fetch("/api/artwork", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt,
          style: design.style,
          format: design.format,
          confirmPaid: true,
        }),
      });
      if (!response.ok) throw Error((await response.json()).message);
      const asset = await saveAsset(await response.blob());
      if (alive.current) save({ asset: asset.id });
      if (alive.current) toast("Background generated with " + model);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      busy(false);
    }
  }
  const gesture = useRef<{
    layer: Layer;
    mode: string;
    x: number;
    y: number;
    pointer: number;
  } | null>(null);
  function begin(e: PointerEvent<HTMLDivElement>, l: Layer) {
    if (!e.isPrimary || l.locked || e.button !== 0) return;
    select(l.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      layer: l,
      mode:
        (e.target as HTMLElement).closest<HTMLElement>("[data-handle]")?.dataset
          .handle || "move",
      x: e.clientX,
      y: e.clientY,
      pointer: e.pointerId,
    };
  }
  function update(e: PointerEvent) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const rect = stage.current!.getBoundingClientRect(),
      factor = width / rect.width;
    const dx =
      e.clientX -
      (g.mode === "rotate" ? rect.left + rect.width * g.layer.x : g.x);
    const dy =
      e.clientY -
      (g.mode === "rotate" ? rect.top + rect.height * g.layer.y : g.y);
    move(
      transform(
        g.layer,
        g.mode,
        dx * factor,
        dy * factor,
        width,
        height,
        snap && !e.altKey ? 6 * factor : 0,
      ),
    );
  }
  function finish() {
    if (drag) patch(drag, drag);
    gesture.current = null;
    move(null);
  }
  function cancel() {
    gesture.current = null;
    move(null);
  }
  const view = useMemo(
    () =>
      drag
        ? {
            ...design,
            layers: design.layers.map((l) => (l.id === drag.id ? drag : l)),
          }
        : design,
    [design, drag],
  );
  const l = active;
  const index = l ? design.layers.indexOf(l) : -1;
  function style(values: Partial<Layer>) {
    if (l && !l.locked) patch(l, values, l.id + Object.keys(values)[0]);
  }
  const adjustments = [
    ["brightness", "Brightness", 200],
    ["contrast", "Contrast", 200],
    ["saturation", "Saturation", 200],
    ["soften", "Blur", 30],
    ["vignette", "Vignette", 1],
    ["fade", "Gradient", 1],
  ] as const;
  return (
    <div
      className="art-studio"
      onKeyDown={(e) => {
        if (
          e.key === "Escape" &&
          !(e.target as HTMLElement).closest("dialog:modal")
        ) {
          cancel();
          select("");
          stage.current?.focus({ preventScroll: true });
          return;
        }
        if (
          !l ||
          l.locked ||
          (e.target as HTMLElement).closest(
            "input,textarea,select,[contenteditable],dialog:modal",
          )
        )
          return;
        const step = e.shiftKey ? 10 : 1;
        if (e.key === "Delete" || e.key === "Backspace") remove(l);
        else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d")
          duplicate(l);
        else if (e.key.startsWith("Arrow"))
          style({
            x: clamp(
              l.x +
                (e.key === "ArrowLeft"
                  ? -step
                  : e.key === "ArrowRight"
                    ? step
                    : 0) /
                  width,
            ),
            y: clamp(
              l.y +
                (e.key === "ArrowUp"
                  ? -step
                  : e.key === "ArrowDown"
                    ? step
                    : 0) /
                  height,
            ),
          });
        else return;
        e.preventDefault();
      }}
    >
      <div className="art-bar">
        <select
          aria-label="Canvas format"
          value={design.format}
          onChange={(e) => save({ format: e.target.value as Design["format"] })}
        >
          {Object.entries(formats).map(([name, [w, h]]) => (
            <option key={name} value={name}>
              {name} · {w} × {h}
            </option>
          ))}
        </select>
        <button title="Undo artwork change" onClick={() => travel(false)}>
          <Undo2 />
        </button>
        <button title="Redo artwork change" onClick={() => travel(true)}>
          <Redo2 />
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => scale(Math.max(0.5, zoom - 0.25))}
        >
          −
        </button>
        <button onClick={() => scale(1)}>Fit · {zoom * 100}%</button>
        <button
          aria-label="Zoom in"
          onClick={() => scale(Math.min(3, zoom + 0.25))}
        >
          +
        </button>
        <button aria-pressed={snap} onClick={() => magnet(!snap)}>
          Snap
        </button>
        <button aria-pressed={safe} onClick={() => guide(!safe)}>
          Safe zone
        </button>
        <button
          onClick={() => {
            if (confirm("Reset canvas and layers? You can undo this change.")) {
              edit({ design: undefined });
              select("");
              scale(1);
            }
          }}
        >
          Reset
        </button>
        <select
          aria-label="Image format"
          value={type}
          onChange={(e) => output(e.target.value)}
        >
          <option value="png">PNG</option>
          <option value="jpeg">JPEG</option>
        </select>
        <button
          disabled={!canvas || !!drag}
          className="btn primary"
          onClick={() => {
            if (!canvas) return;
            const a = document.createElement("a");
            a.download = fileStem(p.brief.name) + "-artwork." + type;
            a.href = canvas.toDataURL("image/" + type, 0.95);
            a.click();
          }}
        >
          <Download />
          Export image
        </button>
      </div>
      <ArtTools
        p={p}
        design={design}
        active={active}
        add={add}
        apply={(item) => patch(item, item)}
        create={addText}
        place={place}
      >
        <label>
          Visual style
          <select
            value={design.style}
            onChange={(e) => save({ style: e.target.value as Design["style"] })}
          >
            {styles.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Image prompt
          <Grow
            maxLength={3500}
            value={prompt}
            onChange={(e) => save({ prompt: e.target.value }, "image-prompt")}
          />
        </label>
        <button className="link" onClick={() => save({ prompt: undefined })}>
          Use project brief
        </button>
        <p className="status">
          {provider === null
            ? "Checking availability…"
            : provider
              ? model + " · Paid · About $0.067 per 1K image plus tokens"
              : "AI unavailable for this account. Generation requires paid access."}
        </p>
        <button
          className="btn primary"
          disabled={!provider || loading || prompt.trim().length < 3}
          onClick={generate}
        >
          {loading
            ? "Generating…"
            : error
              ? "Retry generation"
              : "Generate new artwork"}
        </button>
        {loading && <progress aria-label="Generating background" />}
        {error && <p role="alert">{error}</p>}
      </ArtTools>
      <div className="art-center">
        <div className="context-slot">
          {l ? (
            <div
              className="art-context"
              role="group"
              aria-label="Selection tools"
              key={l.id}
            >
              {(l.kind === "text" || canCaption(l)) && (
                <button
                  title={
                    l.kind === "text" || l.caption
                      ? "Edit text"
                      : "Add text inside"
                  }
                  disabled={l.locked}
                  onClick={focusText}
                >
                  <Pencil />
                </button>
              )}
              <button title="Duplicate layer" onClick={() => duplicate(l)}>
                <Copy />
              </button>
              <button
                title={l.locked ? "Unlock layer" : "Lock layer"}
                onClick={() => patch(l, { locked: !l.locked })}
              >
                {l.locked ? <Lock /> : <LockOpen />}
              </button>
              <button
                title="Bring forward"
                disabled={l.locked || index === design.layers.length - 1}
                onClick={() => reorder(index, 1)}
              >
                <ArrowUp />
              </button>
              <button
                title="Send backward"
                disabled={l.locked || !index}
                onClick={() => reorder(index, -1)}
              >
                <ArrowDown />
              </button>
              <button
                title="Delete layer"
                disabled={l.locked}
                onClick={() => remove(l)}
              >
                <Trash2 />
              </button>
            </div>
          ) : (
            <span>Select a layer to edit</span>
          )}
        </div>
        <div className="art-scroll">
          <div className="art-zoom" style={{ width: zoom * 100 + "%" }}>
            <div
              className="art-board"
              ref={stage}
              tabIndex={0}
              aria-label="Artwork canvas"
              style={{
                aspectRatio: width + "/" + height,
                maxWidth:
                  Math.min(2000, Math.round((640 * width) / height)) * zoom,
              }}
              onPointerDown={() => select("")}
            >
              <Surface design={view} source={sourceFor(p)} onReady={ready} />
              {safe && <i className="art-safe" />}
              {drag &&
                snap &&
                [0, 0.5, 1].map((n) => (
                  <span key={n}>
                    {[drag.x, drag.x - drag.w / 2, drag.x + drag.w / 2].some(
                      (v) => Math.abs(v - n) < 0.001,
                    ) && (
                      <i className="guide-v" style={{ left: n * 100 + "%" }} />
                    )}
                    {[drag.y, drag.y - drag.h / 2, drag.y + drag.h / 2].some(
                      (v) => Math.abs(v - n) < 0.001,
                    ) && (
                      <i className="guide-h" style={{ top: n * 100 + "%" }} />
                    )}
                  </span>
                ))}
              {view.layers
                .filter((item) => !item.hidden && !item.locked)
                .map((item) => (
                  <div
                    key={item.id}
                    className={
                      "art-hit " + (item.id === selected ? "chosen" : "")
                    }
                    role="button"
                    aria-label={"Select " + item.name}
                    tabIndex={0}
                    style={{
                      left: item.x * 100 + "%",
                      top: item.y * 100 + "%",
                      width: item.w * 100 + "%",
                      height: item.h * 100 + "%",
                      transform:
                        "translate(-50%,-50%) rotate(" + item.angle + "deg)",
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.focus({ preventScroll: true });
                      begin(e, item);
                    }}
                    onPointerMove={update}
                    onPointerUp={finish}
                    onPointerCancel={cancel}
                    onDoubleClick={() => {
                      if (item.kind === "text" || canCaption(item)) focusText();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        select(item.id);
                        if (item.kind === "text" || canCaption(item))
                          focusText();
                      }
                    }}
                  >
                    {item.id === selected && (
                      <>
                        <span data-handle="resize" title="Resize">
                          <MoveDiagonal2 />
                        </span>
                        <span data-handle="rotate" title="Rotate">
                          <RotateCw />
                        </span>
                      </>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
        <div className="art-caption">
          {width} × {height} · {design.layers.length} layers · Images saved on
          this device
        </div>
      </div>
      <div className="art-tools properties">
        <details open>
          <summary>Layers</summary>
          {[...design.layers].reverse().map((item, i) => {
            const index = design.layers.length - 1 - i;
            return (
              <div
                key={item.id}
                className={
                  "layer-line " + (item.id === selected ? "current" : "")
                }
              >
                <button onClick={() => select(item.id)}>{item.name}</button>
                <button
                  title="Move up"
                  disabled={item.locked || i === 0}
                  onClick={() => reorder(index, 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  title="Move down"
                  disabled={item.locked || !index}
                  onClick={() => reorder(index, -1)}
                >
                  <ArrowDown />
                </button>
                <button
                  title={item.hidden ? "Show" : "Hide"}
                  onClick={() => patch(item, { hidden: !item.hidden })}
                >
                  {item.hidden ? <EyeOff /> : <Eye />}
                </button>
                <button
                  title={item.locked ? "Unlock" : "Lock"}
                  onClick={() => patch(item, { locked: !item.locked })}
                >
                  {item.locked ? <Lock /> : <LockOpen />}
                </button>
                <button
                  title={"Delete " + item.name}
                  disabled={item.locked}
                  onClick={() => remove(item)}
                >
                  <Trash2 />
                </button>
              </div>
            );
          })}
          <button className="item" aria-pressed={!l} onClick={() => select("")}>
            Background
          </button>
        </details>
        <details open ref={properties}>
          <summary>{l ? "Layer properties" : "Image adjustments"}</summary>
          {l ? (
            <>
              <div className="row">
                <button onClick={() => duplicate(l)}>
                  <Copy />
                  Duplicate
                </button>
                <button disabled={l.locked} onClick={() => remove(l)}>
                  <Trash2 />
                  Delete
                </button>
              </div>
              <fieldset disabled={l.locked}>
                <label>
                  Layer name
                  <input
                    maxLength={80}
                    value={l.name}
                    onChange={(e) => style({ name: e.target.value })}
                    onBlur={() => {
                      if (!l.name.trim()) style({ name: l.kind });
                    }}
                  />
                </label>
                {canCaption(l) && (
                  <>
                    <button className="btn" onClick={focusText}>
                      {l.caption ? "Edit text inside" : "Add text inside"}
                    </button>
                    <Color
                      name="Text color"
                      value={l.ink ?? "#09090b"}
                      set={(ink) => style({ ink })}
                    />
                    <Range
                      name="Padding"
                      max={120}
                      value={l.padding ?? 12}
                      set={(padding) => style({ padding })}
                    />
                  </>
                )}
                {(l.kind === "text" || canCaption(l)) && (
                  <>
                    <label>
                      {l.kind === "text" ? "Text" : "Text inside shape"}
                      <textarea
                        ref={text}
                        rows={3}
                        maxLength={300}
                        value={l.kind === "text" ? l.text : (l.caption ?? "")}
                        onChange={(e) =>
                          style(
                            l.kind === "text"
                              ? { text: e.target.value }
                              : { caption: e.target.value },
                          )
                        }
                      />
                    </label>
                    <label>
                      Font
                      <select
                        value={l.font}
                        onChange={(e) =>
                          style({ font: e.target.value as Layer["font"] })
                        }
                      >
                        {Object.entries(fonts).map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Range
                      name="Font size"
                      value={l.size}
                      min={12}
                      max={300}
                      set={(size) => style({ size })}
                    />
                    <Range
                      name="Weight"
                      value={l.weight}
                      min={300}
                      max={900}
                      step={100}
                      set={(weight) => style({ weight })}
                    />
                    <div className="row">
                      <button
                        aria-pressed={l.weight >= 700}
                        onClick={() =>
                          style({ weight: l.weight >= 700 ? 400 : 700 })
                        }
                      >
                        Bold
                      </button>
                      <button
                        aria-pressed={l.italic}
                        onClick={() => style({ italic: !l.italic })}
                      >
                        Italic
                      </button>
                    </div>
                    <label>
                      Case
                      <select
                        value={l.casing}
                        onChange={(e) =>
                          style({ casing: e.target.value as Layer["casing"] })
                        }
                      >
                        {["Original", "Uppercase", "Lowercase"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Alignment
                      <select
                        value={l.align}
                        onChange={(e) =>
                          style({ align: e.target.value as Layer["align"] })
                        }
                      >
                        {["left", "center", "right"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <Range
                      name="Letter spacing"
                      min={-8}
                      max={40}
                      value={l.spacing}
                      set={(spacing) => style({ spacing })}
                    />
                    <Range
                      name="Line height"
                      min={0.7}
                      max={2}
                      step={0.05}
                      value={l.leading}
                      set={(leading) => style({ leading })}
                    />
                    <Color
                      name="Stroke"
                      value={l.stroke}
                      set={(stroke) => style({ stroke })}
                    />
                    <Range
                      name="Thickness"
                      max={20}
                      value={l.outline}
                      set={(outline) => style({ outline })}
                    />
                    <Color
                      name="Shadow"
                      value={l.shadow}
                      set={(shadow) => style({ shadow })}
                    />
                    <Range
                      name="Shadow blur"
                      max={60}
                      value={l.blur}
                      set={(blur) => style({ blur })}
                    />
                    <Range
                      name="Shadow offset"
                      min={-40}
                      max={40}
                      value={l.offset}
                      set={(offset) => style({ offset })}
                    />
                    {l.kind === "text" && (
                      <>
                        {" "}
                        <button
                          aria-pressed={l.box}
                          onClick={() => style({ box: !l.box })}
                        >
                          Text background
                        </button>
                        {l.box && (
                          <Color
                            name="Background colour"
                            value={l.boxColor}
                            set={(boxColor) => style({ boxColor })}
                          />
                        )}
                      </>
                    )}{" "}
                  </>
                )}
                {l.kind !== "image" && (
                  <>
                    <Color
                      name="Fill"
                      value={l.fill}
                      set={(fill) => style({ fill })}
                    />
                    <button
                      aria-pressed={l.gradient}
                      onClick={() => style({ gradient: !l.gradient })}
                    >
                      Gradient
                    </button>
                    {l.gradient && (
                      <Color
                        name="Gradient end"
                        value={l.end}
                        set={(end) => style({ end })}
                      />
                    )}
                  </>
                )}
                <Range
                  name="Opacity"
                  value={l.opacity}
                  max={1}
                  step={0.01}
                  set={(opacity) => style({ opacity })}
                />
                <Range
                  name="Rotation"
                  value={l.angle}
                  min={-180}
                  max={180}
                  set={(angle) => style({ angle })}
                />
                {(["x", "y", "w", "h"] as const).map((key, i) => (
                  <Range
                    key={key}
                    name={["X", "Y", "Width", "Height"][i]}
                    value={Number(l[key].toFixed(3))}
                    min={i < 2 ? 0 : 0.02}
                    max={i < 2 ? 1 : 3}
                    step={0.001}
                    set={(value) => style({ [key]: value })}
                  />
                ))}
              </fieldset>
            </>
          ) : (
            <>
              <label>
                Filter
                <select
                  value={design.filter}
                  onChange={(e) =>
                    save({ filter: e.target.value as Design["filter"] })
                  }
                >
                  {["Original", "Mono", "Sepia", "Cool"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {adjustments.map(([key, name, max]) => (
                <Range
                  key={key}
                  name={name}
                  value={design[key]}
                  max={max}
                  step={max === 1 ? 0.01 : 1}
                  set={(value) => save({ [key]: value }, key)}
                />
              ))}
              <Color
                name="Gradient tint"
                value={design.tint}
                set={(tint) => save({ tint })}
              />
              <button className="link" onClick={() => save(initialEffects)}>
                Reset adjustments
              </button>
            </>
          )}
        </details>
      </div>
    </div>
  );
}
