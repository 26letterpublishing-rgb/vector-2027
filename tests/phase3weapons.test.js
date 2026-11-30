// Phase 3 weapons (2026-11-29): the strange and really powerful ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, gunTiming } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { placeOrder, deliverDue } from "../public/js/engine/shop.js";

function give(c, lines) {
  c.karma = 1e6;
  placeOrder(c, lines, 0);
  deliverDue(c, 1e12);
}
function setup({ weapon, ammo, john = { col: 1, row: 1 }, op = { col: 2, row: 1 }, rating = 4, rng = () => 0.5, extra = [] } = {}) {
  const board = createBoard({ cols: 20, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  for (const [id, hex] of extra) fighters.push(makeDuelFighter({ id, name: id.toUpperCase(), team: "npc", rating: 1 }));
  if (weapon) give(fighters[0], [{ id: weapon, qty: 1 }, ...(ammo ? [{ id: ammo, qty: 3 }] : [])]);
  const combat = new Combat({ board, fighters, rng, freeForAll: true });
  combat.place("john", john);
  combat.place("op", op);
  for (const [id, hex] of extra) combat.place(id, hex);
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
const profile = (id, opts, rating = 3) => {
  const { combat, john } = setup({ rating });
  return combat.gunProfile(john, WEAPONS[id], opts);
};

test("Sovereign Auto-Mag: two shots a Fire Gun; below DEX 6 −3", () => {
  assert.equal(profile("sovereign-auto-mag", { distance: 2 }, 3).mods.WEAK, -3);
  assert.equal(profile("sovereign-auto-mag", { distance: 2 }, 6).mods.WEAK, undefined);
  const { combat } = setup({ weapon: "sovereign-auto-mag", ammo: "ammo-pst" });
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  assert.equal(combat.unit("john").action.bursts, 2);
});

test("Swarm Smart-SMG needs Computers 2; Tempest splits among 3 and overheats", () => {
  assert.equal(profile("swarm-smart-smg", { distance: 2 }).mods.SKILL, -4);
  const { combat } = setup({ weapon: "tempest-smg", ammo: "ammo-smg", extra: [["b", { col: 3, row: 1 }], ["c", { col: 4, row: 1 }]] });
  untilJohn(combat);
  const unit = combat.unit("john");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", auto: true, targetIds: ["op", "b", "c"] }).ok, true);
  assert.deepEqual(unit.action.burstTargets, ["op", "b", "c", "op"]);
  unit.lastAutoUid = unit.action.gunUid;
  assert.equal(combat.firePlan(unit, { targetId: "op", auto: true }).ok, false, "overheated: no Full Auto next");
});

test("Cerberus: three barrels, three hits, up close", () => {
  const p = profile("cerberus-triple-barrel", { distance: 1, both: true });
  assert.equal(p.splitHits, 3);
  assert.deepEqual(p.damageDice, [8, 8, 8, 8, 8, 8, 8, 8, 8]);
});

test("Lock-Step: the first 2 Aims cost no time; Featherweight breaks on a critical fail", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 5 });
  const plain = gunTiming(c, WEAPONS["lock-step-smartgun"], {}).preparation.seconds;
  assert.equal(gunTiming(c, WEAPONS["lock-step-smartgun"], { aims: 2 }).preparation.seconds, plain);
  assert.ok(gunTiming(c, WEAPONS["lock-step-smartgun"], { aims: 3 }).preparation.seconds > plain);
  assert.equal(WEAPONS["featherweight-magnum"].fragile, true);
  const { combat } = setup({ weapon: "featherweight-magnum", ammo: "ammo-pst" });
  const unit = combat.unit("john");
  const g = combat.guns(unit)[0];
  g.item.broken = true;
  assert.equal(combat.canFire(unit, g), false, "broken until repaired");
});

test("Gambler's Revolver: a 1 misfires", () => {
  const { combat } = setup({ weapon: "gamblers-revolver", ammo: "ammo-rev", rng: () => 0 });
  untilJohn(combat);
  combat.choose("john", { id: "fire", targetId: "op" });
  const before = combat.guns(combat.unit("john"))[0].mag;
  for (let i = 0; i < 400 && !combat.state.log.some((l) => /misfire/.test(l.text || "")); i++) {
    const p = combat.state.pending;
    if (p?.type === "decision") combat.hold(p.unitId); else combat.advance(0.05);
  }
  assert.ok(combat.state.log.some((l) => /misfire/.test(l.text || "")));
  assert.equal(combat.guns(combat.unit("john"))[0].mag, before - 1);
});

