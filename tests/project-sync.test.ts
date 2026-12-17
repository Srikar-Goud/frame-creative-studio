import test from "node:test";
import assert from "node:assert/strict";
import { examples, sample } from "../app/data";
import { clientFields } from "../app/publishing";
import {
  applyChanges,
  changesBetween,
  fromRow,
  importChanges,
  oauthDestination,
  toRow,
} from "../app/project-sync";
import type { Project } from "../app/workspace";

const owner = "3ae68093-9398-47a2-aa94-c8358d350e14";
const other = "85b9eb61-bae8-470e-8bfa-98f41cf77d3e";
const brief = examples[0];
const kit = sample(brief);
const project: Project = {
  ...clientFields(),
  id: "dc467046-8d39-4150-a5a0-f17e053b14bb",
  brief,
  kit,
  original: kit,
  fav: false,
  selected: 0,
  channel: "FRAME Studio",
  image: "data:image/png;base64,mock",
  updatedAt: 0,
  logs: ["Sample"],
  mode: "sample",
  model: null,
  durationMs: 0,
};

test("OAuth callback uses fixed same-origin destinations", () => {
  assert.equal(
    oauthDestination("https://frame.example", true).href,
    "https://frame.example/#Projects",
  );
  assert.equal(
    oauthDestination("https://frame.example", false).href,
    "https://frame.example/?auth=failed",
  );
});

test("project rows enforce owner and retain in-progress copy without local images", () => {
  const row = {
    ...toRow(owner, { ...project, kit: { ...kit, short: "" } }),
    updated_at: "2026-12-17T00:00:00+00:00",
  };
  assert.ok(!JSON.stringify(row).includes(project.image!));
  assert.equal(fromRow(owner, row).kit.short, "");
  assert.throws(() => fromRow(other, row), /owner mismatch/);
  assert.throws(() => fromRow(owner, { ...row, kit: {} }));
});

test("sync queues only changed projects, supports deletes and preserves unrelated remote work", () => {
  const remote = { ...project, id: other };
  assert.deepEqual(
    changesBetween([project], [{ ...project, image: "local" }]),
    [],
  );
  const edited = {
    ...project,
    fav: true,
    brief: { ...brief, name: "Renamed" },
  };
  const pending = changesBetween([project], [edited]);
  assert.deepEqual(applyChanges([remote, project], pending), [remote, edited]);
  assert.deepEqual(
    applyChanges([remote, edited], changesBetween([edited], [])),
    [remote],
  );
});

test("optional import retains IDs, skips duplicates and preserves existing cloud edits", () => {
  const changes = importChanges([project], []);
  assert.equal(changes[0].importOnly, true);
  assert.equal(changes[0].id, project.id);
  const edited = { ...project, fav: true };
  assert.deepEqual(importChanges([project], [edited]), []);
  assert.deepEqual(applyChanges([edited], changes), [edited]);
  assert.deepEqual(applyChanges([], changes), [project]);
  assert.equal(project.fav, false);
});
