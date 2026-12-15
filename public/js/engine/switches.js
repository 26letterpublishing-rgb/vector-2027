// Switches (Jason, 2026-12-14; Spaceship Architect's module switches, cut down): named on/off flags only the GM
// sees. A Network task step turns one on or off when it's done (or an NPC completes it), a Keyword check turns
// one on or off when someone passes it, and a Keyword can wait for one ("Only if switch"). The GM can flip any
// of them by hand. Approved preview: switches-preview.html.
// The room's switches live in its story: story.switches = { NAME: { on, at } }.
export const SWITCH_NAME_MAX = 40;
export const SWITCHES_MAX = 200;

// "  van   spotted " -> "VAN SPOTTED". Capitals and extra spaces don't matter.
export function switchName(raw) {
  return String(raw ?? "").replace(/::|[<>]/g, "").replace(/\s+/g, " ").trim().toUpperCase().slice(0, SWITCH_NAME_MAX);
}
// { name, to } for a task step or a Keyword's success; null when there's no name.
export function cleanSwitchAction(raw) {
  const name = switchName(raw?.name);
  return name ? { name, to: raw?.to === "off" ? "off" : "on" } : null;
}
export function cleanSwitches(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw && typeof raw === "object" ? raw : {}).slice(0, SWITCHES_MAX)) {
    const name = switchName(k);
    if (name && v && typeof v === "object") out[name] = { on: Boolean(v.on), at: typeof v.at === "string" ? v.at.slice(0, 40) : "" };
  }
  return out;
}
export const isSwitchOn = (story, name) => Boolean(story?.switches?.[switchName(name)]?.on);
// Turn a switch on or off. Returns true if it changed.
export function setSwitch(story, name, on, now = new Date()) {
  const n = switchName(name);
  if (!n) return false;
  story.switches ||= {};
  const was = story.switches[n];
  if (!was && Object.keys(story.switches).length >= SWITCHES_MAX) return false;
  if (was && was.on === Boolean(on)) return false;
  story.switches[n] = { on: Boolean(on), at: now.toISOString() };
  return true;
}
// Every switch name in use: set ones, the script's switch chips, ones a Keyword or a Network step names. Sorted.
export function switchNames(story, net = null) {
  const all = new Set(Object.keys(story?.switches || {}));
  for (const c of story?.chapters || []) for (const m of String(c.text || "").matchAll(/::\s*switch\s*:([^:]+)::/gi)) all.add(switchName(m[1]));
  for (const k of story?.keywords || []) { if (k.onIf) all.add(k.onIf); if (k.turns?.name) all.add(k.turns.name); for (const e of k.effects || []) if (e.kind === "switch" && e.name) all.add(e.name); }
  const steps = [...Object.values(net?.chains || {}).flatMap((c) => c.steps || []), ...(net?.queue || []).map((q) => q.task)];
  for (const s of steps) if (s?.sw?.name) all.add(s.sw.name);
  return [...all].filter(Boolean).sort();
}
