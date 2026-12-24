// Black Market weapons: the fight rules (Jason's design sheet, 2026-12-02 /
// 2026-12-06). Their stats are data in bmweapondefs.js (added to WEAPONS by
// config.js). combat.js calls the hooks below from small, commented lines
// marked "Black Market weapons (engine/bmweapons.js)". Pure rules, no DOM;
// randomness only through the combat's rng. Claude Code's readings are
// marked * (DECISIONS.md, "Black Market weapons, built").
//
// Per-fighter state lives on unit.bm (cleared at Begin Combat):
//   lock { targetId, uid }   Leash Smart Pistol's lock
//   marks { unitId: true }    Bloodhound Rifle's Tags (this shooter's)
//   nanites { by, at, n, pf } Creeper Needler's nanites in this fighter
//   flow                      Hum Blade hits in a row
//   erased                    taken out by the Erasure Beam: nothing left behind
// The fight keeps its mines in state.mines: { id, ownerId, hex, armAt, profile }.
import { withEightAmp } from "./magic8.js"; // the Magic 8 Ball's ×2 Amp
import { WEAPONS, FIRE_RULES } from "./config.js";
import { BM_AMP_ROUNDS, BM_AMP_PER_MILESTONE, BM_ARSENAL_AMP, BM_WEAPONS } from "./bmweapondefs.js";
import { ownsAbility } from "./abilities.js";
import { attributeRating, attributeDice, skillLevel, computeDamage, gunTiming, corePenalty } from "./rules.js";
import { autoCheck } from "./autocheck.js";
import { autoLuck } from "./poolfight.js";
import { hexAt, hexCenter, hexDistance, sameHex, headingDegrees, turnBetween } from "./hexgrid.js";
import { lineOfSight, neighbors, straightHexes, levelGapOk, punchClear } from "./terrain.js";
import { wallsOf, crossings } from "./walls.js";
import { ammoItem } from "./shop.js";
import { characterMilestones } from "./cybernetics.js";
import { signalJammed } from "./fighttricks.js"; // Signal Jam: X-Ray Scope, Leash

export { BM_WEAPONS };
const fmt = (n) => String(Math.round(n * 100) / 100);

// ---------- Amp ----------
// A weapon's own Amp: ×1 + 0.1 per Milestone the owner has seen, a fixed
// number (Wallwalker ×1.5, Erasure Beam ×2), or none (×1). Black Market
// Arsenal (Black Courier) multiplies it by ×1.5 on every Black Market weapon in
// their hands, the ones with no Amp of their own too* (Jason, 2026-12-08: every
// Amp multiplies; it used to add +0.5).
export function weaponAmp(c, w) {
  if (!w?.blackMarket) return 1;
  let amp = w.amp === "milestone" ? 1 + BM_AMP_PER_MILESTONE * characterMilestones(c) : typeof w.amp === "number" ? w.amp : 1;
  if (ownsAbility(c, "bc:black-market-arsenal")) amp *= BM_ARSENAL_AMP;
  return Math.round(amp * 1000) / 1000;
}
// The Amp a shot carries: the weapon's Amp × Amp rounds (×1.25).
export function shotAmp(c, w, ampRound = false) {
  const own = weaponAmp(c, w);
  const value = own * (ampRound ? BM_AMP_ROUNDS : 1);
  const parts = [own !== 1 ? `${w.name} ×${fmt(own)}` : "", ampRound ? `Amp rounds ×${BM_AMP_ROUNDS}` : ""].filter(Boolean);
  return value !== 1 ? { bmAmp: Math.round(value * 10000) / 10000, bmAmpName: parts.join(" · ") } : {};
}
// combat.armAmpFor: the Cybernetic Arm's Amp (own) times the weapon's and the
// rounds' (one combined Amp: the damage show slams it down once).
export function withBmAmp(pf, own = {}) {
  const extra = pf?.bmAmp || 1;
  if (extra === 1) return own;
  const amp = Math.round((own.amp || 1) * extra * 10000) / 10000;
  return { amp, ampName: [own.ampName, pf.bmAmpName].filter(Boolean).join(" · ") };
}

// ---------- ammo: batteries and Amp rounds ----------
// Amp rounds: their own ammo type per ammo type, AMP-<type> (config.js AMMO).
export const ampType = (type) => `AMP-${type}`;
export const isAmpType = (type) => typeof type === "string" && type.startsWith("AMP-");
const ampBox = (c, w) => (w?.ammo && !w.battery ? ammoItem(c, ampType(w.ammo)) : null);
export const ampBoxCount = (c, w) => ampBox(c, w)?.amount || 0;
// How many Amp rounds sit on top of the magazine (they're fired first*).
export const ampLoaded = (g) => Math.max(0, Math.min(g.item.ampRounds || 0, g.item.mag ?? g.mag ?? 0));

