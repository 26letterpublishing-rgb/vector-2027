// The Existential 6 Ball (Jason, 2026-12-24; engine/sixball.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { SIX_BALL, turnsSix } from "../public/js/engine/sixball.js";
import { armorTrack } from "../public/js/engine/armor.js";
import { wornArmor } from "../public/js/engine/shop.js";
import { lottery } from "../public/js/engine/abilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter, hpThreshold } from "../public/js/engine/rules.js";
import { ringSVG } from "../public/js/ui/rings.js";

const abil = (c, ...ids) => Object.assign(c, { abilities: ids.map((id) => ({ id })) });
function fight({ owner = true, className } = {}) {
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 8 });
  if (owner) abil(a, SIX_BALL);
  if (className) a.className = className;
  const events = [];
  const c = new Combat({ board: createBoard({ cols: 16, rows: 9 }), fighters: [a, b], rng: () => 0.5 });
  c.listeners.add((e) => events.push(e));
  c.place("a", { col: 3, row: 4 }); c.place("b", { col: 5, row: 4 }); c.begin();
  const [A, B] = [c.unit("a"), c.unit("b")];
  const hit = (applied, pf = {}) => c.dealDamage(A, B, { applied, exact: applied, str: 1, crit: 1, phase: 1 }, { results: [applied], raw: applied, pf: { kind: "gun", ...pf }, critical: false, targetPhase: null });
  return { c, A, B, T: B.character, hit, events, t: hpThreshold(B.character) };
}
const hpOf = (T) => [T.hp.stability, T.hp.core];

test("1 ball at Null 16, Perception 16 and a Vector Score over 105", () => {
  const at = (nul, per, vectorScore) => {
    const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities: [], network: { vectorScore } });
    const dice = (r) => (r === 16 ? [10, 10, 10, 10] : [10, 10, 10]);
    c.attributes.NUL = { dice: dice(nul), visible: true }; c.attributes.PER = { ...c.attributes.PER, dice: dice(per) };
    return lottery(c).filter((e) => e.id === SIX_BALL).map((e) => e.balls);
  };
  assert.deepEqual(at(16, 16, 106), [1]);
  assert.deepEqual(at(16, 16, 105), []);
  assert.deepEqual(at(12, 16, 200), []);
  assert.deepEqual(at(16, 12, 200), []);
});

test("a hit, even for nothing, turns the next HP icon; only the owner's hits do", () => {
  const f = fight();
  f.hit(0);
  assert.equal(f.T.sixBall, true);
  assert.deepEqual(hpOf(f.T), [10, 10]);
  const g = fight({ owner: false });
  g.hit(0);
  assert.equal(g.T.sixBall, undefined);
});

test("under 6 it absorbs and stays; at 6 it breaks with its icon, and the rest carries on", () => {
  const f = fight();
  f.hit(0);
  const low = f.hit(5);
  assert.equal(low.reachedHp, false);
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[10, 10], true]);
  assert.equal(f.hit(6).reachedHp, true);
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[9, 10], true]); // the next one turned
  f.hit(6 + f.t * 2);
  assert.deepEqual(hpOf(f.T), [6, 10]);
  // The damage show: the ball's icon is counted with the armor, the rest from there.
  const e = f.events.filter((x) => x.type === "damage").at(-1);
  assert.equal(e.armor.six, "S");
  assert.deepEqual([e.before.stability, e.after.stability], [8, 6]);
});

test("worn armor goes first, and no attack skips the ball", () => {
  const f = fight();
  f.T.mechArmor = [{ shape: "shell", threshold: 10 }];
  f.hit(0);
  assert.deepEqual(armorTrack(wornArmor(f.T)).map((p) => p.shape), ["shell", "six"]);
  f.hit(5, { piercing: true });
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[10, 10], true]); // the Shell took it
  f.hit(15, { piercing: true });
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[10, 10], true]); // 5 got past the Shell: the ball took that
});

test("Core icons turn too, and the last one is the end of them", () => {
  const f = fight();
  f.T.hp = { stability: 0, core: 1 };
  f.hit(0);
  f.hit(5);
  assert.equal(f.B.defeated, false);
  f.hit(6);
  assert.deepEqual([hpOf(f.T), f.B.defeated], [[0, 0], true]);
  const g = fight(); // a beanbag round still can't take the last ✕
  g.T.hp = { stability: 0, core: 1 }; g.T.sixBall = true;
  g.hit(60, { nonLethal: true });
  assert.deepEqual([hpOf(g.T), g.B.defeated], [[0, 1], false]);
});

test("a boss's extra Stability turns first", () => {
  const f = fight();
  f.T.extraStability = { max: 2, lost: 0 };
  f.hit(0);
  assert.deepEqual(armorTrack(wornArmor(f.T)).map((p) => p.shape), ["six", "stability"]);
  f.hit(6);
  assert.deepEqual([f.T.extraStability.lost, hpOf(f.T)], [1, [10, 10]]);
  f.hit(6);
  assert.deepEqual([f.T.extraStability.lost, hpOf(f.T), f.T.sixBall], [2, [10, 10], true]);
  f.hit(6);
  assert.deepEqual(hpOf(f.T), [9, 10]);
});

test("Drones: only a Drone Shepherd's", () => {
  const drone = { kind: "drone" }, B = { id: "b", hp: { stability: 1, core: 1 } };
  assert.equal(turnsSix({ id: "a", className: "Drone Shepherd" }, B, drone), true);
  assert.equal(turnsSix({ id: "a", className: "Black Courier" }, B, drone), false);
  const f = fight({ className: "Drone Shepherd" }); f.hit(1, drone);
  assert.equal(f.T.sixBall, true);
  const g = fight(); g.hit(1, drone);
  assert.equal(g.T.sixBall, undefined);
});

test("not from your own hits on yourself or an exploding object; fire doesn't turn one but meets it", () => {
  const f = fight();
  assert.equal(turnsSix(f.A.character, f.A.character, { kind: "gun" }), false);
  f.hit(0, { kind: "object-blast" });
  assert.equal(f.T.sixBall, undefined);
  f.T.sixBall = true;
  f.c.setOnFire(f.B, 1, "a"); f.B.fire.nextAt = 0;
  f.c.rng = () => 0; // the lowest roll: 1
  f.c.tickFire();
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[10, 10], true]);
  f.B.fire = { intensity: 6, nextAt: 0, sourceId: "a" };
  f.c.tickFire(); // 6 damage
  assert.deepEqual([hpOf(f.T), f.T.sixBall], [[9, 10], undefined]);
});

test("it's gone when the fight ends", () => {
  const f = fight();
  f.hit(0);
  f.c.end();
  assert.equal(f.T.sixBall, undefined);
});

test("the ring draws one 6 Ball in place of an HP icon", () => {
  const f = fight(), B = [{ ...f.B, defeated: false }];
  const count = (svg) => svg.split("#0a8a45").length - 1;
  assert.equal(count(ringSVG(B, { rotation: 90, raise: { b: 1 } })), 0);
  f.T.sixBall = true;
  assert.equal(count(ringSVG(B, { rotation: 90, raise: { b: 1 } })), 1);
});
