// Vector rules: derived stats, stopwatch timing, opposed rolls, damage.
// Pure functions only. Every number comes from CONFIG or the character.
import { refillExtra } from "./extrastability.js";
import { CONFIG, ACTIONS, ATTRIBUTES, ALL_SKILLS, GUN_RULES, WEAPONS, MINI_RULES } from "./config.js";
import { dicePoolForRating, largestDie, ratingForDice } from "./dice.js";
import { mercuryFactor } from "./planets.js"; // Mercury
import { platingThreshold, reflexFactor, legsFactor, lungsExertion, painEditor } from "./cybernetics.js";
import { wornMoveMod } from "./gearmove.js";
import { marbleSpeed } from "./marble.js";
import { hasHurtMeMore } from "./ninja.js";

// ---------- Characters ----------------------------------------------------

export function attributeRating(character, key) {
  const attribute = character.attributes[key];
  return attribute ? ratingForDice(attribute.dice) : 1;
}

export function attributeDice(character, key) {
  return character.attributes[key]?.dice || [4];
}

export function skillLevel(character, name) {
  return Number(character.skills?.[name]) || 0;
}

// Gear that adds to a Skill while you carry it (Jason, 2026-12-01: the Brass
// Knuckles picture came out with an eye in it: "Maybe the brass knuckles could
// also add +1 to awareness" ... "Can't the knuckles just add +1 to awareness
// rolls?"). Only rolls of that Skill: nothing else (Command Window, XP
// prices, the sheet) changes.
export const GEAR_SKILL_BONUSES = [
  { skill: "Awareness", bonus: 1, name: "Third-Eye Knuckles", has: (i) => i.knuckles && (i.amount ?? 1) > 0 },
];
export function gearSkillBonus(character, name) {
  let n = 0;
  for (const g of GEAR_SKILL_BONUSES) if (g.skill === name && (character?.items || []).some(g.has)) n += g.bonus;
  return n;
}
// What adds it, for the roll's breakdown: "+1 Third-Eye Knuckles".
export function gearSkillNames(character, name) {
  return GEAR_SKILL_BONUSES.filter((g) => g.skill === name && (character?.items || []).some(g.has)).map((g) => `+${g.bonus} ${g.name}`).join(", ");
}
// The level used when rolling: the Skill plus any gear bonus.
export const skillForRolls = (character, name) => skillLevel(character, name) + gearSkillBonus(character, name);

// HTH Threshold = half the largest face in the HTH pool x HTH Rating (Jason, 2026-12-15; was the whole face).
// Tanky (Ability, Jason 2026-12-15) adds half Resilience (rounded down) to that half face, so + floor(Res/2) x
// Rating; Nordic Flaxen's x2 doesn't double Tanky's part (Jason: "Tanky not doubled").
// Returns null while HTH is hidden (each damage point removes one mark).
// Stims: Patchwork +6 for the rest of the fight (stimThreshold, cleared at
// Begin Combat and End Combat), Lazarus Fusion −1 for good (thresholdMod).
// With HTH hidden the base is 1 once either applies*. Never below 1.
// Subdermal Plating (Cybernetic): +1 per 2 of the character's Milestones.
// Nordic Flaxen (Race, Jason 2026-12-07): "double stability and core thresholds" (×2 after everything else; with
// HTH hidden a mark takes 2 points instead of 1*). This is the Stability Threshold; coreThreshold below is the Core's.
export function hpThreshold(character) {
  const hth = character.attributes.HTH;
  const mod = (character.thresholdMod || 0) + (character.stimThreshold || 0) + platingThreshold(character);
  const race = character.race === "Nordic Flaxen" ? 2 : 1;
  // The GM set this NPC's Threshold (engine/npcgear.js): exactly that, Race rules don't change it; Stims still add*.
  if (Number.isInteger(character.fixedThreshold)) return Math.max(1, character.fixedThreshold + mod);
  if (!hth || !hth.visible) return mod || race > 1 ? Math.max(1, 1 + mod) * race : null;
  const rating = ratingForDice(hth.dice);
  return Math.max(1, rating * (largestDie(hth.dice) / 2) + mod) * race + tankyThreshold(character, rating);
}
// The Threshold for armor that uses the character's own (Natural Square Armor): never doubled for a Nordic Flaxen
// (Jason, 2026-12-23: "Make sure Nordic Flaxen do not double their armor thresholds").
export function armorThreshold(character) {
  return hpThreshold(character.race === "Nordic Flaxen" ? { ...character, race: null } : character);
}
// Tanky's share of the Threshold: half Resilience, rounded down, x HTH Rating. (Checked by id: rules.js can't
// import abilities.js, which imports it.)
export function tankyThreshold(character, rating = ratingForDice(character.attributes.HTH?.dice || [])) {
  if (!(character.abilities || []).some((a) => (a.id || a.name) === "tanky")) return 0;
  return Math.floor(skillLevel(character, "Resilience") / 2) * rating;
}
// The Core marks' Threshold: the same as Stability's, except Grey (Race, Jason 2026-12-07: "Reduce Core Threshold by
// half"): half, rounded up*, never below 1. null (HTH hidden) means each point erases a mark, as for Stability.
export function coreThreshold(character) {
  const t = hpThreshold(character);
  if (character.race !== "Grey" && character.race !== "Greys") return t;
  return t == null ? null : Math.max(1, Math.ceil(t / 2));
}

