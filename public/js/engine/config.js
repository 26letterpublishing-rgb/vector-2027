// Every tunable number in one place. Rules read from here so a balance change
// is a one-line edit. See DECISIONS.md for where each value came from.
// Black Market weapons: their stats live in bmweapondefs.js (added to WEAPONS and AMMO below).
import { BM_WEAPONS, BM_AMMO } from "./bmweapondefs.js";

export const CONFIG = {
  // Decision ATB (copied from Spaceship Architect): the meter fills by
  // `speed` points per combat second until it reaches the threshold.
  atbThreshold: 100,
  // Decision fill time (seconds to go from 0% to 100%), as a smooth curve of
  // x = REA Rating + Initiative level:
  //     fillSeconds = scale × (x + offset) ^ −power
  // Fitted on 2026-11-28 so that, for fighters with Initiative 1,
  // Rating 1 ≈ 16.7 s, Rating 8 ≈ 4.0 s (twice Rating 16) and Rating 16 ≈ 2.0 s.
  // It keeps getting faster above that but never reaches zero.
  // minimumSeconds: hard floor (Jason, 2026-11-28; matches "about 1 second" in
  // Character Sheet and Attribute Unlocks r112526).
  decisionFill: { scale: 59.3734, offset: 0.945, power: 1.174345, minimumSeconds: 1.0 },
  // Hold (Spaceship Architect): the meter waits at this % until Resume.
  holdDecisionPercent: 99,

  // Command Window (real seconds a PC has to choose) - Spaceship Architect
  // formula with INT in place of PER: INT x 8 + Awareness x 12.
  commandWindow: { attributeWeight: 8, skillWeight: 12 },
  // After a Command Window expires, everyone else advances at this speed
  // until the next event, then the expired PC's turn is lost.
  expiredCommandSlowdown: 0.2,

  // Stopwatch phase reduction (approved 2026-11-27, "235-point rule").
  phaseReduction: {
    pointsPerAttributeLevel: 13,
    pointsPerSkillLevel: 10,
    benchmarkPoints: 235,
    benchmarkReduction: 1.99,
    // …off a phase this long (Punch's 2 s). Since 2026-11-28 it's a share:
    // 235 points take 1.99 / 2 = 99.5% off any phase.
    benchmarkBaseSeconds: 2,
    // Fastest any single phase can be. Raised from 0.01 s to 0.1 s on 2026-11-28.
    minimumSeconds: 0.1,
  },

  // Movement: Move Speed = ceil(DEX / 2) + Athletics. A full Move Speed of
  // hexes takes this many combat seconds (Spaceship Architect's 3N/M rule).
  secondsPerMoveSpeed: 3,
  // Stopping a move early leaves Decision at 99%.
  stopMoveDecisionPercent: 99,

  // Exertion maximum = base + floor(WIL / perWillpower). Jason, 2026-11-29:
  // WIL ÷ 2, rounded down (was 1 + WIL ÷ 2): Exertion starts at WIL 2.
  exertion: { base: 0, perWillpower: 2, dieSides: 12 },

  // Stability and Core marks for a standard character.
  stabilityMarks: 10,
  coreMarks: 10,

  // Defender's Dodge modifier by stopwatch phase.
  dodgeModifierByPhase: { decision: 2, preparation: 0, execution: -2, recovery: -2 },
  // Damage multiplier against a target in each phase.
  damageMultiplierByPhase: { decision: 1, preparation: 1.5, execution: 1.5, recovery: 2 },
  criticalMultiplier: 2,
};

// Actions are data. Later actions (Defend, weapons, Aspects) are added here.
export const ACTIONS = {
  punch: {
    id: "punch",
    name: "Punch",
    button: "Melee",
    kind: "attack",
    reachHexes: 1,
    toHitAdvantage: 2,
    toHit: { attribute: "DEX", skill: "Melee" },
    defense: { attribute: "REA", skill: "Dodge" },
    damage: { attribute: "STR" },
    // Base times set by Jason on 2026-11-28 (earlier: 0.3/0.5/1.0, then 0.9/1.5/1.0).
    phases: {
      preparation: { base: 2.0, attribute: "DEX", skill: "Melee" },
      execution: { base: 2.0, attribute: "STR", skill: "Melee" },
      recovery: { base: 1.0, attribute: "REA", skill: "Composure" },
    },
  },
  // Tackle (Jason, 2026-11-29): same hex only. STR + Brawn (Vector has no
  // Wrestle skill) vs the target's DEX + Composure. Phases 2.5/2.5/3 s,
  // shortened by the same stats as Punch. No damage: it puts people prone.
  tackle: {
    id: "tackle",
    name: "Tackle",
    button: "Tackle",
    kind: "attack",
    reachHexes: 0,
    toHitAdvantage: 0,
    toHit: { attribute: "STR", skill: "Brawn" },
    defense: { attribute: "DEX", skill: "Composure" },
    phases: {
      preparation: { base: 2.5, attribute: "DEX", skill: "Melee" },
      execution: { base: 2.5, attribute: "STR", skill: "Melee" },
      recovery: { base: 3.0, attribute: "REA", skill: "Composure" },
    },
  },
  move: {
    id: "move",
    name: "Move",
    button: "Move",
    kind: "move",
    // Movement has a very short Preparation and no Recovery. Execution is the
    // travel time, worked out from distance and Move Speed.
    phases: {
      preparation: { base: 0.1, fixed: true },
      recovery: { base: 0, fixed: true },
    },
  },
  // Chaos Engineer (Jason, 2026-12-08). Double or Nothing: 0.5/1/0.5 s. Critical Mass: 5/4/0.5 s, its 4 s Execution
  // fixed. Which Attribute and Skill shorten each phase: Claude's suggestion, agreed by Jason (DECISIONS.md).
  "double-or-nothing": {
    id: "double-or-nothing",
    name: "Double or Nothing",
    button: "Double or Nothing",
    kind: "ability",
    phases: {
      preparation: { base: 0.5, attribute: "CHA", skill: "Gambling" },
      execution: { base: 1, attribute: "CHA", skill: "Gambling" },
      recovery: { base: 0.5, attribute: "REA", skill: "Composure" },
    },
  },
  "critical-mass": {
    id: "critical-mass",
    name: "Critical Mass",
    button: "Critical Mass",
    kind: "ability",
    phases: {
      preparation: { base: 5, attribute: "INT", skill: "Mathematics" },
      execution: { base: 4, fixed: true },
      recovery: { base: 0.5, attribute: "REA", skill: "Composure" },
    },
  },
};

// ---------- Guns (Jason, 2026-11-28) ----------
// Ammo types (see DECISIONS.md "Ammo types").
export const AMMO = {
  PST: "Pistol Ammo", REV: "Revolver Ammo", SMG: "SMG Ammo", SHL: "Shotgun Shells",
  RFL: "Rifle Ammo", HNT: "Hunting Rifle Ammo", HVY: "Heavy Ammo", SNP: "Sniper Rifle Ammo",
  RKT: "Rockets", MRK: "Mech Rockets", FUL: "Fuel Canisters", GL: "40 mm Grenades",
  ...BM_AMMO, // Black Market weapons (bmweapondefs.js)
};
// An ammo box shows both: "Pistol Ammo (PST)" (Jason, 2027-01-01).
export const ammoBoxName = (type) => (AMMO[type] ? `${AMMO[type]} (${String(type).replace(/^AMP-/, "")})` : `${type} rounds`);

export const GUN_RULES = {
  maxAims: 4,
  aimUnlockPER: 4,      // the Aim option unlocks at PER Rating 4
  // Each Aim gives the gun's Aim bonus. (The extra +1 per Aim was dropped
  // on 2026-11-28: Jason, "Drop the standard +1 rule universally.")
  aimExtraPlus: 0,
  maxAimDice: 4,        // each Aim adds one PER die (largest first) to the To-Hit pool, up to 4
  // Each Aim adds a flat 1.5 s to Preparation (2026-11-28; it used to repeat
  // the gun's whole Preparation, so Aim ×4 on an M2911 took 36 s).
  aimSeconds: 1.5,
  reloadSeconds: 6,     // on its own (counts as Recovery) or added to Fire Gun's Recovery
  drawSeconds: 1,       // on its own (counts as Recovery) or added to Fire Gun's Preparation
  hands: 2,
  // Point blank (Jason, 2026-11-29): +2 To-Hit for a Firearms gun against a
  // target exactly 1 hex away.
  pointBlankToHit: 2,
  // Sniper rifles (Jason, 2026-11-29): flat −5 against anyone closer than
  // the rifle's minimum range.
  tooCloseToHit: -5,
  // Same hex (Jason, 2026-11-29: "a minor -1 to hit with firearms on same
  // hex"). A gun with sameHexOk (the Bullpup Rifle) skips it.
  sameHexToHit: -1,
};

// Armor mid-fight (Jason, 2026-11-28): "putting on or taking off armor
// should take 10 seconds each." It's a turn's action, all Recovery (like
// Reload), and the piece goes on / comes off when the 10 seconds end.
// Between fights it's instant.
export const ARMOR_RULES = { changeSeconds: 10 };

// Gun attachments (Jason, 2026-11-29; the sheet's Accessories tab): bought
// at Cart Mart, put on or taken off a gun between fights, 4 at most per gun.
//   Silencer: −1 range; Suppressed (no Dodge for someone whose Decision
//     meter hasn't filled yet this fight); a quiet shot.
//   Scope: +3 range, +2 To-Hit, +1 s Preparation.
//   Extended Mag: +50% magazine (rounded down).
//   Tripod: Set Up Tripod (0.5 / 1 / 0.5 s, only while prone), then +5
//     To-Hit with that gun until you stop being prone.
export const ATTACHMENTS = {
  silencer: { id: "silencer", name: "Silencer", price: 250, range: -1 },
  scope: { id: "scope", name: "Scope", price: 200, range: 3, toHit: 2, prepSeconds: 1 },
  "extended-mag": { id: "extended-mag", name: "Extended Mag", price: 150, magazine: 1.5 },
  tripod: { id: "tripod", name: "Tripod", price: 300, toHit: 5, phases: { preparation: { base: 0.5, attribute: "DEX", skill: "Firearms" }, execution: { base: 1, attribute: "PER", skill: "Firearms" }, recovery: { base: 0.5, attribute: "REA", skill: "Composure" } } },
};
export const MAX_ATTACHMENTS = 4;
// Which attachments each gun takes (the Guns tab's Attachments column).
const S = "silencer", SC = "scope", E = "extended-mag", T = "tripod";
export const ATTACHMENT_FITS = {
  "ultralight-pistol": [S, E], "my-first-glock": [S, E], m2911: [S, E], "ultraheavy-pistol": [SC], "combat-rifle": [S, SC, E],
  "officer-9": [S, E], hushpuppy: [E], "buzzsaw-machine-pistol": [S, E], "officer-9-akimbo-pair": [E],
  "nitro-express-600": [SC], "seven-shot-nagant": [S],
  "sprayer-mini-smg": [S, E], "compact-pdw": [S, E], "whisper-smg": [E], "recoil-free-kriss": [S, E], "micro-uzi-pair": [E], "stubby-bullpup": [S, E], "brrrt-2000-knockoff": [S, E],
  "slug-gun": [SC], "combat-shotgun": [E],
  "service-bolt-action": [S, SC, E], "battle-rifle": [S, SC, E], carbine: [S, SC, E], "marksman-dmr": [S, SC, E], "bullpup-rifle": [S, SC, E], "brush-gun-lever-rifle": [S, SC], "rust-bucket": [S, SC, E], "whisper-rifle": [SC, E],
  "hunting-rifle-3006": [S, E], "big-game-458": [S, SC], "lever-action-4570": [S, SC], "varmint-rifle": [S, SC, E], "elk-hunter": [S, SC, E], "ghillie-stalker": [E],
  "hand-cannon": [SC], "big-iron": [SC], "anti-materiel-50": [T, SC], "squad-automatic": [T, E],
  "thunderclap-50": [T], "lance-rail-sniper": [T], "light-machine-gun": [T],
  "heavy-top-sniper": [T, S, E], "sovereign-auto-mag": [S, SC], "twin-fang": [T, S], "tempest-smg": [S, E], "swarm-smart-smg": [S, E],
  "lock-step-smartgun": [S, E], "featherweight-magnum": [SC], "family-heirloom": [S, SC],
  "tranquilizer-rifle": [S, SC], "two-way-grenade-rifle": [S, SC, E], "marker-spotter-rifle": [T, S, E], phantom: [T, S, E], "gold-plated-showpiece": [S, E], "ricochet-special": [S, E], "takedown-rifle": [S, SC, E], "briefcase-smg": [E],
  "longbow-sniper": [T, S, E], "rattler-semi-auto": [T, S, E], "nightjar-suppressed": [T, E], "old-faithful": [T, S, E], "shortstop-bullpup": [T, S, E],
};
// A gun with its attachments on: a copy of its stats, changed.
export function withAttachments(w, list) {
  if (!w || !Array.isArray(list) || !list.length) return w;
  const out = { ...w, phases: { ...w.phases }, attached: [...list] };
  for (const id of list) {
    const a = ATTACHMENTS[id];
    if (!a) continue;
    if (id === "silencer") { out.range = Math.max(1, (out.range || 1) + a.range); out.ambush = true; out.silenced = true; }
    if (id === "scope") { if (!out.spread) out.range = (out.range || 0) + a.range; out.toHit = (out.toHit || 0) + a.toHit; out.phases.preparation = { ...out.phases.preparation, base: out.phases.preparation.base + a.prepSeconds }; }
    if (id === "extended-mag" && out.magazine) out.magazine = Math.floor(out.magazine * a.magazine);
    if (id === "tripod") out.tripod = true;
  }
  return out;
}

