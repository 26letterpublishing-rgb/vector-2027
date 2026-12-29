// Tapping a grayed-out action (Jason, 2026-12-28): "If you click the grayed out button, have the text that explains why you
// can't press it (in the box) glow rainbow or flash white (randomly) for 3 seconds."
// The action box redraws itself while that runs, so what is glowing is kept here and each redraw picks it up where it was.
export const WHY_MS = 3000;
let now = null; // { key, look, at }

// noFlash: the No Flashing Effects setting always gets the rainbow.
export function tapWhy(key, { noFlash = false, rng = Math.random, at = Date.now() } = {}) {
  now = { key, look: noFlash || rng() < 0.5 ? "rainbow" : "flash", at };
  return now;
}
// The class and style a grayed-out button is drawn with.
export function whyLook(key, at = Date.now()) {
  const gone = now ? at - now.at : WHY_MS;
  return now?.key === key && gone >= 0 && gone < WHY_MS ? { cls: `why why-${now.look}`, style: `--why:-${gone}ms` } : { cls: "", style: "" };
}
// A tap: the glow starts on this button, and any other one stops.
export function glowWhy(btn, opts) {
  const box = btn.closest(".action-row") || btn.parentElement;
  box.querySelectorAll(".why").forEach((b) => b.classList.remove("why", "why-rainbow", "why-flash"));
  void btn.offsetWidth; // (so a second tap starts over)
  const mine = tapWhy(btn.dataset.why, opts);
  btn.style.setProperty("--why", "0ms");
  btn.classList.add("why", `why-${mine.look}`);
  setTimeout(() => { if (now === mine) { now = null; document.querySelectorAll(".act-btn.why").forEach((b) => b.classList.remove("why", "why-rainbow", "why-flash")); } }, WHY_MS);
}
