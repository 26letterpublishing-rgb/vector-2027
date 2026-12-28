// Examine Balls: every ball is listed once, and its requirements are the ones the lottery really uses.
import { test } from "node:test";
import { codeWatcher } from "../public/js/ui/secretexplore.js";
import assert from "node:assert/strict";
import { ballNeeds, ballSections, firstBalls, mostBalls, mostText, needsLines } from "../public/js/engine/ballneeds.js";
import { CLASS_ABILITIES, SKILL_ABILITIES, UNIVERSAL, lottery } from "../public/js/engine/abilities.js";
import { GHOST_EYES } from "../public/js/engine/classabilities.js";
import { ATTRIBUTES, EVERY_SKILL } from "../public/js/engine/config.js";
import { SECRETS } from "../public/js/engine/secretballs.js";

const all = ballSections().flatMap(([, ids]) => ids);
// A Rating is found by trying dice until the engine agrees.
import { attributeRating } from "../public/js/engine/rules.js";
const pools = []; for (const a of [0, 4, 6, 8, 10, 12]) for (const b of [0, 4, 6, 8, 10, 12]) for (const c of [0, 4, 6, 8, 10, 12]) for (const d of [0, 4, 6, 8, 10, 12]) { const p = [a, b, c, d].filter(Boolean); if (p.length) pools.push(p); }
const byRating = {}; for (const p of pools) { const r = attributeRating({ attributes: { STR: { dice: p, visible: true } } }, "STR"); byRating[r] ||= p; }
const rate = (c, k, r) => { const best = Object.keys(byRating).map(Number).filter((x) => x >= r).sort((a, b) => a - b)[0]; assert.ok(best, `no dice for ${r}`); c.attributes[k] = { dice: byRating[best], visible: true }; };
const blank = () => ({ race: "Human", testPools: false, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, { dice: [], visible: false }])), skills: {}, abilities: [], network: { vectorScore: 0 }, cybernetics: {}, milestonesSeen: 0 });
// What the notes ask for.
const NOTES = [
  [/^Dice Explosions! for (\d)/, (c, n) => ATTRIBUTES.slice(0, n).forEach((a) => c.abilities.push({ id: `explode:${a}` }))],
  [/^(\d+) Milestones completed/, (c, n) => { c.milestonesSeen = n; }], [/^(\d+) XP earned/, (c, n) => { c.xp = n; }],
  [/add up to (\d+)/, (c, n) => ATTRIBUTES.forEach((a) => rate(c, a, Math.ceil(n / 8)))], [/^a Signal Hunter or/, (c) => { c.className = "Signal Hunter"; }],
  [/^8 Attributes at (\d+)/, (c, n) => ATTRIBUTES.forEach((a) => rate(c, a, n))], [/sessions played/, (c) => { c.poolSeen = { sessions: true }; }],
  [/in-game days/, (c) => { c.poolSeen = { days: true }; }], [/^Owns another pool ball/, (c) => c.abilities.push({ id: "pool-3" })], [/^(\d+) Critical/, (c, n) => { c.record = { crits: n }; }],
];
const CLASS_LIST = (cls, skip) => CLASS_ABILITIES[cls].map((e) => e.id).filter((x) => !skip.includes(x));
function give(c, need, id) {
  if (Array.isArray(need)) return need.forEach((n) => give(c, n, id));
  if (need.unlocked) { if (!c.attributes[need.attr].visible) rate(c, need.attr, 1); return; }
  if (need.attr) return rate(c, need.attr, need.min);
  if (need.skill) { c.skills[need.skill] = need.min; return; }
  if (need.score) { c.network.vectorScore = need.score + (need.over ? 1 : 0); return; }
  if (need.own) { c.abilities.push({ id: need.own }); return; }
  if (need.owned) { const have = c.abilities.map((a) => a.id); for (const x of CLASS_LIST(need.cls, [id, ...have]).slice(0, need.owned - have.filter((h) => CLASS_ABILITIES[need.cls].some((e) => e.id === h)).length)) c.abilities.push({ id: x }); return; }
  if (need.cls) { c.className = need.cls; return; }
  if (need.cyber) { c.cybernetics[need.cyber[0]] = 1; return; }
  const [re, fn] = NOTES.find(([r]) => r.test(need.note)); fn(c, Number(re.exec(need.note)[1]));
}
const inPool = (c, id) => lottery(c).some((e) => e.id === id);

