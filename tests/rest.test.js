// Resting (Jason, 2026-11-29): a player asks, the GM approves, time passes,
// every player character rests.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { applyRest, canRest, restHeal, restText } = await import("../public/js/engine/rest.js");
const { attributeRating, exertionMax } = await import("../public/js/engine/rules.js");
const { clockMs } = await import("../public/js/engine/playclock.js");

const make = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
const withWil = (c, dice) => { c.attributes.WIL = { dice, visible: true }; c.exertion.max = exertionMax(c); return c; };
const hurt = (c, stability, core, exertion = 0) => { c.hp = { stability, core }; c.exertion.current = exertion; return c; };

test("Rest unlocks at Willpower 4", () => {
  const c = make("A");
  assert.equal(canRest(withWil(c, [4])), false);
  withWil(c, [4, 4, 4, 4]);
  assert.equal(attributeRating(c, "WIL"), 4);
  assert.equal(canRest(c), true);
  c.attributes.WIL.visible = false;
  assert.equal(canRest(c), false, "not while Willpower is hidden");
});

test("what each rest heals: Core first, then Stability; Exertion always full", () => {
  const c = withWil(make("A"), [4, 4, 4, 4]);
  hurt(c, 6, 7);
  let got = applyRest(c, 1);
  assert.deepEqual(c.hp, { stability: 6, core: 7 }, "1 hour: no HP");
  assert.equal(c.exertion.current, c.exertion.max);
  assert.equal(got.exertion, c.exertion.max);
  got = applyRest(c, 4);
  assert.deepEqual(c.hp, { stability: 6, core: 10 }, "4 hours: up to 5 Core, never Stability");
  assert.deepEqual([got.core, got.stability], [3, 0]);
  hurt(c, 2, 1);
  applyRest(c, 4);
  assert.deepEqual(c.hp, { stability: 2, core: 6 }, "4 hours: 5 Core at most");
  assert.match(restText(4), /5 Core marks/);
  hurt(c, 2, 5);
  applyRest(c, 6);
  assert.equal(restHeal(c, 6), attributeRating(c, "HTH"));
  const hth = attributeRating(c, "HTH");
  assert.equal(c.hp.core, Math.min(10, 5 + hth));
  hurt(c, 0, 1);
  applyRest(c, 8);
  assert.deepEqual(c.hp, { stability: 10, core: 10 }, "8 hours: full");
});

test("the GM approves a rest: time passes and EVERY player rests; other rest requests are answered", () => {
  const h = new LobbyHost({});
  h.code = `R${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.players = [{ id: "p1" }, { id: "p2" }];
  const a = hurt(withWil(make("Ann"), [4, 4, 4, 4]), 5, 5);
  const b = hurt(withWil(make("Bo"), [4]), 3, 9);
  h.characters = { p1: a, p2: b };
  // Bo can't ask (Willpower 1), wrong hours are refused.
  h.fromPlayer("p2", { type: "request", action: "rest", hours: 8 });
  h.fromPlayer("p1", { type: "request", action: "rest", hours: 5 });
  assert.equal(h.inbox.length, 0);
  h.fromPlayer("p1", { type: "request", action: "rest", hours: 4 });
  assert.equal(h.inbox.length, 1);
  assert.match(h.inbox[0].request.label, /Rest for 4 hours/);
  assert.equal(h.inbox[0].request.hours, 4);
  h.fromPlayer("p1", { type: "request", action: "rest", hours: 8 });
  assert.equal(h.inbox.length, 1, "a new request replaces the waiting one");
  assert.equal(h.inbox[0].request.hours, 8);
  const before = clockMs(h.clock);
  h.resolveRequest(h.inbox[0].id, true);
  assert.ok(clockMs(h.clock) - before >= 8 * 3600000 - 1000, "8 hours of play time pass");
  assert.deepEqual(a.hp, { stability: 10, core: 10 });
  assert.deepEqual(b.hp, { stability: 10, core: 10 }, "everyone rests, not only who asked");
  assert.equal(b.exertion.current, b.exertion.max);
  assert.ok(h.sent.some((m) => m.to === "p2" && /You rested 8 hours/.test(m.text)));
  assert.equal(h.inbox.filter((e) => e.request?.status === "pending").length, 0);
});

test("approving a rest dismisses the other requests for as long or shorter; longer ones still wait (Jason, 2026-12-24)", () => {
  const h = new LobbyHost({});
  h.code = `R${Math.random().toString(36).slice(2, 7)}`;
  h.send = () => Promise.resolve();
  h.broadcast = () => {};
  const hours = { p1: 6, p2: 6, p3: 1, p4: 8, p5: 4 };
  h.players = Object.keys(hours).map((id) => ({ id }));
  h.characters = Object.fromEntries(Object.keys(hours).map((id) => [id, withWil(make(id), [4, 4, 4, 4])]));
  for (const [id, n] of Object.entries(hours)) h.fromPlayer(id, { type: "request", action: "rest", hours: n });
  const asks = () => h.inbox.filter((e) => e.request?.action === "rest").map((e) => [e.from, e.request.status]);
  assert.equal(asks().length, 5);
  const id = (pid) => h.inbox.find((e) => e.from === pid && e.request?.status === "pending")?.id;
  h.resolveRequest(id("p5"), false);
  assert.equal(asks().filter(([, s]) => s === "pending").length, 4, "a denied one dismisses nothing");
  h.resolveRequest(id("p1"), true);
  assert.deepEqual(asks(), [["p1", "approved"], ["p4", "pending"], ["p5", "denied"]]);
  h.resolveRequest(id("p4"), true);
  assert.deepEqual(asks(), [["p1", "approved"], ["p4", "approved"], ["p5", "denied"]], "answered ones stay as a record");
});

test("Energy and Energy II: +1 Max Exertion each; Energy II needs Energy", async () => {
  const { lottery, abilityInfo } = await import("../public/js/engine/abilities.js");
  const c = withWil(make("En"), [4, 4, 4, 4]); // WIL 4: 2 Exertion
  assert.equal(exertionMax(c), 2);
  assert.equal(abilityInfo("energy").name, "Energy");
  const ids = (x) => lottery(x).map((e) => e.id);
  assert.ok(ids(c).includes("energy"), "WIL 4 puts Energy in the draw");
  assert.ok(!ids(c).includes("energy-2"), "Energy II waits for Energy");
  const noWil = make("NoWil");
  noWil.skills.Athletics = 1;
  noWil.attributes.WIL.visible = false;
  assert.ok(!ids(noWil).includes("energy"), "not in the draw until Willpower is found");
  c.abilities = [{ id: "energy", name: "Energy" }];
  assert.equal(exertionMax(c), 3);
  c.attributes.WIL.dice = [4, 4, 4, 4, 4].slice(0, 4).map(() => 6).concat([]); // WIL 5+
  assert.ok(ids(c).includes("energy-2"));
  c.abilities.push({ id: "energy-2", name: "Energy II" });
  assert.equal(exertionMax(c), Math.floor(attributeRating(c, "WIL") / 2) + 2);
});
