// What the GM's computer tells a stream overlay (Jason, 2026-12-18): skill checks and public cards, never anything private.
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

function host() {
  const h = new LobbyHost({});
  h.code = `S${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ m: JSON.parse(JSON.stringify(m)), to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters = { p1: mk("Tess"), p2: mk("Rook") };
  return h;
}
const events = (h) => h.sent.filter((x) => x.m.type === "stream-event");
const ask = (h, opts) => { h.sendCheck("p1", opts); return h.sent.filter((x) => x.m.type === "check").at(-1).m.check; };
const answer = (h, check, value = 1) => h.fromPlayer("p1", { type: "check-result", id: check.id, throws: [check.pool.map(() => value)] });

test("a finished check goes to stream overlays only: dice, parts, total, Difficulty and result, not the GM's words", () => {
  const h = host();
  const check = ask(h, { attr: "PER", skill: "Awareness", dc: 5, text: "Spot Mara's secret" });
  assert.equal(events(h).length, 0, "nothing until it's rolled");
  answer(h, check);
  const [{ m, to }] = events(h);
  assert.equal(to, "watch");
  assert.equal(m.playerId, "p1");
  assert.deepEqual(m.rolls, [{ sides: check.pool, values: check.pool.map(() => 1) }]);
  assert.equal(m.difficulty, 5);
  assert.equal(m.kept.reduce((a, b) => a + b, 0) + m.skillValue + m.mods.reduce((a, [, v]) => a + v, 0), m.total, "the parts add up");
  assert.ok(m.kind);
  assert.ok(!JSON.stringify(m).includes("secret"));
});
test("secret Difficulty: the result shows, the number never leaves (players' offers either)", () => {
  const h = host();
  h.secretDc = true;
  const check = ask(h, { attr: "PER", skill: "Awareness", dc: 777 });
  assert.equal(check.secret, true);
  answer(h, check);
  const [{ m }] = events(h);
  assert.equal(m.difficulty, null);
  assert.equal(m.kind, "crit-lose");
  assert.ok(!JSON.stringify(m).includes("777"));
  h.secretDc = false;
  assert.equal(ask(h, { attr: "PER", dc: 9 }).secret, undefined);
  h.secretDc = true;
  assert.equal(ask(h, { attr: "PER", dc: 0 }).secret, undefined, "an open roll has no Difficulty to hide");
});
test("self-checks, Insight and Null stay off the stream; typed-in totals go without dice", () => {
  const h = host();
  answer(h, ask(h, { attr: "PER", skill: "Awareness", self: true }));
  h.characters.p1.attributes.NUL = { dice: [4], visible: true };
  answer(h, ask(h, { attr: "NUL", dc: 5 }));
  assert.equal(events(h).length, 0);
  const check = ask(h, { attr: "PER", dc: 5 });
  h.fromPlayer("p1", { type: "check-result", id: check.id, total: 12 });
  assert.deepEqual([events(h)[0].m.rolls, events(h)[0].m.total, events(h)[0].m.kind], [[], 12, "crit-win"]);
});
test("cards: gifts without notes; items and Yomi never; the GM's switch turns them off", () => {
  const h = host();
  h.give("p1", "Reverence", 1, "for the hidden thing");
  h.give("p1", "Item", 1, "Stolen key");
  h.give("p1", "Yomi", 5);
  h.give("p1", "Award", 1, "Hero of Pier 9");
  assert.deepEqual(events(h).map((x) => [x.m.kind, x.m.text]), [["Reverence", undefined], ["Award", "Hero of Pier 9"]]);
  assert.ok(events(h).every((x) => x.to === "watch"));
  h.sent = [];
  h.setStreamShow("cards", false);
  h.give("p1", "XP", 3);
  h.milestoneComplete();
  assert.equal(events(h).length, 0);
  h.setStreamShow("cards", true);
  h.milestoneComplete();
  assert.deepEqual(events(h).map((x) => [x.m.what, x.m.playerId]), [["milestone", "p1"], ["milestone", "p2"]]);
});
