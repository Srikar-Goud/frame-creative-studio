import { z } from "zod";
import type { Project } from "./workspace";

export const formats = {
  YouTube: [1280, 720, "16:9"],
  Square: [1080, 1080, "1:1"],
  Portrait: [1080, 1350, "4:5"],
  Vertical: [1080, 1920, "9:16"],
} as const;
export const styles = [
  "Cinematic",
  "Minimalist",
  "Realistic",
  "Neon",
  "Retro",
  "Horror",
  "Editorial",
  "Music artwork",
] as const;
export const model = "gemini-3.1-flash-image";
export const imageInput = z.strictObject({
  prompt: z.string().trim().min(3).max(3500),
  style: z.enum(styles),
  format: z.enum(Object.keys(formats) as (keyof typeof formats)[]),
  confirmPaid: z.literal(true),
});
export const fonts = {
  Space: "Space Grotesk",
  Instrument: "Instrument Serif",
  Inter: "Inter",
  Bebas: "Bebas Neue",
  Caveat: "Caveat",
};
const assetId = z.union([
  z.uuid(),
  z.string().regex(/^stock-[a-z0-9-]{1,40}$/),
]);
const colour = z.string().regex(/^#[\da-f]{6}$/i);
const numeric = (min: number, max: number) => z.number().min(min).max(max);
export const layerSchema = z.object({
  id: z.string().max(40),
  name: z.string().max(80),
  kind: z.enum([
    "text",
    "image",
    "rectangle",
    "ellipse",
    "rounded",
    "badge",
    "line",
    "arrow",
  ]),
  caption: z.string().max(300).optional(),
  ink: colour.optional(),
  padding: numeric(0, 120).optional(),
  asset: assetId.optional(),
  hidden: z.boolean(),
  locked: z.boolean(),
  x: numeric(0, 1),
  y: numeric(0, 1),
  w: numeric(0.02, 3),
  h: numeric(0.02, 3),
  angle: numeric(-180, 180),
  opacity: numeric(0, 1),
  text: z.string().max(300),
  font: z.enum(Object.keys(fonts) as (keyof typeof fonts)[]),
  size: numeric(12, 300),
  weight: numeric(300, 900),
  italic: z.boolean(),
  align: z.enum(["left", "center", "right"]),
  spacing: numeric(-8, 40),
  leading: numeric(0.7, 2),
  casing: z.enum(["Original", "Uppercase", "Lowercase"]),
  fill: colour,
  end: colour,
  gradient: z.boolean(),
  stroke: colour,
  outline: numeric(0, 20),
  shadow: colour,
  blur: numeric(0, 60),
  offset: numeric(-40, 40),
  box: z.boolean(),
  boxColor: colour,
});
export const designSchema = z.object({
  format: z.enum(Object.keys(formats) as (keyof typeof formats)[]),
  layers: z.array(layerSchema).max(32),
  asset: assetId.optional(),
  prompt: z.string().max(3500).optional(),
  style: z.enum(styles),
  brightness: numeric(0, 200),
  contrast: numeric(0, 200),
  saturation: numeric(0, 200),
  soften: numeric(0, 30),
  vignette: numeric(0, 1),
  tint: colour,
  fade: numeric(0, 1),
  filter: z.enum(["Original", "Mono", "Sepia", "Cool"]),
});
export type Design = z.infer<typeof designSchema>;
export type Layer = z.infer<typeof layerSchema>;
export const initialEffects = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  soften: 0,
  vignette: 0,
  tint: "#000000",
  fade: 0,
  filter: "Original" as const,
};
export function layer(kind: Layer["kind"], id: string): Layer {
  return {
    id,
    kind,
    name: kind,
    hidden: false,
    locked: false,
    x: 0.5,
    y: 0.5,
    w: kind === "text" ? 0.8 : 0.32,
    h: 0.26,
    angle: 0,
    opacity: 1,
    text: "Your title",
    font: "Space",
    size: 84,
    weight: 700,
    italic: false,
    align: "center",
    spacing: 0,
    leading: 1.1,
    casing: "Original",
    fill: "#ffffff",
    end: "#e4d3ac",
    gradient: false,
    stroke: "#09090b",
    outline: 0,
    shadow: "#000000",
    blur: 0,
    offset: 0,
    box: false,
    boxColor: "#09090b",
  };
}
export function designFor(p: Project): Design {
  if (p.design) return p.design;
  const art = p.artwork;
  const title: Layer = {
    ...layer("text", "legacy"),
    name: "Title",
    text: art.text,
    font: art.font as Layer["font"],
    weight: 400,
    size: art.size,
    fill: art.colour,
    align: "left",
    w: 0.86,
    h: 0.32,
    y: art.position === "Bottom" ? 0.71 : art.position === "Top" ? 0.26 : 0.5,
  };
  return {
    ...initialEffects,
    format: "YouTube",
    style: "Cinematic",
    fade: art.gradient && art.text ? 0.8 : 0,
    layers: art.text ? [title] : [],
  };
}
export function projectPrompt(p: Project) {
  return [
    p.kit.titles[p.selected],
    p.brief.concept,
    p.brief.genre,
    p.brief.mood,
    ...p.kit.thumbnails,
  ]
    .join("\n")
    .slice(0, 3500);
}
export const presets: Record<string, Partial<Layer>> = {
  "Cinematic Title": {
    font: "Bebas",
    spacing: 10,
    fill: "#e4d3ac",
    size: 124,
    blur: 20,
    offset: 6,
  },
  "Movie Credits": { font: "Bebas", spacing: 4, weight: 400, size: 46 },
  "Bold YouTube": {
    font: "Inter",
    size: 100,
    casing: "Uppercase",
    outline: 10,
    weight: 900,
    fill: "#ffe742",
  },
  "Vintage Film": {
    font: "Instrument",
    weight: 400,
    fill: "#ffc99a",
    size: 118,
    spacing: 2,
  },
  "Luxury Serif": {
    font: "Instrument",
    size: 120,
    italic: true,
    weight: 400,
    gradient: true,
  },
  "Neon Music": {
    font: "Space",
    fill: "#9ffff4",
    shadow: "#00cafa",
    blur: 22,
    weight: 700,
    italic: true,
  },
  "Minimal Editorial": { font: "Inter", weight: 400, spacing: 1, size: 66 },
  Handwritten: { font: "Caveat", fill: "#d3f88b", size: 118, weight: 600 },
  Horror: {
    font: "Bebas",
    fill: "#ff4846",
    spacing: 6,
    shadow: "#cf1000",
    blur: 11,
    offset: 4,
    size: 126,
  },
  "Retro Album": {
    font: "Space",
    weight: 700,
    italic: true,
    spacing: -3,
    fill: "#ffb263",
    shadow: "#cf4266",
    offset: 5,
    size: 114,
  },
};
// Reset only typography, never geometry, identity or content.
export function applyPreset(item: Layer, name: string): Layer {
  if (item.kind !== "text" || item.locked || !Object.hasOwn(presets, name))
    return item;
  const {
    font,
    size,
    weight,
    italic,
    spacing,
    leading,
    casing,
    fill,
    end,
    gradient,
    stroke,
    outline,
    shadow,
    blur,
    offset,
    box,
    boxColor,
  } = layer("text", "");
  return {
    ...item,
    font,
    size,
    weight,
    italic,
    spacing,
    leading,
    casing,
    fill,
    end,
    gradient,
    stroke,
    outline,
    shadow,
    blur,
    offset,
    box,
    boxColor,
    ...presets[name],
  };
}
export const canCaption = (l: Layer) =>
  ["rectangle", "ellipse", "badge", "rounded"].includes(l.kind);
