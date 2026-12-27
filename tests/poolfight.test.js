// The Cue and the 2 to 16 Balls (Jason, 2026-12-24; engine/poolballs.js, engine/poolfight.js).
import { test } from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { LobbyHost } = await import("../public/js/net/lobby.js");
import { lottery, abilityInfo } from "../public/js/engine/abilities.js";
import { mastered, growRandomDie } from "../public/js/engine/advancement.js";
import { ATTRIBUTES } from "../public/js/engine/config.js";
import { Combat } from "../public/js/engine/combat.js";
import { checkVerdict } from "../public/js/engine/dice.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { withEightAmp } from "../public/js/engine/magic8.js";
import { POOL, badChance, chanceOf, countPoolWait, fameOn, goodChance, lockNetwork, luckOf, luckSpread, poolBallsOut, spreadPool } from "../public/js/engine/poolballs.js";
import { withLuck } from "../public/js/engine/poolfight.js";
import { attributeDice, makeDuelFighter, resolveOpposed, rollingDice } from "../public/js/engine/rules.js";
import { DESIGNS } from "../public/js/ui/ballskins.js";
import * as ICONS from "../public/js/ui/abilityicons.js";

const own = (c, ...ids) => Object.assign(c, { abilities: ids.map((id) => ({ id })) });
const pc = (id = "a", rating = 4, ...ids) => own(makeDuelFighter({ id, name: id.toUpperCase(), team: "pc", rating }), ...ids);
const npc = (id, rating = 4) => makeDuelFighter({ id, name: id.toUpperCase(), team: "npc", rating });
const has = (c, id) => lottery(c).some((e) => e.id === id && e.balls === 1);
function fight(fighters, rng = () => 0.5) {
  const events = [], c = new Combat({ board: createBoard({ cols: 16, rows: 9 }), fighters, rng });
  c.listeners.add((e) => events.push(e));
  fighters.forEach((f, i) => c.place(f.id, { col: 3 + i * 2, row: 4 }));
  c.begin();
  const hit = (by, at, applied, pf = {}) => c.dealDamage(c.unit(by), c.unit(at), { applied, exact: applied, str: 1, crit: 1, phase: 1 }, { results: [applied], raw: applied, pf: { kind: "gun", ...pf }, critical: false, targetPhase: null });
  return { c, events, hit, U: (id) => c.unit(id) };
}
const hp = (u) => u.character.hp.stability + u.character.hp.core;
const KILL = 1e6;

test("when each one goes in the machine: 1 ball, and the Vector Score has to be higher", () => {
  const at = (id, score, change = () => {}) => { const c = Object.assign(pc(), { network: { vectorScore: score } }); change(c); return has(c, id); };
  const dice = (...keys) => (c) => { for (const k of keys) c.attributes[k] = { ...c.attributes[k], dice: [10, 10, 10, 10], visible: true }; };
  const rows = [["pool-3", 129], ["pool-14", 113], ["pool-16", 115],
    ["pool-11", 110], ["pool-2", 122, dice("STR")], ["pool-2", 122, dice("PER")], ["pool-4", 139, dice("CHA")], ["pool-9", 190, dice("NUL")],
    ["pool-5", 104, dice(...ATTRIBUTES)], ["pool-13", 129, dice(...ATTRIBUTES)],
    ["pool-7", 106, (c) => { c.poolSeen = { sessions: true }; }], ["pool-12", 111, (c) => { c.poolSeen = { days: true }; }],
    ["pool-15", 114, (c) => { c.record = { crits: 15 }; }], ["pool-10", 109, (c) => own(c, "pool-3")]];
  for (const [id, over, change] of rows) {
    assert.equal(at(id, over + 1, change), true, `${id} above ${over}`);
    assert.equal(at(id, over, change), false, `${id} at ${over}`);
    if (change) assert.equal(at(id, 200), false, `${id} needs more than the score`);
    assert.ok(DESIGNS[id] && ICONS.abilityIcon(id) && abilityInfo(id).text, id);
  }
  assert.equal(at("pool-13", 200, dice(...ATTRIBUTES.slice(1))), false); // 7 of them
  assert.equal(at("pool-cue", 190), false);
  assert.equal(at("pool-cue", 191), true);
  assert.equal(at("pool-cue", 90, (c) => { c.className = "Chaos Engineer"; }), true);
  assert.equal(at("pool-cue", 89, (c) => { c.className = "Signal Hunter"; }), false);
  assert.equal(at("pool-7", 200, (c) => { c.poolSeen = { sessions: true }; c.sevenSpent = true; }), false);
});

