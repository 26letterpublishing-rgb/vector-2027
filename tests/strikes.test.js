// Custom Strikes (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter, actionTiming, computeDamage } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { abilityInfo, lottery, clampStrike, strikeEffects, savedStrikes } from "../public/js/engine/abilities.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

test("Custom Strikes: Melee 4 opens the draw; Melee + DEX balls", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  c.skills.Melee = 3;
  assert.ok(!lottery(c).some((e) => e.id === "custom-strikes"), "Melee 3: not yet");
  c.skills.Melee = 5;
  c.attributes.DEX.dice = dicePoolForRating(8);
  assert.equal(lottery(c).find((e) => e.id === "custom-strikes").balls, 2 + 2);
  assert.equal(abilityInfo("custom-strikes").name, "Custom Strikes");
});

test("a strike's steps: −5…+5, and Follow-through at least the bigger bonus", () => {
  assert.deepEqual(clampStrike({ prep: 9, exec: -9, rec: -9 }), { prep: 5, exec: -5, rec: 5 });
  assert.deepEqual(clampStrike({ prep: 2, exec: 5, rec: 0 }), { prep: 2, exec: 5, rec: 5 }, "Swing +50% → Follow-through ≥ +50%");
  assert.deepEqual(clampStrike({ prep: -4, exec: -2, rec: -2 }), { prep: -4, exec: -2, rec: -2 }, "a quick jab may shorten it");
  assert.deepEqual(clampStrike({ prep: 0, exec: 1, rec: -3 }), { prep: 0, exec: 1, rec: 1 });
  const fx = strikeEffects({ prep: 2, exec: 5, rec: 5 });
  assert.equal(fx.toHit, 2);
  assert.equal(fx.damage, 1.5);
  assert.deepEqual(fx.factor, { preparation: 1.2, execution: 1.5, recovery: 1.5 });
  assert.equal(strikeEffects({ exec: -5 }).damage, 0.5);
});

test("saved moves: up to 3, cleaned", () => {
  const c = { customStrikes: [{ name: "Jab", prep: -4, exec: -2, rec: -2 }, { name: "Haymaker", prep: 2, exec: 5, rec: 0 }, { name: "C", prep: 1 }, { name: "D", prep: 1 }] };
  const s = savedStrikes(c);
  assert.equal(s.length, 3);
  assert.equal(s[1].rec, 5, "fixed up");
});

test("the damage show gets the strike's own multiplier", () => {
  const d = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: "decision", strike: 1.5, strikeName: "Haymaker" });
  assert.equal(d.applied, 15);
  assert.equal(d.strikeName, "Haymaker");
});

function duel({ owns = true } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  if (owns) john.abilities = [{ id: "custom-strikes", name: "Custom Strikes", milestone: 1 }];
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  for (let t = 0; t < 200; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") break;
    if (q?.type === "decision" && q.unitId === "op") combat.hold("op");
    combat.advance(0.05);
  }
  return { combat, john: combat.unit("john") };
}

test("a Haymaker Punch: slower phases, +2 To-Hit, ×1.5 damage", () => {
  const { combat, john } = duel();
  const haymaker = { name: "Haymaker", prep: 2, exec: 5, rec: 5 };
  const base = actionTiming(john.character, "punch");
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", strike: haymaker }).ok, true);
  const t = john.action.timing;
  assert.ok(Math.abs(t.preparation - base.preparation.seconds * 1.2) < 1e-9);
  assert.ok(Math.abs(t.execution - base.execution.seconds * 1.5) < 1e-9);
  assert.ok(Math.abs(t.recovery - base.recovery.seconds * 1.5) < 1e-9);
  const profile = combat.withStrike(combat.punchProfile(john.character), john.action.strike);
  assert.equal(profile.modifier, 2 + 2, "Punch +2, wind-up +2");
  assert.equal(profile.strike.damage, 1.5);
  const p = { attackerId: "john", profile, outcome: { critical: false }, targetPhase: "decision" };
  assert.equal(combat.attackDamage(john.character, p, 10).strike, 1.5);
});

test("without the Ability, a strike is ignored", () => {
  const { combat, john } = duel({ owns: false });
  const base = actionTiming(john.character, "punch");
  combat.choose("john", { id: "punch", targetId: "op", strike: { prep: 5, exec: 5, rec: 5 } });
  assert.equal(john.action.strike, undefined);
  assert.equal(john.action.timing.execution, base.execution.seconds);
});
