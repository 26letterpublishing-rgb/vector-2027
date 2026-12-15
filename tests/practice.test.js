// Practice with the Training Dummy (Jason, 2026-12-15; engine/practice.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeTrainingDummy } from "../public/js/engine/practice.js";

function practice() {
  const board = createBoard({ cols: 8, rows: 4 });
  const me = makeDuelFighter({ id: "me", name: "Me", team: "pc", rating: 6 });
  const combat = new Combat({ board, fighters: [me, makeTrainingDummy()], rng: () => 0.5 });
  combat.state.practice = true;
  combat.place("me", { col: 1, row: 1 });
  combat.place("dummy", { col: 2, row: 1 });
  combat.begin();
  return combat;
}
const until = (combat, fn, max = 60) => { for (let t = 0; t < max && !fn(); t += 0.05) combat.advance(0.05); };

test("practice: no Command Window limit, the dummy never acts", () => {
  const combat = practice();
  until(combat, () => combat.state.pending?.type === "decision");
  assert.equal(combat.state.pending.unitId, "me");
  assert.equal(combat.state.pending.commandTotal, null, "∞");
  assert.equal(combat.unit("dummy").atb, 0);
});

test("practice: the dummy dodges a flat 6 and never loses a mark; Exertion comes back", () => {
  const combat = practice();
  until(combat, () => combat.state.pending?.type === "decision");
  const me = combat.unit("me").character;
  const before = me.exertion.current;
  combat.choose("me", { id: "punch", targetId: "dummy" });
  until(combat, () => combat.state.pending?.step === "attack-exertion" || combat.state.pending?.step === "attack-roll");
  if (combat.state.pending.step === "attack-exertion") combat.chooseExertion(true);
  combat.submitRoll(combat.rollSpec().sides.map((s) => s)); // best roll
  const p = combat.state.pending;
  assert.equal(p.defense.check.total, 6);
  if (p.step === "damage-confirm") combat.confirmDamageRoll();
  if (combat.state.pending?.step === "damage-roll") combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  until(combat, () => combat.unit("me").phase === "decision", 30);
  const dummy = combat.unit("dummy");
  assert.deepEqual(dummy.character.hp, { stability: 10, core: 10 });
  assert.equal(dummy.defeated, false);
  assert.ok(combat.state.log.some((e) => e.text.includes("vs Training Dummy 6")));
  assert.equal(me.exertion.current, before, "Exertion spent in practice comes back");
});

test("practice: Luck Snowball's Reverence from a critical on the dummy doesn't stay", () => {
  const combat = practice();
  const me = combat.unit("me").character;
  me.abilities = [...(me.abilities || []), { id: "ce:luck-snowball" }];
  me.skills.Brawn = 10; // a punch that doubles the dummy's 6
  until(combat, () => combat.state.pending?.type === "decision");
  const before = { reverence: me.reverence || 0, unlocked: me.reverenceUnlocked, xp: me.xp, karma: me.karma };
  combat.choose("me", { id: "punch", targetId: "dummy" });
  until(combat, () => ["attack-exertion", "attack-roll"].includes(combat.state.pending?.step));
  if (combat.state.pending.step === "attack-exertion") combat.chooseExertion(false);
  combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  assert.equal(combat.state.pending.outcome.critical, true);
  assert.equal(me.reverence, before.reverence + 1, "the Snowball fires during the action");
  if (combat.state.pending?.step === "damage-confirm") combat.confirmDamageRoll();
  if (combat.state.pending?.step === "damage-roll") combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  until(combat, () => combat.unit("me").phase === "decision", 30);
  assert.deepEqual({ reverence: me.reverence || 0, unlocked: me.reverenceUnlocked, xp: me.xp, karma: me.karma }, before);
});

test("practice: an injured, tired character practises as they are (current HP and Exertion)", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const me = makeDuelFighter({ id: "me", name: "Me", team: "pc", rating: 6 });
  me.hp = { stability: 0, core: 6 };
  me.exertion.current = 1;
  const combat = new Combat({ board, fighters: [me, makeTrainingDummy()], rng: () => 0.5, carryOver: true });
  combat.state.practice = true;
  combat.place("me", { col: 1, row: 1 });
  combat.place("dummy", { col: 2, row: 1 });
  combat.begin();
  const c = combat.unit("me").character;
  assert.deepEqual(c.hp, { stability: 0, core: 6 });
  assert.equal(c.exertion.current, 1);
});

test("practice: using an item is only the motions (no healing, nothing used, a fake isn't found out)", () => {
  for (const fake of [false, true]) {
    const board = createBoard({ cols: 8, rows: 4 });
    const me = makeDuelFighter({ id: "me", name: "Me", team: "pc", rating: 6 });
    me.hp = { stability: 3, core: 10 };
    me.items = [{ kind: "Item", catalogId: "cm-first-aid", name: "First Aid Kit", amount: 1, ...(fake ? { fake: true } : {}) }];
    const combat = new Combat({ board, fighters: [me, makeTrainingDummy()], rng: () => 0.5, carryOver: true });
    combat.state.practice = true;
    combat.place("me", { col: 1, row: 1 });
    combat.place("dummy", { col: 4, row: 1 });
    combat.begin();
    until(combat, () => combat.state.pending?.type === "decision");
    const r = combat.choose("me", { id: "use-item", index: 0, name: "First Aid Kit", targetId: "me" });
    assert.notEqual(r?.ok, false, r?.error);
    until(combat, () => combat.state.log.some((e) => e.text.includes("goes through the motions")), 30);
    const c = combat.unit("me").character;
    assert.deepEqual(c.hp, { stability: 3, core: 10 }, "no healing in practice");
    assert.equal(c.items[0].amount, 1);
    assert.ok(!combat.state.log.some((e) => /counterfeit/i.test(e.text)));
  }
});

test("practice: a counterfeit Black Market gun isn't found out", async () => {
  const { bmCounterfeit } = await import("../public/js/engine/bmweapons.js");
  const g = { item: { fake: true }, weapon: { blackMarket: true, name: "X" } };
  assert.equal(bmCounterfeit({ state: { practice: true }, log() {}, emit() {} }, { character: { name: "Me" } }, g), null);
  assert.equal(g.item.broken, undefined);
});
