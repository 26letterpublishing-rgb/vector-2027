// Mechs (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter, phaseSeconds } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexDistance, hexCenter } from "../public/js/engine/hexgrid.js";
import { MECH_WEAPONS, MECHS } from "../public/js/engine/config.js";
import { catalogItem, deliverDue, wearItem, wornArmor } from "../public/js/engine/shop.js";
import { armorTrack } from "../public/js/engine/armor.js";

// John pilots (worn Mech) or stands next to a GM's Mech; OP holds.
function setup({ worn = true, johnRating = 3, opAt = { col: 3, row: 2 }, gmMech = null, johnAt = { col: 1, row: 2 } } = {}) {
  const board = createBoard({ cols: 10, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: johnRating });
  if (worn) {
    john.orders = [{ id: "o1", lines: [{ id: "titan-mk1", name: "Titan Frame Mk I", qty: 1, color: "Grey" }], arriveAt: 0 }];
    deliverDue(john, 1, () => "mech-uid");
    assert.equal(wearItem(john, "mech", "mech-uid").ok, true);
  }
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  if (gmMech) combat.placeMech(gmMech);
  combat.place("john", johnAt);
  combat.place("op", opAt);
  combat.begin();
  return { combat, john: combat.unit("john"), op: combat.unit("op") };
}

