// The rare Jidōhanbaiki balls: a living skin (drawn by the graphics chip, so all of them move at full speed) and what
// comes off them: glow, smoke, sparks, flames. RARE: Ability -> which skin, what flies off it, how it breathes.
// Big flashes stay at 3 a second or fewer. calm (reduced motion): the skins stand still and nothing flies.
import * as THREE from "../vendor/three.module.min.js";
import { EARTH_LOOK } from "./earthball.js";
import { SOCCER_LOOK, soccerColor } from "./soccerball.js";
import { BRAIN_LOOK, brainJelly, brainMove, newBrain } from "./brainball.js";
import { LOGO_LOOK, logoPicture } from "./logoball.js";
import { ECLIPSE_LOOK, eclipseColor, eclipseGlow } from "./eclipseball.js";
import { MOON_LOOK, moonColor, moonGlow } from "./moonball.js";
import { TOKEN_LOOK, newToken, tokenMove } from "./goldentokenball.js";
import { PLANET_LOOK, planetColor, RINGED } from "./planetballs.js";

const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const hue = (h, l = 0.6) => { const f = (n) => { const k = (n + h * 12) % 12; return l - Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const WHITE = [1, 1, 1], GOLD = hex("#ffd24a"), CYAN = hex("#45e0ff"), GREEN = hex("#3dff7c"), PINK = hex("#ff4fb0"), VIOLET = hex("#a45bff"), EMBER = hex("#ff7a1e"), BLOOD = hex("#ff2b3d");
const TAU = Math.PI * 2, fr = (x) => x - Math.floor(x), rnd = (n) => fr(Math.sin(n * 127.1 + 3.7) * 43758.5453);
const DOT = 0, HALO = 1, STAR = 2, PUFF = 3, RING = 4, BIT = 5; // shapes (PUFF and BIT are solid, the rest are light)
const beat = (t) => { const p = fr(t * 1.15); return Math.exp(-((p - 0.1) ** 2) / 0.004) + 0.7 * Math.exp(-((p - 0.32) ** 2) / 0.006); };

// p(shape, x, y, z, size, color, alpha): in ball widths from its middle; x right, y up, z toward the viewer.
const halo = (p, c, a = 0.8, s = 2.3) => p(HALO, 0, 0, 1.02, s, c, a);
const smoke = (p, t, c, a = 0.4, n = 9, up = 2.6, speed = 0.42) => { for (let i = 0; i < n; i += 1) { const k = fr(t * speed + i / n), s = rnd(i + 5) - 0.5; p(PUFF, s * 1.1 + Math.sin(k * 5 + i * 2) * 0.35 * k, 0.35 + k * up, 0.9 + rnd(i) * 0.3, 0.45 + k * 0.95, c, a * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08))); } };
const rise = (p, t, c, n = 8, speed = 0.9, up = 2.1, size = 0.24) => { for (let i = 0; i < n; i += 1) { const k = fr(t * speed * (0.7 + rnd(i) * 0.6) + rnd(i + 20)); p(DOT, (rnd(i + 40) - 0.5) * 2.1, -0.5 + k * up, 1.05, size * (1 - k * 0.6), typeof c === "function" ? c(i) : c, 1 - k); } };
const orbit = (p, t, c, n, r, speed, tilt, size, shape = DOT) => { for (let i = 0; i < n; i += 1) { const a = t * speed + (i / n) * TAU; p(shape, Math.cos(a) * r, Math.sin(a) * r * tilt, Math.sin(a) < 0 ? 1.1 : -0.6, size, typeof c === "function" ? c(i) : c, 1); } };
const burst = (p, t, c, n, every, reach = 2.2, size = 0.28, shape = DOT) => { const k = fr(t / every), turn = Math.floor(t / every); if (k > 0.55) return; const q = k / 0.55; for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + rnd(turn + i) * 0.7, d = 0.7 + (1 - (1 - q) ** 3) * reach * (0.6 + rnd(i * 3 + turn) * 0.4); p(shape, Math.cos(a) * d, Math.sin(a) * d, 1.1, size * (1 - q * 0.5), typeof c === "function" ? c(i) : c, 1 - q); } };
const twinkle = (p, t, c, n, size = 0.85, speed = 1.5) => { for (let i = 0; i < n; i += 1) { const u = t * speed + i / n, k = fr(u), s = Math.floor(u) * 13 + i * 7, a = rnd(s) * TAU, d = 0.35 + rnd(s + 1) * 0.9; p(STAR, Math.cos(a) * d, Math.sin(a) * d, 1.15, size * Math.sin(k * Math.PI), c, 1); } };

// The Magic 8 Ball (Jason, 2026-12-24): pure black "like vantablack", with no light on it, and "above" every glow, so
// nothing ever changes its black: it's drawn after the glass (0) and the auras (2 and 3).
export const FLAT = new Set(["magic-8-ball"]);
export const ballOrder = (kind) => (FLAT.has(kind) || kind === "solar-eclipse" ? 5 : 0);

