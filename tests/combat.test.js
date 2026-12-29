// Combat flow checks for the John Doe vs OP Johnson duel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, decisionSpeed } from "../public/js/engine/rules.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";

function duel({ johnRating = 1, opRating = 1, johnHex = { col: 1, row: 1 }, opHex = { col: 2, row: 1 } } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: johnRating });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: opRating });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", johnHex);
  combat.place("op", opHex);
  combat.begin();
  return combat;
}

// Advance combat time without the Command Window running out.
function run(combat, seconds) {
  const step = 0.05;
  for (let t = 0; t < seconds - 1e-9; t += step) {
    if (combat.state.pending?.type === "decision" && combat.state.pending.commandRemaining != null) {
      combat.state.pending.commandRemaining = combat.state.pending.commandTotal;
    }
    combat.advance(Math.min(step, seconds - t));
  }
}

function rollThrough(combat, { attack, defense, damage }) {
  const p = () => combat.state.pending;
  if (p().step === "attack-exertion") combat.chooseExertion(false);
  combat.submitRoll(attack);
  if (p()?.step === "defense-exertion") combat.chooseExertion(false);
  combat.submitRoll(defense);
  if (p()?.step === "damage-confirm") combat.confirmDamageRoll();
  if (p()?.step === "damage-roll") combat.submitRoll(damage);
}

test("Begin Combat: both meters start at 0% and fill on the Decision curve (Rating 1 = 16.7 s)", () => {
  const combat = duel();
  run(combat, 16.6);
  assert.equal(combat.state.pending, null);
  const fill = 100 / decisionSpeed(combat.unit("john").character);
  assert.ok(Math.abs(combat.unit("john").atb - (100 * 16.6) / fill) < 1e-6, "meter fills linearly over the fill time");
  run(combat, 0.2);
  assert.equal(combat.state.pending.type, "decision");
  assert.equal(combat.state.pending.unitId, "john", "PC goes first on a tie");
  assert.deepEqual(combat.state.queue, ["john", "op"]);
});

test("Melee shows only when a target is in the same or an adjacent hex", () => {
  const near = duel();
  assert.ok(near.availableActions("john").some((a) => a.id === "punch"));
  const far = duel({ opHex: { col: 5, row: 3 } });
  assert.deepEqual(far.availableActions("john").filter((a) => a.enabled).map((a) => a.id), ["move"]);
  const same = duel({ opHex: { col: 1, row: 1 } });
  const labels = same.availableActions("john").map((a) => `${a.label}:${a.enabled}`);
  // Tackle, Detain and Disarm (the Wrestle moves) appear only once unlocked.
  assert.deepEqual(labels, ["Move:true", "Melee:true", "First Aid:false"]); // always there (Jason, 2026-12-28)
});

test("a Punch resolves after Preparation + Execution and applies damage", () => {
  const combat = duel();
  // WIL 2 gives John 1 Exertion (WIL ÷ 2).
  const jw = combat.unit("john").character;
  jw.attributes.WIL = { dice: [4, 4], visible: true };
  jw.exertion = { max: 1, current: 1 };
  run(combat, 16.8);
  assert.equal(combat.choose("john", { id: "punch" }).ok, true);
  assert.equal(combat.state.pending.unitId, "op");
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 0, row: 2 }) }); // walking past John
  combat.unit("op").action.timing.execution = 30; // test shortcut: a slow walk, so OP is still moving (and in reach) when the punch lands
  run(combat, 4.01);
  const p = combat.state.pending;
  assert.equal(p.type, "resolution");
  assert.equal(p.step, "attack-exertion", "the attacker is prompted (Roll for Me) before the To-Hit dice");
  assert.equal(combat.rollSpec(), null, "no dice until Roll for Me");
  combat.chooseExertion(true); // Roll for Me with Exertion ticked
  assert.equal(combat.unit("john").character.exertion.current, 0);
  assert.deepEqual(combat.rollSpec().sides, [4, 12], "Exertion adds a d12");
  combat.submitRoll([4, 9]);
  assert.equal(p.attack.check.total, 9 + 4 + 1 + 2);
  // OP is mid-move (Execution): Dodge -2, x1.5 damage, interrupted.
  assert.equal(p.targetPhase, "execution");
  assert.equal(p.step, "defense-exertion", "the defender is always prompted before their Dodge");
  combat.chooseExertion(false);
  combat.submitRoll([2]);
  assert.equal(p.defense.check.total, 2 + 1 - 2);
  assert.equal(p.outcome.critical, true);
  assert.equal(p.step, "damage-confirm", "damage waits for Roll for Me");
  assert.equal(combat.rollSpec(), null, "no dice until confirmed");
  combat.confirmDamageRoll();
  combat.submitRoll([3]);
  // 3 x STR 1 x crit 2 x 1.5 = 9 -> threshold 2 (half of d4 x 1): five circles erased.
  assert.equal(combat.unit("op").character.hp.stability, 5);
  assert.equal(combat.unit("op").phase, "decision");
  assert.equal(combat.unit("op").atb, 0, "interrupted: Decision reset to 0%");
  assert.equal(combat.unit("john").phase, "recovery");
  assert.equal(combat.unit("john").character.exertion.current, 0);
});

