// 6 and 8 Attributes unlocked: a card with 20 / 30 XP (Jason, 2026-12-22: "a new grander sounding chime sound and
// start with a short drumroll"). The Attributes light up one by one over the drumroll, then the XP lands.
export const ROLL = 1.6; // seconds of drumroll
// ctx, out: Web Audio. Returns nothing; everything is scheduled at once.
export function awardSound(ctx, out) {
  const t0 = ctx.currentTime + 0.03, end = t0 + ROLL;
  const env = (at, peak, len, attack = 0.004) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(out); return g; };
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2.2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  const hiss = (at, len, peak, type, f, attack) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.value = f; s.connect(q).connect(env(at, peak, len, attack)); s.start(at, Math.random() * 0.3, len + 0.05); };
  const tone = (at, f, len, peak, type = "sine", attack, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len); o.connect(env(at, peak, len, attack)); o.start(at); o.stop(at + len + 0.05); };
  // The drumroll: snare strokes getting louder and closer together, a low drum under them.
  for (let at = t0, n = 0; at < end; n += 1) {
    const k = (at - t0) / ROLL, v = 0.03 + 0.16 * k * k;
    hiss(at, 0.07, v * (n % 2 ? 0.8 : 1), "bandpass", 1900, 0.002);
    tone(at, 190, 0.06, v * 0.7, "triangle", 0.002, 130);
    at += 0.058 - 0.02 * k;
  }
  tone(t0, 65, ROLL, 0.12, "sine", ROLL * 0.9);
  // The hit: a big drum and a cymbal.
  tone(end, 120, 0.7, 0.55, "sine", 0.004, 38);
  hiss(end, 2.0, 0.13, "highpass", 5200, 0.004);
  // The chime: tubular bells over a wide chord, rising to the top note.
  const bell = (at, f, v, len = 2.6) => [[1, 1], [2, 0.5], [2.76, 0.32], [5.4, 0.14]].forEach(([m, a]) => tone(at, f * m, len / (1 + m * 0.35), v * a));
  [[0, 261.63], [0.14, 392], [0.28, 523.25], [0.42, 659.25], [0.56, 783.99], [0.78, 1046.5]].forEach(([at, f], i) => bell(end + at, f, 0.1 + i * 0.012, i === 5 ? 3.4 : 2.4));
  for (const f of [130.81, 196, 261.63, 329.63, 392]) for (const c of [-4, 4]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = c; const q = ctx.createBiquadFilter(); q.type = "lowpass"; q.frequency.setValueAtTime(500, end); q.frequency.linearRampToValueAtTime(2400, end + 0.8); o.connect(q).connect(env(end, 0.03, 3, 0.12)); o.start(end); o.stop(end + 3.1); }
  [2093, 2637, 3136, 4186].forEach((f, i) => tone(end + 0.95 + i * 0.07, f, 0.6, 0.03));
}

// openModal: ui/playerui.js. attributes: [{ key, color }] unlocked, in order. play(): the sound.
export function showAttributeAward({ openModal, count, xp, attributes, play = () => {}, onDone = () => {} }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, roll = reduced ? 0 : ROLL;
  const word = { 6: "SIX", 8: "EIGHT" }[count] || String(count);
  let k = 0;
  const title = `${word} ATTRIBUTES!`.split(" ").map((w) => `<span class="word">${[...w].map((ch) => `<span style="--i:${k++}">${ch}</span>`).join("")}</span>`).join(" ");
  const colors = [...attributes.map((a) => a.color), "#ffffff"];
  const confetti = Array.from({ length: 70 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.7).toFixed(2)}s;--t:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`).join("");
  const n = attributes.length;
  const { layer, close } = openModal(`<div class="celebrate unlocked attr-award rolling" style="--attr:#ffcf42" role="dialog" aria-label="${word} Attributes: ${xp} XP">
    <div class="rays" aria-hidden="true"></div><div class="confetti" aria-hidden="true"></div>
    <div class="celebrate-card">
      <div class="aw-ring">${attributes.map((a, i) => `<span class="aw-gem" style="--c:${a.color};--at:${((roll * (i + 0.5)) / n).toFixed(2)}s;--a:${(360 / n) * i - 90}deg">${a.key}</span>`).join("")}<b class="aw-xp" data-xp>?</b></div>
      <h2 class="burst-title">${title}</h2>
      <p class="tagline">${count === 8 ? "You left nothing on the table." : "You are becoming hard to predict."}</p>
      <p class="attr-text">You've unlocked ${count} Attributes. Here's <b>${xp} XP</b> to spend on any Attribute or Skill.</p>
      <button class="menu-btn primary" data-ok type="button">Awesome!</button>
    </div></div>`, { onClose: () => { clearTimeout(timer); onDone(); } });
  play();
  const card = layer.querySelector(".attr-award"), num = layer.querySelector("[data-xp]");
  const timer = setTimeout(() => {
    card.classList.remove("rolling"); card.classList.add("hit");
    card.querySelector(".confetti").innerHTML = confetti;
    const t0 = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t0) / 800); num.textContent = `+${Math.round(xp * (1 - (1 - p) ** 3))}`; if (p < 1 && num.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, roll * 1000);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  return { layer, close };
}