test("the 10 Ball: its owner never waits", () => {
  const c = pc();
  countPoolWait(c, "pool-3"); own(c, "pool-3", "pool-10");
  assert.equal(poolBallsOut(c), false);
  countPoolWait(c, "pool-2");
  assert.equal(c.poolWait, undefined);
});

test("2: the whole damage lands again as its own hit; damage over time and a dead target don't", () => {
  const plain = fight([pc("a"), npc("b", 8)]), two = fight([pc("a", 4, "pool-2"), npc("b", 8)]);
  const t = 8;
  plain.hit("a", "b", t); two.hit("a", "b", t);
  const lost = 20 - hp(plain.U("b"));
  assert.ok(lost > 0);
  assert.equal(20 - hp(two.U("b")), lost * 2);
  assert.equal(two.events.filter((e) => e.type === "damage").length, 2);
  const gone = fight([pc("a", 4, "pool-2"), npc("b")]);
  gone.hit("a", "b", KILL);
  assert.equal(gone.events.filter((e) => e.type === "damage").length, 1);
});

test("5: a d12 on checks, never on damage dice", () => {
  const c = pc("a", 4, "pool-5");
  assert.deepEqual(rollingDice(c, "DEX"), [...attributeDice(c, "DEX"), 12]);
  assert.equal(attributeDice(c, "STR").includes(12), false);
});

test("9: bodies fly at random other enemies, and chain; a Rating is worth 100", () => {
  const f = fight([pc("a", 4, "pool-9"), npc("b"), npc("d"), npc("e"), pc("g")]);
  f.hit("a", "b", KILL);
  for (let i = 0; i < 40; i += 1) f.c.advance(0.02);
  assert.equal(f.events.filter((e) => e.type === "flung").length, 2); // b into one, that one into the last; nobody left for the last
  assert.ok(["b", "d", "e"].every((id) => f.U(id).defeated));
  assert.equal(f.U("g").defeated, false);
  assert.equal(f.c.state.status === "running" && !f.c.state.victory, false);
  const other = fight([pc("a"), npc("b"), npc("d"), pc("g", 4, "pool-9")]);
  other.hit("a", "b", KILL); other.c.advance(0.02);
  assert.equal(other.events.some((e) => e.type === "flung"), false); // only its owner's
});

test("7: every PC down starts the fight over, once", () => {
  const f = fight([pc("a", 4, "pool-7"), pc("g"), npc("b")]);
  const start = { ...f.c.hexOf(f.U("a")) };
  f.hit("b", "a", KILL);
  assert.equal(f.events.some((e) => e.type === "seven-ball"), false);
  f.hit("b", "g", KILL);
  assert.deepEqual(f.c.state.deathChoices, []); // the GM isn't asked
  f.c.advance(0.02);
  assert.ok(f.events.some((e) => e.type === "seven-ball"));
  assert.deepEqual(f.U("a").character.abilities, []);
  assert.equal(f.U("a").character.sevenSpent, true);
  assert.deepEqual([hp(f.U("a")), hp(f.U("g")), f.U("a").defeated], [20, 20, false]);
  assert.equal(f.c.state.victory, null);
  assert.deepEqual(f.c.hexOf(f.U("a")), start);
  assert.equal(f.c.begin(), true);
  f.hit("b", "a", KILL); f.hit("b", "g", KILL); f.c.advance(0.02);
  assert.equal(f.events.filter((e) => e.type === "seven-ball").length, 1);
});

test("4: the maximum bonus from Showstopper, only for someone who has Showstopper", () => {
  const show = (...ids) => {
    const { c, U } = fight([pc("a", 4, ...ids), npc("b")]);
    return c.attackDamage(U("a").character, { attackerId: "a", targetId: "b", attack: { exertion: 0 }, targetPhase: "decision", outcome: { critical: false }, profile: { kind: "gun", damageAttr: "PER" } }, 10).show;
  };
  assert.equal(show("pool-4", "showstopper"), 1.5);
  assert.ok(!(show("pool-4") > 1));
  // They can still be offered Showstopper while they own the ball.
  const c = pc("a", 4, "pool-4");
  c.attributes.CHA = { ...c.attributes.CHA, dice: [10, 10, 10, 10], visible: true };
  c.skills = { ...c.skills, Performance: 10, Persuade: 10, Persuasion: 10 };
  assert.ok(lottery(c).some((e) => e.id === "showstopper"));
});

