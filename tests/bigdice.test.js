// Two D8/D10 upgrades per Attribute for each Milestone XP reward (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
const { addBigDice, attributeOptions, bigDiceLeft, buy } = await import("../public/js/engine/advancement.js");
const { createCharacter, PLAYABLE_RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { cleanCharacter } = await import("../public/js/engine/charfile.js");
const { applyMilestoneChoice } = await import("../public/js/net/lobby.js");
const { addAward } = await import("../public/js/engine/milestoneoffers.js");

const made = () => {
  const c = createCharacter({ name: "T", race: PLAYABLE_RACES[0], className: CLASSES[0], skills: ["Computers", "Dodge", "Athletics", "Melee"] });
  delete c.bigDice;
  c.xp = 1000;
  for (const k of ["STR", "INT"]) c.attributes[k] = { visible: true, dice: [6, 6, 6, 6] };
  return c;
};
const grow = (c, attr) => { const o = attributeOptions(c, attr).find((x) => x.type === "die-up" && x.to >= 8); return buy(c, { type: "die-up", attr, index: o.index }); };
const growAll = (c, attr) => { let n = 0; while (n < 20 && attributeOptions(c, attr).some((x) => x.to >= 8) && grow(c, attr).ok) n += 1; return n; };

test("two per Attribute for one reward, each Attribute on its own", () => {
  const c = made();
  addBigDice(c);
  assert.equal(growAll(c, "STR"), 2);
  assert.equal(growAll(c, "INT"), 2);
  const xp = c.xp;
  assert.match(grow(c, "STR").error, /next Milestone XP/);
  assert.equal(c.xp, xp, "a refused upgrade costs nothing");
  assert.ok(attributeOptions(c, "STR").find((o) => o.to >= 8).blocked);
});

test("three rewards in a row: six", () => {
  const c = made();
  c.bigDice = { allow: 2, used: { STR: 2 }, spent: true };
  addBigDice(c); addBigDice(c); addBigDice(c);
  assert.equal(growAll(c, "STR"), 6);
});

test("six rewards with XP spent on small dice in between: two", () => {
  const c = made();
  c.attributes.INT.dice = [4, 4, 4, 4];
  for (let i = 0; i < 6; i += 1) { addBigDice(c); if (i < 5) assert.ok(buy(c, i < 4 ? { type: "die-up", attr: "INT", index: 3 } : { type: "skill", skill: "Dodge" }).ok); }
  assert.equal(growAll(c, "STR"), 2);
});

test("small dice are never limited", () => {
  const c = made();
  c.attributes.STR.dice = [4];
  addBigDice(c);
  for (let i = 0; i < 3; i += 1) assert.ok(buy(c, { type: "die-add", attr: "STR" }).ok);
  for (let i = 0; i < 4; i += 1) { const o = attributeOptions(c, "STR").find((x) => x.to === 6); assert.ok(!o.blocked); assert.ok(buy(c, { type: "die-up", attr: "STR", index: o.index }).ok); }
});

test("only a Milestone's XP raises it; a character file keeps it", () => {
  const c = made();
  addAward(c, { n: 1 });
  addAward(c, { n: 2 });
  for (const n of [1, 2]) assert.ok(applyMilestoneChoice(c, { n, pick: "xp" }).ok);
  assert.equal(bigDiceLeft(c, "STR"), 4);
  c.xp += 500; // the GM, or an award
  assert.equal(bigDiceLeft(c, "STR"), 4);
  grow(c, "STR");
  assert.equal(bigDiceLeft(cleanCharacter(JSON.parse(JSON.stringify(c))), "STR"), 3);
  assert.equal(bigDiceLeft({}, "STR"), 2, "before any reward: the usual two");
});

test("Mastery!: d10s grow to d12s for 12 XP, one per Attribute per reward, up to Rating 20", async () => {
  const { attributeRating } = await import("../public/js/engine/rules.js");
  const c = made();
  c.attributes.STR.dice = [10, 10, 10, 10];
  c.attributes.INT.dice = [10, 10, 10, 10];
  assert.deepEqual(attributeOptions(c, "STR"), [], "without Mastery 16 is the top");
  c.abilities = [{ id: "mastery:STR" }];
  assert.deepEqual(attributeOptions(c, "INT"), [], "only its own Attribute");
  for (let r = 17; r <= 20; r += 1) {
    addBigDice(c);
    const o = attributeOptions(c, "STR").find((x) => x.to === 12), xp = c.xp;
    assert.equal(o.cost, 12);
    assert.ok(buy(c, { type: "die-up", attr: "STR", index: o.index, from: r - 1 }).ok);
    assert.equal(c.xp, xp - 12);
    assert.equal(attributeRating(c, "STR"), r);
    if (r < 20) assert.match(buy(c, { type: "die-up", attr: "STR", index: 3 }).error, /No D12 upgrades left/);
  }
  assert.deepEqual(c.attributes.STR.dice, [12, 12, 12, 12]);
  assert.deepEqual(attributeOptions(c, "STR"), []);
});

test("the d12 limit is its own: two d8/d10s and one d12 from the same reward; unspent rewards add up", () => {
  const c = made();
  c.abilities = [{ id: "mastery:STR" }];
  c.attributes.STR.dice = [10, 10, 6, 6];
  addBigDice(c); addBigDice(c);
  assert.equal(bigDiceLeft(c, "STR", 12), 2);
  const up = (to) => { const o = attributeOptions(c, "STR").find((x) => x.to === to); return buy(c, { type: "die-up", attr: "STR", index: o.index }); };
  assert.ok(up(12).ok); assert.ok(up(8).ok); assert.ok(up(12).ok); assert.ok(up(8).ok);
  assert.equal(bigDiceLeft(c, "STR", 12), 0);
  assert.equal(bigDiceLeft(c, "STR", 8), 2);
  assert.equal(bigDiceLeft(cleanCharacter(JSON.parse(JSON.stringify(c))), "STR", 12), 0);
});

test("Null has Die Fusion, Dice Explosions! and Mastery! too, only for those who have it", async () => {
  const { abilityInfo, lottery } = await import("../public/js/engine/abilities.js");
  const c = made();
  const nul = () => lottery(c).filter((e) => e.id.endsWith(":NUL")).map((e) => `${e.id} ${e.balls}`);
  assert.deepEqual(nul(), []);
  c.attributes.NUL = { visible: true, dice: [10, 10, 10, 10] };
  assert.deepEqual(nul(), ["fusion:NUL 16", "explode:NUL 8", "mastery:NUL 16"]);
  assert.equal(abilityInfo("mastery:NUL").name, "NUL Mastery!");
});

test("losing a Rating with d12s shrinks one die, not back to 16", async () => {
  const { loseRating } = await import("../public/js/engine/itemuse.js");
  const c = made();
  for (const k of Object.keys(c.attributes)) c.attributes[k] = { visible: true, dice: [4] };
  c.attributes.STR.dice = [12, 12, 12, 12];
  assert.equal(loseRating(c), "STR");
  assert.deepEqual(c.attributes.STR.dice, [12, 12, 12, 10]);
});
