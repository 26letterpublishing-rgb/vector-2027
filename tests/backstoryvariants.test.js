import test from "node:test";
import assert from "node:assert/strict";
import { varyStory } from "../public/js/engine/backstory.js";

test("backstory variants: same seed same words, different seeds differ", () => {
  const t = "Not often, and never about money. You did the maths. That's what friends do.";
  assert.equal(varyStory(t, 42), varyStory(t, 42));
  const seen = new Set(Array.from({ length: 20 }, (_, s) => varyStory(t, s)));
  assert.ok(seen.size > 5);
});
