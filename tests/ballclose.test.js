import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "../public/js/vendor/three.module.min.js";
import { closeSize, dragTurn } from "../public/js/ui/ballclose.js";
import { RARE, ballRoom, ballSize, paintedBall, turnsItself } from "../public/js/ui/ballfx.js";

test("a ball up close: the front follows the finger", () => {
  const front = () => new Vector3(0, 0, 1);
  const right = front().applyQuaternion(dragTurn(50, 0, 100)), down = front().applyQuaternion(dragTurn(0, 50, 100));
  assert.ok(right.x > 0.4 && Math.abs(right.y) < 1e-9);
  assert.ok(down.y < -0.4 && Math.abs(down.x) < 1e-9);
  assert.ok(front().applyQuaternion(dragTurn(0, 0, 100)).equals(front()));
});

test("a ball up close fits the screen, the wide ones too", () => {
  for (const [w, h] of [[375, 812], [812, 375], [1920, 1080]]) for (const kind of [...Object.keys(RARE), "poise"]) {
    const d = closeSize(w, h, ballRoom(kind)) * ballSize(kind);
    assert.ok(d <= Math.min(w, h) && d > Math.min(w, h) * 0.4, `${kind} ${w}x${h}: ${d}`);
  }
});

test("which balls stop turning by themselves, and which need a sharper picture", () => {
  for (const kind of ["base-ball", "the-marble", "earth", "saturn", "the-soccer-ball"]) assert.ok(turnsItself(kind), kind);
  for (const kind of ["poise", "vector", "full-moon", "solar-eclipse"]) assert.ok(!turnsItself(kind), kind);
  for (const kind of ["poise", "vector", "earth", "base-ball", "magic-8-ball"]) assert.ok(paintedBall(kind), kind);
});
