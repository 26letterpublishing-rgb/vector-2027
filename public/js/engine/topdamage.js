// The campaign's highest damage (Jason, 2026-12-17: "a new stat 'highest damage achieved' which remembers the
// highest damage applied through the whole campaign, and who delt it"; the end credits show "Highest Damage: 99999
// by (character name)"). The GM's fight screen keeps it on the GM's computer, per room, and it travels in campaign
// files. Only the PCs' hits count (Jason, 2026-12-17: "Make it PC exclusive"); *a tie keeps the first.
export const topDamageKey = (code) => `vector.topDamage.${code}`;

export function cleanTopDamage(v) {
  const amount = Math.floor(Number(v?.amount));
  const by = String(v?.by ?? "").trim().slice(0, 40);
  return Number.isFinite(amount) && amount > 0 && by ? { amount: Math.min(amount, 1e9), by } : null;
}

// The record after a hit of amount by name.
export function withHit(top, amount, by) {
  const hit = cleanTopDamage({ amount, by });
  if (!hit) return cleanTopDamage(top);
  const now = cleanTopDamage(top);
  return !now || hit.amount > now.amount ? hit : now;
}
