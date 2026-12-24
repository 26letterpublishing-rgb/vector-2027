// Signal to Noise (Signal Hunter; Jason, 2026-12-24: "a new ability that shows Black Market trust levels, but in a
// totally unique way separate from Black Couriers"). Every dealer online has a live signal by their name: the likelier
// they are to cheat this character, the more static is in it. No number and no word, the player learns to read it.
// It follows the real chance (honesty, clean deals, Insight), and never changes it.
import { cheatChance } from "./blackmarket.js";

export const SIGNAL_TO_NOISE = "sh:signal-to-noise";
export const NOISE_STEPS = 10; // 0 = a clean wave … 10 = nothing but static (a cheat chance of 60% or more)
export const hearsDealers = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === SIGNAL_TO_NOISE);
export const dealerNoise = (c, name) => Math.min(NOISE_STEPS, Math.round(cheatChance(c, name) / 6));
// What the player's phone gets: { dealer: 0-10 }, or nothing without the Ability.
export const dealerSignals = (c, room) => (hearsDealers(c) ? Object.fromEntries((room?.online || []).map((n) => [n, dealerNoise(c, n)])) : undefined);

// The wave as points, w × h, exactly `turns` waves long so two in a row join up. The same dealer always looks the same.
export function wavePoints(name, noise, { w = 120, h = 24, turns = 5, step = 2 } = {}) {
  let seed = [...String(name)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed / 4294967296) * 2 - 1; };
  const n = Math.max(0, Math.min(1, noise / NOISE_STEPS)), out = [];
  for (let x = 0; x < w; x += step) {
    const y = Math.sin((x / w) * turns * Math.PI * 2) * (1 - n * 0.75) * 0.7 + rnd() * n;
    out.push([x, Math.round((h / 2 - Math.max(-1, Math.min(1, y)) * (h / 2 - 2)) * 10) / 10]);
  }
  return out;
}
