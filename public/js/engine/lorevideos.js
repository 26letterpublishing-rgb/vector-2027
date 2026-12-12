// The Lore Videos (Jason, 2026-12-12): the story's episodes play by themselves on the players' screens, one more after
// each session or each Milestone (the GM's setting), with a Skip button. Everything played so far is one dropdown in the
// inbox, never a message each. Pure rules, no DOM. Add a line here for each new episode: the nth plays after the nth
// session that's over, or the nth Milestone.
export const LORE_VIDEOS = [
  { n: 1, title: "First Contact", yt: "6_IgE6CWTnw", seconds: 144 },
  { n: 2, title: "The Holloman Film", yt: "_3kCh1KdF8c", seconds: 119 },
];

// The room's state, kept on the GM's computer:
//   { on, every: "session" | "milestone", due: episodes released so far, cue: goes up when connected players should play
//     what they're missing, seen: { playerId: the newest episode that played for them } }
// Changing the setting plays nothing by itself: `due` only moves at the next session or Milestone, and then players get
// every episode they haven't been shown ("catch players up").
const count = (v) => Math.max(0, Math.min(1e6, Math.floor(Number(v) || 0)));
export function cleanLore(raw, clock = null) {
  const r = raw && typeof raw === "object" ? raw : null;
  const seen = {};
  for (const [pid, n] of Object.entries(r?.seen && typeof r.seen === "object" ? r.seen : {}).slice(0, 200)) if (/^[\w-]{1,80}$/.test(pid) && count(n)) seen[pid] = count(n);
  return { on: r ? r.on !== false : true, every: r?.every === "milestone" ? "milestone" : "session", due: r ? count(r.due) : sessionsOver(clock), cue: count(r?.cue), seen };
}
// How many sessions are over: the last one the GM ended, or every one before the session that has begun.
export function sessionsOver(clock) {
  return Math.max(0, Math.floor(Number(clock?.ended) || 0), Math.floor(Number(clock?.session) || 0) - 1);
}
// Something happened: "end" (End Session), "begin" (Begin Session) or "milestone". Releases the episodes for it.
// After End Session they play when the player next joins; Begin Session and a Milestone play them at once.
export function releaseLore(lore, what, { clock = null, milestones = 0 } = {}) {
  if (!lore.on || (what === "milestone") !== (lore.every === "milestone")) return lore;
  lore.due = Math.max(lore.due, what === "milestone" ? count(milestones) : sessionsOver(clock));
  if (what !== "end") lore.cue += 1;
  return lore;
}
// What a player still has to be shown, in order. seen = the newest episode that has played for them.
export function loreQueue(lore, seen = 0, list = LORE_VIDEOS) {
  if (!lore?.on) return [];
  return list.filter((v) => v.yt && v.n > seen && v.n <= lore.due).sort((a, b) => a.n - b.n);
}
// The inbox's dropdown: what has played (the video comes first, then the inbox). It stays when the setting changes.
export function inboxVideos(seen = 0, list = LORE_VIDEOS) {
  return list.filter((v) => v.yt && v.n <= seen).sort((a, b) => a.n - b.n);
}
export const videoLength = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
