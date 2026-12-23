// The first roll stands (Jason, 2026-12-23): reloading the phone while a dice result shows gave a free reroll. What the
// dice showed is kept on this device; after a reload the same dice land on the same faces. A paid reroll (Reverence,
// Lucky, a dice trick) forgets it. *Forgotten after 15 minutes, and fight rolls when a fight begins.
//   key: names the roll ("fight:..." or "check:..."). throws: [[5, 3], [4]] (Dice Explosions! throw again).
//   extra: anything else to remember (the Exertion spent on a check).
const STORE = "vector.keptRolls";
const KEEP_MS = 15 * 60 * 1000;
const MOST = 8;
function read() {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) || "[]");
    return Array.isArray(all) ? all.filter((r) => r && Array.isArray(r.throws) && Date.now() - r.at < KEEP_MS) : [];
  } catch { return []; }
}
const write = (all) => { try { if (all.length) localStorage.setItem(STORE, JSON.stringify(all.slice(-MOST))); else localStorage.removeItem(STORE); } catch { /* storage full or blocked */ } };
export const keptRoll = (key) => read().find((r) => r.key === key) || null;
// This throw's faces, if they were kept and fit the dice.
export function keptThrow(key, index, sides) {
  const t = key && keptRoll(key)?.throws[index];
  return Array.isArray(t) && t.length === sides.length && t.every((v, i) => Number.isInteger(v) && v >= 1 && v <= sides[i]) ? t : null;
}
export function keepThrow(key, index, values, extra = null) {
  if (!key) return;
  const all = read(), old = all.find((r) => r.key === key);
  write([...all.filter((r) => r !== old), { key, at: Date.now(), throws: [...(old?.throws || []).slice(0, index), [...values]], extra }]);
}
// from: keep the throws before this one (a reroll of a Dice Explosion only throws that part again).
export function forgetRoll(key, from = 0) {
  const all = read(), old = all.find((r) => r.key === key);
  if (!old) return;
  old.throws = old.throws.slice(0, from);
  write(all.filter((r) => r !== old || from > 0));
}
export const clearKept = (prefix) => write(read().filter((r) => !r.key.startsWith(prefix)));
