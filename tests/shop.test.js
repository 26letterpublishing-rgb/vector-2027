import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG, placeOrder, deliverDue, cleanCart, cartTotal, wearItem, wornArmor, wornItems, snapDelivery, deliveryLabel, DELIVERY_STEPS } from "../public/js/engine/shop.js";
import { hitArmor } from "../public/js/engine/armor.js";
import { newClock, clockMs, beginSession, pauseClock, resumeClock, passTime, holdForFight, formatPlayTime, viewMs, clockView } from "../public/js/engine/playclock.js";

test("the Red Hat: 2 Karma, 45 seconds (snaps to 1 Minute), not black market", () => {
  const hat = CATALOG.find((i) => i.id === "red-hat");
  assert.equal(hat.price, 2);
  assert.equal(hat.currency, "Karma");
  assert.equal(hat.deliverySeconds, 60);
  assert.equal(hat.blackMarket, false);
});

test("delivery times snap to Jason's set steps", () => {
  assert.equal(snapDelivery(8), 30);
  assert.equal(snapDelivery(40), 30);
  assert.equal(snapDelivery(45), 60, "a tie goes to the longer step");
  assert.equal(snapDelivery(10 * 60), 5 * 60);
  assert.equal(snapDelivery(13 * 60), 20 * 60);
  assert.equal(snapDelivery(48 * 3600), 2 * 86400);
  assert.equal(snapDelivery(999 * 86400), 30 * 86400);
  assert.equal(deliveryLabel(7 * 86400), "1 Week");
  for (const i of CATALOG) assert.ok(DELIVERY_STEPS.some(([s]) => s === i.deliverySeconds), i.id);
  assert.equal(CATALOG.find((i) => i.id === "leather-jacket").deliverySeconds, 5 * 60);
  assert.equal(CATALOG.find((i) => i.id === "kevlar-vest").deliverySeconds, 86400);
});

test("a checkout splits into one package per delivery time", () => {
  const c = { karma: 200 };
  const r = placeOrder(c, [
    { id: "kevlar-vest", qty: 1 }, { id: "red-hat", qty: 1 }, { id: "blue-hat", qty: 2 }, { id: "hoodie", qty: 1 },
  ], 0, () => "o");
  assert.ok(r.ok);
  // Hoodie 8s → 30s; both hats 12s/45s → 30s / 1 min; vest 1 day.
  assert.deepEqual(r.orders.map((o) => [o.arriveAt / 1000, o.lines.map((l) => l.id).join()]),
    [[30, "blue-hat,hoodie"], [60, "red-hat"], [86400, "kevlar-vest"]]);
  assert.equal(r.orders.reduce((s, o) => s + o.total, 0), 53 + 2 + 6 + 7);
  assert.equal(c.karma, 200 - 68);
  assert.equal(c.orders.length, 3);
  assert.equal(new Set(r.orders.map((o) => o.id)).size, 3);
  assert.equal(deliverDue(c, 30_000).length, 1);
  assert.equal(c.items.length, 3);
  assert.equal(deliverDue(c, 86_400_000).length, 2);
  assert.equal(c.orders, undefined);
});

test("checkout takes Karma and books a delivery; it arrives on the play clock", () => {
  const c = { karma: 5 };
  const r = placeOrder(c, [{ id: "red-hat", qty: 2 }], 10_000, () => "o1");
  assert.ok(r.ok);
  assert.equal(c.karma, 1);
  assert.equal(r.order.arriveAt, 70_000);
  assert.equal(r.orders.length, 1);
  assert.deepEqual(deliverDue(c, 69_999), []);
  const done = deliverDue(c, 70_000);
  assert.equal(done.length, 1);
  // Hats are head-slot wearables now: one item each, with their own colour.
  assert.equal(c.items.length, 2);
  assert.ok(c.items.every((i) => i.catalogId === "red-hat" && i.slot === "head" && i.color === "Red" && i.uid && i.points.length === 0));
  assert.notEqual(c.items[0].uid, c.items[1].uid);
  assert.equal(c.orders, undefined);
});

