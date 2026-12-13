// Attacking map objects (Jason, 2026-12-07: "make sure characters can target objects"). Mixed into Combat
// like the Drone Shepherd's Drones (engine/drones.js): the action list, choose, the resolution and the To-Hit.
//
// Hit Object: the fighter's weapon decides how. *A gun in hand shoots (any object in line of sight); else a
// drawn melee weapon strikes (within its reach); else they Punch (next to them). *With nothing in hand but a gun
// in a holster, they draw it and shoot (the draw adds its time, as with Shoot Drone).
// *An object can't Dodge: the To-Hit must reach OBJECT_TO_HIT (like a rocket landing on its hex); double it for a
// critical. *The damage rolls itself (as on a Drone): the weapon's dice × its Attribute, critical ×2; no phase
// multiplier. Then the object's △ Triangles take it (engine/mapobjects.js): one hit at or above a Threshold breaks
// one; break an explosive's last and it goes up at once.
import { OBJECT_TYPES, OBJECT_TO_HIT, objectHexes, objectCenter, breakable } from "./mapobjects.js";
import { hexCenter, hexDistance, headingDegrees } from "./hexgrid.js";
import { lineOfSight, punchClear, levelGapOk, heightOf } from "./terrain.js";
import { actionTiming, gunTiming, computeDamage, attributeRating, corePenalty, npcMultFor } from "./rules.js";
import { damageSum } from "./dice.js";
import * as CT from "./chaostricks.js"; // Chaos Engineer: Double or Nothing, Critical Mass
import { ownsAbility } from "./abilities.js";

const secondsOf = (t) => ({ preparation: t.preparation?.seconds ?? 0, execution: t.execution?.seconds ?? 0, recovery: t.recovery?.seconds ?? 0 });
const fmt = (n) => Number(n).toFixed(2);

