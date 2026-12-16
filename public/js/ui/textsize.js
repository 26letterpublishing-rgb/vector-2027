// Pinch-zoom off, Text size on (Jason, 2026-12-15). Pinch-zooming on an iPhone redrew every glow, blur and animation
// at the bigger size until the page ran out of memory and the browser killed it ("Can't open this page"). Jason: "Turn
// it off, but we will need a way to enlarge text. Maybe a zoom function in the app?" So pinch-zoom is blocked, and a
// Text size setting (this device only) makes the whole page bigger the way a browser's own zoom does: everything is laid
// out again at the bigger size, so nothing is drawn bigger than the screen. It sets the page's phone scale (the viewport
// tag), so anything sized to the screen still fits. Phones and tablets only: a computer has its own zoom (Ctrl +).
const KEY = "vector.textSize";
export const TEXT_SIZES = [100, 115, 130, 150];

export function textSize() {
  try { const v = Number(localStorage.getItem(KEY)); return TEXT_SIZES.includes(v) ? v : 100; } catch { return 100; }
}
export const touchScreen = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
function apply(v) {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const k = touchScreen() ? v / 100 : 1;
  // The page is laid out narrower (the screen's width ÷ the size) and shown that much bigger, so it still fills the screen.
  const landscape = typeof matchMedia === "function" && matchMedia("(orientation: landscape)").matches;
  const across = landscape ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const width = k === 1 ? "device-width" : String(Math.round(across / k));
  meta.content = `width=${width}, initial-scale=${k}, minimum-scale=${k}, maximum-scale=${k}, user-scalable=no, viewport-fit=cover`;
}
// Turning the phone: lay it out again for the new width.
addEventListener("orientationchange", () => setTimeout(() => apply(textSize()), 250));
export function setTextSize(v) {
  if (!TEXT_SIZES.includes(v)) return;
  try { localStorage.setItem(KEY, String(v)); } catch { /* storage blocked */ }
  apply(v);
}

// The setting's row (Settings on the fight screen, the GM's Settings tab).
export function textSizeRowHTML() {
  if (!touchScreen()) return "";
  const now = textSize();
  return `<div class="setting"><div>Text size<small>Makes everything on this device bigger. Pinch-zoom is off.</small></div>
      <div class="seg" data-text-size>${TEXT_SIZES.map((v) => `<button type="button" data-v="${v}" class="${v === now ? "on" : ""}">${v}%</button>`).join("")}</div></div>`;
}
// One listener for every Text size row, wherever it is drawn.
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-text-size] button[data-v]");
  if (!b) return;
  setTextSize(Number(b.dataset.v));
  for (const seg of document.querySelectorAll("[data-text-size]")) for (const x of seg.querySelectorAll("button")) x.classList.toggle("on", x.dataset.v === b.dataset.v);
});

// Block pinch-zoom. iPhones ignore the page's "no zoom" setting, so the pinch itself is stopped: Safari's gesture
// events, and any move with two fingers down. Double-tap zoom is already off (touch-action: manipulation).
const stop = (e) => e.preventDefault();
for (const type of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(type, stop, { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });

apply(textSize());
