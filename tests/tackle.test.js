// Tackle and Prone (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { abilityInfo } from "../public/js/engine/abilities.js";
import { TACKLE_RULES, PRONE_RULES, WEAPONS } from "../public/js/engine/config.js";

// John (Brawn 2) and OP share a hex. OP holds so John acts.
function duel({ brawn = 2, opPoise = 0, johnRating = 3 } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: johnRating });
  john.skills.Brawn = brawn;
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  if (opPoise) { op.abilities = [{ id: "poise", name: abilityInfo("poise").name, milestone: 1 }]; op.skills.Composure = opPoise * 2; }
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.begin();
  return { combat, board, john: combat.unit("john"), op: combat.unit("op") };
}

// Run until John's turn (OP holds whenever it's theirs).
function untilJohnDecides(combat) {
  for (let t = 0; t < 200; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") return q;
    if (q?.type === "decision" && q.unitId === "op") combat.hold("op");
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  throw new Error("John never got a turn");
}

function untilResolution(combat) {
  for (let t = 0; t < 200 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "op") combat.hold("op");
    combat.advance(0.05);
  }
  return combat.state.pending;
}

// Roll every die of the current step at `value`.
function roll(combat, value) {
  const spec = combat.rollSpec();
  combat.submitRoll(spec.sides.map((s) => Math.min(s, value)));
}

function tackleTo(combat, attackValue, defenseValue) {
  untilJohnDecides(combat);
  assert.equal(combat.choose("john", { id: "tackle", targetId: "op" }).ok, true);
  const p = untilResolution(combat);
  assert.equal(p.profile.kind, "tackle");
  combat.chooseExertion(false);
  roll(combat, attackValue);
  combat.chooseExertion(false);
  assert.equal(combat.rollSpec().attribute, "DEX", "the target defends with DEX");
  roll(combat, defenseValue);
  return p;
}

test("Tackle appears only with Brawn 2, on a shared hex, timed 2.5/2.5/3 before speed-ups", () => {
  const weak = duel({ brawn: 1 });
  untilJohnDecides(weak.combat);
  assert.ok(!weak.combat.availableActions("john").some((a) => a.id === "tackle"), "Brawn 1: no Tackle");
  const { combat } = duel();
  untilJohnDecides(combat);
  const t = combat.availableActions("john").find((a) => a.id === "tackle");
  assert.equal(t.enabled, true);
  assert.deepEqual(t.targets, ["op"]);
  const timing = combat.previewTiming("john", "tackle");
  assert.equal(timing.preparation.base, 2.5);
  assert.equal(timing.execution.base, 2.5);
  assert.equal(timing.recovery.base, 3);
  assert.ok(timing.total < 8, "shortened like Punch");
});

test("Wrestle lists only what is built: no \"coming soon\" Detain or Disarm (Jason, 2026-11-30)", () => {
  const { combat, john } = duel();
  untilJohnDecides(combat);
  const wrestle = () => combat.availableActions("john").filter((a) => a.group === "wrestle").map((a) => a.id);
  assert.deepEqual(wrestle(), ["tackle"], "Brawn 2 only: Tackle");
  john.character.skills["Break Free"] = 2;
  john.character.skills.Thievery = 2;
  assert.deepEqual(wrestle(), ["tackle"], "unbuilt actions are not hinted at");
  assert.ok(!combat.availableActions("john").some((a) => a.note === "coming soon"));
});

test("Tackle success: both are interrupted and go prone", () => {
  const { combat, john, op } = duel();
  const p = tackleTo(combat, 3, 2);
  assert.equal(p.outcome.winner, "attacker");
  assert.equal(p.outcome.critical, false);
  assert.equal(op.prone, true);
  assert.equal(john.prone, true);
  assert.equal(john.phase, "decision", "the tackler is interrupted too");
  assert.equal(john.atb, 0);
  assert.equal(combat.state.pending?.type === "resolution", false);
});

test("Tackle critical: only the target goes down", () => {
  const { combat, john, op } = duel({ johnRating: 6 });
  const p = tackleTo(combat, 8, 1);
  assert.equal(p.outcome.critical, true);
  assert.equal(op.prone, true);
  assert.equal(op.phase, "decision");
  assert.equal(john.prone, false);
  assert.equal(john.phase, "recovery");
});

