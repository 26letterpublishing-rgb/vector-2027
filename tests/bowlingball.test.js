// The Bowling Ball (Jason, 2026-12-25; engine/bowlingball.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BOWLING_BALL } from "../public/js/engine/bowlingball.js";
import { lottery } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { attributeRating, makeDuelFighter } from "../public/js/engine/rules.js";

const MOMENTUM = { id: "momentum" }, BALL = { id: BOWLING_BALL };
const SIXTEEN = [10, 10, 10, 10], FIFTEEN = [10, 10, 10, 8]; // (sides - 2) / 2 for each die
function fight(abilities) {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 6 }), b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  a.abilities = abilities;
  const c = new Combat({ board: createBoard({ cols: 16, rows: 6 }), fighters: [a, b], rng: () => 0.5, freeForAll: true });
  c.place("a", { col: 2, row: 2 }); c.place("b", { col: 14, row: 2 }); c.begin();
  return { c, A: c.unit("a") };
}

test("1 ball with Momentum Attack, Strength 16, Health 16, and a Vector Score of 100 or more", () => {
  const at = (STR, HTH, vectorScore, abilities = [MOMENTUM]) => {
    const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities, network: { vectorScore } });
    c.attributes.STR = { ...c.attributes.STR, dice: STR, visible: true }; c.attributes.HTH = { ...c.attributes.HTH, dice: HTH, visible: true };
    assert.equal(attributeRating(c, "STR"), STR === SIXTEEN ? 16 : 15);
    return lottery(c).filter((e) => e.id === BOWLING_BALL).map((e) => e.balls);
  };
  assert.deepEqual(at(SIXTEEN, SIXTEEN, 100), [1]);
  assert.deepEqual(at(SIXTEEN, SIXTEEN, 99), []);
  assert.deepEqual(at(FIFTEEN, SIXTEEN, 200), []);
  assert.deepEqual(at(SIXTEEN, FIFTEEN, 200), []);
  assert.deepEqual(at(SIXTEEN, SIXTEEN, 200, []), [], "Momentum Attack first");
  assert.deepEqual(at(SIXTEEN, SIXTEEN, 200, [MOMENTUM, BALL]), [], "never twice");
});

test("each hex adds +0.75 instead of +0.25, a Rocket Hammer's own 2 hexes too", () => {
  const mult = (abilities, momentumHexes, kind = "punch") => {
    const { c, A } = fight(abilities);
    A.action = { id: "slash", momentumHexes };
    const profile = { ...c.thrownSpearProfile(A, WEAPONS.spear), thrown: false, kind };
    return c.attackDamage(A.character, { attackerId: "a", targetId: "b", attack: { exertion: 0 }, targetPhase: "decision", outcome: { critical: false }, profile }, 100).momentum;
  };
  assert.equal(mult([MOMENTUM], 8), 3);
  assert.equal(mult([MOMENTUM, BALL], 8), 7);
  assert.equal(mult([MOMENTUM], WEAPONS["rocket-hammer"].rocketBoost, "melee"), 1.5);
  assert.equal(mult([MOMENTUM, BALL], WEAPONS["rocket-hammer"].rocketBoost, "melee"), 2.5);
});

test("the drift after a Sprint goes twice as far in the same time", () => {
  const slide = (abilities) => {
    const { c, A } = fight(abilities), from = A.pos.x;
    A.action = { id: "draw", timing: { preparation: 0, execution: 0, recovery: 30 }, coast: { heading: 0 } };
    A.phase = "recovery";
    c.coast(A, 0.5);
    return A.pos.x - from;
  };
  assert.ok(slide([]) > 0);
  assert.ok(Math.abs(slide([BALL]) - slide([]) * 2) < 1e-6);
});
