// Abilities: the Milestone lottery (balls) and the universal dice Abilities.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNIVERSAL, ballsAt, lottery, drawAbilities, abilityInfo, newDiceRun, addThrow, replayRun, checkOwners, dieUp, fusePartners,
} from "../public/js/engine/abilities.js";
import { rollingDice, makeDuelFighter, computeDamage, damageMultipliers, moveSpeed } from "../public/js/engine/rules.js";
import { brutalOf, powerAbilityFor, poiseMax, masteryUp, rerollCost, clampShowstopper, SKILL_ABILITIES } from "../public/js/engine/abilities.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { ATTRIBUTES, CONFIG } from "../public/js/engine/config.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

// Guard Up and the mini Abilities are in every lottery; owning them keeps these tests about Ratings.
const QUIET = ["guard-up", ...Object.keys(SKILL_ABILITIES).filter((id) => SKILL_ABILITIES[id].mini)];
const withRatings = (ratings, abilities = []) => ({
  name: "T",
  attributes: Object.fromEntries(ATTRIBUTES.map((k) => [k, { dice: dicePoolForRating(ratings[k] || 1), visible: true }])),
  abilities: abilities.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 })),
});

test("balls follow Jason's tables (Fusion 6–10, Explosions 13–16, Mastery 12–16)", () => {
  assert.deepEqual([5, 6, 7, 8, 9, 10, 16].map((r) => ballsAt("fusion", r)), [0, 1, 2, 4, 8, 16, 16]);
  assert.deepEqual([12, 13, 14, 15, 16].map((r) => ballsAt("explode", r)), [0, 1, 2, 4, 8]);
  assert.deepEqual([11, 12, 13, 14, 15, 16, 20].map((r) => ballsAt("mastery", r)), [0, 1, 2, 4, 8, 16, 16]);
  assert.equal(Object.keys(UNIVERSAL).length, 3);
});

test("the lottery holds every Ability the Ratings qualify for; owned ones leave it", () => {
  // Guard Up (2026-12-01) is in every lottery from the start; the rest come from Ratings.
  // Plus the mini Abilities (2026-12-01): 2 balls each (Quick Recovery 1), for everyone.
  const fresh = lottery(withRatings({}));
  assert.deepEqual(fresh.filter((e) => !SKILL_ABILITIES[e.id]?.mini), [{ id: "guard-up", balls: 32 }], "a new character: Guard Up and the minis");
  assert.ok(fresh.filter((e) => SKILL_ABILITIES[e.id]?.mini).every((e) => e.balls <= 2));
  const c = withRatings({ STR: 16, DEX: 7 }, QUIET);
  assert.deepEqual(lottery(c), [
    { id: "fusion:STR", balls: 16 }, { id: "explode:STR", balls: 8 }, { id: "mastery:STR", balls: 16 },
    { id: "fusion:DEX", balls: 2 }, { id: "stagger", balls: 2 }, { id: "carnage", balls: 1 },
  ]);
  const owned = withRatings({ STR: 16, DEX: 7 }, ["fusion:STR", ...QUIET]);
  assert.ok(!lottery(owned).some((e) => e.id === "fusion:STR"));
});

test("three different Abilities are drawn, weighted by balls; fewer when the lottery is small", () => {
  const c = withRatings({ STR: 16, DEX: 7 }, QUIET);
  const seq = [0, 0, 0];
  let i = 0;
  assert.deepEqual(drawAbilities(c, () => seq[i++]), ["fusion:STR", "explode:STR", "mastery:STR"]);
  // A draw near the top lands on the last ball (Carnage, from DEX 7).
  assert.equal(drawAbilities(c, () => 0.999, 1)[0], "carnage");
  assert.deepEqual(drawAbilities(withRatings({ WIL: 6, PER: 1 }, [...QUIET, "deep-breath"]), Math.random).sort(), ["adrenaline", "energy", "fusion:WIL"]);
  assert.deepEqual(drawAbilities(withRatings({}, QUIET), Math.random), []);
  // Weighting: STR Fusion (16 of 45 balls) comes first about 36% of the time.
  let n = 0;
  for (let k = 0; k < 4000; k++) if (drawAbilities(c, Math.random, 1)[0] === "fusion:STR") n++;
  assert.ok(Math.abs(n / 4000 - 16 / 45) < 0.04, `${n / 4000}`);
});

test("Mastery! no longer changes what is rolled (Jason, 2026-12-22: it unlocks buying d12s)", () => {
  assert.deepEqual([4, 6, 8, 10, 12, 20].map(dieUp), [6, 8, 10, 12, 20, 20]);
  const c = withRatings({ STR: 16, DEX: 5 }, ["mastery:STR"]);
  assert.deepEqual(rollingDice(c, "STR"), [10, 10, 10, 10]);
  assert.deepEqual(rollingDice(c, "DEX"), dicePoolForRating(5), "other Attributes unchanged");
});

test("Die Fusion: matching pairs of that Attribute fuse once into one die worth both", () => {
  const c = withRatings({ DEX: 8 }, ["fusion:DEX"]);
  const run = addThrow(newDiceRun([6, 6, 6, 6, 12], ["DEX", "DEX", "DEX", null]), c, [5, 5, 5, 2, 5]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [10, 5, 5, 2], "two 5s → 10; the third 5 stays; a die of no Attribute never fuses");
  assert.equal(run.pending, null);
  const without = addThrow(newDiceRun([6, 6], ["DEX", "DEX"]), withRatings({ DEX: 8 }), [5, 5]);
  assert.deepEqual(without.values, [5, 5]);
});

