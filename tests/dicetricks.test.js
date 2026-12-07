// Dice tricks (2026-12-07): Second Guess, Weighted Dice, Inverted Outcome (Chaos Engineer); Lucky Glitch,
// Probability Bend (Ghost Eyes). engine/dicetricks.js + hooks in engine/combat.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import * as DT from "../public/js/engine/dicetricks.js";

const has = (c, ...ids) => { c.abilities = ids.map((id) => ({ id, name: id, milestone: 1 })); };

function fight({ john = [], op = [], reverence = 0 } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  has(J, ...john);
  if (reverence) Object.assign(J, { reverence, reverenceUnlocked: true });
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 3 });
  has(O, ...op);
  const combat = new Combat({ board, fighters: [J, O], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.begin();
  return { combat, john: combat.unit("john"), op: combat.unit("op") };
}
function untilDecides(combat, who) {
  for (let t = 0; t < 300; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return q;
    if (q?.type === "decision") combat.hold(q.unitId);
    else if (q) throw new Error(`something else is pending: ${q.step}`);
    combat.advance(0.05);
  }
  throw new Error(`${who} never got a turn`);
}
const roll = (combat, value, opts) => combat.submitRoll(combat.rollSpec().sides.map((s) => Math.min(s, value)), opts);
// `who` punches the other; returns once the To-Hit is waiting for its dice.
function punch(combat, who, target) {
  untilDecides(combat, who);
  assert.equal(combat.choose(who, { id: "punch", targetId: target }).ok, true);
  for (const u of combat.state.units) if (u.hold) combat.resumeHold(u.id);
  for (let t = 0; t < 30 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  assert.equal(combat.state.pending?.step, "attack-exertion");
  combat.chooseExertion(false);
}

test("Uses per session: one each, a new session starts over, merge after a fight", () => {
  const c = { abilities: [{ id: DT.LUCKY_GLITCH }, { id: DT.WEIGHTED_DICE }] };
  assert.equal(DT.trickLeft(c, DT.LUCKY_GLITCH, 3), true);
  assert.equal(DT.trickLeft(c, DT.PROBABILITY_BEND, 3), false, "not owned");
  assert.equal(DT.markTrick(c, DT.LUCKY_GLITCH, 3), true);
  assert.equal(DT.markTrick(c, DT.LUCKY_GLITCH, 3), false, "once a session");
  assert.equal(DT.trickLeft(c, DT.LUCKY_GLITCH, 4), true, "next session");
  assert.equal(DT.trickLeft(c, DT.LUCKY_GLITCH, null), false, "no session known: trust the character");
  DT.normalizeTricks(c, 4);
  assert.deepEqual(c.diceTricks, { session: 4, used: [] });
  assert.deepEqual(DT.mergeTricks({ session: 4, used: ["a"] }, { session: 4, used: ["b", "a"] }), { session: 4, used: ["a", "b"] });
  assert.deepEqual(DT.mergeTricks({ session: 3, used: ["a"] }, { session: 4, used: ["b"] }), { session: 4, used: ["b"] });
});

test("Inverted Outcome on a check total: critical success ↔ critical failure", () => {
  assert.equal(DT.invertTotal(3, 10), 20);
  assert.equal(DT.invertTotal(20, 10), 5);
  assert.equal(DT.invertTotal(15, 10), null, "a plain success can't be inverted");
  assert.equal(DT.invertTotal(7, 10), null);
});

test("GM check: the GM's computer counts the tricks and checks Weighted Dice", () => {
  const c = { abilities: [{ id: DT.WEIGHTED_DICE }, { id: DT.INVERTED_OUTCOME }], reverence: 2, reverenceUnlocked: true };
  const entry = { pool: [6, 6], dc: 10 };
  let r = DT.hostCheckTricks(c, entry, { tricks: [DT.WEIGHTED_DICE], throws: [[6, 6]] }, 12, 1);
  assert.equal(r.unchecked, false);
  assert.deepEqual(DT.tricksUsed(c, 1), [DT.WEIGHTED_DICE]);
  r = DT.hostCheckTricks(c, entry, { tricks: [DT.WEIGHTED_DICE], throws: [[6, 6]] }, 12, 1);
  assert.equal(r.unchecked, true, "a second use this session is marked");
  const d = { abilities: [{ id: DT.WEIGHTED_DICE }] };
  assert.equal(DT.hostCheckTricks(d, entry, { tricks: [DT.WEIGHTED_DICE], throws: [[6, 3]] }, 9, 1).unchecked, true, "not all max");
  r = DT.hostCheckTricks(c, entry, { invert: true }, 4, 1);
  assert.equal(r.total, 20, "critical failure → critical success");
  assert.equal(c.reverence, 1);
  r = DT.hostCheckTricks(c, entry, { invert: true }, 4, 1);
  assert.equal(r.total, 4, "once a session");
  assert.deepEqual(DT.checkTrickOptions(c, { first: true, final: true, kind: "crit-lose", session: 2 }).map((t) => t.id), [DT.WEIGHTED_DICE, DT.INVERTED_OUTCOME]);
  assert.deepEqual(DT.checkTrickOptions(c, { first: false, final: true, kind: "win", session: 2 }).map((t) => t.id), []);
});

test("Weighted Dice in a fight: every die on its maximum, once a session; not on a sprouted throw", () => {
  const { combat, john } = fight({ john: [DT.WEIGHTED_DICE] });
  combat.session = 5;
  punch(combat, "john", "op");
  assert.deepEqual(DT.ownRollTricks(combat, "op"), [], "only the roller");
  assert.deepEqual(DT.ownRollTricks(combat, "john").map((t) => t.id), [DT.WEIGHTED_DICE]);
  combat.state.pending.diceRun = { step: "attack-roll", pending: { sides: [6], owners: ["DEX"] } };
  assert.deepEqual(DT.ownRollTricks(combat, "john"), [], "dice that sprouted roll normally");
  delete combat.state.pending.diceRun;
  const sides = combat.rollSpec().sides;
  combat.submitRoll(sides.map(() => 1), { trick: { id: DT.WEIGHTED_DICE } });
  assert.deepEqual(combat.state.pending.attack.results, sides, "every die on its max");
  assert.deepEqual(john.character.diceTricks, { session: 5, used: [DT.WEIGHTED_DICE] });
  assert.equal(combat.state.pending.step, "defense-exertion");
});

test("Probability Bend sets one die; Lucky Glitch on your own roll is a free reroll", () => {
  const { combat, john } = fight({ john: [DT.PROBABILITY_BEND, DT.LUCKY_GLITCH] });
  punch(combat, "john", "op");
  const sides = combat.rollSpec().sides;
  assert.equal(combat.submitRoll(sides.map(() => 1), { trick: { id: DT.PROBABILITY_BEND, die: 0, face: sides[0] + 1 } }), false, "no face past the die");
  assert.deepEqual(DT.useOwnLuckyGlitch(combat, "john"), { ok: true });
  assert.equal(DT.useOwnLuckyGlitch(combat, "john").ok, false, "once a session");
  combat.submitRoll(sides.map(() => 1), { trick: { id: DT.PROBABILITY_BEND, die: 0, face: 3 } });
  assert.equal(combat.state.pending.attack.results[0], 3);
  assert.deepEqual(john.character.diceTricks.used.sort(), [DT.LUCKY_GLITCH, DT.PROBABILITY_BEND].sort());
});

test("Second Guess: the enemy rolls the To-Hit again, and the second roll stands", () => {
  const { combat, john } = fight({ john: [DT.SECOND_GUESS, DT.LUCKY_GLITCH] });
  punch(combat, "op", "john");
  roll(combat, 4);
  const p = combat.state.pending;
  assert.equal(p.step, "defense-exertion");
  assert.deepEqual(DT.defenderTricks(combat, "op"), [], "only the target");
  assert.deepEqual(DT.defenderTricks(combat, "john").map((t) => t.id), [DT.SECOND_GUESS, DT.LUCKY_GLITCH]);
  assert.deepEqual(DT.rerollAgainst(combat, "john", DT.SECOND_GUESS), { ok: true });
  assert.equal(p.step, "attack-roll");
  assert.equal(p.attack.check, undefined);
  assert.equal(combat.rollSpec().roller, "op");
  assert.deepEqual(DT.ownRollTricks(combat, "op"), [], "no tricks on the roll that stands");
  roll(combat, 2);
  assert.equal(p.step, "defense-exertion");
  assert.deepEqual(DT.defenderTricks(combat, "john"), [], "the second roll stands (no Lucky Glitch on it)");
  assert.equal(john.used[DT.SECOND_GUESS], true);
  combat.chooseExertion(false);
  assert.deepEqual(DT.ownRollTricks(combat, "john").map((t) => t.id), [DT.LUCKY_GLITCH], "your own Dodge after it is free to bend");
});

test("Lucky Glitch against you: the enemy rolls again; once a session", () => {
  const { combat, john } = fight({ john: [DT.LUCKY_GLITCH] });
  combat.session = 2;
  punch(combat, "op", "john");
  roll(combat, 4);
  assert.deepEqual(DT.rerollAgainst(combat, "john", DT.LUCKY_GLITCH), { ok: true });
  roll(combat, 3);
  assert.equal(combat.state.pending.step, "defense-exertion");
  assert.deepEqual(DT.defenderTricks(combat, "john"), []);
  assert.deepEqual(john.character.diceTricks, { session: 2, used: [DT.LUCKY_GLITCH] });
});

test("Inverted Outcome in a fight: a critical hit becomes a critical failure for 1 Reverence", () => {
  const { combat, john } = fight({ john: [DT.INVERTED_OUTCOME], reverence: 2 });
  punch(combat, "op", "john");
  roll(combat, 99);
  combat.chooseExertion(false);
  roll(combat, 1);
  const p = combat.state.pending;
  assert.equal(p.step, "invert");
  assert.equal(p.outcome.critical, true);
  assert.deepEqual(p.invert.ask, ["john"]);
  assert.equal(DT.answerInvert(combat, "op", true).ok, false, "only someone asked");
  assert.deepEqual(DT.answerInvert(combat, "john", true), { ok: true });
  assert.equal(john.character.reverence, 1);
  assert.equal(p.outcome.criticalFailure, true);
  assert.notEqual(combat.state.pending?.step, "damage-confirm", "no damage roll: it missed");
  assert.equal(combat.state.log.some((l) => /Inverted Outcome!/.test(l.text)), true);
});

test("Inverted Outcome: no pause without Reverence or a critical; declining goes on as rolled", () => {
  const poor = fight({ john: [DT.INVERTED_OUTCOME] });
  punch(poor.combat, "op", "john");
  roll(poor.combat, 99);
  poor.combat.chooseExertion(false);
  roll(poor.combat, 1);
  assert.notEqual(poor.combat.state.pending?.step, "invert", "no Reverence: not asked");
  const { combat } = fight({ john: [DT.INVERTED_OUTCOME], reverence: 1 });
  punch(combat, "op", "john");
  roll(combat, 99);
  combat.chooseExertion(false);
  roll(combat, 1);
  assert.deepEqual(DT.answerInvert(combat, "john", false), { ok: true });
  assert.equal(combat.state.pending?.outcome?.critical, true);
});

test("Another player's critical check: an offer to the owner, then the GM's computer flips it", () => {
  const sent = [];
  const mia = { name: "Mia", abilities: [{ id: DT.INVERTED_OUTCOME }], reverence: 1, reverenceUnlocked: true };
  const kai = { name: "Kai", abilities: [] };
  const entry = { id: "chk-1", playerId: "kai", name: "Kai", attr: "PER", skill: "Awareness", dc: 10, total: 4, status: "done", doneAt: 1000, success: false, critical: "fail" };
  const h = { characters: { kai, mia }, checks: [entry], bmRoom: { session: 1 }, send: (m, to) => sent.push([to, m]) };
  DT.offerInverts(h, "kai", entry);
  assert.deepEqual(sent.map(([to, m]) => [to, m.type]), [["mia", "dt-offer"]]);
  sent.length = 0;
  assert.equal(DT.invertCheck(h, "mia", { checkId: "chk-1" }, 1000 + DT.INVERT_WINDOW_MS + 1), false, "too late");
  assert.equal(DT.invertCheck(h, "mia", { checkId: "chk-1" }, 2000), true);
  assert.equal(entry.total, 20);
  assert.equal(entry.critical, "success");
  assert.equal(mia.reverence, 0);
  assert.equal(DT.invertCheck(h, "mia", { checkId: "chk-1" }, 2000), false, "once");
  assert.equal(sent.some(([to, m]) => to === "kai" && /Critical Success/.test(m.text)), true);
});

test("LobbyHost: a check with Weighted Dice; another player inverts a critical check", async () => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.addEventListener ||= () => {};
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = `D${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.players = [{ id: "p1", name: "Jo" }, { id: "p2", name: "Al" }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const kai = mk("Kai"), mia = mk("Mia");
  has(kai, DT.WEIGHTED_DICE);
  has(mia, DT.INVERTED_OUTCOME);
  Object.assign(mia, { reverence: 2, reverenceUnlocked: true });
  h.characters = { p1: kai, p2: mia };
  for (const c of [kai, mia]) for (const a of Object.values(c.attributes)) a.visible = true;
  // Kai: Weighted Dice on a check.
  h.sendCheck("p1", { attr: "PER" }); // an open roll: no critical to offer
  let check = h.sent.filter((m) => m.type === "check").at(-1).check;
  h.checkResult("p1", { id: check.id, results: check.pool, throws: [check.pool], tricks: [DT.WEIGHTED_DICE] });
  const first = h.checks.find((k) => k.id === check.id);
  assert.equal(first.status, "done");
  assert.ok(!first.unchecked);
  assert.match(first.text, /Weighted Dice/);
  assert.deepEqual(DT.tricksUsed(kai, h.bmRoom.session), [DT.WEIGHTED_DICE]);
  // Kai's next check: a critical failure. Mia is offered Inverted Outcome and takes it.
  h.sendCheck("p1", { attr: "PER", dc: 40 });
  check = h.sent.filter((m) => m.type === "check").at(-1).check;
  const ones = check.pool.map(() => 1);
  h.checkResult("p1", { id: check.id, results: ones, throws: [ones] });
  const offer = h.sent.find((m) => m.type === "dt-offer");
  assert.equal(offer?.to, "p2");
  h.fromPlayer("p2", { type: "dt-invert", checkId: offer.checkId });
  const entry = h.checks.find((k) => k.id === check.id);
  assert.equal(entry.critical, "success");
  assert.equal(entry.total, 80);
  assert.equal(mia.reverence, 1);
});
