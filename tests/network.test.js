import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_VECTOR_SCORE, revealStage, scoreLook, decodeFraction, encodeMeaning, meaningOf,
  newNetwork, sessionDrop, playerNetworkView, cleanProfile, randomProfile, rng,
} from "../public/js/engine/network.js";
import { createCharacter } from "../public/js/engine/creation.js";

test("PCs start at a 65% Vector Score with every rating at 0", () => {
  const c = createCharacter({ name: "Vex", race: "Human", className: "Class 1", skills: ["Brawn", "Medical", "Dodge", "Stealth"] });
  assert.equal(c.network.vectorScore, DEFAULT_VECTOR_SCORE);
  assert.deepEqual(Object.values(c.network.ratings), [0, 0, 0, 0, 0]);
  assert.equal(c.network.elimination, 0);
  assert.ok(c.profile && "ssn" in c.profile);
});

test("ratings bleed through as the Vector Score falls", () => {
  assert.equal(revealStage(65), "hidden");
  assert.equal(revealStage(40), "hidden");
  assert.equal(revealStage(39), "gibberish");
  assert.equal(revealStage(10), "gibberish");
  assert.equal(revealStage(9), "sliders");
  assert.equal(revealStage(0), "sliders");
  assert.equal(revealStage(-1), "plain");
  assert.equal(decodeFraction(10), 0);
  assert.ok(decodeFraction(1) > 0.5 && decodeFraction(1) < 1);
  assert.equal(decodeFraction(-1), 1);
});

test("score colour: yellow at 65, red and pulsing below 50, flashing below 15", () => {
  assert.equal(scoreLook(65).color, "#f2c94c");
  assert.equal(scoreLook(50).color, "#ff3b3b");
  assert.equal(scoreLook(55).pulse, 0);
  const slow = scoreLook(45).pulse, fast = scoreLook(20).pulse;
  assert.ok(slow > fast && fast > 0);
  assert.ok(scoreLook(12).flashing);
  assert.equal(scoreLook(12).glitch, 0);
  assert.ok(scoreLook(5).glitch > 0);
  assert.equal(scoreLook(5).degrade, 0);
  assert.ok(scoreLook(-5).degrade > 0);
});

test("a session drops the score by 3 to 5", () => {
  const random = rng(7);
  for (let i = 0; i < 50; i += 1) {
    const n = newNetwork();
    const drop = sessionDrop(n, random);
    assert.ok(drop >= 3 && drop <= 5);
    assert.equal(n.vectorScore, DEFAULT_VECTOR_SCORE - drop);
  }
});

test("players' devices only get ratings once the sliders show; Elimination only if set", () => {
  const n = { vectorScore: 30, ratings: { finance: 4, punctuality: 3, criminality: 0, observation: 0, reputation: 0 }, elimination: 0 };
  assert.deepEqual(playerNetworkView(n), { vectorScore: 30 });
  n.vectorScore = 5;
  assert.equal(playerNetworkView(n).ratings.finance, 4);
  assert.equal("elimination" in playerNetworkView(n), false);
  n.elimination = 2;
  assert.equal(playerNetworkView(n).elimination, 2);
});

test("encoded meanings are stable, and fully plain once decoded", () => {
  const text = meaningOf("punctuality", 3);
  assert.match(text, /SLOW DOWN/);
  assert.equal(encodeMeaning(text, 42), encodeMeaning(text, 42));
  assert.notEqual(encodeMeaning(text, 42), text);
  for (let seed = 0; seed < 40; seed += 1) assert.equal(encodeMeaning(text, seed, 1), text);
});

test("profiles are cleaned (lengths, no markup)", () => {
  const p = cleanProfile({ aliases: "<b>Ghost</b>" + "x".repeat(80), silhouette: 99, thumbSeed: -4 });
  assert.equal(p.aliases.includes("<"), false);
  assert.ok(p.aliases.length <= 40);
  assert.equal(p.silhouette, 2);
  assert.equal(p.thumbSeed, 0);
  const r = randomProfile("Greys", rng(1));
  assert.match(r.ssn, /^\d{3}-\d{2}-\d{4}$/);
});
