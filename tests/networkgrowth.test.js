// Jason, 2026-12-27: the five Network ratings slowly rise by themselves from a Vector Score of 50% (never Elimination),
// and Chaotic Nature, a Chaos Engineer Ability.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter } = await import("../public/js/engine/creation.js");
const { ALL_SKILLS } = await import("../public/js/engine/config.js");
const { NETWORK_STATS, milestoneRise, newNetwork, sessionRise } = await import("../public/js/engine/network.js");
const { GROWTH_SKILLS, growRating, growthBalls } = await import("../public/js/engine/networkgrowth.js");
const { approveTask } = await import("../public/js/engine/networktasks.js");
const { abilityInfo, lottery } = await import("../public/js/engine/abilities.js");
const { CUE } = await import("../public/js/engine/poolballs.js");
const { mostBalls, needsLines } = await import("../public/js/engine/ballneeds.js");

const ID = "ce:chaotic-nature", own = (...ids) => ids.map((id) => ({ id, name: id }));
const pc = (skills = {}, score = 60) => ({ skills, abilities: [], attributes: {}, network: { ...newNetwork(), vectorScore: score } });
const seq = (...v) => () => v.shift();

test("every rating has two real Skills: 1 ball, +1 for every 2 levels in the better one", () => {
  assert.deepEqual(Object.keys(GROWTH_SKILLS), NETWORK_STATS.map((s) => s.key));
  for (const s of Object.values(GROWTH_SKILLS).flat()) assert.ok(ALL_SKILLS.includes(s), s);
  const c = pc({ Thievery: 5, Firearms: 2, Computers: 1 });
  assert.deepEqual(NETWORK_STATS.map((s) => growthBalls(c, s.key)), [1, 1, 3, 1, 1]);
});

test("from 50% only, the 1D10 must beat the rating, and never Elimination", () => {
  assert.equal(growRating(pc({}, 49), () => 0.9), null);
  const c = pc({}, 50);
  assert.equal(growRating(c, seq(0, 0)), "finance", "0 to 1 always works, even on a 1");
  assert.equal(growRating(c, seq(0, 0)), null, "a 1 doesn't beat a 1");
  assert.equal(growRating(c, seq(0, 0.1)), "finance", "a 2 does");
  assert.equal(c.network.ratings.finance, 2);
  assert.equal(growRating(c, seq(0.99, 0.5)), "reputation");
  c.network.ratings.finance = 10;
  assert.equal(growRating(c, seq(0, 0.999)), null, "10 is the most");
  for (let i = 0; i < 500; i += 1) growRating(c);
  assert.equal(c.network.elimination, 0);
  assert.equal(growRating({ ...pc(), deceased: true }, () => 0.9), null);
  const cue = { ...pc(), abilities: own(CUE) };
  for (let i = 0; i < 50; i += 1) growRating(cue);
  assert.deepEqual(Object.values(cue.network.ratings), [0, 0, 0, 0, 0], "the Cue Ball keeps them at 0");
});

test("about 20 sessions before one goes over 5", () => {
  const firsts = Array.from({ length: 3000 }, () => {
    const c = pc({ Thievery: 6, Computers: 2, Gambling: 2 }, 35);
    for (let s = 1; ; s += 1) {
      sessionRise(c.network); growRating(c);
      if (Math.max(...Object.values(c.network.ratings)) > 5) return s;
      c.network.vectorScore = Math.min(200, c.network.vectorScore + 4);
    }
  }).sort((a, b) => a - b);
  assert.ok(firsts[1500] >= 18 && firsts[1500] <= 24, `median session ${firsts[1500]}`);
});

test("Begin Session does it for everyone", () => {
  const h = new LobbyHost({});
  h.code = `G${Math.random().toString(36).slice(2, 7)}`;
  h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "A" }, { id: "p2", name: "B" }];
  const make = (name) => createCharacter({ name, race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Medical", "Dodge", "Stealth"] });
  h.characters = { p1: make("Ash"), p2: make("Bo") };
  h.characters.p1.network.vectorScore = 48; // 51% or more after the session's rise
  h.newSession();
  const sum = (p) => Object.values(h.characters[p].network.ratings).reduce((a, b) => a + b, 0);
  assert.deepEqual([sum("p1"), sum("p2")], [1, 0]);
});

test("Chaotic Nature's balls: none, then 1 after Milestone 2, doubling to 16 and halving down to 1", () => {
  const c = createCharacter({ name: "Kit", race: "Human", className: "Chaos Engineer", skills: ["Brawn", "Medical", "Dodge", "Stealth"] });
  const balls = (seen, alone = 0) => lottery({ ...c, milestonesSeen: seen, record: { own: alone } }).find((e) => e.id === ID)?.balls || 0;
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 40].map((n) => balls(n)), [0, 0, 1, 2, 4, 8, 16, 8, 4, 2, 1, 1, 1]);
  assert.equal(balls(3, 1), 4, "one earned alone counts");
  assert.equal(lottery({ ...c, className: "Drone Shepherd", milestonesSeen: 6 }).some((e) => e.id === ID), false);
  assert.equal(mostBalls(ID), 16);
  assert.deepEqual(needsLines(ID), ["Chaos Engineer Class", "2 Milestones completed"]);
  assert.equal(abilityInfo(ID).color, "#b6f03c");
});

test("Chaotic Nature: 1D6% each Milestone, and 2% more off for each Network Task", () => {
  const roll = (d) => () => (d - 0.5) / 6;
  const c = (seen, ids = [ID]) => ({ network: newNetwork(), milestonesSeen: seen, abilities: own(...ids) });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((d) => milestoneRise(c(3), roll(d))), [1, 2, 3, 4, 5, 6]);
  assert.equal(milestoneRise(c(6), () => 0.99), 8, "the secret 1D4 comes on top");
  const drop = (ids, r) => { const p = { ...c(3, ids), karma: 0, netTasks: [{ id: 1, status: "waiting", karma: 5 }] }; p.network.vectorScore = 60; approveTask({}, { p1: p }, "p1", 1, 0, () => r); return 60 - p.network.vectorScore; };
  assert.deepEqual([drop([], 0.9), drop([ID], 0.9), drop([ID], 0), drop([ID, "ge:unwritten"], 0)], [1, 3, 4, 0]);
});
