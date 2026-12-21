// Hallucination #75, the wheel of misfortune (Jason, 2026-12-21): its prizes are real.
import test from "node:test";
import assert from "node:assert/strict";
import { applyWheelPrize } from "../public/js/engine/misfortune.js";
import { deathSaveDifficulty } from "../public/js/engine/deathsave.js";
import { deathSavesAhead } from "../public/js/engine/odds.js";

test("the wheel: +50 Karma, +3 Reverence (10 at most), death saves 1 harder for good, and a dagger that does nothing", () => {
  const c = { karma: 120, reverence: 4, reverenceUnlocked: true, deathSaves: 2, attributes: {}, skills: {} };
  const before = deathSaveDifficulty(c);
  applyWheelPrize(c, "goblet");
  assert.equal(c.karma, 170);
  applyWheelPrize(c, "heart");
  assert.equal(c.reverence, 7);
  applyWheelPrize(c, "heart");
  assert.equal(c.reverence, 10);
  applyWheelPrize(c, "skull");
  assert.equal(deathSaveDifficulty(c), before + 1);
  applyWheelPrize(c, "skull");
  assert.equal(deathSaveDifficulty(c), before + 2);
  c.deathSaves = 3; // later ones too
  assert.equal(deathSaveDifficulty(c), 10 + 6 + 2);
  const same = JSON.stringify(c);
  assert.match(applyWheelPrize(c, "dagger"), /Nothing real/);
  assert.equal(JSON.stringify(c), same);
  assert.equal(applyWheelPrize(c, "a million"), null);
  assert.equal(JSON.stringify(c), same);
});

test("the wheel in a room: the GM's computer gives it, only to a Ghostwalker, and the Inbox says so", async () => {
  globalThis.addEventListener ||= () => {};
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = "RWHEEL";
  h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const gw = mk("Gw"), a = mk("Al");
  gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 };
  h.characters = { p1: gw, p2: a };
  const karma = [gw.karma || 0, a.karma || 0];
  h.fromPlayer("p2", { type: "wheel-prize", prize: "goblet" });
  assert.equal(a.karma || 0, karma[1]);
  h.fromPlayer("p1", { type: "wheel-prize", prize: "goblet" });
  assert.equal(gw.karma, karma[0] + 50);
  h.fromPlayer("p1", { type: "wheel-prize", prize: "skull" });
  assert.equal(gw.deathSaveHarder, 1);
  assert.equal(h.playerView(gw).deathSaveHarder, 1);
  assert.ok(h.inbox.some((e) => e.kind === "hallucination" && /goblet/.test(e.text)));
  assert.equal(deathSavesAhead(gw)[0].difficulty, 11);
});

test("the skull's harder death saves stay in a character file", async () => {
  const { characterFile, readCharacterFile } = await import("../public/js/engine/charfile.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const c = createCharacter({ name: "Gw", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  applyWheelPrize(c, "skull");
  const file = characterFile(c), back = readCharacterFile(typeof file === "string" ? file : JSON.stringify(file));
  assert.equal((back.character || back).deathSaveHarder, 1);
});
