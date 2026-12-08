// Aftermarket (Black Courier; Jason, 2026-12-08): weapons the party buys can arrive with permanent buffs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rollAftermarket, aftermarketRolls, aftermarketDice, aftermarketLine, withAftermarket, canBuff } from "../public/js/engine/aftermarket.js";
import { placeOrder, deliverDue } from "../public/js/engine/shop.js";
import { receiveBmOrder } from "../public/js/engine/blackmarket.js";
import { WEAPONS, GRENADES } from "../public/js/engine/config.js";
import { BM_WEAPONS } from "../public/js/engine/bmweapondefs.js";
import { BLACK_COURIER } from "../public/js/engine/classabilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

const always = () => 0, never = () => 0.99;

test("Aftermarket: a Black Courier Ability, 5 Black Courier Abilities first, Mechanics balls", () => {
  const e = BLACK_COURIER.find((x) => x.id === "bc:aftermarket");
  assert.equal(e.ownClass, 5);
  assert.equal(e.from.skill, "Mechanics");
});

test("Aftermarket: four separate 1 in 6 rolls; a weapon can get all four", () => {
  assert.deepEqual(rollAftermarket(WEAPONS["combat-rifle"], 1, always), { mult: true, amp: true, dice: true, bigger: true });
  assert.equal(rollAftermarket(WEAPONS["combat-rifle"], 1, never), null);
  assert.equal(rollAftermarket(WEAPONS["combat-rifle"], 0, always), null, "nobody has it");
  // 1 in 6: a roll under 1/6 hits.
  assert.deepEqual(rollAftermarket(WEAPONS["combat-rifle"], 1, () => 0.16), { mult: true, amp: true, dice: true, bigger: true });
  assert.equal(rollAftermarket(WEAPONS["combat-rifle"], 1, () => 0.17), null);
});

test("Aftermarket: two couriers each roll; a buff lands if either hits", () => {
  const seq = [0.9, 0.1, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9];
  let i = 0;
  assert.deepEqual(rollAftermarket(WEAPONS["combat-rifle"], 2, () => seq[i++]), { mult: true });
  const party = [{ abilities: [{ id: "bc:aftermarket" }] }, { abilities: [{ id: "bc:aftermarket" }] }, { abilities: [] }];
  assert.equal(aftermarketRolls(party), 2);
});

test("Aftermarket: no grenades, nothing without damage; d20 weapons can't get bigger dice", () => {
  assert.equal(canBuff(GRENADES["frag-grenade"]), false);
  assert.equal(canBuff(GRENADES.flashbang), false);
  assert.equal(canBuff(BM_WEAPONS["widowmaker-mine"]), false);
  assert.equal(rollAftermarket(WEAPONS["rocket-hammer"], 1, always).bigger, undefined);
});

test("Aftermarket: dice doubled, then one size bigger (max d20)", () => {
  assert.deepEqual(aftermarketDice([8, 8], { dice: true }), [8, 8, 8, 8]);
  assert.deepEqual(aftermarketDice([12, 6], { bigger: true }), [20, 8]);
  assert.deepEqual(aftermarketDice([20], { dice: true, bigger: true }), [20, 20]);
  assert.deepEqual(withAftermarket({ damageDice: [6] }, { dice: true }).damageDice, [6, 6]);
  assert.equal(aftermarketLine("Combat Rifle", { amp: true, dice: true }, { damageDice: [8, 8] }), "Your Combat Rifle came with Amp ×1.2 and twice the damage dice (2d8 → 4d8). It's yours for good.");
});

test("Aftermarket at Cart Mart: noted at purchase, rolled on delivery; older purchases stay plain", () => {
  const c = { karma: 100000 };
  placeOrder(c, [{ id: "combat-rifle", qty: 1 }, { id: "ammo-rfl", qty: 1 }], 0, undefined, { fixedDeliveryMs: 0, aftermarket: 1 });
  placeOrder(c, [{ id: "combat-rifle", qty: 1 }], 0, undefined, { fixedDeliveryMs: 0 });
  const orders = deliverDue(c, 1, undefined, always);
  const rifles = c.items.filter((i) => i.weapon === "combat-rifle");
  assert.equal(rifles.length, 2);
  assert.deepEqual(rifles[0].aftermarket, { mult: true, amp: true, dice: true, bigger: true });
  assert.equal(rifles[1].aftermarket, undefined, "bought without Aftermarket in the party");
  const lines = orders.flatMap((o) => o.lines);
  assert.equal(lines.filter((l) => l.aftermarket).length, 1, "the delivery card gets the line");
  assert.equal(lines.find((l) => l.id === "ammo-rfl").am, undefined, "ammo isn't a weapon");
  const d = { karma: 100000 };
  placeOrder(d, [{ id: "combat-rifle", qty: 1 }], 0, undefined, { fixedDeliveryMs: 0, aftermarket: 1 });
  const unlucky = deliverDue(d, 1, undefined, never);
  assert.equal(d.items[0].aftermarket, undefined);
  assert.equal(unlucky[0].lines[0].aftermarket, undefined, "no line, no failed roll shown");
});

test("Aftermarket on the Black Market: rolled when it's picked up; fakes get nothing", () => {
  const c = { items: [], bmOrders: [] };
  const order = { id: "o1", itemId: "leash-smart-pistol", name: "Leash Smart Pistol", status: "told", outcome: "clean", am: 1 };
  c.bmOrders.push(order);
  receiveBmOrder(c, order, always);
  assert.deepEqual(c.items[0].aftermarket, { mult: true, amp: true, dice: true, bigger: true });
  assert.deepEqual(order.aftermarket, c.items[0].aftermarket);
  const fake = { id: "o2", itemId: "leash-smart-pistol", name: "Leash Smart Pistol", status: "told", outcome: "fake", am: 1 };
  c.bmOrders.push(fake);
  receiveBmOrder(c, fake, always);
  assert.equal(c.items[1].aftermarket, undefined);
});

test("Aftermarket in a fight: ×1.5 as its own multiplier and Amp ×1.2", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const combat = new Combat({ board, fighters: [makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 })], rng: () => 0.5 });
  combat.place("a", { col: 1, row: 1 });
  combat.place("b", { col: 2, row: 1 });
  combat.begin();
  const A = combat.unit("a").character;
  const profile = combat.punchProfile(A);
  const plain = combat.attackDamage(A, { attackerId: "a", targetId: "b", profile, outcome: {}, targetPhase: "decision" }, 10);
  const buffed = combat.attackDamage(A, { attackerId: "a", targetId: "b", profile: { ...profile, aftermarket: { mult: true, amp: true } }, outcome: {}, targetPhase: "decision" }, 10);
  assert.ok(buffed.mults.some((m) => m.label === "Aftermarket" && m.value === 1.5));
  assert.equal(buffed.amp, 1.2);
  assert.equal(buffed.ampName, "Aftermarket");
  assert.ok(buffed.applied > plain.applied * 1.5);
});
