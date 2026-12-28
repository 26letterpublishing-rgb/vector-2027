// The GM's NPC damage multiplier modifiers (Jason, 2026-12-08: "a direct + or - modifer to their normal value").
import test from "node:test";
import assert from "node:assert/strict";
import { buildNpc, validateNpc } from "../public/js/engine/npcs.js";
import { computeDamage, npcMultFor, npcMultMod, damageAttrMult, attackFamily, strengthMultiplier, attributeRating } from "../public/js/engine/rules.js";

const base = { id: "t", name: "Test", rating: 16, skill: 3, color: "#ff8800", sprite: "Laborer" };
const gun = { kind: "gun", damageAttr: "PER" }, punch = { kind: "punch", damageAttr: "STR" };

test("blank modifiers keep the Attribute's multiplier", () => {
  const c = buildNpc(base, "n1");
  assert.equal(c.npcMult, undefined);
  assert.equal(npcMultFor(c, gun), null);
  assert.equal(damageAttrMult(c, "PER", gun), strengthMultiplier(attributeRating(c, "PER")));
});

test("the GM's + or − is added to STR's for melee and PER's for guns only", () => {
  const c = buildNpc({ ...base, meleeMult: 5, firearmsMult: -10 }, "n2");
  const per = strengthMultiplier(attributeRating(c, "PER")), str = strengthMultiplier(attributeRating(c, "STR"));
  assert.equal(per, 25);
  assert.equal(npcMultFor(c, punch), str + 5);
  assert.equal(npcMultFor(c, { kind: "melee", damageAttr: "STR" }), str + 5);
  assert.equal(npcMultFor(c, gun), 15);
  assert.equal(npcMultMod(c, { kind: "grenade", damageAttr: "STR" }), null);
  assert.equal(npcMultMod(c, { ...gun, noMult: true }), null);
  assert.equal(attackFamily(gun), "firearms");
  const d = computeDamage({ raw: 10, strRating: 16, attrMult: npcMultFor(c, gun), critical: true, targetPhase: "recovery" });
  assert.equal(d.applied, 10 * 15 * 2 * 2); // critical and phase still stack
});

test("a big minus stops at ×1 (Jason, 2026-12-27)", () => {
  const c = buildNpc({ ...base, firearmsMult: -100 }, "n3");
  assert.equal(npcMultFor(c, gun), 1);
  const d = computeDamage({ raw: 10, strRating: 16, attrMult: npcMultFor(c, gun), critical: true, targetPhase: "decision" });
  assert.equal(d.applied, 20); // plain dice × the critical
});

test("modifiers are checked", () => {
  assert.equal(validateNpc({ ...base, meleeMult: -2.5 }), null);
  assert.match(validateNpc({ ...base, firearmsMult: -5000 }), /Firearms multiplier/);
  assert.match(validateNpc({ ...base, meleeMult: 5000 }), /Melee multiplier/);
});
