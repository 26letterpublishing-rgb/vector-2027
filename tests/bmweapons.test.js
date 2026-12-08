// Black Market weapons (2026-12-06): listings, delivery, Amp, Amp rounds and
// the weapons' own rules in a fight (engine/bmweapons.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, computeDamage, damageMultipliers, damageAmp } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS, AMMO } from "../public/js/engine/config.js";
import { BM_ITEMS, receiveBmOrder } from "../public/js/engine/blackmarket.js";
import { BM_WEAPON_IDS } from "../public/js/engine/bmweapondefs.js";
import { weaponAmp, withBmAmp, curvedPath, bmTick } from "../public/js/engine/bmweapons.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";
import { addWall } from "../public/js/engine/walls.js";

// A Black Market order that arrives (clean unless said otherwise).
function deliver(c, itemId, outcome = "clean") {
  const it = BM_ITEMS.find((i) => i.id === itemId);
  const order = { id: "o" + Math.random(), itemId, name: it.name, price: it.price, dealer: "x", outcome, status: "told" };
  c.bmOrders = [...(c.bmOrders || []), order];
  return receiveBmOrder(c, order, () => 0.5).item;
}
function setup({ items = [], john = { col: 1, row: 1 }, op = { col: 3, row: 1 }, rating = 4, opRating = 1, milestones = 0, abilities = [], outcome = "clean" } = {}) {
  const board = createBoard({ cols: 30, rows: 8 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: opRating })];
  const c = fighters[0];
  c.milestonesSeen = milestones;
  c.abilities = [...(c.abilities || []), ...abilities.map((id) => ({ id }))];
  for (const id of items) deliver(c, id, outcome);
  const combat = new Combat({ board, fighters, rng: () => 0.5, freeForAll: true });
  combat.place("john", john);
  combat.place("op", op);
  combat.begin();
  return { combat, john: c, board };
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
// Fire and roll the To-Hit (all 6s): returns the pending step after it.
function shoot(combat, choice) {
  untilJohn(combat);
  const r = combat.choose("john", { id: "fire", targetId: "op", ...choice });
  assert.equal(r.ok, true, r.error);
  let p = untilJohn(combat);
  if (p.step === "attack-exertion") { combat.chooseExertion(0); p = combat.state.pending; }
  combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  return combat.state.pending;
}

test("the Black Market lists all 13 weapons at Jason's Yomi, their ammo and Amp rounds", () => {
  const price = (id) => BM_ITEMS.find((i) => i.id === id)?.price;
  assert.equal(BM_WEAPON_IDS.length, 13);
  assert.deepEqual(Object.fromEntries(BM_WEAPON_IDS.map((id) => [id, price(id)])), {
    "leash-smart-pistol": 60, "bloodhound-rifle": 90, "ray9-laser-pistol": 45, "heliostat-laser-rifle": 120, "hydra-pattern-rifle": 160,
    "thunderclap-sonic-shotgun": 90, "creeper-needler": 110, wallwalker: 300, "erasure-beam": 350, "sunrise-launcher": 500,
    "widowmaker-mine": 40, "hum-blade": 150, "hornet-swarm": 220,
  });
  assert.equal(price("ammo-whd"), 50, "Warheads: 50 Yomi each");
  for (const type of ["PST", "RFL", "FUL", "GL", "DRT", "CEL", "WHD", "MRS"]) {
    assert.ok(AMMO[`AMP-${type}`], `Amp rounds for ${type}`);
    assert.ok(BM_ITEMS.some((i) => i.ammo === `AMP-${type}`));
  }
  assert.ok(!BM_ITEMS.some((i) => i.ammo === "BAT"), "batteries are never sold");
});

test("an order arrives as a real weapon (or a box, or a mine), and the character file keeps it", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  const gun = deliver(c, "wallwalker");
  assert.equal(gun.weapon, "wallwalker");
  assert.equal(gun.slot, "back");
  assert.equal(gun.mag, 3);
  assert.ok(gun.uid);
  assert.equal(deliver(c, "hum-blade").slot, "sheath");
  assert.equal(deliver(c, "leash-smart-pistol", "fake").fake, true);
  const box = deliver(c, "amp-pst");
  assert.equal(box.ammo, "AMP-PST");
  assert.equal(box.amount, 12);
  deliver(c, "amp-pst");
  assert.equal(c.items.filter((i) => i.ammo === "AMP-PST").length, 1, "boxes of the same ammo join");
  assert.equal(c.items.find((i) => i.ammo === "AMP-PST").amount, 24);
  const mine = deliver(c, "widowmaker-mine");
  assert.equal(mine.blackMarket, "widowmaker-mine");
  assert.equal(mine.weapon, undefined, "a mine is a Bag item, set with Use Item");
  const hydra = deliver(c, "hydra-pattern-rifle");
  Object.assign(hydra, { mag2: 2, mag3: 1, ampRounds: 4 });
  const clean = cleanCharacter(JSON.parse(JSON.stringify(c)));
  const back = clean.items.find((i) => i.uid === hydra.uid);
  assert.deepEqual([back.mag2, back.mag3, back.ampRounds], [2, 1, 4]);
  assert.equal(clean.items.find((i) => i.weapon === "leash-smart-pistol").fake, true, "a fake stays fake");
  assert.equal(clean.items.find((i) => i.blackMarket === "widowmaker-mine")?.blackMarket, "widowmaker-mine");
  assert.equal(clean.items.find((i) => i.ammo === "AMP-PST").amount, 24);
});

