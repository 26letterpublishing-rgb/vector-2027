// Called Shot (Jason, 2026-12-07/08): Melee 3 / Firearms 3; aim at one armor piece or an exposed area; only a
// critical hits; the damage is the plain dice, no multipliers; double Preparation; never at a Mech.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, actionTiming } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { placeOrder, deliverDue, wearItem, wornArmor } from "../public/js/engine/shop.js";
import { calledTargets, canCall, EXPOSED } from "../public/js/engine/calledshot.js";

function setup({ melee = 3, armor = true } = {}) {
  const board = createBoard({ cols: 10, rows: 5 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 4 })];
  fighters[0].skills.Melee = melee;
  if (armor) {
    const op = fighters[1];
    op.karma = 1e6;
    placeOrder(op, [{ id: "hoodie", qty: 1, color: "Grey" }], 0);
    deliverDue(op, 1e9);
    wearItem(op, "chest", op.items[0].uid);
  }
  const combat = new Combat({ board, fighters, rng: () => 0.5 });
  combat.place("john", { col: 2, row: 2 });
  combat.place("op", { col: 2, row: 2 });
  combat.begin();
  return { combat, john: fighters[0], op: fighters[1] };
}
function untilJohn(combat) {
  for (let t = 0; t < 400; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
}
// Play the punch out with fixed dice: John's To-Hit dice, OP's Dodge dice, the damage dice.
function playPunch(combat, { hit, dodge, damage }) {
  for (let t = 0; t < 60; t += 0.05) {
    const p = combat.state.pending;
    if (!p) { combat.advance(0.05); continue; }
    if (p.type === "decision") { if (p.unitId !== "john") combat.hold(p.unitId); else return; continue; }
    if (p.step.endsWith("exertion")) combat.chooseExertion(false);
    else if (p.step === "damage-confirm") combat.confirmDamageRoll();
    else if (p.step === "attack-roll") combat.submitRoll(combat.rollSpec().sides.map(() => hit));
    else if (p.step === "defense-roll") combat.submitRoll(combat.rollSpec().sides.map(() => dodge));
    else if (p.step === "damage-roll") { combat.submitRoll(combat.rollSpec().sides.map(() => damage)); return; }
    else if (p.step?.startsWith("poise")) combat.answerPoise({});
    else if (p.step === "showstopper") combat.setShowstopper(1);
    else return;
  }
}

test("Called Shot needs Melee 3, and doubles the punch's Preparation", () => {
  const { combat, john } = setup({ melee: 2 });
  untilJohn(combat);
  assert.equal(canCall(john, "punch"), false);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", called: "chest" }).ok, false);
  john.skills.Melee = 3;
  const plain = combat.previewTiming("john", "punch");
  const called = combat.previewTiming("john", "punch", null, { called: "chest" });
  assert.ok(Math.abs(called.preparation.seconds - plain.preparation.seconds * 2) < 1e-9);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", called: "chest" }).ok, true);
  assert.ok(Math.abs(combat.unit("john").action.timing.preparation - actionTiming(john, "punch").preparation.seconds * 2) < 1e-9);
});

test("the targets: each armored slot, and the exposed area while a slot is bare", () => {
  const { op } = setup();
  const slots = calledTargets(op).map((t) => t.slot);
  assert.ok(slots.includes("chest"));
  assert.ok(slots.includes(EXPOSED));
  assert.ok(!slots.includes("head"), "no head armor: it's part of the exposed area");
});

test("a hit that isn't a critical misses", () => {
  const { combat, op } = setup({ armor: false });
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", called: EXPOSED }).ok, true);
  const before = { ...op.hp };
  playPunch(combat, { hit: 4, dodge: 3, damage: 4 }); // beats the Dodge, but not double it
  assert.deepEqual(op.hp, before);
  assert.ok(combat.state.log.some((l) => /Called Shot misses: it needed a critical/.test(l.text)));
});

test("a critical Called Shot deals the plain dice into the chosen armor piece", () => {
  const { combat, op } = setup();
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", called: "chest" }).ok, true);
  playPunch(combat, { hit: 8, dodge: 1, damage: 6 });
  assert.ok(combat.state.log.some((l) => /Called Shot HITS: Chest/.test(l.text)));
  const line = combat.state.log.find((l) => /John → OP \d+ dmg/.test(l.text));
  assert.match(line.text, / 24 dmg/, "4 dice at 6, no multipliers (a normal critical punch is 105)");
  assert.doesNotMatch(line.detail[0], /CRIT/);
  assert.ok(wornArmor(op).chest.some((pt) => pt.broken), "the hoodie took the hit");
});

test("an exposed-area Called Shot skips the armor and the damage is just the dice", () => {
  const { combat, op } = setup();
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op", called: EXPOSED }).ok, true);
  playPunch(combat, { hit: 8, dodge: 1, damage: 6 });
  assert.ok(wornArmor(op).chest.every((pt) => !pt.broken), "the hoodie isn't touched");
  const line = combat.state.log.find((l) => /John → OP \d+ dmg/.test(l.text));
  assert.ok(line, "damage was dealt");
  assert.match(line.text, / 24 dmg/, "4 dice at 6, no multipliers");
});
