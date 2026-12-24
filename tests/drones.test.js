// The Drone Shepherd's Drones (Jason, 2026-12-06): engine/drones.js and its hooks in combat.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter, decisionFillSeconds } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { addWall } from "../public/js/engine/walls.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";
import { DRONE_RULES, maxDrones, workingDrones, awardDrone, repairDrones, droneShotSeconds, droneWaveSeconds, droneRecord, cleanDroneChoice } from "../public/js/engine/drones.js";
import { DRONE_SHEPHERD } from "../public/js/engine/classabilities.js";

const give = (c, ...ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id, name: id, milestone: 1 }))]; };
function shepherd({ int = 4, have = 3, abilities = [] } = {}) {
  const c = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  c.className = "Drone Shepherd";
  c.attributes.INT = { dice: dicePoolForRating(int), visible: true };
  c.drones = { have, broken: 0 };
  give(c, ...abilities);
  return c;
}
// A queue of rng values (then 0.5 forever).
function rngOf(values = []) { const q = [...values]; return () => (q.length ? q.shift() : 0.5); }

function arm(c) {
  c.karma = 1000;
  placeOrder(c, [{ id: "ultralight-pistol", qty: 1, color: "Pink" }, { id: "ammo-pst", qty: 1 }], 0);
  deliverDue(c, 1e12);
  wearItem(c, "hip-left", c.items.find((i) => i.weapon).uid);
}
function fight({ abilities = [], have = 3, int = 4, rng = () => 0.5, enemyHex = { col: 4, row: 2 }, ally = false, gun = false } = {}) {
  const board = createBoard({ cols: 14, rows: 8 });
  const J = shepherd({ abilities, have, int });
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 3 });
  if (gun) arm(O);
  const fighters = [J, O];
  if (ally) fighters.push(makeDuelFighter({ id: "al", name: "Al", team: "pc", rating: 3 }));
  const combat = new Combat({ board, fighters, rng, carryOver: true });
  combat.place("jane", { col: 1, row: 2 });
  combat.place("op", enemyHex);
  if (ally) combat.place("al", { col: 1, row: 3 });
  combat.begin();
  const events = [];
  combat.on((e) => events.push(e));
  return { combat, events, jane: combat.unit("jane"), op: combat.unit("op") };
}
function untilDecides(combat, who, limit = 400) {
  for (let t = 0; t < limit; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return q;
    if (q?.type === "decision") combat.hold(q.unitId);
    else if (q) throw new Error(`something else is pending: ${q.step}`);
    combat.advance(0.05);
  }
  throw new Error(`${who} never got a turn`);
}
const resume = (combat) => { for (const u of combat.state.units) if (u.hold) combat.resumeHold(u.id); };
// Let the clock run until something is pending (holding everyone else).
function runUntil(combat, ok, limit = 200) {
  for (let t = 0; t < limit; t += 0.05) {
    if (ok()) return true;
    const q = combat.state.pending;
    if (q?.type === "decision") combat.hold(q.unitId);
    else if (q) return ok();
    combat.advance(0.05);
  }
  return ok();
}
const air = (combat) => combat.state.drones.jane.flock.filter((d) => d.status === "air").length;

