import test from "node:test";
import assert from "node:assert/strict";
import { sizeAt, sizeText, kingLines } from "../public/js/ui/rollup.js";

test("the ball grows from 3 mm to 9.4 km and never shrinks", () => {
  assert.equal(sizeText(sizeAt(0)), "3 mm");
  assert.equal(sizeText(sizeAt(1)), "9.4 km");
  for (let k = 0.01; k <= 1; k += 0.01) assert.ok(sizeAt(k) > sizeAt(k - 0.01));
});
test("the King only complains about taps that happened", () => {
  const says = (taps) => kingLines({ who: "Jo", size: "9.4 km", count: "200", thing: "Reverence", taps }).join(" ");
  assert.match(says(0), /WATCHED/); assert.match(says(1), /ONCE/); assert.match(says(7), /7 TIMES/);
  assert.ok(!/undefined|NaN/.test(kingLines({}).slice(3).join(" ")));
});
