// Black Market tasks on The Network (Jason, 2026-12-27).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const N = await import("../public/js/engine/networktasks.js");
const { newNetwork } = await import("../public/js/engine/network.js");
const { netResult } = await import("../public/js/net/lobby.js");
const { exportChain, parseChainFile } = await import("../public/js/engine/chainfile.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");

const pc = (abilities = []) => {
  const c = { ...createCharacter({ name: "Tess", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] }), karma: 10, yomi: 1 };
  c.network ||= newNetwork(c);
  c.network.vectorScore = 50;
  c.abilities = abilities.map((id) => ({ id }));
  return c;
};
const spec = { teaser: "Someone has to disappear.", text: "Take them to (street).", karma: 0, market: true, yomi: 3 };
const finish = (c, s, rng, opts = { gm: true }) => {
  const t = N.makeTask(s, { now: 0, words: N.DEMO_WORDS, ...opts });
  t.status = "waiting";
  N.giveTask(c, t);
  const net = N.cleanNetRoom(null);
  return { t, net, done: N.approveTask(net, { p1: c }, "p1", t.id, 0, rng) };
};

test("a Black Market task pays Yomi, or Karma, and raises the Vector Score by 1D4", () => {
  const c = pc();
  const { net } = finish(c, spec, () => 0.99);
  assert.deepEqual([c.yomi, c.karma, c.network.vectorScore, c.yomiUnlocked], [4, 10, 54, true]);
  assert.equal(net.log[0].yomi, 3);
  const d = pc();
  finish(d, { ...spec, karma: 90, yomi: undefined }, () => 0);
  assert.deepEqual([d.yomi, d.karma, d.network.vectorScore], [1, 100, 51]);
});

test("Unwritten and Chaotic Nature don't change the rise; it stops at 200%", () => {
  for (const id of ["ge:unwritten", "ce:chaotic-nature"]) { const c = pc([id]); finish(c, spec, () => 0.5); assert.equal(c.network.vectorScore, 53, id); }
  const c = pc();
  c.network.vectorScore = 199;
  finish(c, spec, () => 0.99);
  assert.equal(c.network.vectorScore, 200);
});

test("only the GM's tasks can be Black Market; a regular one still pays Karma and lowers the score", () => {
  assert.equal(N.makeTask(spec, { now: 0, words: N.DEMO_WORDS }).market, undefined);
  const c = pc();
  finish(c, { teaser: "a", text: "b", karma: 5, yomi: 9 }, () => 0.9);
  assert.deepEqual([c.yomi, c.karma, c.network.vectorScore], [1, 15, 49]);
});

test("the player's view, the full-screen card and saved chains keep it", () => {
  const c = pc();
  N.giveTask(c, N.makeTask(spec, { now: 0, words: N.DEMO_WORDS, gm: true }));
  const v = N.playerTasksView(c, 0).tasks[0];
  assert.deepEqual([v.market, v.yomi, v.text], [true, 3, undefined]);
  assert.equal(N.payText(v), "3 Yomi");
  assert.equal(netResult("done", c.netTasks[0]).yomi, 3);
  const back = parseChainFile(JSON.stringify(exportChain("Job", [spec, { ...spec, yomi: undefined, karma: 40, to: "same" }]).file)).chain.steps;
  assert.deepEqual(back.map((s) => [s.market, s.yomi, s.karma]), [[true, 3, 0], [true, undefined, 40]]);
});