// Throwing grenades (Jason, 2026-11-29; Design Notes "Grenades: throwing",
// "the fuse", "damage and blast"). Range: STR Rating + Athletics hexes
// (prone: half). To-Hit: DEX + Athletics vs 6, +1 per 2 hexes thrown (prone
// −2). Miss: drifts 1 hex (2 if missed by 4+). Double the number: lands
// exactly (not a critical). Timing 1.5 / 0.5 / 1.5 s (DEX + Athletics, STR +
// Athletics, REA + Composure). Pulling the pin starts a 10 s fuse (Jason, 2026-12-08: doubled from 5);
// cooking holds it up to 9 s first*. It flies 0.25 s per hex. Anyone on or next to
// a landed grenade with a full Decision meter can throw it back: 1 s
// Preparation, half their range. Damage × the thrower's STR; the blast is
// the rocket's (100 / 75 / 50 / 25% by distance, pushing people back).
export const GRENADE_RULES = {
  phases: {
    preparation: { base: 1.5, attribute: "DEX", skill: "Athletics" },
    execution: { base: 0.5, attribute: "STR", skill: "Athletics" },
    recovery: { base: 1.5, attribute: "REA", skill: "Composure" },
  },
  throwBackPrep: 1, fuse: 10, maxCook: 9, flightPerHex: 0.25,
  targetNumber: 6, perHexes: 2, proneToHit: -2, driftFarMiss: 4,
};
// A blast reaching N hexes: 100% / 75% / 50% / 25%.
const BLAST = (n) => [1, 0.75, 0.5, 0.25].slice(0, n + 1);
// Grenades (the weapon sheet's Grenades tab). bigBlast: also breaks walls one
// hex out. Smoke Grenade and Sticky Bomb (strange rules) come in Phase 3.
export const GRENADES = {
  "frag-grenade": { id: "frag-grenade", name: "Frag Grenade", kind: "grenade", type: "Grenade", damageDice: [10, 10, 10], damageAttribute: "STR", splash: { shares: BLAST(3) }, breach: true, bigBlast: true, text: "3d10 × STR, blast 3 hexes, pushes people back." },
  "impact-grenade": { id: "impact-grenade", name: "Impact Grenade", kind: "grenade", type: "Grenade", damageDice: [10, 10], damageAttribute: "STR", splash: { shares: BLAST(2) }, breach: true, impact: true, text: "2d10 × STR, blast 2 hexes. No fuse: it explodes when it lands (can't be cooked or thrown back). A critical fail lands it on your own hex." },
  incendiary: { id: "incendiary", name: "Incendiary", kind: "grenade", type: "Grenade", damageDice: [6, 6], damageAttribute: "STR", splash: { shares: BLAST(2) }, fire: true, burnSeconds: 10, noPush: true, text: "2d6 × STR, blast 2 hexes. Everyone caught is set On Fire; the hexes burn for 10 s (anyone standing in one catches fire, Intensity 1)." },
  flashbang: { id: "flashbang", name: "Flashbang", kind: "grenade", type: "Grenade", damageDice: [], damageAttribute: "STR", splash: { shares: BLAST(2) }, flash: { seconds: 5, toHit: -4 }, text: "No damage. Everyone within 2 hexes: Decision meter to 0, actions in Preparation or Execution interrupted, −4 To-Hit for 5 s. You too, if you're close." },
  "cluster-grenade": { id: "cluster-grenade", name: "Cluster Grenade", kind: "grenade", type: "Grenade", damageDice: [10, 10], damageAttribute: "STR", splash: { shares: BLAST(1) }, cluster: { bomblets: 4, spread: 2 }, breach: true, text: "Splits into 4 bomblets that land on random hexes within 2; each 2d10 × STR with its own 1-hex blast." },
  "smoke-grenade": { id: "smoke-grenade", name: "Smoke Grenade", kind: "grenade", type: "Grenade", strange: true, damageDice: [], damageAttribute: "STR", splash: { shares: BLAST(2) }, smoke: { seconds: 20 }, text: "No damage. Blocks line of sight through every hex within 2 of it for 20 s (yours too)." },
  "sticky-bomb": { id: "sticky-bomb", name: "Sticky Bomb", kind: "grenade", type: "Grenade", strange: true, damageDice: [10, 10, 10, 10], damageAttribute: "STR", splash: { shares: BLAST(1) }, sticky: { fuse: 10, check: 16, pullSeconds: 0.5 }, breach: true, text: "4d10 × STR, blast 1 hex. Thrown at a person (To-Hit vs their Dodge): it sticks and explodes 10 s later. To pull it off and throw it back they need REA + Awareness vs 16 (0.5 s)." },
  "concussion-grenade": { id: "concussion-grenade", name: "Concussion Grenade", kind: "grenade", type: "Grenade", damageDice: [10], damageAttribute: "STR", splash: { shares: BLAST(2) }, concussion: { push: 2 }, breach: true, text: "1d10 × STR, blast 2 hexes. Pushes everyone 2 hexes out and knocks them prone." },
};

// On Fire (Jason, 2026-11-29, from Spaceship Architect): Intensity = the
// total damage of the hit (before armor) ÷ 10, rounded down, 1 to 5. Every
// 5 s the fire deals 1d10 per Intensity as a normal hit (armor first, then
// Stability/Core), then Intensity −1 (−3 if prone) until 0. A new fire hit
// adds its Intensity (max 5) and doesn't restart the 5 s count.
export const FIRE_RULES = { tickSeconds: 5, perDamage: 10, max: 5, die: 10, drop: 1, dropProne: 3 };

// Rocket Launcher (Jason, 2026-11-28): it targets a hex and can't be dodged.
// Its To-Hit roll is against a fixed number: make it and it lands on the
// chosen hex; miss and it drifts 1 hex in a random direction (2 hexes if you
// missed by 5 or more); double the number for a critical (×2 damage).
// Flight (Jason, 2026-11-28, replacing a flat 0.25 s: "The rocket speed
// should be as fast as a character with like 30 in all attributes ... Larger
// maps will need this distinction"): it travels at the Move Speed of a
// fighter with every Attribute at speedRating (Skills 1), so longer shots
// take longer to land.
export const ROCKET_RULES = { targetNumber: 6, driftFarMiss: 5, speedRating: 30 };

