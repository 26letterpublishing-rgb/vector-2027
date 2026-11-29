// Abilities: the Milestone lottery (balls) and the universal dice Abilities.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNIVERSAL, ballsAt, lottery, drawAbilities, abilityInfo, newDiceRun, addThrow, replayRun, checkOwners, dieUp, fusePartners,
} from "../public/js/engine/abilities.js";
import { rollingDice, makeDuelFighter } from "../public/js/engine/rules.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { ATTRIBUTES } from "../public/js/engine/config.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

const withRatings = (ratings, abilities = []) => ({
  name: "T",
  attributes: Object.fromEntries(ATTRIBUTES.map((k) => [k, { dice: dicePoolForRating(ratings[k] || 1), visible: true }])),
  abilities: abilities.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 })),
});

test("balls follow Jason's tables (Fusion 6–10, Explosions 13–16, Mastery 15–16)", () => {
  assert.deepEqual([5, 6, 7, 8, 9, 10, 16].map((r) => ballsAt("fusion", r)), [0, 1, 2, 4, 8, 16, 16]);
  assert.deepEqual([12, 13, 14, 15, 16].map((r) => ballsAt("explode", r)), [0, 1, 2, 4, 8]);
  assert.deepEqual([14, 15, 16].map((r) => ballsAt("mastery", r)), [0, 1, 2]);
  assert.equal(Object.keys(UNIVERSAL).length, 3);
});

test("the lottery holds every Ability the Ratings qualify for; owned ones leave it", () => {
  assert.deepEqual(lottery(withRatings({})), [], "a new character has no balls yet");
  const c = withRatings({ STR: 16, DEX: 7 });
  assert.deepEqual(lottery(c), [
    { id: "fusion:STR", balls: 16 }, { id: "explode:STR", balls: 8 }, { id: "mastery:STR", balls: 2 },
    { id: "fusion:DEX", balls: 2 },
  ]);
  const owned = withRatings({ STR: 16, DEX: 7 }, ["fusion:STR"]);
  assert.ok(!lottery(owned).some((e) => e.id === "fusion:STR"));
});

test("three different Abilities are drawn, weighted by balls; fewer when the lottery is small", () => {
  const c = withRatings({ STR: 16, DEX: 7 });
  const seq = [0, 0, 0];
  let i = 0;
  assert.deepEqual(drawAbilities(c, () => seq[i++]), ["fusion:STR", "explode:STR", "mastery:STR"]);
  // A draw near the top lands on the last ball (DEX Fusion).
  assert.equal(drawAbilities(c, () => 0.999, 1)[0], "fusion:DEX");
  assert.deepEqual(drawAbilities(withRatings({ WIL: 6 }), Math.random), ["fusion:WIL"]);
  assert.deepEqual(drawAbilities(withRatings({}), Math.random), []);
  // Weighting: STR Fusion (16 of 28 balls) comes first about 57% of the time.
  let n = 0;
  for (let k = 0; k < 4000; k++) if (drawAbilities(c, Math.random, 1)[0] === "fusion:STR") n++;
  assert.ok(Math.abs(n / 4000 - 16 / 28) < 0.04, `${n / 4000}`);
});

test("Mastery! makes every die of that Attribute one size bigger (d10→d12, d12→d20)", () => {
  assert.deepEqual([4, 6, 8, 10, 12, 20].map(dieUp), [6, 8, 10, 12, 20, 20]);
  const c = withRatings({ STR: 16, DEX: 5 }, ["mastery:STR"]);
  assert.deepEqual(rollingDice(c, "STR"), [12, 12, 12, 12]);
  assert.deepEqual(rollingDice(c, "DEX"), dicePoolForRating(5), "other Attributes unchanged");
});

test("Die Fusion: matching pairs of that Attribute fuse once into one die worth both", () => {
  const c = withRatings({ DEX: 8 }, ["fusion:DEX"]);
  const run = addThrow(newDiceRun([6, 6, 6, 6, 12], ["DEX", "DEX", "DEX", "DEX", null]), c, [5, 5, 5, 2, 5]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [10, 5, 5, 2], "two 5s → 10; the third 5 stays; the Exertion 5 never fuses");
  assert.equal(run.pending, null);
  const without = addThrow(newDiceRun([6, 6], ["DEX", "DEX"]), withRatings({ DEX: 8 }), [5, 5]);
  assert.deepEqual(without.values, [5, 5]);
});

