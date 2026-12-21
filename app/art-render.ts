import { canCaption, formats, type Design, type Layer } from "./art-model";
import { readImage, writeImages } from "./images";

export async function saveAsset(file: Blob, preview = false) {
  if (
    file.size > 10 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("Choose a JPEG, PNG or WebP up to 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw Error("Unable to decode image.");
  try {
    if (bitmap.width * bitmap.height > 32000000)
      throw Error("Choose an image under 32 megapixels.");
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const id = crypto.randomUUID();
    await writeImages(
      new Map([["art:" + id, canvas.toDataURL("image/webp", 0.95)]]),
    );
    const ratio = canvas.width / canvas.height;
    let thumb = "";
    if (preview) {
      const size = Math.min(1, 320 / Math.max(canvas.width, canvas.height));
      canvas.width = Math.max(1, Math.round(canvas.width * size));
      canvas.height = Math.max(1, Math.round(canvas.height * size));
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      thumb = canvas.toDataURL("image/webp", 0.78);
    }
    return { id, ratio, thumb };
  } finally {
    bitmap.close();
  }
}
export function assetSource(id: string) {
  return /^stock-[a-z0-9-]+$/.test(id)
    ? "/library/" + id + ".webp"
    : "art:" + id;
}
const cache = new Map<string, Promise<HTMLImageElement>>();
function load(key: string) {
  const saved = cache.get(key);
  if (saved) return saved;
  const task = (async () => {
    const src = key.startsWith("art:") ? await readImage(key) : key;
    if (!src)
      throw Error("An image is missing on this device. Replace it to export.");
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  })();
  cache.set(key, task);
  task.catch(() => cache.delete(key));
  if (cache.size > 12) cache.delete(cache.keys().next().value!);
  return task;
}
function font(l: Layer, size: number) {
  return (
    (l.italic || l.font === "Instrument" ? "italic " : "") +
    l.weight +
    " " +
    size +
    "px " +
    l.font
  );
}
function paintText(
  c: CanvasRenderingContext2D,
  l: Layer,
  w: number,
  h: number,
) {
  const text =
    l.casing === "Uppercase"
      ? l.text.toUpperCase()
      : l.casing === "Lowercase"
        ? l.text.toLowerCase()
        : l.text;
  let size = l.size,
    lines: string[] = [];
  c.letterSpacing = l.spacing + "px";
  // Fit long lines in the user's box without changing the stored font size.
  do {
    c.font = font(l, size);
    lines = [];
    for (const para of text.split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const candidate = line ? line + " " + word : word;
        if (line && c.measureText(candidate).width > w) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      lines.push(line);
    }
    if (lines.length * size * l.leading <= h || size <= 10) break;
    size = Math.max(10, Math.floor(size * 0.9));
  } while (true);
  c.textBaseline = "middle";
  c.textAlign = l.align;
  c.lineJoin = "round";
  c.strokeStyle = l.stroke;
  c.lineWidth = l.outline;
  c.shadowColor = l.shadow;
  c.shadowBlur = l.blur;
  c.shadowOffsetY = l.offset;
  lines.forEach((line, i) => {
    const x = l.align === "center" ? 0 : l.align === "left" ? -w / 2 : w / 2;
    const y = (i - (lines.length - 1) / 2) * size * l.leading;
    if (l.outline) c.strokeText(line, x, y, w);
    c.fillText(line, x, y, w);
  });
}
export async function render(design: Design, source: string) {
  const [width, height] = formats[design.format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const visible = design.layers.filter((l) => !l.hidden);
  const background = await load(
    design.asset ? assetSource(design.asset) : source,
  );
  await Promise.all(
    visible.map((l) =>
      l.kind === "text" || (canCaption(l) && l.caption)
        ? document.fonts.load(font(l, l.size))
        : l.asset
          ? load(assetSource(l.asset))
          : undefined,
    ),
  );
  const scale = Math.max(width / background.width, height / background.height);
  c.fillStyle = "#09090b";
  c.fillRect(0, 0, width, height);
  c.save();
  const filter = {
    Original: "",
    Mono: "grayscale(1)",
    Sepia: "sepia(1)",
    Cool: "hue-rotate(185deg)",
  }[design.filter];
  c.filter =
    "brightness(" +
    design.brightness +
    "%) contrast(" +
    design.contrast +
    "%) saturate(" +
    design.saturation +
    "%) blur(" +
    design.soften +
    "px) " +
    filter;
  c.drawImage(
    background,
    (width - background.width * scale) / 2,
    (height - background.height * scale) / 2,
    background.width * scale,
    background.height * scale,
  );
  c.restore();
  function veil(g: CanvasGradient, colour: string, alpha: number) {
    g.addColorStop(0, colour + "00");
    g.addColorStop(1, colour);
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(0, 0, width, height);
    c.globalAlpha = 1;
  }
  veil(c.createLinearGradient(0, 0, 0, height), design.tint, design.fade);
  veil(
    c.createRadialGradient(
      width / 2,
      height / 2,
      0,
      width / 2,
      height / 2,
      Math.hypot(width, height) / 2,
    ),
    "#000000",
    design.vignette,
  );
  for (const l of visible) {
    c.save();
    const w = l.w * width,
      h = l.h * height;
    c.translate(l.x * width, l.y * height);
    c.rotate((l.angle * Math.PI) / 180);
    c.globalAlpha = l.opacity;
    if (l.box) {
      c.fillStyle = l.boxColor;
      c.fillRect(-w / 2, -h / 2, w, h);
    }
    const gradient = c.createLinearGradient(0, -h / 2, 0, h / 2);
    gradient.addColorStop(0, l.fill);
    gradient.addColorStop(1, l.end);
    c.fillStyle = l.gradient ? gradient : l.fill;
    if (l.kind === "image" && l.asset)
      c.drawImage(await load(assetSource(l.asset)), -w / 2, -h / 2, w, h);
    if (l.kind === "rectangle") c.fillRect(-w / 2, -h / 2, w, h);
    if (l.kind === "line") c.fillRect(-w / 2, -h / 12, w, h / 6);
    if (l.kind === "arrow") {
      c.beginPath();
      for (const [x, y] of [
        [-0.5, -0.09],
        [0.22, -0.09],
        [0.22, -0.5],
        [0.5, 0],
        [0.22, 0.5],
        [0.22, 0.09],
        [-0.5, 0.09],
      ])
        c.lineTo(x * w, y * h);
      c.closePath();
      c.fill();
    }
    if (l.kind === "rounded" || l.kind === "badge") {
      c.beginPath();
      c.roundRect(
        -w / 2,
        -h / 2,
        w,
        h,
        Math.min(w, h) * (l.kind === "badge" ? 0.5 : 0.14),
      );
      c.fill();
    }
    if (l.kind === "ellipse") {
      c.beginPath();
      c.ellipse(0, 0, w / 2, h / 2, 0, 0, 2 * Math.PI);
      c.fill();
    }
    if (canCaption(l) && l.caption) {
      // Inscribe a text box inside curved edges, in the shape's local axes.
      const factor =
        l.kind === "ellipse"
          ? Math.SQRT1_2
          : l.kind === "badge"
            ? 0.78
            : l.kind === "rounded"
              ? 0.92
              : 1;
      const pad = Math.min(l.padding ?? 12, Math.min(w, h) * factor * 0.3);
      const tw = w * factor - 2 * pad,
        th = h * factor - 2 * pad;
      c.beginPath();
      c.rect(-tw / 2, -th / 2, tw, th);
      c.clip();
      c.fillStyle = l.ink ?? "#09090b";
      paintText(c, { ...l, text: l.caption }, tw, th);
    }
    if (l.kind === "text") paintText(c, l, w, h);
    c.restore();
  }
  return canvas;
}