// Pistol phase times were halved on 2026-11-28 (Jason: "Firing a gun feels
// painfully slow"; an unaimed M2911 took 12 s against a 5 s punch).
// Weapon stats (Jason's starter pistols, 2026-11-28). Range: for every hex
// between the two fighters, divide by range and take −1 To-Hit for each,
// rounding up. The gun's own To-Hit always applies, aimed or not.
//   hands: 1 = may be held in one hand (oneHandMod) or, with the other hand
//     free, in two (twoHandBonus); 2 = two hands only (rifles, sniper rifles).
//   drawFactor / reloadFactor: multiply the standard draw / reload time.
//   closeRange: [same hex, 1 away, 2 away, 3 away] fixed To-Hit that replaces
//     every other modifier (Aim adds nothing there either).
// Every pistol multiplies damage by Perception.
const PISTOL_PHASES = (prep, exec, rec, skill = "Firearms") => ({
  preparation: { base: prep, attribute: "DEX", skill },
  execution: { base: exec, attribute: "PER", skill },
  recovery: { base: rec, attribute: "REA", skill: "Composure" },
});
// carry: where it's carried. "hip" = a hip holster (two of them), "back" =
// on a shoulder strap across the back (one long gun), "sheath" = the
// katana's own sheath on the hip, which doesn't use up a holster.
const pistol = (id, name, s) => ({
  id, name, kind: "gun", carry: "hip", hands: 1, oneHandMod: 0, twoHandBonus: 0, damageAttribute: "PER", ammo: "PST", ...s,
});
const MELEE_PHASES = (prep, exec, rec) => ({
  preparation: { base: prep, attribute: "DEX", skill: "Melee" },
  execution: { base: exec, attribute: "STR", skill: "Melee" },
  recovery: { base: rec, attribute: "REA", skill: "Composure" },
});
// Long guns: two hands, on the back strap, damage × PER.
const gun = (id, name, s) => ({
  id, name, kind: "gun", carry: "back", hands: 2, oneHandMod: 0, twoHandBonus: 0, damageAttribute: "PER", ...s,
});
// Blades: one hand (no change in two), reach 1, own sheath, damage × STR.
const blade = (id, name, s) => ({
  id, name, kind: "melee", carry: "sheath", hands: 1, oneHandMod: 0, twoHandBonus: 0, reach: 1, damageAttribute: "STR", ...s,
});
// Shotgun spread (Jason's sheet): by distance, the damage dice and a To-Hit
// bonus; no range penalty. The last row is "that far or more".
const SHOTGUN_SPREAD = [
  { dice: [8, 8, 8, 8], toHit: 0 }, { dice: [8, 8, 8], toHit: 1 }, { dice: [8, 8], toHit: 2 }, { dice: [8], toHit: 3 }, { dice: [4], toHit: 3 },
];
const SPREAD_TEXT = "Spread: same hex 4d8 · 1 away 3d8 +1 · 2 away 2d8 +2 · 3 away 1d8 +3 · 4+ away 1d4 +3 (no range penalty).";
// The Combat Rifle's 3-Round Burst (see "combat-rifle").
const THREE_ROUND_BURST = { rounds: 3, toHit: 2, recoveryFactor: 3, hitsByMargin: [[6, 3], [2, 2], [0, 1]] };
// Cart Mart's weapon lottery (Jason, 2026-11-29; engine/weaponlottery.js):
//   type: the weapon type (Pistol, Revolver, SMG, Shotgun, Rifle, Hunting
//     Rifle, Heavy, Sniper Rifle, Rocket Launcher, Melee, Grenade).
//   starter: on sale in Cart Mart from session 1 (the standard weapons).
//   strange: an oddball weapon; it gets fewer lottery balls.
//   The tier comes from the Cart Mart price.
export const WEAPONS = {
  // Quickdraw: drawing takes 75% less time.
  "ultralight-pistol": pistol("ultralight-pistol", "UltraLight Pistol", { type: "Pistol", starter: true,
    toHit: -3, range: 2, aimBonus: 1, damageDice: [4], magazine: 7, twoHandBonus: 1, drawFactor: 0.25,
    phases: PISTOL_PHASES(2.5, 1.5, 1), special: "Quickdraw: draws 75% faster.",
  }),
  "my-first-glock": pistol("my-first-glock", "My First Glock", { type: "Pistol", starter: true,
    toHit: -2, range: 3, aimBonus: 1, damageDice: [6], magazine: 10, twoHandBonus: 2, reloadFactor: 0.9,
    phases: PISTOL_PHASES(2.5, 1.5, 1), special: "Reloads 10% faster.",
  }),
  // The best all-rounder (Recovery raised from 3 to 4, price from 125 to 175).
  m2911: pistol("m2911", "M2911", { type: "Pistol", starter: true,
    toHit: 0, range: 5, aimBonus: 2, damageDice: [8], magazine: 12, oneHandMod: -1, twoHandBonus: 3,
    phases: PISTOL_PHASES(3, 1, 2),
  }),
  "ultraheavy-pistol": pistol("ultraheavy-pistol", "UltraHeavy Pistol", { type: "Pistol", starter: true,
    toHit: -2, range: 7, aimBonus: 2, damageDice: [8, 8], magazine: 6, oneHandMod: -3, twoHandBonus: 1,
    phases: PISTOL_PHASES(3.5, 2, 2.5),
  }),
  bearkiller: pistol("bearkiller", "Bearkiller", { type: "Pistol",
    toHit: -4, range: 10, aimBonus: 3, damageDice: [10, 10], magazine: 3, oneHandMod: -4, twoHandBonus: 0,
    closeRange: [1, 0, -1, -3],
    phases: PISTOL_PHASES(4, 2.5, 2.5), special: "Up close, To-Hit is fixed: same hex +1, 1 away 0, 2 away −1, 3 away −3.",
  }),

  // ---- Jason's three "very unique" weapons (2026-11-28) ----
  // Katana: a melee weapon in its own sheath (a free carry: no holster used).
  // Reach like a punch; To-Hit DEX + Melee + 2; damage 2d10 × STR, 1d10 when
  // held in one hand; a critical deals an extra ×1.25 on top of the ×2.
  katana: {
    id: "katana", name: "Katana Blade", type: "Melee", kind: "melee", carry: "sheath", hands: 1, oneHandMod: 0, twoHandBonus: 0,
    toHit: 2, reach: 1, damageDice: [10, 10], oneHandDice: [10], damageAttribute: "STR", critExtra: 1.25,
    phases: MELEE_PHASES(1.5, 0.5, 3.5),
    special: "One hand: 1d10 instead of 2d10. A critical hit deals an extra ×1.25.",
  },
  // Combat Rifle: two hands only, on the back strap. 3-Round Burst option
  // (burst): uses 3 rounds, +2 To-Hit, triple Recovery, multipliers keep half
  // their bonus, and the damage lands up to 3 times by how far the target
  // missed their Dodge (by 6+: 3 times, 2-5: twice, 0-1: once).
  "combat-rifle": {
    id: "combat-rifle", name: "Combat Rifle", type: "Rifle", starter: true, kind: "gun", carry: "back", hands: 2, oneHandMod: 0, twoHandBonus: 0,
    toHit: 1, range: 8, aimBonus: 2, damageDice: [6], damageAttribute: "PER", ammo: "RFL", magazine: 15,
    burst: { rounds: 3, toHit: 2, recoveryFactor: 3, hitsByMargin: [[6, 3], [2, 2], [0, 1]] },
    phases: PISTOL_PHASES(4, 1, 1.5),
    special: "3-Round Burst: 3 rounds, +2 To-Hit, triple Recovery, multipliers halved; lands 1-3 times by how badly the Dodge missed.",
  },
  // Rocket Launcher: two hands only, on the back strap, one rocket per load.
  // The blast hits everyone near the target: same hex full damage, 1 hex
  // −25%, 2 hexes −50%, 3 hexes −75%, and pushes them 1 hex away per 25% of
  // reduction. It targets a hex and can't be dodged (ROCKET_RULES: the To-Hit
  // roll decides where it lands). It flies at a Rating-30 fighter's Move Speed.
  "rocket-launcher": {
    id: "rocket-launcher", name: "Rocket Launcher", type: "Rocket Launcher", kind: "gun", carry: "back", hands: 2, oneHandMod: 0, twoHandBonus: 0,
    // Buffed (Jason, 2026-12-07: "buff the rocket launcher" ... "can just get more damage dice"; it lost to two Frag
    // Grenades): 5d12 → 10d12*. Range and speed as before.
    toHit: -5, range: 5, aimBonus: 1, damageDice: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12], damageAttribute: "PER", ammo: "RKT", magazine: 1,
    splash: { shares: [1, 0.75, 0.5, 0.25] },
    // Jason (2026-11-28): "Ordnance should be used for the Rocket Launcher,
    // not Firearms": its To-Hit and its Prep/Execution speed use Ordnance.
    skill: "Ordnance",
    phases: PISTOL_PHASES(15, 3, 5, "Ordnance"),
    special: "Fired at a hex, can't be dodged; a miss drifts. Blast: same hex full damage, −25% per hex out to 3 hexes, pushing people back.",
  },

  // ---- Phase 1 of the weapon sheet (2026-11-29): the standard weapons and
  // every simple weapon. Numbers from Jason's weapon sheet (Guns / Melee).
  // The standard weapons (Jason): on sale in Cart Mart from session 1.
  "standard-knife": blade("standard-knife", "Standard-Issue Knife", {
    type: "Melee", starter: true, toHit: 1, damageDice: [6], phases: MELEE_PHASES(1, 0.5, 1.5),
  }),
  "compact-pdw": gun("compact-pdw", "Compact PDW", {
    type: "SMG", starter: true, ammo: "SMG", toHit: 0, range: 4, aimBonus: 1, damageDice: [6], magazine: 25,
    burst: { ...THREE_ROUND_BURST }, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "3-Round Burst, like the Combat Rifle.",
  }),
  "varmint-rifle": gun("varmint-rifle", "Varmint Rifle", {
    type: "Hunting Rifle", starter: true, ammo: "HNT", toHit: 2, range: 14, aimBonus: 2, damageDice: [8], magazine: 6,
    phases: PISTOL_PHASES(4, 1, 2),
  }),
  "combat-shotgun": gun("combat-shotgun", "Combat Shotgun", {
    type: "Shotgun", starter: true, ammo: "SHL", toHit: 0, range: 0, aimBonus: 1, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 8,
    phases: PISTOL_PHASES(2.5, 1, 2), special: SPREAD_TEXT,
  }),

  // Pistols.
  "officer-9": pistol("officer-9", "Officer 9", {
    type: "Pistol", toHit: 0, range: 4, aimBonus: 1, damageDice: [6], magazine: 15, twoHandBonus: 1,
    phases: PISTOL_PHASES(2.5, 1.2, 1.5),
  }),
  "buzzsaw-machine-pistol": pistol("buzzsaw-machine-pistol", "Buzzsaw Machine Pistol", {
    type: "Pistol", toHit: -3, range: 2, aimBonus: 0, damageDice: [4], magazine: 20, twoHandBonus: 2,
    auto: { bursts: 3, rounds: 2, recoveryFactor: 3 }, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Full Auto: 3 bursts of 2 rounds, each its own To-Hit; no Aim; triple Recovery.",
  }),
  // Revolvers: reloaded one round at a time (slow).
  "snub-nose-38": pistol("snub-nose-38", ".38 Snub Nose", { oneAtATime: true,
    type: "Revolver", ammo: "REV", toHit: -1, range: 2, aimBonus: 1, damageDice: [6], magazine: 5, twoHandBonus: 1,
    reloadFactor: 5, drawFactor: 0.5, phases: PISTOL_PHASES(2, 1, 1),
    special: "Never jams. Draws 50% faster. Reloads one round at a time (×5).",
  }),
  "moonclip-model": pistol("moonclip-model", "Moonclip Model", {
    type: "Revolver", ammo: "REV", toHit: 0, range: 5, aimBonus: 2, damageDice: [8], magazine: 6, twoHandBonus: 2,
    phases: PISTOL_PHASES(3, 1, 2), special: "Moon Clips: reloads at normal speed, unlike other revolvers.",
  }),
  "seven-shot-nagant": pistol("seven-shot-nagant", "Seven-Shot Nagant", { oneAtATime: true,
    type: "Revolver", ammo: "REV", toHit: 1, range: 6, aimBonus: 3, damageDice: [6], magazine: 7, twoHandBonus: 2,
    reloadFactor: 7, phases: PISTOL_PHASES(3, 1, 2),
    special: "The best Aim of any revolver. Each chamber is emptied and filled one by one (×7).",
  }),
  // SMGs.
  "sprayer-mini-smg": pistol("sprayer-mini-smg", "Sprayer Mini-SMG", {
    type: "SMG", ammo: "SMG", toHit: -2, range: 3, aimBonus: 0, damageDice: [4], magazine: 30, twoHandBonus: 2,
    auto: { bursts: 3, rounds: 3, recoveryFactor: 3 }, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Full Auto: 3 bursts of 3 rounds, each its own To-Hit; no Aim; triple Recovery.",
  }),
  "recoil-free-kriss": gun("recoil-free-kriss", "Recoil-Free Kriss", {
    type: "SMG", ammo: "SMG", toHit: 1, range: 4, aimBonus: 1, damageDice: [6], magazine: 25,
    auto: { bursts: 3, rounds: 5, recoveryFactor: 1 }, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Full Auto: 3 bursts of 5 rounds (15 in all), each its own To-Hit; no Aim. Recoil Buffer: Recovery isn't tripled.",
  }),
  "stubby-bullpup": gun("stubby-bullpup", "Stubby Bullpup", {
    type: "SMG", ammo: "SMG", carry: "hip", toHit: 0, range: 3, aimBonus: 1, damageDice: [6], magazine: 20,
    reloadFactor: 1.5, phases: PISTOL_PHASES(2, 0.5, 1), special: "Compact: fits a hip holster, though it needs two hands.",
  }),
  "brrrt-2000-knockoff": pistol("brrrt-2000-knockoff", "Brrrt-2000 Knockoff", {
    type: "SMG", ammo: "SMG", toHit: -3, range: 3, aimBonus: 0, damageDice: [6], magazine: 30, twoHandBonus: 1,
    auto: { bursts: 3, rounds: 3, recoveryFactor: 3 }, jam: "any1", phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Full Auto: 3 bursts of 3 rounds; no Aim; triple Recovery. Jams on any 1 among the kept To-Hit dice: Reload to clear it.",
  }),
  // Shotguns: the spread table (no range penalty).
  "pump-shotgun": gun("pump-shotgun", "Pump Shotgun", {
    type: "Shotgun", ammo: "SHL", toHit: 0, range: 0, aimBonus: 1, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 6,
    reloadFactor: 2, phases: PISTOL_PHASES(3, 1, 3.5), special: `${SPREAD_TEXT} Pump: +1 s Recovery (in the 3.5 s). Shells load one at a time (×2).`,
  }),
  "sawed-off": pistol("sawed-off", "Sawed-Off", {
    type: "Shotgun", ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, magazine: 2,
    spread: [{ dice: [8, 8, 8, 8, 8], toHit: 0 }, { dice: [8, 8], toHit: 0 }, { dice: [4], toHit: 0 }], damageDice: [8, 8, 8, 8, 8],
    phases: PISTOL_PHASES(2, 1, 1.5), special: "Steep Spread: same hex 5d8 · 1 away 2d8 · 2+ away 1d4. Fits a hip holster.",
  }),
  "slug-gun": gun("slug-gun", "Slug Gun", {
    type: "Shotgun", ammo: "SHL", toHit: -1, range: 6, aimBonus: 2, damageDice: [10, 10], magazine: 5,
    reloadFactor: 2, phases: PISTOL_PHASES(3, 1, 2.5), special: "Slugs: no spread. Range like a rifle.",
  }),
  "lever-action-shotgun": gun("lever-action-shotgun", "Lever-Action Shotgun", {
    type: "Shotgun", ammo: "SHL", toHit: 0, range: 0, aimBonus: 1, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 5,
    reloadFactor: 3, phases: PISTOL_PHASES(2.5, 1, 1), special: `${SPREAD_TEXT} Spin-Cock: only 1 s Recovery. Reloads ×3.`,
  }),
  // Rifles.
  "service-bolt-action": gun("service-bolt-action", "Service Bolt-Action", {
    type: "Rifle", ammo: "RFL", toHit: 1, range: 10, aimBonus: 3, damageDice: [8], magazine: 5,
    phases: PISTOL_PHASES(4, 1, 3), special: "Steady: the best Aim of any cheap rifle.",
  }),
  "battle-rifle": gun("battle-rifle", "Battle Rifle", {
    type: "Rifle", ammo: "RFL", toHit: 0, range: 9, aimBonus: 2, damageDice: [10], magazine: 20,
    burst: { ...THREE_ROUND_BURST, recoveryFactor: 4 }, phases: PISTOL_PHASES(4, 1, 1.5),
    special: "3-Round Burst; heavy recoil makes a burst quadruple Recovery.",
  }),
  carbine: gun("carbine", "Carbine", {
    type: "Rifle", ammo: "RFL", hands: 1, oneHandMod: -3, toHit: 1, range: 6, aimBonus: 2, damageDice: [6], magazine: 30,
    phases: PISTOL_PHASES(3, 1, 1), special: "Light: the only rifle you can fire one-handed (−3).",
  }),
  "bullpup-rifle": gun("bullpup-rifle", "Bullpup Rifle", {
    type: "Rifle", ammo: "RFL", toHit: 2, range: 8, aimBonus: 2, damageDice: [6], magazine: 30,
    reloadFactor: 1.5, sameHexOk: true, phases: PISTOL_PHASES(3.5, 1, 1.5), special: "Compact: no −1 for firing at someone on your own hex. Reloads 50% slower.",
  }),
  "brush-gun-lever-rifle": gun("brush-gun-lever-rifle", "Brush Gun Lever Rifle", {
    type: "Rifle", ammo: "RFL", toHit: 0, range: 7, aimBonus: 2, damageDice: [8], magazine: 8,
    reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 1), special: "Spin-Cock: Recovery only 1 s. Loaded one round at a time (×5).",
  }),
  "rust-bucket": gun("rust-bucket", "Rust Bucket", {
    type: "Rifle", ammo: "RFL", toHit: -2, range: 8, aimBonus: 1, damageDice: [8], magazine: 5, jam: "double1",
    phases: PISTOL_PHASES(4, 1, 2), special: "Dirt cheap. Jams when both kept To-Hit dice show 1: Reload to clear it.",
  }),
  // Hunting rifles.
  "hunting-rifle-3006": gun("hunting-rifle-3006", "Hunting Rifle .30-06", {
    type: "Hunting Rifle", ammo: "HNT", toHit: 0, range: 12, aimBonus: 3, damageDice: [8, 8], magazine: 4,
    phases: PISTOL_PHASES(5, 1, 2.5), special: "Scoped: the standard hunting rifle.",
  }),
  "lever-action-4570": gun("lever-action-4570", "Lever-Action .45-70", {
    type: "Hunting Rifle", ammo: "HNT", toHit: 0, range: 8, aimBonus: 2, damageDice: [8, 8], magazine: 6,
    reloadFactor: 5, phases: PISTOL_PHASES(4, 1, 1), special: "Spin-Cock: Recovery only 1 s. One round at a time (×5).",
  }),
  // Sniper rifles (Jason's pattern): low To-Hit, big Aim, a bonus fired
  // prone, a flat −5 closer than the minimum range, and firing one leaves you prone.
  "longbow-sniper": gun("longbow-sniper", "Longbow Sniper", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -6, range: 20, minRange: 3, aimBonus: 4, damageDice: [12, 12, 12], magazine: 5,
    proneToHit: 3, leavesProne: true, phases: PISTOL_PHASES(6, 1, 4),
    special: "Prone +3. −5 To-Hit against anyone closer than 3 hexes. Firing leaves you prone.",
  }),
  "old-faithful": gun("old-faithful", "Old Faithful", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -4, range: 18, minRange: 3, aimBonus: 3, damageDice: [10, 10, 10], magazine: 4,
    proneToHit: 2, leavesProne: true, phases: PISTOL_PHASES(6, 1, 5),
    special: "Prone +2. −5 To-Hit against anyone closer than 3 hexes. Firing leaves you prone.",
  }),
  // Melee.
  // ---- Phase 2 (2026-11-29): weapons that share a rule ----
  // Both Barrels: both rounds at once, the damage rolled twice.
  "pocket-derringer": pistol("pocket-derringer", "Pocket Derringer", {
    type: "Pistol", toHit: 1, range: 1, aimBonus: 0, damageDice: [4], magazine: 2,
    both: { toHit: -2 }, phases: PISTOL_PHASES(1.5, 1, 1), special: "Both Barrels: fire both rounds at once at −2: the damage is rolled twice.",
  }),
  "coach-gun": gun("coach-gun", "Coach Gun", {
    type: "Shotgun", ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 2,
    both: { toHit: 0, maxDistance: 1 }, phases: PISTOL_PHASES(2.5, 1, 2), special: `${SPREAD_TEXT} Both Barrels: both shells at once (same hex or 1 away): the damage is rolled twice.`,
  }),
  "safari-double-rifle": gun("safari-double-rifle", "Safari Double Rifle", {
    type: "Hunting Rifle", ammo: "HNT", toHit: 1, range: 6, aimBonus: 2, damageDice: [10, 10, 10], magazine: 2,
    both: { toHit: 0 }, phases: PISTOL_PHASES(4, 1, 3), special: "Both Barrels (or just one): both rounds at once, the damage rolled twice.",
  }),
  // Akimbo pairs: one gun per hand, both hip holsters; every shot is a
  // volley, each gun its own To-Hit. No Aim.
  "officer-9-akimbo-pair": pistol("officer-9-akimbo-pair", "Officer 9 Akimbo Pair", {
    type: "Pistol", hands: 2, bothHips: true, noAim: true, toHit: -2, range: 4, aimBonus: 0, damageDice: [6], magazine: 30,
    volley: { bursts: 2, rounds: 1 }, reloadFactor: 1.5, phases: PISTOL_PHASES(3, 1.2, 2),
    special: "Akimbo: both guns fire, two To-Hit rolls (each at −2). 15 + 15 rounds. Takes both hip holsters and both hands. Can't Aim.",
  }),
  "micro-uzi-pair": pistol("micro-uzi-pair", "Micro Uzi Pair", {
    type: "SMG", ammo: "SMG", hands: 2, bothHips: true, noAim: true, toHit: -3, range: 3, aimBonus: 0, damageDice: [4], magazine: 40,
    volley: { bursts: 6, rounds: 3 }, reloadFactor: 1.5, phases: PISTOL_PHASES(2, 0.5, 1.5),
    special: "Akimbo Full Auto: each gun fires 3 bursts (6 bursts of 3 rounds), each its own To-Hit. 20 + 20 rounds. Both hip holsters, both hands, can't Aim.",
  }),
  // Fire Element: a hit sets the target On Fire (FIRE_RULES).
  "flare-pistol": pistol("flare-pistol", "Flare Pistol", {
    type: "Pistol", strange: true, toHit: -1, range: 6, aimBonus: 1, damageDice: [4], magazine: 1,
    fire: true, reloadFactor: 1.5, phases: PISTOL_PHASES(2, 1, 1), special: "Fire Element: a hit sets the target On Fire. One shot per load.",
  }),
  "dragons-breath": gun("dragons-breath", "Dragon's Breath", {
    type: "Shotgun", strange: true, ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 5,
    fire: true, critFailFire: 2, reloadFactor: 2, phases: PISTOL_PHASES(3, 1, 2.5),
    special: `${SPREAD_TEXT} Fire Element: every hit sets the target On Fire. A critical fail sets YOU On Fire (Intensity 2).`,
  }),
  // Suppressed (Ambush shot): someone whose Decision meter hasn't filled yet
  // this fight can't Dodge it.
  hushpuppy: pistol("hushpuppy", "Hushpuppy", {
    type: "Pistol", toHit: -1, range: 3, aimBonus: 1, damageDice: [6], magazine: 8, twoHandBonus: 1,
    ambush: true, reloadFactor: 1.5, phases: PISTOL_PHASES(2.5, 1.5, 1),
    special: "Suppressed: a shot at someone whose Decision meter hasn't filled yet this fight can't be Dodged. Reloads 50% slower.",
  }),
  "whisper-smg": pistol("whisper-smg", "Whisper SMG", {
    type: "SMG", ammo: "SMG", toHit: -1, range: 4, aimBonus: 1, damageDice: [6], magazine: 30, twoHandBonus: 2,
    ambush: true, auto: { bursts: 3, rounds: 3, recoveryFactor: 3 }, overheat: 3, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Suppressed (no Dodge for someone who hasn't filled their Decision meter yet). Full Auto: 3 bursts of 3. Overheats: two Full Autos in a row add 3 s Recovery.",
  }),
  "whisper-rifle": gun("whisper-rifle", "Whisper Rifle", {
    type: "Rifle", ammo: "RFL", toHit: 0, range: 8, aimBonus: 2, damageDice: [8], magazine: 10,
    ambush: true, subsonic: 8, phases: PISTOL_PHASES(4, 1, 1.5),
    special: "Suppressed (no Dodge for someone who hasn't filled their Decision meter yet). Subsonic: the range penalty doubles past 8 hexes.",
  }),
  "ghillie-stalker": gun("ghillie-stalker", "Ghillie Stalker", {
    type: "Hunting Rifle", ammo: "HNT", toHit: 1, range: 16, aimBonus: 4, damageDice: [10, 10], magazine: 5,
    ambush: true, phases: PISTOL_PHASES(7, 1, 3), special: "Suppressed and Scoped: no Dodge for someone who hasn't filled their Decision meter yet.",
  }),
  "nightjar-suppressed": gun("nightjar-suppressed", "Nightjar Suppressed", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -5, range: 14, minRange: 2, aimBonus: 4, damageDice: [10, 10, 10], magazine: 5,
    proneToHit: 3, leavesProne: true, ambush: true, phases: PISTOL_PHASES(6, 1, 3),
    special: "Prone +3. −5 To-Hit against anyone closer than 2 hexes. Suppressed: no Dodge for someone who hasn't filled their Decision meter yet. Firing leaves you prone.",
  }),
  // Held Aim: Aims carry over to the next shot at the same target if you haven't moved.
  "marksman-dmr": gun("marksman-dmr", "Marksman DMR", {
    type: "Rifle", ammo: "RFL", toHit: 1, range: 12, aimBonus: 3, damageDice: [10], magazine: 10,
    heldAim: true, phases: PISTOL_PHASES(5, 1, 0.5), special: "Held Aim: your Aims carry over to your next shot at the same target if you haven't moved.",
  }),
  "rattler-semi-auto": gun("rattler-semi-auto", "Rattler Semi-Auto", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -4, range: 18, minRange: 2, aimBonus: 3, damageDice: [12, 12], magazine: 10,
    proneToHit: 2, leavesProne: true, heldAim: true, phases: PISTOL_PHASES(5, 1, 2),
    special: "Prone +2. −5 To-Hit against anyone closer than 2 hexes. Held Aim: Aims carry over to the next shot at the same target if you haven't moved. Firing leaves you prone.",
  }),
  "shortstop-bullpup": gun("shortstop-bullpup", "Shortstop Bullpup", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -2, range: 12, aimBonus: 3, damageDice: [10, 10, 10], magazine: 5,
    proneToHit: 1, phases: PISTOL_PHASES(5, 1, 3), special: "Prone +1. No minimum range, and firing doesn't leave you prone: snipe on the move.",
  }),
  "elk-hunter": gun("elk-hunter", "Elk Hunter (bipod)", {
    type: "Hunting Rifle", ammo: "HNT", toHit: 1, range: 14, aimBonus: 3, damageDice: [10, 10], magazine: 4,
    bipod: { braced: 3, standing: -2 }, phases: PISTOL_PHASES(5, 1, 2.5), special: "Bipod: +3 To-Hit while prone or on high ground; −2 standing anywhere else.",
  }),
  // Knockback, knockdown and recoil.
  "nitro-express-600": pistol("nitro-express-600", ".600 Nitro Express", { oneAtATime: true,
    type: "Revolver", ammo: "REV", toHit: -3, range: 6, aimBonus: 2, damageDice: [10, 10, 10], magazine: 5, oneHandMod: -5, twoHandBonus: 1,
    knockback: 1, critProne: true, recoilPrep: 2, reloadFactor: 5, phases: PISTOL_PHASES(3.5, 2, 3),
    special: "Knockback: a hit pushes the target 1 hex away; a critical knocks them prone. Recoil: your next action's Preparation is 2 s longer.",
  }),
  "big-game-458": gun("big-game-458", "Big Game .458", {
    type: "Hunting Rifle", ammo: "HNT", toHit: -1, range: 10, aimBonus: 3, damageDice: [10, 10, 10], magazine: 2,
    critProne: true, recoilDodge: -2, phases: PISTOL_PHASES(5, 1.5, 3),
    special: "Stopping Power: a critical knocks the target prone. Recoil: −2 Dodge until your next action.",
  }),
  "beanbag-riot-gun": gun("beanbag-riot-gun", "Beanbag Riot Gun", {
    type: "Shotgun", ammo: "SHL", toHit: 1, range: 4, aimBonus: 1, damageDice: [8], magazine: 5,
    knockdown: true, nonLethal: true, reloadFactor: 2, phases: PISTOL_PHASES(3, 1, 2),
    special: "Knockdown: a hit knocks the target prone (1 Poise to stay up). Non-lethal: can't take anyone below 1 Core mark.",
  }),
  "hand-cannon": pistol("hand-cannon", "Hand Cannon", {
    type: "Heavy", ammo: "HVY", toHit: -4, range: 4, aimBonus: 1, damageDice: [10, 10, 10], magazine: 3, oneHandMod: -3,
    proneBelowSTR: 5, phases: PISTOL_PHASES(3, 1.5, 3), special: "Pistol Grip: a heavy round from a hip holster. Below STR 5, firing it knocks YOU prone.",
  }),
  // Phase 2, batch 3 (2026-11-29).
  // Revolvers: Fan the Hammer, High Noon.
  "peacemaker-six-shooter": pistol("peacemaker-six-shooter", "Peacemaker Six-Shooter", {
    type: "Revolver", ammo: "REV", oneAtATime: true, toHit: 0, range: 5, aimBonus: 2, damageDice: [8], magazine: 6, twoHandBonus: 2,
    fan: { toHit: -4, recoveryFactor: 2 }, reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 2),
    special: "Fan the Hammer: empty the cylinder at one target, every round its own To-Hit at −4; Recovery ×2. Reloads one round at a time.",
  }),
  "big-iron": pistol("big-iron", "Big Iron", {
    type: "Revolver", ammo: "REV", oneAtATime: true, toHit: -1, range: 7, aimBonus: 2, damageDice: [8, 8], magazine: 6, oneHandMod: -2, twoHandBonus: 2,
    highNoon: 2, reloadFactor: 5, phases: PISTOL_PHASES(3, 1.5, 2),
    special: "High Noon: draw and fire in the same Fire Gun for +2 To-Hit, and the draw costs no time. Reloads one round at a time.",
  }),
  // Armor piercing (Design Notes): the hit meets only the first intact armor piece.
  "thunderclap-50": gun("thunderclap-50", "Thunderclap .50", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -12, range: 22, minRange: 5, aimBonus: 5, damageDice: [12, 12, 12, 12, 12], magazine: 3,
    proneToHit: 5, leavesProne: true, piercing: true, phases: PISTOL_PHASES(7, 1, 5),
    special: "Prone +5. −5 To-Hit against anyone closer than 5 hexes. Piercing: meets only the first armor piece; past a broken Shell, straight to Stability/Core. Firing leaves you prone.",
  }),
  "lance-rail-sniper": gun("lance-rail-sniper", "Lance Rail Sniper", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -10, range: 30, minRange: 4, aimBonus: 5, damageDice: [12, 12, 12, 12, 12, 12], magazine: 3,
    proneToHit: 4, leavesProne: true, piercing: true, throughWalls: true, roundsPerShot: 2, phases: PISTOL_PHASES(10, 1, 4),
    special: "Prone +4. −5 To-Hit against anyone closer than 4 hexes. Piercing, and it shoots through walls. 10 s charge; each shot uses 2 rounds. Firing leaves you prone.",
  }),
  "anti-materiel-50": gun("anti-materiel-50", "Anti-Materiel .50", {
    type: "Heavy", ammo: "HVY", toHit: -2, range: 20, aimBonus: 3, damageDice: [12, 12, 12, 12], magazine: 5,
    piercing: true, throughWalls: true, standingKick: true, phases: PISTOL_PHASES(6, 1, 4),
    special: "Piercing, and it shoots through walls. Fire it prone: standing, the recoil throws you 1 hex back and prone.",
  }),
  // Suppressing Fire and split Full Auto.
  "chicago-typewriter": gun("chicago-typewriter", "Chicago Typewriter", {
    type: "SMG", ammo: "SMG", toHit: -2, range: 4, aimBonus: 0, damageDice: [6], magazine: 50,
    suppress: { rounds: 10, length: 3 }, reloadFactor: 3, phases: PISTOL_PHASES(3, 0.5, 1.5),
    special: "Suppressing Fire: spray a 3-hex line toward the target; everyone in it must Dodge, each failed Dodge one hit (10 rounds). The drum takes 3× as long to reload.",
  }),
  "light-machine-gun": gun("light-machine-gun", "Light Machine Gun", {
    type: "Heavy", ammo: "HVY", toHit: -2, range: 8, aimBonus: 1, damageDice: [8], magazine: 100,
    auto: { bursts: 3, rounds: 4, recoveryFactor: 3 }, split: 2, suppress: { rounds: 12, length: 3 }, brace: -4, moveMod: -2, reloadFactor: 3, phases: PISTOL_PHASES(4, 0.5, 2),
    special: "Full Auto: 3 bursts of 4, split between up to 2 targets in one 60° cone. Suppressing Fire (3-hex line, 12 rounds). −4 To-Hit unless prone. −2 Move Speed while carried.",
  }),
  "drum-auto-shotgun": gun("drum-auto-shotgun", "Drum Auto-Shotgun", {
    type: "Shotgun", ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 20,
    auto: { bursts: 3, rounds: 1, recoveryFactor: 3 }, moveMod: -1, reloadFactor: 3, phases: PISTOL_PHASES(3, 0.5, 2),
    special: `${SPREAD_TEXT} Full Auto: 3 bursts of 1 shell, each its own To-Hit and spread damage. −1 Move Speed while carried.`,
  }),
  // Heavy guns that only need rules already built.
  "squad-automatic": gun("squad-automatic", "Squad Automatic", {
    type: "Heavy", ammo: "HVY", toHit: -1, range: 10, aimBonus: 1, damageDice: [10], magazine: 60,
    burst: { ...THREE_ROUND_BURST }, auto: { bursts: 3, rounds: 4, recoveryFactor: 3 }, reloadFactor: 2, phases: PISTOL_PHASES(4, 0.5, 2),
    special: "3-Round Burst, and Full Auto: 3 bursts of 4 rounds. Reloads take twice as long.",
  }),
  "elephant-cannon": gun("elephant-cannon", "Elephant Cannon", {
    type: "Heavy", ammo: "HVY", toHit: -2, range: 8, aimBonus: 2, damageDice: [12, 12, 12, 12, 12, 12, 12], magazine: 1,
    leavesProne: true, reloadFactor: 2.5, phases: PISTOL_PHASES(5, 2, 5),
    special: "One Shot: the biggest single hit of any carried gun. Firing it always leaves you prone. 15 s reload.",
  }),
  // ---- Phase 3, batch A (2026-11-29) ----
  "heavy-top-sniper": gun("heavy-top-sniper", "Heavy Top Sniper", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -20, range: 30, minRange: 5, aimBonus: 4, damageDice: [10, 10, 10, 10, 10, 10, 10], magazine: 6,
    proneToHit: 5, leavesProne: true, phases: PISTOL_PHASES(6, 0.5, 5),
    special: "The extreme sniper. Prone +5. −5 To-Hit against anyone closer than 5 hexes. Firing leaves you prone. With 4 Aims, prone and a Tripod: +6 To-Hit for 7d10 a shot.",
  }),
  "sovereign-auto-mag": pistol("sovereign-auto-mag", "Sovereign Auto-Mag", {
    type: "Pistol", toHit: 1, range: 7, aimBonus: 2, damageDice: [8, 8, 8], magazine: 8, twoHandBonus: 2,
    volley: { bursts: 2, rounds: 1 }, minAttr: { attr: "DEX", rating: 6, toHit: -3 }, phases: PISTOL_PHASES(2, 1, 1),
    special: "Double Tap: every Fire Gun fires 2 rounds, each its own To-Hit and its own hit. Below DEX 6 it kicks too hard: −3 To-Hit.",
  }),
  "twin-fang": gun("twin-fang", "Twin Fang", {
    type: "Sniper Rifle", strange: true, ammo: "SNP", toHit: -7, range: 16, minRange: 3, aimBonus: 4, damageDice: [12, 12], magazine: 4,
    volley: { bursts: 2, rounds: 1 }, proneToHit: 3, leavesProne: true, phases: PISTOL_PHASES(7, 1, 4),
    special: "Twin Barrels: two shots in one, each its own To-Hit. Prone +3. −5 To-Hit against anyone closer than 3 hexes. Firing leaves you prone.",
  }),
  "tempest-smg": gun("tempest-smg", "Tempest SMG", {
    type: "SMG", ammo: "SMG", toHit: 1, range: 5, aimBonus: 1, damageDice: [8], magazine: 60,
    auto: { bursts: 4, rounds: 5, recoveryFactor: 3 }, split: 3, walking: true, overheatLock: true, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Walking Fire: Full Auto, 4 bursts of 5 split among up to 3 targets in one 60° cone; every burst that hits gives the next +1 To-Hit. Overheats: no Full Auto on your next action.",
  }),
  "swarm-smart-smg": gun("swarm-smart-smg", "Swarm Smart-SMG", {
    type: "SMG", strange: true, ammo: "SMG", toHit: 2, range: 5, aimBonus: 2, damageDice: [4], magazine: 40,
    auto: { bursts: 3, rounds: 4, recoveryFactor: 3 }, split: 3, needSkill: { skill: "Computers", level: 2, toHit: -4 }, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Target Splitting: Full Auto, 3 bursts of 4 split among up to 3 targets in one 60° cone (3 targets one each · 2 targets 1st, 2nd, 1st). Needs Computers 2, or −4 To-Hit.",
  }),
  "cerberus-triple-barrel": gun("cerberus-triple-barrel", "Cerberus Triple-Barrel", {
    type: "Shotgun", strange: true, ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, spread: SHOTGUN_SPREAD, damageDice: SHOTGUN_SPREAD[0].dice, magazine: 3,
    both: { count: 3, toHit: 0, maxDistance: 1 }, proneBelowSTR: 6, phases: PISTOL_PHASES(3, 1, 3),
    special: `${SPREAD_TEXT} Three Barrels: all three shells at once (same hex or 1 away), the spread damage three times. Below STR 6 the recoil knocks you prone.`,
  }),
  "the-last-word": pistol("the-last-word", "The Last Word", {
    type: "Revolver", ammo: "REV", oneAtATime: true, toHit: 2, range: 8, aimBonus: 3, damageDice: [10, 10], magazine: 6, twoHandBonus: 2,
    finalRound: [10, 10, 10], reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 2),
    special: "Final Round: the 6th round of a full cylinder deals +3d10. Reloads one round at a time.",
  }),
  "gamblers-revolver": pistol("gamblers-revolver", "Gambler's Revolver", {
    type: "Revolver", strange: true, ammo: "REV", oneAtATime: true, toHit: 0, range: 5, aimBonus: 1, damageDice: [8], magazine: 6, twoHandBonus: 2,
    gamble: { lucky: 1.25 }, reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 2),
    special: "Lucky Chamber: a d6 with every shot. 6: ×1.25 damage. 1: misfire, no shot, the round is lost.",
  }),
  "lock-step-smartgun": pistol("lock-step-smartgun", "Lock-Step Smartgun", {
    type: "Pistol", strange: true, toHit: 3, range: 6, aimBonus: 3, damageDice: [6], magazine: 12, twoHandBonus: 1,
    freeAims: 2, jam: "double1", phases: PISTOL_PHASES(2.5, 1, 1),
    special: "Self-Aiming: the first 2 Aims add no time. Glitch: if both kept To-Hit dice show 1 it locks up: Reload to reboot it.",
  }),
  "featherweight-magnum": pistol("featherweight-magnum", "Featherweight Magnum", {
    type: "Pistol", toHit: -1, range: 6, aimBonus: 2, damageDice: [6, 6], magazine: 6,
    fragile: true, phases: PISTOL_PHASES(2, 1, 1),
    special: "Recoil-Free: no one-hand penalty on a big-bore gun. Fragile: a critical fail breaks it until repaired.",
  }),
  "family-heirloom": gun("family-heirloom", "Family Heirloom", {
    type: "Hunting Rifle", ammo: "HNT", toHit: -1, range: 10, aimBonus: 2, damageDice: [8, 8], magazine: 1,
    lucky: true, phases: PISTOL_PHASES(4, 1, 2), special: "Lucky: once per fight, reroll one To-Hit for free. Single shot.",
  }),
  "masterwork-nodachi": blade("masterwork-nodachi", "Masterwork Nodachi", {
    type: "Melee", hands: 2, carry: "back", toHit: 2, reach: 2, damageDice: [12, 12, 12, 12], iaido: 3, recoveryDodge: -2, phases: MELEE_PHASES(2, 0.5, 3),
    special: "Long Reach: hits 2 hexes away. Iaido: drawing and striking in the same Slash costs no draw time and gets +3 To-Hit. Two hands only; −2 Dodge during its Recovery.",
  }),
  // ---- Phase 3, batch B: melee (2026-11-29) ----
  sledgehammer: blade("sledgehammer", "Sledgehammer", {
    type: "Melee", hands: 2, carry: "back", toHit: -2, damageDice: [12, 12, 12], groundPound: true, critProne: true, minAttr: { attr: "STR", rating: 4, toHit: -4 },
    phases: MELEE_PHASES(3.5, 1.5, 4),
    special: "Ground Pound: hits everyone on the target's hex with one roll; a critical knocks them prone. Very slow. Below STR 4: −4 To-Hit.",
  }),
  spear: blade("spear", "Spear", {
    type: "Melee", carry: "back", toHit: 1, reach: 2, damageDice: [8, 8], oneHandDice: [8], sameHexToHit: -2, phases: MELEE_PHASES(1.5, 0.5, 2.5),
    throwable: true,
    special: "Long Reach: hits 2 hexes away. −2 To-Hit against someone on your own hex. Throw: grenade range (STR + Athletics), To-Hit DEX + Athletics vs their Dodge, 2d8 × STR; it lands on their hex, where anyone can Grab Spear (1 s).",
  }),
  chainsaw: blade("chainsaw", "Chainsaw", {
    type: "Melee", strange: true, hands: 2, carry: "back", toHit: 0, damageDice: [10, 10], grind: [[6, 3], [2, 2], [0, 1]], fuel: 10, drawFactor: 5,
    phases: MELEE_PHASES(2, 1, 3),
    special: "Grinding: the damage lands 1-3 times by how badly the Dodge missed. 10 uses of fuel per fight. Rev-up: drawing it takes 5 s.",
  }),
  bullwhip: blade("bullwhip", "Bullwhip", {
    type: "Melee", strange: true, toHit: 2, reach: 3, damageDice: [6, 6, 6], sixBonus: 10, exactReach: { hexes: 3, multiplier: 2 }, shieldHalf: true,
    phases: MELEE_PHASES(1.5, 0.5, 1.5),
    special: "Reach 3. Double damage at exactly 3 hexes. +10 damage for every 6 rolled. Half damage against Shields.",
  }),
  "twin-daggers": blade("twin-daggers", "Twin Daggers", {
    type: "Melee", hands: 2, toHit: 1, damageDice: [8], flurry: { stabs: 2, toHit: -1 }, backstab: 2, phases: MELEE_PHASES(1, 0.5, 2),
    special: "Flurry: two stabs per Slash, each its own To-Hit at −1. Backstab: ×2 against someone facing away from you. Both hands.",
  }),
  "riot-shield": blade("riot-shield", "Riot Shield & Baton", {
    type: "Melee", hands: 2, carry: "back", toHit: 0, damageDice: [6], critProne: true, riotShield: { threshold: 35 }, phases: MELEE_PHASES(1.5, 0.5, 1.5),
    special: "Shield: +3 Dodge against guns fired from in front of you, and a △ Shield (Threshold 35) against attacks from in front. If it breaks, it's broken until repaired. Shield Bash: a critical knocks the target prone.",
  }),
  "electro-staff": blade("electro-staff", "Electro-Staff", {
    type: "Melee", strange: true, carry: "back", toHit: 1, reach: 2, damageDice: [8, 8], oneHandDice: [8], electric: true, stun: { seconds: 1, critical: 3 },
    charges: 8, flatDice: [6], phases: MELEE_PHASES(1.5, 0.5, 2),
    special: "Stun: a hit stops the target's stopwatch for 1 s (3 s on a critical). Electric: ×2 and a Stagger against a Mech. 8 charges per fight, then a plain stick (1d6). Reach 2.",
  }),
  "rocket-hammer": blade("rocket-hammer", "Rocket Hammer", {
    type: "Melee", strange: true, hands: 2, carry: "back", toHit: -1, damageDice: [20, 20, 20, 20], rocketBoost: 2, ammoPerSwing: "RKT",
    phases: MELEE_PHASES(2.5, 0.5, 4),
    special: "Rocket Boost: every swing counts as a 2-hex Momentum Attack, even standing still. Each swing burns 1 Rocket.",
  }),
  "pyroclastic-katana": blade("pyroclastic-katana", "Pyroclastic Katana", {
    type: "Melee", strange: true, hands: 2, toHit: 0, damageDice: [12, 12, 12, 12], piercing: true, fire: true, curse: -2, heldDefense: true, critFailSelf: true,
    phases: MELEE_PHASES(1.5, 0.5, 2.5),
    special: "Piercing. Fire Element. Anyone it hits gets −2 To-Hit for the rest of the fight. +2 to your defense while you hold it. A critical fail cuts YOU for the full damage.",
  }),
  "thunder-maul": blade("thunder-maul", "Thunder Maul", {
    type: "Melee", strange: true, hands: 2, carry: "back", toHit: -2, damageDice: [12, 12, 12, 12, 12], shockwave: 0.5, electric: true, needSTR: 8, moveMod: -2,
    phases: MELEE_PHASES(3, 1, 4),
    special: "Shockwave: a hit also deals half damage (same roll) to everyone else within 1 hex of the target and pushes them 1 hex away. Electric. Needs STR 8. −2 Move Speed while carried.",
  }),
  // ---- Phase 3, batch C (2026-11-29) ----
  // Cones: everyone in a 60° cone toward the target, one roll (the Minigun's cone).
  "punt-gun": gun("punt-gun", "Punt Gun", {
    type: "Shotgun", strange: true, ammo: "SHL", toHit: 0, range: 0, aimBonus: 0, damageDice: [12, 12, 12, 12, 12, 12], magazine: 1,
    cone: { hexes: 4, degrees: 60 }, reloadFactor: 20 / 6, phases: PISTOL_PHASES(6, 2, 6),
    special: "Cone: hits everyone in a 60° cone up to 4 hexes away with one roll (each Dodges on their own). One shell; 20 s to reload.",
  }),
  flamethrower: gun("flamethrower", "Flamethrower", {
    type: "Heavy", strange: true, ammo: "FUL", toHit: 2, range: 0, aimBonus: 0, damageDice: [10, 10], magazine: 20,
    cone: { hexes: 3, degrees: 60 }, fire: true, tankBurst: 5, reloadFactor: 2, phases: PISTOL_PHASES(3, 1, 2),
    special: "Cone: everyone in a 60° cone up to 3 hexes, one damage roll, each Dodges. Fire Element. Any critical hit against you hits the tank: you're set On Fire at Intensity 5.",
  }),
  // A straight line, and every wall in it.
  "prototype-railgun": gun("prototype-railgun", "Prototype Railgun", {
    type: "Rifle", strange: true, ammo: "RFL", toHit: 2, range: 15, aimBonus: 3, damageDice: [12, 12], magazine: 3,
    piercing: true, throughWalls: true, railLine: true, roundsPerShot: 3, reloadFactor: 2, phases: PISTOL_PHASES(10, 1, 3),
    special: "Piercing. Hits everyone in a straight line (one roll) and blows a hole in every wall and door along it. 10 s charge; uses 3 rounds a shot.",
  }),
  // Fired at a hex like a small rocket.
  "skyshot-flak-gun": gun("skyshot-flak-gun", "Skyshot Flak Gun", {
    type: "Heavy", ammo: "HVY", toHit: -2, range: 12, aimBonus: 2, damageDice: [10, 10, 10, 10], magazine: 8,
    splash: { shares: [1] }, noBreach: true, minHex: 3, hexLabel: "Airburst", phases: PISTOL_PHASES(4, 1, 2),
    special: "Airburst: aimed at a hex; hits everyone on that hex (no Dodge, like a small rocket). Can't hit anything within 2 hexes of you.",
  }),
  "homing-launcher": {
    id: "homing-launcher", name: "Homing Launcher", type: "Rocket Launcher", strange: true, kind: "gun", carry: "back", hands: 2, oneHandMod: 0, twoHandBonus: 0,
    // 4d12 → 9d12: the Rocket Launcher's +5 dice (Jason, 2026-12-07: "9d12"). Still the accurate, lighter-hitting one.
    toHit: 0, range: 5, aimBonus: 1, damageDice: [12, 12, 12, 12, 12, 12, 12, 12, 12], damageAttribute: "PER", ammo: "RKT", magazine: 1,
    splash: { shares: [1, 0.75, 0.5, 0.25] }, lockOn: { dodge: -4, speed: 0.5 }, skill: "Ordnance", phases: PISTOL_PHASES(12, 3, 5, "Ordnance"),
    special: "Lock-On: tap a hex with a person on it. They may Dodge at −4; if not, the rocket follows them and explodes on them. It flies at half speed.",
  },
  // Breaching rounds.
  "door-kicker": gun("door-kicker", "Door Kicker", {
    type: "Shotgun", strange: true, ammo: "SHL", toHit: -2, range: 0, aimBonus: 0, magazine: 4,
    spread: [{ dice: [8, 8, 8], toHit: 0 }, { dice: [8], toHit: 0 }, { dice: [4], toHit: 0 }], damageDice: [8, 8, 8], breacher: true, reloadFactor: 2, phases: PISTOL_PHASES(2.5, 1, 2),
    special: "Breaching Rounds: Breach blows open a door or a 1-hex wall section next to you. Spread: same hex 3d8, 1 away 1d8. −2 To-Hit against people.",
  }),
  // ---- Phase 3, batch D (2026-11-29) ----
  // Deploy: set it up on your hex (Deploy action); it only fires set up, and
  // you can't move until you Pack Up (same time).
  "mounted-heavy-mg": gun("mounted-heavy-mg", "Mounted Heavy MG", {
    type: "Heavy", ammo: "HVY", toHit: -3, range: 15, aimBonus: 1, damageDice: [12], magazine: 100,
    auto: { bursts: 5, rounds: 4, recoveryFactor: 1 }, split: 3, deploy: 10, reloadFactor: 3, phases: PISTOL_PHASES(1, 0.5, 1),
    special: "Deploy (10 s) on your hex; then Full Auto in any direction: 5 bursts of 4 split among up to 3 targets in one 60° cone. You can't move while it's set up; Pack Up takes 10 s.",
  }),
  "gatling-crank": gun("gatling-crank", "Gatling Crank", {
    type: "Heavy", strange: true, ammo: "HVY", toHit: -2, range: 8, aimBonus: 0, damageDice: [8], magazine: 60,
    auto: { bursts: 4, rounds: 4, recoveryFactor: 1 }, deploy: 5, reloadFactor: 3,
    phases: { ...PISTOL_PHASES(4, 0.5, 2), recovery: { base: 2, attribute: "STR", skill: "Brawn" } },
    special: "Hand-Cranked: Full Auto, 4 bursts of 4; its Recovery is shortened by STR + Brawn instead of REA + Composure. Deploy (5 s) before firing.",
  }),
  // Spin-Up: once spun up, every next Fire Gun has 0.5 s Preparation while you keep firing.
  "lawnmower-minigun": gun("lawnmower-minigun", "Lawnmower Minigun", {
    type: "Heavy", ammo: "HVY", toHit: -4, range: 6, aimBonus: 0, damageDice: [8], magazine: 300,
    auto: { bursts: 5, rounds: 4, recoveryFactor: 1 }, split: 3, spinUp: 0.5, needSTR: 6, moveFactor: 0.5, reloadFactor: 5, phases: PISTOL_PHASES(4, 0.5, 1),
    special: "Spin-Up: once spun up, each next Fire Gun has 0.5 s Preparation while you keep firing. Full Auto: 5 bursts of 4 split among up to 3 targets in one 60° cone. Needs STR 6. Move Speed halved while carried.",
  }),
  // ---- Phase 3, batch E1 (2026-11-29) ----
  "tranquilizer-rifle": gun("tranquilizer-rifle", "Tranquilizer Rifle", {
    type: "Hunting Rifle", strange: true, ammo: "HNT", toHit: 1, range: 10, aimBonus: 2, damageDice: [4], magazine: 1, noMult: true,
    sedate: { seconds: 30, factor: 0.5 }, phases: PISTOL_PHASES(4, 1, 2),
    special: "Sedate: if a dart gets through armor to Stability/Core, the target's Decision meter fills at half speed for 30 s; a second dart that gets through puts them to sleep for up to 30 s (an ally on their hex can wake them). 1d4, not × PER. Armor stops it; Mechs are immune.",
  }),
  "marker-spotter-rifle": gun("marker-spotter-rifle", "Marker Spotter Rifle", {
    type: "Sniper Rifle", strange: true, ammo: "SNP", toHit: -3, range: 20, minRange: 2, aimBonus: 4, damageDice: [10], magazine: 5,
    proneToHit: 2, leavesProne: true, tag: { toHit: 2, seconds: 10 }, phases: PISTOL_PHASES(5, 1, 2),
    special: "Tag: a hit marks the target; your allies get +2 To-Hit against them for 10 s. Prone +2. −5 To-Hit against anyone closer than 2 hexes. Firing leaves you prone.",
  }),
  phantom: gun("phantom", "Phantom", {
    type: "Sniper Rifle", ammo: "SNP", toHit: -8, range: 20, minRange: 4, aimBonus: 5, damageDice: [12, 12, 12], magazine: 5,
    proneToHit: 4, leavesProne: true, unseen: 10, phases: PISTOL_PHASES(8, 1, 4),
    special: "Unseen: your first shot at someone more than 10 hexes away can't be Dodged. Prone +4. −5 To-Hit against anyone closer than 4 hexes. Firing leaves you prone.",
  }),
  "gold-plated-showpiece": pistol("gold-plated-showpiece", "Gold-Plated Showpiece", {
    type: "Pistol", strange: true, toHit: 1, range: 5, aimBonus: 2, damageDice: [8], magazine: 8, twoHandBonus: 2,
    intimidating: -1, disarmEase: 4, phases: PISTOL_PHASES(2.5, 1, 1.5),
    special: "Intimidating: anyone who can see you draw it gets −1 Dodge against it for the rest of the fight. Disarm attempts against you get +4.",
  }),
  "dueling-pistol-pair": pistol("dueling-pistol-pair", "Dueling Pistol Pair", {
    type: "Revolver", strange: true, ammo: "REV", oneAtATime: true, bothHips: true, toHit: 2, range: 4, aimBonus: 2, damageDice: [8, 8], magazine: 2,
    duel: 3, reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 2),
    special: "Gentleman's Duel: +3 To-Hit against someone who is aiming or firing at you right now. One shot each, then a very slow reload. Takes both hip holsters.",
  }),
  "ricochet-special": pistol("ricochet-special", "Ricochet Special", {
    type: "Pistol", strange: true, toHit: -2, range: 4, aimBonus: 1, damageDice: [6], magazine: 10, twoHandBonus: 1,
    bankShot: { toHit: -3, hexes: 2 }, critFailSelf: true, phases: PISTOL_PHASES(2.5, 1.5, 1),
    special: "Bank Shot: shoot someone you can't see if a wall is within 2 hexes of both of you, at −3. On a critical fail the bullet comes back and hits YOU.",
  }),
  "briefcase-smg": gun("briefcase-smg", "Briefcase SMG", {
    type: "SMG", strange: true, ammo: "SMG", carry: "bag", toHit: -1, range: 3, aimBonus: 0, damageDice: [6], magazine: 30,
    disguised: true, drawFactor: 3, phases: PISTOL_PHASES(2, 0.5, 1),
    special: "Disguised: carried as a bag (no holster); its first shot of a fight can't be Dodged. Unfolding it takes 3 s (draw ×3).",
  }),
  "takedown-rifle": gun("takedown-rifle", "Takedown Rifle", {
    type: "Hunting Rifle", strange: true, ammo: "HNT", carry: "bag", toHit: 0, range: 10, aimBonus: 3, damageDice: [8, 8], magazine: 4,
    drawFactor: 6, phases: PISTOL_PHASES(5, 1, 2.5),
    special: "Takedown: travels in pieces in your bag (no back strap). Assembling it takes 6 s (its draw).",
  }),
  "lemat-grapeshot": pistol("lemat-grapeshot", "LeMat Grapeshot", {
    type: "Revolver", strange: true, ammo: "REV", oneAtATime: true, toHit: -1, range: 4, aimBonus: 1, damageDice: [8], magazine: 9, twoHandBonus: 2,
    grape: [{ dice: [8, 8, 8], toHit: 0 }, { dice: [8, 8], toHit: 1 }, { dice: [8], toHit: 2 }, { dice: [4], toHit: 3 }], reloadFactor: 5, phases: PISTOL_PHASES(3, 1, 2),
    special: "Grapeshot Barrel: once per load, fire a shotgun blast instead (spread: 3d8 same hex, 2d8 +1, 1d8 +2, then 1d4 +3). Nine chambers loaded one by one.",
  }),
  // ---- The Two-Way Grenade Rifle (2026-11-29; ammo price Claude Code's) ----
  "two-way-grenade-rifle": gun("two-way-grenade-rifle", "Two-Way Grenade Rifle", {
    type: "Rifle", strange: true, ammo: "RFL", toHit: 0, range: 8, aimBonus: 2, damageDice: [6], magazine: 30,
    underbarrel: "two-way-gl", phases: PISTOL_PHASES(4, 1, 1.5),
    special: "Underbarrel Launcher: Fire Grenade at a hex like a small rocket (2d10 × PER, blast 1 hex, no Dodge). 1 grenade loaded; its reload is 10 s. Uses 40 mm Grenades.",
  }),
  // Its launcher, as a gun of its own (the game shows it under Fire Grenade).
  "two-way-gl": {
    id: "two-way-gl", name: "40 mm Launcher", type: "Rifle", kind: "gun", carry: "back", hands: 0, oneHandMod: 0, twoHandBonus: 0,
    toHit: 0, range: 8, aimBonus: 2, damageDice: [10, 10], damageAttribute: "PER", ammo: "GL", magazine: 1,
    splash: { shares: [1, 0.75] }, hexLabel: "Fire Grenade", parent: "two-way-grenade-rifle", reloadFactor: 10 / 6, phases: PISTOL_PHASES(4, 1, 1.5),
    special: "The Two-Way Grenade Rifle's underbarrel launcher.",
  },
  machete: blade("machete", "Machete", {
    type: "Melee", toHit: 1, damageDice: [6, 6], critExtra: 1.5, disarmResist: 5, phases: MELEE_PHASES(1, 0.5, 2),
    special: "A critical hit deals an extra ×1.5. Disarm attempts against you get −5.",
  }),
  // Black Market weapons (engine/bmweapondefs.js; rules in engine/bmweapons.js).
  ...BM_WEAPONS,
};

