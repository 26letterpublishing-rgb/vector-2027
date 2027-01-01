import test from "node:test";
import assert from "node:assert/strict";
import { goodToss, HALF } from "../public/js/engine/coinphysics.js";
import { coinSound, RATE } from "../public/js/ui/coinsound.js";

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
// Coin Flip's tossed coin (Jason, 2026-12-31): a real path that ends flat, in the middle, the picture the right way up.
test("every toss goes up, comes down, and ends lying flat in the middle of the table", () => {
  let ups = 0;
  for (let n = 1; n <= 60; n += 1) {
    const spin = n % 3 === 0, t = goodToss(seeded(n * 7919), spin), f = t.frames, o = f.length - 7;
    assert.ok(f.every(Number.isFinite));
    assert.ok(t.top > 6 && t.firstHit > 1 && t.time < 7.01, `${n}: ${t.time}`);
    if (spin) assert.ok(t.edge > 0.6); // spins on its edge
    const [x, y, z, a, b, c, d] = f.slice(o);
    assert.ok(Math.hypot(x, z) < 0.05 && Math.abs(y - HALF) < 0.03);
    assert.ok(Math.abs(1 - 2 * (a * a + c * c)) > 0.999);
    assert.ok(2 * (a * c + d * b) * 0 + (1 - 2 * (a * a + b * b)) > 0.9, "the picture's top points away from you");
    for (let i = 0; i < f.length; i += 7) { const ny = Math.abs(1 - 2 * (f[i + 3] ** 2 + f[i + 5] ** 2)); assert.ok(f[i + 1] - Math.sqrt(1 - Math.min(1, ny * ny)) - HALF * ny > -0.12); } // never through the glass
    if (t.up > 0) ups += 1;
  }
  assert.ok(ups > 15 && ups < 45);
});
test("its sound is as long as the toss, and never too loud", () => {
  const t = goodToss(seeded(5), true);
  for (const gold of [false, true]) {
    const s = coinSound(t, { gold, random: seeded(9) });
    assert.equal(s.length, Math.ceil((t.time + 1.1) * RATE));
    assert.ok(s.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.9));
    assert.ok(s.subarray(0, 0.9 * RATE).some((v) => Math.abs(v) > 0.1)); // you hear it in the air
  }
});
