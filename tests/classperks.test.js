// Class Ability effects on the economy (Jason, 2026-12-05/06): Black Courier's Cart Mart and Black Market
// perks, Chaos Engineer's Network and Reverence perks, Ghost Eyes' Unwritten.
import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../public/js/engine/creation.js";
import { placeOrder, primeBill, primeCancel, expressSeconds, withLoyalty, CATALOG, deliveryMs } from "../public/js/engine/shop.js";
import { cheatChance, rollOutcome, BM_DEALERS } from "../public/js/engine/blackmarket.js";
import { makeRequest, gmRequest, approveTask, requestRate } from "../public/js/engine/networktasks.js";
import { rerollCost, luckSnowball } from "../public/js/engine/abilities.js";

const make = (className = "Black Courier", abilities = []) => {
  const c = createCharacter({ id: "t", name: "T", race: "Human", className, skills: ["Athletics", "Brawn", "Melee", "Firearms"] });
  c.abilities = abilities.map((id) => ({ id, name: id }));
  return c;
};
const cheap = CATALOG.find((i) => i.price >= 10 && i.deliverySeconds === 5 * 60) || CATALOG.find((i) => i.price >= 10);

test("Prime Perks: Prime is free and never billed; it can't be cancelled", () => {
  const c = make("Black Courier", ["bc:prime-perks"]);
  c.karma = 50;
  assert.deepEqual(primeBill(c, 10 ** 12), { charged: 0, lapsed: false });
  assert.equal(c.prime.free, true);
  assert.equal(c.karma, 50);
  assert.equal(primeCancel(c, 0).ok, false);
});

test("Express Lane: one delivery step faster, then Prime; Loyalty Card: 20% off", () => {
  const c = make("Black Courier", ["bc:prime-perks", "bc:express-lane", "bc:loyalty-card"]);
  assert.equal(expressSeconds(c, 5 * 60), 2 * 60);
  assert.equal(expressSeconds(c, 30), 30);
  assert.equal(expressSeconds(make(), 5 * 60), 5 * 60);
  assert.ok(Math.abs(withLoyalty(c, 0) - 0.2) < 1e-9);
  assert.ok(Math.abs(withLoyalty(c, 0.1) - 0.28) < 1e-9);
  c.karma = 10000;
  const r = placeOrder(c, [{ id: cheap.id, qty: 1 }], 0);
  assert.equal(r.ok, true);
  assert.equal(r.order.total, cheap.price - Math.ceil(cheap.price * 0.2));
  assert.equal(r.order.arriveAt, deliveryMs(expressSeconds(c, cheap.deliverySeconds), true));
});

test("Vouched For halves the cheat chance; Off the Books: never a Snitch", () => {
  const d = BM_DEALERS.find((x) => (x.honesty || x[1]) === "Crooked");
  const crooked = d && (d.name || d[0]);
  assert.ok(crooked);
  const plain = make();
  const vouched = make("Black Courier", ["bc:vouched-for"]);
  assert.equal(cheatChance(vouched, crooked), Math.round(cheatChance(plain, crooked) / 2));
  const off = make("Black Courier", ["bc:off-the-books"]);
  let seq = 0;
  const rng = () => [0, 0.999][seq++ % 2]; // always cheats, last bad outcome (Snitch without the perk)
  assert.equal(rollOutcome(plain, crooked, rng), "snitch");
  seq = 0;
  assert.notEqual(rollOutcome(off, crooked, rng), "snitch");
});

test("Network Discount: requests cost half, refunds match", () => {
  const c = make("Chaos Engineer", ["ce:network-discount"]);
  c.karma = 100;
  assert.equal(requestRate(c), 0.5);
  assert.equal(makeRequest(c, "A favour", 200, 0), "");
  assert.equal(c.karma, 0);
  assert.equal(gmRequest(c, "deny", null, 0), "");
  assert.equal(c.karma, 100);
});

