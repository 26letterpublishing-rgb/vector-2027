// Tapping a grayed-out action (Jason, 2026-12-28).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tapWhy, whyLook, WHY_MS } from "../public/js/ui/whynot.js";

test("the reason glows for 3 seconds, rainbow or white, and a redraw carries on", () => {
  assert.equal(WHY_MS, 3000);
  assert.equal(tapWhy("fire", { rng: () => 0.1, at: 1000 }).look, "rainbow");
  assert.equal(tapWhy("fire", { rng: () => 0.9, at: 1000 }).look, "flash");
  assert.deepEqual(whyLook("fire", 2200), { cls: "why why-flash", style: "--why:-1200ms" });
  assert.equal(whyLook("punch", 2200).cls, "");
  assert.equal(whyLook("fire", 4000).cls, "");
  assert.equal(tapWhy("fire", { rng: () => 0.9, noFlash: true }).look, "rainbow");
});
