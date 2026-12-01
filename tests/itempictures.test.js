import fs from "node:fs";
// Marketplace Art (2026-11-30): every listed picture exists and belongs to a
// Cart Mart item; items without one keep their drawn picture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ITEM_PICTURES } from "../public/js/ui/itempictures.js";
import { CATALOG } from "../public/js/engine/shop.js";
import { itemArt } from "../public/js/ui/itemart.js";

test("every listed picture is a file and a Cart Mart item", () => {
  const arts = new Set(CATALOG.map((i) => i.art));
  for (const id of ITEM_PICTURES) {
    assert.ok(existsSync(new URL(`../public/assets/items/${id}.png`, import.meta.url)), `${id}.png missing`);
    assert.ok(arts.has(id), `${id} is not a Cart Mart item`);
  }
});

test("a picture shows as an image; a missing one keeps the drawing", () => {
  const glock = CATALOG.find((i) => i.art === "my-first-glock");
  const rocket = CATALOG.find((i) => i.art === "brass-knuckles"); // still no picture
  // The Hushpuppy (Jason's picture, 2026-12-01) is a file now.
  assert.ok(ITEM_PICTURES.has("hushpuppy") && fs.existsSync(new URL("../public/assets/items/hushpuppy.png", import.meta.url)));
  assert.match(itemArt(glock, "Grey"), /<img class="cm-art cm-art-img" src="assets\/items\/my-first-glock\.png"/);
  assert.ok(!ITEM_PICTURES.has("brass-knuckles"));
  assert.match(itemArt(rocket), /^<svg/);
});

test("every gun offers the same 13 colours; its own first colour stays the default", async () => {
  const { GUN_COLORS } = await import("../public/js/engine/shop.js");
  const { WEAPONS } = await import("../public/js/engine/config.js");
  assert.equal(GUN_COLORS.length, 13);
  const guns = CATALOG.filter((i) => i.weapon && WEAPONS[i.weapon]?.ammo);
  assert.ok(guns.length > 80);
  for (const g of guns) assert.deepEqual([...g.colors].sort(), [...GUN_COLORS].sort(), g.name);
  assert.equal(CATALOG.find((i) => i.id === "m2911").colors[0], "Silver");
  assert.deepEqual(CATALOG.find((i) => i.id === "katana").colors, ["Black", "Red", "White"]); // blades unchanged
});

test("16-bit Ability icons: every icon is a file; unknown kinds use the default", async () => {
  const { ICON_PNGS, abilityIconURL, abilityIcon } = await import("../public/js/ui/abilityicons.js");
  for (const k of ICON_PNGS) assert.ok(existsSync(new URL(`../public/assets/icons/${k}.png`, import.meta.url)), `${k}.png missing`);
  assert.equal(abilityIconURL("energy-2"), "assets/icons/energy.png");
  assert.equal(abilityIconURL("ph:class:drone-shepherd:1"), "assets/icons/_default.png");
  assert.match(abilityIcon("ph:class:drone-shepherd:1", { rainbow: true, sheen: true }), /class="ab-icon ab-sheen"/);
  assert.doesNotMatch(abilityIcon("ph:class:drone-shepherd:1", { rainbow: true }), /ab-sheen/);
  assert.doesNotMatch(abilityIcon("fusion", { color: "#ff6673", sheen: true }), /ab-sheen/);
});

test("unlock cards use a 16-bit picture once it exists, else their drawing", async () => {
  const { cardIcon } = await import("../public/js/ui/abilityicons.js");
  assert.equal(cardIcon("unlock-not-drawn-yet", "#fff", "<svg/>"), "<svg/>");
  assert.match(cardIcon("_default", "#fff", "<svg/>"), /card-icon[\s\S]*assets\/icons\/_default\.png/);
});

test("all five UNLOCKED! card pictures are in the game (Codex, 2026-12-01)", async () => {
  const fs = await import("node:fs");
  const { ICON_PNGS } = await import("../public/js/ui/abilityicons.js");
  for (const name of ["unlock-hold", "unlock-tackle", "unlock-prone", "unlock-aiming", "unlock-insight"]) {
    assert.ok(ICON_PNGS.has(name), name);
    assert.ok(fs.existsSync(new URL(`../public/assets/icons/${name}.png`, import.meta.url)), name);
  }
});
