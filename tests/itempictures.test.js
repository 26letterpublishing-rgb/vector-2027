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
  // Every Cart Mart item has a picture now (Jason supplied the Hushpuppy and
  // the Brass Knuckles, 2026-12-01); a made-up item without one keeps a drawing,
  for (const id of ["hushpuppy", "brass-knuckles"]) assert.ok(ITEM_PICTURES.has(id) && fs.existsSync(new URL(`../public/assets/items/${id}.png`, import.meta.url)), id);
  // ...except the armor and clothing added 2026-12-08, waiting for Art Handoff 3.
  const waiting = new Set(["beanie", "hockey-mask", "motorcycle-helmet", "graphic-tee", "puffer-jacket", "trench-coat", "security-vest", "wrist-guards", "tattoo-sleeves", "motorcycle-gloves", "leather-bracers", "track-pants", "denim-jeans", "cargo-pants", "carpenter-pants", "shin-guards", "sandals", "running-shoes", "skate-shoes", "track-spikes", "motorcycle-boots", "steel-toe-work-boots"]);
  assert.ok(CATALOG.filter((i) => !i.blackMarket && !waiting.has(i.art)).every((i) => ITEM_PICTURES.has(i.art)), "every item has a picture");
  assert.match(itemArt(glock, "Grey"), /<img class="cm-art cm-art-img" src="assets\/items\/my-first-glock\.png"/);
  const knife = CATALOG.find((i) => i.art === "standard-issue-knife");
  // ...and one with no picture or drawing gets the generic item picture (GPT, 2026-12-08).
  assert.match(itemArt({ ...knife, art: "not-drawn-yet" }), /generic-item.png/);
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

test("Brass Knuckles add +1 to Awareness rolls while carried, and nothing else", async () => {
  const { skillLevel, skillForRolls, gearSkillBonus, gearSkillNames, commandWindowSeconds } = await import("../public/js/engine/rules.js");
  const { createCharacter } = await import("../public/js/engine/creation.js");
  const c = createCharacter({ name: "Eye", race: "Human", className: "Ghostwalker", skills: ["Awareness", "Stealth", "Computers", "Brawn"] });
  const before = commandWindowSeconds(c);
  assert.equal(gearSkillBonus(c, "Awareness"), 0);
  c.items = [{ kind: "Item", catalogId: "brass-knuckles", name: "Brass Knuckles", amount: 1, knuckles: true }];
  assert.equal(skillLevel(c, "Awareness"), 2); // the Skill itself (XP prices) is unchanged
  assert.equal(skillForRolls(c, "Awareness"), 3);
  assert.equal(gearSkillBonus(c, "Stealth"), 0);
  assert.equal(commandWindowSeconds(c), before); // Jason: "just add +1 to awareness rolls"
  assert.equal(gearSkillNames(c, "Awareness"), "+1 Third-Eye Knuckles");
});

test("Brass Knuckles are now Third-Eye Knuckles, including pairs already owned", async () => {
  const { catalogItem, refreshArmorStats } = await import("../public/js/engine/shop.js");
  const { cleanCharacter } = await import("../public/js/engine/charfile.js");
  const { createCharacter } = await import("../public/js/engine/creation.js");
  assert.equal(catalogItem("brass-knuckles").name, "Third-Eye Knuckles");
  assert.equal(catalogItem("brass-knuckles").price, 58);
  const c = createCharacter({ name: "Old", race: "Human", className: "Ghostwalker", skills: ["Awareness", "Stealth", "Computers", "Brawn"] });
  c.items = [{ kind: "Item", catalogId: "brass-knuckles", name: "Brass Knuckles", amount: 1, knuckles: true }];
  refreshArmorStats(c); // a GM's saved party
  assert.equal(c.items[0].name, "Third-Eye Knuckles");
  c.items[0].name = "Brass Knuckles";
  assert.equal(cleanCharacter(c).items[0].name, "Third-Eye Knuckles"); // a character file
});
