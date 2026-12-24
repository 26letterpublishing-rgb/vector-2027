// #68 the Reverence glitch (Jason, 2026-12-16): the next spend with room under 10 gives +1 instead.
import test from "node:test";
import assert from "node:assert/strict";
import { spendReverence, armRevGlitch, syncRevGlitch, returnRevGlitch, autoReverenceLeft, lastAuto, mergeAuto, carryAuto } from "../public/js/engine/revglitch.js";
import { applyWheelPrize } from "../public/js/engine/misfortune.js";

test("not armed: a spend takes the cost", () => {
  const c = { reverence: 4 };
  assert.deepEqual(spendReverence(c, 2), { glitch: false, before: 4, after: 2 });
});

test("armed: +1 instead, once", () => {
  const c = { reverence: 4 };
  armRevGlitch(c, 7);
  assert.deepEqual(spendReverence(c, 2), { glitch: true, before: 4, after: 5 });
  assert.equal(c.revGlitch, false);
  assert.equal(c.revGlitchDone, 7);
  assert.deepEqual(spendReverence(c, 2), { glitch: false, before: 5, after: 3 });
});

test("armed at 10: a normal spend, and it stays armed", () => {
  const c = { reverence: 10 };
  armRevGlitch(c, 3);
  assert.equal(spendReverence(c, 2).glitch, false);
  assert.equal(c.reverence, 8);
  assert.equal(spendReverence(c, 2).glitch, true);
  assert.equal(c.reverence, 9);
});

test("a fight's copy isn't armed again by the room's older copy, and the room's is cleared after", () => {
  const room = { reverence: 4 };
  armRevGlitch(room, 11);
  const fight = { reverence: 4 };
  syncRevGlitch(fight, room);
  assert.equal(fight.revGlitch, 11);
  spendReverence(fight, 2);
  syncRevGlitch(fight, room); // the room's copy still says armed
  assert.equal(fight.revGlitch, false);
  returnRevGlitch(fight, room);
  assert.equal(room.revGlitch, false);
  armRevGlitch(room, 12); // armed again later: reaches the fight
  syncRevGlitch(fight, room);
  assert.equal(fight.revGlitch, 12);
});

