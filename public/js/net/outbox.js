// Messages and cards a phone must not miss (2026-12-23): one sent while the phone was away for a few seconds was lost
// (the XP arrived, its card didn't). The GM's computer keeps each one until the phone says it has it ("got"), and sends
// it again when the phone comes back; the phone shows each one once.
const KEEP = ["message", "gift", "load-done", "sh-leak"];
const MAX = 40, MAX_ALL = 400, // per player, and for the room
  TRIES = 5, MAX_AGE = 12 * 3600e3;
export const outboxKey = (code) => `vector.outbox.${code}`;
const gotKey = (code, player) => `vector.got.${code}.${player}`;

const read = (key, none) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? none; } catch { return none; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ } };

// GM: note a message on its way to one player. Returns what to send (with its id).
export function keepForPlayer(code, playerId, message, now = Date.now()) {
  if (!playerId || !KEEP.includes(message?.type)) return message;
  const mid = `m-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const kept = { ...message, mid };
  const list = read(outboxKey(code), []).filter((e) => now - e.at < MAX_AGE);
  let over = list.filter((e) => e.to === playerId).length + 1 - MAX;
  const left = list.filter((e) => e.to !== playerId || over <= 0 || (over -= 1, false));
  write(outboxKey(code), [...left, { to: playerId, at: now, tries: 0, message: kept }].slice(-MAX_ALL));
  return kept;
}
// GM: these files are gone (auto-delete at End Session): their messages aren't sent again.
export function dropFiles(code, ids) {
  const list = read(outboxKey(code), []);
  const left = list.filter((e) => !ids.includes(e.message?.file?.id));
  if (left.length !== list.length) write(outboxKey(code), left);
}
// GM: the phone has it.
export function playerGot(code, playerId, mid) {
  const list = read(outboxKey(code), []);
  const left = list.filter((e) => !(e.to === playerId && e.message.mid === mid));
  if (left.length !== list.length) write(outboxKey(code), left);
}
// GM: the phone is back: what it never confirmed, oldest first.
export function unconfirmed(code, playerId, now = Date.now()) {
  const list = read(outboxKey(code), []).filter((e) => now - e.at < MAX_AGE && e.tries < TRIES);
  const mine = list.filter((e) => e.to === playerId);
  for (const e of mine) e.tries += 1;
  write(outboxKey(code), list);
  return mine.map((e) => e.message);
}
// Phone: true the first time this message arrives.
export function firstTime(code, playerId, mid) {
  const got = read(gotKey(code, playerId), []);
  if (got.includes(mid)) return false;
  write(gotKey(code, playerId), [...got, mid].slice(-60));
  return true;
}
