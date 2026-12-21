// The sounds and icons for the game show hallucination (misfortune.js). All made here: no files.
const TAU = Math.PI * 2;
const paths = {};
export const path = (d) => (paths[d] ||= new Path2D(d));
export const grad = (g, x0, y0, x1, y1, ...stops) => { const k = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => k.addColorStop(i / (stops.length - 1), c)); return k; };

export function sounds(ctx, out) {
  if (!ctx || !out) return new Proxy({}, { get: () => () => {} });
  const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(out);
  const T = (d = 0) => ctx.currentTime + 0.01 + d;
  const N = (n) => 440 * 2 ** ((n - 69) / 12);
  const tone = (f, d, len, { type = "triangle", vol = 0.2, to = null, attack = 0.008 } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = T(d);
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.03);
  };
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i += 1) h[i] = Math.random() * 2 - 1;
  const noise = (d, len, { f = 1500, to = null, q = 1, vol = 0.2, type = "bandpass", attack = 0.005 } = {}) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = T(d);
    s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + len + 0.03);
  };
  const brass = (n, d, len, vol = 0.13) => { tone(N(n), d, len, { type: "sawtooth", vol: vol * 0.6, attack: 0.02 }); tone(N(n) * 1.004, d, len, { type: "square", vol: vol * 0.35, attack: 0.02 }); };
  let drone = null;
  return {
    drumroll: () => { for (let i = 0; i < 26; i += 1) noise(i * 0.033, 0.05, { f: 420, q: 0.8, vol: 0.05 + i * 0.006 }); },
    fanfare: () => { // its own cheerful tune
      const tune = [[67, 0, 0.16], [67, 0.18, 0.1], [67, 0.3, 0.1], [72, 0.42, 0.3], [71, 0.76, 0.14], [72, 0.92, 0.14], [74, 1.08, 0.14], [76, 1.24, 0.42], [74, 1.7, 0.14], [76, 1.86, 0.14], [79, 2.02, 0.9]];
      for (const [n, d, l] of tune) { brass(n, d, l + 0.05); brass(n - 5, d, l + 0.05, 0.07); }
      for (const [n, d] of [[48, 0], [43, 0.42], [48, 0.84], [52, 1.24], [43, 1.66], [48, 2.02]]) tone(N(n), d, 0.32, { vol: 0.3 });
      for (let i = 0; i < 6; i += 1) noise(i * 0.42, 0.09, { f: 6500, vol: 0.06, type: "highpass" });
      noise(2.02, 1.1, { f: 5200, vol: 0.14, type: "highpass" });
    },
    pop: (i) => tone(N(72 + [0, 4, 7, 12, 16][i % 5]), 0, 0.09, { type: "square", vol: 0.05 }),
    dying: () => { for (const [n, k] of [[67, 0.52], [72, 0.5], [76, 0.47]]) tone(N(n), 0, 1.5, { type: "sawtooth", vol: 0.07, to: N(n) * k }); tone(58, 0, 1.6, { type: "sawtooth", vol: 0.08 }); },
    buzz: () => { noise(0, 0.07, { f: 3200, q: 4, vol: 0.1 }); tone(100, 0, 0.08, { type: "sawtooth", vol: 0.1 }); },
    scratch: () => noise(0, 0.13 + Math.random() * 0.06, { f: 2100 + Math.random() * 1500, to: 1300, q: 3, vol: 0.28, attack: 0.02 }),
    curtain: () => noise(0, 1.5, { f: 500, to: 1400, q: 0.6, vol: 0.12, attack: 0.5 }),
    drone: (on) => { // a wavering organ while the host waits
      if (drone) { const g = drone; drone = null; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25); g.os.forEach((o) => o.stop(ctx.currentTime + 1.6)); }
      if (!on) return;
      const g = ctx.createGain(), wob = ctx.createOscillator(), depth = ctx.createGain();
      g.gain.setValueAtTime(0.0001, T()); g.gain.exponentialRampToValueAtTime(0.09, T(2)); wob.frequency.value = 5.3; depth.gain.value = 2.2; wob.connect(depth); wob.start(); g.os = [wob];
      for (const n of [38, 50, 53, 56]) { const o = ctx.createOscillator(); o.type = n < 45 ? "triangle" : "sine"; o.frequency.value = N(n); depth.connect(o.frequency); o.connect(g); o.start(); g.os.push(o); }
      g.connect(bus); drone = g;
    },
    creak: () => { tone(130, 0, 0.55, { type: "sawtooth", vol: 0.05, to: 78 }); noise(0, 0.5, { f: 700, to: 380, q: 9, vol: 0.3, attack: 0.1 }); },
    whoosh: () => noise(0, 1.3, { f: 300, to: 2400, q: 0.8, vol: 0.32, attack: 0.25 }),
    tick: (k) => { noise(0, 0.025, { f: 2600 + k * 900, q: 3, vol: 0.34 }); tone(1150 + k * 300, 0, 0.03, { type: "square", vol: 0.06 }); },
    coins: () => { for (let i = 0; i < 22; i += 1) tone(2100 + Math.random() * 2300, i * 0.07 + Math.random() * 0.05, 0.22, { type: "sine", vol: 0.07 }); [72, 76, 79, 84].forEach((n, i) => brass(n, i * 0.1, i === 3 ? 0.9 : 0.12)); },
    heart: () => { for (let i = 0; i < 3; i += 1) { tone(62, i * 0.95, 0.2, { type: "sine", vol: 0.7, to: 42 }); tone(54, i * 0.95 + 0.24, 0.22, { type: "sine", vol: 0.5, to: 38 }); } [72, 76, 79, 83, 86].forEach((n, i) => tone(N(n), 0.15 + i * 0.14, 1.6, { type: "sine", vol: 0.09 })); },
    skull: () => { for (const [f, v] of [[98, 0.4], [270, 0.12], [529, 0.05]]) tone(f, 0, 3.4, { type: "sine", vol: v }); for (const n of [44, 47, 50]) tone(N(n), 0.3, 2.8, { type: "sawtooth", vol: 0.05, attack: 0.6 }); for (let i = 0; i < 6; i += 1) noise(1 + i * 0.13, 0.05, { f: 1700, q: 5, vol: 0.3 }); },
    shing: () => { noise(0, 0.6, { f: 4200, to: 9000, q: 6, vol: 0.3, attack: 0.05 }); tone(3100, 0, 0.7, { type: "sine", vol: 0.08, to: 4700 }); },
    stab: () => { tone(120, 0, 0.5, { type: "sine", vol: 0.9, to: 34 }); noise(0, 0.22, { f: 900, to: 200, q: 0.7, vol: 0.7 }); for (let i = 0; i < 9; i += 1) tone(2500 + Math.random() * 4200, 0.02 + Math.random() * 0.22, 0.12, { vol: 0.07 }); },
    rattle: (len) => { for (let d = 0, gap = 0.12; d < len; d += gap, gap = Math.max(0.035, gap * 0.88)) { noise(d, 0.03, { f: 2300 + Math.random() * 900, q: 5, vol: 0.12 + (d / len) * 0.25 }); tone(480 + Math.random() * 120, d, 0.03, { type: "square", vol: 0.03 }); } },
    rip: () => { noise(0, 0.28, { f: 1400, to: 500, q: 1, vol: 0.5 }); tone(190, 0, 0.18, { type: "sawtooth", vol: 0.14, to: 90 }); },
    glass: () => { noise(0, 0.5, { f: 6000, type: "highpass", vol: 0.5 }); for (let i = 0; i < 26; i += 1) tone(2600 + Math.random() * 5200, 0.05 + Math.random() ** 2 * 1.2, 0.09 + Math.random() * 0.16, { type: "sine", vol: 0.06 }); },
    gameOver: () => { for (const [f, d] of [[220, 0], [196, 0.35], [174, 0.7], [110, 1.05]]) { tone(f, d, 0.55, { type: "sawtooth", vol: 0.2 }); tone(f * 1.5, d, 0.5, { type: "square", vol: 0.08 }); } },
    glitch: () => { for (let i = 0; i < 14; i += 1) { tone(80 + Math.random() * 1800, i * 0.1, 0.07, { type: "square", vol: 0.1 }); noise(i * 0.1 + 0.04, 0.05, { f: 800 + Math.random() * 5000, vol: 0.2 }); } },
    stop: () => { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => bus.disconnect(), 700); },
  };
}

