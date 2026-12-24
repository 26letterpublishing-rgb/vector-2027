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

// ---- The live signal. Everything is worked out from the dealer's name and the time (seconds), so the same dealer
// reads the same on every listing, and closing and opening the Black Market doesn't start it over.
const hash = (text) => { let a = 7; for (const ch of String(text)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0; return a; };
const rand = (seed, n) => { let a = (seed ^ Math.imul(n | 0, 0x9e3779b1)) >>> 0; a = Math.imul(a ^ (a >>> 15), 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
const ease = (f) => f * f * (3 - 2 * f);
const drift = (seed, t) => { const k = Math.floor(t); return rand(seed, k) + (rand(seed, k + 1) - rand(seed, k)) * ease(t - k); }; // 0-1, smooth, never repeats

// Jason (2026-12-24): "just a tiny bit tricky to tell what the reading is": for a moment a trustworthy dealer can read as
// risky, a risky one as either, and a cheat as risky. Never two steps off, and right most of the time.
export const SLIP = { every: 5, odds: 0.75, min: 0.8, max: 1.6, ramp: 0.22 };
const CLEAN = 1, RISKY = 5, CHEAT = 9;
export function readingAt(name, noise, t) {
  const seed = hash(name), at = t + rand(seed, -1) * 60; // dealers don't slip together
  const k = Math.floor(at / SLIP.every), into = at - k * SLIP.every;
  const now = noise + (drift(seed + 1, at * 0.9) - 0.5) * 1.6; // it's never quite still
  let mix = 0;
  if (rand(seed + 2, k) < SLIP.odds) {
    const long = SLIP.min + rand(seed + 3, k) * (SLIP.max - SLIP.min), from = 0.2 + rand(seed + 4, k) * (SLIP.every - long - 0.4), q = into - from;
    if (q > 0 && q < long) mix = ease(Math.min(1, q / SLIP.ramp, (long - q) / SLIP.ramp));
  }
  const to = noise <= 2 || noise >= 8 ? RISKY : rand(seed + 5, k) < 0.5 ? CLEAN : CHEAT;
  return Math.max(0, Math.min(NOISE_STEPS, now + (to - now) * mix));
}
// The line at one moment: `count` heights from -1 to 1. A clean dealer is one pure tone that swells and bends; static is
// many higher tones, each coming and going by itself, in bursts along the line. Nothing slides past.
const TONES = 11;
export function waveAt(name, noise, t, count = 90) {
  const seed = hash(name), n = readingAt(name, noise, t) / NOISE_STEPS, out = new Array(count), TAU = Math.PI * 2;
  const pitch = 3.2 + 1.5 * drift(seed + 10, t * 0.8), sway = 5 * drift(seed + 11, t * 0.7), loud = (0.5 + 0.4 * drift(seed + 12, t * 2.2)) * (1 - 0.7 * n);
  const tones = Array.from({ length: TONES }, (_, j) => ({ f: 5 + j * 2.1 + rand(seed + 20, j) * 1.5, p: rand(seed + 21, j) * TAU + (j % 2 ? 1 : -1) * t * (5 + rand(seed + 22, j) * 9), a: drift(seed + 30 + j, t * (4 + j * 0.5)) ** 2 }));
  const grit = 0.95 * n ** 1.3;
  for (let i = 0; i < count; i++) {
    const x = i / (count - 1);
    let hiss = 0;
    for (const o of tones) hiss += Math.sin(o.f * x * TAU + o.p) * o.a;
    const burst = 0.35 + 1.1 * drift(seed + 50 + Math.floor(t * 7), x * 6) * ease(t * 7 % 1) + 1.1 * drift(seed + 49 + Math.floor(t * 7), x * 6) * (1 - ease(t * 7 % 1));
    const y = (Math.sin((x - 0.5) * pitch * TAU + sway) * loud + hiss * grit * burst * 0.6) * Math.min(1, Math.sin(Math.PI * x) * 3); // both ends rest on the middle
    out[i] = Math.tanh(y * 1.15);
  }
  return out;
}
// What the line sounds like, read off the very points that were drawn: its height is the hum's loudness, its roughness
// is the static, its sharpest corner is the crackle, and how tightly it's wound is the pitch. All 0-1 but pitch (Hz).
export function voiceOf(ys) {
  let high = 0, rough = 0, sharp = 0, turns = 0;
  for (let i = 1; i < ys.length - 1; i++) {
    const bend = Math.abs(ys[i + 1] - 2 * ys[i] + ys[i - 1]) * (ys.length / 90) ** 2; // the same at any width
    high += Math.abs(ys[i]); rough += bend; sharp = Math.max(sharp, bend);
    if ((ys[i] >= 0) !== (ys[i - 1] >= 0)) turns++;
  }
  high /= ys.length; rough = Math.min(1, rough / ys.length * 1.35);
  return { hum: Math.min(1, high * 1.6) * (1 - rough) ** 2, hiss: rough, crackle: Math.min(1, sharp / 2.6) * rough, pitch: 190 + Math.min(30, turns) * 9 };
}
