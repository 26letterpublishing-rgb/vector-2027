// Insight: Intellect reveals how the game works (Character Sheet doc:
// "Reveal complexity at roughly the same rate as the player gains fluency";
// Jason, 2026-11-28: the most technical calculations come last). Values, prices and plain effects are always shown
// (a fair choice never depends on INT); hidden detail is simply absent, with
// no "INT 4 reveals…" teasers.
//
// Jason (2026-12-13): every INT from 3 to 11 unlocks something, each with its card, and a character opens at most one
// Insight per session or Milestone, in order. ("Everything should be pushed up one rank. So int 2 doesn't do anything,
// and the final unlock would be INT 11.") INT 12 to 16, about the Ability pool, came the same day.
//
//   tier 0  INT hidden, 1, 2  values, prices, plain-language effects
//   tier 1  INT 3             action times, what drives each phase, each Skill's Attribute
//   tier 2  INT 4             To-Hit/Damage/Reach, Move Speed and Exertion with their formulas, Skill colours, the Stats view
//   tier 3  INT 5             Decision speed, Command Window, "one more point →", Skill deals, what each action's numbers mean
//   tier 4  INT 6             HP, Threshold (and what growing it does), the Core penalty, how armor works
//   tier 5  INT 7             the timing engine: 235-point phase math, damage-multiplier formula, the Decision curve, the exact
//                             Skill-price formula
//   tier 6  INT 8             the odds: average rolls, chances of 10/15/20, average damage (engine/odds.js)
//   tier 7  INT 9             cheating death: the next death saves
//   tier 8  INT 10            damage over time: damage per second of each attack
//   tier 9  INT 11            attack matchups: what the target's phase does to a hit
//   tier 10 INT 12            which Attributes their Ability pool leans towards (engine/abilitypool.js, to INT 15)
//   tier 11 INT 13            how much of the pool is Class, Race and the rest
//   tier 12 INT 14            the chance of each type of Ability at the next Milestone
//   tier 13 INT 15            how many Abilities each XP purchase would add to the pool
//   tier 14 INT 16            how many different Abilities are in their Milestone pool right now
//   tier 15 INT 18            rough chances before a roll: hit, miss and a critical either way (engine/forecast.js)
//   tier 16 INT 20            where in the target's action the hit would land (engine/forecast.js)
// (Jason, 2026-12-24. An INT over 16 needs INT Mastery.)
// The INTs also live in SHEET_REVEAL and ABILITIES_REVEAL (config.js).
import { attributeRating } from "./rules.js";

export const INSIGHT_LEVELS = [
  { tier: 1, int: 3, name: "Connections", text: "You can now see how long each action takes, which Attribute and Skill drive each part of it, and which Attribute each Skill belongs to." },
  { tier: 2, int: 4, name: "Formulas", text: "You can now see your To-Hit, Damage and Reach, how your Move Speed and Exertion are worked out, and every Skill in its Attribute's color. Your home screen has a new Stats view, too." },
  { tier: 3, int: 5, name: "Foresight", text: "You can now see your Decision speed and Command Window, what one more point would do, how good a deal each Skill price is, and what each action's numbers mean." },
  { tier: 4, int: 6, name: "Anatomy", text: "You can now see how your body holds up: how your Threshold is worked out and what would raise it, what lost Core marks cost you, and how armor takes a hit." },
  { tier: 5, int: 7, name: "The timing engine", text: "You can now see the point math behind every Preparation, Execution and Recovery, and the exact formulas behind your damage multiplier, your Decision speed and every Skill price." },
  { tier: 6, int: 8, name: "The odds", text: "You can now see what your dice usually roll, your chances of reaching 10, 15 and 20 with each Attribute, and the average damage of every attack." },
  { tier: 7, int: 9, name: "Cheating death", text: "You can now see the death saves ahead of you: how long you'd have, what you'd need to roll, your chance to live, and how each one gets harder." },
  { tier: 8, int: 10, name: "Damage over time", text: "You can now see how much damage each attack deals per second, so you can compare fast, light attacks with slow, heavy ones." },
  { tier: 9, int: 11, name: "Attack matchups", text: "You can now see how your target's timing changes a hit: when they dodge well, when they dodge badly, and when your damage multiplies." },
  { tier: 10, int: 12, name: "Ability leanings", text: "You can now see which of your Attributes have the most Abilities in your pool, the ones a Milestone could offer you." },
  { tier: 11, int: 13, name: "Ability sources", text: "You can now see how much of your Ability pool comes from who you are, and how much from everything else." },
  { tier: 12, int: 14, name: "Milestone forecast", text: "You can now see how likely your next Milestone is to offer each type of Ability." },
  { tier: 13, int: 15, name: "Ability growth", text: "You can now see how many Abilities each Attribute or Skill purchase would add to your pool." },
  { tier: 14, int: 16, name: "Unlearned Ability number", text: "You can now see how many different Abilities are in your pool right now: every one a Milestone could offer you." },
  { tier: 15, int: 18, name: "Rough chances", text: "Before you roll, you can now see roughly how likely you are to hit, miss, or land a critical either way." },
  { tier: 16, int: 20, name: "Perfect timing", text: "When you choose a target, you can now see what they'll be doing when your hit lands, marked on their stopwatch. It doesn't show if they'd get a turn first." },
];
// Rough chances (INT 18) and Perfect timing (INT 20).
export const CHANCES_TIER = 15;
export const TIMING_TIER = 16;

export const MAX_TIER = INSIGHT_LEVELS.length;
const tierAt = (int) => INSIGHT_LEVELS.filter((level) => int >= level.int).length;

// The tier the character's INT has reached, before the Milestone/session gate.
export function insightTierFromInt(character) {
  return character?.attributes?.INT?.visible ? tierAt(attributeRating(character, "INT")) : 0;
}

// What they've opened. character.insightUnlocked = the last tier opened (null: a character made before the 2026-12-11 gate,
// who keeps what they see, up to the five layers there were then). character.insightInt is only on characters saved before
// 2026-12-13's INT 3 to 11: the INT they'd opened up to, when the five layers sat at INT 2 to 6.
const FIRST_LAYERS = 5;
function openedTier(character) {
  if (character?.insightUnlocked == null) return FIRST_LAYERS;
  if (character.insightInt != null) return [2, 3, 4, 5, 6].filter((int) => Number(character.insightInt) >= int).length;
  return Number(character.insightUnlocked) || 0;
}
// The Insight tier of a character (what their sheet shows them): what they've opened, never past their INT.
export function insightTier(character) {
  return Math.min(insightTierFromInt(character), openedTier(character));
}
// Called by the GM's computer when a Milestone is awarded or a session begins: the next layer opens, one at a time.
export function passInsightGate(character) {
  if (!character) return;
  const open = insightTier(character);
  character.insightUnlocked = open < insightTierFromInt(character) ? open + 1 : open;
  delete character.insightInt;
}
// The INT a player's own sheet reveals by (SHEET_REVEAL, ABILITIES_REVEAL): that of the layer they've opened.
export function insightInt(character) {
  return INSIGHT_LEVELS[insightTier(character) - 1]?.int || 0;
}
