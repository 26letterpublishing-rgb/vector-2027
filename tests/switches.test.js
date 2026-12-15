// Switches (Jason, 2026-12-14): GM-only on/off flags. A Network step turns one on or off when it's done
// (or an NPC completes it), a Keyword check when someone passes it; a Keyword can wait for one; ::Switch:NAME::
// in the script is a toggle chip.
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
const SW = await import("../public/js/engine/switches.js");
const S = await import("../public/js/engine/story.js");
const { exportChain, parseChainFile } = await import("../public/js/engine/chainfile.js");
const { lineTokens, chipText, scriptPatch } = await import("../public/js/engine/signalhunter.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");

const pc = (name) => ({ ...createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] }), karma: 0 });
function host() {
  const h = new LobbyHost({});
  h.code = `W${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.characters = { p1: pc("Tess"), p2: pc("Rook") };
  return h;
}

test("names: capitals and extra spaces don't matter; on/off is kept with when it changed", () => {
  assert.equal(SW.switchName("  van   spotted "), "VAN SPOTTED");
  assert.equal(SW.switchName("a::b<c>"), "ABC");
  assert.equal(SW.cleanSwitchAction({ name: "x", to: "sideways" }).to, "on");
  assert.equal(SW.cleanSwitchAction({ name: " " }), null);
  const story = S.cleanStory(null);
  assert.equal(SW.setSwitch(story, "dock burned", true), true);
  assert.equal(SW.setSwitch(story, "DOCK BURNED", true), false, "already on");
  assert.ok(SW.isSwitchOn(story, "Dock Burned"));
  assert.equal(SW.setSwitch(story, "dock burned", false), true);
  assert.equal(SW.isSwitchOn(story, "DOCK BURNED"), false);
  assert.deepEqual(Object.keys(S.cleanStory(story).switches), ["DOCK BURNED"], "kept when the story is saved");
});

test("Keywords keep Only if switch / On success, turn; the script's switch chip", () => {
  const story = S.cleanStory({ keywords: [
    { id: "a", keyword: "SPOT VAN", attr: "PER", skill: "Awareness", dc: 12, reward: { kind: "message", text: "A van." }, turns: { name: "van spotted", to: "on" } },
    { id: "b", keyword: "FOLLOW", attr: "DEX", dc: 14, reward: { kind: "message", text: "You tail it." }, onIf: "van spotted" },
    { id: "c", keyword: "MECH", does: "file", type: "encounter", onIf: "mech sent", turns: { name: "ignored" } },
  ] });
  assert.deepEqual(story.keywords[0].effects[1], { kind: "switch", amount: 1, text: "", name: "VAN SPOTTED", to: "on" }, "an old On success, turn is ON SUCCESS 2");
  assert.equal(story.keywords[1].onIf, "VAN SPOTTED");
  assert.equal(story.keywords[2].onIf, "MECH SENT");
  assert.equal(story.keywords[2].turns ?? story.keywords[2].effects, undefined, "a file Keyword has no success");
  assert.deepEqual(SW.switchNames(story), ["MECH SENT", "VAN SPOTTED"]);
  assert.deepEqual(SW.switchNames({ ...story, chapters: [{ text: "Burn it ::Switch: dock burned ::" }] }), ["DOCK BURNED", "MECH SENT", "VAN SPOTTED"], "a chip in the script counts too");
  const pieces = S.scriptPieces({ id: "c1", text: `If they burn it: ${S.switchChip("dock burned")} then ::Keyword:FOLLOW::` });
  assert.deepEqual(pieces[1].chip, { type: "switch", name: "DOCK BURNED" });
  assert.equal(pieces[3].chip.type, "keyword");
  // A Signal Hunter leak shows switches too (Jason, 2026-12-14).
  assert.ok(lineTokens("Burn it ::Switch:DOCK BURNED:: now").some((t) => t.chip?.type === "switch"));
  const on = (n) => n === "DOCK BURNED";
  assert.equal(chipText({ type: "switch", name: "DOCK BURNED" }, undefined, on), "Switch: DOCK BURNED · ON");
  assert.equal(chipText({ type: "switch", name: "MECH SENT" }, undefined, on), "Switch: MECH SENT · off");
  assert.equal(chipText({ type: "keyword", keyword: "FOLLOW" }, () => ({ attr: "DEX", skill: "", dc: 14, onIf: "VAN SPOTTED" })), "DEX / 14 · only if VAN SPOTTED");
  assert.equal(chipText({ type: "keyword", keyword: "MECH" }, () => ({ onIf: "MECH SENT" })), "Keyword: MECH · only if MECH SENT");
  assert.equal(chipText({ type: "keyword", keyword: "SPOT" }, () => ({ attr: "PER", skill: "Awareness", dc: 12, turns: { name: "VAN SPOTTED", to: "on" } })), "PER + Awareness / 12 · success turns on VAN SPOTTED");
  const patch = scriptPatch("Burn it ::Switch:DOCK BURNED::", { computers: 10, switchOn: on });
  assert.ok(patch.lines.flat().some((t) => t.check === "Switch: DOCK BURNED · ON"), "all readable at Computers 10");
});

test("a Network step turns its switch on when it's approved, and a chain file keeps it", () => {
  const h = host();
  assert.equal(h.netSendTask({ spec: { teaser: "Hold the door.", text: "Hold it.", karma: 5, sw: { name: "courier job done", to: "on" } }, target: "p1" }), "");
  const t = h.characters.p1.netTasks.find((x) => x.teaser === "Hold the door.");
  assert.deepEqual(t.sw, { name: "COURIER JOB DONE", to: "on" });
  assert.equal(h.playerView(h.characters.p1).net.tasks[0].sw, undefined, "players never see it");
  h.fromPlayer("p1", { type: "net", op: "claim", id: t.id });
  t.claimedAt -= 60000;
  h.fromPlayer("p1", { type: "net", op: "done", id: t.id });
  assert.equal(SW.isSwitchOn(h.story, "COURIER JOB DONE"), false, "not until the GM approves");
  h.resolveRequest(h.inbox.find((e) => e.request?.action === "net-task").id, true);
  assert.ok(SW.isSwitchOn(h.story, "COURIER JOB DONE"));
  assert.ok(h.inbox.some((e) => e.text.includes("Switch COURIER JOB DONE is on") && !e.unread));
  const { chain } = parseChainFile(JSON.stringify(exportChain("X", [{ teaser: "A", text: "a", karma: 1, sw: { name: "mech sent", to: "off" } }]).file));
  assert.deepEqual(chain.steps[0].sw, { name: "MECH SENT", to: "off" });
});

test("NPC completed this flips the missed step's switch (here: off)", () => {
  const h = host();
  SW.setSwitch(h.story, "MECH SENT", true);
  h.saveStory();
  h.netSendTask({ spec: { teaser: "Sabotage the drone.", text: "Do it.", karma: 5, sw: { name: "MECH SENT", to: "off" } }, target: "p1", steps: [{ teaser: "Run.", text: "Go.", karma: 1, to: "any" }] });
  const t = h.characters.p1.netTasks.find((x) => x.teaser === "Sabotage the drone.");
  h.fromPlayer("p1", { type: "net", op: "claim", id: t.id });
  h.fromPlayer("p1", { type: "net", op: "abandon", id: t.id });
  const entry = h.inbox.find((e) => e.net?.kind === "chain");
  assert.ok(entry, "the inbox asks about the broken chain");
  h.netChainDecision(entry.id, true);
  assert.equal(SW.isSwitchOn(h.story, "MECH SENT"), false);
});

test("passing a Keyword check turns its switch; failing doesn't", () => {
  const h = host();
  h.story = S.cleanStory({ keywords: [{ id: "a", keyword: "SPOT VAN", attr: "PER", dc: 1, reward: { kind: "message", text: "A van." }, turns: { name: "VAN SPOTTED", to: "on" } }] });
  assert.equal(h.sendKeyword("p1", "SPOT VAN"), 1);
  const check = h.sent.find((m) => m.type === "check").check;
  h.checkResult("p1", { id: check.id, results: check.pool, throws: [check.pool] });
  assert.ok(SW.isSwitchOn(h.story, "VAN SPOTTED"));
  const h2 = host();
  h2.story = S.cleanStory({ keywords: [{ id: "a", keyword: "SPOT VAN", attr: "PER", dc: 9999, reward: { kind: "message", text: "A van." }, turns: { name: "VAN SPOTTED", to: "on" } }] });
  h2.sendKeyword("p1", "SPOT VAN");
  const c2 = h2.sent.find((m) => m.type === "check").check;
  h2.checkResult("p1", { id: c2.id, results: c2.pool.map(() => 1), throws: [c2.pool.map(() => 1)] });
  assert.equal(SW.isSwitchOn(h2.story, "VAN SPOTTED"), false);
});
