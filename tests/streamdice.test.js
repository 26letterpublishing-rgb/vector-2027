// Stream overlay (stream-overlay.html, 2026-12-18): every thrown roll goes out as a "dice-roll" event with the dice,
// the faces and the roll reveal, so the overlay can throw the same dice over the roller's camera.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function setup() {
  const board = createBoard({ cols: 10, rows: 5 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 4 })];
  const combat = new Combat({ board, fighters, rng: () => 0.5 });
  combat.place("john", { col: 2, row: 2 });
  combat.place("op", { col: 3, row: 2 });
  combat.begin();
  return combat;
}

test("a punch announces the To-Hit, the Dodge and the damage dice", () => {
  const combat = setup();
  const seen = [];
  combat.on((e) => { if (e.type === "dice-roll") seen.push(e); });
  for (let t = 0; t < 400 && !seen.some((e) => e.damage); t += 0.05) {
    const p = combat.state.pending;
    if (!p) { combat.advance(0.05); continue; }
    if (p.type === "decision") { if (p.unitId === "john") combat.choose("john", { id: "punch", targetId: "op" }); else combat.hold(p.unitId); continue; }
    if (p.step.endsWith("exertion")) combat.chooseExertion(false);
    else if (p.step === "damage-confirm") combat.confirmDamageRoll();
    else if (p.step === "attack-roll") combat.submitRoll(combat.rollSpec().sides.map(() => 5));
    else if (p.step === "defense-roll") combat.submitRoll(combat.rollSpec().sides.map(() => 1));
    else if (p.step === "damage-roll") combat.submitRoll(combat.rollSpec().sides.map(() => 3));
    else if (p.step?.startsWith("poise")) combat.answerPoise({});
    else if (p.step === "showstopper") combat.setShowstopper(1);
    else combat.advance(0.05);
  }
  const hit = seen.find((e) => e.unitId === "john" && !e.damage);
  const dodge = seen.find((e) => e.unitId === "op");
  const dmg = seen.find((e) => e.damage);
  assert.ok(hit && dodge && dmg, `rolls seen: ${seen.map((e) => e.purpose).join(", ")}`);
  for (const e of [hit, dodge, dmg]) {
    assert.equal(e.sides.length, e.results.length);
    assert.ok(e.sides.length > 0);
  }
  assert.ok(hit.results.every((v) => v === 5));
  assert.equal(hit.readout.total, hit.total);
  assert.ok(Array.isArray(hit.readout.kept));
  assert.equal(dmg.readout, null); // damage has its own show: no roll reveal
});

test("a typed-in total (physical dice) announces nothing", () => {
  const combat = setup();
  const seen = [];
  combat.on((e) => { if (e.type === "dice-roll") seen.push(e); });
  combat.announceDice([]);
  assert.equal(seen.length, 0);
});