function untilDecides(combat, id, other = "op") {
  for (let t = 0; t < 400; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === id) return q;
    if (q?.type === "decision" && q.unitId === other) combat.hold(other);
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  throw new Error(`${id} never got a turn`);
}
function untilResolution(combat, other = "op") {
  for (let t = 0; t < 400 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === other) combat.hold(other);
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
const roll = (combat, value) => { const spec = combat.rollSpec(); combat.submitRoll(spec.sides.map((s) => Math.min(s, value))); };

test("a worn Mech: the pilot starts inside, with only the Mech's actions", () => {
  const { combat, john } = setup();
  assert.equal(combat.inMech(john), true);
  assert.equal(combat.state.mechs.length, 1);
  untilDecides(combat, "john");
  assert.deepEqual(combat.availableActions("john").map((a) => a.id), ["move", "rocket-feet", "mech-rockets", "minigun", "laser", "mech-exit"]);
  assert.equal(combat.choose("john", { id: "punch", targetId: "op" }).ok, false);
  // Armor: the Mech's 52 points come first.
  const track = armorTrack(wornArmor(john.character));
  assert.equal(track.length, 52);
  assert.deepEqual(track.slice(0, 11).map((p) => `${p.threshold}${p.shape[1]}`), [...Array(10).fill("25h"), "100h"]);
  assert.equal(catalogItem("titan-mk1").price, 25000);
});

test("Mech actions keep only ¼ of the pilot's speed-up; Move Speed 1; Rocket Feet 10", () => {
  const { combat, john } = setup({ johnRating: 8 });
  untilDecides(combat, "john");
  const t = combat.previewTiming("john", "mech-rockets");
  const c = john.character;
  const full = phaseSeconds(3, 8, 1);
  const quarter = phaseSeconds(3, 8, 1, 0.25);
  assert.ok(quarter > full, "less of a speed-up");
  assert.ok(Math.abs(t.preparation.seconds - quarter) < 1e-9);
  const minigun = combat.previewTiming("john", "minigun");
  assert.ok(Math.abs(minigun.execution.base - 1.5) < 1e-9, "three 0.5 s bursts");
  const two = hexCenter(combat.board, { col: 1, row: 4 });
  const walk = combat.previewTiming("john", "move", two);
  assert.ok(Math.abs(walk.execution.seconds - 6) < 0.05, "2 hexes at Move Speed 1 = 6 s");
  const feet = combat.previewTiming("john", "rocket-feet", two);
  assert.ok(Math.abs(feet.execution.seconds - 0.6) < 0.05, "Speed 10");
  assert.ok(Math.abs(feet.recovery.seconds - 3) < 1e-9);
  assert.ok(c);
});

test("nobody can stop on a Mech's hex", () => {
  const { combat, john, op } = setup();
  untilDecides(combat, "op", "john");
  const r = combat.choose("op", { id: "move", dest: { ...john.pos } });
  assert.equal(r.ok, false);
  assert.match(r.error, /Mech/);
  assert.ok(op);
});

test("attacks on a Mech: no Dodge, To-Hit vs 10 + Ordnance; Mech armor first", () => {
  const { combat, john } = setup({ opAt: { col: 2, row: 2 } });
  untilDecides(combat, "op", "john");
  assert.equal(combat.choose("op", { id: "punch", targetId: "john" }).ok, true);
  untilResolution(combat, "john");
  combat.chooseExertion(false);
  roll(combat, 1); // DEX 1d4s at 1: total far below 11
  assert.notEqual(combat.state.pending?.step, "defense-exertion", "no Dodge step");
  assert.ok(combat.state.log.some((e) => /Mech 11/.test(e.text)), "10 + Ordnance 1");
});

test("Enter Mech: an empty GM Mech next to you, 3/3/3 s, then you're inside", () => {
  const { combat, john } = setup({ worn: false, gmMech: { col: 2, row: 2 }, johnAt: { col: 1, row: 2 }, opAt: { col: 6, row: 2 } });
  assert.equal(combat.inMech(john), false);
  untilDecides(combat, "john");
  const enter = combat.availableActions("john").find((a) => a.id === "mech-enter");
  assert.ok(enter?.enabled);
  const t = combat.previewTiming("john", "mech-enter");
  assert.equal(t.preparation.base, 3);
  assert.equal(combat.choose("john", { id: "mech-enter" }).ok, true);
  untilDecides(combat, "john");
  assert.equal(combat.inMech(john), true);
  assert.equal(hexDistance(combat.hexOf(john), { col: 2, row: 2 }), 0, "moved onto the Mech's hex");
  // Exit: back out onto a free hex next to it, the Mech stays.
  assert.equal(combat.choose("john", { id: "mech-exit" }).ok, true);
  untilDecides(combat, "john");
  assert.equal(combat.inMech(john), false);
  assert.equal(combat.state.mechs[0].pilotId, null);
  assert.equal(hexDistance(combat.hexOf(john), { col: 2, row: 2 }), 1);
});

test("a fighter placed on a GM's Mech starts inside it", () => {
  const { combat, john } = setup({ worn: false, gmMech: { col: 1, row: 2 } });
  assert.equal(combat.inMech(john), true);
});

test("Minigun: 1-3 targets in the 60° cone, 3 bursts of 10 rounds, 5 separate 1d6 hits", () => {
  const { combat, john } = setup();
  untilDecides(combat, "john");
  const option = combat.availableActions("john").find((a) => a.id === "minigun");
  assert.deepEqual(option.targets, ["op"]);
  assert.equal(combat.choose("john", { id: "minigun", targets: ["op"] }).ok, true);
  const m = combat.mechOf(john);
  for (let burst = 1; burst <= 3; burst += 1) {
    const p = untilResolution(combat);
    assert.equal(p.profile.burstNo, burst);
    assert.equal(p.profile.mods.GUN, 5, "one target: +5");
    assert.equal(p.profile.modifier, 4, "−1 range (1 hex between, range 7)");
    combat.chooseExertion(false);
    roll(combat, 1);
    if (combat.state.pending?.step === "defense-exertion") { combat.chooseExertion(false); roll(combat, 4); }
    // A tie goes to the PC: finish the hit.
    if (combat.state.pending?.step === "poise-dodge") combat.answerPoise({});
    if (combat.state.pending?.step === "damage-confirm") { combat.confirmDamageRoll(0); roll(combat, 1); }
  }
  assert.equal(m.mag, 120);
  untilDecides(combat, "john");
});

test("Minigun: targets must fit in one 60° cone", () => {
  const board = createBoard({ cols: 10, rows: 6 });
  const fighters = ["a", "b", "c"].map((id) => makeDuelFighter({ id, name: id, team: id === "a" ? "pc" : "npc", rating: 1 }));
  const combat = new Combat({ board, fighters, rng: () => 0.25 });
  combat.place("a", { col: 4, row: 3 });
  combat.place("b", { col: 7, row: 3 }); // east
  combat.place("c", { col: 1, row: 3 }); // west
  combat.begin();
  const [a, b, c] = ["a", "b", "c"].map((id) => combat.unit(id));
  assert.equal(combat.coneFits(a, [b]), true);
  assert.equal(combat.coneFits(a, [b, c]), false, "opposite sides");
});

test("Minigun damage: each die lands as its own hit", () => {
  const { combat, john, op } = setup();
  untilDecides(combat, "john");
  combat.choose("john", { id: "minigun", targets: ["op"] });
  untilResolution(combat);
  combat.chooseExertion(false);
  roll(combat, 99);
  combat.chooseExertion(false);
  roll(combat, 1);
  while (combat.state.pending?.step && combat.state.pending.step !== "damage-confirm") {
    const st = combat.state.pending.step;
    if (st === "poise-dodge") combat.answerPoise({}); else break;
  }
  combat.confirmDamageRoll(0);
  const before = combat.state.log.length;
  roll(combat, 2);
  const hits = combat.state.log.slice(before).filter((e) => / dmg \(round /.test(e.text));
  assert.equal(hits.length, 5);
  assert.ok(op);
});

test("Triple Rockets: a rack of 3 volleys, the next loads 7 s after firing", () => {
  const { combat, john } = setup({ opAt: { col: 6, row: 2 } });
  const m = combat.mechOf(john);
  assert.equal(m.rack, 9);
  assert.equal(m.spare, 6);
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "mech-rockets", targetHex: { col: 6, row: 2 } }).ok, true);
  const p = untilResolution(combat);
  assert.equal(p.profile.volley, true);
  assert.equal(m.rack, 6);
  combat.chooseExertion(false);
  roll(combat, 99);
  assert.equal(combat.state.rockets.length, 3, "three rockets in flight");
  for (const r of combat.state.rockets) assert.ok(hexDistance(r.hex, { col: 6, row: 2 }) <= 3);
  const firedAt = combat.state.time;
  for (let t = 0; t < 400 && combat.state.time < firedAt + 7.2; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision") { if (q.unitId === "op") combat.hold("op"); else combat.hold("john"); }
    else if (q?.type === "resolution") {
      if (q.step === "damage-confirm" || q.step === "showstopper") combat.confirmDamageRoll(0);
      else if (q.step === "damage-roll") roll(combat, 1);
    }
    combat.advance(0.05);
  }
  assert.equal(m.rack, 9);
  assert.equal(m.spare, 3);
  const item = john.character.items.find((i) => i.mech);
  assert.equal(item.rockets, 12, "the item remembers what's left");
});

