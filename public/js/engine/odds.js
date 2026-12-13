// The numbers behind the last four Insights (Jason, 2026-12-13; engine/insight.js): what a pool of dice usually rolls,
// average damage, and the chance to live through a death save. Pure rules, no DOM.
//
// Plain dice are worked out exactly. Dice Explosions!, Die Fusion and the Brutal Abilities are played out many times with a fixed
// seed (the same character always reads the same), through the fight's own dice run.
import { addThrow, brutalOf, hasAbility, newDiceRun } from "./abilities.js";
import { biggerDie, knucklesOn } from "./combat.js";
import { DEATH_SAVE, deathSaveDice, deathSaveDifficulty, deathSaveWait } from "./deathsave.js";
import { keepHighestTwo } from "./dice.js";
import { rollingDice, skillLevel } from "./rules.js";

const RUNS = 20000;
const cache = new Map(); // key → Map(total → chance)
const sum = (list) => list.reduce((a, b) => a + b, 0);

function remember(key, work) {
  if (!cache.has(key)) {
    if (cache.size > 300) cache.clear();
    cache.set(key, work());
  }
  return cache.get(key);
}
// Every way plain dice can land, scored.
function exact(sides, score) {
  const out = new Map();
  const each = 1 / sides.reduce((n, d) => n * d, 1);
  const walk = (i, rolled) => {
    if (i === sides.length) { const t = score(rolled); out.set(t, (out.get(t) || 0) + each); return; }
    for (let v = 1; v <= sides[i]; v += 1) walk(i + 1, [...rolled, v]);
  };
  walk(0, []);
  return out;
}
function played(sides, character, owner, opts, score) {
  let seed = 20271;
  const rng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const out = new Map();
  for (let n = 0; n < RUNS; n += 1) {
    const run = newDiceRun(sides, sides.map(() => owner), opts);
    for (let guard = 0; run.pending && guard < 40; guard += 1) addThrow(run, character, run.pending.sides.map((d) => 1 + Math.floor(rng() * d)));
    const t = score(run.values);
    out.set(t, (out.get(t) || 0) + 1 / RUNS);
  }
  return out;
}

// What a check with this Attribute's dice rolls (the two highest), before Skills and modifiers: Map(total → chance).
export function checkSpread(character, attr) {
  const sides = rollingDice(character, attr);
  const fuse = hasAbility(character, "fusion", attr), boom = hasAbility(character, "explode", attr);
  const score = (rolled) => sum(keepHighestTwo(rolled));
  return remember(`check:${attr}:${sides}:${fuse}:${boom}`, () => (fuse || boom ? played(sides, character, attr, {}, score) : exact(sides, score)));
}
export const averageOf = (spread) => [...spread].reduce((t, [v, p]) => t + v * p, 0);
export const chanceOf = (spread, need) => Math.min(1, [...spread].reduce((t, [v, p]) => t + (v >= need ? p : 0), 0));

// Damage dice with Brutal Fusion / Brutal Explosions, times the Attribute multiplier, rounded down: the average hit on someone between
// actions, with no critical and nothing else added.
export function averageDamage(character, sides, mult = 1) {
  const brutal = brutalOf(character);
  const plain = () => sides.reduce((spread, d) => {
    const next = new Map();
    for (const [t, p] of spread) for (let v = 1; v <= d; v += 1) next.set(t + v, (next.get(t + v) || 0) + p / d);
    return next;
  }, new Map([[0, 1]]));
  const spread = remember(`damage:${sides}:${brutal?.fuse}:${brutal?.explode}`, () => (brutal ? played(sides, character, "DMG", { damage: true, brutal }, sum) : plain()));
  return [...spread].reduce((t, [v, p]) => t + Math.floor(v * mult + 1e-9) * p, 0);
}
// The dice a Punch rolls for damage (Third-Eye Knuckles: one size bigger).
export const punchDice = (character) => (knucklesOn(character) ? rollingDice(character, "STR").map(biggerDie) : rollingDice(character, "STR"));

// This character's next death saves, if they keep having to make them: [{ difficulty, wait, chance }].
export function deathSavesAhead(character, count = 5) {
  const rolled = Math.max(0, Math.floor(character?.deathSaves || 0));
  const bonus = skillLevel(character, "Resist Death") * DEATH_SAVE.skillTimes;
  const spread = checkSpread(character, "WIL");
  return Array.from({ length: count }, (_, i) => {
    const then = { ...character, deathSaves: rolled + i };
    const difficulty = deathSaveDifficulty(then);
    return { difficulty, wait: deathSaveWait(then), chance: chanceOf(spread, difficulty - bonus) };
  });
}
export { deathSaveDice };
