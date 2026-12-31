import test from "node:test";
import assert from "node:assert/strict";
import { DARK_EDGE, LIGHT_EDGE, edgeColor, edgeWidth } from "../public/js/ui/inkedge.js";

test("bright lines get a dark edge, very dark ones a light edge", () => {
  for (const c of ["#ffffff", "#ef4444", "#facc15", "#38bdf8", "#4ade80", "#a855f7", "#FFFFFF"]) assert.equal(edgeColor(c), DARK_EDGE, c);
  for (const c of ["#111111", "#000000", "#1e1b4b", "#3b0a0a"]) assert.equal(edgeColor(c), LIGHT_EDGE, c);
});
test("an odd color still gets an edge, and the edge is never thinner than a dot", () => {
  assert.equal(edgeColor("white"), DARK_EDGE);
  assert.equal(edgeColor(undefined), DARK_EDGE);
  assert.equal(edgeWidth(1), 1);
  assert.ok(edgeWidth(10) > 3 && edgeWidth(10) < 4);
});
test("line and edge are far apart for every color a player can pick", () => {
  const lum = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const h = (n) => n.toString(16).padStart(2, "0");
  let worst = 99, at = "";
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
    const c = `#${h(r)}${h(g)}${h(b)}`, x = lum(c), y = lum(edgeColor(c)), k = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    if (k < worst) { worst = k; at = c; }
  }
  assert.ok(worst > 1.8, `${at} ${worst.toFixed(2)}`);
});