test("The Last Word: the 6th round of a full cylinder gets +3d10", () => {
  const { combat } = setup({ weapon: "the-last-word", ammo: "ammo-rev" });
  const g = combat.guns(combat.unit("john"))[0];
  g.item.fired = 5;
  untilJohn(combat);
  combat.choose("john", { id: "fire", targetId: "op" });
  for (let i = 0; i < 400 && combat.state.pending?.step !== "attack-exertion"; i++) {
    const p = combat.state.pending;
    if (p?.type === "decision") combat.hold(p.unitId); else combat.advance(0.05);
  }
  assert.deepEqual(combat.state.pending.profile.damageDice, [10, 10, 10, 10, 10]);
});

test("Family Heirloom: one free To-Hit reroll a fight", () => {
  const { combat } = setup({ weapon: "family-heirloom", ammo: "ammo-hnt" });
  untilJohn(combat);
  combat.choose("john", { id: "fire", targetId: "op" });
  for (let i = 0; i < 400 && combat.state.pending?.step !== "attack-roll"; i++) {
    const p = combat.state.pending;
    if (p?.type === "decision") combat.hold(p.unitId);
    else if (p?.step === "attack-exertion") combat.chooseExertion(false);
    else combat.advance(0.05);
  }
  assert.equal(combat.luckyAvailable("john"), true);
  assert.equal(combat.useLucky("john").ok, true);
  assert.equal(combat.luckyAvailable("john"), false);
});

test("Masterwork Nodachi: reach 2, Iaido +3 and no draw time", () => {
  const { combat } = setup({ weapon: "masterwork-nodachi", op: { col: 3, row: 1 } });
  untilJohn(combat);
  const slash = combat.availableActions("john").find((a) => a.id === "slash");
  assert.ok(slash.targets.includes("op"), "2 hexes away is in reach");
  const plan = combat.slashPlan(combat.unit("john"), { targetId: "op", twoHanded: true });
  assert.equal(plan.iaido, true);
  assert.equal(plan.profile.mods.IAIDO, 3);
  assert.ok(!plan.timing.preparation.causes.some((c) => /Draw/.test(c)));
});

test("Repairs: 25% of the price, the broken one goes, a new one is ordered", async () => {
  const { repairItem, needsRepair } = await import("../public/js/engine/shop.js");
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  give(c, [{ id: "featherweight-magnum", qty: 1 }, { id: "kevlar-vest", qty: 1 }]);
  const gun = c.items.find((i) => i.weapon === "featherweight-magnum");
  c.karma = 1000;
  assert.equal(repairItem(c, gun.uid, 0).ok, false, "not broken");
  gun.broken = true;
  assert.equal(needsRepair(gun), true);
  const r = repairItem(c, gun.uid, 0);
  assert.equal(r.ok, true);
  assert.equal(r.cost, 80, "25% of 320");
  assert.equal(c.karma, 920);
  assert.ok(!c.items.includes(gun));
  deliverDue(c, 1e12);
  const fresh = c.items.find((i) => i.weapon === "featherweight-magnum");
  assert.ok(fresh && !fresh.broken, "a new one arrives");
});

