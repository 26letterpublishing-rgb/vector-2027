// File Keywords (Jason, 2026-12-14): a script Keyword that loads a saved file (a Network chain, an encounter,
// story chapters) or sends a picture or PDF, and the Network tab's chain files.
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
const S = await import("../public/js/engine/story.js");
const { exportChain, parseChainFile, chainFileName, CHAIN_FILE_KIND } = await import("../public/js/engine/chainfile.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");

const pc = (name) => ({ ...createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] }), karma: 0 });
function host() {
  const h = new LobbyHost({});
  h.code = `K${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.characters = { p1: pc("Tess"), p2: pc("Rook") };
  return h;
}
const fileKw = { id: "k1", keyword: "COURIER JOB", does: "file", type: "chain", file: "Courier Job (Vector chain).json", note: "Only if they didn't call the police." };
const checkKw = { id: "k2", keyword: "SPOT VAN", attr: "PER", skill: "Awareness", dc: 12, reward: { kind: "message", amount: 1, text: "Fake plates." } };

test("file Keywords are kept with their type, file name and note; a bad type is dropped", () => {
  const s = S.cleanStory({ chapters: [{ id: "c", name: "One", text: "::Keyword:COURIER JOB::" }], keywords: [fileKw, checkKw, { ...fileKw, id: "k3", keyword: "BAD", type: "spaceship" }] });
  assert.deepEqual(s.keywords.map((k) => k.keyword), ["COURIER JOB", "SPOT VAN"]);
  assert.deepEqual(s.keywords[0], fileKw);
  assert.ok(S.isFileKeyword(s.keywords[0]) && !S.isFileKeyword(s.keywords[1]));
  for (const t of S.FILE_KEYWORD_TYPES) assert.equal(S.cleanStory({ chapters: [{ name: "x", text: "" }], keywords: [{ ...fileKw, type: t }] }).keywords[0].type, t);
  // Story files carry them, and loading one into another story keeps them.
  const read = S.readStoryFile(JSON.stringify(S.storyFile(s)));
  assert.ok(read.ok);
  assert.deepEqual(read.keywords[0], fileKw);
  const { story } = S.mergeStory(S.freshStory(), read);
  assert.equal(story.keywords[0].does, "file");
});

test("clicking a file Keyword never sends a check; a check Keyword still does", () => {
  const h = host();
  h.story = { chapters: [{ id: "c", name: "One", text: "" }], keywords: [fileKw, checkKw] };
  assert.equal(h.sendKeyword("all", "COURIER JOB"), 0);
  assert.equal(h.sent.length, 0, "nothing reached the phones");
  assert.equal(h.sendKeyword("all", "SPOT VAN"), 2);
  assert.ok(h.sent.length > 0);
});

test("a file loaded before is remembered, and the list stays short", () => {
  const a = S.fileFingerprint("chain", "Job.json", '{"a":1}');
  assert.equal(a, S.fileFingerprint("chain", "JOB.json", '{"a":1}'), "the name's case doesn't matter");
  assert.notEqual(a, S.fileFingerprint("chain", "Job.json", '{"a":2}'), "different contents");
  const s = S.freshStory();
  S.markLoaded(s, a, new Date("2026-12-14T20:00:00Z"));
  assert.equal(S.cleanStory(s).loads[a], "2026-12-14T20:00:00.000Z");
  for (let i = 0; i < 400; i += 1) S.markLoaded(s, `k${i}`);
  assert.equal(Object.keys(s.loads).length, 300);
  assert.ok(!(a in s.loads) && "k399" in s.loads);
});

const steps = [
  { teaser: "Pick up an order.", text: "Under the counter at (public).", karma: 40, limit: 30 },
  { teaser: "Wait on a corner.", text: "Note the third van.", karma: 25, answer: "text", liveIn: 5, to: "same" },
  { teaser: "Hold the door.", text: "At (private), 9 PM.", karma: 60, to: "p2" },
];

test("chain files: saved from the Network tab, a named player becomes anyone, read back", () => {
  const r = exportChain("Courier Job", steps, new Date("2026-12-14T00:00:00Z"));
  assert.ok(r.ok);
  assert.equal(r.changed, 1);
  assert.equal(r.file.kind, CHAIN_FILE_KIND);
  assert.equal(r.file.steps[2].to, "any");
  assert.equal(r.file.steps[0].to, undefined, "who gets step 1 is picked when it's loaded");
  assert.equal(chainFileName("Courier Job!"), "Courier Job (Vector chain).json");
  const back = parseChainFile(JSON.stringify(r.file));
  assert.ok(back.ok);
  assert.equal(back.chain.name, "Courier Job");
  assert.deepEqual(back.chain.steps.map((s) => s.teaser), steps.map((s) => s.teaser));
  assert.equal(back.chain.steps[1].answer, "text");
  assert.equal(back.chain.steps[1].liveIn, 5);
  // Something missing, or not a chain at all.
  assert.match(exportChain("x", [{ teaser: "", text: "a", karma: 1 }]).error, /brief description/);
  assert.equal(parseChainFile('{"kind":"vector-encounter"}').ok, false);
  assert.equal(parseChainFile("not json").ok, false);
  assert.equal(parseChainFile(JSON.stringify({ ...r.file, version: 9 })).ok, false);
  assert.equal(parseChainFile(JSON.stringify({ ...r.file, steps: [{ teaser: "a" }] })).ok, false);
});

test("a loaded chain starts like one sent from the Network tab", () => {
  const h = host();
  const { chain } = parseChainFile(JSON.stringify(exportChain("Courier Job", steps).file));
  const [first, ...rest] = chain.steps;
  assert.equal(h.netSendTask({ spec: first, target: "p1", delay: 0, steps: rest }), "");
  const open = Object.values(h.net.chains);
  assert.equal(open.length, 1);
  assert.equal(open[0].steps.length, 3);
  assert.ok(h.characters.p1.netTasks.some((t) => t.teaser === "Pick up an order."));
});
