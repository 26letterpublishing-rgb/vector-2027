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
  const rocket = CATALOG.find((i) => i.art === "rocket-launcher");
  assert.match(itemArt(glock, "Grey"), /<img class="cm-art cm-art-img" src="assets\/items\/my-first-glock\.png"/);
  assert.ok(!ITEM_PICTURES.has("rocket-launcher"));
  assert.match(itemArt(rocket), /^<svg/);
});
