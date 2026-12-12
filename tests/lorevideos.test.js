import test from "node:test";
import assert from "node:assert/strict";
import { LORE_VIDEOS, sessionsOver, unlockedVideos, videoToPlay, videoLength } from "../public/js/engine/lorevideos.js";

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
  assert.equal(videoLength(144), "2:24");
});
