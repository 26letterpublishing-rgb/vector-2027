// A Ban Hammer ball for every Ability passed on three times (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
const { abilityInfo, applyMilestoneMarks, lottery, passedBalls } = await import("../public/js/engine/abilities.js");
const { createCharacter, PLAYABLE_RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { LobbyHost, applyMilestoneChoice } = await import("../public/js/net/lobby.js");
const { cleanCharacter } = await import("../public/js/engine/charfile.js");
const { addAward, rollOffer } = await import("../public/js/engine/milestoneoffers.js");

const made = (...own) => {
  const c = createCharacter({ name: "T", race: PLAYABLE_RACES[0], className: CLASSES[0], skills: ["Computers", "Dodge", "Athletics", "Melee"] });
  c.abilities = [...(c.abilities || []), ...own.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 }))];
  return c;
};
const hammer = (c) => lottery(c).find((e) => e.id === "ban-hammer")?.balls || 0;

test("the third pass gives one ball, the sixth no more", () => {
  const c = made();
  assert.equal(hammer(c), 0, "no INT, Self-Control or Disarm");
  for (let i = 1; i <= 6; i += 1) {
    applyMilestoneMarks(c, ["guard-up", "coiled"], "coiled");
    assert.equal(hammer(c), i >= 3 ? 1 : 0, `pass ${i}`);
  }
});

test("taking the XP passes on all three; it adds to the INT balls", () => {
  const c = made();
  c.attributes.INT.dice = [8, 6];
  const before = hammer(c);
  assert.ok(before > 0);
  for (let i = 0; i < 3; i += 1) applyMilestoneMarks(c, ["guard-up", "coiled", "committed"], "xp");
  assert.equal(hammer(c), before + 3);
});

test("a locked card isn't passed on", () => {
  const c = made("lock-on");
  for (let i = 0; i < 3; i += 1) applyMilestoneMarks(c, ["guard-up", "coiled"], "xp", { locks: [0] });
  assert.deepEqual(c.passed, { coiled: 3 });
  assert.equal(passedBalls(c), 1);
});

test("a character file keeps the counts", () => {
  const c = made();
  c.passed = { coiled: 3, "not-an-ability": 9 };
  assert.deepEqual(cleanCharacter(JSON.parse(JSON.stringify(c))).passed, { coiled: 3 });
});

test("a real choice counts once, and a reroll passes on the cards it swaps away", () => {
  const h = Object.create(LobbyHost.prototype), c = made("one-free-reroll");
  Object.assign(h, { characters: { p1: c }, save() {}, broadcast() {}, onChange() {} });
  addAward(c, { n: 1 });
  rollOffer(c, c.pendingMilestones[0]);
  const first = [...c.pendingMilestones[0].options];
  h.rerollMilestone("p1", { n: 1, locks: [] });
  const second = [...c.pendingMilestones[0].options];
  assert.notDeepEqual(second, first);
  for (const id of first) assert.equal(c.passed[id], 1);
  assert.ok(applyMilestoneChoice(c, { n: 1, pick: second[0] }).ok);
  assert.equal(c.passed[second[0]], undefined, "the one taken isn't passed on");
  for (const id of second.slice(1)) assert.equal(c.passed[id], 1);
});