test("Unwritten: Network Tasks don't lower the Vector Score", () => {
  const c = make("Ghostwalker", ["ge:unwritten"]);
  c.network = { vectorScore: 50 };
  c.netTasks = [{ id: "x", status: "waiting", karma: 10, teaser: "t" }];
  const out = approveTask({ log: [] }, { p: c }, "p", "x", 0, () => 0.9);
  assert.equal(out.drop, 0);
  assert.equal(c.network.vectorScore, 50);
});

test("Kismet: rerolls cost 1; Luck Snowball: +1 Reverence on a critical (capped)", () => {
  assert.equal(rerollCost(make("Chaos Engineer", ["ce:kismet"]), { check: false }), 1);
  assert.equal(rerollCost(make("Chaos Engineer"), { check: false }), 2);
  const c = make("Chaos Engineer", ["ce:luck-snowball"]);
  assert.equal(luckSnowball(c), true);
  assert.equal(c.reverence, 1);
  c.reverence = 10;
  assert.equal(luckSnowball(c), false);
  assert.equal(luckSnowball(make("Chaos Engineer")), false);
});

test("Lucky 7's: +2 per 7 on any check, fused ones too; Agent of Chaos: +1 per 20% Vector Score outside fights (max 8)", async () => {
  const { checkBonus } = await import("../public/js/engine/abilities.js");
  const c = make("Chaos Engineer", ["ce:lucky-sevens", "ce:agent-of-chaos"]);
  c.network = { vectorScore: 75 };
  assert.equal(checkBonus(c, [7, 7, 3]), 4 + 3);
  assert.equal(checkBonus(c, [7], { skill: false }), 2 + 3); // no Skill needed (Jason, 2026-12-23)
  assert.equal(checkBonus(c, [14], { sevens: 2 }), 4 + 3); // two 7s that fused
  assert.equal(checkBonus(c, [7], { inFight: true }), 2);
  c.network.vectorScore = 500;
  assert.equal(checkBonus(c, []), 8);
  assert.equal(checkBonus(make("Chaos Engineer"), [7]), 0);
});

test("Repair Kit: worn armor is whole again", async () => {
  const { repairKit } = await import("../public/js/engine/shop.js");
  const c = make("Black Courier", ["bc:repair-kit"]);
  c.items = [{ uid: "a", slot: "chest", points: [{ shape: "shell", threshold: 3, broken: true }] }, { uid: "b", slot: "head", points: [{ shape: "shield", threshold: 2, broken: true }] }];
  c.worn = { chest: "a" };
  assert.equal(repairKit(c), 1);
  assert.equal(c.items[0].points[0].broken, undefined);
  assert.equal(c.items[1].points[0].broken, true);
  assert.equal(repairKit(make()), 0);
});

test("Superior Reverence: 3 Reverence buy a Milestone of their own, worth the party's Milestone", async () => {
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { superiorMilestoneN } = await import("../public/js/engine/abilities.js");
  const c = make("Ghostwalker", ["ge:superior-reverence"]);
  assert.equal(superiorMilestoneN(c, 4), 4.01);
  c.pendingMilestones = [{ n: 4.01, options: [] }];
  assert.equal(superiorMilestoneN(c, 4), 4.02);
  assert.equal(typeof LobbyHost.prototype.superiorReverence, "function");
});

test("Mandela Catalog: 5 a session, equal or lesser value, same source, never Cybernetics", async () => {
  const { mandelaSwap, mandelaLeft, mandelaPool } = await import("../public/js/engine/mandela.js");
  const { CATALOG: CAT } = await import("../public/js/engine/shop.js");
  const { BM_ITEMS } = await import("../public/js/engine/blackmarket.js");
  const c = make("Ghostwalker", ["ge:mandela-catalog"]);
  const pricey = CAT.filter((i) => !i.slot && !i.ammo && !i.blackMarket).sort((a, b) => b.price - a.price)[0];
  c.items = [{ kind: "Item", catalogId: pricey.id, name: pricey.name, amount: 6 }];
  for (let k = 0; k < 5; k++) assert.equal(mandelaSwap(c, 0, { session: 1, rng: () => 0 }).ok, true);
  assert.equal(mandelaLeft(c, 1), 0);
  assert.equal(mandelaSwap(c, 0, { session: 1 }).ok, false);
  assert.equal(mandelaLeft(c, 2), 5);
  assert.ok(c.items.slice(1).every((i) => i.catalogId && CAT.find((x) => x.id === i.catalogId).price <= pricey.price));
  const gear = BM_ITEMS.filter((i) => i.kind === "gear").sort((a, b) => b.price - a.price)[0];
  assert.ok(mandelaPool(c, { blackMarket: gear.id }).every((p) => p.source === "bm" && p.price <= gear.price && BM_ITEMS.find((x) => x.id === p.id).kind === "gear"));
  assert.equal(mandelaPool(c, { blackMarket: "ghost-eye" }).length, 0);
  assert.equal(mandelaSwap(make(), 0).ok, false);
});

