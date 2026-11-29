// Jason's three "very unique" weapons (2026-11-28): Katana Blade, Combat
// Rifle (3-Round Burst) and Rocket Launcher (hex target, blast, push-back).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat, rocketFlightSeconds } from "../public/js/engine/combat.js";
import { makeDuelFighter, computeDamage, gunTiming, damageMultipliers } from "../public/js/engine/rules.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, wearItem, catalogItem, holsteredGuns } from "../public/js/engine/shop.js";

function give(c, lines) {
  c.karma = 1e6;
  placeOrder(c, lines, 0);
  deliverDue(c, 1e12);
}

function setup({ weapon, ammo, john = { col: 1, row: 1 }, others = [["op", { col: 2, row: 1 }]], rating = 4 } = {}) {
  const board = createBoard({ cols: 10, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating })];
  for (const [id] of others) fighters.push(makeDuelFighter({ id, name: id.toUpperCase(), team: id === "op" ? "npc" : "pc", rating: 1 }));
  give(fighters[0], [{ id: weapon, qty: 1 }, ...(ammo ? [{ id: ammo, qty: 2 }] : [])]);
  const combat = new Combat({ board, fighters, rng: () => 0.25, freeForAll: true });
  combat.place("john", john);
  for (const [id, hex] of others) combat.place(id, hex);
  combat.begin();
  return { combat, board, john: fighters[0] };
}

// Run until John has to decide or roll; everyone else holds.
function untilJohn(combat, limit = 200) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
const maxRoll = (combat) => combat.rollSpec().sides.map((s) => s);

test("shop: the three weapons, their prices, delivery and where they're carried", () => {
  assert.deepEqual(["katana", "combat-rifle", "rocket-launcher"].map((id) => catalogItem(id).price), [300, 450, 5000]);
  assert.deepEqual(["katana", "combat-rifle", "rocket-launcher"].map((id) => catalogItem(id).slot), ["sheath", "back", "back"]);
  assert.equal(catalogItem("katana").deliverySeconds, 3600);
  assert.equal(catalogItem("rocket-launcher").deliverySeconds, 7 * 86400);
  assert.equal(catalogItem("ammo-rfl").rounds, 30);
  assert.equal(catalogItem("ammo-rkt").rounds, 1);
});

test("carry: the katana's sheath doesn't use a hip holster; one long gun on the back strap", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  give(c, [{ id: "katana", qty: 1 }, { id: "m2911", qty: 2 }, { id: "combat-rifle", qty: 1 }, { id: "rocket-launcher", qty: 1 }]);
  const uid = (id) => c.items.find((i) => i.weapon === id).uid;
  assert.equal(wearItem(c, "hip-left", uid("katana")).ok, false, "a katana isn't a pistol");
  assert.equal(wearItem(c, "hip-left", uid("combat-rifle")).ok, false, "a rifle doesn't fit a hip holster");
  const board = createBoard({ cols: 8, rows: 4 });
  const combat = new Combat({ board, fighters: [c, makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 })] });
  combat.place("a", { col: 1, row: 1 });
  combat.place("b", { col: 5, row: 1 });
  combat.begin(); // Begin Combat fills the free carry slots
  const carried = holsteredGuns(c);
  assert.equal(carried.sheath.weapon, "katana");
  assert.ok(carried["hip-left"] && carried["hip-right"], "both pistols still holstered");
  assert.ok(["combat-rifle", "rocket-launcher"].includes(carried.back.weapon), "one long gun on the back");
});

test("Katana: two hands 2d10, one hand 1d10; To-Hit +2; a critical adds ×1.25 on top of ×2", () => {
  const { combat } = setup({ weapon: "katana" });
  untilJohn(combat);
  const slash = combat.availableActions("john").find((a) => a.id === "slash");
  assert.ok(slash?.enabled);
  const two = combat.slashPlan(combat.unit("john"), { targetId: "op", twoHanded: true });
  assert.deepEqual(two.profile.damageDice, [10, 10]);
  assert.equal(two.profile.modifier, 2);
  assert.deepEqual(combat.slashPlan(combat.unit("john"), { targetId: "op", twoHanded: false }).profile.damageDice, [10]);
  // Timing: its own phases plus the draw from the sheath.
  assert.ok(two.draw);
  const d = computeDamage({ raw: 10, strRating: 1, critical: true, targetPhase: "decision", critExtra: 1.25 });
  assert.equal(d.applied, 25, "10 × 2 × 1.25");
  assert.ok(damageMultipliers(d, "decision").some((m) => m.key === "edge" && m.value === 1.25));
  assert.equal(computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: "decision", critExtra: 1.25 }).applied, 10, "no crit, no extra");
});

