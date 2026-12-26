// Explore Features is hidden (Jason, 2026-12-20): "It is not intended for players." Two ways open it on the title screen:
// tap the letters of the VECTOR title to spell C-O-V-E-R-T (the GM Handbook tells GMs this one), or type the Konami code
// on a keyboard (never mentioned anywhere players or GMs can read it). Doing either again hides it again*. The choice is
// kept in this browser*.
const KEY = "vector.exploreOpen";
const WORD = [..."COVERT"];
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
// A follower of the code: call it with each key; true when the last ones were the whole code.
export function codeWatcher() {
  let last = [];
  return (key) => { last = [...last, key.length === 1 ? key.toLowerCase() : key].slice(-KONAMI.length); const done = last.length === KONAMI.length && last.every((k, i) => k === KONAMI[i]); if (done) last = []; return done; };
}
// The pixel logo's columns: V E C T O R, 5/4/4/3/4/4 cells wide with a one-cell gap (ui/terminal.js LETTERS).
const PIXEL = [["V", 0, 5], ["E", 6, 4], ["C", 11, 4], ["T", 16, 3], ["O", 20, 4], ["R", 25, 4]];
const PIXEL_COLS = 29;

export function exploreOpen() { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } }
function setOpen(on) { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* storage blocked */ } }

// Which letter of the title a tap landed on (nearest letter across), or "".
export function letterAt(logo, clientX) {
  if (!logo) return "";
  const groups = logo.matches("svg") ? [...logo.querySelectorAll("[data-l]")] : [];
  let centers;
  if (groups.length === 6) centers = groups.map((g, i) => { const r = g.getBoundingClientRect(); return ["VECTOR"[i], r.left + r.width / 2]; });
  else { const r = logo.getBoundingClientRect(); centers = PIXEL.map(([L, x, w]) => [L, r.left + ((x + w / 2) / PIXEL_COLS) * r.width]); }
  let best = "", d = Infinity;
  for (const [L, cx] of centers) if (Math.abs(clientX - cx) < d) { d = Math.abs(clientX - cx); best = L; }
  return best;
}

// isTitle(): the title screen is showing. onChange(open): Explore Features was shown or hidden.
export function watchSecretExplore({ isTitle, onChange }) {
  let spelled = 0, lastTap = 0;
  const typed = codeWatcher();
  const flip = () => { const open = !exploreOpen(); setOpen(open); spelled = 0; onChange(open); };
  document.addEventListener("pointerdown", (e) => {
    if (!isTitle()) return;
    const logo = e.target.closest?.(".term-logo");
    if (!logo) return;
    const now = performance.now();
    if (now - lastTap > 4000) spelled = 0; // a slow speller starts again*
    lastTap = now;
    const L = letterAt(logo, e.clientX);
    spelled = L === WORD[spelled] ? spelled + 1 : L === WORD[0] ? 1 : 0;
    if (spelled === WORD.length) flip();
  });
  document.addEventListener("keydown", (e) => {
    if (!isTitle() || e.target.matches?.("input, textarea")) return;
    if (typed(e.key)) flip();
  });
}
