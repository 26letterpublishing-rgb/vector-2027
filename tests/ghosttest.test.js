// "Test all Hallucinations" in the Newbie Room (Jason, 2026-12-28).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeTestCharacter } from "../public/js/engine/testcharacter.js";
import { newbieSkills, PLAYABLE_RACES } from "../public/js/engine/creation.js";
import { hasStatsView } from "../public/js/engine/statsview.js";
import { attributeRating } from "../public/js/engine/rules.js";
import { lottery } from "../public/js/engine/abilities.js";
import { KINDS, hasGhostEyes } from "../public/js/engine/hallucinations.js";
import { HINTS, nextHint, activeHint } from "../public/js/ui/ghosttest.js";

const src = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
const ids = Object.fromEntries([...src.slice(src.indexOf("const IDS = {")).matchAll(/(\d+): \["([a-z0-9-]+)"/g)].map((m) => [m[2], Number(m[1])]));
const fightOf = Object.fromEntries([...src.matchAll(/\{ n: (\d+), name: .*?fight: "(in|out|any)"/g)].map((m) => [Number(m[1]), m[2]]));

test("the test character has what every hallucination needs", () => {
  for (const race of PLAYABLE_RACES) {
    const c = makeTestCharacter({ id: "t", name: "Sam (Test)", race, skills: newbieSkills() });
    assert.ok(hasGhostEyes(c) && hasStatsView(c) && c.ghostTest, race);
    assert.ok(attributeRating(c, "NUL") >= 10);
    assert.ok(!c.skullBitten && !c.lensHeadSeen && c.reverenceUnlocked && c.reverence > 0 && c.reverence < 10);
    assert.ok(c.netTasks.length > 0 && lottery(c).length > 0);
    assert.ok(Object.values(c.attributes).every((a) => a.visible));
  }
});

test("every hallucination that waits for something has a hint", () => {
  assert.equal(Object.keys(ids).length, 96);
  const waits = [...KINDS.change, ...KINDS.triggered];
  for (const [id, n] of Object.entries(ids)) {
    const byItself = ["skull-flyby", "jelly"].includes(id) || (!waits.includes(n) && fightOf[n] !== "in");
    if (!byItself) assert.ok(HINTS[id], id);
  }
  for (const id of Object.keys(HINTS)) assert.ok(ids[id], id);
});

test("a hint says the next step from anywhere", () => {
  const places = [];
  for (const fight of [false, true]) for (const practice of [false, true]) for (const sheet of ["", "attributes", "network", "vitals"]) for (const stats of [false, true]) for (const shop of [false, true]) places.push({ fight, practice, sheet, stats, shop });
  for (const id of Object.keys(ids)) for (const at of places) assert.ok(nextHint([id], at).text, id);
  const at = { fight: false, practice: false, sheet: "", stats: true };
  assert.match(nextHint(["mimic"], at).text, /stats/);
  assert.match(nextHint(["mimic"], { ...at, stats: false }).text, /Turn Puck/);
  assert.match(nextHint(["mimic", "blue-screen"], { ...at, fight: true }).text, /turn/); // in a fight, its own first
  assert.match(nextHint(["blue-screen"], at).text, /GM's tab/);
  assert.equal(nextHint([], at), null);
  assert.equal(activeHint("acid-trip", false), null);
  assert.match(activeHint("whispers", true).text, /whispers/);
});
