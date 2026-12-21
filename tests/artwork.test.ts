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
