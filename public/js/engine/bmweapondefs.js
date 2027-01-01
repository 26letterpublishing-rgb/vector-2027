// Black Market weapons (Jason's design sheet, 2026-12-02 / 2026-12-06): the
// stats, as data. Pure data with no imports, so config.js can add them to
// WEAPONS without an import loop. The rules that go with them (Amp, Lock,
// Tag, Sweep, Nanites, mines, the Erasure Beam's charge...) live in
// engine/bmweapons.js. Claude Code's readings are marked * (DECISIONS.md,
// "Black Market weapons, built").
//
// Extra fields (besides the usual WEAPONS ones):
//   blackMarket  true: a Black Market weapon (Yomi, dealers, Amp)
//   yomi         its Black Market price
//   amp          "milestone" (×1 + 0.1 per Milestone the owner has), a fixed
//                number, or null (no Amp of its own)
//   battery      no ammo: the magazine is full at the start of every fight
//                and can't be reloaded (Ray-9, Heliostat, Thunderclap)
//   leash        Lock: an aimed shot locks on; locked shots can't be Dodged
//   hound        Tag: a hit marks the target; shots at them curve round cover
//   critFire     a critical hit sets the target On Fire
//   sweep        { targets, within, toHit }: one beam across several targets
//   maxRange     can't fire at anyone farther (hexes)
//   sonic        Shockwave: Staggers, pushes 1 hex per 10 damage, opens doors
//   nanites      { every, die, max }: the damage grows on its own
//   xray         X-Ray Scope: through walls while Aiming, within this many hexes
//   beam         a target who stays in the line for the whole charge can't Dodge
//   erase        anyone it takes out leaves nothing behind
//   burnSeconds  every blast hex burns this long
//   swarm        { volleys, per, degrees }: mini-rockets over a cone
//   flow         { die, max }: each hit in a row adds a die to the next swing
//   deflect      +Defense against melee while held
//   cutsWalls    slashes through doors and 1-hex walls (and cuts a hole)
//   mine         set on your hex, arms later, goes off when someone comes near

const P = (prep, exec, rec, skill = "Firearms") => ({
  preparation: { base: prep, attribute: "DEX", skill },
  execution: { base: exec, attribute: "PER", skill },
  recovery: { base: rec, attribute: "REA", skill: "Composure" },
});
const MELEE = (prep, exec, rec) => ({
  preparation: { base: prep, attribute: "DEX", skill: "Melee" },
  execution: { base: exec, attribute: "STR", skill: "Melee" },
  recovery: { base: rec, attribute: "REA", skill: "Composure" },
});
const pistol = (s) => ({ kind: "gun", carry: "hip", hands: 1, oneHandMod: 0, twoHandBonus: 0, damageAttribute: "PER", blackMarket: true, amp: "milestone", ...s });
const long = (s) => ({ kind: "gun", carry: "back", hands: 2, oneHandMod: 0, twoHandBonus: 0, damageAttribute: "PER", blackMarket: true, amp: "milestone", ...s });
const d = (n, sides) => Array(n).fill(sides);

export const BM_AMP_ROUNDS = 1.25; // Amp rounds: a fixed ×1.25 (they multiply with a weapon's own Amp)
export const BM_AMP_PER_MILESTONE = 0.1;
export const BM_ARSENAL_AMP = 1.5; // Black Market Arsenal (Black Courier): Amp ×1.5 (multiplies, like every Amp)

// Ammo types the Black Market weapons add (config.js AMMO). BAT is a weapon's
// own battery: never sold, never reloaded.
export const BM_AMMO = { DRT: "Needler Darts", CEL: "Power Cells", WHD: "Warheads", MRS: "Mini-Rockets", BAT: "Battery" };
// Amp rounds (×1.25): an ammo type of their own for every ammo type a Black
// Market weapon uses (AMP-<type>), loaded like any other ammo*.
const AMP_OF = { PST: "Pistol Ammo", RFL: "Rifle Ammo", FUL: "Fuel Canisters", GL: "40 mm Grenades", DRT: "Needler Darts", CEL: "Power Cells", WHD: "Warheads", MRS: "Mini-Rockets" };
for (const [type, name] of Object.entries(AMP_OF)) BM_AMMO[`AMP-${type}`] = `Amp ${name}`;

