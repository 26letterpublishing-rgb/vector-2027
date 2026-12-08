import test from "node:test";
import assert from "node:assert/strict";
import { musicStart, musicOnDamage, musicOnDefeat, damageLayer, endingFor, riffTier, stabCount } from "../public/js/engine/musicrules.js";

const dmg = (targetId, before, after, amount = 5) => ({ type: "damage", targetId, amount, before, after });
const armor = (id) => dmg(id, { stability: 10, core: 10 }, { stability: 10, core: 10 });
const stab = (id) => dmg(id, { stability: 10, core: 10 }, { stability: 8, core: 10 });
const core = (id, left = 6) => dmg(id, { stability: 0, core: 10 }, { stability: 0, core: left });

test("damage layer", () => {
  assert.equal(damageLayer(armor("a")), "armor");
  assert.equal(damageLayer(stab("a")), "stability");
  assert.equal(damageLayer(core("a")), "core");
  assert.equal(damageLayer({ ...armor("a"), amount: 0 }), null);
});

test("Jason's levels: Lounge, Tension, Combat, Critical, Last Stand", () => {
  const st = musicStart();
  assert.equal(st.level, 0);
  assert.equal(musicOnDamage(st, armor("p1")), 1, "first damage: Tension");
  assert.equal(musicOnDamage(st, armor("p2")), 1, "a different character: still Tension");
  assert.equal(musicOnDamage(st, stab("p2")), 2, "p2 damaged twice: Combat (one level per hit)");
  assert.equal(musicOnDamage(st, armor("e1")), 2, "Armor damage in Combat: stays");
  assert.equal(musicOnDamage(st, stab("p1")), 3, "Stability damage in Combat: Critical");
  assert.equal(musicOnDamage(st, stab("e1")), 3);
  assert.equal(musicOnDamage(st, core("p1")), 4, "Core damage they survive: Last Stand");
});

test("Core damage that kills doesn't give Last Stand; deaths step down to Tension at most", () => {
  const st = { level: 3, hits: {} };
  assert.equal(musicOnDamage(st, core("e1", 0)), 3);
  assert.equal(musicOnDefeat(st), 2);
  assert.equal(musicOnDefeat(st), 1);
  assert.equal(musicOnDefeat(st), 1, "never below Tension");
});

test("endings and riff sizes", () => {
  assert.equal(endingFor("pc"), "win");
  assert.equal(endingFor("npc"), "lose");
  assert.equal(endingFor("draw"), "lose");
  assert.equal(endingFor("someUnitId"), "win");
  assert.deepEqual([0, 5, 99, 100, 999, 1000, 1e6].map(riffTier), [0, 1, 1, 2, 2, 3, 6]);
  assert.deepEqual([1e18, 1e21, 5.26e26, Number.MAX_VALUE].map(riffTier), [18, 18, 18, 18]);
  assert.deepEqual([3, 10, 29, 30, 45, 99].map(stabCount), [1, 2, 2, 3, 4, 9]);
});

import { checkVerdict, verdictText } from "../public/js/engine/dice.js";
test("checks: critical at double the target number, critical failure at half or less", () => {
  assert.deepEqual(checkVerdict(20, 10), { success: true, critical: "success" });
  assert.deepEqual(checkVerdict(19, 10), { success: true, critical: null });
  assert.deepEqual(checkVerdict(9, 10), { success: false, critical: null });
  assert.deepEqual(checkVerdict(5, 10), { success: false, critical: "fail" });
  assert.deepEqual(checkVerdict(30, 0), { success: null, critical: null }, "a self-imposed check can't succeed, fail or crit");
  assert.equal(verdictText(24, 12), "Critical success (needed 12)");
  assert.equal(verdictText(6, 12), "Critical failure (needed 12)");
  assert.equal(verdictText(6, null), null);
});
