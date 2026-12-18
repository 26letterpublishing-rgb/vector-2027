// The campaign's highest damage (Jason, 2026-12-17).
import { test } from "node:test";
import assert from "node:assert/strict";
import { withHit, cleanTopDamage } from "../public/js/engine/topdamage.js";
import { campaignFile, readCampaignFile } from "../public/js/engine/campaignfile.js";

test("the highest damage keeps the biggest hit and who dealt it; a tie keeps the first", () => {
  let top = null;
  top = withHit(top, 12, "Ada");
  top = withHit(top, 40, "Thug");
  top = withHit(top, 9, "Ada");
  top = withHit(top, 40, "Ada");
  assert.deepEqual(top, { amount: 40, by: "Thug" });
  assert.deepEqual(withHit(top, 0, "Ada"), top, "no damage: no change");
  assert.deepEqual(withHit(top, 99, ""), top, "nobody to name: no change");
  assert.equal(cleanTopDamage({ amount: "x", by: "Ada" }), null);
});

test("the highest damage travels in campaign files; older files have none", () => {
  const file = campaignFile({ room: "ABCD", topDamage: { amount: 99999, by: "Derek Mercer" } });
  const back = readCampaignFile(JSON.stringify(file));
  assert.ok(back.ok);
  assert.deepEqual(back.campaign.topDamage, { amount: 99999, by: "Derek Mercer" });
  const old = { ...file }; delete old.topDamage;
  assert.equal(readCampaignFile(JSON.stringify(old)).campaign.topDamage, null);
});
