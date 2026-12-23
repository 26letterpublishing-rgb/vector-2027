// The one-time fresh start (Jason, 2026-12-22): old characters go, what the GM wrote and the settings stay.
import { test } from "node:test";
import assert from "node:assert/strict";
await import("../public/js/freshstart.js");
const box = (data) => {
  const m = new Map(Object.entries(data));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), keys: () => [...m.keys()].sort() };
};

test("characters and progress go once; scripts, NPCs and settings stay", () => {
  const local = box({
    "vector.roster.ABCD": "{}", "vector.clock.ABCD": "1", "vector.setup.ABCD": "{}", "vector.story.ABCD": "{}",
    "vector.roster.WXYZ": "{}", "vector.setup.WXYZ": "{}", "vector.guestLobby.ABCD.p1": "{}", "vector.join": "{}",
    "vector.lastHostedRoom": '{"code":"ABCD"}', "vector.npcs": "[]", "vector.audio": "{}", "vector.colorblind": "x", "vector.playerId": "p1", other: "1",
  });
  const session = box({ "vector.wizard": "{}", "vector.host": "{}" });
  assert.equal(globalThis.vectorFreshStart(local, session), true);
  assert.deepEqual(local.keys(), ["other", "vector.audio", "vector.colorblind", "vector.freshStart", "vector.lastHostedRoom", "vector.npcs", "vector.playerId", "vector.setup.ABCD", "vector.story.ABCD"]);
  assert.deepEqual(session.keys(), ["vector.freshStart", "vector.host"]);
  // A character made after it is safe, on every later visit.
  local.setItem("vector.roster.ABCD", "new");
  assert.equal(globalThis.vectorFreshStart(local, session), false);
  assert.equal(local.getItem("vector.roster.ABCD"), "new");
});

test("a last room without a script is forgotten", () => {
  const local = box({ "vector.lastHostedRoom": '{"code":"WXYZ"}', "vector.setup.WXYZ": "{}" });
  globalThis.vectorFreshStart(local, box({}));
  assert.deepEqual(local.keys(), ["vector.freshStart"]);
});
