import { test } from "node:test";
import assert from "node:assert/strict";
import {
  designFor,
  designSchema,
  layer,
  transform,
  formats,
  projectPrompt,
  imageInput,
} from "../app/art-model";
import { fromRow, toRow } from "../app/project-sync";
import { clientFields } from "../app/publishing";
import { examples, sample } from "../app/data";
import type { Project } from "../app/workspace";
import { POST } from "../app/api/artwork/route";
const brief = examples[0],
  kit = sample(brief);
const p: Project = {
  ...clientFields(),
  brief,
  kit,
  original: kit,
  id: crypto.randomUUID(),
  mode: "sample",
  selected: 0,
  fav: false,
  channel: "FRAME",
  logs: [],
  updatedAt: 0,
  durationMs: 0,
  model: null,
};
test("legacy title and prompt survive and layers round-trip without image data", () => {
  p.artwork.text = "Legacy";
  const design = designFor(p);
  assert.equal(design.layers[0].text, "Legacy");
  for (const item of [
    kit.titles[0],
    brief.concept,
    brief.genre,
    brief.mood,
    ...kit.thumbnails,
  ])
    assert.ok(projectPrompt(p).includes(item));
  const owner = crypto.randomUUID();
  const row = toRow(owner, { ...p, design, image: "data:image/test" });
  assert.equal(JSON.stringify(row).includes("data:image"), false);
  assert.deepEqual(
    fromRow(owner, { ...row, updated_at: new Date().toISOString() }).design,
    design,
  );
  assert.equal(
    designSchema.safeParse({ ...design, asset: "data:image/png;base64,x" })
      .success,
    false,
  );
});
test("transforms scale with resolution, snap and use local axes", () => {
  const l = layer("text", "test");
  for (const [w, h] of Object.values(formats)) {
    assert.equal(transform(l, "move", w / 4, 0, w, h, 0).x, 0.75);
    assert.equal(transform(l, "move", 3, 0, w, h, 6).x, 0.5);
    assert.equal(transform(l, "rotate", 20, 0, w, h, 0).angle, 90);
    assert.ok(transform({ ...l, angle: 90 }, "resize", 0, 30, w, h, 0).w > l.w);
  }
});
test("paid requests require consent and enforce prompt, format and byte limits", async () => {
  const input = { prompt: "night sky", style: "Neon", format: "YouTube" };
  assert.equal(imageInput.safeParse(input).success, false);
  const send = (data: unknown) =>
    POST(
      new Request("http://localhost/api/artwork", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      }),
    );
  assert.equal(
    (await send({ ...input, confirmPaid: true, format: "custom" })).status,
    400,
  );
  assert.equal(
    (await send({ ...input, confirmPaid: true, prompt: "x".repeat(17000) }))
      .status,
    413,
  );
  assert.equal((await send({ ...input, confirmPaid: true })).status, 403);
});

import {
  applyPreset,
  canCaption,
  element,
  elements,
  presets,
} from "../app/art-model";
import { categories, library, matches, rankLibrary } from "../app/art-library";
import { assetSource } from "../app/art-render";
import { existsSync } from "node:fs";

test("ten presets restyle the selected title in place, retaining geometry and content", () => {
  const title = {
    ...layer("text", "original"),
    x: 0.2,
    y: 0.36,
    w: 0.42,
    h: 0.22,
    angle: -25,
    text: "Keep these words",
  };
  const layers = [title];
  assert.equal(Object.keys(presets).length, 10);
  for (const name of Object.keys(presets)) {
    layers[0] = applyPreset(layers[0], name);
    assert.equal(layers.length, 1);
    for (const key of ["id", "text", "x", "y", "w", "h", "angle"] as const)
      assert.equal(layers[0][key], title[key]);
    assert.equal(layers[0].font, presets[name].font);
  }
  const locked = { ...title, locked: true };
  assert.equal(applyPreset(locked, "Horror"), locked);
  const rectangle = layer("rectangle", "rect");
  assert.equal(applyPreset(rectangle, "Horror"), rectangle);
  assert.deepEqual(
    applyPreset(layers[0], "Movie Credits"),
    applyPreset(title, "Movie Credits"),
  );
});
test("captions are optional on legacy shapes and follow transforms through cloud serialization", () => {
  const layers = (Object.keys(elements) as (keyof typeof elements)[]).map(
    (name) => {
      const item = element(name, name, "YouTube");
      if (!canCaption(item)) return item;
      const moved = transform(
        { ...item, caption: "FRAME", padding: 8, ink: "#fedcba" },
        "move",
        128,
        72,
        1280,
        720,
        0,
      );
      const rotated = transform(moved, "rotate", 10, 0, 1280, 720, 0);
      assert.equal(rotated.caption, "FRAME");
      assert.equal(rotated.x, 0.6);
      assert.equal(rotated.angle, 90);
      return rotated;
    },
  );
  const legacy = layer("rectangle", "legacy");
  const design = {
    ...designFor(p),
    asset: library[0].id,
    layers: [
      ...layers,
      legacy,
      { ...layer("image", "stock"), asset: library[1].id },
    ],
  };
  const owner = crypto.randomUUID();
  const saved = fromRow(owner, {
    ...toRow(owner, { ...p, design }),
    updated_at: new Date().toISOString(),
  }).design;
  assert.deepEqual(saved, design);
  assert.equal(saved?.layers[layers.length].caption, undefined);
  assert.equal(
    designSchema.safeParse({ ...design, asset: "stock-../secret" }).success,
    false,
  );
});
test("curated assets have local full images and thumbnails, searchable tags and deterministic recommendations", () => {
  assert.equal(new Set(library.map((i) => i.id)).size, 50);
  assert.equal(categories.length, 10);
  for (const i of library) {
    assert.ok(existsSync("public" + assetSource(i.id)));
    assert.ok(existsSync("public/library/" + i.id + "-thumb.webp"));
  }
  const result = rankLibrary("castle fog", "Horror", "ancient gothic ruins");
  assert.equal(result[0].title, "The Keep");
  assert.ok(matches(result[0], "FOG castle"));
  assert.equal(
    rankLibrary("music", "singer microphone concert smoke")[0].title,
    "Headliner",
  );
});