test("Dice Explosions!: a max die sprouts one size bigger, joins the pool, and can chain to d20", () => {
  const c = withRatings({ REA: 14 }, ["explode:REA"]);
  const run = newDiceRun([10, 8, 12], ["REA", "REA", null]);
  addThrow(run, c, [10, 3, 12]);
  assert.deepEqual(run.pending, { sides: [12], owners: ["REA"] }, "a die of no Attribute doesn't explode");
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
  assert.deepEqual(run.values, [3, 6, 3], "a die of no Attribute never fuses");
  assert.deepEqual(fusePartners(run, c), [{ group: "DEX", value: 3 }, { group: "DEX", value: 6 }]);
  addThrow(run, c, [3]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [6, 6, 3], "d6 3 + sprouted d8 3 → 6; the d6 6 and the other 3 stay");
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
  assert.deepEqual(owners, ["DEX", "DEX", "PER", "DEX"]);
  const run = addThrow(newDiceRun([10, 10, 10, 12], owners), c, [10, 10, 10, 12]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [20, 12, 10]);
  assert.deepEqual(run.pending, { sides: [12, 12, 12, 20], owners: ["DEX", "DEX", "PER", "DEX"] }, "the Exertion d12 on 12 explodes too");
});

test("Exertion d12s fuse and explode with the Attribute being rolled (Jason, 2026-12-23)", () => {
  const c = withRatings({ DEX: 16 }, ["fusion:DEX", "explode:DEX"]);
  const owners = checkOwners({ attribute: "DEX", count: 2, exertion: 2 });
  const pair = addThrow(newDiceRun([6, 6, 12, 12], owners, { exertion: 2 }), c, [5, 2, 5, 9]);
  assert.deepEqual(pair.values.sort((a, b) => b - a), [10, 9, 2], "a d6 5 and an Exertion 5 fuse");
  assert.deepEqual(pair.loose.map((d) => Boolean(d.exertion)), [false, true], "it keeps its own color");
  const max = addThrow(newDiceRun([6, 6, 12, 12], owners), c, [5, 2, 12, 12]);
  assert.deepEqual(max.values.sort((a, b) => b - a), [24, 5, 2]);
  assert.deepEqual(max.pending, { sides: [20, 20], owners: ["DEX", "DEX"] });
  const plain = addThrow(newDiceRun([6, 6, 12, 12], owners), withRatings({ DEX: 16 }), [5, 2, 12, 12]);
  assert.equal(plain.pending, null, "without the Abilities nothing changes");
  assert.deepEqual(plain.values, [5, 2, 12, 12]);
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
  const seen = [];
  combat.on((e) => seen.push(e.type));
  combat.submitRoll([4]);
  assert.ok(seen.includes("dice-explosion") && !seen.includes("explosion"), "a die exploding isn't a blast on the map");
  assert.equal(p.step, "attack-roll", "still rolling: the d4 exploded");
  assert.deepEqual(combat.rollSpec().sides, [6]);
  assert.equal(combat.rollSpec().sprouts, true);
  combat.submitRoll([3]);
  assert.equal(p.attack.check.total, 4 + 3 + 1 + 2, "keep the top two of d4=4 and d6=3, + Melee 1 + Punch 2");
  assert.equal(p.step, "defense-exertion");
  assert.equal(p.diceRun, undefined);
});

test("Broken Vessel Shot / Mega-Power Melee: Skill balls, Attribute requirements", () => {
  const c = withRatings({ PER: 3, DEX: 3, STR: 2 });
  c.skills = { Firearms: 4, Melee: 5 };
  const these = () => lottery(c).filter((e) => e.id === "broken-vessel" || e.id === "mega-melee");
  assert.deepEqual(these(), [{ id: "broken-vessel", balls: 4 }], "Mega-Power Melee needs STR 3");
  c.attributes.STR.dice = dicePoolForRating(3);
  assert.deepEqual(these(), [{ id: "broken-vessel", balls: 4 }, { id: "mega-melee", balls: 8 }]);
  c.skills.Melee = 6;
  assert.equal(these()[1].balls, 16);
  c.skills.Firearms = 1;
  assert.deepEqual(these().map((e) => e.id), ["mega-melee"], "Firearms 2 unlocks it");
  assert.equal(abilityInfo("broken-vessel").name, "Broken Vessel Shot");
  assert.equal(powerAbilityFor({ kind: "gun", rocket: true }), null, "not for rocket launchers");
  assert.equal(powerAbilityFor({ kind: "melee" }), "mega-melee");
});

test("each Exertion point adds +0.5 to its own multiplier, a separate slam (a burst halves it)", () => {
  const plain = computeDamage({ raw: 10, strRating: 3, targetPhase: "decision" });
  assert.equal(plain.str, 1.6);
  const two = computeDamage({ raw: 10, strRating: 3, targetPhase: "decision", boost: 1, boostName: "Mega-Power Melee" });
  assert.equal(two.str, 1.6, "STR unchanged");
  assert.equal(two.power, 2);
  assert.equal(two.applied, 32, "10 × 1.6 × 2");
  assert.deepEqual(damageMultipliers(two, "decision").map((m) => [m.label, m.value]), [["Strength", 1.6], ["Mega-Power Melee", 2]]);
  assert.equal(computeDamage({ raw: 10, strRating: 3, targetPhase: "decision", boost: 0.5, halve: true }).power, 1.25);
});

