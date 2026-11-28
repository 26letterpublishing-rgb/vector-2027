// Guns (Jason, 2026-11-28): the UltraLight Pistol, PST ammo, holsters,
// Fire Gun (Aim, Draw, Reload, two hands), Draw and Reload.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, phaseSeconds, rangePenalty, aimModifier, gunTiming, canAim, aimDice } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, wearItem, holsteredGuns, ammoCount, catalogItem } from "../public/js/engine/shop.js";

const PISTOL = WEAPONS["ultralight-pistol"];

function armed(c, { pistols = 1, boxes = 1 } = {}) {
  c.karma = 1000;
  placeOrder(c, [{ id: "ultralight-pistol", qty: pistols, color: "Pink" }, ...(boxes ? [{ id: "ammo-pst", qty: boxes }] : [])], 0);
  deliverDue(c, 1e12);
  const guns = c.items.filter((i) => i.weapon);
  wearItem(c, "hip-left", guns[0].uid);
  if (guns[1]) wearItem(c, "hip-right", guns[1].uid);
  return guns;
}

function fight({ johnRating = 4, opRating = 1, opHex = { col: 6, row: 1 }, pistols = 1, boxes = 1 } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: johnRating });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: opRating });
  const guns = armed(john, { pistols, boxes });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", opHex);
  combat.begin();
  return { combat, john, op, guns };
}

// Run until someone needs a person (a decision or a roll).
// OP holds whenever it's their turn, so only John acts.
function untilPending(combat, limit = 120) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId === "op") { combat.hold("op"); continue; }
    if (p) break;
    combat.advance(0.05);
  }
  return combat.state.pending;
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

test("range: −1 per `range` hexes between the fighters, rounded up", () => {
  // distance 1 = adjacent (nothing between)
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((d) => rangePenalty(d, 2)), [0, 0, 1, 1, 2, 2, 3]);
});

test("aiming: each Aim is the gun's Aim bonus +1, and adds a PER die, largest first (max 4)", () => {
  assert.equal(aimModifier(PISTOL, 0), 0);
  assert.equal(aimModifier(PISTOL, 3), 6);
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 });
  c.attributes.PER.dice = [8, 4, 6];
  assert.deepEqual(aimDice(c, 2), [8, 6]);
  assert.deepEqual(aimDice(c, 9), [8, 6, 4]);
  assert.equal(canAim(c), true);
  assert.equal(canAim(makeDuelFighter({ id: "b", name: "B", team: "pc", rating: 3 })), false, "Aim unlocks at PER 4");
});

test("Fire Gun timing: Aim repeats Preparation, Draw adds 1 s, Reload adds 6 s to Recovery", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  const plain = gunTiming(c, PISTOL);
  assert.deepEqual([plain.preparation.seconds, plain.execution.seconds, plain.recovery.seconds], [5, 3, 2]);
  const t = gunTiming(c, PISTOL, { aims: 1, draw: true, reload: true });
  assert.equal(t.preparation.seconds, 5 * 2 + 1);
  assert.equal(t.recovery.seconds, 2 + 6);
  assert.equal(t.total, 11 + 3 + 8);
});

test("Cart Mart: the pistol arrives loaded in its own colour; PST ammo stacks as rounds", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  assert.equal(catalogItem("ultralight-pistol").price, 65);
  assert.equal(catalogItem("ultralight-pistol").deliverySeconds, 48 * 3600);
  armed(c, { boxes: 2 });
  const gun = c.items.find((i) => i.weapon);
  assert.equal(gun.mag, 7);
  assert.equal(gun.color, "Pink");
  assert.equal(ammoCount(c, "PST"), 40);
  assert.equal(holsteredGuns(c)["hip-left"].uid, gun.uid);
  assert.equal(wearItem(c, "head", gun.uid).ok, false, "a gun isn't a hat");
});

test("a full shot: holstered pistol, Aim ×2, two hands, 4 hexes between", () => {
  const { combat, john, guns } = fight();
  const events = [];
  combat.on((e) => events.push(e));
  assert.equal(untilPending(combat).unitId, "john");
  const actions = combat.availableActions("john");
  const fire = actions.find((a) => a.id === "fire");
  assert.ok(fire.enabled && fire.canAim);
  assert.ok(actions.find((a) => a.id === "draw"));
  assert.ok(!actions.find((a) => a.id === "punch"), "OP is out of reach");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", aims: 2, twoHanded: true }).ok, true);
  const a = combat.unit("john").action;
  assert.equal(a.draw, true, "holstered: the draw is added");
  assert.ok(Math.abs(a.timing.preparation - (phaseSeconds(5, 4, 1) * 3 + 1)) < 1e-9);
  const p = untilPending(combat);
  assert.equal(p.type, "resolution");
  assert.deepEqual(combat.unit("john").hands, [guns[0].uid], "drawn at the end of Preparation");
  assert.equal(guns[0].mag, 6, "one round fired");
  assert.ok(events.some((e) => e.type === "shot"));
  combat.chooseExertion(false);
  const spec = combat.rollSpec();
  assert.equal(spec.sides.length, 4 + 2, "4 DEX dice + 2 aimed PER dice");
  assert.deepEqual(spec.extra, { attribute: "PER", count: 2 });
  // −3 gun +4 aim +1 two hands −2 range (4 hexes between) = 0, + Firearms 1
  assert.equal(p.profile.modifier, 0);
  assert.equal(combat.rollPreview([4, 3, 1, 1, 2, 1]), 4 + 3 + 1);
  rollThrough(combat, { attack: [4, 3, 1, 1, 2, 1], defense: [1], damage: [4] });
  const dmg = events.find((e) => e.type === "damage");
  // To-Hit 8 vs Dodge 1+1+2 = 4: a critical. 1D4 = 4 × PER 4 (2.2) × crit 2 = 17.6 → 17
  assert.equal(dmg.amount, 17);
  assert.ok(dmg.multipliers.some((m) => m.label === "Perception" && Math.abs(m.value - 2.2) < 1e-9));
  assert.equal(john.items.find((i) => i.weapon).mag, 6);
});

