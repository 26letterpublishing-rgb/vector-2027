// The seven planets after Earth (Jason, 2026-12-25; engine/planets.js, engine/planetfight.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLANETS, marsAmp } from "../public/js/engine/planets.js";
import * as PLF from "../public/js/engine/planetfight.js";
import { lottery, abilitySection } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { GRENADES } from "../public/js/engine/config.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter, decisionFillSeconds } from "../public/js/engine/rules.js";

// a (PC) has the ball; b and d are NPCs, m is a's friend.
function fight(id, { at = {}, freeForAll = false, friend = true, rating = 6 } = {}) {
  const spots = { a: { col: 6, row: 4 }, m: { col: 1, row: 7 }, b: { col: 7, row: 4 }, d: { col: 14, row: 1 }, ...at };
  const board = createBoard({ cols: 24, rows: 9 });
  const fighters = Object.keys(spots).filter((k) => friend || k !== "m").map((k) => makeDuelFighter({ id: k, name: k.toUpperCase(), team: k === "a" || k === "m" ? "pc" : "npc", rating }));
  if (id) fighters[0].abilities = [{ id }];
  const c = new Combat({ board, fighters, rng: () => 0.5, freeForAll });
  for (const f of fighters) c.place(f.id, spots[f.id]);
  c.begin();
  const U = Object.fromEntries(fighters.map((f) => [f.id, c.unit(f.id)]));
  const run = (seconds, step = 0.05) => { for (let t = 0; t < seconds - 1e-9; t += step) { for (const u of c.state.units) if (u.phase === "decision") u.atb = 0; c.advance(step); } };
  const turn = (who) => { c.state.pending = { type: "decision", unitId: who, commandRemaining: 60, commandTotal: 60 }; U[who].ready = true; U[who].atb = 100; };
  const hit = (from, to, applied, more = {}, pf = {}) => c.dealDamage(U[from], U[to], { applied, exact: applied, str: 1, crit: 1, phase: 1 }, { results: [applied], raw: applied, pf: { kind: "gun", ...pf }, critical: false, targetPhase: null, ...more });
  // A whole melee hit, from the damage dice on.
  const land = (from, to, critical = false, pf = {}) => {
    const p = { type: "resolution", attackerId: from, targetId: to, attack: { exertion: 0, check: { total: 20 } }, defense: { check: { total: 1 } }, targetPhase: "decision", outcome: { winner: "attacker", critical }, profile: { kind: "punch", damageAttr: "STR", damageDice: [6], skill: "Melee", ...pf } };
    c.state.pending = p;
    c.landDamage(U[from], U[to], p, p.profile, [400]);
    c.state.pending = null;
    return p.damage?.damage?.applied;
  };
  const blast = (from, ids, critical = false) => {
    const seen = {}, real = c.dealDamage.bind(c);
    c.dealDamage = (x, y, d, o) => { seen[y.id] = d.applied; return real(x, y, d, o); };
    c.resolveBlast({ type: "resolution", attackerId: from, targetId: ids[0], attack: { exertion: 0 }, profile: c.grenadeProfile(U[from], GRENADES["frag-grenade"], 2), outcome: { critical }, blast: { hex: c.hexOf(U[ids[0]]), victims: ids.map((x) => ({ id: x, share: 1, distance: 0 })), objects: [] } }, [1]);
    c.dealDamage = real;
    return seen;
  };
  for (const u of c.state.units) u.character.hp = { stability: 10, core: 10 };
  return { c, ...U, run, turn, hit, land, blast, board };
}

test("1 ball each at an Attribute of 10, the three Skills at 3, and a Vector Score of 60 or more", () => {
  for (const [id, p] of Object.entries(PLANETS)) {
    const at = (dice, skills, vectorScore, abilities = []) => {
      const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities, network: { vectorScore }, skills });
      c.attributes[p.attr] = { ...c.attributes[p.attr], dice, visible: true };
      return lottery(c).filter((e) => e.id === id).map((e) => e.balls);
    };
    const three = Object.fromEntries(p.skills.map((k) => [k, 3])), ten = [10, 10, 6];
    assert.deepEqual(at(ten, three, 60), [1], id);
    assert.deepEqual(at(ten, three, 59), [], id);
    assert.deepEqual(at([10, 10, 4], three, 200), [], id);
    for (const k of p.skills) assert.deepEqual(at(ten, { ...three, [k]: 2 }, 200), [], `${id} ${k}`);
    assert.deepEqual(at(ten, three, 200, [{ id }]), [], "never twice");
    assert.equal(abilitySection(id), p.section);
  }
});