test("Coin Flip: three times a session (II: five); heads = a critical success, tails = a failure", async () => {
  const { coinFlipsLeft, coinTotal, tossCoin, useCoinFlip, coinReflipCost } = await import("../public/js/engine/abilities.js");
  const one = make("Chaos Engineer", ["ce:coin-flip"]);
  assert.equal(coinFlipsLeft(one, 3), 3);
  for (let i = 0; i < 3; i++) assert.equal(useCoinFlip(one, 3), true);
  assert.equal(useCoinFlip(one, 3), false);
  assert.equal(coinFlipsLeft(one, 4), 3);
  const { checkVerdict } = await import("../public/js/engine/dice.js");
  for (const dc of [1, 8, 30]) {
    assert.equal(checkVerdict(coinTotal(dc, true), dc).critical, "success");
    assert.equal(checkVerdict(coinTotal(dc, false), dc).success, false);
  }
  const two = make("Chaos Engineer", ["ce:coin-flip", "ce:coin-flip-2", "ce:kismet"]);
  assert.equal(coinFlipsLeft(two, 1), 5);
  // Only II's gold coin can have two heads (1 in 10), and then it can't land on tails.
  const seq = (...v) => () => v.shift();
  assert.deepEqual(tossCoin(one, seq(0.05)), { gold: false, twoHeaded: false, heads: true });
  assert.deepEqual(tossCoin(one, seq(0.9)), { gold: false, twoHeaded: false, heads: false });
  assert.deepEqual(tossCoin(two, seq(0.05)), { gold: true, twoHeaded: true, heads: true });
  assert.deepEqual(tossCoin(two, seq(0.1, 0.9)), { gold: true, twoHeaded: false, heads: false });
  assert.equal(coinReflipCost(two), 1);
  assert.equal(coinFlipsLeft(make("Chaos Engineer"), 1), 0);
});

test("Getaway Driver and Express Shipping speed up Move actions", async () => {
  const { actionTiming } = await import("../public/js/engine/rules.js");
  const plain = actionTiming(make(), "move", { travelSeconds: 4 });
  const fast = actionTiming(make("Black Courier", ["bc:getaway-driver", "bc:express-shipping"]), "move", { travelSeconds: 4 });
  assert.ok(Math.abs(fast.execution.seconds - plain.execution.seconds * 0.75) < 1e-9);
  if (plain.preparation) assert.ok(Math.abs(fast.preparation.seconds - plain.preparation.seconds * 0.375) < 1e-9);
  assert.ok(fast.total < plain.total);
  assert.equal(actionTiming(make("Black Courier", ["bc:getaway-driver"]), "punch").total, actionTiming(make(), "punch").total);
});

