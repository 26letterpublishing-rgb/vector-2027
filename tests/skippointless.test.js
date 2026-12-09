// Skip pointless rolls (Jason, 2026-12-08): with the GM's switch on, a Dodge that can't fail rolls itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// John punches OP until a punch resolves; returns the steps the fight stopped on and the events.
// (Stops once OP has dodged a punch, or the fight ends.)
function punchOnce({ skip, dodge }) {
  const rand = seeded(7);
  const board = createBoard({ cols: 8, rows: 4 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 4 });
  op.skills = { ...(op.skills || {}), Dodge: dodge };
  const combat = new Combat({ board, fighters: [john, op], rng: rand });
  combat.skipPointless = skip;
  combat.place("john", { col: 3, row: 1 });
  combat.place("op", { col: 4, row: 1 });
  combat.begin();
  const steps = [], events = [];
  combat.on?.((e) => events.push(e.type));
  for (let i = 0; i < 5000 && !combat.state.victory; i++) {
    const p = combat.state.pending;
    if (p?.type === "decision") {
      if (!combat.choose(p.unitId, { id: "punch" }).ok) combat.advance(30);
      continue;
    }
    if (p?.type === "resolution") {
      steps.push(`${p.step}:${p.step.startsWith("defense") ? p.targetId : p.attackerId}`);
      if (p.step.endsWith("-exertion")) combat.chooseExertion(false);
      else if (p.step === "damage-confirm") combat.confirmDamageRoll();
      else if (p.step === "invert") break;
      else { const spec = combat.rollSpec(); combat.submitRoll(spec.sides.map((s) => 1 + Math.floor(rand() * s))); }
      if (combat.state.log.some((l) => /^OP Dodge \d/.test(l.text || ""))) break;
      continue;
    }
    combat.advance(0.25);
  }
  return { steps, log: combat.state.log.map((l) => l.text || "").join("\n"), cantFail: combat.dodgeCantFail.bind(combat) };
}

test("a Dodge that can't fail rolls itself when the switch is on", () => {
  const on = punchOnce({ skip: true, dodge: 60 });
  assert.ok(on.steps.some((s) => s.startsWith("attack-roll")), "the punch was rolled");
  assert.ok(!on.steps.some((s) => s.startsWith("defense") && s.endsWith(":op")), `no Dodge prompt for OP: ${on.steps.join(", ")}`);
  assert.match(on.log, /can't fail this Dodge/);
  // The Dodge is still rolled, so it still decides how the punch goes (a miss, or the puncher's critical fail).
  assert.match(on.log, /OP Dodge \d+[^\n]*\n(OP dodges\.|John → Punch CRITICAL FAIL)/);
});

test("with the switch off, or when the Dodge could fail, the Dodge is prompted as usual", () => {
  const off = punchOnce({ skip: false, dodge: 60 });
  assert.ok(off.steps.includes("defense-exertion:op"), "prompted with the switch off");
  const fair = punchOnce({ skip: true, dodge: 0 });
  assert.ok(fair.steps.includes("defense-exertion:op"), "prompted when it could fail");
  assert.doesNotMatch(fair.log, /OP can't fail/);
});