test("in combat the Exertion is chosen at Roll for Me on the damage", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 3 });
  john.abilities = [{ id: "mega-melee", name: "Mega-Power Melee", milestone: 1 }];
  john.attributes.WIL.dice = [4, 4, 4, 4]; // WIL 4: 2 Exertion to spend
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  for (let t = 0; t < 30 && combat.state.pending?.unitId !== "john"; t += 0.05) combat.advance(0.05);
  assert.equal(combat.choose("john", { id: "punch" }).ok, true);
  for (let t = 0; t < 30 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "op") combat.choose("op", { id: "move", dest: hexCenter(board, { col: 2, row: 2 }) });
    if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  const p = combat.state.pending;
  combat.chooseExertion(false);
  combat.submitRoll([4, 4, 4]);
  combat.chooseExertion(false);
  combat.submitRoll([1]);
  assert.equal(p.step, "damage-confirm");
  assert.equal(combat.damagePowerFor().name, "Mega-Power Melee");
  const before = john.exertion.current;
  combat.confirmDamageRoll(2);
  assert.equal(john.exertion.current, before - 2);
  assert.deepEqual(p.damageBoost, { points: 2, name: "Mega-Power Melee" });
  const dmg = combat.attackDamage(john, p, 10);
  assert.equal(dmg.power, 2, "2 points → its own ×2");
  assert.equal(dmg.str, 1.6, "STR 3 stays ×1.6");
});

test("Stagger (DEX balls) and Poise Under Pressure (Composure balls) join the lottery", () => {
  const c = withRatings({ DEX: 8 });
  c.skills = { Composure: 3 };
  const ids = Object.fromEntries(lottery(c).map((e) => [e.id, e.balls]));
  assert.equal(ids.stagger, 4, "DEX 8 → 4 balls");
  assert.equal(ids.poise, 4, "Composure 3 → 4 balls");
  assert.equal(ballsAt("stagger", 12), 16);
  assert.equal(ballsAt("stagger", 3), 0);
  assert.equal(ballsAt("poise", 5), 16);
  assert.equal(abilityInfo("stagger").tag, "DEX Attribute");
  assert.equal(abilityInfo("poise").name, "Poise Under Pressure");
  const owner = withRatings({}, ["poise"]);
  owner.skills = { Composure: 5 };
  assert.equal(poiseMax(owner), 2, "1 Poise point per 2 levels of Composure");
});

// A punch from John (rating 3, Stagger) on OP, who is walking past.
function staggerDuel({ johnAbilities = ["stagger"], opAbilities = [], opComposure = 0, teams = ["pc", "npc"] } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: teams[0], rating: 3 });
  john.abilities = johnAbilities.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 }));
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: teams[1], rating: 1 });
  op.abilities = opAbilities.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 }));
  if (opComposure) op.skills.Composure = opComposure;
  op.hp.stability = 10; op.hp.core = 10;
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  // OP starts walking first (a slow walk: still in reach, in Execution ×1.5,
  // when the punch lands); then John punches.
  combat.unit("op").atb = 99.9;
  let punched = false;
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "op") {
      combat.choose("op", { id: "move", dest: hexCenter(board, { col: 1, row: 2 }) });
      combat.unit("op").action.timing.preparation = 0.1;
      combat.unit("op").action.timing.execution = 60;
    } else if (q?.type === "decision" && q.unitId === "john" && !punched) { combat.choose("john", { id: "punch", targetId: "op" }); punched = true; }
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  const p = combat.state.pending;
  combat.chooseExertion(false);
  combat.submitRoll([4, 4, 4]); // To-Hit 8 + 3 + 2 = 13 vs Dodge 1 + 1 − 2 = 0: critical
  combat.chooseExertion(false);
  combat.submitRoll([1]);
  return { combat, p, op: combat.unit("op") };
}

test("Stagger: a critical Punch stops the target's stopwatch for 2 s", () => {
  const { combat, p, op } = staggerDuel();
  assert.equal(p.outcome.critical, true);
  combat.confirmDamageRoll();
  combat.submitRoll([1]);
  assert.equal(op.phase, "decision", "the hit reached HP: interrupted");
  assert.ok(Math.abs(op.staggerUntil - combat.state.time - 2) < 1e-9);
  const atb = op.atb;
  combat.state.pending = null;
  combat.advance(1.5);
  assert.equal(op.atb, atb, "Decision meter stands still while Staggered");
  combat.advance(1);
  assert.ok(op.atb > atb, "and moves again once the 2 s are over");
});

test("Stagger: every NPC's critical Punch does it without the Ability; a PC still needs it (Jason, 2026-12-24)", () => {
  for (const [teams, staggers] of [[["npc", "pc"], true], [["pc", "npc"], false]]) {
    const { combat, p, op } = staggerDuel({ johnAbilities: [], teams });
    assert.equal(p.outcome.critical, true);
    combat.confirmDamageRoll();
    combat.submitRoll([1]);
    assert.equal((op.staggerUntil ?? 0) > combat.state.time, staggers, teams[0]);
  }
});

test("Poise Under Pressure: cancel the phase multiplier, then ignore the interrupt and the Stagger", () => {
  const { combat, p, op } = staggerDuel({ opAbilities: ["poise"], opComposure: 4 });
  assert.equal(combat.poiseLeft(op), 2);
  assert.equal(p.step, "poise-dodge", "failed Dodge in Execution (×1.5): offered");
  combat.answerPoise({ spend: true });
  assert.equal(p.step, "damage-confirm");
  assert.equal(combat.attackDamage(combat.unit("john").character, p, 10).phase, 1, "no ×1.5");
  combat.confirmDamageRoll();
  combat.submitRoll([1]);
  assert.equal(p.step, "poise-hit");
  assert.deepEqual(p.poiseOffer, ["interrupt", "stagger"]);
  combat.answerPoise({ ignore: ["interrupt", "stagger"] });
  assert.equal(combat.poiseLeft(op), 0, "only 1 point was left: the interrupt is ignored, the Stagger lands");
  assert.equal(op.phase, "execution", "still walking");
  assert.ok(op.staggerUntil > combat.state.time);
});

