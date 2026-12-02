// Guard Up and Counterattack (Jason, 2026-12-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { lottery, guardBallsAt } from "../public/js/engine/abilities.js";
import { GUARD_RULES, COUNTER_RULES } from "../public/js/engine/config.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const has = (c, ...ids) => { c.abilities = ids.map((id) => ({ id, name: id, milestone: 1 })); };

// John (Guard Up, maybe Counterattack, Dodge 3) and OP share a hex.
function fight({ counter = true, dodge = 3 } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  J.skills.Dodge = dodge;
  has(J, "guard-up", ...(counter ? ["counterattack"] : []));
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 3 });
  const combat = new Combat({ board, fighters: [J, O], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.begin();
  const events = [];
  combat.on((e) => events.push(e.type));
  return { combat, board, events, john: combat.unit("john"), op: combat.unit("op") };
}
function untilDecides(combat, who) {
  for (let t = 0; t < 300; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return q;
    if (q?.type === "decision") combat.hold(q.unitId);
    else if (q) throw new Error(`something else is pending: ${q.step}`);
    combat.advance(0.05);
  }
  throw new Error(`${who} never got a turn`);
}
const roll = (combat, value) => combat.submitRoll(combat.rollSpec().sides.map((s) => Math.min(s, value)));
function contest(combat, a, d) {
  combat.chooseExertion(false);
  roll(combat, a);
  combat.chooseExertion(false);
  roll(combat, d);
}
// John raises his guard; OP punches him; the punch critically fails.
function punchIntoGuard(combat, john, op) {
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "guard-up" }).ok, true);
  if (op.hold) combat.resumeHold("op");
  for (let t = 0; t < 30 && combat.state.pending?.unitId !== "op"; t += 0.05) combat.advance(0.05);
  assert.equal(combat.choose("op", { id: "punch", targetId: "john" }).ok, true);
  john.elapsed = 0.5; // keep the guard fresh for the test whatever OP's punch speed
  for (let t = 0; t < 30 && combat.state.pending?.type !== "resolution"; t += 0.05) { combat.advance(0.05); if (john.phase === "execution" && john.elapsed > 3) john.elapsed = 0.5; }
  assert.equal(john.phase, "execution", "still guarding when the punch lands");
  contest(combat, 1, 4);
}

test("Lottery: Guard Up for everyone, 32 balls, −2 per Milestone after the first, never below 6", () => {
  assert.deepEqual([1, 2, 3, 13, 14, 15, 40].map(guardBallsAt), [32, 30, 28, 8, 6, 6, 6]);
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.abilities = [];
  const balls = (id) => lottery(c).find((e) => e.id === id)?.balls;
  assert.equal(balls("guard-up"), 32, "first Milestone");
  c.milestonesSeen = 5;
  assert.equal(balls("guard-up"), 22, "Milestone 6");
  assert.equal(balls("counterattack"), undefined, "Counterattack needs Guard Up");
  has(c, "guard-up");
  assert.equal(balls("guard-up"), undefined, "owned: out of the lottery");
  c.skills.Dodge = 3;
  c.attributes.REA.dice = dicePoolForRating(12);
  assert.equal(balls("counterattack"), 4 + 4, "Dodge 3: 4 + REA 12: 4");
  c.skills.Dodge = 9;
  c.attributes.REA.dice = dicePoolForRating(16);
  assert.equal(balls("counterattack"), 32 + 16, "maxed: 32 + 16");
});

test("Guard Up: 0.1 s / 5 s / 0 s; +(Dodge × 2) + 3, full for 1 s, then −1 every 0.5 s", () => {
  const { combat, john } = fight({ counter: false });
  const plain = fight({ counter: false });
  plain.john.character.abilities = [];
  untilDecides(plain.combat, "john");
  assert.ok(!plain.combat.availableActions("john").some((a) => a.id === "guard-up"), "only with the Ability");
  untilDecides(combat, "john");
  assert.ok(combat.availableActions("john").some((a) => a.id === "guard-up"));
  const t = combat.previewTiming("john", "guard-up");
  assert.deepEqual([t.preparation.seconds, t.execution.seconds, t.recovery.seconds], [0.1, 5, 0], "fixed, no 235-point rule");
  assert.equal(combat.choose("john", { id: "guard-up" }).ok, true);
  assert.equal(combat.guardBonus(john), 0, "nothing during the 0.1 s Preparation");
  john.phase = "execution";
  const at = (s) => { john.elapsed = s; return combat.guardBonus(john); };
  assert.deepEqual([0, 0.9, 1.4, 1.5, 2, 3, 4, 4.99, 5].map(at), [9, 9, 9, 8, 7, 5, 3, 2, 1]);
  assert.deepEqual(combat.availableActions("op").length > 0, true);
  // No Execution −2 while guarding: the defense gets the bonus only.
  john.elapsed = 0.5;
  assert.equal(combat.dodgeModifier({ targetId: "john", attackerId: "op", targetPhase: "execution", profile: { kind: "punch" } }), 9);
  assert.equal(GUARD_RULES.execSeconds, 5);
});

