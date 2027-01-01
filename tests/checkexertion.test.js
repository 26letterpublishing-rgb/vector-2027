// Exertion on a check outside a fight (Jason, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";

globalThis.addEventListener ||= () => {};
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const CR = await import("../public/js/engine/creation.js");

function room() {
  const h = new LobbyHost({});
  h.code = "TEST";
  h.send = () => true; h.save = () => {}; h.broadcast = () => {}; h.onChange = () => {};
  const events = [];
  h.streamEvent = (key, who, ev) => events.push(ev);
  const c = CR.createCharacter({ id: "x", name: "Mara", race: CR.PLAYABLE_RACES[0], className: "Drone Shepherd", skills: ["Computers", "Dodge", "Melee", "Awareness"] });
  c.attributes.INT = { ...c.attributes.INT, visible: true, dice: [6, 6] };
  c.attributes.WIL = { ...c.attributes.WIL, visible: true, dice: [6, 6] };
  c.exertion = { current: 2, max: 2 };
  h.characters = { p1: c };
  h.sendCheck("p1", { attr: "INT", skill: "", dc: 8 });
  return { h, c, events, entry: h.checks[0] };
}

test("a d12 per point joins the pool, the points are gone, and the Core penalty is ignored", () => {
  const { h, c, entry, events } = room();
  c.hp.core -= 2;
  h.checkResult("p1", { id: entry.id, results: [3, 4, 11], throws: [[3, 4, 11]], exertion: 1 });
  assert.equal(entry.total, 15);
  assert.equal(entry.success, true);
  assert.ok(!entry.unchecked);
  assert.equal(c.exertion.current, 1);
  assert.match(entry.text, /1 Exertion/);
  assert.deepEqual(events[0].rolls[0].sides, [6, 6, 12]);
  h.checkResult("p1", { id: entry.id, results: [3, 4, 11], throws: [[3, 4, 11]], exertion: 1 }); // sent again
  assert.equal(c.exertion.current, 1);
});

test("without Exertion nothing changes: the Core penalty counts", () => {
  const { h, c, entry } = room();
  c.hp.core -= 2;
  h.checkResult("p1", { id: entry.id, results: [3, 4], throws: [[3, 4]] });
  assert.equal(entry.total, 5);
  assert.equal(c.exertion.current, 2);
});

test("points they don't have are marked, never owed", () => {
  const { h, c, entry } = room();
  h.checkResult("p1", { id: entry.id, results: [3, 4, 11, 12, 12], throws: [[3, 4, 11, 12, 12]], exertion: 3 });
  assert.equal(entry.unchecked, true);
  assert.equal(c.exertion.current, 0);
});

test("a typed total pays too; Exertion d12s fuse and explode", () => {
  const a = room();
  a.h.checkResult("p1", { id: a.entry.id, total: 14, exertion: 2 });
  assert.equal(a.entry.total, 14);
  assert.equal(a.c.exertion.current, 0);
  const b = room();
  b.c.abilities = [{ id: "fusion:INT", name: "INT Die Fusion" }, { id: "explode:INT", name: "INT Dice Explosions!" }];
  b.h.checkResult("p1", { id: b.entry.id, results: [3, 4, 24, 7, 7], throws: [[3, 4, 12, 12], [7, 7]], exertion: 2 });
  assert.ok(!b.entry.unchecked);
  assert.equal(b.entry.total, 38); // 12 + 12 fuse into 24; the two d20s' 7s fuse into 14
});

test("Coin Flip on a GM check: three a session, heads is a critical success and +1 Reverence, tails fails (Jason, 2026-12-31)", () => {
  const { h, c } = room();
  c.abilities = [{ id: "ce:coin-flip", name: "Coin Flip" }];
  const before = c.reverence?.current ?? c.reverence ?? 0;
  const flips = ["heads", "tails", "heads", "heads"].map((coin) => {
    h.sendCheck("p1", { attr: "INT", skill: "", dc: 8 });
    const entry = h.checks.filter((x) => x.status === "waiting").at(-1);
    h.checkResult("p1", { id: entry.id, coin });
    return entry;
  });
  assert.deepEqual(flips.map((f) => [f.status, f.success, f.critical]).slice(0, 3), [["done", true, "success"], ["done", false, null], ["done", true, "success"]]);
  assert.equal(flips[3].status, "waiting"); // the fourth isn't taken
  assert.equal((c.reverence?.current ?? c.reverence ?? 0) - before, 2);
});
