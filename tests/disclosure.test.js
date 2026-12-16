// Aliens alive before the 2058 leak get a paragraph about the hiding years (Jason, 2026-12-11).
import { test } from "node:test";
import assert from "node:assert/strict";
import { firstJobAge, writeBackstory, disclosureText, disclosureStage, numberWords, ageAtDisclosure } from "../public/js/engine/backstory.js";
import { newSetup } from "../public/js/engine/roomsetup.js";

const setup = { ...newSetup(), meetup: "debt", org: "Jail Break", recruiter: "Vash Okoro", location: "Pier 9", date: "2081-01-01", time: "20:00", locked: true };
const base = { sex: "Female", age: 28, birthday: { month: 3, day: 4 }, mother: true, father: false, name: "Mara Quill", kid: "quiet", skill1: "Stealth", friends: "one", lostAge: 14, lostWhy: "debt", skill2: "Mechanics", nickname: "Ghost", jobEnd: "fired", jobWhy: "blame", rough: "car", skill3: "Computers", skill4: "Gambling", f1: "declined", leased: "chemical", seed: 4242 };

test("the age bands: 1-20 young, 21-60 middle, 61+ elder", () => {
  assert.equal(disclosureStage(0), null);
  assert.equal(disclosureStage(1), "young");
  assert.equal(disclosureStage(20), "young");
  assert.equal(disclosureStage(21), "middle");
  assert.equal(disclosureStage(60), "middle");
  assert.equal(disclosureStage(61), "elder");
});

test("numbers read as words", () => {
  assert.equal(numberWords(12), "twelve");
  assert.equal(numberWords(35), "thirty-five");
  assert.equal(numberWords(677), "six hundred seventy-seven");
});

test("only aliens born before 2058, and only in games after it", () => {
  assert.equal(disclosureText("Human", 2000), "");
  assert.equal(ageAtDisclosure("Grey", 2058), null);
  assert.equal(disclosureText("Grey", 2030, 2050), "", "a game set before the leak");
  assert.match(disclosureText("Grey", 2046), /twelve when the file leaked/);
});

test("each race and age gets its own paragraph in the story, in place of the race line", () => {
  const ages = { young: 35, middle: 58, elder: 100 }; // in a 2081 game: 12, 35 and 77 at the leak
  for (const race of ["Nordic Flaxen", "Draco Prime", "Grey"]) {
    for (const [stage, age] of Object.entries(ages)) {
      const story = writeBackstory({ ...base, age }, setup, race);
      const p = story.split("\n\n")[1];
      assert.match(p, /2058/, `${race} ${stage}`);
      assert.doesNotMatch(story, /undefined|null/);
      assert.doesNotMatch(story, /stared at wherever you went|stood out everywhere you went|Nobody at school ever saw it/);
    }
  }
  assert.match(writeBackstory({ ...base, age: 35 }, setup, "Grey"), /floor of the Pacific/);
  assert.match(writeBackstory({ ...base, age: 100 }, setup, "Grey"), /government file/);
  assert.match(writeBackstory({ ...base, age: 58 }, setup, "Draco Prime"), /thanking you/);
  const young = writeBackstory({ ...base, age: 21 }, setup, "Grey"); // born after the leak: no paragraph
  assert.doesNotMatch(young, /file leaked/);
  assert.match(young, /stood out everywhere you went/);
});

test("very old aliens get their first real job 20 years before the game", () => {
  assert.equal(firstJobAge(28), 19);
  assert.equal(firstJobAge(70), 19);
  assert.equal(firstJobAge(400), 380);
  assert.match(writeBackstory({ ...base, age: 400 }, setup, "Draco Prime"), /At 380, after a long life of odd work under borrowed names, you got your first real job/);
  assert.match(writeBackstory(base, setup, "Draco Prime"), /At 19 you got your first real job/);
});
