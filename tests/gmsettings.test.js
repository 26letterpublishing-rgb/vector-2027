import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SETTINGS_ORDER, settingsOrder, foldable, closedSections, setSectionClosed } from "../public/js/ui/gmsettings.js";

test("closed sections go to the bottom, both halves keep the usual order", () => {
  assert.deepEqual(settingsOrder([]), SETTINGS_ORDER);
  assert.deepEqual(settingsOrder(["stream", "campaign"]), [...SETTINGS_ORDER.filter((x) => x !== "stream" && x !== "campaign"), "campaign", "stream"]);
});
test("which are closed is remembered, junk is ignored", () => {
  const box = {};
  globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  assert.deepEqual(closedSections(), []);
  setSectionClosed("lore", true); setSectionClosed("ends", true); setSectionClosed("lore", false);
  assert.deepEqual(closedSections(), ["ends"]);
  box["vector.gmSettingsClosed"] = '["nope","ends"]'; assert.deepEqual(closedSections(), ["ends"]);
  box["vector.gmSettingsClosed"] = "{"; assert.deepEqual(closedSections(), []);
  delete globalThis.localStorage;
});
test("a section folds, keeping its count and body", () => {
  const out = foldable("x", `<section class="tool-card"><h2>Title <span class="count">3</span></h2>\n<p>a</p><section>b</section>\n</section>`, true);
  assert.match(out, /set-card closed/); assert.match(out, /aria-expanded="false"/); assert.match(out, /<\/span>Title<\/button><span class="count">3<\/span><\/h2>/); assert.match(out, /<section>b<\/section>/);
  assert.equal(foldable("x", "", false), "");
});
test("every section in the order exists in Settings", () => {
  const s = readFileSync(new URL("../public/js/gmtools.js", import.meta.url), "utf8");
  for (const id of SETTINGS_ORDER) assert.match(s, new RegExp(`parts\\.${id} = `));
  assert.equal((s.match(/parts\.\w+ = /g) || []).length, SETTINGS_ORDER.length);
});
