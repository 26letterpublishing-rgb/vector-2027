// The GM's Story Console (Jason, 2026-11-29; Spaceship Architect's Script
// tab, Keywords and Quick Check, without SA's ship content or switches).
//
// A story is plain data kept by the GM's computer (one per room) and saved in
// campaign files:
//   chapters: [{ id, name, text }]   the GM's notes; check chips live in the text
//   active: chapter id
//   keywords: [{ id, keyword, attr, skill, dc, effects }]   a check with up to two effects on success
//     effects: [effect, effect] (Jason, 2026-12-14: two ON SUCCESS dropdowns, both "No Effect" to start)
//     effect: { kind, amount, text, name, to }; kind: "none" | "message" | "XP" | "Karma" | "Reverence" | "Item"
//       | "Award" | "switch" (turns switch `name` on or off, `to`) | "milestone" (a Milestone of their own)
//     Older stories had one reward { kind, amount, text } and maybe turns { name, to }: they become
//     effect 1 and effect 2 when the story is read (cleanKeyword).
//   or a file Keyword (Jason, 2026-12-14; Spaceship Architect's file prompts):
//     { id, keyword, does: "file", type, file, note }   clicking it asks the GM to pick a file
//     type: "chain" | "encounter" | "story" | "picture"; file: the name to pick (a reminder)
//   Any Keyword: onIf: "SWITCH" (it waits for that switch; engine/switches.js).
//   switches: { NAME: { on, at } }   the room's switches (only the GM sees them)
//   loads: { <file fingerprint>: ISO time }   files a Keyword loaded or sent (to warn about repeats)
//   quick: { all: [...], <playerId>: [...] }   Quick Check buttons
//     each: { id, name, attr, skill, dc }
//   sent: { <chip key>: true }   chips already sent (marked in the script)
//
// Chips in the text (written between double colons):
//   ::PER + Awareness / 14::   a check (Attribute, optional Skill, optional Difficulty)
//   ::Keyword:SPOT CROWN::      sends that keyword's check
//   ::Switch:DOCK BURNED::      a toggle chip: clicking it flips that switch (engine/switches.js)
import { ATTRIBUTES, ATTRIBUTE_NAMES, EVERY_SKILL } from "./config.js";
import { switchName, cleanSwitchAction, cleanSwitches } from "./switches.js";

export const STORY_FORMAT = "vector-story";
export const STORY_VERSION = 1;
export const STORY_EXTENSION = ".vector-story.json";
export const STORY_LIMITS = { chapters: 100, text: 50000, keywords: 250, quickPerColumn: 10, name: 40 };
export const REWARD_KINDS = ["message", "XP", "Karma", "Reverence", "Item", "Award"];
// A check Keyword's ON SUCCESS choices (two dropdowns, each its own effect).
export const EFFECT_KINDS = ["none", ...REWARD_KINDS, "switch", "milestone"];
export const EFFECT_NAMES = { none: "No Effect", message: "Private message", XP: "XP", Karma: "Karma", Reverence: "Reverence", Item: "Item", Award: "Award", switch: "Toggle Switch", milestone: "Milestone" };
export const EFFECT_SLOTS = 2;
export const AMOUNT_KINDS = ["XP", "Karma", "Reverence"];
export const NO_EFFECT = Object.freeze({ kind: "none", amount: 1, text: "", name: "", to: "on" });
// What a file Keyword can load (or, for a picture or PDF, send).
export const FILE_KEYWORD_TYPES = ["chain", "encounter", "story", "picture"];
export const FILE_KEYWORD_NAMES = { chain: "Network chain", encounter: "Encounter", story: "Story chapters", picture: "Picture or PDF" };
const LOADS_KEPT = 300;

const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const int = (v, lo, hi, fallback = lo) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback; };
const text = (v, max) => String(v ?? "").slice(0, max);

