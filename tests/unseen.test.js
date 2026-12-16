// Unseen Movement (Ghostwalker, Jason 2026-12-16).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter, hexAt, sameHex } from "../public/js/engine/hexgrid.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { lottery } from "../public/js/engine/abilities.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { seenUnits, unseenSeconds } from "../public/js/engine/unseen.js";

function duel() {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 });
  john.abilities = [{ id: "ge:unseen-movement", name: "Unseen Movement" }];
  john.attributes.NUL = { dice: dicePoolForRating(13), visible: true }; // Null 13: up to 16.25 s
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 2 }); // next to (1,1) and (1,2)
  combat.begin();
  return combat;
}
function run(combat, seconds) {
  for (let t = 0; t < seconds - 1e-9; t += 0.05) {
    if (combat.state.pending?.type === "decision" && combat.state.pending.commandRemaining != null) combat.state.pending.commandRemaining = combat.state.pending.commandTotal;
    combat.advance(Math.min(0.05, seconds - t));
  }
}
const hexOf = (combat, id) => hexAt(combat.board, combat.unit(id).pos);

test("Unseen Movement: balls by Null 13/14/15/16, Ghostwalkers only", () => {
  const g = createCharacter({ id: "t", name: "T", race: "Human", className: "Ghostwalker", skills: ["Athletics", "Brawn", "Melee", "Firearms"] });
  const balls = () => lottery(g).find((e) => e.id === "ge:unseen-movement")?.balls || 0;
  for (const [rating, want] of [[12, 0], [13, 1], [14, 2], [15, 4], [16, 8]]) {
    g.attributes.NUL.dice = dicePoolForRating(rating);
    assert.equal(balls(), want, `Null ${rating}`);
  }
  const d = createCharacter({ id: "d", name: "D", race: "Human", className: "Drone Shepherd", skills: ["Athletics", "Brawn", "Melee", "Firearms"] });
  d.cybernetics = { "ghost-eye": 1 };
  d.attributes.NUL = { dice: dicePoolForRating(16), visible: true };
  assert.ok(!lottery(d).some((e) => e.id === "ge:unseen-movement"), "Ghost Eyes alone aren't enough");
});

// John moves 3 hexes down (1,1) → (1,4) while OP Holds. Returns once John is hidden.
function moveUntilHidden(combat, dest = { col: 1, row: 4 }) {
  const john = combat.unit("john");
  assert.equal(combat.choose("john", { id: "move", dest: hexCenter(combat.board, dest) }).ok, true);
  const seenOnTheWay = [];
  for (let i = 0; i < 200 && !john.unseen && john.action?.id === "move"; i += 1) {
    if (combat.state.pending?.unitId === "op") combat.hold("op");
    run(combat, 0.05);
    if (!john.unseen) seenOnTheWay.push(hexOf(combat, "john"));
  }
  return seenOnTheWay;
}

test("Unseen Movement: everyone sees the first hex of the Move; after the second hex they see you 1 hex from the start", () => {
  const combat = duel();
  run(combat, 16.8);
  const john = combat.unit("john");
  const onTheWay = moveUntilHidden(combat);
  assert.ok(onTheWay.some((h) => sameHex(h, { col: 1, row: 2 })), "still seen walking through the second hex");
  assert.ok(john.unseen, "hidden once they leave the second hex");
  assert.ok(sameHex(hexAt(combat.board, john.unseen.pos), { col: 1, row: 2 }), "seen 1 hex from where they started");
  assert.ok(sameHex(hexOf(combat, "john"), { col: 1, row: 3 }), "really on the third hex");
  // Everyone else's screen draws John 1 hex out; John's own screen shows the real spot
  assert.ok(sameHex(hexAt(combat.board, seenUnits(combat.state.units, null).find((u) => u.id === "john").pos), { col: 1, row: 2 }));
  assert.equal(seenUnits(combat.state.units, "john").find((u) => u.id === "john").pos, john.pos);
  // More movement keeps them hidden at that spot
  run(combat, 3);
  assert.ok(sameHex(hexOf(combat, "john"), { col: 1, row: 4 }));
  assert.ok(sameHex(hexAt(combat.board, john.unseen.pos), { col: 1, row: 2 }));
});

test("Unseen Movement: before they're hidden, others don't see where the Move is going", () => {
  const combat = duel();
  run(combat, 16.8);
  combat.choose("john", { id: "move", dest: hexCenter(combat.board, { col: 1, row: 4 }) });
  const john = combat.unit("john");
  const shown = seenUnits(combat.state.units, null).find((u) => u.id === "john");
  assert.equal(shown.action.path, null);
  assert.deepEqual(shown.action.to, john.pos);
  assert.ok(seenUnits(combat.state.units, "john").find((u) => u.id === "john").action.to.y > john.pos.y + 100, "John sees his own path");
});

test("Unseen Movement: a Move of 1 hex hides nothing", () => {
  const combat = duel();
  run(combat, 16.8);
  const onTheWay = moveUntilHidden(combat, { col: 1, row: 2 });
  assert.ok(onTheWay.length);
  assert.equal(combat.unit("john").unseen, null);
  assert.ok(sameHex(hexOf(combat, "john"), { col: 1, row: 2 }));
});

