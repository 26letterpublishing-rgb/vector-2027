// What each Ability's ball needs before it can be in someone's pool, as data (ballNeeds) and as words (needsLines): Examine
// Balls in Explore Features (Jason, 2026-12-26). Read from the same data the lottery uses; an Ability whose `needs` is a
// function has its line in NEEDS. tests/ballneeds.test.js builds a character from every list and checks it with the lottery.
//   { attr, min } · { skill, min } · { score } (at least) or { score, over: true } · { own: id } · { any: [need, or a list] }
//   { cls } · { owned, cls } Abilities of that Class · { cyber: [ids] } any of them · { note } anything else
import { ATTRIBUTES, ATTRIBUTE_NAMES } from "./config.js";
import { CLASS_ABILITIES, ONE_NEEDS, REVERED_BALLS, SKILL_ABILITIES, UNIVERSAL, SCORE_ABILITIES, VECTOR_AFTER, WELL_ROUNDED, abilityId, abilityInfo, ghostBalls, heritageBalls } from "./abilities.js";
import { CLASS_BONUS, GHOST_EYES } from "./classabilities.js";
import { CYBERNETICS } from "./cybernetics.js";
import { BASE, BASE_BALL } from "./baseball.js";
import { BOWLING, BOWLING_BALL } from "./bowlingball.js";
import { EARTH, EARTH_RULES } from "./earth.js";
import { ECLIPSE, SOLAR_ECLIPSE } from "./eclipse.js";
import { EYE, EYE_BALL } from "./eyeball.js";
import { GOLDEN_TOKEN, TOKEN_RULES } from "./goldentoken.js";
import { EIGHT, MAGIC_8 } from "./magic8.js";
import { MARBLE, MARBLE_RULES } from "./marble.js";
import { FULL_MOON, MOON } from "./moon.js";
import { PLANETS, PLANET_NEEDS } from "./planets.js";
import { POOL, isPoolBall } from "./poolballs.js";
import { SIX, SIX_BALL } from "./sixball.js";
import { SOCCER, SOCCER_BALL } from "./soccerball.js";
import { LOGO_BALL, SECRET, SECRETS, TELEPATHY } from "./secretballs.js";
import { GUN_RULES } from "./config.js";

const at = (attr, min) => ({ attr, min }), skill = (name, min) => ({ skill: name, min }), own = (id) => ({ own: id }), any = (...list) => ({ any: list });
const score = (n) => ({ score: n }), over = (n) => ({ score: n, over: true }), note = (text) => ({ note: text }), seen = (attr) => ({ attr, min: 1, unlocked: true });
const NEEDS = {
  shrapnel: [own("explode:DEX")], shatterpoint: [own("fusion:DEX")],
  "brutal-fusion": [any(own("fusion:STR"), own("fusion:PER"))], "brutal-explosions": [any(own("explode:STR"), own("explode:PER"))],
  "adrenaline-2": [own("adrenaline")], "anticipation-2": [own("anticipation")], counterattack: [own("guard-up")],
  energy: [seen("WIL")], "energy-2": [own("energy"), seen("WIL")], tanky: [skill("Resilience", 2), seen("HTH")],
  "steady-aim": [at("PER", GUN_RULES.aimUnlockPER)], "deep-breath": [at("PER", GUN_RULES.aimUnlockPER), seen("WIL")],
  "the-one": [note(`Dice Explosions! for ${ONE_NEEDS.explode} Attributes`), over(ONE_NEEDS.score)],
  vector: [note(`${VECTOR_AFTER} Milestones completed`)],
  "revered-advancement": [note(`${REVERED_BALLS.at(-1)[0]} XP earned in total`)],
  "well-rounded": [note(`All 8 Attribute Ratings add up to ${WELL_ROUNDED.balls.at(-1)[0]}`)],
  [GOLDEN_TOKEN]: [at("CHA", TOKEN_RULES.cha), score(TOKEN_RULES.score)],
  [FULL_MOON]: [at("CHA", MOON.cha), ...MOON.skills.map((s) => skill(s, MOON.skill)), score(MOON.score)],
  [EARTH]: [at("HTH", EARTH_RULES.hth), ...EARTH_RULES.skills.map((s) => skill(s, EARTH_RULES.skill)), score(EARTH_RULES.score)],
  [BOWLING_BALL]: [own("momentum"), at("STR", BOWLING.str), at("HTH", BOWLING.hth), score(BOWLING.score)],
  [SOCCER_BALL]: [at("DEX", SOCCER.dex), ...SOCCER.skills.map((s) => skill(s, SOCCER.skill)), score(SOCCER.score)],
  [MARBLE]: [skill("Athletics", MARBLE_RULES.athletics), score(MARBLE_RULES.score)],
  [BASE_BALL]: [at("STR", BASE.str), score(BASE.score)],
  // (Only shown in Examine Balls once the code is entered.)
  ...Object.fromEntries([[TELEPATHY, "Any Race but Human"], [LOGO_BALL, "Human"]].map(([id, who]) => [id, [note(who), score(SECRET.score), note(`${SECRET.chance * 100}% chance each Milestone`)]])),
  [EYE_BALL]: [own("quick-aim-5"), score(EYE.score)],
  [SOLAR_ECLIPSE]: [at("NUL", ECLIPSE.nul), score(ECLIPSE.score)],
  [MAGIC_8]: [at("NUL", EIGHT.nul), over(EIGHT.score)],
  [SIX_BALL]: [at("NUL", SIX.rating), at("PER", SIX.rating), over(SIX.score)],
  "pool-cue": [any(over(190), [note("a Signal Hunter or Chaos Engineer"), score(90)])],
  "pool-2": [any(at("STR", 16), at("PER", 16)), over(122)],
  "pool-3": [over(129)], "pool-4": [at("CHA", 16), over(139)],
  "pool-5": [note("8 Attributes at 6 or more"), over(104)],
  "pool-7": [note(`${POOL.sessions} sessions played`), over(106)],
  "pool-9": [at("NUL", 10), over(190)],
  "pool-10": [note("Owns another pool ball"), over(109)],
  "pool-11": [over(110)], "pool-12": [note(`${POOL.days} in-game days played`), over(111)],
  "pool-13": [note("8 Attributes at 14 or more"), over(129)],
  "pool-14": [over(113)], "pool-15": [note(`${POOL.crits} Critical Successes rolled`), over(114)], "pool-16": [over(115)],
};
for (const [id, p] of Object.entries(PLANETS)) NEEDS[id] = [at(p.attr, PLANET_NEEDS.rating), ...p.skills.map((s) => skill(s, PLANET_NEEDS.skill)), score(PLANET_NEEDS.score)];
for (const [prefix, last] of [["quick-aim", 5], ["killing-edge", 5]]) for (let i = 2; i <= last; i += 1) NEEDS[`${prefix}-${i}`] = [own(`${prefix}-${i - 1}`)];