// Attribute by short name or full name ("PER" or "Perception").
export function attrOf(word) {
  const w = String(word || "").trim().toLowerCase();
  return [...ATTRIBUTES, "NUL"].find((a) => a.toLowerCase() === w || ATTRIBUTE_NAMES[a].toLowerCase() === w) || null;
}
const skillOf = (word) => EVERY_SKILL.find((s) => s.toLowerCase() === String(word || "").trim().toLowerCase()) || null;

// The default Quick Check buttons (Spaceship Architect's set, in Vector's Skills).
export function defaultQuick() {
  return {
    all: [
      { id: "q-awareness", name: "Awareness", attr: "PER", skill: "Awareness", dc: 0 },
      { id: "q-athletics", name: "Athletics", attr: "HTH", skill: "Athletics", dc: 0 },
      { id: "q-selfcontrol", name: "Self-Control", attr: "WIL", skill: "Self-Control", dc: 0 },
      { id: "q-persuade", name: "Persuade", attr: "CHA", skill: "Persuade", dc: 0 },
      { id: "q-computers", name: "Computers", attr: "INT", skill: "Computers", dc: 0 },
    ],
  };
}

export function freshStory() {
  const id = uid("ch");
  return { chapters: [{ id, name: "Chapter 1", text: "" }], active: id, keywords: [], quick: defaultQuick(), sent: {} };
}

// A Keyword's name: no "::" inside and no ":" at either end (the chip's own colons would swallow it).
export const keywordName = (raw) => text(raw, STORY_LIMITS.name).replace(/::+/g, ":").replace(/^[\s:]+|[\s:]+$/g, "");

function cleanCheck(raw) {
  const attr = attrOf(raw?.attr);
  if (!attr) return null;
  const skill = skillOf(raw?.skill) || "";
  return { attr, skill, dc: int(raw?.dc, 0, 9999, 0) };
}
function cleanKeyword(raw) {
  const keyword = keywordName(raw?.keyword);
  if (raw?.does === "file") {
    if (!keyword || !FILE_KEYWORD_TYPES.includes(raw.type)) return null;
    const onIf = switchName(raw.onIf);
    return { id: typeof raw.id === "string" ? raw.id.slice(0, 40) : uid("kw"), keyword, does: "file", type: raw.type, file: text(raw.file, 180).trim(), note: text(raw.note, 200).trim(), ...(onIf ? { onIf } : {}) };
  }
  const check = cleanCheck(raw);
  if (!check || !keyword) return null;
  const onIf = switchName(raw.onIf);
  return { id: typeof raw.id === "string" ? raw.id.slice(0, 40) : uid("kw"), keyword, ...check, effects: cleanEffects(raw), ...(onIf ? { onIf } : {}) };
}
// One ON SUCCESS effect. A Toggle Switch with no name does nothing, so it reads as No Effect.
export function cleanEffect(raw) {
  const kind = EFFECT_KINDS.includes(raw?.kind) ? raw.kind : "none";
  const out = { kind, amount: int(raw?.amount, 1, 999999, 1), text: text(raw?.text, 400), name: switchName(raw?.name), to: raw?.to === "off" ? "off" : "on" };
  return kind === "switch" && !out.name ? { ...NO_EFFECT } : out;
}
// A check Keyword's two effects. An older Keyword's one reward is effect 1 and its
// "On success, turn" switch is effect 2.
export function cleanEffects(raw) {
  let list;
  if (Array.isArray(raw?.effects)) list = raw.effects.slice(0, EFFECT_SLOTS).map(cleanEffect);
  else {
    const r = raw?.reward || {};
    const turns = cleanSwitchAction(raw?.turns);
    list = [cleanEffect({ ...r, kind: REWARD_KINDS.includes(r.kind) ? r.kind : "message" })];
    if (turns) list.push(cleanEffect({ kind: "switch", ...turns }));
  }
  while (list.length < EFFECT_SLOTS) list.push({ ...NO_EFFECT });
  return list;
}
// The effects that do something (No Effect left out).
export const activeEffects = (kw) => (Array.isArray(kw?.effects) ? kw.effects : cleanEffects(kw)).filter((e) => e.kind !== "none");
// The switches a Keyword's success turns: [{ name, to }].
export const effectSwitches = (kw) => activeEffects(kw).filter((e) => e.kind === "switch" && e.name).map((e) => ({ name: e.name, to: e.to }));
// "1 XP", "Private message \"...\"", "turns on VAN SPOTTED", "a Milestone".
export function effectText(e) {
  if (e.kind === "message") return `Private message "${e.text.slice(0, 60)}"`;
  if (AMOUNT_KINDS.includes(e.kind)) return `${e.amount} ${e.kind}`;
  if (e.kind === "Item" || e.kind === "Award") return `${e.kind}: ${e.text || e.kind}`;
  if (e.kind === "switch") return `turns ${e.to} ${e.name}`;
  if (e.kind === "milestone") return "a Milestone";
  return EFFECT_NAMES.none;
}
// Someone passed a check Keyword: every effect goes to that player (h: LobbyHost or a stand-in with
// send, give, flipSwitch, keywordMilestone). why: the inbox note for a switch ("Tess passed SPOT VAN").
export function applyKeywordEffects(h, kw, playerId, why) {
  for (const e of activeEffects(kw)) {
    if (e.kind === "message") h.send({ type: "message", text: `🔑 ${e.text || kw.keyword}` }, playerId);
    else if (e.kind === "switch") h.flipSwitch?.(e.name, e.to !== "off", why);
    else if (e.kind === "milestone") h.keywordMilestone?.(playerId, kw.keyword);
    else h.give(playerId, e.kind, e.amount, e.text);
  }
}
function cleanQuick(raw) {
  const check = cleanCheck(raw);
  if (!check) return null;
  return { id: typeof raw.id === "string" ? raw.id.slice(0, 40) : uid("q"), name: text(raw.name, 24).trim() || raw.skill || raw.attr, ...check };
}