// ---------- Mechs (Jason, 2026-11-29) ----------
// Something you "wear": inside one, a pilot has only the Mech's actions
// (plus Move, Hold and Exit Mech). It fills its hex (no one else can stand
// there), can't Dodge (attacks roll To-Hit vs 10 + the pilot's Ordnance),
// moves at Move Speed 1 and its armor sits in front of the pilot's own.
// Every Mech weapon uses Ordnance. On Mech actions the pilot keeps only ¼
// of their 235-point phase reduction (Enter/Exit use their full speed).
const MECH_PHASES = (prep, exec, rec) => ({
  preparation: { base: prep, attribute: "DEX", skill: "Ordnance" },
  execution: { base: exec, attribute: "PER", skill: "Ordnance" },
  recovery: { base: rec, attribute: "REA", skill: "Composure" },
});
export const MECH_RULES = {
  moveSpeed: 1,
  defenseBase: 10,          // + the pilot's Ordnance
  defenseSkill: "Ordnance",
  reductionKept: 0.25,      // "75% less efficient"
  electricMultiplier: 2,    // Electric damage against a Mech: ×2 and a Stagger
  // Enter / Exit Mech: 3/3/3 s (Jason). Claude Code's call: shortened by
  // DEX + Vehicles (Preparation, Execution) and REA + Composure (Recovery).
  enterPhases: {
    preparation: { base: 3, attribute: "DEX", skill: "Vehicles" },
    execution: { base: 3, attribute: "DEX", skill: "Vehicles" },
    recovery: { base: 3, attribute: "REA", skill: "Composure" },
  },
  // Rocket Feet: a Move at Move Speed 10, +3 s Preparation and +3 s Recovery.
  rocketFeet: { speed: 10, prepSeconds: 3, recoverySeconds: 3 },
};
export const MECHS = {
  "titan-mk1": {
    id: "titan-mk1", name: "Titan Frame Mk I",
    // Map icon: one sprite sheet per colour, like the characters' sheets
    // (assets/sprites/Titan-Frame-Mk-I-<Colour>-256x64.png: standing, left
    // step, right step, an empty 4th cell since a Mech never goes prone).
    // Painted top-down by public/js/tools/mechsprite.js (Jason: "create a
    // top-down mech graphic ... inspired by Armored Core").
    sprite: "Titan-Frame-Mk-I",
    spriteColors: ["Grey", "Orange", "Navy", "Camo"],
    // Jason's list, hit in this order: T25 ×10, S100, T100, S50 ×10, S25 ×30.
    armor: [...Array(10).fill("25T"), "100S", "100T", ...Array(10).fill("50S"), ...Array(30).fill("25S")].join(" "),
    rockets: 15,             // carried; bought and loaded outside combat
    weapons: ["mech-rockets", "mech-minigun", "mech-sword"],
  },
};
// The Mech's weapons. kind "mech" keeps them out of holsters and Cart Mart.
export const MECH_WEAPONS = {
  // Triple Rockets: one To-Hit vs 6; each of 3 rockets lands 0-3 hexes from
  // the target hex (a miss first moves the target hex 2-4 away). Each: 2d12
  // × PER ÷ 3; centre 100%, 1 hex 50% (pushed 1 hex). A rack of 3 volleys;
  // 7 s after a volley the next one loads from the Mech's rockets.
  "mech-rockets": {
    id: "mech-rockets", name: "Triple Rockets", kind: "mech", skill: "Ordnance", toHit: 0, range: 7, aimBonus: 0,
    damageDice: [12, 12], damageAttribute: "PER", perVolley: 3, share: 1 / 3, rackVolleys: 3, reloadSeconds: 7,
    scatter: 3, missShift: [2, 4], targetNumber: 6,
    splash: { shares: [1, 0.5] },
    phases: MECH_PHASES(3, 2, 1),
  },
  // Minigun: 1-3 targets in a 60° cone, three 0.5 s bursts. To-Hit +1 (3
  // targets), +3 (2), +5 (1); no Aim. Each burst: its own To-Hit vs Dodge,
  // then 5 separate 1d6 × PER hits. 10 rounds a burst, 150 in the magazine,
  // reloads itself 60 s after it runs dry.
  "mech-minigun": {
    id: "mech-minigun", name: "Minigun", kind: "mech", skill: "Ordnance", range: 7, aimBonus: 0,
    toHitByTargets: { 1: 5, 2: 3, 3: 1 }, coneDegrees: 60, bursts: 3, roundsPerBurst: 10, magazine: 150, reloadSeconds: 60,
    damageDice: [6, 6, 6, 6, 6], separateHits: true, damageAttribute: "PER",
    phases: MECH_PHASES(2.5, 0.5, 3),
  },
  // Laser Sword: reach 2, +5, 6d8 × STR, skips every △ Shield. Dash: +3 s
  // Preparation flying up to 5 hexes, then +4 To-Hit and double damage dice.
  "mech-sword": {
    id: "mech-sword", name: "Laser Sword", kind: "mech", skill: "Ordnance", toHit: 5, reach: 2,
    damageDice: [8, 8, 8, 8, 8, 8], damageAttribute: "STR", ignoresShields: true,
    dash: { seconds: 3, hexes: 5, toHit: 4, diceFactor: 2 },
    phases: {
      preparation: { base: 1.5, attribute: "DEX", skill: "Ordnance" },
      execution: { base: 0.5, attribute: "STR", skill: "Ordnance" },
      recovery: { base: 3.5, attribute: "REA", skill: "Composure" },
    },
  },
};
export const weaponById = (id) => WEAPONS[id] || MECH_WEAPONS[id] || GRENADES[id] || null;

