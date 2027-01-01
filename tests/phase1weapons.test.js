// Phase 1 weapons (2026-11-29): shotgun spread, the sniper pattern, Full
// Auto for people, jams, and the new standard weapons.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, gunTiming } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS, GUN_RULES } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, CATALOG } from "../public/js/engine/shop.js";
import { stockIds, freshStock } from "../public/js/engine/weaponlottery.js";

function give(c, lines) {
  c.karma = 1e6;
  placeOrder(c, lines, 0);
  deliverDue(c, 1e12);
}
function setup({ weapon, ammo, john = { col: 1, row: 1 }, op = { col: 2, row: 1 }, rating = 4 } = {}) {
  const board = createBoard({ cols: 30, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  give(fighters[0], [{ id: weapon, qty: 1 }, ...(ammo ? [{ id: ammo, qty: 3 }] : [])]);
  const combat = new Combat({ board, fighters, rng: () => 0.25, freeForAll: true });
  combat.place("john", john);
  combat.place("op", op);
  combat.begin();
  return { combat, john: fighters[0] };
}
function untilJohn(combat, limit = 400) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
const fighter = () => makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
const profile = (id, opts) => {
  const c = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [fighter(), makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 })] });
  return c.gunProfile(fighter(), WEAPONS[id], opts);
};

test("every new weapon is in Cart Mart with a type, and the 9 standard weapons are on sale from the start", () => {
  for (const item of CATALOG.filter((i) => i.weapon)) assert.ok(WEAPONS[item.weapon].type, item.id);
  const starters = [...stockIds(freshStock())].sort();
  assert.deepEqual(starters, ["combat-rifle", "combat-shotgun", "compact-pdw", "m2911", "my-first-glock", "standard-knife", "ultraheavy-pistol", "ultralight-pistol", "varmint-rifle"]);
  // Every gun's ammo can be bought.
  for (const item of CATALOG.filter((i) => i.weapon && WEAPONS[i.weapon].ammo)) {
    assert.ok(CATALOG.some((a) => a.ammo === WEAPONS[item.weapon].ammo), `${item.id} ammo`);
  }
});

test("shotgun spread: dice and To-Hit by distance, no range penalty", () => {
  const at = (d) => profile("combat-shotgun", { distance: d, twoHanded: true });
  assert.deepEqual(at(0).damageDice, [8, 8, 8, 8]);
  assert.equal(at(0).mods.SPREAD, undefined);
  assert.deepEqual(at(1).damageDice, [8, 8, 8]);
  assert.equal(at(1).modifier, 0 + 1 + GUN_RULES.pointBlankToHit, "spread +1, point blank +2");
  assert.deepEqual(at(3).damageDice, [8]);
  assert.equal(at(3).mods.SPREAD, 3);
  assert.deepEqual(at(9).damageDice, [4], "4+ away: 1d4");
  assert.equal(at(9).mods.RNG, undefined, "no range penalty");
  assert.deepEqual(profile("sawed-off", { distance: 0 }).damageDice, [8, 8, 8, 8, 8]);
  assert.deepEqual(profile("sawed-off", { distance: 2 }).damageDice, [4]);
});

test("sniper rifles: −5 closer than the minimum range, a bonus fired prone", () => {
  assert.equal(profile("longbow-sniper", { distance: 2 }).mods.CLOSE, -5);
  assert.equal(profile("longbow-sniper", { distance: 3 }).mods.CLOSE, undefined);
  assert.equal(profile("longbow-sniper", { distance: 5, shooterProne: true }).mods.BRACE, 3);
  assert.equal(profile("old-faithful", { distance: 5, shooterProne: true }).mods.BRACE, 2);
});

test("firing a sniper rifle leaves you prone", () => {
  const { combat } = setup({ weapon: "longbow-sniper", ammo: "ammo-snp", op: { col: 8, row: 1 } });
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  for (let i = 0; i < 20 && !combat.unit("john").prone; i++) {
    const p = untilJohn(combat);
    if (p?.type === "decision") break;
    if (p?.step?.endsWith("exertion")) combat.chooseExertion(false);
    else if (p) combat.submitRoll(combat.rollSpec().sides.map(() => 1));
  }
  assert.equal(combat.unit("john").prone, true);
});

test("Full Auto: 3 bursts, each its own To-Hit, no Aim, rounds per burst, triple Recovery", () => {
  const w = WEAPONS["sprayer-mini-smg"];
  const c = fighter();
  const normal = gunTiming(c, w, {});
  const auto = gunTiming(c, w, { auto: true });
  assert.ok(Math.abs(auto.recovery.seconds - normal.recovery.seconds * 3) < 1e-9);
  assert.equal(gunTiming(c, WEAPONS["recoil-free-kriss"], { auto: true }).recovery.seconds, gunTiming(c, WEAPONS["recoil-free-kriss"], {}).recovery.seconds, "the Kriss doesn't triple");

  const { combat } = setup({ weapon: "sprayer-mini-smg", ammo: "ammo-smg" });
  untilJohn(combat);
  const plan = combat.firePlan(combat.unit("john"), { targetId: "op", auto: true, aims: 2 });
  assert.equal(plan.auto, true);
  assert.equal(plan.aims, 0, "no Aim on Full Auto");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", auto: true }).ok, true);
  const toHits = [];
  combat.on((e) => { if (e.type === "pending" && e.pending?.step === "attack-roll") toHits.push(e.pending); });
  for (let i = 0; i < 40; i++) {
    const p = untilJohn(combat);
    if (!p || p.type === "decision") break;
    if (p.step?.endsWith("exertion")) combat.chooseExertion(false);
    else combat.submitRoll(combat.rollSpec().sides.map(() => 1)); // every burst misses
    if (combat.state.pending?.type === "decision" && combat.state.pending.unitId === "john") break;
  }
  const gun = combat.guns(combat.unit("john")).find((g) => g.weapon.id === "sprayer-mini-smg");
  assert.equal(gun.item.mag, 30 - 9, "3 bursts of 3 rounds");
  assert.equal(new Set(toHits).size, 3, "three To-Hit rolls");
});

