// How damage numbers read (Jason, 2026-11-28 and 2026-12-08):
//   up to 999,999,999,999   in full
//   a trillion and up        "1.92 TRILLION", "4.50 QUADRILLION"
//   a quintillion (1e18) up  Balatro-style "e" notation, 2 decimals: "6.60e26"
//   the biggest number       "∞ INFINITE" (about 1.8e308, where damage stops)
// Decimals round down, so a number never reads bigger than it is.
export const E_FROM = 1e18;
const WORDS = [[1e15, "QUADRILLION"], [1e12, "TRILLION"]];

export const isInfinite = (n) => n === Infinity || n >= Number.MAX_VALUE;

// The mantissa (1 ≤ m < 10, 2 decimals, rounded down) and the power of 10.
export function eParts(n) {
  let e = Math.floor(Math.log10(n));
  let m = n / 10 ** e;
  if (m >= 10) { m /= 10; e += 1; }
  if (m < 1) { m *= 10; e -= 1; }
  m = Math.floor(m * 100 + 1e-6) / 100;
  if (m >= 10) { m = 1; e += 1; }
  return { m, e };
}

export function fmtDamage(n) {
  if (isInfinite(n)) return "∞ INFINITE";
  const v = Number.isFinite(n) ? Math.max(0, n) : 0;
  if (v >= E_FROM) { const { m, e } = eParts(v); return `${m.toFixed(2)}e${e}`; }
  for (const [size, name] of WORDS) {
    if (v >= size) return `${(Math.floor((v / size) * 100) / 100).toFixed(2)} ${name}`;
  }
  return Math.round(v).toLocaleString("en-US");
}
