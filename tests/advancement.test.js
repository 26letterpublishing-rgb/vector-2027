// XP spending, checked against the Character Sheet Deep Dive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { skillPrice, attributeOptions, buy, skillOption } from "../public/js/engine/advancement.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { attributeRating } from "../public/js/engine/rules.js";

// Rows of the Deep Dive's "Skill price lookup" (new level → price at A = 1..16).
const TABLE = {
  1: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  2: [8, 6, 4, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  3: [18, 12, 12, 9, 9, 6, 6, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  4: [28, 24, 20, 20, 16, 16, 16, 16, 16, 12, 12, 12, 12, 12, 8, 8],
  5: [35, 30, 30, 25, 25, 20, 20, 20, 20, 20, 20, 15, 15, 15, 15, 15],
  6: [42, 42, 36, 36, 30, 30, 30, 24, 24, 24, 24, 24, 24, 24, 24, 18],
  9: [63, 63, 63, 54, 54, 54, 45, 45, 45, 45, 45, 36, 36, 36, 36, 36],
  12: [84, 84, 84, 84, 72, 72, 72, 72, 60, 60, 60, 60, 60, 60, 60, 60],
  16: [112, 112, 112, 112, 112, 96, 96, 96, 96, 96, 96, 80, 80, 80, 80, 80],
};

test("Skill prices match the Deep Dive's lookup table", () => {
  for (const [level, row] of Object.entries(TABLE)) {
    row.forEach((price, i) => assert.equal(skillPrice(Number(level), i + 1), price, `level ${level} at A=${i + 1}`));
  }
});

test("worked example: A = 16, six purchases cost 1, 2, 3, 8, 15, 18", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((l) => skillPrice(l, 16)), [1, 2, 3, 8, 15, 18]);
});

function hero(xp) {
  const c = createCharacter({ id: "p", name: "Hero", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Disarm", "Dodge"] });
  c.xp = xp;
  return c; // STR 1 (1d4), DEX 2 (2d4), REA 1
}

test("Attribute options: add a d4 for 4, grow d4 → d6 for 6; hidden Attributes can't be bought", () => {
  const c = hero(0);
  const str = attributeOptions(c, "STR");
  assert.deepEqual(str.map((o) => `${o.type}:${o.cost}`), ["die-up:6", "die-add:4"]);
  assert.deepEqual(attributeOptions(c, "INT"), []);
});

test("buying spends XP and raises the Rating by exactly 1", () => {
  const c = hero(10);
  assert.equal(buy(c, { type: "die-up", attr: "STR", index: 0 }).ok, true);
  assert.deepEqual(c.attributes.STR.dice, [6]);
  assert.equal(attributeRating(c, "STR"), 2);
  assert.equal(c.xp, 4);
  assert.equal(buy(c, { type: "die-add", attr: "STR" }).ok, true);
  assert.equal(attributeRating(c, "STR"), 3);
  assert.equal(c.xp, 0);
  assert.match(buy(c, { type: "die-add", attr: "STR" }).error, /XP/);
});

test("learning a Skill from a hidden family reveals that Attribute", () => {
  const c = hero(5);
  const opt = skillOption(c, "Medical");
  assert.equal(opt.cost, 1);
  const r = buy(c, { type: "skill", skill: "Medical" });
  assert.equal(r.revealed, "INT");
  assert.equal(c.attributes.INT.visible, true);
  assert.equal(c.skills.Medical, 1);
});

test("raising a creation Skill from 2 to 3 is priced by its Attribute", () => {
  const c = hero(20);
  // Dodge is REA-governed; REA is Rating 1 → level 3 costs 18.
  assert.equal(skillOption(c, "Dodge").cost, 18);
  // Composure is DEX-governed; DEX 2 → level 3 costs 12.
  assert.equal(skillOption(c, "Composure").cost, 12);
});

test("the same purchase sent twice applies once (Jason, 2026-11-30: 'it suddenly raised it twice')", () => {
  const c = createCharacter({ id: "p", name: "Hero", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Disarm", "Dodge"] });
  c.xp = 20;
  const learn = { type: "skill", skill: "Stealth", from: 0 };
  assert.equal(buy(c, learn).ok, true);
  const again = buy(c, learn);
  assert.equal(again.ok, false);
  assert.equal(again.stale, true);
  assert.equal(c.skills.Stealth, 1);
  assert.equal(c.xp, 19);
  const rating = attributeRating(c, "STR");
  const add = { type: "die-add", attr: "STR", from: rating };
  assert.equal(buy(c, add).ok, true);
  assert.equal(buy(c, add).stale, true);
  assert.equal(attributeRating(c, "STR"), rating + 1);
});