// A story read from storage or a file, cleaned up.
export function cleanStory(raw) {
  if (!raw || typeof raw !== "object") return freshStory();
  const chapters = (Array.isArray(raw.chapters) ? raw.chapters : []).slice(0, STORY_LIMITS.chapters)
    .filter((c) => c && typeof c === "object")
    .map((c) => ({ id: typeof c.id === "string" ? c.id.slice(0, 40) : uid("ch"), name: text(c.name, STORY_LIMITS.name).trim() || "Chapter", text: text(c.text, STORY_LIMITS.text) }));
  if (!chapters.length) return { ...freshStory(), keywords: (raw.keywords || []).map(cleanKeyword).filter(Boolean) };
  const keywords = (Array.isArray(raw.keywords) ? raw.keywords : []).slice(0, STORY_LIMITS.keywords).map(cleanKeyword).filter(Boolean);
  const quick = {};
  for (const [col, list] of Object.entries(raw.quick && typeof raw.quick === "object" ? raw.quick : defaultQuick())) {
    if (!/^[\w-]{1,80}$/.test(col) || !Array.isArray(list)) continue;
    quick[col] = list.slice(0, STORY_LIMITS.quickPerColumn).map(cleanQuick).filter(Boolean);
  }
  quick.all ||= [];
  const sent = {};
  for (const [k, v] of Object.entries(raw.sent && typeof raw.sent === "object" ? raw.sent : {})) if (v && k.length <= 120) sent[k] = true;
  const active = chapters.some((c) => c.id === raw.active) ? raw.active : chapters[0].id;
  const loads = {};
  for (const [k, v] of Object.entries(raw.loads && typeof raw.loads === "object" ? raw.loads : {}).slice(-LOADS_KEPT)) if (k.length <= 300 && typeof v === "string") loads[k] = v.slice(0, 40);
  return { chapters, active, keywords, quick, sent, loads, switches: cleanSwitches(raw.switches) };
}