test("4: its owner chooses each NPC's first action only", () => {
  const f = fight([pc("a", 4, "pool-4"), npc("b")]);
  let first = null, second = null;
  for (let i = 0; i < 4000 && !second; i += 1) {
    const p = f.c.state.pending;
    if (p?.type === "decision") {
      if (p.unitId === "b") { if (first) second = p; else first = p; } else assert.equal(p.puppet, undefined);
      const at = f.c.hexOf(f.U(p.unitId));
      f.c.choose(p.unitId, { id: "move", dest: hexCenter(f.c.board, { col: at.col, row: at.row === 4 ? 5 : 4 }) });
    }
    f.c.advance(0.05);
  }
  assert.equal(first?.puppet, "a");
  assert.ok(second, "they got a second turn");
  assert.equal(second.puppet, undefined);
});

test("11, 15, 16: what the party's balls give", () => {
  const now = 1e12, a = pc("a", 4, "pool-11", "pool-14", "pool-16"), g = pc("g"), dead = Object.assign(pc("x"), { deceased: true });
  const all = { a, g, dead };
  assert.equal(spreadPool(all, { fameUntil: now + 5000 }, { sessions: 7, days: 12 }, now), true);
  assert.deepEqual(g.poolParty, { amp: true, mastery: true, lucky: true, fame: now + 5000 });
  assert.deepEqual(g.poolSeen, { sessions: true, days: true });
  assert.equal(dead.poolParty ?? null, null);
  assert.equal(spreadPool(all, { fameUntil: now + 5000 }, { sessions: 7, days: 12 }, now), false);
  assert.equal(mastered(g, "STR"), true);
  assert.equal(withEightAmp(g, { amp: 2 }).amp, 2.2);
  assert.deepEqual([fameOn(g, now), fameOn(g, now + 5000)], [true, false]);
  a.deceased = true;
  spreadPool(all, {}, { sessions: 0, days: 0 }, now);
  assert.deepEqual(g.poolParty, { mastery: true }); // Mastery! stays, the rest ends
});

test("15: a success is a Critical Success, a failure is still a failure", () => {
  assert.equal(checkVerdict(12, 12, true).critical, "success");
  assert.notEqual(checkVerdict(11, 12, true).critical, "success");
  const side = (total, fame) => ({ total, fame, isPC: true, attributeRating: 4, skillLevel: 0, dice: [], cha: 4 });
  assert.equal(resolveOpposed(side(10, true), side(9)).critical, true);
  assert.equal(resolveOpposed(side(9), side(10, true)).criticalFailure, true);
  assert.notEqual(resolveOpposed(side(9, true), side(10)).critical, true);
});

test("Cue: every Network setting stays at 0, the Vector Score doesn't", () => {
  const c = Object.assign(pc("a", 4, "pool-cue"), { network: { vectorScore: 195, elimination: 40, ratings: { finance: 30, reputation: 5 } } });
  assert.equal(lockNetwork(c), true);
  assert.deepEqual(c.network, { vectorScore: 195, elimination: 0, ratings: { finance: 0, reputation: 0 } });
  assert.equal(lockNetwork(c), false);
});

test("12: a random die grows a size; a d10 only with Mastery!", () => {
  const c = pc();
  for (const k of ATTRIBUTES) c.attributes[k] = { dice: [10], visible: true };
  assert.equal(growRandomDie(c, () => 0), null);
  c.attributes.DEX.dice = [6, 6];
  assert.deepEqual(growRandomDie(c, () => 0), { key: "DEX", from: 6, to: 8 });
  assert.deepEqual(c.attributes.DEX.dice, [8, 6]);
  c.attributes.DEX.dice = [10]; c.poolParty = { mastery: true };
  assert.equal(growRandomDie(c, () => 0).to, 12);
});