// A Reload puts Amp rounds in first, then plain rounds fill the rest*.
// Returns the Amp rounds loaded (g.mag and the item are updated).
export function loadAmpRounds(unit, g) {
  const w = g.weapon;
  const box = ampBox(unit.character, w);
  if (!box || w.battery) return 0;
  const n = Math.min(w.magazine - g.mag, box.amount);
  if (n <= 0) return 0;
  g.mag += n;
  g.item.mag = g.mag;
  g.item.ampRounds = ampLoaded(g) + n;
  box.amount -= n;
  const spent = (unit.character.ammoSpent ||= {});
  spent[box.ammo] = (spent[box.ammo] || 0) + n;
  if (box.amount <= 0) unit.character.items = unit.character.items.filter((i) => i !== box);
  return n;
}
// combat.reloadRounds / needsReload: Amp rounds count as ammo too; a battery never reloads.
export const reloadExtra = (unit, g) => ampBoxCount(unit.character, g.weapon);
export const noReload = (g) => Boolean(g.weapon.battery);

// Begin Combat: batteries are full again, per-fighter state is cleared, and
// what Reset Combat needs is remembered.
export function bmBegin(cb, unit) {
  const c = unit.character;
  unit.bm = {};
  const extra = {};
  for (const item of c.items || []) {
    if (!item.uid || !item.weapon) continue;
    const w = WEAPONS[item.weapon];
    if (w?.battery) item.mag = w.magazine;
    extra[item.uid] = { ampRounds: item.ampRounds || 0, ampSub: item.ampSub ? { ...item.ampSub } : null, mag2: item.mag2 ?? null, mag3: item.mag3 ?? null };
  }
  if (unit.startAmmo) unit.startAmmo.bm = extra;
}
export function bmRestore(unit) {
  delete unit.bm;
  const extra = unit.startAmmo?.bm;
  if (!extra) return;
  for (const item of unit.character.items || []) {
    const e = item.uid && extra[item.uid];
    if (!e) continue;
    if (e.ampRounds) item.ampRounds = e.ampRounds; else delete item.ampRounds;
    if (e.ampSub) item.ampSub = { ...e.ampSub }; else delete item.ampSub;
    if (e.mag2 != null) item.mag2 = e.mag2;
    if (e.mag3 != null) item.mag3 = e.mag3;
  }
}
// The party roster after an encounter: what the fight changed on a weapon.
export function syncWeaponItem(mine, item) {
  for (const key of ["mag2", "mag3", "ampRounds", "ampSub"]) {
    if (item[key] != null) mine[key] = typeof item[key] === "object" ? { ...item[key] } : item[key];
    else delete mine[key];
  }
  if (item.broken) mine.broken = true;
}

// ---------- underbarrel modes (the Hydra has two) ----------
// combat.guns(): the extra guns a rifle carries. The first keeps the old
// uid suffix ":gl" and mag2; the second is ":u3" with mag3.
export function underbarrelViews(item, w, base) {
  const ids = [].concat(w.underbarrel || []);
  return ids.map((id, n) => {
    const sub = WEAPONS[id];
    const key = n === 0 ? "mag2" : `mag${n + 2}`;
    if (item[key] == null) item[key] = sub.magazine;
    const view = {
      get uid() { return item.uid; }, get mag() { return item[key]; }, set mag(v) { item[key] = v; },
      get jammed() { return false; }, get broken() { return item.broken; }, set broken(v) { item.broken = v; },
      get fake() { return item.fake; }, get name() { return item.name; }, get color() { return item.color; },
      get ampRounds() { return item.ampSub?.[key] || 0; }, set ampRounds(v) { item.ampSub = { ...(item.ampSub || {}), [key]: v }; },
    };
    return { ...base, uid: `${item.uid}:${n === 0 ? "gl" : `u${n + 2}`}`, item: view, weapon: sub, mag: item[key] || 0, launcher: true };
  });
}
export const baseUid = (uid) => String(uid).replace(/:(gl|u\d)$/, "");

