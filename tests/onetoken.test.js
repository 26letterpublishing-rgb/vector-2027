import test from "node:test";
import assert from "node:assert/strict";
import { spriteOwner, freeSprite, createCharacter } from "../public/js/engine/creation.js";
import { buildRoomCharacter, LobbyHost } from "../public/js/net/lobby.js";
import { classicSetup } from "../public/js/engine/roomsetup.js";
import { PC_SPRITES } from "../public/js/ui/sprites.js";
import { hpThreshold, armorThreshold } from "../public/js/engine/rules.js";
import { wornArmor } from "../public/js/engine/shop.js";
import { attributeOptions, buy } from "../public/js/engine/advancement.js";
import { abilityDetails } from "../public/js/engine/abilitydetails.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const choices = (more = {}) => ({ name: "Kai", race: "Human", className: "Signal Hunter", skills: ["Melee", "Firearms", "Dodge", "Computers"], sprite: "Analyst", color: "#38bdf8", ...more });

test("Two PCs never share an icon", () => {
  const room = [{ name: "Ruby", sprite: "Analyst", color: "#000001" }];
  assert.equal(spriteOwner(room, "Analyst"), "Ruby");
  assert.equal(spriteOwner(room, "Tourist"), null);
  assert.match(buildRoomCharacter("p2", choices(), classicSetup(), room).error, /Ruby already has that icon/);
  const late = buildRoomCharacter("p2", choices(), classicSetup(), room, { built: true }).character;
  assert.ok(late && late.sprite !== "Analyst" && PC_SPRITES.includes(late.sprite));
  assert.equal(buildRoomCharacter("p2", choices({ sprite: "Tourist" }), classicSetup(), room).character.sprite, "Tourist");
  // Every icon taken: it still works.
  assert.equal(freeSprite(PC_SPRITES.map((sprite) => ({ sprite })), "Analyst"), "Analyst");
  // A Draco Prime disguised as a Tourist still owns the Analyst, not the Tourist.
  const draco = [{ name: "D", sprite: "Tourist", trueSprite: "Analyst" }];
  assert.equal(spriteOwner(draco, "Analyst"), "D");
  assert.equal(spriteOwner(draco, "Tourist"), null);
});

test("A character loaded from a file gets a free icon when theirs is taken", () => {
  const h = Object.assign(Object.create(LobbyHost.prototype), { characters: { a: { name: "Ruby", sprite: "Analyst" } }, forgetBusiness() {}, save() {}, broadcast() {}, onChange() {} });
  const file = () => createCharacter({ ...choices(), id: "x" });
  assert.notEqual(h.setCharacter("bbbbbbbb", file()).sprite, "Analyst");
  assert.equal(h.setCharacter("a", file()).sprite, "Analyst"); // replacing their own keeps it
});

test("Nordic Flaxen: health doubled, armor not", () => {
  const c = makeDuelFighter({ id: "n", name: "N", team: "pc", rating: 3 });
  c.abilities = [{ id: "cn:natural-square-armor" }];
  const plain = hpThreshold(c);
  c.race = "Nordic Flaxen";
  assert.equal(hpThreshold(c), plain * 2);
  assert.equal(armorThreshold(c), plain);
  assert.ok(wornArmor(c).skin.every((p) => p.threshold === plain));
});

test("A Grey with Mastery pays 10 XP for a d12, others 12", () => {
  const c = makeDuelFighter({ id: "g", name: "G", team: "pc", rating: 16 });
  c.abilities = [{ id: "mastery:INT" }, { id: "mastery:STR" }];
  for (const key of ["INT", "STR"]) c.attributes[key].dice = [10, 10, 10, 10];
  const cost = (key) => attributeOptions(c, key)[0].cost;
  assert.equal(cost("INT"), 12);
  c.race = "Grey";
  assert.equal(cost("INT"), 10);
  assert.equal(cost("STR"), 12);
  assert.match(abilityDetails("mastery:INT", c).you, /10 XP each instead of 12/);
  assert.doesNotMatch(abilityDetails("mastery:STR", c).you, /Grey/);
  c.xp = 10;
  assert.equal(buy(c, { type: "die-up", attr: "INT", index: 0 }).ok, true);
  assert.equal(c.xp, 0);
});
