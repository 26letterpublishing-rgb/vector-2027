// The icon strip (Jason, 2026-12-14; approved preview: icon-carousel-preview.html): character icons in one long
// row instead of a small grid. Swipe, flick, drag, wheel, arrows, arrow keys or tap; the icon in the ring (the
// player's Color ID) is the pick and walks in place. A flick keeps the finger's speed and slows to a stop on an
// icon, like a phone list. The strip moves only by this code (no browser snapping) so the glide can work.
import { spriteLabel } from "./sprites.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const frame = (s) => `<span class="istrip-sprite" style="background-image:url('assets/sprites/${encodeURIComponent(s)}-256x64.png')"></span>`;

// taken(sprite): the name of whoever already has it, or null (that icon is dimmed and says whose it is).
const countText = (i, n, who) => (who ? `${who} already has this one` : `${i + 1} of ${n}`);
export function iconStripHTML(sprites, selected, color, taken = () => null) {
  const i = Math.max(0, sprites.indexOf(selected));
  return `<div class="istrip" style="--c:${esc(color || "#4ade80")}">
    <div class="istrip-box">
      <div class="istrip-ring" aria-hidden="true"></div>
      <div class="istrip-row" role="listbox" aria-label="Icons" tabindex="0">${sprites.map((s, n) =>
        `<button type="button" class="istrip-pick${taken(s) ? " taken" : ""}" role="option" data-i="${n}" aria-label="${esc(spriteLabel(s))}" aria-selected="${n === i}">${frame(s)}</button>`).join("")}</div>
      <button class="istrip-arrow l" data-istrip="-1" type="button" aria-label="Previous icon">&#9664;</button>
      <button class="istrip-arrow r" data-istrip="1" type="button" aria-label="Next icon">&#9654;</button>
    </div>
    <div class="istrip-label" aria-live="polite"><b>${esc(spriteLabel(sprites[i]))}</b><small class="${taken(sprites[i]) ? "taken" : ""}">${esc(countText(i, sprites.length, taken(sprites[i])))}</small></div>
  </div>`;
}