// ---------- counterfeits ----------
// A counterfeit weapon looks real until it's used: the first time, it falls
// apart (broken for good) and the attack misses. Returns the miss reason or null.
export function bmCounterfeit(cb, unit, g) {
  if (!g?.item?.fake || !g.weapon.blackMarket) return null;
  if (cb.state?.practice) return null; // Practice: a counterfeit isn't found out (free information otherwise)
  if (!g.item.broken) {
    g.item.broken = true;
    const name = g.item.name || g.weapon.name;
    cb.log(`${unit.character.name}'s ${name} was COUNTERFEIT: it falls apart in their hands!`, { kind: "warn", unitId: unit.id });
    cb.emit({ type: "bm-fake", unitId: unit.id, name, uid: baseUid(g.uid) });
  }
  return `the ${g.weapon.name} was counterfeit`;
}

// ---------- sight: Bloodhound's curve, Wallwalker's X-Ray Scope ----------
// A path from hex to hex that never crosses a wall or a closed door: the
// Tagged shot's curve around corners (not through walls). Breadth-first,
// at most `limit` steps.
export function curvedPath(board, from, to, opened = {}, limit = 24) {
  const key = (h) => `${h.col},${h.row}`;
  const seen = new Set([key(from)]);
  let frontier = [from];
  for (let step = 0; step < limit && frontier.length; step += 1) {
    const next = [];
    for (const h of frontier) {
      for (const n of neighbors(board, h)) {
        if (seen.has(key(n))) continue;
        if (!lineOfSight(board, hexCenter(board, h), hexCenter(board, n), opened).clear) continue;
        if (sameHex(n, to)) return step + 1;
        seen.add(key(n));
        next.push(n);
      }
    }
    frontier = next;
  }
  return 0;
}
// combat.sightTo: a Black Market gun's own sight, or null (the usual rules).
export function bmSight(cb, attacker, target, w) {
  if (!w?.blackMarket || !attacker?.pos || !target?.pos) return null;
  const opened = cb.state.openedDoors || {};
  const from = cb.hexOf(attacker);
  const to = cb.hexOf(target);
  if (w.xray && hexDistance(from, to) <= w.xray && !signalJammed(cb, attacker)) {
    const sight = lineOfSight(cb.board, attacker.pos, target.pos, { ...opened, throughWalls: true });
    if (sight.clear) return { ...sight, xray: true };
  }
  if (w.hound && attacker.bm?.marks?.[target.id]) {
    const plain = lineOfSight(cb.board, attacker.pos, target.pos, opened);
    if (plain.clear) return null;
    const steps = curvedPath(cb.board, from, to, opened, Math.max(4, (w.range || 12) * 2));
    if (steps) return { clear: true, reason: null, hex: null, curved: true };
  }
  return null;
}
// availableActions: does any Black Market gun see this person?
export function bmSees(cb, unit, u, guns) {
  return guns.some((g) => g.weapon.blackMarket && (g.weapon.hound || g.weapon.xray) && bmSight(cb, unit, u, g.weapon)?.clear);
}

// ---------- Fire Gun: the plan ----------
// Checks and extras for a Black Market gun's shot. Returns { error } or extra plan fields.
export function bmFirePlan(cb, unit, choice, { g, target, distance, aims, held, fire }) {
  const w = g.weapon;
  if (!w.blackMarket) return {};
  if (w.maxRange != null && Math.round(distance) > w.maxRange) return { error: `The ${w.name} only reaches ${w.maxRange} hexes.` };
  // The X-Ray Scope only works while Aiming*.
  if (w.xray && aims + held < 1 && !lineOfSight(cb.board, unit.pos, target.pos, cb.state.openedDoors || {}).clear) return { error: `Aim at least once to see ${target.character.name} through the wall (X-Ray Scope).` };
  if (choice.sweep && w.sweep) {
    const ids = [...new Set([target.id, ...(Array.isArray(choice.targetIds) ? choice.targetIds : [])])].slice(0, w.sweep.targets);
    if (ids.some((id) => !fire.targets.includes(id))) return { error: "One of those targets isn't in sight." };
    const first = cb.hexOf(target);
    if (ids.some((id) => hexDistance(first, cb.hexOf(cb.unit(id))) > w.sweep.within)) return { error: `Sweep: every target must be within ${w.sweep.within} hexes of ${target.character.name}.` };
    return { sweep: ids };
  }
  return {};
}
// choose(): the fire action is set; a Sweep is one beam over several targets
// (each its own To-Hit, one battery shot), an Erasure Beam remembers its line.
export function bmChooseFire(cb, unit, plan) {
  const a = unit.action;
  const w = plan.gun.weapon;
  if (plan.sweep && plan.sweep.length > 1) Object.assign(a, { sweep: true, bursts: plan.sweep.length, burstIndex: 0, burstTargets: [...plan.sweep] });
  if (w.beam) a.beam = { targetId: plan.target.id, line: straightHexes(cb.board, cb.hexOf(unit), cb.hexOf(plan.target)).map((h) => ({ col: h.col, row: h.row })), broken: false };
}