// ---- chips ----
// The script cut at its "::" pairs: [{ text }] and [{ body, raw }]. One stray "::" is just text: it doesn't swallow
// the chip after it.
function cutChips(src) {
  const out = [];
  let last = 0, at = src.indexOf("::");
  while (at >= 0) {
    const end = src.indexOf("::", at + 2);
    if (end < 0) break;
    const body = src.slice(at + 2, end), chip = parseChip(body);
    if (!chip) {
      const next = src.indexOf("::", end + 2);
      if (/\n/.test(body) || !body.trim() || (next >= 0 && parseChip(src.slice(end + 2, next)))) { at = end; continue; }
    }
    if (at > last) out.push({ text: src.slice(last, at) });
    out.push({ body, chip, raw: src.slice(at, end + 2) });
    last = end + 2;
    at = src.indexOf("::", last);
  }
  if (last < src.length) out.push({ text: src.slice(last) });
  return out;
}
// What a chip says: { type: "check", attr, skill, dc } or { type: "keyword", keyword } or null.
export function parseChip(body) {
  const s = String(body || "").trim();
  const kw = s.match(/^keyword\s*:\s*(.+)$/i);
  if (kw) return keywordName(kw[1]) ? { type: "keyword", keyword: keywordName(kw[1]) } : null;
  const sw = s.match(/^switch\s*:\s*(.+)$/i);
  if (sw) return switchName(sw[1]) ? { type: "switch", name: switchName(sw[1]) } : null;
  const m = s.match(/^([A-Za-z]+)\s*(?:\+\s*([A-Za-z -]+?))?\s*(?:\/\s*(\d+))?$/);
  if (!m) return null;
  const attr = attrOf(m[1]);
  if (!attr) return null;
  const skill = m[2] ? skillOf(m[2]) : "";
  if (m[2] && !skill) return null;
  return { type: "check", attr, skill: skill || "", dc: m[3] ? int(m[3], 0, 9999, 0) : 0 };
}
// The GM's default Difficulty (Jason, 2026-11-30): Milestones ÷ 4, rounded
// up, never below 4 or above 13.
export const DIFFICULTY_MIN = 4;
export const DIFFICULTY_MAX = 13;
export const DIFFICULTY_PER = 4;
export function defaultDifficulty(milestones) {
  const m = Math.max(0, Math.floor(Number(milestones) || 0));
  return Math.min(DIFFICULTY_MAX, Math.max(DIFFICULTY_MIN, Math.ceil(m / DIFFICULTY_PER)));
}
export const checkChip = ({ attr, skill, dc }) => `::${attr}${skill ? ` + ${skill}` : ""}${dc ? ` / ${dc}` : ""}::`;
export const keywordChip = (keyword) => `::Keyword:${keyword}::`;
export const switchChip = (name) => `::Switch:${switchName(name)}::`;

// The chapter's text split into pieces: { text } and { chip, raw, key, index }.
// key: what marks a chip as sent (chapter id + its place among the chips).
export function scriptPieces(chapter) {
  let index = 0;
  return cutChips(String(chapter?.text || "")).map((p) => {
    if (p.raw == null) return p;
    if (!p.chip) return { text: p.raw, bad: true };
    const piece = { chip: p.chip, raw: p.raw, key: `${chapter.id}#${index}`, index };
    index += 1;
    return piece;
  });
}
// The chapter's text changed from (before): each ✓ stays with its own chip (chips added or removed around it).
export function moveSentMarks(story, chapter, before) {
  const sent = story?.sent;
  if (!sent || !Object.keys(sent).some((k) => k.startsWith(`${chapter.id}#`))) return;
  const list = (t) => scriptPieces({ id: chapter.id, text: t }).filter((p) => p.chip);
  const was = list(before), now = list(chapter.text);
  const marked = was.map((p) => Boolean(sent[p.key]));
  let head = 0, tail = 0;
  while (head < was.length && head < now.length && was[head].raw === now[head].raw) head += 1;
  while (tail < was.length - head && tail < now.length - head && was[was.length - 1 - tail].raw === now[now.length - 1 - tail].raw) tail += 1;
  // In between: one chip changed on the spot loses its ✓; moved ones are found by what they say.
  const left = was.slice(head, was.length - tail).map((p, i) => ({ raw: p.raw, on: marked[head + i] }));
  for (const p of was) delete sent[p.key];
  now.forEach((p, i) => {
    let on;
    if (i < head) on = marked[i];
    else if (i >= now.length - tail) on = marked[was.length - (now.length - i)];
    else { const j = left.findIndex((l) => l.raw === p.raw); on = j >= 0 && left.splice(j, 1)[0].on; }
    if (on) sent[p.key] = true;
  });
}
// A renamed Keyword: every chip that calls it, however it was typed.
export function renameKeywordChips(src, renames) {
  return cutChips(String(src || "")).map((p) => {
    const to = p.chip?.type === "keyword" ? renames[p.chip.keyword.toLowerCase()] : null;
    return to ? keywordChip(to) : p.raw ?? p.text;
  }).join("");
}

