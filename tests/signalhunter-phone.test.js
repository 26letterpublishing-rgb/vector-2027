// Signal Hunter hacks (Jason, 2026-12-07): Read Receipts and Leaked Script (engine/signalhunter.js,
// LobbyHost in net/lobby.js).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const SH = await import("../public/js/engine/signalhunter.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");

const hunter = (ids = [], computers = 4) => ({ name: "Kai", abilities: ids.map((id) => ({ id })), skills: { Computers: computers } });
const NOTES = Array.from({ length: 10 }, (_, i) => `Line ${i} the guard by the door talks about the ::PER + Awareness / 14:: vault code and more words here`).join("\n");

test("Leaked Script: each point of Computers makes 10% of the words readable, all at 10", () => {
  for (let level = 0; level <= 12; level += 1) {
    const p = SH.scriptPatch(NOTES, { seed: 42, computers: level });
    const readable = p.lines.flat().filter((t) => t.noise == null).length;
    assert.equal(readable, Math.round(p.words * Math.min(10, level) / 10), `Computers ${level}`);
    assert.equal(p.readable, readable);
    assert.ok(p.lines.length >= 1 && p.lines.length <= SH.PATCH_LINES);
  }
  const all = SH.scriptPatch(NOTES, { seed: 3, computers: 10 });
  assert.ok(all.lines.flat().every((t) => t.noise == null));
  assert.equal(SH.readableFraction(4), 0.4);
});

test("Leaked Script: the same seed gives the same patch; static never carries the hidden word", () => {
  const a = SH.scriptPatch(NOTES, { seed: 7, computers: 5 });
  assert.deepEqual(a, SH.scriptPatch(NOTES, { seed: 7, computers: 5 }));
  const none = SH.scriptPatch("secret plan alpha", { seed: 1, computers: 0 });
  assert.ok(!JSON.stringify(none).includes("secret"));
  assert.equal(SH.scriptPatch("  \n\n ", { seed: 1, computers: 5 }), null, "no notes: nothing leaks");
});

test("Leaked Script: a readable check chip leaks as its check; a keyword chip shows its check", () => {
  const p = SH.scriptPatch("Open ::PER + Awareness / 14:: and ::Keyword:SPOT CROWN::", { seed: 1, computers: 10, keywordCheck: (n) => (n === "SPOT CROWN" ? { attr: "INT", skill: "Computers", dc: 9 } : null) });
  assert.deepEqual(p.lines[0].map((t) => t.check ?? t.text), ["Open", "PER + Awareness / 14", "and", "INT + Computers / 9"]);
});

test("Once per session: Read Receipts and Leaked Script each work once, and again next session", () => {
  const c = hunter([SH.READ_RECEIPTS, SH.LEAKED_SCRIPT]);
  assert.equal(SH.canReadReceipts(c, 1), true);
  assert.equal(SH.startReadReceipts(c, 1, 1000), 1000 + SH.READ_RECEIPTS_MS);
  assert.equal(SH.startReadReceipts(c, 1, 5000), null);
  assert.equal(SH.useLeakScript(c, 1), true);
  assert.equal(SH.useLeakScript(c, 1), false);
  assert.equal(SH.canReadReceipts(c, 2), true);
  assert.equal(SH.canLeakScript(c, 2), true);
  assert.equal(SH.canReadReceipts(hunter([]), 1), false, "only an owner");
  assert.equal(SH.canLeakScript(hunter([SH.READ_RECEIPTS]), 1), false);
});

test("Read Receipts lasts 1 hour of play time", () => {
  const c = hunter([SH.READ_RECEIPTS]);
  SH.startReadReceipts(c, 3, 10_000);
  assert.equal(SH.readReceiptsActive(c, 3, 10_000 + SH.READ_RECEIPTS_MS - 1), true);
  assert.equal(SH.readReceiptsLeft(c, 3, 10_000 + 30 * 60 * 1000), 30 * 60 * 1000);
  assert.equal(SH.readReceiptsActive(c, 3, 10_000 + SH.READ_RECEIPTS_MS), false);
  assert.equal(SH.readReceiptsActive(c, 4, 10_001), false, "a new session ends it");
});

