// 6 and 8 Attributes unlocked: 20 and 30 XP, once each (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
const { giveAttributeAwards, unlockedAttributes } = await import("../public/js/engine/attrawards.js");
const { ATTRIBUTES } = await import("../public/js/engine/config.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { cleanCharacter } = await import("../public/js/engine/charfile.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");

const made = (n) => {
  const c = createCharacter({ name: "Test", race: RACES[0], className: CLASSES[0], skills: ["Melee", "Firearms", "Dodge", "Stealth"] });
  c.xp = 0;
  ATTRIBUTES.forEach((k, i) => { c.attributes[k].visible = i < n; });
  return c;
};

test("20 XP at 6 Attributes and 30 more at 8, once each", () => {
  const c = made(5);
  assert.deepEqual(giveAttributeAwards(c), []);
  c.attributes[ATTRIBUTES[5]].visible = true;
  assert.equal(giveAttributeAwards(c)[0].xp, 20);
  assert.equal(c.xp, 20);
  assert.deepEqual(giveAttributeAwards(c), [], "not twice");
  c.attributes[ATTRIBUTES[6]].visible = true;
  assert.deepEqual(giveAttributeAwards(c), [], "nothing at 7");
  c.attributes[ATTRIBUTES[7]].visible = true;
  giveAttributeAwards(c);
  assert.equal(c.xp, 50);
});

test("Null counts, and a character already at 8 gets both", () => {
  const c = made(5);
  c.attributes.NUL = { dice: [4], visible: true };
  assert.equal(unlockedAttributes(c).length, 6);
  assert.equal(giveAttributeAwards(c).length, 1);
  const old = made(8);
  assert.deepEqual(giveAttributeAwards(old).map((a) => a.count), [6, 8]);
  assert.equal(old.xp, 50);
});

test("a character file remembers the awards it had", () => {
  const c = made(6);
  giveAttributeAwards(c);
  const back = cleanCharacter(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(giveAttributeAwards(back), []);
  assert.equal(back.xp, 20);
});

test("the GM's computer gives it before the players hear about the new Attribute", () => {
  const h = Object.create(LobbyHost.prototype), c = made(6), sent = [];
  Object.assign(h, { characters: { p1: c }, code: "TEST", inbox: [], players: [], save() { this.saved = true; }, send(m) { sent.push(m); }, checkBlackMarket() {}, playerView: (x) => x, clock: { runningSince: null, elapsed: 0 } });
  h.noteAttributeAwards();
  assert.equal(c.xp, 20);
  assert.ok(h.saved);
  h.saved = false;
  h.noteAttributeAwards();
  assert.equal(c.xp, 20);
  assert.equal(h.saved, false);
});
