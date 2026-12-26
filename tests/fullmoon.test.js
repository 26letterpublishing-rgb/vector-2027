// Full Moon (Jason, 2026-12-25; engine/moon.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { FULL_MOON, MOON, moonAmp, moonAt, moonName, moonNow, moonTick } from "../public/js/engine/moon.js";
import { withEightAmp } from "../public/js/engine/magic8.js";
import { abilitySection, lottery } from "../public/js/engine/abilities.js";
import { tokenPool } from "../public/js/engine/tokenpool.js";
import { passTime, newClock, clockMs } from "../public/js/engine/playclock.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const HOUR = 3600000;
const hero = (id = "a", team = "pc") => makeDuelFighter({ id, name: id.toUpperCase(), team, rating: 6 });
const owner = () => { const c = hero(); c.abilities = [{ id: FULL_MOON }]; return c; };

test("needs CHA 10, Self-Control, Awareness, and Animal Ken 3, and a Vector Score of 100; 1 ball", () => {
  const make = ({ cha = 10, skill = 3, score = 100 } = {}) => {
    const c = hero(); c.attributes.CHA = { ...c.attributes.CHA, visible: true, dice: dicePoolForRating(cha) };
    c.skills = { ...c.skills, "Self-Control": 3, Awareness: 3, "Animal Ken": skill }; c.network = { vectorScore: score }; return c;
  };
  const balls = (o) => lottery(make(o)).find((e) => e.id === FULL_MOON)?.balls;
  assert.equal(balls(), 1);
  assert.equal(balls({ cha: 9 }), undefined);
  assert.equal(balls({ skill: 2 }), undefined);
  assert.equal(balls({ score: 99 }), undefined);
  assert.equal(abilitySection(FULL_MOON), "Offense");
  assert.ok(tokenPool(hero()).some((e) => e.id === FULL_MOON), "the Golden Token can offer it");
});

test("one cycle every 2 in-game days: ×1 at the new moon, ×1.5 at the half, ×2 at the full", () => {
  const c = owner(), at = (h) => { moonTick([c], h * HOUR); return [moonName(c.moon), moonAmp(c)]; };
  assert.deepEqual(at(0), ["New moon", 1]);
  assert.deepEqual(at(12), ["First quarter", 1.5]);
  assert.deepEqual(at(24), ["Full moon", 2]);
  assert.deepEqual(at(36), ["Last quarter", 1.5]);
  assert.deepEqual(at(48), ["New moon", 1]);
  assert.deepEqual(at(72), ["Full moon", 2]);
  assert.equal(moonNow(c), "Full moon: Amp ×2");
  for (let h = 0; h < 48; h += 0.1) { const m = moonAt(h * HOUR); assert.ok(m >= 0 && m < 1); }
});

test("rests and skipped time move it; it only changes now and then, and only for its owner", () => {
  const c = owner(), other = hero("b"), clock = newClock();
  assert.equal(moonTick([c, other], clockMs(clock)), true);
  assert.equal(moonTick([c, other], 60000), false, "nothing to send every second");
  passTime(clock, 8 * HOUR);
  assert.equal(moonTick([c, other], clockMs(clock)), true);
  assert.ok(moonAmp(c) > 1.2 && other.moon === undefined && moonAmp(other) === 1);
  c.abilities = [];
  assert.equal(moonTick([c], 0), true);
  assert.equal(c.moon, undefined);
});

test("it multiplies with other Amps and says its name", () => {
  const c = owner(); c.moon = 0.5;
  assert.deepEqual(withEightAmp(c, { amp: 1.5, ampName: "Arsenal" }), { amp: 3, ampName: "Arsenal · Full Moon" });
  c.moon = 0;
  assert.deepEqual(withEightAmp(c, {}), {});
});

test("a hit at the full moon does twice the damage", () => {
  const punch = (moon) => {
    const a = owner(), b = hero("b", "npc"); a.moon = moon;
    const c = new Combat({ board: createBoard({ cols: 12, rows: 9 }), fighters: [a, b], rng: () => 0.5 });
    c.place("a", { col: 4, row: 4 }); c.place("b", { col: 5, row: 4 }); c.begin();
    const U = { a: c.unit("a"), b: c.unit("b") }, from = "a", to = "b", critical = false, pf = {}; let hit = null;
    c.on((e) => { if (e.type === "damage" && e.targetId === "b") hit = e; });
    const p = { type: "resolution", attackerId: from, targetId: to, attack: { exertion: 0, check: { total: 20 } }, defense: { check: { total: 1 } }, targetPhase: "decision", outcome: { winner: "attacker", critical }, profile: { kind: "punch", damageAttr: "STR", damageDice: [6], skill: "Melee", ...pf } };
    c.state.pending = p; c.landDamage(U.a, U.b, p, p.profile, [400]);
    return hit;
  };
  const full = punch(0.5), none = punch(0);
  assert.ok(full && none, "both landed");
  assert.equal(full.damage?.amp ?? 2, 2);
  assert.ok(Math.abs(full.amount - 2 * none.amount) <= 1, `${full.amount} and ${none.amount}`);
});