// ---------- Fire Gun: the shot ----------
// beginResolution, after the round left the magazine. Returns { miss } or { profile }.
export function bmShotProfile(cb, attacker, target, g, a, profile) {
  const w = g.weapon;
  // Rounds this shot used (g.mag is the magazine before it).
  let used = Math.max(0, g.mag - (g.item.mag ?? g.mag));
  // A Sweep is one battery shot for every target in it.
  if (a.sweep && a.paid) { g.item.mag = (g.item.mag || 0) + used; used = 0; }
  let ampRound = false;
  const loaded = Math.max(0, Math.min(g.item.ampRounds || 0, g.mag));
  if (used > 0 && loaded > 0) { ampRound = true; g.item.ampRounds = Math.max(0, loaded - used); }
  if (a.sweep) { if (!a.paid) a.sweepAmp = ampRound; else ampRound = Boolean(a.sweepAmp); a.paid = true; }
  if (a.group || a.suppress) ampRound = Boolean(a.groupAmp); // paid in beginResolution
  let pf = { ...profile, ...shotAmp(attacker.character, w, ampRound) };
  if (!w.blackMarket) return { profile: pf };
  const distance = hexDistance(cb.hexOf(attacker), cb.hexOf(target));
  if (w.maxRange != null && Math.round(distance) > w.maxRange) return { miss: `${target.character.name} is out of the ${w.name}'s ${w.maxRange}-hex reach` };
  pf.bm = { weapon: w.id, critFire: Boolean(w.critFire), sonic: Boolean(w.sonic), nanites: w.nanites || null, hound: Boolean(w.hound), erase: Boolean(w.erase) };
  const st = (attacker.bm ||= {});
  const noDodge = (why) => { pf = { ...pf, ambush: true, ambushAlways: true, bmNoDodge: why }; };
  // Leash: an aimed shot locks on; while the lock holds, shots can't be Dodged
  // (the shot that locks on too*).
  if (w.leash && !signalJammed(cb, attacker)) {
    if ((a.aims || 0) + (a.heldAims || 0) >= 1) {
      if (st.lock?.targetId !== target.id) cb.log(`${attacker.character.name}'s ${w.name} LOCKS ON to ${target.character.name}.`, { kind: "action", unitId: attacker.id });
      st.lock = { targetId: target.id, uid: baseUid(g.uid) };
    }
    if (st.lock?.targetId === target.id) noDodge("Lock");
  }
  // Erasure Beam: still in the line the whole charge → no Dodge.
  if (a.beam && a.beam.targetId === target.id && !a.beam.broken && a.beam.line.some((h) => sameHex(h, cb.hexOf(target)))) noDodge("Beam");
  if (a.sweep && w.sweep) pf = { ...pf, modifier: pf.modifier + w.sweep.toHit, mods: { ...pf.mods, SWEEP: w.sweep.toHit } };
  if (w.sonic) blowDoors(cb, attacker, target, w.maxRange || 2);
  return { profile: pf };
}
// Thunderclap: closed doors within reach in front of the shooter fly open*.
function blowDoors(cb, attacker, target, reach) {
  const opened = (cb.state.openedDoors ||= {});
  const facing = headingDegrees(attacker.pos, target.pos);
  const from = cb.hexOf(attacker);
  let n = 0;
  for (const wall of wallsOf(cb.board)) {
    if (wall.type !== "door" || opened[wall.id]) continue;
    const mid = { x: (wall.a.x + wall.b.x) / 2, y: (wall.a.y + wall.b.y) / 2 };
    const hex = hexAt(cb.board, mid);
    if (!hex || hexDistance(from, hex) > reach) continue;
    if (turnBetween(facing, headingDegrees(attacker.pos, mid)) > 60) continue;
    opened[wall.id] = true;
    n += 1;
  }
  if (n) { cb.log(`The Thunderclap's shockwave blows ${n === 1 ? "a door" : `${n} doors`} open!`, { kind: "warn", unitId: attacker.id }); cb.emit({ type: "door", unitId: attacker.id }); }
}

