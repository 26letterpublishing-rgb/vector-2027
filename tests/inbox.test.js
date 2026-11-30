// The GM's inbox: messages both ways, self-checks, requests (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, REQUEST_ACTIONS } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES, skillFamily } = await import("../public/js/engine/creation.js");
const { newDiceRun, addThrow } = await import("../public/js/engine/abilities.js");
const { cleanInbox, inboxEntry } = await import("../public/js/engine/inbox.js");

function host() {
  const h = new LobbyHost({});
  h.code = `I${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.players = [{ id: "p1", name: "Jo" }];
  const c = createCharacter({ name: "Tess", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters = { p1: c };
  return { h, c };
}

test("players and the GM message each other; the inbox keeps both, unread until opened", () => {
  const { h } = host();
  h.fromPlayer("p1", { type: "gm-message", text: "  Can I search the desk?  " });
  assert.equal(h.inbox.length, 1);
  assert.equal(h.inbox[0].text, "Can I search the desk?");
  assert.equal(h.inbox[0].fromName, "Tess");
  assert.equal(h.inboxUnread, 1);
  h.fromPlayer("p1", { type: "gm-message", text: "   " });
  assert.equal(h.inbox.length, 1, "empty messages are ignored");
  assert.equal(h.message("p1", "Yes. Roll for it."), 1);
  assert.equal(h.sent.at(-1).type, "message");
  assert.equal(h.inbox.at(-1).from, "gm");
  assert.equal(h.inboxUnread, 1, "what the GM sent isn't 'new'");
  h.markInboxRead();
  assert.equal(h.inboxUnread, 0);
  // Saved per room.
  const again = new LobbyHost({});
  again.code = h.code;
  assert.equal(again.inbox.length, 2);
});

test("a self-check comes back to the player as a check, and its result lands in the GM's inbox", () => {
  const { h, c } = host();
  c.attributes[skillFamily("Awareness")].visible = true;
  h.fromPlayer("p1", { type: "self-check", skill: "Awareness" });
  const sent = h.sent.find((m) => m.type === "check");
  assert.ok(sent?.check.self, "the check is marked as the player's own");
  assert.equal(sent.check.attr, skillFamily("Awareness"));
  h.fromPlayer("p1", { type: "self-check", skill: "Awareness" });
  assert.equal(h.checks.filter((k) => k.self && k.status === "waiting").length, 1, "a new one replaces the one still waiting");
  const sentAgain = h.sent.filter((m) => m.type === "check").at(-1);
  sent.check = sentAgain.check;
  const run = newDiceRun(sent.check.pool, sent.check.pool.map(() => sent.check.attr));
  addThrow(run, c, sent.check.pool.map(() => 1));
  h.checkResult("p1", { id: sent.check.id, results: run.values, throws: run.throws.map((t) => t.results) });
  const entry = h.inbox.find((e) => e.kind === "self-check");
  assert.ok(entry);
  assert.equal(entry.check.skill, "Awareness");
  assert.equal(entry.check.total, h.checks[0].total);
  // Not a Skill they have, or a hidden Attribute: no check.
  h.fromPlayer("p1", { type: "self-check", skill: "Gambling" });
  assert.equal(h.sent.filter((m) => m.type === "check").length, 2);
});

test("a self-check on a Skill whose Attribute is still hidden is refused with a reason", () => {
  const { h, c } = host();
  c.attributes[skillFamily("Melee")].visible = false;
  h.fromPlayer("p1", { type: "self-check", skill: "Melee" });
  assert.equal(h.sent.at(-1).type, "error");
  assert.equal(c.attributes[skillFamily("Melee")].visible, false, "a self-check never reveals an Attribute");
});

test("requests wait for approve / deny; approving runs the action and tells the player", () => {
  const { h } = host();
  h.fromPlayer("p1", { type: "request", action: "nap" });
  assert.equal(h.inbox.length, 0, "unknown requests are ignored");
  let ran = 0;
  REQUEST_ACTIONS.nap = { label: "a short nap", approve: () => { ran += 1; return "An hour passes."; } };
  try {
    h.fromPlayer("p1", { type: "request", action: "nap" });
    h.fromPlayer("p1", { type: "request", action: "nap" });
    assert.equal(h.inbox.length, 1, "not twice while one is waiting");
    const id = h.inbox[0].id;
    assert.equal(h.inbox[0].request.status, "pending");
    assert.equal(h.resolveRequest(id, true), true);
    assert.equal(ran, 1);
    assert.equal(h.inbox[0].request.status, "approved");
    assert.match(h.sent.at(-1).text, /approved your request: a short nap\. An hour passes\./);
    assert.equal(h.resolveRequest(id, false), false, "already answered");
    h.fromPlayer("p1", { type: "request", action: "nap" });
    h.resolveRequest(h.inbox.at(-1).id, false);
    assert.equal(ran, 1);
    assert.match(h.sent.at(-1).text, /denied/);
    h.clearInbox();
    assert.equal(h.inbox.length, 0);
  } finally { delete REQUEST_ACTIONS.nap; }
});

test("stored inboxes are cleaned", () => {
  assert.deepEqual(cleanInbox("nope"), []);
  const e = inboxEntry({ from: "p1", text: "x".repeat(900), kind: "weird" });
  const [back] = cleanInbox([e, null, { no: "id" }]);
  assert.equal(back.text.length, 400);
  assert.equal(back.kind, "message");
  assert.equal(back.unread, true);
});

test("a typed result (physical dice, all the math by hand) is taken as the total, marked typed", () => {
  const { h, c } = host();
  h.sendCheck("p1", { attr: "CHA", dc: 10 });
  const sent = h.sent.find((m) => m.type === "check");
  h.checkResult("p1", { id: sent.check.id, total: 12 });
  assert.equal(h.checks[0].total, 12);
  assert.equal(h.checks[0].typed, true);
  assert.equal(h.checks[0].success, true);
  h.sendCheck("p1", { attr: "CHA" });
  const again = h.sent.filter((m) => m.type === "check").at(-1);
  h.checkResult("p1", { id: again.check.id, total: "nope" });
  assert.equal(h.checks[0].status, "waiting", "not a number: ignored");
  void c;
});