test("melee: Ground Pound shares one roll; Chainsaw fuel; Electro-Staff stuns; Riot Shield; Bullwhip; Thunder Maul needs STR 8", async () => {
  const { resolveArmorHit } = await import("../public/js/engine/armor.js");
  // Ground Pound: everyone on the target's hex.
  const s = setup({ weapon: "sledgehammer", rating: 5, extra: [["b", { col: 2, row: 1 }]] });
  untilJohn(s.combat);
  assert.equal(s.combat.choose("john", { id: "slash", targetId: "op", twoHanded: true }).ok, true);
  const act = s.combat.unit("john").action;
  assert.equal(act.shared, true);
  assert.deepEqual(act.burstTargets.sort(), ["b", "op"]);
  // Play it: the second victim gets no new To-Hit roll.
  let toHits = 0;
  for (let i = 0; i < 400; i++) {
    const p = s.combat.state.pending;
    if (!p) { s.combat.advance(0.05); continue; }
    if (p.type === "decision") { if (p.unitId === "john" && i > 5) break; s.combat.hold(p.unitId); continue; }
    if (p.step === "attack-roll") toHits++;
    if (p.step.endsWith("exertion")) s.combat.chooseExertion(false);
    else if (p.step === "damage-confirm") s.combat.confirmDamageRoll();
    else if (p.step === "showstopper") s.combat.setShowstopper(1);
    else if (p.step.startsWith("poise")) s.combat.answerPoise({});
    else s.combat.submitRoll(s.combat.rollSpec().sides.map((x) => (p.step === "defense-roll" ? 1 : x)));
  }
  assert.equal(toHits, 1, "one To-Hit for the whole hex");
  // Chainsaw fuel.
  const c = setup({ weapon: "chainsaw", rating: 5 });
  untilJohn(c.combat);
  const unit = c.combat.unit("john");
  unit.used = { [c.combat.guns(unit)[0].uid]: 10 };
  assert.equal(c.combat.slashPlan(unit, { targetId: "op", twoHanded: true }).ok, false, "out of fuel");
  // Bullwhip: half against Shields.
  assert.equal(resolveArmorHit([{ shape: "shield", threshold: 20 }], 30, undefined, { shieldHalf: true }).broke.length, 0, "30 halves to 15, under 20");
  assert.equal(WEAPONS.bullwhip.reach, 3);
  // Thunder Maul: STR 8.
  const m = setup({ weapon: "thunder-maul", rating: 4 });
  assert.equal(m.combat.canWield(m.combat.unit("john"), m.combat.guns(m.combat.unit("john"))[0]), false);
  // Riot Shield from the front.
  const r = setup({ weapon: "riot-shield", rating: 4 });
  const holder = r.combat.unit("john");
  const foe = r.combat.unit("op");
  holder.facing = 0;
  foe.pos = { x: holder.pos.x + 50, y: holder.pos.y };
  assert.ok(r.combat.riotShield(holder, foe), "in front");
  holder.facing = 180;
  assert.equal(r.combat.riotShield(holder, foe), null, "behind");
});

