import { test } from "node:test";
import assert from "node:assert/strict";
import { averageDamage, averageOf, chanceOf, checkSpread, deathSavesAhead } from "../public/js/engine/odds.js";

const close = (a, b, slack = 1e-9) => assert.ok(Math.abs(a - b) <= slack, `${a} is about ${b}`);
const who = (dice, more = {}) => ({ attributes: { STR: { dice, visible: true }, WIL: { dice, visible: true } }, skills: {}, abilities: [], items: [], ...more });

test("checks: two dice add up, three keep the two highest", () => {
  const two = checkSpread(who([6, 6]), "STR");
  close(averageOf(two), 7);
  close(chanceOf(two, 10), 6 / 36);
  close(chanceOf(two, 13), 0);
  const three = checkSpread(who([6, 6, 6]), "STR");
  close(averageOf(three), 1827 / 216); // 3d6, drop the lowest
});

test("Dice Explosions! raise the average; the same character always reads the same", () => {
  const c = who([4], { abilities: [{ id: "explode:STR" }] });
  const avg = averageOf(checkSpread(c, "STR"));
  // d4 → d6 → d8 → d10, keeping the two highest: above a plain d4 (2.5), and well below two full dice
  assert.ok(avg > 3 && avg < 4.5, String(avg));
  assert.equal(avg, averageOf(checkSpread({ ...c }, "STR")));
});

test("average damage: every die counts, times the multiplier, rounded down", () => {
  close(averageDamage(who([4]), [6, 6], 1), 7);
  close(averageDamage(who([4]), [4], 1.2), (1 + 2 + 3 + 4) / 4); // 1.2, 2.4, 3.6, 4.8 round down
  const fused = averageDamage(who([4], { abilities: [{ id: "brutal-fusion" }] }), [6, 6], 1), burst = averageDamage(who([4], { abilities: [{ id: "brutal-explosions" }] }), [6, 6], 1);
  const both = averageDamage(who([4], { abilities: [{ id: "brutal-fusion" }, { id: "brutal-explosions" }] }), [6, 6], 1);
  assert.ok(fused > 7.5 && burst > 7.5 && both > fused && both > burst, `${fused} ${burst} ${both}`);
});

test("death saves ahead: 10, 11, 13, 16, 20, a second less each time, Resist Death counted twice", () => {
  const c = who([6, 6], { skills: { "Resist Death": 1 } });
  const list = deathSavesAhead(c);
  assert.deepEqual(list.map((s) => s.difficulty), [10, 11, 13, 16, 20]);
  assert.deepEqual(list.map((s) => s.wait), [20, 19, 18, 17, 16]);
  close(list[0].chance, 15 / 36); // 8 or more on 2d6
  close(list[4].chance, 0);
  assert.equal(deathSavesAhead({ ...c, deathSaves: 2 })[0].difficulty, 13);
});