export function exertionMax(character) {
  const wil = character.attributes.WIL;
  if (!wil || !wil.visible) return 0;
  // Energy and Energy II (Abilities): +1 each. (Checked by id here: rules.js
  // can't import abilities.js, which imports it.)
  const owns = (id) => (character.abilities || []).some((a) => (a.id || a.name) === id);
  const energy = (owns("energy") ? 1 : 0) + (owns("energy-2") ? 1 : 0);
  // Synthetic Lungs (Cybernetic): +2.
  return CONFIG.exertion.base + Math.floor(ratingForDice(wil.dice) / CONFIG.exertion.perWillpower) + energy + lungsExertion(character);
}

// The lost Core marks box of a roll window.
export function coreInfo(c, rollName) {
  return { lost: CONFIG.coreMarks - c.hp.core, total: CONFIG.coreMarks, penalty: corePenalty(c), resilience: c.skills?.Resilience || 0, rollName };
}

// New Exertion is there to use straight away (Jason, 2026-12-23): call it after something raised the maximum, with
// what exertionMax was before. Points already spent stay spent.
export function growExertion(character, before) {
  const max = exertionMax(character);
  if (!character.exertion || max <= before) return;
  character.exertion.current = Math.min(max, (character.exertion.current || 0) + max - before);
  character.exertion.max = max;
}

// Seconds for the Decision meter to fill from 0% to 100%.
export function decisionFillSeconds(character) {
  const { scale, offset, power, minimumSeconds = 0 } = CONFIG.decisionFill;
  const x = attributeRating(character, "REA") + skillLevel(character, "Initiative");
  // Reflex Wiring (Cybernetic): twice as fast (no cap: Jason, 2026-12-06).
  return Math.max(minimumSeconds, scale * Math.pow(Math.max(0.01, x + offset), -power)) / reflexFactor(character) / mercuryFactor(character);
}

// Decision meter speed in % per second.
export function decisionSpeed(character) {
  return CONFIG.atbThreshold / decisionFillSeconds(character);
}

// Owns an Ability (rules.js can't import abilities.js, which imports it).
const owns = (character, id) => (character?.abilities || []).some((a) => (a.id || a.name) === id);

export function commandWindowSeconds(character) {
  const { attributeWeight, skillWeight } = CONFIG.commandWindow;
  // Cool Head (mini Ability): +8 s.
  return attributeRating(character, "INT") * attributeWeight + skillLevel(character, "Awareness") * skillWeight + (owns(character, "cool-head") ? MINI_RULES.coolHeadSeconds : 0);
}

export function moveSpeed(character) {
  // Footwear (gearmove.js): Combat Boots −2, Running Shoes +1... Never below 1, for any reason (Jason, 2026-12-08).
  const base = Math.ceil(attributeRating(character, "DEX") / 2) + skillLevel(character, "Athletics") + carrySpeedMod(character) + wornMoveMod(character) + marbleSpeed(character);
  // Lawnmower Minigun: Move Speed halved while carried.
  const carried = new Set(Object.values(character?.worn || {}));
  const halve = (character?.items || []).some((i) => i.uid && carried.has(i.uid) && WEAPONS[i.weapon]?.moveFactor);
  // Hydraulic Legs (Cybernetic): twice as fast.
  return Math.max(1, Math.max(1, halve ? Math.floor(base / 2) : base) * legsFactor(character));
}
// Heavy guns slow you down while carried (holstered or on your back): the
// Light Machine Gun −2, the Drum Auto-Shotgun −1 (Jason's sheet).
export function carrySpeedMod(character) {
  const carried = new Set(Object.values(character?.worn || {}));
  return (character?.items || []).filter((i) => i.uid && carried.has(i.uid) && WEAPONS[i.weapon]?.moveMod).reduce((n, i) => n + WEAPONS[i.weapon].moveMod, 0);
}

// Lost Core ✕ marks: −1 each on every dice roll (To-Hit, Dodge, checks and damage; Jason, 2026-12-06).
// Not coin flips or the like. Each level of Resilience
// cancels 1 point of that penalty (Jason, 2026-11-28), down to 0.
export function coreMarksLost(character) {
  return Math.max(0, CONFIG.coreMarks - character.hp.core);
}
// Pain Editor (Cybernetic): no Core penalty. Hurt Me More (Cyborg Ninja): each lost ✕ is +1 instead (a negative
// penalty), and Resilience doesn't shrink it*.
export function corePenalty(character) {
  if (hasHurtMeMore(character)) return -coreMarksLost(character);
  if (painEditor(character)) return 0;
  return Math.max(0, coreMarksLost(character) - skillLevel(character, "Resilience"));
}

