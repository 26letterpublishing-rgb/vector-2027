// A check Keyword's two ON SUCCESS effects (Jason, 2026-12-14): both start at No Effect; Toggle
// Switch and Milestone join the old rewards; old stories with one reward still load.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanStory, freshStory, cleanEffects, activeEffects, effectText, effectSwitches, readStoryFile, storyFile, EFFECT_KINDS } from "../public/js/engine/story.js";
import { isSwitchOn, switchNames } from "../public/js/engine/switches.js";
import { chipText } from "../public/js/engine/signalhunter.js";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES, STARTING_SKILLS } = await import("../public/js/engine/creation.js");
const { ALL_SKILLS } = await import("../public/js/engine/config.js");
const { newDiceRun, addThrow } = await import("../public/js/engine/abilities.js");

function host() {
  const h = new LobbyHost({});
  h.code = `T${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  const c = createCharacter({ name: "Tess", race: RACES[0], className: CLASSES[0], skills: ALL_SKILLS.slice(0, STARTING_SKILLS) });
  h.characters = { p1: c };
  return { h, c };
}
function phoneRoll(h, check, value) {
  const run = newDiceRun(check.pool, check.pool.map(() => check.attr));
  addThrow(run, h.characters.p1, check.pool.map((s) => Math.min(s, value)));
  h.checkResult("p1", { id: check.id, results: run.values, throws: run.throws.map((t) => t.results) });
}
const kw = (effects, extra = {}) => ({ id: "k1", keyword: "SPOT DUDE", attr: "PER", skill: "Awareness", dc: 2, effects, ...extra });

test("two effects, both No Effect unless set; Toggle Switch and Milestone are choices", () => {
  assert.deepEqual(EFFECT_KINDS, ["none", "message", "XP", "Karma", "Reverence", "Item", "Award", "switch", "milestone"]);
  const s = cleanStory({ keywords: [kw([]), kw([{ kind: "XP", amount: 3 }, { kind: "switch", name: " dude  seen ", to: "off" }, { kind: "Karma" }], { id: "k2", keyword: "B" })] });
  assert.deepEqual(s.keywords[0].effects.map((e) => e.kind), ["none", "none"], "no effects: two No Effects");
  assert.equal(activeEffects(s.keywords[0]).length, 0);
  assert.equal(s.keywords[1].effects.length, 2, "only two slots");
  assert.deepEqual(effectSwitches(s.keywords[1]), [{ name: "DUDE SEEN", to: "off" }]);
  assert.equal(activeEffects(s.keywords[1]).map(effectText).join(" · "), "3 XP · turns off DUDE SEEN");
  // A Toggle Switch with no name does nothing.
  assert.equal(cleanStory({ keywords: [kw([{ kind: "switch", name: "  " }])] }).keywords[0].effects[0].kind, "none");
  assert.deepEqual(switchNames(s), ["DUDE SEEN"], "the switch name is suggested in the editor");
});

test("an old Keyword (one ON SUCCESS, maybe an On success switch) loads as effects 1 and 2", () => {
  const old = { id: "o", keyword: "SPOT DUDE", attr: "PER", skill: "Awareness", dc: 8, reward: { kind: "XP", amount: 1 }, turns: { name: "van spotted", to: "on" } };
  const fx = cleanEffects(old);
  assert.equal(fx[0].kind, "XP");
  assert.equal(fx[0].amount, 1);
  assert.deepEqual({ kind: fx[1].kind, name: fx[1].name, to: fx[1].to }, { kind: "switch", name: "VAN SPOTTED", to: "on" });
  const plain = cleanStory({ keywords: [{ ...old, turns: undefined }] }).keywords[0];
  assert.deepEqual(plain.effects.map((e) => e.kind), ["XP", "none"]);
  assert.equal(plain.reward, undefined, "saved in the new shape");
  // An old story file too.
  const file = readStoryFile(JSON.stringify({ format: "vector-story", version: 1, chapters: [{ name: "A", text: "" }], keywords: [old] }));
  assert.equal(file.ok, true);
  assert.equal(file.keywords[0].effects[1].name, "VAN SPOTTED");
  // And the new shape survives a save and load.
  const again = readStoryFile(JSON.stringify(storyFile(cleanStory({ chapters: [{ name: "A", text: "" }], keywords: [old] }))));
  assert.deepEqual(again.keywords[0].effects, file.keywords[0].effects);
});

test("passing applies both effects: XP, a switch, a Milestone of their own", () => {
  const { h, c } = host();
  const party = h.milestones;
  h.story = { ...freshStory(), keywords: [kw([{ kind: "XP", amount: 2 }, { kind: "switch", name: "DUDE SEEN", to: "on" }])] };
  const xp = c.xp || 0;
  h.sendKeyword("p1", "SPOT DUDE");
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 99);
  assert.equal(c.xp, xp + 2);
  assert.equal(isSwitchOn(h.story, "DUDE SEEN"), true);
  assert.ok(h.inbox.some((e) => /Switch DUDE SEEN is on: Tess passed SPOT DUDE/.test(e.text)));
  // Milestone + a private message.
  h.sent = [];
  h.story = { ...h.story, keywords: [kw([{ kind: "milestone" }, { kind: "message", text: "He's wearing a wig." }])] };
  h.sendKeyword("p1", "SPOT DUDE");
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 99);
  assert.equal(c.pendingMilestones?.length, 1, "a Milestone waits for their pick");
  assert.equal(c.pendingMilestones[0].xp, Math.max(1, party));
  assert.equal(h.milestones, party, "the party's Milestone count doesn't move");
  assert.ok(h.sent.some((m) => m.type === "message" && m.to === "p1" && /wig/.test(m.text)));
  // A switch set to off; failing does nothing.
  h.sent = [];
  h.story = { ...h.story, keywords: [kw([{ kind: "switch", name: "DUDE SEEN", to: "off" }, { kind: "none" }], { dc: 999 })] };
  h.sendKeyword("p1", "SPOT DUDE");
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 1);
  assert.equal(isSwitchOn(h.story, "DUDE SEEN"), true, "a failure changes nothing");
  // No Effect at all: the check still goes out.
  h.sent = [];
  h.story = { ...h.story, keywords: [kw([{ kind: "none" }, { kind: "none" }])] };
  assert.equal(h.sendKeyword("p1", "SPOT DUDE"), 1);
});

test("Signal Hunter shows every switch a Keyword's success turns", () => {
  assert.equal(chipText({ type: "keyword", keyword: "X" }, () => ({ attr: "PER", skill: "", dc: 8, turns: [{ name: "A", to: "on" }, { name: "B", to: "off" }] })), "PER / 8 · success turns on A · success turns off B");
});
