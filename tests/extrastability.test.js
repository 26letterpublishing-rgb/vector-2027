import test from "node:test";
import assert from "node:assert/strict";
import { armorTrack, resolveArmorHit, hitArmor, armorLogLine } from "../public/js/engine/armor.js";
import { wornArmor } from "../public/js/engine/shop.js";
import { applyDamage, hpThreshold, restoreFighter } from "../public/js/engine/rules.js";
import { calledCovers, calledTargets } from "../public/js/engine/calledshot.js";
import { buildNpc, cleanNpc, validateNpc } from "../public/js/engine/npcs.js";
import { applyNpcGear } from "../public/js/engine/npcgear.js";
import { EXTRA_STABILITY_MAX, extraLeft, spendExtra } from "../public/js/engine/extrastability.js";
import { damagePlan } from "../public/js/ui/damageshow.js";

const base = { id: "boss", name: "Boss", sprite: "Laborer", color: "#f43f5e", rating: 4, skill: 2 };
const boss = (over = {}) => buildNpc({ ...base, threshold: 10, stability: 25, ...over }, "b");
// One hit the way combat.js does it.
function hit(c, damage, covers, opts) {
  const armor = hitArmor(wornArmor(c), damage, covers, opts);
  spendExtra(c, armor.broke);
  c.hp = applyDamage(c.hp, armor.remaining, hpThreshold(c)).hp;
  return armor;
}

test("every hit breaks at least one, however high the Threshold", () => {
  const c = boss({ threshold: 999 });
  for (let i = 1; i <= 25; i += 1) { hit(c, 1); assert.equal(extraLeft(c), 25 - i); assert.equal(c.hp.stability, 10); }
  hit(c, 1);
  assert.equal(c.hp.stability, 9);
});

test("damage above the Threshold carries on, then into the usual Stability", () => {
  const c = boss();
  const a = hit(c, 35);
  assert.equal(extraLeft(c), 21); // 10 + 10 + 10 + 5: 4 marks
  assert.equal(a.remaining, 0);
  assert.equal(a.through, 35);
  hit(c, 230); // 21 marks take 210, 20 left: 2 of the usual ones
  assert.equal(extraLeft(c), 0);
  assert.deepEqual(c.hp, { stability: 8, core: 10 });
});

test("armor comes first, and a hit it absorbs breaks nothing", () => {
  const c = boss({ wear: { chest: "custom:20S 5T" } });
  assert.deepEqual(armorTrack(wornArmor(c)).slice(0, 3).map((p) => p.shape), ["shell", "shield", "stability"]);
  assert.equal(hit(c, 19).through, 0);
  assert.equal(extraLeft(c), 25);
  hit(c, 24); // breaks the Shell, 4 left: the Shield absorbs it
  assert.equal(extraLeft(c), 25);
  hit(c, 500); // the Shield breaks and stops it
  assert.equal(extraLeft(c), 25);
  hit(c, 11);
  assert.equal(extraLeft(c), 23);
});

test("it is HP: Called Shots, armor-skipping and piercing hits never skip it", () => {
  const c = boss({ wear: { chest: "custom:5S 50S", head: "custom:9T" } });
  hit(c, 10, calledCovers("exposed"));
  assert.equal(extraLeft(c), 24);
  hit(c, 25, undefined, { piercing: true }); // 5S breaks, 50S skipped, 20 left: 2 marks
  assert.equal(extraLeft(c), 22);
  assert.ok(!wornArmor(c).chest[1].broken);
  assert.ok(!calledTargets(c).some((t) => t.slot === "extra"));
});

test("the Threshold follows the NPC's own", () => {
  const c = boss({ threshold: null });
  assert.ok(wornArmor(c).extra.every((p) => p.threshold === hpThreshold(c)));
});

test("without it nothing changes", () => {
  const c = buildNpc(base, "n");
  assert.equal(c.extraStability, undefined);
  assert.equal(wornArmor(c).extra, undefined);
  assert.deepEqual(resolveArmorHit([], 7), { remaining: 7, broke: [], stoppedBy: null, through: 7 });
});

test("the template: checked, kept in files, changed mid-fight, back at a new fight", () => {
  assert.equal(validateNpc({ ...base, stability: 25 }), null);
  assert.equal(validateNpc({ ...base, stability: EXTRA_STABILITY_MAX }), null);
  for (const bad of [-1, 2.5, EXTRA_STABILITY_MAX + 1, "25"]) assert.match(validateNpc({ ...base, stability: bad }), /Extra Stability/);
  assert.equal(cleanNpc({ ...base, stability: 25 }).stability, 25);
  const c = boss();
  hit(c, 50);
  applyNpcGear(c, { ...base, threshold: 10, stability: 40 });
  assert.equal(extraLeft(c), 35); // the 5 lost stay lost
  restoreFighter(c);
  assert.equal(extraLeft(c), 40);
  applyNpcGear(c, base);
  assert.equal(extraLeft(c), 0);
});

test("the history says armor only when there is armor", () => {
  const c = boss({ wear: { chest: "custom:5S" } });
  const before = armorTrack(wornArmor(c)).map((p) => ({ ...p }));
  assert.equal(armorLogLine(before, hit(c, 25)), "Armor: broke □5 · 20 got through");
  assert.equal(armorLogLine(armorTrack(wornArmor(c)).map((p) => ({ ...p })), hit(c, 25)), null);
});

test("the damage show breaks them at the pace of HP marks", () => {
  const broke = Array.from({ length: 25 }, () => ({ shape: "stability", threshold: 10 }));
  const hp = { stability: 10, core: 10 };
  const plan = damagePlan({ amount: 250, before: hp, after: hp, raw: 250, armor: { broke } });
  assert.ok(plan.marksAt - plan.armorAt < 1500);
  for (let i = 1; i < 25; i += 1) assert.ok(plan.armorMarks[i].at > plan.armorMarks[i - 1].at);
});
