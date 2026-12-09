// NPC gear and Threshold (Jason, 2026-12-08; engine/npcgear.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNpc, validateNpc } from "../public/js/engine/npcs.js";
import { applyNpcGear, NPC_CM_WEAPONS, NPC_BM_WEAPONS, npcWearChoices, NPC_SPARE_MAGS } from "../public/js/engine/npcgear.js";
import { hpThreshold, coreThreshold } from "../public/js/engine/rules.js";
import { holsteredGuns } from "../public/js/engine/shop.js";
import { WEAPONS } from "../public/js/engine/config.js";

const base = { id: "thug", name: "Thug", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1 };
const head = npcWearChoices("head")[0].id;
const chest = npcWearChoices("chest").find((c) => c.armor.length).id;

test("a blank Threshold is the old math; a number is exactly that, Race rules aside", () => {
  const auto = hpThreshold(buildNpc(base, "a"));
  assert.equal(hpThreshold(buildNpc({ ...base, threshold: null }, "a")), auto);
  assert.equal(hpThreshold(buildNpc({ ...base, threshold: 14 }, "a")), 14);
  assert.equal(hpThreshold(buildNpc({ ...base, race: "Nordic Flaxen", threshold: 14 }, "a")), 14);
  assert.equal(coreThreshold(buildNpc({ ...base, race: "Grey", threshold: 15 }, "a")), 8);
  const c = buildNpc({ ...base, threshold: 14 }, "a");
  c.stimThreshold = 6; // Patchwork still adds
  assert.equal(hpThreshold(c), 20);
});

test("Threshold, weapon and wear are checked", () => {
  assert.equal(validateNpc({ ...base, threshold: 14 }), null);
  assert.match(validateNpc({ ...base, threshold: 0 }), /Threshold/);
  assert.match(validateNpc({ ...base, threshold: 2.5 }), /Threshold/);
  assert.match(validateNpc({ ...base, weapon: { from: "cm", id: "nope" } }), /weapon/);
  assert.match(validateNpc({ ...base, wear: { head: chest } }), /armor/);
  assert.equal(validateNpc({ ...base, weapon: { from: "bm", id: NPC_BM_WEAPONS[0].id }, wear: { head, chest } }), null);
});

test("every listed weapon arrives ready to use", () => {
  for (const w of [...NPC_CM_WEAPONS.map((x) => ({ from: "cm", id: x.id })), ...NPC_BM_WEAPONS.map((x) => ({ from: "bm", id: x.id }))]) {
    const c = buildNpc({ ...base, weapon: w }, "a");
    const item = c.items.find((i) => i.npcWeapon);
    assert.ok(item, w.id);
    if (item.uid) assert.ok(Object.values(holsteredGuns(c)).includes(item), `${w.id} is carried`);
    const def = WEAPONS[item.weapon];
    if (def?.ammo && def.magazine) {
      assert.equal(item.mag, def.magazine, `${w.id} loaded`);
      assert.equal(c.items.find((i) => i.npcAmmo).amount, def.magazine * NPC_SPARE_MAGS);
    }
  }
});

test("changing gear keeps what didn't change and swaps the rest", () => {
  const pistol = NPC_CM_WEAPONS.find((x) => WEAPONS[x.weapon]?.magazine && WEAPONS[x.weapon].carry !== "back");
  const c = buildNpc({ ...base, weapon: { from: "cm", id: pistol.id }, wear: { head, chest } }, "a");
  const helmet = c.items.find((i) => i.uid === c.worn.head);
  helmet.points[0].broken = true; // damaged in the fight
  const gun = c.items.find((i) => i.npcWeapon);
  gun.mag = 1;
  // Same head and weapon, chest taken off, new BM weapon.
  const bm = NPC_BM_WEAPONS.find((x) => WEAPONS[x.weapon]?.magazine);
  const r = applyNpcGear(c, { ...base, threshold: 11, weapon: { from: "bm", id: bm.id }, wear: { head } });
  assert.equal(c.items.find((i) => i.uid === c.worn.head), helmet);
  assert.ok(helmet.points[0].broken);
  assert.equal(c.worn.chest, undefined);
  assert.equal(c.items.filter((i) => i.npcWeapon).length, 1);
  assert.equal(r.weaponFrom, gun.uid);
  assert.equal(c.items.find((i) => i.npcWeapon).uid, r.weaponTo);
  assert.equal(c.items.filter((i) => i.npcAmmo).length, 1);
  assert.equal(hpThreshold(c), 11);
  // No change at all: nothing moves.
  assert.deepEqual(applyNpcGear(c, { ...base, threshold: null, weapon: { from: "bm", id: bm.id }, wear: { head } }), { weaponFrom: null, weaponTo: null });
  assert.equal(c.fixedThreshold, undefined);
  // The player's own items (not the GM's) are never removed.
  c.items.push({ kind: "Item", name: "Own thing", uid: "own", amount: 1 });
  applyNpcGear(c, { ...base });
  assert.ok(c.items.some((i) => i.uid === "own"));
  assert.equal(c.items.filter((i) => i.npcGear).length, 0);
});

// Custom armor per body part (Jason, 2026-12-08: an NPC "with arms, legs, and feet with 99Tx6 armor but their head is
// exposed, and the players would need to shoot the head").
import { wornArmor } from "../public/js/engine/shop.js";
import { calledTargets, EXPOSED } from "../public/js/engine/calledshot.js";
import { parseNpcArmor } from "../public/js/engine/npcgear.js";
test("custom armor: 99Tx6 on arms, legs and feet, the head left exposed", () => {
  assert.equal(parseNpcArmor("99Tx6").length, 6);
  assert.equal(parseNpcArmor("99T x6").length, 6, "a space before x6 is fine");
  assert.equal(parseNpcArmor("99T x 6, 5S").length, 7);
  assert.deepEqual(parseNpcArmor("5S 99T×2").map((p) => p.threshold), [5, 99, 99]);
  assert.throws(() => parseNpcArmor("99Q"));
  const t = { ...base, wear: { arms: "custom:99Tx6", legs: "custom:99Tx6", feet: "custom:99Tx6" } };
  assert.equal(validateNpc(t), null);
  assert.ok(validateNpc({ ...base, wear: { arms: "custom:lots" } }), "unreadable points are refused");
  const c = buildNpc(t, "a");
  const worn = wornArmor(c);
  for (const slot of ["arms", "legs", "feet"]) assert.deepEqual(worn[slot].map((p) => `${p.threshold}${p.shape}`), Array(6).fill("99shield"));
  assert.equal(worn.head, undefined);
  const spots = calledTargets(c).map((s) => s.slot);
  assert.deepEqual(spots, ["arms", "legs", "feet", EXPOSED]);
  // Changing the text swaps the piece; the same text leaves it alone.
  const uid = c.worn.arms;
  applyNpcGear(c, t);
  assert.equal(c.worn.arms, uid);
  applyNpcGear(c, { ...t, wear: { ...t.wear, arms: "custom:10S" } });
  assert.deepEqual(wornArmor(c).arms.map((p) => p.threshold), [10]);
});
