// Carry Body and Loot (Jason, 2026-12-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, sameHex, hexCenter } from "../public/js/engine/hexgrid.js";
import { CARRY_RULES } from "../public/js/engine/config.js";

// John stands on OP, who is down. OP carries a pistol on the hip (drawn or
// not), a rifle on the back, a Katana in its sheath, armor and Karma.
function scene({ drawn = false } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  O.karma = 500;
  O.items = [
    { uid: "pistol", kind: "Item", catalogId: "m2911", name: "M2911", weapon: "m2911", slot: "holster", amount: 1, mag: 7 },
    { uid: "rifle", kind: "Item", catalogId: "combat-rifle", name: "Combat Rifle", weapon: "combat-rifle", slot: "back", amount: 1, mag: 30 },
    { uid: "katana", kind: "Item", catalogId: "katana", name: "Katana", weapon: "katana", slot: "sheath", amount: 1 },
    { uid: "vest", kind: "Item", catalogId: "kevlar-vest", name: "Kevlar Vest", slot: "chest", amount: 1, points: [{ shape: "shell", threshold: 25 }] },
    { kind: "Item", catalogId: "ev-flashlight", name: "Flashlight", amount: 1 },
  ];
  O.worn = { "hip-left": "pistol", back: "rifle", sheath: "katana", chest: "vest" };
  const Ja = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  const combat = new Combat({ board, fighters: [J, O, Ja], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.place("jane", { col: 4, row: 3 });
  combat.begin();
  const op = combat.unit("op");
  if (drawn) op.hands = ["pistol"];
  combat.defeat(op);
  return { combat, board, john: combat.unit("john"), op };
}
function untilDecides(combat, who) {
  for (let t = 0; t < 300; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return q;
    if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  throw new Error(`${who} never got a turn`);
}
function finish(combat, unitId) {
  for (let t = 0; t < 30 && combat.unit(unitId).phase !== "decision"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId !== unitId) combat.hold(q.unitId);
    combat.advance(0.05);
  }
}

test("Carry Body and Loot show when someone is down on your hex", () => {
  const { combat } = scene();
  untilDecides(combat, "john");
  const ids = combat.availableActions("john").map((a) => a.id);
  assert.ok(ids.includes("carry"));
  assert.ok(ids.includes("loot"));
  assert.ok(!combat.availableActions("jane").some((a) => a.id === "carry"), "not from another hex");
});

test("Loot takes only weapons in hands, on the shoulders, or sheathed; into the inventory", () => {
  const { combat, john, op } = scene();
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "loot", targetId: "op" }).ok, true);
  finish(combat, "john");
  const got = john.character.items.map((i) => i.uid);
  assert.ok(got.includes("rifle") && got.includes("katana"), "back strap and sheath");
  assert.ok(!got.includes("pistol"), "a holstered pistol stays");
  assert.ok(!got.includes("vest"), "no armor");
  assert.ok(!john.character.items.some((i) => i.name === "Flashlight"), "no other items");
  assert.equal(op.character.karma, 500, "no Karma");
  assert.ok(!Object.values(john.character.worn || {}).includes("rifle"), "into the inventory, not equipped");
  assert.equal(op.character.worn.back, undefined);
  const drawn = scene({ drawn: true });
  untilDecides(drawn.combat, "john");
  drawn.combat.choose("john", { id: "loot", targetId: "op" });
  finish(drawn.combat, "john");
  assert.ok(drawn.john.character.items.some((i) => i.uid === "pistol"), "a pistol in their hand comes too");
});

test("Carry Body: half speed, the body goes with you, Put Down leaves it there", () => {
  const { combat, board, john, op } = scene();
  untilDecides(combat, "john");
  const full = combat.moveSpeedOf(john);
  assert.equal(combat.choose("john", { id: "carry", targetId: "op" }).ok, true);
  finish(combat, "john");
  assert.equal(john.carrying, "op");
  assert.equal(op.carriedBy, "john");
  assert.equal(combat.moveSpeedOf(john), full * CARRY_RULES.speedShare);
  assert.deepEqual(combat.availableActions("john").map((a) => a.id), ["move", "put-down"]);
  // Walk 2 hexes: the body comes along.
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "move", dest: hexCenter(board, { col: 3, row: 1 }) }).ok, true);
  for (let i = 0; i < 400 && !(sameHex(combat.hexOf(john), { col: 3, row: 1 }) && john.phase === "decision"); i += 1) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId !== "john") combat.hold(q.unitId);
    if (q?.type === "decision" && q.unitId === "john") break;
    combat.advance(0.05);
  }
  assert.ok(sameHex(combat.hexOf(john), { col: 3, row: 1 }), "John got there");
  assert.ok(sameHex(combat.hexOf(op), combat.hexOf(john)), "OP came with him");
  // Put Down: OP stays here when John walks on.
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "put-down" }).ok, true);
  finish(combat, "john");
  assert.equal(john.carrying, null);
  assert.equal(op.carriedBy, null);
  assert.equal(combat.moveSpeedOf(john), full);
  assert.ok(sameHex(combat.hexOf(op), { col: 3, row: 1 }));
});

test("A carrier who is knocked down drops the body", () => {
  const { combat, john, op } = scene();
  untilDecides(combat, "john");
  combat.choose("john", { id: "carry", targetId: "op" });
  finish(combat, "john");
  assert.equal(john.carrying, "op");
  combat.knockProne(john);
  assert.equal(john.carrying, null);
  assert.equal(op.carriedBy, null);
});
