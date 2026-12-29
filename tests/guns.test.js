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

function armed(c, { pistols = 1, boxes = 1, gun = "ultralight-pistol" } = {}) {
  c.karma = 1000;
  placeOrder(c, [{ id: gun, qty: pistols, color: "Pink" }, ...(boxes ? [{ id: "ammo-pst", qty: boxes }] : [])], 0);
  deliverDue(c, 1e12);
  const guns = c.items.filter((i) => i.weapon);
  wearItem(c, "hip-left", guns[0].uid);
  if (guns[1]) wearItem(c, "hip-right", guns[1].uid);
  return guns;
}

function fight({ johnRating = 4, opRating = 1, opHex = { col: 6, row: 1 }, pistols = 1, boxes = 1, gun } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: johnRating });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: opRating });
  const guns = armed(john, { pistols, boxes, gun });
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

test("aiming: each Aim is the gun's Aim bonus (no extra +1), and adds a PER die, largest first (max 4)", () => {
  assert.equal(aimModifier(PISTOL, 0), 0);
  assert.equal(aimModifier(PISTOL, 3), 3);
  assert.equal(aimModifier(WEAPONS.bearkiller, 4), 12);
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 });
  c.attributes.PER.dice = [8, 4, 6];
  assert.deepEqual(aimDice(c, 2), [8, 6]);
  assert.deepEqual(aimDice(c, 9), [8, 6, 4]);
  assert.equal(canAim(c), true);
  assert.equal(canAim(makeDuelFighter({ id: "b", name: "B", team: "pc", rating: 3 })), false, "Aim unlocks at PER 4");
});

test("Fire Gun timing: Aim adds 1.5 s each, Draw adds 1 s (UltraLight Quickdraw 0.25 s), Reload adds 6 s (Glock 5.4 s)", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  const plain = gunTiming(c, PISTOL);
  assert.deepEqual([plain.preparation.seconds, plain.execution.seconds, plain.recovery.seconds], [2.5, 1.5, 1]);
  const t = gunTiming(c, PISTOL, { aims: 1, draw: true, reload: true });
  assert.equal(t.preparation.seconds, 2.5 + 1.5 + 0.25);
  assert.equal(t.recovery.seconds, 1 + 6);
  assert.equal(t.total, 4.25 + 1.5 + 7);
  const g = gunTiming(c, WEAPONS["my-first-glock"], { draw: true, reload: true });
  assert.equal(g.preparation.seconds, 2.5 + 1);
  assert.equal(g.recovery.seconds, 1 + 5.4);
  // Jason, 2026-11-28 ("Firing a gun feels painfully slow"): times halved,
  // Aim a flat 1.5 s. M2911: 6, 7.5, 9, 10.5, 12 s.
  assert.deepEqual([0, 1, 2, 3, 4].map((a) => gunTiming(c, WEAPONS.m2911, { aims: a }).total), [6, 7.5, 9, 10.5, 12]);
  assert.deepEqual(["ultralight-pistol", "my-first-glock", "ultraheavy-pistol", "bearkiller"].map((id) => gunTiming(c, WEAPONS[id]).total), [5, 5, 8, 9]);
});

test("Jason's five starter pistols are in Cart Mart", () => {
  const price = (id) => catalogItem(id).price;
  assert.deepEqual(["ultralight-pistol", "my-first-glock", "m2911", "ultraheavy-pistol", "bearkiller"].map(price), [50, 75, 175, 280, 400]);
  assert.ok(["ultralight-pistol", "my-first-glock", "m2911", "ultraheavy-pistol", "bearkiller"].every((id) => catalogItem(id).deliverySeconds === 2 * 86400));
  assert.deepEqual(WEAPONS["ultraheavy-pistol"].damageDice, [8, 8]);
  assert.equal(WEAPONS.bearkiller.magazine, 3);
  assert.ok(catalogItem("ultraheavy-pistol").colors.includes("Rainbow"));
  assert.ok(["ultralight-pistol", "my-first-glock", "m2911", "ultraheavy-pistol", "bearkiller"].map((id) => WEAPONS[id]).every((w) => w.damageAttribute === "PER" && w.hands === 1 && w.carry === "hip"));
});

test("hands: one hand takes the gun's one-hand modifier, two hands its bonus; the gun's To-Hit always counts", () => {
  const { combat } = fight({ gun: "m2911" });
  const c = combat.unit("john").character;
  const one = combat.gunProfile(c, WEAPONS.m2911, { aims: 2, twoHanded: false, distance: 1 });
  assert.equal(one.modifier, 0 + 4 - 1 + 2, "gun 0, Aim 2×2, one hand −1, point blank +2");
  const two = combat.gunProfile(c, WEAPONS.m2911, { aims: 2, twoHanded: true, distance: 1 });
  assert.equal(two.modifier, 0 + 4 + 3 + 2);
  const uh = combat.gunProfile(c, WEAPONS["ultraheavy-pistol"], { twoHanded: false, distance: 9 });
  assert.equal(uh.modifier, -2 - 3 - 2, "gun −2, one hand −3, range −2 (8 between / 7)");
});