test("Tackle critical fail: only the tackler goes down", () => {
  const { combat, john, op } = duel();
  op.character.skills.Composure = 12;
  const p = tackleTo(combat, 1, 4);
  assert.equal(p.outcome.criticalFailure, true);
  assert.equal(john.prone, true);
  assert.equal(op.prone, false);
});

test("2 Poise cancels a Tackle that lands", () => {
  const { combat, john, op } = duel({ opPoise: 2 });
  assert.equal(combat.poiseLeft(op), 2);
  const p = tackleTo(combat, 3, 2);
  assert.equal(p.step, "poise-tackle");
  combat.answerPoise({ spend: true });
  assert.equal(combat.poiseLeft(op), 0);
  assert.equal(op.prone, false);
  assert.equal(john.prone, false);
  assert.equal(john.phase, "recovery");
});

test("Prone: −4 Defense vs Melee; Stand Up (1 s) before moving", () => {
  const { combat, john, op } = duel();
  op.prone = true;
  combat.state.pending = { type: "resolution", targetId: "op", targetPhase: "decision", profile: { kind: "punch" } };
  assert.equal(combat.proneModifier(), TACKLE_RULES.proneMeleeDefense);
  combat.state.pending.profile = { kind: "gun" };
  assert.equal(combat.proneModifier(), 0, "not against guns");
  combat.state.pending = null;
  john.prone = true;
  untilJohnDecides(combat);
  const acts = combat.availableActions("john");
  assert.equal(acts.find((a) => a.id === "move").enabled, false);
  assert.ok(acts.some((a) => a.id === "stand"));
  assert.equal(combat.choose("john", { id: "move", dest: { x: 400, y: 200 } }).ok, false);
  assert.equal(combat.choose("john", { id: "stand" }).ok, true);
  assert.equal(john.phase, "recovery");
  for (let t = 0; t < 1.2; t += 0.05) { if (combat.state.pending?.type === "decision" && combat.state.pending.unitId === "op") combat.hold("op"); combat.advance(0.05); }
  assert.equal(john.prone, false, "up after 1 s");
});

test("Prone action unlocks at DEX 3; prone targets are harder to shoot from afar; prone snipers steady", () => {
  const low = duel({ johnRating: 2 });
  untilJohnDecides(low.combat);
  assert.ok(!low.combat.availableActions("john").some((a) => a.id === "prone"));
  const { combat, john } = duel({ johnRating: 3 });
  untilJohnDecides(combat);
  assert.ok(combat.availableActions("john").some((a) => a.id === "prone"));
  assert.equal(combat.choose("john", { id: "prone" }).ok, true);
  for (let t = 0; t < 1.2; t += 0.05) { if (combat.state.pending?.type === "decision" && combat.state.pending.unitId === "op") combat.hold("op"); combat.advance(0.05); }
  assert.equal(john.prone, true);
  const pistol = Object.values(WEAPONS).find((w) => w.kind === "gun" && !w.splash);
  const far = combat.gunProfile(john.character, pistol, { distance: PRONE_RULES.gunMinDistance, targetProne: true });
  const near = combat.gunProfile(john.character, pistol, { distance: 1, targetProne: true });
  assert.equal(far.mods.PRONE, PRONE_RULES.gunToHit);
  assert.equal(near.mods.PRONE, undefined, "up close it doesn't help");
  // The prone shooter's bonus is the gun's own stat: only sniper rifles have one.
  assert.ok(Object.values(WEAPONS).every((w) => !w.proneToHit || w.type === "Sniper Rifle"), "only sniper rifles have a prone bonus");
  const sniper = { ...pistol, proneToHit: 3 };
  assert.equal(combat.gunProfile(john.character, sniper, { distance: 2, shooterProne: true }).mods.BRACE, 3);
  assert.equal(combat.gunProfile(john.character, sniper, { distance: 2 }).mods.BRACE, undefined, "only while prone");
  assert.equal(combat.gunProfile(john.character, pistol, { distance: 2, shooterProne: true }).mods.BRACE, undefined);
});