test("a Punch whose target moved out of reach misses and still owes full Recovery", () => {
  const combat = duel();
  run(combat, 16.8);
  combat.choose("john", { id: "punch" });
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 5, row: 1 }) });
  combat.unit("op").pos = hexCenter(combat.board, { col: 5, row: 1 }); // test shortcut: OP is far away
  combat.unit("op").action.from = { ...combat.unit("op").pos };
  run(combat, 4.01);
  assert.equal(combat.state.pending, null);
  assert.equal(combat.unit("john").phase, "recovery");
  assert.equal(combat.unit("john").action.timing.recovery, 1);
  assert.ok(combat.state.log.some((e) => e.text.includes("moved out of reach")));
});

test("simultaneous Punches both resolve, even if the first one is a knockout", () => {
  const combat = duel({ johnRating: 16, opRating: 16 });
  run(combat, 2.05); // Rating 16 fills in 2.0 s
  combat.choose("john", { id: "punch" });
  combat.choose("op", { id: "punch" });
  combat.unit("john").character.hp = { stability: 0, core: 1 };
  combat.unit("op").character.hp = { stability: 0, core: 1 };
  run(combat, 0.71); // Rating 16 Punch: Prep 0.35 + Exec 0.35
  assert.equal(combat.state.pending.attackerId, "john", "PC's event is processed first");
  const big = { attack: [10, 10, 10, 10], defense: [1, 1, 1, 1], damage: [6, 6, 6, 6] }; // Core (4 lost ✕) now comes off damage too
  rollThrough(combat, big);
  assert.equal(combat.unit("op").defeated, true);
  assert.equal(combat.state.pending.attackerId, "op", "OP's simultaneous punch still resolves");
  assert.equal(combat.state.pending.targetPhase, "execution", "John is still at the end of Execution, not in Recovery");
  rollThrough(combat, big);
  assert.equal(combat.unit("john").defeated, true);
  assert.equal(combat.state.victory, "draw");
});

test("simultaneous Punches: both defend at Execution and both then enter Recovery", () => {
  const combat = duel();
  run(combat, 16.8);
  combat.choose("john", { id: "punch" });
  combat.choose("op", { id: "punch" });
  run(combat, 4.01);
  rollThrough(combat, { attack: [1], defense: [4], damage: [1] }); // John misses
  const p = combat.state.pending;
  assert.equal(p.attackerId, "op");
  assert.equal(p.targetPhase, "execution");
  assert.equal(combat.unit("john").phase, "execution", "John waits at the end of Execution");
  rollThrough(combat, { attack: [1], defense: [4], damage: [1] });
  assert.equal(combat.unit("john").phase, "recovery");
  assert.equal(combat.unit("op").phase, "recovery");
});

