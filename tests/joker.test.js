// Joker (Jason, 2026-12-07): a rare Ability at Gambling 7 (1 ball) and Null 12 (1 ball).
// "Your biggest damage multiplier is applied twice."
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDamage, damageMultipliers, makeDuelFighter } from "../public/js/engine/rules.js";
import { lottery } from "../public/js/engine/abilities.js";

test("Joker applies the biggest multiplier a second time", () => {
  const base = { raw: 10, strRating: 3, critical: true, targetPhase: null };
  const plain = computeDamage(base);
  const joker = computeDamage({ ...base, joker: true });
  const top = Math.max(plain.str, plain.crit);
  assert.equal(joker.joker, top);
  assert.equal(joker.applied, Math.floor(plain.exact * top + 1e-9));
  // The damage show slams the biggest one down again, last.
  const list = damageMultipliers(joker, null);
  assert.equal(list.at(-1).key, "joker");
  assert.equal(list.at(-1).value, top);
});

test("Joker does nothing when nothing is above ×1", () => {
  const d = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, phaseMult: 0.5, joker: true });
  const p = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, phaseMult: 0.5 });
  assert.equal(d.applied, p.applied);
  assert.equal(d.joker, undefined);
});

test("Joker with Amp doubles the amped multiplier", () => {
  const base = { raw: 10, strRating: 3, critical: false, targetPhase: null, amp: 1.5 };
  const plain = computeDamage(base);
  const joker = computeDamage({ ...base, joker: true });
  assert.ok(Math.abs(joker.exact - plain.exact * plain.str * 1.5) < 1e-6);
});

test("Joker's balls: 1 at Gambling 7, 1 at Null 12, 2 with both", () => {
  const c = makeDuelFighter({ id: "j", name: "J", team: "pc", rating: 3 });
  const balls = () => lottery(c).find((e) => e.id === "joker")?.balls || 0;
  assert.equal(balls(), 0);
  c.skills = { ...(c.skills || {}), Gambling: 7 };
  assert.equal(balls(), 1);
  c.attributes.NUL = { dice: [10, 10, 10], visible: true }; // Rating 12
  assert.equal(balls(), 2);
});