test("Unseen Movement: it lasts at most Null × 1.25 seconds", () => {
  const combat = duel();
  run(combat, 16.8);
  const john = combat.unit("john");
  moveUntilHidden(combat);
  const from = combat.state.time;
  assert.equal(unseenSeconds(john), 13 * 1.25);
  const events = [];
  combat.on((e) => events.push(e));
  for (let i = 0; i < 1000 && john.unseen; i += 1) {
    for (const id of ["john", "op"]) if (combat.state.pending?.unitId === id) combat.hold(id);
    run(combat, 0.05);
  }
  assert.equal(john.unseen, null, "it ran out");
  assert.ok(Math.abs(combat.state.time - from - 16.25) < 0.1, `ran out after ${(combat.state.time - from).toFixed(2)} s`);
  assert.ok(combat.state.log.some((e) => e.text.includes("runs out")));
  assert.ok(events.some((e) => e.type === "unseen-reveal" && e.why === "time" && e.moved));
});

// Hidden by hand: John's real spot is (1,4), everyone sees him on (1,1) next to OP.
function hiddenNextToOp(combat) {
  const john = combat.unit("john");
  john.unseen = { pos: hexCenter(combat.board, { col: 1, row: 1 }), facing: 0, until: combat.state.time + 100 };
  john.pos = hexCenter(combat.board, { col: 1, row: 4 });
  return john;
}

test("Unseen Movement: a hit on the old spot deals no damage and reveals; a miss keeps them hidden", () => {
  for (const hit of [true, false]) {
    const combat = duel();
    const events = [];
    combat.on((e) => events.push(e));
    run(combat, 16.8);
    combat.hold("john");
    const john = hiddenNextToOp(combat);
    for (let i = 0; i < 100 && combat.state.pending?.unitId !== "op"; i += 1) run(combat, 0.05);
    assert.ok(combat.availableActions("op").find((a) => a.id === "punch")?.targets?.includes("john"), "OP aims at the old spot");
    assert.equal(combat.choose("op", { id: "punch", targetId: "john" }).ok, true);
    for (let i = 0; i < 200 && combat.state.pending?.type !== "resolution"; i += 1) run(combat, 0.05);
    const hp = { ...john.character.hp };
    if (combat.state.pending?.step === "attack-exertion") combat.chooseExertion(false);
    combat.submitRoll(hit ? [4, 4] : [1, 1]);
    if (combat.state.pending?.step === "defense-exertion") combat.chooseExertion(false);
    combat.submitRoll(hit ? [1, 1] : [4, 4]);
    if (combat.state.pending?.step === "sidestep") combat.answerSidestep(null);
    assert.deepEqual(john.character.hp, hp, "no damage");
    if (hit) {
      assert.equal(john.unseen, null, "revealed");
      assert.ok(combat.state.log.some((e) => e.text.includes("nobody there")));
      assert.ok(events.some((e) => e.type === "unseen-reveal" && e.moved));
    } else assert.ok(john.unseen, "a miss keeps them unseen");
  }
});

test("Unseen Movement: damage or fire reveals", () => {
  const combat = duel();
  run(combat, 16.8);
  const john = hiddenNextToOp(combat);
  const damage = { applied: 5, exact: 5, str: 1, crit: 1, extra: 1, power: 1, momentum: 1, show: 1, phase: 1 };
  combat.dealDamage(combat.unit("op"), john, damage, { results: [5], raw: 5, pf: { kind: "gun", damageAttr: "PER" }, critical: false, targetPhase: null });
  assert.equal(john.unseen, null);
  hiddenNextToOp(combat);
  combat.setOnFire(john, 1);
  assert.equal(john.unseen, null);
});

test("Unseen Movement: without the Ability a Move hides nothing", () => {
  const combat = duel();
  combat.unit("john").character.abilities = [];
  run(combat, 16.8);
  moveUntilHidden(combat);
  assert.equal(combat.unit("john").unseen, null);
});

test("Unseen Movement: choosing an action that isn't a move shows them", () => {
  const combat = duel();
  run(combat, 16.8);
  const john = combat.unit("john");
  john.unseen = { pos: { ...john.pos }, facing: 0 }; // as if a Move had just finished here
  assert.equal(combat.choose("john", { id: "punch", targetId: "op" }).ok, true);
  assert.equal(john.unseen, null);
});

test("Unseen Movement: Hold and Resume keep them hidden (Jason 2026-12-16)", () => {
  const combat = duel();
  run(combat, 16.8);
  const john = combat.unit("john");
  john.unseen = { pos: { ...john.pos }, facing: 0 }; // as if a Move had just finished here
  assert.equal(combat.hold("john").ok, true);
  assert.ok(john.unseen, "Hold doesn't show them");
  assert.equal(combat.resumeHold("john").ok, true);
  assert.ok(john.unseen, "Resume doesn't show them");
});
