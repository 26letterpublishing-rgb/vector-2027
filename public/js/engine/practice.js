// Practice (Jason, 2026-12-15): "Players not in combat should be able to practice their actions. The non-encounter
// map should have a training dummy that has 'infinite hp'. The command window would be infinite (show infinity
// symbol) and players can target the dummy like an NPC. it would always 'dodge' with a rating of 6. Range modifiers
// would be standard. While in this 'non-encounter' arena, no actions make sounds."
// Jason's answers the same day: a flat Dodge of 6 (no roll), each phone practices alone, nothing is spent.
// The fight engine reads these (combat.js: state.practice, character.trainingDummy).
import { makeDuelFighter } from "./rules.js";
import { CONFIG } from "./config.js";

export const PRACTICE_RULES = { dummyDodge: 6, dummyId: "dummy", dummySprite: "Training-Dummy" };

export function makeTrainingDummy() {
  const c = makeDuelFighter({ id: PRACTICE_RULES.dummyId, name: "Training Dummy", team: "npc", rating: 1, sprite: PRACTICE_RULES.dummySprite });
  return Object.assign(c, { trainingDummy: true, color: "#9ca3af", colorDark: "#2b2f36" });
}
export const isDummy = (unit) => Boolean(unit?.character?.trainingDummy);
// The dummy's marks never go: every hit is shown, then it's whole again.
export function refillDummy(c) {
  c.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks };
}
// Nothing is spent in practice: what the character had when practice began. Practice starts with the character's
// current HP and Exertion, not a refill (Jason, 2026-12-15: "it will remind the players they need to rest/heal").
export const practiceSnapshot = (c) => JSON.parse(JSON.stringify({ hp: c.hp, drones: c.drones || null, lazarus: Boolean(c.lazarus), items: c.items || [], exertion: c.exertion?.current ?? 0, ammoSpent: c.ammoSpent || null, karma: c.karma, reverence: c.reverence, reverenceUnlocked: c.reverenceUnlocked, revAuto: c.revAuto || null, xp: c.xp }));
export function practiceRefill(c, snap) {
  if (!snap) return;
  if (snap.hp) c.hp = { ...snap.hp }; // a grenade too close to yourself
  c.items = JSON.parse(JSON.stringify(snap.items));
  if (snap.drones) c.drones = { ...snap.drones }; else delete c.drones;
  if (snap.lazarus) c.lazarus = true;
  if (c.exertion) c.exertion.current = snap.exertion;
  if (snap.ammoSpent) c.ammoSpent = { ...snap.ammoSpent }; else delete c.ammoSpent;
  c.karma = snap.karma;
  c.reverence = snap.reverence;
  c.reverenceUnlocked = snap.reverenceUnlocked;
  if (snap.revAuto) c.revAuto = { ...snap.revAuto }; else delete c.revAuto;
  c.xp = snap.xp;
  delete c.stimThreshold; delete c.sixBall; delete c.marsDowns;
}
