// The One and the Magic 8 Ball (Jason, 2026-12-24).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EIGHT, EIGHT_AWARDS, cleanEightRoom, eightActive, revCost, revGain, spreadEight, withEightAmp } from "../public/js/engine/magic8.js";
import { addThrow, checkBonus, coinReflipCost, hasAbility, lottery, newDiceRun, rerollCost, usesPracticeRoll } from "../public/js/engine/abilities.js";
import { bmNewSession, bmState, cheatChance, cleanBmRoom, BM_RULES } from "../public/js/engine/blackmarket.js";
import { applyWheelPrize } from "../public/js/engine/misfortune.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { LobbyHost } from "../public/js/net/lobby.js";

const pc = (id, abilities = []) => Object.assign(makeDuelFighter({ id, name: id, team: "pc", rating: 4 }), { abilities: abilities.map((a) => ({ id: a })) });
const booms = (n) => ["STR", "DEX", "INT", "WIL"].slice(0, n).map((a) => `explode:${a}`);
const inMachine = (c, id) => lottery(c).filter((e) => e.id === id).map((e) => e.balls);

test("The One: 1 ball with 4 exploding Attributes and a Vector Score over 90", () => {
  const at = (n, vectorScore) => inMachine(Object.assign(pc("a", booms(n)), { network: { vectorScore } }), "the-one");
  assert.deepEqual(at(4, 91), [1]);
  assert.deepEqual(at(4, 90), []);
  assert.deepEqual(at(3, 200), []);
});

test("Magic 8 Ball: 1 ball at Null 20 and a Vector Score over 100", () => {
  const at = (rating, vectorScore) => { const c = Object.assign(pc("a"), { network: { vectorScore } }); c.attributes.NUL = { dice: Array(4).fill(rating === 20 ? 12 : 10), visible: true }; return inMachine(c, "magic-8-ball"); };
  assert.deepEqual(at(20, 101), [1]);
  assert.deepEqual(at(20, 100), []);
  assert.deepEqual(at(16, 200), []);
});

test("The One: a 1 explodes, but only on dice that can explode", () => {
  const pending = (abilities, attr = "STR") => { const c = pc("a", abilities), run = newDiceRun([6, 6], [attr, attr]); addThrow(run, c, [1, 3]); return run.pending; };
  assert.ok(pending(["the-one", "explode:STR"]));
  assert.equal(Boolean(pending(["explode:STR"])), false);
  assert.equal(Boolean(pending(["the-one"])), false);
});

test("Award 2: costs halved and rounded up, awards doubled, and Practice Roll isn't used up", () => {
  const c = pc("a", ["practice-roll"]);
  assert.equal(revCost(c, 3), 3); assert.equal(revGain(c, 3), 3); assert.equal(usesPracticeRoll(c), true);
  c.eight = { reverence: true };
  assert.deepEqual([8, 3, 2, 1].map((n) => revCost(c, n)), [4, 2, 1, 1]);
  assert.equal(rerollCost(c), 1); assert.equal(coinReflipCost(c), 1); assert.equal(usesPracticeRoll(c), false);
  c.reverence = 0; applyWheelPrize(c, "heart");
  assert.equal(c.reverence, 6);
});

test("Awards 5 and 7: a ×2 Amp once, and +5 to checks, To-Hit, and Dodge but not damage", () => {
  const c = pc("a"), op = Object.assign(pc("b"), { team: "npc" });
  assert.deepEqual(withEightAmp(c, { amp: 1.5, ampName: "Arm" }), { amp: 1.5, ampName: "Arm" });
  const base = checkBonus(c);
  const cb = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [c, op], rng: () => 0.5 });
  cb.place("a", { col: 1, row: 1 }); cb.place("b", { col: 2, row: 1 }); cb.begin();
  const A = cb.unit("a").character;
  const amp = cb.armAmpFor(A, { kind: "punch" }).amp || 1;
  A.eight = { amp: true, rolls: true };
  assert.equal(cb.armAmpFor(A, { kind: "punch" }).amp, amp * 2);
  assert.deepEqual(withEightAmp(A, { amp: 1.5, ampName: "Arm" }), { amp: 3, ampName: "Arm · Magic 8 Ball" });
  assert.equal(checkBonus(A), base + 5);
  // To-Hit in a fight, before and after.
  const toHit = (on) => { const x = pc("a"), y = Object.assign(pc("b"), { team: "npc" }); const f = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [x, y], rng: () => 0.5 }); f.place("a", { col: 1, row: 1 }); f.place("b", { col: 2, row: 1 }); f.begin();
    if (on) for (const u of f.state.units) u.character.eight = u.id === "a" ? { rolls: true } : null;
    for (let i = 0; i < 4000; i += 1) { const p = f.state.pending;
      if (p?.type === "decision") { f.choose(p.unitId, { id: "punch", targetId: p.unitId === "a" ? "b" : "a" }).ok || f.hold(p.unitId); continue; }
      if (p?.type === "resolution") { if (p.step === "attack-roll") { const who = f.unit(p.attackerId).character; return { who: p.attackerId, total: f.attackCheck(who, p, [3, 3, 3, 3], 0).total, dodge: f.defenseCheck({ ...p, step: "defense-roll" }, [3, 3, 3, 3], 0).total }; } if (p.step.endsWith("-exertion")) { f.chooseExertion(0); continue; } }
      f.advance(0.05); } return null; };
  const off = toHit(false), on = toHit(true);
  assert.ok(off && on && off.who === on.who);
  assert.equal(on.total - off.total, on.who === "a" ? 5 : 0);
  assert.equal(on.dodge - off.dodge, on.who === "a" ? 0 : 5);
});

