// Hallucination #96, the actual glitch (Jason, 2026-12-28; approved on "Glitch Hallucination Preview 5.html"): "Next time a menu
// is clicked the previous screen and the new screen get overlapped incorrectly." His phone then showed a preview's code instead of
// running it: "lets take this as a sign. After 5 clicks show the code like in the screenshot i sent. Then have the app glitch
// back to the app, using the same effect as in the death save." So: pieces of the old screen stay through four menu changes, the
// fifth shows the app's "code", its letters go wrong, and the static comes with its sound (ui/codesound.js).
// Nothing real changes: the leftovers are pictures (ui/screenpicture.js) on a canvas taps go through, and the ways out stay clear.
import { screenPicture } from "./screenpicture.js";
import { setGlitchExtra } from "./deathscene.js";
import { leaving } from "./ghostslot.js";
import { codeSound } from "./codesound.js";

export const HANG_MS = 170, IDLE_MS = 45000, CODE_MS = 4500, LETTERS_MS = 3000, UP_MS = 2600, SWAPS = [120, 260, 90, 200, 150], DOWN_MS = 2200, VOLUME = 0.9;
// What switches the screen in a big way.
export const MENUS = "#cabinetTabs button, #scrim, [data-close], #settingsBtn, #inboxBtn, #statsOpen, [data-open-sheet]";
const $ = (id) => document.getElementById(id);
const open = (id) => $(id)?.classList.contains("open");
const sheetOpen = () => open("cabinet"), popOpen = () => ["settingsPanel", "inboxPanel"].find(open);
const screenNow = () => (sheetOpen() ? $("cabinet").dataset.tab : popOpen() || (document.body.classList.contains("stats-view") ? "stats" : "map"));
const scrolled = () => (sheetOpen() ? document.querySelector(".cabinet-panel")?.scrollTop : popOpen() ? $(popOpen()).scrollTop : scrollY) || 0;

// The overlap glitch: when a menu changes the screen, parts of the old one stay behind, and parts of the new one stick.
// Pieces are cut out of pictures of the screens and painted on one canvas over the page; taps go through to the real thing.
// size: { w, h }; keep: the places left clear so the player can still use the menus: [{ x, y, w, h }].
export function overlapGlitch({ size, paint, rnd = Math.random }) {
  const R = (a, b) => a + rnd() * (b - a), CHANGES = 5; let pieces = [], changes = 0;
  // What the leftovers do when the player scrolls: nothing, move along, move too little, or go the wrong way.
  const WAYS = { stuck: 0, along: 1, slow: 0.35, wrong: -0.6 };
  function cut(from, share, { ways, see = 0.25, tall = [36, 120] }) {
    const out = []; let y = R(0, 30);
    while (y < size.h) {
      const h = Math.min(size.h - y, R(...tall));
      if (rnd() < share) {
        const part = rnd() < 0.35, w = part ? size.w * R(0.42, 0.7) : size.w, x = part && rnd() < 0.5 ? size.w - w : 0;
        out.push({ from, x, y, w, h, dx: rnd() < 0.3 ? R(-14, 14) : 0, dy: rnd() < 0.25 ? R(-26, 26) : 0, way: WAYS[ways[Math.floor(rnd() * ways.length)]], a: rnd() < see ? R(0.45, 0.7) : 1, at: 0 });
      }
      y += h;
    }
    return out;
  }
  return {
    // The screen has just changed. was / now: pictures of the old and the new one; scroll: where the new one is scrolled to.
    changed({ was, now, scroll = 0, keep = [] }) {
      changes += 1; const worse = Math.min(1, changes / 4);
      const old = pieces.filter(() => rnd() < 0.45).map((p) => ({ ...p, y: p.y - (p.seen || 0), seen: 0 }));
      // One big piece of the old screen always stays, then scraps, then bits of the new one that won't scroll.
      const bigH = size.h * R(0.26, 0.36), bigY = size.h * R(0.2, 0.42), big = { from: was, x: 0, y: bigY, w: size.w, h: bigH, dx: 0, dy: 0, way: rnd() < 0.7 ? 0 : 0.35, a: rnd() < 0.4 ? 0.62 : 1 };
      pieces = [...cut(now, 0.2 + worse * 0.12, { ways: ["stuck"], see: 0 }), ...old, big, ...cut(was, 0.16 + worse * 0.16, { ways: ["stuck", "along", "slow", "wrong"] })];
      pieces.forEach((p) => { p.keep = keep; p.base = scroll; });
      return changes >= CHANGES;
    },
    draw(g, scroll = 0) {
      g.clearRect(0, 0, size.w, size.h);
      for (const p of pieces) {
        const move = -(scroll - p.base) * p.way; p.seen = -move;
        const y = p.y + p.dy + move; if (y > size.h || y + p.h < 0) continue;
        g.save(); g.beginPath(); g.rect(0, 0, size.w, size.h); for (const k of p.keep) g.rect(k.x, k.y, k.w, k.h); g.clip("evenodd");
        g.globalAlpha = p.a; paint(g, p.from, p.x, p.y, p.w, p.h, p.x + p.dx, y); g.restore();
      }
    },
    drop() { pieces = []; },
    count: () => pieces.length,
  };
}

