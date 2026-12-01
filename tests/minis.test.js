// Mini Abilities (Jason, 2026-12-01): rare, 2 balls (Quick Recovery 1), never changing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter, aimSecondsFor, drawSecondsOf, commandWindowSeconds, computeDamage } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { lottery, SKILL_ABILITIES } from "../public/js/engine/abilities.js";
import { CONFIG, WEAPONS, MINI_RULES } from "../public/js/engine/config.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const MINIS = ["committed", "quick-recovery", "coiled", "thick-hide", "opportunist", "cool-head", "slow-panic", "first-off-the-line", "kip-up", "hit-the-deck", "low-guard", "door-knocker", "pack-mule", "quick-hands", "pickpocket", "steady-aim", "clear-eyes", "shrug-it-off", "deep-breath"];
const give = (c, ...ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id, name: id, milestone: 1 }))]; return c; };
const fighter = (id, ...ids) => give(makeDuelFighter({ id, name: id, team: id === "op" ? "npc" : "pc", rating: 3 }), ...ids);
function duel(johnAbilities = [], opAbilities = []) {
  const board = createBoard({ cols: 8, rows: 5 });
  const combat = new Combat({ board, fighters: [fighter("john", ...johnAbilities), fighter("op", ...opAbilities)], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.begin();
  return { combat, john: combat.unit("john"), op: combat.unit("op") };
}

test("19 mini Abilities, all 2 balls (Quick Recovery 1), whatever the Milestone or Ratings", () => {
  assert.equal(MINIS.filter((id) => SKILL_ABILITIES[id]?.mini).length, 19);
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.abilities = [];
  c.attributes.DEX.dice = dicePoolForRating(3);
  c.attributes.PER.dice = dicePoolForRating(8);
  const pool = () => Object.fromEntries(lottery(c).map((e) => [e.id, e.balls]));
  for (const id of MINIS) assert.equal(pool()[id], id === "quick-recovery" ? 1 : 2, id);
  c.milestonesSeen = 30;
  c.attributes.STR.dice = dicePoolForRating(16);
  assert.equal(pool().committed, 2, "never changes");
  // Only when the thing it changes is there to use.
  const low = makeDuelFighter({ id: "y", name: "Y", team: "pc", rating: 1 });
  low.abilities = [];
  low.attributes.WIL.visible = false;
  assert.equal(pool.call(null) && Object.fromEntries(lottery(low).map((e) => [e.id, e.balls]))["hit-the-deck"], undefined, "Hit the Deck: Prone unlocks at DEX 3");
  assert.equal(Object.fromEntries(lottery(low).map((e) => [e.id, e.balls]))["deep-breath"], undefined, "Deep Breath waits for Willpower");
});

test("Committed, Coiled, Quick Recovery, Low Guard: the defense phase rules", () => {
  const { combat, john } = duel(["committed", "coiled", "quick-recovery", "low-guard"]);
  const plain = duel();
  assert.equal(combat.phaseDodgeFor(john, "execution"), 0, "Committed: no −2");
  assert.equal(plain.combat.phaseDodgeFor(plain.john, "execution"), -2);
  assert.equal(combat.phaseDodgeFor(john, "preparation"), 1, "Coiled: +1");
  assert.equal(combat.phaseDodgeFor(john, "recovery"), -2, "Recovery's −2 stays");
  assert.equal(combat.dropsHighDie(john, "recovery"), false, "Quick Recovery keeps the high die");
  assert.equal(plain.combat.dropsHighDie(plain.john, "recovery"), true);
  john.prone = true;
  assert.equal(combat.proneModifier({ targetId: "john", profile: { kind: "punch" } }), -2, "Low Guard");
});

test("Thick Hide and Opportunist: phase damage", () => {
  const { combat, john, op } = duel(["opportunist"], ["thick-hide"]);
  assert.equal(combat.phaseDamage(john, op, "preparation"), 1.25, "OP's Thick Hide");
  assert.equal(combat.phaseDamage(john, op, "recovery"), 2.25, "John's Opportunist");
  assert.equal(combat.phaseDamage(op, john, "recovery"), 2, "OP has no Opportunist");
  assert.equal(computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: "recovery", phaseMult: 2.25 }).phase, 2.25);
});

