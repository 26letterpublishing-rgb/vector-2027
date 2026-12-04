// The roll reveal's numbers (Jason, 2026-12-04): Difficulty, the top two dice, Skill and modifiers,
// the total, and SUCCESS!/FAILURE, worked out before the roll is submitted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function duel() {
  const board = createBoard({ cols: 8, rows: 4 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 4 });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const c = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  c.place("john", { col: 1, row: 1 });
  c.place("op", { col: 2, row: 1 });
  c.begin();
  john.skills.Resilience = 0;
  john.hp.core -= 2;
  c.beginResolution({ attackerId: "john", targetId: "op", batchId: 1 });
  c.chooseExertion(0);
  return c;
}
const dice = (c, v) => c.rollSpec().sides.map((_, i) => (i === 0 ? v : 1));

test("To-Hit against someone who can Dodge: unknown difficulty, no verdict, the same total", () => {
  const c = duel();
  const r = dice(c, 5);
  const ro = c.rollReadout(r);
  assert.equal(ro.difficulty, null);
  assert.equal(ro.kind, null);
  assert.equal(ro.total, c.rollPreview(r));
  assert.deepEqual(ro.kept, [5, 1]);
  assert.ok(ro.mods.some(([label, v]) => label === "Core" && v === -2));
});

test("Dodge: the To-Hit is the difficulty and the verdict matches what happens", () => {
  for (const top of [1, 2, 3, 6]) {
    const c = duel();
    c.submitRoll(dice(c, 3));
    const need = c.state.pending.attack.check.total;
    if (c.state.pending.step === "defense-exertion") c.chooseExertion(0);
    const r = dice(c, top);
    const ro = c.rollReadout(r);
    assert.equal(ro.difficulty, need);
    assert.equal(ro.total, c.rollPreview(r));
    c.submitRoll(r);
    const o = c.state.pending?.outcome || c.state.lastOutcome;
    if (ro.kind && o) assert.equal(ro.kind === "win" || ro.kind === "crit-win", o.winner === "defender");
  }
});
