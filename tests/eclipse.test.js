// Solar Eclipse (Jason, 2026-12-26; engine/eclipse.js, LobbyHost ghostSend).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ECLIPSE, SOLAR_ECLIPSE, eclipsed, eclipseTargets } from "../public/js/engine/eclipse.js";
import { hallucinates, tickGhostQueue, newGhostClock } from "../public/js/engine/hallucinations.js";

test("half of its owner's hallucinations, nobody else's", () => {
  const own = { abilities: [{ id: SOLAR_ECLIPSE }] };
  assert.equal(eclipsed(own, () => 0.49), true); assert.equal(eclipsed(own, () => 0.5), false);
  assert.equal(eclipsed({ abilities: [] }, () => 0), false);
});

test("any other connected, living PC, each equally likely", () => {
  const players = ["a", "b", "c", "d", "e"].map((id) => ({ id, online: id !== "d" })), chars = { a: {}, b: {}, c: {}, d: {}, e: { deceased: true } };
  const first = { b: 0, c: 0 };
  for (let i = 0; i < 4000; i += 1) { const t = eclipseTargets("a", players, chars); assert.deepEqual([...t].sort(), ["b", "c"]); first[t[0]] += 1; }
  assert.ok(Math.abs(first.b - 2000) < 200);
});

test("someone without Ghost Eyes gets only what is sent: their clock never picks one", () => {
  const c = newGhostClock(); c.queue.push("x");
  for (let i = 0; i < 50; i += 1) assert.deepEqual(tickGhostQueue(c, { playMs: null, nul: 1, pick: () => "y" }), []);
  assert.deepEqual(c.queue, ["x"]);
  assert.equal(hallucinates({}), false); assert.equal(hallucinates({ ghostSent: true }), true);
});

const room = async (answers) => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.addEventListener ||= () => {};
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({}); h.code = `R${Math.random().toString(36).slice(2, 7)}`; h.sent = []; h.broadcast = () => {}; h.save = () => {};
  h.send = (m, to) => { h.sent.push({ ...m, to }); if (m.type === "ghost-offer" && to in answers && answers[to] != null) queueMicrotask(() => h.fromPlayer(to, { type: "ghost-answer", key: m.key, ok: answers[to] })); };
  h.players = ["p1", "p2", "p3"].map((id) => ({ id, name: id, online: true })); h.characters = {};
  for (const [id, name] of [["p1", "Gw"], ["p2", "Al"], ["p3", "Bo"]]) h.characters[id] = createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters.p1.cybernetics = { "ghost-eye": 1 }; h.characters.p1.abilities = [{ id: SOLAR_ECLIPSE }];
  return h;
};

test("the GM's computer: the first who can have it takes it, and the owner's phone lets go", async () => {
  const h = await room({ p2: false, p3: true });
  await h.ghostSend("p1", { key: "k", id: "ants" });
  assert.deepEqual(h.sent.filter((m) => m.type === "ghost-result").map((m) => [m.to, m.sent]), [["p1", true]]);
  assert.deepEqual(h.sent.filter((m) => m.type === "ghost-take").map((m) => [m.to, m.id, m.by]), [["p3", "ants", "p1"]]);
  assert.equal(h.characters.p3.ghostSent, true); assert.ok(!h.characters.p2.ghostSent);
  // It counts as theirs, and only the GM reads who sent it.
  h.fromPlayer("p3", { type: "hallucination", name: "Tiny ants", by: "p1" });
  assert.match(h.inbox.at(-1).text, /^Bo just hallucinated: Tiny ants \(sent by Gw's Solar Eclipse\)$/); assert.equal(h.inbox.at(-1).to, "gm");
  h.fromPlayer("p2", { type: "hallucination", name: "Tiny ants" });
  assert.ok(!h.inbox.some((e) => e.from === "p2"));
});

test("nobody can have it: it stays. Without the Ability, nothing is sent", async () => {
  const h = await room({ p2: false, p3: false });
  await h.ghostSend("p1", { key: "k", id: "ants" });
  assert.deepEqual(h.sent.filter((m) => m.type !== "ghost-offer").map((m) => [m.type, m.sent]), [["ghost-result", false]]);
  h.sent = []; await h.ghostSend("p2", { key: "k2", id: "ants" });
  assert.deepEqual(h.sent, []);
  assert.ok(ECLIPSE.allMs < ECLIPSE.waitMs);
});
