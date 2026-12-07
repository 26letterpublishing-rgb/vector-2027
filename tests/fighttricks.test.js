// Fight tricks (engine/fighttricks.js): Return to Sender, Unobserved, Static Touch, Signal Jam, Wireless Takeover.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";
import { fightAbilityOptions, useFightAbility } from "../public/js/engine/fightabilities.js";
import { FT_RULES, nullOf } from "../public/js/engine/fighttricks.js";
import { CHAOS_ENGINEER, DRONE_SHEPHERD } from "../public/js/engine/classabilities.js";

const give = (f, ids) => { f.abilities = [...(f.abilities || []), ...ids.map((id) => ({ id, name: id }))]; };
function shop(c, lines) { c.karma = 1e6; placeOrder(c, lines, 0); deliverDue(c, 1e12); }
function mech(c) {
  c.orders = [{ id: "o-" + c.id, lines: [{ id: "titan-mk1", name: "Titan Frame Mk I", qty: 1, color: "Grey" }], arriveAt: 0 }];
  deliverDue(c, 1, () => "mech-" + c.id);
  assert.equal(wearItem(c, "mech", "mech-" + c.id).ok, true);
}

// John (pc) and OP (npc), plus optional Amy (pc, John's ally).
function duel({ john = [], op = [], johnGear = [], opGear = [], johnAt = { col: 1, row: 2 }, opAt = { col: 5, row: 2 }, amyAt = null, opMech = false, rating = 4, rng = () => 0.5 } = {}) {
  const board = createBoard({ cols: 14, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  if (amyAt) fighters.push(makeDuelFighter({ id: "amy", name: "Amy", team: "pc", rating: 2 }));
  give(fighters[0], john);
  give(fighters[1], op);
  if (johnGear.length) shop(fighters[0], johnGear);
  if (opGear.length) shop(fighters[1], opGear);
  if (opMech) mech(fighters[1]);
  const combat = new Combat({ board, fighters, rng });
  combat.place("john", johnAt);
  combat.place("op", opAt);
  if (amyAt) combat.place("amy", amyAt);
  combat.begin();
  return combat;
}
// Run until John decides or a roll waits; everyone else holds.
function untilJohn(combat, limit = 400) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
// John's throw / shot up to its To-Hit, rolled high.
function attackRoll(combat) {
  const p = untilJohn(combat);
  if (p.step === "attack-exertion") combat.chooseExertion(false);
  assert.equal(combat.state.pending.step, "attack-roll");
  combat.submitRoll(combat.rollSpec().sides.map((s) => s));
}

test("Signal Jam and Wireless Takeover are in the Class lists", () => {
  const jam = CHAOS_ENGINEER.find((e) => e.id === "ce:signal-jam");
  assert.deepEqual({ kind: jam.kind, attr: jam.attr, from: jam.from, skills: jam.skills }, { kind: "combat", attr: "INT", from: { skill: "Technology", start: 3 }, skills: { Technology: 3 } });
  const wt = DRONE_SHEPHERD.find((e) => e.id === "ds:wireless-takeover");
  assert.deepEqual({ kind: wt.kind, attr: wt.attr, from: wt.from, skills: wt.skills, needs: wt.needs }, { kind: "between", attr: "INT", from: { skill: "Technology", start: 3 }, skills: { Technology: 3 }, needs: ["ds:relay-chain"] });
  assert.ok(DRONE_SHEPHERD.some((e) => e.id === "ds:relay-chain"));
});

test("Return to Sender: a grenade thrown at you lands on the thrower's hex, once per fight", () => {
  const combat = duel({ op: ["bc:return-to-sender"], johnGear: [{ id: "frag-grenade", qty: 2 }] });
  const op = combat.unit("op"), john = combat.unit("john");
  assert.equal(fightAbilityOptions(combat, "op").find((a) => a.id === "bc:return-to-sender").note, "ready");
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "throw", grenade: "frag-grenade", targetHex: combat.hexOf(op) }).ok, true);
  attackRoll(combat);
  assert.deepEqual(combat.liveGrenades()[0].hex, combat.hexOf(john));
  assert.equal(op.used["bc:return-to-sender"], true);
  assert.equal(fightAbilityOptions(combat, "op").find((a) => a.id === "bc:return-to-sender").note, "used this fight");
});

