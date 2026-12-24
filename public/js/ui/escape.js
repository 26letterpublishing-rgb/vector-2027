// Vector: Escape the Network (hallucination #87; Jason, 2026-12-22; approved on escape-preview.html): "A Super Meat Boy
// inspired game where you are trying to get a Karma point. You need to avoid cameras and drones. There is one level and you get
// 3 tries. ... The controls are simple (left/right/jump) and are on screen to use. Theres a time limit of 60 seconds. If time
// runs out or all three lives are gone the app glitches and returns to the normal app." Rules, level, prizes: engine/escape.js.
import { GAME, P, LEVEL, SEEN, worth, camAngle, droneAt, newTry, tileAt, ray, step } from "../engine/escape.js";

const CSS = `
.en-layer{position:fixed;inset:0;z-index:9850;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font-family:ui-monospace,Menlo,Consolas,monospace}
.en-layer canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.en-pad{position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));height:104px;display:none}
.en-layer.playing .en-pad{display:flex}
.en-move{left:calc(12px + env(safe-area-inset-left));width:196px;gap:8px}
.en-jump{right:calc(12px + env(safe-area-inset-right));width:124px}
.en-pad i{flex:1;display:grid;place-items:center;border-radius:20px;border:2px solid rgba(134,239,172,.55);background:rgba(8,30,20,.55);color:#c9f7d8;font:700 15px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.1em;pointer-events:none}
.en-pad i svg{width:38px;height:38px;fill:currentColor}
.en-pad i.on{background:rgba(74,222,128,.5);border-color:#c9f7d8;color:#fff}
.en-jump i{border-radius:52px}
`;
function addStyle() {
  if (document.getElementById("enStyle")) return;
  const st = document.createElement("style"); st.id = "enStyle"; st.textContent = CSS; document.head.append(st);
}

// ---- Sounds, made in code (all but the song) ----
const SONG = "assets/music/boss-stage-one.m4a", SONG_VOL = 0.5;
function noises({ ctx, out: to }) {
  const out = ctx.createGain(); out.gain.value = 0.5; out.connect(to);
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const tone = (f, len, { type = "square", vol = 0.12, to = f, at = ctx.currentTime } = {}) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len); v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(v).connect(out); o.start(at); o.stop(at + len + 0.02); };
  const puff = (len, { f = 2000, vol = 0.15, at = ctx.currentTime, type = "bandpass" } = {}) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = hiss; b.type = type; b.frequency.value = f; v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(b).connect(v).connect(out); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02); };
  // The tune: a driving bass and a small arpeggio, in A minor, 8 bars round and round.
  const N = (n) => 440 * 2 ** ((n - 69) / 12), ROOTS = [45, 45, 41, 43, 45, 45, 48, 40], S16 = 60 / 156 / 4;
  let next = 0, n = 0, timer = 0;
  const bar = () => { while (next < ctx.currentTime + 0.25) {
    const b = Math.floor(n / 16) % 8, k = n % 16, r = ROOTS[b], minor = [45, 40].includes(r) ? 3 : 4;
    if (k % 2 === 0) tone(N(r - (k % 8 === 6 ? 0 : 12)), S16 * 1.7, { type: "sawtooth", vol: 0.1, at: next });
    if (k % 4 === 0) tone(130, 0.11, { type: "sine", vol: 0.34, to: 42, at: next });
    if (k % 8 === 4) puff(0.1, { f: 1800, vol: 0.14, at: next });
    if (k % 2) puff(0.03, { f: 8000, vol: 0.05, at: next, type: "highpass" });
    if (b % 4 > 0 || k % 4 === 0) tone(N(r + 24 + [0, minor, 7, 12, 7, minor, 7, 12][(k + b) % 8]), S16 * 1.2, { type: "square", vol: 0.026, at: next });
    next += S16; n++;
  } };
  // Jason's song (2026-12-24, "Boss Stage One"), fetched while the title shows. A slow phone gets it a moment late; one that
  // can't get it at all plays the tune above instead.
  let wanted = false, playing = null;
  const song = fetch(SONG).then((r) => { if (!r.ok) throw new Error(`song ${r.status}`); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a)).catch(() => null);
  const hush = (sec) => { clearInterval(timer); if (!playing) return; const { src, vol } = playing; playing = null; vol.gain.setTargetAtTime(0, ctx.currentTime, sec / 3); src.stop(ctx.currentTime + sec); };
  const tune = () => { next = ctx.currentTime + 0.05; n = 0; bar(); timer = setInterval(bar, 60); };
  const begin = (buf) => {
    if (!wanted || playing) return;
    if (!buf) { tune(); return; }
    const src = ctx.createBufferSource(), vol = ctx.createGain(); src.buffer = buf; src.loop = true; vol.gain.value = SONG_VOL;
    src.connect(vol).connect(out); src.start(); playing = { src, vol };
  };
  return { ctx,
    music(on) { wanted = on; hush(0.4); if (on) song.then(begin); },
    jump() { tone(300, 0.13, { to: 620, vol: 0.09 }); }, wall() { tone(380, 0.12, { to: 760, vol: 0.09 }); puff(0.05, { vol: 0.08 }); },
    land() { puff(0.06, { f: 500, vol: 0.2 }); }, give() { puff(0.25, { f: 900, vol: 0.16 }); },
    camera() { tone(1200, 0.09, { vol: 0.14 }); tone(1200, 0.12, { vol: 0.14, at: ctx.currentTime + 0.11 }); puff(0.35, { f: 700, vol: 0.3 }); },
    drone() { puff(0.3, { f: 1500, vol: 0.4 }); tone(240, 0.3, { type: "sawtooth", to: 50, vol: 0.16 }); }, fall() { tone(500, 0.4, { to: 60, vol: 0.12 }); },
    tick() { tone(900, 0.04, { vol: 0.09 }); }, start() { [0, 0.09, 0.18].forEach((d, i) => tone([330, 440, 660][i], 0.1, { vol: 0.1, at: ctx.currentTime + d })); },
    karma() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(N(69 + s), 0.24, { vol: 0.1, at: ctx.currentTime + i * 0.07 })); },
    count(i) { const f = N(69 + [0, 4, 7, 12][i]); tone(f, 0.22, { vol: 0.13 }); tone(f * 2, 0.3, { type: "triangle", vol: 0.12, at: ctx.currentTime + 0.05 }); },
    secret() { [0, 7, 3, 10, 7, 15, 12, 19].forEach((n, i) => tone(N(64 + n), 0.13, { type: i % 2 ? "square" : "triangle", vol: 0.1, at: ctx.currentTime + i * 0.055 })); },
    slam() { tone(150, 0.4, { type: "sine", to: 32, vol: 0.5 }); puff(0.25, { f: 900, vol: 0.35 }); },
    fanfare() { const t0 = ctx.currentTime; [[0, 57], [0.12, 61], [0.24, 64], [0.38, 69]].forEach(([d, n]) => [0, 12].forEach((o) => tone(N(n + o), 0.2, { type: "sawtooth", vol: 0.07, at: t0 + d }))); [57, 64, 69, 73, 76, 81].forEach((n) => tone(N(n), 1.8, { type: "sawtooth", vol: 0.05, at: t0 + 0.55 })); tone(110, 0.6, { type: "sine", to: 40, vol: 0.4, at: t0 + 0.55 }); for (let i = 0; i < 16; i++) tone(N(81 + [0, 4, 7, 12][i % 4] + (i >> 2) * 2), 0.12, { type: "triangle", vol: 0.05, at: t0 + 0.7 + i * 0.07 }); },
    glitch(sec) { for (let i = 0; i < sec * 14; i++) { const at = ctx.currentTime + Math.random() * sec; Math.random() < 0.5 ? puff(0.05, { f: 400 + Math.random() * 5000, vol: 0.22, at }) : tone(80 + Math.random() * 1500, 0.05, { vol: 0.07, to: 80 + Math.random() * 900, at }); } },
    close() { wanted = false; hush(0.2); out.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => out.disconnect(), 400); } };
}