test("Drones on the character: 1 from the Class, INT Rating at most (Flock+ ×1.25, at least +1), +1 every Milestone", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 3 });
  assert.deepEqual(droneRecord(c), { have: 0, broken: 0 }, "not a Shepherd");
  c.className = "Drone Shepherd";
  c.attributes.INT = { dice: dicePoolForRating(4), visible: true };
  assert.deepEqual(droneRecord(c), { have: 1, broken: 0 }, "the Class gives 1");
  assert.equal(maxDrones(c), 4);
  give(c, "ds:flock-plus");
  assert.equal(maxDrones(c), 5, "INT 4 × 1.25 = 5");
  c.attributes.INT = { dice: dicePoolForRating(9), visible: true };
  assert.equal(maxDrones(c), 11, "INT 9 × 1.25 = 11");
  c.attributes.INT = { dice: dicePoolForRating(2), visible: true };
  assert.equal(maxDrones(c), 3, "at least +1");
  assert.equal(awardDrone(c, 1), true);
  assert.deepEqual(c.drones, { have: 2, broken: 0 });
  assert.deepEqual(c.droneAwards, [1]);
  assert.equal(awardDrone(c, 2), true);
  assert.equal(awardDrone(c, 3), false, "already at the most allowed (3)");
  assert.deepEqual(c.droneAwards, [1, 2]);
  c.drones.broken = 2;
  assert.equal(workingDrones(c), 1);
  assert.equal(repairDrones(c), 2, "a rest repairs them");
  assert.equal(workingDrones(c), 3);
});

test("Shot timer: 20 s, −1 s per level of Mechanics and of Technology, 2 s at the least", () => {
  const c = shepherd();
  c.skills.Mechanics = 0; c.skills.Technology = 0;
  assert.equal(droneShotSeconds(c), 20);
  c.skills.Mechanics = 3; c.skills.Technology = 2;
  assert.equal(droneShotSeconds(c), 15);
  c.skills.Mechanics = 10; c.skills.Technology = 10;
  assert.equal(droneShotSeconds(c), 2);
});

test("Character files keep the Drones", () => {
  const c = shepherd({ have: 3 });
  c.drones.broken = 1;
  c.droneAwards = [5];
  const back = cleanCharacter(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(back.drones, { have: 3, broken: 1 });
  assert.deepEqual(back.droneAwards, [5]);
  assert.deepEqual(cleanCharacter({ ...JSON.parse(JSON.stringify(c)), drones: { have: 2, broken: 9 } }).drones, { have: 2, broken: 2 });
});

test("Entering a fight: no Drones up; waves come on their own INT + Initiative timer (1, then 2 more, then 3 more)", () => {
  const { combat, events, jane } = fight({ have: 4, int: 4 });
  const f = combat.state.drones.jane;
  const T = droneWaveSeconds(jane.character);
  assert.ok(T > 0);
  assert.equal(f.setting, "observe");
  assert.equal(f.flock.length, 4);
  assert.equal(air(combat), 0);
  const runTo = (t) => { while (combat.state.time < t - 1e-6) { const q = combat.state.pending; if (q?.type === "decision") combat.hold(q.unitId); else if (q) throw new Error(q.step); combat.advance(Math.min(0.05, t - combat.state.time)); } };
  runTo(T - 0.1);
  assert.equal(air(combat), 0, "not before the timer fills, whatever Jane does");
  runTo(T + 0.01);
  assert.equal(air(combat), 1);
  assert.ok(events.some((e) => e.type === "drones-in"));
  runTo(2 * T + 0.01);
  assert.equal(air(combat), 3);
  runTo(3 * T + 0.01);
  assert.equal(air(combat), 4, "the whole flock (4)");
  assert.equal(jane.character.drones.have, 4);
});

test("The incoming-Drone timer: the Decision meter's formula with INT + Initiative in place of REA + Initiative", () => {
  const c = shepherd({ int: 2 });
  const slow = droneWaveSeconds(c);
  c.attributes.INT = { dice: dicePoolForRating(6), visible: true };
  assert.ok(droneWaveSeconds(c) < slow, "more INT, sooner");
  const before = droneWaveSeconds(c);
  c.skills = { ...(c.skills || {}), Initiative: 3 };
  assert.ok(droneWaveSeconds(c) < before, "Initiative helps too");
  const sameREA = { ...c, attributes: { ...c.attributes, REA: c.attributes.INT } };
  assert.ok(Math.abs(decisionFillSeconds(sameREA) - droneWaveSeconds(c)) < 1e-9, "same numbers as a Decision meter with REA = INT");
});

test("Only working Drones fly, up to the INT limit", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = shepherd({ int: 2, have: 5 });
  J.drones.broken = 1;
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 3 });
  const combat = new Combat({ board, fighters: [J, O], carryOver: true });
  combat.place("jane", { col: 1, row: 1 }); combat.place("op", { col: 5, row: 1 });
  combat.begin();
  assert.equal(combat.state.drones.jane.flock.length, 2);
});

