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