// The naked-combat playtest fighters: every Attribute visible at one base
// Rating (cheapest dice), every Skill at Level 1, unarmed, no gear.
// Which side a fighter is on: "pc" or "npc". An ally NPC (Jason, 2026-12-21: the GM's Ally checkbox,
// like Spaceship Architect's) is still an NPC the GM plays, but it fights on the party's side.
export function fightSide(c) { return c?.team === "pc" || c?.ally ? "pc" : "npc"; }

export function makeDuelFighter({ id, name, team, rating, sprite, color }) {
  const attributes = {};
  for (const key of ATTRIBUTES) attributes[key] = { dice: dicePoolForRating(rating), visible: true };
  const skills = Object.fromEntries(ALL_SKILLS.map((skill) => [skill, 1]));
  const character = {
    id, name, team, sprite, color, baseRating: rating,
    attributes, skills,
    hp: { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks },
    exertion: { current: 0, max: 0 },
  };
  character.exertion.max = exertionMax(character);
  character.exertion.current = character.exertion.max;
  return character;
}

export function restoreFighter(character) {
  refillExtra(character);
  character.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks };
  character.exertion.max = exertionMax(character);
  character.exertion.current = character.exertion.max;
}

// ---------- Stopwatch timing (235-point rule) -------------------------------

export function phaseReductionPoints(attribute, skill) {
  const { pointsPerAttributeLevel, pointsPerSkillLevel } = CONFIG.phaseReduction;
  return pointsPerAttributeLevel * (attribute - 1) + pointsPerSkillLevel * Math.max(0, skill - 1);
}

// The 235-point rule as a share of the phase (Jason, 2026-11-28: "Yes, use
// percentages"). 235 points take 1.99 s off a 2 s phase (99.5%), exactly the
// approved Punch examples; every phase now shrinks by that same share, so
// longer phases (guns) keep pace with short ones (Punch) as fighters level
// up. Before, it took the same seconds off every phase.
export function phaseShareOff(points) {
  const { benchmarkPoints, benchmarkReduction, benchmarkBaseSeconds } = CONFIG.phaseReduction;
  return (benchmarkReduction / benchmarkBaseSeconds) * Math.min(1, Math.max(0, points) / benchmarkPoints);
}
// kept: how much of the reduction applies (a Mech's actions keep ¼ of it).
export function phaseSeconds(baseSeconds, attribute, skill, kept = 1) {
  const points = phaseReductionPoints(attribute, skill);
  return Math.max(CONFIG.phaseReduction.minimumSeconds, baseSeconds * (1 - phaseShareOff(points) * kept));
}

// A Mech action's phases (MECH_WEAPONS / MECH_RULES.enterPhases): the
// 235-point rule at `kept` strength. extra: { prep, rec } seconds added
// (Laser Sword dash, Rocket Feet), with the cause to show.
export function mechTiming(character, phases, { kept = 1, prep = 0, prepCause = "", rec = 0, recCause = "", bursts = 1 } = {}) {
  const timing = {};
  for (const phase of ["preparation", "execution", "recovery"]) {
    const spec = phases[phase];
    const attribute = attributeRating(character, spec.attribute);
    const skill = skillLevel(character, spec.skill);
    const seconds = phaseSeconds(spec.base, attribute, skill, kept);
    timing[phase] = { seconds, base: spec.base, reduction: spec.base - seconds, causes: [`${spec.attribute} ${attribute}`, `${spec.skill} ${skill}`, ...(kept < 1 ? [`Mech ×${kept} speed-up`] : [])] };
  }
  if (bursts > 1) {
    timing.execution.seconds *= bursts;
    timing.execution.base *= bursts;
    timing.execution.reduction *= bursts;
    timing.execution.causes.push(`${bursts} bursts`);
  }
  if (prep) { timing.preparation.seconds += prep; timing.preparation.causes.push(`${prepCause} +${prep}s`); }
  if (rec) { timing.recovery.seconds += rec; timing.recovery.causes.push(`${recCause} +${rec}s`); }
  const total = timing.preparation.seconds + timing.execution.seconds + timing.recovery.seconds;
  return { ...timing, total };
}

// Phase durations for an action, in combat seconds, with the reasons.
// The Black Courier's faster Moves, on any phases of a Move action (a Sprint's run-up and Rocket Feet's extra seconds too).
export function courierCut(character, timing) {
  const owns = (id) => (character?.abilities || []).some((a) => (a.id || a.name) === id);
  const cut = (phase, factor, why) => { const t = timing[phase]; if (!t) return; const s = t.seconds * factor; t.reduction += t.seconds - s; t.seconds = s; t.causes = [...t.causes, why]; };
  if (owns("bc:express-shipping")) { cut("preparation", 0.5, "Express Shipping"); cut("recovery", 0.5, "Express Shipping"); }
  if (owns("bc:getaway-driver")) for (const phase of ["preparation", "execution", "recovery"]) cut(phase, 0.75, "Getaway Driver");
  return timing;
}

