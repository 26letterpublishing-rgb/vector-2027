// Jason, 2026-12-28: NPC Skills have no cap; 6 or less is only a suggestion.
import test from "node:test";
import assert from "node:assert/strict";
import { validateNpc, cleanNpc, buildNpc } from "../public/js/engine/npcs.js";

const base = { id: "boss", name: "Boss", sprite: "Laborer", color: "#f43f5e", rating: 10, skill: 6 };

test("an NPC's Skill level can go past 6, and a file keeps it", () => {
  for (const skill of [0, 6, 7, 25, 100]) {
    assert.equal(validateNpc({ ...base, skill }), null);
    assert.equal(cleanNpc({ ...base, skill }).skill, skill);
    assert.equal(buildNpc({ ...base, skill }, "b").skills.Melee, skill);
  }
});

test("a blank, negative, or broken Skill level is refused", () => {
  for (const skill of [-1, 2.5, NaN, Infinity, undefined, "7"]) assert.match(validateNpc({ ...base, skill }), /whole number/);
});

test("an NPC's Rating goes to 20, with d12s from 17 (Jason, 2026-12-28)", () => {
  assert.equal(validateNpc({ ...base, rating: 20 }), null);
  assert.match(validateNpc({ ...base, rating: 21 }), /1 to 20/);
  assert.deepEqual(buildNpc({ ...base, rating: 17 }, "b").attributes.STR.dice, [12, 10, 10, 10]);
  assert.deepEqual(buildNpc({ ...base, rating: 20 }, "b").attributes.PER.dice, [12, 12, 12, 12]);
});
