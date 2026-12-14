// The details shown before a Milestone Ability is chosen (Jason, 2026-12-14).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ABILITY_DETAILS, GAME_WORDS, WORDS_SHOWN, abilityDetails } from "../public/js/engine/abilitydetails.js";
import { CLASS_ABILITIES, SKILL_ABILITIES, UNIVERSAL, milestoneXp, newDiceRun, addThrow } from "../public/js/engine/abilities.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

test("every universal Ability has how to use it and an example; no leftovers", () => {
  const kinds = [...Object.keys(UNIVERSAL), ...Object.keys(SKILL_ABILITIES)];
  for (const k of kinds) {
    const d = abilityDetails(UNIVERSAL[k] ? `${k}:DEX` : k);
    assert.ok(d.text && d.use && d.example, k);
    assert.ok(!/\{A\}|undefined|unlocks at|coming soon/i.test(JSON.stringify(d)), k);
    assert.ok(d.words.length <= WORDS_SHOWN, k);
  }
  for (const k of Object.keys(ABILITY_DETAILS)) assert.ok(kinds.includes(k), `${k} is a real Ability`);
});

test("Class Abilities still show their own text, and only words they use are explained", () => {
  for (const list of Object.values(CLASS_ABILITIES)) for (const e of list) {
    const d = abilityDetails(e.id);
    assert.equal(d.text, e.text);
    for (const [w] of d.words) assert.match(d.text + d.rules.join(" "), GAME_WORDS.find((g) => g[0] === w)[1]);
  }
});

test("the examples match the rules", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  c.abilities = [{ id: "brutal-fusion" }, { id: "fusion:DEX" }];
  const brutal = addThrow(newDiceRun([8, 8, 6], [null, null, null], { damage: true, brutal: { fuse: true } }), c, [5, 5, 2]);
  assert.equal(brutal.values.reduce((a, b) => a + b), 22);
  assert.deepEqual(addThrow(newDiceRun([6, 6, 6], ["DEX", "DEX", "DEX"]), c, [5, 5, 3]).values, [10, 3]);
  assert.match(ABILITY_DETAILS["well-rounded"].example, new RegExp(`get ${milestoneXp(5)} XP`));
  c.skills = { ...c.skills, Dodge: 4, Composure: 5 };
  assert.match(abilityDetails("guard-up", c).you, /add 11/);
  assert.match(abilityDetails("poise", c).you, /2 Poise points/);
});
