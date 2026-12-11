// Insight: Intellect reveals how the game works (Character Sheet doc:
// "Reveal complexity at roughly the same rate as the player gains fluency";
// Jason, 2026-11-28: INT 2 to 4 reveal most of it, INT 6 and 8 the most
// technical calculations). Values, prices and plain effects are always shown
// (a fair choice never depends on INT); hidden detail is simply absent, with
// no "INT 4 reveals…" teasers.
//
//   tier 0  INT hidden or 1   values, prices, plain-language effects
//   tier 1  INT 2             what feeds what: the Attribute/Skill behind each value
//   tier 2  INT 3             formulas in words, with the character's numbers; Skills colour-coded by Attribute
//   tier 3  INT 4             foresight: purchase previews, Skill price tiers, "one more point →"
//   tier 4  INT 6             the timing engine: 235-point phase math, damage-multiplier formula
//   tier 5  INT 8             the deepest layer: the Decision curve, the exact Skill-price formula
import { attributeRating } from "./rules.js";

export const INSIGHT_LEVELS = [
  { tier: 1, int: 2, name: "Connections", text: "You can now see what feeds each of your numbers: which Attribute and Skill drive your Threshold, your speeds and your timings." },
  { tier: 2, int: 3, name: "Formulas", text: "You can now see how each value is worked out, with your own numbers plugged in, and every Skill now shows its Attribute's colour." },
  { tier: 3, int: 4, name: "Foresight", text: "You can now see what a purchase would change before you buy it, how good a deal each Skill price is, and what one more point would do." },
  { tier: 4, int: 6, name: "The timing engine", text: "You can now see the point math behind every Preparation, Execution and Recovery, and the formula behind your damage multiplier." },
  { tier: 5, int: 8, name: "The deepest layer", text: "You can now see the Decision curve itself and the exact formula behind every Skill price." },
];

export const MAX_TIER = 5;

// The tier the character's INT has reached, before the Milestone/session gate.
export function insightTierFromInt(character) {
  const int = character?.attributes?.INT;
  if (!int?.visible) return 0;
  const rating = attributeRating(character, "INT");
  let tier = 0;
  for (const level of INSIGHT_LEVELS) if (rating >= level.int) tier = level.tier;
  return tier;
}

// The Insight tier of a character (what their sheet shows them).
// Jason (2026-12-11): "At least one milestone or session must pass before it's unlocked."
// character.insightUnlocked = the tier their INT had reached when the last Milestone was awarded or
// the last session began (the GM's computer sets it then). A new layer waits for the next one.
// Characters made before this rule don't have it and keep what they see.
export function insightTier(character) {
  const tier = insightTierFromInt(character);
  const open = character?.insightUnlocked;
  return open == null ? tier : Math.min(tier, Math.max(0, Number(open) || 0));
}
// Called by the GM's computer when a Milestone is awarded or a session begins.
// Jason (2026-12-11): "insight waits. and the extra data on the sheet also waits" — so the INT the
// sheet reveals by (SHEET_REVEAL, ABILITIES_REVEAL) is held at the same moment (insightInt).
export function passInsightGate(character) {
  if (!character) return;
  character.insightUnlocked = insightTierFromInt(character);
  character.insightInt = character.attributes?.INT?.visible ? attributeRating(character, "INT") : 0;
}
// The INT a player's own sheet reveals by: their INT, held back until a Milestone or session passes.
export function insightInt(character) {
  const int = character?.attributes?.INT?.visible ? attributeRating(character, "INT") : 0;
  if (character?.insightUnlocked == null) return int;
  return Math.min(int, Math.max(0, Number(character.insightInt) || 0));
}
