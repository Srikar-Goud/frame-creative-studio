import { useMemo, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Images,
  Upload,
  Shapes,
  Type,
  Sparkles,
  X,
  Heart,
  ChevronDown,
  ChevronUp,
  Trash2,
  ArrowRight,
  Minus,
} from "lucide-react";
import { categories, library, matches, rankLibrary } from "./art-library";
import {
  applyPreset,
  element,
  elements,
  layer,
  presets,
  projectPrompt,
  type Design,
  type Layer,
} from "./art-model";
import { assetSource, saveAsset } from "./art-render";
import { readImage, writeImages } from "./images";
import type { Project } from "./workspace";

const tools = [
  ["Image Library", Images, "Library"],
  ["Uploads", Upload, "Uploads"],
  ["Elements", Shapes, "Elements"],
  ["Text & Typography", Type, "Text"],
  ["AI Studio", Sparkles, "AI Studio"],
] as const;
type Tool = (typeof tools)[number][0];
type Place = (
  id: string,
  ratio: number,
  overlay: boolean,
  name: string,
) => void;
function useList(key: string) {
  const [list, set] = useState<string[]>([]);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(data)) set(data);
    } catch {}
  }, [key]);
  function update(next: string[]) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  return [list, update] as const;
}
function Library({
  p,
  design,
  place,
  match,
}: {
  p: Project;
  design: Design;
  place: Place;
  match: boolean;
}) {
  const [query, search] = useState(""),
    [filter, choose] = useState(match ? "Recommended" : "All images");
  const [preview, show] = useState<(typeof library)[number]>();
  const [favorites, favorite] = useList("frame.art.favorites"),
    [recent, remember] = useList("frame.art.recent");
  const brief = projectPrompt(p);
  const ranked = useMemo(
    () => rankLibrary(p.brief.name, brief, design.prompt ?? ""),
    [p.brief.name, brief, design.prompt],
  );
  const items = (
    filter === "Recommended"
      ? ranked.slice(0, 12)
      : filter === "Recently used"
        ? library
            .filter((i) => recent.includes(i.id))
            .sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))
        : filter === "Favorites"
          ? library.filter((i) => favorites.includes(i.id))
          : library.filter(
              (i) => filter === "All images" || i.category === filter,
            )
  ).filter((i) => matches(i, query));
  function useImage(overlay: boolean) {
    if (!preview) return;
    remember(
      [preview.id, ...recent.filter((v) => v !== preview.id)].slice(0, 16),
    );
    place(preview.id, 16 / 9, overlay, preview.title);
  }
  return (
    <>
      <input
        type="search"
        aria-label="Search image library"
        placeholder="Search scenes, moods…"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          show(undefined);
        }}
      />
      <select
        aria-label="Library collection"
        value={filter}
        onChange={(e) => {
          choose(e.target.value);
          show(undefined);
        }}
      >
        {[
          "All images",
          "Recommended",
          "Recently used",
          "Favorites",
          ...categories,
        ].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <button
        className="link"
        onClick={() => {
          choose("Recommended");
          search("");
          show(undefined);
        }}
      >
        Find matching artwork
      </button>
      {filter === "Recommended" && (
        <small>
          Library picks based on your brief and prompt · No AI credits
        </small>
      )}
      {preview ? (
        <section className="asset-preview">
          <img alt={preview.title} src={assetSource(preview.id)} />
          <strong>{preview.title}</strong>
          <button className="btn primary" onClick={() => useImage(false)}>
            Set as background
          </button>
          <button className="btn" onClick={() => useImage(true)}>
            Add as image layer
          </button>
          <button onClick={() => show(undefined)}>Back to images</button>
        </section>
      ) : (
        <div className="asset-grid">
          {items.map((i) => (
            <div key={i.id}>
              <button title={i.title} onClick={() => show(i)}>
                <img
                  loading="lazy"
                  src={"/library/" + i.id + "-thumb.webp"}
                  alt={i.title}
                />
              </button>
              <button
                className="heart"
                aria-label={"Favorite " + i.title}
                aria-pressed={favorites.includes(i.id)}
                onClick={() =>
                  favorite(
                    favorites.includes(i.id)
                      ? favorites.filter((x) => x !== i.id)
                      : [i.id, ...favorites],
                  )
                }
              >
                <Heart />
              </button>
            </div>
          ))}
        </div>
      )}
      {!items.length && (
        <small>No images here yet. Try another collection or search.</small>
      )}
      <a href="/library/sources.txt" target="_blank" rel="noopener">
        Unsplash · Sources & license
      </a>
    </>
  );
}
type UploadItem = { id: string; ratio: number; name: string; thumb: string };
function Uploads({
  project,
  design,
  place,
}: {
  project: string;
  design: Design;
  place: Place;
}) {
  const key = "uploads:" + project;
  const [warning, report] = useState("");
  const [items, set] = useState<UploadItem[]>([]),
    [busy, active] = useState(true),
    [over, hover] = useState(false);
  const browse = useRef<HTMLInputElement>(null);
  useEffect(() => {
    readImage(key)
      .then((data) => {
        set(JSON.parse(data || "[]"));
        active(false);
      })
      .catch(() => report("Cannot load uploads."));
  }, [key]);
  async function upload(files: File[]) {
    if (busy) return;
    report("");
    active(true);
    let next = items;
    try {
      for (const file of files) {
        try {
          const asset = await saveAsset(file, true);
          next = [{ ...asset, name: file.name.slice(0, 80) }, ...next];
        } catch (e) {
          report(e instanceof Error ? e.message : "Image storage failed.");
        }
      }
      await writeImages(new Map([[key, JSON.stringify(next)]]));
      set(next);
    } catch {
      report("Could not save uploads.");
    } finally {
      active(false);
    }
  }
  async function remove(id: string) {
    report("");
    if (design.asset === id || design.layers.some((l) => l.asset === id)) {
      report("Replace this background or remove its layers first.");
      return;
    }
    if (
      !confirm(
        "Delete this upload from this browser? Other projects and undo history using it may lose the image.",
      )
    )
      return;
    const next = items.filter((i) => i.id !== id);
    try {
      await writeImages(
        new Map([
          [key, JSON.stringify(next)],
          ["art:" + id, undefined],
        ]),
      );
      set(next);
    } catch {
      report("Could not remove upload.");
    }
  }
  return (
    <>
      <div
        className={"art-drop" + (over ? " over" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          hover(true);
        }}
        onDragLeave={() => hover(false)}
        onDrop={(e) => {
          e.preventDefault();
          hover(false);
          void upload(Array.from(e.dataTransfer.files));
        }}
      >
        <Upload />
        <strong>Drop images here</strong>
        <small>PNG, JPEG, WebP · 10 MB each</small>
        <input
          hidden
          ref={browse}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            void upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <button
          className="btn"
          disabled={busy}
          onClick={() => browse.current?.click()}
        >
          {busy ? "Working…" : "Browse files"}
        </button>
      </div>
      {warning && (
        <div role="alert" className="upload-warning">
          {warning}
          <button title="Dismiss warning" onClick={() => report("")}>
            <X />
          </button>
        </div>
      )}
      <strong>Recent uploads</strong>
      {items.map((item) => (
        <section className="asset-preview" key={item.id}>
          <img src={item.thumb} alt={item.name} loading="lazy" />
          <div className="upload-name">
            <span>{item.name}</span>
            <button
              title="Remove upload"
              disabled={busy}
              onClick={() => remove(item.id)}
            >
              <Trash2 />
            </button>
          </div>
          <button
            className="btn"
            onClick={() => place(item.id, item.ratio, false, item.name)}
          >
            Replace background
          </button>
          <button
            className="btn"
            onClick={() => place(item.id, item.ratio, true, item.name)}
          >
            Add to canvas
          </button>
        </section>
      ))}
    </>
  );
}
function Typography({
  active,
  apply,
  create,
}: {
  active?: Layer;
  apply: (l: Layer) => void;
  create: () => void;
}) {
  const enabled = active?.kind === "text" && !active.locked;
  return (
    <>
      <button className="btn primary" onClick={create}>
        Add text
      </button>
      <small>
        {enabled
          ? "Apply a style to " + active.name
          : "Select or add a text layer to apply a style."}
      </small>
      {Object.keys(presets).map((name) => {
        const l = applyPreset(layer("text", ""), name);
        return (
          <button
            key={name}
            className="template-type"
            disabled={!enabled}
            onClick={() => {
              if (enabled) apply(applyPreset(active, name));
            }}
            style={{
              fontFamily: l.font,
              fontSize: Math.min(25, 14 + l.size * 0.1),
              fontWeight: l.weight,
              fontStyle: l.italic ? "italic" : "normal",
              letterSpacing: l.spacing * 0.25,
              color: l.fill,
              textShadow:
                l.blur || l.offset
                  ? "0 " +
                    l.offset * 0.3 +
                    "px " +
                    l.blur * 0.4 +
                    "px " +
                    l.shadow
                  : undefined,
              textTransform: l.casing === "Uppercase" ? "uppercase" : "none",
            }}
          >
            {name}
          </button>
        );
      })}
    </>
  );
}
export function ArtTools({
  p,
  design,
  active,
  place,
  add,
  apply,
  create,
  children,
}: {
  p: Project;
  design: Design;
  active?: Layer;
  place: Place;
  add: (l: Layer) => void;
  apply: (l: Layer) => void;
  create: () => void;
  children: ReactNode;
}) {
  const [tool, open] = useState<Tool | null>(() =>
    typeof window === "undefined" ||
    window.matchMedia("(max-width:1050px)").matches
      ? null
      : "Image Library",
  );
  const [collapsed, collapse] = useState(false),
    [matching, match] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = sheet.current;
    if (!tool || !dialog) return;
    const media = matchMedia("(max-width:1050px)");
    function sync() {
      if (!dialog) return;
      dialog.close();
      if (media.matches) dialog.showModal();
      else dialog.open = true;
    }
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      dialog.close();
    };
  }, [tool]);
  function closeMobile() {
    if (matchMedia("(max-width:1050px)").matches) open(null);
  }
  const insert: Place = (...args) => {
    place(...args);
    closeMobile();
  };
  return (
    <div className="art-palette">
      <div className="tool-rail" role="group" aria-label="Artwork tools">
        {!collapsed &&
          tools.map(([name, Icon, label]) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={tool === name}
              onClick={() => {
                match(false);
                open(tool === name ? null : name);
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        <button
          className="palette-toggle"
          aria-label={collapsed ? "Show tools" : "Collapse tools"}
          onClick={() => collapse(!collapsed)}
        >
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </button>
      </div>
      {tool && (
        <dialog
          key={tool}
          aria-label={tool}
          className="art-tools art-panel"
          ref={sheet}
          onCancel={() => open(null)}
          onClick={(e) => {
            if (
              e.target === sheet.current &&
              e.clientY < e.currentTarget.getBoundingClientRect().top
            )
              open(null);
          }}
        >
          <div className="palette-title">
            <strong>{tool}</strong>
            <button title="Close tools" onClick={() => open(null)}>
              <X />
            </button>
          </div>
          {tool === "Image Library" && (
            <Library p={p} design={design} place={insert} match={matching} />
          )}
          {tool === "Uploads" && (
            <Uploads project={p.id} design={design} place={insert} />
          )}
          {tool === "Elements" && (
            <div className="asset-grid">
              {(Object.keys(elements) as (keyof typeof elements)[]).map(
                (name) => (
                  <button
                    key={name}
                    onClick={() => {
                      add(element(name, crypto.randomUUID(), design.format));
                      closeMobile();
                    }}
                  >
                    {name === "Arrow" ? (
                      <ArrowRight />
                    ) : name === "Line" ? (
                      <Minus />
                    ) : (
                      <i data-shape={name} />
                    )}{" "}
                    {name}
                  </button>
                ),
              )}
            </div>
          )}
          {tool === "Text & Typography" && (
            <Typography
              active={active}
              apply={apply}
              create={() => {
                create();
                closeMobile();
              }}
            />
          )}
          {tool === "AI Studio" && (
            <>
              <small>
                Search the built-in library for free using your prompt.
              </small>
              <button
                className="btn"
                onClick={() => {
                  match(true);
                  open("Image Library");
                }}
              >
                Find matching artwork
              </button>
              {children}
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