test("Recovery target takes double damage and Dodge drops its highest die", () => {
  const combat = duel({ opRating: 2 });
  run(combat, 16.8);
  // John ready first (OP has speed 4 and was ready at 25s); make OP punch, then hit OP in Recovery.
  const op = combat.unit("op");
  op.phase = "recovery"; op.elapsed = 0; op.ready = false; op.action = { id: "punch", timing: { preparation: 0.3, execution: 0.5, recovery: 100 } };
  combat.state.queue = ["john"];
  combat.state.pending = { type: "decision", unitId: "john", commandTotal: 20, commandRemaining: 20, expired: false };
  combat.choose("john", { id: "punch" });
  run(combat, 4.01);
  rollThrough(combat, { attack: [4], defense: [4, 1], damage: [4] });
  const p = combat.state.log.filter((e) => e.text.includes("Dodge")).pop();
  assert.ok(p.text.includes("RECOVERY -2, drop high die"));
  // Dodge: 1 + Dodge 1 - 2 = 0; To-Hit 7 -> crit. 4 x 2 crit x 2 recovery = 16 vs threshold 2x(4/2)=4 -> 4 marks.
  assert.equal(op.character.hp.stability, 6);
  assert.equal(op.phase, "recovery", "Recovery is not interrupted");
});

test("Command Window expiry: others run at 0.2x, then the PC's turn is lost", () => {
  const combat = duel({ opRating: 1 });
  run(combat, 16.8);
  combat.state.queue = ["john"]; // OP already acting: put OP in a long Preparation
  const op = combat.unit("op");
  op.ready = false; op.phase = "preparation"; op.elapsed = 0;
  op.action = { id: "punch", targetId: "john", timing: { preparation: 1, execution: 0.5, recovery: 1 } };
  combat.state.pending.commandRemaining = 20;
  combat.advance(20); // John's 20 s Command Window runs out (real time)
  assert.equal(combat.state.pending.expired, true);
  assert.equal(op.elapsed, 0, "no combat time passed while John was deciding");
  combat.advance(1); // 1 real second -> 0.2 combat seconds for OP
  assert.ok(Math.abs(op.elapsed - 0.2) < 1e-6);
  assert.equal(combat.unit("john").atb, 100, "John can still act until the next event");
  combat.advance(4.1); // OP's Preparation ends -> John interrupted
  assert.equal(combat.unit("john").atb, 0);
  assert.equal(combat.unit("john").ready, false);
  assert.ok(combat.state.log.some((e) => e.text === "John Doe's action was interrupted!"));
});

test("Move: arrival lets the character act immediately; stopping early leaves Decision at 99%", () => {
  const combat = duel({ opHex: { col: 6, row: 3 } });
  run(combat, 16.8);
  combat.choose("john", { id: "move", dest: hexCenter(combat.board, { col: 2, row: 1 }) });
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 6, row: 1 }) });
  // 1 hex at Move Speed 2 = 1.5 s travel + 0.1 s prep.
  run(combat, 1.0);
  assert.equal(combat.stopMove("op"), true);
  assert.equal(combat.unit("op").atb, 99);
  run(combat, 0.2); // the last 1% at speed 6 takes about 0.17 s
  assert.equal(combat.state.pending?.unitId, "op");
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 6, row: 3 }) });
  run(combat, 0.45); // John arrives at 1.6 s and may act immediately
  assert.equal(combat.state.pending?.unitId, "john");
  assert.equal(combat.unit("john").atb, 100);
  assert.deepEqual(combat.hexOf(combat.unit("john")), { col: 2, row: 1 });
});

test("Hold: meter waits at 99%, turn passes, Resume keeps the remaining Command Window", () => {
  const combat = duel();
  run(combat, 16.8);
  combat.state.pending.commandRemaining = 12.5;
  assert.equal(combat.hold("john").ok, true);
  const john = combat.unit("john");
  assert.equal(john.atb, 99);
  assert.equal(combat.state.pending.unitId, "op", "OP's turn comes up");
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 5, row: 3 }) });
  run(combat, 3);
  assert.equal(john.atb, 99, "meter stays at 99% while holding");
  assert.equal(combat.state.pending, null);
  combat.resumeHold("john");
  run(combat, 0.2);
  assert.equal(combat.state.pending.unitId, "john");
  assert.equal(combat.state.pending.commandRemaining, 12.5);
});

