// The Decision ring must always draw the front slice's side wall, at any
// spin angle and whether or not the character has HP left.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ringSVG, rotationFor, staysOnPuck } from "../public/js/ui/rings.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

function units({ johnDefeated = false } = {}) {
  const john = Object.assign(makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 }), { color: "#14b8a6", colorDark: "#0a3a35" });
  const op = Object.assign(makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 }), { color: "#fb923c", colorDark: "#4a2a12" });
  if (johnDefeated) john.hp = { stability: 0, core: 0 };
  return [
    { id: "john", character: john, phase: johnDefeated ? "defeated" : "decision", atb: 0, defeated: johnDefeated },
    { id: "op", character: op, phase: "decision", atb: 0, defeated: false },
  ];
}

// Count side-wall paths for a unit.
const wallCount = (svg, id) => (svg.match(new RegExp(`<path class="wall"[^>]*data-unit="${id}"`, "g")) || []).length;

test("front slice wall is drawn at any spin angle (no build-up over many spins)", () => {
  const base = rotationFor(0, 2); // John at the front
  for (const turns of [0, 1, 2, 3, 5, 10, -1, -4, -12]) {
    const rotation = base + turns * 360;
    for (const raise of [0, 1]) {
      const svg = ringSVG(units(), { rotation, raise: { john: raise } });
      assert.ok(wallCount(svg, "john") >= 1, `wall missing at ${turns} turns, raise ${raise}`);
    }
  }
});

test("a defeated character's slice keeps its wall, resting and raised", () => {
  const rotation = rotationFor(0, 2) + 7 * 360;
  for (const raise of [0, 1]) {
    const svg = ringSVG(units({ johnDefeated: true }), { rotation, raise: { john: raise } });
    assert.ok(wallCount(svg, "john") >= 1, `defeated wall missing (raise ${raise})`);
  }
});

test("A downed NPC leaves the Turn Puck; PCs, sleepers, and anyone waiting on a death save stay", () => {
  const combat = { state: { deathChoices: ["ally"] }, sleeping: (u) => Boolean(u.asleep) };
  const u = (id, team, more = {}) => ({ id, defeated: true, character: { team }, ...more });
  assert.equal(staysOnPuck(combat, u("op", "npc")), false);
  assert.equal(staysOnPuck(combat, u("op", "npc", { defeated: false })), true);
  assert.equal(staysOnPuck(combat, u("john", "pc")), true);
  assert.equal(staysOnPuck(combat, u("op", "npc", { asleep: true })), true);
  assert.equal(staysOnPuck(combat, u("ally", "npc")), true, "the GM still has to decide");
  assert.equal(staysOnPuck(combat, u("op", "npc", { deathSave: { at: 1 } })), true);
});

test("Slice sizes: equal sizes match the plain count, and a closing slice gives its room to the others", () => {
  for (const n of [1, 2, 5]) for (let i = 0; i < n; i += 1) assert.ok(Math.abs(rotationFor(i, Array(n).fill(1)) - rotationFor(i, n)) < 1e-9);
  assert.ok(Math.abs(rotationFor(1, [1, 1, 0]) - rotationFor(1, 2)) < 1e-9);
  assert.equal(ringSVG(units(), { sizes: { john: 1, op: 1 } }), ringSVG(units()));
  assert.ok(!/NaN|Infinity/.test(ringSVG(units(), { sizes: { john: 1, op: 0.03 } })));
});