// A shot at a Drone, after the rounds left the magazine (g.mag is before): the weapon's own Amp and Amp rounds.
export function bmPlainShot(attacker, g, profile) {
  const used = Math.max(0, g.mag - (g.item.mag ?? g.mag));
  const loaded = Math.max(0, Math.min(g.item.ampRounds || 0, g.mag));
  const ampRound = used > 0 && loaded > 0;
  if (ampRound) g.item.ampRounds = Math.max(0, loaded - used);
  return { ...profile, ...shotAmp(attacker.character, g.weapon, ampRound) };
}

// ---------- Fire at Hex (Sunrise, Hydra Grenade, Hornet Swarm) ----------
export function bmRocketPlanError(cb, unit, g) {
  const w = g.weapon;
  if (!w.blackMarket) return null;
  if (w.deploy && unit.deployedUid !== g.uid) return `Set the ${w.name} up first (Deploy).`;
  if (w.roundsPerShot && g.mag < w.roundsPerShot) return `The ${w.name} needs ${w.roundsPerShot} rounds a shot. Reload first.`;
  return null;
}
// beginResolution's rocket branch, after one round left: the rest of the shot's
// rounds, Amp, and the Swarm.
export function bmRocketShot(cb, attacker, g) {
  const w = g.weapon;
  const extra = Math.max(0, (w.roundsPerShot || 1) - 1);
  if (extra) g.item.mag = Math.max(0, (g.item.mag || 0) - extra);
  const used = Math.max(0, g.mag - (g.item.mag ?? g.mag));
  const loaded = Math.max(0, Math.min(g.item.ampRounds || 0, g.mag));
  const ampRound = used > 0 && loaded > 0;
  if (ampRound) g.item.ampRounds = Math.max(0, loaded - used);
  return { ...shotAmp(attacker.character, w, ampRound), ...(w.swarm ? { swarm: { ...w.swarm } } : {}) };
}
// Hornet Swarm (submitRoll): one To-Hit. A hit: every mini-rocket lands within
// 1 hex of the aimed hex; a miss: anywhere in the 60° cone out to it*. Each
// lands like a small rocket (its own blast and damage roll).
export function bmLaunchSwarm(cb, attacker, p, check) {
  const pf = cb.profileOf(p);
  const A = attacker.character;
  const need = pf.targetNumber;
  const hit = Boolean(p.returned) || check.total >= need; // Return to Sender: right on the thrower
  const critical = check.total >= need * 2;
  cb.snowball(attacker, critical);
  const from = cb.hexOf(attacker);
  const aimed = { ...p.targetHex };
  const far = Math.max(1, hexDistance(from, aimed));
  const heading = headingDegrees(attacker.pos, hexCenter(cb.board, aimed));
  const inCone = (h) => {
    const d = hexDistance(from, h);
    return d >= 1 && d <= far && turnBetween(heading, headingDegrees(attacker.pos, hexCenter(cb.board, h))) <= pf.swarm.degrees / 2;
  };
  const near = cb.hexesWithin(aimed, 0, 1);
  const spots = hit ? near : cb.hexesWithin(from, 1, far).filter(inCone);
  cb.log(`${A.name} To-Hit ${check.total} vs ${need}`, { kind: "roll", unitId: A.id });
  cb.log(hit ? (critical ? "The swarm: CRITICAL!" : "The swarm streaks at the target.") : "The swarm scatters across the cone!", { kind: critical ? "crit" : hit ? "hit" : "warn", unitId: A.id });
  const total = pf.swarm.volleys * pf.swarm.per;
  for (let i = 0; i < total; i += 1) {
    const hex = cb.pickHex(spots, aimed);
    const to = hexCenter(cb.board, hex);
    const volley = Math.floor(i / pf.swarm.per);
    const seconds = 0.6 + volley * 0.35 + (i % pf.swarm.per) * 0.08;
    cb.state.rockets.push({
      id: ++cb.state.seq, attackerId: attacker.id, hex, aimedAt: aimed, critical, profile: pf,
      explodeAt: cb.state.time + seconds, stats: { ...(p.attackStats || {}), margin: check.total - need }, swarm: i + 1,
    });
    cb.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...attacker.pos }, to, drift: 0, seconds, zigzag: true });
  }
  cb.log(`${total} mini-rockets in flight.`, { kind: "action", unitId: attacker.id });
  cb.afterAttack(attacker);
  return true;
}
// beginBlast: Sunrise's blast hexes burn.
export function bmBlast(cb, r, w) {
  if (!w?.blackMarket || !w.burnSeconds) return;
  const hexes = cb.hexesWithin(r.hex, 0, (w.splash?.shares?.length || 1) - 1);
  (cb.state.burning ||= []).push({ hexes, until: cb.state.time + w.burnSeconds, sourceId: r.attackerId });
  cb.emit({ type: "burning", hexes, seconds: w.burnSeconds });
}

