// Overwrite (Ghost Eyes, Null 9; Jason, 2026-12-08): 1 Reverence, roll Null, the next hit gets Amp ×(1 + 0.1 per point).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { fightAbilityOptions, useFightAbility } from "../public/js/engine/fightabilities.js";
import { GHOST_EYES } from "../public/js/engine/classabilities.js";

function duel(reverence = 2) {
  const board = createBoard({ cols: 12, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  john.abilities = [{ id: "ge:overwrite", name: "Overwrite" }];
  john.attributes.NUL = { dice: dicePoolForRating(9) };
  Object.assign(john, { reverence, reverenceUnlocked: true });
  const combat = new Combat({ board, fighters: [john, makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  return combat;
}
function punch(combat) {
  combat.unit("john").atb = 99.9;
  combat.unit("op").atb = 0;
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") combat.choose("john", { id: "punch", targetId: "op" });
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  combat.chooseExertion(false);
  return combat.state.pending;
}

test("Overwrite: a Ghost Eyes Ability with no Null requirement", () => {
  const e = GHOST_EYES.find((x) => x.id === "ge:overwrite");
  assert.equal(e.nul, undefined);
  assert.equal(e.kind, "combat");
});

test("Overwrite: 1 Reverence, a Null roll, and the next hit carries Amp ×(1 + 0.1 per point)", () => {
  const combat = duel();
  const john = combat.unit("john");
  assert.equal(useFightAbility(combat, "john", "ge:overwrite").ok, true);
  assert.equal(john.character.reverence, 1);
  assert.ok(john.overwriteAmp > 1);
  const amp = john.overwriteAmp;
  assert.match(fightAbilityOptions(combat, "john").find((a) => a.id === "ge:overwrite").note, /ready/);
  assert.equal(useFightAbility(combat, "john", "ge:overwrite").ok, false, "one at a time");
  const p = punch(combat);
  combat.submitRoll([3, 3, 3]);
  combat.chooseExertion(false);
  combat.submitRoll([1]);
  assert.equal(p.outcome.winner, "attacker");
  assert.equal(john.overwriteAmp, null, "spent by the hit");
  const d = combat.attackDamage(john.character, p, 4);
  assert.equal(d.amp, amp);
  assert.equal(d.ampName, "Overwrite");
});

test("Overwrite: no Reverence, no Overwrite", () => {
  const combat = duel(0);
  assert.equal(fightAbilityOptions(combat, "john").find((a) => a.id === "ge:overwrite").note, "1 Reverence needed");
  assert.equal(useFightAbility(combat, "john", "ge:overwrite").ok, false);
});

test("Overwrite's balls: 1 for every 12 Milestones awarded (none before 12)", async () => {
  const { lottery } = await import("../public/js/engine/abilities.js");
  const { createCharacter } = await import("../public/js/engine/creation.js");
  const c = createCharacter({ id: "g", name: "G", race: "Human", className: "Ghostwalker", skills: ["Athletics", "Brawn", "Melee", "Firearms"] }); // starts with a Ghost Eye
  const balls = () => lottery(c).find((e) => e.id === "ge:overwrite")?.balls || 0;
  for (const [m, want] of [[0, 0], [11, 0], [12, 1], [23, 1], [24, 2], [36, 3]]) { c.milestonesSeen = m; assert.equal(balls(), want, `${m} Milestones`); }
  // Ghostwalkers only: another Class with Ghost Eyes (from the Black Market) never draws it.
  c.className = "Signal Hunter";
  assert.equal(balls(), 0);
});

test("Vector's ball first comes up in the Milestone 10 award (Jason, 2026-12-22)", async () => {
  const { lottery } = await import("../public/js/engine/abilities.js");
  const { createCharacter } = await import("../public/js/engine/creation.js");
  const c = createCharacter({ id: "v", name: "V", race: "Human", className: "Signal Hunter", skills: ["Athletics", "Brawn", "Melee", "Firearms"] });
  const balls = () => lottery(c).find((e) => e.id === "vector")?.balls || 0;
  for (const [behind, want] of [[5, 0], [8, 0], [9, 1], [30, 1]]) { c.milestonesSeen = behind; assert.equal(balls(), want, `award ${behind + 1}`); }
});
