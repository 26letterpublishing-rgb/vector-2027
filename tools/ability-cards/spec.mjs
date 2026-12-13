// Every Ability card and its ball formula as plain data, read from the game's own tables.
// spec: { id, folder, name, needs: [{ text, ok(c) }], base, baseText, sources: [{ label, value(c), table, rows }], fixed, notes }
// ballsOf(spec, c) works out the balls from what the card says; check.mjs compares it with the real lottery.
import { ATTRIBUTES, ATTRIBUTE_NAMES, GUN_RULES } from "/js/engine/config.js";
import { UNIVERSAL, SKILL_ABILITIES, GUARD_BALLS, VECTOR_AFTER, WELL_ROUNDED, ratingTotal, abilityInfo, abilitySection, ownsAbility, ownedFromPool } from "/js/engine/abilities.js";
import { REAL_CLASS_ABILITIES, GHOST_EYES, CLASS_BONUS, GHOST_HIGH_BALLS } from "/js/engine/classabilities.js";
import { CYBERNETICS, cyberCount, characterMilestones } from "/js/engine/cybernetics.js";
import { RACE_ABILITY } from "/js/engine/creation.js";
import { attributeRating, skillLevel, canAim } from "/js/engine/rules.js";

const attrNeed = (a, n) => ({ text: `${a} ${n} or higher`, gate: [a, n], ok: (c) => attributeRating(c, a) >= n });
const skillNeed = (s, n) => ({ text: `${s} ${n} or higher`, gate: [s, n], ok: (c) => skillLevel(c, s) >= n });
const ownNeed = (id) => ({ text: `Own ${abilityInfo(id).name}`, ok: (c) => ownsAbility(c, id) });
const WILL = { text: "Willpower unlocked", ok: (c) => Boolean(c.attributes.WIL?.visible) };
// The `needs` written as code in abilities.js, in words.
const NEEDS = {
  shrapnel: [ownNeed("explode:DEX")], shatterpoint: [ownNeed("fusion:DEX")],
  "brutal-fusion": [{ text: "Own Die Fusion for STR or PER", ok: (c) => ["fusion:STR", "fusion:PER"].some((id) => ownsAbility(c, id)) }],
  "brutal-explosions": [{ text: "Own Dice Explosions! for STR or PER", ok: (c) => ["explode:STR", "explode:PER"].some((id) => ownsAbility(c, id)) }],
  "adrenaline-2": [ownNeed("adrenaline")],
  energy: [WILL], "energy-2": [ownNeed("energy"), WILL], "deep-breath": [{ text: `Aim (PER unlocked, ${GUN_RULES.aimUnlockPER} or higher)`, ok: canAim }, WILL],
  counterattack: [ownNeed("guard-up")], "anticipation-2": [ownNeed("anticipation")],
  "steady-aim": [{ text: `Aim (PER unlocked, ${GUN_RULES.aimUnlockPER} or higher)`, ok: canAim }],
  ...Object.fromEntries([2, 3, 4, 5].map((i) => [`quick-aim-${i}`, [ownNeed(`quick-aim-${i - 1}`)]])),
};
const attrSource = (a, table) => ({ key: a, label: `${ATTRIBUTE_NAMES[a]} (${a})`, unit: "Rating", value: (c) => (c.attributes[a] ? attributeRating(c, a) : 0), table });
const skillSource = (s, table) => ({ key: s, label: s, unit: "Skill level", value: (c) => skillLevel(c, s), table });
const source = (s, table = s.balls) => (s.skill ? skillSource(s.skill, table) : attrSource(s.rating, table));
const doubling = (start) => Object.fromEntries([0, 1, 2, 3, 4].map((i) => [start + i, 2 ** i]));

export const at = (table, v) => Object.entries(table).reduce((n, [k, b]) => (v >= Number(k) ? b : n), 0);
export const ballsOf = (spec, c) => {
  if (!spec.needs.every((n) => n.ok(c))) return 0;
  return (spec.base || 0) + spec.sources.reduce((n, s) => n + (s.fn ? s.fn(s.value(c)) : at(s.table, s.value(c))), 0);
};

