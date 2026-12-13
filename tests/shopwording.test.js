// Cart Mart's wording matches how the game plays (Jason, 2026-12-13): melee reach and sniper rifles' minimum range.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../public/js/engine/shop.js";
import { WEAPONS } from "../public/js/engine/config.js";

test("Cart Mart lists each melee weapon's real reach", () => {
  for (const i of CATALOG) {
    const w = WEAPONS[i.weapon];
    if (w?.kind !== "melee") continue;
    assert.equal(Object.fromEntries(i.stats).Reach, w.reach > 1 ? `up to ${w.reach} hexes away` : "adjacent hexes", w.name);
    assert.equal(Object.fromEntries(i.stats).Hands, w.hands === 2 ? "two hands only" : undefined, w.name);
  }
});
test("Every minimum range says closer than, with the weapon's own number", () => {
  const list = Object.values(WEAPONS).filter((w) => w.minRange);
  assert.equal(list.length, 10);
  for (const w of list) assert.ok(w.special.includes(`−5 To-Hit against anyone closer than ${w.minRange} hexes.`), w.name);
});
