// Jason, 2026-12-15: "I just gave a newbie character 20 Milestones. i only chose XP. At a certain point it no longer
// offered me any ability choices ... check that balls are "reset" each new Milestone award."
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
globalThis.addEventListener ||= () => {};
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, refreshOffers, applyMilestoneChoice } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { ownsAbility } = await import("../public/js/engine/abilities.js");

const newbie = () => createCharacter({ name: "Nub", race: RACES[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"] });

function host(c) {
  const h = new LobbyHost({});
  h.code = `B${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.save = () => {}; h.broadcast = () => {}; h.onChange = () => {};
  h.players = [{ id: "p1", name: "Jo" }];
  h.characters = { p1: c };
  return h;
}

test("20 awards in a row, none answered yet: every one still offers three Abilities", () => {
  const c = newbie();
  const h = host(c);
  for (let i = 0; i < 20; i++) h.milestoneComplete();
  assert.equal(c.pendingMilestones.length, 20);
  assert.ok(c.pendingMilestones.every((m) => !m.options), "nothing is drawn until it's opened (Jason, 2026-12-22)");
  while (c.pendingMilestones) {
    const m = c.pendingMilestones[0];
    h.openMilestone("p1", m.n);
    assert.equal(m.options.length, 3, `Milestone ${m.n} offers ${m.options.length}`);
    h.chooseMilestone("p1", { n: m.n, pick: "xp" });
  }
});

test("taking XP every time keeps the offers coming", () => {
  const c = newbie();
  const h = host(c);
  for (let i = 0; i < 20; i++) {
    h.milestoneComplete();
    const m = c.pendingMilestones.at(-1);
    h.openMilestone("p1", m.n);
    assert.equal(m.options.length, 3, `Milestone ${m.n}`);
    h.chooseMilestone("p1", { n: m.n, pick: "xp" });
  }
  assert.equal(c.pendingMilestones, undefined);
});

test("an Ability taken on one card is swapped out of the others", () => {
  const c = newbie();
  const h = host(c);
  for (let i = 0; i < 6; i++) h.milestoneComplete();
  // The same Ability on two waiting cards (it can happen now): take it on the first.
  const first = c.pendingMilestones[0], other = c.pendingMilestones[1];
  h.openMilestone("p1", first.n);
  other.options = [...first.options]; // an award from before 2026-12-22, drawn when it was given
  const id = first.options[0];
  h.chooseMilestone("p1", { n: first.n, pick: id });
  assert.ok(ownsAbility(c, id));
  for (const m of c.pendingMilestones) assert.ok(!m.options?.includes(id), `still on Milestone ${m.n}`);
  assert.equal(new Set(other.options).size, other.options.length, "no repeats on a card");
});

test("refreshOffers drops an owned offer when there's nothing to swap in, and an Ability can't be taken twice", () => {
  const c = newbie();
  c.abilities = [{ name: "Owned" }];
  c.pendingMilestones = [{ n: 1, options: ["Owned"], locked: [0] }];
  refreshOffers(c, () => 0.5);
  assert.ok(!c.pendingMilestones[0].options.includes("Owned"));
  assert.equal(c.pendingMilestones[0].locked, undefined);
  c.pendingMilestones = [{ n: 2, options: ["Owned"] }];
  assert.equal(applyMilestoneChoice(c, { n: 2, pick: "Owned" }).ok, false);
});

test("new awards reach the phone even while its own changes wait for the GM's computer", async () => {
  const { LobbyGuest } = await import("../public/js/net/lobby.js");
  const g = new LobbyGuest({ code: "WAIT", name: "Jo", playerId: "p1", onLobby: () => {} });
  g.status = "closed";
  g.characters = { p1: newbie() };
  g.character.xp = 50;
  g.character.pendingMilestones = [{ n: 1, options: ["a", "b", "c"] }];
  await g.chooseMilestone(1, "xp"); // held: picked here, waiting to be confirmed
  clearInterval(g.pumpTimer); g.pumpTimer = null;
  assert.equal(g.held.length, 1);
  // The GM's computer hasn't seen the pick yet, and gives two more awards.
  const gm = newbie();
  gm.pendingMilestones = [{ n: 1, options: ["a", "b", "c"] }, { n: 2, options: ["d"] }, { n: 3, options: ["e"] }];
  g.receive({ type: "lobby", players: [], characters: { p1: gm } });
  assert.deepEqual(g.character.pendingMilestones.map((m) => m.n), [2, 3], "the new ones show; the one picked here stays picked");
  assert.ok(g.character.xp > 50, "this phone's own changes stay");
});
