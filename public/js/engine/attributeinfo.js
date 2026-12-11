// Plain-English Attribute definitions plus the live numbers each one drives,
// for the "NEW ATTRIBUTE UNLOCKED!" popup and later the tutorial inbox
// (Character Sheet and Attribute Unlocks r112526: "Each attribute will need a
// definition ... in clear English, but also provide system/mechanics").
// Numbers come from the rules engine, so they stay true if the rules change.
import { ATTRIBUTE_NAMES, CONFIG } from "./config.js";
import {
  attributeRating, attributeDice, actionTiming, moveSpeed, hpThreshold, exertionMax,
  commandWindowSeconds, decisionFillSeconds, strengthMultiplier,
} from "./rules.js";

const sec = (s) => `${(Math.round(s * 100) / 100).toFixed(2)} s`;
const dice = (pool) => {
  const counts = {};
  for (const d of pool) counts[d] = (counts[d] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}d${d}`).join(" + ");
};

export const ATTRIBUTE_INFO = {
  STR: {
    tagline: "Raw physical power.",
    text: "Strength is how hard you hit and how much you can move. It's rolled for unarmed damage, and every point multiplies that damage further.",
    affects: (c) => [
      ["Melee damage roll", dice(attributeDice(c, "STR"))],
      ["Melee damage multiplier", `×${strengthMultiplier(attributeRating(c, "STR")).toFixed(1)}`],
      ["Punch Execution", sec(actionTiming(c, "punch").execution.seconds)],
    ],
  },
  DEX: {
    tagline: "Speed and precision.",
    text: "Dexterity is rolled for every To-Hit. It also sets how quickly you wind up an attack and how fast you move across the map.",
    affects: (c) => [
      ["To-Hit roll", dice(attributeDice(c, "DEX"))],
      ["Punch Preparation", sec(actionTiming(c, "punch").preparation.seconds)],
      ["Move Speed", `${moveSpeed(c)} hex per ${CONFIG.secondsPerMoveSpeed} s`],
    ],
  },
  HTH: {
    tagline: "Toughness.",
    text: "Health reveals what your 20 HP really are: 10 Stability ○ that soak hits, then 10 Core ✕ that hurt to lose. The Threshold is how much damage one mark can absorb.",
    affects: (c) => [
      ["Stability", `${CONFIG.stabilityMarks} ○`],
      ["Core", `${CONFIG.coreMarks} ✕`],
      ["Threshold per mark", `${hpThreshold(c) ?? "—"}`],
    ],
  },
  WIL: {
    tagline: "Grit.",
    // Jason, 2026-11-28: say what WIL is rolled for, then that it unlocks
    // Exertion (whose own EXERTION UNLOCKED card follows this one).
    // "It also unlocks...." only when EXERTION UNLOCKED follows this card.
    text: (c) => `Willpower is rolled to hold your nerve: resisting fear, pressure and temptation, and pushing on when your body wants to quit.${exertionMax(c) > 0 ? " It also unlocks...." : ""}`,
    affects: (c) => [
      ["Willpower roll", dice(attributeDice(c, "WIL"))],
      // revealed by the EXERTION UNLOCKED card that follows (from WIL 2)
      ...(exertionMax(c) > 0 ? [["Unlocks", "…"]] : []),
    ],
  },
  INT: {
    tagline: "Quick thinking and know-how.",
    // Kept on purpose (Jason, 2026-11-30): the one hint of more to come.
    text: "Intellect gives you longer to choose on your turn (your Command Window) and, over time, lets you see more of how the rules work.",
    affects: (c) => [
      ["Command Window", `${Math.round(commandWindowSeconds(c))} s`],
      ["Rule details shown", "more as INT grows"],
    ],
  },
  PER: {
    tagline: "Noticing things.",
    text: "Perception is how much you take in. It's rolled to spot what others miss, and it raises your Firearms damage multiplier.",
    affects: (c) => [
      ["Perception roll", dice(attributeDice(c, "PER"))],
      ["Firearms damage", "multiplied by PER"],
    ],
  },
  CHA: {
    tagline: "Charisma and Luck.",
    text: "Charm is your Charisma and Luck in one. It's rolled for every social moment (persuading, deceiving, intimidating) and whenever luck decides things.",
    affects: (c) => [
      ["Social and luck rolls", dice(attributeDice(c, "CHA"))],
    ],
  },
  // Null (Ghost Eyes). Jason, 2026-12-11: "Null can be used to become unseen, take back actions,
  // and even slightly alter reality itself. Each request is up to the GM if they decide to offer a difficulty."
  NUL: {
    tagline: "The space between what's real and what isn't.",
    text: "Null can be used to become unseen, take back actions, and even slightly alter reality itself. Ask the GM for what you want to do: each request is up to them, and they decide whether to offer you a difficulty to roll against.",
    affects: (c) => [
      ["Null roll", dice(attributeDice(c, "NUL"))],
      ["Requests", "the GM decides each one"],
    ],
  },
  REA: {
    tagline: "Reflexes.",
    text: "Reaction is rolled to Dodge. It also sets how quickly you recover after acting and how fast your Decision meter fills.",
    affects: (c) => [
      ["Dodge roll", dice(attributeDice(c, "REA"))],
      ["Punch Recovery", sec(actionTiming(c, "punch").recovery.seconds)],
      ["Decision meter fills in", sec(decisionFillSeconds(c))],
    ],
  },
};

export function attributeCardData(character, key) {
  const info = ATTRIBUTE_INFO[key];
  return {
    key,
    name: ATTRIBUTE_NAMES[key],
    rating: attributeRating(character, key),
    dice: attributeDice(character, key),
    tagline: info.tagline,
    text: typeof info.text === "function" ? info.text(character) : info.text,
    affects: info.affects(character),
  };
}
