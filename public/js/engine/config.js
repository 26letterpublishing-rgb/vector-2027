// Every tunable number in one place. Rules read from here so a balance change
// is a one-line edit. See DECISIONS.md for where each value came from.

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
    // Fastest any single phase can be. Raised from 0.01 s to 0.1 s on 2026-11-28.
    minimumSeconds: 0.1,
  },

  // Movement: Move Speed = ceil(DEX / 2) + Athletics. A full Move Speed of
  // hexes takes this many combat seconds (Spaceship Architect's 3N/M rule).
  secondsPerMoveSpeed: 3,
  // Stopping a move early leaves Decision at 99%.
  stopMoveDecisionPercent: 99,

  // Exertion maximum = base + floor(WIL / perWillpower).
  exertion: { base: 1, perWillpower: 2, dieSides: 12 },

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
      recovery: { base: 1.0, attribute: "REA", skill: "Poise" },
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
};

// Same-hex options that appear in naked combat but have no rules yet.
export const COMING_SOON_ACTIONS = ["Detain", "Tackle"];
// Options shown beside a defeated (prone) character in the same hex.
export const PRONE_ACTIONS = ["Carry Body", "Loot"];

export const ATTRIBUTES = ["STR", "DEX", "HTH", "WIL", "INT", "PER", "CHA", "REA"];
export const ATTRIBUTE_NAMES = {
  STR: "Strength", DEX: "Dexterity", HTH: "Health", WIL: "Willpower",
  INT: "Intellect", PER: "Perception", CHA: "Charm", REA: "Reaction",
};

// 36 distinct Skills. Melee and Firearms are listed under two families but
// always roll DEX.
export const SKILLS = {
  STR: ["Brawn", "Break Free", "Melee"],
  DEX: ["Composure", "Disarm", "Firearms", "Melee", "Stealth", "Thievery"],
  HTH: ["Athletics", "Resilience", "Resist Death"],
  WIL: ["Self-Control"],
  INT: ["Computers", "Creativity", "Initiative", "Mathematics", "Mechanics", "Medical", "Navigate", "Ordnance", "Psychology", "Technology"],
  PER: ["Awareness", "Firearms", "Intuition", "Investigate"],
  CHA: ["Animal Ken", "Deceive", "Disguise", "Gambling", "Incognito", "Intimidate", "Persuade", "Teaching"],
  REA: ["Dodge", "Poise", "Vehicles"],
};

export const ALL_SKILLS = [...new Set(Object.values(SKILLS).flat())].sort();
