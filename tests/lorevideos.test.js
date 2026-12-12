import test from "node:test";
import assert from "node:assert/strict";
import { cleanLore, releaseLore, loreQueue, inboxVideos, sessionsOver, videoLength, LORE_VIDEOS } from "../public/js/engine/lorevideos.js";
import { campaignFile, readCampaignFile } from "../public/js/engine/campaignfile.js";

const list = [1, 2, 3, 4, 5, 6].map((n) => ({ n, yt: "x" + n, title: "E" + n, seconds: 60 }));
const ns = (l) => l.map((v) => v.n);

test("a session is over when the GM ends it, or when the next one begins", () => {
  assert.equal(sessionsOver(null), 0);
  assert.equal(sessionsOver({ session: 1 }), 0);
  assert.equal(sessionsOver({ session: 1, ended: 1 }), 1);
  assert.equal(sessionsOver({ session: 2 }), 1);
});
test("on and each session by default: nothing before session 1 is over, then one per session", () => {
  const l = cleanLore(null, { session: 1 });
  assert.equal(l.on, true);
  assert.equal(l.every, "session");
  assert.deepEqual(loreQueue(l, 0, list), []);
  releaseLore(l, "milestone", { milestones: 4 }); // the other trigger does nothing
  assert.equal(l.due, 0);
  releaseLore(l, "end", { clock: { session: 1, ended: 1 } });
  assert.equal(l.cue, 0); // End Session: it waits for them to join
  assert.deepEqual(ns(loreQueue(l, 0, list)), [1]);
  assert.deepEqual(loreQueue(l, 1, list), []); // plays once
  releaseLore(l, "begin", { clock: { session: 2, ended: 1 } });
  assert.equal(l.cue, 1);
  assert.equal(l.due, 1);
});
test("switching plays nothing by itself; the next Milestone catches players up, in order", () => {
  const l = cleanLore({ on: true, every: "session", due: 2 });
  l.every = "milestone";
  assert.deepEqual(loreQueue(l, 2, list), []);
  releaseLore(l, "begin", { clock: { session: 9 } });
  assert.equal(l.due, 2);
  releaseLore(l, "milestone", { milestones: 6 });
  assert.deepEqual(ns(loreQueue(l, 2, list)), [3, 4, 5, 6]);
  l.every = "session"; // back again: nothing is taken away or replayed
  releaseLore(l, "end", { clock: { session: 3, ended: 3 } });
  assert.equal(l.due, 6);
  assert.deepEqual(loreQueue(l, 6, list), []);
  assert.deepEqual(ns(inboxVideos(6, list)), [1, 2, 3, 4, 5, 6]);
});
test("off: nothing plays, the inbox keeps what they have; on again catches up", () => {
  const l = cleanLore({ on: false, every: "session", due: 1 });
  releaseLore(l, "end", { clock: { session: 3, ended: 3 } });
  assert.equal(l.due, 1);
  assert.deepEqual(loreQueue(l, 0, list), []);
  assert.deepEqual(ns(inboxVideos(1, list)), [1]);
  l.on = true;
  releaseLore(l, "end", { clock: { session: 4, ended: 4 } });
  assert.deepEqual(ns(loreQueue(l, 1, list)), [2, 3, 4]);
});
test("a campaign file keeps the setting and what each player has been shown", () => {
  const file = campaignFile({ clock: { session: 2, ended: 2, totalMs: 0, runningSince: null }, lore: { on: true, every: "milestone", due: 3, cue: 1, seen: { p1: 3, "bad id!": 2 } } });
  const { campaign } = readCampaignFile(JSON.stringify(file));
  assert.equal(campaign.clock.ended, 2);
  assert.equal(campaign.lore.every, "milestone");
  assert.deepEqual(campaign.lore.seen, { p1: 3 });
  delete file.lore; // an older file
  assert.equal(readCampaignFile(JSON.stringify(file)).campaign.lore.due, 2);
});
test("episode 1 is in", () => {
  assert.equal(LORE_VIDEOS[0].title, "First Contact");
  assert.equal(videoLength(144), "2:24");
});
