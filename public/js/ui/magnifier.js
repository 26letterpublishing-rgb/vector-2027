// Pinch to magnify (Jason, 2026-12-15: "if a player tries to pinch zoom, would it be possible to create a circular
// magnification area?"; then "With this feature, we wont need your old zoom function", so the Text size setting went).
// Pinch-zoom itself is off: zooming redrew every glow, blur and animation bigger until an iPhone ran out of memory and
// the browser killed the page ("Can't open this page"). Two fingers down now show a round
// lens centred between them, everything under it 3× bigger; spreading the fingers makes the lens bigger (more of the
// page magnified, still 3×), pinching in makes it smaller; lifting a finger closes it (Jason, 2026-12-15: "The circle
// should zoom x3 the size. Zooming more should increase the area it zooms instead. also the zoom area should aim to be
// between the fingers"). Nothing is photographed: the lens holds a copy of only the small part of the page
// under the fingers (one card, one line), inside bare copies of the boxes around it so it keeps every style. That copy is tiny, so it
// can't run the phone out of memory the way a whole-page zoom did.
const LENS = 190;            // the lens's size when two fingers go down, px
const LENS_MIN = 110;        // smallest, pinched in
const K = 3;                 // how much bigger everything in the lens is
const MAX_NODES = 600;       // the copy never holds more than this many elements

let lens = null, clone = null, source = null, size = LENS, builtAt = 0;
// Others can draw into the lens (a hallucination hides something only the lens shows): each hook is called with
// { lens, x, y, size, k } whenever the lens shows or moves, and with null when it closes.
export const lensHooks = new Set();
const tellHooks = (v) => { for (const f of lensHooks) { try { f(v); } catch { /* a hook never breaks the lens */ } } };
const BARE = { position: "static", display: "block", transform: "none", margin: "0", padding: "0", border: "0", width: "auto",
  height: "auto", "min-height": "0", "max-height": "none", overflow: "visible", background: "none", "box-shadow": "none",
  animation: "none", transition: "none", filter: "none", opacity: "1", "pointer-events": "none" };