// What the Black Market lists for them (blackmarket.js BM_ITEMS): the
// weapons, their ammo (Warheads 50 Yomi each, Jason; the rest *), and a box
// of Amp rounds for each ammo type (prices *).
// Ammo rows: [id, ammo type, rounds, Yomi].
const BM_AMMO_BOXES = [["ammo-drt", "DRT", 12, 6], ["ammo-cel", "CEL", 3, 15], ["ammo-whd", "WHD", 1, 50], ["ammo-mrs", "MRS", 36, 20]];
const BM_AMP_BOXES = [["amp-pst", "PST", 12, 8], ["amp-rfl", "RFL", 20, 10], ["amp-ful", "FUL", 5, 8], ["amp-gl", "GL", 4, 10], ["amp-drt", "DRT", 12, 10], ["amp-cel", "CEL", 3, 25], ["amp-whd", "WHD", 1, 75], ["amp-mrs", "MRS", 36, 30]];

export const BM_WEAPONS = {
  "leash-smart-pistol": pistol({ id: "leash-smart-pistol", name: "Leash Smart Pistol", type: "Pistol", yomi: 60,
    ammo: "PST", toHit: 1, range: 6, aimBonus: 1, damageDice: d(2, 8), magazine: 12, leash: true, phases: P(2, 0.5, 1.5),
    special: "Lock: Aim at least once and the shot locks on. While you keep line of sight, your shots at them can't be Dodged. Losing sight drops the lock." }),
  "bloodhound-rifle": long({ id: "bloodhound-rifle", name: "Bloodhound Rifle", type: "Rifle", yomi: 90,
    ammo: "RFL", toHit: 1, range: 12, aimBonus: 2, damageDice: d(2, 10), magazine: 10, hound: true, phases: P(4, 1, 2),
    special: "Tag: a hit marks the target for the fight. Your shots at a marked target curve around cover and corners (not through walls)." }),
  "ray9-laser-pistol": pistol({ id: "ray9-laser-pistol", name: "Ray-9 Laser Pistol", type: "Pistol", yomi: 45,
    ammo: "BAT", battery: true, toHit: 2, range: 8, aimBonus: 1, damageDice: d(2, 8), magazine: 20, critFire: true, phases: P(1.5, 0.5, 1),
    special: "No ammo: 20 shots per fight, then too hot to fire until the fight ends. A critical hit sets the target On Fire." }),
  "heliostat-laser-rifle": long({ id: "heliostat-laser-rifle", name: "Heliostat Laser Rifle", type: "Rifle", yomi: 120,
    ammo: "BAT", battery: true, toHit: 2, range: 18, aimBonus: 2, damageDice: d(3, 8), magazine: 15, piercing: true, critFire: true,
    sweep: { targets: 3, within: 2, toHit: -2 }, phases: P(3, 1, 2),
    special: "Piercing. Sweep: one beam across up to 3 targets within 2 hexes of each other, a roll for each at −2. A critical hit sets the target On Fire. No ammo: 15 shots per fight." }),
  // Three modes: the Pulse is the rifle itself; Flame and Grenade are its own
  // "underbarrel" guns (like the Two-Way Grenade Rifle's launcher), so
  // switching is just picking one. Ammo: Rifle Ammo, Fuel, 40 mm Grenades*.
  "hydra-pattern-rifle": long({ id: "hydra-pattern-rifle", name: "Hydra Pattern Rifle", type: "Rifle", yomi: 160,
    ammo: "RFL", toHit: 1, range: 10, aimBonus: 1, damageDice: d(1, 10), magazine: 40,
    auto: { bursts: 3, rounds: 4, recoveryFactor: 1 }, split: 2, underbarrel: ["hydra-flame", "hydra-grenade"], phases: P(2.5, 0.5, 1.5),
    special: "Three modes, switching is free. Pulse: Full Auto, 3 bursts of 4 split among up to 2 targets in a 60° cone. Flame: everyone in a 2-hex cone, sets them On Fire. Grenade: fired at a hex, can't be Dodged, blast 1 hex (full / half)." }),
  "hydra-flame": long({ id: "hydra-flame", name: "Hydra · Flame", type: "Rifle", hands: 0, parent: "hydra-pattern-rifle",
    ammo: "FUL", toHit: 1, range: 0, aimBonus: 0, damageDice: d(2, 6), magazine: 5, cone: { hexes: 2, degrees: 60 }, fire: true, phases: P(2.5, 0.5, 1.5),
    special: "The Hydra's Flame mode: everyone in a 60° cone up to 2 hexes, one damage roll, each Dodges; sets them On Fire." }),
  "hydra-grenade": long({ id: "hydra-grenade", name: "Hydra · Grenade", type: "Rifle", hands: 0, parent: "hydra-pattern-rifle",
    ammo: "GL", toHit: 1, range: 8, aimBonus: 1, damageDice: d(3, 6), magazine: 4, splash: { shares: [1, 0.5] }, hexLabel: "Fire Grenade",
    skill: "Ordnance", phases: P(2.5, 0.5, 1.5, "Ordnance"),
    special: "The Hydra's Grenade mode: fired at a hex, can't be Dodged, blast 1 hex (full / half)." }),
  "thunderclap-sonic-shotgun": long({ id: "thunderclap-sonic-shotgun", name: "Thunderclap Sonic Shotgun", type: "Shotgun", yomi: 90,
    ammo: "BAT", battery: true, toHit: 0, range: 0, aimBonus: 0, maxRange: 2,
    spread: [{ dice: d(3, 8), toHit: 0 }, { dice: d(2, 8), toHit: 0 }, { dice: d(1, 8), toHit: 0 }], damageDice: d(3, 8), magazine: 6, sonic: true, phases: P(2, 1, 2),
    special: "Same hex 3d8, 1 away 2d8, 2 away 1d8 (no farther). Shockwave: anyone hit is Staggered and pushed 1 hex per 10 damage (at least 1). Blows doors open. No shells: 6 blasts per fight." }),
  "creeper-needler": pistol({ id: "creeper-needler", name: "Creeper Needler", type: "Pistol", yomi: 110,
    ammo: "DRT", toHit: 1, range: 6, aimBonus: 1, damageDice: d(1, 6), magazine: 6, nanites: { every: 5, die: 6, max: 6 },
    ambush: true, silenced: true, phases: P(1.5, 0.5, 1),
    special: "Nanites: every 5 s the target takes more damage, one die more each time (1d6, 2d6, 3d6, up to 6d6), until the fight ends or someone passes a Medical check on them. Silent." }),
  wallwalker: long({ id: "wallwalker", name: "Wallwalker", type: "Sniper Rifle", yomi: 300, amp: 1.5,
    ammo: "CEL", toHit: 0, range: 25, aimBonus: 3, damageDice: d(4, 12), magazine: 3, piercing: true, xray: 25, phases: P(10, 1, 3),
    special: "X-Ray Scope: while Aiming, you see everyone within 25 hexes through walls. Shots pass through every wall and door without making a hole. Piercing. 10 s charge." }),
  "erasure-beam": long({ id: "erasure-beam", name: "Erasure Beam", type: "Heavy", yomi: 350, amp: 2,
    ammo: "CEL", toHit: 2, range: 10, aimBonus: 1, damageDice: d(6, 10), magazine: 2, beam: true, erase: true,
    skill: "Ordnance", phases: P(15, 1, 4, "Ordnance"),
    special: "15 s charge. A target who stays in the beam's line for the whole charge can't Dodge. Anyone it takes out leaves nothing behind: no body to Carry or Loot." }),
  "sunrise-launcher": long({ id: "sunrise-launcher", name: "Sunrise Launcher", type: "Rocket Launcher", yomi: 500, amp: null,
    ammo: "WHD", toHit: -5, range: 8, aimBonus: 1, damageDice: d(16, 12), magazine: 1, minHex: 4,
    splash: { shares: [1, 0.8, 0.6, 0.4, 0.2] }, burnSeconds: 30, skill: "Ordnance", phases: P(30, 3, 10, "Ordnance"),
    special: "Fired at a hex at least 4 away, can't be Dodged; a miss drifts. Blast: full, 80%, 60%, 40%, 20%, pushing people back. Every blast hex burns for 30 s." }),
  // Not carried in a holster: a Bag item, set with the Set Mine action.
  "widowmaker-mine": { id: "widowmaker-mine", name: "Widowmaker Mine", type: "Mine", kind: "mine", carry: "bag", hands: 0, oneHandMod: 0, twoHandBonus: 0,
    blackMarket: true, yomi: 40, amp: "milestone", toHit: 0, damageDice: d(8, 10), damageAttribute: "INT",
    splash: { shares: [1, 0.5, 0.25] }, noPush: true, skill: "Ordnance",
    mine: { setSeconds: 3, armSeconds: 5, trigger: 1 },
    phases: { preparation: { base: 3, attribute: "DEX", skill: "Ordnance" }, execution: { base: 0, attribute: "DEX", skill: "Ordnance" }, recovery: { base: 0, attribute: "REA", skill: "Composure" } },
    special: "Set it on your hex (3 s). It arms 5 s later and only you can see it. Anyone who steps on or next to it, friend or foe, sets it off: no Dodge. Blast 2 hexes: full / half / quarter. Single use." },
  "hum-blade": { id: "hum-blade", name: "Hum Blade", type: "Melee", kind: "melee", carry: "sheath", hands: 2, oneHandMod: 0, twoHandBonus: 0,
    blackMarket: true, yomi: 150, amp: null, toHit: 2, reach: 1, damageDice: d(3, 12), damageAttribute: "STR",
    piercing: true, cutsWalls: true, deflect: 3, flow: { die: 12, max: 3 }, phases: MELEE(1, 0.5, 1.5),
    special: "Piercing. Cuts through doors and 1-hex walls in one swing. Deflect: +3 Defense against melee while you hold it. Flow: each hit in a row adds 1d12 to your next swing, up to +3d12; a miss resets it." },
  "hornet-swarm": long({ id: "hornet-swarm", name: "Hornet Swarm", type: "Heavy", yomi: 220,
    ammo: "MRS", toHit: -1, range: 9, aimBonus: 0, damageDice: d(2, 6), magazine: 36, roundsPerShot: 12, reloadFactor: 10 / 6,
    splash: { shares: [1, 0.5] }, noBreach: true, deploy: 5, hexLabel: "Fire Swarm", swarm: { volleys: 3, per: 4, degrees: 60 },
    skill: "Ordnance", phases: P(3, 1, 2, "Ordnance"),
    special: "Deploy (5 s) on your hex. Each shot fires 3 volleys of 4 mini-rockets at hexes in a 60° cone; each lands like a small rocket (no Dodge, blast full / half). You can't move while it's set up. 12 rockets a shot; 10 s reload." }),
};