// ---- The show: glitch in, title, the game, then a card or not, glitch out. ----
// audio: { ctx, out } or null. from: a game that was cut short ({ lives, left, got }): it carries on with those.
// signal: leave at once (a fight, a GM's check). onSecret(i), onWin(lives): a real prize, the moment it's earned.
// onSave({ lives, left, got }): where the game stands. onOver(): it's won or lost. Resolves when it has left the screen.
const COL = { mint: "#b6f5cf", green: "#4ade80", amber: "#ffb84a", magenta: "#ff4fa8", gold: "#ffd95a", yomi: "#3ce15f" };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function escapeTheNetwork({ audio: speaker = null, calm = false, from = null, signal = null, onSecret, onWin, onSave, onOver } = {}) {
  addStyle();
  const audio = speaker ? noises(speaker) : null;
  document.activeElement?.blur?.();
  const layer = document.createElement("div"); layer.className = "en-layer"; layer.setAttribute("role", "application"); layer.setAttribute("aria-label", "Vector: Escape the Network. A small game.");
  layer.innerHTML = `<canvas></canvas><div class="en-pad en-move"><i><svg viewBox="0 0 24 24"><path d="M16 4v16L4 12z"/></svg></i><i><svg viewBox="0 0 24 24"><path d="M8 4v16l12-8z"/></svg></i></div><div class="en-pad en-jump"><i>JUMP</i></div>`;
  document.body.append(layer);
  const cv = layer.querySelector("canvas"), ctx = cv.getContext("2d"), move = layer.querySelector(".en-move"), jump = layer.querySelector(".en-jump"), [bl, br, bj] = layer.querySelectorAll("i");
  let W = 0, H = 0, dpr = 1, T = 26, floorY = 0; // T: pixels a tile; floorY: where the buttons begin
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; const tall = H > W; T = tall ? W / 14.5 : Math.min(W / 22, H / 12.5); floorY = tall ? H - 134 : H; };
  addEventListener("resize", resize); resize();
  // ---- Controls: slide a thumb between left and right; keys too ----
  const keys = new Set(), touches = new Map(); let pressed = false; // pressed: a new push on JUMP, even one too quick to see
  const input = () => {
    let l = keys.has("l"), r = keys.has("r"), j = keys.has("j");
    for (const v of touches.values()) { if (v === "l") l = true; if (v === "r") r = true; if (v === "j") j = true; }
    bl.classList.toggle("on", l); br.classList.toggle("on", r); bj.classList.toggle("on", j);
    if (pressed) { pressed = false; s.held = false; j = true; } // every push counts, whatever the other fingers do
    return { dir: (r ? 1 : 0) - (l ? 1 : 0), jump: j };
  };
  const side = (e) => { const m = move.getBoundingClientRect(), j = jump.getBoundingClientRect(); return e.clientX > (m.right + j.left) / 2 ? "j" : e.clientX < m.left + m.width / 2 ? "l" : "r"; };
  const down = (e) => { e.preventDefault(); e.stopPropagation(); if (mode === "title" && modeT > 0.4) begin(); else if (mode === "won") tapWon(); else if (mode === "play" && e.pointerType !== "touch") { hold("mouse", side(e)); try { layer.setPointerCapture(e.pointerId); } catch { /* gone already */ } } };
  const hold = (id, k) => { touches.set(id, k); if (k === "j") pressed = true; };
  // Fingers: the phone's own list of what is on the glass decides, every time, so a lift that got lost can't leave a button down.
  const fingers = (e) => {
    e.preventDefault(); const on = new Map([...e.touches].map((f) => ["f" + f.identifier, f]));
    for (const id of [...touches.keys()]) if (id !== "mouse" && !on.has(id)) touches.delete(id);
    if (mode !== "play") return;
    if (e.type === "touchstart") for (const f of e.changedTouches) hold("f" + f.identifier, modeT < 0.05 ? "" : side(f)); // (not the tap that started the game)
    else for (const [id, f] of on) { const was = touches.get(id), now = side(f); if ((was === "l" || was === "r") && now !== "j") touches.set(id, now); }
  };
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) layer.addEventListener(type, fingers, { passive: false });
  const slide = (e) => { const was = touches.get("mouse"); if (e.pointerType !== "touch" && was && was !== "j") { const now = side(e); if (now !== "j") touches.set("mouse", now); } };
  const up = (e) => { if (e.pointerType !== "touch") touches.delete("mouse"); };
  layer.addEventListener("pointerdown", down); layer.addEventListener("pointermove", slide); layer.addEventListener("pointerup", up); layer.addEventListener("pointercancel", up); layer.addEventListener("contextmenu", (e) => e.preventDefault());
  const KEY = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", " ": "j", ArrowUp: "j", w: "j", W: "j" };
  const kd = (e) => { const k = KEY[e.key]; if (!k && e.key !== "Enter") return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (k === "j") pressed = true; if (mode === "title" && modeT > 0.4) begin(); else if (mode === "won") tapWon(); if (k) keys.add(k); };
  const ku = (e) => { keys.delete(KEY[e.key]); };
  const blur = () => { keys.clear(); touches.clear(); pressed = false; };
  addEventListener("keydown", kd, true); addEventListener("keyup", ku, true); addEventListener("blur", blur);

  let mode = "in", modeT = 0, clock = from?.left > 0 ? Math.min(GAME.seconds, from.left) : GAME.seconds, lives = from?.lives > 0 ? Math.min(GAME.lives, from.lives) : GAME.lives, s = newTry(), acc = 0, wait = 0, camX = 0, camY = 0, shake = 0, look = 0, won = 0, lost = "", replayT = 0, lastTick = 99, squash = 0, runPh = 0;
  const got = [...(from?.got || [])], found = new Set(got), pops = []; // secret pockets: taken, seen; words that float up
  const yomi = () => got.reduce((n, i) => n + LEVEL.secrets[i].yomi, 0); // Jason: a token taken is gone from the level, and kept whatever happens after
  const LAST = LEVEL.secrets.length - 1, milestone = () => got.includes(LAST);
  const bits = [], splats = [], tries = [[]], smear = new Map();
  let finish; const over = new Promise((ok) => { finish = ok; });
  const set = (m) => { mode = m; modeT = 0; layer.classList.toggle("playing", m === "play"); if (m !== "play") blur(); };
  const begin = () => { set("play"); s = newTry(); s.got = got; splats.length = 0; audio?.start(); audio?.music(true); };
  const save = () => onSave?.({ lives, left: clock, got: [...got] });
  const leave = () => { if (!won) onOver?.(); audio?.music(false); audio?.glitch(1.3); set("out"); };
  const tapWon = () => { if (modeT > T_END() + 0.6) leave(); else if (modeT > 1) modeT = Math.max(modeT, T_END()); }; // a tap skips to the total, the next one leaves
  const burst = (x, y, n, cols, v = 9) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.25 + Math.random() * 0.75); bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 3, r: 0.07 + Math.random() * 0.12, life: 0.5 + Math.random() * 0.7, c: cols[i % cols.length], stick: n > 20 }); } };
  audio?.glitch(1);

  function play(dt) {
    clock -= dt;
    if (clock <= 10 && Math.ceil(clock) < lastTick) { lastTick = Math.ceil(clock); audio?.tick(); }
    if (clock <= 0) { clock = 0; lost = "TIME'S UP"; shake = calm ? 0 : 0.5; leave(); return; }
    if (wait > 0) { wait -= dt; if (wait <= 0) { if (lives <= 0) { leave(); return; } s = newTry(); s.got = got; s.held = true; pressed = false; tries.push([]); look = 0; } return; }
    acc += dt; const inp = input();
    while (acc >= GAME.dt) {
      acc -= GAME.dt;
      const ev = step(s, inp), path = tries.at(-1);
      if (path.length < Math.floor(s.t * 30)) path.push([s.x, s.y, s.face]);
      if (s.ground && Math.abs(s.vx) > 1) smear.set(Math.floor(s.x) + "," + Math.floor(s.y + P.h / 2 + 0.1) + ",t", 1);
      if (s.wall && s.vy > 0) smear.set((s.wall > 0 ? Math.floor(s.x + 0.5) : Math.floor(s.x - 0.5)) + "," + Math.floor(s.y) + "," + (s.wall > 0 ? "l" : "r"), 1);
      LEVEL.secrets.forEach((q, i) => { if (!found.has(i) && s.y < 3.2 && s.x + P.w / 2 > q.x && s.x - P.w / 2 < q.x + 2) { found.add(i); burst(q.x + 1, 2, 18, ["#0f3b2c", "#1f8a4c"], 6); } });
      if (!ev) continue;
      audio?.[ev]?.();
      if (ev === "secret") { onSecret?.(got.at(-1)); save(); const q = LEVEL.secrets[got.at(-1)].at; burst(q[0], q[1], 20, [COL.yomi, "#d6ffe0"], 9); pops.push({ x: q[0], y: q[1] - 1, t: 0, i: got.at(-1) }); if (got.at(-1) === LAST) { audio?.karma(); burst(q[0], q[1], 40, [COL.gold, "#fff3c0"], 12); } }
      if (ev === "jump" || ev === "wall") { squash = 1; burst(s.x, s.y + 0.4, 5, [COL.green], 3); }
      if (ev === "land") { squash = -1; burst(s.x, s.y + 0.4, 4, [COL.green], 2.5); }
      if (ev === "karma") { won = worth(lives); onWin?.(lives); onOver?.(); audio?.music(false); burst(...LEVEL.karma, 60, [COL.gold, "#fff3c0", COL.mint], 12); set("won"); replayT = 0; return; }
      if (s.end) { lives--; if (lives) save(); burst(s.x, Math.min(s.y, LEVEL.H), 46, [COL.green, COL.mint, "#1f8a4c"], 13); splats.push([s.x, s.y]); shake = calm ? 0 : 0.35; wait = 0.75; lost = lives ? "" : "NO LIVES LEFT"; return; }
    }
  }
  function moveBits(dt) {
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > (pops[i].i === LAST ? 2.8 : 1.8)) pops.splice(i, 1);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy += 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (tileAt(s, Math.floor(b.x), Math.floor(b.y))) { if (b.stick && splats.length < 400) splats.push([b.x, b.y, b.r, b.c]); b.life = 0; }
      if (b.life <= 0) bits.splice(i, 1); }
  }

  // ---- Drawing ----
  const X = (x) => (x - camX) * T, Y = (y) => (y - camY) * T;
  function follow(x, y, face, dt, snap) {
    const vw = W / T, vh = floorY / T;
    look += (face * vw * 0.14 - look) * Math.min(1, dt * 2.5);
    const tx = Math.max(0, Math.min(LEVEL.W - vw, x + look - vw / 2)), ty = Math.max(-4, Math.min(LEVEL.H - vh + 0.4, y - vh * 0.56));
    const k = snap ? 1 : Math.min(1, dt * 9); camX += (tx - camX) * k; camY += (ty - camY) * (snap ? 1 : Math.min(1, dt * 6));
  }
  function backdrop(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#06211c"); g.addColorStop(0.45, "#14614c"); g.addColorStop(0.75, "#1d7a58"); g.addColorStop(1, "#0a2f26"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(W * 0.6, H * 0.42, 0, W * 0.6, H * 0.42, Math.max(W, H) * 0.55); sun.addColorStop(0, "rgba(180,255,214,.42)"); sun.addColorStop(1, "rgba(180,255,214,0)"); ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    for (const [par, col, wide, seed] of [[0.16, "#114c3d", 3.6, 1], [0.38, "#0b362c", 2.8, 7]]) { // server towers, two rows deep
      const off = camX * par, first = Math.floor(off / wide) - 1;
      for (let i = first; i < first + W / T / wide + 3; i++) {
        const h = 6 + hash(i, seed) * 11, x = (i * wide - off) * T, w = wide * (0.55 + hash(i, seed + 1) * 0.35) * T, y = floorY - h * T - camY * par * T * 0.4;
        ctx.fillStyle = col; ctx.fillRect(x, y, w, H - y);
        for (let k = 0; k < 9; k++) if (hash(i * 9 + k, seed) > 0.45) { const on = calm || Math.sin(t * (1 + hash(k, i) * 3) + k * 2) > -0.4; ctx.fillStyle = on ? "rgba(140,255,190,.38)" : "rgba(140,255,190,.12)"; ctx.fillRect(x + w * 0.16, y + T * (0.5 + k * 0.85), w * (0.2 + hash(k, i + 3) * 0.46), T * 0.13); }
      }
    }
    ctx.font = `${Math.round(T * 0.5)}px ui-monospace,Menlo,Consolas,monospace`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(190,255,215,.16)"; // code coming down
    for (let i = 0; i < W / T / 1.6; i++) for (let k = 0; k < 7; k++) ctx.fillText(hash(i, k + Math.floor(t * 3)) > 0.5 ? "1" : "0", i * T * 1.6 + T * 0.6, ((t * (1.5 + hash(i, 3) * 3) + k * 0.8 + hash(i, 5) * 30) % (H / T + 7) - 3) * T);
  }
  function tiles() {
    const x0 = Math.max(0, Math.floor(camX)), x1 = Math.min(LEVEL.W - 1, Math.ceil(camX + W / T)), y0 = -5, secretAt = (x, y) => (y > 0 && y < 3 && LEVEL.g[y * LEVEL.W + x] === 3 ? LEVEL.secrets.findIndex((q) => x >= q.x && x < q.x + 2) : -1);
    const shown = (x, y) => { const q = secretAt(x, y); return q >= 0 ? (found.has(q) ? 0 : 1) : tileAt(s, x, y < 0 ? 0 : Math.min(y, LEVEL.H - 1)); }, open = (x, y) => !shown(x, y);
    for (let x = x0; x <= x1; x++) for (let y = y0; y < Math.ceil(camY + H / T) + 1; y++) {
      const v = shown(x, y); let px = X(x), py = Y(y);
      if (!v) { if (secretAt(x, y) >= 0) { ctx.fillStyle = "#0a3a2b"; ctx.fillRect(px - 0.5, py - 0.5, T + 1, T + 1); } continue; }
      if (v === 2) { // one that gives way
        const i = y * LEVEL.W + x, k = s.going[i] === undefined ? 0 : (s.t - s.going[i]) / 0.5; if (k) { px += Math.sin(s.t * 90 + x) * T * 0.05; py += k * T * 0.12; }
        ctx.fillStyle = "#04110d"; ctx.fillRect(px + 1, py, T - 2, T * 0.62); ctx.globalAlpha = 1 - k * 0.6; ctx.strokeStyle = COL.mint; ctx.lineWidth = 2; ctx.setLineDash([T * 0.18, T * 0.12]); ctx.strokeRect(px + 2, py + 1, T - 4, T * 0.6 - 2); ctx.setLineDash([]); ctx.globalAlpha = 1; continue;
      }
      ctx.fillStyle = "#030c09"; ctx.fillRect(px - 0.5, py - 0.5, T + 1, T + 1);
      if (hash(x, y) > 0.78) { ctx.strokeStyle = "rgba(74,222,128,.13)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px + T * 0.2, py + T * 0.5); ctx.lineTo(px + T * 0.55, py + T * 0.5); ctx.lineTo(px + T * 0.8, py + T * (hash(y, x) > 0.5 ? 0.8 : 0.2)); ctx.stroke(); }
      if (y > LEVEL.H + 12) continue;
      const lit = (k) => smear.has(x + "," + y + "," + k); const line = (a, b, c, d, on) => { ctx.strokeStyle = on ? COL.green : "rgba(120,240,170,.42)"; ctx.lineWidth = on ? Math.max(3, T * 0.13) : 1.5; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
      if (open(x, y - 1) && y > 0) line(px, py, px + T, py, lit("t"));
      if (x > 0 && open(x - 1, y)) line(px, py, px, py + T, lit("l"));
      if (x < LEVEL.W - 1 && open(x + 1, y)) line(px + T, py, px + T, py + T, lit("r"));
      if (y < LEVEL.H - 1 && open(x, y + 1)) line(px, py + T, px + T, py + T, false);
    }
    LEVEL.secrets.forEach((q, i) => { // *a small glint on the wall now and then, for sharp eyes
      const k = (performance.now() / 1000 + i * 0.9) % 3.4; if (found.has(i) || k > 0.5) return; const e = Math.sin((k / 0.5) * Math.PI) * T * 0.2, x = X(q.x + (i === 1 ? 0.25 : 1.75)), y = Y(2.1);
      ctx.fillStyle = i === LAST ? COL.gold : COL.yomi; ctx.fillRect(x - e, y - 1, e * 2, 2); ctx.fillRect(x - 1, y - e, 2, e * 2); });
    for (const [x, y, r = 0.3, c = "#1f8a4c"] of splats) if (x > camX - 1 && x < camX + W / T + 1) { ctx.fillStyle = c; ctx.globalAlpha = 0.75; ctx.fillRect(X(x - r / 2), Y(y - r / 2), r * T, r * T); } ctx.globalAlpha = 1;
  }
  function camera(c, t) {
    if (Math.abs(c.x - camX - W / T / 2) > W / T / 2 + c.reach) return;
    const a = camAngle(c, t), hot = s.by === c && (s.seen > 0 || s.end === "camera"), x = X(c.x), y = Y(c.y), far = c.reach * T;
    const g = ctx.createRadialGradient(x, y, 0, x, y, far), rgb = hot ? "255,79,168" : "255,190,80"; g.addColorStop(0, `rgba(${rgb},.72)`); g.addColorStop(1, `rgba(${rgb},.26)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); for (let i = 0; i <= 18; i++) { const q = a - c.half + (c.half * 2 * i) / 18, d = ray(s, c.x, c.y, q, c.reach) * T; ctx.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},.85)`; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = "#0d1a16"; ctx.fillRect(-T * 0.09, -T * 0.4, T * 0.18, T * 0.4); ctx.rotate(a);
    ctx.fillStyle = "#dfeee5"; ctx.beginPath(); ctx.roundRect(-T * 0.42, -T * 0.24, T * 0.78, T * 0.48, T * 0.1); ctx.fill(); ctx.fillStyle = "#1a2b25"; ctx.fillRect(T * 0.3, -T * 0.17, T * 0.16, T * 0.34); ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath(); ctx.arc(T * 0.42, 0, T * 0.12, 0, 7); ctx.fill(); ctx.restore();
  }
  function drone(d, t) {
    const [wx, wy] = droneAt(d, t), [px] = droneAt(d, t - 0.05), x = X(wx), y = Y(wy); if (x < -T * 2 || x > W + T * 2) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.max(-0.3, Math.min(0.3, (wx - px) * 1.2)));
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 1.2); halo.addColorStop(0, "rgba(255,79,168,.5)"); halo.addColorStop(1, "rgba(255,79,168,0)"); ctx.fillStyle = halo; ctx.fillRect(-T * 1.2, -T * 1.2, T * 2.4, T * 2.4);
    ctx.fillStyle = "#150a12"; ctx.strokeStyle = COL.magenta; ctx.lineWidth = Math.max(1.5, T * 0.07); ctx.beginPath(); ctx.moveTo(-T * 0.34, -T * 0.02); ctx.lineTo(-T * 0.2, -T * 0.24); ctx.lineTo(T * 0.2, -T * 0.24); ctx.lineTo(T * 0.34, -T * 0.02); ctx.lineTo(T * 0.18, T * 0.26); ctx.lineTo(-T * 0.18, T * 0.26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-T * 0.25, -T * 0.14); ctx.lineTo(-T * 0.52, -T * 0.3); ctx.moveTo(T * 0.25, -T * 0.14); ctx.lineTo(T * 0.52, -T * 0.3); ctx.stroke();
    ctx.fillStyle = "rgba(255,210,232,.8)"; for (const k of [-1, 1]) { const w = T * (0.14 + 0.2 * Math.abs(Math.sin(t * 34 + k))); ctx.fillRect(k * T * 0.52 - w, -T * 0.36, w * 2, T * 0.07); }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, T * 0.03, T * 0.13, 0, 7); ctx.fill(); ctx.fillStyle = COL.magenta; ctx.beginPath(); ctx.arc(0, T * 0.03, T * 0.075, 0, 7); ctx.fill(); ctx.restore();
  }
  // The runner: a small square ghost in a hood, bright against the dark.
  function runner(x, y, face, { ph = 0, sq = 0, air = false, wall = 0, alpha = 1, px = null, py = null, t: size = T } = {}) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(px ?? X(x), py ?? Y(y) + (P.h / 2) * T); ctx.scale(face * (1 - sq * 0.2), 1 + sq * 0.22);
    const q = size, leg = air ? [0.12, -0.1] : [Math.sin(ph) * 0.17, -Math.sin(ph) * 0.17];
    ctx.fillStyle = "#0f5a33"; for (const [k, l] of [[-0.15, leg[0]], [0.13, leg[1]]]) ctx.fillRect((k + l) * q - q * 0.09, -q * 0.17, q * 0.19, q * 0.17);
    if (!wall) { ctx.fillStyle = "#1f8a4c"; ctx.beginPath(); ctx.moveTo(-q * 0.28, -q * 0.66); ctx.lineTo(-q * (0.6 + 0.07 * Math.sin(ph * 1.3)), -q * (air ? 0.62 : 0.34)); ctx.lineTo(-q * 0.28, -q * 0.2); ctx.fill(); } // the coat tail
    ctx.fillStyle = "#4ade80"; ctx.beginPath(); ctx.roundRect(-q * 0.37, -q * 0.88, q * 0.74, q * 0.76, q * 0.13); ctx.fill(); ctx.strokeStyle = "#e3ffee"; ctx.lineWidth = Math.max(1, q * 0.05); ctx.stroke();
    ctx.fillStyle = "#04140d"; ctx.beginPath(); ctx.roundRect(-q * 0.17, -q * 0.73, q * 0.48, q * 0.36, q * 0.09); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(-q * 0.06, -q * 0.62, q * 0.1, q * 0.15); ctx.fillRect(q * 0.13, -q * 0.62, q * 0.1, q * 0.15); ctx.restore();
  }
  function gem(x, y, r, t) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, "rgba(255,217,90,.6)"); g.addColorStop(1, "rgba(255,217,90,0)"); ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    const w = r * (0.35 + 0.65 * Math.abs(Math.cos(t * 1.8))); ctx.fillStyle = "#e09a16"; ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 7); ctx.fill(); ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.ellipse(x, y, w * 0.84, r * 0.86, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.scale(w / r, 1); ctx.fillStyle = "#6b4300"; ctx.font = `800 ${r * 1.25}px ui-monospace,Menlo,Consolas,monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("K", 0, r * 0.07); ctx.restore(); ctx.textBaseline = "alphabetic";
  }
  function token(x, y, r, t) { // the Yomi token
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.8); g.addColorStop(0, "rgba(60,225,95,.55)"); g.addColorStop(1, "rgba(60,225,95,0)"); ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    const w = r * (0.35 + 0.65 * Math.abs(Math.cos(t * 1.8))); ctx.fillStyle = "#020d05"; ctx.strokeStyle = COL.yomi; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.scale(w / r, 1); ctx.fillStyle = COL.yomi; ctx.font = `800 ${r * 1.25}px ui-monospace,Menlo,Consolas,monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("¥", 0, r * 0.07); ctx.restore(); ctx.textBaseline = "alphabetic";
  }
  function trophy(x, y, r, t = 0) { // a personal Milestone
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, "rgba(255,217,90,.65)"); g.addColorStop(1, "rgba(255,217,90,0)"); ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * r * 0.1); ctx.scale(r, r); ctx.strokeStyle = "#e09a16"; ctx.lineWidth = 0.2; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * 0.62, -0.5, 0.3, 0.32, 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-0.66, -1); ctx.lineTo(0.66, -1); ctx.quadraticCurveTo(0.62, 0.15, 0.14, 0.3); ctx.lineTo(0.14, 0.62); ctx.lineTo(-0.14, 0.62); ctx.lineTo(-0.14, 0.3); ctx.quadraticCurveTo(-0.62, 0.15, -0.66, -1); ctx.fill();
    ctx.fillStyle = "#e09a16"; ctx.fillRect(-0.5, 0.6, 1, 0.34); ctx.fillStyle = "#fff6d0"; ctx.fillRect(-0.42, -0.84, 0.16, 0.7); ctx.restore();
  }
  function text(str, x, y, size, col = COL.mint, { align = "center", edge = true } = {}) { ctx.font = `800 ${size}px ui-monospace,Menlo,Consolas,monospace`; ctx.textAlign = align; if (edge) { ctx.strokeStyle = "rgba(2,14,10,.9)"; ctx.lineWidth = size * 0.24; ctx.lineJoin = "round"; ctx.strokeText(str, x, y); } ctx.fillStyle = col; ctx.fillText(str, x, y); }
  function world(t) {
    backdrop(performance.now() / 1000);
    ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 30, (Math.random() - 0.5) * shake * 30);
    ctx.font = `700 ${T * 0.52}px ui-monospace,Menlo,Consolas,monospace`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(225,255,236,.85)";
    ctx.fillText("GET THE KARMA →", X(5.6), Y(12.4)); ctx.fillText("STAY OUT OF", X(21.5), Y(6.6)); ctx.fillText("THE LIGHT", X(21.5), Y(7.4)); ctx.fillText("HIDE HERE", X(21.5), Y(14.7)); ctx.fillText("JUMP", X(37.5), Y(14.3)); ctx.fillText("OFF", X(37.5), Y(14.95)); ctx.fillText("WALLS", X(37.5), Y(15.6));
    for (const c of LEVEL.cams) camera(c, t);
    tiles();
    ctx.fillStyle = "#e6fff0"; ctx.fillText("STAY OUT OF", X(21.5), Y(6.6)); ctx.fillText("THE LIGHT", X(21.5), Y(7.4)); ctx.fillText("↑", X(37.5), Y(12.2));
    if (mode !== "won") gem(X(LEVEL.karma[0]), Y(LEVEL.karma[1] - 0.1 + Math.sin(t * 3) * 0.12), T * 0.5, t);
    LEVEL.secrets.forEach((q, i) => { if (found.has(i) && !got.includes(i)) (i === LAST ? trophy : token)(X(q.at[0]), Y(q.at[1]), T * 0.42, t); });
    for (const d of LEVEL.drones) drone(d, t);
    if (mode === "won") tries.forEach((p, i) => { const k = Math.floor(replayT * 30), q = p[Math.min(k, p.length - 1)], last = i === tries.length - 1; if (q && (last || k < p.length)) runner(q[0], q[1], q[2], { ph: replayT * 22, alpha: last ? 1 : 0.6 }); });
    else if (!s.end) runner(s.x, s.y, s.face, { ph: runPh, sq: squash, air: !s.ground, wall: s.wall });
    for (const b of bits) { ctx.globalAlpha = Math.min(1, b.life * 3); ctx.fillStyle = b.c; ctx.fillRect(X(b.x - b.r / 2), Y(b.y - b.r / 2), b.r * T, b.r * T); } ctx.globalAlpha = 1;
    if (mode === "play") for (const p of pops) { ctx.globalAlpha = Math.max(0, Math.min(1, ((p.i === LAST ? 2.8 : 1.8) - p.t) * 3)); const x = Math.max(76, Math.min(W - 76, X(p.x))); text("SECRET!", x, Math.max(74, Y(p.y) + T * 3 - p.t * 14), 18, "#fff"); p.i === LAST ? text("A PERSONAL MILESTONE", Math.max(128, Math.min(W - 128, x)), Math.max(74, Y(p.y) + T * 3 - p.t * 14) + 24, 19, COL.gold) : text(`+${LEVEL.secrets[p.i].yomi} YOMI`, x, Math.max(74, Y(p.y) + T * 3 - p.t * 14) + 24, 22, COL.yomi); } ctx.globalAlpha = 1;
    ctx.restore();
  }
  function hud() {
    const top = 34 + (parseFloat(getComputedStyle(layer).paddingTop) || 0), low = clock <= 10;
    for (let i = 0; i < GAME.lives; i++) runner(0, 0, 1, { px: 28 + i * 31, py: top + 11, t: 27, alpha: i < lives ? 1 : 0.22 });
    text(clock.toFixed(1), W / 2, top + 9, 29, low ? COL.amber : "#fff"); text("+" + worth(lives), W - 16, top + 7, 20, COL.gold, { align: "right" }); if (yomi()) text(`¥${yomi()}`, W - 16, top + 32, 20, COL.yomi, { align: "right" }); if (milestone()) trophy(W - 27, top + (yomi() ? 52 : 27), 11);
  }
  function title(t) {
    s.t = t; follow(20 + Math.sin(t * 0.18 - 1.2) * 14 + 12, 12, 0, 1, true); backdrop(t); for (const c of LEVEL.cams) camera(c, t); tiles(); for (const d of LEVEL.drones) drone(d, t);
    ctx.fillStyle = "rgba(2,14,10,.62)"; ctx.fillRect(0, 0, W, H);
    const z = Math.min(W / 6.1, H / 4.4, 120), cy = H * (H > W ? 0.3 : 0.32), jolt = !calm && Math.sin(t * 2.7) > 0.93;
    if (jolt) { text("VECTOR", W / 2 - 4, cy, z, "#ff4fa8", { edge: false }); text("VECTOR", W / 2 + 4, cy, z, "#5ad1ff", { edge: false }); }
    text("VECTOR", W / 2 + (jolt ? 2 : 0), cy, z, COL.green); text("ESCAPE THE NETWORK", W / 2, cy + z * 0.5, Math.min(z * 0.335, W / 12), "#fff");
    const y = cy + z * 0.5 + 62; gem(W / 2 + 62, y, 17, t); runner(0, 0, 1, { px: W / 2 - 62, py: y + 19, t: 40, ph: t * 14 }); text("→", W / 2, y + 8, 24);
    const q = Math.min(16, W / 25); text("60 SECONDS. 3 LIVES.", W / 2, y + 62, q, COL.mint); text("AVOID CAMERAS AND DRONES.", W / 2, y + 62 + q * 1.7, q, COL.mint);
    if (calm || t % 1.1 < 0.75) text("TAP TO START", W / 2, Math.min(H - 40, y + 62 + q * 6.4), Math.min(26, W / 15), "#fff");
  }
  // ---- The win: "You escaped the network!", then the Karma counts up, life by life (Jason: "animated and exciting") ----
  const T_LIFE = 1.7, T_EACH = 0.55, T_FLY = 0.38;
  const T_BONUS = () => T_LIFE + lives * T_EACH + 0.35, T_END = () => (lives === GAME.lives ? T_BONUS() + 0.75 : T_LIFE + lives * T_EACH + 0.2);
  const coins = [], done = new Set(); let bump = 0, ring = 9, rain = 0;
  const once = (k, when, fn) => { if (when && !done.has(k)) { done.add(k); fn(); } };
  const spray = (x, y, n, v, cols = [COL.gold, "#fff3c0", "#ff9f2e", COL.mint]) => { for (let i = 0; i < n; i++) { const q = Math.random() * 6.28, k = v * (0.3 + Math.random() * 0.7); coins.push({ x, y, vx: Math.cos(q) * k, vy: Math.sin(q) * k - v * 0.35, r: 2 + Math.random() * 5, life: 0.7 + Math.random() * 0.8, spin: Math.random() * 9, c: cols[i % cols.length], coin: i % 3 === 0 }); } };
  const slam = (t, from) => { const k = Math.min(1, t / 0.22); return k < 1 ? from + (1 - from) * k * k : 1 + 0.09 * Math.exp(-(t - 0.22) * 9) * Math.cos((t - 0.22) * 34); };
  const big = (str, x, y, size, col, k, turn = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(k, k); text(str, 0, size * 0.35, size, col); ctx.restore(); };
  function card(t, dt) {
    const tall = H > W, u = tall ? Math.min(W / 390, H / 760) : Math.min(H / 390, W / 760), cx = W / 2, end = T_END();
    const at = tall ? { head: H * 0.17, lives: H * 0.34, coin: [cx, H * 0.49], sum: H * 0.635, bonus: [cx, H * 0.735], tap: H * 0.92 } : { head: H * 0.13, lives: H * 0.3, coin: [cx, H * 0.53], sum: H * 0.79, bonus: [W * 0.8, H * 0.53], tap: H * 0.94 };
    ctx.fillStyle = `rgba(2,14,10,${0.72 * Math.min(1, t / 0.8)})`; ctx.fillRect(0, 0, W, H);
    // rays behind the coin, brighter once the count is over
    const glow = Math.max(0, Math.min(1, (t - 1.1) / 0.5)), full = Math.max(0, Math.min(1, (t - end) / 0.3)); bump = Math.max(0, bump - dt * 4); ring += dt;
    if (glow) { ctx.save(); ctx.translate(...at.coin); ctx.rotate(t * 0.35); for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); const far = Math.max(W, H) * (0.35 + 0.35 * full), g = ctx.createLinearGradient(0, 0, far, 0); g.addColorStop(0, `rgba(255,217,90,${(0.2 + 0.3 * full + (calm ? 0 : bump * 0.2)) * glow})`); g.addColorStop(1, "rgba(255,217,90,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(far, -far * 0.1); ctx.lineTo(far, far * 0.1); ctx.fill(); } ctx.restore(); }
    if (ring < 0.6) { ctx.strokeStyle = `rgba(255,240,180,${1 - ring / 0.6})`; ctx.lineWidth = 10 * u * (1 - ring / 0.6) + 1; ctx.beginPath(); ctx.arc(...at.coin, ring * 620 * u, 0, 7); ctx.stroke(); }
    // the words
    if (t > 0.55) { once("head", true, () => { audio?.slam(); shake = calm ? 0 : 0.3; });
      const k = slam(t - 0.55, 2.6);
      if (tall) { big("You escaped", cx, at.head, 45 * u, "#fff", k); big("the network!", cx, at.head + 50 * u, 45 * u, COL.green, k); } else big("You escaped the network!", cx, at.head, 42 * u, COL.green, k); }
    // the coin, and each life flying into it
    const R = (44 + bump * 13 + full * 10) * u; let sum = 0;
    if (glow) gem(at.coin[0], at.coin[1], R * Math.min(1, glow * 1.2), t * (1 + full));
    for (let i = 0; i < GAME.lives; i++) {
      const go = T_LIFE + i * T_EACH, k = Math.max(0, Math.min(1, (t - go) / T_FLY)), x0 = cx + (i - 1) * 52 * u, y0 = at.lives, there = i < lives;
      if (t < 1.1) continue;
      if (!there) runner(0, 0, 1, { px: x0, py: y0 + 16 * u, t: 38 * u, alpha: 0.2 });
      else if (k < 1) { const e = k * k; runner(0, 0, 1, { px: x0 + (at.coin[0] - x0) * e, py: y0 + 16 * u + (at.coin[1] - y0) * e - Math.sin(k * Math.PI) * 46 * u, t: 38 * u * (1 + Math.sin(k * Math.PI) * 0.5) * Math.min(1, (t - 1.1) * 5), ph: t * 16, air: k > 0 }); }
      else { sum += GAME.karma; once("life" + i, true, () => { if (t < end) { audio?.count(i); bump = 1; ring = 0.25; spray(...at.coin, 16, 330 * u); } }); }
    }
    // first try
    if (lives === GAME.lives && t > T_BONUS()) { once("bonus", true, () => { audio?.slam(); audio?.count(3); bump = 1; ring = 0; shake = calm ? 0 : 0.3; spray(...at.bonus, 34, 420 * u); }); sum += GAME.firstTry;
      const k = slam(t - T_BONUS(), 3.4); ctx.save(); ctx.translate(...at.bonus); ctx.rotate(-0.07); ctx.scale(k, k); ctx.font = `800 ${19 * u}px ui-monospace,Menlo,Consolas,monospace`; const w = ctx.measureText("FIRST TRY BONUS +3").width + 28 * u; ctx.fillStyle = COL.gold; ctx.strokeStyle = "#fff6d0"; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.roundRect(-w / 2, -20 * u, w, 40 * u, 9 * u); ctx.fill(); ctx.stroke(); text(`FIRST TRY BONUS +${GAME.firstTry}`, 0, 7 * u, 19 * u, "#3b2600", { edge: false }); ctx.restore(); }
    // the total
    once("end", t >= end, () => { audio?.fanfare(); bump = 1.6; ring = 0; shake = calm ? 0 : 0.45; spray(...at.coin, 90, 640 * u); rain = 2.6; });
    if (sum) big(t >= end ? `+${won} KARMA` : `+${sum}`, cx, at.sum, (t >= end ? 54 : 44) * u, COL.gold, t >= end ? slam(t - end, 2) : 1 + bump * 0.22);
    if (yomi() && t > end + 0.35) big(`+${yomi()} YOMI`, tall ? cx : W * 0.2, tall ? H * 0.797 : at.coin[1], 28 * u, COL.yomi, slam(t - end - 0.35, 2.4));
    if (milestone() && t > end + 0.6) { const k = slam(t - end - 0.6, 2.4), x = tall ? cx : W * 0.2, y = tall ? H * (yomi() ? 0.838 : 0.805) : at.coin[1] + (yomi() ? 38 * u : 0); big("A PERSONAL MILESTONE", x + (tall ? 14 * u : 0), y, (tall ? 21 : 17) * u, COL.gold, k); if (tall) trophy(x - 134 * u, y, 13 * u, t); }
    if (rain > 0) { rain -= dt; for (let i = 0; i < 2; i++) coins.push({ x: Math.random() * W, y: -12, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 180, r: 4 + Math.random() * 5, life: 3, spin: Math.random() * 9, c: COL.gold, coin: true }); }
    for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.life -= dt; c.vy += 620 * u * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.spin += dt * 9; if (c.life <= 0 || c.y > H + 20) { coins.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, c.life * 3); ctx.fillStyle = c.c; if (c.coin) { ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * Math.max(0.15, Math.abs(Math.cos(c.spin))) * u, c.r * u, 0, 0, 7); ctx.fill(); } else ctx.fillRect(c.x - c.r / 2, c.y - c.r / 2, c.r, c.r); } ctx.globalAlpha = 1;
    if (t > end + 0.9 && (calm || (t - end) % 1.1 < 0.8)) text("TAP TO CONTINUE", cx, at.tap, 18 * u, "#fff");
  }
  // Torn strips: k from 0 (none of the game) to 1 (all of it). The gaps are clear, so the real app shows through.
  let tear = 0, strips = [];
  function torn(k, now) {
    if (now > tear) { tear = now + (calm ? 0.25 : 0.06); strips = []; for (let y = 0; y < H;) { const h = 5 + Math.random() ** 2 * 85; strips.push([y, h, Math.random(), (Math.random() - 0.5) * W * 0.5]); y += h; } }
    const e = cv, m = 1 - Math.abs(k * 2 - 1); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const [y, h, r, dx] of strips) { if (r > k) ctx.clearRect(0, y * dpr, e.width, h * dpr + 1); else if (!calm && r > k * 0.6) { ctx.drawImage(e, 0, y * dpr, e.width, h * dpr, dx * m * dpr, y * dpr, e.width, h * dpr); if (r > k * 0.85) { ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = r * 100 % 1 > 0.5 ? "rgba(255,79,168,.35)" : "rgba(90,209,255,.35)"; ctx.fillRect(0, y * dpr, e.width, h * dpr); ctx.globalCompositeOperation = "source-over"; } } }
    ctx.restore();
  }
  let last = performance.now(), raf = 0;
  const frame = (now) => {
    if (mode === "gone") return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; tickAll(dt, now / 1000);
    if (mode !== "gone") raf = requestAnimationFrame(frame);
  };
  function tickAll(dt, now) {
    modeT += dt; shake = Math.max(0, shake - dt); squash *= Math.max(0, 1 - dt * 9); runPh += Math.abs(s.vx) * dt * 3;
    if (mode === "play") play(dt);
    moveBits(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (mode === "in" || mode === "title") { title(modeT + (mode === "title" ? 1 : 0)); if (mode === "in") { torn(Math.min(1, modeT / 1), now); if (modeT >= 1) set("title"); } return; }
    if (mode === "won") { replayT += dt; const p = tries.at(-1); if (replayT > p.length / 30 + 1) replayT = 0; const q = p[Math.min(Math.floor(replayT * 30), p.length - 1)]; s.t = replayT; s.going = {}; follow(q[0], q[1], q[2], dt, modeT < 0.1); }
    else follow(s.x, Math.min(s.y, LEVEL.H), s.face, dt, s.t < 0.02);
    world(s.t);
    if (mode === "won") { ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 26, (Math.random() - 0.5) * shake * 26); card(modeT, dt); ctx.restore(); } else if (!won) hud();
    if (mode === "out") {
      if (lost && modeT < 0.8) text(lost, W / 2, H * 0.4, Math.min(44, W / 9.5), "#fff");
      if (lost && yomi() && modeT < 0.8) text(`+${yomi()} YOMI`, W / 2, H * 0.4 + 44, 24, COL.yomi);
      if (lost && milestone() && modeT < 0.8) text("A PERSONAL MILESTONE", W / 2, H * 0.4 + (yomi() ? 78 : 44), 22, COL.gold);
      torn(1 - Math.min(1, modeT / 1.3), now);
      if (modeT >= 1.3) { close(); }
    }
  }
  function close() {
    if (mode === "gone") return;
    mode = "gone"; cancelAnimationFrame(raf); layer.remove(); audio?.close(); signal?.removeEventListener("abort", cut);
    removeEventListener("resize", resize); removeEventListener("keydown", kd, true); removeEventListener("keyup", ku, true); removeEventListener("blur", blur);
    finish();
  }
  const cut = () => { if (mode === "play" && lives > 0) save(); close(); }; // the player needs the screen
  if (signal?.aborted) cut(); else signal?.addEventListener("abort", cut, { once: true });
  raf = requestAnimationFrame(frame);
  return over;
}
