import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_VECTOR_SCORE, revealStage, gibberishLines, scoreLook, decodeFraction, encodeMeaning, meaningOf,
  newNetwork, sessionDrop, playerNetworkView, cleanProfile, randomProfile, rng,
} from "../public/js/engine/network.js";
import { createCharacter } from "../public/js/engine/creation.js";

test("PCs start at a 65% Vector Score with every rating at 0", () => {
  const c = createCharacter({ name: "Vex", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Medical", "Dodge", "Stealth"] });
  assert.equal(c.network.vectorScore, DEFAULT_VECTOR_SCORE);
  assert.deepEqual(Object.values(c.network.ratings), [0, 0, 0, 0, 0]);
  assert.equal(c.network.elimination, 0);
  assert.ok(c.profile && "ssn" in c.profile);
});

test("ratings bleed through as the Vector Score falls", () => {
  assert.equal(revealStage(65), "hidden");
  assert.equal(revealStage(50), "hidden");
  assert.equal(revealStage(49), "gibberish");
  // One more unreadable line every 5%, all five by 30%.
  assert.deepEqual([50, 49, 45, 40, 35, 31, 30, 26].map(gibberishLines), [0, 1, 2, 3, 4, 4, 5, 5]);
  assert.equal(revealStage(25), "gibberish");
  assert.equal(revealStage(24), "sliders");
  // Jason, 2026-11-30: readable by 10% (was 6%).
  assert.equal(revealStage(11), "sliders");
  assert.equal(revealStage(10), "plain");
  assert.equal(decodeFraction(25), 0);
  assert.ok(decodeFraction(17.5) > 0.4 && decodeFraction(17.5) < 0.6);
  assert.equal(decodeFraction(10), 1);
});

test("meter text: unreadable at 25%, look-alike characters coming in, plain by 10%", async () => {
  const { textClarity, scrambleText } = await import("../public/js/engine/network.js");
  assert.equal(textClarity(25), 0);
  assert.equal(textClarity(10), 1);
  const at25 = scrambleText("Finance", textClarity(24.9), 7);
  assert.equal([...at25].filter((ch, i) => ch === "Finance"[i]).length <= 1, true, at25);
  assert.equal(scrambleText("Finance", 1, 7), "Finance");
  const mid = scrambleText("Punctuality", 0.6, 3);
  assert.notEqual(mid, "Punctuality");
  assert.equal(scrambleText("Punctuality", 0.6, 3), mid, "stable for a seed");
});

test("score look changes gradually; fast flash only below 1%", () => {
  assert.equal(scoreLook(65).color, "#f2c94c");
  assert.notEqual(scoreLook(50).color, scoreLook(65).color);
  assert.equal(scoreLook(15).color, "#ff3b3b");
  assert.equal(scoreLook(55).pulse, 0);
  const slow = scoreLook(45).pulse, fast = scoreLook(5).pulse;
  assert.ok(slow > fast && fast > 0);
  assert.equal(scoreLook(2).flashing, false);
  assert.ok(scoreLook(0).flashing);
  // Profile glitches: none at 60%, ~1 per 30 s at 59% (12 pieces, 0.11 s
  // ticks, chance level × 0.3), rising every point to the 35% level.
  assert.equal(scoreLook(60).glitch, 0);
  const perSecond = (s) => (12 * scoreLook(s).glitch * 0.3) / 0.11;
  assert.ok(Math.abs(perSecond(59) - 1 / 30) < 0.001);
  for (let s = 59; s > 35; s -= 1) assert.ok(scoreLook(s - 1).glitch > scoreLook(s).glitch);
  assert.ok(Math.abs(scoreLook(35).glitch - 10 / 55) < 1e-9);
  // Leaked data calms to nothing by 6%.
  assert.ok(scoreLook(40).glitch > 0 && scoreLook(10).glitch > scoreLook(40).glitch);
  assert.equal(scoreLook(24).infGlitch > 0.9, true);
  assert.equal(scoreLook(6).infGlitch, 0);
  assert.equal(scoreLook(30).degrade, 0);
  assert.ok(scoreLook(10).degrade > 0 && scoreLook(-10).degrade === 1);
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
  // The Credit Score (not secret) goes along; the ratings don't yet.
  assert.deepEqual(playerNetworkView(n), { vectorScore: 30, creditScore: 720, creditChange: 0 });
  n.vectorScore = 24;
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
  assert.equal(p.silhouette, 6);
  assert.equal(p.thumbSeed, 0);
  const r = randomProfile("Greys", rng(1));
  assert.match(r.ssn, /^\d{3}-\d{2}-\d{4}$/);
});