test("Return to Sender: a rocket aimed at you comes back; one aimed elsewhere doesn't", () => {
  const combat = duel({ op: ["bc:return-to-sender"], johnGear: [{ id: "rocket-launcher", qty: 1 }, { id: "ammo-rkt", qty: 2 }] });
  combat.unit("john").character.skills.Ordnance = 12;
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "rocket", targetHex: { col: 6, row: 3 } }).ok, true);
  attackRoll(combat);
  assert.deepEqual(combat.state.rockets[0].hex, { col: 6, row: 3 }, "not aimed at OP");
  assert.ok(!combat.unit("op").used["bc:return-to-sender"]);

  const c2 = duel({ op: ["bc:return-to-sender"], johnGear: [{ id: "rocket-launcher", qty: 1 }, { id: "ammo-rkt", qty: 2 }] });
  c2.unit("john").character.skills.Ordnance = 12;
  untilJohn(c2);
  assert.equal(c2.choose("john", { id: "rocket", targetHex: c2.hexOf(c2.unit("op")) }).ok, true);
  attackRoll(c2);
  assert.deepEqual(c2.state.rockets[0].hex, c2.hexOf(c2.unit("john")));
});

test("Return to Sender: a Lock-On rocket loses its lock and lands on the thrower; never an ally's", () => {
  const combat = duel({ op: ["bc:return-to-sender"], johnGear: [{ id: "homing-launcher", qty: 1 }, { id: "ammo-rkt", qty: 2 }] });
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "rocket", targetHex: combat.hexOf(combat.unit("op")) }).ok, true);
  attackRoll(combat);
  const r = combat.state.rockets[0];
  assert.deepEqual(r.hex, combat.hexOf(combat.unit("john")));
  assert.ok(!r.follow);

  const c2 = duel({ johnGear: [{ id: "frag-grenade", qty: 1 }], amyAt: { col: 5, row: 2 }, opAt: { col: 10, row: 4 } });
  give(c2.unit("amy").character, ["bc:return-to-sender"]);
  untilJohn(c2);
  c2.choose("john", { id: "throw", grenade: "frag-grenade", targetHex: { col: 5, row: 2 } });
  attackRoll(c2);
  assert.deepEqual(c2.liveGrenades()[0].hex, { col: 5, row: 2 }, "an ally's grenade isn't sent back");
});

test("Unobserved: out of every enemy's sight banks +Null for the next Dodge", () => {
  const combat = duel({ op: ["ge:unobserved"], opAt: { col: 2, row: 2 } });
  const op = combat.unit("op");
  op.character.attributes.NUL = { dice: [8], visible: true };
  const n = nullOf(op.character);
  assert.ok(n >= 1);
  combat.advance(0.05);
  assert.equal(op.unobserved, false, "John can see them");
  // Smoke between them: no one sees OP.
  combat.state.smoke = [{ hexes: [{ col: 1, row: 2 }, { col: 2, row: 2 }], until: 1e9 }];
  combat.unit("john").atb = 0;
  combat.advance(0.05);
  assert.equal(op.unobserved, true);
  assert.equal(fightAbilityOptions(combat, "op").find((a) => a.id === "ge:unobserved").note, `next Dodge +${n}`);
  combat.state.smoke = [];
  // John punches: the Dodge has +Null, then it's spent.
  combat.unit("john").atb = 99.9;
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") combat.choose("john", { id: "punch", targetId: "op" });
    else if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  combat.chooseExertion(false);
  const p = combat.state.pending;
  combat.submitRoll([1, 1, 1]);
  assert.equal(p.step, "defense-exertion");
  const without = combat.dodgeModifier(p) - n;
  op.unobserved = false;
  assert.equal(combat.dodgeModifier(p), without);
  op.unobserved = true;
  combat.chooseExertion(false);
  combat.submitRoll(combat.rollSpec().sides.map(() => 1));
  assert.equal(op.unobserved, false, "spent on the Dodge");
});

