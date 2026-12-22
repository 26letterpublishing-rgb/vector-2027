import test from "node:test";
import assert from "node:assert/strict";

// dicecolors.js imports attrcolors.js, which touches `document` only when
// tinting starts; importing it under Node is safe.
const { colorsForRoll } = await import("../public/js/ui/dicecolors.js");
const { ATTRIBUTE_COLORS, DIE_COLORS, COLORBLIND_SETS, setColorblind } = await import("../public/js/ui/attrcolors.js");
const DAMAGE_DIE_COLOR = "#ff3b4e", EXERTION_DIE_COLOR = "#ffcf42";

test("To-Hit dice take DEX's colour; Exertion d12s are gold", () => {
  const colors = colorsForRoll({ sides: [4, 4, 12, 12], attribute: "DEX", exertion: 2 });
  assert.deepEqual(colors, [ATTRIBUTE_COLORS.DEX, ATTRIBUTE_COLORS.DEX, EXERTION_DIE_COLOR, EXERTION_DIE_COLOR]);
});

test("Dodge dice take REA's colour", () => {
  assert.deepEqual(colorsForRoll({ sides: [6], attribute: "REA", exertion: 0 }), [ATTRIBUTE_COLORS.REA]);
});

test("damage dice are always red", () => {
  assert.deepEqual(colorsForRoll({ sides: [8, 6], attribute: "STR", damage: true }), [DAMAGE_DIE_COLOR, DAMAGE_DIE_COLOR]);
});

test("Colorblind Options swap the Attribute and dice colours, and Off puts them back", () => {
  setColorblind("deut");
  assert.equal(ATTRIBUTE_COLORS.STR, COLORBLIND_SETS.deut.STR);
  assert.deepEqual(colorsForRoll({ sides: [8], attribute: "STR", damage: true }), [COLORBLIND_SETS.deut.DMG]);
  assert.deepEqual(colorsForRoll({ sides: [4, 12], attribute: "DEX", exertion: 1 }), [COLORBLIND_SETS.deut.DEX, COLORBLIND_SETS.deut.EXR]);
  setColorblind("off");
  assert.equal(ATTRIBUTE_COLORS.STR, "#ff6673");
  assert.equal(DIE_COLORS.damage, DAMAGE_DIE_COLOR);
  assert.equal(DIE_COLORS.exertion, EXERTION_DIE_COLOR);
});
