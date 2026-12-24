// Throw Object (engine/objectcombat.js; Jason, 2026-12-21): stand on a Chair, Crate or Propane Tank and throw it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, attributeRating } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { heightOf } from "../public/js/engine/terrain.js";

function arena({ op = { col: 4, row: 2 } } = {}) {
  const board = createBoard({ cols: 12, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 4 })];
  const combat = new Combat({ board, fighters, rng: () => 0.99 });
  combat.place("john", { col: 2, row: 2 });
  combat.place("op", op);
  return { combat, board };
}
// John throws at `hex`; run until it lands (OP keeps still).
function throwAt(combat, hex) {
  let chose = null;
  for (let t = 0; t < 40; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john" && !chose) chose = combat.choose("john", { id: "throw-object", targetHex: hex });
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.unit("op").atb = 0;
    combat.advance(0.05);
    if (chose && combat.unit("john").phase === "recovery") break;
  }
  return chose;
}

test("only on a Chair, Crate or Propane Tank's hex", () => {
  const { combat } = arena();
  combat.placeMapObject("table", { col: 2, row: 2 });
  combat.begin();
  assert.equal(combat.availableActions("john").some((a) => a.id === "throw-object"), false, "not a Table");
  const crate = arena().combat;
  crate.placeMapObject("crate", { col: 2, row: 2 });
  crate.begin();
  const opt = crate.availableActions("john").find((a) => a.id === "throw-object");
  assert.equal(opt.label, "Throw Crate");
  assert.equal(opt.dice, "2d12");
});

test("a thrown Crate hits everyone on the hex for 2d12 with no Dodge, and leaves the map", () => {
  const { combat, board } = arena({ op: { col: 3, row: 2 } });
  const crate = combat.placeMapObject("crate", { col: 2, row: 2 });
  combat.begin();
  assert.equal(heightOf(board, { col: 2, row: 2 }), 1, "John stands on it");
  const hp = combat.unit("op").character.hp ?? null;
  const chose = throwAt(combat, { col: 3, row: 2 });
  assert.equal(chose?.ok, true, chose?.error);
  assert.equal(combat.mapObject(crate.id), null, "gone");
  assert.equal(heightOf(board, { col: 2, row: 2 }), 0);
  assert.ok(combat.state.log.some((l) => /throws the Crate: 2d12 = 12 \+ 12 = 24, hitting OP \(no Dodge\)/.test(l.text)));
  assert.equal(combat.state.pending?.type === "resolution", false, "no To-Hit or Dodge window");
  combat.reset();
  assert.ok(combat.mapObject(crate.id), "Reset Combat brings it back");
  assert.equal(heightOf(board, { col: 2, row: 2 }), 1);
  void hp;
});

test("a thrown Chair does 1d10; a Propane Tank does 1d8 and lands on the hex", () => {
  const a = arena();
  a.combat.placeMapObject("chair", { col: 2, row: 2 });
  a.combat.begin();
  a.combat.unit("john").character.skills.Brawn = 10; // far enough for 2 hexes
  throwAt(a.combat, { col: 4, row: 2 });
  assert.ok(a.combat.state.log.some((l) => /throws the Chair: 1d10 = 10, hitting OP/.test(l.text)));
  const b = arena();
  const tank = b.combat.placeMapObject("propane-tank", { col: 2, row: 2 });
  b.combat.begin();
  b.combat.unit("john").character.skills.Brawn = 10;
  throwAt(b.combat, { col: 4, row: 2 });
  assert.ok(b.combat.state.log.some((l) => /throws the Propane Tank: 1d8 = 8, hitting OP/.test(l.text)));
  assert.deepEqual(b.combat.mapObject(tank.id).hex, { col: 4, row: 2 }, "still on the map, where it landed");
  assert.equal(b.combat.mapObject(tank.id).destroyed, undefined, "8 can't break its △35");
  b.combat.reset();
  assert.deepEqual(b.combat.mapObject(tank.id).hex, { col: 2, row: 2 }, "Reset Combat puts it back");
});

test("range: a Crate 1 hex; a Chair or Propane Tank (STR + Brawn) ÷ 5, rounded up", () => {
  const { combat } = arena();
  const crate = combat.placeMapObject("crate", { col: 2, row: 2 });
  combat.begin();
  const john = combat.unit("john");
  assert.equal(combat.throwObjectRange(john, crate), 1);
  assert.match(combat.throwObjectPlan(john, { col: 4, row: 2 }).error, /throw the Crate 1 hex\./);
  const str = attributeRating(john.character, "STR");
  for (const [brawn, want] of [[0, Math.ceil(str / 5)], [10 - str, 2], [11 - str, 3]]) {
    john.character.skills = { ...john.character.skills, Brawn: brawn };
    assert.equal(combat.throwObjectRange(john, { type: "chair" }), want, `STR ${str} + Brawn ${brawn}`);
    assert.equal(combat.throwObjectRange(john, { type: "propane-tank" }), want);
  }
  john.character.skills.Brawn = 6 - str; // STR + Brawn = 6, as in Jason's example: 2 hexes
  assert.equal(combat.throwObjectRange(john, { type: "chair" }), 2);
});

