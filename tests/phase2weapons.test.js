// Phase 2 weapons (2026-11-29): On Fire, Suppressed (Ambush), Held Aim,
// Both Barrels, Akimbo pairs, knockback / knockdown / recoil, non-lethal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS, FIRE_RULES } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, wearItem, holsteredGuns } from "../public/js/engine/shop.js";

function give(c, lines) {
  c.karma = 1e6;
  placeOrder(c, lines, 0);
  deliverDue(c, 1e12);
}
function setup({ weapon, ammo, john = { col: 1, row: 1 }, op = { col: 2, row: 1 }, rating = 4, opRating = 1 } = {}) {
  const board = createBoard({ cols: 30, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: opRating })];
  if (weapon) give(fighters[0], [{ id: weapon, qty: 1 }, ...(ammo ? [{ id: ammo, qty: 3 }] : [])]);
  const combat = new Combat({ board, fighters, rng: () => 0.5, freeForAll: true });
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
const profile = (id, opts) => {
  const { combat, john } = setup();
  return combat.gunProfile(john, WEAPONS[id], opts);
};

test("On Fire: Intensity adds up to 5, burns every 5 s through armor, drops by 1 (3 prone), then goes out", () => {
  const { combat } = setup();
  const op = combat.unit("op");
  combat.setOnFire(op, 3, "john");
  assert.equal(op.fire.intensity, 3);
  const firstTick = op.fire.nextAt;
  combat.setOnFire(op, 4, "john");
  assert.equal(op.fire.intensity, FIRE_RULES.max, "adds, max 5");
  assert.equal(op.fire.nextAt, firstTick, "the 5 s count doesn't restart");
  const before = op.character.hp.stability + op.character.hp.core;
  combat.state.time = op.fire.nextAt;
  combat.tickFire();
  assert.ok(op.character.hp.stability + op.character.hp.core < before || op.defeated, "it burned");
  if (!op.defeated) {
    assert.equal(op.fire.intensity, 4);
    op.prone = true;
    combat.state.time = op.fire.nextAt;
    combat.tickFire();
    if (!op.defeated) assert.equal(op.fire.intensity, 1, "prone: −3");
  }
});

test("Suppressed: someone whose Decision meter hasn't filled can't Dodge", () => {
  const { combat } = setup({ weapon: "hushpuppy", ammo: "ammo-pst", rating: 6 });
  untilJohn(combat);
  assert.equal(combat.unit("op").filledOnce, false);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  let p = untilJohn(combat);
  if (p.step === "attack-exertion") { combat.chooseExertion(false); p = combat.state.pending; }
  assert.equal(combat.unit("op").filledOnce, false, "still hasn't seen the fight");
  combat.submitRoll(combat.rollSpec().sides.map(() => 1));
  assert.notEqual(combat.state.pending?.step, "defense-exertion", "no Dodge");
  assert.equal(combat.state.pending?.outcome?.winner, "attacker");
});

test("Both Barrels: two rounds, the damage dice twice as two hits; the Coach Gun only up close", () => {
  const d = profile("pocket-derringer", { distance: 1, both: true });
  assert.deepEqual(d.damageDice, [4, 4]);
  assert.equal(d.splitHits, 2);
  assert.equal(d.mods.BOTH, -2);
  const { combat } = setup({ weapon: "coach-gun", ammo: "ammo-shl", op: { col: 4, row: 1 } });
  untilJohn(combat);
  assert.equal(combat.firePlan(combat.unit("john"), { targetId: "op", both: true }).both, false, "3 away: too far");
  combat.unit("op").pos = { ...combat.unit("john").pos };
  const near = combat.firePlan(combat.unit("john"), { targetId: "op", both: true });
  assert.equal(near.both, true);
  assert.deepEqual(near.profile.damageDice, [8, 8, 8, 8, 8, 8, 8, 8], "same hex 4d8, twice");
});

test("Akimbo pairs fill both hip holsters and fire a volley", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  give(c, [{ id: "officer-9-akimbo-pair", qty: 1 }, { id: "m2911", qty: 1 }]);
  const pair = c.items.find((i) => i.weapon === "officer-9-akimbo-pair");
  const m = c.items.find((i) => i.weapon === "m2911");
  c.worn = {};
  assert.equal(wearItem(c, "hip-left", pair.uid).ok, true);
  assert.equal(c.worn["hip-left"], pair.uid);
  assert.equal(c.worn["hip-right"], pair.uid);
  assert.equal(Object.keys(holsteredGuns(c)).length, 1, "one weapon");
  assert.equal(wearItem(c, "hip-right", m.uid).ok, true, "the M2911 takes the pair out");
  assert.equal(c.worn["hip-left"], undefined);
  assert.equal(wearItem(c, "hip-left", pair.uid).ok, false, "needs both hips free");

  const { combat } = setup({ weapon: "officer-9-akimbo-pair", ammo: "ammo-pst" });
  untilJohn(combat);
  const plan = combat.firePlan(combat.unit("john"), { targetId: "op", aims: 2 });
  assert.equal(plan.aims, 0, "can't Aim");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  assert.equal(combat.unit("john").action.bursts, 2, "two shots");
});