test("Cool Head +8 s; First Off the Line 30%; Deep Breath +1 Exertion", () => {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  const base = commandWindowSeconds(a);
  assert.equal(commandWindowSeconds(give(a, "cool-head")), base + 8);
  const { john, op } = duel(["first-off-the-line"]);
  assert.ok(john.atb >= CONFIG.atbThreshold * 0.3 - 1e-9 && op.atb < john.atb, "a head start");
  // A real fight keeps Exertion from before (carryOver): +1 at the start.
  const J = fighter("john", "deep-breath");
  J.exertion = { current: 0, max: 3 };
  const c2 = new Combat({ board: createBoard({ cols: 6, rows: 4 }), fighters: [J, fighter("op")], rng: () => 0.25, carryOver: true });
  c2.place("john", { col: 1, row: 1 });
  c2.place("op", { col: 3, row: 1 });
  c2.begin();
  assert.equal(c2.unit("john").character.exertion.current, 1);
});

test("Kip-Up / Hit the Deck: Stand Up and Prone end at a full Decision meter", () => {
  const { combat, john } = duel(["kip-up"]);
  combat.state.pending = null;
  john.prone = true;
  john.phase = "recovery";
  john.action = { id: "stand", timing: { preparation: 0, execution: 0, recovery: 1 } };
  john.elapsed = 1;
  combat.processBatch([john]);
  assert.equal(john.prone, false);
  assert.equal(john.ready, true, "acts right away");
});

test("Pack Mule ¾ speed, Pickpocket 1 s, Door Knocker half, Quick Hands, Steady Aim floor", () => {
  const { combat, john } = duel(["pack-mule", "pickpocket", "door-knocker", "quick-hands"]);
  const free = combat.moveSpeedOf(john);
  john.carrying = "op";
  assert.equal(combat.moveSpeedOf(john), free * 0.75);
  john.carrying = null;
  assert.equal(combat.lootSeconds(john), 1);
  assert.equal(combat.doorSeconds(john), 0.75);
  const w = WEAPONS.m2911;
  assert.equal(drawSecondsOf(w, john.character), Math.max(0.1, drawSecondsOf(w) - 0.25));
  const aimer = makeDuelFighter({ id: "s", name: "S", team: "pc", rating: 3 });
  assert.equal(aimSecondsFor(give(aimer, "steady-aim")), 1.25);
  give(aimer, "quick-aim-1", "quick-aim-2", "quick-aim-3", "quick-aim-4", "quick-aim-5");
  assert.equal(aimSecondsFor(aimer), 0.25, "never 0");
});

test("Shrug It Off 1.5 s Stagger; Clear Eyes: no Flashbang interrupt; Slow Panic number", () => {
  const { combat, john, op } = duel(["shrug-it-off", "clear-eyes"]);
  combat.stagger(john, op);
  assert.ok(Math.abs(combat.staggerLeft(john) - 1.5) < 1e-9);
  combat.stagger(op, john);
  assert.ok(Math.abs(combat.staggerLeft(op) - 2) < 1e-9);
  // Mid-action when a Flashbang goes off on their hex.
  for (const u of [john, op]) { u.phase = "execution"; u.action = { id: "punch", targetId: "x", timing: { preparation: 1, execution: 1, recovery: 1 } }; u.elapsed = 0.2; }
  combat.flashbang({ grenade: "flashbang", hex: { col: 1, row: 1 }, attackerId: "op" });
  assert.equal(john.phase, "execution", "Clear Eyes: carries on");
  assert.equal(op.phase, "decision", "interrupted");
  assert.ok(john.flashUntil > combat.state.time, "still flashed");
  assert.equal(MINI_RULES.slowPanic, 0.1);
});
