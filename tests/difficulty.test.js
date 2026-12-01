import test from "node:test";
import assert from "node:assert/strict";
import { defaultDifficulty } from "../public/js/engine/story.js";

test("default Difficulty: Milestones ÷ 4 rounded up, between 4 and 13", () => {
  assert.equal(defaultDifficulty(0), 4);
  assert.equal(defaultDifficulty(16), 4);
  assert.equal(defaultDifficulty(17), 5);
  assert.equal(defaultDifficulty(30), 8);
  assert.equal(defaultDifficulty(48), 12);
  assert.equal(defaultDifficulty(49), 13);
  assert.equal(defaultDifficulty(500), 13);
  assert.equal(defaultDifficulty(-5), 4);
});

import { upgradeClassName, CLASSES } from "../public/js/engine/creation.js";
test("Statistics Junkies is now Statistics Junkie; old characters are renamed", () => {
  assert.ok(CLASSES.includes("Statistics Junkie"));
  assert.ok(!CLASSES.includes("Statistics Junkies"));
  assert.equal(upgradeClassName("Statistics Junkies"), "Statistics Junkie");
  assert.equal(upgradeClassName("Class 4"), "Statistics Junkie");
  assert.equal(upgradeClassName("Ghostwalker"), "Ghostwalker");
});