test("Amp: ×1 + 0.1 per Milestone, fixed (×1.5, ×2) or none; Black Market Arsenal multiplies by 1.5", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  c.milestonesSeen = 3;
  assert.equal(weaponAmp(c, WEAPONS["leash-smart-pistol"]), 1.3);
  assert.equal(weaponAmp(c, WEAPONS.wallwalker), 1.5);
  assert.equal(weaponAmp(c, WEAPONS["erasure-beam"]), 2);
  assert.equal(weaponAmp(c, WEAPONS["sunrise-launcher"]), 1);
  assert.equal(weaponAmp(c, WEAPONS["m2911"] || Object.values(WEAPONS).find((w) => !w.blackMarket)), 1, "not a Black Market weapon");
  c.abilities = [{ id: "bc:black-market-arsenal" }];
  assert.equal(weaponAmp(c, WEAPONS["leash-smart-pistol"]), 1.95, "×1.3 becomes ×1.95");
  // One combined Amp with the Cybernetic Arm.
  assert.deepEqual(withBmAmp({ bmAmp: 1.25, bmAmpName: "Amp rounds ×1.25" }, { amp: 2, ampName: "Cybernetic Arm" }), { amp: 2.5, ampName: "Cybernetic Arm · Amp rounds ×1.25" });
  // Amp scales the Attribute multiplier and every ×1-and-up one, not the ones below ×1.
  const d = computeDamage({ raw: 10, strRating: 3, attr: "PER", critical: true, targetPhase: "recovery", phaseMult: 0.5, amp: 1.25, ampName: "Amp" });
  const m = damageMultipliers(d, "recovery");
  assert.equal(m.find((x) => x.key === "phase").amped, undefined, "×0.5 stays ×0.5");
  assert.equal(m.find((x) => x.key === "crit").amped, m.find((x) => x.key === "crit").value * 1.25);
  assert.equal(damageAmp(d).value, 1.25);
  assert.ok(d.applied > damageAmp(d).before);
});

test("Leash: an aimed shot locks on and can't be Dodged; the hit carries the Milestone Amp", () => {
  const { combat } = setup({ items: ["leash-smart-pistol"], milestones: 3, rating: 6 });
  combat.unit("op").filledOnce = true;
  const events = [];
  combat.onEvent = (e) => events.push(e);
  const orig = combat.emit.bind(combat);
  combat.emit = (e) => { events.push(e); orig(e); };
  const p = shoot(combat, { aims: 1 });
  assert.notEqual(p?.step, "defense-exertion", "no Dodge");
  assert.equal(combat.unit("john").bm.lock.targetId, "op");
  // Roll the damage.
  let q = combat.state.pending;
  for (let i = 0; i < 6 && q && q.step !== "damage-roll"; i += 1) {
    if (q.step === "damage-confirm") combat.confirmDamageRoll(0);
    else if (q.step === "poise-dodge") combat.answerPoise({ spend: false });
    else if (q.step === "showstopper") combat.setShowstopper(1);
    else break;
    q = combat.state.pending;
  }
  assert.equal(q.step, "damage-roll");
  combat.submitRoll(combat.rollSpec().sides.map(() => 3));
  const hit = events.find((e) => e.type === "damage" && e.targetId === "op");
  assert.ok(hit, "a damage event");
  assert.equal(hit.amp?.value, 1.3);
});

