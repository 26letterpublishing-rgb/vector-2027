// The sound of the code: its letters are read as if they were a sound file, in stuttering scraps, like a modem choking on
// the page. It climbs with the static, chops between two sounds while the code and the app swap places, then is sucked
// back up and out. swaps: the lengths (ms) between swaps. Returns [left, right].
export function codeSound(rate, text, { up = 2.6, swaps = [120, 260, 90, 200, 150], down = 2.2, rnd = Math.random } = {}) {
  const mid = swaps.reduce((a, b) => a + b, 0) / 1000, total = up + mid + down, n = Math.ceil(rate * (total + 0.25)), out = [new Float32Array(n), new Float32Array(n)];
  const R = (a, b) => a + rnd() * (b - a), byte = (i) => ((text.charCodeAt(((i % text.length) + text.length) % text.length) - 78) / 46);
  const level = (t) => (t < up ? t / up : t < up + mid ? 1 : Math.max(0, 1 - (t - up - mid) / down));
  // One scrap: kind 0 = letters as a buzz (a few of them looped), 1 = letters as notes, 2 = letters straight through, a hiss with grain.
  function scrap(from, len, vol, side, kind, bend) {
    const a = Math.floor(from * rate), m = Math.floor(len * rate), at = Math.floor(rnd() * text.length), loop = Math.floor(R(8, 60)), speed = kind === 2 ? R(5000, 12000) : R(1800, 9000), base = R(260, 900), step = R(0.012, 0.045);
    let pos = 0, ph = 0, ph2 = 0; const gl = vol * Math.min(1, 1 - side), gr = vol * Math.min(1, 1 + side);
    for (let i = 0; i < m && a + i < n; i += 1) {
      const k = i / m, b = 2 ** (bend * k); let v;
      if (kind === 1) { const c = byte(at + Math.floor(i / rate / step)); ph += (base * 2 ** (Math.round((c + 1) * 9) / 6) * b) / rate; ph2 += (base * 0.503 * b) / rate; v = Math.sin(6.2832 * ph + 2.6 * Math.sin(6.2832 * ph2)); v = Math.round(v * 5) / 5; }
      else { pos += (speed * b) / rate; const p = Math.floor(pos), f = pos - p, q = kind === 0 ? (x) => byte(at + (x % loop)) : (x) => byte(at + x); v = q(p) * (1 - f * 0.5) + q(p + 1) * f * 0.5; }
      const edge = Math.min(1, i / 60, (m - i) / 60); out[0][a + i] += v * gl * edge; out[1][a + i] += v * gr * edge;
    }
  }
  // Up: scraps come faster and louder, each one repeated a few times like a stuck disc.
  let t = 0.02;
  while (t < up) { const L = level(t), len = R(0.05, 0.17) * (1.25 - L * 0.7), times = 1 + Math.floor(rnd() * (1 + L * 6)), kind = rnd() < 0.45 ? 0 : rnd() < 0.7 ? 1 : 2, side = R(-0.8, 0.8), bend = R(-1.6, 1); for (let i = 0; i < times && t < up; i += 1) { scrap(t, Math.min(len, up - t), 0.22 + L * 0.5, i % 2 ? -side : side, kind, bend); t += len; } t += R(0, 0.16) * (1 - L); }
  // Swaps: the code screams, the app is a hollow hum underneath.
  t = up; swaps.forEach((ms, i) => { const len = ms / 1000; if (i % 2 === 0) { for (let u = 0; u < len; u += 0.03) scrap(t + u, Math.min(0.03, len - u), 0.6, u % 0.06 < 0.03 ? -0.9 : 0.9, i % 4 ? 0 : 1, 3); } else { scrap(t, len, 0.75, 0, 0, -3); } t += len; });
  // Down: the same scraps pulled upwards and thinned out, until one last tick.
  t = up + mid; while (t < total - 0.15) { const L = level(t), len = R(0.03, 0.12); scrap(t, len, 0.12 + L * 0.5, R(-0.9, 0.9), rnd() < 0.6 ? 1 : 0, R(1, 3)); t += len + R(0.01, 0.2) * (1.15 - L); }
  scrap(total + 0.06, 0.02, 0.5, 0, 1, 2);
  // Underneath: a growl that falls into the swaps, then runs backwards out of them.
  let ph = 0; for (let i = 0; i < n; i += 1) { const s = i / rate, L = level(s), f = 38 + 190 * (1 - L) ** 1.5 + (s > up + mid ? 260 * (1 - L) ** 2 : 0); ph += f / rate; const g = L * L * 0.55 * (Math.floor(s * (9 + 22 * L)) % 3 ? 1 : 0.25), v = Math.tanh(3 * Math.sin(6.2832 * ph) + 1.5 * Math.sin(6.2832 * ph * 2.01)) * g; out[0][i] += v; out[1][i] += v; }
  // Take the edge off for small speakers and ears, and keep it under full.
  let top = 0; for (const c of out) { let lp = 0, hp = 0, last = 0; const a = 1 - Math.exp((-6.2832 * 6500) / rate); for (let i = 0; i < n; i += 1) { hp = 0.996 * (hp + c[i] - last); last = c[i]; lp += a * (Math.tanh(hp * 1.15) - lp); c[i] = lp; top = Math.max(top, Math.abs(lp)); } }
  for (const c of out) for (let i = 0; i < n; i += 1) c[i] *= 0.62 / (top || 1);
  return out;
}
