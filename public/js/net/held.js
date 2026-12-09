// Held changes (Jason, 2026-12-08: "When the GM cannot be connected to, the players should still be able to use
// the app to spend experience and buy things"). A phone that can't reach the GM's computer applies a change to its
// own copy of the character and keeps the message; it sends it again until the GM's computer confirms it.
// Each held message has a heldId, so the GM's computer applies it once however many times it arrives.

const seenKey = (code) => `vector.heldSeen.${code}`;
const KEEP = 300;

// GM side: true the first time this id arrives (and remembers it), false for a repeat.
export function firstArrival(code, id) {
  if (!id) return true;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(seenKey(code)) || "[]"); } catch { seen = []; }
  if (seen.includes(id)) return false;
  seen.push(id);
  try { localStorage.setItem(seenKey(code), JSON.stringify(seen.slice(-KEEP))); } catch { /* storage blocked */ }
  return true;
}

export const cleanHeldId = (id) => String(id || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40);
export const newHeldId = () => `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
