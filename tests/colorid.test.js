import test from "node:test";
import assert from "node:assert/strict";
import { colorOwner } from "../public/js/engine/creation.js";
import { silhouetteChoices, silhouetteFor } from "../public/js/engine/network.js";

test("Color IDs: an exact match is taken, a close shade is fine", () => {
  const room = [{ name: "Ruby", color: "#EC4899" }, { name: "Kai", color: "#38bdf8" }];
  assert.equal(colorOwner(room, "#ec4899"), "Ruby");
  assert.equal(colorOwner(room, "#ec489a"), null);
  assert.equal(colorOwner([], "#ec4899"), null);
});

test("silhouettes by race: Greys get their own set", () => {
  assert.deepEqual(silhouetteChoices("Grey"), [10, 11, 12, 13, 14]);
  // 12 human ones since 2026-12-04 (two more: 15 and 16), so both rows of the picker are full
  assert.equal(silhouetteChoices("Draco Prime").length, 12);
  assert.equal(silhouetteFor("Grey", 3), 13);
  assert.equal(silhouetteFor("Human", 12), 0);
  assert.equal(silhouetteFor("Human", 16), 16);
  assert.equal(silhouetteFor("Nordic Flaxen", 7), 7);
});