const lowest = (balls) => Math.min(...Object.keys(balls).map(Number));
const sourceNeed = (s) => (s.skill ? skill(s.skill, lowest(s.balls)) : at(s.rating, lowest(s.balls)));
// Is this already said by one of the others?
const covers = (list, n) => list.some((x) => (n.skill ? x.skill === n.skill : n.attr ? x.attr === n.attr : false) && x.min >= n.min);
const CLASS_OF = Object.fromEntries(Object.entries(CLASS_ABILITIES).flatMap(([cls, list]) => list.map((e) => [e.id, [cls, e]])));
const GHOST = Object.fromEntries(GHOST_EYES.map((e) => [e.id, e]));

export function ballNeeds(id) {
  const [kind, attr] = String(id).split(":");
  if (UNIVERSAL[kind]) return [at(attr, lowest(UNIVERSAL[kind].balls))];
  const s = SKILL_ABILITIES[id];
  if (s) {
    const list = [...(NEEDS[id] || []), ...Object.entries(s.requires).map(([a, r]) => at(a, r)), ...Object.entries(s.requiresSkills || {}).map(([k, r]) => skill(k, r))];
    const ways = s.sources ? s.sources.map(sourceNeed) : s.balls ? [sourceNeed(s)] : [];
    if (ways.length && !ways.some((w) => covers(list, w))) list.unshift(ways.length === 1 ? ways[0] : any(...ways));
    return list;
  }
  if (GHOST[id]) {
    const e = GHOST[id];
    return [{ cyber: ["ghost-eye"] }, ...(e.className ? [{ cls: e.className }] : []), ...(e.nul ? [at("NUL", e.nul)] : []), ...(e.ballsPerMilestones ? [note(`${e.ballsPerMilestones} Milestones completed`)] : [])];
  }
  const [cls, e] = CLASS_OF[id] || [];
  if (!e) return [];
  const rated = Object.entries(e.rating || {}).map(([a, r]) => (r > 1 ? at(a, r) : seen(a)));
  return [{ cls }, ...[].concat(e.needs || []).map(own), ...(e.orScore ? [any(...rated, score(e.orScore))] : rated),
    ...Object.entries(e.skills || {}).map(([k, r]) => skill(k, r)), ...(e.ownClass ? [{ owned: e.ownClass, cls }] : []), ...(e.cyber ? [{ cyber: e.cyber }] : []), ...(e.milestoneBalls ? [note(`${e.milestoneBalls.from} Milestones completed`)] : [])];
}