// onPick(sprite): a new icon reached the ring. onTick(): a quiet sound as each icon passes the ring.
export function bindIconStrip(root, sprites, { selected, onPick, onTick, taken = () => null } = {}) {
  const box = root.querySelector(".istrip");
  if (!box) return;
  const strip = box.querySelector(".istrip-row");
  const picks = [...strip.children];
  const nameEl = box.querySelector(".istrip-label b"), countEl = box.querySelector(".istrip-label small");
  const prev = box.querySelector(".istrip-arrow.l"), next = box.querySelector(".istrip-arrow.r");
  let current = -1, quiet = true;

  // Size and fade each icon by how far it is from the middle.
  function layout() {
    const mid = strip.scrollLeft + strip.clientWidth / 2;
    let best = 0, bestD = Infinity;
    picks.forEach((p, i) => {
      const d = Math.abs(p.offsetLeft + p.offsetWidth / 2 - mid);
      const t = Math.min(1, d / 220);
      p.style.setProperty("--s", (1.75 - 1.05 * t).toFixed(3));
      p.style.setProperty("--o", (1 - 0.7 * t).toFixed(3));
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best !== current) choose(best);
  }
  function choose(i) {
    if (current >= 0) { picks[current].classList.remove("mid"); picks[current].setAttribute("aria-selected", "false"); }
    current = i;
    picks[i].classList.add("mid"); picks[i].setAttribute("aria-selected", "true");
    nameEl.textContent = spriteLabel(sprites[i]);
    const who = taken(sprites[i]);
    countEl.textContent = countText(i, sprites.length, who);
    countEl.classList.toggle("taken", Boolean(who));
    prev.disabled = i === 0;
    next.disabled = i === picks.length - 1;
    if (!quiet) { onTick?.(); onPick?.(sprites[i]); }
  }
  const xOf = (i) => picks[i].offsetLeft + picks[i].offsetWidth / 2 - strip.clientWidth / 2;
  const maxX = () => strip.scrollWidth - strip.clientWidth;
  const nearest = (x) => { let best = 0; picks.forEach((_, i) => { if (Math.abs(xOf(i) - x) < Math.abs(xOf(best) - x)) best = i; }); return best; };
  let anim = 0;
  const stop = () => { cancelAnimationFrame(anim); anim = 0; };
  // Glide to x, fast at first and slowing to a stop (an exponential ease, like phone lists).
  function glideTo(x, ms = 325) {
    stop();
    const from = strip.scrollLeft, to = Math.max(0, Math.min(maxX(), x)), t0 = performance.now();
    const step = (now) => {
      if (!strip.isConnected) return;
      const k = 1 - Math.exp(-(now - t0) / (ms / 3.5));
      if (k > 0.999 || Math.abs(to - from) < 0.5) { strip.scrollLeft = to; anim = 0; return; }
      strip.scrollLeft = from + (to - from) * k; anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  const goTo = (i, smooth = true) => {
    i = Math.max(0, Math.min(picks.length - 1, i));
    if (smooth) glideTo(xOf(i), 300); else { stop(); strip.scrollLeft = xOf(i); }
  };

  strip.addEventListener("scroll", () => requestAnimationFrame(layout), { passive: true });
  picks.forEach((p, i) => p.addEventListener("click", () => goTo(i)));
  prev.addEventListener("click", () => goTo(current - 1));
  next.addEventListener("click", () => goTo(current + 1));
  strip.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
  });

  // Swipe (finger) or drag (mouse): follows the finger; let go and it keeps the finger's speed, slows down,
  // and settles with the nearest icon in the ring. A faster flick travels further.
  let drag = null, justDragged = false;
  strip.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    stop();
    drag = { id: e.pointerId, x: e.clientX, left: strip.scrollLeft, moved: false, samples: [[performance.now(), e.clientX]] };
  });
  strip.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; strip.setPointerCapture(e.pointerId); strip.classList.add("grabbing"); }
    if (!drag.moved) return;
    // Past either end the strip only gives a little (rubber band).
    let x = drag.left - dx;
    if (x < 0) x /= 3; else if (x > maxX()) x = maxX() + (x - maxX()) / 3;
    strip.style.transform = x < 0 ? `translateX(${-x}px)` : x > maxX() ? `translateX(${maxX() - x}px)` : "";
    strip.scrollLeft = x;
    const now = performance.now();
    drag.samples.push([now, e.clientX]);
    while (drag.samples.length > 2 && now - drag.samples[0][0] > 100) drag.samples.shift();
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; strip.classList.remove("grabbing");
    strip.style.transform = "";
    if (!d.moved) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 0);
    // Finger speed over the last 100 ms (px per ms); 0 if the finger stopped before letting go.
    const [t0, x0] = d.samples[0], now = performance.now();
    const v = now - d.samples[d.samples.length - 1][0] > 80 ? 0 : (e.clientX - x0) / Math.max(16, now - t0);
    glideTo(xOf(nearest(strip.scrollLeft - v * 325)), Math.min(1600, 325 + Math.abs(v) * 260));
  }
  strip.addEventListener("pointerup", release);
  strip.addEventListener("pointercancel", release);
  strip.addEventListener("click", (e) => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  strip.addEventListener("dragstart", (e) => e.preventDefault());
  // Mouse wheel or trackpad: scroll sideways, then settle on the nearest icon.
  let wheelRest = 0;
  strip.addEventListener("wheel", (e) => {
    e.preventDefault(); stop();
    strip.scrollLeft += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    clearTimeout(wheelRest); wheelRest = setTimeout(() => goTo(nearest(strip.scrollLeft)), 140);
  }, { passive: false });

  // Start on the current pick, without a sound or a pick.
  const start = Math.max(0, sprites.indexOf(selected));
  goTo(start, false); layout();
  // If the strip had no width yet (still laying out), centre it once it does.
  requestAnimationFrame(() => { if (strip.isConnected && current !== start) { goTo(start, false); layout(); } quiet = false; });
}