// ---------- Slash (Hum Blade) ----------
// combat.punchPath: a blade that cuts walls reaches through a wall or door next to you.
export function cutsThrough(cb, attacker, target) {
  if (!attacker?.pos || !target?.pos) return false;
  const blade = cb.guns(attacker).find((g) => g.weapon.cutsWalls && !g.item.broken);
  return Boolean(blade) && hexDistance(cb.hexOf(attacker), cb.hexOf(target)) <= (blade.weapon.reach || 1) && levelGapOk(cb.board, cb.hexOf(attacker), cb.hexOf(target));
}
export function bmSlashProfile(cb, attacker, target, g, profile) {
  const w = g.weapon;
  if (!w.blackMarket) return { profile };
  const fake = bmCounterfeit(cb, attacker, g);
  if (fake) return { miss: fake };
  let pf = { ...profile, ...shotAmp(attacker.character, w, false), bm: { weapon: w.id, flow: Boolean(w.flow) } };
  // Flow: +1d12 for each hit in a row (up to +3d12).
  const flow = Math.min(w.flow?.max || 0, attacker.bm?.flow || 0);
  if (flow) {
    pf = { ...pf, damageDice: [...pf.damageDice, ...Array(flow).fill(w.flow.die)] };
    cb.log(`${attacker.character.name}'s ${w.name} is in Flow: +${flow}d${w.flow.die}.`, { kind: "action", unitId: attacker.id });
  }
  // Cuts through a door or wall in the way (and leaves a hole)*.
  if (w.cutsWalls && !punchClear(cb.board, attacker.pos, target.pos, cb.state.openedDoors || {})) {
    const c = crossings(cb.board, attacker.pos, target.pos, cb.state.openedDoors || {});
    for (const id of c.doors) (cb.state.openedDoors ||= {})[id] = true;
    if (c.blocked) cb.breachWalls(cb.hexOf(target), false);
    cb.log(`The ${w.name} cuts straight through!`, { kind: "warn", unitId: attacker.id });
  }
  return { profile: pf };
}
// dodgeModifier: Deflect (+3 against melee while the Hum Blade is in hand).
export function bmDefense(cb, p) {
  const target = cb.unit(p?.targetId);
  if (!target || !["melee", "punch"].includes(p?.profile?.kind || "punch")) return 0;
  return Math.max(0, ...cb.guns(target).filter((g) => g.drawn && g.weapon.deflect && !g.item.broken).map((g) => g.weapon.deflect));
}

// ---------- after the outcome ----------
export function bmMissed(cb, attacker, target, pf) {
  if (pf?.bm?.flow && attacker.bm?.flow) { attacker.bm.flow = 0; cb.log(`${attacker.character.name} loses the Flow.`, { kind: "action", unitId: attacker.id }); }
}
// landDamage, after the hit landed.
// shielded: a Riot Shield stopped it: only a push still lands (Jason, 2026-12-23).
export function bmAfterHit(cb, attacker, target, p, pf, damage, shielded = false) {
  const b = pf?.bm;
  if (!b) return;
  const A = attacker.character;
  const st = (attacker.bm ||= {});
  if (b.flow) st.flow = Math.min((st.flow || 0) + 1, WEAPONS[b.weapon]?.flow?.max || 3);
  if (b.erase && target.defeated) {
    (target.bm ||= {}).erased = true;
    cb.log(`${target.character.name} is ERASED. Nothing is left behind.`, { kind: "crit", unitId: target.id });
    cb.emit({ type: "erased", unitId: target.id });
  }
  if (target.defeated) return;
  if (b.hound && !shielded && !st.marks?.[target.id]) {
    (st.marks ||= {})[target.id] = true;
    cb.log(`${target.character.name} is TAGGED by ${A.name}'s Bloodhound: those shots curve around cover now.`, { kind: "action", unitId: target.id });
  }
  if (b.critFire && !shielded && p.outcome?.critical) cb.setOnFire(target, Math.max(1, Math.floor((damage?.applied || 0) / FIRE_RULES.perDamage)), attacker.id, pf.whitePhos);
  if (b.sonic) {
    if (!shielded) cb.stagger(target, attacker);
    cb.pushBack(target, attacker.pos, Math.max(1, Math.floor((damage?.applied || 0) / 10)), attacker);
  }
  // Nanites: one infection at a time (a new hit doesn't stack*).
  if (b.nanites && !shielded && !(target.bm?.nanites)) {
    (target.bm ||= {}).nanites = { by: attacker.id, at: cb.state.time + b.nanites.every, n: 1, pf: { ...pf, damageDice: [], fire: undefined } };
    cb.log(`Nanites are in ${target.character.name}'s blood: every ${b.nanites.every}s they get worse, until someone passes a Medical check on them.`, { kind: "warn", unitId: target.id });
    cb.emit({ type: "nanites", unitId: target.id, on: true });
  }
}

