// The graveyard's records (engine/graves.js; Jason, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.addEventListener ||= () => {};
globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const every = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { const t = every(f, ms); t.unref?.(); return t; };
const { addGrave, bornOn, cleanGraves, graveOf, markDeath, stoneLines, GRAVES_MAX } = await import("../public/js/engine/graves.js");
const { campaignFile, readCampaignFile } = await import("../public/js/engine/campaignfile.js");
const { createCharacter } = await import("../public/js/engine/creation.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");

const jane = { name: "Jane Doe", created: "a", profile: { age: "31" }, birthday: { month: 3, day: 14 } };

test("born: the age at the start of the campaign, whether or not this year's birthday has passed", () => {
  assert.equal(bornOn(jane, "2081-01-01"), "2049-03-14"); // turns 32 in March
  assert.equal(bornOn(jane, "2081-03-14"), "2050-03-14"); // 31 today
  assert.equal(bornOn(jane, "2081-06-01"), "2050-03-14");
  assert.equal(bornOn({ ...jane, birthday: null }, "2081-01-01"), null);
  assert.equal(bornOn({ ...jane, profile: { age: "old" } }, "2081-01-01"), null);
});
test("the stone: both dates, or only the death without a birthday", () => {
  assert.deepEqual(stoneLines(graveOf({ ...jane, diedOn: "2081-01-01" }, "2081-01-01")), ["Mar 14, 2049 –", "Jan 1, 2081"]);
  assert.deepEqual(stoneLines(graveOf({ name: "X", diedOn: "2081-01-01" }, "2081-01-01")), ["Died", "Jan 1, 2081"]);
});
test("one stone per dead character, the latest kept, damaged records dropped", () => {
  const list = addGrave([{ name: "Jane Doe", created: "a", died: "2081-01-01" }], { name: "Jane Doe", created: "a", died: "2081-01-02" });
  assert.equal(list.length, 1); assert.equal(list[0].died, "2081-01-02");
  assert.equal(addGrave(list, { name: "Jane Doe", created: "b", died: "2081-02-02" }).length, 2, "same name, another person");
  assert.deepEqual(cleanGraves([null, 4, { name: " " }, { name: "A", born: "nope" }]), [{ name: "A", born: null, died: null, created: null }]);
  assert.equal(cleanGraves(Array.from({ length: 60 }, (_, i) => ({ name: `N${i}` }))).length, GRAVES_MAX);
});
test("the date of death is written once, and goes when Reset Combat undoes the death", () => {
  const c = { deceased: true }, clock = { startDate: "2081-01-01" };
  markDeath(c, clock); assert.equal(c.diedOn, "2081-01-01");
  c.diedOn = "2081-05-05"; markDeath(c, clock); assert.equal(c.diedOn, "2081-05-05");
  c.deceased = false; markDeath(c, clock); assert.equal(c.diedOn, undefined);
});
test("graves go in the campaign file; leaving a dead character behind buries them", () => {
  const c = createCharacter({ id: "g", name: "Jane Doe", race: "Human", className: "Signal Hunter", skills: ["Athletics", "Brawn", "Resilience", "Firearms"] });
  c.playerId = "p1"; c.deceased = true; c.diedOn = "2081-02-03";
  const back = readCampaignFile(JSON.stringify(campaignFile({ room: "ABCD", characters: { p1: c }, graves: [{ name: "Old", died: "2080-01-01" }] })));
  assert.equal(back.campaign.graves[0].name, "Old");
  assert.equal(Object.values(back.campaign.party)[0].diedOn, "2081-02-03");
  const h = new LobbyHost({}); h.code = "GRAV"; h.characters = { p1: c };
  h.deleteCharacter("p1");
  assert.equal(h.graves.length, 1); assert.equal(h.graves[0].died, "2081-02-03");
});
