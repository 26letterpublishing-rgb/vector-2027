// Signal to Noise (Signal Hunter; Jason, 2026-12-24): engine/dealersignal.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dealerNoise, dealerSignals, wavePoints, SIGNAL_TO_NOISE } from "../public/js/engine/dealersignal.js";
import { BM_DEALERS, bmInsight, bmState, cheatChance, cleanBmRoom } from "../public/js/engine/blackmarket.js";

const named = (h) => BM_DEALERS.find((d) => d.honesty === h).name;
const hunter = () => { const c = { items: [], abilities: [{ id: SIGNAL_TO_NOISE }] }; bmState(c, cleanBmRoom(null)); return c; };

test("Signal to Noise: only its owner gets the signals, one per dealer online, and no numbers or honesty", () => {
  const room = cleanBmRoom(null), c = hunter();
  assert.equal(dealerSignals({ abilities: [] }, room), undefined);
  const s = dealerSignals(c, room);
  assert.deepEqual(Object.keys(s).sort(), [...room.online].sort());
  for (const v of Object.values(s)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 10);
});
test("Signal to Noise: Solid < Sketchy < Crooked; clean deals and Insight clear it; it changes no odds", () => {
  const c = hunter(), [a, b, d] = ["Solid", "Sketchy", "Crooked"].map((h) => dealerNoise(c, named(h)));
  assert.deepEqual([a, b, d], [1, 5, 9]);
  c.bm.trust[named("Crooked")] = 3;
  assert.equal(dealerNoise(c, named("Crooked")), 7);
  assert.equal(cheatChance(c, named("Sketchy")), 30);
  bmInsight(c, named("Sketchy"), "win");
  assert.equal(dealerNoise(c, named("Sketchy")), 3);
});
test("Signal to Noise: the wave is the same each time for a dealer, stays in its box, and gets rougher with static", () => {
  const rough = (n) => { const p = wavePoints("GR1N", n); let t = 0; for (let i = 2; i < p.length; i++) t += Math.abs(p[i][1] - 2 * p[i - 1][1] + p[i - 2][1]); return t; };
  assert.deepEqual(wavePoints("GR1N", 5), wavePoints("GR1N", 5));
  assert.ok(rough(0) < rough(1) && rough(1) < rough(5) && rough(5) < rough(9), [0, 1, 5, 9].map(rough).join());
  for (const [, y] of wavePoints("GR1N", 10)) assert.ok(y >= 2 && y <= 22);
});
