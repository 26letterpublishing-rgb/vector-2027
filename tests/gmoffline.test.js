// Jason, 2026-12-15: "There are a ton of things the players get stuck at while the GM connection is lost ... Can those
// things be smoothed over somehow?" Things the phone can finish itself are done there and sent later; things only the
// GM's computer can do wait for it, and the player is told. Nothing is lost.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
globalThis.addEventListener ||= () => {};
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, LobbyGuest, applyMilestoneChoice } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");

const made = () => createCharacter({ name: "Ivy", race: RACES[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"] });

// A phone with no connection to the GM's computer, holding its own copy of the character.
function offlinePhone(handlers = {}) {
  const g = new LobbyGuest({ code: `O${Math.random().toString(36).slice(2, 6)}`, name: "Jo", playerId: "p1", ...handlers });
  g.status = "closed";
  g.characters = { p1: made() };
  return g;
}
const stop = (g) => { clearInterval(g.pumpTimer); g.pumpTimer = null; };

function host(c) {
  const h = new LobbyHost({});
  h.code = `H${Math.random().toString(36).slice(2, 6)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.save = () => {}; h.broadcast = () => {}; h.onChange = () => {};
  h.players = [{ id: "p1", name: "Jo" }];
  h.characters = { p1: c };
  return h;
}

test("a check result rolled while the GM is away is kept, not lost", async () => {
  const g = offlinePhone();
  const r = await g.sendCheckResult("chk-1", [3, 2]);
  assert.deepEqual(r, { held: true });
  assert.equal(g.held.length, 1);
  assert.equal(g.held[0].type, "check-result");
  assert.equal(g.held[0].id, "chk-1");
  stop(g);
});

test("a Reverence spend is kept too (it used to come back for free)", async () => {
  const g = offlinePhone();
  g.character.reverence = 4; g.character.reverenceUnlocked = true;
  await g.spendReverence(2, "reroll");
  assert.equal(g.character.reverence, 2, "taken on the phone at once");
  assert.equal(g.held[0].type, "spend-reverence");
  // The GM's computer gets it later and takes it once, however often it arrives.
  const gmCopy = made(); gmCopy.reverence = 4; gmCopy.reverenceUnlocked = true;
  const h = host(gmCopy);
  h.fromPlayer("p1", g.held[0]);
  h.fromPlayer("p1", g.held[0]);
  assert.equal(gmCopy.reverence, 2);
  assert.ok(h.sent.some((m) => m.type === "held-ack"));
  stop(g);
});

test("a Milestone reward picked while the GM is away shows at once, and the GM's computer agrees", async () => {
  let done = null;
  const g = offlinePhone({ onMilestoneDone: (m) => { done = m; } });
  g.character.xp = 0;
  g.character.pendingMilestones = [{ n: 1, options: ["x", "y"] }];
  await g.chooseMilestone(1, "xp");
  assert.equal(done?.n, 1);
  assert.equal(g.character.pendingMilestones, undefined, "the reward is taken here");
  const xpHere = g.character.xp;
  assert.ok(xpHere > 0);
  const gmCopy = made(); gmCopy.xp = 0; gmCopy.pendingMilestones = [{ n: 1, options: ["x", "y"] }];
  const h = host(gmCopy);
  h.fromPlayer("p1", g.held[0]);
  assert.equal(gmCopy.xp, xpHere, "the same XP on the GM's computer");
  assert.equal(gmCopy.pendingMilestones, undefined);
  stop(g);
});

test("the Milestone step refuses what the GM's computer would refuse", () => {
  const c = made();
  assert.equal(applyMilestoneChoice(c, { n: 3, pick: "xp" }).ok, false, "no such reward");
  c.pendingMilestones = [{ n: 3, options: ["a"] }];
  assert.equal(applyMilestoneChoice(c, { n: 3, pick: "zzz" }).ok, false, "not an offer");
});

test("Milestone rewards are chosen in the order received (Jason, 2026-12-20)", () => {
  const c = made();
  c.xp = 0;
  // A Milestone of their own (2.01) came before the party's third.
  c.pendingMilestones = [{ n: 2, options: ["a"] }, { n: 2.01, xp: 2, personal: true, options: ["b"] }, { n: 3, options: ["d"] }];
  const h = host(c);
  h.fromPlayer("p1", { type: "milestone-choice", n: 3, pick: "xp" });
  h.fromPlayer("p1", { type: "milestone-choice", n: 2.01, pick: "b" });
  h.fromPlayer("p1", { type: "milestone-reroll", n: 3 });
  assert.equal(c.pendingMilestones.length, 3, "skipping ahead does nothing");
  assert.equal(c.xp, 0);
  for (const n of [2, 2.01, 3]) h.fromPlayer("p1", { type: "milestone-choice", n, pick: "xp" });
  assert.equal(c.pendingMilestones, undefined, "in order, all three go through");
});

test("only the GM's computer can do it: it waits, and the player is told", async () => {
  const told = [];
  const g = offlinePhone({ onQueued: (t) => told.push(t) });
  await g.superiorReverence();
  await g.net("claim", { taskId: "t1" });
  await g.request("rest", { hours: 8 });
  await g.bmBuy("knife");
  assert.deepEqual(g.held.map((m) => m.type), ["superior-reverence", "net", "request", "bm-buy"]);
  assert.equal(told.length, 4);
  assert.match(told[0], /^Superior Reverence goes through as soon as the GM's computer is back\.$/);
  assert.match(told[2], /request to rest/);
  stop(g);
});

test("the backstory and a message to the GM wait too", async () => {
  const told = [];
  const g = offlinePhone({ onQueued: (t) => told.push(t) });
  await g.setBackstory("Grew up near the docks.");
  assert.match(g.character.backstory, /docks/);
  await g.messageGm("Back in 5");
  assert.deepEqual(g.held.map((m) => m.type), ["set-backstory", "gm-message"]);
  assert.match(told[0], /^Your message goes through/);
  stop(g);
});

test("the GM going offline mid-send keeps the change (the 409 answer used to drop it)", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 409, json: async () => ({ error: "The GM is not connected." }) });
  try {
    const errors = [];
    const g = new LobbyGuest({ code: "LATE", name: "Jo", playerId: "p1", gmLive: () => true, onError: (t) => errors.push(t) });
    g.characters = { p1: made() };
    g.character.xp = 20;
    await g.spendXp({ type: "skill", skill: "Computers" });
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(errors, [], "no error shown");
    assert.equal(g.held.length, 1, "kept, to send again");
    stop(g);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Revered Advancement tapped on the phone reaches the GM's computer", async () => {
  const g = offlinePhone({ onQueued() {} });
  await g.reveredAdvancement();
  const c = made(); c.abilities = [{ id: "revered-advancement" }]; c.reverence = 8;
  const h = host(c);
  h.fromPlayer("p1", g.held[0]);
  assert.equal(c.reverence, 0);
  assert.equal(c.pendingMilestones.length, 1);
  stop(g);
});
