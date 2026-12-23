// Odd Sessions unlock a hidden Attribute; Resilience is a Willpower Skill (Jason, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";
import { sessionUnlocks, unlockForSession, resilienceIsWil } from "../public/js/engine/attrunlock.js";
import { ATTRIBUTES } from "../public/js/engine/config.js";
import { createCharacter, skillFamily } from "../public/js/engine/creation.js";
import { attributeRating, exertionMax, hpThreshold } from "../public/js/engine/rules.js";
import { lottery } from "../public/js/engine/abilities.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

const make = (skills = ["Athletics", "Brawn", "Computers", "Dodge"], className = "Signal Hunter") => createCharacter({ id: "a", name: "A", race: "Human", className, skills });
const hidden = (c) => ATTRIBUTES.filter((k) => !c.attributes[k].visible);

test("Sessions 3, 5, 7: not 1, not the even ones", () => assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].filter(sessionUnlocks), [3, 5, 7]));
test("one hidden Attribute at Rating 1, never Null, once per Session", () => {
  const c = make(), before = hidden(c);
  assert.equal(unlockForSession(c, 1), null); assert.equal(unlockForSession(c, 2), null);
  const key = unlockForSession(c, 3);
  assert.ok(before.includes(key)); assert.equal(attributeRating(c, key), 1);
  assert.equal(hidden(c).length, before.length - 1);
  assert.equal(c.attrVia[key], "Session 3"); assert.ok(!c.attributes.NUL?.visible);
  assert.equal(unlockForSession(c, 3), null, "Session 3 begun again after being set back");
  for (const s of [5, 7, 9, 11, 13, 15, 17]) unlockForSession(c, s);
  assert.equal(hidden(c).length, 0);
  assert.equal(unlockForSession(c, 19), null);
  assert.equal(unlockForSession({ ...make(), deceased: true }, 3), null, "not the dead");
});
test("Willpower brings its Exertion", () => {
  const c = make(); for (const k of ATTRIBUTES) if (k !== "WIL") c.attributes[k].visible = true;
  c.attributes.WIL.dice = [8, 8]; // (Rating 1 gives none)
  const had = exertionMax(c), now = c.exertion.current;
  assert.equal(unlockForSession(c, 3), "WIL");
  assert.ok(exertionMax(c) > had); assert.equal(c.exertion.current, now + exertionMax(c) - had);
});
test("Resilience is Willpower: at creation, and for characters who already had it (they keep Health)", () => {
  assert.equal(skillFamily("Resilience"), "WIL");
  const c = make(["Resilience", "Brawn", "Computers", "Dodge"]);
  assert.ok(c.attributes.WIL.visible); assert.ok(!c.attributes.HTH.visible);
  const old = make(["Athletics", "Brawn", "Computers", "Dodge"]); old.skills.Resilience = 2;
  const file = JSON.parse(JSON.stringify(old));
  assert.ok(resilienceIsWil(old)); assert.ok(old.attributes.WIL.visible && old.attributes.HTH.visible);
  assert.ok(!resilienceIsWil(old), "only once");
  assert.ok(cleanCharacter(file).attributes.WIL.visible, "from a character file too");
});
test("Tanky and Natural Square Armor wait for Health: without it there is no Threshold to raise", () => {
  for (const [id, cls] of [["tanky", "Signal Hunter"], ["cn:natural-square-armor", "Cyborg Ninja"]]) {
    const c = make(["Resilience", "Brawn", "Computers", "Dodge"]); c.className = cls; c.skills.Resilience = 4;
    const has = () => lottery(c).some((e) => e.id === id);
    assert.equal(hpThreshold(c), null); assert.equal(has(), false, id);
    c.attributes.HTH.visible = true; assert.equal(has(), true, id);
  }
});