test("Momentum Attack: DEX balls, needs Athletics 3", () => {
  const c = withRatings({ DEX: 10 });
  c.skills = { Athletics: 2 };
  assert.ok(!lottery(c).some((e) => e.id === "momentum"), "Athletics 2: not yet");
  c.skills.Athletics = 3;
  assert.equal(lottery(c).find((e) => e.id === "momentum").balls, 4, "DEX 10 → 4 balls");
  assert.deepEqual([5, 6, 8, 12, 14, 16].map((r) => ballsAt("momentum", r)), [0, 1, 2, 8, 16, 16]);
  const d = computeDamage({ raw: 10, strRating: 1, targetPhase: "decision", momentum: 2, momentumHexes: 4 });
  assert.equal(d.applied, 20);
  assert.deepEqual(damageMultipliers(d, "decision").map((m) => [m.label, m.value]), [["Momentum (4 hexes)", 2]]);
});

test("Momentum Attack in a fight: Move 3 hexes, then Punch → ×1.75; anything in between loses it", () => {
  const board = createBoard({ cols: 10, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 3 });
  john.abilities = [{ id: "momentum", name: "Momentum Attack", milestone: 1 }];
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("op", { col: 5, row: 2 });
  combat.begin();
  const u = combat.unit("john");
  const until = (pred) => {
    for (let t = 0; t < 60 && !pred(); t += 0.05) {
      const q = combat.state.pending;
      if (q?.type === "decision" && q.unitId === "op") combat.choose("op", { id: "move", dest: hexCenter(board, { col: 5, row: 2 }) }) || combat.hold?.("op");
      if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
      combat.advance(0.05);
    }
  };
  until(() => combat.state.pending?.type === "decision" && combat.state.pending.unitId === "john");
  assert.equal(combat.choose("john", { id: "move", dest: hexCenter(board, { col: 4, row: 2 }) }).ok, true);
  until(() => u.action === null && u.phase === "decision" && combat.state.pending?.unitId === "john");
  assert.equal(u.momentum, 3, "arrived after 3 hexes");
  assert.equal(combat.choose("john", { id: "punch", targetId: "op" }).ok, true);
  assert.equal(u.action.momentumHexes, 3);
  assert.equal(u.momentum, 0, "used up");
  const p = { attackerId: "john", targetPhase: "decision", outcome: { critical: false }, profile: combat.punchProfile(john) };
  assert.equal(combat.attackDamage(john, p, 10).momentum, 1.75);
  // Cap: never more hexes than Move Speed.
  u.momentum = 99;
  combat.state.pending = { type: "decision", unitId: "john" };
  u.ready = true; u.phase = "decision"; u.action = null;
  combat.choose("john", { id: "punch", targetId: "op" });
  assert.equal(u.action.momentumHexes, moveSpeed(john));
});

test("Sprint: 2 s run-up, ×1.8 speed, Dodge +2 while running, then a coast during the next Recovery", () => {
  const c = withRatings({});
  c.skills = { Athletics: 4 };
  assert.equal(lottery(c).find((e) => e.id === "sprint").balls, 2, "Athletics 4 → 2 balls");
  assert.equal(ballsAt("sprint", 6), 8);

  const board = createBoard({ cols: 12, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 3 });
  john.abilities = [{ id: "sprint", name: "Sprint", milestone: 1 }];
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("op", { col: 6, row: 2 });
  combat.begin();
  const u = combat.unit("john");
  assert.ok(combat.availableActions("john").some((a) => a.id === "sprint"));
  assert.ok(!combat.availableActions("op").some((a) => a.id === "sprint"), "only with the Ability");
  const walk = combat.previewTiming("john", "move", hexCenter(board, { col: 5, row: 2 }));
  const run = combat.previewTiming("john", "sprint", hexCenter(board, { col: 5, row: 2 }));
  assert.equal(run.preparation.seconds, 2);
  assert.ok(Math.abs(run.execution.seconds - walk.execution.seconds / 1.8) < 1e-9);
  assert.equal(run.recovery?.seconds || 0, 0);

  for (let t = 0; t < 30 && combat.state.pending?.unitId !== "john"; t += 0.05) combat.advance(0.05);
  assert.equal(combat.choose("john", { id: "sprint", dest: hexCenter(board, { col: 5, row: 2 }) }).ok, true);
  assert.equal(u.action.sprint, true);
  // Dodge +2 only while running (Execution).
  assert.equal(combat.sprinting(u, "preparation"), false);
  assert.equal(combat.sprinting(u, "execution"), true);
  assert.equal(combat.dodgeModifier({ targetId: "john", targetPhase: "execution" }), CONFIG.dodgeModifierByPhase.execution + 2);
  for (let t = 0; t < 30 && !(u.phase === "decision" && u.action === null); t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "op") combat.choose("op", { id: "move", dest: hexCenter(board, { col: 6, row: 3 }) });
    if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  assert.ok(u.coast, "arrived from a Sprint: a coast is waiting");
  // A Move as the next action uses the coast up (a Move has no Recovery).
  u.coast = { heading: 0 };
  combat.state.pending = { type: "decision", unitId: "john" };
  u.ready = true;
  combat.choose("john", { id: "move", dest: hexCenter(board, { col: 4, row: 1 }) });
  assert.equal(u.action.coast, undefined, "a Move after a Sprint doesn't coast (no Recovery)");
  assert.equal(u.coast, null);
  // Coast directly: a Recovery with a coast heading moves at normal Move Speed and stops at the edge.
  u.action = { id: "draw", timing: { preparation: 0, execution: 0, recovery: 30 }, coast: { heading: 0 } };
  u.phase = "recovery"; u.elapsed = 0; u.pos = hexCenter(board, { col: 9, row: 2 });
  combat.coast(u, 1);
  const hexW = Math.sqrt(3) * board.radius;
  assert.ok(Math.abs(u.pos.x - (hexCenter(board, { col: 9, row: 2 }).x + (moveSpeed(john) / 3) * hexW)) < 1e-6, "normal Move Speed");
  combat.coast(u, 30);
  assert.equal(u.action.coast.stopped, true, "stops at the arena edge");
});