test("Static Touch: an enemy next to you can't fire for Null × 3 s; a Mech stops", () => {
  const combat = duel({ john: ["ge:static-touch"], opGear: [{ id: "m2911", qty: 1 }], opAt: { col: 2, row: 2 } });
  const john = combat.unit("john"), op = combat.unit("op");
  john.character.attributes.NUL = { dice: [6], visible: true };
  const secs = nullOf(john.character) * FT_RULES.staticPerNull;
  const opt = fightAbilityOptions(combat, "john").find((a) => a.id === "ge:static-touch");
  assert.equal(opt.enabled, true);
  assert.deepEqual(opt.targets.map((t) => t.id), ["op"]);
  assert.equal(useFightAbility(combat, "john", "ge:static-touch", { targetId: "op" }).ok, true);
  assert.ok(Math.abs(op.empUntil - combat.state.time - secs) < 1e-9);
  assert.equal(useFightAbility(combat, "john", "ge:static-touch", { targetId: "op" }).ok, false, "once per fight");

  const far = duel({ john: ["ge:static-touch"], opGear: [{ id: "m2911", qty: 1 }], opAt: { col: 5, row: 2 } });
  assert.equal(fightAbilityOptions(far, "john").find((a) => a.id === "ge:static-touch").enabled, false, "too far to touch");

  const m = duel({ john: ["ge:static-touch"], opMech: true, opAt: { col: 2, row: 2 } });
  assert.equal(m.inMech(m.unit("op")), true);
  assert.equal(useFightAbility(m, "john", "ge:static-touch", { targetId: "op" }).ok, true);
  assert.ok(m.unit("op").staggerUntil > m.state.time);
});

test("Signal Jam: for 15 s enemy Aim, Scopes and Lock-On do nothing", () => {
  const combat = duel({ john: ["ce:signal-jam"], opGear: [{ id: "m2911", qty: 1 }, { id: "homing-launcher", qty: 1 }, { id: "ammo-rkt", qty: 2 }], opAt: { col: 5, row: 2 } });
  const op = combat.unit("op");
  const gun = op.character.items.find((i) => i.weapon === "m2911");
  gun.attachments = ["scope"];
  const toHit = () => combat.guns(op).find((g) => g.uid === gun.uid).weapon.toHit;
  const before = toHit();
  assert.ok(combat.gunProfile(op.character, WEAPONS.m2911, { aims: 2, distance: 2 }).mods.AIM > 0);
  assert.equal(combat.rocketPlan(op, { targetHex: combat.hexOf(combat.unit("john")) }).lockId, "john");
  assert.equal(useFightAbility(combat, "john", "ce:signal-jam").ok, true);
  assert.equal(combat.gunProfile(op.character, WEAPONS.m2911, { aims: 2, distance: 2 }).mods.AIM, undefined);
  assert.equal(toHit(), before - 2, "the Scope's +2 is gone");
  const plan = combat.rocketPlan(op, { targetHex: combat.hexOf(combat.unit("john")) });
  assert.equal(plan.ok, true);
  assert.equal(plan.lockId, null);
  assert.ok(combat.gunProfile(combat.unit("john").character, WEAPONS.m2911, { aims: 2, distance: 2 }).mods.AIM > 0, "your own side keeps Aim");
  combat.state.time += FT_RULES.signalJamSeconds + 0.1;
  assert.ok(combat.gunProfile(op.character, WEAPONS.m2911, { aims: 2, distance: 2 }).mods.AIM > 0, "over after 15 s");
  assert.equal(toHit(), before);
});

test("Wireless Takeover: INT + Technology against the pilot's; a success stops the Mech 10 s", () => {
  const none = duel({ john: ["ds:wireless-takeover"] });
  assert.equal(fightAbilityOptions(none, "john").find((a) => a.id === "ds:wireless-takeover").enabled, false, "no Mech");
  const combat = duel({ john: ["ds:wireless-takeover"], opMech: true, rating: 6 });
  combat.unit("john").character.skills.Technology = 4;
  const op = combat.unit("op");
  const opt = fightAbilityOptions(combat, "john").find((a) => a.id === "ds:wireless-takeover");
  assert.deepEqual(opt.targets.map((t) => t.id), ["op"]);
  assert.equal(useFightAbility(combat, "john", "ds:wireless-takeover", { targetId: "op" }).ok, true);
  assert.ok(Math.abs(op.staggerUntil - combat.state.time - FT_RULES.takeoverSeconds) < 1e-9);
  assert.equal(fightAbilityOptions(combat, "john").find((a) => a.id === "ds:wireless-takeover").note, "used this fight");
});
