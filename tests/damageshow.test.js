import test from "node:test";
import assert from "node:assert/strict";
import { damagePlan, damageFontSize, damageTier, quakeSize } from "../public/js/ui/damageshow.js";
import { computeDamage, damageMultipliers } from "../public/js/engine/rules.js";

test("multipliers slam smallest first; the last shows the applied damage", () => {
  const damage = computeDamage({ raw: 7, strRating: 2, critical: true, targetPhase: "recovery" });
  const mults = damageMultipliers(damage, "recovery");
  assert.deepEqual(mults.map((m) => `${m.key}${m.value}`), ["str1.2", "phase2", "crit2"]);
  assert.equal(mults[1].label, "Recovery");
  const plan = damagePlan({ amount: damage.applied, raw: 7, multipliers: mults, before: { stability: 3, core: 10 }, after: { stability: 0, core: 9 } });
  assert.deepEqual(plan.steps.map((s) => s.shown), [8, 16, damage.applied]);
  for (let i = 1; i < plan.steps.length; i += 1) assert.ok(plan.steps[i].at > plan.steps[i - 1].at);
  assert.ok(plan.steps[0].at > plan.countMs, "a short pause after the dice total");
  assert.ok(plan.marksAt > plan.steps[2].at, "damage is applied after the last slam");
});

test("×1 multipliers are skipped and a plain hit has no slams", () => {
  const damage = computeDamage({ raw: 9, strRating: 1, critical: false, targetPhase: "decision" });
  assert.deepEqual(damageMultipliers(damage, "decision"), []);
  const plain = damagePlan({ amount: 9, raw: 9, multipliers: [], before: { stability: 3, core: 10 }, after: { stability: 0, core: 10 } });
  const old = damagePlan({ amount: 9, before: { stability: 3, core: 10 }, after: { stability: 0, core: 10 } });
  assert.equal(plain.steps.length, 0);
  assert.equal(plain.marksAt, old.marksAt);
});

test("tiers and earthquakes escalate; past a million is its own tier", () => {
  // 1-20 is the calm early-game tier (Jason): almost boring, warming up toward 20.
  assert.deepEqual([5, 20, 21, 500, 5000, 500000, 5000000].map(damageTier), ["calm", "calm", "small", "big", "huge", "mythic", "cosmic"]);
  assert.equal(quakeSize(1), 0, "a 1-damage hit doesn't shake the screen");
  assert.ok(quakeSize(20) <= 2, "even 20 is only a nudge");
  const q = [5, 20, 50, 500, 5000, 500000, 5000000].map(quakeSize);
  for (let i = 1; i < q.length; i += 1) assert.ok(q[i] > q[i - 1], q.join(", "));
});

test("marks break Stability first (from the end), then Core", () => {
  const plan = damagePlan({ amount: 12, before: { stability: 3, core: 10 }, after: { stability: 0, core: 8 } });
  assert.deepEqual(plan.marks.map((m) => `${m.type}${m.index}`), ["S2", "S1", "S0", "C9", "C8"]);
  assert.equal(plan.down, false);
});

test("a knockout is flagged and the show runs longer", () => {
  const ko = damagePlan({ amount: 40, before: { stability: 0, core: 2 }, after: { stability: 0, core: 0 } });
  const hit = damagePlan({ amount: 40, before: { stability: 0, core: 3 }, after: { stability: 0, core: 1 } });
  assert.equal(ko.down, true);
  assert.ok(ko.end > hit.end);
});