test("Amp rounds load first and fire first: ×1.25 on top of the weapon's Amp", () => {
  const { combat, john } = setup({ items: ["leash-smart-pistol", "amp-pst"] });
  const u = combat.unit("john");
  const g = combat.guns(u).find((x) => x.weapon.id === "leash-smart-pistol");
  g.item.mag = 10;
  assert.equal(combat.needsReload(u, combat.gun(u, g.uid)), true);
  combat.reloadGun(u, g.uid);
  assert.equal(g.item.mag, 12);
  assert.equal(g.item.ampRounds, 2, "two Amp rounds went in");
  assert.equal(john.items.find((i) => i.ammo === "AMP-PST").amount, 10);
  assert.equal(john.ammoSpent["AMP-PST"], 2);
  combat.unit("op").filledOnce = true;
  shoot(combat, {});
  const pf = combat.state.pending?.profile;
  assert.equal(pf.bmAmp, 1.25, "milestones 0: ×1 × Amp rounds ×1.25");
  assert.equal(g.item.ampRounds, 1);
});

test("batteries: full at every Begin Combat, never reloaded", () => {
  const { combat } = setup({ items: ["ray9-laser-pistol"] });
  const u = combat.unit("john");
  const g = combat.guns(u)[0];
  assert.equal(g.mag, 20);
  g.item.mag = 3;
  assert.equal(combat.needsReload(u, combat.gun(u, g.uid)), false);
  combat.reset();
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 3, row: 1 });
  g.item.mag = 3;
  combat.begin();
  assert.equal(combat.gun(u, g.uid).mag, 20);
});

test("Thunderclap: no farther than 2 hexes; spread dice by distance", () => {
  const { combat } = setup({ items: ["thunderclap-sonic-shotgun"], op: { col: 4, row: 1 } });
  untilJohn(combat);
  assert.match(combat.firePlan(combat.unit("john"), { targetId: "op" }).error, /only reaches 2 hexes/);
  combat.unit("op").pos = { ...combat.board && combat.unit("john").pos };
  const near = combat.firePlan(combat.unit("john"), { targetId: "op" });
  assert.equal(near.ok, true);
  assert.deepEqual(near.profile.damageDice, [8, 8, 8]);
});

test("a counterfeit weapon falls apart the first time it's used", () => {
  const { combat } = setup({ items: ["leash-smart-pistol"], outcome: "fake" });
  const events = [];
  const orig = combat.emit.bind(combat);
  combat.emit = (e) => { events.push(e); orig(e); };
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op" }).ok, true);
  untilJohn(combat);
  const g = combat.guns(combat.unit("john"))[0];
  assert.equal(g.item.broken, true);
  assert.ok(events.some((e) => e.type === "bm-fake"));
});

test("Hydra Pattern Rifle: three modes, each with its own magazine", () => {
  const { combat } = setup({ items: ["hydra-pattern-rifle"] });
  const list = combat.guns(combat.unit("john"));
  assert.deepEqual(list.map((g) => g.weapon.id), ["hydra-pattern-rifle", "hydra-flame", "hydra-grenade"]);
  assert.deepEqual(list.map((g) => g.mag), [40, 5, 4]);
  assert.equal(new Set(list.map((g) => g.uid)).size, 3);
  list[2].item.mag = 1;
  assert.equal(list[2].item.mag, 1);
  assert.equal(combat.guns(combat.unit("john"))[2].mag, 1);
});

test("Widowmaker Mine: set with Use Item, arms after 5 s, goes off when someone comes near", () => {
  const { combat } = setup({ items: ["widowmaker-mine"], op: { col: 8, row: 1 } });
  untilJohn(combat);
  const it = combat.fightItems(combat.unit("john")).find((i) => i.name === "Widowmaker Mine");
  assert.ok(it, "listed under Use Item");
  assert.equal(combat.choose("john", { id: "use-item", index: it.index, name: it.name }).ok, true);
  for (let i = 0; i < 400 && !(combat.state.mines || []).length; i += 1) { const p = combat.state.pending; if (p?.type === "decision") combat.hold(p.unitId); else combat.advance(0.05); }
  assert.equal(combat.state.mines.length, 1);
  const mine = combat.state.mines[0];
  combat.state.time = mine.armAt + 0.01;
  bmTick(combat);
  assert.equal(combat.state.mines.length, 1, "it armed under John: he has to step away first");
  combat.unit("op").pos = { ...combat.unit("john").pos }; // someone steps on it
  bmTick(combat);
  assert.equal(combat.state.mines.length, 0, "it went off");
  combat.takeDueRockets();
  const blast = combat.state.resolutions.find((r) => r.blast?.mine);
  assert.ok(blast, "a blast on its hex");
  assert.equal(blast.blast.profile.weapon, "widowmaker-mine");
  assert.equal(blast.blast.profile.noPush, true);
});

