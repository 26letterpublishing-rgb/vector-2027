// Jason's card review, round two (2026-12-13): Adrenaline II, Deep Breath, Vector, Change of Plans, Tiny Guns,
// Loyalty Card, Coin Flip's Reverence, and old characters who had Brutal Dice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, computeDamage, damageMultipliers } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { lottery, vectorMult, coinReverence } from "../public/js/engine/abilities.js";
import { splitBrutal } from "../public/js/engine/creation.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";
import { useFightAbility } from "../public/js/engine/fightabilities.js";
import * as CT from "../public/js/engine/chaostricks.js";

const give = (c, ...ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id, name: id, milestone: 1 }))]; return c; };
function arm(c) {
  c.karma = 1000;
  placeOrder(c, [{ id: "ultralight-pistol", qty: 1, color: "Pink" }, { id: "ammo-pst", qty: 1 }], 0);
  deliverDue(c, 1e12);
  wearItem(c, "hip-left", c.items.find((i) => i.weapon).uid);
}
function fight(ids, { gun = true, exertion = { current: 1, max: 3 }, rating = 4, carryOver = true } = {}) {
  const J = give(makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), ...ids);
  if (gun) arm(J);
  J.exertion = { ...exertion };
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 3 });
  const combat = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [J, O], rng: () => 0.5, carryOver });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 7, row: 1 });
  combat.begin();
  return { combat, john: combat.unit("john"), op: combat.unit("op") };
}
function turn(combat, who = "john") {
  for (let i = 0; i < 4000; i += 1) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return;
    if (q?.type === "decision") combat.hold(q.unitId);
    else if (q) throw new Error(`pending ${q.step}`);
    combat.advance(0.05);
  }
  throw new Error("no turn");
}

test("Adrenaline II: needs Adrenaline; +1 Exertion as each turn starts, never past the maximum", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.abilities = [];
  c.attributes.WIL = { dice: dicePoolForRating(8), visible: true };
  c.skills = { "Self-Control": 4 };
  const balls = () => lottery(c).find((e) => e.id === "adrenaline-2")?.balls || 0;
  assert.equal(balls(), 0);
  give(c, "adrenaline");
  assert.equal(balls(), 6);
  const { combat, john } = fight(["adrenaline-2"], { exertion: { current: 0, max: 2 } });
  for (const want of [1, 2, 2]) {
    turn(combat);
    assert.equal(john.character.exertion.current, want);
    assert.equal(combat.choose("john", { id: "prone" }).ok || combat.choose("john", { id: "stand" }).ok, true);
  }
  const plain = fight([], { exertion: { current: 0, max: 2 } });
  turn(plain.combat);
  assert.equal(plain.john.character.exertion.current, 0);
});

test("Deep Breath: 1 Exertion adds an Aim that takes no time, four in all", () => {
  const { combat, john } = fight(["deep-breath"]);
  turn(combat);
  const plan = (extra) => combat.firePlan(john, { targetId: "op", twoHanded: true, ...extra });
  const none = plan({ aims: 1 }), breath = plan({ aims: 1, breath: true });
  assert.equal(none.ok, true, none.error);
  assert.deepEqual([none.aims, breath.aims, breath.breath], [1, 2, true]);
  assert.equal(breath.timing.total, none.timing.total, "no extra time");
  assert.ok(breath.profile.modifier > none.profile.modifier);
  assert.equal(breath.profile.extraDice.length, 2);
  assert.equal(plan({ aims: 4, breath: true }).aims, 4, "still four at most");
  assert.ok(plan({ aims: 4, breath: true }).timing.total < plan({ aims: 4 }).timing.total, "one of the four is free");
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", twoHanded: true, aims: 0, breath: true }).ok, true);
  assert.equal(john.action.aims, 1);
  assert.equal(john.character.exertion.current, 0);
});

test("Deep Breath: nothing without the Ability or without Exertion", () => {
  for (const [ids, current] of [[[], 3], [["deep-breath"], 0]]) {
    const { combat, john } = fight(ids, { exertion: { current, max: 3 } });
    turn(combat);
    const before = john.character.exertion.current;
    assert.equal(before > 0, current > 0);
    assert.equal(combat.choose("john", { id: "fire", targetId: "op", twoHanded: true, aims: 0, breath: true }).ok, true);
    assert.equal(john.action.aims, 0);
    assert.equal(john.character.exertion.current, before);
  }
});

