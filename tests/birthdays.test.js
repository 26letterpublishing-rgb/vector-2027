// Birthday notes (Jason, 2026-12-16): on a character's birthday (in-game date), while they're online, the other
// online PCs get one inbox note each.
import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };

test("other online PCs hear about a birthday once", async () => {
  const { LobbyHost, birthdayNote } = await import("../public/js/net/lobby.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = `B${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.clock = { totalMs: 0, runningSince: null, session: 1, heldByFight: false, startDate: "2082-03-05" };
  const mk = (name, birthday) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"], birthday });
  h.players = [{ id: "p1", online: true }, { id: "p2", online: true }, { id: "p3", online: false }, { id: "p4", online: true }];
  h.characters = { p1: mk("Rook", { month: 3, day: 5 }), p2: mk("Al", { month: 7, day: 1 }), p3: mk("Bo", { month: 1, day: 1 }), p4: mk("Cy", { month: 9, day: 9 }) };
  h.characters.p4.deceased = true;
  const notes = () => h.sent.filter((m) => m.type === "message").map((m) => [m.to, m.from, m.text]);
  h.noteBirthdays();
  assert.deepEqual(notes(), [["p2", "network", birthdayNote("Rook")]]); // not Rook, not offline Bo, not dead Cy
  h.noteBirthdays();
  assert.equal(notes().length, 1); // once
  h.players[2].online = true; // Bo comes online the same day
  h.noteBirthdays();
  assert.deepEqual(notes().map((n) => n[0]), ["p2", "p3"]);
  // The birthday character offline: nobody new hears.
  h.players[0].online = false; h.players.push({ id: "p5", online: true }); h.characters.p5 = mk("Di", null);
  h.noteBirthdays();
  assert.equal(notes().length, 2);
  // Not their birthday: nothing.
  h.players[0].online = true; h.clock.startDate = "2082-03-06";
  h.noteBirthdays();
  assert.equal(notes().length, 2);
  assert.equal(birthdayNote("Rook"), "Today is Rook's birthday.");
});