// The Wrestle actions' requirements (Jason, 2026-11-29). Tackle's is in
// TACKLE_RULES. Detain and Disarm (built 2026-12-01): see DETAIN_RULES. They showed as "coming
// soon" inside Wrestle once unlocked.
export const WRESTLE_NEEDS = { detain: { skill: "Break Free", level: 2 }, disarm: { skill: "Thievery", level: 2 } };

// Tackle and being knocked prone (Jason, 2026-11-29). Prone: −4 Defense
// against Melee; you can still act, but you Stand Up (1 s) before moving.
// The target may spend 2 Poise after a Tackle lands to cancel it.
// Detain and Disarm (Jason, 2026-11-29). Detain: anyone else attacking the
// pair hits both, neither can Dodge, damage 25% holder / 75% held. Disarm:
// the defender adds the higher of Composure or Break Free, +2; only a
// critical takes the weapon. Break Free rolls straight away (a near-instant
// action) each time the held character's Decision meter fills.
// Carry Body and Loot (Jason, 2026-12-01): "Carry body will allow you to
// move at half speed with a body" (Spaceship Architect's "carry": pick up
// someone who is down on your square, they travel with you, put them down).
// "Loot should allow players to only loot guns that the character is
// holding, and it will simply put those items into their inventory. You
// can't loot armor, karma, or other items. Just things in hands and
// shoulders, or special non-holstered weapons like the Katana."
// Times are Claude Code's (Jason asleep): each counts as Recovery.
export const CARRY_RULES = { speedShare: 0.5, pickUpSeconds: 1, putDownSeconds: 1 };
// Two Tranquilizer darts: asleep 30 s at most; an ally on the hex can wake them (Jason, 2026-12-23). *Counts as Recovery.
export const SLEEP_RULES = { seconds: 30, wakeSeconds: 1 };
export const LOOT_RULES = { seconds: 2, slots: ["back", "sheath", "bag"] };
export const DETAIN_RULES = { holderShare: 0.25, heldShare: 0.75, breakFreeSeconds: 0.1 };
// Mini Abilities (Jason, 2026-12-01): rare (2 balls, Quick Recovery 1),
// each a small change to one rule.
export const MINI_RULES = {
  balls: 2, quickRecoveryBalls: 1,
  coiledDefense: 2,              // Coiled: +2 defense in Preparation (normally 0)
  thickHidePrep: 1.25,           // Thick Hide: hits on you in Preparation ×1.25, not ×1.5
  opportunistRecovery: 2.25,     // Opportunist: your hits on someone in Recovery ×2.25, not ×2
  coolHeadSeconds: 8,            // Cool Head: +8 s Command Window
  slowPanic: 0.1,                // Slow Panic: expired Command Window, others at 0.1×, not 0.2×
  firstOffPercent: 30,           // First Off the Line: Decision meter starts the fight at 30%
  lowGuardMelee: 0,              // Low Guard: prone, no penalty vs melee (normally −4)
  doorShare: 0.5,                // Door Knocker: doors cost half the extra time
  packMuleSpeed: 0.75,           // Pack Mule: carry a body at ¾ speed, not ½
  quickHands: 0.25,              // Quick Hands: Draw 0.25 s faster
  pickpocketSeconds: 1,          // Pickpocket: Loot in 1 s, not 2
  steadyAim: 0.25,               // Steady Aim: Aim 0.25 s faster (never below 0.25 s)
  shrugStagger: 1.25,            // Shrug It Off: Stagger stops you 1.25 s, not 2
};
// Guard Up (Jason, 2026-12-01): fixed phases (the 235-point rule doesn't
// touch them). During Execution: +(Dodge x 2) + 3 to every defense roll,
// full for 1 s, then -1 every 0.5 s. Knocked down, pushed or Detained ends it.
export const GUARD_RULES = { prepSeconds: 0.1, execSeconds: 5, recoverySeconds: 0, perDodge: 2, flat: 3, fullSeconds: 1, dropEvery: 0.5 };
// Counterattack (Jason): a buff to Guard Up. A melee attack that critically
// fails against you while you guard: Guard Up ends, you act at once, and if
// you start with a melee attack everyone else's ATB freezes for 3 s (you
// can't move until it ends).
// Jason: "while time is frozen, character gets +4 to-hit with actions".
export const COUNTER_RULES = { freezeSeconds: 3, toHit: 4, meleeActions: ["punch", "slash"], meleeKinds: ["punch", "melee"] };
export const DISARM_RULES = { defenseBonus: 2 };
export const TACKLE_RULES = { needsSkill: "Brawn", needsLevel: 2, proneMeleeDefense: -4, standSeconds: 1, poiseCost: 2 };