export const elements = {
  Rectangle: "rectangle",
  "Rounded rectangle": "rounded",
  Circle: "ellipse",
  Ellipse: "ellipse",
  Line: "line",
  Arrow: "arrow",
  Gradient: "rectangle",
  Badge: "badge",
  Label: "rounded",
} as const;
export function element(
  name: keyof typeof elements,
  id: string,
  format: Design["format"],
): Layer {
  const shape = layer(elements[name], id),
    [w, h] = formats[format];
  const base = {
    ...shape,
    name,
    fill: "#d3f88b",
    size: 42,
    ink: "#09090b",
    padding: 12,
  };
  switch (name) {
    case "Circle":
      return { ...base, w: (0.26 * h) / w };
    case "Arrow":
    case "Line":
      return { ...base, w: 0.46, h: 0.07 };
    case "Gradient":
      return {
        ...base,
        fill: "#131028",
        gradient: true,
        w: 1,
        h: 1,
        opacity: 0.56,
      };
    case "Label":
    case "Badge":
      return { ...base, h: 0.13, caption: name };
    default:
      return base;
  }
}
export const clamp = (v: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, v));
export function snap(value: number, extent: number, threshold: number) {
  const targets = [
    0.5,
    extent / 2,
    1 - extent / 2,
    0.5 - extent / 2,
    0.5 + extent / 2,
  ];
  return clamp(targets.find((t) => Math.abs(t - value) < threshold) ?? value);
}
export function transform(
  l: Layer,
  mode: string,
  dx: number,
  dy: number,
  width: number,
  height: number,
  threshold: number,
) {
  const radians = (l.angle * Math.PI) / 180;
  if (mode === "resize")
    return {
      ...l,
      w: clamp(
        l.w + (2 * (dx * Math.cos(radians) + dy * Math.sin(radians))) / width,
        0.04,
        3,
      ),
      h: clamp(
        l.h + (2 * (dy * Math.cos(radians) - dx * Math.sin(radians))) / height,
        0.04,
        3,
      ),
    };
  if (mode === "rotate")
    return { ...l, angle: Math.round((Math.atan2(dx, -dy) * 180) / Math.PI) };
  return {
    ...l,
    x: snap(l.x + dx / width, l.w, threshold / width),
    y: snap(l.y + dy / height, l.h, threshold / height),
  };
}
