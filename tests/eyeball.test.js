// The Eye Ball (Jason, 2026-12-25; engine/eyeball.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EYE_BALL, withEyeAmp } from "../public/js/engine/eyeball.js";
import { lottery } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { attachTo, deliverDue, placeOrder } from "../public/js/engine/shop.js";

const QUICK = [1, 2, 3, 4, 5].map((n) => `quick-aim-${n}`);
const abil = (c, ...ids) => Object.assign(c, { abilities: ids.map((id) => ({ id })) });
function fight({ owner = true, tripod = true, prone = true } = {}) {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 6 }), b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  a.karma = 1e6;
  placeOrder(a, [{ id: "longbow-sniper", qty: 1 }, { id: "att-tripod", qty: 1 }, { id: "ammo-snp", qty: 2 }], 0);
  deliverDue(a, 1e12);
  attachTo(a, a.items.find((i) => i.weapon === "longbow-sniper").uid, "tripod");
  abil(a, ...QUICK, ...(owner ? [EYE_BALL] : []));
  const c = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [a, b], rng: () => 0.5, freeForAll: true });
  c.place("a", { col: 1, row: 2 }); c.place("b", { col: 9, row: 2 }); c.begin();
  for (let i = 0; i < 4000 && !(c.state.pending?.type === "decision" && c.state.pending.unitId === "a"); i += 1) { if (c.state.pending?.type === "decision") c.hold(c.state.pending.unitId); else c.advance(0.05); }
  const A = c.unit("a");
  A.prone = prone;
  if (tripod) A.tripodUid = c.guns(A)[0].uid;
  return { c, A, B: c.unit("b") };
}

test("1 ball, only with Quick Aim V and a Vector Score of 100 or more", () => {
  const at = (ids, vectorScore) => lottery(Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 8 }), { abilities: ids.map((id) => ({ id })), network: { vectorScore } })).filter((e) => e.id === EYE_BALL).map((e) => e.balls);
  assert.deepEqual(at(QUICK, 100), [1]);
  assert.deepEqual(at(QUICK, 250), [1]);
  assert.deepEqual(at(QUICK, 99), []);
  assert.deepEqual(at(QUICK.slice(0, 4), 200), []);
  assert.deepEqual(at([...QUICK, EYE_BALL], 200), [], "never twice");
});

test("it opens only with the Tripod up and all 4 Aims, and adds the full 6 seconds twice", () => {
  const { c, A } = fight();
  const shut = c.firePlan(A, { aims: 4 }), open = c.firePlan(A, { aims: 4, eye: true });
  assert.equal(shut.canEye, true);
  assert.equal(shut.eye, false);
  assert.equal(open.eye, true);
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} is not ${y}`);
  near(open.timing.preparation.seconds, shut.timing.preparation.seconds + 6);
  near(open.timing.execution.seconds, shut.timing.execution.seconds);
  near(open.timing.recovery.seconds, shut.timing.recovery.seconds + 6);
  near(open.timing.total, shut.timing.total + 12);
  const few = c.firePlan(A, { aims: 3, eye: true });
  assert.equal(few.eyeShown, true);
  assert.equal(few.eye, false);
  for (const o of [{ owner: false }, { tripod: false }, { prone: false }]) { const f = fight(o), p = f.c.firePlan(f.A, { aims: 4, eye: true }); assert.equal(p.ok, true); assert.equal(p.eye, false); assert.equal(p.eyeShown, false); }
});

test("the shot carries it: Amp x4 on every multiplier, together with other Amps", () => {
  const deal = (eye, critical, targetPhase) => {
    const { c, A } = fight();
    assert.equal(c.choose("a", { id: "fire", targetId: "b", aims: 4, eye }).ok, true);
    assert.equal(Boolean(A.action.eye), eye);
    for (let i = 0; i < 4000 && c.state.pending?.type !== "resolution"; i += 1) { if (c.state.pending?.type === "decision") c.hold(c.state.pending.unitId); else c.advance(0.05); }
    const p = c.state.pending;
    assert.equal(p?.type, "resolution");
    assert.equal(Boolean(c.profileOf(p).eye), eye);
    return c.attackDamage(A.character, { ...p, targetPhase, outcome: { critical } }, 1000);
  };
  const ratio = (...a) => deal(true, ...a).applied / deal(false, ...a).applied;
  const close = (x, y) => assert.ok(Math.abs(x / y - 1) < 0.01, `${x} is not about ${y}`);
  close(ratio(false, "decision"), 4);
  close(ratio(true, "decision"), 16);
  close(ratio(true, "recovery"), 64);
  assert.equal(deal(true, false, "decision").amp, 4);
  assert.deepEqual(withEyeAmp({ eye: true }, { amp: 2, ampName: "X" }), { amp: 8, ampName: "X · The Eye Ball" });
  assert.deepEqual(withEyeAmp({}, { amp: 2 }), { amp: 2 });
});
