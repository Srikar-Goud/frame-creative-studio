import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { gallery, galleryKit } from "../app/gallery";
import { briefSchema, kitSchema } from "../app/data";
import { library } from "../app/art-library";

test("gallery has twelve editable kits per mode and unique local covers", () => {
  for (const mode of ["Short film", "Music"]) {
    assert.equal(gallery.filter((g) => g.brief.mode === mode).length, 12);
  }
  assert.equal(new Set(gallery.map((g) => g.asset)).size, 24);
  assert.equal(new Set(gallery.map((g) => g.brief.name)).size, 24);
  for (const { asset, brief } of gallery) {
    briefSchema.parse(brief);
    const kit = kitSchema.parse(galleryKit(brief));
    assert.ok(kit.short.includes(brief.concept));
    assert.equal(new Set(kit.titles).size, 5);
    assert.ok(library.some((item) => item.id === asset));
    for (const suffix of ["", "-thumb"])
      assert.ok(existsSync("public/library/" + asset + suffix + ".webp"));
  }
});