test("Award 8: every item it can list, no cheating, and back to normal after", () => {
  const c = pc("a"), room = cleanBmRoom(null);
  c.skills.Computers = 10; bmNewSession(room, () => 0.4);
  const few = bmState(c, room, 0, () => 0.4).showing.length;
  assert.ok(few <= BM_RULES.shown);
  c.eight = { market: true };
  const s = bmState(c, room, 0, () => 0.4);
  assert.ok(s.showing.length > BM_RULES.shown, String(s.showing.length));
  for (const e of s.showing) assert.equal(cheatChance(c, e.dealer), 0);
  c.eight = null;
  assert.equal(bmState(c, room, 0, () => 0.4).showing.length, BM_RULES.shown);
});

// A room on the GM's computer, without the network.
function room() {
  const a = pc("a", ["magic-8-ball"]), b = pc("b"), dead = Object.assign(pc("d"), { deceased: true });
  let eight = cleanEightRoom(null);
  const h = Object.create(LobbyHost.prototype);
  const own = { characters: { a, b, d: dead }, players: [], bmRoom: { session: 2 }, sent: [], inbox: [], gifts: [], done: 0, clockNow: 1000, save() {}, broadcast() {}, onChange() {} };
  for (const [k, value] of Object.entries(own)) Object.defineProperty(h, k, { value, writable: true, configurable: true });
  Object.defineProperty(h, "eightRoom", { get: () => cleanEightRoom(eight), set: (r) => { eight = cleanEightRoom(r); } });
  h.send = (m, to) => h.sent.push({ ...m, to });
  h.toInbox = (e) => h.inbox.push(e.text);
  h.give = (pid, kind, n) => h.gifts.push([pid, kind, n]);
  h.milestoneComplete = () => { h.done += 1; return h.done; };
  return h;
}
const roll = (n) => () => (n - 0.5) / 8;

test("Shaking: once per session, and nobody hears the award before the ball shows it", () => {
  const h = room();
  assert.equal(h.shakeEight("b"), undefined, "no ball, no shake");
  assert.equal(h.shakeEight("a", roll(5), 0), 5);
  assert.deepEqual(h.sent.filter((m) => m.type === "eight-award"), [{ type: "eight-award", n: 5, to: "a" }]);
  h.eightTick(EIGHT.revealMs - 1);
  assert.equal(h.characters.b.eight ?? null, null); assert.equal(h.inbox.length, 0);
  h.eightTick(EIGHT.revealMs);
  assert.deepEqual(h.characters.a.eight, { amp: true }); assert.deepEqual(h.characters.b.eight, { amp: true });
  assert.equal(h.characters.d.eight ?? null, null, "not the dead");
  assert.deepEqual(h.sent.filter((m) => m.type === "item-used").map((m) => m.to), ["b"]);
  h.shakeEight("a", roll(1), 9e9);
  assert.match(h.sent.at(-1).text, /used up this session/);
  h.bmRoom.session = 3;
  assert.equal(h.shakeEight("a", roll(1), 9e9), 1);
});

test("Awards 4 and 6 are given once, to every living player", () => {
  const h = room();
  h.shakeEight("a", roll(4), 0); h.eightTick(1e5); h.eightTick(2e5);
  assert.deepEqual(h.gifts, [["a", "XP", 25], ["b", "XP", 25]]);
  h.bmRoom.session = 3; h.gifts.length = 0;
  h.shakeEight("a", roll(6), 3e5); h.eightTick(4e5);
  assert.deepEqual(h.gifts, [["a", "Karma", 100], ["a", "Yomi", 20], ["b", "Karma", 100], ["b", "Yomi", 20]]);
});

test("Award 3: a Milestone after 30 minutes on the play clock, and every 30 after that", () => {
  const h = room(), half = 30 * 60000;
  h.shakeEight("a", roll(3), 0); h.eightTick(1e5);
  assert.equal(h.done, 0);
  h.clockNow = 1000 + half - 1; h.eightTick(1e5); assert.equal(h.done, 0);
  h.clockNow = 1000 + half; h.eightTick(1e5); h.eightTick(1e5); assert.equal(h.done, 1);
  h.clockNow = 1000 + half * 2; h.eightTick(1e5); assert.equal(h.done, 2);
});

test("Late joiners get it, and the end of the session clears it", () => {
  const chars = { a: pc("a") };
  assert.equal(spreadEight(chars, { rolls: true }), true);
  assert.equal(spreadEight(chars, { rolls: true }), false);
  chars.late = pc("late");
  assert.equal(spreadEight(chars, { rolls: true }), true);
  assert.deepEqual(eightActive(chars.late).map((a) => a.n), [7]);
  spreadEight(chars, {});
  assert.equal(chars.late.eight, null);
  assert.equal(EIGHT_AWARDS.length, 8);
  assert.deepEqual(cleanEightRoom({ on: { rolls: 1, nope: 1 }, due: [{ n: 99 }] }), { on: { rolls: true }, nextMilestone: null, due: [] });
  assert.equal(hasAbility(chars.a, "explode", "STR"), false);
});