export const RARE = {
  // The pool balls 2 to 16 and the Cue (Jason, 2026-12-24): painted plain (ui/ballskins.js); what flies off hints at the power.
  // Scanner rings close in, lose it, and break up.
  "pool-cue": { skin: 26, plain: true, off: (p, t) => { for (const s of [0, 0.5]) { const k = fr(t * 0.45 + s), C = [0.35, 1, 0.6]; if (k < 0.7) p(RING, 0, 0, 1.05, 3.4 - 2 * (k / 0.7), C, 0.75 * Math.min(1, k * 5)); else { const q = (k - 0.7) / 0.3; for (let i = 0; i < 14; i += 1) { const a = i * TAU / 14 + s; p(BIT, Math.cos(a) * (1.15 + q * 0.5 * rnd(i)), Math.sin(a) * (1.15 + q * 0.5 * rnd(i + 9)) - q * 0.3, 1.05, 0.11, C, 1 - q); } } } p(HALO, 0, 0, -1.05, 2.3, WHITE, 0.5); } },
  // Two knocks, one right after the other.
  "pool-2": { skin: 27, plain: true, size: (t) => { const k = fr(t / 1.7) * 1.7, h = (at) => Math.exp(-(((k - at) / 0.06) ** 2)); return 1 + 0.09 * (h(0.15) + h(0.45)); }, off: (p, t) => { const k = fr(t / 1.7) * 1.7, C = [0.35, 0.6, 1]; for (const at of [0.15, 0.45]) { const q = (k - at) / 0.6; if (q > 0 && q < 1) { p(RING, 0, 0, 1.05, 1.1 + q * 2.3, C, 1 - q); for (let i = 0; i < 7; i += 1) { const a = i * TAU / 7 + at * 9; p(DOT, Math.cos(a) * (1 + q * 1.1), Math.sin(a) * (1 + q * 1.1), 1.05, 0.22, WHITE, 1 - q); } } } p(HALO, 0, 0, -1.05, 2.5, C, 0.7); } },
  // Three shots in a row, all at full strength.
  "pool-3": { skin: 28, plain: true, off: (p, t) => { const k = fr(t / 1.9) * 1.9; p(HALO, 0, 0, -1.05, 2.4, EMBER, 0.6); [[-0.95, 0.55], [0, 1.15], [0.95, 0.55]].forEach(([x, y], i) => { const q = (k - 0.15 - i * 0.16) / 0.3; if (q > 0 && q < 1) { p(STAR, x, y, 1.1, 2 * (1 - q * 0.6), GOLD, 1 - q); for (let j = 0; j < 4; j += 1) p(DOT, x * (1 + q * (0.5 + j * 0.3)), y * (1 + q * (0.5 + j * 0.3)), 1.1, 0.18, EMBER, 1 - q); } }); } },
  // A camera's corner marks, framing it.
  "pool-4": { skin: 29, plain: true, off: (p, t) => { const d = 1.28 + 0.07 * Math.sin(t * 2.2); p(HALO, 0, 0, -1.05, 2.6, VIOLET, 0.8); for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i < 4; i += 1) { p(BIT, sx * (d - i * 0.1), sy * d, 1.05, 0.11, WHITE, 0.95); p(BIT, sx * d, sy * (d - i * 0.1), 1.05, 0.11, WHITE, 0.95); } if (fr(t * 0.8) < 0.55) p(DOT, d - 0.25, d - 0.25, 1.1, 0.36, VIOLET, 1); } },
  // Five sparks circle, and one more drops in.
  "pool-5": { skin: 30, plain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, EMBER, 0.7); orbit(p, t, [1, 0.72, 0.25], 5, 1.4, 1.7, 0.45, 0.36); const k = fr(t * 0.55); p(STAR, 0, 2.1 - 1.1 * k * k, 1.1, 0.5 + 1.2 * k, WHITE, k < 0.9 ? k : (1 - k) * 10); } },
  // Seven lights go out one by one, then all come back at once.
  "pool-7": { skin: 31, plain: true, off: (p, t) => { const k = fr(t / 4.2) * 9, C = [1, 0.35, 0.42]; p(HALO, 0, 0, -1.05, 2.5, C, 0.55); for (let i = 0; i < 7; i += 1) { const a = Math.PI / 2 - i * TAU / 7; p(DOT, Math.cos(a) * 1.35, Math.sin(a) * 1.35, 1.05, 0.42, i >= Math.floor(k) || k > 7.6 ? [1, 0.8, 0.7] : C, i >= Math.floor(k) || k > 7.6 ? 1 : 0.18); } if (k > 7.6) { const q = (k - 7.6) / 1.4; p(RING, 0, 0, 1.05, 3.6 - 2.4 * q, WHITE, 1 - q); } } },
  // One gets knocked away, then the next, then the next.
  "pool-9": { skin: 32, plain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, GOLD, 0.7); for (let i = 0; i < 3; i += 1) { const u = t / 1.5 + i / 3, k = fr(u), n = Math.floor(u) * 3 + i, a = rnd(n) * TAU, d = 0.9 + k * 1.5; for (let j = 0; j < 6; j += 1) p(DOT, Math.cos(a) * (d - j * 0.11 * k), Math.sin(a) * (d - j * 0.11 * k), 1.05, 0.4 * (1 - j / 7), j ? GOLD : WHITE, (1 - k) * (1 - j / 7)); if (k < 0.2) p(STAR, Math.cos(a), Math.sin(a), 1.1, 1.5, WHITE, 1 - k * 5); } } },
  // A light running an endless figure eight around it.
  "pool-10": { skin: 33, plain: true, off: (p, t) => { const C = [0.4, 0.68, 1]; p(HALO, 0, 0, -1.05, 2.4, C, 0.7); for (let i = 0; i < 26; i += 1) { const a = t * 2.4 - i * 0.075; p(DOT, Math.sin(a) * 1.75, Math.sin(a) * Math.cos(a) * 1.5, Math.cos(a) > 0 ? 1.1 : -1.1, 0.4 * (1 - i / 28), i < 3 ? WHITE : C, 1 - i / 26); } } },
  // An amplifier's level bars, eleven of them, and the last one is over the top.
  "pool-11": { skin: 34, plain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, [1, 0.45, 0.2], 0.6); for (let i = 0; i < 11; i += 1) { const a = Math.PI * (1 - (i + 0.5) / 11), n = 1 + Math.floor((0.5 + 0.5 * Math.sin(t * 5 + i * 1.3) * Math.sin(t * 2.1 + i)) * 3.2) + (i === 10 ? 2 : 0); for (let j = 0; j < n; j += 1) p(BIT, Math.cos(a) * (1.18 + j * 0.15), Math.sin(a) * (1.18 + j * 0.15), 1.05, 0.12, j < 2 ? GREEN : j < 4 ? GOLD : EMBER, 1); } } },
  // A clock's twelve marks, the hand stepping round.
  "pool-12": { skin: 35, plain: true, off: (p, t) => { const n = Math.floor(t * 1.4) % 12, k = fr(t * 1.4); p(HALO, 0, 0, -1.05, 2.4, VIOLET, 0.65); for (let i = 0; i < 12; i += 1) { const a = Math.PI / 2 - i * TAU / 12, on = i === n; p(DOT, Math.cos(a) * 1.35, Math.sin(a) * 1.35, 1.05, on ? 0.62 - 0.2 * k : i % 3 ? 0.2 : 0.32, on ? WHITE : [0.8, 0.62, 1], 1); } } },
  // A roll breaks apart and falls: thirteen shards.
  "pool-13": { skin: 38, plain: true, off: (p, t) => { const C = [1, 0.5, 0.15], k = fr(t / 2.4), q = Math.max(0, (k - 0.25) / 0.75); p(HALO, 0, 0, -1.05, 2.4, C, 0.6); for (let i = 0; i < 13; i += 1) { const a = Math.PI / 2 - i * TAU / 13; p(BIT, Math.cos(a) * (1.3 + q * 0.35 * rnd(i)), Math.sin(a) * 1.3 - q * q * (1 + rnd(i + 5)) * 1.1, 1.05, 0.16, q ? [0.75, 0.3, 0.2] : C, q ? 1 - q : Math.min(1, k * 6)); } } },
  // Fourteen sparks climb and burst at the top.
  "pool-14": { skin: 39, plain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.5, GREEN, 0.7); for (let i = 0; i < 14; i += 1) { const u = t * 0.5 + i / 14, k = fr(u), x = (rnd(i * 3 + Math.floor(u)) - 0.5) * 2.6; if (k < 0.8) p(DOT, x, -1.4 + k * 3.6, 1.05, 0.26, GREEN, Math.min(1, k * 5)); else p(STAR, x, 1.48, 1.1, 1.1 * Math.sin((k - 0.8) / 0.2 * Math.PI), WHITE, 1); } } },
  // Flashbulbs.
  "pool-15": { skin: 36, plain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.8, GOLD, 0.8); for (let i = 0; i < 5; i += 1) { const u = t * 0.9 + i / 5, k = fr(u), n = Math.floor(u) * 13 + i * 7, an = rnd(n) * TAU, d = 1.15 + rnd(n + 1) * 0.35; p(STAR, Math.cos(an) * d, Math.sin(an) * d, 1.1, 1.7 * Math.sin(Math.PI * Math.min(1, k * 2.2)), WHITE, 1); } rise(p, t, GOLD, 6, 0.6, 2.3, 0.2); } },
  // All eight Attribute colors.
  "pool-16": { skin: 37, plain: true, off: (p, t) => { const A = ["#ff6673", "#45d7ff", "#6de293", "#e09aff", "#6f8cff", "#ffd24a", "#ff8fd0", "#ffa04d"].map(hex); p(HALO, 0, 0, -1.05, 2.7, A[Math.floor(t * 1.2) % 8], 0.7); orbit(p, t, (i) => A[i], 8, 1.45, 1.5, 0.95, 0.42); } },
  // The Existential 6 Ball: plain green, cold, and only half real. Every 6 seconds it's gone for a moment.
  "existential-6-ball": { skin: 25, size: (t) => { const k = fr(t / 6); return k > 0.9 && k < 0.955 ? 0.001 : 1; },
    off: (p, t) => { const k = fr(t / 6), away = k > 0.9 && k < 0.955, C = [0.55, 1, 0.82], a = t * 0.9, d = 0.16 + 0.12 * Math.sin(t * 0.7);
      if (away) { p(RING, 0, 0, 0, 1.2 + (k - 0.9) * 22, C, 0.8); p(DOT, 0, 0, 0, 0.5, C, 0.5); return; }
      p(HALO, Math.cos(a) * d, Math.sin(a) * d, -1.05, 2.35, C, 0.5 + 0.2 * Math.sin(t * 1.3)); p(HALO, -Math.cos(a) * d * 1.6, -Math.sin(a) * d * 1.6, -1.06, 2.5, [0.75, 0.95, 1], 0.28);
      if (k > 0.955) p(RING, 0, 0, 1.02, 1 + (k - 0.955) * 40, C, 1 - (k - 0.955) / 0.045);
      twinkle(p, t, [0.85, 1, 0.97], 3, 0.6, 0.8); } },
  // The seven other planets (ui/planetballs.js). Saturn and Uranus are bigger, for their rings.
  mercury: { skin: 45, planet: 1, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [1, 0.85, 0.65], 0.35); } },
  venus: { skin: 46, planet: 2, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [1, 0.8, 0.42], 0.7); } },
  mars: { skin: 47, planet: 4, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [1, 0.45, 0.28], 0.6); } },
  jupiter: { skin: 48, planet: 5, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [0.98, 0.78, 0.55], 0.55); } },
  saturn: { skin: 49, planet: 6, size: () => 1.35, off: (p) => { p(HALO, 0, 0, -1.05, 1.9, [1, 0.86, 0.6], 0.35); } },
  uranus: { skin: 50, planet: 7, size: () => 1.35, off: (p) => { p(HALO, 0, 0, -1.05, 1.9, [0.6, 0.95, 1], 0.4); } },
  neptune: { skin: 51, planet: 8, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [0.3, 0.5, 1], 0.75); } },
  // The Soccer Ball: stitched leather, turning slowly (ui/soccerball.js).
  "the-soccer-ball": { skin: 54, soccer: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, [0.55, 0.95, 0.65], 0.25); twinkle(p, t, WHITE, 1, 0.9, 0.6); } },
  // Solar Eclipse: bigger, a clear ball with the sun inside and room for its corona (ui/eclipseball.js). Drawn after the glows, so the moon stays black.
  "solar-eclipse": { skin: 57, eclipse: true, size: () => 1.75, off: (p, t) => { const b = eclipseGlow(t); p(HALO, 0, 0, -1.05, 3.5 + 0.3 * b, [1, 0.74, 0.42], 0.42 * b); p(HALO, 0, 0, -1.05, 2.5, [0.7, 0.82, 1], 0.3 * b); } },
  // Full Moon: the moon in its phases; its glow grows with it (ui/moonball.js).
  "full-moon": { skin: 53, moon: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.6, [0.78, 0.86, 1], 0.12 + 0.68 * moonGlow(t)); } },
  // Telepathy: a jelly brain in the same plastic (ui/brainball.js). 26letterpublishing: glossy black, a white logo (ui/logoball.js).
  telepathy: { skin: 55, brain: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.5, [0.86, 0.45, 1], 0.4 + 0.12 * Math.sin(t * 1.7)); } },
  "26letterpublishing": { skin: 56, logo: true, off: (p) => { p(HALO, 0, 0, -1.05, 2.5, [0.85, 0.92, 1], 0.32); } },
  // The Golden Token: a gold token rattling in a clear, scratched capsule (ui/goldentokenball.js).
  "golden-token": { skin: 52, token: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.5, GOLD, 0.45); twinkle(p, t, [1, 0.93, 0.65], 1, 0.8, 0.55); } },
  // Earth: the planet, turning under moving clouds (EARTH_LOOK in ui/earthball.js).
  earth: { skin: 44, earth: true, off: (p) => { p(HALO, 0, 0, -1.05, 2.55, [0.3, 0.62, 1], 0.7); } },
  // The Bowling Ball: all black, polished like a mirror, rolling (BOWLING_LOOK).
  "the-bowling-ball": { skin: 43, bowling: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, [0.75, 0.82, 1], 0.4); twinkle(p, t, WHITE, 1, 0.75, 0.5); } },
  // The Marble: clear glass that rolls slowly, with a twist of color inside (MARBLE_LOOK).
  "the-marble": { skin: 42, marble: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, [0.45, 0.85, 1], 0.25); twinkle(p, t, WHITE, 1, 0.9, 0.6); } },
  // Base Ball: it spins like a pitch.
  "base-ball": { skin: 41, plain: true, spin: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.4, WHITE, 0.45); for (let i = 0; i < 5; i += 1) { const k = fr(t * 1.6 + i / 5); p(DOT, 1.1 + k * 1.1, (rnd(i) - 0.5) * 1.3, -0.4, 0.3 * (1 - k), WHITE, 0.6 * (1 - k)); } } },
  // The Eye Ball: it always looks out of the machine, glances around and blinks (EYE_LOOK).
  "eye-ball": { skin: 40, eye: true, off: (p, t) => { p(HALO, 0, 0, -1.05, 2.5, GOLD, 0.5 + 0.15 * Math.sin(t * 1.7)); } },
  // Living gold. The glow is behind it, so its neighbors keep their colors.
  // Subtle (Jason, 2026-12-26: "glowing too much. make it way more subtle"): one soft light behind it, a rare glint.
  "the-one": { skin: 24, size: (t) => 1 + 0.015 * Math.sin(t * 1.5), off: (p, t) => { p(HALO, 0, 0, -1.05, 2.35, GOLD, 0.35 + 0.08 * Math.sin(t * 1.5)); twinkle(p, t, WHITE, 1, 0.6, 0.5); } },
  // Neon grid racing round, every color in turn, with a comet circling it.
  vector: { skin: 0, off: (p, t) => { const c = hue(fr(t * 0.45)); halo(p, c, 1, 2.6); for (let i = 0; i < 9; i += 1) { const a = t * 4.4 - i * 0.16; p(DOT, Math.cos(a) * 1.45, Math.sin(a) * 0.55 + Math.cos(a) * 0.35, Math.sin(a) < 0 ? 1.1 : -0.7, 0.42 * (1 - i / 10), hue(fr(t * 0.45 + i * 0.05)), 1 - i / 10); } } },
  // Harlequin diamonds that swap colors; confetti pops out.
  joker: { skin: 1, off: (p, t) => { halo(p, fr(t) < 0.5 ? PINK : GREEN, 0.75); burst(p, t, (i) => hue(i / 12), 12, 1.1, 2, 0.24, BIT); } },
  // Sweeping spotlights and camera flashes.
  showstopper: { skin: 2, off: (p, t) => { halo(p, PINK, 0.85); twinkle(p, t, WHITE, 4, 1.25, 1.3); } },
  // All eight Attribute colors spinning.
  "well-rounded": { skin: 3, off: (p, t) => { halo(p, hue(fr(t * 0.5)), 0.7); orbit(p, t, (i) => hue(i / 8), 8, 1.4, 2.4, 0.95, 0.34); } },
  // Chasing light bulbs, like the machine's own sign.
  jidohanbaiki: { skin: 4, off: (p, t) => { const f = Math.floor(t * 5) % 2; halo(p, f ? GOLD : BLOOD, 0.8); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU; p(DOT, Math.cos(a) * 1.28, Math.sin(a) * 1.28, 1.05, 0.3, i % 2 === f ? GOLD : WHITE, i % 2 === f ? 1 : 0.25); } } },
  // A waterfall, with spray and mist below.
  cascade: { skin: 5, off: (p, t) => { halo(p, CYAN, 0.55); for (let i = 0; i < 9; i += 1) { const k = fr(t * 1.3 + i / 9); p(DOT, (rnd(i) - 0.5) * 1.9, 0.5 - k * k * 2.3, 1.06, 0.26, CYAN, 1 - k); } for (let i = 0; i < 4; i += 1) p(PUFF, (i - 1.5) * 0.55 + Math.sin(t * 2 + i) * 0.2, -1.05, 1, 0.65, [0.8, 0.96, 1], 0.28); } },
  // Molten metal in the Attribute's color, with rays turning behind it.
  mastery: { skin: 6, off: (p, t, own) => { halo(p, own, 0.7 + 0.3 * Math.sin(t * 5), 2.5); for (let i = 0; i < 3; i += 1) p(STAR, 0, 0, -1.1, 3 + 0.4 * Math.sin(t * 4 + i), own, 0.6); rise(p, t, own, 6); } },
  // A radar sweep finds a target, then locks on.
  "ds:hunter-killer": { skin: 7, off: (p, t) => { const k = fr(t * 0.8); halo(p, EMBER, k > 0.7 ? 1 : 0.4); p(RING, 0, 0, 1.12, 2.6 - 1.5 * Math.min(1, k / 0.7), EMBER, 1); if (k > 0.7) twinkle(p, t, EMBER, 1, 1.4, 3); } },
  // Its own little swarm.
  "ds:swarm-strike": { skin: 8, off: (p, t) => { halo(p, GOLD, 0.45); for (let i = 0; i < 11; i += 1) { const a = t * (3 + rnd(i) * 2.6) * (i % 2 ? 1 : -1) + i, d = 1.2 + 0.4 * Math.sin(t * 5 + i * 2); p(DOT, Math.cos(a) * d, Math.sin(a * 1.3 + i) * d, 1.08, 0.24, i % 3 ? GOLD : CYAN, 1); } } },
  // Cracks that glow with a heartbeat.
  "cn:hurt-me-more": { skin: 9, size: (t) => 1 + 0.1 * beat(t), off: (p, t) => { const b = Math.min(1, beat(t)); halo(p, BLOOD, 0.3 + 0.7 * b, 2 + 0.7 * b); p(RING, 0, 0, 1.1, 1 + fr(t * 1.15) * 1.7, BLOOD, 0.8 * (1 - fr(t * 1.15))); } },
  // Every color boiling at once, in purple smoke.
  "ce:agent-of-chaos": { skin: 10, off: (p, t) => { halo(p, hue(fr(t * 1.1)), 0.8, 2.4); smoke(p, t, hex("#9a4dff"), 0.5, 8); burst(p, t, () => hue(fr(t * 1.7)), 8, 1.3); } },
  // Black feathers with an oil sheen, trailing dark smoke (pure black vanishes on a dark screen).
  "ce:black-swan": { skin: 11, off: (p, t) => { smoke(p, t, [0.3, 0.31, 0.4], 0.6, 13, 3, 0.4); halo(p, hex("#c9d6ff"), 0.45, 2); twinkle(p, t, WHITE, 2, 0.95, 0.9); } },
  // A new color and pattern before you can name the last one.
  "ce:unpredictable": { skin: 12, size: (t) => 1 + 0.12 * Math.exp(-fr(t * 1.8) * 7), off: (p, t) => { const n = Math.floor(t * 1.8), c = hue(rnd(n)); halo(p, c, 1 - 0.6 * fr(t * 1.8), 2.6); burst(p, t, c, 9, 1 / 1.8, 1.5); } },
  // A star about to blow: it swells, flashes, and burns.
  "ce:critical-mass": { skin: 13, size: (t) => { const k = fr(t * 0.55); return 1 + (k < 0.8 ? 0.14 * (k / 0.8) ** 3 : 0.14 * (1 - (k - 0.8) / 0.2)); }, off: (p, t) => { const k = fr(t * 0.55); halo(p, k > 0.8 ? WHITE : EMBER, k > 0.8 ? 1 : 0.5 + k * 0.5, k > 0.8 ? 3.2 : 2.4); for (let i = 0; i < 12; i += 1) { const q = fr(t * 1.5 + i / 12), x = (rnd(i) - 0.5) * 1.7; p(DOT, x * (1 - q * 0.6), 0.25 + q * 1.8 * (0.6 + rnd(i + 9) * 0.6), 0.95, 0.75 * (1 - q), q < 0.35 ? GOLD : EMBER, 0.9 * (1 - q)); } if (k > 0.8) p(RING, 0, 0, 1.15, 1 + (k - 0.8) * 11, WHITE, 1 - (k - 0.8) * 5); } },
  // Gunmetal, a laser scanning it, muzzle flashes.
  "bc:black-market-arsenal": { skin: 14, off: (p, t) => { halo(p, GOLD, 0.4); const u = t * 2.2, n = Math.floor(u), k = fr(u), a = rnd(n) * TAU; if (k < 0.45) { p(STAR, Math.cos(a) * 1.05, Math.sin(a) * 1.05, 1.15, 1.7 * (1 - k), GOLD, 1); for (let i = 0; i < 5; i += 1) p(DOT, Math.cos(a + (i - 2) * 0.16) * (1.1 + k * 3), Math.sin(a + (i - 2) * 0.16) * (1.1 + k * 3), 1.1, 0.2, EMBER, 1 - k * 2.2); } smoke(p, t, [0.55, 0.58, 0.62], 0.3, 5, 2); } },
  // Rings close on it, then the shot.
  "sh:kill-window": { skin: 15, off: (p, t) => { const k = fr(t * 0.9); for (const q of [k, fr(k + 0.5)]) p(RING, 0, 0, 1.12, 3 - 2 * q, CYAN, q); halo(p, k > 0.9 ? WHITE : CYAN, k > 0.9 ? 1 : 0.5, k > 0.9 ? 3 : 2.2); } },
  // A crystal ball: mist swirls inside and spills over the side.
  "sh:outcome-foresight": { skin: 16, off: (p, t) => { halo(p, VIOLET, 0.65 + 0.3 * Math.sin(t * 3), 2.5); for (let i = 0; i < 9; i += 1) { const a = t * 1.5 + (i / 9) * TAU; p(PUFF, Math.cos(a) * 1.25, -0.6 + Math.sin(a) * 0.35, Math.sin(a) < 0 ? 1 : -0.6, 0.75, hex("#c39bff"), 0.34); } twinkle(p, t, WHITE, 2, 0.8, 0.8); } },
  // Green code pouring down and dripping off.
  "ge:overwrite": { skin: 17, off: (p, t) => { halo(p, GREEN, 0.8); for (let i = 0; i < 12; i += 1) { const k = fr(t * (0.9 + rnd(i)) + rnd(i + 3)); p(BIT, (Math.floor(rnd(i + 8) * 9) - 4) * 0.27, 0.9 - k * 2.9, 1.06, 0.17, k < 0.2 ? WHITE : GREEN, 1 - k); } } },
  // A black hole, pulling light in.
  "ge:nullification": { skin: 18, off: (p, t) => { for (let i = 0; i < 26; i += 1) { const a = t * 3.2 + (i / 26) * TAU; p(DOT, Math.cos(a) * 1.6, Math.sin(a) * 0.42 + Math.cos(a) * 0.3, Math.sin(a) < 0 ? 1.1 : -0.8, 0.36, i % 3 ? EMBER : GOLD, 0.8); } for (let i = 0; i < 8; i += 1) { const k = fr(t * 0.7 + i / 8), a = i * 2.4 + k * 4, d = 2.6 * (1 - k) + 0.7; p(DOT, Math.cos(a) * d, Math.sin(a) * d, 1.05, 0.22, VIOLET, k); } } },
  // It caves in on itself, then springs back.
  "ge:collapse": { skin: 19, size: (t) => { const k = fr(t * 0.6); return k < 0.65 ? 1 - 0.32 * (k / 0.65) ** 2 : 0.68 + 0.32 * (1 - Math.exp(-(k - 0.65) * 16) * Math.cos((k - 0.65) * 45)); }, off: (p, t) => { const k = fr(t * 0.6); if (k < 0.65) for (let i = 0; i < 12; i += 1) { const q = fr(k * 2 + i / 12), a = i * 2.4; p(DOT, Math.cos(a) * (2.6 - 2 * q), Math.sin(a) * (2.6 - 2 * q), 1.05, 0.26, VIOLET, q); } else p(RING, 0, 0, 1.12, 0.8 + (k - 0.65) * 8, WHITE, 1 - (k - 0.65) / 0.35); halo(p, VIOLET, 0.7); } },
  // Two versions of itself, and you remember the other one.
  "ge:mandela-effect": { skin: 20, off: (p, t) => { const d = 0.45 + 0.35 * Math.sin(t * 3.3), j = fr(t * 0.9) < 0.18 ? (rnd(Math.floor(t * 14)) - 0.5) * 1.4 : 0; p(HALO, -d + j, 0, 1, 2, CYAN, 0.9); p(HALO, d + j, 0, 1, 2, PINK, 0.9); } },
  // A clock running backwards.
  "ge:retroactive-null": { skin: 21, off: (p, t) => { halo(p, CYAN, 0.55); for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU + Math.PI / 2, lit = Math.floor(fr(-t * 0.9) * 12) === i; p(DOT, Math.cos(a) * -1.4, Math.sin(a) * 1.4, 1.05, lit ? 0.6 : 0.24, lit ? WHITE : CYAN, 1); } } },
  // Holy light, gold motes rising.
  "ge:superior-reverence": { skin: 22, off: (p, t) => { halo(p, GOLD, 1, 2.8 + 0.3 * Math.sin(t * 2.5)); p(STAR, 0, 0, -1.1, 4.4 + 0.5 * Math.sin(t * 2.5), [1, 0.93, 0.7], 0.9); rise(p, t, GOLD, 11, 0.65, 2.9, 0.27); p(RING, 0, 1.4 + 0.08 * Math.sin(t * 2.5), 1.1, 0.75, GOLD, 1); } },
  // Clear glass: nothing there but the light on it.
  "ge:unseen-movement": { skin: 23, clear: true, off: (p, t) => { const k = fr(t * 0.45); if (k < 0.3) p(STAR, -0.42, 0.45, 1.1, 1.1 * Math.sin((k / 0.3) * Math.PI), WHITE, 0.9); } },
};

