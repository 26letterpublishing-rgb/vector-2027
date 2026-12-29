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

test("always there, grayed out until someone is down on your hex", () => {
  const f = fight();
  run(f.combat);
  assert.equal(option(f.combat).enabled, false);
  assert.ok(option(f.combat).note);
  down(f.combat);
  assert.deepEqual(option(f.combat).targets, ["jane"]);
  const t = f.combat.previewTiming("john", "first-aid");
  assert.deepEqual([t.preparation.base, t.execution.base, t.recovery.base], [1, 3, 1]);
  const far = fight({ janeHex: { col: 5, row: 2 } });
  run(far.combat);
  down(far.combat);
  assert.equal(option(far.combat).enabled, false);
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
  assert.equal(option(combat).enabled, false);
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

// Jason, 2026-12-28: "In a Free For All I couldn't use First Aid on someone. That should be an option at all times. Players
// should be able to use First Aid on an enemy NPC. The GM will decide what happens after."
function enemyDown() {
  const f = fight();
  run(f.combat);
  const op = f.combat.unit("op");
  op.pos = { ...f.combat.unit("john").pos };
  op.character.hp = { stability: 0, core: 0 };
  f.combat.defeat(op);
  assert.equal(op.defeated, true);
  return { ...f, op };
}
test("an enemy NPC who is down: a plain roll, the clock waits, and the GM decides", () => {
  for (const choice of ["up", "stay"]) {
    const { combat, op } = enemyDown();
    assert.deepEqual(option(combat).targets, ["op"]);
    assert.equal(combat.choose("john", { id: "first-aid" }).ok, true);
    assert.ok(run(combat, () => combat.firstAidSpec("john")));
    assert.equal(combat.firstAidSpec("john").difficulty, null);
    const r = combat.rollFirstAid("john", dice(combat, 7));
    assert.deepEqual([r.ok, r.open, r.total], [true, true, 7]);
    assert.deepEqual(combat.state.aidChoices, [{ unitId: "john", targetId: "op", total: 7 }]);
    const t = combat.state.time;
    combat.advance(3);
    assert.equal(combat.state.time, t, "the clock waits for the GM");
    assert.equal(combat.aidChoice("op", "nonsense"), false);
    assert.equal(combat.aidChoice("op", choice), true);
    assert.equal(combat.deathWaiting(), false);
    assert.deepEqual([op.defeated, op.character.hp.core], choice === "up" ? [false, 1] : [true, 0]);
    if (choice === "stay") { run(combat); assert.equal(option(combat).enabled, false, "one try each"); }
    else assert.equal(op.aidTried, undefined, "down again later: a new try");
  }
});
test("Free For All: a rival waiting for a death save can be helped", () => {
  const f = fight();
  f.combat.state.freeForAll = true;
  run(f.combat);
  down(f.combat);
  assert.equal(f.combat.isEnemy(f.combat.unit("john"), f.combat.unit("jane")), true);
  assert.deepEqual(option(f.combat).targets, ["jane"]);
  f.combat.choose("john", { id: "first-aid" });
  assert.ok(run(f.combat, () => f.combat.firstAidSpec("john")));
  assert.equal(f.combat.firstAidSpec("john").difficulty, 10);
});
test("a dying one comes before an enemy, and the dead can't be helped", () => {
  const { combat, op } = enemyDown();
  down(combat);
  assert.deepEqual(option(combat).targets, ["jane", "op"]);
  op.character.deceased = true;
  assert.deepEqual(option(combat).targets, ["jane"]);
});