export function actionTiming(character, actionId, extra = {}) {
  const action = ACTIONS[actionId];
  const timing = {};
  for (const phase of ["preparation", "execution", "recovery"]) {
    const spec = action.phases[phase];
    if (!spec) continue;
    if (spec.fixed) {
      timing[phase] = { seconds: spec.base, base: spec.base, reduction: 0, causes: [] };
      continue;
    }
    const attribute = attributeRating(character, spec.attribute);
    const skill = skillLevel(character, spec.skill);
    const seconds = phaseSeconds(spec.base, attribute, skill);
    timing[phase] = {
      seconds, base: spec.base, reduction: spec.base - seconds,
      causes: [`${spec.attribute} ${attribute}`, `${spec.skill} ${skill}`],
    };
  }
  if (actionId === "move") {
    const seconds = extra.travelSeconds ?? 0;
    timing.execution = { seconds, base: seconds, reduction: 0, causes: [`Move Speed ${moveSpeed(character)}`] };
  }
  // Black Courier (Jason, 2026-12-05): Getaway Driver, Move actions take 25% less time; Express Shipping, their
  // Preparation and Recovery take half. Move, Sprint and Rocket Feet count as Move actions*.
  if (actionId === "move" || actionId === "sprint" || actionId === "rocket-feet") {
    courierCut(character, timing);
  }
  const total = ["preparation", "execution", "recovery"].reduce((sum, phase) => sum + (timing[phase]?.seconds || 0), 0);
  return { ...timing, total };
}

// ---------- Guns --------------------------------------------------------------

// The Aim option unlocks at PER Rating 4.
export function canAim(character) {
  const per = character.attributes.PER;
  return Boolean(per?.visible) && attributeRating(character, "PER") >= GUN_RULES.aimUnlockPER;
}

// Range: −1 To-Hit for every `range` hexes between the fighters (rounded up).
// Adjacent or same-hex fighters have nothing between them.
export function hexesBetween(distance) {
  return Math.max(0, Math.round(distance) - 1);
}
export function rangePenalty(distance, range) {
  return Math.ceil(hexesBetween(distance) / Math.max(1, range));
}

// The PER dice that aiming adds to the To-Hit pool: one per Aim, largest first.
export function aimDice(character, aims) {
  const n = Math.min(GUN_RULES.maxAimDice, Math.max(0, Math.floor(aims) || 0));
  return [...attributeDice(character, "PER")].sort((a, b) => b - a).slice(0, n);
}

// One die size up: d4→d6→d8→d10→d12→d20 (a d20 stays a d20).
export function dieUp(sides) {
  return sides >= 12 ? 20 : sides + 2;
}

// The dice an Attribute actually rolls: its own. (Until 2026-12-22 Mastery! made each one a size bigger; now it lets
// a player buy d12s with XP, engine/advancement.js.)
export function rollingDice(character, attr) {
  return [...attributeDice(character, attr), ...(owns(character, "pool-5") ? [12] : [])]; // the 5 Ball: +1d12 (never on damage: those use attributeDice)
}

// A gun's own draw and reload times (Quickdraw, faster reloads).
export const drawSecondsOf = (weapon, character = null) => Math.max(0.1, Math.round((GUN_RULES.drawSeconds * (weapon?.drawFactor ?? 1) - (owns(character, "quick-hands") ? MINI_RULES.quickHands : 0)) * (weapon?.drawHalf ? 0.5 : 1) * 100) / 100); // Quick Hands (mini Ability): 0.25 s faster; drawHalf: Smuggler's Pockets (engine/couriertricks.js)
// Revolvers load one round at a time (Jason's design notes): with `rounds`
// given, only those rounds' share of the full reload (at least one round).
export const reloadSecondsOf = (weapon, rounds = null) => {
  const full = GUN_RULES.reloadSeconds * (weapon?.reloadFactor ?? 1);
  const part = weapon?.oneAtATime && rounds != null && weapon.magazine ? full * Math.max(1, Math.min(weapon.magazine, rounds)) / weapon.magazine : full;
  return Math.round(part * 100) / 100;
};

// The Bearkiller's fixed To-Hit up close (null when it doesn't apply).
export function closeRangeToHit(weapon, distance) {
  const table = weapon?.closeRange;
  const d = Math.round(distance);
  return table && d >= 0 && d < table.length ? table[d] : null;
}

// To-Hit modifier from aiming: each Aim gives the gun's Aim bonus.
export function aimModifier(weapon, aims) {
  return Math.max(0, Math.floor(aims) || 0) * ((weapon.aimBonus || 0) + GUN_RULES.aimExtraPlus);
}