function host() {
  const h = new LobbyHost({});
  h.code = `S${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "A" }, { id: "p2", name: "B" }, { id: "p3", name: "C" }];
  h.characters = { p1: { ...hunter([SH.READ_RECEIPTS, SH.LEAKED_SCRIPT], 6), id: "p1" }, p2: { id: "p2", name: "Bo", abilities: [] }, p3: { id: "p3", name: "Cy", abilities: [] } };
  h.clock = { totalMs: 0, runningSince: null, session: 1, heldByFight: false };
  return h;
}

test("The GM's computer: Read Receipts shows the others' threads live, quietly; once per session", () => {
  const h = host();
  h.fromPlayer("p2", { type: "gm-message", text: "Bo's secret" });
  h.message("p3", "for Cy only");
  h.message("p1", "for Kai");
  h.fromPlayer("p1", { type: "sh-read-receipts" });
  const state = h.sent.filter((m) => m.type === "sh-state" && m.to === "p1").pop();
  assert.deepEqual(state.threads.map((t) => [t.name, t.msgs.map((m) => m.text)]), [["Bo", ["Bo's secret"]], ["Cy", ["for Cy only"]]]);
  const line = h.inbox.find((e) => e.kind === "hack");
  assert.equal(line.unread, false);
  assert.match(line.text, /Kai used Read Receipts/);
  // A new message arrives: pushed to the hacker only, nobody else hears of it.
  h.sent = [];
  h.fromPlayer("p3", { type: "gm-message", text: "Cy writes" });
  assert.deepEqual(h.sent.map((m) => [m.type, m.to]), [["sh-state", "p1"]]);
  assert.equal(h.sent[0].threads[1].msgs.at(-1).text, "Cy writes");
  assert.equal(h.playerView(h.characters.p1).shUses, undefined, "no one else's device learns of it");
  h.sent = [];
  h.fromPlayer("p1", { type: "sh-read-receipts" });
  assert.equal(h.sent.find((m) => m.type === "sh-error")?.to, "p1");
  // An hour of play later it stops.
  h.clock.totalMs = SH.READ_RECEIPTS_MS + 1;
  h.sent = [];
  h.fromPlayer("p2", { type: "gm-message", text: "too late" });
  assert.equal(h.sent.length, 0);
});

test("The GM's computer: Leaked Script sends a patch from the active chapter; no notes means no use spent", () => {
  const h = host();
  h.story = { chapters: [{ id: "c1", name: "Chapter 1", text: "" }], active: "c1", keywords: [] };
  h.fromPlayer("p1", { type: "sh-leak" });
  assert.match(h.sent.find((m) => m.type === "sh-error").text, /Nothing leaks/);
  assert.equal(h.inbox.some((e) => e.kind === "hack"), false);
  h.story = { chapters: [{ id: "c1", name: "Chapter 1", text: NOTES }], active: "c1", keywords: [] };
  h.leakScript("p1", () => 0.5);
  const leak = h.sent.find((m) => m.type === "sh-leak");
  assert.equal(leak.to, "p1");
  assert.equal(leak.readable, Math.round(leak.words * 0.6));
  const alert = h.inbox.find((e) => e.kind === "hack");
  assert.match(alert.text, /^Alert! Kai has hacked into your script!/);
  assert.doesNotMatch(alert.text, /Chapter 1|\d/, "never says which part or how much");
  assert.equal(alert.unread, true, "it lights the Inbox");
  h.sent = [];
  h.fromPlayer("p1", { type: "sh-leak" });
  assert.match(h.sent.find((m) => m.type === "sh-error").text, /used up/);
});