test("jams: the Brrrt jams on a 1 among the kept dice, the Rust Bucket only on double 1s; Reload clears it", () => {
  const { combat } = setup({ weapon: "brrrt-2000-knockoff", ammo: "ammo-smg" });
  const unit = combat.unit("john");
  const gun = combat.guns(unit).find((g) => g.weapon.id === "brrrt-2000-knockoff");
  unit.action = { id: "fire", gunUid: gun.uid };
  assert.equal(combat.checkJam(unit, { kept: [5, 2] }), false);
  assert.equal(combat.checkJam(unit, { kept: [5, 1] }), true);
  assert.equal(combat.canFire(unit, combat.guns(unit)[0]), false, "jammed: can't fire");
  assert.equal(combat.needsReload(unit, combat.guns(unit)[0]), true);
  combat.reloadGun(unit, gun.uid);
  assert.equal(combat.guns(unit)[0].item.jammed, undefined);

  const rb = setup({ weapon: "rust-bucket", ammo: "ammo-rfl" });
  const u2 = rb.combat.unit("john");
  u2.action = { id: "fire", gunUid: rb.combat.guns(u2)[0].uid };
  assert.equal(rb.combat.checkJam(u2, { kept: [4, 1] }), false);
  assert.equal(rb.combat.checkJam(u2, { kept: [1, 1] }), true);
});

test("the Standard-Issue Knife and the Machete are sheathed blades", () => {
  assert.equal(WEAPONS["standard-knife"].carry, "sheath");
  assert.deepEqual(WEAPONS["standard-knife"].damageDice, [6]);
  assert.equal(WEAPONS.machete.critExtra, 1.5);
});

test("same hex: −1 To-Hit for firearms, except the Bullpup Rifle", () => {
  assert.equal(profile("m2911", { distance: 0 }).mods.SAME, -1);
  assert.equal(profile("m2911", { distance: 1 }).mods.SAME, undefined);
  assert.equal(profile("bullpup-rifle", { distance: 0 }).mods.SAME, undefined);
  assert.equal(profile("rocket-launcher", { distance: 0 }).mods.SAME, undefined);
});

// Jason, 2027-01-01: the gun says what it uses in Cart Mart; ammo boxes show the name and the abbreviation.
test("a weapon says which ammo it uses, and every ammo box shows both names", async () => {
  const { usesAmmo } = await import("../public/js/engine/ammofor.js");
  const { CATALOG } = await import("../public/js/engine/shop.js");
  const { BM_SHOP_ITEMS } = await import("../public/js/engine/bmweapondefs.js");
  assert.equal(usesAmmo("m2911"), "Uses Pistol Ammo.");
  assert.equal(usesAmmo("rocket-hammer"), "Uses Rockets.");
  assert.equal(usesAmmo("standard-knife"), "");
  for (const i of CATALOG.filter((x) => x.weapon && /Mag/.test(x.tag))) assert.match(usesAmmo(i.weapon), /^Uses [A-Z0-9].+\.$/, i.name);
  for (const i of [...CATALOG, ...BM_SHOP_ITEMS].filter((x) => x.ammo)) assert.ok(i.name.includes(`(${i.ammo.replace("AMP-", "")})`), i.name);
});

// Jason, 2027-01-01: lighter things (not guns) arrive sooner than heavier ones.
test("delivery times follow weight, and no weapon or ammo is quick enough for Hot Delivery", async () => {
  const { CATALOG, deliveryLabel } = await import("../public/js/engine/shop.js");
  const t = (name) => deliveryLabel(CATALOG.find((i) => i.name === name).deliverySeconds);
  for (const n of ["Standard-Issue Knife", "Twin Daggers", "Third-Eye Knuckles", "Bullwhip", "Pistol Ammo (PST)", "Revolver Ammo (REV)", "SMG Ammo (SMG)", "Motorcycle Gloves", "Leather Bracers"]) assert.equal(t(n), "30 Minutes", n);
  assert.deepEqual(["Sledgehammer", "Heavy Ammo (HVY)", "Track Spikes", "Construction Helmet"].map(t), ["5 Hours", "2 Hours", "1 Hour", "20 Minutes"]);
  assert.ok(CATALOG.filter((i) => i.weapon || i.ammo || i.grenade || i.knuckles).every((i) => i.deliverySeconds > 60));
});