const LOOK = /* glsl */`
uniform float uT; uniform int uLook; uniform vec3 uOwn; varying vec3 vP; varying vec2 vU;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return ns(p)*.55+ns(p*2.1)*.3+ns(p*4.3)*.15; }
vec3 hu(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
float ln(float x,float w){ return smoothstep(w,0.,abs(fract(x)-.5)); }
// rgb: the color; a: how much of it is light of its own
vec4 look(vec3 p, vec2 u, float t){
  float a=atan(p.z,p.x)/6.28318, y=p.y; vec3 c=vec3(0.); float g=1.;
  // The noise is worked out once, here: every call in the list below would make the first frame slower.
  vec3 A=p*2., B=p*2.;
  if(uLook==5) A=vec3(p.xz*9.,y*1.6+t*4.5); else if(uLook==6) A=p*3.+vec3(0.,-t*.9,t*.5); else if(uLook==9) A=p*3.3; else if(uLook==10){ A+=t*.7; B-=t*.6; }
  else if(uLook==13) A=p*2.6+vec3(0.,-t*1.6,t*.6); else if(uLook==16){ A=p*2.2+vec3(sin(t*.8),t*.55,cos(t*.7))*1.2; B=p*3.5-t*.7; }
  else if(uLook==18) A=vec3(a*9.+y*2.+t*1.6,y*5.,t*.4); else if(uLook==20) A=p*3.+floor(t*9.);
  float n1=fb(A), n2=fb(B);
  if(uLook==0){ float l=max(ln(a*16.+t*1.2,.13),ln(y*5.-t*1.6,.13)); c=mix(vec3(.01,.03,.05),hu(a+t*.45),l); g=.4+1.6*l; }
  else if(uLook==1){ vec2 q=vec2(a*8.+t*.35,y*3.); float d=step(1.,mod(floor(q.x+q.y)+floor(q.x-q.y),2.)); vec3 k=fract(t)<.5?vec3(1.,.1,.55):vec3(.1,1.,.4); c=mix(vec3(.05,.02,.1),k,d); g=.9; }
  else if(uLook==2){ float b=pow(max(0.,cos((a+t*.32)*6.28318*3.+y*2.5)),6.)+pow(max(0.,cos((a-t*.24)*6.28318*2.-y*3.)),8.); c=vec3(.55,.03,.3)+b*vec3(1.,.85,.6)+step(.93,h3(floor(p*13.)+floor(t*7.)))*vec3(1.,.9,.5); g=.45+b; }
  else if(uLook==3){ c=hu(floor(fract(a+t*.55+y*.25)*8.)/8.); g=.75; }
  else if(uLook==4){ vec2 q=vec2(a*18.,y*6.); float d=smoothstep(.42,.25,length(fract(q)-.5)); float on=step(.5,fract((floor(q.x)+floor(q.y))*.5+floor(t*5.)*.5)); c=mix(vec3(.75,.02,.08),mix(vec3(.35,.2,.03),vec3(1.,.9,.35),on),d); g=.35+d*on*1.5; }
  else if(uLook==5){ float s=n1, f=smoothstep(.52,.75,s); c=mix(vec3(0.,.12,.55),vec3(0.,.65,1.),s); c=mix(c,vec3(1.),f); g=.45+f; }
  else if(uLook==6){ float n=n1, v=smoothstep(.07,0.,abs(n-.5)); c=mix(uOwn*.35,uOwn,n)+v*vec3(1.,.95,.8); g=.5+v*1.6+.35*sin(t*5.); }
  else if(uLook==7){ float w=fract(a-t*.8), s=pow(1.-w,5.); float gr=max(ln(y*4.,.06),ln(a*12.,.06)); c=vec3(.03,.05,.06)+vec3(1.,.35,.05)*(s+gr*.4); g=.5+s*1.4; }
  else if(uLook==8){ vec2 q=vec2(a*22.,y*7.); q.x+=.5*mod(floor(q.y),2.); float e=smoothstep(.3,.5,length(fract(q)-.5)), b=h1(floor(q.x)*3.1+floor(q.y)*7.7+floor(t*3.)); c=mix(b>.6?vec3(.2,1.,1.):vec3(1.,.72,.05),vec3(.08,.05,0.),e); g=.3+(1.-e)*step(.6,b)*1.5; }
  else if(uLook==9){ float q=fract(t*1.15), b=exp(-pow(q-.1,2.)/.004)+.7*exp(-pow(q-.32,2.)/.006); float n=abs(n1-.5), v=smoothstep(.05,0.,n)+.5*b*smoothstep(.16,0.,n); c=vec3(.05,.02,.03)+v*vec3(1.,.12,.1)*(.45+b); g=.5+v*(.4+1.8*b); }
  else if(uLook==10){ vec3 q=p*2.+vec3(n1,n2,t*.4)*2.4; float m=fb(q); c=hu(m*2.4+t*.5); c=mix(c,vec3(1.),pow(m,5.)*2.); g=.95; }
  else if(uLook==11){ float r=pow(1.-abs(fract(a*14.+sin(y*7.+t*1.4)*.35)-.5)*2.,3.), w=.5+.5*sin(y*9.-t*4.+a*12.); c=vec3(.015,.015,.03)+r*w*hu(a*2.+y+t*.3)*.55; g=.35+r*w; }
  else if(uLook==12){ float k=floor(t*1.8), m=mod(k,4.); vec3 k1=hu(h1(k)), k2=hu(h1(k)+.45); float d=m<1.?step(.5,fract(a*7.)):m<2.?step(.5,fract(y*4.)):m<3.?step(length(fract(vec2(a*12.,y*4.))-.5),.32):step(.5,fract(a*5.+y*3.)); c=mix(k1,k2,d); c=mix(c,vec3(h3(floor(p*22.)+floor(t*20.))),step(fract(t*1.8),.14)); g=.9; }
  else if(uLook==13){ float k=fract(t*.55), n=n1, hot=n+k*.35; c=mix(vec3(.25,.0,.0),vec3(1.,.28,.0),smoothstep(.3,.55,hot)); c=mix(c,vec3(1.,.95,.5),smoothstep(.55,.8,hot)); c=mix(c,vec3(1.),smoothstep(.78,.84,k)*(1.-smoothstep(.86,1.,k))); g=.7+hot; }
  else if(uLook==14){ float w=mod(floor(a*36.)+floor(y*12.),2.), s=smoothstep(.13,0.,abs(y-sin(t*3.)*.95)); c=mix(vec3(.05,.06,.07),vec3(.2,.22,.25),w)+s*vec3(1.,.75,.1); g=.2+s*2.; }
  else if(uLook==15){ float d=min(length((u-vec2(.25,.5))*vec2(2.,1.)),length((u-vec2(.75,.5))*vec2(2.,1.))), r=ln(d*7.+t*2.,.16), k=fract(t*.9); c=mix(vec3(.01,.05,.1),vec3(.15,.9,1.),r)+step(.9,k)*.8; g=.4+r; }
  else if(uLook==16){ float n=n1, m=n2; c=mix(vec3(.12,.02,.35),vec3(.72,.4,1.),n)+smoothstep(.55,.75,m)*vec3(.5,.7,1.); g=.55+n*.8; }
  else if(uLook==17){ vec2 q=vec2(a*24.,y*8.); float x=floor(q.x), v=1.5+h1(x)*3., f=fract(q.y/9.+t*v*.22+h1(x+9.)), l=pow(f,5.); float ch=step(.45,h3(vec3(floor(q*vec2(3.,3.)),floor(t*6.+x)))); c=vec3(0.,.05,.02)+ch*(l*vec3(.15,1.,.4)+smoothstep(.94,1.,f)*vec3(.8)); g=.5+l*ch*1.6; }
  else if(uLook==18){ float s=n1, b=smoothstep(.45,.0,abs(y+.15*sin(a*6.28+t)))*s; c=b*vec3(1.9,.8,.25)+vec3(.0,.0,.02)+step(.988,h3(floor(p*20.)))*vec3(.7); g=.3+b*1.6; }
  else if(uLook==19){ float d=min(length((u-vec2(.25,.5))*vec2(2.,1.)),length((u-vec2(.75,.5))*vec2(2.,1.))), k=fract(t*.6), r=ln(d*6.+(k<.65?k*7.:0.),.2); c=mix(vec3(.05,.0,.12),vec3(.68,.3,1.),r)+(k>=.65?exp(-(k-.65)*14.):0.); g=.4+r; }
  else if(uLook==20){ float n=n1, s=smoothstep(-.1,.1,sin(t*2.2)+(n-.5)*.7); float st=step(.5,fract(a*6.)), dt=step(length(fract(vec2(a*10.,y*4.))-.5),.3); c=mix(mix(vec3(0.,.12,.2),vec3(.1,.9,1.),st),mix(vec3(.25,0.,.12),vec3(1.,.3,.7),dt),s); g=.8; }
  else if(uLook==21){ float s=ln(a*5.+y*2.4+t*1.5,.17), k=ln(a*24.,.1)*step(.55,abs(y)); c=vec3(.01,.06,.12)+s*vec3(.2,.9,1.)+k*vec3(1.); g=.4+s; }
  else if(uLook==24){ float s=smoothstep(.22,0.,abs(fract(a+y*.12-t*.15)-.5)); c=mix(vec3(1.,.74,.03),vec3(1.,.9,.4),s); g=.22+s*.18; }
  else if(uLook==25){ c=vec3(.004,.4,.1); g=.16; }
  else { float r=pow(.5+.5*cos(a*6.28318*12.+t*2.5),3.); c=mix(vec3(.85,.5,.04),vec3(1.,.97,.8),r*(.45+.55*abs(y)))+.18*sin(t*2.5); g=.65+r*.7; }
  return vec4(max(c,0.),g);
}`;
// The Eye Ball. n: which way this spot faces the viewer (the iris stays in front); p: the spot on the ball (the veins roll with it).
const EYE_LOOK = /* glsl */`
vec2 glance(float k){ return vec2(h1(k)-.5,h1(k+31.)-.5)*vec2(.95,.6); }
vec4 eyeLook(vec3 n, vec3 p, float t){
  float s=t*.75, k=floor(s); vec2 g=mix(glance(k),glance(k+1.),smoothstep(.0,.12,fract(s)));
  vec3 d=normalize(vec3(g,1.)); float a=acos(clamp(dot(n,d),-1.,1.));
  vec3 u=normalize(vec3(d.z,0.,-d.x)), v=cross(d,u); float w=atan(dot(n,v),dot(n,u));
  float pu=.18+.05*sin(t*.9); vec3 c;
  float q=clamp((a-pu)/(.52-pu),0.,1.), fib=.78+.2*sin(w*23.+sin(w*7.)*2.)+.1*sin(w*61.);
  vec3 iris=vec3(1.,.78,.2)*fib*(.6+.55*min(1.,q*1.6))*mix(1.,.3,smoothstep(.86,1.,q));
  float b=abs(ns(p*3.2)-.5), vein=smoothstep(.035,0.,b)*smoothstep(.75,1.25,a);
  vec3 white=mix(vec3(.97,.95,.92),vec3(.8,.16,.15),vein*.85);
  c=mix(vec3(.01),iris,smoothstep(pu-.015,pu+.015,a)); c=mix(c,white,smoothstep(.505,.535,a));
  float bl=fract(t*.23), lid=1.1*max(0.,1.-abs(bl-.5)/.03); if(lid>0.&&abs(n.y)>1.-lid) c=vec3(.1,.085,.12);
  return vec4(c,.22);
}`;
// The Marble. p: the spot on the ball; e: the way to the viewer, both turning with the ball. The ray bends as it enters
// the glass, then goes through the three ribbons. x, y, z = color, w = how solid it is there.
const MARBLE_LOOK = /* glsl */`
vec3 rollM(vec3 v,float a){ float c=cos(a), s=sin(a); vec3 k=normalize(vec3(.9,.25,.35)); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
vec4 marbleLook(vec3 p, vec3 e, float t){
  p=rollM(p,t*.7); e=rollM(e,t*.7); vec3 d=refract(-e,p,1./1.5), c=vec3(0.); float L=-2.*dot(p,d), left=1.;
  for(int i=1;i<30;i++){ vec3 q=p+d*L*float(i)/30.; float r2=q.x*q.x+q.z*q.z, room=.46*(1.-q.y*q.y*1.25);
    if(room<=0.||r2>room*room) continue;
    float a=(atan(q.z,q.x)+q.y*2.6)/6.2831853*3.+6., k=floor(a+.5), off=abs(a-k)*sqrt(r2)*2.1; if(off>.085) continue;
    float o=min(1.,(1.-off/.085)*1.1)*.75*min(1.,(1.-sqrt(r2)/room)*7.)*left; k=mod(k,3.);
    c+=(k<.5?vec3(.27,.89,.55):k<1.5?vec3(.98,.99,1.):vec3(.14,.52,.91))*o; left-=o; if(left<.05) break; }
  return vec4(c,1.-left);
}`;
// The Bowling Ball. n: which way this spot faces the viewer (the reflections stay still); p: the spot on the ball (the holes
// roll); up: the viewer's up, turning with p (a hole's lower wall catches the light).
const BOWLING_LOOK = /* glsl */`
vec3 rollB(vec3 v, float a){ float c=cos(a), s=sin(a); vec3 k=normalize(vec3(.95,.18,.2)); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
vec3 bowlingLook(vec3 n, vec3 p, vec3 up){
  vec3 q=normalize(vec3(-.17,.3,1.)), q2=normalize(vec3(.17,.3,1.)), q3=normalize(vec3(0.,-.14,1.)); float h=distance(p,q)/.115, h2=distance(p,q2)/.115, h3=distance(p,q3)/.14;
  if(h2<h){ h=h2; q=q2; } if(h3<h){ h=h3; q=q3; }
  float low=clamp(-dot(p-q,up)/.12,-1.,1.);
  // A tall window beside the ball: its sides follow the ball's outline, its top and bottom bow with it.
  float r=length(n.xy), th=atan(n.y,-n.x), u=(r-.7)/.15, v=(th-.72)/.46;
  float e=.06, box=smoothstep(1.,1.-e*2.,abs(u))*smoothstep(1.,1.-e,abs(v))*smoothstep(.03,.075,abs(v))*smoothstep(.05,.13,abs(u))*(.62+.38*v);
  float strip=smoothstep(.05,.0,abs(length(n.xy-vec2(-.12,.16))-.9))*smoothstep(.1,.7,n.x-n.y*.6);
  float floorGlow=smoothstep(-.35,-.85,n.y)*.13, rim=pow(1.-abs(n.z),3.)*.5;
  vec3 c=vec3(.035,.036,.045)+vec3(.10,.105,.12)*pow(max(0.,dot(n,normalize(vec3(-.45,.6,.66)))),3.)+vec3(1.)*box*.95+vec3(.7,.8,1.)*(strip*.55+floorGlow+rim);
  c=mix(c,vec3(.5,.53,.6)*(.45+.55*low),smoothstep(1.2,1.1,h));
  return mix(c,vec3(.30,.32,.37)*max(0.,low)*smoothstep(.35,1.,h),smoothstep(1.05,.97,h));
}`;
const time = { value: 0 };
// The one gold token inside every Golden Token ball.
const token = newToken(), coin = { value: new THREE.Matrix3() }, coinAt = { value: new THREE.Vector3() };
const showToken = () => { coin.value.fromArray(token.axes.flat()); coinAt.value.set(...token.at); };
for (let i = 0; i < 90; i += 1) tokenMove(token, 1 / 60);
const brain = newBrain(), uBrain = { value: new THREE.Matrix3() }, uBrainAt = { value: new THREE.Vector3() }, uJelly = { value: new THREE.Vector3() };
const showBrain = () => { uBrain.value.fromArray(brain.axes.flat()); uBrainAt.value.set(...brain.at); uJelly.value.set(...brainJelly(brain)); };
showBrain();
let logoTexture = null, tokenAt = 0, brainAt = 0;
export const ballTime = () => time.value;
showToken();
// How a ball is turned by hand (ui/ballclose.js), for the looks that always face the viewer. Everywhere else: not at all.
const noTurn = { value: new THREE.Matrix3() };
// Balls that turn (or drift) by the clock alone: held up close, their own clock stops.
export const turnsItself = (kind) => { const r = RARE[kind]; return Boolean(r && (r.spin || r.marble || r.bowling || r.soccer || r.earth || r.planet)); };
// Balls drawn from their painted picture (the others draw everything themselves).
export const paintedBall = (kind) => { const r = RARE[kind]; return !r || !(r.planet || r.soccer || r.eclipse || r.moon || r.brain || r.logo || r.token || r.bowling || r.marble || r.clear || r.eye); };
// How much wider than the others a ball is drawn, always.
export const ballRoom = (kind) => (RARE[kind]?.eclipse ? 1.75 : RINGED(RARE[kind]?.planet) ? 1.35 : 1);
// The ball's material: the plain skin, or a living one for a rare ball (its icon stays on both sides).
// clock, turn: this ball's own time and hand-turned matrix (shader uniforms).
export function ballMaterial(kind, own, map, { clock = time, turn = noTurn } = {}) {
  if (FLAT.has(kind)) return new THREE.MeshBasicMaterial({ map, transparent: true });
  const rare = RARE[kind], m = new THREE.MeshPhysicalMaterial({ map: rare?.clear ? null : map, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  if (rare?.spin) { // the whole ball turns inside its own outline
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = clock;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;\nvec3 pitch(vec3 v){ float a=uT*2.6, c=cos(a), s=sin(a); vec3 k=normalize(vec3(.8,.5,.33)); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }")
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = pitch(objectNormal);").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = pitch(transformed);");
    };
    m.customProgramCacheKey = () => "ball-spin";
  }
  if (!rare || rare.plain) return m;
  if (rare.token || rare.brain) m.transparent = true; // (it still hides the glow of what is behind it)
  if (rare.eclipse) Object.assign(m, { transparent: true, depthWrite: false });
  if (rare.marble) Object.assign(m, { map: null, transparent: true, roughness: 0.04 });
  if (RINGED(rare.planet)) m.transparent = true; // (it still hides what is behind it: the empty part is discarded)
  if (rare.clear) Object.assign(m, { transparent: true, depthWrite: false, roughness: 0.02 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: clock, uTurn: turn, uLook: { value: rare.skin }, uOwn: { value: new THREE.Vector3(...hex(own)) } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; varying vec2 vU;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = normalize(position); vU = uv;");
    if (rare.planet) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; uniform mat4 modelViewMatrix; varying vec3 vP;\n${PLANET_LOOK}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${planetColor(rare.planet)}`);
      return;
    }
    if (rare.soccer) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; uniform mat4 modelViewMatrix; varying vec3 vP;\n${SOCCER_LOOK}`).replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${soccerColor}`);
      return;
    }
    if (rare.eclipse) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; uniform mat3 uTurn;\n${ECLIPSE_LOOK}`).replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${eclipseColor}`);
      return;
    }
    if (rare.moon) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; uniform mat4 modelViewMatrix; varying vec3 vP;\n${MOON_LOOK}`).replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${moonColor}`);
      return;
    }
    if (rare.brain) {
      Object.assign(s.uniforms, { uBrain, uBrainAt, uJelly });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform mat4 modelViewMatrix; uniform mat3 uTurn;\n${BRAIN_LOOK}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
          vec3 tn=normalize(vNormal); mat3 tm=transpose(mat3(modelViewMatrix)); vec4 tk=brainLook(tn.xy,tn,normalize(tm*tn),normalize(tm*vec3(tn.xy,-tn.z)));
          gl_FragColor=vec4(pow(tk.rgb,vec3(2.2)),tk.a);`);
      return;
    }
    if (rare.logo) {
      logoTexture ||= new THREE.CanvasTexture(logoPicture()); logoTexture.anisotropy = 4;
      Object.assign(s.uniforms, { uLogo: { value: logoTexture } });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;\n${LOGO_LOOK}`)
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  gl_FragColor=vec4(pow(logoLook(normalize(vNormal),normalize(vP)),vec3(2.2)),1.);");
      return;
    }
    if (rare.token) {
      Object.assign(s.uniforms, { uCoin: coin, uCoinAt: coinAt });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform mat4 modelViewMatrix;\n${TOKEN_LOOK}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
          vec3 tn=normalize(vNormal); mat3 tm=transpose(mat3(modelViewMatrix)); vec4 tk=tokenLook(tn.xy,tn,normalize(tm*tn),normalize(tm*vec3(tn.xy,-tn.z)));
          gl_FragColor=vec4(pow(tk.rgb,vec3(2.2)),tk.a);`);
      return;
    }
    if (rare.earth) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; varying vec3 vP;\n${EARTH_LOOK}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
          vec3 ep=normalize(vP); float ea=uT*-.35; ep=vec3(ep.x*cos(ea)+ep.z*sin(ea),ep.y,ep.z*cos(ea)-ep.x*sin(ea));
          gl_FragColor=vec4(pow(clamp(earthLook(map,ep,normalize(vNormal),uT),0.,1.),vec3(2.2)),1.);`);
      return;
    }
    if (rare.bowling) {
      s.vertexShader = s.vertexShader.replace("varying vec2 vU;", "varying vec2 vU; varying vec3 vUp;").replace("#include <project_vertex>", "#include <project_vertex>\nvUp = transpose(mat3(modelViewMatrix)) * vec3(0.,1.,0.);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; varying vec3 vP; varying vec3 vUp;\n${BOWLING_LOOK}`)
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor=vec4(pow(clamp(bowlingLook(normalize(vNormal),rollB(normalize(vP),uT*-1.5),rollB(normalize(vUp),uT*-1.5)),0.,1.),vec3(2.2)),1.);");
      return;
    }
    if (rare.marble) {
      s.vertexShader = s.vertexShader.replace("varying vec2 vU;", "varying vec2 vU; varying vec3 vE;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvE = transpose(mat3(modelViewMatrix)) * (isOrthographic ? vec3(0.,0.,1.) : -mvPosition.xyz);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uT; varying vec3 vP; varying vec3 vE;\n${MARBLE_LOOK}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
          vec3 vn=normalize(vNormal); vec4 mk=marbleLook(normalize(vP),normalize(vE),uT);
          float rim=pow(1.-abs(vn.z),2.6), low=smoothstep(.5,1.,-vn.y*.75+vn.x*.3+vn.z*.35)*.3;
          float win=smoothstep(.3,.04,length(vec2(vn.x+.4,vn.y-.48))), sm=smoothstep(.2,.03,length(vec2((vn.x-.42)*.8,(vn.y+.5)*1.4)))*.35;
          float g=clamp(rim*.85+low,0.,1.), sh=clamp(win+sm,0.,1.), under=max(mk.w,.2);
          vec3 col=mix(vec3(.03,.09,.12)*(1.-mk.w)+mk.xyz*(.75+.25*vn.y),vec3(.55,.85,.95),g*.8);
          gl_FragColor=vec4(pow(mix(col,vec3(1.),sh),vec3(2.2)),clamp(under+g*.7+sh,0.,1.));`);
      return;
    }
    if (rare.clear) {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uT; varying vec3 vP;")
        // Clear in the middle, bright at the edge, with a curved window shine and a glint that slides across.
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
          vec3 vn=normalize(vNormal); float rim=pow(1.-abs(vn.z),2.6), low=smoothstep(.55,.95,-vn.y*.75+vn.z*.45)*.5;
          float win=smoothstep(.13,.05,length(vec2(vn.x+.42,(vn.y-.46)*1.5)))*.95, sm=smoothstep(.07,.02,length(vn.xy-vec2(.5,-.5)))*.7;
          float sl=smoothstep(.1,0.,abs(vn.x*.8+vn.y*.6-(fract(uT*.45)*3.6-1.8)))*.55;
          gl_FragColor=vec4(mix(vec3(.62,.85,1.),vec3(1.),clamp(win+sm+sl,0.,1.)),clamp(.07+rim*.85+low*.35+win+sm+sl,0.,1.));`);
      return;
    }
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${LOOK}${rare.eye ? `uniform mat3 uTurn;${EYE_LOOK}` : ""}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec4 lk=${rare.eye ? "eyeLook(normalize(vNormal)*uTurn,normalize(vP),uT)" : "look(normalize(vP),vU,uT)"}; lk.rgb=pow(min(lk.rgb,vec3(1.5)),vec3(2.2));
        float dc=min(length((vU-vec2(.25,.5))*vec2(512.,256.)),length((vU-vec2(.75,.5))*vec2(512.,256.))), ic=${rare.eye ? "0." : "smoothstep(47.,44.,dc)"};
        diffuseColor.rgb=mix(lk.rgb,diffuseColor.rgb,ic); totalEmissiveRadiance+=lk.rgb*lk.a*(1.-ic);`);
  };
  m.customProgramCacheKey = () => (rare.brain ? "ball-brain" : rare.logo ? "ball-logo" : rare.eclipse ? "ball-eclipse" : rare.soccer ? "ball-soccer" : rare.moon ? "ball-moon" : rare.token ? "ball-token" : rare.planet ? `ball-planet-${rare.planet}` : rare.earth ? "ball-earth" : rare.bowling ? "ball-bowling" : rare.marble ? "ball-marble" : rare.clear ? "ball-glass" : rare.eye ? "ball-eye" : "ball-rare");
  return m;
}
export const ballSize = (kind, calm = false) => (calm ? 1 : RARE[kind]?.size?.(time.value) ?? 1);

// Everything that flies off the rare balls of one scene: two draws, whatever the number of balls.
// quads: small squares instead of points, which a phone cuts off above about 500 pixels (a ball up close). order: added to their place in the drawing.
export function ballAuras(scene, { calm = false, max = 2600, quads = false, order = 0 } = {}) {
  const right = new THREE.Vector3(), up = new THREE.Vector3(), eye = new THREE.Vector3(), at = new THREE.Vector3(), buf = new THREE.Vector2();
  const layerOf = (light) => {
    const g = quads ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), pos = new Float32Array(max * 3), tint = new Float32Array(max * 4), look = new Float32Array(max * 2);
    if (quads) { g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); }
    for (const [name, a, n] of [[quads ? "spot" : "position", pos, 3], ["tint", tint, 4], ["look", look, 2]]) { const b = new (quads ? THREE.InstancedBufferAttribute : THREE.BufferAttribute)(a, n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 600 } }, blending: THREE.CustomBlending, premultipliedAlpha: true,
      // Light adds to what is behind it (the page too); smoke and confetti cover it.
      blendSrc: THREE.OneFactor, blendDst: light ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: light ? THREE.ZeroFactor : THREE.OneFactor, blendDstAlpha: light ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      vertexShader: quads ? "attribute vec3 spot; attribute vec4 tint; attribute vec2 look; varying vec4 vT; varying float vS; varying vec2 vQ; void main(){ vT=tint; vS=look.y; vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(spot,1.); gl_Position.xy+=position.xy*look.x*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); }" : "attribute vec4 tint; attribute vec2 look; uniform float uH; varying vec4 vT; varying float vS; void main(){ vT=tint; vS=look.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=max(1.,look.x*projectionMatrix[1][1]*uH/gl_Position.w); }",
      fragmentShader: `varying vec4 vT; varying float vS; ${quads ? "varying vec2 vQ;" : ""} void main(){ vec2 q=${quads ? "vQ" : "gl_PointCoord*2.-1."}; float d=length(q), a;
        if(vS<.5) a=exp(-d*d*5.)-.0067; else if(vS<1.5) a=smoothstep(.22,.46,d)*pow(max(0.,1.-d),1.35)*1.7; else if(vS<2.5) a=max(0.,.045/(abs(q.x)+.045)*pow(max(0.,1.-abs(q.y)),2.)*pow(max(0.,1.-abs(q.x)),3.)+.045/(abs(q.y)+.045)*pow(max(0.,1.-abs(q.x)),2.)*pow(max(0.,1.-abs(q.y)),3.));
        else if(vS<3.5) a=pow(max(0.,1.-d*d),1.6); else if(vS<4.5) a=smoothstep(.12,.0,abs(d-.86)); else a=step(max(abs(q.x),abs(q.y)),.8);
        a=clamp(a*vT.a,0.,1.); if(a<.004) discard; gl_FragColor=vec4(vT.rgb*a,a); }` });
    const mesh = quads ? new THREE.Mesh(g, m) : new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = (light ? 3 : 2) + order; scene.add(mesh);
    return { g, m, pos, tint, look, n: 0, mesh };
  };
  const light = layerOf(true), solid = layerOf(false);
  const bursts = [];
  return {
    // balls: [{ kind, own, at: Vector3 (world), r, seed }]
    update(balls, camera, renderer, now, less = 1) {
      time.value = calm ? 0.35 : now / 1000 % 4000;
      const step = (at) => Math.min(0.033, Math.max(0, time.value - at)); // (each on its own: a ball up close has auras of its own)
      if (!calm && balls.some((b) => RARE[b.kind]?.token)) { tokenMove(token, step(tokenAt)); tokenAt = time.value; showToken(); }
      if (!calm && balls.some((b) => RARE[b.kind]?.brain)) { brainMove(brain, step(brainAt)); brainAt = time.value; showBrain(); }
      const H = renderer.getDrawingBufferSize(buf).y;
      light.n = solid.n = 0;
      if (!calm) {
        right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
        const draw = (b, off, t) => {
          if (camera.isPerspectiveCamera) eye.copy(camera.position).sub(b.at).normalize(); else eye.setFromMatrixColumn(camera.matrixWorld, 2);
          off((shape, x, y, z, size, c, a) => {
            const l = shape === PUFF || shape === BIT ? solid : light; if (l.n >= max || a <= 0) return;
            at.copy(b.at).addScaledVector(right, x * b.r).addScaledVector(up, y * b.r).addScaledVector(eye, z * b.r);
            const i = l.n++; l.pos.set([at.x, at.y, at.z], i * 3); l.tint.set([c[0], c[1], c[2], a * less], i * 4); l.look.set([size * b.r, shape], i * 2);
          }, t, b.tint ||= hex(b.own));
        };
        for (const b of balls) { const rare = RARE[b.kind]; if (rare) draw(b, rare.off, time.value); }
        for (const b of [...bursts]) { const k = (now - b.born) / 700; if (k > 1) { bursts.splice(bursts.indexOf(b), 1); continue; }
          draw(b, (p) => { p(RING, 0, 0, 1.2, 1 + k * 3.4, b.tint || WHITE, 1 - k); p(HALO, 0, 0, 1.2, 3.4, WHITE, (1 - k) ** 2); for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU, d = 0.8 + (1 - (1 - k) ** 3) * 2.8 * (0.7 + rnd(i) * 0.4); p(DOT, Math.cos(a) * d, Math.sin(a) * d - k * k * 0.8, 1.2, 0.34 * (1 - k * 0.6), i % 2 ? WHITE : b.tint, 1 - k); } }, 0); }
      }
      for (const l of [light, solid]) { l.m.uniforms.uH.value = H; if (quads) l.g.instanceCount = l.n; else l.g.setDrawRange(0, l.n); for (const k of [quads ? "spot" : "position", "tint", "look"]) l.g.attributes[k].needsUpdate = true; }
    },
    // A rare ball just came out of the chute, or landed on its card.
    burst(kind, own, where, r) { if (RARE[kind] && !calm) bursts.push({ kind, own, tint: hex(own), at: where.clone(), r, born: performance.now() }); },
    dispose() { for (const l of [light, solid]) { scene.remove(l.mesh); l.g.dispose(); l.m.dispose(); } },
  };
}