test("Held Aim: the Aims stay for the next shot at the same target if you haven't moved", () => {
  const { combat } = setup({ weapon: "marksman-dmr", ammo: "ammo-rfl", rating: 5, op: { col: 6, row: 1 } });
  untilJohn(combat);
  const unit = combat.unit("john");
  const g = combat.guns(unit)[0];
  unit.heldAim = { uid: g.uid, targetId: "op", aims: 2, hex: { ...combat.hexOf(unit) } };
  const plan = combat.firePlan(unit, { targetId: "op", aims: 1 });
  assert.equal(plan.heldAims, 2);
  assert.equal(plan.profile.aims, 3, "2 held + 1 new");
  unit.heldAim.hex = { col: 9, row: 4 };
  assert.equal(combat.firePlan(unit, { targetId: "op", aims: 1 }).heldAims, 0, "moved: gone");
});

test("knockdown offers Poise; non-lethal stops at 1 Core; bipod, subsonic", () => {
  const { combat } = setup();
  const op = combat.unit("op");
  const damage = { applied: 99999, exact: 99999, str: 1, crit: 1, extra: 1, power: 1, momentum: 1, show: 1, phase: 1 };
  combat.dealDamage(combat.unit("john"), op, damage, { results: [6], raw: 6, pf: { kind: "gun", damageAttr: "PER", nonLethal: true }, critical: false, targetPhase: null });
  assert.equal(op.character.hp.core, 1);
  assert.equal(op.defeated, false);
  assert.equal(profile("elk-hunter", { distance: 5, shooterProne: true }).mods.BRACE, 3);
  assert.equal(profile("elk-hunter", { distance: 5, high: 1 }).mods.BRACE, 3);
  assert.equal(profile("elk-hunter", { distance: 5 }).mods.BRACE, -2);
  assert.equal(profile("whisper-rifle", { distance: 8 }).range, 1);
  assert.equal(profile("whisper-rifle", { distance: 10 }).range, 4, "past 8 hexes the penalty doubles (2 → 4)");
  assert.equal(profile("beanbag-riot-gun", { distance: 2 }).knockdown, true);
});

test("recoil: the Nitro's next Preparation is longer; the Big Game .458 costs Dodge", () => {
  const { combat } = setup({ weapon: "m2911", ammo: "ammo-pst" });
  untilJohn(combat);
  const unit = combat.unit("john");
  unit.recoilPrep = 2;
  const plain = combat.firePlan(unit, { targetId: "op" }).timing.preparation.seconds;
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  assert.ok(Math.abs(unit.action.timing.preparation - plain - 2) < 1e-9);
  assert.equal(unit.recoilPrep, 0);
  const op = combat.unit("op");
  op.recoilDodge = -2;
  assert.equal(combat.dodgeModifier({ targetId: "op", targetPhase: "decision", profile: { kind: "gun" } }), 2 - 2);
});

test("armor piercing: only the first piece; past a broken Shell straight to Stability/Core; Shields still stop it", async () => {
  const { resolveArmorHit } = await import("../public/js/engine/armor.js");
  const track = [{ shape: "shell", threshold: 10 }, { shape: "shell", threshold: 10 }, { shape: "shield", threshold: 50 }];
  assert.equal(resolveArmorHit(track, 40).remaining, 0, "normally the Shield stops it");
  const p = resolveArmorHit(track, 40, undefined, { piercing: true });
  assert.equal(p.remaining, 30, "breaks the first Shell, the rest goes straight through");
  assert.equal(p.broke.length, 1);
  assert.equal(resolveArmorHit(track, 8, undefined, { piercing: true }).remaining, 0, "below the Threshold the Shell absorbs it");
  const shieldFirst = [{ shape: "shield", threshold: 20 }, { shape: "shell", threshold: 5 }];
  assert.equal(resolveArmorHit(shieldFirst, 40, undefined, { piercing: true }).remaining, 0, "a Shield works as usual");
  assert.equal(profile("thunderclap-50", { distance: 8 }).piercing, true);
});

