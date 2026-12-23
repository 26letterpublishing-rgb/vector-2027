// "Dice colours" setting (Settings, off by default; Jason 2026-11-28).
// With it on, rolled dice take the colour of the Attribute they belong to
// (DEX To-Hit blue, REA Dodge amber, ...), damage dice are always red and
// Exertion d12s are gold. With it off the dice keep the classic neon green.
// The colours are handed to the dice roller (rollPool's `colors`).
import { ATTRIBUTE_COLORS, DIE_COLORS } from "./attrcolors.js";

const KEY = "vector.diceColors";
// Damage and Exertion colours live in attrcolors.js DIE_COLORS (Colorblind Options can change them).
// Null's dice are "negative" dice (Jason, 2026-12-16): see-through glass strobing cyan and magenta, white edges
// and numbers, with sparks. The roller draws them itself; this word (dice-roller.js NEGATIVE_TINT) asks for them.
export const NULL_DIE_TINT = "negative";
const attrTint = (attribute) => (attribute === "NUL" ? NULL_DIE_TINT : ATTRIBUTE_COLORS[attribute] || "#38ff9b");

export function diceColorsOn() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
export function setDiceColors(on) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* storage may be blocked */ }
}

// One colour per die, in the order of spec.sides (Exertion d12s come last).
// The dice already on the table (rollPool's `table`), each in its own colour.
export const tintTable = (table, damage = false) => table.map((d) => (d.fused ? d : { ...d, tint: damage ? DIE_COLORS.damage : d.group && !d.exertion ? attrTint(d.group) : DIE_COLORS.exertion }));

export function colorsForRoll(spec) {
  const total = spec.sides.length;
  const exertion = spec.exertion || 0;
  // Aimed shots: the extra PER dice sit just before the Exertion dice.
  const extra = spec.extra?.count || 0;
  // Exploded dice: each takes its own Attribute's colour.
  if (spec.sprouts) return spec.sides.map((_, i) => (spec.damage ? DIE_COLORS.damage : attrTint(spec.owners?.[i])));
  return spec.sides.map((_, i) => {
    if (i >= total - exertion) return DIE_COLORS.exertion;
    if (spec.damage) return DIE_COLORS.damage;
    if (extra && i >= total - exertion - extra) return attrTint(spec.extra.attribute);
    return attrTint(spec.attribute);
  });
}
