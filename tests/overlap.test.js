// Hallucination #96: the overlapping screens (ui/overlap.js) and the sound of the code (ui/codesound.js).
import test from "node:test";
import assert from "node:assert/strict";
const { overlapGlitch, pageCode, CODE_MS, LETTERS_MS, UP_MS, SWAPS, DOWN_MS } = await import("../public/js/ui/overlap.js");
const { codeSound } = await import("../public/js/ui/codesound.js");

const pen = () => ({ clearRect() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} });

test("a big piece of the old screen always stays; the fifth change is the last", () => {
  const drawn = [], g = overlapGlitch({ size: { w: 390, h: 720 }, paint: (_, from, x, y, w, h) => drawn.push({ from, h }) });
  const screens = ["map", "stats", "vitals", "actions", "network", "map"];
  for (let i = 1; i <= 5; i += 1) {
    drawn.length = 0;
    assert.equal(g.changed({ was: screens[i - 1], now: screens[i] }), i === 5);
    g.draw(pen(), 0);
    assert.ok(drawn.some((p) => p.from === screens[i - 1] && p.h > 720 * 0.25), `change ${i}`);
  }
  g.drop(); assert.equal(g.count(), 0);
});

test("scrolling moves only some of the pieces", () => {
  const at = new Map(); let pass = 0, still = 0, moved = 0;
  const g = overlapGlitch({ size: { w: 390, h: 5000 }, paint: (c, from, sx, sy, w, h, dx, dy) => { const k = [from, sx, sy, w, h].join(); if (!pass) at.set(k, dy); else if (at.has(k)) { if (Math.abs(at.get(k) - dy) < 0.01) still += 1; else moved += 1; } } });
  g.changed({ was: "a", now: "b" }); g.draw(pen(), 0); pass = 1; g.draw(pen(), 60);
  assert.ok(still > 0 && moved > 0, `${still} ${moved}`);
});

test("the code names nothing the player may not know about", () => {
  const text = pageCode(null);
  assert.ok(text.startsWith("<!doctype html>") && text.length > 9000);
  assert.doesNotMatch(text.slice(0, 1700), /market|ghost|halluc|moon|konami|secret|graveyard|escape/i);
});

test("the sound is as long as its picture, never too loud, and ends quietly", () => {
  const rate = 8000, [l, r] = codeSound(rate, pageCode(null)), top = [l, r].reduce((m, side) => side.reduce((x, v) => Math.max(x, Math.abs(v)), m), 0);
  assert.ok(Math.abs(l.length / rate - (UP_MS + SWAPS.reduce((a, b) => a + b, 0) + DOWN_MS) / 1000 - 0.25) < 0.01);
  assert.ok(top <= 0.621 && top > 0.5, String(top));
  assert.ok(l.every(Number.isFinite) && r.every(Number.isFinite));
  const loud = (from, to) => { let q = 0; for (let i = Math.floor(from * rate); i < to * rate; i += 1) q += l[i] ** 2; return q / (to - from); };
  assert.ok(loud(2.4, 3.4) > 3 * loud(0, 0.8) && loud(2.4, 3.4) > 3 * loud(4.8, 5.6));
  assert.equal(CODE_MS + LETTERS_MS, 7500);
});