const CSS = `
.mag-lens { position: fixed; border-radius: 50%; overflow: hidden; pointer-events: none;
  z-index: 2147483600; background: #070d0a; box-shadow: 0 0 0 2px rgba(143, 227, 176, .85), 0 0 0 5px rgba(0, 0, 0, .55), 0 10px 30px rgba(0, 0, 0, .6);
  margin: 0; padding: 0; transform: none; }
/* Nothing in the lens moves or fades (Jason, 2026-12-15: "The map keeps trying to animate during the zoom", "the zoom
   flickers": every refresh of the copy replayed its fade-ins). */
/* Frozen where each animation ends, not switched off: some things (cards that deal in) are hidden until theirs plays. */
.mag-lens *, .mag-lens *::before, .mag-lens *::after { animation-delay: -600s !important; animation-play-state: paused !important; transition: none !important; }
.mag-lens .mag-copy { position: absolute; left: 0; top: 0; margin: 0 !important; transform-origin: 0 0; pointer-events: none; animation: none !important; }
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
  // A drawing (the combat map, the rings) is copied whole: a piece of one loses its scale and shows nothing.
  for (let svg = el.closest?.("svg"); svg; svg = svg.parentElement?.closest("svg")) el = svg;
  // So is a table: one row on its own loses its columns (Jason, 2026-12-15: the death saves and odds tables).
  const table = el.closest?.("table");
  if (table) el = table;
  const need = (size / K) ** 2;
  let best = el;
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const r = e.getBoundingClientRect();
    if (e.getElementsByTagName("*").length > MAX_NODES || r.width * r.height > innerWidth * innerHeight * 0.6) break;
    best = e;
    if (r.width * r.height >= need * 1.5) break;
  }
  return best;
}

let mirrors = [], mirrorLoop = 0;
function copyCanvases() {
  for (const [a, b] of mirrors) { try { b.clearRect(0, 0, b.canvas.width, b.canvas.height); b.drawImage(a, 0, 0); } catch { /* skip */ } }
}
function mirrorTick() {
  mirrorLoop = 0;
  if (!lens || !mirrors.length) return;
  copyCanvases();
  mirrorLoop = requestAnimationFrame(mirrorTick);
}
// While something is climbing out of the lens (ui/spiderhead.js) it stays put and won't close, fingers or not.
let held = false;
export function holdLens(on) { if (held === on) return; held = on; if (!on && !pinching) close(); }
function close() {
  if (held) return;
  mirrors = [];
  lens?.remove();
  if (lens) tellHooks(null);
  lens = clone = source = null;
}

// Show (or move) the lens centred on (x, y), `across` px wide.
export function magnifyAt(x, y, across = size) {
  if (held) return;
  size = Math.round(Math.min(Math.min(innerWidth, innerHeight) - 8, Math.max(LENS_MIN, across)));
  const el = pickSource(x, y);
  if (!el) return close();
  addStyles();
  const live = el.matches?.("svg.map");
  if (el !== source || (live && performance.now() - builtAt > 250)) {
    const old = lens;
    source = el;
    builtAt = performance.now();
    lens = document.createElement("div");
    lens.className = "mag-lens";
    lens.setAttribute("aria-hidden", "true");
    clone = el.cloneNode(true);
    clone.classList.add("mag-copy");
    clone.removeAttribute("id");
    for (const c of clone.querySelectorAll("[id]")) c.removeAttribute("id");
    if (el.tagName === "svg") clone.setAttribute("width", el.getBoundingClientRect().width), clone.setAttribute("height", el.getBoundingClientRect().height);
    // Pictures drawn on canvases don't copy by themselves. 3D ones (the spinning dice) wipe themselves after every frame,
    // so they are copied again each frame, just after they are drawn (Jason, 2026-12-15: unlock cards glitched in the lens).
    const all = (n) => (n.tagName === "CANVAS" ? [n] : [...n.querySelectorAll("canvas")]);
    const from = all(el), to = all(clone);
    mirrors = to.map((cv, i) => [from[i], cv.getContext("2d")]).filter(([a, b]) => a && b);
    copyCanvases();
    if (mirrors.length && !mirrorLoop) mirrorLoop = requestAnimationFrame(mirrorTick);
    // The copy sits inside bare copies of the boxes around the original (same names, none of their size, position or
    // background), so every style that depends on where it is still applies. The lens itself goes on top of the page.
    let inner = clone;
    for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const w = a.cloneNode(false); // keeps its id: styles hang on some (#sheetBody); the original comes first, so lookups still find it
      for (const [p, v] of Object.entries(BARE)) w.style.setProperty(p, v, "important");
      w.append(inner);
      inner = w;
    }
    lens.append(inner);
    // The new lens goes in before the old one leaves, so it never blinks.
    document.body.append(lens);
    old?.remove();
  }
  const r = el.getBoundingClientRect();
  Object.assign(clone.style, { width: `${r.width}px`, height: `${r.height}px`, transform: `scale(${K})` });
  Object.assign(lens.style, { width: `${size}px`, height: `${size}px` });
  // Centred between the fingers.
  const lx = x - size / 2, ly = y - size / 2;
  lens.style.left = `${lx}px`;
  lens.style.top = `${ly}px`;
  // The spot under the fingers in the middle of the lens.
  clone.style.left = `${size / 2 - (x - r.left) * K}px`;
  clone.style.top = `${size / 2 - (y - r.top) * K}px`;
  tellHooks({ lens, x, y, size, k: K });
}
export const magnifierShowing = () => Boolean(lens);
export const closeMagnifier = close;

// Two fingers: open and follow; spread for a bigger lens.
let startDist = 0, pinching = false;
const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
let quietUntil = 0;
// Screens that use two fingers themselves: the whiteboard's own pinch, the games with a thumb on each side, the jelly
// screen and the wheel. No lens there, and they hear every finger (2026-12-23: the whiteboard couldn't be zoomed, and
// after a try nobody could draw).
const TWO_FINGERS = ".jelly-layer, .misfortune-layer, .wb-view, .en-layer, .h9-maze, .claw-layer";
// Fingers the page has seen go down and not lift yet: id -> where.
const down = new Map();
const lifted = (e) => {
  if (e.touches.length < 2 && quietUntil === Infinity) { pinching = false; close(); quietUntil = performance.now() + 450; }
};
document.addEventListener("touchstart", (e) => {
  // Both fingers lifted without the page hearing it: this tap counts.
  if (e.touches.length < 2 && quietUntil === Infinity) { pinching = false; close(); quietUntil = 0; }
  if (e.touches.length < 2 || e.target.closest?.(TWO_FINGERS)) return;
  if (e.cancelable) e.preventDefault(); // no zoom, no tap from these fingers
  quietUntil = Infinity;
  // They may already have started a drag (the map, the icon strip): call it off, by its own finger's number.
  for (const [pointerId, d] of down) {
    try { d.target.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerType: "touch", isPrimary: d.isPrimary, pointerId, clientX: d.x, clientY: d.y })); } catch { /* old browser */ }
  }
  down.clear();
  // A redraw can take away what's under a finger: its lift is then heard only there, not by the page.
  for (const t of e.touches) for (const type of ["touchend", "touchcancel"]) t.target?.addEventListener?.(type, lifted, { passive: true });
  if (e.touches.length !== 2) return;
  startDist = dist(e.touches); pinching = true;
  const m = mid(e.touches);
  magnifyAt(m.x, m.y, LENS);
}, { passive: false, capture: true });
document.addEventListener("touchmove", (e) => {
  if (e.touches.length !== 2 || !pinching) return;
  const m = mid(e.touches);
  magnifyAt(m.x, m.y, LENS * (dist(e.touches) / startDist));
}, { passive: true });
for (const type of ["touchend", "touchcancel"]) document.addEventListener(type, lifted, { passive: true });
for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) window.addEventListener(type, (e) => {
  if (e.pointerType !== "touch") return;
  if (type === "pointerdown") down.set(e.pointerId, { target: e.target, x: e.clientX, y: e.clientY, isPrimary: e.isPrimary });
  else if (type === "pointermove") { const d = down.get(e.pointerId); if (d) { d.x = e.clientX; d.y = e.clientY; } }
  else down.delete(e.pointerId);
}, { capture: true, passive: true });
// While two fingers are down, and just after, the page doesn't see them as taps or drags.
const quiet = () => performance.now() < quietUntil;
for (const type of ["pointerdown", "pointermove", "pointerup", "click"]) {
  window.addEventListener(type, (e) => {
    if (!quiet() || (e.pointerType && e.pointerType !== "touch")) return;
    e.stopPropagation();
    if (type === "click") e.preventDefault();
  }, { capture: true });
}
addEventListener("scroll", close, { passive: true, capture: true });

// Block pinch-zoom. iPhones ignore the page's "no zoom" setting, so the pinch itself is stopped: Safari's gesture
// events, and any move with two fingers down (the lens above still gets them).
const stop = (e) => e.preventDefault();
for (const type of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(type, stop, { passive: false });
// Fingers that start very close together can count as one finger at first, so a move that scales the page is stopped
// too (iPhones report the pinch's scale on every touch move).
document.addEventListener("touchmove", (e) => {
  if ((e.touches && e.touches.length > 1) || (typeof e.scale === "number" && Math.abs(e.scale - 1) > 0.001)) e.preventDefault();
}, { passive: false });
// Last line of defence: if the page gets zoomed anyway, snap it straight back to normal size before it can use up the
// phone's memory (rewriting the page's viewport tag makes the phone reset the zoom).
const viewportTag = document.querySelector('meta[name="viewport"]');
const unzoom = () => {
  if (!viewportTag || !window.visualViewport || visualViewport.scale <= 1.01) return;
  const tag = viewportTag.getAttribute("content");
  viewportTag.setAttribute("content", "width=device-width, initial-scale=1.0001, maximum-scale=1.0001, user-scalable=no, viewport-fit=cover");
  requestAnimationFrame(() => viewportTag.setAttribute("content", tag));
};
window.visualViewport?.addEventListener("resize", unzoom);
window.visualViewport?.addEventListener("scroll", unzoom);