test("13 and 14: the chances, and what they do to a total", () => {
  assert.deepEqual([13, 12, 6, 14, 20].map((t) => Math.round(goodChance(t) * 100)), [19, 24, 54, 0, 0]);
  assert.equal(goodChance(-9), 1);
  assert.deepEqual([14, 15, 30].map(badChance), [0, 0.13, 0.13]);
  let n = 0, m = 0;
  for (let i = 0; i < 20000; i += 1) { if (luckOf(20, `k${i}`, { bad: true })) n += 1; if (luckOf(6, `k${i}`, { good: true })) m += 1; }
  assert.ok(Math.abs(n / 20000 - 0.13) < 0.01, String(n));
  assert.ok(Math.abs(m / 20000 - 0.54) < 0.015, String(m));
  assert.equal(chanceOf("x"), chanceOf("x"));
  const spread = luckSpread([[6, 0.5], [20, 0.5]], { good: true });
  assert.ok(Math.abs(spread.reduce((s, [, p]) => s + p, 0) - 1) < 1e-9);
  assert.ok(spread.some(([t, p]) => t === 20 && Math.abs(p - 0.27) < 1e-9));
});

test("13 touches enemy NPCs, 14 the party's own, and nobody without the balls", () => {
  const touched = (fighters, id, total) => {
    const f = fight(fighters), out = new Set();
    for (let i = 0; i < 300; i += 1) { f.c.state.luck = i; out.add(withLuck(f.c, f.U(id), { total, kept: [total], discarded: [], modifier: 0 }, "attack").total); }
    return [...out].sort((x, y) => x - y);
  };
  const thirteen = () => [pc("a", 4, "pool-13"), pc("g"), npc("b")], fourteen = () => [pc("a", 4, "pool-14"), pc("g"), npc("b")];
  assert.deepEqual(touched(thirteen(), "b", 20), [7, 20]);
  assert.deepEqual(touched(thirteen(), "b", 14), [14]);
  assert.deepEqual(touched(thirteen(), "g", 20), [20]);
  assert.deepEqual(touched(fourteen(), "a", 8), [8, 22]);
  assert.deepEqual(touched(fourteen(), "b", 8), [8]);
  assert.deepEqual(touched([pc("a"), pc("g"), npc("b")], "b", 20), [20]);
});

test("the room: Fame once a session, and the 12 Ball's die every 12 in-game hours", () => {
  const h = Object.create(LobbyHost.prototype), sent = [], a = pc("a", 4, "pool-15", "pool-12"), g = pc("g");
  a.record = {}; g.record = {};
  let clock = 0;
  Object.defineProperty(h, "clockNow", { get: () => clock }); Object.defineProperty(h, "clock", { value: { sessions: [] } });
  for (const [k, value] of Object.entries({ code: "TEST", characters: { a, g }, bmRoom: { session: 3 }, save() {}, broadcast() {}, onChange() {}, toInbox() {}, nameOf: (id) => id, targets: () => ["a", "g"], send: (m, to) => sent.push([to, m]) })) Object.defineProperty(h, k, { value, writable: true, configurable: true });
  h.startFame("g"); assert.equal(sent.length, 0); // not theirs
  h.startFame("a", 1e12);
  assert.equal(g.poolParty.fame, 1e12 + POOL.fameMs);
  assert.equal(sent.length, 2);
  h.startFame("a", 1e12 + 1); assert.equal(sent.at(-1)[1].type, "shop-error");
  sent.length = 0;
  const sum = () => [a, g].reduce((s, c) => s + Object.values(c.attributes).flatMap((x) => x.dice).reduce((x, y) => x + y, 0), 0), was = sum();
  clock = POOL.growMs - 1; h.poolTick(); assert.equal(sum(), was);
  clock = POOL.growMs + 5; h.poolTick(); h.poolTick(); assert.equal(sum(), was + 2);
  clock = POOL.growMs * 4; h.poolTick(); assert.equal(sum(), was + 4, "a skip gives 1 die, however long");
  h.poolTick(); assert.equal(sum(), was + 4);
  clock = POOL.growMs * 5; h.poolTick(); assert.equal(sum(), was + 6); // back to every 12 hours
  assert.ok(sent.every(([, m]) => m.name === "The Twelfth Hour"));
});
