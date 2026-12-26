// Earth (Jason, 2026-12-25; engine/earth.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EARTH } from "../public/js/engine/earth.js";
import { lottery } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { LobbyHost } from "../public/js/net/lobby.js";

const has = () => [{ id: EARTH }];
function fight(abilities) {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 }), b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  a.abilities = abilities;
  const c = new Combat({ board: createBoard({ cols: 16, rows: 6 }), fighters: [a, b], rng: () => 0.5, freeForAll: true });
  c.place("a", { col: 2, row: 2 }); c.place("b", { col: 14, row: 2 }); c.begin();
  // Keep both waiting, so only the clock moves.
  const run = (seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.05) { for (const u of c.state.units) u.atb = 0; c.advance(0.05); } };
  return { c, A: c.unit("a"), run };
}

test("1 ball at Health 10, the three Skills at 3, and a Vector Score of 60 or more", () => {
  const at = (HTH, skills, vectorScore, abilities = []) => {
    const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities, network: { vectorScore }, skills });
    c.attributes.HTH = { ...c.attributes.HTH, dice: HTH, visible: true };
    return lottery(c).filter((e) => e.id === EARTH).map((e) => e.balls);
  };
  const three = { "Resist Death": 3, Resilience: 3, Navigate: 3 }, ten = [10, 10, 6], nine = [10, 10, 4]; // (sides - 2) / 2 for each die
  assert.deepEqual(at(ten, three, 60), [1]);
  assert.deepEqual(at(ten, three, 59), []);
  assert.deepEqual(at(nine, three, 200), []);
  for (const k of Object.keys(three)) assert.deepEqual(at(ten, { ...three, [k]: 2 }, 200), [], k);
  assert.deepEqual(at(ten, three, 200, has()), [], "never twice");
});

test("in a fight: 1 Stability and 1 Core every second, never past full", () => {
  const { c, A, run } = fight(has());
  A.character.hp = { stability: 0, core: 1 };
  run(3.1);
  assert.deepEqual(A.character.hp, { stability: 3, core: 4 });
  c.state.paused = true;
  run(5);
  assert.deepEqual(A.character.hp, { stability: 3, core: 4 }, "the clock is paused");
  c.state.paused = false;
  run(20);
  assert.deepEqual(A.character.hp, { stability: 10, core: 10 });
  const other = fight([]);
  other.A.character.hp = { stability: 0, core: 1 };
  other.run(3.1);
  assert.deepEqual(other.A.character.hp, { stability: 0, core: 1 }, "not without the ball");
});

test("one long step heals the same as many short ones", () => {
  const { c, A } = fight(has());
  A.character.hp = { stability: 2, core: 2 };
  for (const u of c.state.units) u.atb = -1e6;
  c.advance(4.5);
  assert.deepEqual(A.character.hp, { stability: 6, core: 6 });
});

test("it stops while they're down", () => {
  const { A, run } = fight(has());
  A.character.hp = { stability: 0, core: 0 };
  A.defeated = true;
  run(3);
  assert.deepEqual(A.character.hp, { stability: 0, core: 0 });
});

test("between fights: by the play clock, also when time is passed, and not while it is paused", () => {
  const one = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), two = makeDuelFighter({ id: "b", name: "B", team: "pc", rating: 4 });
  one.abilities = has(); one.hp = { stability: 0, core: 1 }; two.hp = { stability: 0, core: 1 };
  let saved = 0;
  const h = { code: "ABCD", clockNow: 5000, characters: { p: one, q: two }, save: () => { saved += 1; }, broadcast() {}, onChange() {} };
  const tick = () => LobbyHost.prototype.earthTick.call(h);
  tick(); tick();
  assert.deepEqual(one.hp, { stability: 0, core: 1 }, "no time has passed");
  h.clockNow += 2500; tick();
  assert.deepEqual(one.hp, { stability: 2, core: 3 });
  h.clockNow += 500; tick();
  assert.deepEqual(one.hp, { stability: 3, core: 4 }, "the half second is kept");
  h.clockNow += 3600e3; tick();
  assert.deepEqual(one.hp, { stability: 10, core: 10 });
  const n = saved;
  h.clockNow += 9000; tick();
  assert.equal(saved, n, "nothing to save at full health");
  assert.deepEqual(two.hp, { stability: 0, core: 1 });
  one.hp = { stability: 0, core: 1 }; h.code = "WXYZ"; h.clockNow += 60e3; tick();
  assert.deepEqual(one.hp, { stability: 0, core: 1 }, "another room's clock doesn't count");
});
