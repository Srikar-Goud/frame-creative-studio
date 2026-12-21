import { useState, useEffect, useRef, useMemo } from "react";
import { truncate } from "./publishing";
import type { Project } from "./workspace";
import { designFor, formats, type Design } from "./art-model";
import { render } from "./art-render";

export function Surface({
  design,
  source,
  onReady,
}: {
  design: Design;
  source: string;
  onReady?: (canvas: HTMLCanvasElement | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, fail] = useState("");
  const [width, height] = formats[design.format];
  useEffect(() => {
    let active = true;
    onReady?.(null);
    render(design, source)
      .then((canvas) => {
        if (!active) return;
        const node = ref.current!;
        node.getContext("2d")!.drawImage(canvas, 0, 0);
        fail("");
        onReady?.(canvas);
      })
      .catch((e) => {
        if (active) {
          ref.current?.getContext("2d")?.clearRect(0, 0, width, height);
          fail(e.message || "Image unavailable");
        }
      });
    return () => {
      active = false;
    };
  }, [design, source, onReady, width, height]);
  return (
    <>
      <canvas
        ref={ref}
        width={width}
        height={height}
        aria-label="Artwork"
        role="img"
      />
      {error && (
        <span className="art-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
export function sourceFor(p: Project) {
  return p.image || (p.brief.mode === "Music" ? "/music.webp" : "/film.webp");
}
export function Thumbnail({ p }: { p: Project }) {
  const design = useMemo(() => designFor(p), [p.design, p.artwork]);
  return (
    <div className="canvas-wrap">
      <Surface design={design} source={sourceFor(p)} />
      <span className="timestamp">3:24</span>
    </div>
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
