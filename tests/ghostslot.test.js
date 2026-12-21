// One hallucination at a time (Jason, 2026-12-21), waits included; only black and white may overlap (ui/ghostslot.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hold, slotTaken, setProbe, HOLD_MAX_MS } from "../public/js/ui/ghostslot.js";

const tick = () => new Promise((r) => setTimeout(r, 0));
test("a hold takes the slot until it's over, even when it fails", async () => {
  let end, fail;
  hold(new Promise((r) => { end = r; })); assert.equal(slotTaken(), true);
  end(); await tick(); assert.equal(slotTaken(), false);
  hold(new Promise((_, r) => { fail = r; })); assert.equal(slotTaken(), true);
  fail(new Error("x")); await tick(); assert.equal(slotTaken(), false);
});
test("paused gives the slot up; its own hold doesn't count against it; a stuck one lets go", async () => {
  let fight = false, end, now = 0;
  const h = hold(new Promise((r) => { end = r; }), { paused: () => fight, now: () => now });
  assert.equal(slotTaken(), true); assert.equal(slotTaken(h), false);
  fight = true; assert.equal(slotTaken(), false);
  fight = false; now = HOLD_MAX_MS + 1; assert.equal(slotTaken(), false);
  end(); await tick();
});
test("the probe counts too", () => { setProbe(() => true); assert.equal(slotTaken(), true); setProbe(() => false); assert.equal(slotTaken(), false); });
test("only black and white is free to overlap", () => {
  const s = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  assert.equal(s.split("freeTimers.add(").length, 2);
  assert.match(s.split("\n").find((l) => l.includes("freeTimers.add(")), /\{ n: 9,/);
  assert.doesNotMatch(s.match(/const ON_SCREEN = .*/)[0], /ge-gray/);
});
