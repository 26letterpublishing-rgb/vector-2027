// First Aid on a dying ally (Jason, 2026-12-12; engine/deathsave.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function fight({ janeHex = { col: 1, row: 2 }, saves = 0 } = {}) {
  const board = createBoard({ cols: 14, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  const jane = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  jane.deathSaves = saves;
  john.skills = { ...(john.skills || {}), Medical: 3 };
  const combat = new Combat({ board, fighters: [john, jane, op], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("jane", janeHex);
  combat.place("op", { col: 12, row: 2 });
  combat.begin();
  return { combat, john, jane };
}
// Run, holding everyone else, until John can choose (or stop() says so).
function run(combat, stop = () => false) {
  for (let i = 0; i < 4000; i += 1) {
    if (stop()) return true;
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId === "john") return true;
    if (p?.type === "decision") { combat.hold(p.unitId); continue; }
    if (p) return false;
    combat.advance(0.05);
  }
  return false;
}
const down = (combat) => { const u = combat.unit("jane"); u.character.hp = { stability: 0, core: 0 }; combat.defeat(u); combat.deathChoice("jane", "save"); };
const option = (combat) => combat.availableActions("john").find((a) => a.id === "first-aid");
function toRoll(opts) {
  const f = fight(opts);
  run(f.combat);
  down(f.combat);
  assert.equal(f.combat.choose("john", { id: "first-aid" }).ok, true);
  assert.ok(run(f.combat, () => f.combat.firstAidSpec("john")));
  return f;
}
// Dice for John's INT that total t with his Medical 3.
function dice(combat, t) {
  const spec = combat.firstAidSpec("john");
  const bonus = spec.medical + spec.modifier - spec.corePenalty;
  const out = spec.sides.map(() => 1);
  let left = t - bonus - 2;
  for (let i = 0; i < 2; i += 1) { const add = Math.max(0, Math.min(left, spec.sides[i] - 1)); out[i] += add; left -= add; }
  assert.ok(left <= 0, "the dice can reach it");
  return out;
}

test("offered only for a dying ally on your hex", () => {
  const f = fight();
  run(f.combat);
  assert.equal(option(f.combat), undefined);
  down(f.combat);
  assert.deepEqual(option(f.combat).targets, ["jane"]);
  const t = f.combat.previewTiming("john", "first-aid");
  assert.deepEqual([t.preparation.base, t.execution.base, t.recovery.base], [1, 3, 1]);
  const far = fight({ janeHex: { col: 5, row: 2 } });
  run(far.combat);
  down(far.combat);
  assert.equal(option(far.combat), undefined);
  assert.equal(far.combat.choose("john", { id: "first-aid" }).ok, false);
});

test("the clock waits for the roll; success: 1 easier, this death save only", () => {
  const { combat, jane } = toRoll();
  const t = combat.state.time;
  combat.advance(5);
  assert.equal(combat.state.time, t);
  assert.equal(combat.firstAidSpec("john").difficulty, 10);
  const r = combat.rollFirstAid("john", dice(combat, 10));
  assert.deepEqual([r.total, r.change, r.difficulty], [10, -1, 9]);
  assert.equal(combat.rollFirstAid("john", [1, 1]), false, "one roll");
  while (!combat.unit("jane").deathSave?.due) { combat.hold("john"); run(combat, () => combat.unit("jane").deathSave?.due); }
  const spec = combat.deathSaveSpec("jane");
  assert.equal(spec.difficulty, 9);
  combat.rollDeathSave("jane", spec.sides.map((s) => s));
  assert.equal(jane.deathSaves, 1);
  assert.equal(combat.deathDifficulty(combat.unit("jane")), 11, "next time: the usual number");
});

test("failure: no change; half or less: 1 harder", () => {
  const a = toRoll();
  assert.equal(a.combat.rollFirstAid("john", dice(a.combat, 9)).difficulty, 10);
  const b = toRoll();
  const r = b.combat.rollFirstAid("john", dice(b.combat, 5));
  assert.deepEqual([r.critical, r.change, r.difficulty], ["fail", 1, 11]);
});

test("double the difficulty: 2 easier", () => {
  const f = toRoll();
  f.john.skills = { ...(f.john.skills || {}), Medical: 20 };
  const r = f.combat.rollFirstAid("john", f.combat.firstAidSpec("john").sides.map(() => 1));
  assert.deepEqual([r.critical, r.change, r.difficulty], ["success", -2, 8]);
});

test("one try per ally per countdown; the difficulty counts past death saves", () => {
  const { combat } = toRoll({ saves: 2 });
  assert.equal(combat.firstAidSpec("john").difficulty, 13);
  combat.rollFirstAid("john", dice(combat, 9));
  run(combat);
  assert.equal(option(combat), undefined);
  const jane = combat.unit("jane");
  combat.clearDeathSave(jane);
  jane.character.hp.core = 0;
  (combat.state.deathChoices ||= []).push("jane");
  combat.deathChoice("jane", "save"); // a new countdown
  assert.deepEqual(option(combat).targets, ["jane"]);
});

test("healed while the medic is working: nothing to roll", () => {
  const f = fight();
  run(f.combat);
  down(f.combat);
  f.combat.choose("john", { id: "first-aid" });
  const jane = f.combat.unit("jane");
  jane.character.hp.core = 1;
  f.combat.revive(jane);
  run(f.combat);
  assert.equal(f.combat.unit("john").firstAid, undefined);
  assert.equal(f.combat.deathWaiting(), false);
});