test("Fan the Hammer, High Noon, one-round reloads, Brass Knuckles", async () => {
  const { reloadSecondsOf } = await import("../public/js/engine/rules.js");
  const peace = WEAPONS["peacemaker-six-shooter"];
  assert.equal(reloadSecondsOf(peace), 30, "a full cylinder: ×5");
  assert.equal(reloadSecondsOf(peace, 2), 10, "two rounds: a third of it");
  assert.equal(reloadSecondsOf(WEAPONS["moonclip-model"], 2), 6, "moon clips: always the normal time");

  const { combat } = setup({ weapon: "peacemaker-six-shooter", ammo: "ammo-rev" });
  untilJohn(combat);
  const plan = combat.firePlan(combat.unit("john"), { targetId: "op", fan: true, aims: 2 });
  assert.equal(plan.fan, true);
  assert.equal(plan.aims, 0);
  assert.equal(plan.profile.mods.FAN, -4);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", fan: true }).ok, true);
  assert.equal(combat.unit("john").action.bursts, 6, "every round in the cylinder");

  const big = setup({ weapon: "big-iron", ammo: "ammo-rev" });
  untilJohn(big.combat);
  const noon = big.combat.firePlan(big.combat.unit("john"), { targetId: "op" });
  assert.equal(noon.noon, true);
  assert.equal(noon.profile.mods.NOON, 2);
  assert.ok(!noon.timing.preparation.causes.some((c) => /Draw/.test(c)), "no draw time");

  const k = setup();
  const before = k.combat.punchProfile(k.john).damageDice;
  k.john.items = [...(k.john.items || []), { kind: "Item", catalogId: "brass-knuckles", name: "Brass Knuckles", amount: 1, knuckles: true }];
  const after = k.combat.punchProfile(k.john).damageDice;
  assert.deepEqual(after, before.map((s) => ({ 4: 6, 6: 8, 8: 10, 10: 12, 12: 20, 20: 20 })[s]));
});

test("the Lance Rail Sniper shoots through walls and uses 2 rounds a shot", async () => {
  const { addWall } = await import("../public/js/engine/walls.js");
  const { hexCenter } = await import("../public/js/engine/hexgrid.js");
  const { combat } = setup({ weapon: "lance-rail-sniper", ammo: "ammo-snp", op: { col: 8, row: 1 }, rating: 6 });
  const b = combat.board;
  const c = hexCenter(b, { col: 4, row: 0 });
  addWall(b, { x: c.x + b.radius, y: c.y - 60 }, { x: c.x + b.radius, y: c.y + 400 });
  untilJohn(combat);
  const unit = combat.unit("john");
  assert.equal(combat.sightTo(unit, combat.unit("op")).clear, false, "a wall in the way");
  assert.equal(combat.availableActions("john").find((a) => a.id === "fire").targets.includes("op"), true);
  const plan = combat.firePlan(unit, { targetId: "op" });
  assert.equal(plan.ok, true);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  for (let i = 0; i < 200 && combat.state.pending?.step !== "attack-exertion"; i++) combat.advance(0.1);
  assert.equal(combat.guns(unit)[0].item.mag, 1, "3 − 2");
});

test("Suppressing Fire hits the 3-hex line; split Full Auto shares bursts; the LMG needs bracing and slows you", async () => {
  const { moveSpeed } = await import("../public/js/engine/rules.js");
  const board = createBoard({ cols: 14, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 5 });
  const a = makeDuelFighter({ id: "a", name: "A", team: "npc", rating: 1 });
  const b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  const far = makeDuelFighter({ id: "far", name: "Far", team: "npc", rating: 1 });
  john.karma = 1e6;
  const speed = moveSpeed(john);
  placeOrder(john, [{ id: "light-machine-gun", qty: 1 }, { id: "ammo-hvy", qty: 3 }], 0);
  deliverDue(john, 1e12);
  const combat = new Combat({ board, fighters: [john, a, b, far], rng: () => 0.5, freeForAll: true });
  combat.place("john", { col: 1, row: 2 });
  combat.place("a", { col: 2, row: 2 });
  combat.place("b", { col: 3, row: 2 });
  combat.place("far", { col: 7, row: 2 });
  combat.begin();
  assert.equal(moveSpeed(combat.unit("john").character), speed - 2, "−2 Move Speed while carried");
  untilJohn(combat);
  const unit = combat.unit("john");
  const sup = combat.firePlan(unit, { targetId: "b", suppress: true });
  assert.deepEqual(sup.suppress.ids.sort(), ["a", "b"], "the 3-hex line, not the one far away");
  assert.equal(sup.profile.mods.BRACE, -4, "standing: not braced");
  unit.prone = true;
  assert.equal(combat.firePlan(unit, { targetId: "b" }).profile.mods.BRACE, undefined);
  const split = combat.firePlan(unit, { targetId: "a", auto: true, targetIds: ["a", "b"] });
  assert.deepEqual(split.split, ["a", "b"]);
  assert.equal(combat.choose("john", { id: "fire", targetId: "a", auto: true, targetIds: ["a", "b"] }).ok, true);
  assert.deepEqual(unit.action.burstTargets, ["a", "b", "a"]);
});
