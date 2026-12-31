// The thin edge on whiteboard lines (Jason, 2026-12-30): white on a white map, or red in a red room, still shows. Every line keeps
// its exact color and gets a dark edge; a very dark one gets a light edge. Used by ui/whiteboard.js and hallucination #95's dots.
export const DARK_EDGE = "#0b0f0d", LIGHT_EDGE = "#f4f4f4";
const known = new Map();
export function edgeColor(color) {
  if (!known.has(color)) {
    const n = /^#[0-9a-f]{6}$/i.test(color) ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : [255, 255, 255];
    if (known.size > 200) known.clear();
    known.set(color, n[0] * 0.299 + n[1] * 0.587 + n[2] * 0.114 < 70 ? LIGHT_EDGE : DARK_EDGE);
  }
  return known.get(color);
}
// How far the edge sticks out on each side, for a pen this wide.
export const edgeWidth = (pen) => Math.max(1, pen * 0.35);
