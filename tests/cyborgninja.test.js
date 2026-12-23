// The Cyborg Ninja (Jason, 2026-12-06): 3 starting Cybernetics and 5 Class Abilities.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter, validateChoices } from "../public/js/engine/creation.js";
import { cyberCount, randomNinjaPicks, ninjaPickError } from "../public/js/engine/cybernetics.js";
import { lottery } from "../public/js/engine/abilities.js";
import { corePenalty, makeDuelFighter, computeDamage } from "../public/js/engine/rules.js";
import { wornArmor } from "../public/js/engine/shop.js";
import { armorTrack } from "../public/js/engine/armor.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { CONFIG } from "../public/js/engine/config.js";

const base = { name: "Kage", race: "Human", className: "Cyborg Ninja", skills: ["Melee", "Dodge", "Firearms", "Stealth"] };
const give = (c, ...ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id }))]; return c; };

test("a Cyborg Ninja must pick 3 Cybernetics (any but Ghost Eyes) and starts with them installed", () => {
  assert.match(validateChoices(base), /Choose 3 Cybernetics/);
  assert.match(validateChoices({ ...base, cybernetics: ["ghost-eye", "reflex-wiring", "pain-editor"] }), /can't be chosen/);
  assert.match(validateChoices({ ...base, cybernetics: ["cyber-arm-2", "reflex-wiring", "pain-editor"] }), /needs the first/);
  const c = createCharacter({ ...base, cybernetics: ["cyber-arm", "cyber-arm-2", "targeting-eye"] });
  assert.equal(cyberCount(c, "cyber-arm"), 2);
  assert.equal(cyberCount(c, "targeting-eye"), 1);
  assert.equal(cyberCount(c, "ghost-eye"), 0);
  // Other Classes don't pick any.
  assert.equal(validateChoices({ ...base, className: "Black Courier" }), null);
  for (let i = 0; i < 50; i += 1) assert.equal(ninjaPickError(randomNinjaPicks()), null);
});

test("Ninja Abilities join the lottery with their Cybernetic, at Jason's ball counts", () => {
  const c = createCharacter({ ...base, cybernetics: ["cyber-arm", "pain-editor", "reflex-wiring"] });
  const balls = Object.fromEntries(lottery(c).filter((e) => e.id.startsWith("cn:")).map((e) => [e.id, e.balls]));
  assert.equal(balls["cn:hidden-holsters"], 8);  // a Cybernetic Arm
  assert.equal(balls["cn:hurt-me-more"], 8);     // the Pain Editor
  assert.equal(balls["cn:heat-vision"], undefined); // no Targeting Eye
  assert.equal(balls["cn:blade-deflect"], 1);    // Melee 2
  assert.equal(balls["cn:natural-square-armor"], undefined); // no Threshold while Health is hidden
  c.attributes.HTH.visible = true;
  assert.ok(lottery(c).find((e) => e.id === "cn:natural-square-armor").balls >= 4);
  c.skills.Melee = 4;
  assert.equal(Object.fromEntries(lottery(c).map((e) => [e.id, e.balls]))["cn:blade-deflect"], 4);
  // Fixed balls don't fade once 4 Class Abilities are owned.
  give(c, "cn:natural-square-armor", "cn:blade-deflect", "cn:hurt-me-more", "x1");
  c.abilities.push({ id: "cn:heat-vision" });
  assert.equal(Object.fromEntries(lottery(c).map((e) => [e.id, e.balls]))["cn:hidden-holsters"], 8);
});

test("Hurt Me More turns lost Core into a bonus on rolls and damage", () => {
  const c = createCharacter({ ...base, cybernetics: ["pain-editor", "reflex-wiring", "synthetic-lungs"] });
  c.hp.core = CONFIG.coreMarks - 3;
  assert.equal(corePenalty(c), 0); // Pain Editor alone
  give(c, "cn:hurt-me-more");
  assert.equal(corePenalty(c), -3);
  // Jason: "Their damage is increased before multipliers."
  const d = computeDamage({ raw: 8, strRating: 3, critical: true, targetPhase: null, core: corePenalty(c) });
  const same = computeDamage({ raw: 11, strRating: 3, critical: true, targetPhase: null });
  assert.equal(d.applied, same.applied);
  assert.equal(d.rolled, 8);
  assert.equal(d.coreBonus, 3);
});

test("Natural Square Armor: 5 Shells at the Stability Threshold, after worn armor, mended each fight", () => {
  const c = give(makeDuelFighter({ id: "n", name: "N", team: "pc", rating: 3 }), "cn:natural-square-armor");
  const track = armorTrack(wornArmor(c));
  const skin = track.filter((p) => p.slot === "skin");
  assert.equal(skin.length, 5);
  assert.ok(skin.every((p) => p.shape === "shell" && p.threshold >= 1));
  assert.equal(track.at(-1).slot, "skin");
  c.skinArmor[0].broken = true;
  const board = createBoard({ cols: 6, rows: 4 });
  const foe = makeDuelFighter({ id: "f", name: "F", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [c, foe], rng: () => 0.25 });
  combat.place("n", { col: 1, row: 1 });
  combat.place("f", { col: 3, row: 1 });
  combat.begin();
  assert.equal(c.skinArmor[0].broken, false);
});

test("Blade Deflect and Heat Vision in a fight", () => {
  const c = give(makeDuelFighter({ id: "n", name: "N", team: "pc", rating: 3 }), "cn:blade-deflect", "cn:heat-vision");
  c.items = [{ uid: "kat", kind: "Item", catalogId: "katana", name: "Katana", weapon: "katana", slot: "sheath", amount: 1 }];
  c.worn = { sheath: "kat" };
  const foe = makeDuelFighter({ id: "f", name: "F", team: "npc", rating: 1 });
  const combat = new Combat({ board: createBoard({ cols: 6, rows: 4 }), fighters: [c, foe], rng: () => 0.25 });
  combat.place("n", { col: 1, row: 1 });
  combat.place("f", { col: 3, row: 1 });
  combat.begin();
  const shot = { targetId: "n", attackerId: "f", profile: { kind: "gun" } };
  const ninja = combat.unit("n");
  assert.equal(combat.bladeDeflect(shot), 0, "sheathed: no bonus");
  ninja.hands = ["kat"];
  assert.equal(combat.bladeDeflect(shot), 8);
  assert.equal(combat.bladeDeflect({ ...shot, profile: { kind: "melee" } }), 0, "only bullets");
  ninja.deflect = 0;
  assert.equal(combat.bladeDeflect(shot), 0);
  assert.equal(combat.heatBonus(c, { kind: "gun" }), 2);
  assert.equal(combat.heatBonus(c, { kind: "melee" }), 0);
  combat.reset?.();
});

test("the damage show adds Hurt Me More to the dice total before the multipliers", async () => {
  const { damagePlan } = await import("../public/js/ui/damageshow.js");
  const plan = damagePlan({ amount: 22, raw: 8, bonus: { value: 3, name: "Hurt Me More" }, multipliers: [{ key: "str", label: "Strength", value: 2 }],
    before: { stability: 3, core: 10 }, after: { stability: 1, core: 10 } });
  assert.equal(plan.steps[0].key, "hurt");
  assert.equal(plan.steps[0].shown, 11);
  assert.equal(plan.steps[1].shown, 22);
});
