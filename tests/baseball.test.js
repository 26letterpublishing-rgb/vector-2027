// Base Ball (Jason, 2026-12-25; engine/baseball.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BASE_BALL } from "../public/js/engine/baseball.js";
import { lottery } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { GRENADES, WEAPONS } from "../public/js/engine/config.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

function fight(owner) {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 6 }), b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  a.abilities = owner ? [{ id: BASE_BALL }] : [];
  const events = [];
  const c = new Combat({ board: createBoard({ cols: 16, rows: 6 }), fighters: [a, b], rng: () => 0.5, freeForAll: true });
  c.listeners.add((e) => events.push(e));
  c.place("a", { col: 2, row: 2 }); c.place("b", { col: 4, row: 2 }); c.begin();
  return { c, A: c.unit("a"), B: c.unit("b"), events };
}

test("1 ball at Strength 13 and a Vector Score of 70 or more", () => {
  const at = (dice, vectorScore, has = []) => { const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities: has, network: { vectorScore } }); c.attributes.STR = { ...c.attributes.STR, dice, visible: true }; return lottery(c).filter((e) => e.id === BASE_BALL).map((e) => e.balls); };
  const thirteen = [10, 10, 10, 4], twelve = [10, 10, 10]; // (sides - 2) / 2 for each die
  assert.deepEqual(at(thirteen, 70), [1]);
  assert.deepEqual(at(thirteen, 69), []);
  assert.deepEqual(at(twelve, 200), []);
  assert.deepEqual(at(thirteen, 200, [{ id: BASE_BALL }]), [], "never twice");
});

test("every throw goes twice as far", () => {
  const far = fight(true), near = fight(false);
  for (const prone of [false, true]) {
    far.A.prone = near.A.prone = prone;
    for (const back of [false, true]) assert.equal(far.c.throwRange(far.A, back), near.c.throwRange(near.A, back) * 2);
    for (const type of ["crate", "chair", "propane-tank"]) assert.equal(far.c.throwObjectRange(far.A, { type }), near.c.throwObjectRange(near.A, { type }) * 2);
  }
  assert.equal(far.c.throwObjectRange(far.A, { type: "crate" }), 2);
});

test("a thrown Spear deals twice the damage, and an Amp raises that ×2; other attacks don't change", () => {
  const deal = (owner, pf, more = {}) => { const { c, A } = fight(owner); return c.attackDamage(A.character, { attackerId: "a", targetId: "b", attack: { exertion: 0 }, targetPhase: "decision", outcome: { critical: false }, profile: pf, ...more }, 1000).applied; };
  const spearOf = () => { const { c, A } = fight(false); return c.thrownSpearProfile(A, WEAPONS.spear); };
  assert.equal(deal(true, spearOf()) / deal(false, spearOf()), 2);
  assert.equal(deal(true, spearOf(), { overwriteAmp: 2 }) / deal(false, spearOf(), { overwriteAmp: 2 }), 4);
  const punch = { ...spearOf(), thrown: false, kind: "punch" };
  assert.equal(deal(true, punch), deal(false, punch));
});

test("grenades and thrown objects deal twice the damage", () => {
  const boom = (owner) => {
    const { c, A, B } = fight(owner), seen = [], real = c.dealDamage.bind(c);
    c.dealDamage = (x, y, d, o) => { seen.push(d.applied); return real(x, y, d, o); };
    const profile = c.grenadeProfile(A, GRENADES["frag-grenade"], 2);
    c.resolveBlast({ type: "resolution", attackerId: "a", targetId: "b", attack: { exertion: 0 }, profile, outcome: { critical: false }, blast: { hex: c.hexOf(B), victims: [{ id: "b", share: 1, distance: 0 }], objects: [] } }, [5, 5, 5]);
    return seen[0];
  };
  assert.ok(boom(false) > 0);
  assert.ok(Math.abs(boom(true) - boom(false) * 2) <= 1, "twice (rounded down once)");
  const crate = (owner) => {
    const { c, A, B } = fight(owner), seen = [], real = c.dealDamage.bind(c);
    c.dealDamage = (x, y, d, o) => { seen.push(d.applied); return real(x, y, d, o); };
    B.phase = "decision";
    c.state.objects = [{ id: "o1", type: "chair", hex: c.hexOf(A) }];
    A.action = { id: "throw-object", objectId: "o1", targetHex: c.hexOf(B) };
    c.landThrownObject(A, 1, (why) => { throw new Error(why); });
    return seen[0];
  };
  assert.equal(crate(true), crate(false) * 2);
});
