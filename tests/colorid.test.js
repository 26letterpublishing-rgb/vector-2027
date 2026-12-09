import test from "node:test";
import assert from "node:assert/strict";
import { colorOwner } from "../public/js/engine/creation.js";
import fs from "node:fs";
import { silhouetteChoices, silhouetteFor, ALL_PORTRAITS } from "../public/js/engine/network.js";

test("Color IDs: an exact match is taken, a close shade is fine", () => {
  const room = [{ name: "Ruby", color: "#EC4899" }, { name: "Kai", color: "#38bdf8" }];
  assert.equal(colorOwner(room, "#ec4899"), "Ruby");
  assert.equal(colorOwner(room, "#ec489a"), null);
  assert.equal(colorOwner([], "#ec4899"), null);
});

test("Network ID portraits by Race and Sex: at least 3 each (Jason, 2026-12-08)", () => {
  for (const race of ["Human", "Nordic Flaxen", "Draco Prime", "Grey"]) for (const sex of ["Male", "Female", "Other"]) assert.ok(silhouetteChoices(race, sex).length >= 3, `${race} ${sex}`);
  assert.deepEqual(silhouetteChoices("Grey", "Other"), ["grey-01", "grey-02", "grey-03", "grey-04", "grey-05"]);
  assert.equal(silhouetteChoices("Draco Prime", "Female")[0], "draco-07"); // the Human ones with lizard eyes
  assert.equal(silhouetteChoices("Human").length, 15); // no Sex: every one of the Race's
  assert.equal(silhouetteFor("Human", "human-03"), "human-03"); // kept
  assert.equal(silhouetteFor("Grey", "human-03"), "grey-male-01"); // a Race change picks one of the new Race's
  assert.equal(silhouetteFor("Human", "human-03", "Female"), "human-07"); // and so does a Sex change
  assert.equal(silhouetteFor("Human", 16), "human-02"); // an older ID's number wraps round the 15
  assert.equal(silhouetteFor("Xithx", 0), "human-01"); // a Race with none of its own uses the Human ones
  for (const key of ALL_PORTRAITS) for (const end of ["", "-ghost"]) assert.ok(fs.existsSync(new URL(`../public/assets/portraits/${key}${end}.png`, import.meta.url)), key + end);
});
