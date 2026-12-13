// Jason, 2026-12-11: Insight waits for a Milestone or session; Null gets its card and a GM note;
// a character can be made while the GM's computer can't be reached.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, LobbyGuest, buildRoomCharacter } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { insightTier, insightTierFromInt } = await import("../public/js/engine/insight.js");
const { attributeCardData } = await import("../public/js/engine/attributeinfo.js");
const { revealNull } = await import("../public/js/engine/cybernetics.js");
const { classicSetup } = await import("../public/js/engine/roomsetup.js");
const { cleanCharacter } = await import("../public/js/engine/charfile.js");

const smart = () => createCharacter({ name: "Ivy", race: RACES[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"] });

function host() {
  const h = new LobbyHost({});
  h.code = `I${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo" }];
  return h;
}

test("a new character's Insight waits for the first Milestone", () => {
  const h = host();
  const c = smart();
  c.attributes.INT.dice = [6, 4, 4, 4]; // INT 5
  assert.ok(insightTierFromInt(c) >= 1, "their INT reaches a layer");
  assert.equal(insightTier(c), 0, "but nothing shows before a Milestone or session");
  h.characters = { p1: c };
  h.milestoneComplete(() => 0.5);
  assert.equal(insightTier(c), 1, "a Milestone opens the first layer");
});

test("a session beginning also opens Insight; a later INT raise waits for the next one", () => {
  const h = host();
  const c = smart();
  c.attributes.INT.dice = [6, 4, 4, 4]; // INT 5
  h.characters = { p1: c };
  h.beginSession();
  const before = insightTier(c);
  assert.equal(before, 1);
  c.attributes.INT.dice = [12, 12, 12, 12, 12];
  assert.ok(insightTierFromInt(c) > before);
  assert.equal(insightTier(c), before, "raised mid-session: still the old layer");
  h.beginSession();
  assert.equal(insightTier(c), 2, "one at a time");
});

test("characters made before the rule keep their Insight; the gate survives a character file", () => {
  const old = smart();
  delete old.insightUnlocked;
  assert.equal(insightTier(old), insightTierFromInt(old));
  const c = smart();
  assert.equal(cleanCharacter(JSON.parse(JSON.stringify(c))).insightUnlocked, 0);
});

test("Null has a NEW ATTRIBUTE card that says what it does", () => {
  const c = smart();
  revealNull(c);
  const d = attributeCardData(c, "NUL");
  assert.equal(d.name, "Null");
  assert.match(d.text, /unseen/);
  assert.match(d.text, /take back actions/);
  assert.match(d.text, /alter reality/);
  assert.match(d.text, /difficulty/);
});

test("the GM's inbox explains Null once, when a player unlocks it", () => {
  const h = host();
  const c = smart();
  h.characters = { p1: c };
  h.broadcast();
  assert.equal(h.inbox.filter((e) => e.kind === "unlock").length, 0);
  revealNull(c);
  h.broadcast();
  h.broadcast();
  const notes = h.inbox.filter((e) => e.kind === "unlock");
  assert.equal(notes.length, 1);
  assert.match(notes[0].text, /Ivy unlocked Null/);
  assert.match(notes[0].text, /become unseen, take back actions, and even slightly alter reality itself/);
  assert.match(notes[0].text, /up to you/);
});

test("offline: the phone makes the character itself, then the GM's computer makes the same one", async () => {
  const setup = classicSetup();
  const guest = new LobbyGuest({ code: "OFFL", name: "Jo", playerId: "player-123456789", onCreated: () => { guest.madeHere = true; } });
  guest.setup = setup;
  guest.status = "closed"; // no connection at all
  const choices = { name: "Rex", race: setup.races[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"], sprite: "Commuter", color: "#14b8a6" };
  await guest.create(choices);
  assert.equal(guest.madeHere, true, "goes home straight away");
  assert.equal(guest.character?.name, "Rex");
  assert.equal(guest.held.length, 1, "the Create waits to be sent");
  clearInterval(guest.pumpTimer); guest.pumpTimer = null;
  // The phone's copy is kept for the next page.
  const again = new LobbyGuest({ code: "OFFL", name: "Jo", playerId: "player-123456789", onLobby: () => {} });
  assert.equal(again.restoreCache(), true);
  assert.equal(again.character?.name, "Rex");
  assert.equal(again.setup?.backstory, "unused");
  clearInterval(again.pumpTimer);
  // The GM's computer gets the held Create: same character, same "made" time (so cards aren't repeated).
  const h = host();
  h.setup = setup;
  h.characters = {};
  h.fromPlayer("player-123456789", guest.held[0]);
  const real = h.characters["player-123456789"];
  assert.equal(real.name, "Rex");
  assert.equal(real.id, guest.character.id);
  assert.equal(real.created, guest.character.created);
});

test("the shared build refuses what the GM's computer would refuse", () => {
  const setup = classicSetup();
  assert.match(buildRoomCharacter("p1", { name: "X", race: "Nope", className: CLASSES[0], skills: [] }, setup).error, /Race/);
  assert.match(buildRoomCharacter("p1", {}, null).error, /setting up/);
});

test("the sheet's extra INT detail waits too (Jason: 'the extra data on the sheet also waits')", async () => {
  const { insightInt } = await import("../public/js/engine/insight.js");
  const h = host();
  const c = smart();
  c.attributes.INT.dice = [6, 4, 4, 4]; // INT 5
  h.characters = { p1: c };
  assert.equal(insightInt(c), 0, "new: nothing extra yet");
  h.beginSession();
  const int = insightInt(c);
  assert.equal(int, 3);
  c.attributes.INT.dice = [12, 12, 12, 12, 12];
  assert.equal(insightInt(c), int, "raised mid-session: the sheet waits");
  h.milestoneComplete(() => 0.5);
  assert.ok(insightInt(c) > int);
  const old = smart(); old.attributes.INT.dice = [6, 4, 4, 4]; delete old.insightUnlocked; delete old.insightInt;
  assert.equal(insightInt(old), 5, "older characters keep what they see");
});

test("one Insight per session or Milestone, in order, INT 3 to 11 (Jason, 2026-12-13)", async () => {
  const { insightInt, passInsightGate } = await import("../public/js/engine/insight.js");
  const { dicePoolForRating } = await import("../public/js/engine/dice.js");
  const withInt = (n, more = {}) => ({ attributes: { INT: { dice: dicePoolForRating(n), visible: true } }, ...more });
  const h = host();
  const c = smart();
  c.attributes.INT = { dice: dicePoolForRating(11), visible: true };
  h.characters = { p1: c };
  assert.equal(insightInt(c), 0, "INT 11, and nothing yet");
  const seen = [];
  for (let i = 0; i < 10; i += 1) { if (i % 2) h.milestoneComplete(() => 0.5); else h.beginSession(); seen.push(insightInt(c)); }
  assert.deepEqual(seen, [3, 4, 5, 6, 7, 8, 9, 10, 11, 11], "then there's nothing more to open");
  assert.equal(insightInt(cleanCharacter(JSON.parse(JSON.stringify(c)))), 11, "kept in the character file");
  // INT 2 opens nothing
  const low = withInt(2, { insightUnlocked: 0 });
  passInsightGate(low);
  assert.equal(insightTier(low), 0);
  // Saved when the five layers sat at INT 2 to 6: the same layers stay open, and the new ones still come one at a time
  const was = withInt(11, { insightUnlocked: 5, insightInt: 6 });
  assert.equal(insightTier(was), 5);
  passInsightGate(was);
  assert.equal(insightTier(was), 6);
  assert.equal(was.insightInt, undefined);
  // Made before there was any gate: the first five, never the new four for free
  assert.equal(insightTier(withInt(11)), 5);
});
