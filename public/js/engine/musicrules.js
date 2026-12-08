// How tense the fight music is (Jason, 2026-12-01). Pure rules, no DOM.
//   0 Lounge     until the first damage to anyone
//   1 Tension    after the first damage
//   2 Combat     Tension, and any one character has been damaged twice
//   3 Critical   Combat, and a character takes Stability (or Core) damage
//   4 Last Stand Critical, and a character takes Core damage and survives
// A death drops one level, never below Tension. Healing changes nothing.
// Every character counts, players and enemies. One hit moves it up one level at most.
export const MUSIC_LEVELS = ["Lounge", "Tension", "Combat", "Critical", "Last Stand"];

export const musicStart = () => ({ level: 0, hits: {} });

// What a damage event reached: "core", "stability", "armor", or null (no damage).
export function damageLayer(event) {
  const b = event.before || {}, a = event.after || {};
  if ((b.core ?? 0) > (a.core ?? 0)) return "core";
  if ((b.stability ?? 0) > (a.stability ?? 0)) return "stability";
  return event.amount > 0 ? "armor" : null;
}

// A damage event: returns the new level. `died` is true when this hit downed them.
export function musicOnDamage(st, event) {
  const layer = damageLayer(event);
  if (!layer) return st.level;
  const id = event.targetId;
  st.hits[id] = (st.hits[id] || 0) + 1;
  const died = (event.after?.core ?? 1) <= 0;
  const cur = st.level;
  if (cur === 0) st.level = 1;
  else if (cur === 1 && st.hits[id] >= 2) st.level = 2;
  else if (cur === 2 && layer !== "armor") st.level = 3;
  else if (cur === 3 && layer === "core" && !died) st.level = 4;
  return st.level;
}

// Someone died: down one level, never below Tension.
export function musicOnDefeat(st) {
  st.level = Math.max(1, st.level - 1);
  return st.level;
}

// The fight's result (combat's `victory` event side): "win" or "lose" from the players' side.
// "npc" means every player is down; a draw (everyone down) is a loss too.
export const endingFor = (side) => (side === "npc" || side === "draw" ? "lose" : "win");

// Hit sounds: 1-99 is the small riff, then one size up per extra digit; 0 plays nothing.
// From a quintillion ("e" numbers, 2026-12-08) the riff stays at its biggest: past 1e21 the digit count came out
// wrong ("1e+21" is 5 characters), and a riff per digit would drone on for minutes near the top.
export const riffTier = (d) => (d < 1 ? 0 : d < 100 ? 1 : Math.min(18, d < 1e21 ? String(Math.floor(d)).length - 1 : 18));
// The small riff's stabs: at least 1, 2 for 10-29, then one per 10 damage.
export const stabCount = (d) => (d < 10 ? 1 : d < 30 ? 2 : Math.floor(d / 10));
