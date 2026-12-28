import test from "node:test";
import assert from "node:assert/strict";
import { workspaceRoute, editorTabs, historyCheckpoint, greetingName } from "../app/ux";
import { labels } from "../app/data";

test("editor URLs preserve each project identity and old links", () => {
  assert.deepEqual(workspaceRoute("#Editor/project-a", "project-b"), {
    page: "Editor",
    id: "project-a",
  });
  assert.deepEqual(workspaceRoute("#Editor", "project-b"), {
    page: "Editor",
    id: "project-b",
  });
  assert.equal(workspaceRoute("#Projects").page, "Projects");
  assert.equal(workspaceRoute("#unknown").page, "Overview");
});
test("every release field has exactly one editor tab", () => {
  const fields = Object.values(editorTabs).flat();
  assert.deepEqual([...fields].sort(), Object.keys(labels).sort());
  assert.equal(new Set(fields).size, fields.length);
});
test("typing groups retain initial undo checkpoint and history is bounded", () => {
  assert.deepEqual(historyCheckpoint([], "original", false), ["original"]);
  assert.deepEqual(historyCheckpoint(["original"], "middle", true), [
    "original",
  ]);
  assert.equal(
    historyCheckpoint(
      Array.from({ length: 50 }, (_, i) => i),
      50,
      false,
    ).length,
    50,
  );
});
import { fileStem, generationError, remaining } from "../app/ux";
test("file stems and retries", () => {
  assert.equal(fileStem(' a\\/:*?"<>|\x01\x7f '), "a-----------");
  assert.equal(fileStem(" "), "frame-kit");
  assert.equal(fileStem("a".repeat(100)).length, 80);
  assert.equal(generationError(new Error("Quota")), "Quota");
  assert.match(generationError(new TypeError("Failed to fetch")), /connection/);
  assert.equal(remaining(1500, 300), 2);
  assert.equal(remaining(100, 200), 0);
});
import { blank, examples } from "../app/data";
import { briefIssues } from "../app/ux";
test("brief starts without an audience and validates custom genres", () => {
  for (const music of [true, false]) {
    const b = blank(music);
    assert.equal(b.length, "Detailed");
    assert.equal(b.audience, "");
    assert.deepEqual(Object.keys(briefIssues(b)), [
      "name",
      "concept",
      "audience",
    ]);
  }
  assert.ok(briefIssues({ ...examples[0], genre: " " }).genre);
  assert.deepEqual(briefIssues({ ...examples[0], genre: "Post-rock" }), {});
});
import { wordDiff, migrateDate, newestFirst } from "../app/ux";
test("diff preserves whitespace, punctuation and both versions", () => {
  for (const [a, b] of [
    ["A night sky", "A red sky"],
    ["", "A"],
    ["A", ""],
    ["sun  🌞\nఆకాశం", "sun! 🌙\nఆకాశం"],
    ["hi ".repeat(900), "hello ".repeat(900)],
  ]) {
    const changes = wordDiff(a, b);
    assert.equal(
      changes
        .filter((x) => x.kind !== "add")
        .map((x) => x.text)
        .join(""),
      a,
    );
    assert.equal(
      changes
        .filter((x) => x.kind !== "remove")
        .map((x) => x.text)
        .join(""),
      b,
    );
  }
  assert.deepEqual(
    wordDiff("one day", "one night").map((x) => x.kind),
    ["same", "remove", "add"],
  );
});
test("legacy dates stay unknown and newest projects sort first", () => {
  const list = [
    migrateDate({ updatedAt: undefined }),
    migrateDate({ updatedAt: 12 }),
    migrateDate({ updatedAt: 23 }),
  ];
  assert.deepEqual(
    newestFirst(list).map((x) => x.updatedAt),
    [23, 12, 0],
  );
  assert.equal(list[0].updatedAt, 0);
});

test("hero uses a first name when available and never falls back to email", () => {
  assert.equal(greetingName(), undefined);
  assert.equal(greetingName({ given_name: "Ari", full_name: "Ariel Bell" }), "Ari");
  assert.equal(greetingName({ full_name: "  Srikar Goud " }), "Srikar");
  assert.equal(greetingName({ full_name: 1, name: "林" }), "林");
  assert.equal(greetingName({ name: "guest@example.org" }), undefined);
});
