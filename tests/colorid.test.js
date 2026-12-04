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
  assert.equal(silhouetteChoices("Draco Prime").length, 10);
  assert.equal(silhouetteFor("Grey", 3), 13);
  assert.equal(silhouetteFor("Human", 12), 2);
  assert.equal(silhouetteFor("Nordic Flaxen", 7), 7);
});
