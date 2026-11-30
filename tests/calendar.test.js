// Cart Mart banners, the in-game date, birthdays (Jason, 2026-11-30).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { CART_MART_BANNERS, pickBanner, gibberish } = await import("../public/js/ui/cartmartbanners.js");
const { newClock, gameDate, formatGameDate, isBirthday, cleanStartDate, DEFAULT_START_DATE } = await import("../public/js/engine/playclock.js");
const { cleanBirthday, randomBirthday, createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { placeOrder, discountedTotal, BIRTHDAY_DISCOUNT } = await import("../public/js/engine/shop.js");
const { campaignFile, readCampaignFile } = await import("../public/js/engine/campaignfile.js");

test("a different banner each time, never the same twice in a row", () => {
  assert.ok(CART_MART_BANNERS.length >= 30);
  let last = -1;
  for (let i = 0; i < 200; i++) { const b = pickBanner(); assert.notEqual(b.index, last); assert.ok(b.title && b.text); last = b.index; }
  assert.ok(gibberish().length > 10);
});

test("the in-game date starts on Jan 1, 2082 and moves with the play clock", () => {
  assert.equal(newClock().startDate, "2082-01-01");
  assert.equal(formatGameDate(gameDate(DEFAULT_START_DATE, 0)), "Thu, Jan 1, 2082");
  assert.equal(formatGameDate(gameDate("2082-01-01", 36 * 3600000)), "Fri, Jan 2, 2082");
  assert.equal(cleanStartDate("2082-02-30"), DEFAULT_START_DATE, "not a real date");
  assert.equal(cleanStartDate("2090-06-15"), "2090-06-15");
  const file = readCampaignFile(JSON.stringify(campaignFile({ clock: { ...newClock(), startDate: "2090-06-15" } })));
  assert.equal(file.campaign.clock.startDate, "2090-06-15", "kept in campaign files");
});

test("birthdays: chosen at creation, checked against the in-game date (Feb 29 on Feb 28)", () => {
  assert.deepEqual(cleanBirthday({ month: 2, day: 29 }), { month: 2, day: 29 });
  assert.equal(cleanBirthday({ month: 4, day: 31 }), null);
  for (let i = 0; i < 50; i++) assert.ok(cleanBirthday(randomBirthday()));
  const c = createCharacter({ name: "B", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"], birthday: { month: 1, day: 2 } });
  assert.deepEqual(c.birthday, { month: 1, day: 2 });
  assert.equal(isBirthday(c.birthday, gameDate("2082-01-01", 0)), false);
  assert.equal(isBirthday(c.birthday, gameDate("2082-01-01", 24 * 3600000)), true);
  assert.equal(isBirthday({ month: 2, day: 29 }, gameDate("2083-02-28", 0)), true, "not a leap year");
  assert.equal(isBirthday({ month: 2, day: 29 }, gameDate("2084-02-28", 0)), false, "2084 has a Feb 29");
});

test("the birthday discount: 10% off, rounded up", () => {
  assert.equal(BIRTHDAY_DISCOUNT, 0.1);
  assert.equal(discountedTotal(105, 0.1), 94);
  assert.equal(discountedTotal(8, 0.1), 7, "even a cheap item gets something off");
  const c = { karma: 1000, items: [] };
  const r = placeOrder(c, [{ id: "ammo-pst", qty: 20 }], 0, undefined, { discount: BIRTHDAY_DISCOUNT });
  assert.equal(r.ok, true);
  assert.equal(c.karma, 1000 - 90, "100 Karma of ammo for 90");
});

test("Newbie Room character: 4 Skills that reveal as little as possible and unlock nothing", async () => {
  const { newbieSkills, startingRatings } = await import("../public/js/engine/creation.js");
  for (let i = 0; i < 20; i++) {
    const skills = newbieSkills();
    assert.equal(new Set(skills).size, 4);
    assert.ok(!skills.includes("Brawn"));
    const { ratings } = startingRatings(skills);
    assert.equal(Object.values(ratings).filter(Boolean).length, 1, "one Attribute");
    assert.ok(!(ratings.INT >= 2) && !(ratings.WIL >= 2));
  }
});
