// The GM's Give: Milestone (Jason, 2026-12-15: "Add Milestone as its own option in the list").
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, GIFT_KINDS, GIFT_MILESTONE_MAX } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");

function host() {
  const h = new LobbyHost({});
  h.code = `G${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo" }, { id: "p2", name: "Al" }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters = { p1: mk("Tess"), p2: mk("Rook") };
  return h;
}

test("Milestone is in the Give list; it gives that player their own Milestone cards", () => {
  assert.ok(GIFT_KINDS.includes("Milestone"));
  const h = host();
  assert.equal(h.give("p1", "Milestone", 2), 1);
  const p = h.characters.p1.pendingMilestones;
  assert.equal(p.length, 2);
  assert.notEqual(p[0].n, p[1].n, "each its own");
  assert.equal(h.characters.p2.pendingMilestones?.length || 0, 0, "only the one picked");
  assert.ok(!h.sent.some((m) => m.type === "gift"), "no extra popup: the Milestone card shows");
  h.give("all", "Milestone", 99);
  assert.equal(h.characters.p2.pendingMilestones.length, GIFT_MILESTONE_MAX);
});

test("GM award cards get what they show: personal Milestones, Karma and Reverence totals, HP bars (Jason, 2026-12-16)", () => {
  const h = host();
  const gift = () => h.sent.filter((m) => m.type === "gift").at(-1);
  h.give("p1", "Milestone", 1);
  assert.equal(h.characters.p1.pendingMilestones[0].personal, true);
  h.characters.p1.karma = 120;
  h.give("p1", "Karma", 50);
  assert.equal(gift().total, 170);
  h.characters.p1.reverence = 9;
  h.characters.p1.reverenceUnlocked = true;
  h.give("p1", "Reverence", 3);
  assert.deepEqual([gift().amount, gift().total, gift().capped], [1, 10, true]);
  const c = h.characters.p1;
  c.hp = { core: 1, stability: 0 };
  h.give("p1", "Restore", 1);
  const bars = gift().bars;
  assert.ok(bars[0] > 0 && bars[0] < 1, "how full HP was before the Restore");
  c.hp = { core: 1, stability: 0 };
  h.heal("p1", 2);
  const heal = gift();
  assert.equal(heal.kind, "Heal");
  assert.ok(heal.bars[1] > heal.bars[0], "the bar goes up");
});
