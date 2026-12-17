import test from "node:test";
import assert from "node:assert/strict";
import { workspaceRoute, editorTabs, historyCheckpoint } from "../app/ux";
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
