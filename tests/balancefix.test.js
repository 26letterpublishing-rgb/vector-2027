// Balance fixes (Jason, 2026-12-07): Coupon Exploit covers one item and that item can't be resold; Superior
// Reverence once per session; Grey mental dice 2 XP cheaper (tests/racestart.test.js); Rocket Launchers get more damage dice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { placeOrder, deliverDue, sellItem, catalogItem, CATALOG } from "../public/js/engine/shop.js";
import { fenceItem } from "../public/js/engine/courier.js";
import { COUPON_DISCOUNT } from "../public/js/engine/itemuse.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { LobbyHost } from "../public/js/net/lobby.js";

const pricey = CATALOG.filter((i) => i.weapon && i.price >= 1000 && !i.blackMarket).sort((a, b) => b.price - a.price)[0];
const cheap = CATALOG.filter((i) => i.weapon && !i.blackMarket).sort((a, b) => a.price - b.price)[0];

test("Coupon Exploit: 85% off the most expensive item only; the rest pays full price", () => {
  const c = { karma: 1e6 };
  const r = placeOrder(c, [{ id: cheap.id, qty: 3 }, { id: pricey.id, qty: 2 }], 0, undefined, { coupon: COUPON_DISCOUNT });
  assert.equal(r.ok, true);
  const couponPrice = pricey.price - Math.ceil(pricey.price * COUPON_DISCOUNT);
  assert.equal(1e6 - c.karma, cheap.price * 3 + pricey.price + couponPrice);
});

test("Coupon Exploit: the coupon item can't be sold back or Fenced; its twin can", () => {
  const c = { karma: 1e6, abilities: [{ id: "bc:fence" }] };
  placeOrder(c, [{ id: pricey.id, qty: 2 }], 0, () => "o", { coupon: COUPON_DISCOUNT, fixedDeliveryMs: 0 });
  deliverDue(c, 1);
  const [a, b] = c.items;
  assert.equal(a.couponed, true);
  assert.equal(b.couponed, undefined);
  const before = c.karma;
  assert.equal(sellItem(c, a.uid).ok, false);
  assert.equal(fenceItem(c, c.items.indexOf(a)).ok, false);
  assert.equal(sellItem(c, b.uid).ok, true);
  assert.ok(c.karma > before);
});

test("Superior Reverence: once per session", () => {
  const c = createCharacter({ id: "g", name: "G", race: "Human", className: "Chaos Engineer", skills: ["Athletics", "Brawn", "Resilience", "Firearms"] });
  c.abilities = [{ id: "ge:superior-reverence" }];
  c.reverence = 9;
  const sent = [];
  const host = { characters: { p: c }, bmRoom: { session: 4 }, milestones: 2, toInbox() {}, save() {}, broadcast() {}, onChange() {}, send: (m) => sent.push(m) };
  LobbyHost.prototype.superiorReverence.call(host, "p", () => 0.5);
  assert.equal(c.reverence, 6);
  assert.equal(c.pendingMilestones.length, 1);
  LobbyHost.prototype.superiorReverence.call(host, "p", () => 0.5);
  assert.equal(c.reverence, 6, "not twice in one session");
  assert.match(sent.at(-1).text, /used up this session/);
  host.bmRoom.session = 5;
  LobbyHost.prototype.superiorReverence.call(host, "p", () => 0.5);
  assert.equal(c.reverence, 3, "a new session, a new one");
});

test("Rocket Launcher: 10d12 (Homing 9d12); range and speed unchanged", () => {
  const w = WEAPONS["rocket-launcher"];
  assert.equal(w.damageDice.length, 10);
  assert.equal(WEAPONS["homing-launcher"].damageDice.length, 9);
  assert.equal(w.range, 5);
  assert.equal(w.phases.preparation.base + w.phases.execution.base + w.phases.recovery.base, 23);
  assert.equal(catalogItem("rocket-launcher").price, 5000);
});
