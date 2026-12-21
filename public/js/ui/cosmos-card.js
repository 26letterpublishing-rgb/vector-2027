// "You feel the cosmos!" (ui/cosmos.js): the fake INSIGHT UNLOCKED card, before the 3 minutes. Jason, 2026-12-21: "I want
// the brain to pulseate and grow until it breaks the box. While that happens text shows up that says you unlocked 3 new info
// boxes! The number 3 gets bigger as the brain grows. up to 9,999"
//   burstCard(layer, { calm, audio })   layer: the card's .modal-layer. Resolves when the brain is out and the layer is gone.
const START_MS = 1900;  // it looks like any other Insight card for this long (or until Got it is tapped)
const GROW_MS = 8000;
const AFTER_MS = 1900;  // the final number, alone
export const FIRST = 3, LAST = 9999;
const R = Math.random, clamp = (x) => Math.max(0, Math.min(1, x));
// The number on the way up, k 0 to 1: slow at first, then it runs away.
export const boxesAt = (k) => (k >= 1 ? LAST : Math.floor(FIRST * (LAST / FIRST) ** (clamp(k) ** 1.25)));

const CSS = `
.cz-card { overflow: hidden !important; } .cz-card .celebrate { z-index: 1; }
.cz-card .celebrate-card { position: relative; }
.cz-card .brain-stage { position: relative; z-index: 3; } .cz-card .brain-stage .card-icon { animation: none; will-change: transform; }
.cz-card .burst-title, .cz-card .attr-title, .cz-card .menu-btn { position: relative; z-index: 1; }
.cz-count { position: relative; z-index: 5; display: grid; justify-items: center; font: 800 15px/1.25 ui-monospace, Consolas, monospace; color: #fff; text-align: center; text-shadow: 0 0 5px #12071f, 0 2px 4px #000, 0 0 14px #12071f; animation: czCount .35s cubic-bezier(.2, 1.6, .4, 1) both; }
.cz-count b { display: block; line-height: 1; color: #ffe680; font-variant-numeric: tabular-nums; text-shadow: 0 0 16px #ad86ff, 0 3px 0 #4a2a86, 0 0 5px #12071f; }
.cz-cracks { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; overflow: visible; }
.cz-cracks path { fill: none; stroke: #f3eaff; stroke-width: 2.2; filter: drop-shadow(0 0 4px #ad86ff); stroke-dasharray: 1; stroke-dashoffset: 1; }
.cz-pieces { display: contents !important; } .cz-card .cz-shard { position: fixed; margin: 0; z-index: 4; pointer-events: none; animation: none; } .cz-card .cz-shard * { animation: none !important; }
.cz-loose { position: fixed; z-index: 6; pointer-events: none; image-rendering: pixelated; filter: drop-shadow(0 0 24px #ad86ff); }
.cz-flash { position: fixed; inset: 0; z-index: 7; pointer-events: none; background: radial-gradient(circle at 50% 42%, #fff, #cdb8ff 45%, #6a3fd0); }
.cz-final { position: fixed; inset: 0; z-index: 8; pointer-events: none; display: grid; place-content: center; }
@keyframes czCount { from { opacity: 0; transform: scale(.4); } }
`;

// Heartbeats, cracks and the burst.
function noises(audio) {
  const go = (f) => { if (!audio) return; try { f(audio.ctx, audio.out, audio.ctx.currentTime + 0.01); } catch { /* no sound */ } };
  const tone = (c, out, t, type, from, to, len, vol) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
  const hiss = (c, out, t, len, vol, freq) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 2; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(t); };
  return {
    beat: (k) => go((c, out, t) => { tone(c, out, t, "sine", 95 + k * 30, 42, 0.16, 0.35 + k * 0.3); tone(c, out, t + 0.13, "sine", 80 + k * 30, 40, 0.13, 0.2 + k * 0.2); }),
    count: (k) => go((c, out, t) => tone(c, out, t, "square", 440 * 2 ** (k * 2), 440 * 2 ** (k * 2), 0.03, 0.02)),
    crack: () => go((c, out, t) => { hiss(c, out, t, 0.09, 0.5, 2600); hiss(c, out, t + 0.05, 0.06, 0.35, 4200); }),
    burst: () => go((c, out, t) => { tone(c, out, t, "sine", 150, 30, 0.9, 0.8); hiss(c, out, t, 0.5, 0.8, 900); for (let i = 0; i < 9; i++) tone(c, out, t + 0.05 + R() * 0.5, "triangle", 1800 + R() * 2600, 1500 + R() * 1500, 0.18, 0.05); }),
  };
}

