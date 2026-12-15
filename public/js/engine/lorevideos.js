// The Lore Videos (Jason, 2026-12-12): the story's episodes play by themselves on the players' screens, one more after
// each session or each Milestone (the GM's setting), with a Skip button. Everything played so far is one dropdown in the
// inbox, never a message each. Pure rules, no DOM. Add a line here for each new episode: the nth plays after the nth
// session that's over, or the nth Milestone.
export const LORE_VIDEOS = [
  { n: 1, title: "First Contact", yt: "6_IgE6CWTnw", seconds: 144 },
  { n: 2, title: "The Holloman Film", yt: "_3kCh1KdF8c", seconds: 119 },
  { n: 3, title: "The Cover-Up", yt: "DchxMJKGxZ8", seconds: 154 },
  { n: 4, title: "Linkup", yt: "9hDMyJrk1YQ", seconds: 169 },
  { n: 5, title: "The Distraction", yt: "kItq25lXPOA", seconds: 173 },
  { n: 6, title: "Karma", yt: "f588T_a9k9E", seconds: 166 },
  { n: 7, title: "Requests", yt: "HphQAbLAVU0", seconds: 98 },
  { n: 8, title: "Convergence", yt: "ODPY-jxFQIU", seconds: 89 },
  { n: 9, title: "The Takeover", yt: "OFLHLj_8HHw", seconds: 154 },
  { n: 10, title: "The Perfect Assassination", yt: "22DZRvN7iV4", seconds: 114 },
  { n: 11, title: "The Megacorps", yt: "loP3wtOfxNM", seconds: 150 },
  { n: 12, title: "The Leak", yt: "NrDGxEkLBnw", seconds: 145 },
  { n: 13, title: "The Mechs", yt: "S8RfKpzuROk", seconds: 97 },
  { n: 14, title: "Cybernetics", yt: "3O4U5BVUJW4", seconds: 140 },
  { n: 15, title: "Partitions", yt: "h9NQgh4dhbY", seconds: 77 },
  { n: 16, title: "Vectors", yt: "4cLvu5bD5OQ", seconds: 155 },
  { n: 17, title: "Signal Hunters and Cyborg Ninjas", yt: "k1vTmen_Yjk", seconds: 146 },
  { n: 18, title: "Black Couriers and Chaos Engineers", yt: "L9b1rJO4eR8", seconds: 120 },
  { n: 19, title: "Ghostwalkers", yt: "cb-Zg9Clrwg", seconds: 179 },
  { n: 20, title: "The World Now", yt: "GuT8WZe2bAY", seconds: 171 },
  { n: 21, title: "Finale", yt: "Si8Kq3X0I8E", seconds: 78 },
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