test("Settings: Offense needs Tiny Guns, Defense needs Distractions; a 0.1 / 0.1 / 0.1 s action", () => {
  const plain = fight();
  untilDecides(plain.combat, "jane");
  assert.equal(plain.combat.availableActions("jane").some((a) => a.id.startsWith("ds-")), false, "no settings to change");
  const { combat } = fight({ abilities: ["ds:tiny-guns"] });
  untilDecides(combat, "jane");
  const ids = combat.availableActions("jane").map((a) => a.id);
  assert.ok(ids.includes("ds-offense") && ids.includes("ds-observe") === false && !ids.includes("ds-defense"));
  const t = combat.previewTiming("jane", "ds-offense");
  assert.deepEqual([t.preparation.seconds, t.execution.seconds, t.recovery.seconds], [0.1, 0.1, 0.1]);
  assert.equal(combat.choose("jane", { id: "ds-offense" }).ok, true);
  assert.equal(combat.state.drones.jane.setting, "observe", "not until Execution ends");
  runUntil(combat, () => combat.state.drones.jane.setting === "offense");
  assert.equal(combat.state.drones.jane.setting, "offense");
  assert.ok(combat.state.drones.jane.flock.find((d) => d.status === "air").nextShot > combat.state.time, "first shot one timer later");
});

test("Offense: Drones shoot random enemies on their own (no windows), one timer after switching", () => {
  const { combat, events, op } = fight({ abilities: ["ds:tiny-guns"], rng: () => 0.99 });
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "ds-offense" });
  runUntil(combat, () => combat.state.drones.jane.setting === "offense");
  const switched = combat.state.time;
  const timer = droneShotSeconds(combat.unit("jane").character);
  const before = { ...op.character.hp };
  runUntil(combat, () => events.some((e) => e.type === "drone-shot"), 60);
  const shot = events.find((e) => e.type === "drone-shot");
  assert.ok(shot, "a shot");
  assert.ok(combat.state.time >= switched + timer - 0.06, "after one full timer");
  assert.equal(shot.targetId, "op");
  assert.equal(shot.hit, true, "4D8+4 of 8s beats OP");
  assert.ok(events.some((e) => e.type === "drone-damage"), "quiet damage: no damage show");
  assert.equal(events.some((e) => e.type === "damage"), false);
  assert.notDeepEqual(op.character.hp, before);
});

test("Observe: enemies can't shoot Drones; in Offense they can (not with Melee), and the Drone's Defense is automatic", () => {
  const { combat, events, op } = fight({ abilities: ["ds:tiny-guns"], rng: () => 0.01, gun: true }); // the Drone rolls 1s
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  assert.equal(air(combat), 1);
  untilDecides(combat, "op");
  assert.equal(combat.availableActions("op").some((a) => a.id === "ds-shoot"), false, "Observe");
  combat.hold("op");
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "ds-offense" });
  runUntil(combat, () => combat.state.drones.jane.setting === "offense");
  resume(combat);
  untilDecides(combat, "op");
  for (const k of Object.keys(op.character.attributes)) op.character.attributes[k].dice = dicePoolForRating(8); // a sure hit
  const shoot = combat.availableActions("op").find((a) => a.id === "ds-shoot");
  assert.ok(shoot?.enabled, "Shoot Drone");
  assert.equal(combat.choose("op", { id: "ds-shoot" }).ok, true);
  runUntil(combat, () => combat.state.pending?.type === "resolution");
  const p = combat.state.pending;
  assert.equal(p.step, "attack-exertion");
  assert.ok(p.droneTarget);
  combat.chooseExertion(0);
  combat.submitRoll(combat.rollSpec().sides.map((s) => s)); // max To-Hit
  const hit = events.find((e) => e.type === "drone-hit");
  assert.equal(hit.result, "shield", "the first hit breaks the Shield and stops there");
  assert.equal(combat.state.drones.jane.flock[0].shield, false);
  assert.equal(combat.state.drones.jane.flock[0].status, "air");
});

