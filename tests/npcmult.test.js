// The GM's NPC damage multipliers (Jason, 2026-12-08).
import test from "node:test";
import assert from "node:assert/strict";
import { buildNpc, validateNpc } from "../public/js/engine/npcs.js";
import { computeDamage, npcMultFor, damageAttrMult, attackFamily, strengthMultiplier, attributeRating } from "../public/js/engine/rules.js";

const base = { id: "t", name: "Test", rating: 16, skill: 3, color: "#ff8800", sprite: "Laborer" };

test("blank multipliers keep the Attribute's", () => {
  const c = buildNpc(base, "n1");
  assert.equal(c.npcMult, undefined);
  assert.equal(damageAttrMult(c, "PER", { kind: "gun" }), strengthMultiplier(attributeRating(c, "PER")));
});

test("the GM's numbers replace STR for melee and PER for guns only", () => {
  const c = buildNpc({ ...base, meleeMult: 3, firearmsMult: 0.5 }, "n2");
  assert.equal(npcMultFor(c, { kind: "punch" }), 3);
  assert.equal(npcMultFor(c, { kind: "melee" }), 3);
  assert.equal(npcMultFor(c, { kind: "tackle" }), 3);
  assert.equal(npcMultFor(c, { kind: "gun" }), 0.5);
  assert.equal(npcMultFor(c, { kind: "grenade" }), null);
  assert.equal(npcMultFor(c, { kind: "gun", noMult: true }), null);
  assert.equal(attackFamily({ kind: "gun" }), "firearms");
  const d = computeDamage({ raw: 10, strRating: 16, attrMult: npcMultFor(c, { kind: "gun" }), critical: true, targetPhase: "recovery" });
  assert.equal(d.applied, 10 * 0.5 * 2 * 2); // critical and phase still stack
});

test("multipliers are checked", () => {
  assert.equal(validateNpc({ ...base, meleeMult: 2.5 }), null);
  assert.match(validateNpc({ ...base, firearmsMult: -1 }), /Firearms multiplier/);
  assert.match(validateNpc({ ...base, meleeMult: 5000 }), /Melee multiplier/);
});
