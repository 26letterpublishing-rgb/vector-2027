// Signal to Noise (Signal Hunter; Jason, 2026-12-24): engine/dealersignal.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dealerNoise, dealerSignals, readingAt, voiceOf, waveAt, SIGNAL_TO_NOISE } from "../public/js/engine/dealersignal.js";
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
const band = (r) => (r <= 3 ? "clean" : r < 7.4 ? "risky" : "cheat");
const share = (name, noise) => { const n = { clean: 0, risky: 0, cheat: 0 }; for (let i = 0; i < 20000; i++) n[band(readingAt(name, noise, i * 0.05))]++; return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / 20000])); };
test("Signal to Noise: right most of the time, off by one step for a moment, never two", () => {
  for (const name of ["M0TH", "Kettle", "GR1N"]) {
    const a = share(name, 1), b = share(name, 5), c = share(name, 9);
    assert.ok(a.clean > 0.75 && a.risky > 0.05 && a.cheat === 0, JSON.stringify(a));
    assert.ok(b.risky > 0.75 && b.clean > 0.02 && b.cheat > 0.02, JSON.stringify(b));
    assert.ok(c.cheat > 0.75 && c.risky > 0.05 && c.clean === 0, JSON.stringify(c));
  }
});
test("Signal to Noise: the line stays in its box, changes shape over time, and gets rougher with static", () => {
  const rough = (n) => { let t = 0; for (let s = 0; s < 200; s++) { const p = waveAt("GR1N", n, s * 0.31); for (let i = 2; i < p.length; i++) t += Math.abs(p[i] - 2 * p[i - 1] + p[i - 2]); } return t / 200; };
  const r = [1, 5, 9].map(rough);
  assert.ok(r[0] * 1.8 < r[1] && r[1] * 1.4 < r[2], r.join());
  assert.deepEqual(waveAt("GR1N", 5, 12), waveAt("GR1N", 5, 12), "every listing of a dealer agrees");
  assert.notDeepEqual(waveAt("GR1N", 5, 12), waveAt("GR1N", 5, 12.1));
  for (let t = 0; t < 60; t += 0.37) for (const y of waveAt("GR1N", 10, t)) assert.ok(y >= -1 && y <= 1);
});
test("Signal to Noise: the sound follows the line: a clean one hums, static hisses and crackles", () => {
  const mean = (n) => { const m = { hum: 0, hiss: 0, crackle: 0, pitch: 0 }; for (let s = 0; s < 300; s++) { const v = voiceOf(waveAt("GR1N", n, s * 0.31)); for (const k in m) m[k] += v[k] / 300; } return m; };
  const [a, b, c] = [1, 5, 9].map(mean);
  assert.ok(a.hum > b.hum && b.hum > c.hum && a.hum > 0.35, JSON.stringify([a, b, c]));
  assert.ok(a.hiss * 1.8 < b.hiss && b.hiss * 1.3 < c.hiss && c.hiss > 0.35 && a.crackle < b.crackle && b.crackle < c.crackle, JSON.stringify([a, b, c]));
  const w = voiceOf(waveAt("GR1N", 9, 5, 90)), z = voiceOf(waveAt("GR1N", 9, 5, 125));
  assert.ok(Math.abs(w.hiss - z.hiss) < 0.15, "the screen's width doesn't matter");
});
