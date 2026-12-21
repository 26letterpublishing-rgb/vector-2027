// #68 the Reverence glitch (Jason, 2026-12-16): the next spend with room under 10 gives +1 instead.
import test from "node:test";
import assert from "node:assert/strict";
import { spendReverence, armRevGlitch, syncRevGlitch, returnRevGlitch } from "../public/js/engine/revglitch.js";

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