// The app's page as a phone that gave up on it would show it. It names nothing the app can do; the picture in it is the player's own screen.
export function pageCode(picture) {
  let data = "";
  try { data = picture?.toDataURL("image/jpeg", 0.6).split(",")[1].slice(0, 9000) || ""; } catch { /* no picture to read */ }
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  while (data.length < 9000) data += Math.random() < 0.02 ? "QAkAJACQAkAJACQAkAJ" : abc[Math.floor(Math.random() * 64)];
  return ['<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" /><meta name="theme-color" content="#0b100e" /><title>VECTOR</title><link rel="icon" type="image/png" sizes="32x32" href="assets/app-icon/icon-32.png" /><link rel="icon" type="image/png" sizes="192x192" href="assets/app-icon/icon-192.png" /><link rel="apple-touch-icon" href="assets/app-icon/icon-180.png" /><link rel="stylesheet" href="css/app.css" /><link rel="stylesheet" href="css/dice.css" /><link rel="stylesheet" href="css/sheet.css" />',
    "<style>html, body { margin: 0; height: 100%; }</style></head><body>", '<div class="app" id="app">',
    '<aside class="cabinet" id="cabinet" aria-label="Character sheet"><nav class="cabinet-tabs" id="cabinetTabs" role="tablist"><button type="button" class="compact-tab" data-tab="attributes" aria-label="Open character sheet"><span>Character</span></button></nav>',
    '<div id="sheetBody" class="vsheet"></div></aside>', `<script>(()=>{const SCREENS={"map":"data:image/jpeg;base64,${data}`].join("\n");
}

const CSS = `.ov-layer{position:fixed;inset:0;width:100%;height:100%;z-index:62;pointer-events:none}
body.ov-on .cabinet,body.ov-on .popover,body.ov-on .scrim{transition:none!important}
.ov-code{position:fixed;inset:0;z-index:2000;margin:0;padding:max(14px,env(safe-area-inset-top)) 8px 40px;overflow-y:auto;overscroll-behavior:contain;background:#1c1c1c;color:#fff;font:12px/12.8px Courier,"Courier New",monospace;letter-spacing:0;text-align:left;white-space:pre-wrap;word-break:break-all}
.ov-code[hidden]{display:none}
.ov-code i{position:fixed;left:50%;top:50%;width:20px;height:20px;margin:-10px;border-radius:50%;opacity:.45;background:repeating-conic-gradient(#fff 0 12deg,transparent 12deg 45deg);-webkit-mask:radial-gradient(circle,transparent 5px,#000 5.5px);mask:radial-gradient(circle,transparent 5px,#000 5.5px);animation:ov-spin .8s steps(8) infinite}
@keyframes ov-spin{to{transform:rotate(1turn)}}`;