// Each icon fits a box from -50 to 50.
export const ICONS = {
  goblet(g) {
    const gold = grad(g, -34, 0, 34, 0, "#7a4a05", "#ffd95a", "#fff6c4", "#f0ad1e", "#6e4204");
    g.fillStyle = gold; g.strokeStyle = "#3d2402"; g.lineWidth = 2.5; g.lineJoin = "round";
    const cup = path("M-33 -44 C-33 -10 -20 4 -6 8 L-6 26 C-8 34 -24 34 -26 44 L26 44 C24 34 8 34 6 26 L6 8 C20 4 33 -10 33 -44 Z");
    g.fill(cup); g.stroke(cup);
    g.fillStyle = "#4b0f3c"; g.beginPath(); g.ellipse(0, -43, 32, 6.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = gold; g.beginPath(); g.ellipse(0, 17, 9.5, 4, 0, 0, TAU); g.fill(); g.stroke();
    for (const [x, c] of [[-17, "#36fffb"], [0, "#ff3fa4"], [17, "#36fffb"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, x ? -20 : -17, 4.6, 6, 0, 0, TAU); g.fill(); g.lineWidth = 1.5; g.stroke(); }
  },
  heart(g) {
    const h = path("M0 42 C-20 24 -46 8 -46 -15 C-46 -33 -33 -43 -20 -43 C-10 -43 -3 -37 0 -29 C3 -37 10 -43 20 -43 C33 -43 46 -33 46 -15 C46 8 20 24 0 42 Z");
    g.fillStyle = grad(g, 0, -44, 0, 44, "#ff9ad0", "#ff3f9a", "#8d0b52"); g.fill(h); g.strokeStyle = "#4a0429"; g.lineWidth = 3; g.stroke(h);
    g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-24, -25, 8, 5, -0.7, 0, TAU); g.fill();
  },
  skull(g, jaw = 0) {
    const bone = grad(g, 0, -46, 0, 46, "#fbf6e6", "#d9cfb4", "#8b8068"), teeth = (y0, y1, wide) => { g.lineWidth = 1.6; g.beginPath(); for (let x = -wide; x <= wide; x += 6) { g.moveTo(x, y0); g.lineTo(x, y1); } g.stroke(); };
    g.strokeStyle = "#1d2023"; g.lineWidth = 2.5; g.lineJoin = "round";
    const j = path("M-20 20 L-17 40 C-8 46 8 46 17 40 L20 20 Z");
    g.save(); g.translate(0, jaw * 12); g.fillStyle = bone; g.fill(j); g.stroke(j); teeth(24, 33, 12); g.restore();
    const s = path("M0 -47 C-29 -47 -43 -28 -42 -6 C-41 7 -34 11 -28 15 L-24 27 L24 27 L28 15 C34 11 41 7 42 -6 C43 -28 29 -47 0 -47 Z");
    g.lineWidth = 2.5; g.fillStyle = bone; g.fill(s); g.stroke(s);
    g.fillStyle = "#0d0b12"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 17, -6, 11, 12, k * -0.15, 0, TAU); g.fill(); }
    g.fill(path("M0 5 L-6 17 L0 14 L6 17 Z")); teeth(20, 27, 15);
  },
  dagger(g) { // point down
    g.strokeStyle = "#14121c"; g.lineWidth = 2; g.lineJoin = "round";
    const blade = path("M-9 -14 L-7 26 L0 48 L7 26 L9 -14 Z");
    g.fillStyle = grad(g, -9, 0, 9, 0, "#6d7685", "#e9f1fb", "#ffffff", "#8c96a6"); g.fill(blade); g.stroke(blade);
    g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 34); g.strokeStyle = "rgba(40,48,66,.6)"; g.stroke(); g.strokeStyle = "#14121c";
    g.fillStyle = grad(g, 0, -20, 0, -11, "#ffe08a", "#8a5a0c"); g.beginPath(); g.roundRect(-23, -20, 46, 8, 4); g.fill(); g.stroke();
    g.fillStyle = grad(g, -5, 0, 5, 0, "#2a1440", "#7d49b8", "#2a1440"); g.beginPath(); g.roundRect(-5, -42, 10, 22, 3); g.fill(); g.stroke();
    g.fillStyle = "#ff3fa4"; g.beginPath(); g.arc(0, -44, 6, 0, TAU); g.fill(); g.stroke();
  },
};
