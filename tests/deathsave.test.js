// Death saves (Jason, 2026-12-11; engine/deathsave.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { deathSaveDifficulty, deathSaveWait, deathSaveTotal } from "../public/js/engine/deathsave.js";
import { lottery } from "../public/js/engine/abilities.js";

function fight() {
  const board = createBoard({ cols: 14, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  const jane = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, jane, op], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("jane", { col: 1, row: 3 });
  combat.place("op", { col: 12, row: 2 });
  combat.begin();
  return { combat, john, jane, op };
}
const down = (combat, id) => { combat.unit(id).character.hp = { stability: 0, core: 0 }; combat.defeat(combat.unit(id)); };
// Advance the clock, holding everyone's turns, until the death save comes due (or the limit).
function runUntilDue(combat, id, limit = 60) {
  const start = combat.state.time;
  for (let i = 0; i < limit * 20; i += 1) {
    if (combat.unit(id).deathSave?.due) break;
    const p = combat.state.pending;
    if (p?.type === "decision") { combat.hold(p.unitId); continue; }
    if (p) break;
    combat.advance(0.05);
  }
  return combat.state.time - start;
}

test("difficulty 10, 11, 13, 16, 20 and never resets; Stubborn Pulse takes 5 off", () => {
  const c = { abilities: [] };
  const seen = [];
  for (let n = 0; n < 5; n += 1) { c.deathSaves = n; seen.push(deathSaveDifficulty(c)); }
  assert.deepEqual(seen, [10, 11, 13, 16, 20]);
  c.abilities = [{ id: "stubborn-pulse" }];
  assert.equal(deathSaveDifficulty(c), 15);
});

test("wait 20 s, −1 s per save rolled, never below 1 s; Long Fade 60 s", () => {
  assert.equal(deathSaveWait({ deathSaves: 0 }), 20);
  assert.equal(deathSaveWait({ deathSaves: 3 }), 17);
  assert.equal(deathSaveWait({ deathSaves: 25 }), 1);
  assert.equal(deathSaveWait({ deathSaves: 2, abilities: [{ id: "long-fade" }] }), 58);
});

test("the roll: Willpower best two + Resist Death × 2", () => {
  assert.equal(deathSaveTotal({ skills: { "Resist Death": 2 } }, [3, 6, 5]), 15);
});

test("a PC going down waits for the GM, and the clock stops meanwhile", () => {
  const { combat } = fight();
  down(combat, "jane");
  assert.deepEqual(combat.state.deathChoices, ["jane"]);
  const t = combat.state.time;
  combat.advance(5);
  assert.equal(combat.state.time, t, "the clock waits for the GM");
  assert.equal(combat.deathChoice("jane", "knockout"), true);
  assert.equal(combat.unit("jane").deathSave, undefined);
  assert.equal(combat.unit("jane").character.deceased, undefined);
});

test("NPCs don't get death saves", () => {
  const { combat } = fight();
  down(combat, "op");
  assert.equal(combat.state.deathChoices?.length || 0, 0);
});

test("Instant death: dead at once", () => {
  const { combat, jane } = fight();
  down(combat, "jane");
  combat.deathChoice("jane", "kill");
  assert.equal(jane.deceased, true);
});

test("death save after 20 s; a success stays down, a failure dies; the count never resets", () => {
  const { combat, jane } = fight();
  jane.skills = { ...(jane.skills || {}), "Resist Death": 1 };
  down(combat, "jane");
  combat.deathChoice("jane", "save");
  const waited = runUntilDue(combat, "jane");
  assert.ok(Math.abs(waited - 20) < 0.2, `waited ${waited}`);
  const t = combat.state.time;
  combat.advance(3);
  assert.equal(combat.state.time, t, "the clock waits for the roll");
  const spec = combat.deathSaveSpec("jane");
  assert.equal(spec.difficulty, 10);
  // Best two 12 (6+6) + 2 = 14 ≥ 10: still down, alive.
  const r = combat.rollDeathSave("jane", spec.sides.map((s) => Math.min(6, s)));
  assert.equal(r.success, true);
  assert.equal(jane.deathSaves, 1);
  assert.equal(combat.unit("jane").defeated, true);
  assert.equal(jane.deceased, undefined);
  // Down again (healed and dropped): 19 s, difficulty 11; all 1s fail.
  combat.unit("jane").defeated = false;
  jane.hp = { stability: 0, core: 1 };
  down(combat, "jane");
  combat.deathChoice("jane", "save");
  assert.equal(combat.unit("jane").deathSave.wait, 19);
  runUntilDue(combat, "jane");
  const spec2 = combat.deathSaveSpec("jane");
  assert.equal(spec2.difficulty, 11);
  assert.equal(combat.rollDeathSave("jane", spec2.sides.map(() => 1)).success, false);
  assert.equal(jane.deceased, true);
  assert.equal(jane.deathSaves, 2);
});

test("only the dying fighter's own dice are accepted", () => {
  const { combat } = fight();
  down(combat, "jane");
  combat.deathChoice("jane", "save");
  runUntilDue(combat, "jane");
  assert.equal(combat.rollDeathSave("jane", [99]).ok, false);
  assert.equal(combat.rollDeathSave("john", [1, 1]), false);
});

test("Stubborn Pulse joins the draw at Resist Death 1 (6 balls), Long Fade at 3 (4 balls)", () => {
  const ball = (lv) => Object.fromEntries(lottery({ skills: { "Resist Death": lv }, attributes: {}, abilities: [] }).map((e) => [e.id, e.balls]));
  assert.equal(ball(0)["stubborn-pulse"], undefined);
  assert.equal(ball(1)["stubborn-pulse"], 6);
  assert.equal(ball(2)["long-fade"], undefined);
  assert.equal(ball(3)["long-fade"], 4);
});

test("Calm Beast joins the draw at Animal Ken 3, 2 balls", () => {
  const ball = (lv) => Object.fromEntries(lottery({ skills: { "Animal Ken": lv }, attributes: {}, abilities: [] }).map((e) => [e.id, e.balls]));
  assert.equal(ball(2)["calm-beast"], undefined);
  assert.equal(ball(3)["calm-beast"], 2);
});

test("Reverence can reroll a death save while it's being rolled (Jason, 2026-12-13)", () => {
  const { combat } = fight();
  down(combat, "john");
  combat.deathChoice("john", "save");
  const unit = combat.unit("john"), c = unit.character;
  Object.assign(c, { reverence: 3, reverenceUnlocked: true });
  assert.equal(combat.spendReverence("john").ok, false, "not due yet");
  unit.deathSave.due = true;
  assert.equal(combat.spendReverence("john").ok, true);
  assert.equal(c.reverence, 1);
  assert.ok(combat.deathSaveSpec("john"), "still waiting for the new dice");
  assert.equal(combat.spendReverence("john").ok, false, "can't afford another");
  assert.equal(combat.spendReverence("jane").ok, false, "not Jane's roll");
});

test("Die Fusion and Dice Explosions! work on a death save (2026-12-13)", () => {
  const dying = (abilities) => {
    const { combat } = fight();
    down(combat, "john");
    combat.deathChoice("john", "save");
    const unit = combat.unit("john");
    unit.character.abilities = abilities.map((id) => ({ id }));
    unit.deathSave.due = true;
    return { combat, sides: combat.deathSaveSpec("john").sides, plus: deathSaveTotal(unit.character, [0]) };
  };
  // Every die on its max: each sprouts one a size bigger, thrown next
  const a = dying(["explode:WIL"]);
  assert.equal(a.combat.rollDeathSave("john", a.sides).ok, false, "the sprouted dice are still to come");
  const next = a.sides.map(() => 1);
  const r = a.combat.rollDeathSave("john", [a.sides, next]);
  const top = [...a.sides, ...next].sort((x, y) => y - x).slice(0, 2);
  assert.equal(r.total, top.reduce((x, y) => x + y, 0) + a.plus);
  // A matching pair becomes one die worth both, so the best two can hold more
  const b = dying(["fusion:WIL"]);
  const same = b.sides.map(() => 3);
  const pairs = Math.floor(same.length / 2), values = [...Array(pairs).fill(6), ...same.slice(pairs * 2)];
  assert.equal(b.combat.rollDeathSave("john", [same]).total, deathSaveTotal({ ...b.combat.unit("john").character }, values));
  // Without them, extra throws are refused
  const c = dying([]);
  assert.equal(c.combat.rollDeathSave("john", [c.sides, next]).ok, false);
  assert.equal(c.combat.rollDeathSave("john", c.sides).ok, true);
});

test("Reset Combat undoes a death from that fight, and its death saves (Jason, 2026-12-21)", () => {
  const { combat, john, jane } = fight();
  john.deathSaves = 2; combat.unit("john").startVitals.deathSaves = 2; // from an earlier fight: they stay
  down(combat, "jane");
  combat.deathChoice("jane", "kill");
  assert.equal(jane.deceased, true);
  down(combat, "john");
  combat.deathChoice("john", "save");
  runUntilDue(combat, "john");
  combat.rollDeathSave("john", combat.deathSaveSpec("john").sides.map(() => 1));
  assert.equal(john.deceased, true);
  assert.equal(john.deathSaves, 3);
  combat.reset();
  assert.equal(jane.deceased, undefined);
  assert.equal(jane.deathSaves, undefined);
  assert.equal(john.deceased, undefined);
  assert.equal(john.deathSaves, 2);
  assert.ok(john.hp.core > 0 && jane.hp.core > 0);
});
