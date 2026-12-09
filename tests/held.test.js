// Held changes (Jason, 2026-12-08): a change the phone held is applied once on the GM's computer, however often it arrives.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } });
const { firstArrival, cleanHeldId, newHeldId } = await import("../public/js/net/held.js");

test("a held change is applied the first time only", () => {
  const id = newHeldId();
  assert.equal(firstArrival("ABCD", id), true);
  assert.equal(firstArrival("ABCD", id), false);
  assert.equal(firstArrival("WXYZ", id), true, "each room keeps its own list");
});

test("held ids are cleaned and the list stays short", () => {
  assert.equal(cleanHeldId("h-1<script>"), "h-1script");
  for (let i = 0; i < 400; i++) firstArrival("LONG", `h-${i}`);
  assert.ok(JSON.parse(store.get("vector.heldSeen.LONG")).length <= 300);
});
