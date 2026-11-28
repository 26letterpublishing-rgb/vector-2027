import test from "node:test";
import assert from "node:assert/strict";

// dicecolors.js imports attrcolors.js, which touches `document` only when
// tinting starts; importing it under Node is safe.
const { colorsForRoll, DAMAGE_DIE_COLOR, EXERTION_DIE_COLOR } = await import("../public/js/ui/dicecolors.js");
const { ATTRIBUTE_COLORS } = await import("../public/js/ui/attrcolors.js");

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
