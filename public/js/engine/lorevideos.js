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
export const videoLength = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
