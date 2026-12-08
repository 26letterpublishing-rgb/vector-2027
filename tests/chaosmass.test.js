// Chaos Engineer (Jason, 2026-12-08): Double or Nothing (every hit by anyone ×2 for the rest of the fight) and
// Critical Mass (a 4 s window: every hit gets Amp ×(1 + d20 × 0.1); the Chaos Engineer can't take damage).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, computeDamage, actionTiming } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { CHAOS_ENGINEER } from "../public/js/engine/classabilities.js";
import * as CT from "../public/js/engine/chaostricks.js";

function duel(ids = ["ce:double-or-nothing", "ce:critical-mass"]) {
  const board = createBoard({ cols: 12, rows: 6 });
  const cara = makeDuelFighter({ id: "cara", name: "Cara", team: "pc", rating: 4 });
  cara.abilities = ids.map((id) => ({ id, name: id }));
  const combat = new Combat({ board, fighters: [cara, makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })], rng: () => 0.5 });
  combat.place("cara", { col: 1, row: 1 });
  combat.place("op", { col: 4, row: 1 });
  combat.begin();
  return combat;
}
// Cara takes the action, then time runs until `until(unit)` is true.
function act(combat, id, until) {
  const cara = combat.unit("cara");
  cara.atb = 99.9;
  combat.unit("op").atb = 0;
  let chosen = null;
  for (let t = 0; t < 30; t += 0.05) {
    const q = combat.state.pending;
    if (!chosen && q?.type === "decision" && q.unitId === "cara") chosen = combat.choose("cara", { id });
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    if (chosen && until(cara)) break;
    combat.unit("op").atb = 0;
    combat.advance(0.05);
  }
  return chosen;
}
const hit = () => computeDamage({ raw: 10, strRating: 4, critical: false, targetPhase: "decision" });

test("Chaos Engineer: both Abilities need 5 Chaos Engineer Abilities and use standard balls", () => {
  const dn = CHAOS_ENGINEER.find((e) => e.id === "ce:double-or-nothing");
  const cm = CHAOS_ENGINEER.find((e) => e.id === "ce:critical-mass");
  assert.equal(dn.ownClass, 5);
  assert.equal(cm.ownClass, 5);
  assert.equal(dn.kind, "combat");
  assert.equal(cm.kind, "combat");
});

test("Critical Mass: Execution is locked at 4 s; Preparation and Recovery shrink with speed", () => {
  const strong = makeDuelFighter({ id: "s", name: "S", team: "pc", rating: 12 });
  const t = actionTiming(strong, "critical-mass");
  assert.equal(t.execution.seconds, 4);
  assert.ok(t.preparation.seconds < 5);
  assert.ok(t.recovery.seconds < 0.5);
  const d = actionTiming(strong, "double-or-nothing");
  assert.ok(d.preparation.seconds < 0.5 && d.execution.seconds < 1 && d.recovery.seconds < 0.5);
});

test("Double or Nothing: after its Execution every hit by anyone is ×2, once per fight", () => {
  const combat = duel();
  assert.ok(combat.availableActions("cara").some((a) => a.id === "double-or-nothing" && a.enabled));
  const before = hit();
  assert.equal(CT.withChaos(combat, before), before, "nothing before it goes off");
  assert.equal(act(combat, "double-or-nothing", (u) => u.phase === "recovery")?.ok, true);
  assert.equal(CT.doubleCount(combat), 1);
  const d = CT.withChaos(combat, hit());
  assert.equal(d.applied, before.applied * 2);
  assert.deepEqual(d.mults.map((m) => [m.label, m.value]), [["Double or Nothing", 2]]);
  const option = combat.availableActions("cara").find((a) => a.id === "double-or-nothing");
  assert.equal(option.enabled, false);
});

test("Double or Nothing: two Chaos Engineers make it ×4", () => {
  const combat = duel();
  combat.unit("cara").used["double-or-nothing"] = "on";
  combat.unit("op").used["double-or-nothing"] = "on";
  const d = CT.withChaos(combat, hit());
  assert.equal(d.applied, hit().applied * 4);
});

test("Critical Mass: in the window every hit gets Amp ×(1 + d20 × 0.1) and the Chaos Engineer takes no damage", () => {
  const combat = duel();
  assert.equal(act(combat, "critical-mass", (u) => u.phase === "execution")?.ok, true);
  const cara = combat.unit("cara");
  assert.equal(CT.inCriticalMass(cara), true);
  // rng 0.5: d20 = 11, Amp ×2.1
  const d = CT.withChaos(combat, hit());
  assert.equal(d.amp, 2.1);
  assert.equal(d.ampName, "Critical Mass");
  const hp = { ...cara.character.hp };
  const r = combat.dealDamage(combat.unit("op"), cara, hit(), { results: [10], raw: 10, pf: { kind: "punch", damageAttr: "STR" }, critical: false, targetPhase: "execution" });
  assert.equal(r.reachedHp, false);
  assert.deepEqual(cara.character.hp, hp);
  // Interrupted: the window ends.
  combat.interrupt(cara);
  assert.equal(CT.inCriticalMass(cara), false);
  assert.equal(CT.withChaos(combat, hit()).amp, undefined);
});

test("Critical Mass: +0.1 s Preparation and Recovery for each earlier use this session, after speed", () => {
  const combat = duel();
  combat.session = 3;
  const cara = combat.unit("cara");
  const base = actionTiming(cara.character, "critical-mass");
  assert.equal(act(combat, "critical-mass", (u) => u.phase === "execution")?.ok, true, "first use");
  assert.equal(CT.massUses(cara.character, 3), 1);
  assert.deepEqual(cara.character.criticalMassUses, { session: 3, n: 1 });
  const t = combat.previewTiming("cara", "critical-mass");
  assert.ok(Math.abs(t.preparation.seconds - (base.preparation.seconds + 0.1)) < 1e-9);
  assert.ok(Math.abs(t.recovery.seconds - (base.recovery.seconds + 0.1)) < 1e-9);
  assert.equal(t.execution.seconds, 4);
  // A new session starts over.
  assert.equal(CT.massUses(cara.character, 4), 0);
  assert.deepEqual(CT.mergeMassUses({ session: 3, n: 1 }, { session: 3, n: 4 }), { session: 3, n: 4 });
  assert.deepEqual(CT.mergeMassUses({ session: 3, n: 9 }, { session: 4, n: 1 }), { session: 4, n: 1 });
  // Explore Features (no session): counts until the page reloads.
  const e = { id: "explore-cara" };
  CT.markMassUse(e, null); CT.markMassUse(e, null);
  assert.equal(CT.massUses(e, null), 2);
  assert.equal(CT.withMassPenalty(base, 2).preparation.seconds, base.preparation.seconds + 0.2);
});
