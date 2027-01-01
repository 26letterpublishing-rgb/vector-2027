// The sound of one coin toss, made from the toss itself (Jason, 2026-12-31: "I want to hear the coin flip in the air and
// see it land"): the thumb's ping, the ring fluttering as the coin turns, every real hit on the glass, and the faster
// and faster rattle as it settles (engine/coinphysics.js). Returns plain samples: no recording is used.
import { FRAME, STEP } from "../engine/coinphysics.js";

export const RATE = 44100;
const GAIN = 1; // before the soft ceiling: quiet parts come up, hard hits don't clip
// How a struck coin rings: [pitch, loudness, seconds to fade]. Gold is softer and heavier: lower, and it fades sooner.
const SILVER = [[2710, 0.5, 0.95], [2722, 0.35, 0.85], [4630, 0.9, 0.8], [4652, 0.6, 0.7], [7140, 0.7, 0.5], [9870, 0.45, 0.32], [12600, 0.25, 0.2]];
const GOLD = [[2190, 0.65, 0.85], [2199, 0.45, 0.8], [3760, 0.9, 0.62], [3781, 0.55, 0.55], [5840, 0.55, 0.36], [8150, 0.3, 0.22], [10400, 0.14, 0.14]];
const TABLE = [[172, 1, 0.05], [391, 0.7, 0.035], [1030, 0.35, 0.02]]; // the thud of the slab under it

export function coinSound({ frames, force, slip, time, firstHit }, { gold = false, tail = 1.1, hop = null, random = Math.random } = {}) {
  const n = Math.ceil((time + tail) * RATE), ring = new Float32Array(n), slab = new Float32Array(n), out = new Float32Array(n);
  const tap = (into, t, k, len = 40) => { // a tiny burst: the harder the hit, the sharper
    const a = Math.round(t * RATE); for (let i = 0; i < len && a + i < n; i += 1) into[a + i] += k * (random() * 2 - 1) * (1 - i / len) ** 2;
  };
  const poses = frames.length / 7, per = FRAME * STEP, up = (i) => { const o = Math.min(poses - 1, Math.max(0, i)) * 7, x = frames[o + 3], y = frames[o + 4], z = frames[o + 5], w = frames[o + 6]; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
  const first = up(0), facing = (x, y, z) => Math.abs(x * first[0] + y * first[1] + z * first[2]); // once every half turn, however it was thrown
  tap(ring, 0.002, 2.6, 50); tap(slab, 0.002, 0.2, 90); // the thumb
  if (hop) { tap(ring, hop[0], 1.2, 50); tap(ring, hop[1], 1.3, 30); tap(slab, hop[1], 1.1, 120); } // the two-headed coin turning over once more
  // Every time it touches down
  const dt = STEP * 2; let low = 0, rising = 0, push = 0;
  for (let i = 1; i < force.length; i += 1) {
    if (force[i] > force[i - 1]) { if (!rising) { low = force[i - 1]; rising = i; } } else if (rising) {
      const jump = force[i - 1] - low, k = Math.min(1.5, (jump / 2600) ** 0.8);
      if (jump > 25 && (low < 1 || jump > 120)) { tap(ring, rising * dt, k * 1.5, 30); tap(slab, rising * dt, k * 1.6, 120); }
      rising = 0;
    }
  }
  // Spinning on its edge, the rim sings against the glass, a little louder each time a face swings by.
  // And in the air, the rush of it keeps the metal faintly ringing: a flutter, one beat for every half turn.
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE, j = Math.min(force.length - 1, Math.round(t / dt));
    if (i % 32 === 0) {
      const [x, y, z] = up(Math.floor(t / per)), face = t < firstHit ? facing(x, y, z) : Math.abs(z), level = Math.hypot(x, z);
      push = t < firstHit ? 0.042 * face ** 4 * Math.min(1, t * 8) : t < time && force[j] > 0 && level > 0.8 ? (0.016 + 0.003 * Math.min(5, slip[j])) * (0.25 + face ** 3) : 0;
    }
    if (push) ring[i] += push * (random() * 2 - 1);
  }
  // The rattle: one tap each time the spot it rests on runs half way round the rim. It speeds up by itself as the coin lies down.
  let last = null, run = 0;
  for (let i = Math.round(firstHit / per); i < poses; i += 1) {
    const [x, y, z] = up(i), level = Math.hypot(x, z), a = Math.atan2(z * Math.sign(y), x * Math.sign(y));
    if (last != null) { let d = a - last; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); run += Math.abs(d); }
    last = a;
    const j = Math.round((i * per) / dt), resting = force.subarray(Math.max(0, j - 12), j + 12).some((x) => x > 0);
    if (run > Math.PI) { run %= Math.PI; if (resting && level > 0.004 && level < 0.8) { const k = 0.07 + 0.3 * Math.min(1, level * 1.6); tap(ring, i * per, k * 0.55, 26); tap(slab, i * per, k * 0.9, 90); } }
  }
  // Ring them: each pitch is a little spring that the taps push. Touching the table, the coin rings shorter.
  const play = (from, modes, gain, damp) => {
    for (const [hz, loud, fade] of modes) {
      const w = (2 * Math.PI * hz) / RATE, c = 2 * Math.cos(w), free = Math.exp(-6.9 / (fade * RATE)), held = Math.exp(-6.9 / (fade * 0.3 * RATE));
      let a = 0, b = 0;
      for (let i = 0; i < n; i += 1) {
        const r = damp && force[Math.round(i / RATE / dt)] > 0 ? held : free, v = c * r * a - r * r * b + from[i] * w * 3.2; b = a; a = v; out[i] += v * loud * gain;
      }
    }
  };
  play(ring, gold ? GOLD : SILVER, 0.055, true);
  // In the air you hear it flutter: loud when a face points at you, faint edge on, with a little wind.
  let wind = 0, wind2 = 0, face = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE, j = t / per, air = Math.max(0, Math.min(1, (firstHit - t) * 30));
    if (i % 16 === 0 && air) face = facing(...up(Math.floor(j)));
    out[i] *= 1 - air * 0.8 * (1 - face);
    if (air) { wind += 0.24 * (random() * 2 - 1 - wind); wind2 += 0.05 * (wind - wind2); out[i] += (wind - wind2) * 0.3 * air * Math.min(1, t * 12) * face ** 2; }
  }
  play(slab, TABLE, 0.16, false);
  // A small, hard room
  for (const [ms, k] of [[61, 0.1], [37, 0.14], [23, 0.18]]) { const d = Math.round((ms / 1000) * RATE); for (let i = n - 1; i >= d; i -= 1) out[i] += out[i - d] * k; }
  const end = RATE * 0.25;
  for (let i = 0; i < n; i += 1) out[i] = Math.tanh(out[i] * GAIN) * 0.8 * Math.min(1, (n - i) / end);
  return out;
}