// Seconds one Aim adds: GUN_RULES.aimSeconds, minus 0.25 s for each Quick Aim
// level owned (Jason, 2026-11-29; 0.25 s with all five).
export const QUICK_AIM_STEP = 0.25;
export function aimSecondsFor(character) {
  // Steady Aim (mini Ability) counts as one more step, under the same 0.25 s floor.
  const levels = (character?.abilities || []).filter((a) => /^quick-aim-[1-5]$/.test(String(a.id || ""))).length + (owns(character, "steady-aim") ? MINI_RULES.steadyAim / QUICK_AIM_STEP : 0);
  return Math.max(QUICK_AIM_STEP, GUN_RULES.aimSeconds - QUICK_AIM_STEP * levels);
}

// Fire Gun timing. Each Aim adds a flat GUN_RULES.aimSeconds to Preparation (it once repeated Preparation; one Aim doubled
// it); drawing adds the draw time to Preparation; reloading adds the reload
// time to Recovery.
export function gunTiming(character, weapon, { aims = 0, draw = false, reload = false, burst = false, auto = false, fan = false, reloadRounds = null } = {}) {
  const timing = {};
  for (const phase of ["preparation", "execution", "recovery"]) {
    const spec = weapon.phases[phase];
    const attribute = attributeRating(character, spec.attribute);
    const skill = skillLevel(character, spec.skill);
    const one = phaseSeconds(spec.base, attribute, skill);
    timing[phase] = { seconds: one, base: spec.base, reduction: spec.base - one, causes: [`${spec.attribute} ${attribute}`, `${spec.skill} ${skill}`] };
  }
  // Self-Aiming (Lock-Step Smartgun): the first Aims cost no time.
  const a = Math.max(0, Math.min(GUN_RULES.maxAims, Math.max(0, Math.floor(aims) || 0)) - (weapon.freeAims || 0));
  if (a) {
    const each = aimSecondsFor(character);
    timing.preparation.seconds += a * each;
    timing.preparation.causes.push(`Aim ×${a} +${+(a * each).toFixed(2)}s${each < GUN_RULES.aimSeconds ? " (Quick Aim)" : ""}`);
  }
  // Combat Rifle 3-Round Burst: triple Recovery.
  if (burst && weapon.burst) {
    timing.recovery.seconds *= weapon.burst.recoveryFactor;
    timing.recovery.causes.push(`Burst ×${weapon.burst.recoveryFactor}`);
  }
  // Full Auto (Minigun-style bursts): usually triple Recovery.
  if (auto && weapon.auto && (weapon.auto.recoveryFactor || 1) !== 1) {
    timing.recovery.seconds *= weapon.auto.recoveryFactor;
    timing.recovery.causes.push(`Full Auto ×${weapon.auto.recoveryFactor}`);
  }
  // Fan the Hammer: Recovery ×2.
  if (fan && weapon.fan) {
    timing.recovery.seconds *= weapon.fan.recoveryFactor;
    timing.recovery.causes.push(`Fan the Hammer ×${weapon.fan.recoveryFactor}`);
  }
  if (draw) {
    timing.preparation.seconds += drawSecondsOf(weapon, character);
    timing.preparation.causes.push(`Draw +${drawSecondsOf(weapon, character)}s`);
  }
  if (reload) {
    timing.recovery.seconds += reloadSecondsOf(weapon, reloadRounds);
    timing.recovery.causes.push(`Reload +${reloadSecondsOf(weapon, reloadRounds)}s`);
  }
  const total = timing.preparation.seconds + timing.execution.seconds + timing.recovery.seconds;
  return { ...timing, total };
}

// Draw or Reload on their own: all Recovery (hits on you count ×2).
export function soloGunTiming(kind, weapon = null, rounds = null, character = null) {
  const seconds = kind === "reload" ? reloadSecondsOf(weapon, rounds) : drawSecondsOf(weapon, character);
  return recoveryOnlyTiming(seconds, { reload: "Reload", "put-away": "Put Away" }[kind] || "Draw");
}
// An action that is all Recovery (Draw, Reload, putting armor on or off).
export function recoveryOnlyTiming(seconds, cause) {
  const zero = { seconds: 0, base: 0, reduction: 0, causes: [] };
  return { preparation: { ...zero }, execution: { ...zero }, recovery: { seconds, base: seconds, reduction: 0, causes: [cause] }, total: seconds };
}

export function travelSeconds(character, distanceHexes) {
  const speed = Math.max(0.1, moveSpeed(character));
  return (CONFIG.secondsPerMoveSpeed * distanceHexes) / speed;
}

// ---------- Opposed rolls ------------------------------------------------------