// ---------- time: locks, beams, mines, nanites ----------
const moving = (cb) => cb.state.units.some((u) => !u.defeated && u.action?.id === "move" && u.phase === "execution");
export function bmNextDelay(cb) {
  const s = cb.state;
  let best = Infinity;
  for (const u of s.units) {
    const n = u.bm?.nanites;
    if (n && !u.defeated) best = Math.min(best, Math.max(0, n.at - s.time));
  }
  for (const m of s.mines || []) if (m.armAt > s.time) best = Math.min(best, m.armAt - s.time);
  // While someone moves, look again every quarter second (mines, locks, beams)*.
  const watching = (s.mines || []).length || s.units.some((u) => u.bm?.lock || (u.action?.beam && !u.action.beam.broken));
  if (watching && moving(cb)) best = Math.min(best, 0.25);
  return best;
}
export function bmTick(cb) {
  const s = cb.state;
  const t = s.time + 1e-9;
  for (const u of s.units) {
    if (u.defeated) continue;
    // Leash: losing sight drops the lock.
    const lock = u.bm?.lock;
    if (lock) {
      const target = cb.unit(lock.targetId);
      if (!target || target.defeated || !target.pos || !u.pos || !lineOfSight(cb.board, u.pos, target.pos, s.openedDoors || {}).clear) {
        delete u.bm.lock;
        cb.log(`${u.character.name}'s Leash loses its lock.`, { kind: "action", unitId: u.id });
      }
    }
    // Erasure Beam: the target left the line while it charged.
    const beam = u.action?.beam;
    if (beam && !beam.broken && u.phase === "preparation") {
      const target = cb.unit(beam.targetId);
      if (!target?.pos || !beam.line.some((h) => sameHex(h, cb.hexOf(target)))) beam.broken = true;
    }
  }
  // Mines arm, then go off when anyone is on or next to them.
  for (const m of [...(s.mines || [])]) {
    if (m.armAt > t) continue;
    const near = s.units.filter((u) => !u.defeated && u.pos && hexDistance(cb.hexOf(u), m.hex) <= m.trigger);
    // Whoever is already on or next to it when it arms (the one who set it,
    // usually) has to step away and come back to set it off*.
    if (!m.armed) { m.armed = true; m.clear = near.map((u) => u.id); cb.emit({ type: "mine", id: m.id, ownerId: m.ownerId, armed: true }); }
    m.clear = (m.clear || []).filter((id) => near.some((u) => u.id === id));
    const who = near.find((u) => !m.clear.includes(u.id));
    if (!who) continue;
    s.mines = s.mines.filter((x) => x !== m);
    cb.log(`${who.character.name} sets off a Widowmaker Mine!`, { kind: "crit", unitId: who.id });
    cb.emit({ type: "mine", id: m.id, ownerId: m.ownerId, triggered: true, by: who.id });
    s.rockets.push({ id: ++s.seq, attackerId: m.ownerId, hex: { ...m.hex }, aimedAt: { ...m.hex }, critical: false, profile: m.profile, explodeAt: s.time, stats: {}, mine: true });
  }
  // Nanites: 1d6, 2d6 ... up to 6d6, every 5 s.
  for (const u of s.units) {
    const n = u.bm?.nanites;
    if (!n || u.defeated || n.at > t) continue;
    const by = cb.unit(n.by) || u;
    const die = n.pf.bm?.nanites?.die || 6;
    const results = Array.from({ length: n.n }, () => 1 + Math.floor(cb.rng() * die));
    const raw = results.reduce((a, b) => a + b, 0);
    const damage = computeDamage({ raw, strRating: attributeRating(by.character, n.pf.damageAttr), attr: n.pf.damageAttr, critical: false, targetPhase: null, ...withEightAmp(by.character, withBmAmp(n.pf)), joker: ownsAbility(by.character, "joker") });
    cb.dealDamage(by, u, damage, { results, raw, pf: n.pf, critical: false, targetPhase: null, label: `nanites ${n.n}d${die}`, tick: true });
    n.n = Math.min(n.pf.bm?.nanites?.max || 6, n.n + 1);
    n.at += n.pf.bm?.nanites?.every || 5;
  }
}

