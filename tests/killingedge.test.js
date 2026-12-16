// Killing Edge I–V (Jason, 2026-12-15): each level is its own ×1.25 damage multiplier on Punches and melee
// weapon hits. Rare balls from Melee and Brawn (1 at Skill L + 2, then 2, 4, 8; each Skill counts on its own),
// taken in order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lottery, abilityInfo, killingEdgeLevels, abilitySection } from "../public/js/engine/abilities.js";
import { abilityDetails } from "../public/js/engine/abilitydetails.js";
import { makeDuelFighter, computeDamage, damageMultipliers } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

const balls = (c, id) => lottery(c).find((e) => e.id === id)?.balls || 0;
const own = (c, ...ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id, name: abilityInfo(id).name }))]; };

test("Killing Edge I: Melee 3 → 1 ball, 4 → 2, 5 → 4, 6+ → 8; Brawn adds the same", () => {
  const c = makeDuelFighter({ id: "k", name: "K", team: "pc", rating: 3 });
  c.skills = { Melee: 2 };
  assert.equal(balls(c, "killing-edge-1"), 0);
  for (const [lvl, b] of [[3, 1], [4, 2], [5, 4], [6, 8], [9, 8]]) { c.skills.Melee = lvl; assert.equal(balls(c, "killing-edge-1"), b, `Melee ${lvl}`); }
  c.skills.Brawn = 4;
  assert.equal(balls(c, "killing-edge-1"), 10, "Melee 9 (8) + Brawn 4 (2)");
  c.skills.Brawn = 6;
  assert.equal(balls(c, "killing-edge-1"), 16, "8 each, 16 together");
});

test("Killing Edge II–V start one Skill level later each, and need the level before", () => {
  const c = makeDuelFighter({ id: "k", name: "K", team: "pc", rating: 3 });
  c.skills = { Melee: 10 };
  assert.equal(balls(c, "killing-edge-2"), 0, "II needs I first");
  own(c, "killing-edge-1");
  c.skills.Melee = 4; assert.equal(balls(c, "killing-edge-2"), 1);
  c.skills.Melee = 7; assert.equal(balls(c, "killing-edge-2"), 8);
  own(c, "killing-edge-2", "killing-edge-3", "killing-edge-4");
  c.skills = { Brawn: 6 }; assert.equal(balls(c, "killing-edge-5"), 0);
  c.skills = { Brawn: 7 }; assert.equal(balls(c, "killing-edge-5"), 1);
  c.skills = { Brawn: 10 }; assert.equal(balls(c, "killing-edge-5"), 8);
  assert.equal(killingEdgeLevels(c), 4);
  for (let i = 1; i <= 5; i += 1) {
    assert.equal(abilitySection(`killing-edge-${i}`), "Offense");
    assert.ok(abilityDetails(`killing-edge-${i}`)?.example);
  }
});

test("Each level is its own ×1.25 on a Punch, and an Amp scales each one", () => {
  const board = createBoard({ cols: 10, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("op", { col: 2, row: 2 });
  combat.begin();
  const p = { attackerId: "john", targetId: "op", targetPhase: "decision", outcome: { critical: false }, profile: combat.punchProfile(john) };
  const plain = combat.attackDamage(john, p, 10);
  own(john, "killing-edge-1", "killing-edge-2", "killing-edge-3");
  const d = combat.attackDamage(john, p, 10);
  assert.deepEqual(d.mults.map((m) => [m.label, m.value]), [["Killing Edge I", 1.25], ["Killing Edge II", 1.25], ["Killing Edge III", 1.25]]);
  assert.ok(Math.abs(d.exact - plain.exact * 1.25 ** 3) < 1e-6);
  // Amp ×2: each ×1.25 becomes ×2.5.
  const amped = computeDamage({ raw: 10, strRating: 1, targetPhase: "decision", amp: 2, mults: d.mults });
  assert.ok(Math.abs(amped.exact - 10 * 2.5 ** 3) < 1e-6);
  assert.equal(damageMultipliers(amped, "decision").filter((m) => m.key.startsWith("killing-edge")).every((m) => m.amped === 2.5), true);
});