// side = { total, isPC, attributeRating, skillLevel, dice (results used), cha }
// coinFlip() returns true when the attacker wins the flip.
// fame (either side): 15 Minutes of Fame, the 15 Ball: their success is a critical one.
export function resolveOpposed(attacker, defender, coinFlip = () => Math.random() < 0.5) {
  const out = opposedResult(attacker, defender, coinFlip);
  if (out.winner === "attacker" && attacker.fame) out.critical = true;
  if (out.winner === "defender" && defender.fame) out.criticalFailure = true;
  return out;
}
function opposedResult(attacker, defender, coinFlip) {
  const a = attacker.total;
  const d = defender.total;
  if (a !== d) {
    const attackerWins = a > d;
    return {
      winner: attackerWins ? "attacker" : "defender",
      tieStep: null,
      critical: attackerWins && a >= 2 * d,
      criticalFailure: !attackerWins && d >= 2 * a,
    };
  }
  const result = (winner, tieStep) => ({ winner, tieStep, critical: false, criticalFailure: false });
  if (attacker.isPC !== defender.isPC) return result(attacker.isPC ? "attacker" : "defender", "PC beats NPC");
  if (attacker.attributeRating !== defender.attributeRating) {
    return result(attacker.attributeRating > defender.attributeRating ? "attacker" : "defender", "higher Attribute");
  }
  if (attacker.skillLevel !== defender.skillLevel) {
    return result(attacker.skillLevel > defender.skillLevel ? "attacker" : "defender", "higher Skill");
  }
  const aDice = [...attacker.dice].sort((x, y) => y - x);
  const dDice = [...defender.dice].sort((x, y) => y - x);
  for (let index = 0; index < 4; index += 1) {
    const ad = aDice[index];
    const dd = dDice[index];
    if (ad === undefined && dd === undefined) break;
    const ordinal = ["highest", "second", "third", "fourth"][index];
    if (ad === undefined) return result("defender", `${ordinal} die`);
    if (dd === undefined) return result("attacker", `${ordinal} die`);
    if (ad !== dd) return result(ad > dd ? "attacker" : "defender", `${ordinal} die`);
  }
  if (attacker.cha !== defender.cha) return result(attacker.cha > defender.cha ? "attacker" : "defender", "higher Charm");
  return result(coinFlip() ? "attacker" : "defender", "coin flip");
}

// ---------- Damage ------------------------------------------------------------

export function strengthMultiplier(rating) {
  return 1 + 0.1 * rating * (rating - 1);
}

// The GM's own NPC multiplier modifiers (Jason, 2026-12-08: "I want the GMs to have the ability to direct modify an
// NPCs multiplier values for melee and firearms" ... "It would be a direct + or - modifer to their normal value").
// The number is added to the Attribute multiplier (STR for melee, PER for guns) on that kind of attack, never below
// ×1 (Jason, 2026-12-27; it was ×0*); criticals, phase and the rest still stack on top.
export const NPC_MULT_MAX = 999; // *
export const NPC_MULT_MIN = 1; // the lowest the multiplier can go, however big the GM's minus
export function attackFamily(pf) {
  if (!pf || pf.noMult) return null;
  if (pf.kind === "gun") return "firearms";
  if (pf.kind === "punch" || pf.kind === "melee" || pf.kind === "tackle") return "melee";
  return null; // grenades, objects and the rest keep the Attribute*
}
// The GM's + or − for this kind of attack, or null.
export function npcMultMod(character, pf) {
  const v = character?.npcMult?.[attackFamily(pf)];
  return Number.isFinite(v) && v !== 0 ? v : null;
}
// The multiplier an attack's damage Attribute gives this fighter, with the GM's NPC modifier added.
export function damageAttrMult(character, attr, pf) {
  const base = strengthMultiplier(attributeRating(character, attr));
  const mod = npcMultMod(character, pf);
  return mod == null ? base : Math.max(NPC_MULT_MIN, base + mod);
}
// For computeDamage's attrMult: the modified multiplier, or null when the GM set none.
export function npcMultFor(character, pf) {
  return npcMultMod(character, pf) == null ? null : damageAttrMult(character, pf.damageAttr, pf);
}

// Safety net (Jason, 2026-11-28: players "will find a way to break this game"). It was one quadrillion; Jason
// (2026-12-08) took that off: damage now goes as high as a number can go (about 1.8e308, shown as "∞ INFINITE").
// It stops there so nothing downstream sees Infinity or "not a number" (Infinity doesn't survive the room sync).
export const MAX_DAMAGE = Number.MAX_VALUE;
export function capDamage(n) {
  const v = Number(n);
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(MAX_DAMAGE, v));
}

