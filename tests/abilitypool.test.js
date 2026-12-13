import { test } from "node:test";
import assert from "node:assert/strict";
import { milestoneForecast, poolGrowth, poolLeanings, poolSources } from "../public/js/engine/abilitypool.js";
import { abilityInfo, abilitySection, drawWithLocks, lottery } from "../public/js/engine/abilities.js";
import { CLASSES, PLAYABLE_RACES, createCharacter } from "../public/js/engine/creation.js";
import { ALL_SKILLS } from "../public/js/engine/config.js";

const hero = () => {
  const c = createCharacter({ name: "Ivy", race: PLAYABLE_RACES[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"] });
  Object.assign(c.attributes.STR, { visible: true, dice: [6, 4, 4, 4] });
  Object.assign(c.attributes.DEX, { visible: true, dice: [4, 4, 4] });
  return c;
};
function seeded(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }

test("the forecast matches what Milestones really offer", () => {
  const c = hero();
  const rng = seeded(7), n = 20000, hits = {};
  for (let i = 0; i < n; i += 1) for (const s of new Set(drawWithLocks(c, rng, 3).options.map(abilitySection))) hits[s] = (hits[s] || 0) + 1;
  const list = milestoneForecast(c);
  assert.ok(list.length >= 3);
  for (const { section, chance } of list) assert.ok(Math.abs(chance - (hits[section] || 0) / n) < 0.02, `${section}: ${chance} vs ${hits[section] / n}`);
});

test("the forecast counts a locked card as certain and leaves out cards already waiting", () => {
  const c = hero();
  const pool = lottery(c);
  const lock = pool.find((e) => abilitySection(e.id) === "Offense" || abilitySection(e.id) === "Dice").id;
  const type = abilitySection(lock);
  const locked = { ...c, abilities: [{ id: "lock-on" }], lockedAbilities: { 0: lock } };
  assert.equal(milestoneForecast(locked).find((r) => r.section === type).chance, 1);
  const same = pool.filter((e) => abilitySection(e.id) === type).map((e) => e.id);
  assert.equal(milestoneForecast({ ...c, pendingMilestones: [{ n: 1, options: same }] }).some((r) => r.section === type), false);
});

test("sources add up to the whole pool; leanings rank only unlocked Attributes", () => {
  const c = hero();
  const s = poolSources(c);
  assert.ok(Math.abs(s.class + s.race + s.other - 1) < 1e-9 && s.class > 0 && s.other > 0);
  const ranked = poolLeanings(c);
  const count = (k) => lottery(c).filter((e) => abilityInfo(e.id).attr === k).length;
  assert.ok(ranked.flat().every((k) => c.attributes[k].visible));
  for (let i = 1; i < ranked.length; i += 1) assert.ok(count(ranked[i - 1][0]) > count(ranked[i][0]));
});

test("growth counts only the Abilities a purchase adds, and changes nothing", () => {
  const c = hero();
  const before = JSON.stringify(c);
  const all = ALL_SKILLS.map((skill) => poolGrowth(c, { skill })).concat(["STR", "DEX"].map((attr) => poolGrowth(c, { attr })));
  assert.ok(all.every((n) => Number.isInteger(n) && n >= 0) && all.some((n) => n > 0));
  assert.equal(JSON.stringify(c), before);
  assert.equal(poolGrowth({ ...c, attributes: { ...c.attributes, STR: { visible: true, dice: [10, 10, 10, 10] } } }, { attr: "STR" }), 0);
});