test("damage dice Abilities: their balls, and the ones that need another Ability wait for it", () => {
  assert.deepEqual([6, 8, 10, 12, 16].map((r) => ballsAt("carnage", r)), [1, 2, 4, 8, 8]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 9].map((r) => ballsAt("shrapnel", r)), [0, 1, 2, 4, 8, 16, 32, 32]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 9].map((r) => ballsAt("shatterpoint", r)), [0, 1, 2, 4, 8, 16, 32, 32]);
  // Brutal Fusion / Brutal Explosions: STR or PER, their balls add up; each needs its own kind of dice Ability.
  const brutal = (id, ratings, ability) => lottery(withRatings(ratings, [ability])).find((e) => e.id === id)?.balls || 0;
  for (const [id, own, other] of [["brutal-fusion", "fusion", "explode"], ["brutal-explosions", "explode", "fusion"]]) {
    assert.deepEqual([8, 9, 10, 11, 13, 15, 16].map((r) => brutal(id, { STR: r }, `${own}:PER`)), [0, 1, 1, 2, 4, 8, 8]);
    assert.equal(brutal(id, { STR: 16, PER: 16 }, `${own}:STR`), 16);
    assert.equal(brutal(id, { STR: 16, PER: 16 }, `${other}:STR`), 0);
    assert.equal(brutal(id, { STR: 16, PER: 16 }, `${own}:DEX`), 0);
  }
  const c = withRatings({ STR: 10, CHA: 12, DEX: 12 });
  c.skills = { Ordnance: 5, Mathematics: 6, Melee: 4, Firearms: 7 };
  const ids = () => lottery(c).map((e) => e.id);
  assert.ok(!ids().includes("shrapnel") && !ids().includes("shatterpoint") && !ids().some((id) => id.startsWith("brutal")), "need an explosion / fusion Ability first");
  assert.ok(["carnage", "wm-melee", "wm-firearms", "cascade"].every((id) => ids().includes(id)));
  c.abilities = [{ id: "explode:STR", name: "x", milestone: 1 }, { id: "fusion:INT", name: "y", milestone: 2 }];
  assert.ok(!ids().includes("shrapnel") && !ids().includes("shatterpoint"), "only the DEX ones open them");
  c.abilities = [{ id: "explode:DEX", name: "x", milestone: 1 }, { id: "fusion:DEX", name: "z", milestone: 1 }, { id: "fusion:STR", name: "y", milestone: 2 }];
  assert.ok(["shrapnel", "shatterpoint", "brutal-fusion"].every((id) => ids().includes(id)));
  assert.equal(masteryUp(10), 12);
  assert.equal(masteryUp(12), 12, "Weapon Mastery never makes a d20");
});

test("the damage dice plan: Weapon Mastery, Carnage, Shrapnel, Shatterpoint, then Critical Cascade doubles them", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 3 });
  op.abilities = ["wm-melee", "carnage", "shrapnel", "shatterpoint", "cascade"].map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 }));
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 1 });
  const combat = new Combat({ board, fighters: [op, john], rng: () => 0.25 });
  const katana = WEAPONS.katana;
  const p = {
    attackerId: "op", targetId: "john", outcome: { critical: true },
    attack: { check: { total: 45 } }, defense: { check: { total: 4 } },
    attackStats: { exploded: 2, fused: 2 },
    profile: combat.meleeProfile(op, katana, { twoHanded: true }),
  };
  const plan = combat.damageDicePlan(p);
  // 2d10 → 2d12; +8d12 (beat by 41); +2d12; +2d20; all doubled.
  assert.deepEqual(plan.dice, [...Array(4).fill(20), ...Array(24).fill(12)]);
  assert.equal(plan.notes.length, 5);
  // No critical: no doubling.
  const plain = combat.damageDicePlan({ ...p, outcome: { critical: false } });
  assert.equal(plain.dice.length, 14);
});

test("Brutal Fusion + Brutal Explosions: damage dice explode, and a fused pair counts double; alone, each does its half", () => {
  const c = withRatings({ STR: 10 }, ["brutal-fusion", "brutal-explosions"]);
  assert.deepEqual(brutalOf(c), { fuse: true, explode: true });
  const half = (id) => brutalOf(withRatings({}, [id]));
  const f = newDiceRun([8, 8, 8], ["DMG", "DMG", "DMG"], { damage: true, brutal: half("brutal-fusion") });
  addThrow(f, c, [5, 5, 8]);
  assert.deepEqual(f.values.sort((a, b) => b - a), [20, 8]);
  assert.equal(f.pending?.sides?.length || 0, 0, "Fusion alone: no explosions");
  const x = newDiceRun([8, 8, 8], ["DMG", "DMG", "DMG"], { damage: true, brutal: half("brutal-explosions") });
  addThrow(x, c, [5, 5, 8]);
  assert.deepEqual(x.values.sort((a, b) => b - a), [8, 5, 5], "Explosions alone: no fusions");
  assert.deepEqual(x.pending.sides, [10]);
  const run = newDiceRun([8, 8, 8], ["DMG", "DMG", "DMG"], { damage: true, brutal: brutalOf(c) });
  addThrow(run, c, [5, 5, 8]);
  assert.deepEqual(run.values.sort((a, b) => b - a), [20, 8], "5 + 5 → 20; the 8 stays");
  assert.deepEqual(run.pending.sides, [10], "the 8 on a d8 sprouts a d10");
  addThrow(run, c, [3]);
  assert.equal(run.values.reduce((s, v) => s + v, 0), 31);
  const none = addThrow(newDiceRun([8, 8], ["DMG", "DMG"], { damage: true, brutal: null }), c, [5, 5]);
  assert.deepEqual(none.values, [5, 5], "without Brutal Dice nothing fuses");
});