test("all 20 marks break inside about a second", () => {
  const plan = damagePlan({ amount: 250000, before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  assert.equal(plan.marks.length, 20);
  assert.ok(plan.marksEnd - plan.marksAt <= 1400);
  assert.ok(plan.end < 5000, `show lasts ${plan.end} ms`);
});

test("bigger damage shows bigger; fits the screen up to 100,000, then spills past it", () => {
  const phone = 375;
  const sizes = [5, 60, 900, 25000, 480000].map((d) => damageFontSize(d, 1400));
  for (let i = 1; i < sizes.length; i += 1) assert.ok(sizes[i] > sizes[i - 1], sizes.join(", "));
  // "100,000" in a heavy font must still fit a phone.
  assert.ok(damageFontSize(100000, phone) * (6 * 0.68 + 0.36 + 0.15) <= phone * 0.9 + 0.01);
  // Insane numbers (Jason): too big for the screen, and growing from a million up.
  const huge = [1e6, 1e7, 1e9, 1e12, 1e15].map((d) => damageFontSize(d, phone));
  for (let i = 1; i < huge.length; i += 1) assert.ok(huge[i] >= huge[i - 1] * 0.97, huge.join(", "));
  assert.ok(damageFontSize(1e15, phone) * (3 * 0.68 + 0.36 + 0.3 + 11 * 0.82) > phone * 2.5);
  // 15 and under scale with their value (Jason): 1 is pathetically small.
  assert.equal(damageFontSize(1, phone), 12);
  assert.ok(damageFontSize(8, phone) > damageFontSize(1, phone) && damageFontSize(15, phone) > damageFontSize(8, phone));
  assert.ok(damageFontSize(16, 1400) >= damageFontSize(15, 1400), "no jump down at 16");
});

// Jason (2026-12-08): the quadrillion cap is gone. Damage stops only at the biggest number (about 1.8e308).
test("safety net: absurd damage stops at the biggest number and still reads", async () => {
  const { computeDamage, capDamage, MAX_DAMAGE } = await import("../public/js/engine/rules.js");
  const { fmtDamage, quakeSize, damagePlan, damageFontSize, damageTier, countBetween } = await import("../public/js/ui/damageshow.js");
  assert.equal(computeDamage({ raw: 1e307, strRating: 16, critical: true, targetPhase: "recovery" }).applied, MAX_DAMAGE);
  assert.equal(computeDamage({ raw: Infinity, strRating: 1, critical: false, targetPhase: "decision" }).applied, MAX_DAMAGE);
  assert.equal(capDamage(NaN), 0);
  assert.equal(fmtDamage(999_999_999_999), "999,999,999,999");
  assert.equal(fmtDamage(1.92e12), "1.92 TRILLION");
  assert.equal(fmtDamage(1e15), "1.00 QUADRILLION");
  assert.equal(fmtDamage(999e15), "999.00 QUADRILLION");
  // From a quintillion: Balatro-style "e", 2 decimals, rounded down.
  assert.equal(fmtDamage(1e18), "1.00e18");
  assert.equal(fmtDamage(6.6049e26), "6.60e26");
  assert.equal(fmtDamage(1.7e308), "1.70e308");
  assert.equal(fmtDamage(MAX_DAMAGE), "∞ INFINITE");
  assert.equal(fmtDamage(Infinity), "∞ INFINITE");
  assert.equal(fmtDamage(NaN), "0");
  assert.equal(MAX_DAMAGE, Number.MAX_VALUE);
  assert.equal(computeDamage({ raw: 1e20, strRating: 1, critical: false, targetPhase: "decision" }).applied, 1e20, "no quadrillion cap");
  assert.equal(JSON.parse(JSON.stringify({ d: computeDamage({ raw: Infinity, strRating: 1, critical: false, targetPhase: "decision" }).applied })).d, MAX_DAMAGE, "survives the room sync");
  // The "e" tier fits the screen again (the digits crunch down into it).
  assert.equal(damageTier(1e18), "beyond");
  assert.ok(damageFontSize(6.6e26, 375) * (5 * 0.68 + 0.36 + 0.82 + 0.15) <= 375 * 0.95);
  // Count-ups between huge numbers climb through every power of 10.
  assert.ok(Math.abs(Math.log10(countBetween(1e18, 1e26, 0.5)) - 22) < 1e-9);
  const big = damagePlan({ amount: Number.MAX_VALUE, raw: 1e300, multipliers: [{ value: 1e8 }], before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  assert.ok(Number.isFinite(big.end) && big.end < 16000, `show lasts ${big.end} ms`);
  // The earthquake and fury stop growing: same as 10 million, never past the screen margin.
  assert.equal(quakeSize(1e12), quakeSize(1e7));
  assert.ok(quakeSize(1e15) <= 64);
  const plan = damagePlan({ amount: 1e15, raw: 1e14, multipliers: [{ value: 10 }], before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  assert.ok(Number.isFinite(plan.end) && plan.end < 15000, `show lasts ${plan.end} ms`);
  // Over a million, HP marks rip away about three times faster.
  const slow = damagePlan({ amount: 900000, before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  const fast = damagePlan({ amount: 2e6, before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  assert.ok(fast.interval * 2.5 <= slow.interval, `${fast.interval} vs ${slow.interval}`);
});
test("about to act: the slice flashes faster and faster in the last 3 seconds", async () => {
  const { urgentFlash, URGENT_SECONDS } = await import("../public/js/ui/rings.js");
  assert.equal(URGENT_SECONDS, 3);
  assert.ok(Math.abs(urgentFlash(3)) < 1e-9, "starts dark, no jump");
  // Count flashes in each second: more in the last second than the first.
  const flashes = (from, to) => { let n = 0, prev = urgentFlash(from); for (let r = from; r > to; r -= 0.001) { const v = urgentFlash(r); if (prev < 0.5 && v >= 0.5) n += 1; prev = v; } return n; };
  const first = flashes(3, 2), last = flashes(1, 0);
  assert.ok(first >= 1 && first <= 2, `first second: ${first}`);
  assert.ok(last >= 6, `last second: ${last}`);
});
test("no flashing while the meter is 75% full or less, even for a very fast fighter", async () => {
  const { isUrgent } = await import("../public/js/ui/rings.js");
  assert.equal(isUrgent(2, 0.5), false, "fast fighter, half full: no flash");
  assert.equal(isUrgent(2, 0.75), false);
  assert.equal(isUrgent(2, 0.8), true);
  assert.equal(isUrgent(4, 0.9), false, "more than 3 s left: no flash");
});
test("choosing now: the slice breathes once every 1.4 s", async () => {
  const { activePulse, PULSE_SECONDS } = await import("../public/js/ui/rings.js");
  assert.equal(PULSE_SECONDS, 1.4);
  assert.ok(activePulse(0) < 1e-9);
  assert.ok(Math.abs(activePulse(700) - 1) < 1e-9, "brightest half-way");
  assert.ok(activePulse(1400) < 1e-9, "back to dim after one breath");
});
// Jason (2026-12-08): "when 'e' shows up the animation goes silent". The show now knows when the number catches fire
// and when each new exponent appears, so the sounds land on them.
test("e numbers: the ignition and a tick for each new exponent, in order", async () => {
  const { damagePlan } = await import("../public/js/ui/damageshow.js");
  const hp = { before: { stability: 4, core: 2 }, after: { stability: 0, core: 0 } };
  const quiet = damagePlan({ amount: 1e15, raw: 1e14, multipliers: [{ value: 10 }], ...hp });
  assert.equal(quiet.igniteAt, null);
  assert.equal(quiet.eTicks.length, 0);
  const into = damagePlan({ amount: 1.08e18, raw: 9e16, multipliers: [{ value: 2 }, { value: 2 }, { value: 3 }], ...hp });
  assert.ok(into.igniteAt >= into.steps[2].at && into.igniteAt <= into.steps[2].at + into.stepCountMs, "on the last slam");
  assert.deepEqual(into.eTicks.map((t) => t.e), [18]);
  const huge = damagePlan({ amount: 1e26, raw: 1e20, multipliers: [{ value: 1e3 }, { value: 1e3 }], ...hp });
  assert.deepEqual(huge.eTicks.map((t) => t.e).slice(0, 3), [18, 19, 20], "the dice total catches fire at the end of its count");
  for (let i = 1; i < huge.eTicks.length; i += 1) assert.ok(huge.eTicks[i].at - huge.eTicks[i - 1].at >= 28 && huge.eTicks[i].e > huge.eTicks[i - 1].e);
  assert.equal(huge.eTicks.at(-1).e, 26);
});
