// Abilities (Jason, 2026-11-28): after each Milestone the player is offered
// three random Abilities (or the XP). The draw is a weighted lottery: every
// Ability the character qualifies for puts "balls" in, and raising an
// Attribute adds balls to that Attribute's Abilities, so a player can load the
// draw toward the build they want ("Character Sheet and Attribute Unlocks
// r112526": "Deliberate investment in an Attribute can load the weighted ball
// system toward a desired Aspect"). An Ability already owned leaves the lottery.
//
// Pure functions only: no randomness except through the rng passed in.
import { ATTRIBUTES } from "./config.js";
import { attributeRating, dieUp, rollingDice } from "./rules.js";

// The universal Abilities: one of each per Attribute. balls[rating] = how many
// balls it has at that Attribute Rating (ratings above the last listed keep
// the max).
export const UNIVERSAL = {
  fusion: {
    title: "Die Fusion",
    text: "Pairs of matching dice fuse into a single die worth both (two 5s → one 10).",
    balls: { 6: 1, 7: 2, 8: 4, 9: 8, 10: 16 },
  },
  explode: {
    title: "Dice Explosions!",
    text: "A die that rolls its max sprouts a new die one size bigger (up to a d20). The new die joins the pool.",
    balls: { 13: 1, 14: 2, 15: 4, 16: 8 },
  },
  mastery: {
    title: "Mastery!",
    text: "Every die you roll for this Attribute is one size bigger (d4→d6 … d10→d12, d12→d20).",
    balls: { 15: 1, 16: 2 },
  },
};

export const abilityId = (kind, attr) => `${kind}:${attr}`;

// Name, text and Attribute of an Ability id. Old placeholder names ("Ability
// 1") and anything unknown come back as a plain name with no effect.
export function abilityInfo(idOrName) {
  const [kind, attr] = String(idOrName || "").split(":");
  const u = UNIVERSAL[kind];
  if (u && ATTRIBUTES.includes(attr)) {
    return { id: idOrName, kind, attr, pool: "universal", name: `${attr} ${u.title}`, text: u.text };
  }
  return { id: idOrName, kind: null, attr: null, pool: null, name: String(idOrName || "Ability"), text: "No effect yet." };
}

export function ownsAbility(character, id) {
  return (character?.abilities || []).some((a) => (a.id || a.name) === id);
}

export function hasAbility(character, kind, attr) {
  return ownsAbility(character, abilityId(kind, attr));
}

// How many balls an Ability has at a Rating.
export function ballsAt(kind, rating) {
  const table = UNIVERSAL[kind]?.balls || {};
  let n = 0;
  for (const [r, b] of Object.entries(table)) if (rating >= Number(r)) n = b;
  return n;
}

// Every Ability in this character's lottery right now: [{ id, balls }].
// (Race and Class pools join here once they have Abilities.)
export function lottery(character) {
  const list = [];
  for (const attr of ATTRIBUTES) {
    const rating = attributeRating(character, attr);
    for (const kind of Object.keys(UNIVERSAL)) {
      const id = abilityId(kind, attr);
      const balls = ballsAt(kind, rating);
      if (balls > 0 && !ownsAbility(character, id)) list.push({ id, balls });
    }
  }
  return list;
}

// Draw up to n different Abilities, each draw weighted by balls.
export function drawAbilities(character, rng = Math.random, n = 3) {
  const pool = lottery(character);
  const picks = [];
  while (picks.length < n && pool.length) {
    const total = pool.reduce((s, e) => s + e.balls, 0);
    let ball = rng() * total;
    let i = 0;
    while (i < pool.length - 1 && ball >= pool[i].balls) { ball -= pool[i].balls; i++; }
    picks.push(pool[i].id);
    pool.splice(i, 1);
  }
  return picks;
}

// ---------- Dice effects -------------------------------------------------

// dieUp / rollingDice (Mastery!) live in rules.js so the Aim dice can use them.
export { dieUp, rollingDice };

