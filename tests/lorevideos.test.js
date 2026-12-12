import test from "node:test";
import assert from "node:assert/strict";
import { LORE_VIDEOS, sessionsOver, unlockedVideos, inboxVideos, loreKey, videoToPlay, videoLength } from "../public/js/engine/lorevideos.js";

test("a session is over when the GM ends it, or when the next one begins", () => {
  assert.equal(sessionsOver(null), 0);
  assert.equal(sessionsOver({ session: 1 }), 0);
  assert.equal(sessionsOver({ session: 1, ended: 1 }), 1);
  assert.equal(sessionsOver({ session: 2 }), 1);
});
test("nothing before session 1 is over; episode 1 after it, played by itself once", () => {
  assert.deepEqual(unlockedVideos(0), []);
  assert.equal(videoToPlay(0), null);
  assert.equal(videoToPlay(1).n, 1);
  assert.equal(videoToPlay(1, [1]), null);
  assert.equal(LORE_VIDEOS[0].title, "First Contact");
});
test("with several unlocked, only the newest plays and all are listed in order", () => {
  const list = [{ n: 2, yt: "b", after: 2 }, { n: 1, yt: "a", after: 1 }, { n: 3, yt: "", after: 3 }];
  assert.deepEqual(unlockedVideos(3, list).map((v) => v.n), [1, 2]);
  assert.equal(videoToPlay(3, [1], list).n, 2);
  assert.deepEqual(inboxVideos(2, [], list), []); // it plays first, then the inbox has it
  assert.deepEqual(inboxVideos(3, [2], list).map((v) => v.n), [1, 2]);
  assert.equal(videoLength(144), "2:24");
});

test("players are told how many sessions are over, and a campaign file keeps it", async () => {
  const { clockView, newClock, beginSession } = await import("../public/js/engine/playclock.js");
  const k = newClock(); beginSession(k);
  assert.equal(clockView(k).over, 0);
  k.ended = 1;
  assert.equal(clockView(k).over, 1);
  const { readCampaignFile } = await import("../public/js/engine/campaignfile.js");
  const r = readCampaignFile(JSON.stringify({ format: "vector-campaign", version: 1, party: {}, clock: { session: 1, ended: 1 } }));
  assert.equal(r.ok, true);
  assert.equal(r.campaign.clock.ended, 1);
  assert.equal(loreKey(null), "");
  assert.notEqual(loreKey({ id: "pc-1", created: "2026-12-12T10:00:00.000Z" }), loreKey({ id: "pc-1", created: "2026-12-13T10:00:00.000Z" }));
});
