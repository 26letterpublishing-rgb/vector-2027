// The story videos (Jason, 2026-12-12): once a session is over, the next time a player joins the room its video plays by
// itself, with a Skip button; every video unlocked so far is one dropdown in the inbox, never a message each.
// Pure rules, no DOM. `after` = the session that has to be over. Add a line here for each new episode.
export const LORE_VIDEOS = [
  { n: 1, title: "First Contact", yt: "6_IgE6CWTnw", seconds: 144, after: 1 },
];

// How many sessions are over: the last one the GM ended, or every one before the session that has begun.
export function sessionsOver(clock) {
  return Math.max(0, Math.floor(Number(clock?.ended) || 0), Math.floor(Number(clock?.session) || 0) - 1);
}
export function unlockedVideos(over, list = LORE_VIDEOS) {
  return list.filter((v) => v.yt && v.after <= (Number(over) || 0)).sort((a, b) => a.n - b.n);
}
// What plays by itself on joining: the newest unlocked one, unless it already did. `shown` = episode numbers.
export function videoToPlay(over, shown = [], list = LORE_VIDEOS) {
  const last = unlockedVideos(over, list).pop();
  return last && !shown.includes(last.n) ? last : null;
}
// What the inbox lists: everything unlocked up to the newest one that has played here (the video comes first, then the inbox).
export function inboxVideos(over, shown = [], list = LORE_VIDEOS) {
  const top = Math.max(0, ...shown);
  return unlockedVideos(over, list).filter((v) => v.n <= top);
}
// Whose videos: the character, not the room (a campaign can move to a new room code).
export const loreKey = (c) => (c?.id ? `${c.id}.${String(c.created || "").replace(/\D/g, "").slice(-14)}` : "");
export const videoLength = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
