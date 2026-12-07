// Campaign files (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignFile, readCampaignFile, campaignFileName } from "../public/js/engine/campaignfile.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { characterFile, readCharacterFile } from "../public/js/engine/charfile.js";
import { deliverDue, wearItem } from "../public/js/engine/shop.js";

function pc(name, id) {
  const c = createCharacter({ name, race: "Human", className: "Overlay Tactician", skills: ["Firearms", "Dodge", "Melee", "Athletics"], sprite: "Commuter", color: "#14b8a6" });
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
