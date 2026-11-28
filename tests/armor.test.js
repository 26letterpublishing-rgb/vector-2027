import test from "node:test";
import assert from "node:assert/strict";
import { parseArmor, armorTrack, resolveArmorHit, hitArmor, pointText, armorCount } from "../public/js/engine/armor.js";

const text = (track) => track.map(pointText).join(" ");

test("item notation: '5S 1T 3T 7S'", () => {
  assert.deepEqual(parseArmor("5S 1T 3T 7S"), [
    { shape: "shell", threshold: 5 }, { shape: "shield", threshold: 1 }, { shape: "shield", threshold: 3 }, { shape: "shell", threshold: 7 },
  ]);
  assert.throws(() => parseArmor("5X"));
  assert.throws(() => parseArmor("0S"));
});

test("order: Chest as listed, Arms+Legs Shields then Shells (highest first), Head as listed", () => {
  const worn = {
    head: parseArmor("2S 6T"),
    legs: parseArmor("4T 4T 5S 5S"),
    arms: parseArmor("12T 3S 3S 3S"),
    chest: parseArmor("5S 1T 3T 7S"),
  };
  // Jason's example: arms 12T + 3S 3S 3S, legs 4T 4T + 5S 5S → 12T 4T 4T 5S 5S 3S 3S 3S
  assert.equal(text(armorTrack(worn)), "5S 1T 3T 7S 12T 4T 4T 5S 5S 3S 3S 3S 2S 6T");
  assert.equal(text(armorTrack({ arms: parseArmor("12T 3S 3S 3S"), legs: parseArmor("4T 4T 5S 5S") })), "12T 4T 4T 5S 5S 3S 3S 3S");
});

test("Shell: below absorbs, at breaks and ends the hit, above breaks and passes the rest", () => {
  const shell = [{ slot: "chest", index: 0, shape: "shell", threshold: 3 }];
  for (let i = 0; i < 3; i += 1) assert.deepEqual(resolveArmorHit(shell, 2).remaining, 0); // three hits of 2 vs □3: survives
  assert.equal(resolveArmorHit(shell, 2).broke.length, 0);
  const at = resolveArmorHit(shell, 3);
  assert.equal(at.broke.length, 1); assert.equal(at.remaining, 0);
  const above = resolveArmorHit(shell, 6);
  assert.equal(above.broke.length, 1); assert.equal(above.remaining, 3); // "a single hit of 6 erases it and sends 3 onward"
});

test("Shield: below absorbs, at or above breaks and discards the rest of the hit", () => {
  const shield = [{ shape: "shield", threshold: 10 }, { shape: "shell", threshold: 1 }];
  assert.deepEqual([resolveArmorHit(shield, 9).broke.length, resolveArmorHit(shield, 9).remaining], [0, 0]);
  for (const dmg of [10, 100]) {
    const r = resolveArmorHit(shield, dmg);
    assert.equal(r.broke.length, 1); assert.equal(r.remaining, 0);
  }
});

test("the rules' worked example: □12 then △6, a hit of 25 breaks both and stops", () => {
  const worn = { chest: parseArmor("12S 6T") };
  const r = hitArmor(worn, 25);
  assert.equal(r.remaining, 0);
  assert.deepEqual(worn.chest.map((p) => Boolean(p.broken)), [true, true]);
  // Hit 2 deals 6 with nothing left: all 6 goes on to Stability/Core.
  assert.equal(hitArmor(worn, 6).remaining, 6);
  assert.deepEqual(armorCount(worn), { intact: 0, total: 2 });
});

test("broken points stay broken and are skipped; zero damage breaks nothing; uncovered points are passed", () => {
  const worn = { chest: parseArmor("4S 4S") };
  assert.equal(hitArmor(worn, 0).broke.length, 0);
  hitArmor(worn, 4);
  assert.deepEqual(worn.chest.map((p) => Boolean(p.broken)), [true, false]);
  assert.equal(hitArmor(worn, 3).remaining, 0); // the second Shell absorbs it
  const pass = resolveArmorHit(armorTrack({ chest: parseArmor("9T") }), 5, () => false);
  assert.equal(pass.remaining, 5);
});