// ---------- Widowmaker Mine (a Use Item) ----------
export const MINE_ID = "widowmaker-mine";
// finishItemUse: the mine is set on the user's hex.
export function bmItemUsed(cb, unit, r) {
  if (!r?.rule?.mine || r.counterfeit || !unit.pos) return;
  const w = WEAPONS[MINE_ID];
  const profile = { ...cb.gunProfile(unit.character, w, { distance: 0 }), rocket: true, kind: "gun", noPush: Boolean(w.noPush), ...shotAmp(unit.character, w, false) };
  const m = { id: ++cb.state.seq, ownerId: unit.id, hex: { ...cb.hexOf(unit) }, armAt: cb.state.time + w.mine.armSeconds, trigger: w.mine.trigger, profile, armed: false };
  (cb.state.mines ||= []).push(m);
  cb.emit({ type: "mine", id: m.id, ownerId: unit.id, hex: m.hex, set: true });
}
// Who sees a mine: its owner (and the GM).
export const visibleMines = (state, unitId = null) => (state?.mines || []).filter((m) => unitId == null || m.ownerId === unitId);

// ---------- Purge Nanites (an action) ----------
// Someone on your hex (you too) with nanites: INT + Medical against 12*.
export const PURGE = { target: 12, phases: { preparation: { base: 1, attribute: "DEX", skill: "Medical" }, execution: { base: 2, attribute: "INT", skill: "Medical" }, recovery: { base: 1, attribute: "REA", skill: "Composure" } } };
const purgeTargets = (cb, unit) => cb.state.units.filter((u) => !u.defeated && u.pos && u.bm?.nanites && sameHex(cb.hexOf(u), cb.hexOf(unit)));
export function bmActions(cb, unit) {
  const list = [];
  if (unit.pos && purgeTargets(cb, unit).length) list.push({ id: "purge-nanites", label: "Purge Nanites", enabled: true, targets: purgeTargets(cb, unit).map((u) => u.id) });
  return list;
}
export function bmTiming(cb, unit, actionId) {
  return actionId === "purge-nanites" ? gunTiming(unit.character, { phases: PURGE.phases }) : null;
}
export function bmChoosePurge(cb, unit, choice) {
  const targets = purgeTargets(cb, unit);
  const target = targets.find((u) => u.id === choice.targetId) || targets.find((u) => u === unit) || targets[0];
  if (!target) return { ok: false, error: "No one with nanites on your hex." };
  const timing = gunTiming(unit.character, { phases: PURGE.phases });
  unit.action = { id: "purge-nanites", targetId: target.id, timing: { preparation: timing.preparation.seconds, execution: timing.execution.seconds, recovery: timing.recovery.seconds }, detail: timing };
  unit.atb = 0;
  cb.log(`${unit.character.name} → Purge Nanites → ${target === unit ? "themself" : target.character.name}`, { kind: "action", unitId: unit.id });
  return { ok: true };
}
export function bmFinishPurge(cb, unit) {
  const target = cb.unit(unit.action?.targetId);
  if (!target?.bm?.nanites || !sameHex(cb.hexOf(target), cb.hexOf(unit))) { cb.log(`${unit.character.name} can't reach the nanites any more.`, { kind: "warn", unitId: unit.id }); return; }
  const c = unit.character;
  const check = autoCheck(cb.rng, c, "INT", "Medical", { modifier: cb.stimRollMod(unit, null), luck: autoLuck(cb, unit) });
  const { results } = check;
  const ok = check.total >= PURGE.target;
  cb.snowball(unit, cb.critAt(c, check.total, PURGE.target));
  cb.log(`${c.name} INT + Medical ${check.total} vs ${PURGE.target}: ${ok ? `the nanites in ${target.character.name} are purged!` : "the nanites keep working."}`, { kind: ok ? "action" : "warn", unitId: unit.id, detail: [`${results.join(" ")} → kept ${check.kept.join("+")} + Medical ${skillLevel(c, "Medical")}`] });
  if (ok) { delete target.bm.nanites; cb.emit({ type: "nanites", unitId: target.id, on: false }); }
}

