// The Vector Score adds balls to the unpredictable Abilities (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { SCORE_ABILITIES, abilityInfo, lottery, scoreBalls } from "../public/js/engine/abilities.js";
import { CLASSES, PLAYABLE_RACES, createCharacter } from "../public/js/engine/creation.js";

const made = (className, score) => {
  const c = createCharacter({ id: "x", name: "Test", race: PLAYABLE_RACES[0], className, skills: ["Gambling", "Dodge", "Deceive", "Incognito"] });
  c.network = { ...(c.network || {}), vectorScore: score };
  return c;
};
const ballsOf = (c, id) => lottery(c).find((e) => e.id === id)?.balls || 0;

test("1, 4, 8, 16 at 45, 60, 75 and 100%; Vector stops at 4", () => {
  const at = (id) => [35, 44, 45, 59, 60, 74, 75, 99, 100, 200].map((vectorScore) => scoreBalls(id, { network: { vectorScore } }));
  assert.deepEqual(at("ce:second-guess"), [0, 0, 1, 1, 4, 4, 8, 8, 16, 16]);
  assert.deepEqual(at("vector"), [0, 0, 1, 1, 4, 4, 4, 4, 4, 4]);
  assert.equal(scoreBalls("ce:pointless-errand", { network: { vectorScore: 200 } }), 0);
  assert.equal(scoreBalls("ce:second-guess", {}), 0);
  assert.ok(CLASSES.includes("Chaos Engineer"));
});

test("they come on top of the usual balls, and nothing else changes", () => {
  const low = made("Chaos Engineer", 35), high = made("Chaos Engineer", 75);
  high.milestonesSeen = low.milestonesSeen = 9;
  const before = Object.fromEntries(lottery(low).map((e) => [e.id, e.balls]));
  for (const e of lottery(high)) {
    if (e.id === "ce:unpredictable") continue; // opened by the score
    assert.equal(e.balls - before[e.id], SCORE_ABILITIES[e.id] ? Math.min(8, SCORE_ABILITIES[e.id]) : 0, e.id);
  }
  assert.equal(ballsOf(high, "vector"), 5);
});

test("the score alone opens only Unpredictable, at 60%", () => {
  assert.equal(ballsOf(made("Chaos Engineer", 59), "ce:unpredictable"), 0);
  assert.equal(ballsOf(made("Chaos Engineer", 60), "ce:unpredictable"), 8); // 4 for the Class + 4
  const ready = made("Chaos Engineer", 35);
  ready.attributes.REA = { visible: true, dice: [6, 6, 6, 6] };
  assert.equal(ballsOf(ready, "ce:unpredictable"), 5); // Reaction 8 still works
  const c = made("Black Courier", 200);
  for (const id of ["joker", "vector", "ce:unpredictable", "ge:unwritten", "ce:black-swan"]) assert.equal(ballsOf(c, id), 0, id);
  assert.ok(ballsOf(c, "bc:off-the-books") >= 16);
});

test("every one of them exists", () => { for (const id of Object.keys(SCORE_ABILITIES)) assert.ok(abilityInfo(id).text, id); });