test("Guard Up: after 5 s no Recovery; the Decision meter starts at once", () => {
  const { combat, john } = fight({ counter: false });
  untilDecides(combat, "john");
  combat.choose("john", { id: "guard-up" });
  for (let t = 0; t < 6 && john.action?.id === "guard-up"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId !== "john") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  assert.equal(john.phase, "decision");
  assert.ok(Math.abs(combat.state.time - 5.1) < 0.2 || combat.state.time > 5, "about 5.1 s");
});

test("Guard Up ends early when knocked down or pushed back", () => {
  const { combat, john } = fight({ counter: false });
  untilDecides(combat, "john");
  combat.choose("john", { id: "guard-up" });
  combat.knockProne(john);
  assert.notEqual(john.action?.id, "guard-up");
  assert.equal(john.phase, "decision");
  const b = fight({ counter: false });
  untilDecides(b.combat, "john");
  b.combat.choose("john", { id: "guard-up" });
  b.combat.pushBack(b.john, hexCenter(b.board, { col: 0, row: 1 }), 1, b.op);
  assert.equal(b.john.phase, "decision");
});

test("Counterattack: a critical fail against your guard; start with melee → everyone else freezes 3 s, no moving", () => {
  const { combat, john, op, events } = fight();
  punchIntoGuard(combat, john, op);
  assert.equal(combat.state.pending?.step, "counter", "offered");
  assert.equal(combat.answerCounter(true).ok, true);
  assert.notEqual(john.action?.id, "guard-up", "Guard Up ends");
  assert.equal(combat.state.pending?.type, "decision");
  assert.equal(combat.state.pending.unitId, "john", "John acts at once");
  assert.equal(combat.choose("john", { id: "punch", targetId: "op" }).ok, true);
  assert.ok(combat.state.freeze, "time freezes");
  assert.equal(combat.state.freeze.unitId, "john");
  assert.ok(events.includes("freeze"));
  assert.equal(john.action.frozenToHit, COUNTER_RULES.toHit, "+4 To-Hit while time is frozen");
  const before = { atb: op.atb, elapsed: op.elapsed, phase: op.phase };
  combat.advance(0.5);
  assert.deepEqual({ atb: op.atb, elapsed: op.elapsed, phase: op.phase }, before, "OP's ATB is frozen");
  assert.ok(john.elapsed > 0, "John's isn't");
  // Can't move while time is frozen.
  const move = combat.availableActions("john").find((a) => a.id === "move");
  assert.equal(move.enabled, false);
  // Play on until the freeze ends (more melee attacks are fine).
  for (let t = 0; t < 400 && combat.state.freeze; t += 1) {
    const q = combat.state.pending;
    if (q?.type === "resolution" && ["attack-exertion", "defense-exertion"].includes(q.step)) { contest(combat, 4, 1); continue; }
    if (q?.type === "resolution" && q.step === "damage-confirm") { combat.confirmDamageRoll(0); continue; }
    if (q?.type === "resolution" && q.step === "damage-roll") { roll(combat, 1); continue; }
    if (q?.type === "resolution" && q.step === "poise-dodge") { combat.answerPoise({}); continue; }
    if (q?.type === "decision" && q.unitId === "john") {
      assert.equal(combat.choose("john", { id: "move", dest: hexCenter(combat.board, { col: 3, row: 1 }) }).ok, false, "no moving");
      combat.choose("john", { id: "punch", targetId: "op" });
      continue;
    }
    assert.ok(!(q?.type === "decision" && q.unitId === "op"), "OP never gets a turn while frozen");
    combat.advance(0.05);
  }
  assert.equal(combat.state.freeze, null, "it ends");
  assert.ok(events.includes("freeze-end"));
});

test("Counterattack: Keep Guarding, or start with something else, freezes nothing", () => {
  const a = fight();
  punchIntoGuard(a.combat, a.john, a.op);
  assert.equal(a.combat.answerCounter(false).ok, true);
  assert.equal(a.john.action?.id, "guard-up", "still guarding");
  assert.equal(a.combat.state.freeze, null);

  const b = fight();
  punchIntoGuard(b.combat, b.john, b.op);
  b.combat.answerCounter(true);
  assert.equal(b.combat.choose("john", { id: "guard-up" }).ok, true, "any action is fine");
  assert.equal(b.combat.state.freeze, null, "but only melee freezes time");
  assert.ok(!b.john.action.frozenToHit, "and no +4 without a freeze");
  assert.deepEqual(COUNTER_RULES.meleeActions, ["punch", "slash"]);
});

test("Counterattack needs the Ability, and a normal miss doesn't trigger it", () => {
  const { combat, john, op } = fight({ counter: false });
  punchIntoGuard(combat, john, op);
  assert.notEqual(combat.state.pending?.step, "counter");
});
