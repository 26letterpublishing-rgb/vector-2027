// Bug hunt, round six (2026-12-23).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { packFight, readFight, restoreFight } from "../public/js/engine/fightsave.js";

const fighter = (id, team) => makeDuelFighter({ id, name: id.toUpperCase(), team, rating: 4 });
function fight(freeForAll = false) {
  const cb = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [fighter("a", "pc"), fighter("b", "pc"), fighter("o", "npc")], rng: () => 0.5, freeForAll });
  cb.place("a", { col: 1, row: 2 }); cb.place("b", { col: 1, row: 3 }); cb.place("o", { col: 12, row: 2 });
  cb.begin();
  return cb;
}

test("a phone knows who is on whose side: the mode travels in the state", () => {
  for (const ffa of [false, true]) {
    const gm = fight(ffa);
    const phone = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [], freeForAll: true });
    phone.state = JSON.parse(JSON.stringify(gm.state));
    assert.equal(phone.freeForAll, ffa);
    assert.equal(phone.isEnemy(phone.unit("a"), phone.unit("b")), ffa);
    assert.equal(phone.isEnemy(phone.unit("a"), phone.unit("o")), true);
  }
});

test("a fight saved before the state had the mode keeps the page's own", () => {
  const cb = fight(true), saved = readFight(packFight(cb));
  delete saved.state.freeForAll;
  const again = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [], freeForAll: true });
  restoreFight(again, saved);
  assert.equal(again.freeForAll, true);
});

test("someone who burns down on their own turn gives it up; the others go on", () => {
  const cb = fight();
  for (let i = 0; i < 4000 && cb.state.pending?.unitId !== "a"; i++) { if (cb.state.pending) cb.hold(cb.state.pending.unitId); cb.advance(0.05); }
  const a = cb.unit("a");
  assert.equal(cb.state.pending.unitId, "a");
  cb.defeat(a, "o");
  assert.equal(cb.state.pending, null);
  if (cb.state.deathChoices?.length) cb.deathChoice("a", "knockout");
  let next = null;
  for (let i = 0; i < 2000 && !next; i++) { cb.advance(0.05); next = cb.state.pending?.unitId || null; }
  assert.ok(["b", "o"].includes(next));
});

test("Detain, Disarm and Break Free say what they really roll", () => {
  const cb = fight(), a = cb.unit("a"), o = cb.unit("o");
  const say = (profile) => { cb.state.pending = { type: "resolution", step: "attack-exertion", attackerId: "a", targetId: "o", profile, attack: { exertion: 0 }, defense: { exertion: 0 } }; return cb.rollDescription(); };
  assert.match(say(cb.detainProfile(1)), /^DEX .*Brawn \+/);
  assert.match(say(cb.detainProfile(2)), /^STR .*Brawn \+/);
  assert.match(say(cb.breakFreeProfile()), /^STR .*Break Free \+/);
  assert.match(say(cb.disarmProfile(a, o)), /^DEX .*Disarm \+/);
  for (const p of [cb.detainProfile(1), cb.breakFreeProfile()]) assert.doesNotMatch(say(p), /Punch|Melee/);
});
