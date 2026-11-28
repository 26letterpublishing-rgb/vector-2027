import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG, placeOrder, deliverDue, cleanCart, cartTotal } from "../public/js/engine/shop.js";
import { newClock, clockMs, beginSession, pauseClock, resumeClock, passTime, holdForFight, formatPlayTime, viewMs, clockView } from "../public/js/engine/playclock.js";

test("the Red Hat: 2 Karma, 45 seconds, not black market", () => {
  const hat = CATALOG.find((i) => i.id === "red-hat");
  assert.equal(hat.price, 2);
  assert.equal(hat.currency, "Karma");
  assert.equal(hat.deliverySeconds, 45);
  assert.equal(hat.blackMarket, false);
});

test("checkout takes Karma and books a delivery; it arrives on the play clock", () => {
  const c = { karma: 5 };
  const r = placeOrder(c, [{ id: "red-hat", qty: 2 }], 10_000, () => "o1");
  assert.ok(r.ok);
  assert.equal(c.karma, 1);
  assert.equal(r.order.arriveAt, 55_000);
  assert.deepEqual(deliverDue(c, 54_999), []);
  const done = deliverDue(c, 55_000);
  assert.equal(done.length, 1);
  assert.deepEqual(c.items, [{ kind: "Item", catalogId: "red-hat", name: "Red Hat", amount: 2 }]);
  assert.equal(c.orders, undefined);
  // A second hat stacks.
  placeOrder(c, [{ id: "red-hat", qty: 0 }, { id: "nope", qty: 3 }], 60_000);
  c.karma = 2;
  placeOrder(c, [{ id: "red-hat", qty: 1 }], 60_000);
  deliverDue(c, 200_000);
  assert.equal(c.items[0].amount, 3);
});

test("carts are cleaned and you can't overspend", () => {
  assert.deepEqual(cleanCart([{ id: "red-hat", qty: 1 }, { id: "red-hat", qty: "2" }, { id: "x", qty: 1 }, { id: "red-hat", qty: -4 }]), [{ id: "red-hat", qty: 3 }]);
  assert.equal(cartTotal([{ id: "red-hat", qty: 3 }]), 6);
  const c = { karma: 1 };
  assert.equal(placeOrder(c, [{ id: "red-hat", qty: 1 }], 0).ok, false);
  assert.equal(c.karma, 1);
  assert.equal(placeOrder(c, [], 0).ok, false);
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