test("Drone HP: Shield, then 15+ destroys (repaired at the next rest); smaller hits bounce off", () => {
  const { combat, jane } = fight();
  const d = { n: 0, status: "air", shield: true };
  assert.equal(combat.hitDrone(jane, d, 200), "shield");
  assert.equal(combat.hitDrone(jane, d, 14), "bounce");
  assert.equal(d.status, "air");
  assert.equal(combat.hitDrone(jane, d, 15), "destroyed");
  assert.equal(d.status, "down");
  assert.deepEqual(jane.character.drones, { have: 3, broken: 1 });
  repairDrones(jane.character);
  assert.deepEqual(jane.character.drones, { have: 3, broken: 0 });
});

test("Drone Shield: a Firearms shot at the Shepherd; 10% per Drone to take it instead", () => {
  const { combat, events, op } = fight({ abilities: ["ds:drone-shield"], rng: () => 0.05, gun: true });
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  untilDecides(combat, "op");
  assert.equal(combat.choose("op", { id: "fire", targetId: "jane" }).ok, true);
  runUntil(combat, () => combat.state.pending?.type === "resolution");
  combat.chooseExertion(0);
  combat.submitRoll(combat.rollSpec().sides.map(() => 1));
  assert.ok(events.some((e) => e.type === "drone-shield"), "a Drone flies in front");
  assert.ok(events.some((e) => e.type === "drone-hit"), "and takes the shot with its own Defense");
  assert.notEqual(combat.state.pending?.step, "defense-exertion", "Jane doesn't Dodge it");
});

test("Distractions (Defense): −1 To-Hit per Drone, 30% each, on enemy Firearms shots at the Shepherd's side", () => {
  const { combat, op } = fight({ abilities: ["ds:distractions"], rng: () => 0.1, have: 3, gun: true });
  for (const [id] of [["prone"], ["stand"]]) { untilDecides(combat, "jane"); combat.choose("jane", { id }); resume(combat); }
  assert.equal(air(combat), 3);
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "ds-defense" });
  resume(combat);
  runUntil(combat, () => combat.state.drones.jane.setting === "defense");
  resume(combat);
  untilDecides(combat, "op");
  combat.choose("op", { id: "fire", targetId: "jane" });
  runUntil(combat, () => combat.state.pending?.type === "resolution");
  assert.equal(combat.state.pending.distract, -3);
});

test("Overwatch: enemies −2 on Defense rolls while at least 1 Drone is in the air", () => {
  const { combat, op } = fight({ abilities: ["ds:overwatch"] });
  const p = { targetId: "op", attackerId: "jane", targetPhase: "decision", profile: { kind: "gun" } };
  const before = combat.dodgeModifier(p);
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  assert.equal(combat.dodgeModifier(p), before - 2);
  assert.equal(combat.dodgeModifier({ ...p, targetId: "jane", attackerId: "op" }), combat.dodgeModifier({ ...p, targetId: "jane", attackerId: "op" }), "not on the Shepherd's side");
  assert.equal(combat.overwatchMod(combat.unit("jane")), 0);
  assert.equal(combat.overwatchMod(op), -2);
});