// Applied damage = floor(raw x Attribute multiplier x critical x target-phase), capped.
// The multiplier is STR for a punch; a gun uses its own Attribute (PER for
// the UltraLight Pistol), on the same 1 + 0.1·r·(r−1) curve. `str` keeps that
// multiplier's value whichever Attribute it is; `attr` names it.
// Weapon extras (Jason's three weapons, 2026-11-28):
//   critExtra  a critical's extra multiplier (Katana ×1.25, on top of the ×2)
//   halve      Combat Rifle 3-Round Burst: every multiplier keeps half its
//              bonus (×2 → ×1.5, ×2.2 → ×1.6, ×1.5 → ×1.25)
//   blast      Rocket Launcher: this person's share of the blast (1, .75, .5, .25)
//   boost      Broken Vessel Shot / Mega-Power Melee: +0.5 per Exertion point
//              as its own multiplier, ×(1 + boost), with its own slam in the
//              damage show (Jason: "separate from the other multipliers").
//              A burst halves it like the others.
const halveBonus = (m) => 1 + (m - 1) / 2;
//   momentum   Momentum Attack: ×(1 + 0.25 per hex of run-up), its own slam.
//   show       Showstopper: the GM's ×1.0–×1.5 for a well-narrated attack, its own slam.
//   share      Triple Rockets: each rocket deals ÷3 (×1/3), its own slam.
//   electric   Electric damage against a Mech: ×2, its own slam.
//   mults      any other named multipliers, each its own: [{ key, label, value }] (Backstab, Lucky 6, Whip crack,
//              Detain). Jason, 2026-12-08: damage is two things, multipliers and Amp, with no merged slots.
//   mark       Signal Hunter's Mark: ×2 (critical ×2.5), its own slam. Its own multiplier (Jason, 2026-12-08:
//              "fix it"), so the Amp scales it separately from Backstab, Lucky 6, Whip crack and Detain.
// The inputs ride along (hidden) so a hit can be worked out again with more added (Chaos Engineer, engine/chaostricks.js).
export function computeDamage(inputs) {
  const d = damageFrom(inputs);
  Object.defineProperty(d, "inputs", { value: inputs, enumerable: false });
  return d;
}
function damageFrom({ raw, strRating, attrMult = null, critical, targetPhase, attr = "STR", critExtra = 1, halve = false, blast = 1, boost = 0, boostName = null, momentum = 1, momentumHexes = 0, show = 1, strike = 1, strikeName = null, share = 1, shareName = null, electric = 1, phaseMult = null, stim = 1, stimName = null, mark = 1, mults = [], amp = 1, ampName = null, core = 0, joker = false }) {
  // Core penalty (Jason, 2026-12-06: Core affects every dice roll, "it should even affect damage"; "It's
  // applied last"): it comes off the final damage, after every multiplier and the Amp, never below 0*.
  // Hurt Me More (Cyborg Ninja; core < 0) is the other way round (Jason: "Their damage is increased before
  // multipliers"): the bonus joins the damage dice, so every multiplier scales it.
  const coreBonus = core < 0 ? -core : 0;
  const rolled = raw;
  raw += coreBonus;
  const h = halve ? halveBonus : (m) => m;
  const str = h(attrMult ?? strengthMultiplier(strRating)); // attrMult: the GM's NPC multiplier, if set
  const power = h(1 + boost);
  const run = h(momentum);
  const flair = h(show);
  // Custom Strikes: the swing's own multiplier (×0.5 to ×1.5).
  // A burst halves every multiplier the same way (Jason, 2026-12-08: "too many edge cases").
  const swing = h(strike);
  const bl = h(blast), sh = h(share), el = h(electric), st = h(stim), mk = h(mark);
  const named = (mults || []).filter((m) => m && m.value !== 1).map((m) => ({ ...m, value: m.whole ? m.value : h(m.value) }));
  const crit = h(critical ? CONFIG.criticalMultiplier : 1);
  const extra = h(critical ? critExtra : 1);
  const phase = h(phaseMult ?? CONFIG.damageMultiplierByPhase[targetPhase] ?? 1);
  // Amp (Jason's "mult mult", 2026-12-02): it scales every multiplier on the
  // hit that's above ×1 (×4 and ×2 with Amp ×1.25 become ×5 and ×2.5); ×1 and
  // below stay (penalties stay penalties). Every multiplier follows this one rule, the Attribute's too (Jason,
  // 2026-12-08).
  // Cybernetic Arms, a Black Market weapon's Amp and Amp rounds come in here
  // as one combined value (engine/bmweapons.js).
  const others = [crit, extra, phase, bl, power, run, flair, swing, sh, el, st, mk, ...named.map((m) => m.value)];
  const ampd = (m) => (m > 1 ? m * amp : m);
  // Joker (Jason, 2026-12-08, the nerf: "'Double your biggest multiplier' was my intention"): the hit's biggest
  // multiplier counts ×2 (×25 becomes ×50, not ×25 twice). The Amp scales the multiplier, not the doubling
  // ((×25 × 2) with Amp ×2 = ×100), so it's a plain ×2 on the hit whenever some multiplier is above ×1.
  const jokerPlain = joker && Math.max(str, ...others) > 1 ? 2 : 1;
  const jokerAmped = jokerPlain;
  const plain = raw * str * others.reduce((p, m) => p * m, 1) * jokerPlain;
  const exact = amp === 1 ? plain : raw * [str, ...others].reduce((p, m) => p * ampd(m), 1) * jokerAmped;
  const full = Math.floor(capDamage(exact) + 1e-9);
  const applied = core > 0 ? Math.max(0, full - core) : full;
  // Before the Amp (for the damage show's AMPLIFIED moment).
  const preAmp = Math.floor(capDamage(plain) + 1e-9);
  return {
    raw, str, attr, crit, extra, phase, blast: bl, halved: halve, exact, applied, capped: !(exact <= MAX_DAMAGE),
    ...(core > 0 ? { core, preCore: full } : {}),
    ...(coreBonus ? { coreBonus, rolled } : {}),
    ...(share !== 1 ? { share: sh, shareName } : {}),
    ...(electric !== 1 ? { electric: el } : {}),
    ...(stim !== 1 ? { stim: st, stimName } : {}),
    ...(mark !== 1 ? { mark: mk } : {}),
    ...(named.length ? { mults: named } : {}),
    ...(amp !== 1 ? { amp, ampName, preAmp } : {}),
    ...(boost ? { power, powerName: boostName } : {}),
    ...(momentum !== 1 ? { momentum: run, momentumHexes } : {}),
    ...(show !== 1 ? { show: flair } : {}),
    ...(strike !== 1 ? { strike: swing, strikeName } : {}),
    ...(jokerPlain !== 1 || jokerAmped !== 1 ? { joker: jokerPlain, jokerAmped } : {}),
  };
}