test("Dice Explosions!: a max die sprouts one size bigger, joins the pool, and can chain to d20", () => {
  const c = withRatings({ REA: 14 }, ["explode:REA"]);
  const run = newDiceRun([10, 8, 12], ["REA", "REA", null]);
  addThrow(run, c, [10, 3, 12]);
  assert.deepEqual(run.pending, { sides: [12], owners: ["REA"] }, "the Exertion d12 on 12 doesn't explode");
  addThrow(run, c, [12]);
  assert.deepEqual(run.pending.sides, [20]);
  addThrow(run, c, [7]);
  assert.equal(run.pending, null);
  assert.deepEqual(run.values, [10, 3, 12, 12, 7]);
  assert.ok(replayRun(c, [10, 8, 12], ["REA", "REA", null], [[10, 3, 12], [12], [7]]));
  assert.equal(replayRun(c, [10, 8, 12], ["REA", "REA", null], [[10, 3, 12]]), null, "unfinished explosions are refused");
  assert.equal(replayRun(c, [10, 8, 12], ["REA", "REA", null], [[11, 3, 12]]), null, "an impossible die is refused");
});

test("a sprouted die fuses with an unfused die already in the pool", () => {
  const c = withRatings({ DEX: 16 }, ["fusion:DEX", "explode:DEX"]);
  const run = newDiceRun([6, 6, 12], ["DEX", "DEX", null]);
  addThrow(run, c, [3, 6, 3]);
  assert.deepEqual(run.pending.sides, [8]);
  assert.deepEqual(run.values, [3, 6, 3], "the Exertion 3 never fuses");
  assert.deepEqual(fusePartners(run, c), [{ group: "DEX", value: 3 }, { group: "DEX", value: 6 }]);
  addThrow(run, c, [3]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [6, 6, 3], "d6 3 + sprouted d8 3 → 6; the d6 6 and Exertion 3 stay");
  assert.equal(run.fused[0].withPool, true);
  // A fused die is out: only one waiting die of a value can take a new match.
  const r2 = newDiceRun([6, 6, 6], ["DEX", "DEX", "DEX"]);
  addThrow(r2, c, [6, 6, 2]);
  addThrow(r2, c, [2, 2]);
  assert.deepEqual(r2.values.sort((a, b) => b - a), [12, 4, 2], "6+6 → 12; the 2 waiting pairs with the first new 2; the last 2 stays");
});

test("fused max dice still explode (2d6 on 6 → a 12, plus 2d8); Aim's PER dice follow PER", () => {
  const c = withRatings({ DEX: 16, PER: 16 }, ["fusion:DEX", "explode:DEX", "explode:PER"]);
  const jason = addThrow(newDiceRun([6, 6], ["DEX", "DEX"]), c, [6, 6]);
  assert.deepEqual(jason.values, [12]);
  assert.deepEqual(jason.pending, { sides: [8, 8], owners: ["DEX", "DEX"] });
  const owners = checkOwners({ attribute: "DEX", count: 2, extra: { attribute: "PER", count: 1 }, exertion: 1 });
  assert.deepEqual(owners, ["DEX", "DEX", "PER", null]);
  const run = addThrow(newDiceRun([10, 10, 10, 12], owners), c, [10, 10, 10, 12]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [20, 12, 10]);
  assert.deepEqual(run.pending, { sides: [12, 12, 12], owners: ["DEX", "DEX", "PER"] });
});

test("in combat an exploded To-Hit throws the new dice before the Dodge", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 1 });
  john.abilities = [{ id: "explode:DEX", name: "DEX Dice Explosions!", milestone: 1 }];
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  // Same set-up as combat.test.js's Punch test.
  for (let t = 0; t < 16.8 - 1e-9; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  assert.equal(combat.choose("john", { id: "punch" }).ok, true);
  combat.choose("op", { id: "move", dest: hexCenter(board, { col: 0, row: 2 }) });
  combat.unit("op").action.timing.execution = 30;
  for (let t = 0; t < 4.01 - 1e-9; t += 0.05) combat.advance(Math.min(0.05, 4.01 - t));
  const p = combat.state.pending;
  assert.equal(p.step, "attack-exertion");
  combat.chooseExertion(false);
  assert.deepEqual(combat.rollSpec().sides, [4]);
  assert.equal(combat.rollPreview([4]), 4 + 1 + 2, "preview counts what's rolled so far");
  combat.submitRoll([4]);
  assert.equal(p.step, "attack-roll", "still rolling: the d4 exploded");
  assert.deepEqual(combat.rollSpec().sides, [6]);
  assert.equal(combat.rollSpec().sprouts, true);
  combat.submitRoll([3]);
  assert.equal(p.attack.check.total, 4 + 3 + 1 + 2, "keep the top two of d4=4 and d6=3, + Melee 1 + Punch 2");
  assert.equal(p.step, "defense-exertion");
  assert.equal(p.diceRun, undefined);
});

test("saved files keep an Ability's id (its effect) and old placeholder names", () => {
  const c = makeDuelFighter({ id: "pc-x", name: "X", team: "pc", rating: 3 });
  c.abilities = [{ id: "mastery:STR", name: "whatever", milestone: 2 }, { name: "Ability 1", milestone: 1 }];
  assert.deepEqual(cleanCharacter(c).abilities, [
    { id: "mastery:STR", name: "STR Mastery!", milestone: 2 },
    { name: "Ability 1", milestone: 1 },
  ]);
});