test("Mercury: the Decision meter fills in half the time", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), was = decisionFillSeconds(c);
  c.abilities = [{ id: "mercury" }];
  assert.equal(decisionFillSeconds(c), was / 2);
});

test("Venus: enemies can't pick you, aim at your hex, or shoot you with Drones until you attack", () => {
  const f = fight("venus", { at: { b: { col: 7, row: 4 }, m: { col: 8, row: 4 } } });
  const targets = () => f.c.availableActions("b").find((x) => x.id === "punch")?.targets || [];
  assert.ok(!targets().includes("a") && targets().includes("m"));
  f.turn("b");
  const no = f.c.choose("b", { id: "punch", targetId: "a" });
  assert.equal(no.ok, false);
  assert.match(no.error, /Venus/);
  assert.match(PLF.refusesAttack(f.c, f.b, { id: "throw", targetHex: f.c.hexOf(f.a) }), /Venus/);
  assert.equal(PLF.refusesAttack(f.c, f.b, { id: "throw", targetHex: f.c.hexOf(f.m) }), null);
  assert.ok(f.a.pos, "still standing there");
  // Moving isn't an attack; a Punch is.
  f.c.state.pending = null; f.turn("a");
  f.c.choose("a", { id: "move", dest: hexCenter(f.board, { col: 6, row: 5 }) });
  assert.equal(f.a.struck, false);
  const g = fight("venus", { at: { m: { col: 8, row: 4 } } });
  g.turn("a");
  assert.notEqual(g.c.choose("a", { id: "punch", targetId: "b" }).ok, false);
  assert.equal(g.a.struck, true);
  assert.ok(g.c.availableActions("b").find((x) => x.id === "punch").targets.includes("a"));
});

test("Venus: the last one standing can be attacked, and a new fight brings it back", () => {
  const f = fight("venus");
  assert.equal(PLF.protectedFrom(f.c, f.b, f.a), true);
  assert.equal(PLF.protectedFrom(f.c, f.m, f.a), false, "friends were never stopped");
  f.m.defeated = true;
  assert.equal(PLF.protectedFrom(f.c, f.b, f.a), false);
  const alone = fight("venus", { friend: false });
  assert.equal(PLF.protectedFrom(alone.c, alone.b, alone.a), false);
  const all = fight("venus", { friend: false, freeForAll: true });
  assert.equal(PLF.protectedFrom(all.c, all.b, all.a), true, "free-for-all: d is still there");
  f.m.defeated = false; f.a.struck = true;
  f.c.reset();
  assert.equal(f.a.struck, false);
});

test("Mars: +0.25 Amp for every enemy, times any other Amp, until the fight ends", () => {
  const f = fight("mars"), pf = { kind: "gun" };
  assert.equal(f.c.armAmpFor(f.a.character, pf).amp ?? 1, 1);
  f.c.defeat(f.b, "a");
  assert.equal(f.c.armAmpFor(f.a.character, pf).amp, 1.25);
  f.c.defeat(f.m, "a");
  assert.equal(f.c.armAmpFor(f.a.character, pf).amp, 1.25, "a friend doesn't count");
  f.c.defeat(f.d, "a");
  assert.equal(f.c.armAmpFor(f.a.character, pf).amp, 1.5);
  f.a.character.abilities.push({ id: "pool-11" });
  assert.equal(f.c.armAmpFor(f.a.character, pf).amp, 1.65);
  f.c.reset();
  assert.equal(marsAmp(f.a.character), 1);
  const g = fight(null);
  g.c.defeat(g.b, "a");
  assert.equal(marsAmp(g.a.character), 1);
});

