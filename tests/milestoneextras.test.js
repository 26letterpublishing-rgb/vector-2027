// Rarity Detector and One Free Reroll (Jason, 2026-12-02).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { lottery, rarityWord, rerollOptions, abilityInfo } from "../public/js/engine/abilities.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const pc = () => { const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 }); c.abilities = []; for (const k of Object.keys(c.skills)) c.skills[k] = 0; return c; };
const ballsOf = (c, id) => lottery(c).find((e) => e.id === id)?.balls;

test("rarity words from balls", () => {
  assert.deepEqual([1, 2, 3, 4, 9, 10, 32].map(rarityWord), ["Rare", "Uncommon", "Uncommon", "Common", "Common", "Frequent", "Frequent"]);
  assert.equal(rarityWord(0), null);
});

test("Rarity Detector's balls: INT 5-8, Gambling 1-3, Intuition 1-3, added up", () => {
  const c = pc();
  assert.equal(ballsOf(c, "rarity-detector"), undefined);
  c.attributes.INT.dice = dicePoolForRating(5);
  assert.equal(ballsOf(c, "rarity-detector"), 1);
  c.attributes.INT.dice = dicePoolForRating(8); c.skills.Gambling = 3; c.skills.Intuition = 3;
  assert.equal(ballsOf(c, "rarity-detector"), 8 + 4 + 8);
});

test("One Free Reroll's balls: CHA 4-7, Persuade 1-3, Gambling 1-3", () => {
  const c = pc();
  c.attributes.CHA.dice = dicePoolForRating(3);
  assert.equal(ballsOf(c, "one-free-reroll"), undefined);
  c.attributes.CHA.dice = dicePoolForRating(4);
  assert.equal(ballsOf(c, "one-free-reroll"), 1);
  c.attributes.CHA.dice = dicePoolForRating(7); c.skills.Persuade = 3; c.skills.Gambling = 3;
  assert.equal(ballsOf(c, "one-free-reroll"), 8 + 4 + 4);
});

test("a reroll redraws once, keeps locked slots, never repeats the old offers", () => {
  const c = pc();
  c.skills.Melee = 3; c.skills.Firearms = 3; c.skills.Dodge = 3;
  const entry = { n: 1, options: lottery(c).slice(0, 3).map((e) => e.id) };
  assert.equal(entry.options.length, 3);
  assert.equal(rerollOptions(c, entry), null, "needs the Ability");
  c.abilities = [{ id: "one-free-reroll" }, { id: "lock-on" }];
  const out = rerollOptions(c, entry, [1]);
  assert.equal(out.options[1], entry.options[1], "locked slot kept");
  assert.deepEqual(out.locked, [1]);
  for (const [i, id] of out.options.entries()) if (i !== 1) assert.ok(!entry.options.includes(id), "a new card");
  assert.equal(rerollOptions(c, { ...entry, rerolled: true }), null, "only once");
  c.abilities = [{ id: "one-free-reroll" }];
  assert.deepEqual(rerollOptions(c, entry, [1]).locked, [], "locks need Lock-On");
});