// The GM's computer: #68 arming and spending, #69 the bite remembered and the relay to the other PCs.
test("room: Reverence glitch and the shared skull", async () => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.addEventListener ||= () => {};
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = `R${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }, { id: "p3", name: "Bo", online: false }, { id: "p4", name: "Cy", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const [gw, a, b, d] = ["Gw", "Al", "Bo", "Cy"].map(mk);
  gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 };
  Object.assign(gw, { reverence: 4, reverenceUnlocked: true });
  h.characters = { p1: gw, p2: a, p3: b, p4: d };
  // #68: only a Ghost-Eyed player can arm it; the next spend gives +1 and tells their phone.
  h.fromPlayer("p2", { type: "rev-glitch-arm" });
  assert.ok(!a.revGlitch);
  h.fromPlayer("p1", { type: "rev-glitch-arm" });
  assert.ok(gw.revGlitch);
  h.fromPlayer("p1", { type: "spend-reverence", amount: 2, reason: "reroll" });
  assert.equal(gw.reverence, 5);
  assert.deepEqual(h.sent.filter((m) => m.type === "rev-glitch").map((m) => [m.before, m.after, m.to]), [[4, 5, "p1"]]);
  h.fromPlayer("p1", { type: "spend-reverence", amount: 2, reason: "reroll" });
  assert.equal(gw.reverence, 3);
  // #79: remembered once #67 was found, only for Ghost Eyes.
  h.fromPlayer("p2", { type: "lens-head-seen" });
  assert.ok(!a.lensHeadSeen);
  h.fromPlayer("p1", { type: "lens-head-seen" });
  assert.equal(gw.lensHeadSeen, true);
  // #69: not until #47 bit them; then the other online PCs get it in order.
  h.fromPlayer("p1", { type: "skull-flyby" });
  assert.equal(h.sent.filter((m) => m.type === "skull-flyby").length, 0);
  h.fromPlayer("p1", { type: "hallucination", name: "The flaming skull bites you (nothing real happens)" });
  assert.equal(gw.skullBitten, true);
  h.fromPlayer("p1", { type: "skull-flyby" });
  assert.deepEqual(h.sent.filter((m) => m.type === "skull-flyby").map((m) => [m.to, m.order]), [["p2", 1], ["p4", 2]]);
  // A bite from before #69 existed: found in the GM's Inbox.
  delete gw.skullBitten;
  h.noteSkullBites();
  assert.equal(gw.skullBitten, true);
});

// Failsafe (Jason, 2026-12-24): "Automated Reverence awards cap at 10 per session. GM giving reverence doesn't count".
const snowballer = async () => {
  const { createCharacter } = await import("../public/js/engine/creation.js");
  const c = createCharacter({ id: "t", name: "T", race: "Human", className: "Chaos Engineer", skills: ["Athletics", "Brawn", "Melee", "Firearms"] });
  c.abilities = [{ id: "ce:luck-snowball", name: "Luck Snowball" }];
  return c;
};

test("automatic Reverence stops at 10 a session, even when it's spent in between, whatever it came from", async () => {
  const { luckSnowball, coinReverence } = await import("../public/js/engine/abilities.js");
  const c = await snowballer();
  for (let i = 0; i < 8; i += 1) { assert.equal(luckSnowball(c, 3), true); c.reverence = 0; }
  assert.equal(coinReverence(c, 3), true); // 9
  assert.equal(lastAuto(c, 3), "");
  assert.match(applyWheelPrize(c, "heart", 3), /\+1 Reverence \(now 2\)/); // the wheel's 3, but only 1 is left
  assert.notEqual(lastAuto(c, 3), "");
  assert.equal(luckSnowball(c, 3), false);
  assert.equal(c.reverence, 2);
  armRevGlitch(c, 5); // the glitch can't give an eleventh: a normal spend, still armed
  assert.deepEqual(spendReverence(c, 2, 3), { glitch: false, before: 2, after: 0 });
  assert.equal(c.revGlitch, 5);
  assert.equal(luckSnowball(c, 4), true); // a new session
  assert.deepEqual(c.revAuto, { session: 4, got: 1 });
});

test("full hands don't use up the session's 10, and the GM's gifts don't count", async () => {
  const { luckSnowball } = await import("../public/js/engine/abilities.js");
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const c = await snowballer();
  c.reverence = 10;
  assert.equal(luckSnowball(c, 1), false);
  assert.equal(autoReverenceLeft(c, 1), 10);
  c.reverence = 0;
  c.revAuto = { session: 1, got: 10 };
  const h = { characters: { p: c }, targets: () => ["p"], send() {}, save() {}, broadcast() {}, onChange() {}, streamEvent() {}, toInbox() {} };
  LobbyHost.prototype.give.call(h, "p", "Reverence", 4);
  assert.equal(c.reverence, 4);
  assert.deepEqual(c.revAuto, { session: 1, got: 10 });
});

test("a fight: criticals stop paying at 10, and Reset Combat gives the count back", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const c = await snowballer();
  c.revAuto = { session: 2, got: 9 };
  const logs = [];
  const f = { session: 2, state: {}, log: (t) => logs.push(t), emit() {} };
  const unit = { id: "u", character: c };
  Combat.prototype.snowball.call(f, unit, true);
  Combat.prototype.snowball.call(f, unit, true);
  assert.equal(c.reverence, 1);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /last automatic/);
  // Earned on a phone during the fight: still counted after a reset. An older session's count isn't.
  assert.deepEqual(carryAuto({ session: 2, got: 3 }, { revAuto: { session: 2, got: 5 } }, { revAuto: { session: 2, got: 6 } }), { session: 2, got: 4 });
  assert.deepEqual(carryAuto({ session: 1, got: 8 }, { revAuto: { session: 1, got: 8 } }, { revAuto: { session: 2, got: 1 } }), { session: 2, got: 1 });
  assert.deepEqual(mergeAuto({ session: 2, got: 3 }, { session: 2, got: 5 }), { session: 2, got: 5 });
  assert.deepEqual(mergeAuto({ session: 3, got: 1 }, { session: 2, got: 9 }), { session: 3, got: 1 });
});

test("the real Reset Combat and a practice both put the count back", async () => {
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { Combat } = await import("../public/js/engine/combat.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { practiceSnapshot, practiceRefill } = await import("../public/js/engine/practice.js");
  const J = makeDuelFighter({ id: "j", name: "J", team: "pc", rating: 3 });
  Object.assign(J, { abilities: [{ id: "ce:luck-snowball", name: "Luck Snowball", milestone: 1 }], reverence: 2, reverenceUnlocked: true, revAuto: { session: 2, got: 7 } });
  const cb = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [J, makeDuelFighter({ id: "o", name: "O", team: "npc", rating: 3 })], rng: () => 0.25 });
  cb.session = 2;
  cb.place("j", { col: 1, row: 1 }); cb.place("o", { col: 5, row: 1 }); cb.begin();
  for (let i = 0; i < 5; i += 1) cb.snowball(cb.unit("j"), true);
  assert.deepEqual([J.reverence, J.revAuto.got], [5, 10]);
  cb.reset();
  assert.deepEqual([J.reverence, J.revAuto.got], [2, 7]);
  const snap = practiceSnapshot(J);
  J.reverence = 5; J.revAuto = { session: 2, got: 10 };
  practiceRefill(J, snap);
  assert.deepEqual([J.reverence, J.revAuto.got], [2, 7]);
});
