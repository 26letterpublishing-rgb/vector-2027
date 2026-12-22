// Hallucination: "The table is sick of waiting for you to act" (Jason, 2026-12-21; preview hurryup-preview.html).
// After the player's next action, a quiet "It's about time." On their next turn the Command Window turns on them:
// 2 s in, the timer goes huge with HURRY UP; 2 s later it ticks very loudly and CHOOSE SOMETHING ALREADY! slams in,
// with more nagging all over the screen; 5 s after that red arrows point at their actions and the timer flashes
// random colours and keeps growing. Nothing covers the action buttons and nothing catches a touch. Once they choose,
// it all shrinks away and "Finally!" closes it. While the GM has the fight paused it fades out; it's back at once
// when the fight goes on.
//   const h = hurryUp({ calm, audio, paused, seconds, row, spot })
//     calm: the "no flashing" setting; audio: { ctx, out } or null; paused(): true while the GM has it paused;
//     seconds(): the Command Window's seconds left (null once it has run out); row(): the action buttons' row;
//     spot(): the turn line (where the quiet line goes).
//   await h.aboutTime()   after the action they just chose
//   h.start()             their next Command Window has opened
//   await h.finish()      they chose: everything shrinks away, then "Finally!"
//   h.stop()              gone at once (the fight ended)
export const HURRY = { bigAt: 2, tickAt: 4, arrowsAt: 9, nagEvery: 1.1, maxNags: 12 };
export const QUIET = "It's about time.";
export const FINALLY = "Finally!";
export const NAGS = [
  "TICK TOCK", "ANY DAY NOW", "WE'RE ALL WAITING", "HELLO??", "IT'S NOT THAT HARD", "JUST PICK ONE", "*YAWN*", "ZZZ",
  "THE GM IS AGING", "EVERYONE IS STARING AT YOU", "TODAY, PLEASE", "COME ON", "BEEP BEEP", "PICK MOVE. ANYTHING.",
  "THE ENEMY FELL ASLEEP", "WE COULD'VE ORDERED PIZZA", "C'MON C'MON C'MON", "I'M GROWING A BEARD", "SOMETIME THIS YEAR?",
  "IS THIS THING ON?", "HURRY!!", "ARE YOU STILL THERE?",
];
const COLORS = ["#fde047", "#ff3fa4", "#22d3ee", "#ffffff", "#fb923c", "#a3e635", "#c084fc"];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const CSS = `
.hu-layer { position: fixed; inset: 0; z-index: 2100; overflow: hidden; pointer-events: none; user-select: none; -webkit-user-select: none;
  font-family: Impact, "Arial Black", "Helvetica Neue", sans-serif; transition: opacity .1s linear; }
.hu-layer.hu-hide { opacity: 0; transition: opacity .45s ease-out; }
.hu-layer * { pointer-events: none; }
.hu-quiet { position: fixed; font: italic 12px/1.2 ui-monospace, Menlo, Consolas, monospace; color: #9bb0a2; opacity: 0; transition: opacity .8s; white-space: nowrap; z-index: 2100; pointer-events: none; }
.hu-quiet.on { opacity: .85; }
.hu-timer { position: absolute; left: 50%; top: 0; transform: translate(-50%, -50%); font-size: 96px; line-height: 1; color: #fde047; letter-spacing: 2px;
  -webkit-text-stroke: 3px #140a00; paint-order: stroke fill; text-shadow: 0 0 22px rgba(0,0,0,.85), 0 6px 0 #140a00; white-space: nowrap; }
.hu-timer i { display: block; font-style: normal; transform-origin: 50% 50%; animation: hu-pop .35s cubic-bezier(.2, 1.8, .4, 1) both; }
.hu-timer.mad i { animation: hu-shake .09s linear infinite; }
.hu-calm .hu-timer.mad i { animation: none; }
.hu-big { position: absolute; transform: translate(-50%, -50%) rotate(var(--r, 0deg)); white-space: nowrap; text-align: center; color: var(--c, #fff);
  -webkit-text-stroke: 2px #000; paint-order: stroke fill; text-shadow: 0 0 14px rgba(0,0,0,.9), 0 4px 0 #000; letter-spacing: 1px; }
.hu-big b { display: block; font-weight: 400; animation: hu-slam .32s cubic-bezier(.2, 1.7, .4, 1) both, hu-wob var(--w, 1.4s) ease-in-out .32s infinite alternate; }
.hu-calm .hu-big b { animation: hu-slam .32s ease-out both; }
.hu-arrow { position: absolute; width: 46px; height: 58px; margin-left: -23px; }
.hu-arrow svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 3px 0 #000) drop-shadow(0 0 8px rgba(255,40,40,.8)); animation: hu-bob .45s ease-in-out infinite alternate; }
.hu-arrow.up svg { transform: rotate(180deg); animation-name: hu-bob-up; }
.hu-calm .hu-arrow svg { animation-duration: 1.2s; }
.hu-arrow.in { animation: hu-drop .3s cubic-bezier(.2, 1.7, .4, 1) both; }
.hu-bye { transition: transform .6s ease-in, opacity .6s ease-in !important; opacity: 0 !important; }
.hu-big.hu-bye, .hu-timer.hu-bye { transform: translate(-50%, -50%) scale(.15) rotate(var(--r, 0deg)) !important; }
.hu-arrow.hu-bye { transform: scale(.1) !important; }
.hu-finally { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); font-size: 64px; color: #8ef0b4; -webkit-text-stroke: 2px #04140a;
  paint-order: stroke fill; text-shadow: 0 0 24px rgba(74,222,128,.55), 0 4px 0 #04140a; animation: hu-finally 2.4s ease-in-out both; white-space: nowrap; }
@keyframes hu-pop { from { transform: scale(.2); } }
@keyframes hu-slam { from { transform: scale(3.2); opacity: 0; } 60% { opacity: 1; } }
@keyframes hu-wob { from { transform: rotate(-4deg) scale(.96); } to { transform: rotate(4deg) scale(1.06); } }
@keyframes hu-shake { 0% { transform: translate(0, 0) rotate(0); } 25% { transform: translate(-6px, 3px) rotate(-3deg); } 50% { transform: translate(5px, -4px) rotate(2deg); } 75% { transform: translate(-3px, -5px) rotate(-2deg); } 100% { transform: translate(4px, 4px) rotate(3deg); } }
@keyframes hu-bob { from { transform: translateY(-9px); } to { transform: translateY(3px); } }
@keyframes hu-bob-up { from { transform: rotate(180deg) translateY(-9px); } to { transform: rotate(180deg) translateY(3px); } }
@keyframes hu-drop { from { opacity: 0; transform: translateY(-60px) scale(1.8); } }
@keyframes hu-finally { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.4); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); }
  22% { transform: translate(-50%, -50%) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.96); } }
`;

