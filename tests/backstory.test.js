import test from "node:test";
import assert from "node:assert/strict";
import { writeBackstory, answersError, cleanAnswers, followUps, KIDS, lostWhyFor, JOB_END, ROUGH, RAISED_BY, birthYear, classLine, suggestedSkills, nameChoices, AI_NAMES, RECRUITER_NAMES, SKILL_JOBS } from "../public/js/engine/backstory.js";
import { cleanSetup, setupError, applyStart, startingGearItems, classicSetup, newSetup } from "../public/js/engine/roomsetup.js";
import { campaignFile, readCampaignFile } from "../public/js/engine/campaignfile.js";
import { ALL_SKILLS } from "../public/js/engine/config.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { tierOf } from "../public/js/engine/weaponlottery.js";

const setup = { ...newSetup(), meetup: "debt", org: "Jail Break", recruiter: "Vash Okoro", location: "Pier 9", date: "2081-01-01", time: "20:00", locked: true };
const base = { sex: "Female", age: 28, birthday: { month: 3, day: 4 }, mother: true, father: false, name: "Mara Quill", kid: "quiet", skill1: "Stealth", friends: "one", lostAge: 14, lostWhy: "debt", skill2: "Vehicles", nickname: "Ghost", jobEnd: "fired", jobWhy: "partner", rough: "car", skill3: "Computers", skill4: "Gambling", f1: "declined", leased: "chemical", seed: 4242 };

// Answers every follow-up for a start and kind of kid with its first choice.
function answered(meetup, kid) {
  const a = { ...base, kid, f1: null, f2: null, leased: null };
  for (const q of followUps(meetup, kid)) a[q.key] = q.type === "text" ? "Jun Park" : q.options[0].id;
  return a;
}

