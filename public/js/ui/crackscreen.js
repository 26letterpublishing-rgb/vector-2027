// Ghost Eyes hallucination #49, the cracked screen (Jason, 2026-12-07: "after a player goes afk have it overlay
// their app. it fades after 20 seconds if something is clicked."). Jason's picture:
// assets/hallucinations/cracked-screen.png (see-through, the crack starts at the right edge).
// The cracks sit on top of Vector while the player is away; Vector still works underneath (taps go straight
// through). Their first tap starts a 20-second count, then the cracks fade away. Nothing real changes.
import { sound } from "./sound.js";

const SRC = "assets/hallucinations/cracked-screen.png";
export const CRACK_RULES = { fadeAfterMs: 20000, fadeMs: 2500 };

// Jason (2026-12-07): "prevent the crack from scrolling at all it ruins the illusion". It's pinned to the glass:
// - fixed to the screen, sized to the largest the screen gets (100lvh), so a phone's address bar showing or hiding
//   doesn't resize or shift it;
// - while it's up, the page doesn't bounce or pull past its ends (overscroll-behavior: none);
// - if the page is pinch-zoomed or the keyboard pushes it, it follows the visible screen (visualViewport).
const STYLE = `
.ge-crack{position:fixed;top:0;left:0;width:100vw;height:100vh;height:100lvh;z-index:2150;pointer-events:none;opacity:1;
  transform-origin:0 0;will-change:transform;contain:strict;transition:opacity var(--fade,2.5s) ease-in}
html.ge-crack-on,html.ge-crack-on body{overscroll-behavior:none}
.ge-crack img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:100% 24%;
  filter:drop-shadow(0 0 1px rgba(255,255,255,.75)) drop-shadow(0 0 3px rgba(200,230,255,.25))}
.ge-crack.gone{opacity:0}`;
let styled = false;

// The glass giving way*: a sharp crack, then a few small tinkling splinters.
function crackSound() {
  sound.unlock?.();
  const a = sound.ctx;
  if (!a || !sound.fx) return;
  const t = a.currentTime, out = a.createGain(); out.gain.value = 0.9; out.connect(sound.fx);
  const burst = (at, len, vol, hp) => {
    const n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = b; f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol;
    src.connect(f).connect(g).connect(out); src.start(t + at);
  };
  burst(0, 0.18, 0.9, 1200);
  burst(0.01, 0.08, 0.6, 300);
  for (let i = 0; i < 7; i++) {
    const at = 0.08 + Math.random() * 0.5, o = a.createOscillator(), g = a.createGain();
    o.type = "sine"; o.frequency.value = 3000 + Math.random() * 5000;
    g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.06, t + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.12);
    o.connect(g).connect(out); o.start(t + at); o.stop(t + at + 0.14);
  }
}

// Jason (2026-12-07): "it still scrolls slightly". A phone's browser slides the whole page and its address bar
// as you scroll, and anything pinned to the screen twitches with it. So while the cracks are up, the page itself
// doesn't scroll: it's held where it was (panels inside it still scroll, and everything can still be tapped),
// and it's put back exactly there when the cracks are gone.
export function lockPageScroll() {
  const html = document.documentElement, body = document.body, y = scrollY, x = scrollX;
  const before = { htmlOverflow: html.style.overflow, position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width };
  html.style.overflow = "hidden";
  Object.assign(body.style, { position: "fixed", top: `${-y}px`, left: `${-x}px`, right: "0", width: "100%" });
  return () => {
    html.style.overflow = before.htmlOverflow;
    Object.assign(body.style, { position: before.position, top: before.top, left: before.left, right: before.right, width: before.width });
    scrollTo(x, y);
  };
}

let showing = false;
export const crackShowing = () => showing;

// Puts the cracks over everything. Resolves once they have faded.
export async function showCrackedScreen({ fadeAfterMs = CRACK_RULES.fadeAfterMs, fadeMs = CRACK_RULES.fadeMs, silent = false } = {}) {
  if (showing) return false;
  showing = true;
  let layer = null, pin = null, unlock = null;
  try {
    if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
    const img = new Image(); img.src = SRC; img.alt = ""; await img.decode();
    layer = document.createElement("div"); layer.className = "ge-crack"; layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--fade", `${fadeMs / 1000}s`);
    layer.append(img);
    document.body.append(layer);
    document.documentElement.classList.add("ge-crack-on");
    unlock = lockPageScroll();
    const vv = window.visualViewport;
    // Only for pinch-zoom (following the address bar's slide made it twitch).
    pin = () => {
      if (!vv) return;
      layer.style.transform = vv.scale > 1.01 ? `translate(${vv.offsetLeft}px, ${vv.offsetTop}px) scale(${1 / vv.scale})` : "";
    };
    vv?.addEventListener("resize", pin); vv?.addEventListener("scroll", pin); pin();
    if (!silent) crackSound();
    // The first tap or key anywhere starts the count (the tap itself still goes to Vector).
    await new Promise((resolve) => {
      const start = () => { removeEventListener("pointerdown", start, true); removeEventListener("keydown", start, true); resolve(); };
      addEventListener("pointerdown", start, true);
      addEventListener("keydown", start, true);
    });
    await new Promise((r) => setTimeout(r, fadeAfterMs));
    layer.classList.add("gone");
    await new Promise((r) => setTimeout(r, fadeMs + 50));
    return true;
  } finally {
    if (pin) { window.visualViewport?.removeEventListener("resize", pin); window.visualViewport?.removeEventListener("scroll", pin); }
    document.documentElement.classList.remove("ge-crack-on");
    unlock?.();
    layer?.remove();
    showing = false;
  }
}
