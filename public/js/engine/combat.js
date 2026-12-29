// The combat simulation: Decision ATB, the action Stopwatch
// (Preparation -> Execution -> Recovery), movement, and attack resolution.
//
// The engine owns all game state as plain data (so it can later run on a
// server and sync to phones). It never touches the DOM and never rolls dice:
// the UI rolls the physical dice and hands the results back via submitRoll().
//
// Flow while running:
//   advance(realSeconds) moves combat time forward until something needs a
//   person: a full Decision meter (state.pending.type === "decision") or an
//   attack that needs rolls (state.pending.type === "resolution").
//   Combat time is frozen while anything is pending, except that a PC whose
//   Command Window expired lets everyone else run at 0.2x speed.
import { PRACTICE_RULES, isDummy, refillDummy, practiceSnapshot, practiceRefill } from "./practice.js";
import { fmtDamage } from "./bignum.js";
import { MINI_RULES, GUARD_RULES, COUNTER_RULES, CARRY_RULES, LOOT_RULES, SLEEP_RULES, DETAIN_RULES, DISARM_RULES, CONFIG, ACTIONS, WRESTLE_NEEDS, PRONE_ACTIONS, WEAPONS, GUN_RULES, ARMOR_RULES, ROCKET_RULES, TACKLE_RULES, PRONE_RULES, MECHS, MECH_WEAPONS, MECH_RULES, FIRE_RULES, GRENADES, GRENADE_RULES, ATTACHMENTS, withAttachments, weaponById } from "./config.js";
import {
  actionTiming, courierCut, attributeRating, attributeDice, skillLevel, skillForRolls, gearSkillNames, decisionSpeed, commandWindowSeconds,
  corePenalty, hpThreshold, coreThreshold, resolveOpposed, computeDamage, damageMultipliers, applyDamage, restoreFighter, travelSeconds, moveSpeed, exertionMax,
  canAim, rangePenalty, hexesBetween, aimDice, aimModifier, gunTiming, soloGunTiming, strengthMultiplier, npcMultFor,
  drawSecondsOf, reloadSecondsOf, closeRangeToHit, recoveryOnlyTiming, makeDuelFighter, rollingDice, mechTiming, damageAmp,
  fightSide,
} from "./rules.js";
import { parseArmor } from "./armor.js";
import { tallyDown, tallyCrit, tallyHit } from "./record.js";
import { THE_ONE, usesPracticeRoll, newDiceRun, addThrow, checkOwners, powerAbilityFor, ownsAbility, abilityInfo, brutalOf, brutalName, POWER_PER_EXERTION, STAGGER_SECONDS, POISE_BACK_SECONDS, NPC_GUN_STAGGER, poiseMax, SPRINT, CARNAGE_POINTS, masteryUp, QUICK_CHANGE_SECONDS, ADRENALINE_EXERTION, rerollCost, luckSnowball, luckySevens, clampShowstopper, earlyDecisionPhases, clampStrike, strikeEffects, isPlainStrike, KILLING_EDGE, killingEdgeLevels } from "./abilities.js";
import { checkTotal, damageSum } from "./dice.js";
import { armAmp, cyberCount, targetingEye, CYBER_RULES } from "./cybernetics.js";
import { NINJA_RULES, BLADED, hasHiddenHolsters, hasHeatVision, hasBladeDeflect, isBullet, mendSkin, coreSigned } from "./ninja.js";
import { useItem, usable, useRule, useKey, fightPhases, loseRating, doseCosts, STIM_SECONDS, OVERCLOCK, REDLINE, SECOND_WIND_PER_EXERTION } from "./itemuse.js";
import { hexAt, hexCenter, hexDistance, inBoard, sameHex, distanceInHexes, headingDegrees, turnBetween, SQRT3 } from "./hexgrid.js";
import { spendReverence as spendRev, lastAuto } from "./revglitch.js"; // #68 the Reverence glitch
import { earthTick, nextEarthDelay } from "./earth.js"; // Earth: heals every second
import * as PLF from "./planetfight.js"; // the seven planets
import { momentumPerHex, driftFar } from "./bowlingball.js"; // The Bowling Ball: Momentum Attack and the drift
import { soccerTiming } from "./soccerball.js";
import { throwFar, throwMults } from "./baseball.js"; // Base Ball: throws
import { EYE_BALL, eyeTiming, withEyeAmp } from "./eyeball.js"; // The Eye Ball: the Tripod shot
import { SIX_BALL, spendSix, turnsSix, withSix } from "./sixball.js"; // the Existential 6 Ball
import { eightRoll, withEightAmp } from "./magic8.js"; // the Magic 8 Ball's awards
import { BALL_3, BALL_4, POOL, fameOn, ownsBall } from "./poolballs.js"; // the other pool balls
import * as PF from "./poolfight.js";
import { paintHeights, hasTerrain, planMove, pointAlong, levelGapOk, punchClear, lineOfSight, heightOf, neighbors } from "./terrain.js";
import { straightHexes } from "./terrain.js";
import { segmentsCross } from "./walls.js";
import { DOOR_SECONDS, hasWalls, crossings, addWall, removeWall, cutOpening, addRoom, nearestWall } from "./walls.js";
import { armorTrack, hitArmor, armorLogLine, ARMOR_SLOTS } from "./armor.js";
import { spendExtra, refillExtra, extraLeft } from "./extrastability.js";
import { wornArmor, holsteredGuns, ammoItem, wearItem, autoHolster, wornMech, loadMechRockets, grenadesOf, useGrenade, repairKit } from "./shop.js";
import { droneMethods, isDroneAction } from "./drones.js"; // Drone Shepherd (engine/drones.js)
import { deathSaveMethods } from "./deathsave.js"; // Death saves (engine/deathsave.js)
import { objectMethods } from "./objectcombat.js"; // Hit Object: attacking map objects (engine/objectcombat.js)
import * as Courier from "./couriertricks.js"; // Black Courier: Hot Delivery drops, Smuggler's Pockets
// Black Market weapons: their fight rules. Every hook below says "Black Market weapons".
import * as BM from "./bmweapons.js";
import * as SH from "./huntercombat.js"; // Signal Hunter fight Abilities (engine/huntercombat.js)
import * as MO from "./mapobjects.js"; // map objects: cars, barrels, furniture, cameras, crates (engine/mapobjects.js)
import { noteGear, moveEntry, undoGear } from "./fightgear.js"; // what Reset Combat gives back, what the party keeps
import { autoCheck } from "./autocheck.js";
import * as AF from "./aftermarket.js"; // Black Courier: Aftermarket weapon buffs
import { pinged } from "./ping.js"; // Signal Hunter: Ping
import { addFire, fireAfter } from "./whitephos.js"; // Black Courier: White Phosphorus
import * as ST from "./strikes.js"; // Special Delivery and the Kamikaze Drone: 5 s on their way to a marked hex
import * as CT from "./chaostricks.js"; // Chaos Engineer: Double or Nothing, Critical Mass
import * as UN from "./unseen.js"; // Unseen Movement (Ghostwalker)
import * as FOG from "./fog.js"; // Fog of war (large maps)
import * as FT from "./fighttricks.js"; // Return to Sender, Unobserved, Static Touch, Signal Jam, Wireless Takeover
import * as CS from "./calledshot.js"; // Called Shot (Melee 3 / Firearms 3)
import * as DT from "./dicetricks.js"; // Dice tricks: Second Guess, Weighted Dice, Inverted Outcome, Lucky Glitch, Probability Bend

const HEX_LIMIT = 2; // characters standing on one hex (Jason, 2026-12-23)
const EPS = 1e-9;
export const COMMAND_HOLD_SECONDS = 30;
const PHASES = ["preparation", "execution", "recovery"];

export class Combat {
  // freeForAll: everyone fights everyone; the last one standing wins.
  // Otherwise PCs fight NPCs (teams). PCs keep PC rules either way
  // (Command Window, winning ties).
  // carryOver: HP and Exertion carry over from earlier fights (encounters);
  // otherwise every fight starts fresh (the Explore Features duel).
  constructor({ board, fighters, rng = Math.random, freeForAll = false, carryOver = false }) {
    this.board = board;
    this.rng = rng;
    this.carryOver = carryOver;
    this.listeners = new Set();
    this.state = {
      status: "setup",          // setup | running | ended
      paused: false,            // GM Pause: freezes the clock and Command Windows
      freeForAll: Boolean(freeForAll), // in the state, so the phones know who is on whose side
      time: 0,                  // combat seconds since Begin Combat
      units: fighters.map((character) => newUnit(character)),
      queue: [],                // ready units waiting to decide, in order
      resolutions: [],          // attacks waiting to be rolled, in order
      rockets: [],              // rockets in flight: { hex, explodeAt, … }
      // Mechs on the map (see "Mechs" below): GM set pieces (placed: true)
      // and the ones characters wear (made at Begin Combat).
      mechs: [],
      // Map objects (engine/mapobjects.js): GM set pieces placed in setup.
      objects: [],
      pending: null,            // what the game is waiting on
      victory: null,            // "pc" | "npc" | "draw"
      log: [],
      seq: 0,
      // Shared with phones in snapshots. heights: "col,row" -> level 1-4.
      // walls: straight lines [{ id, a, b, type: "wall" | "door" | "open" }] (see walls.js).
      arena: { cols: board.cols, rows: board.rows, heights: (board.heights ||= {}), walls: (board.walls = Array.isArray(board.walls) ? board.walls : []), objectHeights: (board.objectHeights = {}), terrainVersion: 0 },
      openedDoors: {},          // door ids someone has walked through this fight
      commandWindowBonus: 0,    // GM: extra seconds on every PC's Command Window
    };
  }

  // Spaceship Architect's "Universal Bonus": the GM gives every PC extra
  // seconds to choose (for tables that don't want to rush players). 0-3600.
  // A PC who is choosing right now gets the difference at once.
  setCommandWindowBonus(seconds) {
    const next = Math.max(0, Math.min(3600, Math.round(Number(seconds) || 0)));
    const s = this.state;
    const delta = next - (s.commandWindowBonus || 0);
    s.commandWindowBonus = next;
    const p = s.pending;
    if (delta && p?.type === "decision" && p.commandTotal != null) {
      p.commandTotal = Math.max(0, p.commandTotal + delta);
      p.commandRemaining = Math.max(0, Math.min(p.commandTotal, p.commandRemaining + delta));
    }
    this.emit({ type: "commandBonus", seconds: next });
    return next;
  }

  // The GM's audio switches (Jason, 2026-12-01): the song, music on players' phones, hits and
  // crits on players' phones / on the GM's screen. Kept in the state so every phone gets them.
  setAudio(audio) {
    const a = audio || {};
    this.state.audio = { song: String(a.song || "siege"), musicOnPhones: Boolean(a.musicOnPhones), hitsOnPhones: Boolean(a.hitsOnPhones), hitsOnGm: Boolean(a.hitsOnGm) };
    this.emit({ type: "audio" });
    return this.state.audio;
  }

  // A PC's full Command Window, including the GM's bonus.
  commandWindowFor(character) {
    if (this.state.practice) return null; // Practice (engine/practice.js): no limit, shown as ∞
    return character.team === "pc" ? commandWindowSeconds(character) + (this.state.commandWindowBonus || 0) : null;
  }

  // GM: change the arena size before a fight (setup only). The board object
  // is shared with the map, so both see the new size. Fighters are cleared
  // from the map; the caller places them again.
  setArena({ cols, rows }) {
    if (this.state.status !== "setup") return false;
    this.board.cols = cols;
    this.board.rows = rows;
    this.board.heights = {}; // a new arena starts flat, with no walls
    this.board.walls = [];
    this.board.objectHeights = {};
    this.state.objects = [];
    this.state.openedDoors = {};
    this.state.arena = { floor: this.state.arena?.floor, fog: Boolean(this.state.arena?.fog), cols, rows, heights: this.board.heights, walls: this.board.walls, objectHeights: this.board.objectHeights, terrainVersion: (this.state.arena?.terrainVersion || 0) + 1 };
    for (const unit of this.state.units) unit.pos = null;
    this.emit({ type: "arena", cols, rows });
    return true;
  }

  // GM, setup only: fog of war on this map (engine/fog.js; it only works on a large one).
  setFog(on) {
    if (this.state.status !== "setup") return false;
    this.state.arena = { ...this.state.arena, fog: Boolean(on) };
    this.emit({ type: "fog", on: Boolean(on) });
    return true;
  }

  // GM, setup only: raise (+1) or lower (-1) the given hexes, each once.
  paintTerrain(hexes, delta) {
    if (this.state.status !== "setup") return 0;
    const changed = paintHeights(this.board, hexes, delta);
    if (changed) this.terrainChanged();
    return changed;
  }

  flattenTerrain() {
    if (this.state.status !== "setup" || !hasTerrain(this.board)) return false;
    this.board.heights = {};
    this.terrainChanged();
    return true;
  }

  terrainChanged() {
    this.state.arena = { ...this.state.arena, heights: this.board.heights, walls: this.board.walls, objectHeights: this.board.objectHeights || {}, terrainVersion: (this.state.arena.terrainVersion || 0) + 1 };
    this.emit({ type: "terrain" });
  }

  // GM, setup only: draw a straight wall (or door / doorway) from a to b.
  drawWall(a, b, type = "wall") {
    if (this.state.status !== "setup") return null;
    const id = addWall(this.board, a, b, type);
    if (id) this.terrainChanged();
    return id;
  }

  // GM, setup only: four walls round a rectangle (a house).
  drawRoom(a, b) {
    if (this.state.status !== "setup") return 0;
    const n = addRoom(this.board, a, b);
    if (n) this.terrainChanged();
    return n;
  }

  // GM, setup only: cut a door or doorway (about one hex wide) into a wall.
  cutWall(wallId, point, type) {
    if (this.state.status !== "setup") return false;
    const ok = cutOpening(this.board, wallId, point, type, this.board.radius * 1.3);
    if (ok) this.terrainChanged();
    return ok;
  }

  eraseWall(wallId) {
    if (this.state.status !== "setup") return false;
    const ok = removeWall(this.board, wallId);
    if (ok) this.terrainChanged();
    return ok;
  }

  clearWalls() {
    if (this.state.status !== "setup" || !hasWalls(this.board)) return false;
    this.board.walls = [];
    this.terrainChanged();
    return true;
  }

  // How fast everyone else moves while this fighter's Command Window has run out.
  expiredSpeed(unitId) {
    return ownsAbility(this.unit(unitId)?.character, "slow-panic") ? MINI_RULES.slowPanic : CONFIG.expiredCommandSlowdown;
  }

  // A closed door's extra time (Door Knocker, mini Ability: half).
  doorSeconds(unit) {
    return DOOR_SECONDS * (ownsAbility(unit?.character, "door-knocker") ? MINI_RULES.doorShare : 1);
  }

  // A move's route and cost (null = can't get there: too steep or walled off).
  // A closed door costs 1.5 s, expressed in hexes at this mover's speed.
  planMoveFor(unit, destHex, rocketFeet = false) {
    const doorHexes = this.doorSeconds(unit) * this.moveSpeedOf(unit, rocketFeet) / CONFIG.secondsPerMoveSpeed;
    return planMove(this.board, unit.pos, destHex, skillLevel(unit.character, "Athletics"), { opened: this.state.openedDoors || {}, doorHexes });
  }

  // Can a punch go from one fighter to another? Within 1 level, and no wall
  // or closed door on the line between them. (Reach is checked separately.)
  punchPath(attacker, target) {
    return (levelGapOk(this.board, this.hexOf(attacker), this.hexOf(target)) && punchClear(this.board, attacker.pos, target.pos, this.state.openedDoors || {}))
      || BM.cutsThrough(this, attacker, target); // Black Market weapons: the Hum Blade cuts through doors and walls
  }

  // ---------- guns and hands ----------
  // Guns start every fight in their holsters. unit.hands lists the uids of
  // the guns in hand; a two-handed gun fills both hands.
  guns(unit) {
    const out = [];
    for (const [holster, item] of Object.entries(holsteredGuns(unit.character))) {
      // Attachments (Silencer, Scope, Extended Mag, Tripod) change the gun's stats.
      // Smuggler's Pockets (engine/couriertricks.js): drawn from a hidden pocket in half the time. Signal Jam: no Scope.
      const w = Courier.pocketWeapon(withAttachments(WEAPONS[item.weapon], FT.jamAttachments(this, unit, item.attachments)), holster);
      const drawn = (unit.hands || []).includes(item.uid);
      out.push({ uid: item.uid, holster, item, weapon: w, drawn, mag: item.mag || 0 });
      // An underbarrel launcher (Two-Way Grenade Rifle): its own magazine (mag2).
      // Black Market weapons: the Hydra has two (mag2, mag3); engine/bmweapons.js builds the views.
      if (w.underbarrel) out.push(...BM.underbarrelViews(item, w, { holster, drawn }));
    }
    return out;
  }

  gun(unit, uid) { return this.guns(unit).find((g) => g.uid === uid) || null; }

  handsUsed(unit, exceptUid = null) {
    return this.guns(unit).filter((g) => g.drawn && !g.launcher && g.uid !== exceptUid).reduce((n, g) => n + (g.weapon.hands || 1), 0);
  }

  // The hands it takes to hold it (an underbarrel launcher: its rifle's).
  handsFor(g) { return (g.launcher ? WEAPONS[g.weapon.parent]?.hands : g.weapon.hands) || 1; }

  freeHands(unit) { return Math.max(0, GUN_RULES.hands - this.handsUsed(unit)); }

  // Can this gun be fired (drawing it first if it's holstered)?
  canFire(unit, g) {
    if (!g || g.weapon.kind !== "gun" || g.mag <= 0 || g.item.jammed || g.item.broken) return false;
    // An underbarrel launcher needs its rifle's hands.
    return g.drawn || this.freeHands(unit) >= (g.launcher ? WEAPONS[g.weapon.parent].hands : g.weapon.hands || 1);
  }
  // A melee weapon (Katana) in hand, or with a hand free to draw it.
  canWield(unit, g) {
    // Thunder Maul: needs STR 8 to wield at all.
    if (g?.weapon.needSTR && attributeRating(unit.character, "STR") < g.weapon.needSTR) return false;
    if (g?.item?.broken) return false;
    return Boolean(g && g.weapon.kind === "melee" && (g.drawn || this.freeHands(unit) >= (g.weapon.hands || 1)));
  }

  // A one-handed gun can be held in both hands when the other hand is free
  // (even with no two-hand bonus, it avoids the one-hand penalty).
  canTwoHand(unit, g) {
    return Boolean(g && (g.weapon.hands || 1) === 1 && this.handsUsed(unit, g.uid) === 0);
  }

  // Shots need line of sight, at any distance: no wall or closed door, and
  // no hex in between 2+ levels above the shooter (terrain.js lineOfSight).
  sightTo(attacker, target, w = null) {
    const bm = BM.bmSight(this, attacker, target, w); // Black Market weapons: Tag's curve, the X-Ray Scope
    if (bm) return bm;
    const opened = this.state.openedDoors || {};
    const sight = lineOfSight(this.board, attacker.pos, target.pos, w?.throughWalls ? { ...opened, throughWalls: true } : opened);
    // Smoke Grenade: no line of sight through (or into) its hexes.
    const smoke = (this.state.smoke || []).filter((c) => c.until > this.state.time);
    if (sight.clear && smoke.length && attacker.pos && target.pos && !hasHeatVision(attacker.character) && !pinged(this, attacker)) { // Heat Vision (Cyborg Ninja) sees through smoke
      const path = straightHexes(this.board, attacker.pos, target.pos);
      if (path.some((h) => smoke.some((c) => c.hexes.some((x) => sameHex(x, h))))) return { clear: false, reason: "smoke", hex: null };
    }
    return sight;
  }
  lineOfFire(attacker, target) {
    return this.sightTo(attacker, target).clear;
  }

  drawGun(unit, uid) {
    uid = BM.baseUid(uid); // Black Market weapons: ":gl" and the Hydra's ":u3"
    unit.hands ||= [];
    if (!unit.hands.includes(uid)) unit.hands.push(uid);
    const g = this.gun(unit, uid);
    if (g?.weapon.intimidating && unit.pos) {
      const awed = this.others(unit.id).filter((u) => !u.defeated && u.pos && this.sightTo(u, unit).clear);
      for (const u of awed) if (!(u.intimidatedBy ||= []).includes(unit.id)) u.intimidatedBy.push(unit.id);
      if (awed.length) this.log(`The ${g.weapon.name} gleams: ${awed.map((u) => u.character.name).join(", ")} get ${g.weapon.intimidating} Dodge against it.`, { kind: "action", unitId: unit.id });
    }
    this.log(`${unit.character.name} draws the ${g?.weapon.name || "gun"}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "draw", unitId: unit.id, uid });
  }

  // Put Away (Jason, 2026-12-28: "There was no option to holster a gun to get my hands free"): back where it is carried, in the
  // time it takes to draw. Which one goes first: whatever fills the most hands, then an empty one.
  inHand(unit) {
    return this.guns(unit).filter((g) => g.drawn && !g.launcher && g.uid !== unit.deployedUid)
      .sort((a, b) => this.handsFor(b) - this.handsFor(a) || (a.weapon.kind === "gun" ? Math.min(a.mag, 1) : 1) - (b.weapon.kind === "gun" ? Math.min(b.mag, 1) : 1));
  }
  putAwayGun(unit, uid) {
    if (!unit.hands?.includes(uid)) return; // disarmed meanwhile
    const g = this.gun(unit, uid);
    unit.hands = unit.hands.filter((x) => x !== uid);
    if (unit.heldAim?.uid === uid) unit.heldAim = null;
    this.log(`${unit.character.name} puts the ${g?.weapon.name || "weapon"} away.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "put-away", unitId: unit.id, uid });
  }

  // Putting armor on / taking it off mid-fight: done when its 10 s end.
  finishArmor(unit, a) {
    const c = unit.character;
    const before = c.worn?.[a.slot] ? (c.items || []).find((i) => i.uid === c.worn[a.slot]) : null;
    const result = wearItem(c, a.slot, a.uid || null);
    const item = a.uid ? (c.items || []).find((i) => i.uid === a.uid) : null;
    const text = !result.ok ? `${c.name} couldn't change armor: ${result.error}`
      : item ? `${c.name} puts on the ${item.name}.` : `${c.name} takes off the ${before?.name || "armor"}.`;
    this.log(text, { kind: "action", unitId: unit.id });
    if (result.ok) this.emit({ type: "armor", unitId: unit.id, slot: a.slot, uid: a.uid || null });
  }

  // Fill the magazine from the character's loose rounds of that ammo type.
  // (Revolvers load one round at a time: the Reload's time was set by how
  // many rounds go in.)
  reloadGun(unit, uid) {
    const g = this.gun(unit, uid);
    if (!g) return 0;
    // A jammed gun: reloading clears it.
    if (g.item.jammed) {
      delete g.item.jammed;
      this.log(`${unit.character.name} clears the jam in the ${g.weapon.name}.`, { kind: "action", unitId: unit.id });
    }
    const amp = BM.loadAmpRounds(unit, g); // Black Market weapons: Amp rounds go in first
    const box = ammoItem(unit.character, g.weapon.ammo);
    const n = Math.min(g.weapon.magazine - g.mag, box?.amount || 0);
    if (n > 0) {
      g.item.mag = g.mag + n;
      box.amount -= n;
      // Remembered so the party roster can be charged after the fight.
      const spent = (unit.character.ammoSpent ||= {});
      spent[g.weapon.ammo] = (spent[g.weapon.ammo] || 0) + n;
      if (box.amount <= 0) unit.character.items = unit.character.items.filter((i) => i !== box);
    }
    g.item.fired = g.item.mag === g.weapon.magazine ? 0 : null; // The Last Word counts from a full cylinder
    if (g.weapon.grape) delete g.item.grape; // LeMat: the grapeshot barrel is loaded again
    this.log(`${unit.character.name} reloads the ${g.weapon.name}: ${g.item.mag}/${g.weapon.magazine}${n || amp ? "" : " (no ammo)"}${amp ? ` (${amp} Amp)` : ""}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "reload", unitId: unit.id, uid, mag: g.item.mag });
    return n + amp;
  }

  // Rounds a Reload would load now (`used` more leave the magazine first).
  reloadRounds(unit, g, used = 0) {
    return Math.min(g.weapon.magazine - Math.max(0, g.mag - used), (ammoItem(unit.character, g.weapon.ammo)?.amount || 0) + BM.reloadExtra(unit, g)); // Black Market weapons: + Amp rounds
  }

  // Every one of these is empty and there is nothing to reload with ("no ammo"). A battery just runs out: that stays "empty".
  outOfAmmo(unit, guns) {
    return guns.every((g) => g.mag <= 0) && !guns.some((g) => this.needsReload(unit, g) || BM.noReload(g));
  }
  needsReload(unit, g) {
    if (g.weapon.kind !== "gun" || BM.noReload(g)) return false; // Black Market weapons: a battery never reloads
    if (g.item.jammed) return true;
    return g.mag < g.weapon.magazine && (ammoItem(unit.character, g.weapon.ammo)?.amount || 0) + BM.reloadExtra(unit, g) > 0;
  }

  // ---------- Mechs (Jason, 2026-11-29) ----------
  // A Mech is plain data in state.mechs:
  //   { id, type, name, color, placed, home, pos, pilotId, ownerId, itemUid,
  //     points (its armor; an owned Mech's are the item's own, so damage
  //     stays), rack, spare (rockets), rackReloadAt, mag, magReloadAt }
  // While piloted it sits wherever its pilot is (mechPos).
  newMech(type, { pos, color = null, placed = false, item = null, ownerId = null }) {
    const def = MECHS[type];
    const rockets = item ? Math.max(0, item.rockets ?? def.rockets) : def.rockets;
    const rackMax = MECH_WEAPONS["mech-rockets"].rackVolleys * MECH_WEAPONS["mech-rockets"].perVolley;
    if (item && !Array.isArray(item.points)) item.points = parseArmor(def.armor);
    return {
      id: placed ? `mech-${++this.state.seq}` : `mech-${ownerId}`, type, name: item?.name || def.name, color: item?.color || color || "Grey",
      placed, home: placed ? { ...pos } : null, pos: { ...pos }, pilotId: null, ownerId, itemUid: item?.uid || null,
      points: item ? item.points : parseArmor(def.armor),
      rack: Math.min(rackMax, rockets), spare: Math.max(0, rockets - rackMax), rackReloadAt: null,
      mag: MECH_WEAPONS["mech-minigun"].magazine, magReloadAt: null,
    };
  }

  // GM, setup only: put an empty Mech on a hex as a set piece. A fighter
  // placed on its hex starts the fight inside it.
  placeMech(hex, { type = "titan-mk1", color = null } = {}) {
    if (this.state.status !== "setup" || !inBoard(this.board, hex) || !MECHS[type]) return null;
    if (this.mechAt(hex)) return null;
    const m = this.newMech(type, { pos: hexCenter(this.board, hex), color, placed: true });
    this.state.mechs.push(m);
    this.emit({ type: "mech-placed", mechId: m.id });
    return m.id;
  }
  removeMech(mechId) {
    if (this.state.status !== "setup") return false;
    const before = this.state.mechs.length;
    this.state.mechs = this.state.mechs.filter((m) => m.id !== mechId);
    return this.state.mechs.length < before;
  }

  // ---- Map objects (Jason, 2026-12-07; rules in engine/mapobjects.js) ----
  // GM, setup only. look: an object type (car, red-barrel, propane-tank, table, chair, camera, crate).
  placeMapObject(look, hex) {
    if (this.state.status !== "setup" || !MO.OBJECT_TYPES[look]) return { error: "Not now." };
    const objects = (this.state.objects ||= []);
    const r = MO.placeObject(this.board, objects, look, hex, look === "car" ? 30 : 0, `o${++this.state.seq}`);
    if (!r.error) this.objectsChanged();
    return r;
  }
  // Tap a placed object again: Red Barrel <-> Propane Tank, Table <-> Chair; the rest turn 60°.
  tapMapObject(id) {
    const o = this.mapObject(id);
    if (this.state.status !== "setup" || !o) return false;
    const other = MO.otherLook(o.type);
    if (other) o.type = other; else MO.rotateObject(this.board, this.state.objects, o);
    // A chair turns to face a table next to it*.
    const table = o.type === "chair" && this.state.objects.find((x) => x.type === "table" && hexDistance(x.hex, o.hex) === 1);
    if (table) o.dir = headingDegrees(hexCenter(this.board, o.hex), hexCenter(this.board, table.hex));
    this.objectsChanged();
    return true;
  }
  removeMapObject(id) {
    if (this.state.status !== "setup") return false;
    const o = this.mapObject(id);
    if (!o) return false;
    MO.removeObject(this.state.objects, o);
    this.objectsChanged();
    return true;
  }
  clearMapObjects() {
    if (this.state.status !== "setup" || !(this.state.objects || []).length) return false;
    this.state.objects = [];
    this.objectsChanged();
    return true;
  }
  // GM, setup only: a saved encounter's map (engine/encounterfile.js): raised hexes, walls, objects, Mechs.
  applyLayout({ heights = {}, walls = [], objects = [], mechs = [], fog = false } = {}) {
    if (this.state.status !== "setup") return false;
    this.setFog(fog);
    this.board.heights = Object.fromEntries(Object.entries(heights).filter(([k]) => { const [col, row] = k.split(",").map(Number); return inBoard(this.board, { col, row }); }));
    this.board.walls = walls.map((w, i) => ({ id: `w${i + 1}`, a: { ...w.a }, b: { ...w.b }, type: w.type }));
    this.board.wallSeq = this.board.walls.length;
    this.state.objects = [];
    for (const o of objects) MO.placeObject(this.board, this.state.objects, o.type, o.hex, o.dir, `o${++this.state.seq}`);
    for (const m of mechs) this.placeMech(m.hex, { type: m.type, color: m.color });
    this.objectsChanged();
    return true;
  }
  mapObject(id) { return (this.state.objects || []).find((o) => o.id === id) || null; }
  mapObjectAt(hex) { return MO.objectAt(this.state.objects || [], hex); }
  // The heights they add go on the board (terrain.js heightOf) and to phones.
  objectsChanged() {
    this.board.objectHeights = MO.objectHeightsOf(this.state.objects || []);
    this.terrainChanged();
  }
  // A hit on an object (the GM's Hit button; blasts call it too). Breaking an
  // explosive's last △ sets it off: at once for a direct hit, CHAIN_DELAY
  // seconds of fight time later when a blast did it.
  hitMapObject(id, damage, { byId = null, chained = false, quiet = false } = {}) {
    const o = this.mapObject(id);
    if (!o || this.state.status === "setup") return { effect: "none" };
    const def = MO.OBJECT_TYPES[o.type];
    const amount = Math.max(0, Math.floor(Number(damage) || 0));
    const r = MO.hitObject(o, amount);
    if (r.effect === "none") return r;
    if (!quiet || r.effect !== "nothing") this.log(r.effect === "nothing" ? `The ${def.name} takes ${amount}: not enough to break its △ (${o.triangles.find((t) => !t.broken)?.threshold}).`
      : r.effect === "broke" ? `The ${def.name} takes ${amount}: a △ breaks (${r.left} left).`
      : r.effect === "explode" ? `The ${def.name} takes ${amount}: its last △ breaks!`
      : `The ${def.name} takes ${amount} and breaks.`, { kind: r.effect === "nothing" ? "miss" : "warn" });
    if (r.effect === "destroyed") { MO.explodeObject(o); this.emit({ type: "object-broken", objectId: o.id, at: MO.objectCenter(this.board, o) }); this.objectsChanged(); }
    if (r.effect === "explode") {
      o.primed = true;
      (this.state.rockets ||= []).push({ id: ++this.state.seq, object: o.id, hex: { ...o.hex }, attackerId: byId, explodeAt: this.state.time + (chained ? MO.CHAIN_DELAY : 0) });
      if (chained) this.log(`The ${def.name} goes up in ${MO.CHAIN_DELAY} s!`, { kind: "warn" });
    }
    this.emit({ type: "object-hit", objectId: o.id, effect: r.effect, amount });
    return r;
  }
  // The objects a blast centred on `hex` reaches (shares: the blast's falloff).
  // hex: one hex, or every hex of what blew up (a Car fills two).
  objectsInBlast(hex, shares, exceptId = null) {
    const out = [], from = [].concat(hex);
    for (const o of this.state.objects || []) {
      if (o.id === exceptId || o.primed || !MO.breakable(o)) continue;
      const d = Math.min(...MO.objectHexes(o).flatMap((h) => from.map((x) => hexDistance(h, x))));
      if (d < shares.length) out.push({ id: o.id, distance: d, share: shares[d] });
    }
    return out;
  }
  // A blast's damage on the objects it reached: what a fighter in Decision
  // would take*, ×2 for cars, barrels and propane tanks (Jason, 2026-12-07).
  blastObjects(list, damageFor, byId) {
    for (const v of list || []) {
      const o = this.mapObject(v.id);
      if (!o || o.primed || !MO.breakable(o)) continue;
      const taken = MO.OBJECT_TYPES[o.type].blastTaken || 1;
      this.hitMapObject(o.id, damageFor(v) * taken, { byId, chained: true });
    }
  }
  // An exploding object (a record in state.rockets with object: its id): the
  // dice roll themselves (nobody's attack)*, full on its hexes, half 1 hex away,
  // no Dodge, no Attribute; the fighter's phase multiplier applies.
  objectBlast(r) {
    const o = this.mapObject(r.object);
    if (!o || o.destroyed) return false;
    const def = MO.OBJECT_TYPES[o.type];
    const roll = MO.rollBlast(o, this.rng);
    const raw = roll.raw;
    MO.explodeObject(o);
    delete o.primed;
    for (const h of MO.objectHexes(o)) this.breachWalls(h, false);
    const rule = MO.BLAST_RULES.half;
    const center = MO.objectCenter(this.board, o);
    const fighters = this.state.units.filter((u) => !u.defeated && u.pos).map((u) => {
      const d = Math.min(...MO.objectHexes(o).map((h) => hexDistance(h, this.hexOf(u))));
      return d < rule.shares.length ? { unit: u, distance: d, share: rule.shares[d] } : null;
    }).filter(Boolean);
    const objects = this.objectsInBlast(MO.objectHexes(o), rule.shares, o.id);
    this.emit({ type: "explosion", attackerId: r.attackerId, at: center, hex: o.hex, reach: 1, object: o.id, dice: roll.results });
    this.log(`BOOM! The ${def.name} explodes: ${def.blast.dice}d${def.blast.sides} = ${roll.results.join(" + ")} = ${raw}${fighters.length ? `, catching ${fighters.map((v) => v.unit.character.name).join(", ")}` : ""}.`, { kind: "crit" });
    const pf = { kind: "object-blast", name: def.name, weapon: null, damageDice: roll.results.map(() => roll.sides), damageAttr: null };
    for (const v of fighters) {
      const unit = v.unit;
      if (unit.defeated) continue;
      const phase = this.effectivePhase(unit);
      const damage = computeDamage({ raw, strRating: 1, critical: false, targetPhase: phase, phaseMult: this.phaseDamage(null, unit, phase), blast: v.share });
      const attacker = this.unit(r.attackerId) || unit;
      const hit = this.dealDamage(attacker, unit, damage, { results: roll.results, raw, pf, critical: false, targetPhase: phase, label: `the ${def.name} blast, ${v.distance ? "1 hex away" : "same hex"}` });
      if (hit?.nullified) continue; // it never touched them
      if (!unit.defeated && v.distance > 0) this.pushBack(unit, center, v.distance, attacker);
      if (!unit.defeated && hit?.reachedHp && ["preparation", "execution"].includes(unit.phase) && !unit.awaitingResolution && !unit.finishedExecution) this.interrupt(unit);
    }
    this.blastObjects(objects, (v) => Math.floor(raw * v.share + 1e-9), r.attackerId);
    this.objectsChanged();
    return false;
  }

  mech(id) { return (this.state.mechs || []).find((m) => m.id === id) || null; }
  mechOf(unit) { return unit?.mechId ? this.mech(unit.mechId) : null; }
  inMech(unit) { return Boolean(this.mechOf(unit)); }
  mechPos(m) { const pilot = m.pilotId && this.unit(m.pilotId); return pilot?.pos ? pilot.pos : m.pos; }
  mechHex(m) { return hexAt(this.board, this.mechPos(m)); }
  mechAt(hex) { return (this.state.mechs || []).find((m) => sameHex(this.mechHex(m), hex)) || null; }

  // Two characters per hex, no more (Jason, 2026-12-23). Who counts: everyone standing there. *Not a body on the
  // ground or carried, nor someone only passing over (walking, dashing, coasting, on a cargo Drone).
  // real: where hidden characters really are, for whoever ends up there; a choice goes by what that player sees.
  standingOn(hex, { except = null, real = false } = {}) {
    return this.state.units.filter((u) => {
      const pos = real ? UN.realPos(u) : u.pos;
      return u.id !== except && pos && !u.left && !u.defeated && !u.carriedBy && !this.passingOver(u) && sameHex(hexAt(this.board, pos), hex);
    });
  }
  passingOver(u) {
    const a = u.action;
    if (a?.id === "move" && ["preparation", "execution"].includes(u.phase)) return true;
    if (a?.dash && !a.dash.landed) return true;
    if (a?.coast?.started && !a.coast.stopped && u.phase === "recovery") return true;
    return this.state.units.some((x) => x.action?.id === "ds-lift" && x.action.started && x.action.liftId === u.id);
  }
  hexFull(hex, unit, real = false) {
    return !unit?.defeated && this.standingOn(hex, { except: unit?.id, real }).length >= HEX_LIMIT;
  }

  // A hex nobody else may enter: a Mech fills its hex (Jason), and so do two characters. For a Mech
  // itself, any hex with someone on it is taken too.
  hexBlockedFor(unit, hex, { real = false } = {}) {
    // (Any other Mech: mechAt gives the first one, which may be their own.)
    if ((this.state.mechs || []).some((m) => m.id !== unit.mechId && sameHex(this.mechHex(m), hex))) return "a Mech fills that hex";
    if (this.inMech(unit) && this.state.units.some((u) => u.id !== unit.id && u.pos && sameHex(this.hexOf(u), hex))) return "someone is standing there";
    if (this.hexFull(hex, unit, real)) return "two characters are already there";
    return null;
  }

  // Someone whose move ended on a hex they can't stand on (a Mech's, or anyone's for a Mech) steps to a free one next to it.
  stepOff(unit) {
    if (!unit?.pos || !this.hexBlockedFor(unit, this.hexOf(unit), { real: true })) return null;
    if (unit.detainedBy || unit.detaining) {
      // A hold keeps its two together: the other one there makes room.
      const other = this.standingOn(this.hexOf(unit), { except: unit.id, real: true }).find((u) => !u.detainedBy && !u.detaining);
      return other ? this.stepOff(other) : null;
    }
    const here = this.hexOf(unit), next = this.freeNeighbor(unit, here);
    const free = next && !this.hexBlockedFor(unit, next, { real: true }) ? next : this.roomNear(unit, here); // (a body lying there doesn't count as free for a Mech)
    if (!free) {
      // No empty hex left for a Mech: whoever is under it steps out of its way instead.
      if (this.inMech(unit)) for (const u of this.state.units) if (u.id !== unit.id && u.pos && !u.left && !u.carriedBy && !this.inMech(u) && !this.passingOver(u) && sameHex(this.hexOf(u), here)) this.stepOff(u);
      return null;
    }
    unit.pos = hexCenter(this.board, free);
    this.layoutHex(here);
    this.layoutHex(free);
    return free;
  }

  // Nobody's hex next door is free: the nearest one they may stand on (a person may share a hex, a Mech may not).
  roomNear(unit, from) {
    const ok = this.hexesWithin(from, 1, Infinity).filter((h) => !this.hexBlockedFor(unit, h, { real: true }));
    const easy = (h) => hexDistance(from, h) === 1 && levelGapOk(this.board, from, h) && punchClear(this.board, hexCenter(this.board, from), hexCenter(this.board, h), this.state.openedDoors || {});
    return ok.find(easy) || ok.sort((a, b) => hexDistance(from, a) - hexDistance(from, b))[0] || null;
  }

  // An action that was carrying someone across the map was cut short (interrupted, knocked down, switched): a Move, a
  // Mech's dash, or a Sky Lift. Whoever was on the way settles into the hex they're over.
  settleAfter(unit, a) {
    const who = a?.id === "ds-lift" ? (a.started ? this.unit(a.liftId) : null) : a?.id === "move" || (a?.dash && !a.dash.landed) ? unit : null;
    if (!who?.pos || who.left) return;
    this.layoutHex(this.hexOf(who));
    this.stepOff(who);
  }

  // Begin Combat: worn Mechs come in with their pilots; a fighter standing
  // on a GM's Mech starts inside it.
  setUpMechs() {
    const s = this.state;
    s.mechs = (s.mechs || []).filter((m) => m.placed);
    for (const m of s.mechs) Object.assign(m, { pilotId: null, pos: { ...m.home }, rackReloadAt: null, magReloadAt: null });
    for (const unit of s.units) {
      const item = wornMech(unit.character);
      if (!item || !unit.pos || unit.defeated) continue;
      const hex = this.hexOf(unit);
      if (this.mechAt(hex)) continue; // standing on a GM's Mech: they take that one
      const m = this.newMech(item.mech, { pos: hexCenter(this.board, hex), item, ownerId: unit.id });
      s.mechs.push(m);
    }
    for (const unit of s.units) {
      if (!unit.pos || unit.defeated) continue;
      const m = this.mechAt(this.hexOf(unit));
      if (m && !m.pilotId) this.boardMech(unit, m, { quiet: true });
    }
    // Anyone else left on a Mech's hex steps off it.
    for (const m of s.mechs) {
      for (const u of s.units) if (u.pos && u.id !== m.pilotId && sameHex(this.hexOf(u), this.mechHex(m))) this.stepOff(u);
    }
    for (const u of s.units) this.stepOff(u); // (never more than two on a hex)
  }

  // Someone who joins a running fight wearing a Mech comes in piloting it, as at Begin Combat (not when it's still
  // standing on the map from before they left: they climb back in).
  mechJoins(unit) {
    const s = this.state, item = wornMech(unit.character);
    if (!item || !unit.pos || unit.defeated || unit.mechId || (s.mechs || []).some((m) => m.itemUid && m.itemUid === item.uid)) return;
    const m = this.newMech(item.mech, { pos: hexCenter(this.board, this.hexOf(unit)), item, ownerId: unit.id });
    (s.mechs ||= []).push(m);
    const here = this.hexOf(unit);
    this.boardMech(unit, m, { quiet: true });
    this.layoutHex(here);
    this.stepOff(unit); // a Mech needs a hex of its own
  }

  // Reset Combat: worn Mechs go back to their owners; the GM's go home,
  // repaired and reloaded (they're set pieces).
  resetMechs() {
    const s = this.state;
    s.mechs = (s.mechs || []).filter((m) => m.placed).map((m) => ({ ...this.newMech(m.type, { pos: m.home, color: m.color, placed: true }), id: m.id }));
  }

  // The pilot climbs in.
  boardMech(unit, m, { quiet = false } = {}) {
    const hex = this.mechHex(m);
    m.pilotId = unit.id;
    unit.mechId = m.id;
    unit.prone = false;
    unit.character.mechArmor = m.points;
    unit.pos = hexCenter(this.board, hex);
    if (!quiet) this.log(`${unit.character.name} climbs into the ${m.name}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "mech", unitId: unit.id, mechId: m.id, inside: true });
  }

  // The pilot climbs out onto `hex` (a free hex next to the Mech).
  leaveMech(unit, hex) {
    const m = this.mechOf(unit);
    if (!m) return;
    m.pos = hexCenter(this.board, this.hexOf(unit));
    m.facing = unit.facing || 0; // it stays facing the way it was
    m.pilotId = null;
    unit.mechId = null;
    delete unit.character.mechArmor;
    unit.pos = hexCenter(this.board, hex);
    this.layoutHex(hex);
    this.log(`${unit.character.name} climbs out of the ${m.name}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "mech", unitId: unit.id, mechId: m.id, inside: false });
  }

  // A free hex next to `from` this unit can step onto (no Mech, no one
  // there if they're leaving a Mech, within 1 level, no wall between).
  freeNeighbor(unit, from, prefer = null) {
    const ok = (h) => inBoard(this.board, h) && !this.mechAt(h) && !this.state.units.some((u) => u.id !== unit.id && u.pos && !u.defeated && sameHex(this.hexOf(u), h))
      && levelGapOk(this.board, from, h) && punchClear(this.board, hexCenter(this.board, from), hexCenter(this.board, h), this.state.openedDoors || {});
    if (prefer && hexDistance(from, prefer) === 1 && ok(prefer)) return prefer;
    return neighbors(this.board, from).find(ok) || null;
  }

  // Empty Mechs this unit can climb into: on a hex next to them, within 1
  // level, no wall between.
  enterableMechs(unit) {
    if (!unit.pos || this.inMech(unit)) return [];
    const here = this.hexOf(unit);
    return (this.state.mechs || []).filter((m) => !m.pilotId && hexDistance(here, this.mechHex(m)) <= 1 && levelGapOk(this.board, here, this.mechHex(m)) && punchClear(this.board, unit.pos, this.mechPos(m), this.state.openedDoors || {}));
  }

  // Move Speed: 1 in a Mech, 10 on Rocket Feet.
  moveSpeedOf(unit, rocketFeet = false) {
    if (this.inMech(unit)) return rocketFeet ? MECH_RULES.rocketFeet.speed : MECH_RULES.moveSpeed;
    // Carry Body: half speed with a body (Jason).
    // Move Speed never goes below 1, for any reason (Jason, 2026-12-08), carrying a body included.
    return Math.max(1, moveSpeed(unit.character) * (unit.carrying ? (ownsAbility(unit.character, "pack-mule") ? MINI_RULES.packMuleSpeed : CARRY_RULES.speedShare) : 1));
  }
  // A carried body goes wherever its carrier goes.
  syncCarried() {
    for (const u of this.state.units) {
      if (!u.carrying) continue;
      const body = this.unit(u.carrying);
      if (!body || !u.pos) { u.carrying = null; continue; }
      body.pos = { x: u.pos.x, y: u.pos.y + 0.5 };
    }
  }

  // The Minigun's 60° cone (Claude Code's reading, open for Jason): the Mech
  // turns to aim, so any targets in sight will do as long as they all fit
  // inside one 60° cone from the Mech (no two more than 60° apart).
  coneFits(unit, targets, degrees = MECH_WEAPONS["mech-minigun"].coneDegrees) {
    const headings = targets.map((t) => headingDegrees(unit.pos, t.pos));
    return headings.every((a, i) => headings.every((b, j) => j <= i || turnBetween(a, b) <= degrees + 1e-6));
  }

  // A cone toward the target (Punt Gun 4 hexes, Flamethrower 3): everyone
  // within that many hexes and 30° either side, that the gun can see.
  coneVictims(unit, target, w) {
    const heading = headingDegrees(unit.pos, target.pos);
    const here = this.hexOf(unit);
    const ids = this.others(unit.id).filter((u) => !u.defeated && u.pos && hexDistance(here, this.hexOf(u)) <= w.cone.hexes
      && (sameHex(here, this.hexOf(u)) || turnBetween(heading, headingDegrees(unit.pos, u.pos)) <= w.cone.degrees / 2)
      && this.sightTo(unit, u, w).clear).map((u) => u.id);
    return ids.includes(target.id) ? [target.id, ...ids.filter((id) => id !== target.id)] : ids.length ? ids : [target.id];
  }
  // The Railgun's line: from the shooter through the target, as far as its
  // range; everyone standing in it.
  railLineEnd(unit, target, w) {
    const dx = target.pos.x - unit.pos.x, dy = target.pos.y - unit.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    const reach = SQRT3 * this.board.radius * w.range;
    return { x: unit.pos.x + (dx / len) * reach, y: unit.pos.y + (dy / len) * reach };
  }
  railVictims(unit, target, w) {
    const here = this.hexOf(unit);
    const hexes = straightHexes(this.board, unit.pos, this.railLineEnd(unit, target, w)).filter((h) => inBoard(this.board, h) && !sameHex(h, here));
    const ids = this.others(unit.id).filter((u) => !u.defeated && u.pos && hexes.some((h) => sameHex(h, this.hexOf(u)))).sort((a, b) => hexDistance(here, this.hexOf(a)) - hexDistance(here, this.hexOf(b))).map((u) => u.id);
    return ids.includes(target.id) ? ids : [target.id, ...ids];
  }
  railBreach(unit, target, w) {
    const end = this.railLineEnd(unit, target, w);
    const opened = (this.state.openedDoors ||= {});
    let n = 0;
    for (const wall of this.board.walls || []) {
      if (wall.type === "open" || !segmentsCross(unit.pos, end, wall.a, wall.b)) continue;
      const d = (end.x - unit.pos.x) * (wall.b.y - wall.a.y) - (end.y - unit.pos.y) * (wall.b.x - wall.a.x);
      if (Math.abs(d) < 1e-9) continue;
      const t = ((wall.a.x - unit.pos.x) * (wall.b.y - wall.a.y) - (wall.a.y - unit.pos.y) * (wall.b.x - wall.a.x)) / d;
      const at = { x: unit.pos.x + (end.x - unit.pos.x) * t, y: unit.pos.y + (end.y - unit.pos.y) * t };
      opened[`~b${++this.state.seq}`] = { x: +at.x.toFixed(1), y: +at.y.toFixed(1), r: +(this.board.radius * 0.6).toFixed(1) };
      this.emit({ type: "breach", at, r: this.board.radius * 0.6 });
      n += 1;
    }
    if (n) this.log(`The rail slug punches through ${n} wall${n === 1 ? "" : "s"}!`, { kind: "warn", unitId: unit.id });
  }
  // Breach (Door Kicker): blow open the walls and doors around a hex next to you.
  breachPlan(unit, choice = {}) {
    const g = this.guns(unit).find((x) => x.weapon.breacher && (!choice.gunUid || x.uid === choice.gunUid));
    if (!g) return { ok: false, error: "You need a Door Kicker." };
    if (!this.canFire(unit, g)) return { ok: false, error: g.mag <= 0 ? "The Door Kicker is empty." : "Your hands are full." };
    const hex = choice.targetHex;
    if (!hex || !inBoard(this.board, hex) || hexDistance(this.hexOf(unit), hex) > 1) return { ok: false, error: "Pick your hex or one next to you." };
    const timing = gunTiming(unit.character, g.weapon, { draw: !g.drawn });
    return { ok: true, gun: g, targetHex: { col: hex.col, row: hex.row }, timing };
  }

  // Suppressing Fire's line: the 3 hexes from the shooter toward the target;
  // everyone standing in them (that the gun can see) is shot at.
  suppressLine(unit, target, w) {
    const from = unit.pos;
    const dx = target.pos.x - from.x, dy = target.pos.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const reach = SQRT3 * this.board.radius * w.suppress.length;
    const far = { x: from.x + (dx / len) * reach, y: from.y + (dy / len) * reach };
    const here = this.hexOf(unit);
    const hexes = straightHexes(this.board, from, far).filter((h) => inBoard(this.board, h) && !sameHex(h, here)).slice(0, w.suppress.length);
    const ids = this.others(unit.id).filter((u) => !u.defeated && u.pos && hexes.some((h) => sameHex(h, this.hexOf(u))) && this.sightTo(unit, u, w).clear).map((u) => u.id);
    if (!ids.includes(target.id) && hexes.some((h) => sameHex(h, this.hexOf(target)))) ids.unshift(target.id);
    return ids.length ? { hexes, ids } : null;
  }

  // A Riot Shield facing the attacker (within 60° of where the holder faces),
  // carried and not broken.
  // blast: an explosion is stopped from any side, their own too (Jason, 2026-12-23: turning isn't an action).
  riotShield(target, attacker, blast = false) {
    if (!target?.pos || (!blast && (!attacker?.pos || target === attacker))) return null;
    const g = this.guns(target).find((x) => x.weapon.riotShield && !x.item.broken);
    if (g && blast) return g;
    if (!g || target.facing == null) return null;
    return turnBetween(target.facing, headingDegrees(target.pos, attacker.pos)) <= 60 ? g : null;
  }

  // Decision meter speed (sedated by a Tranquilizer dart: half).
  fillSpeed(unit) {
    if (isDummy(unit)) return 0; // the Training Dummy never acts
    return decisionSpeed(unit.character) * ((unit.sedatedUntil || 0) > this.state.time ? WEAPONS["tranquilizer-rifle"].sedate.factor : 1);
  }
  // Bank Shot (Ricochet Special): a wall within 2 hexes of both of you.
  bankShot(unit, target, w) {
    if (!w?.bankShot) return false;
    const r = SQRT3 * this.board.radius * w.bankShot.hexes;
    return Boolean(nearestWall(this.board, unit.pos, r) && nearestWall(this.board, target.pos, r));
  }

  // ---------- On Fire (FIRE_RULES) ----------
  // unit.fire = { intensity, nextAt, sourceId } while burning.
  // uncapped: from a White Phosphorus weapon (no maximum of 5).
  setOnFire(unit, intensity, sourceId = null, uncapped = false) {
    if (!unit || unit.defeated || intensity <= 0) return;
    const add = addFire(0, Math.floor(intensity), uncapped);
    if (unit.fire) unit.fire.intensity = addFire(unit.fire.intensity, add, uncapped);
    else unit.fire = { intensity: add, nextAt: this.state.time + FIRE_RULES.tickSeconds, sourceId };
    this.log(`${unit.character.name} is ON FIRE! Intensity ${unit.fire.intensity}: ${unit.fire.intensity}d${FIRE_RULES.die} every ${FIRE_RULES.tickSeconds}s (${unit.fire.intensity > FIRE_RULES.max ? "it halves after each burn" : "prone: it dies down faster"}).`, { kind: "warn", unitId: unit.id });
    this.emit({ type: "fire", unitId: unit.id, intensity: unit.fire.intensity });
  }
  nextFireDelay() {
    let best = Infinity;
    // Burning hexes (Incendiary): look every half second while they burn.
    this.state.burning = (this.state.burning || []).filter((b) => b.until > this.state.time + EPS);
    if (this.state.burning.length) best = 0.5 - ((this.state.time + EPS) % 0.5);
    for (const u of this.state.units) if (u.fire && !u.defeated) best = Math.min(best, Math.max(0, u.fire.nextAt - this.state.time));
    return best;
  }
  tickFire() {
    const t = this.state.time + EPS;
    // Anyone standing in a burning hex catches fire (Intensity 1).
    for (const b of this.state.burning || []) {
      if (b.until <= t) continue;
      for (const u of this.state.units) if (!u.defeated && u.pos && !u.fire && b.hexes.some((h) => sameHex(h, this.hexOf(u)))) this.setOnFire(u, 1, b.sourceId);
    }
    for (const unit of this.state.units) {
      const f = unit.fire;
      if (!f || unit.defeated || f.nextAt > t) continue;
      const results = Array.from({ length: f.intensity }, () => 1 + Math.floor(this.rng() * FIRE_RULES.die));
      // Critical Mass: the Chaos Engineer can't take damage in the window; Double or Nothing and its Amp reach fire too.
      const amount = CT.inCriticalMass(unit) ? 0 : CT.chaosFire(this, results.reduce((a, b) => a + b, 0), this.unit(f.sourceId));
      const T = unit.character;
      const before = { ...T.hp };
      const armorBefore = armorTrack(wornArmor(T)).map((pt) => ({ ...pt }));
      const armor = hitArmor(wornArmor(T), amount);
      const six = spendSix(T, armor.broke), shown = six ? { ...T.hp } : before;
      const extraBroke = spendExtra(T, armor.broke);
      const armorLine = armorLogLine(armorBefore, armor);
      const applied = withSix(applyDamage(T.hp, armor.remaining, hpThreshold(T), coreThreshold(T)), six);
      T.hp = applied.hp;
      this.log(`${T.name} burns: ${amount} fire damage (${f.intensity}d${FIRE_RULES.die}: ${results.join("+")})`, {
        kind: "hit", unitId: unit.id,
        detail: [`${armorLine ? `${armorLine} · ` : ""}vs T${hpThreshold(T) ?? 1}: broke ${applied.stabilityLost} ○ ${applied.coreLost} ✕ · ${T.hp.stability}○ ${T.hp.core}✕ left`],
      });
      this.emit({
        type: "damage", attackerId: f.sourceId || unit.id, targetId: unit.id, amount, critical: false, before: shown, after: { ...T.hp }, raw: amount, multipliers: [], kind: "fire",
        armor: armorBefore.length ? { before: armorBefore, broke: armor.broke.map((pt) => ({ slot: pt.slot, index: pt.index, shape: pt.shape, threshold: pt.threshold })), through: armor.through, ...(six ? { six } : {}) } : null,
      });
      if (f.sourceId && f.sourceId !== unit.id) tallyHit(this.state, this.unit(f.sourceId)?.character, amount);
      if (applied.defeated) { this.defeat(unit, f.sourceId); unit.fire = null; continue; }
      f.intensity = fireAfter(f.intensity, unit.prone);
      if (f.intensity <= 0) {
        unit.fire = null;
        this.log(`${T.name}'s fire goes out.`, { kind: "action", unitId: unit.id });
        this.emit({ type: "fire", unitId: unit.id, intensity: 0 });
      } else {
        f.nextAt += FIRE_RULES.tickSeconds;
        this.emit({ type: "fire", unitId: unit.id, intensity: f.intensity });
      }
    }
  }

  // Background reloads (Triple Rockets' rack, the Minigun's magazine).
  nextMechDelay() {
    let best = Infinity;
    for (const m of this.state.mechs || []) for (const at of [m.rackReloadAt, m.magReloadAt]) if (at != null) best = Math.min(best, Math.max(0, at - this.state.time));
    return best;
  }
  tickMechs() {
    const t = this.state.time + EPS;
    const R = MECH_WEAPONS["mech-rockets"];
    for (const m of this.state.mechs || []) {
      if (m.rackReloadAt != null && m.rackReloadAt <= t) {
        m.rackReloadAt = null;
        const n = Math.min(R.perVolley, m.spare, R.rackVolleys * R.perVolley - m.rack);
        if (n > 0) {
          m.rack += n;
          m.spare -= n;
          this.log(`${m.name}: a rocket volley loads (${m.rack} in the rack, ${m.spare} spare).`, { kind: "action", unitId: m.pilotId });
        }
        this.scheduleRackReload(m);
      }
      if (m.magReloadAt != null && m.magReloadAt <= t) {
        m.magReloadAt = null;
        m.mag = MECH_WEAPONS["mech-minigun"].magazine;
        this.log(`${m.name}: the Minigun has reloaded (${m.mag}).`, { kind: "action", unitId: m.pilotId });
      }
    }
  }
  scheduleRackReload(m) {
    const R = MECH_WEAPONS["mech-rockets"];
    if (m.rackReloadAt == null && m.spare > 0 && m.rack < R.rackVolleys * R.perVolley) m.rackReloadAt = this.state.time + R.reloadSeconds;
  }
  // An owned Mech's item keeps its rockets.
  saveMechRockets(m) {
    const owner = m.ownerId && this.unit(m.ownerId);
    const item = owner && (owner.character.items || []).find((i) => i.uid === m.itemUid);
    if (item) item.rockets = m.rack + m.spare;
  }

  // Timings of the Mech's actions (¼ of the pilot's speed-up).
  mechActionTiming(unit, id, opts = {}) {
    const c = unit.character;
    const kept = MECH_RULES.reductionKept;
    if (id === "mech-enter" || id === "mech-exit") return mechTiming(c, MECH_RULES.enterPhases);
    if (id === "mech-rockets") return mechTiming(c, MECH_WEAPONS["mech-rockets"].phases, { kept });
    if (id === "minigun") {
      const w = MECH_WEAPONS["mech-minigun"];
      return mechTiming(c, w.phases, { kept, bursts: w.bursts });
    }
    if (id === "laser") {
      const w = MECH_WEAPONS["mech-sword"];
      return mechTiming(c, w.phases, { kept, ...(opts.dashHex ? { prep: w.dash.seconds, prepCause: "Dash" } : {}) });
    }
    return null;
  }

  // The Mech's own action list (plus Hold in the UI).
  mechActions(unit) {
    const m = this.mechOf(unit);
    const living = this.others(unit.id).filter((u) => !u.defeated && u.pos);
    const R = MECH_WEAPONS["mech-rockets"];
    const G = MECH_WEAPONS["mech-minigun"];
    const inCone = living.filter((u) => this.lineOfFire(unit, u)).sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
    const swordTargets = this.swordTargets(unit, this.hexOf(unit));
    return [
      { id: "move", label: "Move", enabled: true, mech: true },
      { id: "rocket-feet", label: "Rocket Feet", enabled: true, mech: true },
      { id: "mech-rockets", label: "Triple Rockets", enabled: m.rack > 0, note: m.rack > 0 ? undefined : m.rackReloadAt != null ? "loading" : "no rockets", rack: m.rack, spare: m.spare, mech: true },
      { id: "minigun", label: "Minigun", enabled: m.mag >= G.roundsPerBurst && inCone.length > 0, note: m.mag < G.roundsPerBurst ? "reloading" : !inCone.length ? "no one in sight" : undefined, targets: inCone.map((u) => u.id), mag: m.mag, mech: true },
      { id: "laser", label: "Laser Sword", enabled: true, targets: swordTargets.map((u) => u.id), mech: true, note: swordTargets.length ? undefined : "dash to reach" },
      { id: "mech-exit", label: "Exit Mech", enabled: Boolean(this.freeNeighbor(unit, this.hexOf(unit))), note: this.freeNeighbor(unit, this.hexOf(unit)) ? undefined : "no room to climb out", mech: true },
    ];
  }

  // Who the Laser Sword reaches from `hex`: 2 hexes, within 1 level, no wall.
  swordTargets(unit, hex) {
    const from = hexCenter(this.board, hex);
    return this.others(unit.id).filter((u) => !u.defeated && u.pos && hexDistance(hex, this.hexOf(u)) <= MECH_WEAPONS["mech-sword"].reach
      && levelGapOk(this.board, hex, this.hexOf(u)) && punchClear(this.board, from, u.pos, this.state.openedDoors || {}))
      .sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
  }

  // Where a Laser Sword dash may land: up to 5 hexes, a hex the Mech can see
  // and stand on.
  dashOk(unit, hex) {
    const d = MECH_WEAPONS["mech-sword"].dash;
    if (!hex || !inBoard(this.board, hex)) return "Pick a hex on the map.";
    const dist = hexDistance(this.hexOf(unit), hex);
    if (dist > d.hexes) return `The dash reaches ${d.hexes} hexes.`;
    if (dist > 0 && this.hexBlockedFor(unit, hex)) return `You can't land there: ${this.hexBlockedFor(unit, hex)}.`;
    if (dist > 0 && !lineOfSight(this.board, unit.pos, hexCenter(this.board, hex), this.state.openedDoors || {}).clear) return "Something is in the way.";
    return null;
  }

  // The Mech's attack profiles (plain data, like gunProfile).
  mechRocketProfile(character, distance, high) {
    const w = MECH_WEAPONS["mech-rockets"];
    const range = rangePenalty(distance, w.range);
    const mods = {};
    if (range) mods.RNG = -range;
    if (high > 0) mods.HIGH = high;
    return {
      kind: "gun", mech: true, name: w.name, weapon: w.id, toHitAttr: "DEX", skill: "Ordnance", skillShort: "ORD", extraAttr: null, extraDice: [],
      distance, between: hexesBetween(distance), range, high, modifier: -range + Math.max(0, high), mods,
      damageDice: [...w.damageDice], damageAttr: w.damageAttribute, rocket: true, volley: true, targetNumber: w.targetNumber,
    };
  }
  minigunProfile(character, { targets = 1, distance = 1, high = 0, targetProne = false } = {}) {
    const w = MECH_WEAPONS["mech-minigun"];
    const base = w.toHitByTargets[Math.max(1, Math.min(3, targets))];
    const range = rangePenalty(distance, w.range);
    const low = targetProne && distance >= PRONE_RULES.gunMinDistance ? PRONE_RULES.gunToHit : 0;
    const mods = { GUN: base };
    if (range) mods.RNG = -range;
    if (high > 0) mods.HIGH = high;
    if (low) mods.PRONE = low;
    return {
      kind: "gun", mech: true, name: w.name, weapon: w.id, toHitAttr: "DEX", skill: "Ordnance", skillShort: "ORD", extraAttr: null, extraDice: [],
      distance, between: hexesBetween(distance), aims: 0, range, high, modifier: base - range + Math.max(0, high) + low, mods,
      damageDice: [...w.damageDice], damageAttr: w.damageAttribute, separateHits: true, targets,
    };
  }
  swordProfile(character, { dash = false, high = 0 } = {}) {
    const w = MECH_WEAPONS["mech-sword"];
    const up = Math.max(0, high);
    const mods = { BLADE: w.toHit };
    if (dash) mods.DASH = w.dash.toHit;
    if (up) mods.HIGH = up;
    const dice = dash ? Array.from({ length: w.dash.diceFactor }, () => w.damageDice).flat() : [...w.damageDice];
    return {
      kind: "melee", mech: true, name: w.name, weapon: w.id, toHitAttr: "DEX", skill: "Ordnance", skillShort: "ORD", extraAttr: null, extraDice: [],
      modifier: w.toHit + (dash ? w.dash.toHit : 0) + up, mods, high: up, dash,
      damageDice: dice, damageAttr: w.damageAttribute, ignoresShields: true,
    };
  }

  // What an attack on a Mech must reach: 10 + the pilot's Ordnance.
  mechDefense(target) {
    return MECH_RULES.defenseBase + skillLevel(target.character, MECH_RULES.defenseSkill);
  }

  // ---------- events for the UI ----------
  on(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  emit(event) {
    if (event.type === "pending") this.revealForRoll(event.pending);
    // Unseen Movement: damage from anything, or catching fire, shows where they really are
    if ((event.type === "damage" && event.amount > 0) || event.type === "fire") {
      const u = event.type === "fire" ? this.unit(event.unitId) : this.state.units.find((x) => x.id === event.targetId || x.character?.id === event.targetId);
      if (u?.unseen) UN.reveal(this, u, event.type === "fire" ? "fire" : "damage");
    }
    // Fog of war: anyone hurt is found
    if ((event.type === "damage" && event.amount > 0) || event.type === "drone-damage" || event.type === "fire") {
      const id = event.targetId || event.unitId, hurt = this.state.units.find((x) => x.id === id || x.character?.id === id);
      if (hurt && FOG.dormant(this, hurt)) hurt.found = true;
    }
    for (const listener of this.listeners) listener(event);
  }

  // A hidden Attribute a PC is about to roll is unlocked at Rating 1 (its baseline d4) just before the
  // check (Jason, 2026-12-02): To-Hit, Dodge/Defense, and a Punch's STR damage. The player sees the
  // NEW ATTRIBUTE UNLOCKED card first; the clock already waits for the roll. NPCs never trigger it.
  revealForRoll(p) {
    if (p?.type !== "resolution") return;
    const pf = p.profile || null;
    let unit = null;
    let key = null;
    if (/^attack-/.test(p.step)) { unit = this.unit(p.attackerId); key = (pf || this.punchProfile(unit?.character || {}))?.toHitAttr; }
    else if (/^defense-/.test(p.step) && p.targetId) { unit = this.unit(p.targetId); key = this.defenseOf(p)?.attribute; }
    else if (/^damage-/.test(p.step) && (!pf || pf.kind === "punch")) { unit = this.unit(p.attackerId); key = "STR"; }
    const c = unit?.character;
    if (!c || c.team !== "pc" || !key || !c.attributes) return;
    const a = c.attributes[key];
    if (a?.visible) return;
    c.attributes[key] = { ...(a || {}), dice: a?.dice?.length ? a.dice : [4], visible: true };
    this.log(`${c.name} unlocks a new Attribute: ${key}!`, { kind: "system", unitId: unit.id });
    const via = /^attack-/.test(p.step) ? `${(pf?.name || "Punch")} roll` : /^defense-/.test(p.step) ? `${this.defenseOf(p)?.skill || "Dodge"} roll` : "Punch damage";
    this.emit({ type: "attribute-revealed", unitId: unit.id, key, via });
  }

  unit(id) { return this.state.units.find((u) => u.id === id); }
  get freeForAll() { return Boolean(this.state.freeForAll); }
  // Who on their own side a PC's attack is aimed at (the warning before it; Jason, 2026-12-24). None in a free-for-all.
  ownSideTargets(unitId, choice) {
    const unit = this.unit(unitId);
    if (unit?.character.team !== "pc" || this.freeForAll) return [];
    const ids = new Set([choice.targetId, ...(choice.targets || []), ...(choice.targetIds || [])]);
    return this.state.units.filter((u) => u.id !== unitId && ids.has(u.id) && !this.isEnemy(unit, u));
  }
  isEnemy(a, b) { return a.id !== b.id && (this.freeForAll || fightSide(a.character) !== fightSide(b.character)); }
  others(id) { return this.state.units.filter((u) => u.id !== id); }
  hexOf(unit) {
    if (!unit?.pos) return null;
    const hex = hexAt(this.board, unit.pos);
    if (inBoard(this.board, hex)) return hex;
    // Walking along the edge crosses corners of hexes that aren't there: the nearest one that is.
    const d = (h) => { const c = hexCenter(this.board, h); return Math.hypot(c.x - unit.pos.x, c.y - unit.pos.y); };
    return neighbors(this.board, hex).filter((h) => inBoard(this.board, h)).sort((a, b) => d(a) - d(b))[0] || hex;
  }

  log(text, { detail = [], kind = "info", unitId = null } = {}) {
    const entry = { id: ++this.state.seq, t: this.state.time, text, detail, kind, unitId, ...(FOG.secretLine(this, unitId, text) ? { fog: true } : {}) };
    this.state.log.push(entry);
    if (this.state.log.length > 400) this.state.log.shift();
    this.emit({ type: "log", entry });
  }

  // ---------- setup ----------
  place(unitId, hex, { near = false } = {}) {
    if (this.state.status !== "setup" || !inBoard(this.board, hex)) return false;
    const unit = this.unit(unitId);
    if (this.hexFull(hex, unit)) {
      // near: the closest hex with room, for the fight's own starting spots.
      const room = near ? this.hexesWithin(hex, 1, Infinity).filter((h) => !this.hexFull(h, unit)).sort((a, b) => hexDistance(hex, a) - hexDistance(hex, b))[0] : null;
      if (!room) { this.log(`${unit.character.name} can't go there: two characters are already on that hex.`, { kind: "warn", unitId }); return false; }
      hex = room;
    }
    const previous = unit.pos ? this.hexOf(unit) : null;
    unit.pos = hexCenter(this.board, hex);
    this.layoutHex(hex);
    if (previous && !sameHex(previous, hex)) this.layoutHex(previous);
    this.emit({ type: "placed", unitId });
    return true;
  }

  // What the start of a fight gives someone (Begin Combat, or joining in the middle of it).
  startPerks(unit) {
    const c = unit.character;
    PLF.planetStart(this, unit);
    if (repairKit(c)) this.log(`${c.name}'s armor is whole again (Repair Kit).`, { kind: "action", unitId: unit.id });
    // Adrenaline (Ability): +2 Exertion at the start of the fight, up to the maximum.
    if (ownsAbility(c, "adrenaline") && c.exertion.current < c.exertion.max) {
      const before = c.exertion.current;
      c.exertion.current = Math.min(c.exertion.max, before + ADRENALINE_EXERTION);
      this.log(`${c.name}: Adrenaline! +${c.exertion.current - before} Exertion (${c.exertion.current}/${c.exertion.max}).`, { kind: "action", unitId: unit.id });
    }
  }

  canBegin() {
    return this.state.status === "setup" && this.state.units.every((u) => u.pos);
  }

  begin() {
    if (!this.canBegin()) return false;
    const s = this.state;
    s.status = "running";
    s.luck = Math.floor(Math.random() * 1e6); // the 13 and 14 Balls (engine/poolfight.js)
    s.paused = false;
    s.time = 0;
    s.queue = [];
    s.resolutions = [];
    s.rockets = [];
    s.strikes = []; // engine/strikes.js
    s.pings = []; // engine/ping.js
    s.burning = [];
    s.smoke = [];
    s.loose = [];
    s.mines = []; // Black Market weapons: Widowmaker Mines
    s.tally = {}; // engine/record.js
    s.freeze = null; // Counterattack's time freeze
    this.gearLog = []; // engine/fightgear.js
    for (const unit of s.units) delete unit.left;
    FOG.forget(this); FOG.look(this); // Fog of war: who the party can see from the start
    // Cyborg Ninja: Blade Deflect starts at +8, Natural Square Armor is whole again.
    for (const unit of s.units) { delete unit.deflect; mendSkin(unit.character); refillExtra(unit.character); }
    // A Spear thrown last fight is back with its owner.
    for (const unit of s.units) for (const i of unit.character.items || []) delete i.thrown;
    s.pending = null;
    s.victory = null;
    delete s.sevenBall; delete s.flings; // the 7 and 9 Balls
    s.deathChoices = [];
    s.aidChoices = [];
    for (const unit of s.units) { delete unit.deathSave; delete unit.firstAid; delete unit.aidTried; }
    for (const unit of s.units) {
      const c = unit.character;
      // Jason, 2026-11-28: HP and Exertion carry over between fights (resting
      // will refill them later). Encounters keep the party's current values;
      // the Explore Features duel starts everyone fresh.
      if (this.carryOver) {
        c.exertion.max = exertionMax(c);
        c.exertion.current = Math.max(0, Math.min(c.exertion.current ?? c.exertion.max, c.exertion.max));
      } else restoreFighter(c);
      this.startPerks(unit);
      // Guns already owned start the fight holstered (free hips only).
      autoHolster(c);
      delete c.stimThreshold; delete c.sixBall; delete c.marsDowns; // Patchwork and a 6 Ball last one fight
      Object.assign(unit, freshCombatFields(), { pos: unit.pos, facing: unit.facing });
      unit.startHex = unit.pos ? this.hexOf(unit) : null; // the 7 Ball
      // First Off the Line (mini Ability): the Decision meter starts at 30%.
      if (ownsAbility(c, "first-off-the-line")) unit.atb = CONFIG.atbThreshold * (MINI_RULES.firstOffPercent / 100);
      // Remember the start, so Reset Combat (a rematch) can put it back.
      unit.startGear = gearSnapshot(c);
      unit.startVitals = startVitalsOf(c);
      if (s.practice) unit.practiceStart = practiceSnapshot(c); // practice: put back after every action
      // …and the ammo: every magazine and every spare round (Jason, 2026-11-28:
      // "When you click reset combat, reset all the ammo as well").
      // Mech Rockets are loaded outside combat: Begin Combat tops a worn Mech up.
      const mechItem = wornMech(c);
      const loaded = mechItem ? loadMechRockets(c, mechItem) : 0;
      if (loaded) { const spent = (c.ammoSpent ||= {}); spent.MRK = (spent.MRK || 0) + loaded; } // the party's record pays for them after the fight
      unit.startAmmo = {
        mags: Object.fromEntries((c.items || []).filter((i) => i.uid && i.weapon).map((i) => [i.uid, i.mag])),
        mechRockets: Object.fromEntries((c.items || []).filter((i) => i.uid && i.mech).map((i) => [i.uid, i.rockets || 0])),
        boxes: (c.items || []).filter((i) => i.ammo && !i.uid).map((i) => ({ ...i })),
        spent: c.ammoSpent ? { ...c.ammoSpent } : null,
      };
      BM.bmBegin(this, unit); // Black Market weapons: batteries full, Tags and locks cleared
      if (c.hp.core <= 0) unit.defeated = true; // already down from an earlier fight
    }
    this.setUpMechs();
    this.dronesBegin(); // Drone Shepherd (engine/drones.js)
    for (const unit of s.units) this.faceNearestEnemy(unit);
    this.log("COMBAT BEGINS. Decision meters start at 0%.", { kind: "system" });
    this.emit({ type: "begin" });
    return true;
  }

  // ---- Fighters joining or leaving mid-fight (Jason, 2026-11-30: "it needs
  // to be possible for the GM to add or remove characters mid combat").
  // A newcomer lands on a hex with an empty Decision meter, set up like at
  // Begin Combat (without a Mech). Someone who leaves is taken off the map and
  // out of every count (as if down), and can be brought back later.
  join(character, hex) {
    const s = this.state;
    if (!inBoard(this.board, hex)) return { ok: false, error: "Pick a hex on the map." };
    let unit = s.units.find((u) => u.id === character.id);
    if (unit && !unit.left) return { ok: false, error: `${unit.character.name} is already in the fight.` };
    if (unit) { unit.character = character; const had = unit.startVitals && s.status !== "setup" ? Object.fromEntries(ONCE_A_FIGHT.map((k) => [k, unit[k]])) : {}; Object.assign(unit, freshCombatFields(), had); delete unit.left; }
    else { unit = newUnit(character); s.units.push(unit); }
    unit.pos = hexCenter(this.board, hex);
    if (s.status !== "setup") {
      const c = unit.character;
      if (this.carryOver) {
        c.exertion.max = exertionMax(c);
        c.exertion.current = Math.max(0, Math.min(c.exertion.current ?? c.exertion.max, c.exertion.max));
      } else restoreFighter(c);
      for (const i of c.items || []) delete i.thrown;
      // What a fight's start gives: once per fight (not again for someone who left and came back).
      const first = !unit.startVitals;
      if (first) {
        this.startPerks(unit);
        mendSkin(c); refillExtra(c); delete unit.deflect;
        if (ownsAbility(c, "first-off-the-line")) unit.atb = CONFIG.atbThreshold * (MINI_RULES.firstOffPercent / 100);
        this.dronesJoin(unit); // Drone Shepherd: what they came with (for Reset Combat)
      }
      autoHolster(c);
      delete c.stimThreshold; if (first) { delete c.sixBall; delete c.marsDowns; }
      unit.startHex = { col: hex.col, row: hex.row }; // the 7 Ball
      // (someone who left and came back: Reset Combat puts them back to how they first came in)
      if (first) unit.startGear = gearSnapshot(c);
      if (first) unit.startVitals = startVitalsOf(c);
      if (s.practice) unit.practiceStart = practiceSnapshot(c); // practice: put back after every action
      if (first) unit.startAmmo = {
        mags: Object.fromEntries((c.items || []).filter((i) => i.uid && i.weapon).map((i) => [i.uid, i.mag])),
        mechRockets: Object.fromEntries((c.items || []).filter((i) => i.uid && i.mech).map((i) => [i.uid, i.rockets || 0])),
        boxes: (c.items || []).filter((i) => i.ammo && !i.uid).map((i) => ({ ...i })),
        spent: c.ammoSpent ? { ...c.ammoSpent } : null,
      };
      if (first) BM.bmBegin(this, unit); // batteries full
      if (c.hp.core <= 0) unit.defeated = true;
      this.faceNearestEnemy(unit);
    }
    this.layoutHex(hex);
    if (s.status !== "setup") { this.stepOff(unit); this.mechJoins(unit); }
    if (s.status === "running") this.updateVictory();
    this.log(`${unit.character.name} joins the fight.`, { kind: "system", unitId: unit.id });
    this.emit({ type: "joined", unitId: unit.id });
    return { ok: true, unitId: unit.id };
  }

  leave(unitId) {
    const s = this.state;
    const unit = this.unit(unitId);
    if (!unit || unit.left) return { ok: false, error: "They aren't in the fight." };
    // Before the fight starts, they simply go.
    if (s.status === "setup") {
      s.units = s.units.filter((u) => u !== unit);
      this.emit({ type: "left", unitId });
      return { ok: true };
    }
    const hex = unit.pos ? this.hexOf(unit) : null;
    // Nobody stays held, carried or attacked by someone who isn't there.
    if (unit.detaining || unit.detainedBy) this.endDetain(unit, `${unit.character.name} is gone`);
    if (unit.carrying) this.dropBody(unit, `${unit.character.name} is gone`);
    if (unit.carriedBy) { const by = this.unit(unit.carriedBy); if (by) by.carrying = null; unit.carriedBy = null; }
    this.dropGrenade(unit);
    // Out of the Mech they were piloting (it stays on the map, empty).
    const mech = unit.mechId && (s.mechs || []).find((m) => m.id === unit.mechId);
    if (mech) { if (unit.pos) mech.pos = hexCenter(this.board, this.hexOf(unit)); mech.facing = unit.facing || 0; mech.pilotId = null; delete unit.character.mechArmor; }
    Object.assign(unit, { left: true, defeated: true, pos: null, action: null, hold: null, ready: false, awaitingResolution: false, finishedExecution: false, mechId: null });
    s.queue = s.queue.filter((id) => id !== unitId);
    // Attacks they were making, or rolls waiting on them, are dropped.
    const involves = (x) => x && !x.blast && !x.strike && (x.attackerId === unitId || x.targetId === unitId || x.unitId === unitId || x.droneTarget?.ownerId === unitId || (x.invert?.ask || []).includes(unitId));
    const cut = [...s.resolutions.filter(involves), ...(involves(s.pending) && !s.pending.blast ? [s.pending] : [])];
    s.resolutions = s.resolutions.filter((r) => !involves(r));
    if (involves(s.pending) && !s.pending.blast) s.pending = null;
    if (s.pending?.blast && (s.pending.attackerId === unitId || s.pending.targetId === unitId)) { cut.push(s.pending); s.pending = null; }
    s.deathChoices = (s.deathChoices || []).filter((id) => id !== unitId);
    s.aidChoices = (s.aidChoices || []).filter((x) => x.targetId !== unitId);
    delete unit.deathSave;
    // Whoever was attacking them goes on to their Recovery (or the next target of a volley).
    for (const id of new Set(cut.map((r) => r.attackerId))) {
      const u = this.unit(id);
      if (u && u !== unit && !u.defeated && u.awaitingResolution) this.afterAttack(u, { advance: false });
    }
    for (const u of s.units) if (u.firstAid?.targetId === unitId) delete u.firstAid;
    if (hex) this.layoutHex(hex);
    this.log(`${unit.character.name} leaves the fight.`, { kind: "system" });
    this.emit({ type: "left", unitId });
    if (s.status === "running") { this.updateVictory(); this.moveFinishedToRecovery(); this.startNextPending(); }
    return { ok: true };
  }

  // GM Pause stops everything: the combat clock and any Command Window.
  pause() {
    if (this.state.status !== "running" || this.state.paused) return false;
    this.state.paused = true;
    this.log("GM paused the game.", { kind: "warn" });
    this.emit({ type: "paused", paused: true });
    return true;
  }

  resume() {
    if (!this.state.paused) return false;
    this.state.paused = false;
    this.log("GM resumed the game.", { kind: "system" });
    this.emit({ type: "paused", paused: false });
    return true;
  }

  // Hold (Spaceship Architect): on their turn a character can wait. Their
  // meter sits at 99% and stops filling, the turn passes, and the rest of
  // their Command Window is saved for when they Resume.
  hold(unitId) {
    const s = this.state;
    const unit = this.unit(unitId);
    if (s.paused) return { ok: false, error: "The GM has paused the game." };
    if (s.pending?.type !== "decision" || s.pending.unitId !== unitId) return { ok: false, error: "Hold is available on your turn." };
    if (unit.character.holdLocked) return { ok: false, error: "You can't Hold." };
    unit.hold = { commandRemaining: s.pending.expired ? 0 : s.pending.commandRemaining };
    unit.counterReady = false; // Holding gives up a Counterattack's freeze
    unit.ready = false;
    unit.atb = CONFIG.atbThreshold * (CONFIG.holdDecisionPercent / 100);
    s.queue = s.queue.filter((id) => id !== unitId);
    s.pending = null;
    this.log(`${unit.character.name} is holding at ${CONFIG.holdDecisionPercent}%.`, { kind: "action", unitId });
    this.emit({ type: "hold", unitId, holding: true });
    this.startNextPending();
    return { ok: true };
  }

  resumeHold(unitId) {
    const unit = this.unit(unitId);
    if (!unit?.hold) return { ok: false, error: "This character is not holding." };
    unit.commandCarry = unit.hold.commandRemaining;
    unit.hold = null;
    this.log(`${unit.character.name} resumed.`, { kind: "action", unitId });
    this.emit({ type: "hold", unitId, holding: false });
    return { ok: true };
  }

  end() {
    if (this.state.status !== "running") return;
    this.state.status = "ended";
    this.state.paused = false;
    this.state.pending = null;
    // Nobody's clock runs any more: whoever was dying is knocked out*, and nobody is left to choose or roll.
    this.state.deathChoices = [];
    this.state.aidChoices = [];
    for (const unit of this.state.units) {
      if (unit.deathSave) this.log(`${unit.character.name} is knocked out: the fight ended before the death save.`, { kind: "defeat", unitId: unit.id });
      delete unit.deathSave; delete unit.firstAid; delete unit.aidTried;
    }
    // The fight is over: the pilot's sheet goes back to their own armor.
    for (const unit of this.state.units) { delete unit.character.mechArmor; delete unit.character.stimThreshold; delete unit.character.sixBall; delete unit.character.marsDowns; }
    this.log("GM ended combat.", { kind: "system" });
    this.emit({ type: "end" });
  }

  // Put magazines and spare rounds back to how they were at Begin Combat.
  restoreAmmo(unit) {
    const start = unit.startAmmo;
    if (!start) return;
    const c = unit.character;
    for (const item of c.items || []) if (item.uid && item.uid in start.mags) item.mag = start.mags[item.uid];
    for (const item of c.items || []) if (item.uid && start.mechRockets && item.uid in start.mechRockets) item.rockets = start.mechRockets[item.uid];
    c.items = [...(c.items || []).filter((i) => !(i.ammo && !i.uid)), ...start.boxes.map((b) => ({ ...b }))];
    if (start.spent) c.ammoSpent = { ...start.spent }; else delete c.ammoSpent;
    BM.bmRestore(unit); // Black Market weapons: Amp rounds, underbarrel magazines
  }

  reset() {
    const s = this.state;
    s.status = "setup";
    s.paused = false;
    s.time = 0;
    // Grenades thrown, items used, weapons looted or taken: all back (engine/fightgear.js).
    const gear = this.gearLog || [];
    this.gearLog = [];
    undoGear((id) => this.unit(id)?.character || null, gear);
    this.emit({ type: "gear-reset", log: gear });
    for (const unit of s.units) delete unit.left; // someone the GM took out is back for the rematch
    FOG.forget(this);
    s.openedDoors = {}; // a rematch: every door the GM placed is closed again
    s.queue = [];
    s.resolutions = [];
    s.rockets = [];
    s.strikes = []; // engine/strikes.js
    s.pings = []; // engine/ping.js
    s.burning = [];
    s.smoke = [];
    s.loose = [];
    s.mines = []; // Black Market weapons: Widowmaker Mines
    s.tally = {}; // engine/record.js
    s.freeze = null;
    // Cyborg Ninja: Blade Deflect starts at +8, Natural Square Armor is whole again.
    for (const unit of s.units) { delete unit.deflect; mendSkin(unit.character); refillExtra(unit.character); }
    // A Spear thrown last fight is back with its owner.
    for (const unit of s.units) for (const i of unit.character.items || []) delete i.thrown;
    s.pending = null;
    s.victory = null;
    delete s.sevenBall; delete s.flings; // the 7 and 9 Balls
    s.deathChoices = [];
    s.aidChoices = [];
    for (const unit of s.units) { delete unit.deathSave; delete unit.firstAid; delete unit.aidTried; }
    // Jason (2026-12-21): a reset undoes deaths too ("oops, that wasn't supposed to happen"). A death only sticks
    // once the GM goes Back to Lobby. The death saves rolled in this fight don't count either.
    for (const unit of s.units) {
      const c = unit.character, start = unit.startVitals;
      if (!start?.deceased) { delete c.deceased; delete c.diedHow; } // (dead before this fight: still dead)
      if (start) { if (start.deathSaves) c.deathSaves = start.deathSaves; else delete c.deathSaves; }
      if (start?.uses) {
        if (start.reverenceUnlocked || c.reverenceUnlocked) c.reverence = start.reverence;
        if (!start.reverenceUnlocked) delete c.reverenceUnlocked;
        for (const k of SESSION_USES) if (start.uses[k]) c[k] = JSON.parse(JSON.stringify(start.uses[k])); else delete c[k];
      }
    }
    for (const unit of s.units) {
      // A rematch starts as the last fight did (fresh, outside encounters).
      const start = unit.startVitals;
      if (start && this.carryOver) {
        unit.character.hp = { ...start.hp };
        unit.character.exertion.current = start.exertion;
      } else restoreFighter(unit.character);
      this.restoreAmmo(unit);
      restoreGear(unit.character, unit.startGear);
      delete unit.character.mechArmor;
      delete unit.character.stimThreshold; delete unit.character.sixBall; delete unit.character.marsDowns;
      Object.assign(unit, freshCombatFields(), { pos: null, facing: 0 });
    }
    this.resetMechs();
    // Map objects: whole again, where the GM put them.
    this.resetThrownObjects(); // Throw Object (engine/objectcombat.js)
    for (const o of s.objects || []) { for (const t of o.triangles) t.broken = false; delete o.destroyed; delete o.flat; delete o.primed; }
    if ((s.objects || []).length) this.objectsChanged();
    this.dronesReset(); // Drone Shepherd (engine/drones.js)
    Courier.courierReset(this); // Black Courier (engine/couriertricks.js): Hot Delivery drops in the air are paid back
    this.log("Combat reset (HP, Exertion, Reverence, ammo and anyone who died back to how the fight began). GM: drag fighters to new hexes if you like, then Begin Combat.", { kind: "system" });
    this.emit({ type: "reset" });
  }

  // ---------- the clock ----------
  advance(realSeconds, clockScale = 1) {
    const s = this.state;
    if (s.status !== "running" || s.paused || realSeconds <= 0) return;
    if (s.sevenBall) { PF.takeSeven(this); return; } // the 7 Ball: the fight starts over
    if (this.deathWaiting()) return; // Death saves: the GM's choice, or a death save to roll
    if (s.flings?.length && s.pending?.type !== "resolution") PF.takeFling(this); // the 9 Ball: a body flies
    if (this.deathWaiting() || s.sevenBall) return;
    if (s.turnLost) { delete s.turnLost; this.startNextPending(); } // someone went down on their own turn (defeat)
    const pending = s.pending;
    if (pending?.type === "decision" && pending.commandRemaining != null && !pending.expired) {
      // Their phone or the GM's computer dropped out: the Command Window waits, 30 s at most for each turn (Jason,
      // 2026-12-23). windowHeld: set by the page, every frame.
      pending.held = Boolean(this.windowHeld) && (pending.heldSeconds || 0) < COMMAND_HOLD_SECONDS;
      if (pending.held) { pending.heldSeconds = (pending.heldSeconds || 0) + realSeconds; return; }
      const used = Math.min(realSeconds, pending.commandRemaining);
      pending.commandRemaining -= used;
      realSeconds -= used; // only time after expiry moves the clock
      if (pending.commandRemaining <= 1e-9) {
        pending.commandRemaining = 0;
        pending.expired = true;
        const unit = this.unit(pending.unitId);
        this.log(`${unit.character.name}'s Command Window expired.`, { kind: "warn", unitId: unit.id });
        this.emit({ type: "expired", unitId: unit.id });
      }
    }
    if (pending && !(pending.type === "decision" && pending.expired)) return;

    const skipId = pending?.expired ? pending.unitId : null;
    // Slow Panic (mini Ability): 0.1× instead of 0.2× while their window is expired.
    FOG.look(this); // Fog of war
    let dt = realSeconds * clockScale * (skipId ? this.expiredSpeed(skipId) : 1);
    for (let guard = 0; guard < (PLF.pulling(this) ? 4000 : 64) && dt > 0; guard += 1) {
      const next = this.nextEventDelay(skipId);
      if (next > dt) { this.progress(dt, skipId); this.syncCarried(); s.time += dt; this.recoverPoise(dt); FT.tickTricks(this); earthTick(this); PLF.planetTick(this); break; }
      const step = Math.max(next, 0);
      this.progress(step, skipId);
      this.syncCarried();
      s.time += step;
      this.recoverPoise(step);
      dt -= step;
      FOG.look(this); // Fog of war
      if (s.freeze && s.time >= s.freeze.until - EPS) this.endFreeze();
      this.tickMechs(); // background reloads that finish now
      this.tickFire(); // people On Fire burn
      this.tickDrones(); // Drone Shepherd (engine/drones.js): Offense shots
      Courier.courierTick(this); // Black Courier (engine/couriertricks.js): Hot Delivery drops land
      BM.bmTick(this); // Black Market weapons: locks, beams, mines, nanites
      FT.tickTricks(this); // Ghost Eyes: Unobserved
      UN.tickUnseen(this); // Unseen Movement: its time runs out
      earthTick(this); // Earth
      PLF.planetTick(this); // Saturn's ring comes back
      this.tickSleep(); // someone asleep wakes up
      this.tickDeathSaves(); // a death save comes due
      if (this.deathWaiting()) break;
      const due = this.dueUnits(skipId);
      if (skipId && this.state.pending?.expired) this.interruptExpired();
      this.takeDueRockets(); // rockets that land now explode first
      ST.takeDueStrikes(this); // Special Delivery, Kamikaze Drone
      this.processBatch(due);
      if (this.state.pending || this.deathWaiting()) break;
    }
  }

  nextEventDelay(skipId) {
    let best = Math.min(this.nextRocketDelay(), ST.nextStrikeDelay(this), this.nextMechDelay(), this.nextFireDelay(), nextEarthDelay(this), PLF.nextPlanetDelay(this), this.nextDroneDelay() /* Drone Shepherd */, this.nextDeathDelay() /* death saves */, this.nextWakeDelay(), Courier.courierNextDelay(this) /* Hot Delivery */, BM.bmNextDelay(this), UN.nextUnseenDelay(this), this.state.freeze ? Math.max(0, this.state.freeze.until - this.state.time) : Infinity);
    for (const unit of this.activeUnits(skipId)) {
      const frozen = this.staggerLeft(unit); // a Staggered stopwatch waits first
      if (unit.phase === "decision") {
        const speed = this.fillSpeed(unit);
        if (!unit.ready && !unit.hold && speed > 0 && !FOG.dormant(this, unit)) best = Math.min(best, frozen + Math.max(0, (CONFIG.atbThreshold - unit.atb) / speed));
      } else if (PHASES.includes(unit.phase)) {
        best = Math.min(best, frozen + Math.max(0, this.phaseDuration(unit) - unit.elapsed) / PLF.moveRate(this, unit));
      }
    }
    return best;
  }

  // Sprint (Ability): +2 to Dodge while actually running (the sprint's Execution).
  sprinting(unit, phase = unit?.phase) {
    return Boolean(unit?.action?.id === "move" && unit.action.sprint && phase === "execution");
  }

  // The Dodge modifier for the pending attack: the target's phase, plus Sprint.
  dodgeModifier(p = this.state.pending) {
    const target = this.unit(p?.targetId);
    return this.phaseDodge(p) + this.guardBonus(target) + (this.sprinting(target, p?.targetPhase) ? SPRINT.dodge : 0) + this.proneModifier(p) + (target?.recoilDodge || 0) + (p?.profile?.lockOn?.dodge || 0)
      + (p?.profile?.intimidating && (target?.intimidatedBy || []).includes(p.attackerId) ? p.profile.intimidating : 0)
      + (p?.profile?.defense?.bonus || 0)
      + (p?.profile?.kind === "gun" && this.riotShield(target, this.unit(p.attackerId)) ? 3 : 0)
      + (this.guns(target || { character: {} }).some((g) => g.drawn && g.weapon.heldDefense) ? 2 : 0) + (p?.targetPhase === "recovery" ? WEAPONS[target?.action?.weapon]?.recoveryDodge || 0 : 0)
      + this.stimRollMod(target, p?.defense)
      + this.overwatchMod(target) // Drone Shepherd (engine/drones.js): Overwatch
      + BM.bmDefense(this, p) // Black Market weapons: Deflect
      + this.bladeDeflect(p) // Cyborg Ninja: Blade Deflect
      + SH.habitsDodge(target, p?.attackerId) // Signal Hunter: Habits
      + FT.unobservedDodge(this, target, p); // Ghost Eyes: Unobserved
  }

  // The stopwatch-phase part of a defense roll. Guarding (Guard Up) is all
  // you're doing, so its Execution has no −2 (Claude Code's call).
  phaseDodge(p = this.state.pending) {
    return this.phaseDodgeFor(this.unit(p?.targetId), p?.targetPhase);
  }
  // A unit's phase modifier on defense. Mini Abilities: Committed (no −2 in
  // Execution), Coiled (+2 in Preparation).
  phaseDodgeFor(unit, phase) {
    if (this.guarding(unit, "execution") && phase === "execution") return 0;
    const base = CONFIG.dodgeModifierByPhase[phase] ?? 0;
    if (phase === "execution" && base < 0 && ownsAbility(unit?.character, "committed")) return 0;
    if (phase === "preparation" && ownsAbility(unit?.character, "coiled")) return base + MINI_RULES.coiledDefense;
    return base;
  }
  // Recovery sets the highest defense die aside (Quick Recovery, mini Ability: it doesn't).
  dropsHighDie(unit, phase) {
    return (phase === "recovery" && !ownsAbility(unit?.character, "quick-recovery")) || SH.counterReadOn(this, unit); // Signal Hunter: Counter-Read
  }
  // The stopwatch-phase damage multiplier. Mini Abilities: Thick Hide (the
  // target's Preparation ×1.25), Opportunist (the attacker's hits on
  // Recovery ×2.25).
  phaseDamage(attacker, target, phase) {
    const base = CONFIG.damageMultiplierByPhase[phase] ?? 1;
    if (phase === "preparation" && ownsAbility(target?.character, "thick-hide")) return Math.min(base, MINI_RULES.thickHidePrep);
    if (phase === "recovery" && ownsAbility(attacker?.character, "opportunist")) return Math.max(base, MINI_RULES.opportunistRecovery);
    return base;
  }

  // ---- Guard Up and Counterattack (Jason, 2026-12-01) ----
  // In Guard Up (its Preparation or Execution; phase: just that one).
  guarding(unit, phase = null) {
    return Boolean(unit && !unit.defeated && unit.action?.id === "guard-up" && (phase ? unit.phase === phase : ["preparation", "execution"].includes(unit.phase)));
  }
  // Guard Up's bonus right now: (Dodge x 2) + 3, full for 1 s, then −1 every 0.5 s.
  guardBonus(unit) {
    if (!this.guarding(unit, "execution")) return 0;
    const g = GUARD_RULES;
    const full = skillLevel(unit.character, "Dodge") * g.perDodge + g.flat;
    const drops = unit.elapsed > g.fullSeconds ? Math.floor((unit.elapsed - g.fullSeconds) / g.dropEvery + 1e-9) : 0;
    return Math.max(0, full - drops);
  }
  // For the attack windows' Dodge preview: Guard Up's bonus, minus the
  // Execution −2 it doesn't get.
  guardShift(unit, phase) {
    return this.phaseDodgeFor(unit, phase) - (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (phase === "execution" ? this.guardBonus(unit) : 0);
  }
  guardTiming() {
    const g = GUARD_RULES;
    const part = (seconds) => ({ seconds, base: seconds, reduction: 0, causes: seconds ? ["Guard Up (fixed)"] : [] });
    return { preparation: part(g.prepSeconds), execution: part(g.execSeconds), recovery: part(g.recoverySeconds), total: g.prepSeconds + g.execSeconds + g.recoverySeconds };
  }
  // Knocked down, pushed back or Detained: Guard Up ends early.
  endGuard(unit, why) {
    if (!this.guarding(unit)) return;
    this.log(`${unit.character.name}'s Guard Up ends (${why}).`, { kind: "warn", unitId: unit.id });
    this.state.queue = this.state.queue.filter((id) => id !== unit.id);
    this.toDecision(unit, 0);
    this.emit({ type: "guard", unitId: unit.id, on: false });
  }
  // Counterattack is offered: a melee attack against someone in Guard Up's
  // Execution critically fails, and it isn't itself a counterattack.
  counterOffered(attacker, target, pf, outcome) {
    return Boolean(outcome?.criticalFailure && COUNTER_RULES.meleeKinds.includes(pf.kind) && ownsAbility(target.character, "counterattack")
      && this.guarding(target, "execution") && this.state.freeze?.unitId !== attacker.id && !attacker.counterReady);
  }
  // The guard answers: true = Counterattack (Guard Up ends, they act now),
  // false = Keep Guarding.
  answerCounter(accept) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || p.step !== "counter") return { ok: false, error: "No Counterattack to take." };
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    if (accept) {
      this.log(`${target.character.name}: COUNTERATTACK! Guard Up ends and they act at once. Start with a melee attack to freeze time for ${COUNTER_RULES.freezeSeconds}s.`, { kind: "crit", unitId: target.id });
      this.toDecision(target, CONFIG.atbThreshold);
      target.counterReady = true;
      // They go first.
      this.state.queue = [target.id, ...this.state.queue.filter((id) => id !== target.id)];
      this.emit({ type: "counter", unitId: target.id, attackerId: attacker.id });
    } else this.log(`${target.character.name} keeps guarding.`, { kind: "action", unitId: target.id });
    if (this.sidestepHexes(target).length) {
      p.step = "sidestep";
      this.emit({ type: "pending", pending: p });
      return { ok: true };
    }
    this.afterAttack(attacker);
    return { ok: true };
  }
  // The counterattacker started with a melee attack: everyone else's ATB stops.
  startFreeze(unit) {
    this.state.freeze = { unitId: unit.id, until: this.state.time + COUNTER_RULES.freezeSeconds };
    this.log(`Time freezes for everyone but ${unit.character.name} (${COUNTER_RULES.freezeSeconds}s). They can attack, but not move.`, { kind: "crit", unitId: unit.id });
    this.emit({ type: "freeze", unitId: unit.id, seconds: COUNTER_RULES.freezeSeconds });
  }
  endFreeze() {
    const f = this.state.freeze;
    if (!f) return;
    this.state.freeze = null;
    this.log("Time flows again.", { kind: "action", unitId: f.unitId });
    this.emit({ type: "freeze-end", unitId: f.unitId });
  }
  // Frozen by someone's Counterattack (seconds left), or 0.
  frozenLeft(unit) {
    const f = this.state.freeze;
    return f && unit && f.unitId !== unit.id ? Math.max(0, f.until - this.state.time) : 0;
  }

  // Prone (Tackle): −4 Defense against Melee (Punch, Slash).
  proneModifier(p = this.state.pending) {
    const target = this.unit(p?.targetId);
    const kind = p?.profile?.kind || "punch";
    return target?.prone && (kind === "punch" || kind === "melee") ? (ownsAbility(target.character, "low-guard") ? MINI_RULES.lowGuardMelee : TACKLE_RULES.proneMeleeDefense) : 0;
  }

  // The defence a pending attack is rolled against (Tackle: DEX + Composure).
  defenseOf(p = this.state.pending) {
    return p?.profile?.defense || { attribute: "REA", skill: "Dodge", short: "DDG" };
  }

  // Tackle needs Brawn 2 (Jason).
  canTackle(unit) {
    return skillLevel(unit.character, TACKLE_RULES.needsSkill) >= TACKLE_RULES.needsLevel;
  }

  // The Prone action unlocks at DEX Rating 3 (Jason).
  canGoProne(unit) {
    return attributeRating(unit.character, "DEX") >= PRONE_RULES.unlockDEX;
  }

  // Knock a character down (Tackle). `interrupt`: their action is cancelled too.
  knockProne(unit, { interrupt = false } = {}) {
    if (!unit || unit.defeated) return;
    if (this.inMech(unit)) { if (interrupt && !unit.awaitingResolution && !unit.finishedExecution) this.interrupt(unit); return; } // Mechs can't go prone
    if (unit.action?.id === "move" && !interrupt && !this.inMech(unit)) this.stopMove(unit.id); // nobody keeps walking on the ground
    if (unit.carrying) this.dropBody(unit, `${unit.character.name} falls`);
    unit.prone = true;
    if (interrupt && !unit.awaitingResolution && !unit.finishedExecution) {
      this.state.queue = this.state.queue.filter((id) => id !== unit.id);
      this.interrupt(unit);
    }
    this.endGuard(unit, "knocked down");
    this.log(`${unit.character.name} is knocked prone! (${ownsAbility(unit.character, "low-guard") ? "" : `−${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee; `}Stand Up before moving)`, { kind: "warn", unitId: unit.id });
    this.emit({ type: "prone", unitId: unit.id, prone: true });
  }

  // Stagger (Ability): seconds of combat time this unit's stopwatch (or
  // Decision meter) still stands still.
  staggerLeft(unit) {
    const stagger = unit.staggerUntil != null ? Math.max(0, unit.staggerUntil - this.state.time) : 0;
    return Math.max(stagger, this.frozenLeft(unit)); // Counterattack's freeze stops it too
  }

  // Stagger a unit: their stopwatch stops for STAGGER_SECONDS (stacks).
  stagger(unit, byUnit, seconds = STAGGER_SECONDS) {
    const staggered = seconds === STAGGER_SECONDS;
    if (staggered && ownsAbility(unit.character, "shrug-it-off")) seconds = MINI_RULES.shrugStagger; // mini Ability
    const from = Math.max(this.state.time, unit.staggerUntil ?? 0);
    unit.staggerUntil = from + seconds;
    this.log(`${unit.character.name} is ${staggered ? "Staggered" : "Stunned"}! Their ${unit.phase === "decision" ? "Decision meter" : "stopwatch"} stops for ${seconds}s.`, { kind: "warn", unitId: unit.id });
    this.emit({ type: "stagger", unitId: unit.id, byId: byUnit?.id, seconds });
  }

  activeUnits(skipId) {
    return this.state.units.filter((u) => !u.defeated && u.id !== skipId && !u.awaitingResolution && !u.finishedExecution);
  }

  progress(dtAll, skipId) {
    if (dtAll <= 0) return;
    for (const unit of this.activeUnits(skipId)) {
      // A Staggered unit's time doesn't count until the Stagger ends.
      const dt = dtAll - Math.min(dtAll, this.staggerLeft(unit));
      if (dt <= 0) continue;
      if (unit.phase === "decision") {
        if (!unit.ready && !unit.hold && !FOG.dormant(this, unit)) unit.atb = Math.min(CONFIG.atbThreshold, unit.atb + this.fillSpeed(unit) * dt);
      } else if (PHASES.includes(unit.phase)) {
        unit.elapsed = Math.min(this.phaseDuration(unit), unit.elapsed + dt * PLF.moveRate(this, unit)); // (Jupiter)
        if (unit.action?.id === "move" && unit.phase === "execution") { const prev = unit.pos && { ...unit.pos }; this.updateMovePosition(unit); UN.moveStep(this, unit, prev); }
        if (unit.action?.dash && unit.phase === "preparation") this.updateDash(unit);
        if (unit.action?.id === "ds-lift" && unit.phase === "execution") this.updateLift(unit); // Drone Shepherd (engine/drones.js): Sky Lift
        // Anticipation (Ability): the Decision meter fills early (not on a Move,
        // which already arrives with a full meter).
        if (unit.action?.id !== "move" && earlyDecisionPhases(unit.character).includes(unit.phase)) {
          unit.preFill = Math.min(CONFIG.atbThreshold, (unit.preFill || 0) + this.fillSpeed(unit) * dt);
        }
        if (unit.phase === "recovery" && unit.action?.coast) this.coast(unit, dt);
      }
    }
  }

  dueUnits(skipId) {
    return this.activeUnits(skipId).filter((unit) => {
      if (unit.phase === "decision") return !unit.ready && !unit.hold && unit.atb >= CONFIG.atbThreshold - EPS && !FOG.dormant(this, unit);
      if (PHASES.includes(unit.phase)) return unit.elapsed >= this.phaseDuration(unit) - EPS;
      return false;
    });
  }

  phaseDuration(unit) {
    const a = unit.action;
    // Minigun: Execution is three bursts; each ends a resolution of its own.
    if (a?.bursts > 1 && unit.phase === "execution") return (a.timing.execution / a.bursts) * ((a.burstIndex || 0) + 1);
    return a?.timing?.[unit.phase] ?? 0;
  }

  // Laser Sword dash: the Mech flies to its landing hex during the extra
  // seconds at the start of Preparation.
  updateDash(unit, now = false) {
    const d = unit.action.dash;
    const f = now ? 1 : Math.min(1, unit.elapsed / Math.max(0.01, d.seconds));
    unit.pos = { x: d.from.x + (d.to.x - d.from.x) * f, y: d.from.y + (d.to.y - d.from.y) * f };
    if (f >= 1 && !d.landed) {
      d.landed = true;
      this.layoutHex(hexAt(this.board, d.to));
      const off = this.stepOff(unit);
      if (off) d.to = { ...unit.pos };
      this.log(`${unit.character.name}'s Mech lands from its dash.`, { kind: "move", unitId: unit.id });
    }
  }

  // Simultaneous events: PC first, then shorter Execution, shorter
  // Preparation, higher REA, then a fair coin.
  orderSimultaneous(units) {
    const coin = new Map(units.map((u) => [u.id, this.rng()]));
    const exec = (u) => u.action?.timing?.execution ?? Infinity;
    const prep = (u) => u.action?.timing?.preparation ?? Infinity;
    return [...units].sort((a, b) =>
      (a.character.team === "pc" ? 0 : 1) - (b.character.team === "pc" ? 0 : 1)
      || exec(a) - exec(b)
      || prep(a) - prep(b)
      || attributeRating(b.character, "REA") - attributeRating(a.character, "REA")
      || coin.get(a.id) - coin.get(b.id));
  }

  processBatch(due) {
    const batchId = ++this.state.seq;
    for (const unit of this.orderSimultaneous(due)) {
      if (unit.defeated) continue;
      if (unit.phase === "decision") {
        unit.ready = true;
        unit.filledOnce = true; // Suppressed guns: they've seen the fight now
        unit.atb = CONFIG.atbThreshold;
        this.state.queue.push(unit.id);
        this.log(`${unit.character.name}: Decision 100%.`, { kind: "ready", unitId: unit.id });
        // Once a turn: filling again after a Hold or Stop Moving gives nothing more.
        if (!unit.turnPaid) {
          this.turnExertion(unit);
          if (hasBladeDeflect(unit.character)) unit.deflect = Math.min(NINJA_RULES.deflectMax, (unit.deflect ?? NINJA_RULES.deflectMax) + 1);
          unit.turnPaid = true;
        }
      } else if (unit.phase === "preparation") {
        // Fire Gun / Fire Rocket / Katana with Draw: in hand once Preparation ends.
        if (["fire", "rocket", "slash", "breach"].includes(unit.action.id) && unit.action.draw) this.drawGun(unit, unit.action.gunUid);
        this.enterPhase(unit, "execution");
        if (unit.action.id === "move") this.log(`${unit.character.name} starts moving.`, { kind: "move", unitId: unit.id });
        if (unit.action.id === "critical-mass") { CT.markMassUse(unit.character, this.session ?? null); this.log(`Critical Mass! For ${CT.CHAOS_RULES.massSeconds} s every hit gets Amp ×1 +0.1 per point of a d20, and ${unit.character.name} can't take damage.`, { kind: "crit", unitId: unit.id }); this.emit({ type: "chaos", unitId: unit.id, what: "critical-mass", on: true }); }
      } else if (unit.phase === "execution") {
        if (unit.action.id === "move") this.arrive(unit);
        else if (unit.action.id === "breach") {
          const g = this.gun(unit, unit.action.gunUid);
          if (g && g.mag > 0) { g.item.mag = g.mag - 1; this.emit({ type: "shot", attackerId: unit.id, uid: g.uid, weapon: g.weapon.id, mag: g.item.mag, from: { ...unit.pos }, to: hexCenter(this.board, unit.action.targetHex) }); this.breachWalls(unit.action.targetHex, false); }
          this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "use-item") {
          this.finishItemUse(unit);
          if (!unit.defeated) this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "tripod") {
          // The Tripod is up: +5 To-Hit with that gun while they stay prone.
          if (unit.prone) {
            unit.tripodUid = unit.action.gunUid;
            this.log(`${unit.character.name}'s Tripod is set up: +${ATTACHMENTS.tripod.toHit} To-Hit while prone.`, { kind: "action", unitId: unit.id });
          }
          this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "guard-up") {
          this.log(`${unit.character.name} lowers their guard.`, { kind: "action", unitId: unit.id });
          this.emit({ type: "guard", unitId: unit.id, on: false });
          this.enterPhase(unit, "recovery"); // 0 s: their Decision meter starts right away
        } else if (unit.action.id === "double-or-nothing") {
          unit.used["double-or-nothing"] = "on";
          const n = CT.doubleCount(this);
          this.log(`Double or Nothing! For the rest of the fight every hit by anyone deals ×${CT.CHAOS_RULES.doubleMult ** n}.`, { kind: "crit", unitId: unit.id });
          this.emit({ type: "chaos", unitId: unit.id, what: "double-or-nothing", on: true });
          this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "critical-mass") {
          this.log(`${unit.character.name}'s Critical Mass ends.`, { kind: "action", unitId: unit.id });
          this.emit({ type: "chaos", unitId: unit.id, what: "critical-mass", on: false });
          this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "mech-enter" || unit.action.id === "mech-exit") {
          this.finishMechStep(unit);
          if (!unit.defeated && unit.phase === "execution") this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "first-aid") {
          this.finishFirstAid(unit); // engine/deathsave.js
          if (!unit.defeated) this.enterPhase(unit, "recovery");
        } else if (unit.action.id === "purge-nanites") {
          BM.bmFinishPurge(this, unit); // Black Market weapons
          if (!unit.defeated) this.enterPhase(unit, "recovery");
        } else {
          unit.awaitingResolution = true;
          this.state.resolutions.push({ attackerId: unit.id, targetId: unit.action.targetId, batchId });
        }
      } else if (unit.phase === "recovery") {
        // Draw, Put Away, and Reload finish at the end of Recovery (Recovery can't be
        // interrupted, so they always complete).
        const a = unit.action;
        if (a?.id === "draw") this.drawGun(unit, a.gunUid);
        if (a?.id === "put-away") this.putAwayGun(unit, a.gunUid);
        // Deploy: set up (and in hand); Pack Up: free to move again.
        if (a?.id === "deploy" && !this.gun(unit, a.gunUid)) this.log(`${unit.character.name} no longer has the gun to set up.`, { kind: "warn", unitId: unit.id }); // disarmed meanwhile
        else if (a?.id === "deploy") { unit.deployedUid = a.gunUid; this.drawGun(unit, a.gunUid); this.log(`${unit.character.name}'s ${this.gun(unit, a.gunUid)?.weapon.name} is set up.`, { kind: "action", unitId: unit.id }); }
        if (a?.id === "grab") this.grabSpear(unit);
        if (a?.id === "carry") this.pickUpBody(unit, a.targetId);
        if (a?.id === "put-down") this.putDownBody(unit);
        if (a?.id === "loot") this.lootBody(unit, a.targetId);
        if (a?.id === "wake") this.finishWake(unit);
        if (a?.id === "pack-up") { unit.deployedUid = null; this.log(`${unit.character.name} packs up.`, { kind: "action", unitId: unit.id }); }
        if (a?.id === "armor") this.finishArmor(unit, a);
        if (a?.id === "prone" && !unit.prone) {
          unit.prone = true;
          this.log(`${unit.character.name} lies prone.`, { kind: "move", unitId: unit.id });
          this.emit({ type: "prone", unitId: unit.id, prone: true });
        }
        if (a?.id === "stand" && unit.prone) {
          unit.prone = false;
          unit.tripodUid = null; // standing up voids the Tripod
          this.log(`${unit.character.name} is back on their feet.`, { kind: "move", unitId: unit.id });
          this.emit({ type: "prone", unitId: unit.id, prone: false });
        }
        if (a?.id === "reload" || ((a?.id === "fire" || a?.id === "rocket") && a.reload)) this.reloadGun(unit, a.gunUid);
        // Kip-Up / Hit the Deck (mini Abilities): like a Move, act right after.
        if ((a?.id === "stand" && ownsAbility(unit.character, "kip-up")) || (a?.id === "prone" && ownsAbility(unit.character, "hit-the-deck"))) { this.toDecision(unit, CONFIG.atbThreshold, { sameTurn: true }); continue; }
        if (a?.coast) { a.coast.stopped = true; this.layoutHex(this.hexOf(unit)); this.stepOff(unit); } // Sprint coast over: settle into the hex
        // Rocket Feet: a Move with a Recovery; afterwards they may act at once, like any Move.
        if (a?.rocketFeet) { this.toDecision(unit, CONFIG.atbThreshold, { sameTurn: true }); continue; }
        // Anticipation: the Decision meter carries what it filled meanwhile.
        const early = Math.min(CONFIG.atbThreshold, unit.preFill || 0);
        if (early > 0) this.log(`${unit.character.name}: Anticipation! Decision already at ${Math.round((early / CONFIG.atbThreshold) * 100)}%.`, { kind: "ready", unitId: unit.id });
        this.toDecision(unit, early);
        if (unit.ready) { this.turnExertion(unit); unit.turnPaid = true; } // the meter filled during their last action
      }
    }
    this.startNextPending();
  }

  // Adrenaline II (Jason, 2026-12-13): 1 Exertion back at the start of each turn: *every time the Decision meter fills,
  // not the extra go after a Move. Never past the maximum.
  turnExertion(unit) {
    const e = unit.character.exertion;
    if (!ownsAbility(unit.character, "adrenaline-2") || !(e?.current < e?.max)) return;
    e.current += 1;
    this.log(`${unit.character.name}: Adrenaline II, +1 Exertion (${e.current}/${e.max}).`, { kind: "action", unitId: unit.id });
  }
  // Deep Breath (Jason, 2026-12-13): 1 Exertion adds one Aim that takes no time. Only where an Aim is allowed at all;
  // held: Aims already kept from the last shot. *Four Aims at most, this one included.
  breathFor(unit, wanted, held = 0) {
    return Boolean(wanted) && ownsAbility(unit.character, "deep-breath") && (unit.character.exertion?.current || 0) >= 1 && held < GUN_RULES.maxAims;
  }
  spendBreath(unit) {
    unit.character.exertion.current -= 1;
    this.log(`${unit.character.name}: Deep Breath, 1 Exertion for an Aim that takes no time.`, { kind: "action", unitId: unit.id });
  }

  enterPhase(unit, phase) {
    unit.phase = phase;
    unit.elapsed = 0;
    this.emit({ type: "phase", unitId: unit.id, phase });
  }

  // sameTurn: their turn isn't over (a Move, Kip-Up...), so what a new turn gives waits.
  toDecision(unit, atb, { sameTurn = false } = {}) {
    if (!sameTurn) unit.turnPaid = false;
    if (this.state.practice && !isDummy(unit)) { practiceRefill(unit.character, unit.practiceStart); this.dronesRefill(unit); } // nothing is spent in practice
    if (this.state.practice) for (const u of this.state.units) if (isDummy(u)) u.prone = false; // a tackled dummy is stood up again
    unit.phase = "decision";
    unit.action = null;
    unit.elapsed = 0;
    unit.atb = atb;
    unit.preFill = 0; // Anticipation's early fill is used up (or lost to an interrupt)
    unit.ready = atb >= CONFIG.atbThreshold;
    unit.awaitingResolution = false;
    if (unit.ready && !this.state.queue.includes(unit.id)) {
      this.state.queue.push(unit.id);
      this.log(`${unit.character.name}: Decision 100%.`, { kind: "ready", unitId: unit.id });
    }
    this.emit({ type: "phase", unitId: unit.id, phase: "decision" });
  }

  startNextPending() {
    const s = this.state;
    if (s.pending) return;
    while (s.resolutions.length) {
      const next = s.resolutions.shift();
      if (this.beginResolution(next)) return;
    }
    while (s.queue.length) {
      // Counterattack's freeze: anyone else who is ready waits in the queue.
      const at = s.freeze ? s.queue.findIndex((id) => !this.frozenLeft(this.unit(id))) : 0;
      if (at < 0) break;
      const unit = this.unit(s.queue[at]);
      if (!unit || unit.defeated || !unit.ready) { s.queue.splice(at, 1); continue; }
      const commandSeconds = this.commandWindowFor(unit.character);
      // A character returning from Hold keeps the Command Window time they had left.
      const carried = unit.commandCarry != null && commandSeconds != null ? Math.min(commandSeconds, unit.commandCarry) : commandSeconds;
      unit.commandCarry = null;
      s.pending = {
        type: "decision", unitId: unit.id,
        commandTotal: commandSeconds, commandRemaining: carried, expired: commandSeconds != null && carried <= 0,
      };
      const puppet = PF.puppeteer(this, unit); // the 4 Ball: a player chooses this NPC's first action
      if (puppet) { s.pending.puppet = puppet; this.log(`The Fourth Wall: ${this.unit(puppet).character.name} chooses ${unit.character.name}'s first action.`, { kind: "ready", unitId: unit.id }); }
      if (commandSeconds != null) this.log(`${unit.character.name} is ready. Command Window ${fmt(carried, carried < commandSeconds ? 1 : 0)}s.`, { kind: "ready", unitId: unit.id });
      this.emit({ type: "pending", pending: s.pending });
      return;
    }
    this.emit({ type: "pending", pending: null });
  }

  // Spaceship Architect: when the next event arrives after a Command Window
  // expired, the waiting PC loses the turn and their meter drops by 100.
  interruptExpired() {
    const s = this.state;
    const unit = this.unit(s.pending.unitId);
    s.pending = null;
    s.queue = s.queue.filter((id) => id !== unit.id);
    unit.ready = false;
    unit.counterReady = false; // the freeze was for this turn
    unit.atb = Math.max(0, unit.atb - CONFIG.atbThreshold);
    this.log(`${unit.character.name}'s action was interrupted!`, { kind: "warn", unitId: unit.id });
    this.emit({ type: "phase", unitId: unit.id, phase: "decision" });
  }

  // ---------- choosing an action ----------
  // Unseen Movement: what you can pick, you pick as you see the map (hidden characters on their old spot).
  availableActions(unitId) { return FOG.withoutDormant(this, this.unit(unitId), () => PLF.withoutProtected(this, this.unit(unitId), () => UN.asSeen(this, unitId, () => this.availableActionsSeen(unitId)))); }
  availableActionsSeen(unitId) {
    const unit = this.unit(unitId);
    if (!unit || unit.defeated) return [];
    // Inside a Mech: only its actions (Jason).
    if (this.inMech(unit)) return this.mechActions(unit);
    // Detain (Jason): "neither character can do anything else".
    if (unit.detainedBy) return [{ id: "break-free", label: "Break Free", enabled: true, targets: [unit.detainedBy] }];
    if (unit.detaining) return [{ id: "keep-hold", label: "Keep Holding", enabled: true }, { id: "release", label: "Release", enabled: true }];
    // Carry Body: your hands are full of them. Move (half speed) or Put Down.
    if (unit.carrying) return [{ id: "move", label: "Move", enabled: true }, { id: "put-down", label: "Put Down", enabled: true, targets: [unit.carrying] }];
    const here = this.hexOf(unit);
    const living = this.others(unitId).filter((u) => !u.defeated && u.pos);
    // Enemies first (the default target); allies stay targetable on purpose.
    // In reach: same or adjacent hex, and no more than 1 level apart.
    const inReach = living.filter((u) => hexDistance(here, this.hexOf(u)) <= ACTIONS.punch.reachHexes && this.punchPath(unit, u))
      .sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
    const inReachShort = inReach;
    const sameHexLiving = living.some((u) => sameHex(here, this.hexOf(u)));
    const sameHexProne = this.others(unitId).some((u) => u.defeated && u.pos && sameHex(here, this.hexOf(u)));
    // Prone (Tackle): Stand Up (1 s) before moving.
    let list = unit.prone
      ? [{ id: "stand", label: "Stand Up", enabled: true }, { id: "move", label: "Move", enabled: false, note: "stand up first" }]
      : unit.deployedUid ? [{ id: "move", label: "Move", enabled: false, note: "pack up first" }]
      : [{ id: "move", label: "Move", enabled: true }];
    // Deploy / Pack Up (Mounted Heavy MG, Gatling Crank).
    const deployable = this.guns(unit).filter((g) => g.weapon.deploy);
    if (unit.deployedUid) list.push({ id: "pack-up", label: "Pack Up", enabled: true });
    else if (deployable.length) list.push({ id: "deploy", label: "Deploy", ...(deployable.some((g) => g.drawn || this.freeHands(unit) >= this.handsFor(g)) ? { enabled: true } : { enabled: false, note: "hands full" }), guns: deployable.filter((g) => g.drawn || this.freeHands(unit) >= this.handsFor(g)).map((g) => ({ uid: g.uid, name: g.weapon.name, seconds: g.weapon.deploy })) });
    // Sprint (Ability): a Move with a 2 s run-up, ×1.8 Move Speed.
    if (ownsAbility(unit.character, "sprint")) list.push(unit.prone || unit.deployedUid ? { id: "sprint", label: "Sprint", enabled: false, note: unit.prone ? "stand up first" : "pack up first" } : { id: "sprint", label: "Sprint", enabled: true });
    // A punch needs a free hand (Jason, 2026-11-28). A character carrying a
    // Katana doesn't punch: their Melee is the Katana's Slash instead (Jason:
    // "it takes the place of Melee (punch)").
    const handFree = this.freeHands(unit) >= 1;
    const hasBlade = this.guns(unit).some((g) => g.weapon.kind === "melee");
    // No Melee while prone, with fists or any melee weapon (Jason, 2026-12-22).
    if (inReach.length && !hasBlade) list.push(unit.prone ? { id: "punch", label: "Melee", enabled: false, note: "stand up first", targets: [] } : handFree
      ? { id: "punch", label: "Melee", enabled: true, targets: inReach.map((u) => u.id) }
      : { id: "punch", label: "Melee", enabled: false, note: "hands full", targets: [] });
    // Carried weapons: guns aimed at a character (Fire Gun), the Rocket
    // Launcher aimed at a hex (Fire Rocket), and the Katana (melee).
    const weapons = this.guns(unit);
    if (weapons.length) {
      const info = (g) => ({
        uid: g.uid, weapon: g.weapon.id, kind: g.weapon.kind, name: g.weapon.name, color: g.item.color || null, aimBonus: g.weapon.aimBonus || 0, drawn: g.drawn, mag: g.mag, magazine: g.weapon.magazine,
        ammo: g.weapon.ammo, hands: g.weapon.hands || 1, fireable: this.canFire(unit, g), twoHand: this.canTwoHand(unit, g),
        twoHandBonus: g.weapon.twoHandBonus || 0, oneHandMod: g.weapon.oneHandMod || 0, burst: Boolean(g.weapon.burst), canBurst: Boolean(g.weapon.burst) && g.mag >= g.weapon.burst.rounds,
        auto: g.weapon.auto ? { ...g.weapon.auto } : null, canAuto: Boolean(g.weapon.auto) && g.mag >= g.weapon.auto.rounds, jammed: Boolean(g.item.jammed),
        fan: g.weapon.fan ? { ...g.weapon.fan } : null, highNoon: g.weapon.highNoon || 0, grape: g.weapon.grape ? g.item.grape !== false : null,
        both: g.weapon.both ? { ...g.weapon.both } : null, split: g.weapon.split || 0, suppress: g.weapon.suppress ? { ...g.weapon.suppress } : null, canBoth: Boolean(g.weapon.both) && g.mag >= (g.weapon.both?.count || 2), volley: g.weapon.volley ? { ...g.weapon.volley } : null, noAim: Boolean(g.weapon.noAim),
        drawSeconds: drawSecondsOf(g.weapon, unit.character), reloadSeconds: reloadSecondsOf(g.weapon, this.reloadRounds(unit, g)), reloadable: this.needsReload(unit, g), drawable: !g.drawn && this.freeHands(unit) >= this.handsFor(g),
      });
      const guns = weapons.filter((g) => g.weapon.kind === "gun" && !g.weapon.splash);
      const rockets = weapons.filter((g) => g.weapon.kind === "gun" && g.weapon.splash);
      const blades = weapons.filter((g) => g.weapon.kind === "melee");
      // A gun that shoots through walls sees through them too.
      const pierceWalls = guns.find((g) => g.weapon.throughWalls)?.weapon || null;
      const banker = guns.find((g) => g.weapon.bankShot)?.weapon || null;
      const inSight = living.filter((u) => this.lineOfFire(unit, u) || (pierceWalls && this.sightTo(unit, u, pierceWalls).clear) || (banker && this.bankShot(unit, u, banker)) || BM.bmSees(this, unit, u, guns)).sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
      // Who can't be seen, and why (for the hint under the options).
      const unseen = living.filter((u) => !inSight.includes(u)).map((u) => ({ id: u.id, reason: this.sightTo(unit, u).reason }));
      if (guns.length) {
        const fireable = guns.filter((g) => this.canFire(unit, g));
        const empty = guns.every((g) => g.mag <= 0);
        list.push({
          id: "fire", label: "Fire Gun", enabled: fireable.length > 0 && inSight.length > 0,
          note: !fireable.length ? (empty ? (this.outOfAmmo(unit, guns) ? "no ammo" : "empty") : "hands full") : !inSight.length ? "no line of sight" : undefined,
          targets: inSight.map((u) => u.id), unseen, guns: guns.map(info), canAim: canAim(unit.character), maxAims: GUN_RULES.maxAims,
        });
      }
      if (rockets.length) {
        const ready = rockets.filter((g) => this.canFire(unit, g));
        list.push({
          id: "rocket", label: new Set(rockets.map((g) => g.weapon.hexLabel || "Fire Rocket")).size === 1 ? rockets[0].weapon.hexLabel || "Fire Rocket" : "Fire at Hex", enabled: ready.length > 0,
          note: ready.length ? undefined : rockets.every((g) => g.mag <= 0) ? (this.outOfAmmo(unit, rockets) ? "no ammo" : "no rocket loaded") : "hands full",
          guns: rockets.map(info), canAim: canAim(unit.character), maxAims: GUN_RULES.maxAims,
        });
      }
      if (blades.length) {
        const usable = blades.filter((g) => this.canWield(unit, g));
        // Long blades reach 2 hexes (Masterwork Nodachi, Spear).
        const reach = Math.max(1, ...blades.map((g) => g.weapon.reach || 1));
        const inReach = reach > 1 ? living.filter((u) => hexDistance(here, this.hexOf(u)) <= reach && this.punchPath(unit, u)).sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a)) : inReachShort;
        list.push({
          id: "slash", label: "Slash", enabled: !unit.prone && usable.length > 0 && inReach.length > 0,
          note: unit.prone ? "stand up first" : !usable.length ? "hands full" : !inReach.length ? "no one in reach" : undefined,
          targets: inReach.map((u) => u.id), guns: blades.map(info),
        });
      }
      const all = weapons.map(info);
      if (all.some((g) => g.reloadable)) list.push({ id: "reload", label: "Reload", enabled: true, guns: all.filter((g) => g.reloadable) });
      if (all.some((g) => g.drawable)) list.push({ id: "draw", label: "Draw", enabled: true, guns: all.filter((g) => g.drawable) });
      const out = this.inHand(unit);
      if (out.length) list.push({ id: "put-away", label: "Put Away", enabled: true, guns: out.map(info) });
    }
    // Grenades (Jason, 2026-11-29): throw any you carry, at a hex; a live
    // one on or next to your hex can be thrown back.
    const nades = grenadesOf(unit.character);
    if (Object.keys(nades).length) list.push({ id: "throw", label: "Throw Grenade", enabled: handFree, note: handFree ? undefined : "hands full", grenades: Object.entries(nades).map(([id, count]) => ({ id, name: GRENADES[id].name, count })), range: this.throwRange(unit) });
    const live = this.throwBackable(unit);
    if (live.length) list.push({ id: "throw-back", label: "Throw It Back", enabled: handFree, note: handFree ? undefined : "hands full", grenades: live.map((r) => ({ recId: r.id, id: r.grenade, name: GRENADES[r.grenade].name, left: Math.max(0, r.explodeAt - this.state.time) })), range: this.throwRange(unit, true) });
    // Throw Spear, and Grab Spear for one lying on your hex.
    const spear = this.guns(unit).find((g) => g.weapon.throwable);
    if (spear) {
      const range = this.throwRange(unit);
      const targets = living.filter((u) => hexDistance(here, this.hexOf(u)) <= range && this.sightTo(unit, u).clear).map((u) => u.id);
      list.push({ id: "throw-spear", label: "Throw Spear", enabled: targets.length > 0 && this.canWield(unit, spear), note: targets.length ? undefined : "no one in range", targets, range });
    }
    const loose = (this.state.loose || []).filter((l) => sameHex(l.hex, here));
    if (loose.length) list.push({ id: "grab", label: "Grab Spear", enabled: this.freeHands(unit) >= 1, note: this.freeHands(unit) >= 1 ? undefined : "hands full", loose: loose.map((l) => l.id) });
    // Breach (Door Kicker): blow open a wall or door next to you.
    if (this.guns(unit).some((g) => g.weapon.breacher)) list.push({ id: "breach", label: "Breach", enabled: this.guns(unit).some((g) => g.weapon.breacher && this.canFire(unit, g)) });
    // Use Item (Jason, 2026-12-06): Medical items, the Back-Alley Stim and Stims.
    const usableNow = this.fightItems(unit);
    if (usableNow.length) list.push({ id: "use-item", label: "Use Item", enabled: usableNow.some((i) => i.enabled), note: usableNow.some((i) => i.enabled) ? undefined : usableNow.every((i) => i.blocked) ? "Lazarus still waiting" : "no one to use it on", items: usableNow });
    // First Aid (engine/deathsave.js): anyone down on your hex. Always offered (Jason, 2026-12-28), grayed out with no one to help.
    const dying = this.firstAidTargets(unit);
    const asleep = this.wakeTargets(unit);
    if (asleep.length) list.push({ id: "wake", label: "Wake", enabled: true, targets: asleep.map((u) => u.id) });
    list.push({ id: "first-aid", label: "First Aid", enabled: dying.length > 0, note: dying.length ? undefined : "no one down here", targets: dying.map((u) => u.id) });
    // Tripod: while prone, set it up on a gun that has one.
    const tripods = unit.prone ? this.guns(unit).filter((g) => g.weapon.tripod && unit.tripodUid !== g.uid) : [];
    if (tripods.length) list.push({ id: "tripod", label: "Set Up Tripod", enabled: true, guns: tripods.map((g) => ({ uid: g.uid, name: g.weapon.name })) });
    // Prone (DEX 3): lie down on purpose (sniping, ducking gunfire).
    if (!unit.prone && this.canGoProne(unit)) list.push({ id: "prone", label: "Prone", enabled: true });
    // Wrestle (Jason, 2026-11-29): Tackle, Detain and Disarm sit together
    // under one Wrestle button (group: "wrestle"), each once it's unlocked.
    // Tackle (needs Brawn 2): someone standing on your hex.
    if (sameHexLiving && this.canTackle(unit)) {
      const targets = this.tackleTargets(unit);
      list.push({ id: "tackle", label: "Tackle", group: "wrestle", enabled: targets.length > 0, note: targets.length ? undefined : "already prone", targets: targets.map((u) => u.id) });
    }
    // Detain (Break Free 2) and Disarm (Thievery 2, someone on your hex
    // holding a weapon).
    if (sameHexLiving) {
      const sameHexOthers = living.filter((u) => sameHex(here, this.hexOf(u)) && !this.inMech(u) && !this.untouchable(u));
      if (skillLevel(unit.character, WRESTLE_NEEDS.detain.skill) >= WRESTLE_NEEDS.detain.level) {
        const targets = sameHexOthers.filter((u) => !u.detainedBy && !u.detaining && !this.shippingSafe(u)).sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
        if (sameHexOthers.length) list.push({ id: "detain", label: "Detain", group: "wrestle", enabled: targets.length > 0, note: targets.length ? undefined : "already held", targets: targets.map((u) => u.id) });
      }
      if (skillLevel(unit.character, WRESTLE_NEEDS.disarm.skill) >= WRESTLE_NEEDS.disarm.level) {
        const targets = sameHexOthers.filter((u) => this.heldWeapon(u)).sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
        if (targets.length) list.push({ id: "disarm", label: "Disarm", group: "wrestle", enabled: true, targets: targets.map((u) => u.id) });
      }
    }
    // Carry Body and Loot: someone down on your hex.
    if (sameHexProne) {
      const bodies = this.others(unitId).filter((u) => u.defeated && u.pos && !u.carriedBy && sameHex(here, this.hexOf(u)) && !u.bm?.erased && !this.untouchable(u) && !this.inMech(u));
      if (bodies.length) list.push({ id: "carry", label: "Carry Body", enabled: !unit.prone, note: unit.prone ? "stand up first" : undefined, targets: bodies.map((u) => u.id) });
      const lootable = bodies.filter((u) => this.lootable(u).length);
      if (lootable.length) list.push({ id: "loot", label: "Loot", enabled: true, targets: lootable.map((u) => u.id) });
    }
    // Guard Up (Ability).
    if (ownsAbility(unit.character, "guard-up")) list.push({ id: "guard-up", label: "Guard Up", enabled: true, bonus: skillLevel(unit.character, "Dodge") * GUARD_RULES.perDodge + GUARD_RULES.flat });
    // Chaos Engineer (Jason, 2026-12-08): Double or Nothing (once per fight) and Critical Mass (any number of times).
    if (ownsAbility(unit.character, "ce:double-or-nothing")) { const used = Boolean(unit.used?.["double-or-nothing"]); list.push({ id: "double-or-nothing", label: "Double or Nothing", enabled: !used, note: used ? "used this fight" : undefined }); }
    if (ownsAbility(unit.character, "ce:critical-mass")) list.push({ id: "critical-mass", label: "Critical Mass", enabled: true });
    // An empty Mech next to you: climb in (anyone can, Jason).
    const mechs = this.enterableMechs(unit);
    if (mechs.length) list.push({ id: "mech-enter", label: "Enter Mech", enabled: !unit.prone && !unit.deployedUid, note: unit.prone ? "stand up first" : unit.deployedUid ? "pack up first" : undefined, mechs: mechs.map((m) => m.id) });
    list = this.droneActions(unit, list); // Drone Shepherd (engine/drones.js)
    list.push(...this.objectActions(unit)); // Hit Object (engine/objectcombat.js)
    list.push(...this.throwObjectActions(unit)); // Throw Object (engine/objectcombat.js)
    list.push(...BM.bmActions(this, unit)); // Black Market weapons: Purge Nanites
    // Counterattack's freeze: you can't move while time is frozen (Jason).
    if (this.state.freeze?.unitId === unit.id) return list.map((a) => (["move", "sprint", "mech-enter"].includes(a.id) ? { ...a, enabled: false, note: "time is frozen" } : a));
    return list;
  }

  // Who this unit can Tackle: living, on the same hex, not already prone.
  // Enemies first.
  // Black Courier (Jason, 2026-12-05): Untouchable Cargo, never Disarmed, Detained, Carried or Looted (even when
  // down); Express Shipping, nobody can Tackle or Detain them while they move.
  untouchable(u) { return ownsAbility(u?.character, "bc:untouchable-cargo"); }
  shippingSafe(u) { return ownsAbility(u?.character, "bc:express-shipping") && ["move", "sprint", "rocket-feet"].includes(u?.action?.id); }
  tackleTargets(unit) {
    const here = this.hexOf(unit);
    return this.others(unit.id).filter((u) => !u.defeated && u.pos && !u.prone && sameHex(here, this.hexOf(u)) && !this.shippingSafe(u))
      .sort((a, b) => this.isEnemy(unit, b) - this.isEnemy(unit, a));
  }

  // A Move's timing. Sprint: 2 s Preparation, travel at ×1.8 Move Speed, no Recovery.
  moveTiming(unit, distance, sprint = false, rocketFeet = false) {
    // Mechs move at their own speed (1, or 10 on Rocket Feet).
    const speed = this.moveSpeedOf(unit, rocketFeet);
    const travel = (CONFIG.secondsPerMoveSpeed * distance) / Math.max(0.1, speed) / (sprint ? SPRINT.speed : 1);
    const timing = actionTiming(unit.character, "move", { travelSeconds: travel });
    if (this.inMech(unit)) timing.execution.causes = [`${rocketFeet ? "Rocket Feet" : "Mech"} Move Speed ${speed}`];
    if (rocketFeet) {
      const rf = MECH_RULES.rocketFeet;
      const extra = courierCut(unit.character, { preparation: { seconds: rf.prepSeconds, base: rf.prepSeconds, reduction: 0, causes: [] }, recovery: { seconds: rf.recoverySeconds, base: rf.recoverySeconds, reduction: 0, causes: [`Rocket Feet +${rf.recoverySeconds}s`] } });
      const prep = { ...timing.preparation, seconds: timing.preparation.seconds + extra.preparation.seconds, causes: [...(timing.preparation.causes || []), `Rocket Feet +${rf.prepSeconds}s`] };
      const recovery = extra.recovery;
      return { ...timing, preparation: prep, recovery, total: prep.seconds + timing.execution.seconds + recovery.seconds };
    }
    if (!sprint) return timing;
    const prep = courierCut(unit.character, { preparation: { seconds: SPRINT.prepSeconds, base: SPRINT.prepSeconds, reduction: 0, causes: ["Sprint run-up"] } }).preparation;
    const execution = { ...timing.execution, causes: [...(timing.execution.causes || []), `Sprint ×${SPRINT.speed}`] };
    return { ...timing, preparation: prep, execution, total: prep.seconds + execution.seconds + (timing.recovery?.seconds || 0) };
  }

  // What the action would take now, with the last shot's recoil and Change of Plans (choose adds both).
  previewTiming(unitId, actionId, dest = null, opts = {}) {
    const t = this.baseTiming(unitId, actionId, dest, opts), unit = this.unit(unitId);
    const was = t?.preparation?.seconds || 0;
    const now = !was ? was : unit?.planSwitch ? 0 : was + (unit?.recoilPrep || 0);
    return now === was ? t : { ...t, preparation: { ...t.preparation, seconds: now }, total: Math.max(0, (t.total || 0) + now - was) };
  }
  baseTiming(unitId, actionId, dest = null, opts = {}) {
    const unit = this.unit(unitId);
    if (isDroneAction(actionId)) return this.droneTiming(unit, actionId, opts); // Drone Shepherd (engine/drones.js)
    if (actionId === "hit-object") return this.objectAttackTiming(unit); // Hit Object (engine/objectcombat.js)
    if (actionId === "throw-object") return this.grenadeTiming(unit, {}); // Throw Object (engine/objectcombat.js)
    if (actionId === "move" || actionId === "sprint" || actionId === "rocket-feet") {
      const feet = actionId === "rocket-feet";
      const plan = dest ? this.planMoveFor(unit, hexAt(this.board, dest), feet) : null;
      const distance = plan ? plan.total : dest ? distanceInHexes(this.board, unit.pos, dest) : 1;
      return this.moveTiming(unit, distance, actionId === "sprint", feet);
    }
    const mechTimingNow = this.mechActionTiming(unit, actionId, opts);
    if (mechTimingNow) return mechTimingNow;
    if (actionId === "fire") {
      const plan = this.firePlan(unit, opts);
      if (plan.ok) return plan.timing;
      const g = this.guns(unit).find((x) => x.weapon.kind === "gun" && !x.weapon.splash);
      return gunTiming(unit.character, g?.weapon || Object.values(WEAPONS)[0], { aims: canAim(unit.character) ? opts.aims : 0, draw: g ? !g.drawn : true });
    }
    if (actionId === "slash") {
      const plan = this.slashPlan(unit, opts);
      if (plan.ok) return plan.timing;
      const g = this.guns(unit).find((x) => x.weapon.kind === "melee");
      return this.strikeTiming(gunTiming(unit.character, g?.weapon || WEAPONS.katana, { draw: g ? !g.drawn : true }), this.strikeFor(unit, opts.strike));
    }
    if (actionId === "punch") { const t = this.strikeTiming(actionTiming(unit.character, "punch"), this.strikeFor(unit, opts.strike)); return opts.called ? CS.calledTiming(t) : t; }
    if (actionId === "rocket") {
      const g = this.guns(unit).find((x) => x.weapon.splash);
      const w = g?.weapon || WEAPONS["rocket-launcher"];
      return gunTiming(unit.character, w, { aims: canAim(unit.character) ? opts.aims : 0, draw: g ? !g.drawn : true, reload: Boolean(opts.reload) });
    }
    if (actionId === "throw-spear") return this.grenadeTiming(unit, {});
    if (actionId === "grab") return recoveryOnlyTiming(1, "Grab Spear");
    if (actionId === "carry") return recoveryOnlyTiming(CARRY_RULES.pickUpSeconds, "Pick up");
    if (actionId === "put-down") return recoveryOnlyTiming(CARRY_RULES.putDownSeconds, "Put down");
    if (actionId === "wake") return recoveryOnlyTiming(SLEEP_RULES.wakeSeconds, "Wake");
    if (actionId === "loot") return recoveryOnlyTiming(this.lootSeconds(unit), "Loot");
    if (actionId === "deploy" || actionId === "pack-up") {
      const g = actionId === "deploy" ? this.guns(unit).find((x) => x.weapon.deploy) : this.gun(unit, unit.deployedUid);
      return recoveryOnlyTiming(g?.weapon.deploy || 10, actionId === "deploy" ? "Deploy" : "Pack Up");
    }
    if (actionId === "breach") { const g = this.guns(unit).find((x) => x.weapon.breacher); return gunTiming(unit.character, g?.weapon || WEAPONS["door-kicker"], { draw: g ? !g.drawn : true }); }
    if (actionId === "tripod") return gunTiming(unit.character, { phases: ATTACHMENTS.tripod.phases });
    if (actionId === "use-item") { const all = this.fightItems(unit); const it = all.find((i) => i.index === opts.index) || all[0]; return this.itemTiming(unit, it ? unit.character.items[it.index] : null); }
    if (actionId === "throw" || actionId === "throw-back") return this.grenadeTiming(unit, { back: actionId === "throw-back", cook: opts.cook || 0 });
    if (actionId === "stand") return recoveryOnlyTiming(TACKLE_RULES.standSeconds, "Stand Up");
    if (actionId === "guard-up") return this.guardTiming();
    // Critical Mass: +0.1 s Preparation and Recovery for each earlier use this session (engine/chaostricks.js).
    if (actionId === "critical-mass") return CT.withMassPenalty(actionTiming(unit.character, actionId), CT.massUses(unit.character, this.session ?? null));
    if (actionId === "prone") return recoveryOnlyTiming(PRONE_RULES.dropSeconds, "Go prone");
    // Detain and Disarm: Tackle's phases. Break Free: a near-instant roll.
    if (actionId === "detain" || actionId === "disarm") return actionTiming(unit.character, "tackle");
    if (actionId === "break-free") return recoveryOnlyTiming(DETAIN_RULES.breakFreeSeconds, "Break Free");
    if (actionId === "keep-hold" || actionId === "release") return recoveryOnlyTiming(0, actionId === "release" ? "Release" : "Keep Holding");
    if (actionId === "reload" || actionId === "draw" || actionId === "put-away") {
      const option = this.availableActions(unitId).find((a) => a.id === actionId);
      const g = option && (opts.gunUid ? option.guns.find((x) => x.uid === opts.gunUid) : option.guns[0]);
      const real = g && this.gun(unit, g.uid);
      return soloGunTiming(actionId, real ? real.weapon : g ? WEAPONS[g.weapon] : null, real ? this.reloadRounds(unit, real) : null, unit.character);
    }
    if (actionId === "first-aid") return this.firstAidTiming(unit);
    if (actionId === "purge-nanites") return BM.bmTiming(this, unit, actionId); // Black Market weapons
    return actionTiming(unit.character, actionId);
  }

  // Work out a Fire Gun choice: { gunUid, targetId, aims, twoHanded, reload }.
  // Missing parts get defaults (first fireable gun, first target in sight).
  // Returns { ok, gun, target, aims, draw, twoHanded, reload, timing, toHit } or { ok: false, error }.
  firePlan(unit, choice = {}) {
    const fire = this.availableActions(unit.id).find((a) => a.id === "fire");
    if (!fire) return { ok: false, error: "You have no gun in a holster." };
    const g = choice.gunUid ? this.gun(unit, choice.gunUid) : this.guns(unit).find((x) => this.canFire(unit, x) && !x.weapon.splash);
    if (!g || g.weapon.kind !== "gun") return { ok: false, error: "That gun isn't in your holster." };
    if (g.weapon.splash) return { ok: false, error: "That one is fired at a hex (Fire Rocket / Airburst)." };
    if (g.item.broken) return { ok: false, error: `The ${g.weapon.name} is broken. Repair it between fights.` };
    if (g.weapon.deploy && unit.deployedUid !== g.uid) return { ok: false, error: `Set the ${g.weapon.name} up first (Deploy).` };
    if (g.weapon.needSTR && attributeRating(unit.character, "STR") < g.weapon.needSTR) return { ok: false, error: `The ${g.weapon.name} needs STR ${g.weapon.needSTR}.` };
    if (g.item.jammed) return { ok: false, error: `The ${g.weapon.name} is jammed. Reload to clear it.` };
    if (g.mag < (g.weapon.roundsPerShot || 1)) return { ok: false, error: g.weapon.roundsPerShot > 1 ? `The ${g.weapon.name} needs ${g.weapon.roundsPerShot} rounds a shot. Reload first.` : `The ${g.weapon.name} is empty. Reload first.` };
    if (g.mag <= 0) return { ok: false, error: `The ${g.weapon.name} is empty. Reload first.` };
    if (!this.canFire(unit, g)) return { ok: false, error: "Your hands are full." };
    const targetId = choice.targetId || fire.targets[0];
    const target = targetId && this.unit(targetId);
    if (!target || !fire.targets.includes(targetId)) return { ok: false, error: "No target in sight." };
    const bank = !this.sightTo(unit, target, g.weapon).clear && this.bankShot(unit, target, g.weapon);
    if (!bank && !this.sightTo(unit, target, g.weapon).clear) return { ok: false, error: `The ${g.weapon.name} can't see ${target.character.name} (a wall in the way).` };
    const distance = hexDistance(this.hexOf(unit), this.hexOf(target));
    // Inside the Bearkiller's close range the To-Hit is fixed: aiming adds
    // nothing, so no time is spent on it.
    const close = closeRangeToHit(g.weapon, distance) != null;
    // Full Auto (Minigun-style bursts): needs a burst's rounds; no Aim.
    if (choice.auto && g.weapon.overheatLock && unit.lastAutoUid === g.uid) return { ok: false, error: `The ${g.weapon.name} overheated: no Full Auto this time.` };
    const auto = Boolean(choice.auto) && Boolean(g.weapon.auto) && g.mag >= g.weapon.auto.rounds;
    // Full Auto split (Light Machine Gun): the bursts are shared between up to
    // w.split targets that fit in one 60° cone (1st, 2nd, 1st), like the Minigun.
    let split = null;
    if (auto && g.weapon.split && Array.isArray(choice.targetIds) && choice.targetIds.length > 1) {
      const ids = [...new Set([target.id, ...choice.targetIds])].slice(0, g.weapon.split);
      if (ids.some((id) => !fire.targets.includes(id))) return { ok: false, error: "One of those targets isn't in sight." };
      if (!this.coneFits(unit, ids.map((id) => this.unit(id)))) return { ok: false, error: "Those targets don't fit in one 60° cone: pick ones closer together." };
      split = ids;
    }
    // Suppressing Fire (Chicago Typewriter, Light Machine Gun): a 3-hex line
    // toward the target; everyone in it must Dodge, each failed Dodge one hit.
    const suppress = !auto && Boolean(choice.suppress) && Boolean(g.weapon.suppress) && g.mag >= g.weapon.suppress.rounds ? this.suppressLine(unit, target, g.weapon) : null;
    if (choice.suppress && g.weapon.suppress && !suppress) return { ok: false, error: g.mag < g.weapon.suppress.rounds ? `Suppressing Fire needs ${g.weapon.suppress.rounds} rounds.` : `No one is in the ${g.weapon.suppress.length}-hex line toward ${target.character.name}: they're too far.` };
    // Cones (Punt Gun, Flamethrower) and the Railgun's line: everyone in it, one roll.
    const group = g.weapon.cone ? this.coneVictims(unit, target, g.weapon) : g.weapon.railLine ? this.railVictims(unit, target, g.weapon) : null;
    // Fan the Hammer (Peacemaker): empty the cylinder, every round its own To-Hit at −4.
    const fan = !auto && !suppress && Boolean(choice.fan) && Boolean(g.weapon.fan) && g.mag >= 2;
    // Both Barrels: both rounds at once (some only up close).
    const both = Boolean(choice.both) && Boolean(g.weapon.both) && g.mag >= (g.weapon.both?.count || 2) && (g.weapon.both.maxDistance == null || distance <= g.weapon.both.maxDistance);
    // Held Aim: Aims from the last shot at this target, if you haven't moved.
    const held = g.weapon.heldAim && unit.heldAim && unit.heldAim.uid === g.uid && unit.heldAim.targetId === target.id && sameHex(unit.heldAim.hex, this.hexOf(unit)) ? unit.heldAim.aims : 0;
    const canAimNow = canAim(unit.character) && !close && !auto && !fan && !suppress && !g.weapon.noAim;
    const breath = canAimNow && this.breathFor(unit, choice.breath, held); // Deep Breath: one Aim with no time
    const timedAims = canAimNow ? Math.min(GUN_RULES.maxAims - held - (breath ? 1 : 0), Math.max(0, Math.floor(Number(choice.aims) || 0))) : 0;
    const aims = timedAims + (breath ? 1 : 0);
    const draw = !g.drawn;
    // High Noon (Big Iron): drawing and firing at once costs no draw time, +2 To-Hit.
    const noon = draw && Boolean(g.weapon.highNoon);
    const twoHanded = Boolean(choice.twoHanded) && this.canTwoHand(unit, g);
    // Reload after the shot: there will be room in the magazine, so only ammo matters.
    const reload = Boolean(choice.reload) && (ammoItem(unit.character, g.weapon.ammo)?.amount || 0) > 0;
    // Combat Rifle 3-Round Burst: needs 3 rounds in the magazine.
    const burst = !auto && Boolean(choice.burst) && Boolean(g.weapon.burst) && g.mag >= g.weapon.burst.rounds;
    // Spin-Up (Lawnmower): spun up from the last shot, Preparation is short.
    const spun = g.weapon.spinUp && unit.spunUid === g.uid;
    const used = suppress ? g.weapon.suppress.rounds : fan ? g.mag : auto ? g.weapon.auto.rounds : burst ? g.weapon.burst.rounds : both ? g.weapon.both.count || 2 : g.weapon.roundsPerShot || 1;
    let timing = gunTiming(unit.character, spun ? { ...g.weapon, phases: { ...g.weapon.phases, preparation: { ...g.weapon.phases.preparation, base: g.weapon.spinUp } } } : g.weapon, { aims: timedAims, draw: draw && !noon, reload, burst, auto: auto || Boolean(suppress), fan, reloadRounds: this.reloadRounds(unit, g, used) });
    if (spun) timing.preparation.causes.push("spun up");
    // Overheats (Whisper SMG): two Full Autos in a row add Recovery.
    if (auto && g.weapon.overheat && unit.lastAutoUid === g.uid) {
      timing.recovery.seconds += g.weapon.overheat;
      timing.recovery.causes.push(`Overheat +${g.weapon.overheat}s`);
      timing.total += g.weapon.overheat;
    }
    // The Eye Ball: the Tripod is up and every Aim is in. (Not on a Called Shot*: it has no multipliers to boost.)
    const eyeShown = canAimNow && !choice.called && !g.weapon.noMult && Boolean(unit.prone) && Boolean(g.weapon.tripod) && unit.tripodUid === g.uid && ownsAbility(unit.character, EYE_BALL);
    const canEye = eyeShown && aims + held >= GUN_RULES.maxAims;
    const eye = canEye && Boolean(choice.eye);
    if (eye) timing = eyeTiming(timing);
    // Unpredictable (Chaos Engineer): aiming never helps against them (the time is still spent).
    const profile = this.gunProfile(unit.character, g.weapon, { aims: ownsAbility(target.character, "ce:unpredictable") ? 0 : aims + held, twoHanded, distance, high: this.heightAdvantage(unit, target), burst, both, targetProne: Boolean(target.prone), shooterProne: Boolean(unit.prone), tripod: unit.tripodUid === g.uid, fan, noon, bank, eye, grape: Boolean(choice.grape) && Boolean(g.weapon.grape) && g.item.grape !== false });
    const bm = BM.bmFirePlan(this, unit, choice, { g, target, distance, aims, held, fire }); // Black Market weapons: reach, X-Ray Scope, Sweep
    if (bm.error) return { ok: false, error: bm.error };
    // Called Shot: one aimed shot, double Preparation.
    const cs = CS.calledFor(this, unit, target, "fire", choice.called, { multi: Boolean(auto || burst || both || fan || suppress || group || split || g.weapon.volley || g.weapon.cone || g.weapon.railLine || bm.sweep?.length > 1) });
    if (cs.error) return { ok: false, error: cs.error };
    const called = cs.slot;
    if (called) timing = CS.calledTiming(timing);
    return { ok: true, called, bank, grape: Boolean(choice.grape) && Boolean(g.weapon.grape) && g.item.grape !== false, gun: g, target, aims, breath, eye, eyeShown, canEye, canAimNow, heldAims: held, draw, twoHanded, reload, burst, auto, both, fan, noon, split, suppress, group, timing, profile, close, ...bm };
  }

  // Katana (melee weapon): { gunUid, targetId, twoHanded }. Two hands need
  // the other hand free; one hand rolls 1d10 instead of 2d10.
  slashPlan(unit, choice = {}) {
    const option = this.availableActions(unit.id).find((a) => a.id === "slash");
    if (!option) return { ok: false, error: "You have no blade in a sheath." };
    if (unit.prone) return { ok: false, error: "Stand Up first: no Melee while you're prone." };
    const g = choice.gunUid ? this.gun(unit, choice.gunUid) : this.guns(unit).find((x) => this.canWield(unit, x));
    if (!g || g.weapon.kind !== "melee") return { ok: false, error: "That blade isn't in its sheath." };
    if (!this.canWield(unit, g)) return { ok: false, error: "Your hands are full." };
    const targetId = choice.targetId || option.targets[0];
    const target = targetId && this.unit(targetId);
    if (!target || !option.targets.includes(targetId)) return { ok: false, error: "No one in reach." };
    if (hexDistance(this.hexOf(unit), this.hexOf(target)) > (g.weapon.reach || 1)) return { ok: false, error: `The ${g.weapon.name} doesn't reach that far.` };
    if (g.weapon.fuel && (unit.used?.[g.uid] || 0) >= g.weapon.fuel) return { ok: false, error: `The ${g.weapon.name} is out of fuel for this fight.` };
    if (g.weapon.ammoPerSwing && (ammoItem(unit.character, g.weapon.ammoPerSwing)?.amount || 0) < 1) return { ok: false, error: `The ${g.weapon.name} needs a Rocket for every swing.` };
    const twoHanded = Boolean(choice.twoHanded) && this.canTwoHand(unit, g);
    const draw = !g.drawn;
    // Iaido (Masterwork Nodachi): drawing and striking at once: no draw time, +3 To-Hit.
    const iaido = draw && Boolean(g.weapon.iaido);
    const strike = this.strikeFor(unit, choice.strike);
    let timing = this.strikeTiming(gunTiming(unit.character, g.weapon, { draw: draw && !iaido }), strike);
    const profile = this.withStrike(this.meleeProfile(unit.character, g.weapon, { twoHanded, high: this.heightAdvantage(unit, target), iaido, distance: hexDistance(this.hexOf(unit), this.hexOf(target)) }), strike);
    // Called Shot: one aimed hit (not Ground Pound), double Preparation.
    const cs = CS.calledFor(this, unit, target, "slash", choice.called, { multi: Boolean(g.weapon.groundPound) });
    if (cs.error) return { ok: false, error: cs.error };
    if (cs.slot) timing = CS.calledTiming(timing);
    return { ok: true, gun: g, target, twoHanded, draw, iaido, timing, profile, strike, called: cs.slot };
  }

  // Rocket Launcher: { gunUid, targetHex: { col, row }, aims, reload }. It
  // targets a hex the shooter can see (Jason, 2026-11-28), not a character.
  rocketPlan(unit, choice = {}) {
    const option = this.availableActions(unit.id).find((a) => a.id === "rocket");
    if (!option) return { ok: false, error: "You have no rocket launcher on your back." };
    const g = choice.gunUid ? this.gun(unit, choice.gunUid) : this.guns(unit).find((x) => x.weapon.splash && this.canFire(unit, x));
    if (!g || !g.weapon.splash) return { ok: false, error: "That isn't a rocket launcher." };
    if (g.mag <= 0) return { ok: false, error: "No rocket loaded. Reload first." };
    if (!this.canFire(unit, g)) return { ok: false, error: "Your hands are full." };
    const bmError = BM.bmRocketPlanError(this, unit, g); // Black Market weapons: Deploy, rounds a shot
    if (bmError) return { ok: false, error: bmError };
    const hex = choice.targetHex;
    if (!hex || !inBoard(this.board, hex)) return { ok: false, error: "Pick a hex to fire at." };
    const sight = lineOfSight(this.board, unit.pos, hexCenter(this.board, hex), this.state.openedDoors || {});
    if (!sight.clear) return { ok: false, error: `You can't see that hex (${sight.reason === "height" ? "high ground in the way" : "a wall in the way"}).` };
    const distance = hexDistance(this.hexOf(unit), hex);
    if (g.weapon.minHex && distance < g.weapon.minHex) return { ok: false, error: `The ${g.weapon.name} can't hit anything within ${g.weapon.minHex - 1} hexes of you.` };
    // Homing Launcher: lock on to a person on that hex.
    const jammed = FT.signalJammed(this, unit); // Signal Jam: no Lock-On (the rocket flies at the hex)
    const onHex = g.weapon.lockOn && !jammed ? this.others(unit.id).find((u) => !u.defeated && u.pos && sameHex(this.hexOf(u), hex)) : null;
    // Unpredictable (Chaos Engineer): Lock-On weapons can't lock on to them.
    if (onHex && ownsAbility(onHex.character, "ce:unpredictable")) return { ok: false, error: `Lock-On can't lock on to ${onHex.character.name}.` };
    const lock = onHex;
    if (g.weapon.lockOn && !lock && !jammed) return { ok: false, error: "Lock-On: pick a hex with a person on it." };
    const breath = canAim(unit.character) && this.breathFor(unit, choice.breath); // Deep Breath: one Aim with no time
    const timedAims = canAim(unit.character) ? Math.min(GUN_RULES.maxAims - (breath ? 1 : 0), Math.max(0, Math.floor(Number(choice.aims) || 0))) : 0;
    const aims = timedAims + (breath ? 1 : 0);
    const draw = !g.drawn;
    const reload = Boolean(choice.reload) && (ammoItem(unit.character, g.weapon.ammo)?.amount || 0) > 0;
    const timing = gunTiming(unit.character, g.weapon, { aims: timedAims, draw, reload });
    const high = Math.max(0, heightOf(this.board, this.hexOf(unit)) - heightOf(this.board, hex));
    const profile = { ...this.gunProfile(unit.character, g.weapon, { aims, distance, high }), rocket: true, targetNumber: ROCKET_RULES.targetNumber, ...(lock ? { lockOn: g.weapon.lockOn } : {}) };
    return { ok: true, gun: g, targetHex: { col: hex.col, row: hex.row }, lockId: lock?.id || null, aims, breath, draw, reload, timing, profile, inBlast: this.blastVictims(hex, g.weapon).map((v) => ({ id: v.unit.id, share: v.share })) };
  }

  // ---------- Grenades (GRENADE_RULES, GRENADES) ----------
  // A live grenade is a record in state.rockets with grenade: its id, held:
  // who holds it (null once thrown or dropped), hex, landAt, explodeAt.
  throwRange(unit, back = false) {
    let n = attributeRating(unit.character, "STR") + skillLevel(unit.character, "Athletics");
    if (unit.prone) n = Math.floor(n / 2);
    if (back) n = Math.floor(n / 2);
    return Math.max(1, n) * throwFar(unit.character);
  }
  liveGrenades() { return (this.state.rockets || []).filter((r) => r.grenade && !r.bomblet); }
  throwBackable(unit) {
    const here = this.hexOf(unit);
    if (!here) return [];
    return this.liveGrenades().filter((r) => !r.held && !GRENADES[r.grenade].impact && r.landAt != null && r.landAt <= this.state.time + EPS && (r.stuck ? r.stuck === unit.id : hexDistance(r.follow ? this.hexOf(this.unit(r.follow)) : r.hex, here) <= 1));
  }
  grenadeTiming(unit, { back = false, cook = 0, prep = null } = {}) {
    const phases = { ...GRENADE_RULES.phases, preparation: { ...GRENADE_RULES.phases.preparation, base: prep ?? (back ? GRENADE_RULES.throwBackPrep : GRENADE_RULES.phases.preparation.base) } };
    const timing = gunTiming(unit.character, { phases });
    if (back) soccerTiming(unit.character, timing); // The Soccer Ball
    if (cook > 0) {
      timing.preparation.seconds += cook;
      timing.preparation.causes.push(`Cook +${cook}s`);
      timing.total += cook;
    }
    return timing;
  }
  grenadeProfile(unit, g, distance) {
    const prone = unit.prone ? GRENADE_RULES.proneToHit : 0;
    const need = GRENADE_RULES.targetNumber + Math.floor(distance / GRENADE_RULES.perHexes);
    return {
      kind: "grenade", grenade: g.id, weapon: g.id, name: g.name, toHitAttr: "DEX", skill: "Athletics", skillShort: "ATH", extraAttr: null, extraDice: [],
      distance, modifier: prone, mods: prone ? { PRONE: prone } : {}, targetNumber: need,
      damageDice: [...g.damageDice], damageAttr: g.damageAttribute, critExtra: 1,
      ...(g.fire ? { fire: true } : {}), ...(g.concussion ? { concussion: g.concussion } : {}), ...(g.noPush ? { noPush: true } : {}),
    };
  }
  // choice: { grenade, targetHex, cook } (or { recId, targetHex } to throw one back).
  throwPlan(unit, choice = {}) {
    const back = Boolean(choice.back);
    if (this.freeHands(unit) < 1) return { ok: false, error: "You need a free hand to throw." };
    let rec = null;
    let g;
    if (back) {
      rec = this.throwBackable(unit).find((r) => !choice.recId || r.id === choice.recId);
      if (!rec) return { ok: false, error: "There's no grenade you can reach." };
      g = GRENADES[rec.grenade];
    } else {
      const have = grenadesOf(unit.character);
      const id = choice.grenade && have[choice.grenade] ? choice.grenade : Object.keys(have)[0];
      if (!id) return { ok: false, error: "You have no grenades." };
      g = GRENADES[id];
    }
    const hex = choice.targetHex;
    if (!hex || !inBoard(this.board, hex)) return { ok: false, error: "Pick a hex to throw at." };
    const distance = hexDistance(this.hexOf(unit), hex);
    const range = this.throwRange(unit, back);
    if (distance > range) return { ok: false, error: `Too far: you can throw ${range} hex${range === 1 ? "" : "es"}${back ? " (half range, throwing it back)" : ""}.` };
    const sight = lineOfSight(this.board, unit.pos, hexCenter(this.board, hex), this.state.openedDoors || {});
    if (!sight.clear) return { ok: false, error: `You can't throw there (${sight.reason === "height" ? "high ground in the way" : "a wall in the way"}).` };
    const cook = back || g.impact ? 0 : Math.max(0, Math.min(GRENADE_RULES.maxCook, Math.round((Number(choice.cook) || 0) * 2) / 2));
    const timing = this.grenadeTiming(unit, { back, cook });
    const profile = this.grenadeProfile(unit, g, distance);
    // Sticky Bomb: thrown at a person on that hex.
    const stickTo = g.sticky && !back ? this.others(unit.id).find((u) => !u.defeated && u.pos && sameHex(this.hexOf(u), hex)) : null;
    if (g.sticky && !back && !stickTo) return { ok: false, error: "A Sticky Bomb is thrown at a person: pick a hex with someone on it." };
    if (stickTo) profile.stickTo = stickTo.id;
    return { ok: true, back, rec, grenade: g, stickTo: stickTo?.id || null, targetHex: { col: hex.col, row: hex.row }, distance, range, cook, timing, profile, inBlast: this.blastVictims(hex, g).map((v) => ({ id: v.unit.id, share: v.share })) };
  }
  // Dropped at your feet: interrupted (or downed) while holding a live grenade.
  dropGrenade(unit) {
    for (const r of this.liveGrenades()) {
      if (r.held !== unit.id) continue;
      r.held = null;
      r.hex = { ...this.hexOf(unit) };
      r.landAt = this.state.time;
      if (GRENADES[r.grenade].impact) r.explodeAt = this.state.time;
      this.log(`${unit.character.name} drops the ${GRENADES[r.grenade].name} at their feet!`, { kind: "warn", unitId: unit.id });
      this.emit({ type: "grenade-drop", unitId: unit.id, hex: r.hex });
    }
  }
  // A miss drifts hex by hex, any way. A wall or closed door stops it on the near side (Jason, 2026-12-23).
  driftFrom(hex, steps) {
    let at = { ...hex }, moved = 0;
    for (; moved < steps; moved += 1) {
      const options = neighbors(this.board, at);
      if (!options.length) break;
      const next = options[Math.floor(this.rng() * options.length) % options.length];
      if (!punchClear(this.board, hexCenter(this.board, at), hexCenter(this.board, next), this.state.openedDoors || {})) return { hex: at, moved, wall: true };
      at = next;
    }
    return { hex: at, moved, wall: false };
  }
  // The throw lands (or drifts). Impact Grenades explode on landing.
  launchGrenade(attacker, p, check) {
    const pf = this.profileOf(p);
    const A = attacker.character;
    const g = GRENADES[pf.grenade];
    const rec = (this.state.rockets || []).find((r) => r.id === p.grenadeRec);
    const need = pf.targetNumber;
    const margin = check.total - need;
    this.snowball(attacker, this.critAt(A, check.total, need));
    let hex = { ...p.targetHex };
    let steps = p.returned ? 0 : margin >= 0 ? 0 : -margin >= GRENADE_RULES.driftFarMiss ? 2 : 1; // Return to Sender: exactly on the thrower
    // Impact Grenade: a critical fail lands it on your own hex.
    if (g.impact && check.total * 2 <= need) { hex = { ...this.hexOf(attacker) }; steps = 0; }
    const drift = this.driftFrom(hex, steps);
    ({ hex, moved: steps } = drift);
    this.log(`${A.name} throws: ${check.total} vs ${need}`, { kind: "roll", unitId: A.id, detail: [rollMath("DEX", pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
    const own = sameHex(hex, this.hexOf(attacker));
    this.log(drift.wall ? `The ${g.name} goes off target and bounces off a wall.` : steps ? `The ${g.name} bounces ${steps} hex${steps === 1 ? "" : "es"} off target!` : own && g.impact && !sameHex(hex, p.targetHex) ? `Critical fail: the ${g.name} lands at ${A.name}'s own feet!` : check.total >= need * 2 ? "A perfect throw: right on the mark." : "Right on target.", { kind: steps || own || drift.wall ? "warn" : "hit", unitId: A.id });
    if (rec) {
      const seconds = Math.max(0.1, GRENADE_RULES.flightPerHex * hexDistance(p.returned ? hexAt(this.board, p.returned.from) : this.hexOf(attacker), hex));
      rec.held = null;
      rec.hex = hex;
      rec.landAt = this.state.time + seconds;
      rec.attackerId = attacker.id;
      rec.profile = pf;
      if (g.impact) rec.explodeAt = rec.landAt;
      const left = rec.explodeAt - this.state.time;
      this.log(g.impact ? `It lands in ${fmt(seconds, 2)}s and explodes on impact.` : `It lands in ${fmt(seconds, 2)}s; the fuse has ${fmt(Math.max(0, left), 1)}s left.`, { kind: "action", unitId: A.id });
      this.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...(p.returned?.from || attacker.pos) }, to: hexCenter(this.board, hex), drift: steps, seconds, grenade: g.id });
    }
    this.afterAttack(attacker);
    return true;
  }
  // Explosions blow holes in walls and doors (Jason): the hex's edges; big
  // blasts (Rocket Launcher, Frag Grenade) one hex further.
  breachWalls(hex, big) {
    const center = hexCenter(this.board, hex);
    const r = this.board.radius * (big ? 2.75 : 1.05);
    const near = nearestWall(this.board, center, r);
    if (!near) return;
    const opened = (this.state.openedDoors ||= {});
    opened[`~b${++this.state.seq}`] = { x: +center.x.toFixed(1), y: +center.y.toFixed(1), r: +r.toFixed(1) };
    this.log("The blast blows a hole in the wall!", { kind: "warn" });
    this.emit({ type: "breach", at: center, r });
  }
  // Flashbang: Decision meters to 0, actions in Preparation or Execution
  // interrupted, −4 To-Hit for 5 s. No damage.
  flashbang(r) {
    const g = GRENADES[r.grenade];
    const victims = this.blastVictims(r.hex, g);
    const center = hexCenter(this.board, r.hex);
    this.emit({ type: "explosion", attackerId: r.attackerId, at: center, hex: r.hex, reach: g.splash.shares.length - 1, flash: true });
    this.log(`FLASH! The Flashbang goes off${victims.length ? `: ${victims.map((v) => v.unit.character.name).join(", ")} ${victims.length === 1 ? "is" : "are"} blinded` : " (no one close enough)"}.`, { kind: "hit", unitId: r.attackerId });
    for (const { unit } of victims) {
      unit.flashUntil = this.state.time + g.flash.seconds;
      // Clear Eyes (mini Ability): no interrupt (the rest still happens).
      if (["preparation", "execution"].includes(unit.phase) && !unit.awaitingResolution && !unit.finishedExecution) { if (ownsAbility(unit.character, "clear-eyes")) this.log(`${unit.character.name}: Clear Eyes, their action carries on.`, { kind: "action", unitId: unit.id }); else this.interrupt(unit); }
      else if (unit.phase === "decision") {
        unit.atb = 0;
        unit.preFill = 0;
        unit.ready = false;
        unit.hold = null;
        this.state.queue = this.state.queue.filter((id) => id !== unit.id);
      }
      this.log(`${unit.character.name}: Decision meter → 0%, −${-g.flash.toHit} To-Hit for ${g.flash.seconds}s.`, { kind: "warn", unitId: unit.id });
    }
  }

  // Who a blast centred on `hex` would hit right now, and their share.
  // shift: +1 when the rocket drifted (unused) or for future rules.
  blastVictims(hex, w = Object.values(WEAPONS).find((x) => x.splash)) {
    const shares = w?.splash?.shares || [1];
    return this.state.units.filter((u) => !u.defeated && u.pos).map((u) => {
      const d = hexDistance(this.hexOf(u), hex);
      return d < shares.length ? { unit: u, distance: d, share: shares[d] } : null;
    }).filter(Boolean).sort((a, b) => b.distance - a.distance); // farthest first: pushed away, they make room for the next
  }

  // High ground (Jason, 2026-11-28): "+1 per level of height the attacker is
  // against targets lower than them", guns and Melee alike.
  heightAdvantage(attacker, target) {
    if (!attacker?.pos || !target?.pos) return 0;
    return Math.max(0, heightOf(this.board, this.hexOf(attacker)) - heightOf(this.board, this.hexOf(target)));
  }

  // Everything a roll needs to know about an attack, as plain data (it rides
  // in the pending state to phones). The gun's own To-Hit always applies;
  // one hand takes the gun's one-hand modifier, two hands its two-hand bonus.
  // high: levels the shooter stands above the target (+1 To-Hit each); the
  // Bearkiller's fixed close-range To-Hit ignores it like everything else.
  gunProfile(character, w, { aims = 0, twoHanded = false, distance = 1, high = 0, burst = false, both = false, targetProne = false, shooterProne = false, tripod = false, fan = false, noon = false, bank = false, grape = false, eye = false }) {
    if (grape && w.grape) w = { ...w, spread: w.grape };
    aims = FT.jamAims(this, character, aims); // Signal Jam: Aim gives nothing
    const base = {
      kind: "gun", name: w.name, weapon: w.id, toHitAttr: "DEX", skill: w.skill || "Firearms", skillShort: w.skill === "Ordnance" ? "ORD" : "FIR",
      extraAttr: "PER", twoHanded, distance, between: hexesBetween(distance),
      damageDice: [...w.damageDice], damageAttr: w.damageAttribute, ...(eye ? { eye: true } : {}),
    };
    const fixed = closeRangeToHit(w, distance);
    if (fixed != null) return { ...base, extraDice: [], aims: 0, range: 0, close: true, modifier: fixed, mods: { CLOSE: fixed } };
    const aim = aimModifier(w, aims);
    const hand = twoHanded ? w.twoHandBonus || 0 : (w.hands || 1) === 1 ? w.oneHandMod || 0 : 0;
    // Shotgun spread (Jason, 2026-11-29): no range penalty; the dice and a
    // To-Hit bonus come from the table by distance (the last row is "or more").
    const row = w.spread ? w.spread[Math.min(Math.max(0, Math.round(distance)), w.spread.length - 1)] : null;
    if (row) base.damageDice = [...row.dice];
    // Subsonic (Whisper Rifle): the range penalty doubles past that many hexes.
    const range = row || w.cone ? 0 : rangePenalty(distance, w.range) * (w.subsonic && distance > w.subsonic ? 2 : 1);
    const mods = { GUN: w.toHit };
    if (row?.toHit) mods.SPREAD = row.toHit;
    // Sniper rifles: a flat −5 against anyone closer than the minimum range.
    const tooClose = w.minRange && Math.round(distance) < w.minRange ? GUN_RULES.tooCloseToHit : 0;
    if (tooClose) mods.CLOSE = tooClose;
    if (aim) mods.AIM = aim;
    if (hand) mods[twoHanded ? "TWO" : "ONE"] = hand;
    if (range) mods.RNG = -range;
    if (high > 0) mods.HIGH = high;
    // Combat Rifle 3-Round Burst: +2 To-Hit (Jason changed it from +3).
    const burstHit = burst && w.burst ? w.burst.toHit : 0;
    if (burstHit) mods.BURST = burstHit;
    // Prone (Jason, 2026-11-29): a prone target is harder to shoot unless
    // you're close; a prone shooter gets the gun's own proneToHit (sniper
    // rifles, once Jason gives them stats).
    const lowTarget = targetProne && distance >= PRONE_RULES.gunMinDistance ? PRONE_RULES.gunToHit : 0;
    if (lowTarget) mods.PRONE = lowTarget;
    // Bipod (Elk Hunter): +3 prone or on high ground, −2 standing elsewhere.
    const braced = w.bipod ? (shooterProne || high > 0 ? w.bipod.braced : w.bipod.standing) : shooterProne ? w.proneToHit || 0 : 0;
    if (braced) mods.BRACE = braced;
    // Point blank (Jason, 2026-11-29): every Firearms gun gets +2 To-Hit
    // against a target exactly 1 hex away (not rockets, not Mech weapons).
    const point = Math.round(distance) === 1 && !w.splash && (w.skill || "Firearms") === "Firearms" ? GUN_RULES.pointBlankToHit : 0;
    if (point) mods.POINT = point;
    // Same hex: −1 for a Firearms gun (not the Bullpup Rifle).
    const crowded = Math.round(distance) === 0 && !w.splash && !w.sameHexOk && (w.skill || "Firearms") === "Firearms" ? GUN_RULES.sameHexToHit : 0;
    if (crowded) mods.SAME = crowded;
    // Both Barrels: both rounds at once; the damage is rolled twice (two hits).
    const bothHit = both && w.both ? w.both.toHit || 0 : 0;
    if (bothHit) mods.BOTH = bothHit;
    // Needs a skill (Swarm Smart-SMG: Computers 2) or an Attribute (Sovereign
    // Auto-Mag: DEX 6), or a To-Hit penalty.
    const unskilled = w.needSkill && skillLevel(character, w.needSkill.skill) < w.needSkill.level ? w.needSkill.toHit : 0;
    if (unskilled) mods.SKILL = unskilled;
    const weak = w.minAttr && attributeRating(character, w.minAttr.attr) < w.minAttr.rating ? w.minAttr.toHit : 0;
    if (weak) mods.WEAK = weak;
    // Braced (Light Machine Gun): prone (or on a Tripod), or −4 To-Hit.
    const unbraced = w.brace && !shooterProne ? w.brace : 0;
    if (unbraced) mods.BRACE = unbraced;
    const banked = bank && w.bankShot ? w.bankShot.toHit : 0;
    if (banked) mods.BANK = banked;
    // Tripod: set up while prone, +5 To-Hit with that gun.
    const steady = tripod && shooterProne && w.tripod ? ATTACHMENTS.tripod.toHit : 0;
    if (steady) mods.TRIPOD = steady;
    const fanHit = fan && w.fan ? w.fan.toHit : 0;
    if (fanHit) mods.FAN = fanHit;
    const noonHit = noon && w.highNoon ? w.highNoon : 0;
    if (noonHit) mods.NOON = noonHit;
    if (both && w.both) { const n = w.both.count || 2; base.damageDice = Array.from({ length: n }, () => base.damageDice).flat(); base.splitHits = n; }
    // Weapon effects carried to the hit (On Fire, Suppressed, knockback...).
    for (const key of ["fire", "ambush", "knockback", "critProne", "knockdown", "nonLethal", "piercing", "sedate", "tag", "noMult", "intimidating"]) if (w[key]) base[key] = w[key];
    return { ...base, extraDice: aimDice(character, aims), aims, range, high, burst: Boolean(burstHit), modifier: bothHit + steady + fanHit + noonHit + unbraced + unskilled + weak + banked + w.toHit + aim + hand - range + Math.max(0, high) + burstHit + lowTarget + braced + point + (row?.toHit || 0) + tooClose + crowded, mods };
  }

  // Katana: To-Hit DEX + Melee + the blade's +2 (+ high ground); damage its
  // dice (1d10 in one hand, 2d10 in two) × STR; a critical adds ×1.25.
  meleeProfile(character, w, { twoHanded = false, high = 0, iaido = false, distance = 1 } = {}) {
    const up = Math.max(0, high);
    const dice = twoHanded || !w.oneHandDice ? w.damageDice : w.oneHandDice;
    const mods = { BLADE: w.toHit };
    if (up) mods.HIGH = up;
    const draw = iaido && w.iaido ? w.iaido : 0;
    if (draw) mods.IAIDO = draw;
    // Heavy weapons need strength (Sledgehammer below STR 4, Thunder Maul below STR 8).
    const weak = w.minAttr && attributeRating(character, w.minAttr.attr) < w.minAttr.rating ? w.minAttr.toHit : 0;
    if (weak) mods.WEAK = weak;
    // Twin Daggers: −1 on each stab of the Flurry. Spear: −2 on your own hex.
    const flurry = w.flurry ? w.flurry.toHit : 0;
    if (flurry) mods.FLURRY = flurry;
    const close = w.sameHexToHit && distance === 0 ? w.sameHexToHit : 0;
    if (close) mods.SAME = close;
    const fx = {};
    for (const key of ["fire", "piercing", "critProne", "grind", "sixBonus", "exactReach", "shieldHalf", "backstab", "shockwave", "curse", "electric", "stun"]) if (w[key]) fx[key] = w[key];
    return {
      ...fx,
      kind: "melee", name: w.name, weapon: w.id, toHitAttr: "DEX", skill: "Melee", skillShort: "MEL", extraAttr: null, extraDice: [],
      twoHanded, modifier: w.toHit + up + draw + weak + flurry + close, mods, high: up,
      damageDice: [...dice], damageAttr: w.damageAttribute, critExtra: w.critExtra || 1,
    };
  }

  punchProfile(character, high = 0) {
    const adv = ACTIONS.punch.toHitAdvantage;
    const up = Math.max(0, high);
    return {
      kind: "punch", name: "Punch", toHitAttr: "DEX", skill: "Melee", skillShort: "MEL", extraAttr: null, extraDice: [],
      modifier: adv + up, mods: up ? { ADV: adv, HIGH: up } : { ADV: adv }, high: up,
      // Third-Eye Knuckles (in your pocket): every Punch die one size bigger.
      damageDice: knucklesOn(character) ? attributeDice(character, "STR").map(biggerDie) : [...attributeDice(character, "STR")], damageAttr: "STR",
    };
  }

  // Custom Strikes: the strike this unit may use for a choice (null when
  // it's a plain attack, or they don't own the Ability).
  strikeFor(unit, raw) {
    if (!raw || !ownsAbility(unit.character, "custom-strikes")) return null;
    const s = clampStrike(raw);
    return isPlainStrike(s) ? null : s;
  }

  // A Punch or Slash timing stretched or squeezed by a strike.
  strikeTiming(timing, strike) {
    if (!strike) return timing;
    const fx = strikeEffects(strike);
    const out = { ...timing };
    for (const ph of PHASES) {
      if (!timing[ph]) continue;
      const pct = Math.round((fx.factor[ph] - 1) * 100);
      out[ph] = { ...timing[ph], seconds: timing[ph].seconds * fx.factor[ph], causes: [...(timing[ph].causes || []), ...(pct ? [`${strike.name || "Strike"} ${pct > 0 ? "+" : ""}${pct}%`] : [])] };
    }
    out.total = PHASES.reduce((sum, ph) => sum + (out[ph]?.seconds || 0), 0);
    return out;
  }

  // A Punch or Slash profile with a strike: ±To-Hit and its damage multiplier.
  withStrike(profile, strike) {
    if (!strike) return profile;
    const fx = strikeEffects(strike);
    const mods = { ...profile.mods };
    if (fx.toHit) mods.STRIKE = fx.toHit;
    return { ...profile, modifier: profile.modifier + fx.toHit, mods, strike: { ...strike, damage: fx.damage, toHit: fx.toHit } };
  }

  // Tackle: STR + Brawn vs DEX + Composure, no damage.
  tackleProfile(character) {
    return {
      kind: "tackle", name: "Tackle", toHitAttr: "STR", skill: "Brawn", skillShort: "BRN", extraAttr: null, extraDice: [],
      modifier: 0, mods: {}, high: 0, noDamage: true,
      defense: { attribute: "DEX", skill: "Composure", short: "CMP" },
      damageDice: [], damageAttr: "STR",
    };
  }

  // Unseen Movement: others choose as they see the map; a Ghostwalker's Move hides them, any other action shows them.
  choose(unitId, choice) {
    const unit = this.unit(unitId);
    const from = unit?.pos ? { ...unit.pos } : null, facing = unit?.facing;
    const result = UN.asSeen(this, unitId, () => this.chooseSeen(unitId, choice));
    if (result?.ok !== false && unit) {
      PF.tookTurn(unit); // the 4 Ball
      PLF.chose(this, unit, choice, Boolean(GRENADES[unit.action?.grenade]?.smoke)); // Venus, Neptune
      if (UN.MOVE_CHOICES.includes(choice?.id)) { if (unit.action?.id === "move") UN.startUnseen(this, unit, from, facing); }
      else UN.reveal(this, unit, "action");
    }
    return result;
  }
  chooseSeen(unitId, choice) {
    if (FOG.aimsAtDormant(this, this.unit(unitId), choice)) return { ok: false, error: "You can't see them." };
    const s = this.state;
    const unit = this.unit(unitId);
    if (s.paused) return { ok: false, error: "The GM has paused the game." };
    if (s.status !== "running" || s.pending?.type !== "decision" || s.pending.unitId !== unitId) return { ok: false, error: "Not this character's decision." };
    const refused = GRENADES[choice.grenade]?.smoke ? null : PLF.refusesAttack(this, unit, choice); // Venus
    if (refused) return { ok: false, error: refused };
    let startPhase = "preparation";
    // Inside a Mech only its actions work (Jason).
    const MECH_IDS = ["move", "rocket-feet", "mech-rockets", "minigun", "laser", "mech-exit"];
    if (this.inMech(unit) && !MECH_IDS.includes(choice.id)) return { ok: false, error: "Inside a Mech you can only use the Mech's actions." };
    if (!this.inMech(unit) && MECH_IDS.slice(1).includes(choice.id)) return { ok: false, error: "That's a Mech action: climb into a Mech first." };
    const emp = this.empRefuses(unit, choice); // Drone Shepherd (engine/drones.js): EMP Burst
    if (emp) return emp;
    const timed = (timing) => `PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`;
    if (choice.id === "mech-enter") {
      const m = this.enterableMechs(unit).find((x) => !choice.mechId || x.id === choice.mechId);
      if (!m) return { ok: false, error: "There's no empty Mech next to you." };
      if (unit.prone) return { ok: false, error: "Stand Up first." };
      if (unit.deployedUid) return { ok: false, error: "Pack Up first." };
      const timing = this.mechActionTiming(unit, "mech-enter");
      unit.action = { id: "mech-enter", mechId: m.id, timing: phaseSeconds(timing), detail: timing };
      unit.facing = headingDegrees(unit.pos, this.mechPos(m));
      unit.atb = 0;
      this.log(`${unit.character.name} → Enter Mech (${m.name})`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "mech-exit") {
      if (!this.freeNeighbor(unit, this.hexOf(unit))) return { ok: false, error: "There's no free hex next to the Mech to climb out onto." };
      const timing = this.mechActionTiming(unit, "mech-exit");
      const dest = choice.dest && Number.isInteger(choice.dest.col) ? { col: choice.dest.col, row: choice.dest.row } : null;
      unit.action = { id: "mech-exit", dest, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Exit Mech`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "mech-rockets") {
      const m = this.mechOf(unit);
      const hex = choice.targetHex;
      if (m.rack <= 0) return { ok: false, error: m.rackReloadAt != null ? "The next volley is still loading." : "No rockets left." };
      if (!hex || !inBoard(this.board, hex)) return { ok: false, error: "Pick a hex to fire at." };
      const sight = lineOfSight(this.board, unit.pos, hexCenter(this.board, hex), this.state.openedDoors || {});
      if (!sight.clear) return { ok: false, error: `You can't see that hex (${sight.reason === "height" ? "high ground in the way" : "a wall in the way"}).` };
      const timing = this.mechActionTiming(unit, "mech-rockets");
      unit.facing = headingDegrees(unit.pos, hexCenter(this.board, hex));
      unit.action = { id: "mech-rockets", targetHex: { col: hex.col, row: hex.row }, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Triple Rockets → hex ${hex.col + 1},${hex.row + 1}`, { kind: "action", unitId, detail: [`${timed(timing)} · ${m.rack} in the rack`] });
    } else if (choice.id === "minigun") {
      const m = this.mechOf(unit);
      const w = MECH_WEAPONS["mech-minigun"];
      const option = this.mechActions(unit).find((a) => a.id === "minigun");
      const ids = [...new Set((Array.isArray(choice.targets) ? choice.targets : [choice.targetId]).filter((id) => typeof id === "string"))].slice(0, 3);
      if (m.mag < w.roundsPerBurst) return { ok: false, error: "The Minigun is reloading." };
      if (!ids.length) return { ok: false, error: "Pick 1 to 3 targets in the cone." };
      if (!ids.every((id) => option.targets.includes(id))) return { ok: false, error: "Every target must be in sight." };
      if (!this.coneFits(unit, ids.map((id) => this.unit(id)))) return { ok: false, error: `Those targets don't fit in one ${w.coneDegrees}° cone: pick ones closer together.` };
      // The bursts: 3 targets one each; 2 targets 1st, 2nd, 1st; 1 target all three.
      const bursts = ids.length === 3 ? ids : ids.length === 2 ? [ids[0], ids[1], ids[0]] : [ids[0], ids[0], ids[0]];
      const timing = this.mechActionTiming(unit, "minigun");
      const targets = ids.map((id) => this.unit(id));
      const mid = { x: targets.reduce((s, u) => s + u.pos.x, 0) / targets.length, y: targets.reduce((s, u) => s + u.pos.y, 0) / targets.length };
      unit.facing = headingDegrees(unit.pos, mid);
      unit.action = { id: "minigun", targetId: bursts[0], targets: ids, burstTargets: bursts, bursts: w.bursts, burstIndex: 0, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Minigun → ${targets.map((u) => u.character.name).join(", ")} (To-Hit ${signed(w.toHitByTargets[ids.length])})`, { kind: "action", unitId, detail: [`${timed(timing)} · ${m.mag}/${w.magazine} rounds`] });
    } else if (choice.id === "laser") {
      const w = MECH_WEAPONS["mech-sword"];
      const dashHex = choice.dashHex && Number.isInteger(choice.dashHex.col) ? { col: choice.dashHex.col, row: choice.dashHex.row } : null;
      if (dashHex) { const why = this.dashOk(unit, dashHex); if (why) return { ok: false, error: why }; }
      const from = dashHex || this.hexOf(unit);
      const reach = this.swordTargets(unit, from);
      const targetId = choice.targetId || reach[0]?.id;
      if (!targetId || !reach.some((u) => u.id === targetId)) return { ok: false, error: dashHex ? "No one within 2 hexes of where you'd land." : "No one within 2 hexes (dash to reach farther)." };
      const target = this.unit(targetId);
      const timing = this.mechActionTiming(unit, "laser", { dashHex });
      const dash = dashHex && !sameHex(dashHex, this.hexOf(unit)) ? { from: { ...unit.pos }, to: hexCenter(this.board, dashHex), hex: dashHex, seconds: w.dash.seconds } : null;
      unit.facing = headingDegrees(dash ? dash.to : unit.pos, target.pos);
      unit.action = { id: "laser", targetId, dashing: Boolean(dashHex), ...(dash ? { dash } : {}), timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Laser Sword → ${target.character.name}${dashHex ? ` (Dash to hex ${dashHex.col + 1},${dashHex.row + 1}: +${w.dash.toHit} To-Hit, double damage dice)` : ""}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "fire") {
      const plan = this.firePlan(unit, choice);
      if (!plan.ok) return plan;
      const { gun: g, target, aims, heldAims, draw, twoHanded, reload, burst, auto, both, fan, noon, split, suppress, group, timing, called } = plan;
      unit.facing = headingDegrees(unit.pos, target.pos);
      // Full Auto: Execution is several bursts, each its own To-Hit (like the
      // Mech's Minigun). Akimbo pairs always fire a volley the same way.
      const v = group ? { bursts: group.length } : suppress ? { bursts: suppress.ids.length } : auto ? g.weapon.auto : fan ? { bursts: g.mag, rounds: 1 } : g.weapon.volley;
      // Who each burst goes at: split (1st, 2nd, 1st …), the line, or one target.
      const order = group || (suppress ? suppress.ids : split ? Array.from({ length: v.bursts }, (_, i) => split[i % split.length]) : Array(v?.bursts || 0).fill(target.id));
      const bursts = v ? { auto: !group, bursts: v.bursts, burstIndex: 0, burstTargets: order, ...(group ? { shared: true, group: true } : {}), ...(suppress ? { suppress: true } : {}), ...(split ? { targets: split } : {}) } : {};
      unit.action = { id: "fire", targetId: target.id, gunUid: g.uid, weapon: g.weapon.id, aims, heldAims, draw, twoHanded, reload, burst, both, fan, noon, bank: plan.bank, grape: plan.grape, ...(plan.eye ? { eye: true } : {}), ...bursts, ...(called ? { called } : {}), timing: phaseSeconds(timing), detail: timing };
      unit.lastAutoUid = auto ? g.uid : null;
      if (plan.breath) this.spendBreath(unit);
      BM.bmChooseFire(this, unit, plan); // Black Market weapons: Sweep, the Erasure Beam's line
      unit.atb = 0;
      const extras = [called ? `Called Shot: ${CS.slotName(called)}` : "", group ? `${g.weapon.cone ? "Cone" : "Rail line"}: ${group.map((id) => this.unit(id).character.name).join(", ")}` : "", suppress ? `Suppressing Fire at ${suppress.ids.map((id) => this.unit(id).character.name).join(", ")}` : "", split ? `Full Auto split ${split.map((id) => this.unit(id).character.name).join(" / ")}` : "", fan ? `Fan the Hammer, ${g.mag} shots` : "", noon ? "High Noon" : "", auto ? `Full Auto, ${g.weapon.auto.bursts} bursts` : g.weapon.volley ? `Akimbo, ${g.weapon.volley.bursts} shots` : "", both ? "Both Barrels" : "", heldAims ? `Held Aim ×${heldAims}` : "", burst ? "3-Round Burst" : "", draw ? "Draw" : "", aims ? `Aim ×${aims}` : "", plan.eye ? "The Eye Ball" : "", twoHanded ? "two-handed" : "", reload ? "Reload" : ""].filter(Boolean);
      this.log(`${unit.character.name} → Fire ${g.weapon.name} → ${target.character.name}${extras.length ? ` (${extras.join(", ")})` : ""}`, {
        kind: "action", unitId,
        detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s · ${g.mag}/${g.weapon.magazine} in the magazine`],
      });
    } else if (choice.id === "slash") {
      const plan = this.slashPlan(unit, choice);
      if (!plan.ok) return plan;
      const { gun: g, target, twoHanded, draw, iaido, timing, strike, called } = plan;
      unit.facing = headingDegrees(unit.pos, target.pos);
      // Ground Pound (Sledgehammer): everyone on the target's hex, one roll.
      // Flurry (Twin Daggers): two stabs, each its own To-Hit.
      const here = this.hexOf(target);
      const pound = g.weapon.groundPound ? this.others(unit.id).filter((u) => !u.defeated && u.pos && sameHex(this.hexOf(u), here)).sort((x, y) => (x === target ? -1 : y === target ? 1 : 0)).map((u) => u.id) : null;
      const swings = pound && pound.length > 1 ? { shared: true, bursts: pound.length, burstIndex: 0, burstTargets: pound }
        : g.weapon.flurry ? { bursts: g.weapon.flurry.stabs, burstIndex: 0, burstTargets: Array(g.weapon.flurry.stabs).fill(target.id) } : {};
      unit.action = { id: "slash", targetId: target.id, gunUid: g.uid, weapon: g.weapon.id, draw, twoHanded, iaido, ...swings,
        ...(g.weapon.rocketBoost ? { momentumHexes: Math.max(unit.momentum || 0, g.weapon.rocketBoost) } : {}), timing: phaseSeconds(timing), detail: timing, ...(strike ? { strike } : {}), ...(called ? { called } : {}) };
      unit.atb = 0;
      const extras = [called ? `Called Shot: ${CS.slotName(called)}` : "", strike ? strikeLabel(strike) : "", draw ? "Draw" : "", twoHanded || (g.weapon.hands || 1) === 2 ? "two hands" : "one hand"].filter(Boolean);
      this.log(`${unit.character.name} → ${g.weapon.name} → ${target.character.name} (${extras.join(", ")})`, {
        kind: "action", unitId,
        detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`],
      });
    } else if (choice.id === "throw-spear") {
      const opt = this.availableActions(unitId).find((a) => a.id === "throw-spear");
      const target = this.unit(choice.targetId || opt?.targets?.[0]);
      if (!opt?.enabled || !target || !opt.targets.includes(target.id)) return { ok: false, error: "No one in throwing range." };
      const g = this.guns(unit).find((x) => x.weapon.throwable);
      const timing = this.grenadeTiming(unit, {});
      unit.facing = headingDegrees(unit.pos, target.pos);
      unit.action = { id: "throw-spear", targetId: target.id, gunUid: g.uid, weapon: g.weapon.id, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Throw Spear → ${target.character.name}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "wake") {
      const targets = this.wakeTargets(unit).map((u) => u.id), targetId = choice.targetId || targets[0];
      if (!targets.includes(targetId)) return { ok: false, error: "No one asleep on your hex to wake." };
      const timing = recoveryOnlyTiming(SLEEP_RULES.wakeSeconds, "Wake");
      unit.action = { id: "wake", targetId, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → Wake → ${this.unit(targetId).character.name}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "carry" || choice.id === "loot") {
      const option = this.availableActions(unitId).find((a) => a.id === choice.id);
      const targetId = choice.targetId || option?.targets?.[0];
      if (!option?.enabled || !option.targets.includes(targetId)) return { ok: false, error: choice.id === "carry" ? "No one down on your hex to carry." : "Nothing to loot here." };
      const seconds = choice.id === "carry" ? CARRY_RULES.pickUpSeconds : this.lootSeconds(unit);
      const timing = recoveryOnlyTiming(seconds, choice.id === "carry" ? "Pick up" : "Loot");
      unit.action = { id: choice.id, targetId, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → ${choice.id === "carry" ? "Carry Body" : "Loot"} → ${this.unit(targetId).character.name}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "put-down") {
      if (!unit.carrying) return { ok: false, error: "You aren't carrying anyone." };
      const timing = recoveryOnlyTiming(CARRY_RULES.putDownSeconds, "Put down");
      unit.action = { id: "put-down", timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → Put Down`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "grab") {
      if (!(this.state.loose || []).some((l) => sameHex(l.hex, this.hexOf(unit)))) return { ok: false, error: "Nothing to grab here." };
      const timing = recoveryOnlyTiming(1, "Grab Spear");
      unit.action = { id: "grab", timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → Grab Spear`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "deploy" || choice.id === "pack-up") {
      const g = choice.id === "deploy" ? this.guns(unit).find((x) => x.weapon.deploy && (!choice.gunUid || x.uid === choice.gunUid)) : this.gun(unit, unit.deployedUid);
      if (!g) return { ok: false, error: choice.id === "deploy" ? "Nothing to set up." : "Nothing is set up." };
      if (choice.id === "deploy" && unit.deployedUid) return { ok: false, error: "Something is already set up." };
      if (choice.id === "deploy" && !g.drawn && this.freeHands(unit) < this.handsFor(g)) return { ok: false, error: "Your hands are full." };
      const timing = recoveryOnlyTiming(g.weapon.deploy, choice.id === "deploy" ? "Deploy" : "Pack Up");
      unit.action = { id: choice.id, gunUid: g.uid, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → ${choice.id === "deploy" ? "Deploy" : "Pack Up"} the ${g.weapon.name} (${g.weapon.deploy}s)`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "breach") {
      const plan = this.breachPlan(unit, choice);
      if (!plan.ok) return plan;
      unit.action = { id: "breach", gunUid: plan.gun.uid, targetHex: plan.targetHex, draw: !plan.gun.drawn, timing: phaseSeconds(plan.timing), detail: plan.timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Breach hex ${plan.targetHex.col + 1},${plan.targetHex.row + 1} (Door Kicker)`, { kind: "action", unitId, detail: [timed(plan.timing)] });
    } else if (choice.id === "use-item") {
      const it = this.fightItems(unit).find((i) => i.index === choice.index && i.name === choice.name);
      if (!it) return { ok: false, error: "That item isn't there any more." };
      if (it.blocked) return { ok: false, error: it.blocked };
      const targetId = it.target ? (choice.targetId || it.targets[0]) : null;
      if (it.target && !it.targets.includes(targetId)) return { ok: false, error: it.target === "downed" ? "No one down on your hex." : "Pick someone on your hex." };
      const timing = this.itemTiming(unit, unit.character.items[it.index]);
      unit.action = { id: "use-item", index: it.index, name: it.name, targetId, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      const who = targetId && targetId !== unitId ? ` → ${this.unit(targetId).character.name}` : "";
      this.log(`${unit.character.name} → Use ${it.name}${who}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "tripod") {
      const g = this.guns(unit).find((x) => x.weapon.tripod && unit.tripodUid !== x.uid && (!choice.gunUid || x.uid === choice.gunUid));
      if (!unit.prone) return { ok: false, error: "A Tripod goes up only while you're prone." };
      if (!g) return { ok: false, error: "No gun with a Tripod to set up." };
      const timing = gunTiming(unit.character, { phases: ATTACHMENTS.tripod.phases });
      unit.action = { id: "tripod", gunUid: g.uid, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Set Up Tripod (${g.weapon.name})`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "throw" || choice.id === "throw-back") {
      const back = choice.id === "throw-back";
      const plan = this.throwPlan(unit, { ...choice, back });
      if (!plan.ok) return plan;
      const g = plan.grenade;
      let rec = plan.rec;
      if (back) {
        // Stuck to you (Sticky Bomb): REA + Awareness vs 16 to pull it off first.
        if (rec.stuck === unit.id) {
          const check = autoCheck(this.rng, unit.character, "REA", "Awareness", { modifier: skillForRolls(unit.character, "Awareness") - skillLevel(unit.character, "Awareness") + this.stimRollMod(unit, null), luck: PF.autoLuck(this, unit) });
          const dice = check.results, total = check.total;
          const need = g.sticky.check;
          this.snowball(unit, this.critAt(unit.character, total, need));
          this.log(`${unit.character.name} tries to pull the Sticky Bomb off: REA ${dice.join("+")} keep 2 + Awareness ${skillForRolls(unit.character, "Awareness")}${gearSkillNames(unit.character, "Awareness") ? ` (${gearSkillNames(unit.character, "Awareness")})` : ""}${corePenalty(unit.character) ? ` · Core ${coreSigned(corePenalty(unit.character))}` : ""} = ${total} vs ${need}`, { kind: "roll", unitId });
          if (total < need) {
            const t = recoveryOnlyTiming(g.sticky.pullSeconds, "Pull it off (failed)");
            unit.action = { id: "pull-fail", timing: phaseSeconds(t), detail: t };
            unit.atb = 0;
            startPhase = "recovery";
            this.log("It won't come off!", { kind: "warn", unitId });
            rec = null;
          } else { rec.stuck = null; rec.follow = null; this.log("Pulled off!", { kind: "action", unitId }); }
        }
        if (rec) { rec.held = unit.id; rec.hex = { ...this.hexOf(unit) }; rec.landAt = null; }
      } else {
        // Pulling the pin starts the fuse (an Impact Grenade has none).
        { const one = (unit.character.items || []).find((i) => i.grenade === g.id && !i.uid && i.amount > 0);
          useGrenade(unit.character, g.id);
          if (one) noteGear(this, { kind: "grenade", unitId, grenade: g.id, item: { ...one, amount: 1 } }); }
        rec = { id: ++s.seq, grenade: g.id, attackerId: unit.id, hex: { ...this.hexOf(unit) }, held: unit.id, landAt: null, explodeAt: g.impact ? Infinity : s.time + GRENADE_RULES.fuse, critical: false, profile: plan.profile };
        (s.rockets ||= []).push(rec);
      }
      if (!rec) { /* the pull failed: the action above stands */ } else {
      unit.facing = headingDegrees(unit.pos, hexCenter(this.board, plan.targetHex));
      unit.action = { id: choice.id, targetHex: plan.targetHex, grenadeRec: rec.id, grenade: g.id, cook: plan.cook, stickTo: plan.stickTo, timing: phaseSeconds(plan.timing), detail: plan.timing };
      unit.atb = 0;
      const fuseLeft = rec.explodeAt - s.time;
      this.log(`${unit.character.name} → ${back ? "throws back" : "Throw"} ${g.name} → hex ${plan.targetHex.col + 1},${plan.targetHex.row + 1}${plan.cook ? ` (cooking ${plan.cook}s)` : ""}`, {
        kind: "action", unitId,
        detail: [`${timed(plan.timing)} · needs ${plan.profile.targetNumber}+${g.impact ? " · explodes on impact" : ` · fuse ${fmt(fuseLeft, 1)}s left`}`],
      });
      }
    } else if (choice.id === "rocket") {
      const plan = this.rocketPlan(unit, choice);
      if (!plan.ok) return plan;
      const { gun: g, targetHex, aims, draw, reload, timing } = plan;
      unit.facing = headingDegrees(unit.pos, hexCenter(this.board, targetHex));
      unit.action = { id: "rocket", targetHex, gunUid: g.uid, weapon: g.weapon.id, aims, draw, reload, lockId: plan.lockId || null, timing: phaseSeconds(timing), detail: timing };
      if (plan.breath) this.spendBreath(unit);
      unit.atb = 0;
      const extras = [draw ? "Draw" : "", aims ? `Aim ×${aims}` : "", reload ? "Reload" : ""].filter(Boolean);
      this.log(`${unit.character.name} → Fire ${g.weapon.name} → hex ${targetHex.col + 1},${targetHex.row + 1}${extras.length ? ` (${extras.join(", ")})` : ""}`, {
        kind: "action", unitId,
        detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`],
      });
    } else if (choice.id === "reload" || choice.id === "draw" || choice.id === "put-away") {
      const option = this.availableActions(unitId).find((a) => a.id === choice.id);
      const g = option && (choice.gunUid ? option.guns.find((x) => x.uid === choice.gunUid) : option.guns[0]);
      if (!g) return { ok: false, error: choice.id === "reload" ? "Nothing to reload (or no ammo)." : choice.id === "put-away" ? "Nothing in your hands to put away." : "No gun to draw (or your hands are full)." };
      const timing = soloGunTiming(choice.id, this.gun(unit, g.uid).weapon, this.reloadRounds(unit, this.gun(unit, g.uid)), unit.character);
      unit.action = { id: choice.id, gunUid: g.uid, weapon: this.gun(unit, g.uid).weapon.id, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      // All Recovery: a hit meanwhile counts ×2, and it can't be interrupted.
      startPhase = "recovery";
      this.log(`${unit.character.name} → ${{ reload: "Reload", draw: "Draw", "put-away": "Put Away" }[choice.id]} ${g.name}`, { kind: "action", unitId, detail: [`REC ${fmt(timing.total, 1)}s (counts as Recovery)`] });
    } else if (choice.id === "armor") {
      // Put on (uid) or take off (no uid) one piece of armor: 10 s, all Recovery.
      const c = unit.character;
      const slot = choice.slot;
      const uid = choice.uid || null;
      if (!ARMOR_SLOTS.includes(slot)) return { ok: false, error: "No such armor slot." };
      const item = uid && (c.items || []).find((i) => i.uid === uid);
      if (uid && (!item || item.slot !== slot)) return { ok: false, error: "That doesn't go there." };
      if (!uid && !c.worn?.[slot]) return { ok: false, error: "Nothing to take off there." };
      if (uid && c.worn?.[slot] === uid) return { ok: false, error: "You're already wearing that." };
      // Quick Change (Ability): 5 seconds instead of 10.
      const seconds = ownsAbility(c, "quick-change") ? QUICK_CHANGE_SECONDS : ARMOR_RULES.changeSeconds;
      const timing = recoveryOnlyTiming(seconds, uid ? "Put on armor" : "Take off armor");
      unit.action = { id: "armor", slot, uid, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      const worn = c.worn?.[slot] && (c.items || []).find((i) => i.uid === c.worn[slot]);
      this.log(`${c.name} → ${uid ? `Put on ${item.name}` : `Take off ${worn?.name || "armor"}`}`, { kind: "action", unitId, detail: [`REC ${fmt(timing.total, 1)}s (counts as Recovery)`] });
    } else if (choice.id === "punch") {
      if (unit.prone) return { ok: false, error: "Stand Up first: no Melee while you're prone." };
      const options = this.availableActions(unitId).find((a) => a.id === "punch");
      const targetId = choice.targetId || options?.targets?.[0];
      if (!options || !options.enabled) return { ok: false, error: "Punching needs a free hand." };
      if (!options.targets.includes(targetId)) return { ok: false, error: "No target in reach." };
      const strike = this.strikeFor(unit, choice.strike);
      let timing = this.strikeTiming(actionTiming(unit.character, "punch"), strike);
      const target = this.unit(targetId);
      const cs = CS.calledFor(this, unit, target, "punch", choice.called);
      if (cs.error) return { ok: false, error: cs.error };
      const called = cs.slot;
      if (called) timing = CS.calledTiming(timing);
      unit.facing = headingDegrees(unit.pos, target.pos);
      // Exertion is chosen in the To-Hit prompt when the punch lands.
      unit.action = { id: "punch", targetId, timing: phaseSeconds(timing), detail: timing, ...(strike ? { strike } : {}), ...(called ? { called } : {}) };
      unit.atb = 0;
      const tags = [called ? `Called Shot: ${CS.slotName(called)}` : "", strike ? strikeLabel(strike) : ""].filter(Boolean);
      this.log(`${unit.character.name} → Punch → ${target.character.name}${tags.length ? ` (${tags.join(", ")})` : ""}`, {
        kind: "action", unitId,
        detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`],
      });
    } else if (choice.id === "tackle") {
      const option = this.availableActions(unitId).find((a) => a.id === "tackle");
      const targetId = choice.targetId || option?.targets?.[0];
      if (!option) return { ok: false, error: this.canTackle(unit) ? "Tackle needs someone on your hex." : "Tackle needs Brawn 2." };
      if (!option.targets.includes(targetId)) return { ok: false, error: "No one on your hex to tackle." };
      const timing = actionTiming(unit.character, "tackle");
      const target = this.unit(targetId);
      unit.action = { id: "tackle", targetId, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Tackle → ${target.character.name}`, {
        kind: "action", unitId,
        detail: [`PREP ${fmt(timing.preparation.seconds)}s · EXEC ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s = ${fmt(timing.total)}s`],
      });
    } else if (choice.id === "detain" || choice.id === "disarm") {
      const option = this.availableActions(unitId).find((a) => a.id === choice.id);
      const targetId = choice.targetId || option?.targets?.[0];
      const what = choice.id === "detain" ? "Detain" : "Disarm";
      if (!option?.enabled) return { ok: false, error: `${what} needs someone on your hex${choice.id === "disarm" ? " holding a weapon" : ""}.` };
      if (!option.targets.includes(targetId)) return { ok: false, error: `No one on your hex to ${what.toLowerCase()}.` };
      // Same phases as Tackle (Jason: "All three ... 2.5 s / 2.5 s / 3 s").
      const timing = actionTiming(unit.character, "tackle");
      const target = this.unit(targetId);
      unit.action = { id: choice.id, targetId, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → ${what} → ${target.character.name}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "break-free") {
      const holder = this.unit(unit.detainedBy);
      if (!holder) return { ok: false, error: "No one is holding you." };
      const z = { seconds: 0, base: 0, reduction: 0, causes: [] };
      const timing = { preparation: { ...z }, execution: { ...z, seconds: DETAIN_RULES.breakFreeSeconds, base: DETAIN_RULES.breakFreeSeconds, causes: ["Break Free"] }, recovery: { ...z }, total: DETAIN_RULES.breakFreeSeconds };
      unit.action = { id: "break-free", targetId: holder.id, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      this.log(`${unit.character.name} → Break Free (from ${holder.character.name})`, { kind: "action", unitId });
    } else if (choice.id === "keep-hold" || choice.id === "release") {
      if (!unit.detaining) return { ok: false, error: "You aren't holding anyone." };
      if (choice.id === "release") {
        // Letting go costs nothing: the turn carries on with every action back.
        this.releaseDetain(unitId);
        this.emit({ type: "pending", pending: s.pending });
        return { ok: true };
      }
      this.log(`${unit.character.name} keeps holding ${this.unit(unit.detaining)?.character.name}.`, { kind: "action", unitId });
      s.queue = s.queue.filter((id) => id !== unitId);
      s.pending = null;
      this.toDecision(unit, 0);
      this.startNextPending();
      this.emit({ type: "chosen", unitId, choice });
      return { ok: true };
    } else if (choice.id === "prone") {
      if (unit.prone) return { ok: false, error: "You're already prone." };
      if (!this.canGoProne(unit)) return { ok: false, error: "You can't go prone." };
      const timing = recoveryOnlyTiming(PRONE_RULES.dropSeconds, "Go prone");
      unit.action = { id: "prone", timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → Prone`, { kind: "action", unitId, detail: [`REC ${fmt(timing.total, 1)}s (counts as Recovery)`] });
    } else if (choice.id === "guard-up") {
      if (!ownsAbility(unit.character, "guard-up")) return { ok: false, error: "Guard Up is an Ability you don't have." };
      const timing = this.guardTiming();
      unit.action = { id: "guard-up", timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      const full = skillLevel(unit.character, "Dodge") * GUARD_RULES.perDodge + GUARD_RULES.flat;
      this.log(`${unit.character.name} → Guard Up (+${full} Defense, then −1 every ${GUARD_RULES.dropEvery}s)`, { kind: "action", unitId, detail: [timed(timing)] });
      this.emit({ type: "guard", unitId, on: true });
    } else if (choice.id === "double-or-nothing" || choice.id === "critical-mass") {
      const id = choice.id, name = ACTIONS[id].name;
      if (!ownsAbility(unit.character, `ce:${id}`)) return { ok: false, error: `${name} is an Ability you don't have.` };
      if (id === "double-or-nothing" && unit.used?.[id]) return { ok: false, error: "Double or Nothing works once per fight." };
      const timing = this.baseTiming(unitId, id);
      unit.action = { id, timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      if (id === "double-or-nothing") (unit.used ||= {})[id] = "started";
      this.log(`${unit.character.name} → ${name}`, { kind: "action", unitId, detail: [timed(timing)] });
    } else if (choice.id === "stand") {
      if (!unit.prone) return { ok: false, error: "You're already standing." };
      const timing = recoveryOnlyTiming(TACKLE_RULES.standSeconds, "Stand Up");
      unit.action = { id: "stand", timing: phaseSeconds(timing), detail: timing };
      unit.atb = 0;
      startPhase = "recovery";
      this.log(`${unit.character.name} → Stand Up`, { kind: "action", unitId, detail: [`REC ${fmt(timing.total, 1)}s (counts as Recovery)`] });
    } else if (isDroneAction(choice.id)) {
      const r = this.chooseDrone(unit, choice); // Drone Shepherd (engine/drones.js)
      if (!r.ok || r.free) return r;
    } else if (choice.id === "throw-object") {
      const r = this.chooseThrowObject(unit, choice); // Throw Object (engine/objectcombat.js)
      if (!r.ok) return r;
    } else if (choice.id === "hit-object") {
      const r = this.chooseObjectAttack(unit, choice); // Hit Object (engine/objectcombat.js)
      if (!r.ok) return r;
    } else if (choice.id === "move" || choice.id === "sprint" || choice.id === "rocket-feet") {
      if (s.freeze?.unitId === unitId) return { ok: false, error: "You can't move while time is frozen." };
      if (unit.prone) return { ok: false, error: "Stand Up before moving." };
      if (unit.deployedUid) return { ok: false, error: "Pack Up before moving." };
      const rocketFeet = choice.id === "rocket-feet";
      const sprint = !rocketFeet && (choice.id === "sprint" || Boolean(choice.sprint));
      if (sprint && (this.inMech(unit) || !ownsAbility(unit.character, "sprint"))) return { ok: false, error: this.inMech(unit) ? "A Mech can't Sprint." : "Sprint is an Ability you don't have." };
      const dest = choice.dest;
      const destHex = dest && hexAt(this.board, dest);
      if (!destHex || !inBoard(this.board, destHex)) return { ok: false, error: "Choose a hex on the map." };
      const to = hexCenter(this.board, destHex);
      if (distanceInHexes(this.board, unit.pos, to) < 0.05) return { ok: false, error: "Already there." };
      const blocked = this.hexBlockedFor(unit, destHex);
      if (blocked) return { ok: false, error: `You can't stop there: ${blocked}.` };
      const plan = this.planMoveFor(unit, destHex, rocketFeet);
      if (!plan) return { ok: false, error: "Too steep: there's no way up there." };
      const distance = plan.total; // hexes walked + climbing
      const timing = this.moveTiming(unit, distance, sprint, rocketFeet);
      unit.action = { id: "move", sprint, ...(rocketFeet ? { rocketFeet: true } : {}), from: { ...unit.pos }, to, destHex, distance, walked: plan.length, path: plan.points, extras: plan.extras, timing: phaseSeconds(timing), detail: timing };
      unit.facing = headingDegrees(unit.pos, plan.points[1] || to);
      // Moving keeps the full Decision meter (Spaceship Architect): arriving lets the character act at once.
      // e.g. "(5.0 walked + 4 climbing + 1 door, going around)"
      const spd = this.moveSpeedOf(unit, rocketFeet);
      const doorHexes = plan.doors ? plan.doors * this.doorSeconds(unit) * spd / CONFIG.secondsPerMoveSpeed : 0;
      const climbing = Math.max(0, plan.extra - doorHexes);
      const parts = [climbing > 0.05 ? `${fmt(climbing, 0)} climbing` : "", plan.doors ? `${plan.doors} door${plan.doors === 1 ? "" : "s"} (+${fmt(plan.doors * this.doorSeconds(unit), 1)}s)` : ""].filter(Boolean);
      const climb = parts.length ? ` (${fmt(plan.length, 1)} walked + ${parts.join(" + ")}${plan.routed ? ", going around" : ""})` : plan.routed ? " (going around)" : "";
      this.log(`${unit.character.name} → ${rocketFeet ? "Rocket Feet" : sprint ? "Sprint" : "Move"} ${fmt(distance, 1)} hex${climb}`, {
        kind: "action", unitId,
        detail: [rocketFeet
          ? `ROCKET FEET: PREP ${fmt(timing.preparation.seconds)}s · MOVE SPD ${spd} · TRAVEL ${fmt(timing.execution.seconds)}s · REC ${fmt(timing.recovery.seconds)}s`
          : sprint
            ? `SPRINT: PREP ${fmt(timing.preparation.seconds)}s run-up · MOVE SPD ${spd} ×${SPRINT.speed} · TRAVEL ${fmt(timing.execution.seconds)}s · Dodge +${SPRINT.dodge} while running`
            : `MOVE SPD ${spd} · ${CONFIG.secondsPerMoveSpeed}s per ${spd} hex · TRAVEL ${fmt(timing.execution.seconds)}s`],
      });
    } else if (choice.id === "first-aid") {
      const r = this.chooseFirstAid(unit, choice); // engine/deathsave.js
      if (!r.ok) return r;
    } else if (choice.id === "purge-nanites") {
      // Black Market weapons: a Medical check on someone's nanites.
      const r = BM.bmChoosePurge(this, unit, choice);
      if (!r.ok) return r;
    } else {
      return { ok: false, error: "That option is coming soon." };
    }
    // Counterattack: starting with a melee attack freezes everyone else.
    if (unit.counterReady) {
      unit.counterReady = false;
      if (COUNTER_RULES.meleeActions.includes(unit.action.id)) this.startFreeze(unit);
    }
    // Every action chosen while time is frozen: +4 To-Hit (Claude Code's call:
    // it keeps it even if it lands after the freeze ends).
    if (s.freeze?.unitId === unitId) {
      unit.action.frozenToHit = COUNTER_RULES.toHit;
      this.log(`${unit.character.name}: +${COUNTER_RULES.toHit} To-Hit (time is frozen).`, { kind: "action", unitId });
    }
    // Momentum Attack: a Punch or Slash right after a Move carries the hexes
    // that Move covered. Any action uses up (or loses) the momentum.
    if ((unit.action.id === "punch" || unit.action.id === "slash") && unit.momentum > 0 && ownsAbility(unit.character, "momentum")) {
      const hexes = Math.min(unit.momentum, moveSpeed(unit.character));
      unit.action.momentumHexes = Math.max(hexes, unit.action.momentumHexes || 0); // (never less than a Rocket Hammer's own boost)
      this.log(`${unit.character.name}: Momentum Attack! ${hexes} hex${hexes === 1 ? "" : "es"} of run-up → ×${fmt(1 + hexes * momentumPerHex(unit.character), 2)} damage.`, { kind: "action", unitId });
    }
    unit.momentum = 0;
    // Sprint: the action right after a Sprint carries the run into its Recovery.
    if (unit.coast && unit.action.id !== "move") unit.action.coast = { ...unit.coast };
    unit.coast = null;
    // Spin-Up holds only while you keep firing the same gun.
    if (!(unit.action?.id === "fire" && WEAPONS[unit.action.weapon]?.spinUp)) unit.spunUid = null;
    else unit.spunUid = unit.action.gunUid;
    // Recoil (.600 Nitro Express): this action's Preparation is longer.
    if (unit.recoilPrep && startPhase === "preparation" && unit.action?.timing) {
      unit.action.timing.preparation += unit.recoilPrep;
      this.log(`${unit.character.name}: recoil from the last shot, +${unit.recoilPrep}s Preparation.`, { kind: "action", unitId });
    }
    unit.recoilPrep = 0;
    unit.recoilDodge = 0;
    // Change of Plans (Jason, 2026-12-13): the action you switch to has 0 seconds of Preparation, *whatever is in it.
    if (unit.planSwitch && startPhase === "preparation" && unit.action?.timing) {
      unit.action.timing.preparation = 0;
      if (unit.action.detail?.preparation) unit.action.detail = { ...unit.action.detail, total: Math.max(0, (unit.action.detail.total || 0) - unit.action.detail.preparation.seconds), preparation: { ...unit.action.detail.preparation, seconds: 0, causes: ["Change of Plans"] } };
      this.log(`${unit.character.name}: Change of Plans, no Preparation.`, { kind: "action", unitId });
      if (unit.action.dash) this.updateDash(unit, true); // the dash is over at once too
    }
    unit.planSwitch = false;
    unit.ready = false;
    s.queue = s.queue.filter((id) => id !== unitId);
    s.pending = null;
    this.enterPhase(unit, startPhase);
    this.startNextPending();
    this.emit({ type: "chosen", unitId, choice });
    return { ok: true };
  }

  // Stopping early commits the current position and sets Decision to 99%.
  stopMove(unitId) {
    const unit = this.unit(unitId);
    if (!unit || unit.action?.id !== "move" || !["preparation", "execution"].includes(unit.phase)) return false;
    this.log(`${unit.character.name} stops moving.`, { kind: "move", unitId });
    this.recordMomentum(unit);
    this.toDecision(unit, CONFIG.atbThreshold * (CONFIG.stopMoveDecisionPercent / 100), { sameTurn: true });
    this.layoutHex(this.hexOf(unit));
    this.stepOff(unit);
    this.faceNearestEnemy(unit);
    return true;
  }

  // Where their Move has them after so many seconds of walking (Jupiter).
  movePoint(unit, elapsed) {
    const { from, to, path, extras } = unit.action, total = this.phaseDuration(unit), f = total > 0 ? Math.min(1, elapsed / total) : 1;
    if (path && (path.length > 2 || extras?.some(Boolean))) return pointAlong(path, extras, f, SQRT3 * this.board.radius);
    return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
  }
  updateMovePosition(unit) {
    const { from, to, path, extras } = unit.action;
    const total = this.phaseDuration(unit);
    const f = total > 0 ? Math.min(1, unit.elapsed / total) : 1;
    if (path && (path.length > 2 || extras?.some(Boolean))) {
      // A route with corners and/or climbs: follow it, slower on the climbs,
      // facing the way this leg goes.
      const p = pointAlong(path, extras, f, SQRT3 * this.board.radius);
      unit.pos = { x: p.x, y: p.y };
      if (p.heading != null && p.segLen > 0.5) unit.facing = p.heading;
    } else unit.pos = { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
    this.crossDoors(unit);
    this.countHexes(unit);
  }

  // Momentum Attack counts the hexes a Move enters (hex steps, so a jump
  // between two clock ticks still counts every hex passed).
  countHexes(unit) {
    const a = unit.action;
    if (a?.id !== "move" || !unit.pos) return;
    const here = hexAt(this.board, unit.pos);
    a.lastHex ||= hexAt(this.board, a.from);
    if (!sameHex(here, a.lastHex)) {
      a.hexesEntered = (a.hexesEntered || 0) + hexDistance(a.lastHex, here);
      a.lastHex = here;
    }
  }

  // Walking through a closed door opens it (it stays open until Reset
  // Combat). The move already included its 1.5 s.
  crossDoors(unit) {
    const last = unit.action.lastPos || unit.action.from;
    unit.action.lastPos = { ...unit.pos };
    if (!last || !hasWalls(this.board)) return;
    const { doors } = crossings(this.board, last, unit.pos, this.state.openedDoors || {});
    for (const id of doors) {
      (this.state.openedDoors ||= {})[id] = true;
      this.log(`${unit.character.name} opens a door.`, { kind: "move", unitId: unit.id });
      this.emit({ type: "door", unitId: unit.id });
    }
  }

  arrive(unit) {
    const prev = unit.pos && { ...unit.pos };
    unit.pos = { ...unit.action.to };
    UN.moveStep(this, unit, prev); // Unseen Movement: the last bit of the Move counts too
    this.crossDoors(unit);
    this.countHexes(unit);
    const hex = unit.action.destHex;
    this.log(`${unit.character.name} arrives.`, { kind: "move", unitId: unit.id });
    UN.bumpCheck(this, unit); // Unseen Movement: walking into a hidden character finds them
    this.recordMomentum(unit);
    // Rocket Feet lands into its 3 s Recovery. Other movement has none; arriving lets the character act immediately.
    if (unit.action.rocketFeet) this.enterPhase(unit, "recovery");
    else this.toDecision(unit, CONFIG.atbThreshold, { sameTurn: true });
    // Only now: layoutHex leaves out whoever is still moving, so they'd stand exactly on top of someone.
    this.layoutHex(hex);
    const why = this.hexBlockedFor(unit, hex, { real: true });
    if (this.stepOff(unit)) this.log(`${unit.character.name} stops next to that hex: ${why}.`, { kind: "move", unitId: unit.id }); // someone else got there first
    this.faceNearestEnemy(unit);
  }

  // Enter / Exit Mech: done when Execution ends.
  finishMechStep(unit) {
    const a = unit.action;
    if (a.id === "mech-enter") {
      const m = this.mech(a.mechId);
      if (!m || m.pilotId) { this.log(`${unit.character.name} can't get in: ${m ? "someone else got there first" : "the Mech is gone"}.`, { kind: "warn", unitId: unit.id }); return; }
      if (hexDistance(this.hexOf(unit), this.mechHex(m)) > 1) { this.log(`${unit.character.name} is too far from the Mech to climb in.`, { kind: "warn", unitId: unit.id }); return; }
      const from = this.hexOf(unit);
      this.boardMech(unit, m);
      this.layoutHex(from);
      this.faceNearestEnemy(unit);
      return;
    }
    const here = this.hexOf(unit);
    const out = this.freeNeighbor(unit, here, a.dest || null);
    if (!out) { this.log(`${unit.character.name} can't climb out: there's no free hex next to the Mech.`, { kind: "warn", unitId: unit.id }); return; }
    this.leaveMech(unit, out);
    this.faceNearestEnemy(unit);
  }

  // Momentum Attack: how many hexes the Move that's ending entered (all of
  // it on arrival; the part walked so far if stopped or interrupted).
  // Sprint: remember the way they were running, for the next action's coast.
  recordMomentum(unit) {
    const a = unit.action;
    unit.momentum = a?.id === "move" ? a.hexesEntered || 0 : 0;
    unit.coast = a?.id === "move" && a.sprint ? { heading: unit.facing || 0 } : null;
  }

  // Sprint: during the Recovery of the action after a Sprint, the character
  // keeps going the way they were running, at their normal Move Speed
  // (Jason). Walls, closed doors and the arena edge stop them.
  coast(unit, dt) {
    const c = unit.action.coast;
    if (c.stopped || !unit.pos || unit.detaining || unit.detainedBy) return; // (holding someone: both stay put)
    if (!c.started) {
      c.started = true;
      this.log(`${unit.character.name} keeps running (Sprint).`, { kind: "move", unitId: unit.id });
    }
    const hexWidth = SQRT3 * this.board.radius;
    const perSecond = (moveSpeed(unit.character) / CONFIG.secondsPerMoveSpeed) * hexWidth * driftFar(unit.character);
    const rad = (c.heading * Math.PI) / 180;
    let left = perSecond * dt;
    const stepMax = hexWidth / 4; // small steps, so no wall or edge is skipped
    while (left > 1e-6) {
      const d = Math.min(stepMax, left);
      const next = { x: unit.pos.x + Math.cos(rad) * d, y: unit.pos.y + Math.sin(rad) * d };
      const hex = hexAt(this.board, next);
      const hit = !hex || !inBoard(this.board, hex) ? "the edge"
        : this.mechAt(hex) && !sameHex(hex, this.hexOf(unit)) ? "a Mech"
        : hasWalls(this.board) && (() => { const cr = crossings(this.board, unit.pos, next, this.state.openedDoors || {}); return cr.blocked ? "a wall" : cr.doors.length ? "a door" : null; })();
      if (hit) {
        c.stopped = true;
        this.log(`${unit.character.name} stops at ${hit}.`, { kind: "move", unitId: unit.id });
        this.layoutHex(this.hexOf(unit));
        this.stepOff(unit);
        return;
      }
      unit.pos = next;
      left -= d;
    }
  }

  // After moving, a character turns to the nearest standing enemy. If several
  // are equally near, they turn to the one needing the least rotation.
  faceNearestEnemy(unit) {
    if (unit.detainedBy || unit.detaining) { this.facePair(unit); return; }
    const enemies = this.state.units.filter((u) => u.id !== unit.id && this.isEnemy(unit, u) && !u.defeated && u.pos && !FOG.dormant(this, u));
    if (!enemies.length || !unit.pos) return;
    const scored = enemies.map((e) => ({
      heading: headingDegrees(unit.pos, e.pos),
      distance: distanceInHexes(this.board, unit.pos, e.pos),
    }));
    scored.forEach((s) => { s.turn = turnBetween(unit.facing || 0, s.heading); });
    scored.sort((a, b) => (Math.abs(a.distance - b.distance) < 0.05 ? a.turn - b.turn : a.distance - b.distance));
    if (scored[0].distance > 1e-6) unit.facing = scored[0].heading;
  }

  // One resting character sits in the centre of a hex; two sit on its left
  // and right sides.
  layoutHex(hex) {
    if (!hex) return;
    const resting = this.state.units.filter((u) => u.pos && sameHex(this.hexOf(u), hex) && !u.carriedBy
      && !(u.action?.id === "move" && ["preparation", "execution"].includes(u.phase)));
    const center = hexCenter(this.board, hex);
    const spread = this.board.radius * 0.45;
    // Detain: the holder just left of the one they hold.
    resting.sort((a, b) => (a.detaining && a.detaining === b.id ? -1 : b.detaining && b.detaining === a.id ? 1 : 0));
    resting.forEach((u, index) => {
      const offset = resting.length === 1 ? 0 : (index - (resting.length - 1) / 2) * (spread * 2 / Math.max(1, resting.length - 1));
      u.pos = { x: center.x + offset, y: center.y };
    });
    for (const u of resting) if (u.detaining) this.facePair(u);
    this.syncCarried();
  }

  // ---------- attack resolution ----------
  // Unseen Movement: reach and sight when an attack lands are checked against where the attacker saw the target.
  // Blasts and falling packages catch whoever is really there.
  beginResolution(r) { return r.blast || r.strike ? this.beginResolutionSeen(r) : UN.asSeen(this, r.attackerId, () => this.beginResolutionSeen(r)); }
  beginResolutionSeen({ attackerId, targetId, batchId, blast, strike }) {
    if (strike) return ST.landStrike(this, strike, batchId); // Special Delivery, Kamikaze Drone (engine/strikes.js)
    // A rocket in flight reaching its hex: the explosion (no Dodge).
    if (blast) return this.beginBlast(blast, batchId);
    const attacker = this.unit(attackerId);
    const target = this.unit(targetId);
    const name = attacker.character.name;
    const a = attacker.action;
    const isGun = a?.id === "fire";
    const verb = { "throw-object": "Throw", rocket: "Rocket", "mech-rockets": "Triple Rockets", minigun: "Minigun burst", laser: "Laser Sword", slash: "Slash", tackle: "Tackle", detain: "Detain", disarm: "Disarm", "break-free": "Break Free" }[a?.id] || (isGun ? "Shot" : "Punch");
    const finishMiss = (why) => {
      this.log(`${name} → ${verb} MISSES — ${why}.`, { kind: "miss", unitId: attackerId, detail: ["Full Recovery still applies."] });
      this.afterAttack(attacker, { advance: false });
      return false;
    };
    const emp = this.empBlocks(attacker); // Drone Shepherd (engine/drones.js): EMP Burst
    if (emp) return finishMiss(emp);
    if (isDroneAction(a?.id)) return this.beginDroneAction(attacker, batchId, finishMiss); // Drone Shepherd (engine/drones.js)
    if (a?.id === "hit-object") return this.beginObjectAttack(attacker, batchId, finishMiss); // Hit Object (engine/objectcombat.js)
    if (a?.id === "throw-object") return this.landThrownObject(attacker, batchId, finishMiss); // Throw Object (engine/objectcombat.js)
    // Mech: Triple Rockets (a hex, like Fire Rocket).
    if (a?.id === "mech-rockets") {
      const m = this.mechOf(attacker);
      const center = hexCenter(this.board, a.targetHex);
      const sight = lineOfSight(this.board, attacker.pos, center, this.state.openedDoors || {});
      if (!sight.clear) return finishMiss(`no line of sight to that hex (${sight.reason === "height" ? "high ground in the way" : "a wall in the way"})`);
      if (!m || m.rack <= 0) return finishMiss("no rockets in the rack");
      const R = MECH_WEAPONS["mech-rockets"];
      const n = Math.min(R.perVolley, m.rack);
      m.rack -= n;
      this.saveMechRockets(m);
      this.scheduleRackReload(m);
      const high = Math.max(0, heightOf(this.board, this.hexOf(attacker)) - heightOf(this.board, a.targetHex));
      const profile = { ...this.mechRocketProfile(attacker.character, hexDistance(this.hexOf(attacker), a.targetHex), high), count: n };
      attacker.facing = headingDegrees(attacker.pos, center);
      this.emit({ type: "rocket-fire", attackerId, weapon: R.id, from: { ...attacker.pos }, to: center, count: n });
      this.state.pending = {
        type: "resolution", attackerId, targetId: null, targetHex: { ...a.targetHex }, batchId,
        step: "attack-exertion", attack: { exertion: 0 }, defense: { exertion: 0 }, damage: null, targetPhase: null, profile,
      };
      this.emit({ type: "pending", pending: this.state.pending });
      return true;
    }
    // Throw Grenade: aimed at a hex too.
    if (a?.id === "throw" || a?.id === "throw-back") {
      const rec = (this.state.rockets || []).find((r) => r.id === a.grenadeRec);
      if (!rec || rec.held !== attacker.id) return finishMiss("the grenade already went off");
      const center = hexCenter(this.board, a.targetHex);
      const sight = lineOfSight(this.board, attacker.pos, center, this.state.openedDoors || {});
      if (!sight.clear) { this.dropGrenade(attacker); return finishMiss("no clear throw to that hex any more"); }
      const profile = this.grenadeProfile(attacker, GRENADES[rec.grenade], hexDistance(this.hexOf(attacker), a.targetHex));
      const stuck = a.stickTo && !this.unit(a.stickTo)?.defeated ? this.unit(a.stickTo) : null;
      if (stuck) profile.stickTo = stuck.id;
      attacker.facing = headingDegrees(attacker.pos, center);
      this.emit({ type: "throw", attackerId, from: { ...attacker.pos }, to: center });
      this.state.pending = {
        type: "resolution", attackerId, targetId: stuck ? stuck.id : null, targetHex: { ...a.targetHex }, batchId, grenadeRec: rec.id, ...(stuck ? { targetPhase: this.effectivePhase(stuck) } : { targetPhase: null }),
        step: "attack-exertion", attack: { exertion: 0 }, defense: { exertion: 0 }, damage: null, profile,
      };
      this.emit({ type: "pending", pending: this.state.pending });
      return true;
    }
    // Fire Rocket: aimed at a hex, so there's no target to lose.
    if (a?.id === "rocket") {
      const g = this.gun(attacker, a.gunUid);
      const center = hexCenter(this.board, a.targetHex);
      const sight = lineOfSight(this.board, attacker.pos, center, this.state.openedDoors || {});
      if (!sight.clear) return finishMiss(`no line of sight to that hex (${sight.reason === "height" ? "high ground in the way" : "a wall in the way"})`);
      if (!g || g.mag <= 0) return finishMiss("no rocket loaded");
      const bmFake = BM.bmCounterfeit(this, attacker, g); // Black Market weapons: a counterfeit falls apart
      if (bmFake) return finishMiss(bmFake);
      g.item.mag = g.mag - 1;
      const high = Math.max(0, heightOf(this.board, this.hexOf(attacker)) - heightOf(this.board, a.targetHex));
      const lockOn = g.weapon.lockOn && a.lockId && !this.unit(a.lockId)?.defeated && !FT.signalJammed(this, attacker) ? g.weapon.lockOn : null;
      const profile = { ...this.gunProfile(attacker.character, g.weapon, { aims: a.aims, distance: hexDistance(this.hexOf(attacker), a.targetHex), high }), rocket: true, targetNumber: ROCKET_RULES.targetNumber, ...(lockOn ? { lockOn } : {}) };
      Object.assign(profile, BM.bmRocketShot(this, attacker, g)); // Black Market weapons: rounds a shot, Amp, the Swarm
      if (g.item?.aftermarket) Object.assign(profile, AF.withAftermarket(profile, g.item.aftermarket)); // Aftermarket
      if (g.item?.whitePhos) profile.whitePhos = true; // White Phosphorus
      attacker.facing = headingDegrees(attacker.pos, center);
      this.emit({ type: "rocket-fire", attackerId, uid: g.uid, weapon: g.weapon.id, from: { ...attacker.pos }, to: center });
      this.state.pending = {
        type: "resolution", attackerId, targetId: lockOn ? a.lockId : null, targetHex: { ...a.targetHex }, batchId, ...(lockOn ? { targetPhase: this.effectivePhase(this.unit(a.lockId)) } : { targetPhase: null }),
        step: "attack-exertion", attack: { exertion: 0 }, defense: { exertion: 0 }, damage: null, profile,
      };
      this.emit({ type: "pending", pending: this.state.pending });
      return true;
    }
    // A cone, the Railgun's line and Suppressing Fire: one shot for everyone in it, paid (and its holes blown) once, even when the first of them is gone.
    if (isGun && (a.group || a.suppress) && !a.paid) {
      const g = this.gun(attacker, a.gunUid), aim = target?.pos ? target : a.burstTargets?.map((id) => this.unit(id)).find((u) => u?.pos);
      if (g && g.mag > 0 && !g.item.jammed && !g.item.broken) {
        a.paid = true;
        const used = Math.min(g.mag, a.suppress ? g.weapon.suppress.rounds : g.weapon.roundsPerShot || 1), amps = Math.min(g.item.ampRounds || 0, g.mag);
        a.groupAmp = amps > 0; // Amp rounds: the one shot is an Amp shot for everyone it hits
        if (a.groupAmp) g.item.ampRounds = Math.max(0, amps - used);
        g.item.mag = Math.max(0, g.mag - used);
        if (g.weapon.railLine && aim) this.railBreach(attacker, aim, g.weapon);
      }
    }
    if (!target || target.defeated) return finishMiss(`${target?.character.name || "target"} is already down`);
    let profile;
    if (a?.id === "minigun") {
      const m = this.mechOf(attacker);
      const w = MECH_WEAPONS["mech-minigun"];
      const sight = this.sightTo(attacker, target);
      if (!sight.clear) return finishMiss(`no line of sight to ${target.character.name}`);
      if (!m || m.mag < w.roundsPerBurst) return finishMiss("the Minigun is out of rounds");
      m.mag -= w.roundsPerBurst;
      if (m.mag < w.roundsPerBurst && m.magReloadAt == null) {
        m.magReloadAt = this.state.time + w.reloadSeconds;
        this.log(`${m.name}: the Minigun is empty and reloads itself (${w.reloadSeconds}s).`, { kind: "action", unitId: attackerId });
      }
      const distance = hexDistance(this.hexOf(attacker), this.hexOf(target));
      profile = { ...this.minigunProfile(attacker.character, { targets: a.targets.length, distance, high: this.heightAdvantage(attacker, target), targetProne: Boolean(target.prone) }), burstNo: (a.burstIndex || 0) + 1, bursts: a.bursts };
      this.emit({ type: "shot", attackerId, targetId, weapon: w.id, mag: m.mag, burst: true, minigun: true, from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (a?.id === "throw-spear") {
      // The Spear leaves your hands and lands on their hex, hit or miss.
      const g = this.gun(attacker, a.gunUid);
      if (!g) return finishMiss("the spear isn't in hand any more");
      if (hexDistance(this.hexOf(attacker), this.hexOf(target)) > this.throwRange(attacker) || !this.sightTo(attacker, target).clear) return finishMiss(`${target.character.name} is out of throwing range`);
      profile = this.thrownSpearProfile(attacker, g.weapon);
      for (const s of Object.keys(attacker.character.worn || {})) if (attacker.character.worn[s] === g.uid) delete attacker.character.worn[s];
      attacker.hands = (attacker.hands || []).filter((u) => u !== g.uid);
      g.item.thrown = true;
      (this.state.loose ||= []).push({ id: ++this.state.seq, uid: g.uid, ownerId: attacker.id, hex: { ...this.hexOf(target) } });
      this.emit({ type: "rocket-flight", attackerId, from: { ...attacker.pos }, to: { ...target.pos }, seconds: 0.25, spear: true });
    } else if (a?.id === "laser") {
      if (hexDistance(this.hexOf(attacker), this.hexOf(target)) > MECH_WEAPONS["mech-sword"].reach || !levelGapOk(this.board, this.hexOf(attacker), this.hexOf(target)) || !punchClear(this.board, attacker.pos, target.pos, this.state.openedDoors || {})) return finishMiss(`${target.character.name} moved out of reach`);
      profile = this.swordProfile(attacker.character, { dash: Boolean(a.dashing), high: this.heightAdvantage(attacker, target) });
      this.emit({ type: "swing", attackerId, targetId, weapon: "mech-sword", laser: true, from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (isGun) {
      const g = this.gun(attacker, a.gunUid);
      // The target may have moved out of sight while the shot was prepared.
      const sight = this.sightTo(attacker, target, g?.weapon);
      if (!sight.clear && !(a.bank && this.bankShot(attacker, target, g?.weapon))) return finishMiss(`no line of sight to ${target.character.name} (${sight.reason === "height" ? "high ground in the way" : sight.reason === "smoke" ? "smoke in the way" : "a wall in the way"})`);
      if (!g || (g.mag <= 0 && !a.paid)) return finishMiss("the gun is empty"); // a Sweep is one battery shot for all of them
      if (g.item.jammed) return finishMiss(`the ${g.weapon.name} is jammed`);
      if (g.item.broken) return finishMiss(`the ${g.weapon.name} is broken`);
      const bmFake = BM.bmCounterfeit(this, attacker, g); // Black Market weapons: a counterfeit falls apart
      if (bmFake) return finishMiss(bmFake);
      // Gambler's Revolver: a d6 with every shot. 1: misfire. 6: lucky.
      let luck = null;
      if (g.weapon.gamble) {
        luck = 1 + Math.floor(this.rng() * 6);
        if (luck === 1) {
          g.item.mag = g.mag - 1;
          this.emit({ type: "jam", unitId: attackerId, uid: g.uid, misfire: true });
          return finishMiss("Gambler's d6 rolled a 1: misfire, the round is lost");
        }
        if (luck === 6) this.log(`${name}'s Gambler's d6 rolls a 6: Lucky Chamber, ×${g.weapon.gamble.lucky} damage!`, { kind: "crit", unitId: attackerId });
      }
      // The Last Word: shots since a full cylinder; the 6th gets +3d10.
      const fired = g.item.fired ?? (g.mag === g.weapon.magazine ? 0 : null);
      // The shot is fired: one round leaves the magazine (three for a burst,
      // a Full Auto burst's own number).
      const burst = Boolean(a.burst && g.weapon.burst && g.mag >= g.weapon.burst.rounds);
      const v = a.group || a.suppress ? { rounds: 0 } : a.fan ? { rounds: 1 } : a.auto ? (g.weapon.auto && !g.weapon.volley ? g.weapon.auto : g.weapon.volley || g.weapon.auto) : null;
      const auto = Boolean(v);
      const both = Boolean(a.both && g.weapon.both && g.mag >= (g.weapon.both.count || 2));
      g.item.mag = Math.max(0, g.mag - (auto ? v.rounds : burst ? g.weapon.burst.rounds : both ? g.weapon.both.count || 2 : g.weapon.roundsPerShot || 1));
      profile = this.gunProfile(attacker.character, g.weapon, { aims: ownsAbility(target.character, "ce:unpredictable") ? 0 : (a.aims || 0) + (a.heldAims || 0), twoHanded: a.twoHanded, distance: hexDistance(this.hexOf(attacker), this.hexOf(target)), high: this.heightAdvantage(attacker, target), burst, both, targetProne: Boolean(target.prone), shooterProne: Boolean(attacker.prone), tripod: attacker.tripodUid === g.uid, fan: Boolean(a.fan), noon: Boolean(a.noon), bank: Boolean(a.bank), eye: Boolean(a.eye), grape: Boolean(a.grape) && g.item.grape !== false });
      // LeMat: the grapeshot barrel is spent until the next Reload.
      if (a.grape && g.weapon.grape) g.item.grape = false;
      // Gentleman's Duel: +3 against someone aiming or firing at you right now.
      if (g.weapon.duel && target.action?.id === "fire" && target.action.targetId === attacker.id && ["preparation", "execution"].includes(target.phase)) profile = { ...profile, modifier: profile.modifier + g.weapon.duel, mods: { ...profile.mods, DUEL: g.weapon.duel } };
      // Marker Spotter tag: allies of the tagger get +2.
      if ((target.taggedUntil || 0) > this.state.time && target.taggedTeam === fightSide(attacker.character) && target.taggedBy !== attacker.id && !(this.unit(target.taggedBy) && this.isEnemy(this.unit(target.taggedBy), attacker))) profile = { ...profile, modifier: profile.modifier + 2, mods: { ...profile.mods, TAG: 2 } };
      // No Dodge: the Briefcase SMG's first shot of a fight; the Phantom's
      // first shot at someone more than 10 hexes away.
      const firstAt = !(attacker.shotAt || []).includes(target.id);
      if ((g.weapon.disguised && !(attacker.used?.[g.uid])) || (g.weapon.unseen && firstAt && hexDistance(this.hexOf(attacker), this.hexOf(target)) > g.weapon.unseen)) profile = { ...profile, ambush: true, ambushAlways: true };
      if (g.weapon.disguised) (attacker.used ||= {})[g.uid] = (attacker.used[g.uid] || 0) + 1;
      (attacker.shotAt ||= []).push(target.id);
      if (auto && !a.group) profile = { ...profile, auto: true, burstNo: (a.burstIndex || 0) + 1, bursts: a.bursts };
      // The Railgun's first shot blows a hole in every wall along its line.
      if (g.weapon.railLine && !a.paid) this.railBreach(attacker, target, g.weapon);
      if (luck === 6) profile = { ...profile, lucky: g.weapon.gamble.lucky };
      g.item.fired = fired == null ? null : fired + 1;
      if (g.weapon.finalRound && g.item.fired === g.weapon.magazine) {
        profile = { ...profile, damageDice: [...profile.damageDice, ...g.weapon.finalRound] };
        this.log(`${name}: the Final Round! +${diceText(g.weapon.finalRound)} damage.`, { kind: "crit", unitId: attackerId });
      }
      // Walking Fire (Tempest SMG): every burst that hit makes the next one easier.
      if (a.walkBonus) profile = { ...profile, modifier: profile.modifier + a.walkBonus, mods: { ...profile.mods, WALK: a.walkBonus } };
      // Black Market weapons: Amp (Amp rounds too), Lock, Beam, Sweep, reach.
      const bmShot = BM.bmShotProfile(this, attacker, target, g, a, profile);
      if (bmShot.miss) return finishMiss(bmShot.miss);
      profile = bmShot.profile;
      this.emit({ type: "shot", attackerId, targetId, uid: g.uid, weapon: g.weapon.id, mag: g.item.mag, burst: burst || auto, quiet: Boolean(g.weapon.ambush), from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (a?.id === "slash") {
      const g = this.gun(attacker, a.gunUid);
      if (hexDistance(this.hexOf(attacker), this.hexOf(target)) > (g?.weapon.reach || 1) || !this.punchPath(attacker, target)) return finishMiss(`${target.character.name} moved out of reach`);
      profile = this.withStrike(this.meleeProfile(attacker.character, g.weapon, { twoHanded: a.twoHanded, high: this.heightAdvantage(attacker, target), iaido: Boolean(a.iaido), distance: hexDistance(this.hexOf(attacker), this.hexOf(target)) }), a.strike || null);
      const bmSlash = BM.bmSlashProfile(this, attacker, target, g, profile); // Black Market weapons: Flow, cutting through, Amp
      if (bmSlash.miss) return finishMiss(bmSlash.miss);
      profile = bmSlash.profile;
      // Uses per fight (Chainsaw fuel, Electro-Staff charges), a Rocket per swing (Rocket Hammer).
      const used = (attacker.used ||= {});
      if (g.weapon.fuel && !a.paid) used[g.uid] = (used[g.uid] || 0) + 1;
      if (g.weapon.charges && !a.paid) {
        used[g.uid] = (used[g.uid] || 0) + 1;
        if (used[g.uid] > g.weapon.charges) {
          profile = { ...profile, damageDice: [...g.weapon.flatDice], stun: undefined, electric: undefined };
          this.log(`The ${g.weapon.name} is out of charge: a plain stick now.`, { kind: "warn", unitId: attackerId });
        }
      }
      const payAmmo = g.weapon.ammoPerSwing && !a.paid;
      a.paid = true; // once a swing, for the first of them it reaches
      if (payAmmo) {
        const box = ammoItem(attacker.character, g.weapon.ammoPerSwing);
        if (box) { const spent = (attacker.character.ammoSpent ||= {}); spent[g.weapon.ammoPerSwing] = (spent[g.weapon.ammoPerSwing] || 0) + 1; } // the party's record pays for it after the fight
        if (box) { box.amount -= 1; if (box.amount <= 0) attacker.character.items = attacker.character.items.filter((i) => i !== box); }
      }
      this.emit({ type: "swing", attackerId, targetId, weapon: g.weapon.id, from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (a?.id === "disarm") {
      if (!sameHex(this.hexOf(attacker), this.hexOf(target))) return finishMiss(`${target.character.name} isn't on the same hex any more`);
      if (!this.heldWeapon(target)) return finishMiss(`${target.character.name} isn't holding a weapon any more`);
      profile = this.disarmProfile(attacker, target);
      this.emit({ type: "swing", attackerId, targetId, kind: "tackle", from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (a?.id === "detain") {
      if (!sameHex(this.hexOf(attacker), this.hexOf(target))) return finishMiss(`${target.character.name} isn't on the same hex any more`);
      if (target.detainedBy || target.detaining) return finishMiss(`${target.character.name} is already in a hold`);
      profile = this.detainProfile(1);
      this.emit({ type: "swing", attackerId, targetId, kind: "tackle", from: { ...attacker.pos }, to: { ...target.pos } });
    } else if (a?.id === "break-free") {
      if (attacker.detainedBy !== target?.id) return finishMiss("the hold is already broken");
      profile = this.breakFreeProfile();
    } else if (a?.id === "tackle") {
      if (!sameHex(this.hexOf(attacker), this.hexOf(target))) return finishMiss(`${target.character.name} isn't on the same hex any more`);
      if (target.prone) return finishMiss(`${target.character.name} is already on the ground`);
      profile = this.tackleProfile(attacker.character);
      this.emit({ type: "swing", attackerId, targetId, kind: "tackle", from: { ...attacker.pos }, to: { ...target.pos } });
    } else {
      if (hexDistance(this.hexOf(attacker), this.hexOf(target)) > ACTIONS.punch.reachHexes || !this.punchPath(attacker, target)) return finishMiss(`${target.character.name} moved out of reach`);
      profile = this.withStrike(this.punchProfile(attacker.character, this.heightAdvantage(attacker, target)), a?.strike || null);
      this.emit({ type: "swing", attackerId, targetId, from: { ...attacker.pos }, to: { ...target.pos } });
    }
    // Aftermarket (Black Courier): the weapon's buffs (dice now; ×1.5 and Amp ×1.2 in attackDamage).
    const amItem = ["fire", "slash", "throw-spear", "rocket"].includes(a?.id) && a.gunUid ? this.gun(attacker, a.gunUid)?.item : null;
    if (amItem?.aftermarket && profile && !profile.aftermarket) profile = AF.withAftermarket(profile, amItem.aftermarket);
    if (amItem?.whitePhos && profile) profile = { ...profile, whitePhos: true }; // White Phosphorus: no Fire Intensity cap
    // Called Shot: only on a Punch, a melee weapon or a gun shot, never at a Mech.
    if (a?.called && ["fire", "slash", "punch"].includes(a.id) && profile && !this.inMech(target)) profile = { ...profile, called: a.called };
    if (!attacker.detainedBy && !attacker.detaining) attacker.facing = headingDegrees(attacker.pos, target.pos);
    // The attacker is prompted (Roll for Me, optional Exertion) before the To-Hit dice roll.
    // One roll for several people (Ground Pound, cones): after the first, the
    // same To-Hit goes straight against each one's Dodge.
    const shared = a?.shared && a.sharedAttack;
    this.state.pending = {
      type: "resolution", attackerId, targetId, batchId,
      step: shared ? "defense-exertion" : "attack-exertion",
      attack: shared ? { ...a.sharedAttack } : { exertion: 0 }, defense: { exertion: 0 }, damage: null,
      targetPhase: this.effectivePhase(target),
      profile,
    };
    this.droneMarks(this.state.pending); // Drone Shepherd (engine/drones.js): Distractions
    // The later targets of a cone: the ones who can't Dodge don't get one either.
    if (shared) {
      if (target && this.isShot(profile) && targetingEye(attacker.character)) { attacker.eyeShots ||= {}; attacker.eyeShots[target.id] = (attacker.eyeShots[target.id] || 0) + 1; } // each of them was shot at
      const p = this.state.pending;
      if (this.noDodge(attacker, target, p, profile, p.attack.check) || this.fixedDefense(attacker, target, p, profile, p.attack.check)) return true;
    }
    this.emit({ type: "pending", pending: this.state.pending });
    return true;
  }

  // One attack, however many bullets or bursts it has. Null for what isn't one (a blast, a Drone's own shot, a mine...).
  attackKey(attacker, pf = null) {
    const a = attacker?.action;
    if (!a || pf?.kind === "drone" || this.state.pending?.type !== "resolution" || this.state.pending.blast) return null;
    return `${attacker.id}:${a.serial ||= ++this.state.seq}`;
  }
  // Phase used for Dodge modifiers and damage multipliers.
  effectivePhase(unit) {
    if (unit.awaitingResolution || unit.finishedExecution) return "execution";
    if (unit.action?.id === "move" && unit.phase === "recovery") return "recovery";
    return unit.phase;
  }

  // Which dice the current roll step needs. The UI animates these.
  // attribute: the Attribute whose dice these are; exertion: how many of the
  // dice (at the end of `sides`) are Exertion d12s. Used to colour the dice.
  rollSpec() {
    const p = this.state.pending;
    if (p?.type !== "resolution") return null;
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    const pf = p.profile || this.punchProfile(attacker.character);
    // Dice Explosions!: the dice that sprouted from the last throw are thrown next.
    const run = p.diceRun?.step === p.step ? p.diceRun : null;
    if (run?.pending) {
      const roller = p.step === "defense-roll" ? target : attacker;
      const purpose = p.step === "attack-roll" ? "To-Hit" : p.step === "defense-roll" ? "Dodge" : "Damage";
      return {
        roller: roller.id, purpose: `${purpose} 💥`, sprouts: true, damage: p.step === "damage-roll", brutal: run.brutal,
        attribute: p.step === "damage-roll" ? pf.damageAttr : run.pending.owners[0], exertion: 0, sides: [...run.pending.sides], owners: [...run.pending.owners],
      };
    }
    if (p.step === "attack-roll") {
      const exertion = p.attack.exertion || 0;
      // Aiming adds PER dice after the DEX dice (extra: how many, and whose).
      const extra = pf.extraDice || [];
      const own = rollingDice(attacker.character, pf.toHitAttr);
      const extraSpec = extra.length ? { attribute: pf.extraAttr, count: extra.length } : null;
      return {
        roller: attacker.id, purpose: "To-Hit", attribute: pf.toHitAttr, exertion,
        extra: extraSpec,
        sides: [...own, ...extra, ...Array(exertion).fill(CONFIG.exertion.dieSides)],
        owners: checkOwners({ attribute: pf.toHitAttr, count: own.length, extra: extraSpec, exertion }),
      };
    }
    if (p.step === "defense-roll") {
      const exertion = p.defense.exertion || 0;
      const def = this.defenseOf(p);
      const own = rollingDice(target.character, def.attribute);
      return {
        roller: target.id, purpose: def.skill === "Dodge" ? "Dodge" : "Defense", attribute: def.attribute, exertion, sides: [...own, ...Array(exertion).fill(CONFIG.exertion.dieSides)],
        owners: checkOwners({ attribute: def.attribute, count: own.length, exertion }),
      };
    }
    if (p.step === "damage-roll") {
      // A punch rolls STR dice; a gun rolls its own damage dice (coloured by its
      // Attribute). Damage dice Abilities set the dice when the roll is confirmed.
      const sides = [...(p.damageDice || pf.damageDice)];
      const brutal = brutalOf(attacker.character);
      return {
        roller: attacker.id, purpose: "Damage", attribute: pf.damageAttr, exertion: 0, sides, damage: true, weapon: pf.kind === "gun" ? pf.weapon : null,
        brutal, owners: sides.map(() => "DMG"),
      };
    }
    return null;
  }

  // The attack profile of the pending resolution.
  profileOf(p) {
    return p.profile || this.punchProfile(this.unit(p.attackerId).character);
  }

  // Against a number: a critical at double it, or any success during 15 Minutes of Fame (the 15 Ball).
  critAt(c, total, need) { return total >= need * 2 || (total >= need && fameOn(c)); }

  // Luck Snowball: every Critical Success on a check gives +1 Reverence (Jason, 2026-12-23: "Yes, all of them": rockets,
  // grenades, shots at Drones and objects, First Aid, Mark, Call Out... too).
  snowball(unit, critical) {
    if (critical) tallyCrit(this.state, unit?.character); // the Record's Critical successes
    if (!critical || !unit?.character || !luckSnowball(unit.character, this.session ?? null)) return;
    this.log(`${unit.character.name}: Luck Snowball, +1 Reverence.${lastAuto(unit.character, this.session ?? null)}`, { kind: "action", unitId: unit.id });
    this.emit({ type: "reverence", unitId: unit.id, left: unit.character.reverence });
  }

  // sevens: how many 7s were thrown (Lucky 7's).
  // (luck: the 13 and 14 Balls. plain: without them, for the Insights.)
  attackCheck(A, p, results, sevens = 0, plain = false) {
    const check = this.attackCheckOnly(A, p, results, sevens);
    return plain ? check : PF.withLuck(this, this.unit(p.attackerId), check, "attack");
  }
  attackCheckOnly(A, p, results, sevens = 0) {
    const typed = this.typedCheck(p, "attack-roll");
    if (typed) return typed;
    const pf = this.profileOf(p);
    // Flashbang: −4 To-Hit for 5 s.
    const flashed = ((this.unit(p.attackerId)?.flashUntil || 0) > this.state.time ? GRENADES.flashbang.flash.toHit : 0) + (this.unit(p.attackerId)?.cursed || 0) + (this.unit(p.attackerId)?.action?.frozenToHit || 0);
    return checkTotal({ results, skill: skillLevel(A, pf.skill), modifier: pf.modifier + flashed + this.stimRollMod(this.unit(p.attackerId), p.attack) + this.eyeBonus(p) + (p.distract || 0) + this.hunterBonus(p) /* Drone Shepherd: Distractions, Hunter-Killer */ + this.heatBonus(A, pf) + luckySevens(A, sevens) + eightRoll(A), corePenalty: this.rollPenalty(A, p.attack) });
  }
  defenseCheck(p, results, sevens = 0, plain = false) {
    const check = this.typedCheck(p, "defense-roll") || this.defenseCheckOnly(p, results, sevens);
    return plain ? check : PF.withLuck(this, this.unit(p.targetId), check, "defense");
  }
  defenseCheckOnly(p, results, sevens = 0) {
    const target = this.unit(p.targetId), T = target.character;
    return checkTotal({
      results, skill: skillLevel(T, this.defenseOf(p).skill), modifier: this.dodgeModifier(p) + luckySevens(T, sevens) + eightRoll(T),
      corePenalty: this.rollPenalty(T, p.defense), discardHighest: this.dropsHighDie(target, p.targetPhase),
    });
  }
  // Heat Vision (Cyborg Ninja): +2 To-Hit with firearms.
  heatBonus(c, pf) {
    return hasHeatVision(c) && isBullet(pf) ? NINJA_RULES.heatToHit : 0;
  }
  // Blade Deflect (Cyborg Ninja): with a bladed melee weapon in hand, +8 Dodge against bullets; it drops to +0
  // after a successful Dodge against one and climbs +1 per Decision fill. Each fight starts at +8.
  bladeDeflect(p = this.state.pending) {
    const target = this.unit(p?.targetId);
    if (!target?.character || !hasBladeDeflect(target.character) || !isBullet(p?.profile)) return 0;
    if (!this.guns(target).some((g) => g.drawn && BLADED.has(g.item.weapon))) return 0;
    return target.deflect ?? NINJA_RULES.deflectMax;
  }
  // Cybernetic Arms: Amp on every attack that uses the STR multiplier and
  // doesn't shoot a bullet (Jason, 2026-12-06). Not a Mech's weapons*.
  armAmpFor(A, pf) {
    // Black Market weapons: × the weapon's Amp and Amp rounds. Aftermarket: × its Amp ×1.2.
    return withEightAmp(A, withEyeAmp(pf, AF.aftermarketAmp(pf, BM.withBmAmp(pf, this.cyberArmAmp(A, pf)))));
  }
  cyberArmAmp(A, pf) {
    if (pf.damageAttr !== "STR" || pf.noMult || pf.mech || pf.kind === "gun") return {};
    const amp = armAmp(A);
    return amp !== 1 ? { amp, ampName: cyberCount(A, "cyber-arm") > 1 ? "Cybernetic Arms" : "Cybernetic Arm" } : {};
  }
  // Targeting Eye: +1 To-Hit for every earlier shot at this enemy this fight, up to +8.
  isShot(pf) { return pf.kind === "gun" && !pf.mech; }
  eyeBonus(p) {
    const unit = this.unit(p.attackerId);
    if (!unit || !targetingEye(unit.character) || !this.isShot(this.profileOf(p)) || !p.targetId) return 0;
    return Math.min(CYBER_RULES.eyeMax, unit.eyeShots?.[p.targetId] || 0);
  }

  attackDamage(A, p, raw) {
    const pf = this.profileOf(p);
    // Called Shot: the plain dice, no multipliers at all (the Core penalty still comes off*).
    if (pf.called) { const d = computeDamage({ raw, core: this.rollPenalty(A, p.attack), strRating: 1, attr: pf.damageAttr, critical: false, targetPhase: null, phaseMult: 1 }); d.called = pf.called; return d; }
    const boost = p.damageBoost ? { boost: p.damageBoost.points * POWER_PER_EXERTION, boostName: p.damageBoost.name } : {};
    // Poise Under Pressure spent after the Dodge: no stopwatch-phase multiplier.
    const targetPhase = p.phaseIgnored ? null : p.targetPhase;
    // Momentum Attack: the run-up this Punch or Slash carries.
    const hexes = (pf.kind === "punch" || pf.kind === "melee") ? this.unit(p.attackerId)?.action?.momentumHexes || 0 : 0;
    const momentum = hexes ? { momentum: 1 + hexes * momentumPerHex(A), momentumHexes: hexes } : {};
    const show = ownsBall(A, BALL_4) && ownsAbility(A, "showstopper") ? { show: POOL.show } : p.showstopper > 1 ? { show: p.showstopper } : {}; // (the 4 Ball: always all of it, for someone who has Showstopper)
    // Custom Strikes: the swing's own multiplier.
    const strike = pf.strike && pf.strike.damage !== 1 ? { strike: pf.strike.damage, strikeName: pf.strike.name || "Custom Strike" } : {};
    // Electric damage against a Mech: ×2 (Jason). No weapon is Electric yet.
    const zap = pf.electric && this.inMech(this.unit(p.targetId)) ? { electric: MECH_RULES.electricMultiplier } : {};
    // Each named multiplier is its own (Jason, 2026-12-08), so the Amp scales each one.
    const mults = [...throwMults(A, pf), ...PLF.pressureMults(this.unit(p.attackerId), p.targetId)]; // Base Ball: a thrown Spear
    // Gambler's Revolver's Lucky Chamber: ×1.25 (it doesn't stack).
    if (pf.lucky) mults.push({ key: "lucky", label: "Lucky 6", value: pf.lucky });
    if (p.exactShare) mults.push({ key: "whip", label: "Whip crack, 3 hexes", value: p.exactShare });
    if (p.backstabShare) mults.push({ key: "backstab", label: "Backstab", value: p.backstabShare });
    // Redline (Stim): ×1.5 for 30 s, then the crash, ×0.5 for 60 s.
    Object.assign(zap, this.redline(this.unit(p.attackerId)));
    const am = AF.aftermarketMult(pf); // Aftermarket: ×1.5
    if (am) mults.push(am);
    // Killing Edge I–V: ×1.25 each on Punches and melee weapon hits, each its own multiplier.
    if (pf.kind === "punch" || pf.kind === "melee") for (let i = 1; i <= killingEdgeLevels(A); i += 1) mults.push({ key: `killing-edge-${i}`, label: `Killing Edge ${["I", "II", "III", "IV", "V"][i - 1]}`, value: KILLING_EDGE.mult });
    if (p.pairShare) mults.push({ key: "detain", label: p.pairShare === DETAIN_RULES.heldShare ? "Detain: held 75%" : "Detain: holder 25%", value: p.pairShare, whole: true }); // whole: a burst doesn't soften the split (100% in all; Jason, 2026-12-23)
    if (mults.length) zap.mults = mults;
    if (p.markMult > 1) zap.mark = p.markMult; // Signal Hunter: Mark (its own multiplier, so the Amp scales it on its own)
    Object.assign(zap, this.armAmpFor(A, pf));
    // Signal Hunter: Kill Window (Staggered or in Recovery: double the multipliers).
    FT.withOverwrite(zap, p.overwriteAmp); // Overwrite (Ghost Eyes)
    if (SH.killWindow(this, this.unit(p.attackerId), this.unit(p.targetId), p.targetPhase)) Object.assign(zap, { amp: (zap.amp || 1) * 2, ampName: zap.ampName ? `${zap.ampName} + Kill Window` : "Kill Window" });
    return computeDamage({ raw, core: this.rollPenalty(A, p.attack), strRating: pf.noMult ? 1 : attributeRating(A, pf.damageAttr), attrMult: npcMultFor(A, pf), attr: pf.damageAttr, critical: p.outcome?.critical, targetPhase, phaseMult: this.phaseDamage(this.unit(p.attackerId), this.unit(p.targetId), targetPhase), critExtra: pf.critExtra || 1, halve: Boolean(pf.burst) && !pf.mech && !ownsBall(A, BALL_3), ...boost, ...momentum, ...show, ...strike, ...zap, joker: ownsAbility(A, "joker") });
  }

  // What a set of dice results would total for the current roll step, so the
  // dice overlay can show the result before it is submitted.
  // Die Fusion / Dice Explosions!: a check's pool is built throw by throw.
  // Returns the run after adding this throw (a copy when preview is true).
  checkRun(results, preview = false) {
    const p = this.state.pending;
    const who = this.unit(p.step === "defense-roll" ? p.targetId : p.attackerId).character;
    let run = p.diceRun?.step === p.step ? p.diceRun : null;
    if (!run) {
      const spec = this.rollSpec();
      const opts = p.step === "damage-roll" ? { damage: true, brutal: spec.brutal } : {};
      run = { ...newDiceRun(spec.sides, spec.owners, { ...opts, exertion: spec.exertion }), step: p.step };
    } else if (preview) run = JSON.parse(JSON.stringify(run));
    return addThrow(run, who, results);
  }

  // Brutal Fusion / Brutal Explosions: this damage roll is built throw by throw.
  // Physical dice: the player works everything out, Dice Explosions! and Die
  // Fusion included, and types one number (Jason, 2026-11-30). The game never
  // needs each die; it only asks for a count a rule actually uses
  // (rollExtras). Kept for the per-die window, which nothing opens now.
  rollNeedsDice(spec = this.rollSpec()) {
    return !spec || this.state.pending?.type !== "resolution";
  }

  // The extra numbers a typed roll needs, only when a rule uses them:
  // Shrapnel (dice that exploded), Shatterpoint (pairs that fused), a gun that
  // jams on 1s (1s among the two kept dice), a weapon's bonus for sixes.
  rollExtras(spec = this.rollSpec()) {
    const p = this.state.pending;
    const out = [];
    if (!spec || p?.type !== "resolution") return out;
    const who = this.unit(spec.roller)?.character;
    if (p.step === "attack-roll") {
      if (ownsAbility(who, "shrapnel")) out.push({ key: "exploded", label: "Dice that exploded", max: 40 });
      if (ownsAbility(who, "shatterpoint")) out.push({ key: "fused", label: "Pairs that fused", max: 20 });
      const a = this.unit(p.attackerId)?.action;
      const g = a?.gunUid ? this.gun(this.unit(p.attackerId), a.gunUid) : null;
      if (g?.weapon?.jam) out.push({ key: "ones", label: "1s among your two kept dice", max: 2 });
    }
    if (p.step === "damage-roll" && this.profileOf(p).sixBonus) out.push({ key: "sixes", label: "6s rolled", max: 40 });
    return out;
  }

  // What a player rolling by hand needs to know: the dice, the rules that
  // apply, and every modifier with their sum (which matches what the game
  // itself adds). { dice, rules: [text], mods: [[label, value]], sum, damage }.
  manualGuide(spec = this.rollSpec()) {
    const p = this.state.pending;
    if (!spec || p?.type !== "resolution") return null;
    const pf = this.profileOf(p);
    const A = this.unit(p.attackerId)?.character;
    const T = this.unit(p.targetId)?.character;
    const who = this.unit(spec.roller)?.character;
    // The dice, grouped: "1d4 DEX + 1d12 Exertion".
    const groups = [];
    const extra = (i) => i >= (spec.sides || []).length - (spec.exertion || 0); // Exertion's dice come last
    (spec.sides || []).forEach((s, i) => {
      const owner = spec.owners?.[i];
      const label = spec.damage ? (spec.attribute ? `${spec.attribute} damage` : "damage") : extra(i) ? "Exertion" : owner || (s === CONFIG.exertion.dieSides ? "Exertion" : "");
      const g = groups.find((x) => x.label === label && x.sides === s);
      if (g) g.n += 1; else groups.push({ label, sides: s, n: 1 });
    });
    const dice = groups.map((g) => `${g.n}d${g.sides}${g.label ? ` ${g.label}` : ""}`).join(" + ");
    const rules = [];
    const mods = [];
    const owners = new Set((spec.owners || []).filter(Boolean));
    const abilityRules = () => {
      if (ownsAbility(who, "ce:lucky-sevens")) rules.push("Lucky 7's: add +2 for each 7 you roll (a 7 that fused counts too).");
      for (const attr of owners) {
        if (ownsAbility(who, `explode:${attr}`)) rules.push(`Dice Explosions! (${attr}): ${abilityInfo(`explode:${attr}`).text}`);
        if (ownsAbility(who, `explode:${attr}`) && ownsAbility(who, THE_ONE)) rules.push(`The One (${attr}): ${abilityInfo(THE_ONE).text}`);
        if (ownsAbility(who, `fusion:${attr}`)) rules.push(`Die Fusion (${attr}): ${abilityInfo(`fusion:${attr}`).text}`);
      }
    };
    if (p.step === "damage-roll") {
      rules.push("Add up every die.");
      if (this.brutalRoll(p)) for (const id of ["brutal-fusion", "brutal-explosions"]) if (ownsAbility(who, id)) rules.push(`${abilityInfo(id).name}: ${abilityInfo(id).text}`);
      if (this.brutalRoll(p) && ownsAbility(who, "brutal-explosions") && ownsAbility(who, THE_ONE)) rules.push(`The One: ${abilityInfo(THE_ONE).text}`);
      const core = this.rollPenalty(A, p.attack);
      rules.push("The game applies the damage multipliers after you enter your total.");
      if (core) rules.push(core > 0 ? `Then it takes your Core penalty (−${core}) off the final damage.` : `Hurt Me More adds +${-core} to your total before the multipliers.`);
      return { dice, rules, mods, sum: 0, damage: true };
    }
    const LABEL = { GUN: pf.name, BLADE: pf.name, ADV: pf.kind === "punch" ? "Punch" : "Advantage", AIM: "Aim", TWO: "Two hands", ONE: "One hand", RNG: "Range", HIGH: "High ground", BURST: "3-round burst", PRONE: "Prone target", BRACE: "Bracing", POINT: "Point blank", SAME: "Same hex", BOTH: "Both barrels", TRIPOD: "Tripod", FAN: "Fan the hammer", SKILL: "Missing Skill", WEAK: "Too weak for it", WALK: "Walking fire", BANK: "Bank shot", DUEL: "Duel", TAG: "Tagged", NOON: "High noon", SPREAD: "Spread", CLOSE: "Range", DASH: "Dash" };
    if (p.step === "attack-roll") {
      rules.push("Keep your two highest dice.");
      abilityRules();
      mods.push([pf.skill, skillLevel(A, pf.skill)]);
      if (eightRoll(A)) mods.push(["Magic 8 Ball", eightRoll(A)]);
      let named = 0;
      for (const [k, v] of Object.entries(pf.mods || {})) { if (!v) continue; mods.push([LABEL[k] || k, v]); named += v; }
      if (pf.modifier - named) mods.push(["Other", pf.modifier - named]);
      const unit = this.unit(p.attackerId);
      const flash = (unit?.flashUntil || 0) > this.state.time ? GRENADES.flashbang.flash.toHit : 0;
      if (flash) mods.push(["Flashbang", flash]);
      if (unit?.action?.frozenToHit) mods.push(["Time frozen", unit.action.frozenToHit]);
      if (unit?.cursed) mods.push(["Curse", unit.cursed]);
      for (const [label, v] of [["Stims", this.stimRollMod(unit, p.attack)], ["Targeting Eye", this.eyeBonus(p)], ["Distractions", p.distract || 0], ["Hunter-Killer", this.hunterBonus(p)]]) if (v) mods.push([label, v]);
      const heat = this.heatBonus(A, pf);
      if (heat) mods.push(["Heat Vision", heat]);
      const core = this.rollPenalty(A, p.attack);
      if (core) mods.push([core > 0 ? "Core penalty" : "Hurt Me More", -core]);
    } else if (p.step === "defense-roll") {
      const def = this.defenseOf(p);
      if (SH.counterReadOn(this, this.unit(p.targetId))) rules.push("Counter-Read: set your highest die aside first.");
      else if (this.dropsHighDie(this.unit(p.targetId), p.targetPhase)) rules.push("Caught in Recovery: set your highest die aside first.");
      rules.push("Keep your two highest dice.");
      if (this.dropsHighDie(this.unit(p.targetId), p.targetPhase) && (spec.sides || []).length < 2) rules.push("With no die left, your total is 0.");
      abilityRules();
      mods.push([def.skill, skillLevel(T, def.skill)]);
      if (eightRoll(T)) mods.push(["Magic 8 Ball", eightRoll(T)]);
      const target = this.unit(p.targetId);
      const phase = this.phaseDodge(p);
      const sprint = this.sprinting(target, p.targetPhase) ? SPRINT.dodge : 0;
      const prone = this.proneModifier(p);
      const guard = this.guardBonus(target);
      if (phase) mods.push([`${p.targetPhase[0].toUpperCase()}${p.targetPhase.slice(1)}`, phase]);
      if (guard) mods.push(["Guard Up", guard]);
      if (sprint) mods.push(["Sprint", sprint]);
      if (prone) mods.push(["Prone", prone]);
      const deflect = this.bladeDeflect(p);
      if (deflect) mods.push(["Blade Deflect", deflect]);
      const habits = SH.habitsDodge(target, p.attackerId);
      if (habits) mods.push(["Habits", habits]);
      const unseen = FT.unobservedDodge(this, target, p);
      if (unseen) mods.push(["Unobserved", unseen]);
      const other = this.dodgeModifier(p) - phase - sprint - prone - guard - deflect - habits - unseen;
      if (other) mods.push(["Other", other]);
      const core = this.rollPenalty(T, p.defense);
      if (core) mods.push([core > 0 ? "Core penalty" : "Hurt Me More", -core]);
    }
    return { dice, rules, mods, sum: mods.reduce((s, [, v]) => s + v, 0), damage: false };
  }

  // A typed result (physical dice, all the math done by the player). To-Hit
  // and Dodge: the roll's final total. Damage: the damage dice added up (the
  // game still applies the multipliers it shows afterwards).
  submitTotal(total, extras = {}) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || !["attack-roll", "defense-roll", "damage-roll"].includes(p.step)) return false;
    const t = Math.floor(Number(total));
    if (!Number.isFinite(t) || t < 0 || t > 1e9) return false;
    const x = {};
    for (const e of this.rollExtras()) x[e.key] = Math.max(0, Math.min(e.max, Math.floor(Number(extras?.[e.key]) || 0)));
    p.typedTotal = { step: p.step, total: t, ...x };
    if (p.step === "attack-roll") p.attackStats = { exploded: x.exploded || 0, fused: x.fused || 0 };
    const ok = this.submitRoll(p.step === "damage-roll" ? [t] : []);
    delete p.typedTotal;
    return ok;
  }
  typedCheck(p, step) {
    const t = p.typedTotal?.step === step ? p.typedTotal.total : null;
    // (kept: only the 1s a jamming gun asks about)
    return t == null ? null : { total: t, kept: Array(p.typedTotal.ones || 0).fill(1), discarded: [], remaining: [], keptSum: t, skill: 0, modifier: 0, corePenalty: 0, emptied: false, typed: true };
  }

  brutalRoll(p = this.state.pending) {
    return p?.step === "damage-roll" && Boolean(brutalOf(this.unit(p.attackerId)?.character));
  }

  // The damage dice for this hit, once the attacker confirms the roll:
  // Weapon Mastery makes the weapon's dice bigger (never past d12); Carnage,
  // Shrapnel and Shatterpoint add dice; Critical Cascade doubles them all.
  // Returns { dice, notes }.
  damageDicePlan(p) {
    const A = this.unit(p.attackerId).character;
    const pf = this.profileOf(p);
    // Weapon Mastery is for Melee and Firearms weapons, not a Mech's (Ordnance).
    const melee = (pf.kind === "punch" || pf.kind === "melee") && !pf.mech;
    const gun = pf.kind === "gun" && !pf.rocket && !pf.mech;
    let dice = [...pf.damageDice];
    const notes = [];
    if ((melee && ownsAbility(A, "wm-melee")) || (gun && ownsAbility(A, "wm-firearms"))) {
      const before = diceText(dice);
      dice = dice.map(masteryUp);
      if (diceText(dice) !== before) notes.push(`Weapon Mastery ${before} → ${diceText(dice)}`);
    }
    const big = Math.max(...dice);
    const stats = p.attackStats || {};
    const margin = stats.margin ?? (p.attack?.check?.total ?? 0) - (p.defense?.check?.total ?? 0);
    if (ownsAbility(A, "carnage")) {
      const n = Math.max(0, Math.floor(margin / CARNAGE_POINTS));
      if (n) { dice.push(...Array(n).fill(big)); notes.push(`Carnage +${n}d${big} (beat it by ${margin})`); }
    }
    if (ownsAbility(A, "shrapnel") && stats.exploded) {
      dice.push(...Array(stats.exploded).fill(big));
      notes.push(`Shrapnel +${stats.exploded}d${big}`);
    }
    if (ownsAbility(A, "shatterpoint") && stats.fused) {
      dice.push(...Array(stats.fused).fill(20));
      notes.push(`Shatterpoint +${stats.fused}d20`);
    }
    if (ownsAbility(A, "cascade") && p.outcome?.critical) {
      dice = [...dice, ...dice];
      notes.push("Critical Cascade: dice doubled");
    }
    dice.sort((a, b) => b - a);
    return { dice, notes };
  }

  rollPreview(results) {
    const p = this.state.pending;
    if (p?.type !== "resolution") return null;
    const A = this.unit(p.attackerId).character;
    let sevens = 0;
    if (p.step === "attack-roll" || p.step === "defense-roll" || this.brutalRoll(p)) ({ values: results, sevens } = this.checkRun(results, true));
    if (p.step === "attack-roll") return this.attackCheck(A, p, results, sevens).total;
    if (p.step === "defense-roll") return this.defenseCheck(p, results, sevens).total;
    // Damage: just the dice (Jason, 2026-11-28: knowing the final number
    // before the damage show "spoils the excitement"; the show reveals the
    // multipliers).
    if (p.step === "damage-roll") return damageSum(results);
    return null;
  }

  // The roll reveal's numbers (Jason, 2026-12-04) for a To-Hit or Dodge before it's submitted:
  // { difficulty (null = unknown), kept, skill: { name, value }, mods: [[label, value]], total, kind }.
  // kind is SUCCESS!/FAILURE from the roller's side ("win", "lose", "crit-win", "crit-lose"), or null.
  // null for damage, while Dice Explosions! are still coming, or for any other step.
  // Stream overlays (stream-overlay.html, 2026-12-18): every thrown roll goes out as an event, so a watching screen can
  // throw the same dice over the roller's camera and land them on the same faces. Nothing in the game listens to it.
  announceDice(results) {
    if (!results?.length) return;
    const spec = this.rollSpec();
    if (!spec) return;
    const safe = (fn) => { try { return fn(); } catch { return null; } };
    this.emit({ type: "dice-roll", unitId: spec.roller, purpose: spec.purpose, attribute: spec.attribute || null, sides: [...spec.sides], results: [...results], damage: Boolean(spec.damage),
      readout: safe(() => this.rollReadout(results)), total: safe(() => this.rollPreview(results)) });
  }

  rollReadout(results) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || (p.step !== "attack-roll" && p.step !== "defense-roll")) return null;
    const run = this.checkRun(results, true);
    if (run.pending) return null;
    const values = run.values;
    const A = this.unit(p.attackerId).character;
    const target = this.unit(p.targetId);
    const pf = this.profileOf(p);
    const kindOf = (total, need) => (this.critAt(A, total, need) ? "crit-win" : total * 2 <= need ? "crit-lose" : total >= need ? "win" : "lose");
    const listMods = (entries, modifier) => {
      const mods = entries.filter(([, v]) => v);
      const listed = mods.reduce((sum, [, v]) => sum + v, 0);
      if (modifier !== listed) mods.push(["Other", modifier - listed]);
      return mods;
    };
    if (p.step === "attack-roll") {
      const check = this.attackCheck(A, p, values, run.sevens);
      const LABEL = { GUN: pf.name, BLADE: pf.name, CLOSE: "Up close", AIM: "Aim", TWO: "Two hands", ONE: "One hand", RNG: "Range", HIGH: "High ground", BURST: "Burst", PRONE: "Prone target", BRACE: "Brace", POINT: "Point blank", SAME: "Same hex", BOTH: "Both barrels", TRIPOD: "Tripod", FAN: "Fan the hammer", SKILL: "Skill too low", WEAK: "Too weak", WALK: "Walking fire", DASH: "Dash" };
      const mods = listMods([...Object.entries(pf.mods || {}).map(([k, v]) => [LABEL[k] || k, v]), ["Stims", this.stimRollMod(this.unit(p.attackerId), p.attack)], ["Targeting Eye", this.eyeBonus(p)], ["Lucky 7's", luckySevens(A, run.sevens)], [check.luck ? PF.luckName(check.luck) : "", check.luck || 0], ["Magic 8 Ball", eightRoll(A)]], check.modifier || 0);
      if (check.corePenalty) mods.push(["Core", -check.corePenalty]);
      let difficulty = null;
      if (pf.targetNumber && (pf.kind === "grenade" || (pf.rocket && !pf.lockOn) || p.objectTarget) && !pf.stickTo) difficulty = pf.targetNumber;
      else if (target && this.inMech(target) && pf.kind !== "tackle") difficulty = this.mechDefense(target);
      return { difficulty, kept: check.kept, skill: { name: pf.skill, value: check.skill }, mods, total: check.total, kind: difficulty && !(target && target.predicted === A.id) ? kindOf(check.total, difficulty) : null };
    }
    // Dodge: the To-Hit is the number to beat. The tie order (a PC beats an NPC, then the higher Attribute...) decides ties.
    const T = target.character;
    const def = this.defenseOf(p);
    const check = this.defenseCheck(p, values, run.sevens);
    const guard = this.guardBonus(target), sprint = this.sprinting(target, p.targetPhase) ? SPRINT.dodge : 0, prone = this.proneModifier(p);
    const mods = listMods([["Phase", this.phaseDodge(p)], ["Guard Up", guard], ["Sprint", sprint], ["Prone", prone], ["Stims", this.stimRollMod(target, p.defense)], ["Habits", SH.habitsDodge(target, p.attackerId)], ["Unobserved", FT.unobservedDodge(this, target, p)], ["Lucky 7's", luckySevens(T, run.sevens)], [check.luck ? PF.luckName(check.luck) : "", check.luck || 0], ["Magic 8 Ball", eightRoll(T)]], check.modifier || 0);
    if (check.corePenalty) mods.push(["Core", -check.corePenalty]);
    const need = p.attack?.check?.total ?? 0;
    let coin = false;
    const out = resolveOpposed(
      { total: need, isPC: A.team === "pc", attributeRating: attributeRating(A, pf.toHitAttr), skillLevel: skillLevel(A, pf.skill), dice: p.attack?.check?.remaining || [], cha: attributeRating(A, "CHA"), fame: fameOn(A) },
      { total: check.total, isPC: T.team === "pc", attributeRating: attributeRating(T, def.attribute), skillLevel: skillLevel(T, def.skill), dice: check.remaining, cha: attributeRating(T, "CHA"), fame: fameOn(T) },
      () => { coin = true; return false; },
    );
    // A coin-flip tie can't be known before it's thrown: no SUCCESS!/FAILURE then.
    if (out.winner === "attacker" && this.unit(p.attackerId).openingArmed && !pf.lockOn && !pf.stickTo) out.critical = true; // The Opening
    if (pf.called && out.winner === "attacker" && !out.critical) return { difficulty: need || null, kept: check.kept, skill: { name: def.skill, value: check.skill }, mods, total: check.total, kind: "win" }; // a Called Shot needs a critical
    const kind = coin ? null : out.criticalFailure ? "crit-win" : out.critical ? "crit-lose" : out.winner === "defender" ? "win" : "lose";
    return { difficulty: need || null, kept: check.kept, skill: { name: def.skill, value: check.skill }, mods, total: check.total, kind };
  }

  // Plain-language description of the current roll, for the dice overlay.
  rollDescription() {
    const p = this.state.pending;
    if (p?.type !== "resolution") return "";
    const A = this.unit(p.attackerId).character;
    const T = this.unit(p.targetId)?.character; // none for a rocket (it targets a hex)
    const run = p.diceRun?.step === p.step ? p.diceRun : null;
    if (run?.pending) {
      return `💥 Dice Explosion! ${diceText(run.pending.sides)} sprouted and ${run.pending.sides.length === 1 ? "joins" : "join"} the ${run.damage ? "damage" : "pool"} (so far: ${run.values.join(", ")}) · ${run.damage ? "every die adds up" : "keep 2"}`;
    }
    const pool = (c, key, extra) => `${key} ${diceText(rollingDice(c, key))}${extra ? ` + ${extra}d12 Exertion` : ""}`;
    // "keep 2" only once a roll has 3 or more dice: players don't learn it until it matters (Jason, 2026-12-04)
    const k2 = (c, key, extra) => (rollingDice(c, key).length + (extra || 0) >= 3 ? " · keep 2" : "");
    const core = (c, part) => (!corePenalty(c) ? "" : part?.negateCore ? ` · Core −${corePenalty(c)} ignored (Exertion)` : ` · Core ${coreSigned(corePenalty(c))}`);
    const pf = this.profileOf(p);
    if (p.step === "attack-roll" || p.step === "attack-exertion") {
      if (pf.mech) {
        const bits = Object.entries(pf.mods || {}).map(([k, v]) => `${{ GUN: pf.name, BLADE: pf.name, DASH: "dash", RNG: `range ${pf.between} hex between`, HIGH: "high ground", PRONE: "prone target" }[k] || k} ${signed(v)}`);
        const vsT = this.unit(p.targetId);
        const vs = pf.rocket ? ` · vs ${pf.targetNumber} (a miss veers 2-4 hexes)` : vsT && this.inMech(vsT) ? ` · vs ${this.mechDefense(vsT)} (a Mech can't Dodge)` : "";
        const burst = pf.burstNo ? ` · burst ${pf.burstNo}/${pf.bursts}` : "";
        return `DEX ${diceText(rollingDice(A, "DEX"))}${p.attack.exertion ? ` + ${p.attack.exertion}d12 Exertion` : ""}${k2(A, "DEX", p.attack.exertion)} · Ordnance +${skillLevel(A, "Ordnance")}${bits.length ? ` · ${bits.join(" · ")}` : ""}${burst}${core(A, p.attack)}${vs}`;
      }
      if (pf.kind === "gun") {
        const parts = pf.close ? [`${pf.name} up close (${pf.distance} away) ${signed(pf.mods.CLOSE)}, fixed`] : [`${pf.name} ${signed(pf.mods.GUN)}`];
        if (pf.mods.AIM) parts.push(`Aim ×${pf.aims} ${signed(pf.mods.AIM)}`);
        if (pf.mods.TWO) parts.push(`two hands ${signed(pf.mods.TWO)}`);
        if (pf.mods.ONE) parts.push(`one hand ${signed(pf.mods.ONE)}`);
        if (pf.mods.RNG) parts.push(`range ${pf.between} hex between ${signed(pf.mods.RNG)}`);
        if (pf.mods.HIGH) parts.push(`high ground ${signed(pf.mods.HIGH)}`);
        if (pf.mods.BURST) parts.push(`3-round burst ${signed(pf.mods.BURST)}`);
        if (pf.mods.PRONE) parts.push(`prone target ${signed(pf.mods.PRONE)}`);
        if (pf.mods.BRACE) parts.push(`${pf.mods.BRACE > 0 ? "fired prone" : "not braced (fire it prone)"} ${signed(pf.mods.BRACE)}`);
        if (pf.mods.POINT) parts.push(`point blank (1 hex) ${signed(pf.mods.POINT)}`);
        if (pf.mods.SAME) parts.push(`same hex ${signed(pf.mods.SAME)}`);
        if (pf.mods.BOTH) parts.push(`both barrels ${signed(pf.mods.BOTH)}`);
        if (pf.mods.TRIPOD) parts.push(`tripod ${signed(pf.mods.TRIPOD)}`);
        if (pf.mods.FAN) parts.push(`fan the hammer ${signed(pf.mods.FAN)}`);
        if (pf.mods.SKILL) parts.push(`needs ${WEAPONS[pf.weapon]?.needSkill?.skill} ${WEAPONS[pf.weapon]?.needSkill?.level} ${signed(pf.mods.SKILL)}`);
        if (pf.mods.WEAK) parts.push(`below ${WEAPONS[pf.weapon]?.minAttr?.attr} ${WEAPONS[pf.weapon]?.minAttr?.rating} ${signed(pf.mods.WEAK)}`);
        if (pf.mods.WALK) parts.push(`walking fire ${signed(pf.mods.WALK)}`);
        if (pf.mods.BANK) parts.push(`bank shot ${signed(pf.mods.BANK)}`);
        if (pf.mods.DUEL) parts.push(`gentleman's duel ${signed(pf.mods.DUEL)}`);
        if (pf.mods.TAG) parts.push(`tagged ${signed(pf.mods.TAG)}`);
        if (pf.mods.NOON) parts.push(`high noon ${signed(pf.mods.NOON)}`);
        if (pf.mods.SPREAD) parts.push(`spread (${pf.distance} away) ${signed(pf.mods.SPREAD)}`);
        if (pf.mods.CLOSE && !pf.close) parts.push(`too close (minimum range) ${signed(pf.mods.CLOSE)}`);
        if (pf.auto) parts.push(`Full Auto burst ${pf.burstNo}/${pf.bursts}`);
        const aimPool = pf.extraDice.length ? ` + PER ${diceText(pf.extraDice)} (aim)` : "";
        const vs = pf.objectName ? ` · vs ${pf.targetNumber} to hit the ${pf.objectName}` : pf.rocket ? ` · vs ${pf.targetNumber} to land on the hex` : "";
        return `DEX ${diceText(rollingDice(A, "DEX"))}${aimPool}${p.attack.exertion ? ` + ${p.attack.exertion}d12 Exertion` : ""}${attributeDice(A, "DEX").length + pf.extraDice.length + (p.attack.exertion || 0) >= 3 ? " · keep 2" : ""} · ${pf.skill} +${skillLevel(A, pf.skill)} · ${parts.join(" · ")}${core(A, p.attack)}${vs}`;
      }
      if (pf.kind === "grenade") return `${pool(A, "DEX", p.attack.exertion)}${k2(A, "DEX", p.attack.exertion)} · Athletics +${skillLevel(A, "Athletics")}${pf.mods.PRONE ? ` · prone ${signed(pf.mods.PRONE)}` : ""}${(this.unit(p.attackerId).flashUntil || 0) > this.state.time ? " · flashbanged −4" : ""}${core(A, p.attack)} · vs ${pf.targetNumber} to land on the hex`;
      if (pf.kind === "tackle") return `${pool(A, "STR", p.attack.exertion)}${k2(A, "STR", p.attack.exertion)} · Brawn +${skillLevel(A, "Brawn")}${core(A, p.attack)} · no damage: it knocks people prone`;
      // Detain, Disarm and Break Free: their own Attribute and Skill.
      if (pf.wrestle) return `${pool(A, pf.toHitAttr, p.attack.exertion)}${k2(A, pf.toHitAttr, p.attack.exertion)} · ${pf.skill} +${skillLevel(A, pf.skill)}${pf.mods?.GRIP ? ` · their grip ${signed(pf.mods.GRIP)}` : ""}${core(A, p.attack)}`;
      const strikeBit = pf.strike ? ` · ${pf.strike.name || "Custom Strike"} ${signed(pf.strike.toHit)}${pf.strike.damage !== 1 ? `, ×${pf.strike.damage} damage` : ""}` : "";
      if (pf.kind === "melee") return `${pool(A, "DEX", p.attack.exertion)}${k2(A, "DEX", p.attack.exertion)} · Melee +${skillLevel(A, "Melee")} · ${pf.name} ${signed(pf.mods.BLADE)}${pf.mods?.HIGH ? ` · high ground +${pf.mods.HIGH}` : ""}${strikeBit}${core(A, p.attack)}`;
      return `${pool(A, "DEX", p.attack.exertion)}${k2(A, "DEX", p.attack.exertion)} · Melee +${skillLevel(A, "Melee")} · Punch +${ACTIONS.punch.toHitAdvantage}${pf.mods?.HIGH ? ` · high ground +${pf.mods.HIGH}` : ""}${strikeBit}${core(A, p.attack)}`;
    }
    if (p.step === "defense-roll" || p.step === "defense-exertion") {
      const mod = this.dodgeModifier(p);
      const def = this.defenseOf(p);
      const prone = this.proneModifier(p) ? ` (prone ${this.proneModifier(p)})` : "";
      const guard = this.guardBonus(this.unit(p.targetId));
      const rest = mod - guard;
      return `${pool(T, def.attribute, p.defense.exertion)}${this.dropsHighDie(this.unit(p.targetId), p.targetPhase) ? ` · drop highest${k2(T, def.attribute, p.defense.exertion) ? ", keep 2" : ""}` : k2(T, def.attribute, p.defense.exertion)} · ${def.skill} +${skillLevel(T, def.skill)} · ${p.targetPhase} ${rest >= 0 ? "+" : ""}${rest}${guard ? ` · Guard Up +${guard}` : ""}${prone}${core(T, p.defense)}`;
    }
    if (p.step === "damage-roll" || p.step === "damage-confirm") {
      // Only the dice: the multipliers are revealed by the damage show.
      // After Roll for Me the damage dice Abilities have set the real dice.
      const sides = p.step === "damage-roll" && p.damageDice ? p.damageDice : pf.damageDice;
      const dice = pf.kind === "punch" ? `STR ${diceText(sides)}` : `${pf.name} ${diceText(sides)}`;
      const extra = p.blast ? ` · the blast hits ${p.blast.victims?.length ?? 0} ${p.blast.victims?.length === 1 ? "person" : "people"}` : "";
      return `${dice}${extra} · multipliers revealed after the roll`;
    }
    return "";
  }

  // Broken Vessel Shot / Mega-Power Melee: the Ability this attack's damage
  // can be powered up with (Exertion chosen just before the damage roll).
  damagePowerFor(p = this.state.pending) {
    if (p?.type !== "resolution" || p.blast) return null;
    const A = this.unit(p.attackerId).character;
    const pf = this.profileOf(p);
    if (pf.called) return null; // a Called Shot has no multipliers
    const id = powerAbilityFor(pf);
    return id && ownsAbility(A, id) ? abilityInfo(id) : null;
  }

  // The attacker clicked Roll for Me on the damage prompt. `spend`: Exertion
  // for Broken Vessel Shot / Mega-Power Melee (+0.5 multiplier per point).
  confirmDamageRoll(spend = 0) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || p.step !== "damage-confirm") return false;
    const power = this.damagePowerFor(p);
    if (power) {
      const A = this.unit(p.attackerId).character;
      const n = exertionCount(spend, A);
      if (n > 0) {
        A.exertion.current -= n;
        p.damageBoost = { points: n, name: power.name };
        this.log(`${A.name}: ${power.name}! ${n} Exertion → ×${fmt(1 + n * POWER_PER_EXERTION, 1)} damage.`, { kind: "action", unitId: A.id });
      }
    }
    // Damage dice Abilities: set the dice this hit rolls.
    const plan = this.damageDicePlan(p);
    p.damageDice = plan.dice;
    if (plan.notes.length) {
      const A = this.unit(p.attackerId).character;
      this.log(`${A.name}'s damage: ${diceText(plan.dice)}`, { kind: "action", unitId: A.id, detail: plan.notes });
    }
    p.step = "damage-roll";
    // One roll for several people: the first damage roll counts for everyone.
    const act = this.unit(p.attackerId)?.action;
    if (act?.shared && act.sharedDamage && !p.blast) return this.landDamage(this.unit(p.attackerId), this.unit(p.targetId), p, this.profileOf(p), act.sharedDamage);
    this.emit({ type: "pending", pending: p });
    return true;
  }

  // Exertion may be spent before the dice for that roll are rolled. Each
  // point adds 1d12 (Exertion Boost), and spending any Exertion on the roll
  // also ignores the lost-Core-mark penalty for it, at no extra cost (Jason,
  // 2026-11-28: "Any spend cancels it too"; it used to cost its own point).
  //   negateCore  (older callers) asks for at least 1 point.
  chooseExertion(spend, { negateCore = false } = {}) {
    const p = this.state.pending;
    if (p?.type !== "resolution") return false;
    let roller;
    let part;
    if (p.step === "attack-exertion") { roller = this.unit(p.attackerId); part = p.attack; p.step = "attack-roll"; }
    else if (p.step === "defense-exertion") { roller = this.unit(p.targetId); part = p.defense; p.step = "defense-roll"; }
    else return false;
    const c = roller.character;
    const penalty = corePenalty(c);
    let n = exertionCount(spend, c);
    if (negateCore && penalty > 0 && n === 0) n = exertionCount(1, c);
    c.exertion.current -= n;
    part.exertion = n;
    part.negateCore = penalty > 0 && n > 0;
    if (part.negateCore) this.log(`${c.name} pushes through the pain: spending Exertion ignores the −${penalty} Core penalty.`, { kind: "action", unitId: roller.id });
    this.emit({ type: "pending", pending: p });
    return true;
  }

  // Reverence (Spaceship Architect's meta-currency): a PC spends 2 to reroll
  // the dice they are rolling right now. PCs only (the GM/NPCs never have
  // it), and only once the GM has awarded some (reverenceUnlocked).
  spendReverence(unitId) {
    const p = this.state.pending;
    let spec = this.rollSpec();
    const unit = this.unit(unitId);
    const c = unit?.character;
    const ownRoll = spec?.roller === unitId && p?.type === "resolution";
    if (!ownRoll) spec = this.deathSaveSpec(unitId) ? { purpose: "the death save" } : null; // (engine/deathsave.js)
    if (!spec) return { ok: false, error: "There is no roll of yours to reroll." };
    if (c.team !== "pc" || !c.reverenceUnlocked) return { ok: false, error: "No Reverence." };
    // Practice Roll (Ability): the first check reroll each session costs 1.
    const cost = rerollCost(c, { check: !spec.damage });
    if ((c.reverence || 0) < cost) return { ok: false, error: `${cost} Reverence needed.` };
    const spent = spendRev(c, cost, this.session ?? null);
    const kismet = ownsAbility(c, "ce:kismet"), practice = usesPracticeRoll(c, { check: !spec.damage });
    if (spent.glitch) {
      // #68: the reroll is free and Reverence goes up by 1 (*Practice Roll isn't used up).
      this.log(`${c.name} rerolls ${spec.purpose}. A glitch: +1 Reverence instead of spending it.`, { kind: "action", unitId });
      this.emit({ type: "reverence", unitId, left: c.reverence, glitch: true, before: spent.before });
      return { ok: true };
    }
    if (practice) c.practiceRollSpent = true;
    this.log(`${c.name} spends ${cost} Reverence to reroll ${spec.purpose}${kismet ? " (Kismet)" : practice ? " (Practice Roll)" : ""}.`, { kind: "action", unitId });
    this.emit({ type: "reverence", unitId, left: c.reverence });
    return { ok: true };
  }

  // Lucky (Family Heirloom): once per fight, reroll one To-Hit for free.
  luckyAvailable(unitId) {
    const p = this.state.pending;
    const unit = this.unit(unitId);
    if (p?.type !== "resolution" || p.step !== "attack-roll" || p.attackerId !== unitId || !unit || unit.luckyUsed) return false;
    return Boolean(unit.action?.id === "fire" && WEAPONS[unit.action.weapon]?.lucky);
  }
  useLucky(unitId) {
    if (!this.luckyAvailable(unitId)) return { ok: false, error: "No Lucky reroll left." };
    const unit = this.unit(unitId);
    unit.luckyUsed = true;
    this.log(`${unit.character.name} trusts the ${WEAPONS[unit.action.weapon].name}: a Lucky reroll!`, { kind: "action", unitId });
    return { ok: true };
  }

  // The Core penalty that applies to this roll (0 if Exertion negated it).
  // Skip pointless rolls (Jason, 2026-12-08: "If a character 'Can't fail' a defense roll (mathematically it's
  // impossible) ... the prompts to roll dice never shows up"). Can't fail: even every die landing on 1 (no Exertion,
  // the Core penalty counted) beats the To-Hit outright*. A tie isn't counted, since the tie rules could go either way.
  dodgeCantFail(p = this.state.pending) {
    const target = this.unit(p?.targetId);
    const total = p?.attack?.check?.total;
    if (!target || total == null || target.defeated) return false;
    const T = target.character;
    const def = this.defenseOf(p);
    const ones = rollingDice(T, def.attribute).map(() => 1);
    if (!ones.length) return false;
    const least = checkTotal({ results: ones, skill: skillLevel(T, def.skill), modifier: this.dodgeModifier(p) + eightRoll(T), corePenalty: corePenalty(T), discardHighest: this.dropsHighDie(target, p.targetPhase) }).total;
    return least - (PF.luckFor(this, target).bad ? 13 : 0) > total; // (the 13 Ball could still spoil it)
  }
  // *The Dodge is still rolled (in the background, by the GM's computer), so a big enough Dodge is still the
  // attacker's critical fail, and everything that follows from it plays as usual.
  autoDodge(p) {
    this.log(`${this.unit(p.targetId).character.name} can't fail this Dodge: rolled automatically.`, { kind: "system", unitId: p.targetId });
    this.emit({ type: "cant-fail", unitId: p.targetId, purpose: this.defenseOf(p).skill === "Dodge" ? "dodge" : "defense" });
    this.chooseExertion(false);
    for (let i = 0; i < 20 && this.state.pending === p && p.step === "defense-roll"; i++) {
      const spec = this.rollSpec();
      if (!spec) break;
      this.submitRoll(spec.sides.map((s) => 1 + Math.floor(this.rng() * s)));
    }
  }

  rollPenalty(character, part) {
    return part?.negateCore ? 0 : corePenalty(character);
  }

  submitRoll(results, opts = {}) {
    const p = this.state.pending;
    if (p?.type !== "resolution") return false;
    results = DT.beforeSubmit(this, results, opts.trick); // Dice tricks (engine/dicetricks.js): Weighted Dice, Probability Bend
    if (!results) return false;
    this.announceDice(results);
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    const A = attacker.character;
    const T = target?.character; // none for a rocket

    const pf = this.profileOf(p);
    const verb = pf.rocket ? "Rocket" : pf.kind === "gun" ? "Shot" : pf.kind === "melee" ? "Slash" : pf.kind === "tackle" ? "Tackle" : "Punch";
    // Checks: fuse matching dice (Die Fusion); dice at their max sprout bigger
    // dice (Dice Explosions!), which are thrown before the check resolves.
    // Brutal Fusion and Brutal Explosions do the same to a damage roll (a fused pair counts double).
    let sevens = 0; // Lucky 7's
    if (!p.typedTotal && (p.step === "attack-roll" || p.step === "defense-roll" || this.brutalRoll(p))) { // (typed: the player worked it out)
      const run = this.checkRun(results);
      p.diceRun = run;
      const who = p.step === "defense-roll" ? T : A;
      const last = run.throws.length - 1;
      const fusedNow = run.fused.slice(run.fusedLogged || 0);
      run.fusedLogged = run.fused.length;
      if (fusedNow.length) {
        this.log(`${who.name}: ${run.damage ? "Brutal Fusion! Fused" : "Die Fusion!"} ${fusedNow.map((f) => `${f.from}+${f.from} → ${f.value}${f.withPool ? " (with a die already in the pool)" : ""}`).join(", ")}`, { kind: "roll", unitId: who.id });
        this.emit({ type: "fusion", unitId: who.id, fused: fusedNow });
      }
      if (run.pending) {
        p.rollRound = (p.rollRound || 0) + 1;
        this.log(`${who.name}: Dice Explosion! ${run.pending.sides.map((s) => `d${s}`).join(" + ")} sprout${run.pending.sides.length === 1 ? "s" : ""}.`, { kind: "roll", unitId: who.id, detail: [`max rolled: ${run.throws[last].sides.map((s, i) => (run.throws[last].results[i] === s ? `d${s}=${s}` : null)).filter(Boolean).join(" · ")}`] });
        this.emit({ type: "dice-explosion", unitId: who.id, sides: run.pending.sides });
        this.emit({ type: "pending", pending: p });
        return true;
      }
      results = run.values;
      sevens = run.sevens;
      // Shrapnel and Shatterpoint count the To-Hit's explosions and fusions.
      if (p.step === "attack-roll") {
        p.attackStats = { exploded: run.throws.slice(1).reduce((s, t) => s + t.results.length, 0), fused: run.fused.length };
      }
      delete p.diceRun;
    }
    // The rocket's explosion: one damage roll for everyone in the blast.
    if (p.blast && p.step === "damage-roll") return this.resolveBlast(p, results);
    if (p.step === "attack-roll") {
      const check = PF.tellLuck(this, attacker, this.attackCheck(A, p, results, sevens));
      p.attack = { ...p.attack, results, check };
      if (target && this.isShot(pf) && targetingEye(A)) { attacker.eyeShots ||= {}; attacker.eyeShots[target.id] = (attacker.eyeShots[target.id] || 0) + 1; }
      if (pf.kind === "gun" && !pf.rocket && !pf.mech) this.checkJam(attacker, check);
      if (attacker.action?.shared && !attacker.action.sharedAttack) attacker.action.sharedAttack = { ...p.attack };
      if (p.droneTarget || this.droneShieldBlock(attacker, target, p, pf)) return this.resolveDroneShot(attacker, p, pf, check); // Drone Shepherd (engine/drones.js): Shoot Drone, Drone Shield
      if (p.objectTarget) return this.resolveObjectAttack(attacker, p, pf, check); // Hit Object (engine/objectcombat.js)
      if (this.noDodge(attacker, target, p, pf, check)) return true;
      FT.returnToSender(this, attacker, p, pf); // Black Courier: Return to Sender (it lands on the thrower)
      if (pf.stickTo && p.returned) return this.stickyOutcome(attacker, attacker, p, pf, { winner: "attacker", tieStep: null, critical: false, criticalFailure: false }, "Return to Sender");
      // Grenade: no Dodge either. Where does it land?
      if (pf.kind === "grenade" && !pf.stickTo) return this.launchGrenade(attacker, p, check);
      // Rocket: no Dodge. Where does it land? (A Homing rocket's target may Dodge.)
      if (pf.rocket && !pf.lockOn) return pf.swarm ? BM.bmLaunchSwarm(this, attacker, p, check) /* Black Market weapons: Hornet Swarm */ : pf.volley ? this.launchVolley(attacker, p, check) : this.launchRocket(attacker, p, check);
      if (this.fixedDefense(attacker, target, p, pf, check)) return true;
      // The defender is always prompted before their Dodge (they may spend Exertion).
      p.step = "defense-exertion";
      this.log(`${A.name} ${pf.kind === "tackle" || pf.wrestle ? pf.name : "To-Hit"} ${check.total}`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : pf.toHitAttr, pf.skillShort, results, check, pf.mods, p.attack.negateCore)] });
      // Skip pointless rolls (GM Settings): a Dodge that can't fail rolls itself, with no prompts.
      if (this.skipPointless && this.dodgeCantFail(p)) { this.autoDodge(p); return true; }
      this.emit({ type: "pending", pending: p });
      return true;
    }

    if (p.step === "defense-roll") {
      const phase = p.targetPhase;
      const def = this.defenseOf(p);
      const prone = this.proneModifier(p);
      const check = PF.tellLuck(this, target, this.defenseCheck(p, results, sevens));
      p.defense = { ...p.defense, results, check };
      FT.spendUnobserved(this, target, p); // Ghost Eyes: Unobserved is spent on this Dodge
      const outcome = resolveOpposed(
        { total: p.attack.check.total, isPC: A.team === "pc", attributeRating: attributeRating(A, pf.toHitAttr), skillLevel: skillLevel(A, pf.skill), dice: p.attack.check.remaining, cha: attributeRating(A, "CHA"), fame: fameOn(A) },
        { total: check.total, isPC: T.team === "pc", attributeRating: attributeRating(T, def.attribute), skillLevel: skillLevel(T, def.skill), dice: check.remaining, cha: attributeRating(T, "CHA"), fame: fameOn(T) },
        () => this.rng() < 0.5,
      );
      p.outcome = outcome;
      const guard = this.guardBonus(target);
      this.log(`${T.name} ${def.skill === "Dodge" ? "Dodge" : `${def.attribute} + ${def.skill}`} ${check.total} (${phase.toUpperCase()} ${signed(this.phaseDodge(p))}${guard ? ` · GUARD UP +${guard}` : ""}${this.sprinting(target, phase) ? ` · SPRINT +${SPRINT.dodge}` : ""}${prone ? ` · PRONE ${prone}` : ""}${this.dropsHighDie(target, phase) ? ", drop high die" : ""})`, {
        kind: "roll", unitId: T.id, detail: [rollMath(def.attribute, def.short || "DDG", results, check, { PHS: this.phaseDodge(p), ...(guard ? { GRD: guard } : {}), ...(this.sprinting(target, phase) ? { SPR: SPRINT.dodge } : {}), ...(prone ? { PRN: prone } : {}) }, p.defense.negateCore)],
      });
      const vs = `ATK ${p.attack.check.total} vs DEF ${check.total}${outcome.tieStep ? ` · tie → ${outcome.tieStep}` : ""}`;
      if (DT.invertPause(this, p, outcome, vs)) return true; // Inverted Outcome (engine/dicetricks.js answerInvert goes on from here)
      // Tackle: no damage. Success puts both down (a critical: only the
      // target); a critical fail puts the tackler down. 2 Poise cancels it.
      if (pf.kind === "tackle") return this.tackleOutcome(attacker, target, outcome, vs);
      if (pf.kind === "disarm") return this.disarmOutcome(attacker, target, outcome, vs);
      if (pf.kind === "detain") return this.detainOutcome(attacker, target, outcome, vs);
      if (pf.kind === "break-free") return this.breakFreeOutcome(attacker, target, outcome, vs);
      return this.afterOutcome(attacker, target, p, pf, outcome, vs);
    }

    if (p.step === "damage-roll") {
      if (attacker.action?.shared && !attacker.action.sharedDamage) attacker.action.sharedDamage = [...results];
      return this.landDamage(attacker, target, p, pf, results);
    }
    return false;
  }

  // Who gets no Dodge at all: a named enemy's first attack, an ambush, someone caught in a Detain. True when that settled it.
  noDodge(attacker, target, p, pf, check) {
    const A = attacker.character;
    // Signal Hunter: Predictive Model. The named enemy's first attack on them misses (no Dodge needed).
    if (target && pf.kind !== "break-free" && SH.predictedMiss(attacker, target)) {
      const outcome = { winner: "defender", tieStep: null, critical: false, criticalFailure: false };
      p.defense = { exertion: 0, results: [], check: { total: 0, remaining: [] }, fixed: true };
      p.outcome = outcome;
      this.log(`${A.name} To-Hit ${check.total}: Predictive Model! ${target.character.name} saw it coming. It misses.`, { kind: "roll", unitId: A.id });
      return this.afterOutcome(attacker, target, p, pf, outcome, `ATK ${check.total} · predicted: a miss`);
    }
    // Suppressed (Ambush shot): someone whose Decision meter hasn't filled
    // yet this fight never saw it coming: no Dodge.
    if (pf.ambush && target && (!target.filledOnce || pf.ambushAlways) && !this.inMech(target)) {
      const outcome = { winner: "attacker", tieStep: null, critical: false, criticalFailure: false };
      p.defense = { exertion: 0, results: [], check: { total: 0, remaining: [] }, fixed: true };
      p.outcome = outcome;
      this.log(`${A.name} To-Hit ${check.total}: Suppressed! ${target.character.name} hasn't seen the fight yet and can't Dodge.`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : pf.toHitAttr, pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
      return this.afterOutcome(attacker, target, p, pf, outcome, `ATK ${check.total} · ambush: no Dodge`);
    }
    // Detain (Jason): anyone else attacking the pair attacks both, and
    // neither can Dodge.
    if (target && !pf.wrestle && pf.kind !== "grenade" && !pf.rocket && this.detainPair(target) && !this.detainPair(target).includes(attacker)) {
      const outcome = { winner: "attacker", tieStep: null, critical: false, criticalFailure: false };
      p.defense = { exertion: 0, results: [], check: { total: 0, remaining: [] }, fixed: true };
      p.outcome = outcome;
      this.log(`${A.name} To-Hit ${check.total}: ${target.character.name} is caught in a Detain and can't Dodge.`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : pf.toHitAttr, pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
      if (pf.kind === "tackle") return this.tackleOutcome(attacker, target, outcome, `ATK ${check.total} · held: no Dodge`);
      return this.afterOutcome(attacker, target, p, pf, outcome, `ATK ${check.total} · held: no Dodge`);
    }
    return false;
  }
  // A fixed number instead of a Dodge: the Training Dummy and Mechs.
  fixedDefense(attacker, target, p, pf, check) {
    // The Training Dummy (practice) "dodges" with a flat 6: no roll.
    if (target && isDummy(target)) return this.resolveVsDummy(attacker, target, p, pf, check);
    // A Mech can't Dodge: a fixed number instead.
    if (target && this.inMech(target) && pf.kind !== "tackle") return this.resolveVsMech(attacker, target, p, pf, check);
    return false;
  }

  // A Mech can't Dodge (Jason): the To-Hit must reach 10 + the pilot's
  // Ordnance. Double it for a critical; half of it or less is a critical fail.
  resolveVsDummy(attacker, target, p, pf, check) {
    const need = PRACTICE_RULES.dummyDodge;
    const total = check.total;
    const outcome = { winner: total >= need ? "attacker" : "defender", tieStep: null, critical: this.critAt(attacker.character, total, need), criticalFailure: total * 2 <= need };
    p.defense = { exertion: 0, results: [], check: { total: need, remaining: [] }, fixed: true };
    p.outcome = outcome;
    const A = attacker.character;
    this.log(`${A.name} To-Hit ${total} vs Training Dummy ${need}`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : pf.toHitAttr, pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
    const vs = `ATK ${total} vs DUMMY ${need}`;
    if (pf.kind === "tackle") return this.tackleOutcome(attacker, target, outcome, vs);
    if (pf.kind === "disarm") return this.disarmOutcome(attacker, target, outcome, vs);
    if (pf.kind === "detain") return this.detainOutcome(attacker, target, outcome, vs);
    return this.afterOutcome(attacker, target, p, pf, outcome, vs);
  }

  resolveVsMech(attacker, target, p, pf, check) {
    const need = this.mechDefense(target);
    const total = check.total;
    const outcome = { winner: total >= need ? "attacker" : "defender", tieStep: null, critical: this.critAt(attacker.character, total, need), criticalFailure: total * 2 <= need };
    p.defense = { exertion: 0, results: [], check: { total: need, remaining: [] }, fixed: true };
    p.outcome = outcome;
    const A = attacker.character;
    this.log(`${A.name} To-Hit ${total} vs ${target.character.name}'s Mech ${need} (10 + Ordnance ${skillLevel(target.character, MECH_RULES.defenseSkill)}: a Mech can't Dodge)`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : pf.toHitAttr, pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
    return this.afterOutcome(attacker, target, p, pf, outcome, `ATK ${total} vs MECH ${need}`);
  }

  // After the To-Hit and the Dodge (or a Mech's fixed number): a miss, or a
  // hit on its way to the damage roll.
  afterOutcome(attacker, target, p, pf, outcome, vs) {
    // Signal Hunter: Habits / Predictive Model count the attack; The Opening makes a hit critical; a Mark is spent on a hit.
    SH.noteAttack(attacker, target);
    // A homing rocket or a Sticky Bomb is a blast on its way: the blast takes the Mark and the Overwrite when it goes off,
    // and The Opening stays ready, as with any rocket.
    const blastLater = Boolean(pf.lockOn || pf.stickTo);
    // (A hidden character's old spot isn't a hit: it stays ready; Jason, 2026-12-23.)
    const oldSpot = outcome?.winner === "attacker" && UN.isUnseen(target) && target !== attacker;
    if (!blastLater && !oldSpot && SH.openingCritical(attacker, outcome)) this.log(`${attacker.character.name}: The Opening! A critical hit.`, { kind: "action", unitId: attacker.id });
    // Called Shot: only a critical hits.
    if (pf.called && outcome?.winner === "attacker" && !outcome.critical && !(oldSpot && attacker.openingArmed)) { outcome.winner = "defender"; outcome.calledMiss = true; }
    // Unseen Movement: a hit on a hidden character's old spot deals no damage and shows where they really are.
    if (oldSpot && outcome.winner === "attacker") return UN.hitOldSpot(this, attacker, target);
    // A Called Shot uses no multipliers, so it leaves both ready (Jason, 2026-12-23: "They stay ready").
    const spends = outcome?.winner === "attacker" && !pf.called && !blastLater;
    p.markMult = spends ? SH.takeMark(target, attacker, this) : 1;
    if (spends) p.overwriteAmp = FT.takeOverwrite(attacker); // Overwrite (Ghost Eyes): spent by a hit
    if (p.markMult > 1) this.log(`${target.character.name} was Marked: this hit deals ×${p.markMult}.`, { kind: "action", unitId: attacker.id });
    // Luck Snowball: a critical hit (attacker) or a Dodge's critical (defender).
    this.snowball(attacker, outcome?.critical); this.snowball(target, outcome?.criticalFailure);
    if (pf.lockOn) return this.homingOutcome(attacker, target, p, pf, outcome, vs);
    if (pf.stickTo) return this.stickyOutcome(attacker, target, p, pf, outcome, vs);
    const A = attacker.character;
    const T = target.character;
    const phase = p.targetPhase;
    const verb = pf.rocket ? "Rocket" : pf.mech ? pf.name : pf.kind === "gun" ? "Shot" : pf.kind === "melee" ? "Slash" : "Punch";
    {
      if (outcome.winner === "defender") {
        this.emit({ type: "missed", attackerId: A.id, targetId: T.id, kind: pf.kind });
        BM.bmMissed(this, attacker, target, pf); // Black Market weapons: Flow resets
        if (this.bladeDeflect(p)) { target.deflect = 0; this.log(`${T.name}'s blade turns the bullet aside. Blade Deflect drops to +0.`, { kind: "action", unitId: target.id }); }
        const cfw = pf.kind === "gun" ? WEAPONS[pf.weapon] : null;
        if (outcome.criticalFailure && cfw?.critFailFire) this.setOnFire(attacker, cfw.critFailFire, attacker.id);
        // Pyroclastic Katana / Ricochet Special: a critical fail hits you for the full damage.
        const cmw = pf.kind === "melee" || pf.kind === "gun" ? WEAPONS[pf.weapon] : null;
        if (outcome.criticalFailure && cmw?.critFailSelf) {
          const raw = pf.damageDice.reduce((sum, s) => sum + 1 + Math.floor(this.rng() * s), 0);
          const self = computeDamage({ raw, core: this.rollPenalty(A, p.attack), strRating: attributeRating(A, pf.damageAttr), attr: pf.damageAttr, critical: false, targetPhase: null });
          this.log(pf.kind === "gun" ? `Critical fail: the ${cmw.name}'s bullet comes back and hits ${A.name}!` : `Critical fail: ${A.name} cuts themself with the ${cmw.name}!`, { kind: "crit", unitId: A.id });
          this.dealDamage(attacker, attacker, self, { results: [raw], raw, pf, critical: false, targetPhase: null, label: "own blade" });
        }
        // Fragile (Featherweight Magnum): a critical fail breaks it until it's repaired.
        if (outcome.criticalFailure && cfw?.fragile) {
          const fg = this.gun(attacker, attacker.action?.gunUid);
          if (fg) { fg.item.broken = true; this.log(`${A.name}'s ${cfw.name} BREAKS! It needs a repair.`, { kind: "warn", unitId: A.id }); this.emit({ type: "jam", unitId: A.id, uid: fg.uid, broken: true }); }
        }
        this.log(outcome.criticalFailure ? `${A.name} → ${verb} CRITICAL FAIL` : outcome.calledMiss ? `${A.name}'s Called Shot misses: it needed a critical.` : `${T.name} dodges.`, {
          kind: "miss", unitId: A.id, detail: [vs + (outcome.criticalFailure ? ` · DEF ≥ 2×ATK` : "")],
        });
        // Counterattack (Ability, a buff to Guard Up): offered first.
        if (this.counterOffered(attacker, target, pf, outcome)) {
          p.step = "counter";
          this.emit({ type: "pending", pending: p });
          return true;
        }
        // Sidestep (Ability): the dodger may hop 1 hex at once.
        if (this.sidestepHexes(target).length) {
          p.step = "sidestep";
          this.emit({ type: "pending", pending: p });
          return true;
        }
        this.afterAttack(attacker);
        return true;
      }
      // The attacker confirms the damage roll (Roll for Me) before the dice roll
      // (after the GM's Showstopper call, if it wasn't made in the Dodge window).
      p.step = this.afterHitStep(p);
      this.log(pf.called ? `${A.name} → Called Shot HITS: ${CS.slotName(pf.called)}` : outcome.critical ? `${A.name} → ${verb} CRITICAL HIT` : `${A.name} → ${verb} HITS`, {
        kind: outcome.critical ? "crit" : "hit", unitId: A.id, detail: [vs + (outcome.critical ? ` · ATK ≥ 2×DEF` : "")],
      });
      // Poise Under Pressure: after a failed Dodge the target may spend a
      // Poise point to cancel the damage multiplier of their stopwatch phase.
      if (this.poiseLeft(target) > 0 && (CONFIG.damageMultiplierByPhase[phase] ?? 1) > 1) p.step = "poise-dodge";
      this.emit({ type: "pending", pending: p });
      return true;
    }
  }

  // The damage dice are in: deal the hit(s).
  landDamage(attacker, target, p, pf, results) {
    const A = attacker.character;
    // Bullwhip: +10 damage for every 6 rolled; double at exactly 3 hexes.
    if (pf.sixBonus) {
      const sixes = p.typedTotal?.step === "damage-roll" ? p.typedTotal.sixes || 0 : results.filter((v) => v === 6).length;
      if (sixes) { results = [...results, ...Array(sixes).fill(pf.sixBonus)]; this.log(`Crack! ${sixes} six${sixes === 1 ? "" : "es"}: +${sixes * pf.sixBonus} damage.`, { kind: "action", unitId: A.id }); }
    }
    if (pf.exactReach && hexDistance(this.hexOf(attacker), this.hexOf(target)) === pf.exactReach.hexes) p.exactShare = pf.exactReach.multiplier;
    // Twin Daggers: Backstab ×2 against someone facing away from you.
    if (pf.backstab && target.facing != null && turnBetween(target.facing, headingDegrees(target.pos, attacker.pos)) > 90) {
      p.backstabShare = pf.backstab;
      this.log(`Backstab! ${target.character.name} is facing away: ×${pf.backstab}.`, { kind: "crit", unitId: A.id });
    }
    if (attacker.action?.auto && WEAPONS[attacker.action.weapon]?.walking) attacker.action.walkBonus = (attacker.action.walkBonus || 0) + 1;
    const raw = damageSum(results);
    const damage = this.attackDamage(A, p, raw);
    // Combat Rifle 3-Round Burst: how far the target missed their Dodge
    // decides how many times the damage lands (6+: 3, 2-5: 2, 0-1: 1).
    let hits = 1;
    // Chainsaw: the damage lands 1-3 times by how badly the Dodge missed.
    if (pf.grind) {
      const margin = p.attack.check.total - (p.defense?.check?.total ?? 0);
      hits = pf.grind.find(([at]) => margin >= at)?.[1] || 1;
      this.log(`Grinding: missed the Dodge by ${margin} → ${hits} hit${hits === 1 ? "" : "s"}.`, { kind: "action", unitId: A.id });
    }
    if (pf.burst && !pf.mech) {
      const margin = p.attack.check.total - (p.defense?.check?.total ?? 0);
      const w = WEAPONS[pf.weapon];
      hits = (w?.burst?.hitsByMargin || [[0, 1]]).find(([at]) => margin >= at)?.[1] || 1;
      this.log(`3-Round Burst: missed the Dodge by ${margin} → ${hits} hit${hits === 1 ? "" : "s"} land${hits === 1 ? "s" : ""}.`, { kind: "action", unitId: A.id });
    }
    const opts = { results, raw, pf, critical: p.outcome.critical, targetPhase: p.phaseIgnored ? null : p.targetPhase };
    let reachedHp = false, nullified = false, shielded = null; // shielded: a Riot Shield stopped all of it
    let dealt = null; // what one hit on the target came to in the end (Double or Nothing, Critical Mass, Vector)
    // Detain (Jason): a hit lands on both, 25% to the holder, 75% to the held.
    const pair = this.detainPair(target) && !this.detainPair(target).includes(attacker) ? this.detainPair(target) : null;
    const land = (part, sub, label, first, whole) => {
      const list = pair ? [[pair[1], DETAIN_RULES.heldShare, "held"], [pair[0], DETAIN_RULES.holderShare, "holder"]] : [[target, null, ""]];
      for (const [u, share, who] of list) {
        if (u.defeated) continue;
        const dmg = share == null ? (whole ? damage : this.attackDamage(A, p, sub)) : this.attackDamage(A, { ...p, pairShare: share, targetPhase: this.effectivePhase(u) }, sub);
        const r = this.dealDamage(attacker, u, dmg, { ...opts, results: part, raw: sub, label: [who, label].filter(Boolean).join(" · ") });
        if (u !== target) continue;
        reachedHp = reachedHp || r.reachedHp;
        nullified = nullified || Boolean(r.nullified);
        shielded = shielded !== false && Boolean(r.shielded);
        if (whole && r.dealt != null) dealt ??= r.dealt;
        if (first) p.damage = { results, damage: whole ? dmg : damage, applied: r.applied, armor: r.armor };
      }
    };
    const standing = () => (pair || [target]).some((u) => !u.defeated);
    if (pf.splitHits > 1) {
      // Both Barrels: the dice split into equal hits, each meeting the armor on its own.
      const each = Math.max(1, Math.floor(results.length / pf.splitHits));
      for (let i = 0; i < pf.splitHits && standing(); i += 1) {
        const part = results.slice(i * each, (i + 1) * each);
        const sub = damageSum(part);
        land(part, sub, `barrel ${i + 1}/${pf.splitHits}`, i === 0, false);
      }
    } else if (pf.separateHits) {
      // Minigun: every die is its own hit (each meets the armor on its own).
      results.forEach((value, i) => {
        if (standing()) land([value], value, `round ${i + 1}/${results.length}`, i === 0, false);
      });
    } else {
      for (let i = 0; i < hits && standing(); i += 1) land(results, raw, hits > 1 ? `hit ${i + 1}/${hits}` : "", i === 0, true);
    }
    const touched = !target.defeated && !nullified; // still up, and the attack touched them: a push lands
    const landed = touched && !shielded; // what else it carries (fire, Knockdown, Stagger...) lands too
    const force = dealt ?? damage.applied;
    if (!nullified) PLF.pressOn(this, attacker, [target.id]); // Neptune
    if (landed) PLF.tipOver(this, attacker, target, p.outcome.critical); // Uranus
    // Flamethrower: any critical hit against the wielder hits the tank.
    if (p.outcome.critical && landed) {
      const tank = this.guns(target).find((x) => x.weapon.tankBurst);
      if (tank) { this.log(`The hit punctures ${target.character.name}'s fuel tank!`, { kind: "crit", unitId: target.id }); this.setOnFire(target, tank.weapon.tankBurst, attacker.id); }
    }
    // Thunder Maul: a Shockwave, half the damage (same roll) to everyone else
    // within 1 hex of the target, pushing them 1 hex away. After a critical, half of the critical's damage; past the
    // armor it interrupts (Jason, 2026-12-23).
    if (pf.shockwave) {
      const around = this.state.units.filter((u) => u !== attacker && u !== target && !u.defeated && u.pos && hexDistance(this.hexOf(u), this.hexOf(target)) <= 1);
      for (const u of around) {
        const half = computeDamage({ raw: damageSum(results), core: this.rollPenalty(A, p.attack), strRating: attributeRating(A, pf.damageAttr), attrMult: npcMultFor(A, pf), attr: pf.damageAttr, critical: p.outcome.critical, critExtra: pf.critExtra || 1, targetPhase: this.effectivePhase(u), phaseMult: this.phaseDamage(attacker, u, this.effectivePhase(u)), share: pf.shockwave, shareName: "Shockwave", ...FT.withOverwrite(this.armAmpFor(A, pf), p.overwriteAmp), ...this.splashMults(attacker, u), joker: ownsAbility(A, "joker") });
        const r = this.dealDamage(attacker, u, half, { ...opts, label: "shockwave" });
        if (!u.defeated && !r.nullified) this.pushBack(u, target.pos, 1, attacker);
        if (!r.nullified && !r.shielded) PLF.tipOver(this, attacker, u, p.outcome.critical);
        if (!u.defeated && r.reachedHp && ["preparation", "execution"].includes(u.phase) && !u.awaitingResolution && !u.finishedExecution) this.interrupt(u);
      }
    }
    // Tranquilizer: a dart through the armor sedates; a second puts them to sleep.
    if (pf.sedate && reachedHp && landed && !this.inMech(target)) {
      if ((target.sedatedUntil || 0) > this.state.time) {
        this.log(`${target.character.name} falls asleep!`, { kind: "crit", unitId: target.id });
        target.asleep = true;
        target.sleepUntil = this.state.time + SLEEP_RULES.seconds;
        this.defeat(target, attacker.id);
      } else {
        target.sedatedUntil = this.state.time + pf.sedate.seconds;
        this.log(`${target.character.name} is sedated: their Decision meter fills at half speed for ${pf.sedate.seconds}s.`, { kind: "warn", unitId: target.id });
      }
    }
    // Marker Spotter: tagged for the shooter's allies.
    if (pf.tag && landed) {
      target.taggedUntil = this.state.time + pf.tag.seconds;
      target.taggedTeam = fightSide(A);
      target.taggedBy = attacker.id;
      this.log(`${target.character.name} is TAGGED: ${A.name}'s allies get +${pf.tag.toHit} To-Hit against them for ${pf.tag.seconds}s.`, { kind: "action", unitId: target.id });
    }
    // Pyroclastic Katana: −2 To-Hit for the rest of the fight (once).
    if (pf.curse && landed && !target.cursed) { target.cursed = pf.curse; this.log(`${target.character.name} is scorched: ${pf.curse} To-Hit for the rest of the fight.`, { kind: "warn", unitId: target.id }); }
    // On Fire: the hit's total damage (before armor) ÷ 10, at least 1.
    if (pf.fire && landed && !target.defeated) this.setOnFire(target, Math.max(1, Math.floor(force / FIRE_RULES.perDamage)), attacker.id, pf.whitePhos);
    // Knockback (.600 Nitro Express): pushed away; a critical knocks them prone.
    if (pf.knockback && touched) this.pushBack(target, attacker.pos, pf.knockback, attacker);
    if (pf.critProne && p.outcome.critical && landed && !target.defeated && !target.prone) this.knockProne(target);
    if (!nullified) BM.bmAfterHit(this, attacker, target, p, pf, { ...damage, applied: force }, Boolean(shielded)); // Black Market weapons: Tag, laser fire, Shockwave, Nanites, Flow, Erase
    // Only damage that reaches HP interrupts (Jason, 2026-11-28): a hit
    // the armor fully absorbs doesn't stop the target's action.
    const offer = [];
    // Knockdown (Beanbag Riot Gun): every hit knocks them prone (1 Poise to stay up).
    if (pf.knockdown && landed && !target.defeated && !target.prone && !this.inMech(target)) offer.push("knockdown");
    if (!target.defeated && reachedHp && ["preparation", "execution"].includes(target.phase) && !target.awaitingResolution && !target.finishedExecution) offer.push("interrupt");
    // Stagger: a critical Melee hit (Punch or blade) stops the target's stopwatch. Every NPC has this (Jason, 2026-12-24).
    // Electric damage always Staggers a Mech (Jason).
    // Electro-Staff: a hit Stuns (1 s, 3 s on a critical).
    if (pf.stun && landed && !target.defeated) p.stunSeconds = p.outcome.critical ? pf.stun.critical : pf.stun.seconds;
    const staggers = (p.outcome.critical && (pf.kind === "punch" || pf.kind === "melee") && (A.team === "npc" || ownsAbility(A, "stagger"))) || (pf.electric && this.inMech(target)) || Boolean(pf.stun);
    // NPCs with a Rating of 7 or higher: critical Firearms hits too (Jason, 2026-12-24). "Automatic weapons that cause stagger
    // don't stack with their own hits (2 seconds max)": one attack Staggers each target once*, however many bursts are
    // criticals. (Not the Sonic Shotgun: its hits always Stagger already, bmAfterHit.)
    let gunStagger = false;
    if (!staggers && landed && !target.defeated && p.outcome.critical && pf.kind === "gun" && pf.skill === "Firearms" && !pf.bm?.sonic && A.team === "npc" && A.baseRating >= NPC_GUN_STAGGER) {
      const done = attacker.action ? (attacker.action.staggered ||= []) : [];
      gunStagger = !done.includes(target.id);
      done.push(target.id);
    }
    if (landed && !target.defeated && (staggers || gunStagger)) offer.push("stagger");
    // Poise Under Pressure: the target may spend Poise to ignore them.
    if (offer.length && this.poiseLeft(target) > 0) {
      p.step = "poise-hit";
      p.poiseOffer = offer;
      this.emit({ type: "pending", pending: p });
      return true;
    }
    this.landHitEffects(attacker, target, offer);
    this.afterAttack(attacker);
    return true;
  }

  // Showstopper (Ability): the GM's ×1.0–×1.5 for a well-narrated attack.
  // Set from the GM's Dodge window when there is one; otherwise the GM gets
  // a "showstopper" step of its own before the damage.
  // Not in practice: there's no GM to judge it (Jason, 2026-12-22).
  hasShowstopper(p = this.state.pending) {
    if (ownsBall(this.unit(p?.attackerId)?.character, BALL_4)) return false; // the 4 Ball: nobody judges it (attackDamage)
    return !this.state.practice && !(p && this.profileOf(p)?.called) && ownsAbility(this.unit(p?.attackerId)?.character, "showstopper");
  }
  afterHitStep(p) {
    return this.hasShowstopper(p) && p.showstopper == null ? "showstopper" : "damage-confirm";
  }
  setShowstopper(value) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || !this.hasShowstopper(p)) return { ok: false, error: "No Showstopper here." };
    p.showstopper = clampShowstopper(value);
    if (p.step === "showstopper") p.step = "damage-confirm";
    const A = this.unit(p.attackerId).character;
    this.log(`GM: Showstopper ×${fmt(p.showstopper, 1)} for ${A.name}'s attack.`, { kind: "action", unitId: A.id });
    this.emit({ type: "pending", pending: p });
    return { ok: true };
  }

  // Sidestep (Ability): the hexes a dodger may hop to: next to them, on the
  // map, no wall or closed door in between (Jason: it mustn't let anyone
  // walk through walls), within 1 level of height. None while they're
  // walking (it would fight their Move) or down.
  sidestepHexes(unit) {
    if (!unit?.pos || unit.defeated || !ownsAbility(unit.character, "sidestep") || this.inMech(unit) || unit.detaining || unit.detainedBy) return []; // (in a hold, both stay put)
    if (unit.action?.id === "move" && ["preparation", "execution"].includes(unit.phase)) return [];
    const here = this.hexOf(unit);
    return neighbors(this.board, here).filter((h) => {
      const to = hexCenter(this.board, h);
      return !UN.asSeen(this, unit.id, () => this.hexBlockedFor(unit, h)) && levelGapOk(this.board, here, h) && punchClear(this.board, unit.pos, to, this.state.openedDoors || {});
    });
  }

  // The dodger answers the Sidestep prompt: a hex from sidestepHexes, or null to stay.
  answerSidestep(hex = null) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || p.step !== "sidestep") return { ok: false, error: "No Sidestep to take." };
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    if (hex) {
      const ok = this.sidestepHexes(target).find((h) => sameHex(h, hex));
      if (!ok) return { ok: false, error: "You can't Sidestep there." };
      const from = this.hexOf(target);
      target.pos = hexCenter(this.board, ok);
      this.layoutHex(from);
      this.layoutHex(ok);
      this.stepOff(target); // (someone hidden was there)
      this.log(`${target.character.name} sidesteps.`, { kind: "move", unitId: target.id });
      this.emit({ type: "sidestep", unitId: target.id, to: { ...target.pos } });
    }
    this.afterAttack(attacker);
    return { ok: true };
  }

  // ---- Carry Body and Loot (Jason, 2026-12-01) ----
  // Pickpocket (mini Ability): Loot takes 1 s.
  lootSeconds(unit) {
    return ownsAbility(unit?.character, "pickpocket") ? MINI_RULES.pickpocketSeconds : LOOT_RULES.seconds;
  }
  // Asleep (Tranquilizer): allies on your hex you can shake awake.
  wakeTargets(unit) {
    if (!unit?.pos || unit.defeated) return [];
    const here = this.hexOf(unit);
    return this.state.units.filter((u) => u !== unit && this.sleeping(u) && u.pos && !this.isEnemy(unit, u) && sameHex(here, this.hexOf(u)));
  }
  sleeping(u) { return Boolean(u.asleep && u.defeated && !u.left && !u.character.deceased && u.character.hp.core > 0); }
  finishWake(unit) {
    const target = this.unit(unit.action?.targetId);
    if (target && this.wakeTargets(unit).includes(target)) this.wakeUp(target, unit);
    else this.log(`${unit.character.name} can't wake ${target?.character.name || "them"} any more.`, { kind: "warn", unitId: unit.id });
  }
  wakeUp(target, by = null) {
    this.log(by ? `${by.character.name} shakes ${target.character.name} awake.` : `${target.character.name} wakes up.`, { kind: "action", unitId: target.id });
    this.revive(target);
  }
  nextWakeDelay() {
    return this.state.units.reduce((best, u) => (this.sleeping(u) && u.sleepUntil != null ? Math.min(best, Math.max(0, u.sleepUntil - this.state.time)) : best), Infinity);
  }
  tickSleep() {
    for (const u of this.state.units) if (this.sleeping(u) && u.sleepUntil != null && u.sleepUntil <= this.state.time + EPS) this.wakeUp(u);
  }
  pickUpBody(unit, bodyId) {
    const body = this.unit(bodyId);
    if (!body?.defeated || !body.pos || body.carriedBy || !sameHex(this.hexOf(unit), this.hexOf(body)) || unit.defeated || unit.prone || unit.detainedBy || unit.detaining) {
      this.log(`${unit.character.name} can't pick them up any more.`, { kind: "warn", unitId: unit.id });
      return;
    }
    unit.carrying = body.id;
    body.carriedBy = unit.id;
    this.syncCarried();
    this.layoutHex(this.hexOf(unit));
    this.log(`${unit.character.name} picks up ${body.character.name}: Move at half speed, or Put Down.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "carry", unitId: unit.id, bodyId: body.id, carrying: true });
  }
  putDownBody(unit) {
    if (!unit.carrying) return;
    this.dropBody(unit, `${unit.character.name} puts ${this.unit(unit.carrying)?.character.name} down`);
  }
  dropBody(unit, why) {
    const body = this.unit(unit.carrying);
    unit.carrying = null;
    if (!body) return;
    body.carriedBy = null;
    if (unit.pos) body.pos = { ...unit.pos };
    if (body.pos) { this.layoutHex(this.hexOf(body)); this.stepOff(body); } // (dropped while crossing a Mech's hex: it lands beside it)
    this.log(`${why}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "carry", unitId: unit.id, bodyId: body.id, carrying: false });
  }
  // What can be looted from someone who is down (Jason): weapons in their
  // hands and on their shoulders, and weapons carried outside a holster (a
  // Katana's sheath, a bag). Not hip holsters, armor, Karma or other items.
  lootable(body) {
    // Hidden Holsters (Cyborg Ninja): nothing holstered can be found.
    return this.guns(body).filter((g) => !g.launcher && (g.drawn || (!hasHiddenHolsters(body.character) && LOOT_RULES.slots.includes(g.holster))));
  }
  lootBody(unit, bodyId) {
    const body = this.unit(bodyId);
    if (body?.pos && !body.defeated) { this.log(`${unit.character.name} can't loot ${body.character.name}: they're back up.`, { kind: "warn", unitId: unit.id }); return; }
    if (!body?.pos || !sameHex(this.hexOf(unit), this.hexOf(body))) { this.log(`${unit.character.name} can't reach them any more.`, { kind: "warn", unitId: unit.id }); return; }
    const taken = [];
    for (const g of this.lootable(body)) {
      const item = (body.character.items || []).find((i) => i.uid === g.uid);
      if (!item || taken.includes(item)) continue;
      noteGear(this, moveEntry(body, unit, item));
      body.hands = (body.hands || []).filter((u) => u !== item.uid);
      for (const s of Object.keys(body.character.worn || {})) if (body.character.worn[s] === item.uid) delete body.character.worn[s];
      if (body.deployedUid === item.uid) body.deployedUid = null;
      body.character.items = body.character.items.filter((i) => i !== item);
      // "It will simply put those items into their inventory" (not equipped).
      (unit.character.items ||= []).push(item);
      taken.push(item);
    }
    this.log(taken.length ? `${unit.character.name} loots ${body.character.name}: ${taken.map((i) => i.name).join(", ")} (into their inventory).` : `${unit.character.name} finds nothing to take.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "loot", unitId: unit.id, bodyId, items: taken.map((i) => i.name) });
  }

  // ---- Disarm and Detain (Jason, 2026-11-29) ----
  // The weapon someone is holding (drawn), if any.
  heldWeapon(unit) {
    return this.guns(unit).find((g) => g.drawn && !g.launcher) || null;
  }
  // [holder, held] when this unit is in a Detain, else null.
  detainPair(unit) {
    if (!unit) return null;
    if (unit.detaining) { const held = this.unit(unit.detaining); return held ? [unit, held] : null; }
    if (unit.detainedBy) { const holder = this.unit(unit.detainedBy); return holder ? [holder, unit] : null; }
    return null;
  }
  // Facing (Jason): the holder faces the one they hold; the held one faces out.
  facePair(unit) {
    const pair = this.detainPair(unit);
    if (!pair) return;
    const [holder, held] = pair;
    if (!holder.pos || !held.pos) return;
    const d = Math.hypot(held.pos.x - holder.pos.x, held.pos.y - holder.pos.y) > 1e-6 ? headingDegrees(holder.pos, held.pos) : 0;
    holder.facing = d;
    held.facing = d;
  }
  // Disarm: DEX + Disarm vs REA + Dodge + the higher of Composure or Break Free, +2.
  disarmProfile(attacker, target) {
    const g = this.heldWeapon(target);
    const T = target.character;
    const ease = (g?.weapon.disarmEase || 0) - (g?.weapon.disarmResist || 0);
    const grip = Math.max(skillLevel(T, "Composure"), skillLevel(T, "Break Free")) + DISARM_RULES.defenseBonus;
    return {
      kind: "disarm", wrestle: true, name: "Disarm", toHitAttr: "DEX", skill: "Disarm", skillShort: "DSM", extraAttr: null, extraDice: [],
      modifier: ease, mods: ease ? { GRIP: ease } : {}, high: 0, noDamage: true, gunUid: g?.uid || null, weaponName: g?.weapon.name || "weapon",
      defense: { attribute: "REA", skill: "Dodge", short: "DDG", bonus: grip },
      damageDice: [], damageAttr: "DEX",
    };
  }
  // Detain: 1) DEX + Brawn vs DEX + Dodge, then 2) STR + Brawn vs STR + Break Free.
  detainProfile(stage) {
    return {
      kind: "detain", wrestle: true, stage, name: stage === 1 ? "Detain" : "Detain (hold)", toHitAttr: stage === 1 ? "DEX" : "STR", skill: "Brawn", skillShort: "BRN", extraAttr: null, extraDice: [],
      modifier: 0, mods: {}, high: 0, noDamage: true,
      defense: stage === 1 ? { attribute: "DEX", skill: "Dodge", short: "DDG" } : { attribute: "STR", skill: "Break Free", short: "BRK" },
      damageDice: [], damageAttr: "STR",
    };
  }
  // Break Free: the held one's STR + Break Free vs the holder's STR + Brawn.
  breakFreeProfile() {
    return {
      kind: "break-free", wrestle: true, name: "Break Free", toHitAttr: "STR", skill: "Break Free", skillShort: "BRK", extraAttr: null, extraDice: [],
      modifier: 0, mods: {}, high: 0, noDamage: true,
      defense: { attribute: "STR", skill: "Brawn", short: "BRN" },
      damageDice: [], damageAttr: "STR",
    };
  }
  disarmOutcome(attacker, target, outcome, vs) {
    this.snowball(attacker, outcome?.critical); this.snowball(target, outcome?.criticalFailure);
    if (outcome?.winner === "attacker" && UN.isUnseen(target) && target !== attacker) return UN.hitOldSpot(this, attacker, target); // Unseen Movement
    const p = this.state.pending;
    const A = attacker.character;
    const T = target.character;
    // Only a critical (double their total) takes the weapon (Jason).
    if (outcome.winner === "attacker" && outcome.critical) {
      this.log(`${A.name} → Disarm CRITICAL! ${A.name} takes ${T.name}'s ${p.profile.weaponName}.`, { kind: "crit", unitId: A.id, detail: [vs + " · ATK ≥ 2×DEF"] });
      this.takeWeapon(attacker, target, p.profile.gunUid);
    } else {
      this.emit({ type: "missed", attackerId: A.id, targetId: T.id, kind: "tackle" });
      this.log(outcome.winner === "attacker" ? `${T.name} keeps hold of the ${p.profile.weaponName} (Disarm needs a critical: double their total).` : `${T.name} keeps hold of the ${p.profile.weaponName}.`, { kind: "miss", unitId: A.id, detail: [vs] });
    }
    this.afterAttack(attacker);
    return true;
  }
  // The weapon goes from their hands into yours (or onto your belt if your hands are full).
  takeWeapon(attacker, target, uid) {
    const item = (target.character.items || []).find((i) => i.uid === uid);
    if (!item) return;
    noteGear(this, moveEntry(target, attacker, item));
    target.hands = (target.hands || []).filter((u) => u !== uid);
    for (const s of Object.keys(target.character.worn || {})) if (target.character.worn[s] === uid) delete target.character.worn[s];
    if (target.deployedUid === uid) target.deployedUid = null;
    if (target.tripodUid === uid) target.tripodUid = null;
    target.character.items = target.character.items.filter((i) => i !== item);
    (attacker.character.items ||= []).push(item);
    autoHolster(attacker.character);
    const g = this.gun(attacker, uid);
    const inHand = Boolean(g) && this.freeHands(attacker) >= (g.weapon.hands || 1);
    if (inHand) this.drawGun(attacker, uid);
    this.log(`${attacker.character.name} ${inHand ? "now holds" : g ? "stows" : "pockets"} the ${item.name}.`, { kind: "action", unitId: attacker.id });
    this.emit({ type: "disarmed", attackerId: attacker.id, targetId: target.id, uid });
  }
  detainOutcome(attacker, target, outcome, vs) {
    this.snowball(attacker, outcome?.critical); this.snowball(target, outcome?.criticalFailure);
    if (outcome?.winner === "attacker" && UN.isUnseen(target) && target !== attacker) return UN.hitOldSpot(this, attacker, target); // Unseen Movement
    const p = this.state.pending;
    const A = attacker.character;
    const T = target.character;
    if (outcome.winner === "defender") {
      this.emit({ type: "missed", attackerId: A.id, targetId: T.id, kind: "tackle" });
      this.log(p.profile.stage === 1 ? `${T.name} slips the grab.` : `${T.name} shrugs off the hold.`, { kind: "miss", unitId: A.id, detail: [vs] });
      this.afterAttack(attacker);
      return true;
    }
    if (p.profile.stage === 1) {
      // Got a grip: now the strength contest.
      this.log(`${A.name} grabs ${T.name}! Now STR + Brawn vs STR + Break Free.`, { kind: "hit", unitId: A.id, detail: [vs] });
      p.profile = this.detainProfile(2);
      p.step = "attack-exertion";
      p.attack = { exertion: 0 };
      p.defense = { exertion: 0 };
      p.outcome = null;
      delete p.diceRun;
      delete p.typedTotal;
      this.emit({ type: "pending", pending: p });
      return true;
    }
    if (!attacker.pos || !target.pos || !sameHex(this.hexOf(attacker), this.hexOf(target))) { // teleported away while the dice rolled
      this.log(`${T.name} is gone before ${A.name} can hold on.`, { kind: "miss", unitId: A.id });
      this.afterAttack(attacker);
      return true;
    }
    this.log(`${A.name} has ${T.name} in a Detain!`, { kind: "crit", unitId: A.id, detail: [vs] });
    this.startDetain(attacker, target);
    this.afterAttack(attacker);
    return true;
  }
  startDetain(holder, held) {
    if (held.carrying) this.dropBody(held, `${held.character.name} is grabbed`);
    if (holder.carrying) this.dropBody(holder, `${holder.character.name} needs both hands`);
    holder.detaining = held.id;
    held.detainedBy = holder.id;
    // Only a Detain that lands interrupts (Jason).
    if (["preparation", "execution"].includes(held.phase) && !held.awaitingResolution && !held.finishedExecution) {
      this.state.queue = this.state.queue.filter((id) => id !== held.id);
      this.interrupt(held);
    }
    this.layoutHex(this.hexOf(held));
    this.log(`${held.character.name} is held: they can only try to Break Free. Anyone else's attacks hit both of them (no Dodge; 25% ${holder.character.name}, 75% ${held.character.name}).`, { kind: "warn", unitId: held.id });
    this.emit({ type: "detained", holderId: holder.id, heldId: held.id });
  }
  // The hold ends (let go, broken, someone down or knocked loose).
  endDetain(unit, why) {
    const pair = this.detainPair(unit);
    if (!pair) return;
    const [holder, held] = pair;
    holder.detaining = null;
    held.detainedBy = null;
    this.log(`${why}: the Detain ends.`, { kind: "action", unitId: held.id });
    this.emit({ type: "detain-end", holderId: holder.id, heldId: held.id });
    if (holder.pos) this.layoutHex(this.hexOf(holder));
    for (const u of [holder, held]) if (!u.defeated) this.faceNearestEnemy(u);
  }
  // Release (Jason: "The holder can let go at any time").
  releaseDetain(unitId) {
    const unit = this.unit(unitId);
    if (!unit?.detaining) return { ok: false, error: "You aren't holding anyone." };
    this.endDetain(unit, `${unit.character.name} lets go`);
    return { ok: true };
  }
  breakFreeOutcome(attacker, target, outcome, vs) {
    this.snowball(attacker, outcome?.critical); this.snowball(target, outcome?.criticalFailure);
    const A = attacker.character;
    if (outcome.winner === "attacker") {
      this.log(`${A.name} breaks free!`, { kind: "hit", unitId: A.id, detail: [vs] });
      this.endDetain(attacker, `${A.name} breaks free`);
    } else this.log(`${target.character.name} keeps ${A.name} held.`, { kind: "miss", unitId: A.id, detail: [vs] });
    this.afterAttack(attacker);
    return true;
  }

  // Interrupt and/or Stagger after a hit, in that order.
  tackleOutcome(attacker, target, outcome, vs) {
    this.snowball(attacker, outcome?.critical); this.snowball(target, outcome?.criticalFailure);
    if (outcome?.winner === "attacker" && UN.isUnseen(target) && target !== attacker) return UN.hitOldSpot(this, attacker, target); // Unseen Movement
    const p = this.state.pending;
    const A = attacker.character;
    const T = target.character;
    if (outcome.winner === "defender") {
      this.emit({ type: "missed", attackerId: A.id, targetId: T.id, kind: "tackle" });
      this.log(outcome.criticalFailure ? `${A.name} → Tackle CRITICAL FAIL` : `${T.name} stays on their feet.`, { kind: "miss", unitId: A.id, detail: [vs + (outcome.criticalFailure ? " · DEF ≥ 2×ATK" : "")] });
      if (outcome.criticalFailure) this.knockProne(attacker);
      this.afterAttack(attacker);
      return true;
    }
    this.log(outcome.critical ? `${A.name} → Tackle CRITICAL! Only ${T.name} goes down.` : `${A.name} → Tackle lands! Both go down.`, { kind: outcome.critical ? "crit" : "hit", unitId: A.id, detail: [vs + (outcome.critical ? " · ATK ≥ 2×DEF" : "")] });
    if (this.poiseLeft(target) >= TACKLE_RULES.poiseCost) {
      p.step = "poise-tackle";
      this.emit({ type: "pending", pending: p });
      return true;
    }
    this.landTackle(attacker, target, outcome.critical);
    return true;
  }

  // The Tackle lands: the target is interrupted and prone; on a normal success
  // the tackler goes down (and is interrupted) too.
  landTackle(attacker, target, critical) {
    this.emit({ type: "tackled", attackerId: attacker.id, targetId: target.id, critical });
    if (target.detaining || target.detainedBy) this.endDetain(target, `${target.character.name} is knocked to the ground`);
    this.knockProne(target, { interrupt: true });
    if (critical) { this.afterAttack(attacker); return; }
    attacker.prone = true;
    this.log(`${attacker.character.name} goes down too! Their action is interrupted. Decision → 0%`, { kind: "warn", unitId: attacker.id });
    this.emit({ type: "prone", unitId: attacker.id, prone: true });
    this.afterAttack(attacker, { interrupted: true });
  }

  landHitEffects(attacker, target, effects) {
    if (effects.includes("interrupt")) this.interrupt(target);
    if (effects.includes("stagger")) this.stagger(target, attacker, this.state.pending?.stunSeconds || STAGGER_SECONDS);
    if (effects.includes("knockdown")) this.knockProne(target);
  }

  // "Poise points recovered for all characters at the rate of 1 per 30 in-game seconds" (Jason, 2026-12-24). Each
  // fighter's 30 s run while they have a point missing, and never go past their usual number*. The downed don't recover*.
  recoverPoise(seconds) {
    for (const unit of this.state.units) {
      if (!(unit.poiseUsed > 0) || unit.defeated) { unit.poiseClock = 0; continue; }
      unit.poiseClock = (unit.poiseClock || 0) + seconds;
      while (unit.poiseClock >= POISE_BACK_SECONDS - EPS && unit.poiseUsed > 0) {
        unit.poiseClock -= POISE_BACK_SECONDS;
        unit.poiseUsed -= 1;
        if (poiseMax(unit.character) > 0) this.emit({ type: "poise", unitId: unit.id, left: this.poiseLeft(unit), what: "back" });
      }
    }
  }

  // Poise points this unit has left this fight.
  poiseLeft(unit) {
    return unit ? Math.max(0, poiseMax(unit.character) - (unit.poiseUsed || 0)) : 0;
  }

  // The target answers a Poise prompt.
  //   poise-dodge: { spend: true } cancels the stopwatch-phase multiplier.
  //   poise-hit:   { ignore: ["interrupt", "stagger"] } (1 point each).
  answerPoise({ spend = false, ignore = [] } = {}) {
    const p = this.state.pending;
    if (p?.type !== "resolution" || !["poise-dodge", "poise-hit", "poise-tackle"].includes(p.step)) return { ok: false, error: "Nothing to spend Poise on." };
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    const T = target.character;
    // Tackle: 2 Poise cancels it (Jason).
    if (p.step === "poise-tackle") {
      if (spend && this.poiseLeft(target) >= TACKLE_RULES.poiseCost) {
        target.poiseUsed = (target.poiseUsed || 0) + TACKLE_RULES.poiseCost;
        this.log(`${T.name} spends ${TACKLE_RULES.poiseCost} Poise and keeps their footing: the Tackle is canceled.`, { kind: "action", unitId: target.id });
        this.emit({ type: "poise", unitId: target.id, left: this.poiseLeft(target), what: "tackle" });
        this.afterAttack(attacker);
      } else this.landTackle(attacker, target, p.outcome?.critical);
      return { ok: true };
    }
    if (p.step === "poise-dodge") {
      if (spend && this.poiseLeft(target) > 0) {
        target.poiseUsed = (target.poiseUsed || 0) + 1;
        p.phaseIgnored = true;
        this.log(`${T.name} spends 1 Poise: no ×${CONFIG.damageMultiplierByPhase[p.targetPhase]} for being in ${p.targetPhase}.`, { kind: "action", unitId: target.id });
        this.emit({ type: "poise", unitId: target.id, left: this.poiseLeft(target), what: "phase" });
      }
      p.step = this.afterHitStep(p);
      this.emit({ type: "pending", pending: p });
      return { ok: true };
    }
    const offer = p.poiseOffer || [];
    const ignored = [];
    for (const what of offer) {
      if ((Array.isArray(ignore) ? ignore : []).includes(what) && this.poiseLeft(target) > 0) {
        target.poiseUsed = (target.poiseUsed || 0) + 1;
        ignored.push(what);
      }
    }
    if (ignored.length) {
      this.log(`${T.name} spends ${ignored.length} Poise: ignores the ${ignored.map((w) => (w === "interrupt" ? "interrupt" : w === "knockdown" ? "knockdown" : "Stagger")).join(" and the ")}.`, { kind: "action", unitId: target.id });
      this.emit({ type: "poise", unitId: target.id, left: this.poiseLeft(target), what: ignored.join(",") });
    }
    delete p.poiseOffer;
    this.landHitEffects(attacker, target, offer.filter((w) => !ignored.includes(w)));
    if (this.nextPoiseAsk(p)) return { ok: true }; // a thrown Propane Tank hit someone else too (engine/objectcombat.js)
    this.afterAttack(attacker);
    return { ok: true };
  }

  // One hit of damage on one person: worn armor first (Chest, Arms/Legs,
  // Head), then Stability and Core. A hit marks the armor's own points
  // broken; they stay broken. Logs it, starts the damage show, and downs
  // the target if that was the last mark. Returns { applied, armor, reachedHp }.
  dealDamage(attacker, target, damage, { results, raw, pf, critical, targetPhase, label = "", quiet = false, tick = false, plain = false, again = false }) { // tick: damage over time, not a hit of its own (nanites). plain: nothing changes the number any more. again: the 2 Ball's second time
    const A = attacker.character;
    const T = target.character;
    const threshold = hpThreshold(T);
    // nullified: the hit never happened to them, so nothing it carries (fire, a push, Knockdown...) lands either.
    const nothing = { applied: { stabilityLost: 0, coreLost: 0, hp: T.hp }, armor: { remaining: 0, broke: [] }, reachedHp: false };
    // Critical Mass (Chaos Engineer, Jason 2026-12-08): in their 4 s window they can't take damage.
    if (damage.applied > 0 && CT.inCriticalMass(target)) {
      nothing.nullified = true;
      this.log(`${T.name} is inside Critical Mass: the hit does nothing.`, { kind: "miss", unitId: target.id });
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      return nothing;
    }
    if (!plain) damage = CT.withChaos(this, damage, pf.kind === "object-blast" ? null : attacker); // Vector (the attacker's Vector Score); Double or Nothing (×2) and Critical Mass (Amp ×1.1 to ×3)
    const before = { ...T.hp };
    const armorBefore = armorTrack(wornArmor(T)).map((pt) => ({ ...pt }));
    // Laser Sword: skips every △ Shield (□ Shells still block it).
    // Riot Shield: its △ Shield (Threshold 35) stops hits from in front first.
    const riot = this.riotShield(target, attacker, isBlast(pf));
    if (riot && damage.applied > 0) {
      const w = riot.weapon.riotShield;
      if (damage.applied >= w.threshold) { riot.item.broken = true; this.log(`${T.name}'s Riot Shield breaks, stopping the hit! It needs a repair.`, { kind: "warn", unitId: target.id }); }
      else this.log(`${T.name}'s Riot Shield takes the hit.`, { kind: "action", unitId: target.id });
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      this.turnSix(attacker, target, pf); // (a hit that deals no damage still counts)
      return { ...nothing, shielded: true }; // what the hit carries stops there too, except a push (Jason, 2026-12-23)
    }
    // Nullification (Ghost Eyes; engine/fightabilities.js): armed, it cancels every hit of the next attack.
    const nulled = { ...nothing, nullified: true };
    if (damage.applied > 0 && (target.nullArmed || target.nulling?.by === attacker.id && target.nulling.at === this.state.time)) {
      if (target.nullArmed) { delete target.nullArmed; target.nulling = { by: attacker.id, at: this.state.time }; this.log(`Nullification! ${A.name}'s attack on ${T.name} does nothing.`, { kind: "miss", unitId: target.id }); }
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      return nulled;
    }
    // The rest of a burst that hit an afterimage: those bullets were aimed at it.
    if (target.imageOf != null && target.imageOf === this.attackKey(attacker, pf)) {
      this.log(`${A.name} hits ${T.name}'s afterimage.`, { kind: "miss", unitId: target.id });
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      return nulled;
    }
    // Afterimage (Ghost Eyes, Jason 2026-12-06): the first time they take damage each fight, it was an afterimage:
    // no damage, and they're on a random empty hex next to where they stood (if there is one).
    if (damage.applied > 0 && target.pos && !target.used?.afterimage && ownsAbility(T, "ge:afterimage")) {
      (target.used ||= {}).afterimage = true;
      target.imageOf = this.attackKey(attacker, pf); // the rest of this attack goes through it too (Jason, 2026-12-23)
      const here = this.hexOf(target);
      if (target.action?.id === "move") this.stopMove(target.id);
      if (target.detaining) this.endDetain(target, `${T.name} was never there`); // they step away from the one they hold
      const around = neighbors(this.board, here);
      const free = this.freeNeighbor(target, here, around[Math.floor(this.rng() * around.length)]);
      if (free && !this.inMech(target) && !target.detainedBy && !target.carriedBy) { target.pos = hexCenter(this.board, free); this.layoutHex(free); this.layoutHex(here); }
      this.log(`${A.name} hits ${T.name}... an afterimage! ${T.name} was never there.`, { kind: "miss", unitId: target.id });
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      return nulled;
    }
    // Saturn's ring.
    if (damage.applied > 0 && PLF.ringStops(this, attacker, target, tick)) {
      this.emit({ type: "damage", attackerId: A.id, targetId: T.id, amount: 0, critical, before: { ...T.hp }, after: { ...T.hp }, raw, multipliers: [], kind: pf.kind, armor: null });
      return nulled;
    }
    const shieldsIgnored = pf.ignoresShields ? (pt) => pt.shape !== "shield" : undefined;
    const armor = hitArmor(wornArmor(T), damage.applied, pf.called ? CS.calledCovers(pf.called, shieldsIgnored) : shieldsIgnored, { piercing: Boolean(pf.piercing), shieldHalf: Boolean(pf.shieldHalf) });
    const six = spendSix(T, armor.broke), shown = six ? { ...T.hp } : before; // the 6 Ball took its HP icon with it (the damage show counts that one with the armor)
    const extraBroke = spendExtra(T, armor.broke); // a boss's extra Stability
    const applied = withSix(applyDamage(T.hp, armor.remaining, threshold, coreThreshold(T)), six);
    // Non-lethal (Beanbag Riot Gun): it can't take anyone below 1 Core mark.
    if (pf.nonLethal && applied.hp.core < 1 && before.core >= 1) {
      applied.coreLost -= 1 - applied.hp.core;
      applied.hp = { ...applied.hp, core: 1 };
      applied.defeated = false;
    }
    T.hp = applied.hp;
    if (T.trainingDummy) { refillDummy(T); applied.defeated = false; } // infinite HP: the hit shows, the marks stay
    const armorLine = armorLogLine(armorBefore, armor);
    const mult = [
      pf.damageAttr ? `×${fmt(damage.str, 2)} ${pf.damageAttr}` : "", // (an exploding tank or a thrown chair has no Attribute)
      damage.crit > 1 ? `×${fmt(damage.crit, 2)} CRIT` : "",
      damage.extra > 1 ? `×${fmt(damage.extra, 2)} KATANA` : "",
      damage.power > 1 ? `×${fmt(damage.power, 2)} ${damage.powerName === "Broken Vessel Shot" ? "VESSEL" : "MEGA"}` : "",
      damage.momentum > 1 ? `×${fmt(damage.momentum, 2)} MOMENTUM (${damage.momentumHexes} hex)` : "",
      damage.show > 1 ? `×${fmt(damage.show, 2)} SHOWSTOPPER` : "",
      damage.phase !== 1 ? `×${fmt(damage.phase, 2)} ${String(targetPhase || "").toUpperCase()}` : "",
      damage.blast != null && damage.blast !== 1 ? `×${damage.blast} BLAST` : "",
      damage.share && damage.share !== 1 ? `×${fmt(damage.share, 2)} ${String(damage.shareName || "SHARE").toUpperCase()}` : "",
      damage.electric && damage.electric !== 1 ? `×${damage.electric} ELECTRIC` : "",
      ...(damage.mults || []).map((m) => `×${fmt(m.value, 2)} ${m.label.toUpperCase()}`),
      damage.mark && damage.mark !== 1 ? `×${fmt(damage.mark, 2)} MARK` : "",
      damage.amp && damage.amp !== 1 ? `AMP ×${fmt(damage.amp, 2)}` : "",
      damage.joker ? `×${fmt(damage.jokerAmped, 2)} JOKER` : "",
      damage.halved ? "(burst: multipliers halved)" : "",
    ].filter(Boolean).join(" ");
    this.log(`${A.name} → ${T.name} ${damage.applied.toLocaleString()} dmg${label ? ` (${label})` : ""}`, {
      kind: critical ? "crit" : "hit", unitId: A.id,
      detail: [
        `${pf.kind === "punch" ? "STR" : "DMG"} ${results.join("+")}=${raw}${damage.coreBonus ? ` +${damage.coreBonus} HURT ME MORE = ${damage.raw}` : ""} ${mult} = ${bigOr(damage.exact, fmt(damage.exact, 2))}${damage.core ? ` → ${bigOr(damage.preCore, damage.preCore)} CORE ${coreSigned(damage.core)}` : ""} → ${bigOr(damage.applied, damage.applied)}`,
        ...(armorLine ? [armorLine] : []),
        `vs T${threshold ?? 1}${coreThreshold(T) !== threshold ? `/${coreThreshold(T) ?? 1}✕` : ""}: broke ${applied.stabilityLost + extraBroke} ○ ${applied.coreLost} ✕${applied.excessIgnored ? ", excess ignored" : ""} · ${T.hp.stability + extraLeft(T)}○ ${T.hp.core}✕ left`,
      ],
    });
    this.emit({
      type: quiet ? "drone-damage" : "damage", attackerId: A.id, targetId: T.id, amount: damage.applied, critical, before: shown, after: { ...T.hp }, // quiet: a Drone's automatic shot, no damage show (Drone Shepherd)
      raw: again ? damage.applied : raw, multipliers: again ? [] : damageMultipliers(damage, targetPhase), core: again ? null : damage.core ? { value: damage.core, before: damage.preCore } : null,
      bonus: damage.coreBonus && !again ? { value: damage.coreBonus, name: "Hurt Me More" } : null, // Cyborg Ninja: added before the multipliers
      amp: again ? null : damageAmp(damage), kind: pf.kind, // amp: AMPLIFIED (Black Market weapons)
      // What the armor did (for the damage show).
      armor: armorBefore.length ? { before: armorBefore, broke: armor.broke.map((pt) => ({ slot: pt.slot, index: pt.index, shape: pt.shape, threshold: pt.threshold })), through: armor.through, ...(six ? { six } : {}) } : null,
    });
    if (A.id !== T.id) tallyHit(this.state, A, damage.applied);
    if (applied.defeated) { delete T.sixBall; this.defeat(target, A.id); } else if (!tick) this.turnSix(attacker, target, pf);
    const first = { applied, armor, reachedHp: armor.through > 0, dealt: damage.applied };
    // The 2 Ball (Jason, 2026-12-24): the same final damage once more, as a full hit of its own.
    if (tick || again || target.defeated || !(damage.applied > 0) || !PF.hitsTwice(attacker, target, pf)) return first;
    const more = this.dealDamage(attacker, target, damage, { results, raw, pf, critical, targetPhase, label: [label, "Double Tap"].filter(Boolean).join(" · "), quiet, plain: true, again: true });
    return {
      applied: { ...more.applied, stabilityLost: applied.stabilityLost + more.applied.stabilityLost, coreLost: applied.coreLost + more.applied.coreLost, defeated: Boolean(applied.defeated || more.applied.defeated) },
      armor: { ...armor, ...more.armor, broke: [...(armor.broke || []), ...(more.armor.broke || [])], through: (armor.through || 0) + (more.armor.through || 0) },
      reachedHp: first.reachedHp || more.reachedHp, dealt: first.dealt + (more.dealt || 0),
    };
  }

  // The Existential 6 Ball: after a hit, even for no damage, their next HP icon becomes one.
  turnSix(attacker, target, pf) {
    if (target.defeated || !ownsAbility(attacker.character, SIX_BALL) || !turnsSix(attacker.character, target.character, pf)) return;
    target.character.sixBall = true;
    this.log(`${target.character.name}'s next HP icon becomes a 6 Ball.`, { kind: "action", unitId: attacker.id });
  }

  // A thrown Spear: DEX + Athletics vs their Dodge, its two-hand damage × STR.
  thrownSpearProfile(unit, w) {
    const prone = unit.prone ? GRENADE_RULES.proneToHit : 0;
    return {
      kind: "melee", name: "Thrown Spear", weapon: w.id, toHitAttr: "DEX", skill: "Athletics", skillShort: "ATH", extraAttr: null, extraDice: [],
      modifier: prone, mods: prone ? { PRONE: prone } : {}, high: 0, damageDice: [...w.damageDice], damageAttr: "STR", critExtra: 1, thrown: true,
    };
  }
  // Grab Spear: the spear on your hex is yours now (it goes on your back if there's room).
  grabSpear(unit) {
    const here = this.hexOf(unit);
    const l = (this.state.loose || []).find((x) => sameHex(x.hex, here));
    if (!l) return;
    this.state.loose = this.state.loose.filter((x) => x !== l);
    const owner = this.unit(l.ownerId);
    const item = (owner?.character.items || []).find((i) => i.uid === l.uid);
    if (!item) return;
    delete item.thrown;
    if (owner !== unit) {
      noteGear(this, moveEntry(owner, unit, item));
      owner.character.items = owner.character.items.filter((i) => i !== item);
      (unit.character.items ||= []).push(item);
    }
    autoHolster(unit.character);
    this.log(`${unit.character.name} grabs the ${item.name}${owner !== unit ? ` (it was ${owner.character.name}'s)` : ""}.`, { kind: "action", unitId: unit.id });
    this.emit({ type: "grab", unitId: unit.id, uid: item.uid });
  }

  // Sticky Bomb: it sticks (explodes 5 s later, wherever they go) or, Dodged,
  // lands on their hex with its fuse still burning.
  stickyOutcome(attacker, target, p, pf, outcome, vs) {
    const rec = (this.state.rockets || []).find((r) => r.id === p.grenadeRec);
    const g = GRENADES[pf.grenade];
    const hit = outcome.winner === "attacker";
    this.log(hit ? `The Sticky Bomb sticks to ${target.character.name}! It goes off in ${g.sticky.fuse}s.` : `${target.character.name} dodges the Sticky Bomb: it lands at their feet.`, { kind: hit ? "crit" : "warn", unitId: attacker.id, detail: [vs] });
    if (rec) {
      rec.held = null;
      rec.hex = { ...this.hexOf(target) };
      rec.attackerId = attacker.id;
      rec.profile = { ...pf, stickTo: undefined };
      rec.landAt = this.state.time + 0.3;
      if (hit) { rec.follow = target.id; rec.stuck = target.id; rec.explodeAt = this.state.time + g.sticky.fuse; }
      this.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...attacker.pos }, to: hexCenter(this.board, rec.hex), seconds: 0.3, grenade: g.id });
    }
    this.afterAttack(attacker);
    return true;
  }

  // Homing Launcher: Dodged, the rocket loses the lock and explodes next to
  // them; not Dodged, it follows them at half speed and explodes on them.
  homingOutcome(attacker, target, p, pf, outcome, vs) {
    const hit = outcome.winner === "attacker";
    this.log(hit ? `Locked on! The rocket follows ${target.character.name}.` : `${target.character.name} shakes the lock: the rocket veers off.`, { kind: hit ? "hit" : "miss", unitId: attacker.id, detail: [vs] });
    let hex = { ...this.hexOf(target) };
    if (!hit) hex = this.driftFrom(hex, 1).hex;
    const seconds = rocketFlightSeconds(this.board, attacker.pos, hexCenter(this.board, hex)) / pf.lockOn.speed;
    (this.state.rockets ||= []).push({ id: ++this.state.seq, attackerId: attacker.id, hex, follow: hit ? target.id : null, critical: outcome.critical, profile: pf, explodeAt: this.state.time + seconds, stats: { ...(p.attackStats || {}) } });
    this.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...attacker.pos }, to: hexCenter(this.board, hex), drift: hit ? 0 : 1, seconds });
    this.afterAttack(attacker);
    return true;
  }

  // ---------- Rocket Launcher ----------
  // The To-Hit roll is against a fixed number (no Dodge): make it and the
  // rocket lands on the chosen hex; miss and it drifts 1 hex in a random
  // direction (2 if missed by 5+). Double the number: a critical. It then
  // flies for the weapon's flight time (combat time keeps running: people
  // can move into or out of the blast) before it explodes.
  launchRocket(attacker, p, check) {
    const pf = this.profileOf(p);
    const A = attacker.character;
    const need = pf.targetNumber;
    const margin = check.total - need;
    const critical = this.critAt(A, check.total, need);
    this.snowball(attacker, critical);
    const { hex, moved: steps, wall } = this.driftFrom(p.targetHex, p.returned ? 0 : margin >= 0 ? 0 : -margin >= ROCKET_RULES.driftFarMiss ? 2 : 1); // Return to Sender: exactly on the thrower
    this.log(`${A.name} To-Hit ${check.total} vs ${need}`, { kind: "roll", unitId: A.id, detail: [rollMath(pf.extraDice.length ? "DEX+PER" : "DEX", pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
    this.log(wall ? "The rocket goes off target and hits a wall!" : steps ? `The rocket drifts ${steps} hex${steps === 1 ? "" : "es"} off target!` : critical ? "Direct hit: CRITICAL!" : "The rocket flies true.", { kind: critical ? "crit" : steps || wall ? "warn" : "hit", unitId: A.id });
    const to = hexCenter(this.board, hex);
    const seconds = rocketFlightSeconds(this.board, p.returned?.from || attacker.pos, to);
    (this.state.rockets ||= []).push({
      id: ++this.state.seq, attackerId: attacker.id, hex, aimedAt: { ...p.targetHex }, critical, profile: pf,
      explodeAt: this.state.time + seconds,
      // Carnage, Shrapnel, Shatterpoint: how the To-Hit went (a rocket's margin is over the number it needed).
      stats: { ...(p.attackStats || {}), margin },
    });
    this.log(`Rocket in flight: ${fmt(seconds, 2)}s to land.`, { kind: "action", unitId: attacker.id });
    this.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...(p.returned?.from || attacker.pos) }, to, drift: steps, seconds });
    this.afterAttack(attacker);
    return true;
  }

  // Triple Rockets (Jason): one To-Hit vs 6. A miss first moves the target
  // hex to a random one 2-4 hexes away; then each rocket lands on a random
  // hex 0-3 hexes from it. Each explodes on its own (its own damage roll).
  hexesWithin(center, min, max) {
    const out = [];
    for (let col = 0; col < this.board.cols; col += 1) for (let row = 0; row < this.board.rows; row += 1) {
      const d = hexDistance(center, { col, row });
      if (d >= min && d <= max) out.push({ col, row });
    }
    return out;
  }
  pickHex(list, fallback) {
    return list.length ? list[Math.floor(this.rng() * list.length) % list.length] : fallback;
  }
  launchVolley(attacker, p, check) {
    const pf = this.profileOf(p);
    const w = MECH_WEAPONS["mech-rockets"];
    const A = attacker.character;
    const need = pf.targetNumber;
    const hit = Boolean(p.returned) || check.total >= need; // Return to Sender: right on the thrower
    const critical = this.critAt(A, check.total, need);
    this.snowball(attacker, critical);
    let center = { ...p.targetHex };
    if (!hit) center = this.pickHex(this.hexesWithin(center, w.missShift[0], w.missShift[1]), center);
    this.log(`${A.name} To-Hit ${check.total} vs ${need}`, { kind: "roll", unitId: A.id, detail: [rollMath("DEX", pf.skillShort, p.attack.results, check, pf.mods, p.attack.negateCore)] });
    this.log(hit ? (critical ? "Triple Rockets: CRITICAL!" : "Triple Rockets fly at the target.") : `Triple Rockets miss: they veer toward hex ${center.col + 1},${center.row + 1}!`, { kind: critical ? "crit" : hit ? "hit" : "warn", unitId: A.id });
    const spots = this.hexesWithin(center, 0, w.scatter);
    for (let i = 0; i < (pf.count || w.perVolley); i += 1) {
      const hex = this.pickHex(spots, center);
      const to = hexCenter(this.board, hex);
      const seconds = rocketFlightSeconds(this.board, p.returned?.from || attacker.pos, to);
      this.state.rockets.push({
        id: ++this.state.seq, attackerId: attacker.id, hex, aimedAt: { ...p.targetHex }, critical, profile: pf,
        explodeAt: this.state.time + seconds + i * 0.15, // a little apart, like a ripple of rockets
        stats: { ...(p.attackStats || {}), margin: check.total - need }, volley: i + 1,
      });
      this.emit({ type: "rocket-flight", attackerId: attacker.id, from: { ...(p.returned?.from || attacker.pos) }, to, drift: 0, seconds: seconds + i * 0.15, zigzag: true });
    }
    this.log(`${pf.count || w.perVolley} rockets in flight.`, { kind: "action", unitId: attacker.id });
    this.afterAttack(attacker);
    return true;
  }

  // Rockets whose flight ends within the next `dt` seconds.
  nextRocketDelay() {
    let best = Infinity;
    for (const r of this.state.rockets || []) best = Math.min(best, Math.max(0, r.explodeAt - this.state.time));
    return best;
  }
  takeDueRockets() {
    const due = (this.state.rockets || []).filter((r) => r.explodeAt <= this.state.time + EPS);
    if (!due.length) return;
    this.state.rockets = this.state.rockets.filter((r) => !due.includes(r));
    for (const r of due) this.state.resolutions.push({ blast: r, batchId: ++this.state.seq });
  }

  // The rocket explodes: the shooter rolls the damage once for everyone.
  beginBlast(r, batchId) {
    if (r.object) return this.objectBlast(r); // a map object going up
    if (r.follow) { const t = this.unit(r.follow); if (t?.pos && !t.defeated) r.hex = { ...this.hexOf(t) }; }
    const g = r.grenade ? GRENADES[r.grenade] : null;
    if (g && r.held) {
      // It went off in someone's hand.
      const holder = this.unit(r.held);
      if (holder?.pos) r.hex = { ...this.hexOf(holder) };
      if (holder) this.log(`The ${g.name} goes off in ${holder.character.name}'s hand!`, { kind: "crit", unitId: holder.id });
      r.held = null;
    }
    // Walls: every blast with force blows a hole (not Flashbang or Incendiary).
    const rw = weaponById(r.profile?.weapon);
    if (g ? g.breach : !rw?.noBreach) this.breachWalls(r.hex, g ? Boolean(g.bigBlast) : !r.profile.volley && (rw?.splash?.shares?.length || 4) >= 4);
    if (g?.flash) { this.flashbang(r); return false; }
    if (g?.cluster && !r.bomblet) {
      // Cluster Grenade: 4 bomblets on random hexes within 2, each its own blast.
      const spots = this.hexesWithin(r.hex, 0, g.cluster.spread);
      this.emit({ type: "explosion", attackerId: r.attackerId, at: hexCenter(this.board, r.hex), hex: r.hex, reach: 0 });
      this.log(`The Cluster Grenade bursts into ${g.cluster.bomblets} bomblets!`, { kind: "hit", unitId: r.attackerId });
      for (let i = 0; i < g.cluster.bomblets; i += 1) {
        const hex = this.pickHex(spots, r.hex);
        this.state.rockets.push({ id: ++this.state.seq, grenade: g.id, bomblet: true, attackerId: r.attackerId, hex, held: null, landAt: this.state.time, explodeAt: this.state.time + 0.2 + i * 0.15, critical: false, profile: r.profile });
      }
      return false;
    }
    // Smoke Grenade: a cloud that blocks sight.
    if (g?.smoke) {
      const hexes = this.hexesWithin(r.hex, 0, g.splash.shares.length - 1);
      (this.state.smoke ||= []).push({ hexes, until: this.state.time + g.smoke.seconds });
      this.emit({ type: "explosion", attackerId: r.attackerId, at: hexCenter(this.board, r.hex), hex: r.hex, reach: 0, smoke: true });
      this.log(`The Smoke Grenade pops: a thick cloud for ${g.smoke.seconds}s.`, { kind: "action", unitId: r.attackerId });
      return false;
    }
    // Incendiary: the hexes burn for a while.
    if (g?.burnSeconds) {
      const hexes = this.hexesWithin(r.hex, 0, g.splash.shares.length - 1);
      (this.state.burning ||= []).push({ hexes, until: this.state.time + g.burnSeconds, sourceId: r.attackerId });
      this.emit({ type: "burning", hexes, seconds: g.burnSeconds });
    }
    BM.bmBlast(this, r, rw); // Black Market weapons: the Sunrise's blast hexes burn
    const victims = this.blastVictims(r.hex, weaponById(r.profile.weapon));
    const objectsHit = this.objectsInBlast(r.hex, g ? g.splash.shares : weaponById(r.profile.weapon)?.splash?.shares || [1]);
    const center = hexCenter(this.board, r.hex);
    this.emit({ type: "explosion", attackerId: r.attackerId, at: center, hex: r.hex, critical: r.critical, reach: g ? g.splash.shares.length - 1 : r.profile.volley ? 1 : Math.max(0, (rw?.splash?.shares?.length || 4) - 1) });
    this.log(`BOOM! The ${g ? (r.bomblet ? "bomblet" : g.name) : "rocket"} explodes${victims.length ? `, catching ${victims.map((v) => v.unit.character.name).join(", ")}` : " (no one in the blast)"}.`, { kind: r.critical ? "crit" : "hit", unitId: r.attackerId });
    if (!victims.length && !objectsHit.length) return false;
    this.state.pending = {
      type: "resolution", attackerId: r.attackerId, targetId: null, batchId, step: "damage-confirm",
      attack: { exertion: 0 }, defense: null, damage: null, targetPhase: null, profile: r.profile, attackStats: r.stats || {},
      outcome: { winner: "attacker", critical: r.critical },
      blast: { hex: r.hex, victims: victims.map((v) => ({ id: v.unit.id, distance: v.distance, share: v.share })), objects: objectsHit },
    };
    // Showstopper: a rocket has no Dodge window, so the GM gets the step.
    this.state.pending.step = this.afterHitStep(this.state.pending);
    this.emit({ type: "pending", pending: this.state.pending });
    return true;
  }

  resolveBlast(p, results) {
    const attacker = this.unit(p.attackerId);
    const A = attacker.character;
    const pf = this.profileOf(p);
    const raw = damageSum(results);
    const center = hexCenter(this.board, p.blast.hex);
    const overwrite = p.overwriteAmp || FT.takeOverwrite(attacker); // Overwrite (Ghost Eyes): the whole blast
    // Grenades and rockets take no Core penalty on damage (Jason, 2026-12-23: "the character isn't really 'aiming' that
    // attack"). *The Kamikaze Drone neither. *Hurt Me More's bonus stays.
    const core = Math.min(0, this.rollPenalty(A, p.attack)), pressed = [];
    for (const v of p.blast.victims) {
      const unit = this.unit(v.id);
      if (!unit || unit.defeated) continue;
      const phase = this.effectivePhase(unit);
      const share = pf.volley ? { share: MECH_WEAPONS["mech-rockets"].share, shareName: "Triple Rockets ÷3" } : {};
      const damage = computeDamage({ raw, core, strRating: attributeRating(A, pf.damageAttr), attrMult: npcMultFor(A, pf), attr: pf.damageAttr, critical: p.outcome.critical, targetPhase: phase, phaseMult: this.phaseDamage(attacker, unit, phase), blast: v.share, ...(p.showstopper > 1 ? { show: p.showstopper } : {}), ...share, ...FT.withOverwrite(this.armAmpFor(A, pf), overwrite), ...this.splashMults(attacker, unit), mults: [AF.aftermarketMult(pf), ...throwMults(A, pf), ...PLF.pressureMults(attacker, unit.id)].filter(Boolean), joker: ownsAbility(A, "joker") });
      const r = this.dealDamage(attacker, unit, damage, { results, raw, pf, critical: p.outcome.critical, targetPhase: phase, label: v.distance ? `blast, ${v.distance} hex${v.distance === 1 ? "" : "es"} away` : "blast, same hex" });
      if (r.nullified) continue; // it never touched them
      pressed.push(unit.id);
      if (!r.shielded) PLF.tipOver(this, attacker, unit, p.outcome.critical); // Uranus
      // Grenades: On Fire (Incendiary), or pushed 2 hexes and knocked prone (Concussion).
      if (pf.fire && !unit.defeated && !r.shielded) this.setOnFire(unit, Math.max(1, Math.floor((r.dealt ?? damage.applied) / FIRE_RULES.perDamage)), attacker.id, pf.whitePhos);
      if (pf.concussion && !unit.defeated) {
        this.pushBack(unit, center, pf.concussion.push, attacker);
        if (!unit.prone && !r.shielded) this.knockProne(unit);
      } else if (!pf.noPush && !unit.defeated && v.distance > 0) this.pushBack(unit, center, v.distance, attacker); // pushed back 1 hex per 25% the damage was reduced
      if (!unit.defeated && r.reachedHp && ["preparation", "execution"].includes(unit.phase) && !unit.awaitingResolution && !unit.finishedExecution) this.interrupt(unit);
    }
    PLF.pressOn(this, attacker, pressed); // Neptune
    // Map objects in the blast (no phase: as a fighter in Decision would take it).
    this.blastObjects(p.blast.objects, (v) => CT.withChaos(this, computeDamage({ raw, core, strRating: attributeRating(A, pf.damageAttr), attrMult: npcMultFor(A, pf), attr: pf.damageAttr, critical: p.outcome.critical, targetPhase: "decision", blast: v.share, ...FT.withOverwrite(this.armAmpFor(A, pf), overwrite), ...this.redline(attacker), mults: [AF.aftermarketMult(pf), ...throwMults(A, pf)].filter(Boolean) }), attacker).applied, attacker.id);
    if ((p.blast.objects || []).length) this.objectsChanged();
    this.state.pending = null;
    this.emit({ type: "resolved", attackerId: attacker.id });
    this.startNextPending();
    return true;
  }

  // The hex left or right of a full one, seen from where the push comes from: the one nearest to the push's line first.
  slideHex(unit, from, to) {
    const off = (h) => { const c = hexCenter(this.board, h); return Math.hypot(c.x - to.aim.x, c.y - to.aim.y); };
    return neighbors(this.board, from.hex).filter((h) => hexDistance(h, to.hex) === 1 && !this.hexBlockedFor(unit, h, { real: true })
      && punchClear(this.board, from.pos, hexCenter(this.board, h), this.state.openedDoors || {})).sort((a, b) => off(a) - off(b))[0] || null;
  }

  // Push a person `steps` hexes straight away from a point. Walls (and closed
  // doors) and the arena's edge stop them early.
  pushBack(unit, from, steps, attacker) {
    // Claude Code's call: a Mech is too heavy to be blown back.
    if (this.inMech(unit)) return;
    if (unit.detainedBy || unit.detaining) this.endDetain(unit, `${unit.character.name} is knocked loose`);
    if (unit.carrying) this.dropBody(unit, `${unit.character.name} is knocked back`);
    let dx = unit.pos.x - from.x;
    let dy = unit.pos.y - from.y;
    let len = Math.hypot(dx, dy);
    if (len < 1e-6 && !attacker?.pos) { dx = 1; dy = 0; len = 1; } // whoever threw it has left the fight
    if (len < 1e-6) { dx = from.x - attacker.pos.x; dy = from.y - attacker.pos.y; len = Math.hypot(dx, dy); }
    if (len < 1e-6) { const way = this.rng() * Math.PI * 2; dx = Math.cos(way); dy = Math.sin(way); len = 1; } // at your own feet: any way
    const stride = SQRT3 * this.board.radius;
    const start = { ...unit.pos };
    const startHex = this.hexOf(unit);
    // Where they'd end up, hex by hex. A full hex (two characters) can be flown over, not landed on.
    const way = [{ hex: startHex, pos: start }];
    for (let i = 0; i < steps; i += 1) {
      const at = way.at(-1).pos;
      const next = { x: at.x + (dx / len) * stride, y: at.y + (dy / len) * stride };
      const hex = hexAt(this.board, next);
      if (!hex || !inBoard(this.board, hex)) break;
      const center = hexCenter(this.board, hex);
      if (!punchClear(this.board, at, center, this.state.openedDoors || {})) break;
      if (this.mechAt(hex)) break; // a Mech's hex stops them
      way.push({ hex, pos: center, aim: next });
    }
    // Jason, 2026-12-23: pushed to a full hex, they slide to the hex left or right of it; no room there either: no push
    // (*further pushes: they end on the last hex of the way that has room).
    let moved = way.length - 1, slid = false, land = null;
    for (; moved > 0; moved -= 1) {
      land = way[moved].hex;
      if (!this.hexBlockedFor(unit, land, { real: true })) break;
      land = this.slideHex(unit, way[moved - 1], way[moved]);
      if (land) { slid = true; break; }
    }
    if (!moved) {
      if (way.length > 1) this.log(`${unit.character.name} isn't pushed: there's no room behind them.`, { kind: "move", unitId: unit.id });
      return;
    }
    unit.pos = hexCenter(this.board, land);
    this.endGuard(unit, "pushed back");
    // A push stops a move in progress.
    if (unit.action?.id === "move" && ["preparation", "execution"].includes(unit.phase)) this.toDecision(unit, 0);
    this.layoutHex(startHex);
    this.layoutHex(this.hexOf(unit));
    this.log(`${unit.character.name} is blown back ${moved} hex${moved === 1 ? "" : "es"}${slid ? ", sliding past a full hex" : ""}.`, { kind: "move", unitId: unit.id });
    this.emit({ type: "pushed", unitId: unit.id, from: start, to: { ...unit.pos }, hexes: moved });
  }

  interrupt(unit) {
    this.dropGrenade(unit);
    const wasMoving = unit.action?.id === "move";
    this.log(`${unit.character.name}'s ${wasMoving ? "move" : "action"} is interrupted! Decision → 0%`, { kind: "warn", unitId: unit.id });
    if (wasMoving) this.recordMomentum(unit); // the hexes covered still count
    const cut = unit.action;
    this.toDecision(unit, 0);
    this.settleAfter(unit, cut);
    if (wasMoving) this.faceNearestEnemy(unit);
  }

  // ---- Using items in a fight (Jason, 2026-12-06) ----
  // The items this fighter can use now: [{ index, name, target, targets, enabled }].
  // Targets: yourself or anyone on your hex, standing or down (First Aid Kit), or only someone down on your hex
  // (Defibrillator). Anyone = enemies and rivals too (Jason, 2026-12-28); the Back-Alley Stim is still for allies only.
  fightItems(unit) {
    const c = unit.character;
    const here = unit.pos ? this.hexOf(unit) : null;
    const near = here ? this.state.units.filter((u) => u.pos && !u.left && !u.character.deceased && !u.bm?.erased && sameHex(here, this.hexOf(u))) : [unit];
    const foe = (u) => u !== unit && this.isEnemy(unit, u);
    near.sort((a, b) => foe(a) - foe(b)); // your own side first
    return (c.items || []).map((item, index) => ({ item, index })).filter(({ item }) => usable(item, { fight: true })).map(({ item, index }) => {
      const rule = useRule(item);
      const target = rule.target === "ally" || rule.target === "downed" ? rule.target : null;
      const reach = rule.anyone ? near : near.filter((u) => !foe(u));
      const targets = target === "ally" ? reach.filter((u) => !u.defeated || (u.character.hp?.core ?? 1) <= 0).map((u) => u.id)
        : target === "downed" ? reach.filter((u) => u.defeated && (u.character.hp?.core ?? 1) <= 0).map((u) => u.id) : [];
      const blocked = rule.check?.({ user: c, session: this.session ?? null }) || ""; // Lazarus: one at a time
      return { index, name: item.name, target, targets, enabled: !blocked && (!target || targets.length > 0), blocked, kind: rule.kind, charges: item.charges ?? null };
    });
  }
  itemTiming(unit, item) {
    const phases = fightPhases(useRule(item));
    if (phases) return gunTiming(unit.character, { phases });
    const zero = { seconds: 0, base: 0, reduction: 0, causes: [] };
    return { preparation: { seconds: STIM_SECONDS, base: STIM_SECONDS, reduction: 0, causes: ["Take it"] }, execution: { ...zero }, recovery: { ...zero }, total: STIM_SECONDS };
  }
  // The end of Execution: the item works (if the target is still there).
  finishItemUse(unit) {
    const a = unit.action;
    const c = unit.character;
    const items = c.items || [];
    const index = items[a.index]?.name === a.name ? a.index : items.findIndex((i) => i.name === a.name && usable(i, { fight: true }));
    if (index < 0) { this.log(`${c.name} no longer has the ${a.name}.`, { kind: "warn", unitId: unit.id }); return; }
    // Practice: only the motions. Nothing is used, nothing heals, and a counterfeit isn't found out (that would be free
    // information); real healing happens between fights.
    if (this.state.practice) { this.log(`${c.name} goes through the motions with the ${a.name}. Practice: nothing is used.`, { kind: "action", unitId: unit.id }); return; }
    const it = this.fightItems(unit).find((i) => i.index === index);
    let target = null;
    if (it?.target) {
      if (!it.targets.includes(a.targetId)) { this.log(`${c.name} can't reach ${this.unit(a.targetId)?.character.name || "them"} any more: the ${a.name} isn't used.`, { kind: "warn", unitId: unit.id }); return; }
      target = this.unit(a.targetId);
    }
    const party = { [unit.id]: c, ...(target ? { [target.id]: target.character } : {}) };
    const r = useItem({ party, userId: unit.id, index, name: a.name, target: target?.id || null, rng: this.rng, session: this.session ?? null, fight: { time: this.state.time, unit } });
    if (!r.ok) { this.log(r.error, { kind: "warn", unitId: unit.id }); return; }
    if (target?.defeated && target.character.hp.core > 0) this.revive(target);
    // Too many doses of the same Stim this fight (the 2nd; Second Wind's 5th): one Attribute Rating −1, for good.
    // (Lazarus counts per play session: useItem did it.)
    let cost = r.cost || null;
    if (r.rule.stim && !r.counterfeit && !r.rule.sessionDoses) {
      const key = useKey(r.item);
      unit.doses[key] = (unit.doses[key] || 0) + 1;
      if (doseCosts(r.rule, unit.doses[key])) cost = loseRating(c, this.rng);
    }
    this.log(r.counterfeit ? `${c.name}'s ${a.name} was counterfeit: nothing happens!` : `${c.name} uses the ${a.name}: ${r.text}`, { kind: r.counterfeit ? "warn" : "action", unitId: unit.id });
    noteGear(this, { kind: "use", unitId: unit.id, use: r.use, cost });
    if (cost) this.log(`Too many doses of ${a.name}: ${c.name}'s ${cost} Rating drops by 1, for good.`, { kind: "warn", unitId: unit.id });
    this.emit({ type: "item-used", unitId: unit.id, targetId: target?.id || null, name: a.name, text: r.text, kind: r.rule.kind, counterfeit: Boolean(r.counterfeit), cost, use: r.use });
    BM.bmItemUsed(this, unit, r); // Black Market weapons: a Widowmaker Mine is set
  }
  // Someone down is back up (First Aid Kit, Defibrillator, Back-Alley Stim).
  revive(unit) {
    const carrier = this.state.units.find((u) => u.carrying === unit.id);
    if (carrier) this.dropBody(carrier, `${unit.character.name} gets up`);
    unit.defeated = false;
    unit.asleep = false;
    unit.sleepUntil = null;
    this.clearDeathSave(unit); // healed before the death save: no roll
    this.toDecision(unit, 0);
    this.stepOff(unit); // two others already stand there
    this.log(`${unit.character.name} is back up!`, { kind: "action", unitId: unit.id });
    this.emit({ type: "revive", unitId: unit.id });
    this.updateVictory();
  }
  // The GM Menu's HP tools in a fight: "heal" (amount, Infinity = full, Exertion too), "revive" (1 HP) or "kill".
  // Returns the HP healed.
  gmHp(unitId, op, amount = 0) {
    const unit = this.unit(unitId), c = unit?.character;
    if (!c || c.deceased) return 0;
    if (op === "kill") {
      c.deceased = true; // (so no Lazarus and no death save)
      c.hp.core = Math.min(0, c.hp.core);
      unit.asleep = false;
      if (!unit.defeated) this.defeat(unit);
      this.clearDeathSave(unit);
      this.die(unit, "instant");
      return 0;
    }
    // The GM takes 1 Exertion (Jason, 2026-12-23).
    if (op === "exert") {
      if (!((c.exertion?.current || 0) > 0)) return 0;
      c.exertion.current -= 1;
      this.log(`The GM takes 1 Exertion from ${c.name} (${c.exertion.current}/${c.exertion.max} left).`, { kind: "action", unitId });
      return 1;
    }
    let healed = 0;
    if (op === "revive") {
      if (c.hp.core > 0) return 0;
      c.hp = { stability: Math.max(0, c.hp.stability), core: 1 };
      healed = 1;
    } else {
      const left = amount === Infinity ? 999 : Math.max(0, Math.floor(Number(amount) || 0));
      const core = Math.min(left, CONFIG.coreMarks - c.hp.core), stability = Math.min(left - core, CONFIG.stabilityMarks - c.hp.stability);
      c.hp = { core: c.hp.core + core, stability: c.hp.stability + stability };
      healed = core + stability;
      if (amount === Infinity) c.exertion.current = c.exertion.max = exertionMax(c);
    }
    if (healed) this.log(`The GM heals ${c.name}: +${healed} HP.`, { kind: "action", unitId });
    if (unit.defeated && c.hp.core > 0) this.revive(unit);
    this.emit({ type: "healed", unitId, amount: healed });
    return healed;
  }
  // Lazarus / Lazarus Fusion: the first time you go down, you're back up with
  // full Stability and Core. Lazarus first, Fusion last (Jason, 2026-12-06).
  lazarusRevive(unit) {
    const c = unit.character;
    if (c.deceased) return false;
    let name;
    if (c.lazarus) { noteGear(this, { kind: "lazarus", unitId: unit.id }); delete c.lazarus; name = "Lazarus"; }
    else if (c.lazarusFusion && !unit.fusionUsed) { unit.fusionUsed = true; name = "Lazarus Fusion"; }
    else return false;
    c.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks };
    unit.asleep = false;
    this.log(`${c.name} goes down… and ${name} kicks in: back up with full Stability and Core!`, { kind: "crit", unitId: unit.id });
    this.emit({ type: "lazarus", unitId: unit.id, name });
    return true;
  }
  // Overclock (+5, then −4) and Second Wind (+2 per Exertion spent) on a roll.
  stimRollMod(unit, part) {
    if (!unit) return 0;
    let m = 0;
    if (unit.overclockAt != null) {
      const t = this.state.time - unit.overclockAt;
      if (t < OVERCLOCK.boostSeconds) m += OVERCLOCK.boost;
      else if (t < OVERCLOCK.boostSeconds + OVERCLOCK.crashSeconds) m += OVERCLOCK.crash;
    }
    if (unit.secondWind && part?.exertion) m += SECOND_WIND_PER_EXERTION * part.exertion;
    return m;
  }
  // Redline (Stim) as a damage multiplier: ×1.5 for 30 s, then the crash ×0.5.
  redline(unit) {
    const red = this.redlineMult(unit);
    return red !== 1 ? { stim: red, stimName: red > 1 ? "Redline" : "Redline crash" } : {};
  }
  // Area damage (blasts, Shockwaves, Special Delivery) gets the same multipliers as an attack (Jason, 2026-12-08):
  // Redline, and a Mark on the one hit (it's spent). Not Kill Window (attacks only, 2026-12-07).
  splashMults(attacker, target) {
    const mark = SH.takeMark(target, attacker, this);
    if (mark > 1) this.log(`${target.character.name} was Marked: this hit deals ×${mark}.`, { kind: "action", unitId: attacker.id });
    return { ...this.redline(attacker), ...(mark > 1 ? { mark } : {}) };
  }
  redlineMult(unit) {
    if (unit?.redlineAt == null) return 1;
    const t = this.state.time - unit.redlineAt;
    return t < REDLINE.boostSeconds ? REDLINE.boost : t < REDLINE.boostSeconds + REDLINE.crashSeconds ? REDLINE.crash : 1;
  }

  // by: who did it (their Takedown, engine/record.js).
  defeat(unit, by = null) {
    if (isDummy(unit)) { refillDummy(unit.character); return; } // the Training Dummy can't go down (fire, sleep...)
    if (!unit.asleep && this.lazarusRevive(unit)) return; // (sleep isn't dying: Lazarus waits for the real thing; Jason, 2026-12-23)
    if (unit.carrying) this.dropBody(unit, `${unit.character.name} goes down`);
    if (unit.detainedBy || unit.detaining) this.endDetain(unit, `${unit.character.name} is down`);
    this.dropGrenade(unit);
    const taker = by && !unit.defeated ? this.unit(by) : null;
    if (taker && this.isEnemy(taker, unit)) { tallyDown(this.state, taker.character); PLF.marsDown(this, taker); }
    unit.defeated = true;
    unit.fire = null; // (or every burn they missed would land at once when they're back up)
    unit.phase = "defeated";
    // Their own attack of this same instant still lands (simultaneous): it stays the attack it was until then.
    const cut = unit.action;
    if (!this.state.resolutions.some((r) => r.attackerId === unit.id)) unit.action = null;
    this.settleAfter(unit, cut);
    unit.ready = false;
    unit.awaitingResolution = false;
    unit.hold = null;
    this.state.queue = this.state.queue.filter((id) => id !== unit.id);
    // Down on their own turn (fire while they were choosing): the turn goes to whoever is next.
    if (this.state.pending?.type === "decision" && this.state.pending.unitId === unit.id) { this.state.pending = null; this.state.turnLost = true; }
    this.log(`${unit.character.name} is down.`, { kind: "defeat", unitId: unit.id });
    this.emit({ type: "defeat", unitId: unit.id });
    if (taker && !unit.asleep) PF.noteFling(this, unit, by); // the 9 Ball
    if (!unit.asleep) this.askDeathChoice(unit); // Death saves (engine/deathsave.js): the GM decides
    this.updateVictory();
  }

  // A victory banner appears when one side is down; the clock keeps running
  // until the GM clicks Stop Combat. Simultaneous knockouts become a draw.
  // (Also after someone joins or leaves mid-fight.)
  updateVictory() {
    if (PF.noteTPK(this)) return; // the 7 Ball: no Game Over, the fight starts over (advance)
    let victory;
    if (this.freeForAll) {
      // Free-for-all: the last one standing wins (victory = their unit id).
      const standing = this.state.units.filter((u) => !u.defeated);
      victory = standing.length > 1 ? null : standing.length === 1 ? standing[0].id : "draw";
    } else {
      const alive = (team) => this.state.units.some((u) => fightSide(u.character) === team && !u.defeated); // ally NPCs count with the party
      const pc = alive("pc");
      const npc = alive("npc");
      victory = pc && npc ? null : pc ? "pc" : npc ? "npc" : "draw";
    }
    if (victory !== this.state.victory) {
      this.state.victory = victory;
      this.emit({ type: "victory", side: victory });
    }
  }

  // The attack is finished: the attacker moves on to Recovery (even if
  // defeated by a simultaneous punch, they stay down).
  // Attackers whose punches land at the same instant all stay at the end of
  // Execution until every punch of that instant has resolved, then enter
  // Recovery together.
  // interrupted (Tackle): the attacker skips Recovery and starts over at 0%.
  afterAttack(attacker, { advance = true, interrupted = false } = {}) {
    attacker.awaitingResolution = false;
    // Minigun: more bursts to fire. Execution carries on (its clock isn't reset).
    const a = attacker.action;
    if (!interrupted && !attacker.defeated && a?.bursts > 1 && (a.burstIndex || 0) < a.bursts - 1 && attacker.phase === "execution") {
      a.burstIndex = (a.burstIndex || 0) + 1;
      a.targetId = a.burstTargets[a.burstIndex];
      attacker.finishedExecution = false;
      if (this.state.pending?.type === "resolution") this.state.pending = null;
      this.emit({ type: "resolved", attackerId: attacker.id });
      this.moveFinishedToRecovery();
      if (advance) this.startNextPending();
      return;
    }
    attacker.finishedExecution = !interrupted;
    // Held Aim (Marksman DMR, Rattler): the Aims stay for the next shot at
    // the same target, if you don't move.
    if (!interrupted && a?.id === "fire") {
      const fw = WEAPONS[a.weapon];
      attacker.heldAim = fw?.heldAim ? { uid: a.gunUid, targetId: a.targetId, aims: Math.min(GUN_RULES.maxAims, (a.aims || 0) + (a.heldAims || 0)), hex: { ...this.hexOf(attacker) } } : null;
      // Recoil: the next action's Preparation is longer, or −Dodge until it.
      if (fw?.recoilPrep) attacker.recoilPrep = fw.recoilPrep;
      if (fw?.recoilDodge) attacker.recoilDodge = fw.recoilDodge;
      // Anti-Materiel .50 fired standing: thrown 1 hex back and prone.
      if (fw?.standingKick && !attacker.prone && !attacker.defeated && !this.inMech(attacker)) {
        const tgt = this.unit(a.targetId);
        if (tgt?.pos) this.pushBack(attacker, tgt.pos, 1, tgt);
        attacker.prone = true;
        this.log(`${attacker.character.name} fired the ${fw.name} standing: the recoil throws them back and down!`, { kind: "warn", unitId: attacker.id });
        this.emit({ type: "prone", unitId: attacker.id, prone: true });
      }
      // The Hand Cannon throws a weak shooter to the ground.
      if (fw?.proneBelowSTR && attributeRating(attacker.character, "STR") < fw.proneBelowSTR && !attacker.prone && !attacker.defeated && !this.inMech(attacker)) {
        attacker.prone = true;
        this.log(`${attacker.character.name} is knocked flat by the ${fw.name}'s kick (STR below ${fw.proneBelowSTR}).`, { kind: "warn", unitId: attacker.id });
        this.emit({ type: "prone", unitId: attacker.id, prone: true });
      }
    }
    // Sniper rifles (Jason, 2026-11-29): firing one leaves you prone.
    if (!interrupted && a?.id === "fire" && WEAPONS[a.weapon]?.leavesProne && !attacker.prone && !attacker.defeated && !this.inMech(attacker)) {
      attacker.prone = true;
      this.log(`${attacker.character.name} is left prone by the ${WEAPONS[a.weapon].name}.`, { kind: "move", unitId: attacker.id });
      this.emit({ type: "prone", unitId: attacker.id, prone: true });
    }
    if (attacker.defeated) attacker.action = null;
    else if (interrupted) { this.state.queue = this.state.queue.filter((id) => id !== attacker.id); this.toDecision(attacker, 0); }
    if (this.state.pending?.type === "resolution") this.state.pending = null;
    this.emit({ type: "resolved", attackerId: attacker.id });
    this.moveFinishedToRecovery();
    if (advance) this.startNextPending();
  }

  // Jams (Jason's sheet, 2026-11-29): jam "any1" = a 1 among the two kept
  // To-Hit dice; "double1" = both kept dice show 1. The shot still goes off;
  // then the gun is stuck (any Full Auto bursts left are lost) until a Reload.
  checkJam(attacker, check) {
    const a = attacker.action;
    const g = a?.gunUid ? this.gun(attacker, a.gunUid) : null;
    const rule = g?.weapon.jam;
    if (!rule) return false;
    const ones = (check.kept || []).filter((v) => v === 1).length;
    if (!(rule === "double1" ? ones >= 2 : ones >= 1)) return false;
    g.item.jammed = true;
    if (a.bursts > 1) a.bursts = (a.burstIndex || 0) + 1;
    this.log(`${attacker.character.name}'s ${g.weapon.name} JAMS! Reload to clear it.`, { kind: "warn", unitId: attacker.id });
    this.emit({ type: "jam", unitId: attacker.id, uid: g.uid });
    return true;
  }

  moveFinishedToRecovery() {
    if (this.state.resolutions.length) return;
    for (const unit of this.state.units) {
      if (!unit.finishedExecution) continue;
      unit.finishedExecution = false;
      if (!unit.defeated) this.enterPhase(unit, "recovery");
    }
  }
}

// How many Exertion points to spend: true = 1, a number = that many, capped at what the character has.
// A rocket flies at the Move Speed of a fighter with every Attribute at
// ROCKET_RULES.speedRating (Skills 1), so its flight time grows with distance.
let rocketPilot = null;
export function rocketFlightSeconds(board, from, to) {
  rocketPilot ||= makeDuelFighter({ id: "rocket", name: "Rocket", team: "npc", rating: ROCKET_RULES.speedRating });
  return travelSeconds(rocketPilot, distanceInHexes(board, from, to));
}

// "Haymaker (+2/+5/+5)": a strike for the history, in its 10% steps.
export function strikeLabel(s) {
  const n = (v) => `${v > 0 ? "+" : ""}${v * 10}%`;
  return `${s.name || "Custom Strike"}: wind-up ${n(s.prep)}, swing ${n(s.exec)}, follow-through ${n(s.rec)}`;
}

function exertionCount(spend, character) {
  const wanted = spend === true ? 1 : Math.max(0, Math.floor(Number(spend) || 0));
  return Math.min(wanted, character.exertion.current);
}

function newUnit(character) {
  return { id: character.id, character, pos: null, facing: 0, ...freshCombatFields() };
}

// What counts for the whole fight: leaving and coming back doesn't give it again.
const ONCE_A_FIGHT = ["used", "poiseUsed", "poiseClock", "luckyUsed", "fusionUsed", "doses", "eyeShots", "filledOnce", "shotAt", "cursed", "struck", "ringAt"];
function freshCombatFields() {
  // hands: guns in hand (uids). Every fight starts with guns holstered.
  // staggerUntil: combat time a Stagger ends; poiseUsed: Poise points spent this fight.
  // fire: On Fire; filledOnce: their Decision meter has filled this fight
  // (Suppressed guns); heldAim: Aims kept for the next shot; recoilPrep /
  // recoilDodge: a big gun's kick on the next action.
  return { phase: "decision", atb: 0, elapsed: 0, action: null, ready: false, awaitingResolution: false, finishedExecution: false, defeated: false, hold: null, commandCarry: null, planSwitch: false, hands: [], staggerUntil: null, poiseUsed: 0, poiseClock: 0, momentum: 0, coast: null, preFill: 0, prone: false, mechId: null, fire: null, filledOnce: false, heldAim: null, recoilPrep: 0, recoilDodge: 0, lastAutoUid: null, flashUntil: 0, tripodUid: null, luckyUsed: false, used: {}, cursed: 0, deployedUid: null, spunUid: null, sedatedUntil: 0, taggedUntil: 0, taggedTeam: null, intimidatedBy: [], shotAt: [], secondWind: false, overclockAt: null, redlineAt: null, doses: {}, fusionUsed: false, eyeShots: {}, nullArmed: false, nulling: null, struck: false, ringAt: null, ringStop: null, pressure: null, unobserved: false, signalJamUntil: 0, unseen: null, imageOf: null,
    // Holds, carried bodies, and what the Abilities keep for one fight.
    detaining: null, detainedBy: null, carrying: null, carriedBy: null, asleep: false, sleepUntil: null, empUntil: 0, mark: null, predicted: null, openingArmed: false, overwriteAmp: null, attackedBy: {}, taggedBy: null, counterReady: false, turnPaid: false };
}

// The state of each piece of gear at the start of the fight, and what was worn where (Reset Combat puts it back).
const GEAR_STATE = ["jammed", "broken", "fired", "grape", "charges"];
function gearSnapshot(c) {
  const items = {};
  for (const i of c.items || []) if (i.uid) items[i.uid] = JSON.parse(JSON.stringify({ points: i.points || null, ...Object.fromEntries(GEAR_STATE.filter((k) => i[k] !== undefined).map((k) => [k, i[k]])) }));
  return { items, worn: { ...(c.worn || {}) } };
}
function restoreGear(c, start) {
  if (!start) return;
  for (const i of c.items || []) {
    const was = i.uid && start.items[i.uid];
    if (!was) continue;
    if (was.points) i.points = JSON.parse(JSON.stringify(was.points));
    for (const k of GEAR_STATE) if (was[k] !== undefined) i[k] = was[k]; else delete i[k];
  }
  // Worn as at the start; anything bought since keeps its place if that's free.
  const have = new Set((c.items || []).map((i) => i.uid));
  const worn = Object.fromEntries(Object.entries(start.worn).filter(([, uid]) => have.has(uid)));
  for (const [slot, uid] of Object.entries(c.worn || {})) if (!start.items[uid] && have.has(uid) && !worn[slot]) worn[slot] = uid;
  if (c.worn || Object.keys(worn).length) c.worn = worn;
}

function phaseSeconds(timing) {
  return { preparation: timing.preparation?.seconds ?? 0, execution: timing.execution?.seconds ?? 0, recovery: timing.recovery?.seconds ?? 0 };
}

export function diceText(pool) {
  const counts = {};
  for (const sides of pool) counts[sides] = (counts[sides] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([sides, n]) => `${n}d${sides}`).join("+");
}

// Damage in the log: trillions and up read like the damage show ("6.60e26", Jason 2026-12-08).
const bigOr = (v, plain) => (v >= 1e12 || v === Infinity ? fmtDamage(v) : plain);
export function fmt(value, digits = 2) {
  return Number(value).toFixed(digits);
}

function signed(value) {
  return value >= 0 ? `+${value}` : String(value);
}

// Terminal-style roll math, e.g. "DEX+MEL=3/1~Ttwo=3+1,MEL=1,ADV=+2,CORE=-0 → 7"
// Explosions: grenades, rockets, Special Delivery, the Kamikaze Drone, map objects going up.
const isBlast = (pf) => Boolean(pf && (pf.rocket || ["grenade", "blast", "object-blast"].includes(pf.kind) || pf.drone === "kamikaze"));
// Reset Combat puts these back. Reverence and once-a-session uses too (Jason, 2026-12-23).
const SESSION_USES = ["practiceRollSpent", "diceTricks", "criticalMassUses", "revAuto"];
const startVitalsOf = (c) => ({
  hp: { ...c.hp }, exertion: c.exertion.current, deathSaves: c.deathSaves || 0, ...(c.deceased ? { deceased: true } : {}),
  reverence: c.reverence || 0, reverenceUnlocked: Boolean(c.reverenceUnlocked),
  uses: JSON.parse(JSON.stringify(Object.fromEntries(SESSION_USES.filter((k) => c[k]).map((k) => [k, c[k]])))),
});
function rollMath(attr, skill, results, check, extras, coreNegated = false) {
  const parts = [`${attr}+${skill}=${results.join("/")}`];
  if (check.discarded.length) parts.push(`,DROP=${check.discarded.join("")}`);
  parts.push(`~Ttwo=${check.kept.join("+") || "0"}`);
  const mods = [`${skill}=${check.skill}`, ...Object.entries(extras).map(([k, v]) => `${k}=${signed(v)}`)];
  if (check.corePenalty) mods.push(`CORE=${check.corePenalty > 0 ? "-" : "+"}${Math.abs(check.corePenalty)}`);
  else if (coreNegated) mods.push("CORE=0(EXR)");
  return `${parts.join("")},${mods.join(",")} → ${check.total}${check.emptied ? " (no dice left)" : ""}`;
}

// Third-Eye Knuckles (Jason's sheet; first called Brass Knuckles): carried in a pocket, they make every Punch
// die one size bigger (d4 → d6 → d8 → d10 → d12 → d20) and you still punch
// unarmed.
const DIE_STEPS = [4, 6, 8, 10, 12, 20];
export function biggerDie(sides) { const i = DIE_STEPS.indexOf(sides); return i >= 0 && i < DIE_STEPS.length - 1 ? DIE_STEPS[i + 1] : sides; }
export function knucklesOn(character) { return (character?.items || []).some((i) => i.knuckles && i.amount > 0); }

// Drone Shepherd (engine/drones.js): the Drones' rules live there.
Object.assign(Combat.prototype, droneMethods);
Object.assign(Combat.prototype, deathSaveMethods);
Object.assign(Combat.prototype, objectMethods);