test("the code: whole, in order, and an extra Up first doesn't break it", () => {
  const keys = ["ArrowUp", "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "B", "a"];
  const typed = codeWatcher();
  assert.deepEqual(keys.map(typed).indexOf(true), 10);
  for (const id of SECRETS) { assert.ok(needsLines(id).length >= 3); assert.equal(firstBalls(id), 1); }
});

test("every ball is listed once, but never the secret ones", () => {
  const every = [...Object.keys(SKILL_ABILITIES).filter((id) => !SECRETS.includes(id)), ...Object.keys(UNIVERSAL).flatMap((k) => [...ATTRIBUTES, "NUL"].map((a) => `${k}:${a}`)), ...Object.values(CLASS_ABILITIES).flat().map((e) => e.id), ...GHOST_EYES.map((e) => e.id)];
  assert.deepEqual([...all].sort(), [...every].sort());
  for (const id of all) assert.ok(needsLines(id).every((l) => l && !/undefined|NaN/.test(l)), id);
});

test("meeting the requirements puts the ball in the pool, whichever way is taken", () => {
  for (const id of all) {
    const needs = ballNeeds(id), ways = Math.max(1, ...needs.map((n) => n.any?.length || 1));
    for (let w = 0; w < ways; w += 1) {
      const c = blank(); for (const n of needs) give(c, n.any ? n.any[Math.min(w, n.any.length - 1)] : n, id);
      assert.ok(inPool(c, id), `${id}: ${needsLines(id).join(", ")} (way ${w + 1})`);
      if (w === 0 && !/^Vector Score/.test(needsLines(id)[0])) assert.equal(firstBalls(id), lottery(c).find((e) => e.id === id).balls, `${id}: its first balls`);
    }
  }
});


test("the most balls it can have, and the order: common first", () => {
  for (const id of all) {
    const c = blank(); for (const n of ballNeeds(id)) give(c, n.any ? n.any[0] : n, id);
    for (const a of [...ATTRIBUTES, "NUL"]) rate(c, a, 20);
    for (const s of EVERY_SKILL) c.skills[s] = 14;
    c.network.vectorScore = 200; if (id !== "revered-advancement") c.xp = 0; else c.xp = 500;
    if (id.startsWith("ge:")) c.className = "Ghostwalker";
    if (id === "ce:chaotic-nature") c.milestonesSeen = 6; // its peak
    assert.equal(mostBalls(id), lottery(c).find((e) => e.id === id)?.balls, id);
  }
  assert.equal(mostText("ge:overwrite"), "1 every 12 Milestones"); assert.equal(mostText("ban-hammer"), "up to 12, plus passes");
  const most = all.map(mostBalls); assert.deepEqual(most, [...most].sort((a, b) => b - a));
});

test("without any one of them, it isn't", () => {
  for (const id of all) {
    const needs = ballNeeds(id);
    needs.forEach((skip, i) => {
      // (Willpower 4 means it's unlocked too, so some other way in has to show the difference.)
      const ways = Math.max(1, ...needs.map((n) => n.any?.length || 1));
      const still = Array.from({ length: ways }, (_, w) => { const c = blank(); needs.forEach((n, k) => { if (k !== i) give(c, n.any ? n.any[Math.min(w, n.any.length - 1)] : n, id); }); return inPool(c, id); });
      assert.ok(still.some((x) => !x), `${id} doesn't need: ${needsLines(id)[i]}`);
    });
  }
});