test("Vector: one ball once 5 Milestones are behind you; all damage ×(1 + Score ÷ 100)", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.abilities = [];
  const balls = () => lottery(c).find((e) => e.id === "vector")?.balls || 0;
  c.milestonesSeen = 4;
  assert.equal(balls(), 0);
  c.milestonesSeen = 5;
  assert.equal(balls(), 1);
  c.milestonesSeen = 40;
  assert.equal(balls(), 1);
  const { combat, john, op } = fight(["vector"], { gun: false });
  john.character.network = { ...(john.character.network || {}), vectorScore: 60 };
  assert.equal(vectorMult(john.character), 1.6);
  const base = computeDamage({ raw: 10, strRating: 1, targetPhase: "decision" });
  const hit = CT.withChaos(combat, base, john);
  assert.equal(hit.applied, 16);
  assert.ok(damageMultipliers(hit, "decision").some((m) => m.label === "Vector" && m.value === 1.6));
  assert.equal(CT.withChaos(combat, base, op).applied, 10, "only its owner");
  assert.equal(CT.withChaos(combat, { ...base, called: true }, john).applied, 10, "not a Called Shot");
  assert.equal(CT.chaosFire(combat, 10, john), 16);
  assert.equal(CT.chaosFire(combat, 10, op), 10);
});

test("Change of Plans: the new action has no Preparation, and only that one", () => {
  const { combat, john } = fight(["ce:change-of-plans"]);
  turn(combat);
  combat.choose("john", { id: "fire", targetId: "op", twoHanded: true, aims: 2 });
  assert.ok(john.action.timing.preparation > 0);
  combat.advance(0.1);
  assert.equal(useFightAbility(combat, "john", "ce:change-of-plans").ok, true);
  turn(combat);
  assert.equal(combat.choose("john", { id: "fire", targetId: "op", twoHanded: true, aims: 3 }).ok, true);
  assert.equal(john.action.timing.preparation, 0);
  assert.equal(john.action.aims, 3);
  assert.ok(john.action.timing.execution > 0);
  const t = combat.state.time;
  for (let i = 0; i < 100 && john.phase === "preparation"; i += 1) { if (combat.state.pending?.type === "decision") combat.hold(combat.state.pending.unitId); combat.advance(0.01); }
  assert.equal(john.phase, "execution");
  assert.ok(combat.state.time - t < 0.03);
  assert.equal(Boolean(john.planSwitch), false);
});

test("Tiny Guns: the Shepherd's Computers level joins a Drone's To-Hit and damage", () => {
  const run = (computers) => {
    const J = give(makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 }), "ds:tiny-guns");
    J.className = "Drone Shepherd";
    J.attributes.INT = { dice: dicePoolForRating(4), visible: true };
    J.drones = { have: 1, broken: 0 };
    J.skills = { ...(J.skills || {}), Computers: computers };
    const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
    const combat = new Combat({ board: createBoard({ cols: 14, rows: 8 }), fighters: [J, O], rng: () => 0.5, carryOver: true });
    combat.place("jane", { col: 1, row: 2 });
    combat.place("op", { col: 3, row: 2 });
    combat.begin();
    const d = combat.state.drones.jane.flock[0];
    d.status = "air";
    const lines = [];
    combat.on((e) => { if (e.type === "log") lines.push(`${e.entry?.text || e.text || ""}`); });
    combat.droneShoot(combat.unit("jane"), d);
    return { log: combat.state.log.map((l) => `${l.text} ${(l.detail || []).join(" ")}`).join("\n"), hp: JSON.stringify(combat.unit("op").character.hp) };
  };
  const a = run(0), b = run(5);
  const toHit = (r) => Number(/To-Hit (\d+)/.exec(r.log)?.[1]);
  assert.equal(toHit(b) - toHit(a), 5, b.log);
  assert.notEqual(a.hp, b.hp);
});

test("Loyalty Card: Gambling and Persuade balls add up", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 });
  c.abilities = [];
  c.className = "Black Courier";
  const at = (Gambling, Persuade) => { c.skills = { Gambling, Persuade }; return lottery(c).find((e) => e.id === "bc:loyalty-card")?.balls; };
  const none = at(0, 0);
  assert.equal(at(3, 0), none + 4);
  assert.equal(at(0, 3), none + 4);
  assert.equal(at(5, 5), none + 32);
});

test("Coin Flip: heads gives 1 Reverence, up to 10", () => {
  const c = { reverence: 9 };
  assert.equal(coinReverence(c), true);
  assert.equal(c.reverence, 10);
  assert.equal(coinReverence(c), false);
  assert.equal(c.reverence, 10);
});

test("Brutal Dice on an old character becomes both halves", () => {
  const c = splitBrutal({ abilities: [{ id: "stagger", name: "Stagger", milestone: 1 }, { id: "brutal", name: "Brutal Dice", milestone: 3 }] });
  assert.deepEqual(c.abilities.map((a) => a.id), ["stagger", "brutal-fusion", "brutal-explosions"]);
  const raw = give(makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 2 }), "brutal");
  const before = JSON.stringify(raw);
  const r = cleanCharacter(raw);
  const ids = (r.character || r).abilities.map((a) => a.id);
  assert.ok(ids.includes("brutal-fusion") && ids.includes("brutal-explosions") && !ids.includes("brutal"));
  assert.equal(JSON.stringify(raw), before, "the file's own data isn't changed");
});
