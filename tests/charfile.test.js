import test from "node:test";
import assert from "node:assert/strict";
import { characterFile, characterFileName, readCharacterFile } from "../public/js/engine/charfile.js";
import { createCharacter } from "../public/js/engine/creation.js";

function sample() {
  const c = createCharacter({
    id: "pc-abc12345", name: "Sable", race: "Human", className: "Drone Shepherd",
    skills: ["Brawn", "Composure", "Disarm", "Dodge"], sprite: "Commuter", color: "#a855f7",
  });
  c.playerId = "player-1";
  c.xp = 7; c.karma = 2; c.reverence = 4; c.reverenceUnlocked = true;
  c.items = [{ kind: "Item", name: "Crowbar", amount: 1 }];
  c.abilities = [{ name: "Ability 2", milestone: 1 }];
  c.pendingMilestones = [{ n: 2, options: ["Ability 1"] }];
  c.hp.stability = 1;
  return c;
}

test("export → load round trip keeps the character, drops room-only bits", () => {
  const c = sample();
  const file = characterFile(c);
  assert.equal(file.format, "vector-character");
  const back = readCharacterFile(JSON.stringify(file));
  assert.ok(back.ok, back.error);
  const r = back.character;
  for (const key of ["id", "name", "race", "className", "sprite", "color", "xp", "karma", "reverence", "reverenceUnlocked"]) assert.deepEqual(r[key], c[key], key);
  assert.deepEqual(r.attributes, c.attributes);
  assert.deepEqual(r.skills, c.skills);
  assert.deepEqual(r.hp, c.hp);
  assert.deepEqual(r.items, c.items);
  assert.deepEqual(r.abilities, c.abilities);
  assert.deepEqual(r.profile, c.profile);
  assert.equal(r.playerId, undefined);
  assert.equal(r.pendingMilestones, undefined);
  assert.equal(characterFileName(c), "sable.vector.json");
});

test("loading cleans and clamps a tampered file", () => {
  const c = sample();
  c.attributes.STR.dice = [20, 6, "x"];
  c.skills = { Athletics: 500, "Made Up": 3 };
  c.reverence = 99;
  c.hp = { stability: 50, core: -4 };
  c.name = "<b>Sable</b>";
  c.color = "red; background:url(x)";
  c.evil = "<script>";
  const r = readCharacterFile(JSON.stringify(characterFile(c))).character;
  assert.deepEqual(r.attributes.STR.dice, [6]);
  assert.deepEqual(r.skills, { Athletics: 99 });
  assert.equal(r.reverence, 10);
  assert.equal(r.hp.core, 0);
  assert.ok(r.hp.stability <= 50 && r.hp.stability >= 0);
  assert.equal(r.name, "bSable/b");
  assert.equal(r.color, "#14b8a6");
  assert.equal(r.evil, undefined);
});

test("files that aren't characters are refused", () => {
  assert.equal(readCharacterFile("not json").ok, false);
  assert.equal(readCharacterFile(JSON.stringify({ hello: 1 })).ok, false);
  assert.equal(readCharacterFile(JSON.stringify({ format: "vector-character", version: 99, character: sample() })).ok, false);
});