test("every start × kind of kid writes a full story with no gaps", () => {
  for (const meetup of ["debt", "blackmarket", "agency", "corporate", "kizmet"]) {
    for (const { id: kid } of KIDS) {
      const s = { ...setup, meetup };
      const a = answered(meetup, kid);
      assert.equal(answersError(cleanAnswers(a), s), null, `${meetup}/${kid}`);
      const text = writeBackstory(a, s);
      assert.doesNotMatch(text, /undefined|null|NaN|\[object/, `${meetup}/${kid}`);
      assert.match(text, /Pier 9 on January 1, 2081 at 8 PM/, `${meetup}/${kid}`);
      assert.match(text, /Vash Okoro/, `${meetup}/${kid}`);
    }
  }
});

test("every family, losing-touch, job and rough-years answer reads cleanly", () => {
  for (const r of RAISED_BY) assert.doesNotMatch(writeBackstory({ ...base, mother: false, father: false, raisedBy: r.id }, setup), /undefined|null/);
  for (const why of lostWhyFor(30)) for (const fam of [[true, true], [true, false], [false, true]]) {
    const t = writeBackstory({ ...base, mother: fam[0], father: fam[1], lostAge: 20, lostWhy: why.id }, setup);
    assert.doesNotMatch(t, /undefined|null/);
  }
  for (const end of ["fired", "quit"]) for (const why of JOB_END[end]) assert.doesNotMatch(writeBackstory({ ...base, jobEnd: end, jobWhy: why.id }, setup), /undefined|null/);
  for (const r of ROUGH) assert.doesNotMatch(writeBackstory({ ...base, rough: r.id }, setup), /undefined|null/);
  assert.match(writeBackstory({ ...base, lostAge: null }, setup), /You still talk to your mother/);
});

test("the story's details: birth year, parents, losing touch placed by age", () => {
  assert.equal(birthYear("2081-01-01", 28, { month: 3, day: 4 }), 2052); // birthday still to come
  assert.equal(birthYear("2081-06-01", 28, { month: 3, day: 4 }), 2053);
  const t = writeBackstory(base, setup);
  assert.match(t, /^You were born on March 4, 2052\. You were a spring baby, [^.]+\. Your mother named you Mara Quill\./);
  // Jason, 2026-12-04: the Race line, the hobby and the new kid types
  assert.match(writeBackstory({ ...base, age: 21 }, setup, "Grey"), /As a Grey|Being a Grey/);
  assert.match(t, /That's how you got good at /);
  for (const kid of ["troublemaker", "bookworm", "caretaker", "curious"]) for (const m of ["debt", "blackmarket", "agency", "corporate", "kizmet"])
    assert.doesNotMatch(writeBackstory({ ...base, kid }, { ...setup, meetup: m }, "Human"), /undefined|null/);
  assert.match(t, /When you were 14, your mother was sentenced to Debt Prison/);
  // Lost touch at 22: after the first job.
  const late = writeBackstory({ ...base, lostAge: 22, lostWhy: "moved" }, setup).split("\n\n");
  assert.match(late[1], /At 22 you moved out/);
  assert.equal(classLine("Mara Quill", "Statistics Junkie"), "Mara Quill then became a professional Statistics Junkie.");
});

test("answers are checked: four different Skills, ages, reasons that fit the age", () => {
  assert.equal(answersError(cleanAnswers(base), setup), null);
  assert.match(answersError(cleanAnswers({ ...base, skill4: "Stealth" }), setup), /only be chosen once/);
  assert.ok(answersError(cleanAnswers({ ...base, age: 12 }), setup));
  assert.ok(answersError(cleanAnswers({ ...base, lostAge: 5, lostWhy: "ran" }), setup)); // can't run away at 5
  assert.ok(answersError(cleanAnswers({ ...base, lostAge: 40 }), setup)); // older than you are
  assert.ok(answersError(cleanAnswers({ ...base, f1: null }), setup)); // the follow-up
  assert.equal(cleanAnswers({ ...base, name: "<b>Bob</b>" }).name, "bBob/b");
});

test("Skill suggestions leave out Skills already picked; every Skill has a job", () => {
  assert.deepEqual(suggestedSkills(1, { kid: "quiet" }), ["Awareness", "Stealth", "Computers", "Investigate"]);
  assert.ok(!suggestedSkills(1, { kid: "quiet", skill2: "Stealth" }).includes("Stealth"));
  for (const s of ALL_SKILLS) assert.ok(SKILL_JOBS[s], s);
  assert.equal(nameChoices("kizmet").length, 6);
  assert.ok(nameChoices("kizmet").every((n) => AI_NAMES.includes(n)));
  assert.ok(nameChoices("debt").every((n) => RECRUITER_NAMES.includes(n)));
  assert.equal(RECRUITER_NAMES.length, 30);
  assert.equal(AI_NAMES.length, 15);
});

test("the GM's setup: cleaned, checked, Tier 1 gear only", () => {
  assert.equal(setupError(cleanSetup({ ...setup })), null);
  assert.match(setupError(cleanSetup({ ...setup, meetup: null })), /how the party meets/);
  assert.match(setupError(cleanSetup({ ...setup, races: [] })), /Race/);
  assert.equal(setupError(cleanSetup({ ...setup, backstory: "unused", meetup: null, recruiter: "", location: "" })), null);
  assert.deepEqual(cleanSetup({ races: ["Xithx", "Human"] }).races, ["Human"]); // Xithx stay NPCs
  assert.equal(cleanSetup({}).date, "2081-01-01");
  assert.ok(startingGearItems().every((i) => tierOf(i.price) === 1 && !i.mech));
  const pricey = ["kevlar-vest", "bicycle-helmet"].filter((id) => !startingGearItems().some((i) => i.id === id));
  assert.deepEqual(cleanSetup({ gear: ["hoodie", "nope", ...pricey] }).gear, ["hoodie"]);
  assert.equal(cleanSetup({ reverence: 50 }).reverence, 10);
  assert.equal(classicSetup().backstory, "unused");
});

test("a new character gets the starting Karma, XP, Reverence and gear", () => {
  const c = createCharacter({ name: "Test", race: "Human", className: "Ghostwalker", skills: ["Stealth", "Vehicles", "Computers", "Gambling"] });
  applyStart(c, cleanSetup({ ...setup, karma: 50, xp: 3, reverence: 2, gear: ["hoodie", "knee-pads", "ev-flashlight"] }));
  assert.equal(c.karma, 50);
  assert.equal(c.xp, 23, "the GM's 3 on top of a Human's 20");
  assert.equal(c.reverence, 2);
  assert.ok(c.reverenceUnlocked);
  assert.deepEqual(c.items.map((i) => i.name), ["Hoodie", "Knee Pads"]); // no flavor items
  assert.ok(!c.orders);
});

test("campaign files keep the setup and characters keep their backstory", () => {
  const c = createCharacter({ name: "Test", race: "Human", className: "Ghostwalker", skills: ["Stealth", "Vehicles", "Computers", "Gambling"] });
  c.backstory = "Line one.\n\nLine two.";
  const file = campaignFile({ room: "ABCD", characters: { p1: { ...c, playerId: "p1" } }, setup });
  const back = readCampaignFile(JSON.stringify(file));
  assert.ok(back.ok);
  assert.equal(back.campaign.setup.recruiter, "Vash Okoro");
  assert.equal(back.campaign.party.p1.backstory, "Line one.\n\nLine two.");
  assert.equal(readCampaignFile(JSON.stringify({ ...file, setup: undefined })).campaign.setup, null);
});

test("lore notes: every term the answers use is explained, and Vector Score is spelled out", async () => {
  const { LORE, JOB_END: J } = await import("../public/js/engine/backstory.js");
  const all = [];
  for (const m of ["debt", "blackmarket", "agency", "corporate", "kizmet"]) for (const k of ["adventuresome", "oddball", "popular", "quiet"]) for (const q of followUps(m, k)) { if (q.lore) all.push(q.lore); for (const o of q.options || []) { assert.doesNotMatch(o.label, /(?<!Vector )Score/); if (o.lore) all.push(o.lore); } }
  all.push(J.fired[0].lore, ...lostWhyFor(30).filter((w) => w.lore).map((w) => w.lore));
  for (const id of all) assert.ok(LORE[id], id);
  assert.ok(all.includes("network") && all.includes("vectorScore") && all.includes("debtPrison"));
  assert.doesNotMatch(LORE.vectorScore, /65/);
});

test("starting gear only lists items with a game use", () => {
  for (const i of startingGearItems()) assert.ok(i.armor?.length || i.weapon || i.grenade || i.knuckles || i.attachment || i.ammo, i.name);
  assert.ok(!startingGearItems().some((i) => i.category === "Books"));
});

test("the GM names the organization behind the start, and every story uses it", () => {
  assert.match(setupError(cleanSetup({ ...setup, org: "" })), /jailbreak/);
  const orgs = { debt: "Jail Break", blackmarket: "Underground Hackers", agency: "Vector Finders", corporate: "Cart Mart", kizmet: "Algorithm #49998" };
  for (const [meetup, org] of Object.entries(orgs)) for (const { id: kid } of KIDS) {
    const text = writeBackstory(answered(meetup, kid), { ...setup, meetup, org });
    assert.ok(text.includes(org), `${meetup}/${kid}`);
  }
});

test("'How you got here' explains the situation before asking about it", async () => {
  const { howIntro } = await import("../public/js/engine/backstory.js");
  for (const meetup of ["debt", "blackmarket", "agency", "corporate", "kizmet"]) for (const { id } of KIDS) {
    const t = howIntro({ meetup, org: "Cart Mart", recruiter: "Vash" }, id);
    assert.ok(t.length > 20 && !/undefined/.test(t), `${meetup}/${id}`);
  }
  assert.equal(followUps("corporate", "quiet", "Cart Mart")[0].label, "Why did you say yes to Cart Mart's new Vector division?");
});

test("every start opens its first question with no answers yet (no crash)", async () => {
  const { storyPageHTML } = await import("../public/js/ui/backstoryui.js");
  for (const meetup of ["debt", "blackmarket", "agency", "corporate", "kizmet"]) {
    const s = { ...setup, meetup };
    assert.match(storyPageHTML({ storyPage: 0, answers: { seed: 1, lostAge: null } }, s), /How old are you?/, meetup); // Sex is asked first in creation now (2026-12-08)
    assert.doesNotThrow(() => writeBackstory({ seed: 1 }, s), meetup);
  }
});

test("playtest 2026-12-04: aliens live longer; over 200 the months are Earth months", async () => {
  const { ageMax, answersError: check, cleanAnswers: clean } = await import("../public/js/engine/backstory.js");
  assert.equal(ageMax("Human"), 70);
  assert.equal(ageMax("Nordic Flaxen"), 700);
  assert.equal(ageMax("Grey"), 250);
  assert.equal(ageMax("Draco Prime"), 1000);
  assert.match(check(clean({ ...base, age: 300 }), setup, "Human"), /18 to 70/);
  assert.equal(check(clean({ ...base, age: 300 }), setup, "Draco Prime"), null);
  assert.match(check(clean({ ...base, age: 300 }), setup, "Grey"), /18 to 250/);
  assert.match(writeBackstory({ ...base, age: 300 }, setup, "Draco Prime"), /^You were born on Earth March 4, 1780\./);
  assert.match(writeBackstory({ ...base, age: 150 }, setup, "Draco Prime"), /^You were born on March 4, 1930\./);
  assert.doesNotMatch(writeBackstory({ ...base, age: 699 }, setup, "Nordic Flaxen"), /undefined|null|NaN/);
});

test("playtest 2026-12-04: 'Question X of Y', and no British spellings in stories", async () => {
  const { questionTotal, storyQuestions } = await import("../public/js/ui/backstoryui.js");
  const w = { answers: answered("debt", "quiet"), race: "Human" };
  const list = storyQuestions(w, setup);
  const { total, exact } = questionTotal(w, setup, list);
  assert.equal(exact, true);
  assert.equal(total, list.filter((x) => x.chapter !== "preview").length);
  const fresh = questionTotal({ answers: { seed: 1, lostAge: null }, race: "Human" }, setup);
  assert.equal(fresh.exact, false);
  assert.ok(fresh.total >= total - 2 && fresh.total <= total + 2, `${fresh.total} vs ${total}`);
  for (const m of ["debt", "blackmarket", "agency", "corporate", "kizmet"]) for (const { id: kid } of KIDS) {
    assert.doesNotMatch(writeBackstory(answered(m, kid), { ...setup, meetup: m }), /labour|neighbour|maths\b/i);
  }
});

test("A Thief's first job: no coworkers, no firing (Jason, 2026-12-15)", async () => {
  const { jobQuestions, jobEndOptions, THIEF_END } = await import("../public/js/engine/backstory.js");
  const a = { skill2: "Thievery" };
  assert.match(jobQuestions(a).nickname, /street/);
  assert.equal(jobQuestions(a).fired, "Got caught");
  assert.equal(jobEndOptions(a), THIEF_END);
  assert.equal(jobEndOptions({ skill2: "Brawn" }), JOB_END);
  assert.ok(THIEF_END.fired.some((o) => o.label === "The police knew you by name"));
});

test("A getaway driver's first job reads like the Thief's (Jason, 2026-12-15)", async () => {
  const { jobQuestions, jobEndOptions, DRIVER_END, leadIn, cleanAnswers, writeBackstory } = await import("../public/js/engine/backstory.js");
  const a = { skill2: "Vehicles" };
  assert.equal(jobQuestions(a).fired, "Got caught");
  assert.equal(jobEndOptions(a), DRIVER_END);
  assert.ok(DRIVER_END.fired.some((o) => o.label === "A traffic camera caught your plates"));
  const full = cleanAnswers({ ...base, skill2: "Vehicles", jobEnd: "quit", jobWhy: "hurt" });
  assert.match(String(writeBackstory(full, { meetup: "debt" })), /you started driving getaway cars[^]*you crashed on a job/);
  assert.equal(leadIn("rough", full), "The crash healed slower than the bills piled up.");
});
