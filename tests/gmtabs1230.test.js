// Prompt & Give's "pick who once", messages to several people, and the clock bar's glow (Jason, 2026-12-30).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { newClock, beginSession, pauseClock, resumeClock, followFight, clockNudge } = await import("../public/js/engine/playclock.js");
const { pickedWho, tapWho } = await import("../public/js/engine/who.js");

function host() {
  const h = new LobbyHost({});
  h.code = `G${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.players = [{ id: "p1", name: "Jo" }, { id: "p2", name: "Al" }, { id: "p3", name: "Bo" }];
  return h;
}

test("tapping characters: everyone, a few, nobody, and everyone again; the dead only by hand", () => {
  const chars = { a: {}, b: {}, c: {}, d: { deceased: true } };
  assert.equal(pickedWho({ who: null }, chars), "all");
  let who = tapWho(null, "b", chars);
  assert.deepEqual(who, ["a", "c"]);
  assert.equal(tapWho(who, "b", chars), null, "all the living: Everyone, so new players count too");
  assert.deepEqual(tapWho(null, "d", chars), ["a", "b", "c", "d"]);
  assert.deepEqual(tapWho([], "a", chars), ["a"]);
  assert.deepEqual(tapWho(["a"], "a", chars), []);
  assert.deepEqual(pickedWho({ who: ["a", "gone"] }, chars), ["a"], "someone who left the campaign is dropped");
  assert.deepEqual(tapWho(["a", "gone"], "b", chars), ["a", "b"]);
});

test("a check or a gift goes to the ones picked, once each, and to nobody else", () => {
  const h = host();
  h.characters = { p1: { name: "Mara", xp: 0 }, p2: { name: "Dov", xp: 0 }, p3: { name: "Pell", xp: 0, deceased: true } };
  assert.deepEqual(h.targets(["p1", "p1", "nope"]), ["p1"]);
  assert.deepEqual(h.targets("all"), ["p1", "p2"]);
  assert.deepEqual(h.targets(["p3"]), ["p3"]);
  assert.equal(h.give(["p1", "p3"], "XP", 5), 2);
  assert.deepEqual(["p1", "p2", "p3"].map((p) => h.characters[p].xp), [5, 0, 5]);
  assert.equal(h.give([], "XP", 5), 0);
});

test("a message to two people is sent to both and is one line in the GM's inbox", () => {
  const h = host();
  h.characters = { p1: { name: "Mara" }, p2: { name: "Dov" } };
  assert.equal(h.message(["p1", "p2"], "Look up"), 2);
  assert.deepEqual(h.sent.map((m) => m.to), ["p1", "p2"]);
  assert.equal(h.inbox.length, 1);
  assert.equal(h.inbox[0].to, "several");
  assert.ok(h.inbox[0].toName.includes(", "), h.inbox[0].toName);
  assert.equal(h.message(["p2"], "Only you"), 1);
  assert.equal(h.inbox.find((e) => e.text === "Only you").to, "p2");
  assert.equal(h.message([], "nobody"), 0);
  assert.equal(h.inbox.length, 2);
});

test("the glow: Begin Session before and after a session, Resume on a pause, nothing while it runs or a fight holds it", () => {
  const h = host();
  const k = h.clock;
  assert.equal(clockNudge(k), "begin");
  beginSession(k);
  assert.equal(clockNudge(k), "");
  pauseClock(k);
  assert.equal(clockNudge(k), "resume");
  resumeClock(k);
  followFight(k, true, 0);
  assert.equal(clockNudge(k), "", "a fight holds the clock");
  followFight(k, false);
  h.endSession();
  assert.equal(clockNudge(k), "begin");
  resumeClock(k); pauseClock(k);
  assert.equal(clockNudge(k), "resume", "ended by mistake, resumed, then paused");
  beginSession(k); pauseClock(k);
  assert.equal(clockNudge(k), "resume");
  assert.equal(clockNudge({ ...newClock(), session: 3, ended: 3 }), "begin", "a campaign file saved after End Session");
});