test("Bearkiller up close: To-Hit is fixed by distance, nothing else counts (not even Aim)", () => {
  const { combat } = fight({ gun: "bearkiller" });
  const c = combat.unit("john").character;
  const at = (d, opts = {}) => combat.gunProfile(c, WEAPONS.bearkiller, { distance: d, aims: 4, twoHanded: false, ...opts });
  assert.deepEqual([0, 1, 2, 3].map((d) => at(d).modifier), [1, 0, -1, -3]);
  assert.equal(at(2).extraDice.length, 0, "no aimed PER dice up close");
  // 4 away: back to normal: −4 gun, Aim 4×3, one hand −4, range 1 (3 between / 10).
  assert.equal(at(4).modifier, -4 + 12 - 4 - 1);
  assert.equal(at(4, { twoHanded: true }).modifier, -4 + 12 - 1, "two hands: no change");
});

test("Bearkiller: Aim is skipped (no time spent) when the target is within 3 hexes", () => {
  const { combat } = fight({ gun: "bearkiller", opHex: { col: 3, row: 1 } });
  untilPending(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", aims: 3, twoHanded: true }).ok, true);
  const a = combat.unit("john").action;
  assert.equal(a.aims, 0);
  assert.equal(a.twoHanded, true, "two hands allowed with no bonus");
});

test("Cart Mart: the pistol arrives loaded in its own colour; PST ammo stacks as rounds", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  assert.equal(catalogItem("ultralight-pistol").price, 50);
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
  assert.ok(Math.abs(a.timing.preparation - (phaseSeconds(2.5, 4, 1) + 2 * 1.5 + 0.25)) < 1e-9, "Aim ×2 = +3 s, Quickdraw 0.25 s");
  const p = untilPending(combat);
  assert.equal(p.type, "resolution");
  assert.deepEqual(combat.unit("john").hands, [guns[0].uid], "drawn at the end of Preparation");
  assert.equal(guns[0].mag, 6, "one round fired");
  assert.ok(events.some((e) => e.type === "shot"));
  combat.chooseExertion(false);
  const spec = combat.rollSpec();
  assert.equal(spec.sides.length, 4 + 2, "4 DEX dice + 2 aimed PER dice");
  assert.deepEqual(spec.extra, { attribute: "PER", count: 2 });
  // −3 gun +2 aim (2 × 1) +1 two hands −2 range (4 hexes between) = −2, + Firearms 1
  assert.equal(p.profile.modifier, -2);
  assert.equal(combat.rollPreview([4, 3, 1, 1, 2, 1]), 4 + 3 + 1 - 2);
  rollThrough(combat, { attack: [4, 3, 1, 1, 2, 1], defense: [1], damage: [4] });
  const dmg = events.find((e) => e.type === "damage");
  // To-Hit 6 vs Dodge 1+1+2 = 4: a hit (not a critical). 1D4 = 4 × PER 4 (2.2) = 8.8 → 8
  assert.equal(dmg.amount, 8);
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

test("guns owned before the fight start it holstered (free hips only); no manual holstering needed", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 4 });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  john.karma = 1000;
  placeOrder(john, [{ id: "my-first-glock", qty: 3 }], 0);
  deliverDue(john, 1e12);
  assert.equal(Object.keys(john.worn || {}).length, 0, "delivered, not holstered yet");
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 6, row: 1 });
  combat.begin();
  assert.ok(john.worn["hip-left"] && john.worn["hip-right"], "two hips filled");
  assert.equal(john.items.filter((i) => Object.values(john.worn).includes(i.uid)).length, 2, "the third stays in the bag");
  untilPending(combat);
  assert.ok(combat.availableActions("john").find((a) => a.id === "fire").enabled);
});

test("a gun delivered mid-fight can be holstered, drawn and fired in that fight", () => {
  const { combat } = fight({ opHex: { col: 3, row: 1 } });
  const john = combat.unit("john").character;
  // Start the fight with nothing in the holsters.
  delete john.worn["hip-left"];
  untilPending(combat);
  assert.equal(combat.state.status, "running");
  assert.ok(!combat.availableActions("john").some((a) => a.id === "fire"));
  // Mid-fight, the drone drops off a Glock; John holsters it.
  john.karma = 1000;
  placeOrder(john, [{ id: "my-first-glock", qty: 1 }], 0);
  deliverDue(john, 1e12);
  const glock = john.items.find((i) => i.weapon === "my-first-glock");
  assert.ok(wearItem(john, "hip-right", glock.uid).ok);
  const acts = combat.availableActions("john");
  assert.ok(acts.find((a) => a.id === "draw"), "Draw is offered");
  assert.ok(acts.find((a) => a.id === "fire").enabled, "Fire Gun works");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", gunUid: glock.uid }).ok, true);
});