test("Katana: a full slash lands and deals its damage", () => {
  const { combat } = setup({ weapon: "katana" });
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "slash", targetId: "op", twoHanded: true }).ok, true);
  const p = untilJohn(combat);
  assert.equal(p.type, "resolution");
  assert.equal(p.profile.kind, "melee");
  combat.chooseExertion(false);
  combat.submitRoll(maxRoll(combat));
  if (combat.state.pending?.step === "defense-exertion") combat.chooseExertion(false);
  combat.submitRoll([1]);
  combat.confirmDamageRoll();
  const before = combat.unit("op").character.hp.stability + combat.unit("op").character.hp.core;
  combat.submitRoll([5, 5]);
  const after = combat.unit("op").character.hp.stability + combat.unit("op").character.hp.core;
  assert.ok(after < before);
});

test("Combat Rifle burst: 3 rounds, +2 To-Hit, triple Recovery, halved multipliers", () => {
  const { combat } = setup({ weapon: "combat-rifle", ammo: "ammo-rfl", others: [["op", { col: 4, row: 1 }]] });
  untilJohn(combat);
  const u = combat.unit("john");
  const single = combat.firePlan(u, { targetId: "op" });
  const burst = combat.firePlan(u, { targetId: "op", burst: true });
  assert.equal(burst.profile.modifier - single.profile.modifier, 2);
  assert.ok(Math.abs(burst.timing.recovery.seconds - 3 * single.timing.recovery.seconds) < 1e-9);
  // Halved multipliers: ×2 crit → ×1.5, phase ×1.5 → ×1.25, PER (Rating 4 → 2.2) → 1.6.
  const d = computeDamage({ raw: 10, strRating: 4, attr: "PER", critical: true, targetPhase: "execution", halve: true });
  assert.ok(Math.abs(d.crit - 1.5) < 1e-9 && Math.abs(d.phase - 1.25) < 1e-9 && Math.abs(d.str - 1.6) < 1e-9);
  assert.equal(gunTiming(u.character, WEAPONS["combat-rifle"], { burst: true }).recovery.seconds, 3 * gunTiming(u.character, WEAPONS["combat-rifle"]).recovery.seconds);
});

test("Combat Rifle burst: lands 3 times when the Dodge misses by 6+, uses 3 rounds", () => {
  const { combat, john } = setup({ weapon: "combat-rifle", ammo: "ammo-rfl", others: [["op", { col: 4, row: 1 }]] });
  john.skills.Firearms = 10; // make sure the Dodge misses by plenty
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", burst: true }).ok, true);
  const events = [];
  combat.on((e) => events.push(e));
  untilJohn(combat);
  const rifle = combat.guns(combat.unit("john")).find((g) => g.weapon.id === "combat-rifle");
  assert.equal(rifle.item.mag, 12, "15 − 3");
  combat.chooseExertion(false);
  combat.submitRoll(maxRoll(combat));
  if (combat.state.pending?.step === "defense-exertion") combat.chooseExertion(false);
  combat.submitRoll([1]);
  combat.confirmDamageRoll();
  combat.submitRoll([1]);
  const hits = events.filter((e) => e.type === "damage" && e.targetId === "op");
  assert.equal(hits.length, combat.unit("op").defeated ? hits.length : 3);
  assert.ok(hits.length >= 1);
});

