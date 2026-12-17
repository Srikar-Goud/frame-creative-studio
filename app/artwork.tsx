import { useState, useRef, useEffect } from "react";
import { Upload, Download } from "lucide-react";
import { type Artwork, cover, truncate } from "./publishing";
import { fileStem } from "./ux";
import type { Project } from "./workspace";

export function Thumbnail({
  p,
  compose = false,
  toast,
  edit,
}: {
  p: Project;
  compose?: boolean;
  toast?: (s: string) => void;
  edit?: (patch: Partial<Project>, field?: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [safe, toggle] = useState(false);
  const [ready, setReady] = useState(false);
  const art = p.artwork;
  const src =
    p.image || (p.brief.mode === "Music" ? "/music.webp" : "/film.webp");
  useEffect(() => {
    let active = true;
    setReady(false);
    const image = new Image();
    image.src = src;
    Promise.all([
      image.decode(),
      document.fonts.load(
        (art.font === "Instrument" ? "italic " : "") +
          art.size +
          "px " +
          art.font,
      ),
    ])
      .then(() => {
        if (!active) return;
        const ctx = ref.current!.getContext("2d")!;
        ctx.drawImage(image, ...cover(image.naturalWidth, image.naturalHeight));
        if (art.text && art.gradient) {
          const top = art.position === "Top";
          const g = ctx.createLinearGradient(
            0,
            top ? 720 : 0,
            0,
            top ? 0 : 720,
          );
          g.addColorStop(0, "#0001");
          g.addColorStop(0.5, art.position === "Middle" ? "#000a" : "#0005");
          g.addColorStop(1, "#000d");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 1280, 720);
        }
        ctx.fillStyle = art.colour;
        ctx.font =
          (art.font === "Instrument" ? "italic " : "") +
          art.size +
          "px " +
          art.font;
        ctx.textBaseline = "middle";
        const words = art.text.trim().split(/\s+/);
        const lines = [""];
        for (const word of words) {
          const combined = (lines.at(-1) + " " + word).trim();
          if (
            lines.length < 3 &&
            lines.at(-1) &&
            ctx.measureText(combined).width > 1070
          )
            lines.push(word);
          else lines[lines.length - 1] = combined;
        }
        const h = art.size * 1.12;
        const y =
          art.position === "Top"
            ? 75 + h / 2
            : art.position === "Middle"
              ? 360 - ((lines.length - 1) * h) / 2
              : 610 - (lines.length - 0.5) * h;
        lines.forEach((line, i) => ctx.fillText(line, 85, y + i * h, 1080));
        setReady(true);
      })
      .catch(() => {
        if (active) toast?.("Thumbnail could not be rendered.");
      });
    return () => {
      active = false;
    };
  }, [src, art]);
  function change(patch: Partial<Artwork>) {
    edit?.(
      { artwork: { ...art, ...patch } },
      "artwork-" + Object.keys(patch)[0],
    );
  }
  async function upload(file?: File) {
    if (!file) return;
    try {
      if (
        file.size > 10000000 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      canvas
        .getContext("2d")!
        .drawImage(bitmap, ...cover(bitmap.width, bitmap.height));
      bitmap.close();
      edit?.({ image: canvas.toDataURL("image/webp", 0.94) });
      toast?.("Thumbnail updated");
    } catch {
      toast?.("Choose a JPG, PNG or WebP under 10 MB.");
    }
  }
  return (
    <>
      {compose && <h3>Thumbnail composer</h3>}
      <div className={"canvas-wrap " + (compose && safe ? "safe" : "")}>
        <canvas
          role="img"
          aria-label="Release thumbnail"
          ref={ref}
          width="1280"
          height="720"
        />
        {!compose && <span className="timestamp">3:24</span>}
      </div>
      {compose && (
        <>
          <label className="btn">
            <Upload />
            Upload thumbnail
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <label>
            Title overlay
            <input
              maxLength={100}
              value={art.text}
              placeholder={p.kit.titles[p.selected]}
              onChange={(e) => change({ text: e.target.value })}
            />
          </label>
          <button
            className="link"
            onClick={() => change({ text: p.kit.titles[p.selected] })}
          >
            Use selected title
          </button>
          <div className="grid grid-cols-2 gap-x-3">
            <label>
              Font
              <select
                value={art.font}
                onChange={(e) => change({ font: e.target.value })}
              >
                <option value="Space">Space Grotesk</option>
                <option value="Instrument">Instrument Serif</option>
                <option>Inter</option>
              </select>
            </label>
            <label>
              Position
              <select
                value={art.position}
                onChange={(e) => change({ position: e.target.value })}
              >
                {["Top", "Middle", "Bottom"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Size · {art.size}px
              <input
                type="range"
                min="38"
                max="140"
                value={art.size}
                onChange={(e) => change({ size: +e.target.value })}
              />
            </label>
            <label>
              Colour
              <input
                type="color"
                value={art.colour}
                onChange={(e) => change({ colour: e.target.value })}
              />
            </label>
          </div>
          <label>
            <input
              type="checkbox"
              checked={art.gradient}
              onChange={(e) => change({ gradient: e.target.checked })}
            />{" "}
            Dark gradient
          </label>
          <label>
            <input
              type="checkbox"
              checked={safe}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            YouTube safe zone (guide only)
          </label>
          <button
            className="btn primary mt-5"
            disabled={!ready}
            onClick={() => {
              const a = document.createElement("a");
              a.download = fileStem(p.brief.name) + "-thumbnail.png";
              a.href = ref.current!.toDataURL("image/png");
              a.click();
            }}
          >
            <Download />
            Export 1280 × 720
          </button>
        </>
      )}
    </>
  );
}

export function Preview({
  p,
  description,
}: {
  p: Project;
  description: string;
}) {
  const [mode, set] = useState("Search result"),
    [more, expand] = useState(false);
  const watch = mode === "Watch page",
    search = mode === "Search result";
  const title = p.kit.titles[p.selected];
  return (
    <>
      <h3>Release preview</h3>
      <div className="seg surfaces">
        {["Search result", "Mobile feed", "Watch page"].map((x) => (
          <button
            key={x}
            aria-pressed={x === mode}
            onClick={() => {
              set(x);
              expand(false);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div
        className={
          "screen " + (search ? "search-result" : watch ? "watch" : "phone")
        }
      >
        <Thumbnail p={p} />
        <div>
          <h3>{search ? truncate(title, 60) : title}</h3>
          <b>{p.channel}</b>
          <p>
            {watch && more
              ? description
              : truncate(description, watch ? 150 : 95)}
          </p>
          {watch && Array.from(description).length > 150 && (
            <button className="link" onClick={() => expand(!more)}>
              {more ? "Show less" : "…more"}
            </button>
          )}
          <span>{p.kit.hashtags.join(" ")}</span>
        </div>
      </div>
      <p className="status">
        Truncation is approximate. Duration is illustrative.
      </p>
    </>
  );
}