test("armor mid-fight: putting it on or taking it off is a 10 s action, all Recovery; it changes when the 10 s end", () => {
  const { combat } = fight({ opHex: { col: 6, row: 3 } });
  const john = combat.unit("john").character;
  john.karma = 1000;
  placeOrder(john, [{ id: "kevlar-vest", qty: 1 }], 0);
  deliverDue(john, 1e12);
  const vest = john.items.find((i) => i.catalogId === "kevlar-vest");
  untilPending(combat);
  assert.equal(combat.choose("john", { id: "armor", slot: "head", uid: vest.uid }).ok, false, "a vest isn't a hat");
  assert.equal(combat.choose("john", { id: "armor", slot: "chest", uid: vest.uid }).ok, true);
  const u = combat.unit("john");
  assert.equal(u.phase, "recovery");
  assert.equal(u.action.timing.recovery, 10);
  // Combat time, with OP holding whenever it's their turn.
  const run = (secs) => {
    for (let t = 0; t < secs; t += 0.05) {
      if (combat.state.pending?.unitId === "op") combat.hold("op");
      combat.advance(0.05);
    }
  };
  run(9.9);
  assert.equal(john.worn?.chest, undefined, "not on yet");
  run(0.2);
  assert.equal(john.worn.chest, vest.uid, "on after 10 s");
  // Taking it off is another 10 s.
  assert.equal(untilPending(combat).unitId, "john");
  assert.equal(combat.choose("john", { id: "armor", slot: "chest" }).ok, true);
  run(10.1);
  assert.equal(john.worn.chest, undefined);
});

test("damage confirm shows only the rolled dice; the multipliers stay a surprise for the damage show", () => {
  const { combat } = fight({ opHex: { col: 2, row: 1 } });
  untilPending(combat);
  combat.choose("john", { id: "fire", targetId: "op" });
  untilPending(combat);
  const p = () => combat.state.pending;
  if (p().step === "attack-exertion") combat.chooseExertion(false);
  combat.submitRoll([4, 4, 4, 4]);
  if (p()?.step === "defense-exertion") combat.chooseExertion(false);
  combat.submitRoll([1]);
  if (p()?.step === "damage-confirm") {
    assert.ok(!/×/.test(combat.rollDescription()), "no multipliers before the roll");
    combat.confirmDamageRoll();
  }
  assert.equal(p().step, "damage-roll");
  assert.equal(combat.rollPreview([3]), 3, "just the dice, not × PER × crit");
});

test("an empty gun can't fire", () => {
  const { combat, guns } = fight({ boxes: 0 });
  guns[0].mag = 0;
  untilPending(combat);
  const fire = combat.availableActions("john").find((a) => a.id === "fire");
  assert.equal(fire.enabled, false);
  assert.equal(fire.note, "no ammo");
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

test("Put Away (Jason, 2026-12-28): an empty two-handed gun goes back in the time it takes to draw, and Melee works again", () => {
  const { combat, john, guns } = fight({ opHex: { col: 1, row: 2 } });
  untilPending(combat);
  john.items.push({ uid: "long", weapon: "combat-rifle", name: "Long gun", mag: 0 });
  john.worn.back = "long";
  const unit = combat.unit("john"), option = (id) => combat.availableActions("john").find((a) => a.id === id);
  assert.ok(!option("put-away"), "nothing in hand");
  unit.hands = ["long"];
  assert.equal(option("punch").note, "hands full");
  assert.equal(option("put-away").guns[0].uid, "long");
  assert.equal(combat.previewTiming("john", "put-away").total, 1, "a standard draw");
  const events = [];
  combat.on((e) => events.push(e.type));
  assert.equal(combat.choose("john", { id: "put-away" }).ok, true);
  assert.equal(unit.phase, "recovery");
  assert.deepEqual(unit.hands, ["long"], "not until it's done");
  untilPending(combat);
  assert.deepEqual(unit.hands, []);
  assert.ok(events.includes("put-away"));
  assert.equal(option("punch").enabled, true);
  assert.ok(john.items.some((i) => i.uid === "long") && john.worn.back === "long", "still carried");
  // With a pistol and a long gun it could free, the one that fills more hands goes first; a gun that's set up is left alone.
  unit.hands = [guns[0].uid, "long"];
  assert.deepEqual(option("put-away").guns.map((g) => g.uid), ["long", guns[0].uid]);
  unit.deployedUid = "long";
  assert.deepEqual(option("put-away").guns.map((g) => g.uid), [guns[0].uid]);
  assert.equal(combat.choose("john", { id: "put-away", gunUid: "nope" }).ok, false);
});

test("an empty gun says \"no ammo\" when there is nothing to reload it with (Jason, 2026-12-28)", () => {
  for (const boxes of [0, 1]) {
    const { combat, guns } = fight({ boxes });
    untilPending(combat);
    guns[0].mag = 0;
    const acts = combat.availableActions("john"), fire = acts.find((a) => a.id === "fire");
    assert.equal(acts.some((a) => a.id === "reload"), boxes > 0);
    if (!boxes) assert.deepEqual([fire.enabled, fire.note], [false, "no ammo"]);
    else if (!fire.enabled) assert.equal(fire.note, "empty");
  }
});
