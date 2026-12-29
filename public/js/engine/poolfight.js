// The pool balls in a fight (Jason, 2026-12-24; the rest of their rules: engine/poolballs.js).
//   2   the hit's damage lands twice, each time as its own hit (armor, then HP)
//   4   the owner chooses every NPC's first action of the fight (Combat.state.pending.puppet = the owner's unit id)
//   7   every PC is down: the fight goes back to how it began, once, and the ball is gone
//   13  a living owner in the fight: enemy NPCs' checks over 14 have a 13% chance of -13
//   14  the party's checks under 14 have a chance of +14
//   9   an enemy its owner defeats is thrown at a random other enemy: 100 damage per Rating; those kills count too
import { computeDamage, attributeRating } from "./rules.js";
import { dormant } from "./fog.js";
import { attributeKeys } from "./config.js";
import { hexCenter } from "./hexgrid.js";
import { BALL_2, BALL_4, BALL_7, BALL_9, BALL_13, LUCK, POOL, luckOf, luckyOn, ownsBall } from "./poolballs.js";

// Does this hit land twice? The same hits the 6 Ball counts: not your own on yourself, nor an exploding map object; a Drone's
// only for a Drone Shepherd*.
export function hitsTwice(attacker, target, pf) {
  const A = attacker?.character;
  if (!ownsBall(A, BALL_2) || attacker.id === target.id || pf?.kind === "object-blast") return false;
  return pf?.kind !== "drone" || A.className === "Drone Shepherd";
}

// The 13 and 14 Balls: which of them touches this fighter's checks.
export const luckFor = (combat, unit) => ({
  good: unit?.character.team === "pc" && luckyOn(unit.character),
  bad: unit?.character.team === "npc" && combat.state.units.some((o) => o.character.team === "pc" && !o.left && !o.character.deceased && ownsBall(o.character, BALL_13) && combat.isEnemy(o, unit)),
});
// A check with its ball counted in. state.luck goes up after every check, so the same dice later are a new chance.
export function withLuck(combat, unit, check, what) {
  const sides = luckFor(combat, unit);
  if (!sides.good && !sides.bad) return check;
  const by = luckOf(check.total, [combat.state.luck || 0, unit.id, what, (check.kept || []).join(), (check.discarded || []).join(), check.total].join("|"), sides);
  return by ? { ...check, total: check.total + by, modifier: (check.modifier || 0) + by, luck: by } : check;
}
export const luckName = (by) => (by > 0 ? "14 Ball" : "13 Ball");
// It counted: everyone sees which ball did it.
export function tellLuck(combat, unit, check) {
  combat.state.luck = (combat.state.luck || 0) + 1;
  if (!check?.luck) return check;
  combat.log(`${luckName(check.luck)}: ${unit.character.name}'s ${check.total - check.luck} becomes ${check.total}.`, { kind: "action", unitId: unit.id });
  combat.emit({ type: "pool-luck", unitId: unit.id, by: check.luck, total: check.total });
  return check;
}
// A check the game rolls by itself.
export const autoLuck = (combat, unit) => (unit ? (check) => tellLuck(combat, unit, withLuck(combat, unit, check, "auto")) : null);

// Who chooses this NPC's action: a unit id, or null (the GM). Only its first action of the fight (a Hold isn't one*).
export function puppeteer(combat, unit) {
  if (unit.character.team !== "npc" || unit.used?.firstTurn || combat.state.practice) return null;
  return combat.state.units.find((u) => u.character.team === "pc" && !u.defeated && !u.left && ownsBall(u.character, BALL_4))?.id || null;
}

export const tookTurn = (unit) => { if (unit.character.team === "npc") (unit.used ||= {}).firstTurn = true; };

// Someone went down: is it everyone, and does one of them own a 7 Ball? (An allied NPC still standing doesn't matter.)
export function noteTPK(combat) {
  const s = combat.state;
  if (combat.freeForAll || s.practice || s.status !== "running") return false;
  if (s.sevenBall) return true;
  const pcs = s.units.filter((u) => u.character.team === "pc" && !u.left);
  if (!pcs.length || pcs.some((u) => !u.defeated)) return false;
  const owner = pcs.find((u) => ownsBall(u.character, BALL_7));
  if (!owner) return false;
  s.sevenBall = owner.id;
  s.aidChoices = [];
  s.deathChoices = []; // nobody has to choose what happens to them
  return true;
}
export function takeSeven(combat) {
  const s = combat.state, owner = combat.unit(s.sevenBall);
  delete s.sevenBall;
  if (!owner) return;
  spendSeven(owner.character);
  const start = s.units.map((u) => [u, u.startHex]);
  combat.reset();
  for (const [u, hex] of start) if (!u.pos && hex) combat.place(u.id, hex, { near: true });
  combat.log(`${owner.character.name}'s 7 Ball breaks, and the fight starts over.`, { kind: "system", unitId: owner.id });
  combat.emit({ type: "seven-ball", unitId: owner.id });
}
// Gone for good*.
export function spendSeven(c) {
  c.abilities = (c.abilities || []).filter((a) => (a.id || a.name) !== BALL_7);
  c.sevenSpent = true;
}

// An NPC's own Rating, or a character's highest Attribute.
export const bodyRating = (c) => (c.team === "npc" && c.baseRating) || Math.max(1, ...attributeKeys(c).map((k) => attributeRating(c, k)));
// Thrown once the attack that did it is over (Combat.advance), one body at a time, so chains can be followed.
export function noteFling(combat, unit, by) {
  const owner = by && combat.unit(by);
  if (!owner || !ownsBall(owner.character, BALL_9) || !combat.isEnemy(owner, unit)) return;
  (combat.state.flings ||= []).push({ unitId: unit.id, by });
}
export function takeFling(combat) {
  const s = combat.state, f = s.flings.shift();
  if (!s.flings.length) delete s.flings;
  const body = combat.unit(f.unitId), owner = combat.unit(f.by);
  if (!body?.pos || !body.defeated || !owner) return;
  const targets = s.units.filter((u) => u.id !== body.id && !u.defeated && !u.left && u.pos && combat.isEnemy(owner, u) && !dormant(combat, u));
  if (!targets.length) return;
  const target = targets[Math.floor(combat.rng() * targets.length) % targets.length];
  const from = { ...body.pos }, here = combat.hexOf(target), old = combat.hexOf(body);
  // The body lands beside them (one inside a Mech or being carried stays where it is*).
  const free = combat.inMech(body) || body.carriedBy ? null : combat.freeNeighbor(body, here);
  if (free) { body.pos = hexCenter(combat.board, free); combat.layoutHex(old); combat.layoutHex(free); }
  const raw = bodyRating(body.character) * POOL.flingPerRating;
  combat.log(`${body.character.name}'s body flies into ${target.character.name}!`, { kind: "action", unitId: owner.id });
  combat.emit({ type: "flung", unitId: body.id, targetId: target.id, from, to: { ...target.pos }, sprite: body.character.sprite });
  const damage = computeDamage({ raw, strRating: 1, attr: null, critical: false, targetPhase: null, phaseMult: 1 });
  combat.dealDamage(owner, target, damage, { results: [raw], raw, pf: { kind: "flung" }, critical: false, targetPhase: null, label: `${body.character.name}'s body`, tick: true, plain: true });
}