// How many balls it has when its needs are just met (the first way in, nothing more).
export function firstBalls(id) {
  const levels = {}; const read = (n) => { if (Array.isArray(n)) n.forEach(read); else if (n.any) read(n.any[0]); else if (n.skill || n.attr) levels[n.skill || n.attr] = Math.max(levels[n.skill || n.attr] || 0, n.min); };
  ballNeeds(id).forEach(read);
  const at = (table, level = 0) => { let n = 0; for (const [k, b] of Object.entries(table)) if (level >= Number(k)) n = b; return n; };
  const s = SKILL_ABILITIES[id], e = CLASS_OF[id]?.[1];
  if (SECRETS.includes(id)) return 1;
  if (id === "revered-advancement") return REVERED_BALLS.at(-1)[1];
  if (id === "well-rounded") return WELL_ROUNDED.balls.at(-1)[1];
  if (s?.sources || s?.balls) return (s.sources || [s]).reduce((n, x) => n + at(x.balls, levels[x.skill || x.rating]), 0);
  if (s) return id === "vector" ? 1 : s.ballsFor({});
  if (GHOST[id]) return ghostBalls(GHOST[id], { className: GHOST[id].className, milestonesSeen: GHOST[id].ballsPerMilestones }) || 1;
  if (e?.milestoneBalls) return 1;
  if (e) return e.from ? [].concat(e.from).reduce((n, f) => { const steps = (levels[f.skill || f.rating] || 0) - f.start; return n + (steps < 0 ? 0 : 2 ** Math.min(4, steps)); }, e.noBonus ? 0 : CLASS_BONUS) : heritageBalls({ ...e, pool: "class" });
  return 1;
}

// The most balls it can ever have: every source at its top, and the Vector Score's extra ones. (Left out, having no top:
// Ban Hammer's extra ball per Ability passed on three times, and Overwrite's one more every 12 Milestones.)
const top = (table) => Math.max(...Object.values(table));
export function mostBalls(id) {
  const kind = String(id).split(":")[0], s = SKILL_ABILITIES[id], g = GHOST[id], e = CLASS_OF[id]?.[1], extra = SCORE_ABILITIES[id] || 0;
  if (UNIVERSAL[kind]) return top(UNIVERSAL[kind].balls);
  if (id === "revered-advancement") return REVERED_BALLS[0][1];
  if (id === "well-rounded") return WELL_ROUNDED.balls[0][1];
  if (s?.sources || s?.balls) return extra + (s.sources || [s]).reduce((n, x) => n + top(x.balls), 0);
  if (g) return extra + (g.ballsByNul ? top(g.ballsByNul) : g.ballsPerMilestones ? 1 : Math.max(g.ownBalls || 0, ghostBalls(g)));
  if (e?.milestoneBalls) return extra + e.milestoneBalls.top;
  if (e?.from) return extra + [].concat(e.from).reduce((n) => n + 16, e.noBonus ? 0 : CLASS_BONUS);
  return extra + firstBalls(id);
}

export const mostText = (id) => (GHOST[id]?.ballsPerMilestones ? `1 every ${GHOST[id].ballsPerMilestones} Milestones` : `up to ${mostBalls(id)}${id === "ban-hammer" ? ", plus passes" : ""}`);

const said = (n) => (Array.isArray(n) ? n.map(said).join(" with ")
  : n.any ? n.any.map(said).join(n.any.some(Array.isArray) ? ", or " : " or ") : n.unlocked ? `${ATTRIBUTE_NAMES[n.attr]} unlocked` : n.attr ? `${n.attr === "NUL" ? "Null" : n.attr} ${n.min}`
  : n.skill ? `${n.skill} ${n.min}` : n.own ? abilityInfo(n.own).name : n.owned ? `${n.owned} ${n.cls} Abilities` : n.cls ? `${n.cls} Class`
  : n.cyber ? n.cyber.map((c) => CYBERNETICS[c].name).join(" or ") : n.score ? `Vector Score ${n.over ? `above ${n.score}` : `${n.score}+`}` : n.note);
export const needsLines = (id) => { const list = ballNeeds(id).map(said); return list.length ? list : ["Every character"]; };

// Every ball there is, the most common first (Jason, 2026-12-26: "Base these ratings by the maximum possible balls"), in
// sections: [title, ids, note]. rare(id): the ones with a living ball; they come last among equals*.
const BANDS = [[21, "Over 20 balls"], [20, "20 balls"], [13, "16 balls"], [9, "9 to 12 balls"], [5, "5 to 8 balls"], [2, "2 to 4 balls"], [1, "1 ball"]];
export function ballSections(rare = () => false) {
  const all = [...Object.keys(SKILL_ABILITIES).filter((id) => !SECRETS.includes(id)), ...Object.keys(UNIVERSAL).flatMap((kind) => [...ATTRIBUTES, "NUL"].map((a) => abilityId(kind, a))), ...Object.values(CLASS_ABILITIES).flat().map((e) => e.id), ...GHOST_EYES.map((e) => e.id)]
    .map((id) => ({ id, most: mostBalls(id), rare: Number(Boolean(rare(id))) })).sort((a, b) => b.most - a.most || a.rare - b.rare);
  return BANDS.map(([from, title], k) => [title, all.filter((b) => b.most >= from && (k === 0 || b.most < BANDS[k - 1][0])).map((b) => b.id), from === 1 ? `After choosing a pool ball, no other pool ball comes up for ${POOL.wait} Milestones.` : ""]);
}
