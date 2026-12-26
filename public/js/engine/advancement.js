// Spending XP (Character Sheet Deep Dive: "Attribute dice and EXP" and
// "Buying a Skill level", including its 256-cell Skill price table).
//
// Attributes: add a d4 (4 XP), or grow one die d4→d6 (6), d6→d8 (8),
// d8→d10 (10). Each purchase is +1 Rating; at most 4 dice, d10, Rating 16.
// With that Attribute's Mastery! also d10→d12 (12 XP), up to Rating 20 (Jason, 2026-12-22).
// Only a revealed Attribute can be bought.
//
// Skills: level 0→1 costs 1 XP. For a new level L ≥ 2, C = L − 1 (L = 2, 3)
// or ceiling(1.5 × (L − 1)) (L ≥ 4); with A the governing Attribute's
// Rating, pay L × the first matching multiplier:
//   A ≥ 4C ×1 · A ≥ 3C ×2 · A ≥ 2C ×3 · A ≥ C ×4 · 4A ≤ C ×7 · 2A ≤ C ×6 · else ×5
// Learning a Skill whose family Attribute is hidden reveals that Attribute
// at Rating 1 ("reveal ... when the character acquires a Skill governed by it").
import { ALL_SKILLS, NULL_SKILLS, SECRET_SKILLS, ATTRIBUTES, attributeKeys } from "./config.js";
import { attributeRating, exertionMax, growExertion, skillLevel } from "./rules.js";
import { ratingForDice } from "./dice.js";
import { partyMastery } from "./poolballs.js";
import { skillFamily } from "./creation.js";

export const DIE_ADD_COST = 4;
export const DIE_UPGRADE_COST = { 4: 6, 6: 8, 8: 10, 10: 12 };
const MAX_DICE = 4;

// Growing a die to a d8 or d10 is limited (Jason, 2026-12-22): "Players can buy up to two D8/D10 per attribute per XP
// milestone." Rewards add up only if no XP was spent in between (three in a row: 6), and never carry over otherwise.
// D12s (Mastery!) have their own limit, half of it: one per Attribute per reward, adding up the same way.
// character.bigDice = { allow, used: { STR: 1 }, used12: { STR: 1 }, spent }. Before a first XP reward everyone has the usual two.*
export const BIG_DICE_PER_REWARD = 2;
export const isBigDie = (sides) => sides >= 8;
// to: the size the die would become.
export function bigDiceLeft(character, key, to = 8) {
  const allow = character?.bigDice?.allow ?? BIG_DICE_PER_REWARD;
  return Math.max(0, to >= 12 ? Math.floor(allow / BIG_DICE_PER_REWARD) - (character?.bigDice?.used12?.[key] || 0) : allow - (character?.bigDice?.used?.[key] || 0));
}
export const bigDiceName = (to) => (to >= 12 ? "D12" : "D8/D10");
export const bigDiceFull = (to) => `No ${bigDiceName(to)} upgrades left for this Attribute until your next Milestone XP.`;
// A Milestone's XP was taken. (XP from anywhere else never raises the limit.)
export function addBigDice(character) {
  const now = character.bigDice;
  character.bigDice = now && !now.spent ? { ...now, allow: now.allow + BIG_DICE_PER_REWARD } : { allow: BIG_DICE_PER_REWARD, used: {}, used12: {}, spent: false };
}
function noteSpending(character, key = null, to = 0) {
  const now = character.bigDice || { allow: BIG_DICE_PER_REWARD, used: {} };
  const list = to >= 12 ? "used12" : "used";
  character.bigDice = { ...now, spent: true, ...(key ? { [list]: { ...now[list], [key]: (now[list]?.[key] || 0) + 1 } } : {}) };
}
const MAX_RATING = 16;
const MASTERED_RATING = 20;
export const mastered = (character, key) => (character?.abilities || []).some((a) => (a.id || a.name) === `mastery:${key}`) || partyMastery(character); // (the 16 Ball: the whole party, every Attribute)

// The 12 Ball: one random die of this character grows a size, for free. A d10 only grows with Mastery!. Never says a
// hidden Attribute. → { key, from, to } or null (nothing can grow).
export function growRandomDie(character, rng = Math.random) {
  const open = attributeKeys(character).filter((k) => character.attributes[k]?.visible)
    .flatMap((key) => character.attributes[key].dice.map((sides, index) => ({ key, index, sides })))
    .filter((d) => d.sides < (mastered(character, d.key) ? 12 : 10));
  if (!open.length) return null;
  const pick = open[Math.floor(rng() * open.length) % open.length], had = exertionMax(character), a = character.attributes[pick.key];
  a.dice = a.dice.map((d, i) => (i === pick.index ? d + 2 : d)).sort((x, y) => y - x);
  growExertion(character, had);
  return { key: pick.key, from: pick.sides, to: pick.sides + 2 };
}

// Which Attribute prices a Skill: its governing Attribute. Melee and
// Firearms are both governed by DEX (Jason, 2026-11-28; the older Deep Dive
// priced Firearms by PER).
export function skillPriceAttribute(skill) {
  return skillFamily(skill);
}

export function skillPrice(newLevel, attributeRatingA) {
  return skillPriceDetail(newLevel, attributeRatingA).price;
}

