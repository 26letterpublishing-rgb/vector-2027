// Network chain files (Jason, 2026-12-14): the GM saves a task or a chain of events from the Network tab
// ("Save chain to file") and loads it later from a file Keyword in the script.
// A file holds the steps only. Who gets step 1 is picked when it's loaded; a later step goes to "same"
// (whoever finished the last step), "any" or "random". A step sent to a named player becomes "any" in the
// file, because that player may not be in the game that loads it.
import { gmTaskError } from "./networktasks.js";
import { cleanSwitchAction } from "./switches.js";

export const CHAIN_FILE_KIND = "vector-chain";
export const CHAIN_FILE_VERSION = 1;
export const CHAIN_FILE_MAX = 512 * 1024;
export const CHAIN_STEPS_MAX = 30;
const SAVED_TO = ["same", "any", "random"];

const clean = (s, max) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo ? Math.min(hi, n) : null; };

// One step, as the Network tab sends it (gmnetwork.js spec()).
function cleanStep(s, first) {
  const out = { teaser: clean(s?.teaser, 120), text: clean(s?.text, 1200), karma: Math.floor(num(s?.karma, 0, 100000) ?? 0) };
  if (s?.market) {
    out.market = true; // a Black Market task, paid in Karma or Yomi (Jason, 2026-12-27)
    if (s.yomi != null) { out.yomi = Math.floor(num(s.yomi, 0, 100000) ?? 0); out.karma = 0; }
  }
  const info = clean(s?.info, 400);
  if (info) out.info = info;
  if (s?.answer === "number" || s?.answer === "text") out.answer = s.answer;
  const limit = num(s?.limit, 1, 100000);
  if (limit) out.limit = limit;
  const sw = cleanSwitchAction(s?.sw);
  if (sw) out.sw = sw;
  if (!first) {
    const liveIn = num(s?.liveIn, 1, 100000);
    if (liveIn) out.liveIn = liveIn;
    out.to = SAVED_TO.includes(s?.to) ? s.to : "any";
  }
  return out;
}

// steps: [first, ...rest] as the Network tab has them. Returns { ok, file, changed } or { ok: false, error }.
// changed: how many steps were sent to a named player (saved as "anyone").
export function exportChain(name, steps, now = new Date()) {
  if (!steps.length) return { ok: false, error: "There's nothing to save." };
  if (steps.length > CHAIN_STEPS_MAX) return { ok: false, error: `${CHAIN_STEPS_MAX} steps at most.` };
  for (const s of steps) { const error = gmTaskError(s); if (error) return { ok: false, error }; }
  const changed = steps.slice(1).filter((s) => s.to && !SAVED_TO.includes(s.to)).length;
  return {
    ok: true,
    changed,
    file: { kind: CHAIN_FILE_KIND, version: CHAIN_FILE_VERSION, name: clean(name, 60) || "Network chain", saved: now.toISOString(), steps: steps.map((s, i) => cleanStep(s, i === 0)) },
  };
}

export const chainFileName = (name) => `${clean(name, 60).replace(/[^\w -]+/g, "").trim().replace(/\s+/g, " ") || "Network chain"} (Vector chain).json`;

// Read a file the GM picked. Returns { ok: true, chain: { name, steps } } or { ok: false, error }.
export function parseChainFile(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file isn't a Vector Network chain." }; }
  if (!raw || raw.kind !== CHAIN_FILE_KIND) return { ok: false, error: "That file isn't a Vector Network chain." };
  if (Number(raw.version) > CHAIN_FILE_VERSION) return { ok: false, error: "That chain was saved by a newer version of Vector." };
  const steps = (Array.isArray(raw.steps) ? raw.steps : []).slice(0, CHAIN_STEPS_MAX).map((s, i) => cleanStep(s, i === 0));
  if (!steps.length) return { ok: false, error: "That chain has no steps in it." };
  for (const s of steps) { const error = gmTaskError(s); if (error) return { ok: false, error: "That chain has a step with something missing." }; }
  return { ok: true, chain: { name: clean(raw.name, 60) || "Network chain", steps } };
}
