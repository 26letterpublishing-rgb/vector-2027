import test from "node:test";
import assert from "node:assert/strict";
import { boxFrom } from "../public/js/ui/tokenbox.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
test("a token's box is one picture around its middle", () => {
  const b = boxFrom({ a: 0.92, b: 0, c: 0, d: 0.92, e: 77.2, f: 491.1 }, [-20, -20, 40, 40]);
  near(b.x, 77.2); near(b.y, 491.1); near(b.width, 36.8); near(b.height, 36.8); near(b.turn, 0);
});
test("turning the character keeps the middle and the size", () => {
  const r = Math.PI / 2, k = 0.5;
  const b = boxFrom({ a: k * Math.cos(r), b: k * Math.sin(r), c: -k * Math.sin(r), d: k * Math.cos(r), e: 100, f: 60 }, [-20, -20, 40, 40]);
  near(b.x, 100); near(b.y, 60); near(b.width, 20); near(b.turn, 90);
});