// The weapons sold on the Black Market (not the Hydra's modes).
export const BM_WEAPON_IDS = Object.values(BM_WEAPONS).filter((w) => w.yomi).map((w) => w.id);

export const BM_SHOP_ITEMS = [
  ...BM_WEAPON_IDS.map((id) => { const w = BM_WEAPONS[id]; return { id, name: w.name, price: w.yomi, text: w.special, kind: "weapon", weapon: id }; }),
  ...BM_AMMO_BOXES.map(([id, ammo, rounds, price]) => ({ id, name: rounds === 1 ? `${BM_AMMO[ammo].replace(/s$/, "")} (${ammo})` : `${BM_AMMO[ammo]} (${ammo}) ×${rounds}`, price, kind: "ammo", ammo, rounds,
    text: rounds === 1 ? `One ${BM_AMMO[ammo].replace(/s$/, "").toLowerCase()}.` : `A box of ${rounds} ${BM_AMMO[ammo].toLowerCase()}.` })),
  ...BM_AMP_BOXES.map(([id, type, rounds, price]) => ({ id, name: `Amp Rounds: ${AMP_OF[type]} (${type}) ×${rounds}`, price, kind: "ammo", ammo: `AMP-${type}`, rounds,
    text: `${rounds} rounds of ${AMP_OF[type]} that hit ×${BM_AMP_ROUNDS} harder (on top of a weapon's own Amp). A Reload loads them first.` })),
];
