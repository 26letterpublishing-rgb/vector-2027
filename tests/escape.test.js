// Hallucination #87, Vector: Escape the Network (Jason, 2026-12-22): the level can be won, and its prizes are real.
import test from "node:test";
import assert from "node:assert/strict";
import { GAME, LEVEL, MILESTONE_SECRET, worth, newTry, step, applyEscapePrize, watchSession } from "../public/js/engine/escape.js";

// A run a bot found: one digit every 0.1 s. digit % 3: 0 left, 1 nothing, 2 right; 3 and up: jump held.
const RUN = "2222225222225222225552255522211555522252115513234035522222222222222222235522252255130355525522252222222222222522222552222552225522255522552221";
test("the level can be won, well inside a minute", () => {
  const s = newTry();
  for (const d of RUN) for (let k = 0; k < 12 && !s.end; k++) step(s, { dir: (d % 3) - 1, jump: d > 2 });
  assert.equal(s.end, "karma");
  assert.ok(s.t < GAME.seconds / 2);
});
test("what it pays: 3 Karma a life left, 3 more on the first try; pockets 2, 2, 6 Yomi and a Milestone", () => {
  assert.deepEqual([3, 2, 1].map(worth), [12, 6, 3]);
  assert.deepEqual(LEVEL.secrets.map((q) => q.yomi), [2, 2, 6, 0]);
  assert.equal(MILESTONE_SECRET, 3);
});
test("each prize counts once a game", () => {
  const c = { karma: 5, yomi: 1 };
  assert.match(applyEscapePrize(c, { id: 7, secret: 2 }).text, /\+6 Yomi/);
  assert.equal(applyEscapePrize(c, { id: 7, secret: 2 }), null);
  assert.equal(c.yomi, 7);
  assert.equal(c.yomiUnlocked, true);
  assert.match(applyEscapePrize(c, { id: 7, lives: 3 }).text, /\+12 Karma.*first try/);
  assert.equal(applyEscapePrize(c, { id: 7, lives: 3 }), null);
  assert.equal(c.karma, 17);
  assert.equal(applyEscapePrize(c, { id: 7, secret: 3 }).milestone, true);
  assert.ok(applyEscapePrize(c, { id: 8, lives: 1 }));
  assert.equal(c.karma, 20);
  for (const bad of [{}, { id: 9 }, { id: 9, lives: 4 }, { id: 9, lives: 0 }, { id: 9, secret: 4 }, { id: 9, secret: "0" }, { id: "x", lives: 3 }]) assert.equal(applyEscapePrize(c, bad), null);
});
test("it waits for the next Begin Session", () => {
  let w = watchSession(null, 3);
  assert.deepEqual(w, { session: 3, due: false });
  w = watchSession(w, 3); assert.equal(w.due, false);
  w = watchSession(w, 2); assert.equal(w.due, false); // the GM set the number back
  w = watchSession(w, 3); assert.equal(w.due, true);
  w = watchSession({ ...w, lives: 2, got: [0] }, 3);
  assert.deepEqual([w.due, w.lives, w.got], [true, 2, [0]]); // a game that was cut short stays
});
test("in a room: the GM's computer gives the prizes, only to a Ghostwalker, and the Inbox says so", async () => {
  globalThis.addEventListener ||= () => {};
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = "ESCAPE";
  h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const gw = mk("Gw"), a = mk("Al");
  gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 };
  h.characters = { p1: gw, p2: a };
  const karma = [gw.karma || 0, a.karma || 0], waiting = (gw.pendingMilestones || []).length;
  h.fromPlayer("p2", { type: "escape-prize", id: 1, lives: 3 });
  assert.equal(a.karma || 0, karma[1]);
  h.fromPlayer("p1", { type: "escape-prize", id: 1, lives: 2 });
  h.fromPlayer("p1", { type: "escape-prize", id: 1, lives: 2 });
  assert.equal(gw.karma, karma[0] + 6);
  h.fromPlayer("p1", { type: "escape-prize", id: 1, secret: 0 });
  assert.equal(h.playerView(gw).yomi, 2);
  h.fromPlayer("p1", { type: "escape-prize", id: 1, secret: 3 });
  h.fromPlayer("p1", { type: "escape-prize", id: 1, secret: 3 });
  assert.equal(gw.pendingMilestones.length, waiting + 1);
  assert.equal(gw.pendingMilestones.at(-1).personal, true);
  h.openMilestone("p1", gw.pendingMilestones[0].n);
  assert.equal(gw.pendingMilestones[0].options.length, 3);
  assert.equal(h.inbox.filter((e) => /Escape the Network/.test(e.text)).length, 3);
});