// Going prone on purpose (Jason, 2026-11-29): the "Prone" action unlocks at
// DEX Rating 3 and takes 1 s (counts as Recovery). Shooting a prone target
// from gunMinDistance hexes or farther: gunToHit (Jason approved the numbers).
// A prone shooter's bonus is the gun's own stat, `proneToHit` (Jason: "The
// sniper bonuses will be listed with the sniper rifles when i make stats for
// them"); no gun has one yet.
export const PRONE_RULES = { unlockDEX: 3, dropSeconds: 1, gunMinDistance: 3, gunToHit: -2 };
// Options shown beside a defeated (prone) character in the same hex.
export const PRONE_ACTIONS = ["Carry Body", "Loot"];

// What a player's own sheet shows by INT Rating (Jason, 2026-11-29: "the
// vitals tab shows too much information for a character of INT1"). Below
// these, the box (or its text) isn't shown. The GM and Explore Features see
// everything.
// The Exertion box itself shows as soon as the character has Exertion (it
// comes with Willpower); INT 4 adds its numbers and text (Jason, 2026-11-29:
// "INT unlocks the metadata (small text)"). Everything moved up one INT on 2026-12-13.
export const SHEET_REVEAL = { moveText: 4, exertion: 4, decision: 5, command: 5, hpText: 6 };
// The Abilities tab (Jason, 2026-11-29: "INT1 would only show the stopwatch,
// with the words Punch and Move ... by INT4 all the data would be shown"):
// now INT 1-2 names and stopwatches; INT 3 the times; INT 4 To-Hit, Damage and
// the other rows; INT 5 every explanation. The point math and the damage-multiplier
// formula wait for INT 7 (Jason, 2026-12-13; engine/insight.js).
export const ABILITIES_REVEAL = { times: 3, rows: 4, all: 5 };

