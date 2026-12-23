// Give (Charm 5) and the two Null Skills (Jason, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";
import { giveThing, canGive, giveTargets, giveMax, NPC } from "../public/js/engine/give.js";
import { EVERY_SKILL, ALL_SKILLS } from "../public/js/engine/config.js";
import { createCharacter, skillFamily, SKILL_TEXT } from "../public/js/engine/creation.js";
import { lottery } from "../public/js/engine/abilities.js";
import { gainAbility } from "../public/js/engine/clawprize.js";
import { buy, costOf } from "../public/js/engine/advancement.js";
import { statCorners } from "../public/js/engine/statsview.js";

const pc = (name, extra = {}) => ({ name, attributes: { CHA: { dice: [8, 6], visible: true } }, skills: {}, worn: {}, items: [], karma: 100, ...extra });
const go = (party, args) => giveThing({ party, from: "a", amount: 1, ...args });

test("Charm 5 opens it, for the living, with Charm known", () => {
  assert.equal(canGive(pc("A")), true);
  assert.equal(canGive(pc("A", { attributes: { CHA: { dice: [8, 4], visible: true } } })), false);
  assert.equal(canGive(pc("A", { attributes: { CHA: { dice: [8, 6], visible: false } } })), false);
  assert.equal(canGive(pc("A", { deceased: true })), false);
  assert.deepEqual(giveTargets({ a: pc("A"), b: pc("B"), c: pc("C", { deceased: true }) }, "a"), [{ id: "b", name: "B" }]);
});

test("a gun goes as it is; what's worn stays; a stale list gives nothing", () => {
  const gun = { kind: "Item", uid: "g1", name: "M2911", weapon: "m2911", mag: 5, attachments: ["scope"] };
  const party = { a: pc("A", { items: [gun, { kind: "Item", uid: "h", name: "Helmet" }], worn: { head: "h" } }), b: pc("B", { items: undefined }) };
  assert.match(go(party, { what: "item", index: 1, name: "Helmet", to: "b" }).error, /off first/);
  assert.equal(go(party, { what: "item", index: 0, name: "Katana", to: "b" }).ok, false);
  assert.deepEqual(go(party, { what: "item", index: 0, name: "M2911", to: "b" }), { ok: true, thing: "M2911", from: "A", to: "B" });
  assert.deepEqual(party.b.items, [gun]);
  assert.equal(party.a.items.length, 1);
  assert.equal(go(party, { what: "item", index: 0, name: "Helmet", to: "a" }).ok, false, "not to yourself");
});

test("stacks split and join; coupon ones and charges are neither lost nor made", () => {
  const ammo = (amount, x = {}) => ({ kind: "Item", catalogId: "ammo-9mm", ammo: "9mm", name: "9mm", amount, ...x });
  const party = { a: pc("A", { items: [ammo(50, { couponAmt: 20 }), { kind: "Item", catalogId: "defib", name: "Defibrillator", amount: 2, charges: 5 }] }), b: pc("B", { items: [ammo(10)] }) };
  assert.equal(giveMax(party.a.items[0]), 50);
  assert.equal(go(party, { what: "item", index: 0, name: "9mm", amount: 40, to: "b" }).thing, "40 × 9mm");
  assert.deepEqual([party.a.items[0].amount, party.a.items[0].couponAmt], [10, 10]);
  assert.deepEqual([party.b.items.length, party.b.items[0].amount, party.b.items[0].couponAmt], [1, 50, 10]);
  assert.equal(go(party, { what: "item", index: 0, name: "9mm", amount: 11, to: "b" }).ok, false);
  go(party, { what: "item", index: 1, name: "Defibrillator", to: "b" });
  assert.deepEqual([party.a.items[1].charges, party.b.items[1].charges], [3, 2]);
});

test("Karma and Yomi move whole, never below zero; an NPC just takes it", () => {
  const party = { a: pc("A", { yomi: 3, yomiUnlocked: true }), b: pc("B") };
  for (const amount of [0, -5, 101, NaN, "x"]) assert.equal(go(party, { what: "karma", amount, to: "b" }).ok, false);
  assert.equal(go(party, { what: "karma", amount: 60, to: "b" }).thing, "60 Karma");
  assert.equal(go(party, { what: "yomi", amount: 2, to: "b" }).ok, true);
  assert.deepEqual(go(party, { what: "karma", amount: 40, to: NPC }), { ok: true, thing: "40 Karma", from: "A", to: null });
  assert.deepEqual([party.a.karma, party.b.karma, party.a.yomi, party.b.yomi, party.b.yomiUnlocked], [0, 160, 1, 2, true]);
  assert.equal(go(party, { what: "xp", to: "b" }).ok, false);
});

const NEW = ["ge:digital-invisibility", "ge:reality-bending"];
const make = (className) => createCharacter({ id: "x", name: "X", race: "Human", className, skills: ["Stealth", "Computers", "Awareness", "Dodge"], sex: "Female" });
test("Digital Invisibility and Reality Bending: 5 balls for a Ghostwalker, 1 for others with Ghost Eyes, none without", () => {
  const balls = (c) => lottery(c).filter((e) => NEW.includes(e.id)).map((e) => e.balls);
  const ghost = make("Ghostwalker"), other = make("Black Courier");
  assert.deepEqual(balls(ghost), [5, 5]);
  assert.deepEqual(balls(other), []);
  assert.deepEqual(balls({ ...ghost, className: "Black Courier" }), [1, 1]);
});

test("each brings its Null Skill at level 1; it's raised at Null's price, never learned alone", () => {
  const c = make("Ghostwalker");
  c.xp = 100;
  assert.equal(costOf(c, { type: "skill", skill: "Reality Bending" }), null);
  gainAbility(c, "ge:reality-bending", 1);
  assert.equal(c.skills["Reality Bending"], 1);
  assert.equal(skillFamily("Reality Bending"), "NUL");
  assert.ok(SKILL_TEXT["Reality Bending"]);
  assert.equal(costOf(c, { type: "skill", skill: "Reality Bending" }), 8); // Null 1
  assert.equal(buy(c, { type: "skill", skill: "Reality Bending" }).ok, true);
  assert.equal(c.skills["Reality Bending"], 2);
  assert.ok(EVERY_SKILL.includes("Digital Invisibility") && !ALL_SKILLS.includes("Digital Invisibility"));
  assert.equal(statCorners(c).at(-1).level, 2);
});
