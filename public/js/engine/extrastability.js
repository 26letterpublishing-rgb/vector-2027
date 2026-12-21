// Extra Stability for NPCs (Jason, 2026-12-20): "make it possible for NPCs to have more Stability, in the same way that
// armor adds it... like adding a third type of armor value." For boss fights: with a huge Threshold armor could make an
// NPC impossible to hurt, but every hit that reaches a ○ breaks at least one.
// It is a layer of ○ marks under all worn armor and over the NPC's own 10 Stability. Each mark uses the NPC's HP
// Threshold (as it is right now). It is HP, not armor: nothing skips it, and breaking it counts as reaching their HP.
// Kept on the character as { max, lost } so a phone's copy stays small; the points are made when a hit or a screen
// asks for them.
export const EXTRA_STABILITY_MAX = 90; // *with the usual 10: 100 in total
export const isExtra = (p) => p?.shape === "stability";

export function extraStabilityPoints(c, threshold) {
  const x = c?.extraStability;
  if (!(x?.max > 0)) return null;
  const t = Math.max(1, Math.floor(Number(threshold) || 1));
  return Array.from({ length: x.max }, (_, i) => ({ shape: "stability", threshold: t, broken: i < x.lost }));
}
export const extraLeft = (c) => (c?.extraStability ? Math.max(0, c.extraStability.max - c.extraStability.lost) : 0);

// After a hit: the ones it broke stay broken. Returns how many.
export function spendExtra(c, broke) {
  const n = (broke || []).filter(isExtra).length;
  if (n) c.extraStability.lost = Math.min(c.extraStability.max, c.extraStability.lost + n);
  return n;
}
export function refillExtra(c) { if (c?.extraStability) c.extraStability.lost = 0; }
// The GM's number (also mid-fight: what's lost stays lost).
export function setExtra(c, max) {
  if (Number.isInteger(max) && max > 0) c.extraStability = { max, lost: Math.min(max, c.extraStability?.lost || 0) };
  else delete c.extraStability;
}
