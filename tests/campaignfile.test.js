// Campaign files (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignFile, readCampaignFile, campaignFileName } from "../public/js/engine/campaignfile.js";
import { buildNpc } from "../public/js/engine/npcs.js";
import { npcWearChoices, NPC_BM_WEAPONS } from "../public/js/engine/npcgear.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { characterFile, readCharacterFile } from "../public/js/engine/charfile.js";
import { deliverDue, wearItem } from "../public/js/engine/shop.js";

function pc(name, id) {
  const c = createCharacter({ name, race: "Human", className: "Signal Hunter", skills: ["Firearms", "Dodge", "Melee", "Athletics"], sprite: "Commuter", color: "#14b8a6" });
  c.id = id;
  return c;
}

test("a campaign round-trips: party, room-only extras, clock (paused), Milestones, NPCs, settings", () => {
  const a = pc("Ada", "pc-a");
  a.pendingMilestones = [{ milestone: 3, options: ["sprint"] }];
  a.orders = [{ id: "o1", lines: [{ id: "m2911", name: "M2911", qty: 1 }], arriveAt: 9999 }];
  a.customStrikes = [{ name: "Jab", prep: -4, exec: -2, rec: -2 }];
  a.karma = 120;
  const now = new Date("2026-11-29T20:00:00Z");
  const clock = { totalMs: 60000, runningSince: now.getTime() - 30000, session: 3, heldByFight: false };
  const file = campaignFile({ room: "ABCD", characters: { "player-1": a }, clock, milestones: 4, npcs: [{ id: "thug", name: "Thug", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1 }], commandWindowBonus: 15 }, now);
  assert.equal(file.clock.totalMs, 90000, "saved paused at its reading");
  assert.equal(file.clock.runningSince, null);
  const read = readCampaignFile(JSON.stringify(file));
  assert.equal(read.ok, true);
  const c = read.campaign;
  const back = c.party["player-1"];
  assert.equal(back.name, "Ada");
  assert.equal(back.playerId, "player-1");
  assert.equal(back.karma, 120);
  assert.deepEqual(back.pendingMilestones, a.pendingMilestones, "waiting Milestone choices kept");
  assert.deepEqual(back.orders, a.orders, "orders on the way kept");
  assert.deepEqual(back.customStrikes, a.customStrikes);
  assert.equal(c.clock.session, 3);
  assert.equal(c.milestones, 4);
  assert.equal(c.npcs.length, 1);
  assert.equal(c.commandWindowBonus, 15);
  assert.match(campaignFileName("ABCD", now), /^vector-campaign-abcd-2026-11-29\.vector-campaign\.json$/);
});

test("a campaign file keeps everything the GM set on an NPC (2026-12-20: only the first six fields survived)", () => {
  const full = { id: "boss", name: "Boss", sprite: "Laborer", color: "#f43f5e", rating: 9, skill: 4, race: "Xithx", poise: 5, meleeMult: 2, firearmsMult: -1, threshold: 44, weapon: { from: "cm", id: "m2911" }, wear: { chest: "custom:99Tx6 5S", head: npcWearChoices("head")[0].id } };
  const bm = { id: "bm", name: "Dealer", sprite: "Laborer", color: "#f43f5e", rating: 3, skill: 1, weapon: { from: "bm", id: NPC_BM_WEAPONS[0].id } };
  const plain = { id: "thug", name: "Thug", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1 };
  const load = (npcs) => readCampaignFile(JSON.stringify(campaignFile({ room: "ABCD", npcs }))).campaign.npcs;
  assert.deepEqual(load([full, bm, plain]), [full, bm, plain]);
  // Blank (auto) boxes come back blank, unknown extras are dropped, and an NPC with a bad weapon is left out.
  assert.deepEqual(load([{ ...plain, threshold: null, weapon: null, wear: {}, junk: "x" }]), [plain]);
  assert.equal(load([{ ...plain, weapon: { from: "cm", id: "nope" } }]), null);
  // The same fighter comes out of the loaded template.
  const a = buildNpc(full, "n"), b = buildNpc(load([full])[0], "n");
  assert.deepEqual([b.race, b.npcPoise, b.npcMult, b.fixedThreshold, b.items.length], [a.race, a.npcPoise, a.npcMult, a.fixedThreshold, a.items.length]);
});

test("bad campaign files are refused politely", () => {
  assert.equal(readCampaignFile("not json").ok, false);
  assert.match(readCampaignFile(JSON.stringify({ format: "vector-character" })).error, /single character/);
  assert.match(readCampaignFile(JSON.stringify({ format: "vector-campaign", version: 99 })).error, /newer/);
  const junk = readCampaignFile(JSON.stringify({ format: "vector-campaign", version: 1, party: { p1: { name: "" }, "bad id!": {} }, npcs: [{ id: "x" }] }));
  assert.equal(junk.ok, true);
  assert.deepEqual(junk.campaign.party, {});
  assert.equal(junk.campaign.npcs, null, "no valid NPCs: keep the GM's own library");
});

test("character files keep a Mech (it used to be dropped)", () => {
  const c = pc("Mecha", "pc-m");
  c.orders = [{ id: "o1", lines: [{ id: "titan-mk1", name: "Titan Frame Mk I", qty: 1, color: "Orange" }], arriveAt: 0 }];
  deliverDue(c, 1, () => "mech-1");
  assert.equal(wearItem(c, "mech", "mech-1").ok, true);
  c.items[0].points[0].broken = true;
  const back = readCharacterFile(JSON.stringify(characterFile(c))).character;
  const mech = back.items.find((i) => i.mech);
  assert.equal(mech.mech, "titan-mk1");
  assert.equal(mech.color, "Orange");
  assert.equal(mech.points.length, 52);
  assert.equal(mech.points[0].broken, true);
  assert.equal(mech.rockets, 15);
  assert.equal(back.worn.mech, "mech-1");
});
