// Pinch to magnify (Jason, 2026-12-15: "if a player tries to pinch zoom, would it be possible to create a circular
// magnification area?"). Pinch-zoom itself is off (it crashed iPhones, ui/textsize.js). Two fingers down now show a round
// lens over the spot between them, the text under it shown bigger; spreading the fingers magnifies more, pinching in
// less; lifting a finger closes it. Nothing is photographed: the lens holds a copy of only the small part of the page
// under the fingers (one card, one line), placed beside the original so it keeps every style. That copy is tiny, so it
// can't run the phone out of memory the way a whole-page zoom did.
const LENS = 190;            // lens size, px
const K_MIN = 1.6, K_MAX = 3.2, K_START = 2;
const MAX_NODES = 600;       // the copy never holds more than this many elements

let lens = null, clone = null, source = null, k = K_START;

const CSS = `
.mag-lens { position: fixed; width: ${LENS}px; height: ${LENS}px; border-radius: 50%; overflow: hidden; pointer-events: none;
  z-index: 2147483600; background: #070d0a; box-shadow: 0 0 0 2px rgba(143, 227, 176, .85), 0 0 0 5px rgba(0, 0, 0, .55), 0 10px 30px rgba(0, 0, 0, .6);
  margin: 0; padding: 0; transform: none; animation: mag-in .14s ease-out both; }
@keyframes mag-in { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: none; } }
.mag-lens > .mag-copy { position: absolute; left: 0; top: 0; margin: 0 !important; transform-origin: 0 0; pointer-events: none; animation: none !important; }
.mag-lens::after { content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 18px rgba(0, 0, 0, .55); }
`;
function addStyles() {
  if (document.getElementById("mag-style")) return;
  const s = document.createElement("style");
  s.id = "mag-style";
  s.textContent = CSS;
  document.head.append(s);
}

// The part of the page to copy: the smallest block around the spot that fills the lens, kept small.
function pickSource(x, y) {
  let el = document.elementFromPoint(x, y);
  if (!el || el === document.documentElement || el === document.body) return null;
  const need = (LENS / K_START) ** 2;
  let best = el;
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const r = e.getBoundingClientRect();
    if (e.getElementsByTagName("*").length > MAX_NODES || r.width * r.height > innerWidth * innerHeight * 0.6) break;
    best = e;
    if (r.width * r.height >= need * 1.5) break;
  }
  return best;
}

function close() {
  lens?.remove();
  lens = clone = source = null;
}

// Show (or move) the lens centred on (x, y), magnified k times.
export function magnifyAt(x, y, zoom = k) {
  k = Math.min(K_MAX, Math.max(K_MIN, zoom));
  const el = pickSource(x, y);
  if (!el) return close();
  addStyles();
  if (el !== source) {
    lens?.remove();
    source = el;
    lens = document.createElement("div");
    lens.className = "mag-lens";
    lens.setAttribute("aria-hidden", "true");
    clone = el.cloneNode(true);
    clone.classList.add("mag-copy");
    clone.removeAttribute("id");
    for (const c of clone.querySelectorAll("[id]")) c.removeAttribute("id");
    // Pictures drawn on canvases don't copy by themselves.
    const from = el.querySelectorAll("canvas"), to = clone.querySelectorAll("canvas");
    to.forEach((cv, i) => { try { cv.getContext("2d")?.drawImage(from[i], 0, 0); } catch { /* skip */ } });
    lens.append(clone);
    // Beside the original, so the copy keeps every style the original has.
    (el.parentElement || document.body).append(lens);
  }
  const r = el.getBoundingClientRect();
  Object.assign(clone.style, { width: `${r.width}px`, height: `${r.height}px`, transform: `scale(${k})` });
  // The lens sits above the fingers so they don't cover it (below them near the top of the screen).
  const lx = Math.min(innerWidth - LENS - 4, Math.max(4, x - LENS / 2));
  const above = y - LENS - 40;
  const ly = above >= 4 ? above : Math.min(innerHeight - LENS - 4, y + 40);
  // position: fixed is relative to the nearest moved/transformed parent: measure and correct.
  lens.style.left = "0px"; lens.style.top = "0px";
  const o = lens.getBoundingClientRect();
  lens.style.left = `${lx - o.left}px`;
  lens.style.top = `${ly - o.top}px`;
  // The spot under the fingers in the middle of the lens.
  clone.style.left = `${LENS / 2 - (x - r.left) * k}px`;
  clone.style.top = `${LENS / 2 - (y - r.top) * k}px`;
}
export const magnifierShowing = () => Boolean(lens);
export const closeMagnifier = close;

// Two fingers: open and follow; spread to magnify more.
let startDist = 0, startK = K_START, pinching = false;
const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
document.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 2) return;
  startDist = dist(e.touches); startK = K_START; pinching = true;
  const m = mid(e.touches);
  magnifyAt(m.x, m.y, K_START);
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (e.touches.length !== 2 || !pinching) return;
  const m = mid(e.touches);
  magnifyAt(m.x, m.y, startK * (dist(e.touches) / startDist));
}, { passive: true });
for (const type of ["touchend", "touchcancel"]) document.addEventListener(type, (e) => { if (e.touches.length < 2) { pinching = false; close(); } }, { passive: true });
addEventListener("scroll", close, { passive: true, capture: true });