const ATTR_LABEL = { STR: "Strength", PER: "Perception", DEX: "Dexterity" };

// The multipliers of one hit, for the damage show: every one that isn't ×1,
// smallest first, so the biggest slams down last. On a tie the critical goes
// last (it's the more dramatic one).
export function damageMultipliers(damage, targetPhase) {
  const list = [];
  if (damage.str !== 1) list.push({ key: "str", label: ATTR_LABEL[damage.attr] || "Strength", value: damage.str });
  if (damage.power && damage.power !== 1) list.push({ key: "power", label: damage.powerName || "Power", value: damage.power });
  if (damage.show && damage.show !== 1) list.push({ key: "show", label: "Showstopper", value: damage.show });
  if (damage.strike && damage.strike !== 1) list.push({ key: "strike", label: damage.strikeName || "Custom Strike", value: damage.strike });
  if (damage.momentum && damage.momentum !== 1) list.push({ key: "momentum", label: `Momentum (${damage.momentumHexes} hex${damage.momentumHexes === 1 ? "" : "es"})`, value: damage.momentum });
  if (damage.phase !== 1) list.push({ key: "phase", label: String(targetPhase || "").replace(/^./, (c) => c.toUpperCase()), value: damage.phase });
  if (damage.crit !== 1) list.push({ key: "crit", label: damage.halved ? "Critical (burst)" : "Critical", value: damage.crit });
  if (damage.extra && damage.extra !== 1) list.push({ key: "edge", label: "Katana critical", value: damage.extra });
  if (damage.blast != null && damage.blast !== 1) list.push({ key: "blast", label: "Blast", value: damage.blast });
  if (damage.share && damage.share !== 1) list.push({ key: "share", label: damage.shareName || "Share", value: damage.share });
  for (const m of damage.mults || []) list.push({ key: m.key, label: m.label, value: m.value });
  if (damage.mark && damage.mark !== 1) list.push({ key: "mark", label: "Mark", value: damage.mark });
  if (damage.stim && damage.stim !== 1) list.push({ key: "stim", label: damage.stimName || "Stim", value: damage.stim });
  if (damage.electric && damage.electric !== 1) list.push({ key: "electric", label: "Electric vs Mech", value: damage.electric });
  // Amp: what each one becomes (×1 and below stay).
  const amp = damage.amp && damage.amp !== 1 ? damage.amp : null;
  const sorted = list.map((m, i) => ({ m, i })).sort((a, b) => a.m.value - b.m.value || a.i - b.i)
    .map(({ m }) => (amp && m.value > 1 ? { ...m, amped: m.value * amp } : m));
  // Joker: a ×2 card for the biggest one, last of all (the Amp doesn't scale it).
  if (damage.joker && sorted.length) { const top = sorted[sorted.length - 1]; sorted.push({ key: "joker", label: `Joker (${top.label})`, value: 2 }); }
  return sorted;
}
// The Amp on a hit, for the damage show: { value, name } or null.
export function damageAmp(damage) {
  return damage?.amp && damage.amp !== 1 ? { value: damage.amp, name: damage.ampName || "Amp", before: damage.preAmp } : null;
}

// Erase Stability then Core marks. Each mark absorbs up to its Threshold
// from this hit; any positive remainder erases the next mark.
// While HTH is hidden (threshold null) each point of damage erases one mark.
// coreThreshold: the Core marks' own Threshold (Grey: half), else the same.
export function applyDamage(hp, amount, threshold, coreThreshold = threshold) {
  const perMark = threshold ?? 1;
  const perCore = coreThreshold ?? 1;
  let remaining = Math.max(0, Math.floor(amount));
  let stability = hp.stability;
  let core = hp.core;
  let stabilityLost = 0;
  let coreLost = 0;
  while (remaining > 0 && stability + core > 0) {
    if (stability > 0) { stability -= 1; stabilityLost += 1; remaining -= perMark; }
    else { core -= 1; coreLost += 1; remaining -= perCore; }
  }
  return {
    hp: { stability, core },
    stabilityLost,
    coreLost,
    excessIgnored: Math.max(0, remaining),
    defeated: core <= 0 && hp.core > 0,
  };
}

export { dicePoolForRating };
