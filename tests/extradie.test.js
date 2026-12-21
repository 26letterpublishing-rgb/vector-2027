// Hallucination #76, the extra die (Jason, 2026-12-21): its number is real.
import test from "node:test";
import assert from "node:assert/strict";
import { armExtraDie, replayExtra } from "../public/js/engine/extradie.js";

test("the extra die: a D12, 25% of the time a D20; only one waits at a time", () => {
  const sizes = Array.from({ length: 100 }, (_, i) => { const c = {}; armExtraDie(c, () => i / 100); return c.extraDie.sides; });
  assert.equal(sizes.filter((s) => s === 20).length, 25);
  assert.equal(sizes.filter((s) => s === 12).length, 75);
  const c = {};
  assert.equal(armExtraDie(c), true);
  assert.equal(armExtraDie(c), false);
});

test("it joins the pool once, and a number it can't show is refused", () => {
  const c = { abilities: [], extraDie: { id: 1, sides: 12 } }, own = [8, 6], who = ["DEX", "DEX"];
  assert.equal(replayExtra(c, own, who, [[3, 4], [13]]), null);
  assert.equal(c.extraDie.sides, 12);
  assert.deepEqual(replayExtra(c, own, who, [[3, 4], [11]]).run.values, [3, 4, 11]);
  assert.equal(c.extraDie, null);
  assert.deepEqual(replayExtra(c, own, who, [[3, 4], [11]]).run.values, [3, 4], "not armed: left out");
});

test("in a room: the GM's computer arms it, counts it once, tells the GM and keeps it off the stream", async () => {
  globalThis.addEventListener ||= () => {};
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = "RXTRA";
  h.send = () => Promise.resolve();
  const stream = [];
  h.streamEvent = (kind, pid, ev) => stream.push(ev);
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const gw = mk("Gw"), al = mk("Al");
  gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 };
  h.characters = { p1: gw, p2: al };
  h.fromPlayer("p2", { type: "extra-die-arm" });
  assert.ok(!al.extraDie);
  h.fromPlayer("p1", { type: "extra-die-arm" });
  assert.ok(h.playerView(gw).extraDie.sides >= 12);
  const roll = (extra) => {
    h.sendCheck("p1", { attr: "DEX", dc: 10 });
    const k = h.checks[0], ones = k.pool.map(() => 1);
    h.fromPlayer("p1", { type: "check-result", id: k.id, results: [...ones, 12], throws: [ones, [12]], extra });
    return h.checks[0];
  };
  const first = roll(true);
  const own = Math.min(2, first.pool.length);
  assert.ok(first.total >= 12 && !first.unchecked);
  assert.match(first.text, /Extra die: d(12|20) rolled 12/);
  assert.ok(!gw.extraDie);
  assert.equal(stream[0].rolls.length, 1, "the stream shows only the player's own dice");
  assert.equal(stream[0].total, stream[0].kept.reduce((a, b) => a + b, 0) + stream[0].skillValue + stream[0].mods.reduce((a, [, v]) => a + v, 0));
  assert.ok(roll(true).total <= own, "a second one doesn't count");
});