test("Afterimage: the first damage each fight misses, and they're on a hex next to where they stood", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const board = createBoard({ cols: 12, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  fighters[1].abilities = [{ id: "ge:afterimage", name: "Afterimage" }];
  const combat = new Combat({ board, fighters, rng: () => 0.5, freeForAll: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 4, row: 2 });
  combat.begin();
  const op = combat.unit("op");
  const before = { ...op.character.hp };
  const damage = { applied: 50, exact: 50, str: 1, crit: 1, extra: 1, power: 1, momentum: 1, show: 1, phase: 1 };
  const hit = () => combat.dealDamage(combat.unit("john"), op, damage, { results: [6], raw: 6, pf: { kind: "gun", damageAttr: "PER" }, critical: false, targetPhase: null });
  hit();
  assert.deepEqual(op.character.hp, before);
  const hex = combat.hexOf(op);
  assert.equal(Math.max(Math.abs(hex.col - 4), Math.abs(hex.row - 2)) <= 1 && !(hex.col === 4 && hex.row === 2), true);
  hit();
  assert.notDeepEqual(op.character.hp, before, "only the first time");
});

test("Fight Abilities: Wildcard, Mandela Teleport, Change of Plans, once per fight", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { fightAbilityOptions, useFightAbility } = await import("../public/js/engine/fightabilities.js");
  const { CONFIG } = await import("../public/js/engine/config.js");
  const board = createBoard({ cols: 12, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  fighters[0].abilities = ["ce:wildcard", "ge:mandela-teleport", "ce:change-of-plans"].map((id) => ({ id, name: id }));
  const combat = new Combat({ board, fighters, rng: () => 0.5, freeForAll: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 6, row: 3 });
  combat.begin();
  const john = combat.unit("john");
  const ids = fightAbilityOptions(combat, "john").map((a) => a.id);
  assert.deepEqual(ids, ["ce:wildcard", "ce:change-of-plans", "ge:mandela-teleport"]);
  assert.equal(fightAbilityOptions(combat, "op").length, 0);
  john.atb = 0;
  assert.equal(useFightAbility(combat, "john", "ce:wildcard").ok, true);
  assert.equal(john.atb, CONFIG.atbThreshold * 0.9);
  assert.equal(useFightAbility(combat, "john", "ce:wildcard").ok, false, "once per fight");
  assert.equal(useFightAbility(combat, "john", "ce:change-of-plans").ok, false, "only during Preparation");
  const a = combat.hexOf(john), b = combat.hexOf(combat.unit("op"));
  assert.equal(useFightAbility(combat, "john", "ge:mandela-teleport", { targetId: "op" }).ok, true);
  assert.deepEqual(combat.hexOf(john), b);
  assert.deepEqual(combat.hexOf(combat.unit("op")), a);
});

// Runs `seconds` of fight time, holding anyone whose turn comes up.
function landStrikes(combat, seconds) {
  const end = combat.state.time + seconds + 0.01;
  for (let i = 0; i < 2000 && combat.state.time < end; i += 1) {
    const q = combat.state.pending;
    if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
}
test("Special Delivery: whoever walks away in time is safe", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { useFightAbility } = await import("../public/js/engine/fightabilities.js");
  const fighters = ["john", "op"].map((id, i) => makeDuelFighter({ id, name: id, team: i ? "npc" : "pc", rating: 4 }));
  fighters[0].abilities = [{ id: "bc:special-delivery", name: "Special Delivery" }];
  const combat = new Combat({ board: createBoard({ cols: 20, rows: 6 }), fighters, rng: () => 0.95 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 5, row: 2 });
  combat.begin();
  useFightAbility(combat, "john", "bc:special-delivery", { targetId: "op" });
  const before = JSON.stringify(combat.unit("op").character.hp);
  combat.unit("op").pos = { ...combat.unit("op").pos, x: combat.unit("op").pos.x + 400 };
  landStrikes(combat, 5);
  assert.equal(combat.state.strikes.length, 0);
  assert.equal(JSON.stringify(combat.unit("op").character.hp), before);
});

test("Special Delivery: 8d10 × INT on a hex up to 10 away, half next to it, once per fight", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { useFightAbility, fightAbilityOptions } = await import("../public/js/engine/fightabilities.js");
  const board = createBoard({ cols: 20, rows: 6 });
  const fighters = ["john", "op", "far"].map((id, i) => makeDuelFighter({ id, name: id, team: i ? "npc" : "pc", rating: 4 }));
  fighters[0].abilities = [{ id: "bc:special-delivery", name: "Special Delivery" }];
  const combat = new Combat({ board, fighters, rng: () => 0.95, freeForAll: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 5, row: 2 });
  combat.place("far", { col: 18, row: 2 });
  combat.begin();
  const opt = fightAbilityOptions(combat, "john").find((a) => a.id === "bc:special-delivery");
  assert.deepEqual(opt.targets.map((t) => t.id), ["op"], "only within 10 hexes");
  const before = JSON.stringify(combat.unit("op").character.hp);
  assert.equal(useFightAbility(combat, "john", "bc:special-delivery", { targetId: "op" }).ok, true);
  assert.equal(JSON.stringify(combat.unit("op").character.hp), before, "not yet: 5 seconds");
  assert.deepEqual(combat.state.strikes.map((s) => [s.kind, s.hex, s.at - combat.state.time]), [["package", { col: 5, row: 2 }, 5]]);
  landStrikes(combat, 5);
  assert.equal(combat.state.strikes.length, 0);
  assert.notEqual(JSON.stringify(combat.unit("op").character.hp), before);
  assert.equal(useFightAbility(combat, "john", "bc:special-delivery", { targetId: "op" }).ok, false);
});

test("Nullification: armed, it cancels the next attack that would hurt them, then it's spent", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { useFightAbility } = await import("../public/js/engine/fightabilities.js");
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  fighters[1].abilities = [{ id: "ge:nullification", name: "Nullification" }];
  const combat = new Combat({ board: createBoard({ cols: 12, rows: 6 }), fighters, rng: () => 0.5, freeForAll: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  const op = combat.unit("op");
  assert.equal(useFightAbility(combat, "op", "ge:nullification").ok, true);
  const before = { ...op.character.hp };
  const damage = { applied: 50, exact: 50, str: 1, crit: 1, extra: 1, power: 1, momentum: 1, show: 1, phase: 1 };
  const hit = () => combat.dealDamage(combat.unit("john"), op, damage, { results: [6], raw: 6, pf: { kind: "gun", damageAttr: "PER" }, critical: false, targetPhase: null });
  hit(); hit(); // two hits of the same attack
  assert.deepEqual(op.character.hp, before);
  combat.state.time += 1;
  hit();
  assert.notDeepEqual(op.character.hp, before);
});

test("Fence and Exchange Rate (Black Courier)", async () => {
  const { fenceItem, fenceValue, exchange } = await import("../public/js/engine/courier.js");
  const { CATALOG: CAT } = await import("../public/js/engine/shop.js");
  const { BM_ITEMS } = await import("../public/js/engine/blackmarket.js");
  const c = make("Black Courier", ["bc:fence", "bc:exchange-rate"]);
  const big = CAT.find((i) => !i.slot && !i.ammo && i.price >= 500) || CAT.find((i) => !i.ammo && i.price >= 500);
  const gear = BM_ITEMS.find((i) => i.kind === "gear" && i.price >= 10);
  c.items = [{ kind: "Item", catalogId: big.id, name: big.name, amount: 1 }, { kind: "Item", name: gear.name, amount: 1, blackMarket: gear.id }, { kind: "Item", name: gear.name, amount: 1, blackMarket: gear.id, fake: true }];
  c.yomi = 0; c.karma = 600;
  assert.equal(fenceValue(c.items[0]), Math.floor(big.price / 500));
  assert.equal(fenceItem(c, 2).fake, true, "a fake is spotted");
  assert.equal(c.items.length, 3);
  assert.equal(fenceItem(c, 1).yomi, Math.floor(gear.price / 2));
  assert.equal(fenceItem(c, 0).ok, true);
  assert.equal(c.yomi, Math.floor(gear.price / 2) + Math.floor(big.price / 500));
  const y = c.yomi;
  assert.equal(exchange(c, "yomi", 2).ok, true);
  assert.equal(c.karma, 100);
  assert.equal(c.yomi, y + 2);
  assert.equal(exchange(c, "yomi", 1).ok, false);
  assert.equal(exchange(c, "karma", 1).ok, true);
  assert.equal(c.karma, 350);
  assert.equal(exchange(make(), "karma", 1).ok, false);
});