test("Laser Sword: reach 2, skips Shields; the dash adds +4 and doubles the dice", () => {
  const { combat, john } = setup({ opAt: { col: 3, row: 2 } });
  untilDecides(combat, "john");
  const laser = combat.availableActions("john").find((a) => a.id === "laser");
  assert.deepEqual(laser.targets, ["op"], "2 hexes away");
  const pf = combat.swordProfile(john.character, { dash: true });
  assert.equal(pf.modifier, 9);
  assert.equal(pf.damageDice.length, 12);
  assert.equal(pf.ignoresShields, true);
  const far = setup({ opAt: { col: 7, row: 2 } });
  untilDecides(far.combat, "john");
  assert.equal(far.combat.choose("john", { id: "laser", targetId: "op" }).ok, false, "too far without a dash");
  const r = far.combat.choose("john", { id: "laser", targetId: "op", dashHex: { col: 5, row: 2 } });
  assert.equal(r.ok, true, r.error);
  assert.equal(far.john.action.timing.preparation > 3, true, "+3 s to fly");
  untilResolution(far.combat);
  assert.equal(hexDistance(far.combat.hexOf(far.john), { col: 5, row: 2 }), 0, "landed");
  assert.equal(far.combat.state.pending.profile.dash, true);
});

test("Shields don't stop the Laser Sword", () => {
  const { combat, john, op } = setup({ opAt: { col: 2, row: 2 } });
  op.character.items = [{ uid: "h", kind: "Item", slot: "head", amount: 1, points: [{ shape: "shield", threshold: 500 }] }];
  op.character.worn = { head: "h" };
  untilDecides(combat, "john");
  combat.choose("john", { id: "laser", targetId: "op" });
  untilResolution(combat);
  combat.chooseExertion(false);
  roll(combat, 99);
  combat.chooseExertion(false);
  roll(combat, 1);
  if (combat.state.pending?.step === "poise-dodge") combat.answerPoise({});
  combat.confirmDamageRoll(0);
  roll(combat, 8);
  assert.ok(op.character.hp.stability < 10 || op.defeated, "the hit got through the 500 Shield");
  assert.equal(op.character.items[0].points[0].broken, undefined, "and the Shield is untouched");
  assert.ok(MECH_WEAPONS["mech-sword"] && MECHS["titan-mk1"]);
});

test("Reset Combat: the worn Mech goes home with its owner", () => {
  const { combat, john } = setup();
  combat.reset();
  assert.equal(combat.state.mechs.length, 0);
  assert.equal(john.character.mechArmor, undefined);
  assert.equal(john.mechId, null);
});
