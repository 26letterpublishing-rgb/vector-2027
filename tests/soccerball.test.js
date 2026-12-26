// The Soccer Ball (Jason, 2026-12-25; engine/soccerball.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { SOCCER_BALL } from "../public/js/engine/soccerball.js";
import { abilitySection, lottery } from "../public/js/engine/abilities.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { abilityWatch } from "../public/js/fight/actionwatches.js";

const hero = (rating = 6, skill = 0) => { const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating }); c.skills = { ...c.skills, Athletics: skill, Composure: skill }; return c; };
const own = (c) => { c.abilities = [{ id: SOCCER_BALL }]; return c; };
const times = (c, opts = { back: true }) => {
  const cb = new Combat({ board: createBoard({ cols: 12, rows: 9 }), fighters: [c], rng: () => 0.5 });
  const t = cb.grenadeTiming(cb.unit("a"), opts);
  return [t.preparation.seconds, t.execution.seconds, t.recovery.seconds, t.total];
};
const near = (a, b) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 0.006, `${a} is not ${b}`));

test("needs DEX 10, Athletics and Composure 3, and a Vector Score of 50; 1 ball", () => {
  const balls = ({ dex = 10, ath = 3, com = 3, score = 50 } = {}) => {
    const c = hero(); c.attributes.DEX = { ...c.attributes.DEX, visible: true, dice: dicePoolForRating(dex) };
    c.skills = { ...c.skills, Athletics: ath, Composure: com }; c.network = { vectorScore: score };
    return lottery(c).find((e) => e.id === SOCCER_BALL)?.balls;
  };
  assert.equal(balls(), 1);
  for (const o of [{ dex: 9 }, { ath: 2 }, { com: 2 }, { score: 49 }]) assert.equal(balls(o), undefined);
  assert.equal(abilitySection(SOCCER_BALL), "Speed");
});

test("throwing one back takes 80% less time, never under 0.1 s a phase", () => {
  near(times(hero(1)), [1, 0.5, 1.5, 3]);
  near(times(own(hero(1))), [0.2, 0.1, 0.3, 0.6]);
  near(times(hero(10, 3)), [0.42, 0.21, 0.63, 1.26]);
  near(times(own(hero(10, 3))), [0.1, 0.1, 0.126, 0.326]);
});

test("a normal throw is not faster", () => {
  assert.deepEqual(times(own(hero(6)), {}), times(hero(6), {}));
  assert.deepEqual(times(own(hero(6)), { cook: 2 }), times(hero(6), { cook: 2 }));
});

test("the stopwatch on its card shows the same times", () => {
  const c = own(hero(10, 3)), { timing } = abilityWatch(c, SOCCER_BALL);
  near([timing.preparation, timing.execution, timing.recovery], times(c));
});
