// Plays hundreds of random duels to catch stalls and broken states.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function playDuel(seed) {
  const rand = seeded(seed);
  const pick = (n) => Math.floor(rand() * n);
  const board = createBoard({ cols: 8, rows: 4 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 + pick(16) });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 + pick(16) });
  const combat = new Combat({ board, fighters: [john, op], rng: rand });
  combat.place("john", { col: pick(8), row: pick(4) });
  combat.place("op", { col: pick(8), row: pick(4) });
  combat.begin();
  let steps = 0;
  while (!combat.state.victory && steps < 20000) {
    steps += 1;
    const p = combat.state.pending;
    if (p?.type === "decision") {
      if (p.commandRemaining != null && rand() < 0.02) { combat.advance(p.commandRemaining + 0.5); continue; } // let it expire sometimes
      const other = combat.unit(p.unitId === "john" ? "op" : "john");
      const roll = rand();
      let result = { ok: false };
      if (roll < 0.75) result = combat.choose(p.unitId, { id: "punch" });
      if (!result.ok) {
        const dest = rand() < 0.7 ? other.pos : hexCenter(board, { col: pick(8), row: pick(4) });
        result = combat.choose(p.unitId, { id: "move", dest });
        if (!result.ok) result = combat.choose(p.unitId, { id: "move", dest: hexCenter(board, { col: pick(8), row: pick(4) }) });
      }
      if (!result.ok) combat.advance(30); // let the window expire
    } else if (p?.type === "resolution") {
      if (p.step.endsWith("-exertion")) combat.chooseExertion(rand() < 0.5);
      else if (p.step === "damage-confirm") combat.confirmDamageRoll();
      else {
        const spec = combat.rollSpec();
        assert.ok(spec && spec.sides.length > 0, "roll spec present");
        combat.submitRoll(spec.sides.map((sides) => 1 + pick(sides)));
      }
    } else {
      const before = combat.state.time;
      combat.advance(0.05 + rand() * 0.5);
      for (const u of combat.state.units) if (u.action?.id === "move" && u.phase === "execution" && rand() < 0.01) combat.stopMove(u.id);
      if (!combat.state.pending) assert.ok(combat.state.time > before, `clock advanced (seed ${seed})`);
    }
    for (const u of combat.state.units) {
      assert.ok(u.atb >= 0 && u.atb <= 100 + 1e-9, `atb in range (seed ${seed})`);
      assert.ok(u.character.hp.stability >= 0 && u.character.hp.core >= 0, "hp never negative");
      assert.ok(Number.isFinite(u.pos.x) && Number.isFinite(u.pos.y), "position finite");
    }
  }
  return { victory: combat.state.victory, steps, time: combat.state.time };
}

test("300 random duels all reach a result without stalling", () => {
  let finished = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    const result = playDuel(seed);
    if (result.victory) finished += 1;
  }
  assert.equal(finished, 300);
});
