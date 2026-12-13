// Insight: Intellect reveals how the game works (Character Sheet doc:
// "Reveal complexity at roughly the same rate as the player gains fluency";
// Jason, 2026-11-28: INT 2 to 4 reveal most of it, INT 6 and 8 the most
// technical calculations). Values, prices and plain effects are always shown
// (a fair choice never depends on INT); hidden detail is simply absent, with
// no "INT 4 reveals…" teasers.
//
// Jason (2026-12-13): INT 3, 4, 5 and 6 each unlock something, each with its card, and a character opens at most one
// Insight per session or Milestone, in order.
//
//   tier 0  INT hidden or 1   values, prices, plain-language effects
//   tier 1  INT 2             action times, what drives each phase, each Skill's Attribute
//   tier 2  INT 3             To-Hit/Damage/Reach, Move Speed and Exertion with their formulas, Skill colours
//   tier 3  INT 4             Decision speed, Command Window, "one more point →", Skill deals, what each action's numbers mean
//   tier 4  INT 5             HP, Threshold (and what growing it does), the Core penalty, how armor works
//   tier 5  INT 6             the timing engine: 235-point phase math, damage-multiplier formula
//   tier 6  INT 8             the deepest layer: the Decision curve, the exact Skill-price formula
// The INTs also live in SHEET_REVEAL and ABILITIES_REVEAL (config.js).
import { attributeRating } from "./rules.js";

export const INSIGHT_LEVELS = [
  { tier: 1, int: 2, name: "Connections", text: "You can now see how long each action takes, which Attribute and Skill drive each part of it, and which Attribute each Skill belongs to." },
  { tier: 2, int: 3, name: "Formulas", text: "You can now see your To-Hit, Damage and Reach, how your Move Speed and Exertion are worked out, and every Skill in its Attribute's colour." },
  { tier: 3, int: 4, name: "Foresight", text: "You can now see your Decision speed and Command Window, what one more point would do, how good a deal each Skill price is, and what each action's numbers mean." },
  { tier: 4, int: 5, name: "Anatomy", text: "You can now see how your body holds up: how your Threshold is worked out and what would raise it, what lost Core marks cost you, and how armor takes a hit." },
  { tier: 5, int: 6, name: "The timing engine", text: "You can now see the point math behind every Preparation, Execution and Recovery, and the formula behind your damage multiplier." },
  { tier: 6, int: 8, name: "The deepest layer", text: "You can now see the Decision curve itself and the exact formula behind every Skill price." },
];

export const MAX_TIER = INSIGHT_LEVELS.length;
const tierAt = (int) => INSIGHT_LEVELS.filter((level) => int >= level.int).length;

// The tier the character's INT has reached, before the Milestone/session gate.
export function insightTierFromInt(character) {
  return character?.attributes?.INT?.visible ? tierAt(attributeRating(character, "INT")) : 0;
}

// The Insight tier of a character (what their sheet shows them): what they've opened, never past their INT.
// character.insightInt = the INT of the last layer opened; character.insightUnlocked = its tier (null: a character made
// before the 2026-12-11 gate, who keeps what they see).
export function insightTier(character) {
  const reached = insightTierFromInt(character);
  return character?.insightUnlocked == null ? reached : Math.min(reached, tierAt(Number(character.insightInt) || 0));
}
// Called by the GM's computer when a Milestone is awarded or a session begins: the next layer opens, one at a time.
export function passInsightGate(character) {
  if (!character) return;
  const reached = insightTierFromInt(character);
  const old = character.insightUnlocked == null;
  const open = old ? reached : tierAt(Number(character.insightInt) || 0);
  const next = open < reached ? open + 1 : open;
  character.insightUnlocked = next;
  character.insightInt = INSIGHT_LEVELS[next - 1]?.int || 0;
}
// The INT a player's own sheet reveals by (SHEET_REVEAL, ABILITIES_REVEAL): that of the layer they've opened.
export function insightInt(character) {
  return INSIGHT_LEVELS[insightTier(character) - 1]?.int || 0;
}
