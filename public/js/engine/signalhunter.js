// Signal Hunter hacks (Jason, 2026-12-07; DECISIONS.md "Signal Hunter: hack other players' Inboxes"
// and "Signal Hunter: Leaked Script"). Pure rules; the GM's computer (net/lobby.js) runs them and the
// player's phone shows them (ui/signalhunter.js).
//
// Read Receipts (sh:read-receipts): once per session, every other player's Inbox for 1 hour of play
// time: every message between them and the GM, old and new, as it arrives. They aren't told.
// Leaked Script (sh:leaked-script): once per session, a glitchy patch of the active chapter's notes.
// Each point of Computers makes 10% of the words readable (all at Computers 10); readable check
// chips leak too.
//
// Kept on the character (the GM's computer only; playerView leaves it out):
//   c.shUses = { session, rrStart, rrUntil, leak }   rrStart / rrUntil: play-clock ms
import { ownsAbility } from "./abilities.js";
import { skillLevel } from "./rules.js";
import { parseChip } from "./story.js";

export const READ_RECEIPTS = "sh:read-receipts";
export const LEAKED_SCRIPT = "sh:leaked-script";
export const READ_RECEIPTS_MS = 60 * 60 * 1000; // 1 hour of play time
export const PATCH_LINES = 4;   // "a few lines"*
export const PATCH_TOKENS = 60; // a long paragraph is cut short*
export const THREAD_MAX = 40;   // messages per hacked thread

// This session's uses (a new session starts them over).
export function shUses(c, session = 0) {
  const u = c?.shUses;
  return u && u.session === session ? u : { session, rrStart: null, rrUntil: null, leak: false };
}

// ---- Read Receipts ----
export const canReadReceipts = (c, session = 0) => ownsAbility(c, READ_RECEIPTS) && shUses(c, session).rrUntil == null;

// Switch it on at play-clock time `now`. Returns the end time, or null (not owned / used this session).
export function startReadReceipts(c, session = 0, now = 0) {
  if (!canReadReceipts(c, session)) return null;
  const u = { ...shUses(c, session) };
  u.rrStart = Math.max(0, Number(now) || 0);
  u.rrUntil = u.rrStart + READ_RECEIPTS_MS;
  c.shUses = u;
  return u.rrUntil;
}

// Play-clock ms left (0 once it has run out, or in another session*).
export function readReceiptsLeft(c, session = 0, now = 0) {
  const u = shUses(c, session);
  return u.rrUntil == null ? 0 : Math.max(0, u.rrUntil - (Number(now) || 0));
}
export const readReceiptsActive = (c, session = 0, now = 0) => readReceiptsLeft(c, session, now) > 0;

// Every other player's thread with the GM, from the GM's Inbox: messages they sent the GM and
// messages the GM sent them alone (a message to everyone already reached the hacker*).
// characters: { playerId: character }. Returns [{ pid, name, msgs: [{ from: "them" | "gm", text, at, file? }] }].
export function hackedThreads(inbox, characters, hackerId) {
  const out = [];
  for (const [pid, c] of Object.entries(characters || {})) {
    if (pid === hackerId || !c) continue;
    const msgs = (inbox || [])
      .filter((e) => e && e.kind === "message" && ((e.from === pid && e.to === "gm") || (e.from === "gm" && e.to === pid)))
      .slice(-THREAD_MAX)
      .map((e) => ({ from: e.from === "gm" ? "gm" : "them", text: String(e.text || ""), at: Number(e.at) || 0, ...(e.file ? { file: String(e.file.name || (e.file.kind === "pdf" ? "PDF" : "picture")) } : {}) }));
    out.push({ pid, name: String(c.name || "Player"), msgs });
  }
  return out;
}

// ---- Leaked Script ----
export const canLeakScript = (c, session = 0) => ownsAbility(c, LEAKED_SCRIPT) && !shUses(c, session).leak;
export function useLeakScript(c, session = 0) {
  if (!canLeakScript(c, session)) return false;
  c.shUses = { ...shUses(c, session), leak: true };
  return true;
}

