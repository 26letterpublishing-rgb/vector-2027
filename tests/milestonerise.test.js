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
  const at = (seen, own = 0) => ({ network: newNetwork(), milestonesSeen: seen, record: { own } });
  assert.deepEqual([1, 2, 3, 4].map((d) => milestoneRise(at(6), roll(d))), [0, 1, 1, 2]);
  for (const n of [1, 2, 3, 4, 5]) assert.equal(milestoneRise(at(n), roll(4)), 0);
  assert.equal(milestoneRise(at(4, 1), roll(4)), 0, "4 with the party and 1 alone: their fifth");
  assert.equal(milestoneRise(at(4, 2), roll(4)), 2, "4 with the party and 2 alone: their sixth");
  const top = at(40);
  top.network.vectorScore = 200;
  milestoneRise(top, roll(4));
  assert.equal(top.network.vectorScore, 200, "200% is still the most");
  assert.equal(milestoneRise({ milestonesSeen: 9 }, roll(4)), 0);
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

test("a Milestone earned alone rolls too: the GM's or a Keyword's, and one bought with Reverence", () => {
  const h = new LobbyHost({});
  h.code = `S${Math.random().toString(36).slice(2, 7)}`;
  h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "A" }, { id: "p2", name: "B" }];
  h.characters = { p1: { ...pc("Ash"), reverence: 10 }, p2: pc("Bo") };
  for (let i = 0; i < 5; i += 1) h.milestoneComplete(() => 0.99);
  const { p1, p2 } = h.characters;
  h.keywordMilestone("p1", "SPOT VAN", () => 0.99);
  assert.equal(p1.network.vectorScore, 37);
  h.buyMilestone("p1", p1, 3, "Superior Reverence", () => 0.99);
  assert.equal(p1.network.vectorScore, 39);
  assert.equal(p2.network.vectorScore, 35, "nobody else rolls");
  assert.ok(!h.inbox.some((e) => /vector score/i.test(e.text || "")));
});

test("undoing an item use keeps a Vector Score above 100% (Jason, 2026-12-27: \"Fix the bug\")", async () => {
  const { useItem, undoUse } = await import("../public/js/engine/itemuse.js");
  const undo = (item, extra = {}) => {
    const c = pc("Ash");
    c.network.vectorScore = 140;
    c.items = [item];
    const r = useItem({ party: { p1: c }, userId: "p1", index: 0, rng: () => 0.5, ...extra });
    assert.ok(r.ok, r.error);
    const used = c.network.vectorScore;
    assert.equal(undoUse({ p1: c }, r.use), true);
    return [used, c.network.vectorScore];
  };
  assert.deepEqual(undo({ name: "Vector Score Inhibitor", blackMarket: "vector-inhibitor", amount: 1 }, { choice: "up" }), [150, 140]);
  assert.deepEqual(undo({ name: "Rumor Mill", blackMarket: "rumor-mill", amount: 1 }, { choice: "Vex" }), [140, 140]);
});