// Called while the tap that changes the screen is still on its way down (capture), so the old screen can be photographed.
// first: that tap (a listener added now would miss it). Resolves when the app is back. onCode(): it got as far as the code. audio(): { ctx, out } or null.
export async function overlap({ first = null, signal = null, calm = false, audio = () => null, onCode = () => {} } = {}) {
  if (!$("ovStyle")) { const s = document.createElement("style"); s.id = "ovStyle"; s.textContent = CSS; document.head.append(s); }
  const safe = leaving(signal), wait = (ms) => safe(new Promise((r) => setTimeout(r, ms)));
  const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.className = "ov-layer ds-own"; cv.setAttribute("aria-hidden", "true"); // (ds-own: left out of the pictures)
  const size = { w: innerWidth, h: innerHeight }, dpr = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(size.w * dpr); cv.height = Math.round(size.h * dpr);
  const paint = (x, from, sx, sy, w, h, dx, dy) => { const k = from.width / size.w; x.drawImage(from, sx * k, sy * k, w * k, h * k, dx, dy, w, h); };
  const run = overlapGlitch({ size, paint });
  let busy = false, code = null, source = null, idle = 0, crash; const crashed = new Promise((r) => { crash = r; });
  const draw = () => { if (busy || code) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); run.draw(g, scrolled()); };
  // What the player needs to find their way: the tabs and the button that closes this, or what opens a menu.
  const clear = () => {
    const list = sheetOpen() ? ["#cabinetTabs", ".cabinet-panel .close"] : popOpen() ? [`#${popOpen()} .close`] : ["#inboxBtn", "#settingsBtn", "#cabinetTabs", "#statsOpen"];
    return list.map((q) => document.querySelector(q)?.getBoundingClientRect()).filter((r) => r?.width).map((r) => ({ x: r.x - 6, y: r.y - 6, w: r.width + 12, h: r.height + 12 }));
  };
  function shot() { const c = screenPicture(1.5), x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); if (run.count()) x.drawImage(cv, 0, 0, c.width, c.height); return c; }
  let last = null;
  function tap(ev) {
    if (code || busy || !ev.target.closest?.(MENUS)) return;
    const from = screenNow(), was = shot();
    setTimeout(() => {
      if (signal?.aborted || code || screenNow() === from) return;
      // It hangs on the old screen for a moment first.
      busy = true; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(was, 0, 0, cv.width, cv.height);
      clearTimeout(idle); idle = setTimeout(crash, IDLE_MS);
      setTimeout(() => { busy = false; if (signal?.aborted || code) return; last = screenPicture(1.5); if (run.changed({ was, now: last, scroll: scrolled(), keep: clear() })) crash(); else draw(); }, HANG_MS);
    }, 0);
  }
  const slide = async (a, b, ms) => { const t = performance.now(); let k = 0; while (k < 1) { k = Math.min(1, (performance.now() - t) / ms); setGlitchExtra(a + (b - a) * k); await wait(60); } };
  document.body.classList.add("ov-on"); document.body.append(cv);
  window.addEventListener("click", tap, true); window.addEventListener("scroll", draw, { capture: true, passive: true });
  idle = setTimeout(crash, IDLE_MS);
  if (first) tap(first);
  try {
    await safe(crashed);
    const text = pageCode(last); code = document.createElement("pre"); code.className = "ov-code"; code.setAttribute("aria-hidden", "true");
    for (const bit of text.match(/[\s\S]{1,220}/g)) { const s = document.createElement("span"); s.textContent = bit; code.append(s); }
    code.append(document.createElement("i")); document.body.append(code); run.drop(); cv.remove(); onCode();
    document.documentElement.style.colorScheme = "dark"; // what shows past the torn edges: dark, not white
    await wait(700);
    // Made here, while the code just stands there.
    const a = audio(); let noise = null;
    if (a) { try { const sides = codeSound(a.ctx.sampleRate, text); noise = a.ctx.createBuffer(2, sides[0].length, a.ctx.sampleRate); sides.forEach((c, i) => noise.getChannelData(i).set(c)); } catch (e) { console.warn("hallucination 96", e); } }
    await wait(CODE_MS - 700);
    await slide(0.05, 0.4, LETTERS_MS); // letters going wrong, no static to speak of yet
    if (noise) { const v = a.ctx.createGain(); v.gain.value = VOLUME; source = a.ctx.createBufferSource(); source.buffer = noise; source.connect(v).connect(a.out); source.start(); }
    await slide(0.75, 1, UP_MS);
    if (calm) { code.hidden = true; await wait(SWAPS.reduce((x, y) => x + y, 0)); } else for (const ms of SWAPS) { code.hidden = !code.hidden; await wait(ms); }
    code.hidden = true;
    await slide(1, 0.05, DOWN_MS);
    setGlitchExtra(0); code.remove();
    await wait(400); // the last tick
    source = null;
  } finally {
    clearTimeout(idle); window.removeEventListener("click", tap, true); window.removeEventListener("scroll", draw, true);
    try { source?.stop(); } catch { /* over */ }
    setGlitchExtra(0); code?.remove(); cv.remove(); document.documentElement.style.colorScheme = ""; document.body.classList.remove("ov-on");
  }
}
