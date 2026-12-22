// Hallucinations #88 and #89, 096 (Jason, 2026-12-22): "There is no escape." The Karma in the maze is real.
import test from "node:test";
import assert from "node:assert/strict";
import { N, RULES, idx, pace, makeMaze, distances, floors, newRun, step, leaderboard, placeOf, applyMazePrize } from "../public/js/engine/maze096.js";

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
test("the maze: every floor can be reached, and there are no dead ends", () => {
  for (let k = 1; k <= 30; k++) {
    const g = makeMaze(seeded(k)), d = distances(g, 1, 1), all = floors(g);
    assert.ok(all.every((i) => d[i] >= 0));
    for (const i of all) assert.ok([1, -1, N, -N].filter((q) => !g[i + q]).length >= 2);
  }
});
test("nobody escapes: standing still or always running, 096 gets there", () => {
  for (let k = 1; k <= 30; k++) for (const runs of [false, true]) {
    const rng = seeded(k), s = newRun(rng); let to = null, last = null;
    while (!s.end && s.t < 400) {
      const o = {}, x = Math.floor(s.x), y = Math.floor(s.y);
      if (runs) {
        if (!to || Math.hypot(to[0] - s.x, to[1] - s.y) < 0.15) { const ways = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => !s.g[idx(a, b)]), on = ways.filter((p) => !last || p[0] !== last[0] || p[1] !== last[1]); const p = on[Math.floor(rng() * on.length)]; last = [x, y]; to = [p[0] + 0.5, p[1] + 0.5]; }
        const want = Math.atan2(to[1] - s.y, to[0] - s.x); o.turn = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a)); o.fwd = 1;
      }
      step(s, o, 1 / 60);
      assert.equal(s.g[idx(Math.floor(s.m.x), Math.floor(s.m.y))], 0); // 096 never cuts through a wall
    }
    assert.ok(s.end && s.t < 200, `maze ${k}: ${s.t.toFixed(0)} s`);
  }
});
test("faster and faster; an eye stops it for a second", () => {
  for (let t = 1; t < 300; t++) assert.ok(pace(t) > pace(t - 1));
  assert.ok(pace(0) < RULES.walk && pace(120) > RULES.walk);
  const s = newRun(seeded(5)); while (!s.m.awake) step(s, {}, 1 / 60);
  Object.assign(s.items.find((i) => i.kind === "eye"), { x: s.x, y: s.y });
  assert.ok(step(s, {}, 1 / 60).includes("eye"));
  const at = [s.m.x, s.m.y]; for (let i = 0; i < 58; i++) step(s, {}, 1 / 60);
  assert.deepEqual([s.m.x, s.m.y], at);
  for (let i = 0; i < 10; i++) step(s, {}, 1 / 60);
  assert.notDeepEqual([s.m.x, s.m.y], at);
});
test("the leaderboard: always in the hundreds, in order, longer is better", () => {
  for (const t of [0.5, 8, 30, 90, 200, 360, 5000]) {
    const b = leaderboard(t, "Mo");
    assert.ok(b.rows.every((r) => r.place >= 100 && r.place <= 999));
    assert.equal(b.rows[2].name, "Mo");
    for (let i = 1; i < 5; i++) { assert.ok(b.rows[i].t <= b.rows[i - 1].t); assert.equal(b.rows[i].place, b.rows[i - 1].place + 1); }
  }
  assert.ok(placeOf(100) < placeOf(50));
});
test("each coin counts once a game, 5 at most, and none after the end", () => {
  const c = { karma: 1 };
  for (const coin of [1, 2, 2, 6, 0, "3"]) applyMazePrize(c, { id: 4, coin });
  assert.equal(c.karma, 3);
  assert.match(applyMazePrize(c, { id: 4, caught: 83.4 }).text, /1:23 .*kept 2 Karma from the maze \(now 3\)/);
  assert.equal(applyMazePrize(c, { id: 4, caught: 83.4 }), null);
  assert.equal(applyMazePrize(c, { id: 4, coin: 3 }), null);
  for (const bad of [{}, { id: 0, coin: 1 }, { id: 5 }, { id: 5, caught: -1 }, { id: 5, caught: "x" }]) assert.equal(applyMazePrize(c, bad), null);
  assert.doesNotMatch(applyMazePrize(c, { id: 6, caught: 9 }).text, /Karma/);
});
test("in a room: only a Ghostwalker gets it, and the Inbox gets one line", async () => {
  globalThis.addEventListener ||= () => {};
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = "MAZE96"; h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const gw = mk("Gw"), a = mk("Al"); gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 }; h.characters = { p1: gw, p2: a };
  const was = [gw.karma || 0, a.karma || 0], lines = h.inbox.length;
  for (const p of ["p1", "p2"]) for (const m of [{ coin: 1 }, { coin: 1 }, { coin: 2 }, { caught: 40, place: 600 }]) h.fromPlayer(p, { type: "maze-prize", id: 9, ...m });
  assert.deepEqual([gw.karma || 0, a.karma || 0], [was[0] + 2, was[1]]);
  assert.equal(h.inbox.length, lines + 1);
  // The hallucinations' -16% (Jason, 2026-12-22) fades by Null with each of the party's Milestones, on the GM's computer.
  gw.attributes.NUL = { dice: [4, 4], visible: true }; // Null 2
  h.milestoneComplete(); h.milestoneComplete();
  assert.equal(gw.ghostPenalty, 12);
  assert.equal(a.ghostPenalty, undefined);
  assert.equal(h.playerView(gw).ghostPenalty, 12);
});
test("the maze is never drawn from the pool", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  assert.match(s, /\{ n: 89, name[^\n]*follows: 88/);
  assert.match(s, /pickLeastSeen\(H\.filter\(\(h\) => !h\.follows /);
});