// Every sound is made here (no files): loud ticks, honks, boings, a buzzer, an air horn, a sigh.
function noises(audio) {
  if (!audio) return new Proxy({}, { get: () => () => {} });
  const { ctx } = audio, out = ctx.createGain(); out.gain.value = 0.9; out.connect(audio.out);
  const now = () => ctx.currentTime + 0.01;
  let noiseBuf = null;
  const noise = () => {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  };
  const osc = (type, f, t, len, v, to = null, dest = out) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.02);
  };
  const burst = (t, len, v, freq, type = "highpass") => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(); f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len + 0.02);
  };
  return {
    // A big wall clock's tick: a hard click and a wooden knock. Very loud on purpose.
    tick(high) { const t = now(); burst(t, 0.05, 1.1, high ? 2600 : 1700); osc("square", high ? 1450 : 1050, t, 0.06, 0.45); osc("sine", high ? 220 : 170, t, 0.09, 0.7); },
    horn() { const t = now(); for (const f of [233, 277, 349]) osc("sawtooth", f, t, 0.75, 0.16, f * 0.94); burst(t, 0.2, 0.25, 400, "lowpass"); },
    slam() { const t = now(); osc("sine", 120, t, 0.35, 0.9, 40); burst(t, 0.18, 0.6, 900, "lowpass"); },
    buzzer() { const t = now(); osc("sawtooth", 92, t, 0.55, 0.32); osc("square", 98, t, 0.55, 0.12); },
    honk() { const t = now(); osc("square", 380, t, 0.12, 0.25); osc("square", 380, t + 0.16, 0.16, 0.25); },
    boing() { const t = now(); osc("sine", 160, t, 0.45, 0.45, 620); osc("triangle", 320, t, 0.3, 0.15, 900); },
    slide() { const t = now(); osc("sine", 420, t, 0.4, 0.3, 1700); },
    bell() { const t = now(); osc("triangle", 1320, t, 0.6, 0.3); osc("sine", 2640, t, 0.4, 0.12); },
    whoosh() { const t = now(); burst(t, 0.25, 0.45, 700, "bandpass"); osc("square", 180, t + 0.18, 0.08, 0.35, 90); },
    sigh() { const t = now(); osc("triangle", 520, t, 0.9, 0.22, 250); osc("sine", 660, t + 0.05, 0.7, 0.08, 330); },
  };
}
const POPS = ["honk", "boing", "slide", "bell", "buzzer"];

