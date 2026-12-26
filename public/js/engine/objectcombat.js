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
import { OBJECT_TYPES, OBJECT_TO_HIT, objectHexes, objectCenter, breakable, objectAt } from "./mapobjects.js";
import { hexCenter, hexDistance, headingDegrees, inBoard, sameHex } from "./hexgrid.js";
import { lineOfSight, punchClear, levelGapOk, heightOf } from "./terrain.js";
import { skillLevel, actionTiming, gunTiming, computeDamage, attributeRating, corePenalty, npcMultFor } from "./rules.js";
import { damageSum } from "./dice.js";
import * as CT from "./chaostricks.js"; // Chaos Engineer: Double or Nothing, Critical Mass
import { ownsAbility } from "./abilities.js";
import * as BM from "./bmweapons.js"; // Black Market weapons
import { throwFar, throwMults } from "./baseball.js"; // Base Ball
import * as AF from "./aftermarket.js"; // Black Courier: Aftermarket
import { isUnseen, missOldSpot } from "./unseen.js";

// Throw Object (Jason, 2026-12-21): stand on a Chair, Crate or Propane Tank and throw it at a nearby hex.
// Everyone on that hex takes the damage and can't Dodge (no To-Hit roll). A Chair or Crate is gone after it's
// thrown; a Propane Tank lands on the hex (Jason: "they are NOT removed from the map"). No Poise against it (Jason:
// "Throwing objects prevents those hits from using Poise points"): the phase multiplier always applies and a target
// in Preparation or Execution is always interrupted. Except a Propane Tank (Jason, 2026-12-24: "tanks only"): 1 Poise
// ignores its interrupt (`poise`).
// Range (Jason, 2026-12-21): a Crate 1 hex; a Chair or Propane Tank (STR + Brawn) ÷ 5, rounded up ("if your STR
// was 4 and your Brawn was 2, you could throw a Propane tank or chair two hexes"). *A hex you can see; a free hand; not while prone or in a Mech; Throw Grenade's timing; the dice
// alone (no Attribute multiplier), the target's phase multiplier applies; a Propane Tank needs a hex with no object.
export const THROW_OBJECT_RULES = {
  strPer: 5, // (STR + Brawn) ÷ this, rounded up
  kinds: { chair: { dice: 1, sides: 10 }, crate: { dice: 2, sides: 12, range: 1 }, "propane-tank": { dice: 1, sides: 8, stays: true, poise: true } },
};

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
      if (w.mode === "gun") return this.sightTo(unit, { pos: c }, w.g.weapon).clear; // smoke, and guns that shoot through walls
      return hexDistance(here, h) <= reach && levelGapOk(this.board, here, h) && punchClear(this.board, unit.pos, c, opened);
    })).map((o) => o.id);
  },
  objectAttackTiming(unit, w = this.objectWeapon(unit)) {
    const c = unit.character;
    if (w.mode === "gun") return gunTiming(c, w.g.weapon, { draw: !w.g.drawn });
    if (w.mode === "melee") return gunTiming(c, w.g.weapon, { draw: false });
    return actionTiming(c, "punch");
  },
  // The Chair, Crate or Propane Tank on their hex that they could throw, or null.
  throwableObject(unit) {
    if (!unit?.pos) return null;
    const o = objectAt(this.state.objects || [], this.hexOf(unit));
    return o && THROW_OBJECT_RULES.kinds[o.type] && !o.destroyed && !o.primed ? o : null;
  },
  // How far they can throw it (hexes).
  throwObjectRange(unit, o) {
    const k = THROW_OBJECT_RULES.kinds[o.type];
    const c = unit.character;
    if (k.range) return k.range * throwFar(c);
    return throwFar(c) * Math.max(1, Math.ceil((attributeRating(c, "STR") + skillLevel(c, "Brawn")) / THROW_OBJECT_RULES.strPer));
  },
  // Can they throw it at that hex? { ok, error }.
  throwObjectPlan(unit, hex) {
    const o = this.throwableObject(unit);
    if (!o) return { ok: false, error: "There's nothing on your hex to throw." };
    const name = OBJECT_TYPES[o.type].name;
    if (!hex || !inBoard(this.board, hex)) return { ok: false, error: "Tap a hex on the map." };
    const d = hexDistance(this.hexOf(unit), hex);
    if (d < 1) return { ok: false, error: `Throw the ${name} at another hex.` };
    const range = this.throwObjectRange(unit, o);
    if (d > range) return { ok: false, error: `Too far: you can throw the ${name} ${range} hex${range === 1 ? "" : "es"}.` };
    if (!lineOfSight(this.board, unit.pos, hexCenter(this.board, hex), this.state.openedDoors || {}).clear) return { ok: false, error: "You can't see that hex." };
    if (THROW_OBJECT_RULES.kinds[o.type].stays && objectAt(this.state.objects || [], hex)) return { ok: false, error: `Something is already on that hex: the ${name} needs room to land.` };
    return { ok: true, object: o };
  },
  throwObjectActions(unit) {
    const o = this.throwableObject(unit);
    if (!o || this.inMech(unit)) return [];
    const hands = this.freeHands(unit) >= 1;
    const note = unit.prone ? "stand up first" : !hands ? "hands full" : undefined;
    const k = THROW_OBJECT_RULES.kinds[o.type];
    return [{ id: "throw-object", label: `Throw ${OBJECT_TYPES[o.type].name}`, enabled: !note, note, objectId: o.id, range: this.throwObjectRange(unit, o), dice: `${k.dice}d${k.sides}` }];
  },
  // choice: { id: "throw-object", targetHex }.
  chooseThrowObject(unit, choice) {
    const option = this.throwObjectActions(unit)[0];
    if (!option) return { ok: false, error: "There's nothing on your hex to throw." };
    if (!option.enabled) return { ok: false, error: `${option.label}: ${option.note}.` };
    const plan = this.throwObjectPlan(unit, choice.targetHex);
    if (!plan.ok) return plan;
    const o = plan.object;
    const hex = { col: choice.targetHex.col, row: choice.targetHex.row };
    const timing = this.grenadeTiming(unit, {});
    unit.facing = headingDegrees(unit.pos, hexCenter(this.board, hex));
    unit.action = { id: "throw-object", objectId: o.id, targetHex: hex, timing: secondsOf(timing), detail: timing };
    unit.atb = 0;
    this.log(`${unit.character.name} → Throw ${OBJECT_TYPES[o.type].name} at a hex ${hexDistance(this.hexOf(unit), hex)} away`, { kind: "action", unitId: unit.id, detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`] });
    return { ok: true };
  },
  // The end of Execution: it lands. No To-Hit and no Dodge; everyone on the hex takes one roll.
  landThrownObject(attacker, batchId, finishMiss) {
    const a = attacker.action;
    const o = this.throwableObject(attacker);
    if (!o || o.id !== a.objectId) return finishMiss("the object isn't on their hex any more");
    const def = OBJECT_TYPES[o.type];
    const k = THROW_OBJECT_RULES.kinds[o.type];
    const plan = this.throwObjectPlan(attacker, a.targetHex);
    if (!plan.ok) return finishMiss(plan.error.replace(/\.$/, "").toLowerCase());
    const from = objectCenter(this.board, o);
    const to = hexCenter(this.board, a.targetHex);
    attacker.facing = headingDegrees(attacker.pos, to);
    const results = Array.from({ length: k.dice }, () => 1 + Math.floor(this.rng() * k.sides));
    const raw = damageSum(results);
    // Off the map (Reset Combat puts it back), or onto the hex it was thrown at.
    const s = this.state;
    if (k.stays) { o.home ||= { ...o.hex }; o.hex = { ...a.targetHex }; }
    else { o.home ||= { ...o.hex }; s.objects = s.objects.filter((x) => x !== o); (s.thrownObjects ||= []).push(o); }
    this.objectsChanged();
    this.emit({ type: "throw", attackerId: attacker.id, from: { ...attacker.pos }, to });
    this.emit({ type: "object-thrown", objectId: o.id, look: o.type, from, to, stays: Boolean(k.stays) });
    const hit = s.units.filter((u) => u !== attacker && !u.defeated && u.pos && !u.carriedBy && sameHex(this.hexOf(u), a.targetHex));
    this.log(`${attacker.character.name} throws the ${def.name}: ${k.dice}d${k.sides} = ${results.join(" + ")}${results.length > 1 ? ` = ${raw}` : ""}${hit.length ? `, hitting ${hit.map((u) => u.character.name).join(", ")} (no Dodge)` : ", and hits nobody"}.`, { kind: hit.length ? "hit" : "miss", unitId: attacker.id });
    const pf = { kind: "thrown-object", name: def.name, weapon: null, damageDice: results.map(() => k.sides), damageAttr: null };
    const ask = []; // a Propane Tank: whoever may spend Poise against the interrupt
    for (const u of hit) {
      if (u.defeated) continue;
      if (isUnseen(u)) { missOldSpot(this, attacker, u); continue; }
      const phase = this.effectivePhase(u);
      const damage = computeDamage({ raw, strRating: 1, critical: false, targetPhase: phase, phaseMult: this.phaseDamage(null, u, phase), mults: throwMults(attacker.character, pf) });
      const dealt = this.dealDamage(attacker, u, damage, { results, raw, pf, critical: false, targetPhase: phase, label: `the thrown ${def.name}` });
      // Always interrupts, even when armor takes all of it (Jason: "If you're hit with a chair, your action is always interrupted!").
      if (dealt?.nullified || !this.canInterrupt(u)) continue;
      if (k.poise && this.poiseLeft(u) > 0) ask.push(u.id);
      else this.interrupt(u);
    }
    if (ask.length) {
      s.pending = {
        type: "resolution", attackerId: attacker.id, targetId: null, batchId, step: "poise-hit",
        attack: { exertion: 0 }, defense: null, damage: null, targetPhase: null, profile: pf, attackStats: {},
        outcome: { winner: "attacker", critical: false }, poiseQueue: ask,
      };
      if (this.nextPoiseAsk(s.pending)) return true;
      s.pending = null;
    }
    this.afterAttack(attacker, { advance: false });
    return false;
  },
  canInterrupt(u) { return !u.defeated && ["preparation", "execution"].includes(u.phase) && !u.awaitingResolution && !u.finishedExecution; },
  // Two people on the hex: one Poise window after the other (combat.js answerPoise). False when nobody is left to ask.
  nextPoiseAsk(p) {
    while (p.poiseQueue?.length) {
      const u = this.unit(p.poiseQueue.shift());
      if (!u || !this.canInterrupt(u)) continue;
      p.targetId = u.id;
      p.poiseOffer = ["interrupt"];
      this.emit({ type: "pending", pending: p });
      return true;
    }
    return false;
  },
  // Reset Combat: thrown Chairs and Crates come back, a thrown Propane Tank goes home.
  resetThrownObjects() {
    const s = this.state;
    s.objects = [...(s.objects || []), ...(s.thrownObjects || [])];
    s.thrownObjects = [];
    for (const o of s.objects) if (o.home) { o.hex = o.home; delete o.home; }
  },
  // The action button (only when there is something on the map that can break).
  objectActions(unit) {
    if (!(this.state.objects || []).some((o) => breakable(o) && !o.primed) || this.inMech(unit)) return [];
    const w = this.objectWeapon(unit);
    // On the ground: guns only, no fists or blades (Jason, 2026-12-22).
    const down = Boolean(unit.prone) && w.mode !== "gun";
    const targets = down ? [] : this.objectTargets(unit, w);
    return [{ id: "hit-object", label: "Hit Object", enabled: targets.length > 0, note: down ? "stand up first" : targets.length ? this.objectWeaponName(w) : w.mode === "gun" ? "none in sight" : "none in reach", targets, weapon: this.objectWeaponName(w), mode: w.mode }];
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
      const fake = BM.bmCounterfeit(this, attacker, g);
      if (fake) return finishMiss(fake);
      if (!g.drawn) this.drawGun(attacker, g.uid);
      g.item.mag = Math.max(0, g.mag - (g.weapon.roundsPerShot || 1));
      profile = BM.bmPlainShot(attacker, g, this.gunProfile(attacker.character, g.weapon, { distance, high, shooterProne: Boolean(attacker.prone) }));
      this.emit({ type: "shot", attackerId: attacker.id, uid: g.uid, weapon: g.weapon.id, mag: g.item.mag, from: { ...attacker.pos }, to: center });
    } else if (w.mode === "melee") profile = this.meleeProfile(attacker.character, w.g.weapon, { high, distance });
    else profile = this.punchProfile(attacker.character, high);
    if (w.g?.item.aftermarket) profile = AF.withAftermarket(profile, w.g.item.aftermarket);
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
    const outcome = { winner: total >= need ? "attacker" : "defender", tieStep: null, critical: this.critAt(A, total, need), criticalFailure: total * 2 <= need };
    p.defense = { exertion: 0, results: [], check: { total: need, remaining: [] }, fixed: true };
    p.outcome = outcome;
    const name = o ? OBJECT_TYPES[o.type].name : "object";
    if (!o || !breakable(o) || o.primed) {
      this.log(`${A.name}'s ${pf.name} finds nothing left to hit.`, { kind: "miss", unitId: attacker.id });
      this.afterAttack(attacker);
      return true;
    }
    this.snowball(attacker, outcome.critical);
    if (outcome.winner !== "attacker") {
      this.log(`${A.name} To-Hit ${total} vs ${need}: misses the ${name}.`, { kind: "miss", unitId: attacker.id });
      this.emit({ type: "object-miss", objectId: o.id, attackerId: attacker.id });
      this.afterAttack(attacker);
      return true;
    }
    const results = (pf.damageDice || []).map((s) => 1 + Math.floor(this.rng() * s));
    const raw = damageSum(results);
    // The same damage as against a person: Amp, Redline, Aftermarket, Killing Edge... (nobody there to Mark, or to be in a phase).
    const damage = CT.withChaos(this, this.attackDamage(A, { ...p, targetId: null, targetPhase: null }, raw), pf.called ? null : attacker);
    this.log(`${A.name} To-Hit ${total} vs ${need}: ${outcome.critical ? "CRITICAL HIT" : "hits"} the ${name} for ${damage.applied} (${results.join(" + ")}${results.length > 1 ? ` = ${raw}` : ""}).`, { kind: outcome.critical ? "crit" : "hit", unitId: attacker.id });
    this.hitMapObject(o.id, damage.applied, { byId: attacker.id });
    this.afterAttack(attacker);
    return true;
  },
};
