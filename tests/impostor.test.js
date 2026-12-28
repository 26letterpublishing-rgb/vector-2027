// Hallucination #95, the whiteboard impostor (ui/impostor.js), with the clock sped up.
import test from "node:test";
import assert from "node:assert/strict";
import { impostor, written, nameToWrite, blend } from "../public/js/ui/impostor.js";

// A pretend board, and time that runs by itself: every timer moves the clock on.
function setup({ drawing = [], name = "Sam Reyes the Third" } = {}) {
  let now = 0; const real = { p: performance.now, s: globalThis.setTimeout };
  performance.now = () => now;
  globalThis.setTimeout = (fn, ms = 0) => setImmediate(() => { now += ms; fn(); });
  globalThis.requestAnimationFrame = (fn) => setImmediate(() => { now += 16; fn(); });
  const strokes = []; let wiped = false;
  const board = { ratio: 1.3, add: (color) => { const s = { color, pts: [] }; strokes.push(s); return s; }, strokes: () => strokes, wipe: () => { wiped = true; }, lastInput: () => 1e9 };
  const g = impostor({ board, name, theirs: "#ff0000", mine: "#00ff00", face: [[0.2, 0.3, false], [0.4, 0.5, true]] });
  drawing.forEach((pts) => g.drew({ pts }));
  return { g, strokes, wiped: () => wiped, now: () => now, undo: () => { performance.now = real.p; globalThis.setTimeout = real.s; delete globalThis.requestAnimationFrame; } };
}

test("it draws as them, tells on itself in both colors, gathers, and is over in about a minute", async () => {
  const s = setup();
  try {
    assert.equal(await s.g.how, "over");
    assert.ok(s.now() > 30000 && s.now() < 75000, String(s.now()));
    const kept = s.strokes.filter((x) => x.keep);
    assert.ok(s.strokes.some((x) => !x.keep && x.color === "#ff0000"));
    assert.equal(kept.length, written("this isn't sam", 0.5, 0.5, 0.9, 1.3).length + written("it's you", 0.5, 0.5, 0.9, 1.3).length);
    assert.ok(kept.every((x) => x.color === "#00ff00"));
    assert.ok(s.wiped()); assert.equal(s.g.dots(), null);
    for (const x of s.strokes) for (const p of x.pts) assert.ok(p.every((v) => v > -0.05 && v < 1.05));
  } finally { s.undo(); }
});

test("it copies the player's lines; the real player drawing ends the pretending at once", async () => {
  const wave = Array.from({ length: 12 }, (_, i) => [0.2 + i * 0.02, 0.8]);
  const a = setup({ drawing: [wave, wave, wave] });
  try { await a.g.how; assert.ok(a.strokes.filter((x) => x.pts.length === 12 && Math.abs(x.pts[0][0] - 0.222) < 0.01).length >= 2); } finally { a.undo(); }
  const b = setup(); b.g.hurry();
  try { await b.g.how; assert.ok(b.strokes.every((x) => x.keep)); assert.ok(b.now() < 30000); } finally { b.undo(); }
});

test("closing the picture stops it", async () => {
  const s = setup(); s.g.stop();
  try { assert.equal(await s.g.how, "gone"); assert.equal(s.g.dots(), null); } finally { s.undo(); }
});

test("names it can write", () => {
  assert.equal(nameToWrite("Sam"), "sam"); assert.equal(nameToWrite("Quinn (Newbie)"), "quinn"); assert.equal(nameToWrite("José"), "jose");
  assert.equal(nameToWrite("Dr. Alexandria Montgomery"), "alexandria"); assert.equal(nameToWrite("\u5f20\u4f1f"), "them"); assert.equal(nameToWrite(""), "them");
  assert.equal(blend("#ff0000", "#00ff00", 0), "#ff0000"); assert.equal(blend("#ff0000", "#00ff00", 1), "#00ff00");
});
