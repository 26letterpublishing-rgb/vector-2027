// A name inside a small round fight button: a long word gets a slightly smaller size instead of splitting in two
// (Jason, 2026-12-30: no words broken across lines). Returns a style, or "" when the usual size already fits.
const SIZE = 10.5, ROOM = 45, WIDE = 53; // px: the usual size, the room for a word at that size, and the most a word may take
let ctx = null;
export function fitName(name, measure = null) {
  if (!measure) {
    ctx ||= document.createElement("canvas").getContext("2d");
    ctx.font = `800 ${SIZE}px ${getComputedStyle(document.body).fontFamily}`;
    measure = (w) => ctx.measureText(w).width;
  }
  const widest = Math.max(0, ...String(name ?? "").split(/\s+/).map(measure));
  return widest <= ROOM ? "" : `max-width:${WIDE + 1}px;font-size:${(Math.min(1, WIDE / widest) * SIZE).toFixed(1)}px`;
}