test("everyday Abilities: balls from several sources add up", () => {
  const c = withRatings({ CHA: 4 });
  c.skills = { Disguise: 3, Incognito: 1, Gambling: 2 };
  const balls = (id) => lottery(c).find((e) => e.id === id)?.balls || 0;
  assert.equal(balls("quick-change"), 2 + 4 + 1, "CHA 4 (2) + Disguise 3 (4) + Incognito 1 (1)");
  assert.equal(balls("practice-roll"), 1 + 2, "CHA 4 (1) + Gambling 2 (2)");
  assert.equal(abilityInfo("quick-change").tag, "CHA · Disguise · Incognito");
  const none = withRatings({});
  assert.ok(!lottery(none).some((e) => ["quick-change", "adrenaline", "practice-roll", "sidestep"].includes(e.id)));
  const step = withRatings({ REA: 6 });
  step.skills = { Composure: 2 };
  assert.equal(lottery(step).find((e) => e.id === "sidestep").balls, 4 + 2);
});

test("Practice Roll: the first check reroll each session costs 1", () => {
  const c = withRatings({}, ["practice-roll"]);
  assert.equal(rerollCost(c), 1);
  assert.equal(rerollCost(c, { check: false }), 2, "damage rolls aren't checks");
  c.practiceRollSpent = true;
  assert.equal(rerollCost(c), 2);
  assert.equal(rerollCost(withRatings({})), 2, "without the Ability");
});

test("Quick Change halves armor time; Adrenaline adds 2 Exertion at the start (capped)", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 6 });
  john.abilities = [{ id: "adrenaline", name: "Adrenaline", milestone: 1 }, { id: "quick-change", name: "Quick Change", milestone: 1 }];
  john.items = [{ kind: "Armor", name: "Vest", amount: 1, uid: "vest", slot: "chest", color: null, points: [{ shape: "shell", threshold: 3 }] }];
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25, carryOver: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 6, row: 3 });
  john.exertion.current = 0;
  combat.begin();
  assert.equal(john.exertion.current, 2, "0 + 2");
  for (let t = 0; t < 30 && combat.state.pending?.unitId !== "john"; t += 0.05) combat.advance(0.05);
  assert.equal(combat.choose("john", { id: "armor", slot: "chest", uid: "vest" }).ok, true);
  assert.equal(combat.unit("john").action.timing.recovery, 5);
});

test("Sidestep: after a Dodge, hop to an open neighboring hex, never through a wall", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 1 });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  op.abilities = [{ id: "sidestep", name: "Sidestep", milestone: 1 }];
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("op", { col: 3, row: 2 });
  const u = combat.unit("op");
  const all = combat.sidestepHexes(u);
  assert.equal(all.length, 6);
  // A wall between OP and the hex to the east: that hex isn't offered.
  const east = all.find((h) => h.col === 4 && h.row === 2) || all.find((h) => h.col === 4);
  const a = hexCenter(board, { col: 3, row: 2 });
  const b = hexCenter(board, east);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const px = (-dy / len) * 30, py = (dx / len) * 30;
  board.walls = [{ id: "w1", type: "wall", a: { x: mid.x + px, y: mid.y + py }, b: { x: mid.x - px, y: mid.y - py } }];
  const blocked = combat.sidestepHexes(u);
  assert.equal(blocked.length, 5);
  assert.ok(!blocked.some((h) => h.col === east.col && h.row === east.row), "no hopping through the wall");
  // The hop itself.
  combat.state.pending = { type: "resolution", step: "sidestep", attackerId: "john", targetId: "op" };
  combat.unit("john").awaitingResolution = true;
  const to = blocked[0];
  assert.equal(combat.answerSidestep(to).ok, true);
  assert.deepEqual(combat.hexOf(u), to);
  assert.equal(combat.answerSidestep(to).ok, false, "once only");
});

test("Showstopper: CHA + Persuade balls; the GM's ×1.0–×1.5 is its own multiplier", () => {
  const c = withRatings({ CHA: 5 });
  c.skills = { Persuade: 2 };
  assert.equal(lottery(c).find((e) => e.id === "showstopper").balls, 2 + 4);
  assert.equal(clampShowstopper(1.37), 1.4);
  assert.equal(clampShowstopper(3), 1.5);
  assert.equal(clampShowstopper(0.2), 1);
  const d = computeDamage({ raw: 10, strRating: 1, targetPhase: "decision", show: 1.4 });
  assert.equal(d.applied, 14);
  assert.deepEqual(damageMultipliers(d, "decision").map((m) => [m.label, m.value]), [["Showstopper", 1.4]]);

  // In a fight: set in the Dodge window, or the GM gets a step of its own.
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 3 });
  john.abilities = [{ id: "showstopper", name: "Showstopper", milestone: 1 }];
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  const p = { type: "resolution", attackerId: "john", targetId: "op" };
  assert.equal(combat.afterHitStep(p), "showstopper", "not set yet: the GM's own step");
  combat.state.pending = { ...p, step: "showstopper" };
  assert.equal(combat.setShowstopper(1.3).ok, true);
  assert.equal(combat.state.pending.step, "damage-confirm");
  assert.equal(combat.state.pending.showstopper, 1.3);
  assert.equal(combat.afterHitStep(combat.state.pending), "damage-confirm", "set: straight on to the damage");
});

