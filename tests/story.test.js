// The Story Console (Script tab, Keywords, Quick Check) and requested checks
// reaching the GM (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseChip, scriptPieces, cleanStory, freshStory, mergeStory, storyFile, readStoryFile, checkChip, keywordChip } from "../public/js/engine/story.js";

// LobbyHost runs in a browser: give it the bits it touches.
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
// Its once-a-second delivery timer mustn't keep the test run open.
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
// The phone: roll the dice the check came with.
function phoneRoll(h, check, value) {
  const run = newDiceRun(check.pool, check.pool.map(() => check.attr));
  addThrow(run, h.characters.p1, check.pool.map((s) => Math.min(s, value)));
  h.checkResult("p1", { id: check.id, results: run.values, throws: run.throws.map((t) => t.results) });
}

test("chips: checks by short or full Attribute name, Skills, Difficulty; keywords", () => {
  assert.deepEqual(parseChip("PER + Awareness / 14"), { type: "check", attr: "PER", skill: "Awareness", dc: 14 });
  assert.deepEqual(parseChip("Willpower + Self-Control"), { type: "check", attr: "WIL", skill: "Self-Control", dc: 0 });
  assert.deepEqual(parseChip("STR / 9"), { type: "check", attr: "STR", skill: "", dc: 9 });
  assert.deepEqual(parseChip("Keyword: SPOT CROWN"), { type: "keyword", keyword: "SPOT CROWN" });
  assert.equal(parseChip("PER + Juggling"), null, "unknown Skill");
  assert.equal(checkChip({ attr: "PER", skill: "Awareness", dc: 14 }), "::PER + Awareness / 14::");
  const pieces = scriptPieces({ id: "c1", text: `The door creaks. ${checkChip({ attr: "PER", skill: "Awareness", dc: 12 })} Then ${keywordChip("VAULT")}.` });
  assert.equal(pieces.filter((p) => p.chip).length, 2);
  assert.equal(pieces.find((p) => p.chip).key, "c1#0");
});

test("stories are cleaned, saved to files and merged (keywords renamed on a clash)", () => {
  const s = cleanStory({ chapters: [{ id: "a", name: "Intro", text: "::Keyword:VAULT::" }], keywords: [{ keyword: "VAULT", attr: "INT", skill: "Computers", dc: 15, reward: { kind: "Karma", amount: 50 } }] });
  assert.equal(s.keywords[0].effects[0].kind, "Karma", "an old reward is ON SUCCESS 1");
  assert.ok(s.quick.all, "Quick Checks default");
  const file = readStoryFile(JSON.stringify(storyFile(s)));
  assert.equal(file.ok, true);
  const merged = mergeStory(s, file);
  assert.equal(merged.renamed, 1);
  assert.equal(merged.story.keywords[1].keyword, "VAULT 2");
  assert.equal(merged.story.chapters[1].text, "::Keyword:VAULT 2::", "the chip follows the rename");
  assert.equal(readStoryFile("{}").ok, false);
  assert.equal(freshStory().chapters.length, 1);
});

test("a requested check reaches the GM, even when the Attribute was hidden", () => {
  const { h, c } = host();
  for (const a of Object.values(c.attributes)) a.visible = false;
  assert.equal(h.sendCheck("p1", { attr: "PER", skill: "Awareness", dc: 3 }), 1);
  const check = h.sent.find((m) => m.type === "check").check;
  assert.ok(Array.isArray(check.pool) && check.pool.length, "the dice travel with the check");
  phoneRoll(h, check, 3);
  assert.equal(h.checks[0].status, "done");
  assert.equal(h.checks[0].success, true);
});

test("a Keyword's reward goes to whoever beats its Difficulty", () => {
  const { h, c } = host();
  h.story = { ...freshStory(), keywords: [{ id: "k1", keyword: "VAULT", attr: "PER", skill: "", dc: 2, reward: { kind: "Karma", amount: 40, text: "The vault was open" } }] };
  const before = c.karma || 0;
  assert.equal(h.sendKeyword("p1", "vault"), 1);
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 99);
  assert.equal(h.checks[0].rewarded, true);
  assert.equal(c.karma, before + 40);
  // A message reward: a private note.
  h.story = { ...h.story, keywords: [{ id: "k2", keyword: "SECRET", attr: "PER", skill: "", dc: 2, reward: { kind: "message", text: "You spot the crown." } }] };
  h.sent = [];
  h.sendKeyword("p1", "SECRET");
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 99);
  assert.ok(h.sent.some((m) => m.type === "message" && m.to === "p1" && /crown/.test(m.text)));
  // A failure earns nothing.
  h.sent = [];
  h.story = { ...h.story, keywords: [{ id: "k3", keyword: "HARD", attr: "PER", skill: "", dc: 999, reward: { kind: "Karma", amount: 5 } }] };
  h.sendKeyword("p1", "HARD");
  phoneRoll(h, h.sent.find((m) => m.type === "check").check, 1);
  assert.equal(h.checks[0].rewarded, undefined);
});