// 10% of the words per point of Computers, all at 10.
export const readableFraction = (computers) => Math.max(0, Math.min(10, Math.floor(Number(computers) || 0))) / 10;
export const leakReadable = (c) => readableFraction(skillLevel(c || {}, "Computers"));

// A small seeded random (mulberry32), so one use's patch is the same every time it's worked out.
export function seeded(seed) {
  let a = (Math.floor(Number(seed)) || 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STATIC = "░▒▓█▚▞▙▟▛▜";
// A word's worth of static (the same length, so the patch keeps its shape).
export function staticOf(word, rng = Math.random) {
  return Array.from({ length: Math.max(1, Math.min(14, [...String(word)].length)) }, () => STATIC[Math.floor(rng() * STATIC.length)]).join("");
}

// One line of notes as tokens: words and check chips (a chip counts as one word).
export function lineTokens(line) {
  const out = [];
  const src = String(line || "");
  let last = 0;
  const words = (s) => s.split(/\s+/).filter(Boolean).forEach((w) => out.push({ word: w }));
  for (const m of src.matchAll(/::([\s\S]*?)::/g)) {
    words(src.slice(last, m.index));
    const chip = parseChip(m[1]);
    if (chip) out.push({ chip, raw: m[0] }); else words(m[0]);
    last = m.index + m[0].length;
  }
  words(src.slice(last));
  return out;
}

// What a readable chip shows: "PER + Awareness / 14"; a keyword chip shows its check when it has one.
// Switches leak too (Jason, 2026-12-14: "Signal Hunter absolutely should be able to see all of this!"):
// a switch chip shows its name and whether it's on right now; a Keyword shows the switch it waits for
// and the one its success turns.
export function chipText(chip, keywordCheck = () => null, switchOn = () => false) {
  if (chip?.type === "switch") return `Switch: ${chip.name} · ${switchOn(chip.name) ? "ON" : "off"}`;
  if (chip?.type === "keyword") {
    const k = keywordCheck(chip.keyword);
    const base = k?.attr ? chipText({ type: "check", ...k }) : `Keyword: ${chip.keyword}`;
    return `${base}${k?.onIf ? ` · only if ${k.onIf}` : ""}${[].concat(k?.turns || []).map((t) => ` · success turns ${t.to} ${t.name}`).join("")}`;
  }
  return `${chip.attr}${chip.skill ? ` + ${chip.skill}` : ""}${chip.dc ? ` / ${chip.dc}` : ""}`;
}

// The patch: a few consecutive non-empty lines of the chapter's notes, scrambled. Only what's
// readable leaves the GM's computer: every other word is static.
// Returns null when the chapter has no notes. Otherwise
//   { lines: [[{ text } | { check } | { noise }]], words, readable }
export function scriptPatch(chapterText, { seed = 1, computers = 0, keywordCheck, switchOn } = {}) {
  const lines = String(chapterText || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => lineTokens(l).length);
  if (!lines.length) return null;
  const rng = seeded(seed);
  const take = Math.min(PATCH_LINES, lines.length);
  const start = Math.floor(rng() * (lines.length - take + 1));
  const picked = [];
  let count = 0;
  for (const l of lines.slice(start, start + take)) {
    if (count >= PATCH_TOKENS) break;
    const t = lineTokens(l).slice(0, PATCH_TOKENS - count);
    count += t.length;
    picked.push(t);
  }
  const flat = picked.flat();
  const readable = Math.round(flat.length * readableFraction(computers));
  // Which ones are readable: a seeded shuffle of the places.
  const order = flat.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const open = new Set(order.slice(0, readable));
  let i = 0;
  const out = picked.map((line) => line.map((tok) => {
    const ok = open.has(i++);
    if (!ok) return { noise: staticOf(tok.word ?? tok.raw.slice(2, -2), rng) };
    return tok.chip ? { check: chipText(tok.chip, keywordCheck, switchOn) } : { text: tok.word };
  }));
  return { lines: out, words: flat.length, readable };
}