test("Anticipation: Decision fills during Recovery (II: from Execution); II needs I", () => {
  const c = withRatings({ REA: 14 });
  c.skills = { Awareness: 5, Composure: 6 };
  const ids = () => Object.fromEntries(lottery(c).map((e) => [e.id, e.balls]));
  assert.equal(ids().anticipation, 4 + 4);
  assert.equal(ids()["anticipation-2"], undefined, "needs Anticipation first");
  c.abilities = [{ id: "anticipation", name: "Anticipation", milestone: 1 }];
  assert.equal(ids()["anticipation-2"], 4 + 4);

  const run = (ids2) => {
    const board = createBoard({ cols: 8, rows: 5 });
    const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 1 });
    john.abilities = ids2.map((id) => ({ id, name: id, milestone: 1 }));
    const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
    const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
    combat.place("john", { col: 1, row: 1 });
    combat.place("op", { col: 6, row: 3 });
    combat.begin();
    const u = combat.unit("john");
    // A Reload: all Recovery (6 s), no gun needed for the timing test.
    u.action = { id: "reload", timing: { preparation: 0, execution: 2, recovery: 6 } };
    u.phase = "execution"; u.elapsed = 0; u.atb = 0; u.ready = false;
    combat.unit("op").phase = "recovery"; combat.unit("op").action = { id: "x", timing: { recovery: 999 } };
    combat.advance(2 + 6 + 0.01);
    return { combat, u };
  };
  const plain = run([]);
  assert.ok(plain.u.atb < 1, "without it: Decision starts at 0 after Recovery");
  const one = run(["anticipation"]);
  const rate = 100 / 16.7; // about 6% a second at Rating 1
  assert.ok(Math.abs(one.u.atb - 6 * rate) < 3, `Recovery's 6 s already filled ~36% (${one.u.atb})`);
  const two = run(["anticipation", "anticipation-2"]);
  assert.ok(Math.abs(two.u.atb - 8 * rate) < 3, `Execution + Recovery, 8 s, ~48% (${two.u.atb})`);
});

test("Jidōhanbaiki: INT + Gambling balls", () => {
  const c = withRatings({ INT: 10 });
  c.skills = { Gambling: 5 };
  assert.equal(lottery(c).find((e) => e.id === "jidohanbaiki").balls, 4 + 4);
  assert.equal(abilityInfo("jidohanbaiki").name, "Jidōhanbaiki");
  assert.equal(abilityInfo("jidohanbaiki").tag, "INT · Gambling");
});

test("Lock-On: INT + Mechanics balls", () => {
  const c = withRatings({ INT: 6 });
  c.skills = { Mechanics: 3 };
  assert.equal(lottery(c).find((e) => e.id === "lock-on").balls, 4 + 2);
  const top = withRatings({ INT: 12 });
  top.skills = { Mechanics: 6 };
  assert.equal(lottery(top).find((e) => e.id === "lock-on").balls, 8 + 4);
  assert.equal(abilityInfo("lock-on").tag, "INT · Mechanics");
});

test("Lock-On: locked Abilities keep their slot; the rest are drawn without them", async () => {
  const { drawWithLocks, locksFrom } = await import("../public/js/engine/abilities.js");
  const c = withRatings({ INT: 16, STR: 16, AGI: 16, END: 16 }, ["lock-on"]);
  c.skills = { Mechanics: 4, Gambling: 5 };
  c.lockedAbilities = { 1: "jidohanbaiki" };
  for (let i = 0; i < 30; i += 1) {
    const { options, locked } = drawWithLocks(c);
    assert.equal(options[1], "jidohanbaiki");
    assert.deepEqual(locked, [1]);
    assert.equal(new Set(options).size, options.length, "no Ability twice");
  }
  // Without Lock-On the locks do nothing.
  const plain = { ...c, abilities: [] };
  assert.deepEqual(drawWithLocks(plain, () => 0.5).locked, []);
  // Taking a locked Ability ends its lock; the others stay.
  assert.deepEqual(locksFrom(["a", "b", "c"], [0, 2], "c"), { 0: "a" });
  assert.deepEqual(locksFrom(["a", "b", "c"], [5, "x"], "xp"), {});
});