export async function burstCard(layer, { calm = false, audio = null } = {}) {
  const card = layer.querySelector(".celebrate-card"), stage = layer.querySelector(".brain-stage"), brain = stage.firstElementChild, shut = layer.querySelector("[data-ok]"), ok = shut.cloneNode(true);
  shut.replaceWith(ok); ok.focus({ preventScroll: true }); // (without the button's own closing)
  if (!document.getElementById("cz-card-css")) { const s = document.createElement("style"); s.id = "cz-card-css"; s.textContent = CSS; document.head.append(s); }
  const noise = noises(audio), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Got it doesn't close this one: it only sets it off sooner.
  await new Promise((go) => { ok.addEventListener("click", go); setTimeout(go, START_MS); });
  if (!layer.isConnected) return;

  layer.classList.add("cz-card"); layer.scrollTop = 0;
  const count = document.createElement("div"); count.className = "cz-count"; count.innerHTML = `You unlocked<b>${FIRST}</b>new info boxes!`;
  layer.querySelector(".tagline")?.remove(); layer.querySelector(".attr-text")?.replaceWith(count);
  const figure = count.querySelector("b");
  // Cracks run out from behind the brain to the edges of the box.
  const box = card.getBoundingClientRect(), hub = stage.getBoundingClientRect(), cx = hub.left - box.left + hub.width / 2, cy = hub.top - box.top + hub.height / 2, far = Math.hypot(box.width, box.height);
  const cracks = Array.from({ length: 11 }, (_, i) => { const a = (i + R() * 0.7) / 11 * Math.PI * 2; let d = `M${cx} ${cy}`; for (let s = 1; s <= 7; s++) { const r = far * s / 8, w = a + (R() - 0.5) * 0.34; d += `L${(cx + Math.cos(w) * r).toFixed(1)} ${(cy + Math.sin(w) * r).toFixed(1)}`; } return d; });
  const clip = document.createElement("div"); clip.style.cssText = "position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:2;pointer-events:none";
  clip.innerHTML = `<svg class="cz-cracks" aria-hidden="true">${cracks.map((d) => `<path d="${d}" pathLength="1"/>`).join("")}</svg>`;
  card.append(clip); const lines = [...clip.querySelectorAll("path")];

  // Growing: it beats faster and harder, and every beat leaves it bigger.
  await new Promise((done) => {
    const t0 = performance.now(); let beats = 0, phase = 0, last = t0, shown = 0, cracked = 0, over = false;
    const step = () => {
      if (over) return;
      if (!layer.isConnected) { over = true; clearInterval(iv); return done(); }
      const now = performance.now(), k = clamp((now - t0) / GROW_MS), dt = Math.min(0.1, (now - last) / 1000); last = now;
      phase += dt * (1.1 + 3.6 * k * k);
      if (Math.floor(phase) >= beats) { beats = Math.floor(phase) + 1; noise.beat(k); }
      const p = phase % 1, thump = Math.exp(-p * 7) + 0.6 * (p > 0.22 ? Math.exp(-(p - 0.22) * 9) : 0);
      const size = 1 + 1.75 * k ** 1.7 + thump * (0.07 + 0.2 * k), shake = calm ? 0 : Math.max(0, k - 0.35) * 9;
      brain.style.transform = `scale(${size.toFixed(3)}) rotate(${(Math.sin(phase * 5) * 5 * k).toFixed(2)}deg)`;
      card.style.transform = `translate(${((R() - 0.5) * shake).toFixed(1)}px, ${((R() - 0.5) * shake).toFixed(1)}px) scale(${(1 + thump * 0.05 * k).toFixed(3)})`;
      const n = boxesAt(k); if (n !== shown) { shown = n; figure.textContent = n.toLocaleString("en-US"); if (Math.floor(k * 60) !== Math.floor((k - dt / (GROW_MS / 1000)) * 60)) noise.count(k); }
      figure.style.fontSize = `${(20 + 66 * k ** 0.9 + thump * 7 * k).toFixed(1)}px`;
      const open = clamp((k - 0.4) / 0.55) * lines.length;
      lines.forEach((l, i) => { l.style.strokeDashoffset = String(1 - clamp((open - i) * 0.9)); });
      if (Math.ceil(open) > cracked) { cracked = Math.ceil(open); noise.crack(); }
      if (k >= 1) { over = true; clearInterval(iv); done(); } else requestAnimationFrame(step);
    };
    const iv = setInterval(step, 60); // keeps going where animation frames are held back
    requestAnimationFrame(step);
  });
  if (!layer.isConnected) return;

  // The box breaks along its cracks: wedges of the card fly off. The brain keeps coming.
  noise.burst(); card.style.transform = "";
  const b = card.getBoundingClientRect(), at = brain.getBoundingClientRect(), img = brain.querySelector("img") || brain, N = calm ? 0 : 12, hold = layer.querySelector(".celebrate").cloneNode(false); // the pieces keep the card's colors
  const loose = img.cloneNode(true); loose.classList.add("cz-loose"); loose.style.cssText += `;left:${at.left}px;top:${at.top}px;width:${at.width}px;height:${at.height}px`;
  stage.style.visibility = "hidden"; clip.style.clipPath = "none"; count.style.visibility = "hidden";
  hold.classList.add("cz-pieces"); const flying = [];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, mid = (a0 + a1) / 2, s = card.cloneNode(true), pt = (a, r) => `${(cx + Math.cos(a) * r).toFixed(0)}px ${(cy + Math.sin(a) * r).toFixed(0)}px`;
    s.classList.add("cz-shard"); s.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;clip-path:polygon(${pt(a0, 0)},${pt(a0, far)},${pt(mid, far * 1.1)},${pt(a1, far)});transform-origin:${cx + Math.cos(mid) * 120}px ${cy + Math.sin(mid) * 120}px`;
    hold.append(s); flying.push([s, mid]);
  }
  layer.querySelector(".celebrate").style.visibility = "hidden"; layer.append(hold, loose);
  for (const [s, mid] of flying) { s.style.visibility = "visible"; const d = 420 + R() * 380; s.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(mid) * d}px, ${Math.sin(mid) * d + 260}px) rotate(${(R() - 0.5) * 720}deg)`, opacity: 0 }], { duration: 1100 + R() * 500, easing: "cubic-bezier(.15,.6,.5,1)", fill: "forwards" }); }
  loose.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.5)", opacity: 1, offset: 0.35 }, { transform: `scale(${calm ? 1.6 : 7})`, opacity: 0 }], { duration: 950, easing: "ease-in", fill: "forwards" });
  if (!calm) { const f = document.createElement("div"); f.className = "cz-flash"; layer.append(f); f.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 0.75, offset: 0.55 }, { opacity: 0 }], { duration: 1300, fill: "forwards" }); }

  // What's left: the number.
  const final = document.createElement("div"); final.className = "cz-final"; count.style.visibility = "";
  figure.textContent = LAST.toLocaleString("en-US"); figure.style.fontSize = `${Math.min(150, innerWidth * 0.29)}px`; count.style.animation = "none"; count.style.fontSize = "19px";
  final.append(count); layer.append(final);
  await wait(950 + AFTER_MS);
  await Promise.race([layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" }).finished, wait(600)]);
  layer.remove();
}
