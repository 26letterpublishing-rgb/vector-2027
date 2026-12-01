import test from "node:test";
import assert from "node:assert/strict";
import { defaultDifficulty } from "../public/js/engine/story.js";
import { startingRatings } from "../public/js/engine/creation.js";
import { SKILLS, ATTRIBUTES } from "../public/js/engine/config.js";

test("default Difficulty: 3 in session 1, 4 after Milestone 2, 13 at Milestone 42", () => {
  assert.equal(defaultDifficulty(0), 3);
  assert.equal(defaultDifficulty(2), 4);
  assert.equal(defaultDifficulty(42), 13);
  assert.equal(defaultDifficulty(43), 14);
  assert.equal(defaultDifficulty(-5), 3);
});

test("Milestone 42 is when XP-only maxes every Attribute", () => {
  const step = (r) => (r < 4 ? 4 : r < 8 ? 6 : r < 12 ? 8 : 10);
  const toMax = (r) => { let c = 0; for (let k = r; k < 16; k++) c += step(k); return c; };
  const all = Object.values(SKILLS).flat();
  let most = 0;
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) for (let c = b + 1; c < all.length; c++) for (let d = c + 1; d < all.length; d++) {
    const { ratings } = startingRatings([all[a], all[b], all[c], all[d]]);
    most = Math.max(most, ATTRIBUTES.reduce((t, A) => t + (ratings[A] ? toMax(ratings[A]) : 1 + toMax(1)), 0));
  }
  const xp = (m) => (m * (m + 1)) / 2;
  assert.ok(xp(42) >= most && xp(41) < most);
});
