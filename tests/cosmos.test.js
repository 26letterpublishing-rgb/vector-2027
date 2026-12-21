// "You feel the cosmos!" (ui/cosmos.js): the screen fills up on Jason's timeline.
import test from "node:test";
import assert from "node:assert/strict";
import { popupsAt } from "../public/js/ui/cosmos.js";

test("popups: none for 10 s, 3 by 1:00, 8 by 2:00, half by 2:30, all by 2:50, never fewer than before", () => {
  for (const full of [30, 44, 120]) {
    assert.deepEqual([0, 10, 60, 120, 150, 170, 180].map((t) => popupsAt(t, full)).map((n, i) => (i === 4 ? n >= full / 2 && n < full * 0.6 : n)), [0, 0, 3, 8, true, full, full]);
    let last = 0;
    for (let t = 0; t <= 180; t += 0.1) { const n = popupsAt(t, full); assert.ok(n >= last && n <= full); last = n; }
  }
});
