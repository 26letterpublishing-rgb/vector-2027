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

test("every tab of the sheet has plenty of its own, a few early and all by 2:30", async () => {
  const { tabPieces, extraPiece } = await import("../public/js/ui/cosmos-tabs.js");
  const { piecesAt } = await import("../public/js/ui/cosmos.js");
  for (const tab of ["attributes", "vitals", "actions", "network", "equipment"]) {
    const n = tabPieces(tab).length;
    assert.ok(n >= 11, tab);
    assert.deepEqual([0, 9.9, 60, 120, 150].map((t) => piecesAt(t, n)), [0, 0, 5, 10, n]);
    for (const p of tabPieces(tab)) assert.ok(p.html && !/undefined|NaN/.test(p.html), p.html);
  }
  for (let i = 0; i < 200; i++) assert.ok(!/undefined|NaN/.test(extraPiece().html));
});
