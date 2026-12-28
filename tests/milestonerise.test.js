// Jason, 2026-12-27: "After Milestone 5 each milestone also rolls 1D4 in secret." 1 nothing, 2-3 +1%, 4 +2% to the Vector Score.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter } = await import("../public/js/engine/creation.js");
const { milestoneRise, newNetwork } = await import("../public/js/engine/network.js");

const pc = (name) => createCharacter({ name, race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Medical", "Dodge", "Stealth"] });

test("1D4: 1 nothing, 2 and 3 +1%, 4 +2%, only after Milestone 5", () => {
  const roll = (d) => () => (d - 0.5) / 4;
  assert.deepEqual([1, 2, 3, 4].map((d) => milestoneRise(newNetwork(), 6, roll(d))), [0, 1, 1, 2]);
  for (const n of [1, 2, 3, 4, 5]) assert.equal(milestoneRise(newNetwork(), n, roll(4)), 0);
  const top = { ...newNetwork(), vectorScore: 200 };
  milestoneRise(top, 40, roll(4));
  assert.equal(top.vectorScore, 200, "200% is still the most");
  assert.equal(milestoneRise(undefined, 9, roll(4)), 0);
});

test("Milestone Complete rolls for each living character and tells nobody", () => {
  const h = new LobbyHost({}), said = [];
  h.code = `R${Math.random().toString(36).slice(2, 7)}`;
  h.send = (m) => { said.push(m); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "A" }, { id: "p2", name: "B" }];
  h.characters = { p1: pc("Ash"), p2: { ...pc("Bo"), deceased: true } };
  for (let i = 0; i < 5; i += 1) h.milestoneComplete(() => 0.99);
  assert.equal(h.characters.p1.network.vectorScore, 35, "Milestones 1 to 5: no roll");
  const inbox = h.inbox.length;
  said.length = 0;
  h.milestoneComplete(() => 0.99);
  assert.equal(h.characters.p1.network.vectorScore, 37);
  assert.equal(h.characters.p2.network.vectorScore, 35, "the dead don't roll");
  assert.equal(h.inbox.length, inbox, "nothing in the GM's Inbox");
  assert.ok(!said.some((m) => /vector score/i.test(m.text || "")), "no message to a player");
});