test("Aim needs PER 4: a Rating 3 shooter's Aim clicks are ignored", () => {
  const { combat } = fight({ johnRating: 3 });
  untilPending(combat);
  assert.equal(combat.availableActions("john").find((a) => a.id === "fire").canAim, false);
  combat.choose("john", { id: "fire", targetId: "op", aims: 3 });
  assert.equal(combat.unit("john").action.aims, 0);
});

test("Reload on its own: 6 s of Recovery, fills the magazine from the ammo box", () => {
  const { combat, john, guns } = fight();
  guns[0].mag = 2;
  untilPending(combat);
  assert.equal(combat.choose("john", { id: "reload" }).ok, true);
  const u = combat.unit("john");
  assert.equal(u.phase, "recovery", "counts as Recovery (hits are ×2)");
  assert.equal(combat.effectivePhase(u), "recovery");
  assert.equal(u.action.timing.recovery, 6);
  for (let t = 0; t < 5.9; t += 0.05) combat.advance(0.05);
  assert.equal(guns[0].mag, 2);
  for (let t = 0; t < 0.2; t += 0.05) combat.advance(0.05);
  assert.equal(guns[0].mag, 7);
  assert.equal(ammoCount(john, "PST"), 15);
});

test("Fire + Reload: the reload happens at the end of Recovery", () => {
  const { combat, guns } = fight({ opHex: { col: 2, row: 1 } });
  untilPending(combat);
  combat.choose("john", { id: "fire", targetId: "op", reload: true });
  untilPending(combat);
  rollThrough(combat, { attack: [1, 1, 1, 1], defense: [4], damage: [1] });
  assert.equal(guns[0].mag, 6);
  const u = combat.unit("john");
  assert.equal(u.phase, "recovery");
  assert.ok(u.action.timing.recovery > 6);
  for (let t = 0; t < 20 && u.phase === "recovery"; t += 0.05) {
    if (combat.state.pending?.unitId === "op") combat.hold("op");
    combat.advance(0.05);
  }
  assert.equal(guns[0].mag, 7);
});

test("hands: two drawn pistols leave no hand free to punch; one gun can't be two-handed then", () => {
  const { combat, guns } = fight({ pistols: 2, opHex: { col: 2, row: 1 } });
  const u = combat.unit("john");
  u.hands = [guns[0].uid, guns[1].uid];
  untilPending(combat);
  const actions = combat.availableActions("john");
  const punch = actions.find((a) => a.id === "punch");
  assert.equal(punch.enabled, false);
  assert.equal(punch.note, "hands full");
  assert.equal(combat.choose("john", { id: "punch", targetId: "op" }).ok, false);
  const fire = actions.find((a) => a.id === "fire");
  assert.ok(fire.guns.every((g) => !g.twoHand));
  combat.choose("john", { id: "fire", targetId: "op", gunUid: guns[1].uid, twoHanded: true });
  assert.equal(u.action.twoHanded, false);
  assert.equal(u.action.draw, false, "already in hand");
});

test("an empty gun can't fire", () => {
  const { combat, guns } = fight({ boxes: 0 });
  guns[0].mag = 0;
  untilPending(combat);
  const fire = combat.availableActions("john").find((a) => a.id === "fire");
  assert.equal(fire.enabled, false);
  assert.equal(fire.note, "empty");
  assert.ok(!combat.availableActions("john").find((a) => a.id === "reload"), "no ammo, no reload");
});

test("character files keep guns, magazines, holsters and ammo", async () => {
  const { cleanCharacter } = await import("../public/js/engine/charfile.js");
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  armed(c);
  c.items.find((i) => i.weapon).mag = 3;
  const back = cleanCharacter(JSON.parse(JSON.stringify(c)));
  const gun = back.items.find((i) => i.weapon);
  assert.equal(gun.mag, 3);
  assert.equal(back.worn["hip-left"], gun.uid);
  assert.equal(back.items.find((i) => i.ammo === "PST").amount, 20);
});