export const isFileKeyword = (k) => k?.does === "file";
// A file's fingerprint, to notice the same file loaded twice: its kind, name and a hash of what's in it.
export function fileFingerprint(type, name, content = "") {
  let h = 2166136261;
  const s = String(content);
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${type}:${String(name).toLowerCase().slice(0, 180)}:${s.length}:${(h >>> 0).toString(36)}`;
}
export function markLoaded(story, key, now = new Date()) {
  story.loads ||= {};
  delete story.loads[key];
  story.loads[key] = now.toISOString();
  const keys = Object.keys(story.loads);
  for (const k of keys.slice(0, Math.max(0, keys.length - LOADS_KEPT))) delete story.loads[k];
}

export const findKeyword = (story, name) => (story?.keywords || []).find((k) => k.keyword.toLowerCase() === keywordName(name).toLowerCase()) || null;

// ---- story files ----
export function storyFile(story, now = new Date()) {
  const s = cleanStory(story);
  return { format: STORY_FORMAT, version: STORY_VERSION, savedAt: now.toISOString(), chapters: s.chapters, keywords: s.keywords };
}
export function storyFileName(name, now = new Date()) {
  return `vector-story-${String(name || "story").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "story"}-${now.toISOString().slice(0, 10)}${STORY_EXTENSION}`;
}
export function readStoryFile(source) {
  let data;
  try { data = JSON.parse(source); } catch { return { ok: false, error: "That file isn't a Vector story (it isn't readable)." }; }
  if (data?.format !== STORY_FORMAT) return { ok: false, error: "That file isn't a Vector story." };
  if (Number(data.version) > STORY_VERSION) return { ok: false, error: "That story was saved by a newer version of Vector." };
  const s = cleanStory({ chapters: data.chapters, keywords: data.keywords, quick: { all: [] } });
  return { ok: true, chapters: s.chapters, keywords: s.keywords };
}
// Add a loaded story's chapters and keywords to this one. A keyword whose
// name is taken gets a new name (" 2", " 3" …), and the script's chips that
// call it are changed to match.
export function mergeStory(story, loaded) {
  const out = cleanStory(story);
  const renames = {};
  for (const k of loaded.keywords || []) {
    let name = k.keyword;
    for (let n = 2; findKeyword(out, name); n += 1) name = `${k.keyword.slice(0, STORY_LIMITS.name - String(n).length - 1).trim()} ${n}`;
    if (name !== k.keyword) renames[k.keyword.toLowerCase()] = name;
    if (out.keywords.length < STORY_LIMITS.keywords) out.keywords.push({ ...k, id: uid("kw"), keyword: name });
  }
  for (const c of loaded.chapters || []) {
    if (out.chapters.length >= STORY_LIMITS.chapters) break;
    out.chapters.push({ id: uid("ch"), name: c.name, text: renameKeywordChips(c.text, renames) });
  }
  return { story: out, renamed: Object.keys(renames).length };
}