test("Nanites: 1d6, then 2d6 … every 5 s until a Medical check purges them", () => {
  const { combat } = setup({ items: ["creeper-needler"] });
  const op = combat.unit("op");
  const pf = { kind: "gun", damageAttr: "PER", bm: { nanites: { every: 5, die: 6, max: 6 } } };
  op.bm = { nanites: { by: "john", at: combat.state.time, n: 1, pf } };
  const before = op.character.hp.stability + op.character.hp.core;
  combat.state.pending = null;
  combat.advance(0.01);
  assert.equal(op.bm.nanites.n, 2);
  assert.ok(op.character.hp.stability + op.character.hp.core <= before);
  const purge = combat.availableActions("op").find((a) => a.id === "purge-nanites");
  assert.ok(purge, "someone with nanites can be treated");
});

test("Hum Blade: Deflect +3 against melee while in hand; Flow adds a d12 per hit in a row", () => {
  const { combat } = setup({ items: ["hum-blade"], op: { col: 1, row: 1 } });
  const john = combat.unit("john");
  const g = combat.guns(john)[0];
  john.hands = [g.uid];
  assert.equal(combat.dodgeModifier({ targetId: "john", attackerId: "op", targetPhase: "decision", profile: { kind: "punch" } }) - combat.dodgeModifier({ targetId: "john", attackerId: "op", targetPhase: "decision", profile: { kind: "gun" } }), 3);
  john.bm.flow = 2;
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "slash", targetId: "op" }).ok, true);
  untilJohn(combat);
  assert.deepEqual(combat.state.pending.profile.damageDice.filter((d) => d === 12).length, 5, "3d12 + 2d12 Flow");
});

test("Bloodhound's Tag: a hit marks them; shots curve around a wall to a marked target", () => {
  const { combat, board } = setup({ items: ["bloodhound-rifle"], op: { col: 5, row: 3 } });
  const j = combat.unit("john");
  const o = combat.unit("op");
  const mx = (j.pos.x + o.pos.x) / 2;
  addWall(board, { x: mx, y: Math.min(j.pos.y, o.pos.y) - 70 }, { x: mx, y: Math.max(j.pos.y, o.pos.y) + 70 }); // a short wall: there's a way around
  const w = WEAPONS["bloodhound-rifle"];
  assert.equal(combat.sightTo(j, o, w).clear, false, "not marked: the wall blocks");
  assert.ok(curvedPath(board, combat.hexOf(j), combat.hexOf(o)) > 0);
  j.bm.marks = { op: true };
  assert.equal(combat.sightTo(j, o, w).clear, true, "marked: the shot curves round");
  assert.equal(combat.sightTo(j, o).clear, false, "other guns still can't");
});

test("the damage show: AMPLIFIED slams after the multipliers, each ×1-and-up one counts up, then the number", async () => {
  const { damagePlan } = await import("../public/js/ui/damageshow.js");
  const d = computeDamage({ raw: 40, strRating: 3, attr: "PER", critical: true, targetPhase: "recovery", phaseMult: 2, amp: 1.8, ampName: "Amp" });
  const plan = damagePlan({ amount: d.applied, raw: 40, multipliers: damageMultipliers(d, "recovery"), amp: damageAmp(d), before: { stability: 3, core: 10 }, after: { stability: 0, core: 0 } });
  assert.ok(plan.amp, "an Amp step");
  assert.equal(plan.steps[plan.steps.length - 1].shown, damageAmp(d).before, "the slams end on the number before the Amp");
  assert.ok(plan.amp.at >= plan.steps[plan.steps.length - 1].at, "AMPLIFIED comes after the last multiplier");
  assert.equal(plan.amp.ups.length, plan.steps.length, "every multiplier here is ×1 or more: each counts up");
  assert.ok(plan.amp.ups.every((u, i) => i === 0 || u.at > plan.amp.ups[i - 1].at), "one at a time");
  assert.ok(plan.amp.numberAt > plan.amp.ups[plan.amp.ups.length - 1].at, "then the number");
  assert.equal(plan.amp.final, d.applied);
  assert.ok(plan.ringAt > plan.amp.numberAt, "the ring waits for it");
});

test("Wallwalker: through walls only while Aiming", () => {
  const { combat, board } = setup({ items: ["wallwalker"], op: { col: 6, row: 1 } });
  const j = combat.unit("john").pos;
  const o = combat.unit("op").pos;
  const mx = (j.x + o.x) / 2;
  addWall(board, { x: mx, y: j.y - 200 }, { x: mx, y: j.y + 200 });
  untilJohn(combat);
  assert.ok(combat.availableActions("john").find((x) => x.id === "fire")?.targets.includes("op"), "the X-Ray Scope sees them");
  assert.match(combat.firePlan(combat.unit("john"), { targetId: "op", aims: 0 }).error, /Aim at least once/);
  assert.equal(combat.firePlan(combat.unit("john"), { targetId: "op", aims: 1 }).ok, true);
});