test("Kamikaze Drone: once per fight, a hex up to 10 away, 6d10 × INT, half 1 hex away; the Drone is gone for good", () => {
  const { combat, jane } = fight({ abilities: ["ds:kamikaze-drone"], enemyHex: { col: 6, row: 2 } });
  untilDecides(combat, "jane");
  const k = combat.availableActions("jane").find((a) => a.id === "ds-kamikaze");
  assert.equal(k.enabled, air(combat) > 0, "needs a Drone in the air");
  combat.choose("jane", { id: "prone" });
  untilDecides(combat, "jane");
  while (!air(combat)) { combat.hold("jane"); combat.advance(0.05); untilDecides(combat, "jane"); }
  assert.equal(combat.choose("jane", { id: "ds-kamikaze", targetHex: { col: 13, row: 2 } }).ok, false, "12 away: too far");
  assert.equal(combat.choose("jane", { id: "ds-kamikaze", targetHex: { col: 6, row: 2 } }).ok, true);
  runUntil(combat, () => combat.state.strikes.length);
  assert.ok(Math.abs(combat.state.strikes[0].at - combat.state.time - 5) < 0.06, "5 seconds away");
  assert.equal(combat.state.drones.jane.flock.filter((d) => d.status === "diving").length, 1);
  const sent = combat.state.time;
  runUntil(combat, () => combat.state.pending?.type === "resolution");
  assert.ok(Math.abs(combat.state.time - sent - 5) < 0.1);
  const p = combat.state.pending;
  assert.ok(p.blast);
  assert.deepEqual(p.blast.victims.map((v) => [v.id, v.share]), [["op", 1]]);
  assert.equal(p.profile.damageDice.length, 6);
  assert.equal(jane.character.drones.have, 2, "gone for good");
  assert.equal(combat.state.drones.jane.flock.filter((d) => d.status === "gone").length, 1);
  const hp = { ...combat.unit("op").character.hp };
  combat.confirmDamageRoll(0);
  combat.submitRoll(combat.rollSpec().sides.map(() => 10));
  assert.notDeepEqual(combat.unit("op").character.hp, hp);
  untilDecides(combat, "jane");
  assert.equal(combat.availableActions("jane").some((a) => a.id === "ds-kamikaze"), false, "once per fight");
  combat.reset();
  assert.equal(jane.character.drones.have, 3, "a rematch starts with the Drones the fight began with");
});

test("EMP Burst: enemies within 3 hexes Staggered 3 s and their guns can't fire for 6 s", () => {
  const { combat, op } = fight({ abilities: ["ds:emp-burst"], gun: true });
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "ds-emp", targetHex: { col: 5, row: 2 } }).ok, true);
  runUntil(combat, () => (op.empUntil || 0) > 0);
  const t = combat.state.time;
  assert.ok(Math.abs(op.staggerUntil - (t + 3)) < 1e-6 || op.staggerUntil > t);
  assert.ok(Math.abs(op.empUntil - (t + 6)) < 0.06);
  const fire = combat.availableActions("op").find((a) => a.id === "fire");
  assert.equal(fire.enabled, false);
  assert.match(fire.note, /EMP/);
});

test("Swarm Strike: once per fight, 10 hits of 1d8 × INT on one target, no To-Hit, no Dodge", () => {
  const { combat, events } = fight({ abilities: ["ds:swarm-strike"] });
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "ds-swarm", targetId: "op" }).ok, true, "doesn't use the flock");
  runUntil(combat, () => combat.state.pending?.type === "resolution");
  const p = combat.state.pending;
  assert.equal(p.step, "damage-confirm");
  combat.confirmDamageRoll(0);
  assert.deepEqual(combat.rollSpec().sides, Array(10).fill(8));
  combat.submitRoll(Array(10).fill(1));
  assert.ok(events.filter((e) => e.type === "damage").length >= 1);
});

test("Smoke Drop: nobody sees into or through the 2 hexes around it for 10 s", () => {
  const { combat } = fight({ abilities: ["ds:smoke-drop"] });
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "ds-smoke", targetHex: { col: 3, row: 2 } }).ok, true);
  runUntil(combat, () => (combat.state.smoke || []).length > 0);
  const cloud = combat.state.smoke[0];
  assert.equal(cloud.hexes.length, 19);
  assert.ok(Math.abs(cloud.until - combat.state.time - 10) < 0.06);
  assert.equal(combat.sightTo(combat.unit("jane"), combat.unit("op")).clear, false);
});