// A roll that can grow. Fusion and Explosions work on Attribute checks
// (Jason: checks only, not damage). `owners` names the Attribute each die
// belongs to (null for an Exertion d12, which never fuses or explodes).
//
// Each throw of the dice is settled as it lands:
//   1. Matching dice of an Attribute with Die Fusion fuse in pairs into one
//      die worth both (like Spaceship Architect: once; a fused die never fuses
//      again). A newly thrown die can also fuse with a die already in the
//      pool that hasn't fused (Jason: "sprouted dice can fuse with other dice
//      in the pool that are not fused to other dice"). Waiting dice pair
//      first, then the new dice in order.
//   2. Every die showing its max, of an Attribute with Dice Explosions!,
//      sprouts a die one size bigger, fused or not (Jason: two d6s on 6 fuse
//      into a 12 and add 2d8). The sprouted dice are thrown next, while the
//      fused die is still on screen, and can fuse and explode again.
// `values` is the pool the check keeps its top two from (fused dice, then
// the unfused ones); `loose` the unfused dice, [{ attr, value }].
export function newDiceRun(sides, owners) {
  return { values: [], loose: [], throws: [], fused: [], pending: { sides: [...sides], owners: [...owners] } };
}

// The unfused dice waiting in the pool that a new die of this Attribute could
// still fuse with (for the 3D dice): [{ group: attr, value }].
export function fusePartners(run, character) {
  return (run?.loose || []).filter((d) => d.attr && hasAbility(character, "fusion", d.attr)).map((d) => ({ group: d.attr, value: d.value }));
}

export function addThrow(run, character, results) {
  const { sides, owners } = run.pending;
  run.loose ||= [];
  const fusedIdx = new Set();
  const usedLoose = new Set();
  if (character) {
    // Waiting dice first (marked -1 - their place in `loose`), then the new ones.
    const groups = new Map();
    const add = (attr, v, ref) => {
      if (!attr || !hasAbility(character, "fusion", attr)) return;
      const key = `${attr}:${v}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(ref);
    };
    run.loose.forEach((d, j) => add(d.attr, d.value, -1 - j));
    results.forEach((v, i) => add(owners[i], v, i));
    for (const refs of groups.values()) {
      for (let k = 0; k + 1 < refs.length; k += 2) {
        const [a, b] = [refs[k], refs[k + 1]];
        if (a < 0 && b < 0) continue; // two waiting dice never match (they'd have fused already)
        for (const r of [a, b]) (r < 0 ? usedLoose : fusedIdx).add(r < 0 ? -1 - r : r);
        const value = b >= 0 ? results[b] : results[a];
        const attr = b >= 0 ? owners[b] : owners[a];
        run.fused.push({ attr, from: value, value: value * 2, withPool: a < 0 });
      }
    }
  }
  run.loose = run.loose.filter((_, j) => !usedLoose.has(j));
  const next = { sides: [], owners: [] };
  results.forEach((v, i) => {
    if (!fusedIdx.has(i)) run.loose.push({ attr: owners[i], value: v });
    // A die at its max still explodes when it fused (Jason: 2d6 both on 6
    // fuse into a 12, and 2d8 are added to the pool).
    const attr = owners[i];
    if (character && attr && v === sides[i] && hasAbility(character, "explode", attr)) {
      next.sides.push(dieUp(sides[i]));
      next.owners.push(attr);
    }
  });
  run.throws.push({ sides: [...sides], results: [...results] });
  run.values = [...run.fused.map((f) => f.value), ...run.loose.map((d) => d.value)];
  run.pending = next.sides.length ? next : null;
  return run;
}

// Which Attribute each die of a check belongs to: the main Attribute's dice,
// then any extra Attribute's dice (Aim's PER), then Exertion d12s (null).
export function checkOwners({ attribute, count, extra = null, exertion = 0 }) {
  return [
    ...Array(count).fill(attribute),
    ...Array(extra?.count || 0).fill(extra?.attribute || null),
    ...Array(exertion).fill(null),
  ];
}

// Replay a finished run from its throws (the GM checks a phone's roll).
// Returns the run, or null if the throws don't match the dice.
export function replayRun(character, sides, owners, throws) {
  const run = newDiceRun(sides, owners);
  for (const results of throws || []) {
    if (!run.pending) return null;
    const want = run.pending.sides;
    if (!Array.isArray(results) || results.length !== want.length || !results.every((v, i) => Number.isInteger(v) && v >= 1 && v <= want[i])) return null;
    addThrow(run, character, results);
  }
  return run.pending ? null : run;
}

// Abilities that change how this Attribute's dice roll, for labels.
export function diceAbilitiesFor(character, attr) {
  return Object.keys(UNIVERSAL).filter((kind) => hasAbility(character, kind, attr));
}