export function hurryUp({ calm = false, audio = null, paused = () => false, seconds = () => null, row = () => document.querySelector("#actionBox .action-row"),
  spot = () => document.querySelector("#actionBox .turn-row") } = {}) {
  if (!document.getElementById("huStyle")) { const s = document.createElement("style"); s.id = "huStyle"; s.textContent = CSS; document.head.append(s); }
  const sfx = noises(audio);
  let layer = null, raf = 0, last = 0, t = 0, running = false, finished = false;
  let timer = null, nagAt = 0, nextTick = 0, tickHigh = false, flashAt = 0, arrowsMade = false;
  const said = { big: false, tick: false };
  const nags = [], bag = [];
  const arrows = [];

  // Where things may go: the screen minus the action buttons (and a margin around them).
  const avoid = () => {
    const r = row()?.getBoundingClientRect();
    return r && r.width ? { top: r.top - 14, bottom: r.bottom + 14, left: r.left, right: r.right } : null;
  };
  const zones = () => {
    const H = innerHeight, a = avoid(), out = [];
    if (!a) return [{ top: 0, bottom: H }];
    if (a.top > 70) out.push({ top: 0, bottom: Math.min(H, a.top) });
    if (H - a.bottom > 70) out.push({ top: Math.max(0, a.bottom), bottom: H });
    return out.length ? out : [{ top: 0, bottom: Math.max(60, a.top) }];
  };
  const biggest = () => zones().sort((x, y) => (y.bottom - y.top) - (x.bottom - x.top))[0];

  function makeLayer() {
    layer = document.createElement("div");
    layer.className = "hu-layer" + (calm ? " hu-calm" : "");
    document.body.append(layer);
  }
  function word(text, { size, color = pick(COLORS), x, y, r = rand(-14, 14) } = {}) {
    const el = document.createElement("div");
    el.className = "hu-big";
    el.innerHTML = `<b>${text}</b>`;
    el.style.cssText = `--c:${color};--r:${r}deg;--w:${rand(0.9, 1.8).toFixed(2)}s;font-size:${size}px;left:${x}px;top:${y}px`;
    layer.append(el);
    // Keep it on the screen.
    // Keep it on the screen: smaller if it's wider than the screen, then nudged in from the edge.
    const W = innerWidth;
    let b = el.getBoundingClientRect();
    if (b.width > W - 16) { el.style.fontSize = `${Math.floor(size * (W - 16) / b.width)}px`; b = el.getBoundingClientRect(); }
    if (b.left < 6) el.style.left = `${x + (6 - b.left)}px`;
    if (b.right > W - 6) el.style.left = `${x - (b.right - W + 6)}px`;
    return el;
  }
  function nag() {
    const z = pick(zones()), W = innerWidth;
    const size = Math.round(rand(18, 34) * Math.min(1.3, W / 380));
    const y = rand(z.top + size, Math.max(z.top + size + 1, z.bottom - size));
    if (!bag.length) bag.push(...NAGS.slice().sort(() => Math.random() - 0.5)); // every line once before any repeats
    const el = word(bag.pop(), { size, x: rand(W * 0.22, W * 0.78), y });
    nags.push(el);
    while (nags.length > HURRY.maxNags) { const old = nags.shift(); old.style.transition = "opacity .4s"; old.style.opacity = "0"; setTimeout(() => old.remove(), 420); }
    sfx[pick(POPS)]();
  }
  function placeTimer(grow) {
    const z = biggest(), h = z.bottom - z.top;
    const base = Math.min(110, innerWidth * 0.26, h * 0.42);
    timer.style.fontSize = `${Math.round(base * grow)}px`;
    timer.style.top = `${z.top + h * 0.42}px`;
  }
  function timerText() {
    const s = seconds();
    return s == null ? "TIME'S UP" : s.toFixed(1);
  }
  // The action buttons as they are now (the app redraws them), only those that show.
  const buttons = () => [...(row()?.querySelectorAll("button") || [])].filter((b) => b.getBoundingClientRect().width > 0);
  function makeArrows() {
    arrowsMade = true;
    const count = Math.min(6, buttons().length);
    for (let i = 0; i < count; i += 1) setTimeout(() => {
      if (!running) return;
      const a = document.createElement("div");
      a.className = "hu-arrow in";
      a.innerHTML = `<svg viewBox="0 0 46 58"><path d="M15 2h16v28h13L23 56 2 30h13z" fill="#ff1f1f" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
      layer.append(a); arrows.push({ a, i });
      placeArrows(); // in place from its first frame (never at the corner)
      sfx.whoosh();
    }, i * 260);
  }
  function placeArrows() {
    const rowTop = row()?.getBoundingClientRect().top ?? 0;
    const btns = buttons();
    for (const { a, i } of arrows) {
      const btn = btns[i], r = btn?.getBoundingClientRect();
      // A button that's gone, hidden or scrolled off the screen: no arrow for it.
      const away = !r || !r.width || r.bottom < 0 || r.top > innerHeight;
      a.style.visibility = away ? "hidden" : "";
      if (away) continue;
      // The first row of buttons is pointed at from above; lower rows from below, so no arrow covers a button.
      const up = r.top - rowTop > 8 || r.top < 70;
      a.classList.toggle("up", up);
      a.style.left = `${r.left + r.width / 2}px`;
      a.style.top = `${up ? r.bottom + 4 : r.top - 64}px`;
    }
  }

  function frame(ms) {
    if (!running) return;
    const dt = Math.min(0.1, (ms - (last || ms)) / 1000); last = ms;
    const hold = paused();
    layer.classList.toggle("hu-hide", hold);
    if (!hold) {
      t += dt;
      if (!said.big && t >= HURRY.bigAt) {
        said.big = true;
        timer = document.createElement("div"); timer.className = "hu-timer"; timer.innerHTML = "<i></i>"; layer.append(timer);
        const z = biggest();
        word("HURRY UP", { size: Math.round(Math.min(64, innerWidth * 0.15)), color: "#ff3fa4", x: innerWidth / 2, y: z.top + (z.bottom - z.top) * 0.8, r: -6 });
        sfx.horn(); sfx.slam();
      }
      if (!said.tick && t >= HURRY.tickAt) {
        said.tick = true; nextTick = t; nagAt = t + HURRY.nagEvery;
        const z = biggest();
        word("CHOOSE SOMETHING ALREADY!", { size: Math.round(Math.min(34, innerWidth * 0.075)), color: "#fde047", x: innerWidth / 2, y: z.top + (z.bottom - z.top) * 0.12 + 20, r: 4 });
        sfx.buzzer(); sfx.slam();
      }
      if (said.tick && t >= nextTick) { sfx.tick(tickHigh = !tickHigh); nextTick += t >= HURRY.arrowsAt ? 0.5 : 1; }
      if (said.tick && t >= nagAt) { nag(); nagAt = t + HURRY.nagEvery * (t >= HURRY.arrowsAt ? 0.75 : 1); }
      if (!arrowsMade && t >= HURRY.arrowsAt) makeArrows();
      if (timer) {
        const mad = t >= HURRY.arrowsAt;
        timer.classList.toggle("mad", mad);
        placeTimer(mad ? Math.min(1.9, 1 + (t - HURRY.arrowsAt) * 0.06) : 1);
        timer.firstChild.textContent = timerText();
        if (mad && ms > flashAt) {
          timer.style.color = calm ? `hsl(${Math.round(t * 40) % 360} 90% 65%)` : pick(COLORS);
          flashAt = ms + (calm ? 0 : rand(70, 140));
        }
      }
      placeArrows();
    }
    raf = requestAnimationFrame(frame);
  }

  return {
    async aboutTime() {
      const el = document.createElement("div");
      el.className = "hu-quiet"; el.textContent = QUIET;
      document.body.append(el);
      // At the right end of the turn line, where the Command Window's seconds were.
      const r = spot()?.getBoundingClientRect() || row()?.getBoundingClientRect();
      el.style.left = `${Math.max(8, (r ? r.right : innerWidth - 8) - el.offsetWidth)}px`;
      el.style.top = `${r ? r.top + (r.height - el.offsetHeight) / 2 : 60}px`;
      await wait(60); el.classList.add("on");
      await wait(2600); el.classList.remove("on");
      await wait(850); el.remove();
    },
    start() {
      if (running || finished) return;
      makeLayer(); running = true; t = 0; last = 0;
      raf = requestAnimationFrame(frame);
    },
    async finish() {
      if (finished) return;
      finished = true;
      if (!layer) makeLayer();
      running = false; cancelAnimationFrame(raf);
      layer.classList.remove("hu-hide");
      [...layer.children].forEach((el) => setTimeout(() => el.classList.add("hu-bye"), rand(0, 220)));
      await wait(700);
      layer.replaceChildren();
      const f = document.createElement("div"); f.className = "hu-finally"; f.textContent = FINALLY; layer.append(f);
      sfx.sigh();
      await wait(2450);
      layer.remove(); layer = null;
    },
    stop() { running = false; finished = true; cancelAnimationFrame(raf); layer?.remove(); layer = null; },
  };
}
