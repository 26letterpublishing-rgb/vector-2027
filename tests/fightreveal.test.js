// A hidden Attribute a PC rolls in a fight unlocks just before the roll (Jason, 2026-12-02).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function scene() {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 });
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  J.attributes.REA = { dice: [4], visible: false };
  J.attributes.STR = { dice: [4], visible: false };
  O.attributes.REA = { dice: [4], visible: false };
  const combat = new Combat({ board, fighters: [J, O], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  const events = [];
  combat.on((e) => { if (e.type === "attribute-revealed") events.push(e); });
  return { combat, events };
}

test("a PC's Dodge unlocks a hidden REA (Dodge rolls REA), once", () => {
  const { combat, events } = scene();
  const p = { type: "resolution", attackerId: "op", targetId: "john", step: "defense-exertion", attack: {}, defense: {} };
  combat.emit({ type: "pending", pending: p });
  combat.emit({ type: "pending", pending: { ...p, step: "defense-roll" } });
  assert.equal(combat.unit("john").character.attributes.REA.visible, true);
  assert.deepEqual(combat.unit("john").character.attributes.REA.dice, [4]);
  assert.equal(events.length, 1);
  assert.equal(events[0].key, "REA");
});

test("a Punch's damage unlocks a hidden STR; NPCs never unlock", () => {
  const { combat, events } = scene();
  combat.emit({ type: "pending", pending: { type: "resolution", attackerId: "john", targetId: "op", step: "damage-confirm", attack: {}, defense: {} } });
  assert.equal(combat.unit("john").character.attributes.STR.visible, true);
  combat.emit({ type: "pending", pending: { type: "resolution", attackerId: "john", targetId: "op", step: "defense-exertion", attack: {}, defense: {} } });
  assert.equal(combat.unit("op").character.attributes.REA.visible, false);
  assert.deepEqual(events.map((e) => e.key), ["STR"]);
});
