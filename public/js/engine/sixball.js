// The Existential 6 Ball (Jason, 2026-12-24): "After you hit a character, even if it deals no damage, the next HP icon they
// have that would take damage becomes a 6 Ball icon that is treated as Square armor with threshold of 6."
// On the character it's only c.sixBall = true: the ball always sits on the next HP icon a hit would take (a boss's extra
// Stability first, then Stability, then Core). Under 6 damage: absorbed, the ball stays. 6 or more: it breaks, that HP icon
// is lost, and the rest carries on. It is HP, so no attack skips it. One at a time; it lasts until the fight ends.
import { extraLeft } from "./extrastability.js";

export const SIX_BALL = "existential-6-ball";
export const SIX = { threshold: 6, rating: 16, score: 105 };
export const isSix = (p) => p?.shape === "six";
// The ball as a point of the armor track (made fresh for each hit or screen).
export const sixPoints = (c) => (c?.sixBall ? [{ shape: "six", threshold: SIX.threshold, over: sixOver(c) }] : null);
// The HP icon it sits on: "extra" | "S" | "C" (null: none left).
export const sixOver = (c) => (extraLeft(c) ? "extra" : c?.hp?.stability > 0 ? "S" : c?.hp?.core > 0 ? "C" : null);

// After a hit: if the ball broke, its HP icon goes too. Returns which one, or null.
export function spendSix(c, broke) {
  if (!(broke || []).some(isSix)) return null;
  const over = sixOver(c);
  delete c.sixBall;
  if (over === "extra") c.extraStability.lost += 1;
  else if (over === "S") c.hp = { ...c.hp, stability: c.hp.stability - 1 };
  else if (over === "C") c.hp = { ...c.hp, core: c.hp.core - 1 };
  return over;
}
// Counts that icon in the hit's result (rules.js applyDamage).
export function withSix(applied, over) {
  if (over === "S") applied.stabilityLost += 1;
  if (over === "C") { applied.coreLost += 1; if (applied.hp.core <= 0) applied.defeated = true; }
  return applied;
}
// Does this hit turn an icon? Drones only count for a Drone Shepherd ("intentionally overpowered with them"; Jason).
// *Not your own hits on yourself, nor an exploding map object.
export function turnsSix(A, T, pf) {
  if (!A || !T || A.id === T.id || T.sixBall || pf?.kind === "object-blast" || !sixOver(T)) return false;
  return pf?.kind !== "drone" || A.className === "Drone Shepherd";
}