export const objectMethods = {
  // What they'd hit with: { mode: "gun" | "melee" | "fists", g }.
  objectWeapon(unit) {
    const gun = this.droneGun(unit); // a gun that can fire now (not a launcher), drawn ones first
    const blade = this.guns(unit).find((g) => g.drawn && g.weapon.kind === "melee");
    if (gun?.drawn) return { mode: "gun", g: gun };
    if (blade) return { mode: "melee", g: blade };
    if (gun) return { mode: "gun", g: gun };
    return { mode: "fists" };
  },
  objectWeaponName(w) { return w.mode === "fists" ? "Punch" : w.g.weapon.name; },
  // The objects they can hit with it: ids.
  objectTargets(unit, w = this.objectWeapon(unit)) {
    if (!unit?.pos) return [];
    const here = this.hexOf(unit);
    const opened = this.state.openedDoors || {};
    const reach = w.mode === "melee" ? w.g.weapon.reach || 1 : 1;
    return (this.state.objects || []).filter((o) => breakable(o) && !o.primed && objectHexes(o).some((h) => {
      const c = hexCenter(this.board, h);
      if (w.mode === "gun") return lineOfSight(this.board, unit.pos, c, opened).clear;
      return hexDistance(here, h) <= reach && levelGapOk(this.board, here, h) && punchClear(this.board, unit.pos, c, opened);
    })).map((o) => o.id);
  },
  objectAttackTiming(unit, w = this.objectWeapon(unit)) {
    const c = unit.character;
    if (w.mode === "gun") return gunTiming(c, w.g.weapon, { draw: !w.g.drawn });
    if (w.mode === "melee") return gunTiming(c, w.g.weapon, { draw: false });
    return actionTiming(c, "punch");
  },
  // The action button (only when there is something on the map that can break).
  objectActions(unit) {
    if (!(this.state.objects || []).some((o) => breakable(o) && !o.primed) || this.inMech(unit)) return [];
    const w = this.objectWeapon(unit);
    const targets = this.objectTargets(unit, w);
    return [{ id: "hit-object", label: "Hit Object", enabled: targets.length > 0, note: targets.length ? this.objectWeaponName(w) : w.mode === "gun" ? "none in sight" : "none in reach", targets, weapon: this.objectWeaponName(w), mode: w.mode }];
  },
  // choice: { id: "hit-object", objectId }.
  chooseObjectAttack(unit, choice) {
    const option = this.objectActions(unit)[0];
    if (!option) return { ok: false, error: "There's nothing to hit." };
    const o = this.mapObject(choice.objectId);
    if (!o || !option.targets.includes(o.id)) return { ok: false, error: option.targets.length ? "Tap an object you can hit." : `Hit Object: ${option.note}.` };
    const w = this.objectWeapon(unit);
    const timing = this.objectAttackTiming(unit, w);
    const def = OBJECT_TYPES[o.type];
    if (unit.pos) unit.facing = headingDegrees(unit.pos, objectCenter(this.board, o));
    unit.action = { id: "hit-object", objectId: o.id, mode: w.mode, gunUid: w.g?.uid || null, timing: secondsOf(timing), detail: timing };
    unit.atb = 0;
    this.log(`${unit.character.name} → Hit Object: the ${def.name} (${this.objectWeaponName(w)})`, { kind: "action", unitId: unit.id, detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`] });
    return { ok: true };
  },
  // Hook in beginResolution: the end of Execution. The To-Hit window opens as for any attack.
  beginObjectAttack(attacker, batchId, finishMiss) {
    const a = attacker.action;
    const o = this.mapObject(a.objectId);
    if (!o || !breakable(o) || o.primed) return finishMiss("there's nothing left to hit there");
    const def = OBJECT_TYPES[o.type];
    const w = a.mode === "fists" ? { mode: "fists" } : { mode: a.mode, g: this.gun(attacker, a.gunUid) };
    if (w.mode !== "fists" && !w.g) return finishMiss("the weapon isn't in hand any more");
    if (!this.objectTargets(attacker, w).includes(o.id)) return finishMiss(w.mode === "gun" ? `no line of sight to the ${def.name}` : `the ${def.name} is out of reach`);
    const here = this.hexOf(attacker);
    const near = objectHexes(o).reduce((best, h) => (hexDistance(here, h) < hexDistance(here, best) ? h : best));
    const distance = hexDistance(here, near);
    const high = Math.max(0, heightOf(this.board, here) - heightOf(this.board, near));
    const center = objectCenter(this.board, o);
    let profile;
    if (w.mode === "gun") {
      const g = w.g;
      if (g.mag <= 0) return finishMiss("the gun is empty");
      if (g.item.jammed || g.item.broken) return finishMiss(`the ${g.weapon.name} won't fire`);
      if (!g.drawn) this.drawGun(attacker, g.uid);
      g.item.mag = Math.max(0, g.mag - (g.weapon.roundsPerShot || 1));
      profile = this.gunProfile(attacker.character, g.weapon, { distance, high, shooterProne: Boolean(attacker.prone) });
      this.emit({ type: "shot", attackerId: attacker.id, uid: g.uid, weapon: g.weapon.id, mag: g.item.mag, from: { ...attacker.pos }, to: center });
    } else if (w.mode === "melee") profile = this.meleeProfile(attacker.character, w.g.weapon, { high, distance });
    else profile = this.punchProfile(attacker.character, high);
    profile = { ...profile, targetNumber: OBJECT_TO_HIT, objectName: def.name };
    if (attacker.pos) attacker.facing = headingDegrees(attacker.pos, center);
    this.state.pending = {
      type: "resolution", attackerId: attacker.id, targetId: null, objectTarget: o.id, targetHex: { ...o.hex }, batchId,
      step: "attack-exertion", attack: { exertion: 0 }, defense: { exertion: 0 }, damage: null, targetPhase: null, profile,
    };
    this.emit({ type: "pending", pending: this.state.pending });
    return true;
  },
  // Hook after the To-Hit roll: vs the fixed number, then the damage rolls itself.
  resolveObjectAttack(attacker, p, pf, check) {
    const A = attacker.character;
    const o = this.mapObject(p.objectTarget);
    const need = pf.targetNumber || OBJECT_TO_HIT;
    const total = check.total;
    const outcome = { winner: total >= need ? "attacker" : "defender", tieStep: null, critical: total >= need * 2, criticalFailure: total * 2 <= need };
    p.defense = { exertion: 0, results: [], check: { total: need, remaining: [] }, fixed: true };
    p.outcome = outcome;
    const name = o ? OBJECT_TYPES[o.type].name : "object";
    if (!o || !breakable(o) || o.primed) {
      this.log(`${A.name}'s ${pf.name} finds nothing left to hit.`, { kind: "miss", unitId: attacker.id });
      this.afterAttack(attacker);
      return true;
    }
    if (outcome.winner !== "attacker") {
      this.log(`${A.name} To-Hit ${total} vs ${need}: misses the ${name}.`, { kind: "miss", unitId: attacker.id });
      this.emit({ type: "object-miss", objectId: o.id, attackerId: attacker.id });
      this.afterAttack(attacker);
      return true;
    }
    const results = (pf.damageDice || []).map((s) => 1 + Math.floor(this.rng() * s));
    const raw = damageSum(results);
    const damage = CT.withChaos(this, computeDamage({ raw, core: corePenalty(A), strRating: pf.noMult ? 1 : attributeRating(A, pf.damageAttr), attrMult: npcMultFor(A, pf), attr: pf.damageAttr, critical: outcome.critical, critExtra: pf.critExtra || 1, targetPhase: null, halve: Boolean(pf.burst) && !pf.mech, joker: ownsAbility(A, "joker") }), pf.called ? null : attacker); // Vector, Chaos Engineer
    this.log(`${A.name} To-Hit ${total} vs ${need}: ${outcome.critical ? "CRITICAL HIT" : "hits"} the ${name} for ${damage.applied} (${results.join(" + ")} = ${raw}).`, { kind: outcome.critical ? "crit" : "hit", unitId: attacker.id });
    this.hitMapObject(o.id, damage.applied, { byId: attacker.id });
    this.afterAttack(attacker);
    return true;
  },
};