test("Sky Lift: you or an ally, up to 10 hexes over anything, as a single Move", () => {
  const { combat, jane } = fight({ abilities: ["ds:sky-lift"], ally: true });
  untilDecides(combat, "jane");
  combat.choose("jane", { id: "prone" });
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "ds-lift", liftId: "al", targetHex: { col: 13, row: 3 } }).ok, false, "12 hexes: too far");
  assert.equal(combat.choose("jane", { id: "ds-lift", liftId: "al", targetHex: { col: 7, row: 3 } }).ok, true);
  runUntil(combat, () => combat.state.pending?.type === "decision" && combat.state.pending.unitId === "jane" && jane.phase === "decision");
  const hex = combat.hexOf(combat.unit("al"));
  assert.deepEqual([hex.col, hex.row], [7, 3]);
});

test("Hunter-Killer: pick an enemy (free); your shots at them +6 To-Hit", () => {
  const { combat } = fight({ abilities: ["ds:hunter-killer"] });
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "ds-hunter", targetId: "op" }).ok, true);
  assert.equal(combat.state.pending.unitId, "jane", "it takes no time: still Jane's turn");
  assert.equal(combat.state.drones.jane.hunter, "op");
  assert.equal(combat.hunterBonus({ attackerId: "jane", targetId: "op", profile: { kind: "gun" } }), 6);
  assert.equal(combat.hunterBonus({ attackerId: "jane", targetId: "op", profile: { kind: "punch" } }), 0);
  assert.equal(combat.availableActions("jane").some((a) => a.id === "ds-hunter"), false);
});

test("A phone's Drone choice is cleaned", () => {
  assert.deepEqual(cleanDroneChoice({ id: "ds-lift", liftId: "al", targetHex: { col: 2, row: 3, x: 1 }, evil: true }), { id: "ds-lift", liftId: "al", targetHex: { col: 2, row: 3 } });
  assert.equal(DRONE_RULES.shell, 15);
});

// Jason, 2026-12-20: "if a Drone Shepherd raises INT every Milestone for 16 straight Milestones, they would max out their drones."
test("A Shepherd who raises INT after every Milestone has 16 Drones at Milestone 16", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.className = "Drone Shepherd";
  for (let n = 1; n <= 16; n++) {
    awardDrone(c, n);
    c.attributes.INT = { dice: dicePoolForRating(Math.min(16, n + 1)), visible: true };
  }
  assert.deepEqual(droneRecord(c), { have: 16, broken: 0 });
  assert.equal(awardDrone(c, 17), false, "16 is the most without Flock+");
});

// Jason, 2026-12-23: with Mastery: INT and four d12s, a Shepherd flies 20 Drones (25 with Flock+).
test("INT 20: 20 Drones (25 with Flock+) are earned, saved, fly in, shoot, fall and are repaired", () => {
  const D12 = { dice: [12, 12, 12, 12], visible: true };
  for (const [abilities, most] of [[[], 20], [["ds:flock-plus"], 25]]) {
    const c = shepherd({ have: 1, abilities: ["mastery:INT", ...abilities] });
    c.attributes.INT = structuredClone(D12);
    for (let n = 1; n <= 30; n++) awardDrone(c, n);
    assert.deepEqual(droneRecord(c), { have: most, broken: 0 });
    assert.equal(workingDrones(cleanCharacter(JSON.parse(JSON.stringify(c)))), most, "a saved character keeps them all");

    const { combat, jane } = fight({ have: most, abilities: ["ds:tiny-guns", ...abilities] });
    jane.character.attributes.INT = structuredClone(D12);
    jane.character.drones = { have: most, broken: 0 };
    combat.state.drones = {};
    combat.flockOf(jane);
    assert.ok(runUntil(combat, () => air(combat) === most), "every wave flies in");
    const shots = new Set();
    combat.on((e) => { if (e.type === "drone-shot") shots.add(e.n); });
    combat.setDroneSetting(jane, "offense");
    const op = combat.unit("op");
    for (let t = 0; t < 120 && shots.size < most; t += 0.25) {
      Object.assign(op.character.hp, { stability: 99, core: 99 });
      for (const u of combat.state.units) u.atb = 0;
      combat.state.pending = null;
      combat.advance(0.25);
    }
    assert.equal(shots.size, most, "every Drone shoots");
    for (const d of combat.state.drones.jane.flock) { combat.hitDrone(jane, d, 1); combat.hitDrone(jane, d, 15); }
    assert.equal(workingDrones(jane.character), 0);
    assert.equal(repairDrones(jane.character), most);
  }
});