test("Lock-On: the GM keeps a player's locks (one per slot) and drops the one they took", async () => {
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const store = {};
  globalThis.localStorage ??= { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const host = Object.create(LobbyHost.prototype);
  const c = withRatings({ INT: 10 }, ["lock-on"]);
  host.characters = { p1: c };
  host.save = () => {}; host.send = () => {}; host.broadcast = () => {}; host.onChange = () => {};
  c.pendingMilestones = [{ n: 1, options: ["a", "b", "c"] }];
  host.chooseMilestone("p1", { n: 1, pick: "xp", locks: [0, 2] });
  assert.deepEqual(c.lockedAbilities, { 0: "a", 2: "c" });
  c.pendingMilestones = [{ n: 2, options: ["a", "d", "c"], locked: [0, 2] }];
  host.chooseMilestone("p1", { n: 2, pick: "xp", locks: [2] });
  assert.deepEqual(c.lockedAbilities, { 2: "c" }, "unlocking slot 0 ends that lock");
});

test("Quick Aim I–V: PER + Firearms balls, each needs the level before", () => {
  const c = withRatings({ PER: 6 });
  c.skills = { Firearms: 3 };
  const ids = () => lottery(c).map((e) => e.id).filter((id) => id.startsWith("quick-aim"));
  assert.equal(lottery(c).find((e) => e.id === "quick-aim-1").balls, 4 + 2);
  assert.deepEqual(ids(), ["quick-aim-1"]);
  const top = withRatings({ PER: 16 }, ["quick-aim-1"]);
  top.skills = { Firearms: 10 };
  const owned = (n) => { top.abilities = Array.from({ length: n }, (_, i) => ({ id: `quick-aim-${i + 1}`, name: "x" })); };
  for (let n = 1; n <= 4; n += 1) {
    owned(n);
    assert.deepEqual(lottery(top).map((e) => e.id).filter((id) => id.startsWith("quick-aim")), [`quick-aim-${n + 1}`]);
  }
  owned(1);
  assert.equal(lottery(top).find((e) => e.id === "quick-aim-2").balls, 8 + 4, "PER 11+ and Firearms 6+");
  assert.equal(abilityInfo("quick-aim-3").name, "Quick Aim III");
});

test("a locked or waiting Ability never unlocks the next level early (no Quick Aim I + II together)", async () => {
  const { drawWithLocks } = await import("../public/js/engine/abilities.js");
  const c = withRatings({ PER: 16 }, ["lock-on"]);
  c.skills = { Firearms: 10 };
  const hasNext = (ids) => ids.includes("quick-aim-2");
  // Lock-On: Quick Aim I locked in a slot.
  c.lockedAbilities = { 0: "quick-aim-1" };
  for (let i = 0; i < 300; i += 1) {
    const { options } = drawWithLocks(c);
    assert.equal(options[0], "quick-aim-1");
    assert.ok(!hasNext(options), "Quick Aim II needs Quick Aim I owned, not just locked");
  }
  // Two unanswered Milestones: Quick Aim I waiting in the first one.
  delete c.lockedAbilities;
  for (let i = 0; i < 300; i += 1) {
    const { options } = drawWithLocks(c, Math.random, 3, ["quick-aim-1"]);
    assert.ok(!options.includes("quick-aim-1"), "not offered twice");
    assert.ok(!hasNext(options), "and Quick Aim II can't come up yet");
  }
  // A lock already showing in a waiting Milestone isn't repeated in the next one.
  c.lockedAbilities = { 1: "quick-aim-1" };
  assert.ok(!drawWithLocks(c, Math.random, 3, ["quick-aim-1"]).options.includes("quick-aim-1"));
});

test("Quick Aim: each level takes 0.25 s off every Aim", async () => {
  const { aimSecondsFor, gunTiming } = await import("../public/js/engine/rules.js");
  const c = withRatings({ PER: 6, DEX: 3 });
  const pistol = Object.values(WEAPONS).find((w) => w.kind === "gun" && !w.splash);
  const base = gunTiming(c, pistol, { aims: 0 }).preparation.seconds;
  assert.equal(aimSecondsFor(c), 1.5);
  for (let n = 1; n <= 5; n += 1) {
    c.abilities = Array.from({ length: n }, (_, i) => ({ id: `quick-aim-${i + 1}`, name: "x" }));
    assert.equal(aimSecondsFor(c), 1.5 - 0.25 * n);
    assert.ok(Math.abs(gunTiming(c, pistol, { aims: 4 }).preparation.seconds - base - 4 * (1.5 - 0.25 * n)) < 1e-9);
  }
});

test("Ban Hammer: INT + Self-Control + Disarm balls", () => {
  const c = withRatings({ INT: 4 });
  c.skills = { "Self-Control": 3, Disarm: 2 };
  assert.equal(lottery(c).find((e) => e.id === "ban-hammer").balls, 2 + 2 + 1);
  assert.equal(abilityInfo("ban-hammer").tag, "INT · Self-Control · Disarm");
});

test("Ban Hammer: banned Abilities leave the lottery until nothing else is left", () => {
  const c = withRatings({ INT: 16 });
  const ids = lottery(c).map((e) => e.id);
  c.bannedAbilities = [ids[0], ids[1]];
  const after = lottery(c).map((e) => e.id);
  assert.ok(!after.includes(ids[0]) && !after.includes(ids[1]));
  assert.equal(after.length, ids.length - 2);
  // Take every other Ability: the banned ones come back.
  c.abilities = ids.slice(2).map((id) => ({ id, name: id }));
  assert.deepEqual(lottery(c).map((e) => e.id).sort(), [ids[0], ids[1]].sort());
});

test("Ban Hammer: bans add up to 10 at most, never the pick; a banned card loses its lock", async () => {
  const { applyMilestoneMarks, bansLeft, BAN_LIMIT } = await import("../public/js/engine/abilities.js");
  const c = withRatings({}, ["ban-hammer", "lock-on"]);
  applyMilestoneMarks(c, ["a", "b", "c"], "b", { bans: ["a", "b", "z"], locks: [0, 2] });
  assert.deepEqual(c.bannedAbilities, ["a"], "only offered cards, never the one taken");
  assert.deepEqual(c.lockedAbilities, { 2: "c" }, "the banned card's lock is dropped");
  c.bannedAbilities = Array.from({ length: 9 }, (_, i) => `x${i}`);
  applyMilestoneMarks(c, ["d", "e", "f"], "xp", { bans: ["d", "e", "f"] });
  assert.equal(c.bannedAbilities.length, BAN_LIMIT);
  assert.equal(bansLeft(c), 0);
  // Taking a banned Ability later (once it's back) frees its ban.
  c.abilities.push({ id: "x0", name: "x0" });
  assert.equal(bansLeft(c), 1);
  // Without Ban Hammer, bans are ignored.
  const plain = withRatings({});
  applyMilestoneMarks(plain, ["a"], "xp", { bans: ["a"] });
  assert.equal(plain.bannedAbilities, undefined);
});

test("saved files keep an Ability's id (its effect) and old placeholder names", () => {
  const c = makeDuelFighter({ id: "pc-x", name: "X", team: "pc", rating: 3 });
  c.abilities = [{ id: "mastery:STR", name: "whatever", milestone: 2 }, { name: "Ability 1", milestone: 1 }];
  assert.deepEqual(cleanCharacter(c).abilities, [
    { id: "mastery:STR", name: "STR Mastery!", milestone: 2 },
    { name: "Ability 1", milestone: 1 },
  ]);
});