test("carts are cleaned and you can't overspend", () => {
  assert.deepEqual(cleanCart([{ id: "red-hat", qty: 1 }, { id: "red-hat", qty: "2" }, { id: "x", qty: 1 }, { id: "red-hat", qty: -4 }]), [{ id: "red-hat", color: "Red", qty: 3 }]);
  // Colours: a real option is kept, a made-up one falls back to the first.
  assert.deepEqual(cleanCart([{ id: "hoodie", qty: 1, color: "Purple" }, { id: "hoodie", qty: 1, color: "Plaid" }]).map((l) => l.color), ["Purple", "Black"]);
  assert.equal(cartTotal([{ id: "red-hat", qty: 3 }]), 6);
  const c = { karma: 1 };
  assert.equal(placeOrder(c, [{ id: "red-hat", qty: 1 }], 0).ok, false);
  assert.equal(c.karma, 1);
  assert.equal(placeOrder(c, [], 0).ok, false);
});

test("Jason's starter armor list is in Cart Mart", () => {
  const get = (id) => CATALOG.find((i) => i.id === id);
  const pts = (id) => get(id).armor.map((p) => `${p.threshold}${p.shape === "shell" ? "S" : "T"}`).join(" ");
  assert.equal(CATALOG.filter((i) => i.category === "Armor" || i.category === "Apparel").length, 11);
  assert.equal(pts("kevlar-vest"), "3T 25S 15S 10S 1T");
  assert.equal(get("kevlar-vest").price, 53);
  assert.equal(get("kevlar-vest").deliverySeconds, 86400);
  assert.equal(pts("combat-boots"), "10T 20S");
  assert.equal(get("combat-boots").slot, "legs");
  assert.equal(get("hoodie").colors.length, 8);
  assert.equal(get("blue-hat").armor.length, 0);
});

test("wear armor, take a hit: Chest, then Arms/Legs, then Head; broken points stay broken", () => {
  const c = { karma: 100 };
  placeOrder(c, [{ id: "hoodie", qty: 1, color: "Navy" }, { id: "knee-pads", qty: 1 }, { id: "bicycle-helmet", qty: 1, color: "Red" }], 0);
  deliverDue(c, 999_999);
  const uid = (id) => c.items.find((i) => i.catalogId === id).uid;
  assert.equal(wearItem(c, "head", uid("hoodie")).ok, false, "a hoodie doesn't go on your head");
  for (const [slot, id] of [["chest", "hoodie"], ["legs", "knee-pads"], ["head", "bicycle-helmet"]]) assert.ok(wearItem(c, slot, uid(id)).ok);
  // 5S 5S 2S | 3S 3S | 10S: a hit of 13 breaks 5S 5S (10) then 2S (12), 1 left: absorbed by the first knee pad.
  const r = hitArmor(wornArmor(c), 13);
  assert.equal(r.remaining, 0);
  assert.deepEqual(c.items.find((i) => i.catalogId === "hoodie").points.map((p) => Boolean(p.broken)), [true, true, true]);
  assert.equal(c.items.find((i) => i.catalogId === "knee-pads").points.some((p) => p.broken), false);
  // Take the hoodie off: the knee pads are next.
  assert.ok(wearItem(c, "chest", null).ok);
  assert.equal(Object.keys(wornItems(c)).sort().join(), "head,legs");
});

test("play clock: begin, pause, resume, pass time, fights hold it", () => {
  const k = newClock();
  resumeClock(k, 0);
  assert.equal(clockMs(k, 5000), 0, "nothing runs before session 1");
  assert.equal(beginSession(k, 1000), 1);
  assert.equal(clockMs(k, 4000), 3000);
  pauseClock(k, 4000);
  assert.equal(clockMs(k, 99_000), 3000);
  resumeClock(k, 10_000);
  passTime(k, 60_000);
  assert.equal(clockMs(k, 12_000), 65_000);
  holdForFight(k, true, 12_000);
  assert.equal(clockMs(k, 50_000), 65_000);
  holdForFight(k, false, 50_000);
  assert.equal(clockMs(k, 51_000), 66_000);
  // The GM's own pause isn't undone by a fight un-pausing.
  pauseClock(k, 51_000);
  holdForFight(k, false, 52_000);
  assert.equal(clockMs(k, 60_000), 66_000);
  assert.equal(beginSession(k, 60_000), 2);
  assert.equal(formatPlayTime((6 * 3600 + 22 * 60 + 18) * 1000), "6h 22m 18s");
  assert.equal(viewMs(clockView(k, 61_000), 61_000, 63_000), 69_000);
});