test("Jupiter: half speed within 5 hexes, except toward you", () => {
  const walk = (id, from, to, more = {}) => {
    const f = fight(id, { at: { b: from }, ...more });
    f.turn("b");
    assert.notEqual(f.c.choose("b", { id: "move", dest: hexCenter(f.board, to) }).ok, false);
    const plan = f.b.action.timing.preparation + f.b.action.timing.execution, t0 = f.c.state.time;
    for (let i = 0; i < 4000 && f.b.action?.id === "move" && f.b.phase !== "recovery" && f.b.phase !== "decision"; i += 1) { for (const u of f.c.state.units) if (u !== f.b) u.atb = 0; f.c.advance(0.02); }
    return { slow: (f.c.state.time - t0) / plan, f };
  };
  const near = (x, y) => assert.ok(Math.abs(x - y) < 0.06, `${x} is not ${y}`);
  near(walk("jupiter", { col: 7, row: 4 }, { col: 10, row: 4 }).slow, 2);
  near(walk(null, { col: 7, row: 4 }, { col: 10, row: 4 }).slow, 1);
  near(walk("jupiter", { col: 11, row: 4 }, { col: 8, row: 4 }).slow, 1);
  near(walk("jupiter", { col: 13, row: 4 }, { col: 17, row: 4 }).slow, 1); // 7 hexes away
  const out = walk("jupiter", { col: 9, row: 4 }, { col: 17, row: 4 }).slow;
  assert.ok(out > 1.15 && out < 1.6, `only the first part is slow: ${out}`);
});

test("Jupiter: one long step of the clock comes out the same", () => {
  const f = fight("jupiter");
  f.turn("b");
  f.c.choose("b", { id: "move", dest: hexCenter(f.board, { col: 10, row: 4 }) });
  f.b.phase = "execution"; f.b.elapsed = 0;
  const need = f.b.action.timing.execution;
  for (const u of f.c.state.units) if (u !== f.b) u.atb = -1e6;
  f.c.advance(need);
  assert.ok(Math.abs(f.b.elapsed - need / 2) < 0.06, `${f.b.elapsed} of ${need}`);
});

test("Saturn: one hit is stopped, and the ring is back 60 seconds later", () => {
  const f = fight("saturn"), hp = () => f.a.character.hp.stability + f.a.character.hp.core;
  f.hit("b", "a", 0);
  assert.equal(f.a.ringAt, null, "a hit for nothing doesn't use it");
  f.hit("b", "a", 50, { tick: true });
  assert.ok(hp() < 20 && f.a.ringAt === null, "damage over time goes around it");
  f.a.character.hp = { stability: 10, core: 10 };
  assert.equal(f.hit("b", "a", 90000).nullified, true);
  f.hit("b", "a", 90000);
  assert.equal(hp(), 20, "a burst lands at one moment: one hit");
  f.run(59);
  assert.ok(f.a.ringAt != null);
  f.run(1.1);
  assert.equal(f.a.ringAt, null);
  assert.equal(f.hit("d", "a", 90000).nullified, true);
  f.run(1);
  f.hit("b", "a", 40);
  assert.ok(hp() < 20, "no ring now");
});

test("Uranus: critical hits knock people prone; other hits don't", () => {
  const f = fight("uranus");
  f.land("a", "b");
  assert.equal(f.b.prone, false);
  f.land("a", "b", true);
  assert.equal(f.b.defeated || f.b.prone, true);
  const g = fight("uranus", { rating: 1 });
  g.blast("a", ["d"], true);
  assert.equal(g.d.prone, true);
  const h = fight(null, { rating: 1 });
  h.blast("a", ["d"], true);
  assert.equal(h.d.prone, false);
});

test("Neptune: ×1.25 on the second hit in a row, ×1.5 on the third, and over when they attack someone else", () => {
  const f = fight("neptune", { rating: 4 }), plain = fight(null, { rating: 4 }), base = plain.land("a", "b");
  const heal = () => { for (const u of f.c.state.units) { u.character.hp = { stability: 10, core: 10 }; u.defeated = false; } };
  const deal = (to) => { heal(); return f.land("a", to); };
  assert.ok(base > 0);
  assert.equal(deal("b"), base);
  assert.ok(Math.abs(deal("b") - base * 1.25) <= 2);
  assert.ok(Math.abs(deal("b") - base * 1.5) <= 2);
  assert.equal(deal("d"), base, "someone else: from the start");
  assert.equal(deal("b"), base);
  assert.ok(Math.abs(deal("b") - base * 1.25) <= 2);
  // Choosing to attack someone else is enough, hit or miss.
  PLF.chose(f.c, f.a, { id: "fire", targetId: "b" });
  assert.equal(f.a.pressure.id, "b");
  PLF.chose(f.c, f.a, { id: "fire", targetId: "d" });
  assert.equal(f.a.pressure, null);
  // Explosions count too.
  heal(); const one = f.blast("a", ["b", "d"]); heal(); const two = f.blast("a", ["b", "d"]);
  assert.ok(Math.abs(two.b - one.b * 1.25) <= 1);
  assert.equal(two.d, one.d);
});
