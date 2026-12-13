// Joker (Jason, 2026-12-07): a rare Ability at Gambling 7 (1 ball) and Null 12 (1 ball).
// 2026-12-08: "Double your biggest multiplier" (it used to apply it twice).
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDamage, damageMultipliers, makeDuelFighter } from "../public/js/engine/rules.js";
import { lottery } from "../public/js/engine/abilities.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

test("Joker doubles the biggest multiplier", () => {
  const base = { raw: 10, strRating: 6, critical: true, targetPhase: null }; // STR ×4, critical ×2
  const plain = computeDamage(base);
  const joker = computeDamage({ ...base, joker: true });
  assert.equal(joker.joker, 2);
  assert.equal(joker.applied, Math.floor(plain.exact * 2 + 1e-9)); // ×4 becomes ×8, not ×16
  // The damage show slams a ×2 Joker card for the biggest one, last.
  const list = damageMultipliers(joker, null);
  assert.equal(list.at(-1).key, "joker");
  assert.equal(list.at(-1).value, 2);
  assert.match(list.at(-1).label, /Strength/);
});

test("Joker does nothing when nothing is above ×1", () => {
  const d = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, phaseMult: 0.5, joker: true });
  const p = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, phaseMult: 0.5 });
  assert.equal(d.applied, p.applied);
  assert.equal(d.joker, undefined);
});

test("Joker with Amp: the doubled multiplier is Amped, the doubling isn't", () => {
  const base = { raw: 10, strRating: 3, critical: false, targetPhase: null, amp: 1.5 };
  const plain = computeDamage(base);
  const joker = computeDamage({ ...base, joker: true });
  assert.ok(Math.abs(joker.exact - plain.exact * 2) < 1e-6);
  assert.equal(damageMultipliers(joker, null).at(-1).amped, undefined);
});

test("Joker's balls: Gambling 6: 1, 7: 2; Null 12: 1, 14: 2; they add up", () => {
  const c = makeDuelFighter({ id: "j", name: "J", team: "pc", rating: 3 });
  const balls = () => lottery(c).find((e) => e.id === "joker")?.balls || 0;
  assert.equal(balls(), 0);
  c.skills = { ...(c.skills || {}), Gambling: 6 };
  assert.equal(balls(), 1);
  c.skills.Gambling = 7;
  assert.equal(balls(), 2);
  c.attributes.NUL = { dice: [10, 10, 10], visible: true }; // Rating 12
  assert.equal(balls(), 3);
  c.attributes.NUL.dice = dicePoolForRating(14);
  assert.equal(balls(), 4);
});