test("Rocket: fired at a hex, no Dodge, flies at a Rating-30 runner's speed, then the blast", () => {
  const { combat, board, john } = setup({
    weapon: "rocket-launcher", ammo: "ammo-rkt",
    john: { col: 1, row: 2 }, others: [["op", { col: 5, row: 2 }], ["jane", { col: 6, row: 2 }]],
  });
  john.skills.Ordnance = 12; // land it on the hex (the Rocket Launcher uses Ordnance, not Firearms)
  untilJohn(combat);
  const option = combat.availableActions("john").find((a) => a.id === "rocket");
  assert.ok(option.enabled);
  assert.equal(combat.choose("john", { id: "rocket", targetHex: { col: 5, row: 2 } }).ok, true);
  assert.equal(combat.unit("john").action.profile?.skill ?? combat.gunProfile(john, WEAPONS["rocket-launcher"], {}).skill, "Ordnance");
  const events = [];
  combat.on((e) => events.push(e));
  const p = untilJohn(combat);
  assert.equal(p.type, "resolution");
  assert.equal(p.targetId, null);
  combat.chooseExertion(false);
  combat.submitRoll(maxRoll(combat));
  // No Dodge: the rocket is in the air.
  assert.equal(combat.state.rockets.length, 1);
  assert.deepEqual(combat.state.rockets[0].hex, { col: 5, row: 2 });
  const flight = rocketFlightSeconds(board, combat.unit("john").pos, hexCenter(board, { col: 5, row: 2 }));
  assert.ok(flight > 0.2 && flight < 2, `flight ${flight}`);
  // Combat time passes until it explodes.
  const q = untilJohn(combat);
  assert.equal(q.step, "damage-confirm");
  assert.ok(q.blast);
  const victims = Object.fromEntries(q.blast.victims.map((v) => [v.id, v.share]));
  assert.equal(victims.op, 1, "same hex: full damage");
  assert.equal(victims.jane, 0.75, "1 hex away: −25%");
  combat.confirmDamageRoll();
  const janeBefore = { ...combat.unit("jane").pos };
  combat.submitRoll([12, 12, 12, 12, 12]);
  assert.ok(events.some((e) => e.type === "explosion"));
  const jane = combat.unit("jane");
  if (!jane.defeated) assert.notDeepEqual(jane.pos, janeBefore, "Jane is blown back");
});

test("Reset Combat puts every magazine and spare round back as the fight began", () => {
  const { combat, john } = setup({ weapon: "combat-rifle", ammo: "ammo-rfl", others: [["op", { col: 4, row: 1 }]] });
  const rifle = john.items.find((i) => i.weapon === "combat-rifle");
  const box = () => john.items.find((i) => i.ammo === "RFL" && !i.uid)?.amount || 0;
  assert.equal(rifle.mag, 15);
  assert.equal(box(), 60);
  rifle.mag = 4;                        // rounds fired…
  combat.reloadGun(combat.unit("john"), rifle.uid); // …and a reload from the box
  assert.equal(rifle.mag, 15);
  assert.equal(box(), 49);
  combat.reset();
  assert.equal(rifle.mag, 15);
  assert.equal(box(), 60, "spare rounds back");
  assert.equal(john.ammoSpent, undefined);
});

test("Rocket: a miss drifts 1 hex (2 if missed by 5+)", () => {
  const { combat, john } = setup({ weapon: "rocket-launcher", ammo: "ammo-rkt", john: { col: 1, row: 2 }, others: [["op", { col: 6, row: 2 }]] });
  john.skills.Firearms = 1;
  untilJohn(combat);
  combat.choose("john", { id: "rocket", targetHex: { col: 6, row: 2 } });
  untilJohn(combat);
  combat.chooseExertion(false);
  combat.submitRoll(combat.rollSpec().sides.map(() => 1)); // a terrible roll
  const r = combat.state.rockets[0];
  assert.notDeepEqual(r.hex, { col: 6, row: 2 }, "it drifted");
});

test("Rocket: needs line of sight to the hex", async () => {
  const { paintHeights } = await import("../public/js/engine/terrain.js");
  const { combat, board } = setup({ weapon: "rocket-launcher", ammo: "ammo-rkt", john: { col: 1, row: 2 }, others: [["op", { col: 6, row: 2 }]] });
  for (let i = 0; i < 2; i += 1) paintHeights(board, [{ col: 3, row: 2 }], +1);
  untilJohn(combat);
  const plan = combat.rocketPlan(combat.unit("john"), { targetHex: { col: 6, row: 2 } });
  assert.equal(plan.ok, false);
});
