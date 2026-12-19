import { test } from "node:test";
import assert from "node:assert/strict";
import { playerSlots, clampPlayers, GM_SLOT, PLATE_H, streamSettings, setStreamId, saveStreamPlayers, cleanStreamShow, setStreamShow } from "../public/js/engine/streamlayout.js";

test("1 to 6 players: the right number of 4:3 windows, on screen, clear of the fight screen and each other", () => {
  for (let n = 1; n <= 6; n++) {
    const s = playerSlots(n);
    assert.equal(s.length, n);
    for (const [x, y, w, h] of s) {
      assert.equal(w * 3, h * 4);
      assert.ok(x >= 1240 && x + w <= 1912 && y >= 12 && y + h + PLATE_H <= 1070, `${n}: ${[x, y, w, h]}`);
    }
    s.forEach((a, i) => s.slice(i + 1).forEach((b) => assert.ok(
      a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] + PLATE_H <= b[1] || b[1] + b[3] + PLATE_H <= a[1], `${n} overlap`)));
  }
});
test("1 and 2 players get larger windows; 6 is two columns of three", () => {
  const w = (n) => playerSlots(n)[0][2];
  assert.ok(w(1) > w(2) && w(2) > w(3) && w(3) > w(4));
  assert.equal(new Set(playerSlots(6).map((s) => s[0])).size, 2);
  assert.equal(new Set(playerSlots(6).map((s) => s[1])).size, 3);
  assert.ok(w(1) <= GM_SLOT[2]);
});
test("the player count stays 1 to 6", () => {
  assert.deepEqual([0, -3, "", null, 9, "2", 6].map(clampPlayers), [4, 4, 4, 4, 6, 2, 6]);
});
test("Camera or ID picture is remembered for each player", () => {
  const box = {};
  globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  try {
    const show = cleanStreamShow(null);
    assert.deepEqual(streamSettings(), { players: 4, ids: [], show });
    setStreamId("a", true); setStreamId("b", true); setStreamId("a", true); setStreamId("b", false); saveStreamPlayers(2);
    assert.deepEqual(streamSettings(), { players: 2, ids: ["a"], show });
    setStreamShow("cards", false); setStreamShow("self", true); setStreamShow("nonsense", true);
    assert.deepEqual(streamSettings().show, { ...show, cards: false, self: true });
  } finally { delete globalThis.localStorage; }
});
