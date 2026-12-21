// A small gremlin's laugh, made from scratch (Jason, 2026-12-21, for the extra die: "a funny gremlin laughing sound
// effect"). A buzzy little voice through a small throat: "heh-heh-heh... HEE-hee-hee-hee!", never quite the same twice.
export function gremlinLaugh(rate = 44100, random = Math.random) {
  const r = (a, b) => a + random() * (b - a);
  // [start s, length s, pitch from, pitch to, first formant, second formant, loudness]
  const notes = [];
  let t = 0.02;
  const low = 3, high = 5 + Math.floor(random() * 3);
  for (let i = 0; i < low; i += 1) { notes.push([t, 0.105, r(255, 285), r(205, 225), 780, 1950, 0.75]); t += r(0.15, 0.175); }
  t += 0.07;
  notes.push([t, 0.2, r(400, 440), r(610, 660), 480, 3300, 1]); t += 0.235;
  for (let i = 0; i < high; i += 1) { const k = i / high; notes.push([t, 0.085, r(590, 650) - k * 190, r(470, 520) - k * 170, 500 + k * 180, 3200 - k * 700, 0.95 - k * 0.4]); t += r(0.108, 0.125) + k * 0.03; }
  notes.push([t + 0.05, 0.26, 330, 170, 640, 1700, 0.5]); // a last satisfied "ehhh"
  const out = new Float32Array(Math.ceil((t + 0.42) * rate));
  for (const [at, len, p0, p1, f1, f2, loud] of notes) {
    const n = Math.floor(len * rate), from = Math.floor(at * rate), breath = Math.floor(0.028 * rate);
    let phase = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0;
    const band = (x, f, y1, y2, w) => { const q = Math.exp((-Math.PI * w) / rate); return (1 - q) * x + 2 * q * Math.cos((2 * Math.PI * f) / rate) * y1 - q * q * y2; };
    for (let i = -breath; i < n; i += 1) {
      const k = Math.max(0, i / n), pitch = p0 + (p1 - p0) * k;
      phase += (pitch * (1 + 0.035 * Math.sin((i / rate) * 2 * Math.PI * 31))) / rate;
      const open = phase % 1, croak = Math.floor(phase) % 2 ? 0.55 : 1; // every other pulse weaker: the rasp
      const env = i < 0 ? 0 : Math.min(1, i / (0.008 * rate)) * (1 - k) ** 0.6;
      const puff = (random() * 2 - 1) * (i < 0 ? 0.5 * (1 + i / breath) : 0.12 * env); // the "h"
      const x = (open < 0.35 ? Math.sin((Math.PI * open) / 0.35) : -0.28) * croak * env + puff;
      const y1 = band(x, f1, a1, a2, 110), y2 = band(x, f2, b1, b2, 190), y3 = band(x, 4300, c1, c2, 420);
      a2 = a1; a1 = y1; b2 = b1; b1 = y2; c2 = c1; c1 = y3;
      const at2 = from + i;
      if (at2 >= 0 && at2 < out.length) out[at2] += Math.tanh((y1 * 1.1 + y2 * 1.5 + y3 * 0.7) * 2.4) * loud;
    }
  }
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i += 1) out[i] *= 0.9 / (peak || 1);
  return out;
}
export function playGremlinLaugh(ctx, to, volume = 0.5) {
  const data = gremlinLaugh(ctx.sampleRate), buffer = ctx.createBuffer(1, data.length, ctx.sampleRate), src = ctx.createBufferSource(), g = ctx.createGain();
  buffer.copyToChannel(data, 0); src.buffer = buffer; g.gain.value = volume; src.connect(g).connect(to); src.start();
  return buffer.duration;
}