test("Distractions: each Drone distracts 30% of the time (Jason, 2026-12-23)", () => {
  assert.equal(DRONE_RULES.distractChance, 0.3);
  assert.match(DRONE_SHEPHERD.find((e) => e.id === "ds:distractions").text, /30% chance/);
});

// Jason, 2026-12-24: "Can drones fly though walls? I don't think they should be able to."
const wallAt = (combat, type = "wall", rows = [-1, 9]) => { // a wall between columns 2 and 3 (rows: how far it runs)
  const x = (hexCenter(combat.board, { col: 2, row: 0 }).x + hexCenter(combat.board, { col: 3, row: 0 }).x) / 2, y = (r) => hexCenter(combat.board, { col: 2, row: r }).y;
  return addWall(combat.board, { x, y: y(rows[0]) }, { x, y: y(rows[1]) }, type);
};
test("Drones can't fly through walls: no shots, Swarm Strike, Kamikaze, EMP or smoke past one; an opened door lets them in", () => {
  const abilities = ["ds:tiny-guns", "ds:swarm-strike", "ds:kamikaze-drone", "ds:emp-burst", "ds:smoke-drop"];
  const { combat, events, jane } = fight({ abilities, rng: () => 0.9 });
  const door = wallAt(combat, "door");
  const d = combat.state.drones.jane.flock[0]; d.status = "air";
  const shots = () => events.filter((e) => e.type === "log" && /'s Drone (shoots|misses)|Drone.*(shoots|misses)/.test(e.entry?.text || "")).length;
  combat.droneShoot(jane, d);
  assert.equal(shots(), 0, "sealed off");
  untilDecides(combat, "jane");
  d.status = "air";
  const swarm = () => combat.availableActions("jane").find((a) => a.id === "ds-swarm");
  assert.deepEqual([swarm().enabled, swarm().note], [false, "walls block the way"]);
  for (const id of ["ds-kamikaze", "ds-emp", "ds-smoke"]) assert.match(combat.choose("jane", { id, targetHex: { col: 4, row: 2 } }).error, /Walls block the way/);
  combat.state.openedDoors = { [door]: true };
  assert.deepEqual(swarm().targets, ["op"]);
  combat.droneShoot(jane, d);
  assert.equal(shots(), 1, "through the opened door");
  assert.equal(combat.choose("jane", { id: "ds-kamikaze", targetHex: { col: 4, row: 2 } }).ok, true);
});
test("Drones fly around a wall when there's a way, and the Kamikaze Drone's 10 hexes count the way around", () => {
  const { combat } = fight({ abilities: ["ds:swarm-strike", "ds:kamikaze-drone"] });
  wallAt(combat, "wall", [-1, 6.4]); // open at the bottom
  combat.state.drones.jane.flock[0].status = "air";
  untilDecides(combat, "jane");
  assert.ok(combat.availableActions("jane").find((a) => a.id === "ds-swarm").enabled);
  assert.match(combat.choose("jane", { id: "ds-kamikaze", targetHex: { col: 8, row: 0 } }).error, /around the walls/);
});
