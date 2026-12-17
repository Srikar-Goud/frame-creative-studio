import test from "node:test";
import assert from "node:assert/strict";
import {
  checkpoint,
  clientFields,
  cover,
  formatted,
  preserve,
  templates,
  truncate,
  type Snapshot,
} from "../app/publishing";
import { examples, briefSchema, sample } from "../app/data";
const k = sample(examples[0]);
test("all six template briefs honor the unchanged contract", () => {
  assert.equal(Object.keys(templates).length, 6);
  for (const brief of Object.values(templates)) briefSchema.parse(brief);
});
test("locks preserve chosen fields across replacement", () => {
  const original = sample(examples[1]);
  const next = preserve(k, original, ["titles", "captions"]);
  assert.deepEqual(next.titles, k.titles);
  assert.deepEqual(next.captions, k.captions);
  assert.equal(next.short, original.short);
  assert.deepEqual(clientFields().locked, []);
});
test("snapshots are newest first, retain 20, and do not mutate", () => {
  let list: Snapshot[] = [];
  for (let i = 0; i < 30; i++)
    list = checkpoint(list, { at: i, selected: 0, kit: k });
  assert.equal(list.length, 20);
  assert.equal(list[0].at, 29);
  assert.equal(list[19].at, 10);
});
test("formats respect platform budgets and use selected title", () => {
  const long = { ...k, detailed: "x".repeat(5000), hook: "🎨".repeat(300) };
  const desc = formatted(long, 1, "youtube");
  assert.ok(Array.from(desc).length <= 5000);
  assert.match(desc, /00:00 \[Intro\]/);
  const thread = formatted(long, 1, "thread");
  assert.ok(thread.includes(k.titles[1]));
  assert.ok(thread.split("\n\n").every((p) => Array.from(p).length <= 140));
  assert.ok(formatted(long, 1, "instagram").includes(k.hashtags[0]));
});
test("search truncation preserves code points and cover crop is centered", () => {
  assert.equal(truncate("🎨🎨abc", 3), "🎨🎨…");
  assert.equal(truncate("abc", 3), "abc");
  assert.deepEqual(cover(100, 100), [0, -280, 1280, 1280]);
  assert.deepEqual(cover(1280, 720), [0, 0, 1280, 720]);
});