test("cones, the rail line, airburst minimum, Homing lock-on, Breach", async () => {
  // Punt Gun: everyone in the 60° cone within 4 hexes, one roll.
  const p = setup({ weapon: "punt-gun", ammo: "ammo-shl", john: { col: 1, row: 2 }, op: { col: 3, row: 2 }, extra: [["b", { col: 4, row: 2 }], ["side", { col: 1, row: 5 }], ["far", { col: 9, row: 2 }]] });
  untilJohn(p.combat);
  const plan = p.combat.firePlan(p.combat.unit("john"), { targetId: "op" });
  assert.equal(plan.error, undefined);
  assert.deepEqual(plan.group.sort(), ["b", "op"], "in the cone; not the one beside you or too far");
  assert.equal(p.combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  assert.equal(p.combat.unit("john").action.shared, true);
  // Railgun: the whole line.
  const r = setup({ weapon: "prototype-railgun", ammo: "ammo-rfl", john: { col: 1, row: 2 }, op: { col: 3, row: 2 }, rating: 6, extra: [["b", { col: 7, row: 2 }], ["c", { col: 5, row: 4 }]] });
  untilJohn(r.combat);
  assert.deepEqual(r.combat.firePlan(r.combat.unit("john"), { targetId: "op" }).group, ["op", "b"]);
  // Skyshot: nothing within 2 hexes.
  const s = setup({ weapon: "skyshot-flak-gun", ammo: "ammo-hvy", rating: 5 });
  untilJohn(s.combat);
  assert.equal(s.combat.rocketPlan(s.combat.unit("john"), { targetHex: { col: 3, row: 1 } }).ok, false);
  assert.equal(s.combat.rocketPlan(s.combat.unit("john"), { targetHex: { col: 5, row: 1 } }).ok, true);
  // Homing: must lock on to a person; they Dodge at −4.
  const h = setup({ weapon: "homing-launcher", ammo: "ammo-rkt", op: { col: 4, row: 1 }, rating: 5 });
  untilJohn(h.combat);
  assert.equal(h.combat.rocketPlan(h.combat.unit("john"), { targetHex: { col: 5, row: 3 } }).ok, false, "no one there");
  const hp = h.combat.rocketPlan(h.combat.unit("john"), { targetHex: { col: 4, row: 1 } });
  assert.equal(hp.lockId, "op");
  assert.equal(hp.profile.lockOn.dodge, -4);
  // Door Kicker: Breach a hex next to you.
  const d = setup({ weapon: "door-kicker", ammo: "ammo-shl" });
  untilJohn(d.combat);
  assert.ok(d.combat.availableActions("john").some((a) => a.id === "breach"));
  assert.equal(d.combat.breachPlan(d.combat.unit("john"), { targetHex: { col: 5, row: 1 } }).ok, false, "too far");
  assert.equal(d.combat.choose("john", { id: "breach", targetHex: { col: 2, row: 1 } }).ok, true);
});

test("Deploy: fire only once set up, no moving until Pack Up; Lawnmower spins up and halves your speed", async () => {
  const { moveSpeed } = await import("../public/js/engine/rules.js");
  const d = setup({ weapon: "mounted-heavy-mg", ammo: "ammo-hvy", rating: 5, op: { col: 5, row: 1 } });
  untilJohn(d.combat);
  const unit = d.combat.unit("john");
  assert.equal(d.combat.firePlan(unit, { targetId: "op" }).ok, false, "set it up first");
  assert.equal(d.combat.choose("john", { id: "deploy" }).ok, true);
  for (let i = 0; i < 400 && !unit.deployedUid; i++) { const p = d.combat.state.pending; if (p?.type === "decision" && p.unitId !== "john") d.combat.hold(p.unitId); else if (!p) d.combat.advance(0.1); else break; }
  assert.ok(unit.deployedUid);
  untilJohn(d.combat);
  assert.equal(d.combat.availableActions("john").find((a) => a.id === "move").enabled, false, "can't move");
  assert.equal(d.combat.firePlan(unit, { targetId: "op" }).ok, true);
  const l = setup({ weapon: "lawnmower-minigun", ammo: "ammo-hvy", rating: 6, op: { col: 4, row: 1 } });
  assert.ok(moveSpeed(l.john) <= Math.floor((Math.ceil(6 / 2) + 6) / 2) + 1, "halved");
  untilJohn(l.combat);
  const u2 = l.combat.unit("john");
  const slow = l.combat.firePlan(u2, { targetId: "op" }).timing.preparation.base;
  u2.spunUid = l.combat.guns(u2)[0].uid;
  assert.ok(l.combat.firePlan(u2, { targetId: "op" }).timing.preparation.base < slow, "spun up");
});

test("Tranquilizer sedates then puts to sleep; Marker tags; Phantom and Briefcase first shots; Dueling; bank shots; LeMat grapeshot", async () => {
  const { addWall } = await import("../public/js/engine/walls.js");
  const { hexCenter } = await import("../public/js/engine/hexgrid.js");
  const t = setup({ weapon: "tranquilizer-rifle", ammo: "ammo-hnt" });
  const op = t.combat.unit("op");
  const dart = { kind: "gun", damageAttr: "PER", sedate: WEAPONS["tranquilizer-rifle"].sedate, noMult: true, damageDice: [4] };
  const p = { attackerId: "john", targetId: "op", outcome: { winner: "attacker", critical: false }, attack: { check: { total: 10 } }, defense: { check: { total: 0 } }, profile: dart };
  t.combat.state.pending = p;
  t.combat.landDamage(t.combat.unit("john"), op, p, dart, [3]);
  assert.ok(op.sedatedUntil > t.combat.state.time, "sedated");
  assert.ok(t.combat.fillSpeed(op) < 1e9);
  t.combat.state.pending = p;
  t.combat.landDamage(t.combat.unit("john"), op, p, dart, [3]);
  assert.equal(op.defeated, true, "asleep");
  // Gold-Plated Showpiece: draw it in sight → −1 Dodge against it.
  const g = setup({ weapon: "gold-plated-showpiece", ammo: "ammo-pst" });
  const gu = g.combat.unit("john");
  g.combat.drawGun(gu, g.combat.guns(gu)[0].uid);
  assert.ok(g.combat.unit("op").intimidatedBy.includes("john"));
  // Bank shot: a wall near both, no line of sight.
  const r = setup({ weapon: "ricochet-special", ammo: "ammo-pst", john: { col: 1, row: 1 }, op: { col: 3, row: 1 } });
  const b = r.combat.board;
  const mid = hexCenter(b, { col: 2, row: 1 });
  addWall(b, { x: mid.x, y: mid.y - 200 }, { x: mid.x, y: mid.y + 200 });
  untilJohn(r.combat);
  const plan = r.combat.firePlan(r.combat.unit("john"), { targetId: "op" });
  assert.equal(plan.bank, true);
  assert.equal(plan.profile.mods.BANK, -3);
  // LeMat: the grapeshot barrel uses the spread.
  const l = setup({ weapon: "lemat-grapeshot", ammo: "ammo-rev" });
  untilJohn(l.combat);
  const lp = l.combat.firePlan(l.combat.unit("john"), { targetId: "op", grape: true });
  assert.equal(lp.grape, true);
  assert.deepEqual(lp.profile.damageDice, [8, 8], "1 away: 2d8");
});

test("Smoke blocks sight; Sticky Bomb is thrown at a person; the Spear is thrown and grabbed", async () => {
  const s = setup({ op: { col: 5, row: 1 } });
  const john = s.combat.unit("john");
  const op = s.combat.unit("op");
  assert.equal(s.combat.sightTo(john, op).clear, true);
  s.combat.state.smoke = [{ hexes: [{ col: 3, row: 1 }], until: s.combat.state.time + 20 }];
  assert.equal(s.combat.sightTo(john, op).reason, "smoke");
  // Sticky Bomb: needs a person on the hex.
  const k = setup({ op: { col: 3, row: 1 } });
  give(k.john, [{ id: "sticky-bomb", qty: 1 }]);
  untilJohn(k.combat);
  assert.equal(k.combat.throwPlan(k.combat.unit("john"), { grenade: "sticky-bomb", targetHex: { col: 2, row: 3 } }).ok, false);
  assert.equal(k.combat.throwPlan(k.combat.unit("john"), { grenade: "sticky-bomb", targetHex: { col: 3, row: 1 } }).stickTo, "op");
  // Spear: throw it; it lies on their hex; they grab it.
  const p = setup({ weapon: "spear", op: { col: 3, row: 1 }, rating: 5 });
  untilJohn(p.combat);
  assert.ok(p.combat.availableActions("john").find((a) => a.id === "throw-spear")?.enabled);
  assert.equal(p.combat.choose("john", { id: "throw-spear", targetId: "op" }).ok, true);
  for (let i = 0; i < 400 && !(p.combat.state.loose || []).length; i++) {
    const q = p.combat.state.pending;
    if (q?.type === "decision") p.combat.hold(q.unitId);
    else if (q?.step?.endsWith("exertion")) p.combat.chooseExertion(false);
    else if (!q) p.combat.advance(0.05);
    else break;
  }
  assert.equal(p.combat.state.loose.length, 1, "it lands on their hex");
  assert.equal(p.combat.guns(p.combat.unit("john")).length, 0, "no longer carried");
  p.combat.grabSpear(p.combat.unit("op"));
  assert.ok(p.combat.unit("op").character.items.some((i) => i.weapon === "spear"), "OP has it now");
});

test("Two-Way Grenade Rifle: the rifle fires as usual; Fire Grenade launches a 40 mm grenade at a hex", () => {
  const { combat, john } = setup({ weapon: "two-way-grenade-rifle", ammo: "ammo-rfl", op: { col: 5, row: 1 }, rating: 5 });
  give(john, [{ id: "ammo-gl", qty: 1 }]);
  untilJohn(combat);
  const unit = combat.unit("john");
  const acts = combat.availableActions("john");
  assert.ok(acts.find((a) => a.id === "fire").enabled);
  const gl = acts.find((a) => a.id === "rocket");
  assert.equal(gl.label, "Fire Grenade");
  const plan = combat.rocketPlan(unit, { targetHex: { col: 5, row: 1 } });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.profile.damageDice, [10, 10]);
  assert.equal(combat.handsUsed(unit), 0);
  assert.equal(combat.choose("john", { id: "rocket", targetHex: { col: 5, row: 1 } }).ok, true);
  for (let i = 0; i < 400 && combat.state.pending?.step !== "attack-exertion"; i++) {
    const p = combat.state.pending;
    if (p?.type === "decision") combat.hold(p.unitId); else combat.advance(0.05);
  }
  const item = unit.character.items.find((i) => i.weapon === "two-way-grenade-rifle");
  assert.equal(item.mag2, 0, "the grenade is fired");
  assert.equal(item.mag, 30, "the rifle's magazine is untouched");
  assert.equal(combat.handsUsed(unit), 2, "the rifle is in both hands now");
});