// The price with its working: C, the multiplier, the rule that matched, and
// the Deep Dive's feedback label (Efficient ×1–2, Expensive ×3–4, Poor value ×5–7).
export function skillPriceDetail(newLevel, attributeRatingA) {
  const A = Math.max(1, Math.min(16, attributeRatingA));
  if (newLevel <= 1) return { price: 1, A, C: null, multiplier: 1, rule: "first level", label: "Efficient" };
  const C = newLevel <= 3 ? newLevel - 1 : Math.ceil(1.5 * (newLevel - 1));
  let multiplier;
  let rule;
  if (A >= 4 * C) { multiplier = 1; rule = "A ≥ 4C"; }
  else if (A >= 3 * C) { multiplier = 2; rule = "A ≥ 3C"; }
  else if (A >= 2 * C) { multiplier = 3; rule = "A ≥ 2C"; }
  else if (A >= C) { multiplier = 4; rule = "A ≥ C"; }
  else if (4 * A <= C) { multiplier = 7; rule = "4A ≤ C"; }
  else if (2 * A <= C) { multiplier = 6; rule = "2A ≤ C"; }
  else { multiplier = 5; rule = "A < C"; }
  const label = multiplier <= 2 ? "Efficient" : multiplier <= 4 ? "Expensive" : "Poor value";
  return { price: newLevel * multiplier, A, C, multiplier, rule, label };
}

// Grey (Race, Jason 2026-12-07): "reduce INT PER REA and WIL dice costs by 1"; the same day, after the balance
// review, "fix greys": by 2* (a new d4 2 XP, growing one 4/6/8).
export const GREY_CHEAP = ["INT", "PER", "REA", "WIL"];
export const GREY_DISCOUNT = 2;
export const raceDiscount = (character, key) => ((character?.race === "Grey" || character?.race === "Greys") && GREY_CHEAP.includes(key) ? GREY_DISCOUNT : 0);

// Purchases available for one Attribute right now (affordable or not).
export function attributeOptions(character, key) {
  const a = character.attributes[key];
  if (!a?.visible) return [];
  const rating = ratingForDice(a.dice);
  const master = mastered(character, key);
  if (rating >= (master ? MASTERED_RATING : MAX_RATING)) return [];
  const off = raceDiscount(character, key);
  const options = a.dice.map((sides, index) => (DIE_UPGRADE_COST[sides] && (sides < 10 || master)
    ? { type: "die-up", attr: key, index, from: sides, to: sides + 2, cost: DIE_UPGRADE_COST[sides] - off, ...(isBigDie(sides + 2) && !bigDiceLeft(character, key, sides + 2) ? { blocked: true } : {}) }
    : null)).filter(Boolean);
  if (a.dice.length < MAX_DICE) options.push({ type: "die-add", attr: key, cost: DIE_ADD_COST - off });
  return options;
}

export function skillOption(character, skill) {
  const level = skillLevel(character, skill);
  const priceAttr = skillPriceAttribute(skill);
  const detail = skillPriceDetail(level + 1, attributeRating(character, priceAttr));
  return { type: "skill", skill, from: level, to: level + 1, priceAttr, cost: detail.price, detail };
}

export function costOf(character, purchase) {
  // A Null Skill can be raised, never learned here: it comes with its Ability.
  const nullSkill = Object.values(NULL_SKILLS).includes(purchase.skill) && skillLevel(character, purchase.skill) > 0 && character.attributes?.NUL;
  const secret = Object.values(SECRET_SKILLS).includes(purchase.skill) && skillLevel(character, purchase.skill) > 0;
  if (purchase.type === "skill") return ALL_SKILLS.includes(purchase.skill) || nullSkill || secret ? skillOption(character, purchase.skill).cost : null;
  if (!attributeKeys(character).includes(purchase.attr)) return null;
  const match = attributeOptions(character, purchase.attr).find((o) => o.type === purchase.type && (o.type === "die-add" || o.index === purchase.index));
  return match ? match.cost : null;
}

// Apply a purchase to a character (mutates it). Returns
// { ok, error?, cost, text, revealed?: attributeKey }.
// purchase.from (optional): the Skill level or Attribute Rating the player saw
// when buying. If the sheet has moved on since (the same purchase sent twice),
// nothing happens: { ok: false, stale: true }.
export function buy(character, purchase) {
  if (purchase.from != null) {
    const now = purchase.type === "skill" ? skillLevel(character, purchase.skill) : attributeRating(character, purchase.attr);
    if (now !== Number(purchase.from)) return { ok: false, stale: true, error: "That was already bought." };
  }
  const cost = costOf(character, purchase);
  if (cost == null) return { ok: false, error: "That can't be bought right now." };
  const growing = purchase.type === "die-up" ? character.attributes[purchase.attr].dice[purchase.index] + 2 : 0;
  if (isBigDie(growing) && !bigDiceLeft(character, purchase.attr, growing)) return { ok: false, error: bigDiceFull(growing) };
  const exertion = exertionMax(character);
  const xp = character.xp || 0;
  if (xp < cost) return { ok: false, error: `Needs ${cost} XP (you have ${xp}).` };
  character.xp = xp - cost;
  character.xpSpent = (character.xpSpent || 0) + cost;
  noteSpending(character, isBigDie(growing) ? purchase.attr : null, growing);
  if (purchase.type === "skill") {
    const from = skillLevel(character, purchase.skill);
    character.skills[purchase.skill] = from + 1;
    const family = skillFamily(purchase.skill);
    let revealed = null;
    if (family && !character.attributes[family].visible) {
      character.attributes[family].visible = true;
      revealed = family;
    }
    growExertion(character, exertion); // Self-Control can reveal Willpower
    return { ok: true, cost, revealed, text: `${purchase.skill} ${from} → ${from + 1}` };
  }
  const a = character.attributes[purchase.attr];
  const before = ratingForDice(a.dice);
  if (purchase.type === "die-add") a.dice = [...a.dice, 4];
  else a.dice = a.dice.map((d, i) => (i === purchase.index ? d + 2 : d));
  a.dice.sort((x, y) => y - x);
  growExertion(character, exertion);
  return { ok: true, cost, text: `${purchase.attr} ${before} → ${ratingForDice(a.dice)}` };
}
