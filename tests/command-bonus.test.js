import test from "node:test";
import assert from "node:assert/strict";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, commandWindowSeconds } from "../public/js/engine/rules.js";

function duel() {
  const combat = new Combat({ board: createBoard(), fighters: [makeDuelFighter({ id: "pc", name: "PC", team: "pc", rating: 1 }), makeDuelFighter({ id: "npc", name: "NPC", team: "npc", rating: 1 })], rng: () => 0.5 });
  combat.place("pc", { col: 1, row: 1 });
  combat.place("npc", { col: 6, row: 1 });
  return combat;
}
const untilPcDecides = (combat) => {
  for (let i = 0; i < 2000 && combat.state.pending?.unitId !== "pc"; i += 1) {
    if (combat.state.pending?.type === "decision") combat.hold(combat.state.pending.unitId);
    else combat.advance(0.1);
  }
  return combat.state.pending;
};

test("the GM's Command Window bonus adds seconds to every PC's window (clamped 0-3600)", () => {
  const combat = duel();
  assert.equal(combat.setCommandWindowBonus(30), 30);
  assert.equal(combat.setCommandWindowBonus(-5), 0);
  assert.equal(combat.setCommandWindowBonus(99999), 3600);
  combat.setCommandWindowBonus(30);
  combat.begin();
  const p = untilPcDecides(combat);
  const base = commandWindowSeconds(combat.unit("pc").character);
  assert.equal(p.commandTotal, base + 30);
  assert.equal(combat.commandWindowFor(combat.unit("npc").character), null); // NPCs never have one
});

test("changing the bonus mid-turn gives the choosing PC the difference at once", () => {
  const combat = duel();
  combat.begin();
  const p = untilPcDecides(combat);
  const before = p.commandRemaining;
  combat.setCommandWindowBonus(60);
  assert.equal(combat.state.pending.commandRemaining, before + 60);
  combat.setCommandWindowBonus(10);
  assert.equal(combat.state.pending.commandRemaining, before + 10);
});
