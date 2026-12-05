// What Cart Mart sells at the start of a campaign (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, cartMartSells, catalogItem, placeOrder } from "../public/js/engine/shop.js";

const stock = new Set(["my-first-glock", "combat-rifle"]);
const item = (pred) => CATALOG.find(pred);

test("no ammo, attachments, rockets or Mech until they make sense", () => {
  const c = { karma: 100000, items: [] };
  assert.equal(cartMartSells(item((i) => i.mech), stock, c), false, "Mechs wait for the Black Market");
  assert.equal(cartMartSells(catalogItem("ammo-pst"), stock, c), false);
  assert.equal(cartMartSells(catalogItem("ammo-rkt"), stock, c), false);
  assert.equal(cartMartSells(catalogItem("att-silencer"), stock, c), false);
  assert.equal(cartMartSells(catalogItem("my-first-glock"), stock, c), true, "weapons on sale still show");
  assert.equal(cartMartSells(catalogItem("ammo-pst"), null, c), true, "Explore Features sells everything");
  // A gun on its way: its ammo and attachments appear.
  assert.equal(placeOrder(c, [{ id: "my-first-glock", qty: 1 }], 0, undefined, { stock }).ok, true);
  assert.equal(cartMartSells(catalogItem("ammo-pst"), stock, c), true);
  assert.equal(cartMartSells(catalogItem("att-silencer"), stock, c), true);
  assert.equal(cartMartSells(catalogItem("ammo-rfl"), stock, c), false, "not for a gun they don't have");
  // The GM's computer refuses what isn't on sale.
  const r = placeOrder(c, [{ id: "ammo-rkt", qty: 1 }], 0, undefined, { stock });
  assert.equal(r.ok, false);
});

test("ammo is NEW after buying a gun that uses it, until the ammo is bought", async () => {
  const { ammoIsNew } = await import("../public/js/engine/shop.js");
  const c = { karma: 100000, items: [] };
  const pst = catalogItem("ammo-pst");
  assert.equal(ammoIsNew(pst, c), false, "no gun, nothing new");
  placeOrder(c, [{ id: "my-first-glock", qty: 1 }], 0, undefined, { stock });
  assert.equal(ammoIsNew(pst, c), true);
  assert.equal(ammoIsNew(catalogItem("ammo-rfl"), c), false);
  placeOrder(c, [{ id: "ammo-pst", qty: 1 }], 0, undefined, { stock });
  assert.equal(ammoIsNew(pst, c), false, "bought once: not new any more");
  assert.deepEqual(c.boughtAmmo, ["PST"]);
});

test("everyday items: ~4 in each of 10 categories, cheap, fast, no game use", async () => {
  const { hasGameUse } = await import("../public/js/engine/shop.js");
  const cats = ["Toys and Games", "Groceries", "Home Improvement", "Books", "Electronics", "Pets", "Beauty & Health", "Automotive", "Cybernetics", "Outdoors"];
  for (const cat of cats) {
    const items = CATALOG.filter((i) => i.flavor && i.category === cat);
    assert.ok(items.length >= 4, cat);
    for (const i of items) {
      assert.equal(hasGameUse(i), false, i.id);
      assert.ok(i.price <= 30, i.id);
      assert.ok(i.deliverySeconds <= 3600, i.id);
      assert.equal(cartMartSells(i, stock, {}), true, "on sale from the start");
    }
  }
  assert.equal(hasGameUse(catalogItem("red-hat")), false, "the hats are flavor too");
  assert.equal(hasGameUse(catalogItem("kevlar-vest")), true);
  assert.equal(hasGameUse(catalogItem("ammo-pst")), true);
});

test("sell for half price minus a 25 Karma fee (no sale without profit); discard removes", async () => {
  const { sellItem, discardItem, sellProfit, deliverDue, SELL_FEE } = await import("../public/js/engine/shop.js");
  assert.equal(SELL_FEE, 25);
  const c = { karma: 100000, items: [] };
  placeOrder(c, [{ id: "my-first-glock", qty: 1 }, { id: "ev-playing-cards", qty: 3 }, { id: "ammo-pst", qty: 2 }], 0, undefined, {});
  deliverDue(c, 1e15);
  const glock = c.items.find((i) => i.weapon);
  const price = catalogItem("my-first-glock").price;
  const before = c.karma;
  assert.equal(sellProfit(glock), Math.floor(price / 2) - 25);
  const cards = c.items.find((i) => i.catalogId === "ev-playing-cards");
  assert.equal(sellProfit(cards), 1 - 25, "cheap things make no profit");
  assert.equal(sellItem(c, "ev-playing-cards").ok, false);
  // Discard one card from the stack of 3.
  assert.equal(discardItem(c, "ev-playing-cards").ok, true);
  assert.equal(cards.amount, 2);
  // Ammo: the whole stack of rounds.
  assert.equal(discardItem(c, "ammo-pst").ok, true);
  assert.equal(c.items.some((i) => i.ammo), false);
  // A worn / holstered item can't go.
  c.worn = { "hip-left": glock.uid };
  assert.equal(sellItem(c, glock.uid).ok, false);
  delete c.worn["hip-left"];
  const r = sellItem(c, glock.uid);
  if (sellProfit({ catalogId: "my-first-glock" }) > 0) {
    assert.equal(r.ok, true);
    assert.equal(c.karma, before + Math.floor(price / 2) - 25);
    assert.equal(c.items.some((i) => i.weapon), false);
  } else assert.equal(r.ok, false);
});

test("playtest 2026-12-04: a cart bigger than the limit is refused, never charged short", async () => {
  const { CART_MAX_LINES, cartTotal } = await import("../public/js/engine/shop.js");
  const ids = CATALOG.filter((i) => !i.mech && i.price > 0).slice(0, CART_MAX_LINES + 5).map((i) => i.id);
  const c = { karma: 1e9, items: [] };
  const r = placeOrder(c, ids.map((id) => ({ id, qty: 1 })), 0);
  assert.equal(r.ok, false);
  assert.equal(c.karma, 1e9);
  const ok = placeOrder(c, ids.slice(0, 3).map((id) => ({ id, qty: 1 })), 0);
  if (ok.ok) assert.equal(1e9 - c.karma, cartTotal(ids.slice(0, 3).map((id) => ({ id, qty: 1 }))));
});