export const ATTRIBUTES = ["STR", "DEX", "HTH", "WIL", "INT", "PER", "CHA", "REA"];
export const ATTRIBUTE_NAMES = {
  STR: "Strength", DEX: "Dexterity", HTH: "Health", WIL: "Willpower",
  INT: "Intellect", PER: "Perception", CHA: "Charm", REA: "Reaction",
  NUL: "Null",
};
// Null (Jason, 2026-12-06): the hidden 9th Attribute, revealed by Ghost Eyes. Not one of the eight: no Skills,
// no universal Abilities*, not in the Well Rounded total. Rolled for anything Ghost Eyes related.
export const NULL_ATTR = "NUL";
export const attributeKeys = (c) => (c?.attributes?.NUL ? [...ATTRIBUTES, NULL_ATTR] : ATTRIBUTES);

// 35 distinct Skills (Poise was folded into Composure, Jason 2026-11-28). Melee and Firearms are listed under two families but
// always roll DEX.
export const SKILLS = {
  STR: ["Brawn", "Break Free", "Melee"],
  DEX: ["Composure", "Disarm", "Firearms", "Melee", "Stealth", "Thievery"],
  HTH: ["Athletics", "Resist Death"],
  WIL: ["Resilience", "Self-Control"], // Resilience was Health until Jason, 2026-12-23
  INT: ["Computers", "Creativity", "Initiative", "Mathematics", "Mechanics", "Medical", "Navigate", "Ordnance", "Psychology", "Technology"],
  PER: ["Awareness", "Firearms", "Intuition", "Investigate"],
  CHA: ["Animal Ken", "Deceive", "Disguise", "Gambling", "Incognito", "Intimidate", "Persuade", "Teaching"],
  REA: ["Dodge", "Vehicles"],
};

export const ALL_SKILLS = [...new Set(Object.values(SKILLS).flat())].sort();
// Skills of Null (Jason, 2026-12-23): each comes at level 1 with the Ghost Eyes Ability of the same name, never any other
// way, and only adds to Null rolls. Kept out of ALL_SKILLS so creation, NPCs and the "learn a Skill" list never show them.
export const NULL_SKILLS = { "ge:digital-invisibility": "Digital Invisibility", "ge:reality-bending": "Reality Bending" };
// The same for one that isn't Null's (engine/secretballs.js). Never shown to anyone who doesn't have it.
export const SECRET_SKILLS = { telepathy: "Telepathy" };
export const EVERY_SKILL = [...ALL_SKILLS, ...Object.values(NULL_SKILLS), ...Object.values(SECRET_SKILLS)];