test("GM Pause freezes the clock and Command Window; Resume continues", () => {
  const combat = duel();
  run(combat, 5);
  combat.pause();
  const before = combat.state.time;
  combat.advance(10);
  assert.equal(combat.state.time, before);
  assert.equal(combat.choose("john", { id: "move" }).ok, false);
  combat.resume();
  combat.advance(1);
  assert.ok(combat.state.time > before);
});

test("characters face where they walk, then turn to the nearest enemy", () => {
  const combat = duel({ johnHex: { col: 1, row: 1 }, opHex: { col: 6, row: 1 } });
  run(combat, 16.8);
  const john = combat.unit("john");
  const dest = hexCenter(combat.board, { col: 1, row: 3 }); // straight down (south)
  combat.choose("john", { id: "move", dest });
  assert.ok(Math.abs(john.facing - 90) < 1e-6, "walking south faces 90° (sprites face east at 0°)");
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 6, row: 2 }) });
  run(combat, 1.7); // OP arrives first and is up again
  assert.equal(combat.state.pending?.unitId, "op");
  combat.hold("op");
  run(combat, 1.6); // John arrives at 3.1 s
  const op = combat.unit("op");
  const expected = Math.atan2(op.pos.y - john.pos.y, op.pos.x - john.pos.x) * 180 / Math.PI;
  assert.ok(Math.abs(john.facing - expected) < 1, "after arriving, John faces OP");
});

test("Reset Combat restores HP and Exertion and asks for new placement", () => {
  const combat = duel();
  combat.unit("op").character.hp = { stability: 0, core: 3 };
  combat.unit("john").character.attributes.WIL = { dice: [4, 4], visible: true }; // WIL 2: 1 Exertion
  combat.unit("john").character.exertion.current = 0;
  combat.reset();
  assert.equal(combat.state.status, "setup");
  assert.deepEqual(combat.unit("op").character.hp, { stability: 10, core: 10 });
  assert.equal(combat.unit("john").character.exertion.current, 1);
  assert.equal(combat.unit("john").pos, null);
  assert.equal(combat.canBegin(), false);
});

test("armor takes a Punch before HP: OP in a Hoodie (5S 5S 2S) loses a Shell, not HP", async () => {
  const { placeOrder, deliverDue, wearItem } = await import("../public/js/engine/shop.js");
  const combat = duel();
  const op = combat.unit("op").character;
  op.karma = 7;
  placeOrder(op, [{ id: "hoodie", qty: 1, color: "Grey" }], 0);
  deliverDue(op, 1e9);
  wearItem(op, "chest", op.items[0].uid);
  const events = [];
  combat.on((e) => { if (e.type === "damage") events.push(e); });
  run(combat, 16.8);
  combat.choose("john", { id: "punch" });
  combat.choose("op", { id: "move", dest: hexCenter(combat.board, { col: 0, row: 2 }) });
  combat.unit("op").action.timing.execution = 30;
  run(combat, 4.01);
  combat.chooseExertion(true);
  combat.submitRoll([4, 9]);
  combat.chooseExertion(false);
  combat.submitRoll([2]);
  combat.confirmDamageRoll();
  combat.submitRoll([3]); // 9 damage, as in the test above
  // 9 breaks the first 5S (4 left); the second 5S absorbs the 4. No HP lost.
  assert.deepEqual(op.items[0].points.map((p) => Boolean(p.broken)), [true, false, false]);
  assert.equal(op.hp.stability, 10);
  assert.equal(events.at(-1).armor.broke.length, 1);
  assert.equal(events.at(-1).armor.through, 0);
  // Only HP damage interrupts (Jason): OP keeps walking.
  assert.equal(combat.unit("op").phase, "execution");
});