export function allSpecs() {
  const out = [];
  const add = (id, folder, s) => { const i = abilityInfo(id); out.push({ id, folder, info: i, name: i.name, needs: [], base: 0, sources: [], ...s }); };
  for (const kind of Object.keys(UNIVERSAL)) for (const a of ATTRIBUTES) add(`${kind}:${a}`, "Dice", { sources: [attrSource(a, UNIVERSAL[kind].balls)] });
  for (const [id, s] of Object.entries(SKILL_ABILITIES)) {
    if (s.needs && !NEEDS[id]) throw new Error(`No words for what ${id} needs`);
    const needs = [...(NEEDS[id] || []), ...Object.entries(s.requires || {}).map(([a, n]) => attrNeed(a, n)), ...Object.entries(s.requiresSkills || {}).map(([k, n]) => skillNeed(k, n))];
    let rest;
    if (id === "guard-up") rest = { sources: [{ label: "Which Milestone it is", unit: "Milestone", value: (c) => characterMilestones(c) + 1, fn: (m) => Math.max(GUARD_BALLS.min, GUARD_BALLS.first - GUARD_BALLS.perMilestone * (m - 1)),
      show: [1, 2, 3, 5, 10, (GUARD_BALLS.first - GUARD_BALLS.min) / GUARD_BALLS.perMilestone + 1], openEnd: true }], note: `Starts at ${GUARD_BALLS.first} and loses ${GUARD_BALLS.perMilestone} each Milestone, never below ${GUARD_BALLS.min}.` };
    else if (id === "well-rounded") rest = { sources: [{ label: "All 8 Attribute Ratings added up", unit: "Total", value: ratingTotal, table: Object.fromEntries([...WELL_ROUNDED.balls].reverse()) }] };
    else if (id === "vector") rest = { sources: [{ label: "Milestones behind you", unit: "Milestones", value: characterMilestones, table: { [VECTOR_AFTER]: 1 } }] };
    else if (s.ballsFor) rest = { base: s.ballsFor({}), fixed: true };
    else if (s.sources) rest = { sources: s.sources.map((x) => source(x)) };
    else rest = { sources: [source(s)] };
    add(id, abilitySection(id), { needs, ...rest });
  }
  for (const [cls, list] of Object.entries(REAL_CLASS_ABILITIES)) for (const e of list) {
    const needs = [{ text: `${cls} Class`, ok: (c) => c.className === cls }, ...[].concat(e.needs || []).map(ownNeed),
      ...Object.entries(e.rating || {}).map(([a, n]) => attrNeed(a, n)), ...Object.entries(e.skills || {}).map(([k, n]) => skillNeed(k, n)),
      ...(e.ownClass ? [{ text: `Own ${e.ownClass} other ${cls} Abilities`, ok: (c) => ownedFromPool(c, "class") >= e.ownClass }] : []),
      ...(e.cyber ? [{ text: `${e.cyber.map((x) => CYBERNETICS[x].name).join(" or ")} installed`, ok: (c) => e.cyber.some((x) => cyberCount(c, x) > 0) }] : [])];
    const folder = `Class - ${cls}`;
    if (e.from) add(e.id, folder, { needs, base: e.noBonus ? 0 : CLASS_BONUS, baseText: "Class bonus", sources: [].concat(e.from).map((f) => source(f, doubling(f.start))) });
    else if (e.balls) add(e.id, folder, { needs, base: e.balls, fixed: true });
    else throw new Error(`No ball rule for ${e.id}`);
  }
  for (const e of GHOST_EYES) {
    const needs = [{ text: "Ghost Eyes installed", ok: (c) => cyberCount(c, "ghost-eye") > 0 }, ...(e.className ? [{ text: `${e.className} Class`, ok: (c) => c.className === e.className }] : []),
      ...(e.nul ? [{ text: `Null ${e.nul} or higher`, ok: (c) => Boolean(c.attributes.NUL) && attributeRating(c, "NUL") >= e.nul }] : [])];
    if (e.ballsPerMilestones) add(e.id, "Ghost Eyes", { needs, sources: [{ label: "Milestones so far", unit: "Milestones", value: characterMilestones, fn: (m) => Math.floor(m / e.ballsPerMilestones), show: [1, 2, 3, 4, 5].map((x) => x * e.ballsPerMilestones) }], note: `1 ball for every ${e.ballsPerMilestones} Milestones, with no limit.` });
    else add(e.id, "Ghost Eyes", { needs, base: e.balls ?? GHOST_HIGH_BALLS, fixed: true });
  }
  for (const [race, a] of Object.entries(RACE_ABILITY)) out.push({ id: `race:${race}`, folder: "Races", race, name: a.name, needs: [], sources: [],
    info: { kind: "_default", attr: null, pool: "race", name: a.name, text: a.text, tag: `${race} Race` }, none: `No balls. Every ${race} starts with this Ability, so it's never in the draw.` });
  return out;
}

// Random characters, through the game's real lottery: every formula on a card must give the same balls.
export async function check(rounds = 4000) {
  const { lottery } = await import("/js/engine/abilities.js");
  const { dicePoolForRating } = await import("/js/engine/dice.js");
  const specs = allSpecs().filter((s) => !s.none);
  const skills = new Set(); const src = JSON.stringify([SKILL_ABILITIES, REAL_CLASS_ABILITIES]);
  for (const m of src.matchAll(/"skill":"([^"]+)"/g)) skills.add(m[1]);
  for (const m of src.matchAll(/"(?:requiresSkills|skills)":\{([^}]*)\}/g)) for (const k of m[1].matchAll(/"([^"]+)":/g)) skills.add(k[1]);
  const classes = Object.keys(REAL_CLASS_ABILITIES); const rnd = (n) => Math.floor(Math.random() * n);
  const wrong = new Map(); const seen = {}; let compared = 0;
  for (let r = 0; r < rounds; r += 1) {
    const high = r % 2 ? 16 : 9;
    const c = { className: classes[r % classes.length], milestonesSeen: rnd(60), attributes: {}, skills: {}, cybernetics: {}, abilities: [] };
    for (const a of [...ATTRIBUTES, "NUL"]) if (a !== "NUL" || rnd(4)) c.attributes[a] = { visible: rnd(5) > 0, dice: dicePoolForRating(1 + rnd(high)) };
    for (const s of skills) c.skills[s] = rnd(10);
    for (const k of Object.keys(CYBERNETICS)) if (rnd(2)) c.cybernetics[k] = 1;
    const own = r % 4; for (const s of specs) if (rnd(4) < own) c.abilities.push({ id: s.id });
    const real = new Map(lottery(c).map((e) => [e.id, e.balls]));
    const known = new Set(specs.map((s) => s.id));
    for (const id of real.keys()) if (!known.has(id)) wrong.set(id, "in the lottery but has no card");
    for (const s of specs) {
      if (ownsAbility(c, s.id)) continue;
      compared += 1; const mine = ballsOf(s, c); const theirs = real.get(s.id) || 0;
      if (theirs) seen[s.id] = (seen[s.id] || 0) + 1;
      if (mine !== theirs) wrong.set(s.id, `card ${mine}, game ${theirs}`);
    }
  }
  return { cards: specs.length, compared, wrong: [...wrong], neverDrawn: specs.filter((s) => !seen[s.id]).map((s) => s.id) };
}
