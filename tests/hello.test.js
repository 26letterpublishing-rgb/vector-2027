// Hallucination #92, "hello, [player name]" (Jason, 2026-12-28).
import test from "node:test";
import assert from "node:assert/strict";
import { TALK, HELLO_ENDS, applyHello, endFor, endText } from "../public/js/engine/hello.js";

const ends = (list) => list.flatMap(([, , next]) => (Array.isArray(next) ? ends(next) : [next || null]));
const replies = (list) => list.flatMap(([, reply, next]) => [reply, ...(Array.isArray(next) ? replies(next) : [])]);

test("three rounds of three: 27 endings, 39 replies, none twice; 2 rewards and 4 punishments", () => {
  const all = ends(TALK), said = replies(TALK);
  assert.equal(all.length, 27);
  assert.equal(said.length, 39);
  assert.equal(new Set(said).size, 39);
  const count = (e) => all.filter((x) => x === e).length;
  assert.deepEqual(HELLO_ENDS.map(count), [1, 1, 2, 2]);
  assert.deepEqual(TALK.map((o) => o[0]), ["hello", "who is this?", "what do you want?"]);
});
test("what an ending does is real, never below 0, and Reverence isn't named before it's found", () => {
  const c = { karma: 5, reverence: 1, reverenceUnlocked: true, items: [] };
  applyHello(c, "karma"); assert.equal(c.karma, 25);
  applyHello(c, "lose-karma"); applyHello(c, "lose-karma"); applyHello(c, "lose-karma"); assert.equal(c.karma, 0);
  applyHello(c, "lose-reverence"); applyHello(c, "lose-reverence"); assert.equal(c.reverence, 0);
  applyHello(c, "heirloom");
  assert.equal(c.items.length, 1);
  assert.equal(c.items[0].weapon, "family-heirloom"); assert.ok(c.items[0].uid && c.items[0].mag > 0);
  assert.equal(applyHello(c, "nonsense"), null); assert.equal(applyHello(null, "karma"), null); assert.equal(applyHello(c, null), null);
  const fresh = { karma: 30, reverence: 0 };
  assert.equal(endFor(fresh, "lose-reverence"), "lose-karma");
  applyHello(fresh, "lose-reverence"); assert.equal(fresh.karma, 20);
  assert.equal(endText("karma"), "+20 Karma"); assert.equal(endText("heirloom"), "you got: Family Heirloom"); assert.equal(endText(null), "");
});
test("the GM's computer does it, only for someone who hallucinates, with one quiet Inbox line", async () => {
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const lines = [], h = { characters: { a: { name: "Tess", karma: 0, cybernetics: { "ghost-eye": 1 } }, b: { name: "Bo", karma: 0 } }, toInbox: (e) => lines.push(e), save() {}, broadcast() {}, onChange() {} };
  LobbyHost.prototype.fromPlayer.call(h, "a", { type: "hello-end", end: "karma" });
  LobbyHost.prototype.fromPlayer.call(h, "b", { type: "hello-end", end: "karma" });
  assert.equal(h.characters.a.karma, 20); assert.equal(h.characters.b.karma, 0);
  assert.deepEqual(lines.map((l) => [l.text, l.unread]), [["Tess talked to the black screen and got 20 Karma (now 20).", false]]);
});
