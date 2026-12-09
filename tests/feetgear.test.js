// The Feet slot, footwear Move Speed and the new armor and clothing (Jason, 2026-12-08; ../New Gear Proposal.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, addCatalogLine, wearItem, wornArmor } from "../public/js/engine/shop.js";
import { ARMOR_SLOTS, armorTrack, pointText } from "../public/js/engine/armor.js";
import { BM_WEAR, bmItem } from "../public/js/engine/blackmarket.js";
import { GEAR_MOVE } from "../public/js/engine/gearmove.js";
import { moveSpeed, makeDuelFighter } from "../public/js/engine/rules.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

let n = 0;
const uid = () => `t${n++}`;
const wear = (c, id) => { addCatalogLine(c, { id, qty: 1, name: id }, uid); const item = c.items.at(-1); assert.ok(wearItem(c, item.slot, item.uid).ok, id); return item; };

test("every slot has at least 8 choices (Cart Mart and Black Market)", () => {
  for (const slot of ARMOR_SLOTS) {
    const count = CATALOG.filter((i) => i.slot === slot).length + BM_WEAR.filter((i) => i.slot === slot).length;
    assert.ok(count >= 8, `${slot}: ${count}`);
  }
  assert.ok(BM_WEAR.every((i) => i.armor.some((p) => p.shape === "shield")), "Black Market pieces carry Shields");
  assert.ok(BM_WEAR.every((i) => bmItem(i.id)?.kind === "wear"), "they're on the Black Market");
});

test("half the footwear or more changes Move Speed, from -3 to +4", () => {
  const feet = [...CATALOG.filter((i) => i.slot === "feet").map((i) => i.id), ...BM_WEAR.filter((i) => i.slot === "feet").map((i) => i.id)];
  const moving = feet.filter((id) => GEAR_MOVE[id]);
  assert.ok(moving.length * 2 >= feet.length);
  assert.ok(Object.values(GEAR_MOVE).every((m) => m >= -3 && m <= 4));
  assert.equal(GEAR_MOVE["combat-boots"], -2);
});

test("shoes go on Feet, so pants stay on; Feet armor joins Arms and Legs", () => {
  const c = {};
  const pants = wear(c, "cargo-pants");
  const boots = wear(c, "combat-boots");
  assert.equal(c.worn.legs, pants.uid);
  assert.equal(c.worn.feet, boots.uid);
  wear(c, "kevlar-vest");
  wear(c, "bicycle-helmet");
  // Chest, then limbs (Shields first, then Shells, highest first), then Head.
  assert.deepEqual(armorTrack(wornArmor(c)).map((p) => `${p.slot}:${pointText(p)}`),
    ["chest:3T", "chest:25S", "chest:15S", "chest:10S", "chest:1T", "feet:8S", "feet:6S", "legs:3S", "legs:3S", "head:10S"]);
});

test("Move Speed: footwear changes it while worn, never below 1", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 });
  const base = moveSpeed(c);
  wear(c, "running-shoes");
  assert.equal(moveSpeed(c), base + 1);
  wear(c, "track-spikes"); // replaces the running shoes
  assert.equal(moveSpeed(c), base + 2);
  wear(c, "combat-boots");
  assert.equal(moveSpeed(c), Math.max(1, base - 2));
  const slow = makeDuelFighter({ id: "b", name: "B", team: "pc", rating: 1 });
  wear(slow, "combat-boots");
  assert.equal(moveSpeed(slow), 1);
});

test("Combat Boots worn on Legs before the Feet slot move to Feet", () => {
  const raw = { name: "Old", attributes: {}, items: [{ kind: "Item", catalogId: "combat-boots", name: "Combat Boots", uid: "boots1", slot: "legs", points: [{ shape: "shell", threshold: 8 }, { shape: "shell", threshold: 6, broken: true }] }], worn: { legs: "boots1" } };
  const c = cleanCharacter(raw);
  assert.equal(c.items[0].slot, "feet");
  assert.deepEqual(c.worn, { feet: "boots1" });
  assert.ok(c.items[0].points[1].broken, "damage stays");
});