test("sight and room to land", () => {
  const { combat } = arena();
  combat.placeMapObject("propane-tank", { col: 2, row: 2 });
  combat.placeMapObject("crate", { col: 3, row: 2 });
  combat.begin();
  const john = combat.unit("john");
  john.character.skills = { ...john.character.skills, Brawn: 10 };
  assert.match(combat.throwObjectPlan(john, { col: 9, row: 2 }).error, /Too far/);
  assert.match(combat.throwObjectPlan(john, { col: 2, row: 2 }).error, /another hex/);
  assert.match(combat.throwObjectPlan(john, { col: 3, row: 2 }).error, /room to land/);
  assert.equal(combat.throwObjectPlan(john, { col: 2, row: 3 }).ok, true);
});

test("no Poise: a thrown Chair always interrupts", () => {
  const { combat } = arena({ op: { col: 3, row: 2 } });
  combat.placeMapObject("chair", { col: 2, row: 2 });
  combat.begin();
  const op = combat.unit("op"), john = combat.unit("john");
  const picks = { john: { id: "throw-object", targetHex: { col: 3, row: 2 } }, op: { id: "punch", targetId: "john" } };
  const chosen = {};
  for (let t = 0; t < 40 && !(chosen.john && chosen.op); t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && picks[q.unitId] && !chosen[q.unitId]) chosen[q.unitId] = combat.choose(q.unitId, picks[q.unitId]);
    else combat.advance(0.05);
  }
  assert.equal(chosen.john?.ok, true, chosen.john?.error);
  assert.equal(chosen.op?.ok, true, chosen.op?.error);
  for (let t = 0; t < 10 && john.phase !== "recovery"; t += 0.05) { op.elapsed = 0; combat.advance(0.05); } // OP stays in Preparation
  assert.ok(combat.state.log.some((l) => /OP's action is interrupted/.test(l.text)), combat.state.log.slice(-5).map((l) => l.text).join(" | "));
  assert.notEqual(combat.state.pending?.step, "poise-hit", "no Poise prompt");
});

// Jason, 2026-12-24: Poise stops the interrupt of a thrown Propane Tank ("tanks only").
function tankHits({ composure = 4, look = "propane-tank", second = false } = {}) {
  const npc = (id) => { const c = makeDuelFighter({ id, name: id.toUpperCase(), team: "npc", rating: 4 }); c.npcPoise = composure / 2; return c; };
  const combat = new Combat({ board: createBoard({ cols: 12, rows: 6 }), fighters: [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), npc("op"), ...(second ? [npc("two")] : [])], rng: () => 0.99 });
  combat.place("john", { col: 2, row: 2 }); combat.place("op", { col: 3, row: 2 });
  if (second) combat.place("two", { col: 3, row: 2 });
  combat.placeMapObject(look, { col: 2, row: 2 });
  combat.begin();
  const others = second ? ["op", "two"] : ["op"], chosen = {};
  const pick = { john: { id: "throw-object", targetHex: { col: 3, row: 2 } }, op: { id: "punch", targetId: "john" }, two: { id: "punch", targetId: "john" } };
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution" && combat.unit("john").phase !== "recovery"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && !chosen[q.unitId] && (q.unitId !== "john" || others.every((id) => chosen[id]))) { chosen[q.unitId] = combat.choose(q.unitId, pick[q.unitId]); assert.ok(chosen[q.unitId].ok, chosen[q.unitId].error); }
    else if (q?.type === "decision") combat.hold(q.unitId);
    else { for (const id of others) if (combat.unit(id).phase === "preparation") combat.unit(id).elapsed = 0; if (others.every((id) => chosen[id]) && combat.unit("john").hold) combat.resumeHold("john"); combat.advance(0.05); }
  }
  return combat;
}
test("a thrown Propane Tank: 1 Poise ignores the interrupt; keeping it, or having none, doesn't", () => {
  let c = tankHits();
  assert.deepEqual([c.state.pending?.step, c.state.pending?.targetId, c.state.pending?.poiseOffer], ["poise-hit", "op", ["interrupt"]]);
  const left = c.poiseLeft(c.unit("op"));
  assert.ok(c.answerPoise({ ignore: ["interrupt"] }).ok);
  assert.equal(c.unit("op").phase, "preparation"); assert.equal(c.poiseLeft(c.unit("op")), left - 1);
  assert.notEqual(c.state.pending?.type, "resolution"); assert.equal(c.unit("john").phase, "recovery", "the fight goes on");
  c = tankHits(); c.answerPoise({ ignore: [] }); assert.equal(c.unit("op").phase, "decision");
  c = tankHits({ composure: 0 }); assert.notEqual(c.state.pending?.type, "resolution"); assert.equal(c.unit("op").phase, "decision");
  c = tankHits({ look: "chair" }); assert.notEqual(c.state.pending?.type, "resolution"); assert.equal(c.unit("op").phase, "decision", "a Chair still always interrupts");
});
test("a thrown Propane Tank on two people: each is asked in turn", () => {
  const c = tankHits({ second: true });
  assert.equal(c.state.pending.targetId, "op"); c.answerPoise({ ignore: ["interrupt"] });
  assert.deepEqual([c.state.pending?.step, c.state.pending?.targetId], ["poise-hit", "two"]); c.answerPoise({ ignore: [] });
  assert.equal(c.unit("op").phase, "preparation"); assert.equal(c.unit("two").phase, "decision"); assert.notEqual(c.state.pending?.type, "resolution");
});
