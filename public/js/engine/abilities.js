// Abilities (Jason, 2026-11-28): after each Milestone the player is offered
// three random Abilities (or the XP). The draw is a weighted lottery: every
// Ability the character qualifies for puts "balls" in, and raising an
// Attribute adds balls to that Attribute's Abilities, so a player can load the
// draw toward the build they want ("Character Sheet and Attribute Unlocks
// r112526": "Deliberate investment in an Attribute can load the weighted ball
// system toward a desired Aspect"). An Ability already owned leaves the lottery.
//
// Pure functions only: no randomness except through the rng passed in.
import { ATTRIBUTES, MINI_RULES, NULL_ATTR, attributeKeys } from "./config.js";
import { BALL_2, BALL_3, BALL_4, BALL_5, BALL_7, BALL_9, BALL_10, BALL_11, BALL_12, BALL_13, BALL_14, BALL_15, BALL_16, CUE, POOL, isPoolBall, partyMastery, poolBallsOut } from "./poolballs.js";
import { EARTH, EARTH_RULES } from "./earth.js";
import { FULL_MOON, MOON } from "./moon.js";
import { LOGO_BALL, SECRETS, TELEPATHY } from "./secretballs.js";
import { GOLDEN_TOKEN, TOKEN_RULES } from "./goldentoken.js";
import { PLANETS, PLANET_NEEDS } from "./planets.js";
import { BOWLING, BOWLING_BALL } from "./bowlingball.js";
import { MARBLE, MARBLE_RULES } from "./marble.js";
import { SOCCER, SOCCER_BALL } from "./soccerball.js";
import { ECLIPSE, SOLAR_ECLIPSE } from "./eclipse.js";
import { BASE, BASE_BALL } from "./baseball.js";
import { EYE, EYE_BALL } from "./eyeball.js";
import { SIX, SIX_BALL } from "./sixball.js";
import { EIGHT, MAGIC_8, eightOn, eightRoll, revCost, revGain } from "./magic8.js";
import { autoReverence } from "./revglitch.js";
import { CLASSES, ALL_CLASS_NAMES, RACES } from "./creation.js";
import { attributeRating, skillLevel, dieUp, rollingDice, canAim } from "./rules.js";
import { REAL_CLASS_ABILITIES, GHOST_EYES, CLASS_BONUS, GHOST_HIGH_BALLS } from "./classabilities.js";
import { cyberCount, characterMilestones } from "./cybernetics.js";
import { milestonesEarned } from "./network.js";

// The universal Abilities: one of each per Attribute. balls[rating] = how many
// balls it has at that Attribute Rating (ratings above the last listed keep
// the max).
export const UNIVERSAL = {
  fusion: {
    title: "Die Fusion",
    text: "Pairs of matching dice fuse into a single die worth both (two 5s → one 10).",
    balls: { 6: 1, 7: 2, 8: 4, 9: 8, 10: 16 },
  },
  explode: {
    title: "Dice Explosions!",
    text: "A die that rolls its max sprouts a new die one size bigger (up to a d20). The new die joins the pool.",
    balls: { 13: 1, 14: 2, 15: 4, 16: 8 },
  },
  mastery: {
    title: "Mastery!",
    // Jason, 2026-12-22: it unlocks buying d12s instead of making every die bigger; balls 1, 2, 4, 8, 16 ("It keeps it consistent").
    text: "You can grow this Attribute's d10s into d12s for 12 XP each: one for each Milestone's XP you take.",
    balls: { 12: 1, 13: 2, 14: 4, 15: 8, 16: 16 },
  },
};

// Universal Abilities that come from a Skill (Jason, 2026-11-28). Balls by
// Skill level; `requires` is the Attribute Ratings needed to be in the draw
// at all. `attr` colours its card (the multiplier it powers up).
export const POWER_PER_EXERTION = 0.5;
export const SKILL_ABILITIES = {
  "broken-vessel": {
    title: "Broken Vessel Shot", skill: "Firearms", attr: "PER", requires: { PER: 3, DEX: 3 },
    balls: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16 },
    text: "When you're about to roll a gun's damage, spend Exertion for a damage multiplier of its own: ×1.5 for 1 point, +0.5 more per point. Not for rocket launchers.",
  },
  "mega-melee": {
    title: "Mega-Power Melee", skill: "Melee", attr: "STR", requires: { STR: 3, DEX: 3 },
    balls: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16 },
    text: "When you're about to roll Punch or melee weapon damage, spend Exertion for a damage multiplier of its own: ×1.5 for 1 point, +0.5 more per point.",
  },
  // Balls by DEX Rating (`rating` instead of `skill`).
  stagger: {
    title: "Stagger", rating: "DEX", attr: "DEX", requires: {},
    balls: { 4: 1, 6: 2, 8: 4, 10: 8, 12: 16 },
    text: "Your critical Melee hits (Punch or blade) stagger the target: their stopwatch, or Decision meter, stops for 2 seconds.",
  },
  // Jason: "Composure is the skill name. Poise is the points name."
  poise: {
    title: "Poise Under Pressure", skill: "Composure", attr: "DEX", requires: {},
    balls: { 2: 1, 3: 4, 4: 8, 5: 16, 6: 32 },
    text: "1 Poise point per 2 levels of Composure, full again every fight. You get 1 back every 30 seconds of fight time. Spend one to ignore a Stagger or an interrupt, or after a failed Dodge to cancel the damage multiplier from your stopwatch phase.",
  },
};
SKILL_ABILITIES.momentum = {
  title: "Momentum Attack", rating: "DEX", attr: "DEX", requires: {}, requiresSkills: { Athletics: 3 },
  balls: { 6: 1, 8: 2, 10: 4, 12: 8, 14: 16 },
  text: "Move, then Punch or Slash as your very next action: a damage multiplier of its own, +0.25 for each hex that Move covered (×1.25 for 1 hex, ×2 for 4; up to your Move Speed in hexes).",
};
SKILL_ABILITIES.sprint = {
  title: "Sprint", skill: "Athletics", attr: "HTH", requires: {},
  balls: { 3: 1, 4: 2, 5: 4, 6: 8 },
  text: "A Sprint button next to Move: a 2 s run-up, then ×1.8 Move Speed, with +2 to Dodge while running. During your next action's Recovery you keep going the same way at your normal Move Speed.",
};
// Death saves (Jason, 2026-12-11; engine/deathsave.js). Names are placeholders until Jason names them.
SKILL_ABILITIES["stubborn-pulse"] = {
  title: "Stubborn Pulse", skill: "Resist Death", attr: "HTH", requires: {},
  balls: { 1: 6 },
  text: "Your death save difficulties are reduced by 5.",
};
SKILL_ABILITIES["long-fade"] = {
  title: "Long Fade", skill: "Resist Death", attr: "HTH", requires: {}, requiresSkills: { "Resist Death": 3 },
  balls: { 3: 4 },
  text: "You hold on longer: your death save comes after 60 seconds instead of 20 (still 1 second sooner for every death save you've rolled before).",
};
// Animal Ken (Jason, 2026-12-11: "making it so animals never attack you. Animal Ken 3, 2 balls. It also says you
// gain 1 reverence for each new animal you pet"). Roleplay: the GM runs it and gives the Reverence.
SKILL_ABILITIES["calm-beast"] = {
  title: "Calm Beast", skill: "Animal Ken", attr: "CHA", requires: {}, requiresSkills: { "Animal Ken": 3 },
  balls: { 3: 2 },
  text: "Animals never attack you: guard dogs, police K9s and wild animals all leave you alone. Gain 1 Reverence for each new animal you pet.",
};
// Teaching (Jason, 2026-12-11): "Teaching - 4 new ability 1 ball. Each Milestone a random PC gets +1 to a random
// skill you have higher than them." (engine/teaching.js). Jason kept the name.
SKILL_ABILITIES.mentor = {
  title: "Mentor", skill: "Teaching", attr: "CHA", requires: {}, requiresSkills: { Teaching: 4 },
  balls: { 4: 1 },
  text: "Every Milestone, a random PC in your party gets +1 to a random Skill you have higher than they do.",
};
// Sprint (Jason, 2026-11-28).
export const SPRINT = { prepSeconds: 2, speed: 1.8, dodge: 2 };

// Damage dice Abilities (Jason approved, 2026-11-28; the "Damage Dice
// Abilities" sheet). Balls cap at 8. `needs` (optional): owning another
// Ability first, as words for the card and a test.
Object.assign(SKILL_ABILITIES, {
  carnage: {
    title: "Carnage", rating: "DEX", attr: "DEX", requires: {},
    balls: { 6: 1, 8: 2, 10: 4, 12: 8 },
    text: "For every 5 points your To-Hit beats the Dodge, add 1 more weapon damage die (the size of the weapon's biggest die). A rocket counts how far it beats the number it needs to land.",
  },
  shrapnel: {
    title: "Shrapnel", skill: "Ordnance", attr: "PER", requires: {},
    needs: (c) => ownsAbility(c, "explode:DEX"), needsText: "DEX Dice Explosions!",
    balls: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16, 7: 32 },
    text: "Each die that explodes on your To-Hit roll adds 1 more damage die.",
  },
  shatterpoint: {
    title: "Shatterpoint", skill: "Mathematics", attr: "INT", requires: {},
    needs: (c) => ownsAbility(c, "fusion:DEX"), needsText: "DEX Die Fusion",
    balls: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16, 7: 32 },
    text: "Fused dice on To-Hit rolls add +1d20 to your damage.",
  },
  "wm-melee": {
    title: "Melee Weapon Mastery", skill: "Melee", attr: "STR", requires: {},
    balls: { 4: 1, 5: 2, 6: 4, 7: 8 },
    text: "Melee damage dice (a blade's, and Punch's STR dice) are one size bigger, never past d12. Dice added to a melee attack grow too.",
  },
  "wm-firearms": {
    title: "Firearms Weapon Mastery", skill: "Firearms", attr: "PER", requires: {},
    balls: { 4: 1, 5: 2, 6: 4, 7: 8 },
    text: "Gun damage dice are one size bigger, never past d12 (not the Rocket Launcher, an Ordnance weapon). Dice added to a shot grow too.",
  },
  // Brutal Dice became two Abilities (Jason, 2026-12-13): one fuses damage dice, one explodes them. STR or PER; their
  // balls add up. splitBrutal (creation.js) gives both to anyone who had Brutal Dice.
  "brutal-fusion": {
    title: "Brutal Fusion", attr: "STR", requires: {},
    needs: (c) => ["fusion:STR", "fusion:PER"].some((id) => ownsAbility(c, id)), needsText: "STR or PER Die Fusion",
    sources: ["STR", "PER"].map((rating) => ({ rating, balls: { 9: 1, 11: 2, 13: 4, 15: 8 } })),
    text: "Your damage dice fuse: a matching pair becomes one die that counts double (5 + 5 → 20).",
  },
  "brutal-explosions": {
    title: "Brutal Explosions", attr: "STR", requires: {},
    needs: (c) => ["explode:STR", "explode:PER"].some((id) => ownsAbility(c, id)), needsText: "STR or PER Dice Explosions!",
    sources: ["STR", "PER"].map((rating) => ({ rating, balls: { 9: 1, 11: 2, 13: 4, 15: 8 } })),
    text: "Your damage dice explode: a die on its max adds a new die one size bigger to the damage (up to a d20).",
  },
  cascade: {
    title: "Critical Cascade", rating: "CHA", attr: "CHA", requires: {},
    balls: { 6: 1, 8: 2, 10: 4, 12: 8 },
    text: "A critical hit rolls twice as many damage dice (every die, added ones included), on top of the ×2 Critical multiplier.",
  },
});
// Small, everyday Abilities (Jason, 2026-11-29: "lots of 'meh' abilities in
// the roster ... little abilities that players see often at early levels").
// Their balls come from several sources that add up: `sources`, each an
// Attribute Rating or a Skill level with its own table.
Object.assign(SKILL_ABILITIES, {
  "quick-change": {
    title: "Quick Change", attr: "CHA", requires: {},
    sources: [{ rating: "CHA", balls: { 3: 1, 4: 2 } }, { skill: "Disguise", balls: { 1: 1, 2: 2, 3: 4 } }, { skill: "Incognito", balls: { 1: 1, 2: 2, 3: 4 } }],
    text: "Putting on or taking off armor mid-fight takes 5 seconds instead of 10.",
  },
  adrenaline: {
    title: "Adrenaline", attr: "WIL", requires: {},
    sources: [{ rating: "WIL", balls: { 3: 1, 4: 2 } }, { skill: "Self-Control", balls: { 1: 1, 2: 2, 3: 4 } }],
    text: "Gain +2 Exertion at the start of each fight (never past your maximum).",
  },
  // Jason, 2026-12-13. *A turn starts when the Decision meter fills (not straight after a Move).
  "adrenaline-2": {
    title: "Adrenaline II", attr: "WIL", requires: {},
    needs: (c) => ownsAbility(c, "adrenaline"), needsText: "Adrenaline",
    sources: [{ rating: "WIL", balls: { 6: 1, 8: 2 } }, { skill: "Self-Control", balls: { 2: 1, 3: 2, 4: 4 } }],
    text: "In a fight, gain 1 Exertion back every time your Decision meter fills and your turn starts (never past your maximum).",
  },
  "practice-roll": {
    title: "Practice Roll", attr: "CHA", requires: {},
    sources: [{ rating: "CHA", balls: { 4: 1, 5: 2 } }, { skill: "Gambling", balls: { 1: 1, 2: 2, 3: 4 } }, { skill: "Mathematics", balls: { 1: 1, 2: 2, 3: 4 } }],
    text: "The first time each session you spend Reverence to reroll a check (To-Hit, Dodge or a GM's check), it costs 1 instead of 2.",
  },
  sidestep: {
    title: "Sidestep", attr: "REA", requires: {},
    sources: [{ rating: "REA", balls: { 4: 1, 5: 2, 6: 4, 8: 8 } }, { skill: "Composure", balls: { 1: 1, 2: 2, 3: 4 } }],
    text: "After you Dodge an attack, you may hop 1 hex in any direction at once. Your stopwatch and action carry on.",
  },
});
// Energy and Energy II (Jason, 2026-11-29; "Energy 1" renamed "Energy"):
// +1 Max Exertion each (rules.js exertionMax). Energy II needs Energy.
SKILL_ABILITIES.energy = {
  title: "Energy", attr: "WIL", requires: {},
  // Not in the draw until Willpower (and so Exertion) is found (Jason: "Wait for Willpower").
  needs: (c) => Boolean(c?.attributes?.WIL?.visible), needsText: "Willpower",
  sources: [{ rating: "WIL", balls: { 4: 1, 5: 2, 6: 4, 7: 8 } }, { skill: "Self-Control", balls: { 1: 1 } }, { skill: "Athletics", balls: { 1: 1 } }, { skill: "Brawn", balls: { 1: 1 } }],
  text: "Gain +1 Max Exertion.",
};
SKILL_ABILITIES["energy-2"] = {
  title: "Energy II", attr: "WIL", requires: {},
  needs: (c) => ownsAbility(c, "energy") && Boolean(c?.attributes?.WIL?.visible), needsText: "Energy",
  sources: [{ rating: "WIL", balls: { 5: 1, 6: 2, 7: 4, 8: 8 } }, { skill: "Self-Control", balls: { 2: 1 } }, { skill: "Athletics", balls: { 2: 1 } }, { skill: "Brawn", balls: { 2: 1 } }],
  text: "Gain another +1 Max Exertion.",
};
// Tanky (Jason, 2026-12-15): half Resilience (rounded down) joins the half Health die in the Threshold
// (rules.js tankyThreshold). In the draw from Resilience 2, where it first adds something. Resilience is a Willpower
// Skill since 2026-12-23; Tanky stays a Health Ability, as it raises the Threshold.
SKILL_ABILITIES.tanky = {
  title: "Tanky", attr: "HTH", requires: {},
  needs: (c) => skillLevel(c, "Resilience") >= 2 && Boolean(c?.attributes?.HTH?.visible), needsText: "Resilience 2 and Health", // (no Threshold while Health is hidden)
  sources: [{ skill: "Resilience", balls: { 1: 2, 2: 4, 3: 6, 4: 8 } }, { rating: "WIL", balls: { 2: 1, 3: 2, 4: 3 } }],
  text: "Your Resilience raises your Threshold: the more Resilience, the more damage each mark soaks up.",
};
// Guard Up (Jason, 2026-12-01; first called "Defense"): a combat action,
// 0.1 s Preparation, 5 s Execution, no Recovery (combat.js guardBonus). In
// every lottery from the start: 32 balls at the first Milestone, 2 fewer each
// Milestone after that, never below 6. character.milestonesSeen = Milestones
// already drawn, so the next draw is Milestone milestonesSeen + 1.
export const GUARD_BALLS = { first: 32, perMilestone: 2, min: 6 };
export const guardBallsAt = (milestone) => Math.max(GUARD_BALLS.min, GUARD_BALLS.first - GUARD_BALLS.perMilestone * (Math.max(1, milestone) - 1));
SKILL_ABILITIES["guard-up"] = {
  title: "Guard Up", attr: "REA", requires: {},
  ballsFor: (c) => guardBallsAt((c?.milestonesSeen || 0) + 1), tagText: "Every character",
  text: "A combat action: 0.1 s to raise your guard, then for 5 s add (Dodge × 2) + 3 to every defense roll. Full for 1 s, then −1 every 0.5 s. You can't do anything else while guarding; no Recovery afterwards. Being knocked down, pushed back or Detained ends it.",
};
// Counterattack (Jason): a buff to Guard Up. Needs Guard Up.
SKILL_ABILITIES.counterattack = {
  title: "Counterattack", attr: "REA", requires: {},
  needs: (c) => ownsAbility(c, "guard-up"), needsText: "Guard Up",
  sources: [{ skill: "Dodge", balls: { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16, 6: 32 } }, { rating: "REA", balls: { 10: 1, 11: 2, 12: 4, 13: 8, 14: 16 } }], // REA, not DEX: Dodge rolls REA (Jason, 2026-12-02)
  text: "While you Guard Up, a melee attack against you that critically fails lets you strike back: Guard Up ends and you act at once. Start with a melee attack and time freezes for everyone else for 3 s. Attack as much as you can meanwhile, but you can't move.",
};
// Mini Abilities (Jason, 2026-12-01: "a bunch of 'mini' abilities that are
// rare (2 balls) and have tiny effects ... that never changes"). Quick
// Recovery has 1. Each changes one rule (the effects live in combat.js and
// rules.js, numbers in config.js MINI_RULES).
SKILL_ABILITIES["committed"] = {
  title: "Committed", attr: "REA", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "You no longer get −2 Defense during Execution.",
};
SKILL_ABILITIES["quick-recovery"] = {
  title: "Quick Recovery", attr: "REA", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.quickRecoveryBalls, tagText: "Every character",
  text: "Caught in Recovery, your highest defense die is no longer set aside (the −2 still applies).",
};
SKILL_ABILITIES["coiled"] = {
  title: "Coiled", attr: "REA", requires: {}, mini: true, // REA like Dodge (Jason, 2026-12-02)
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "+2 Defense during Preparation.",
};
SKILL_ABILITIES["thick-hide"] = {
  title: "Thick Hide", attr: "HTH", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Hits on you during Preparation do ×1.25 damage instead of ×1.5.",
};
SKILL_ABILITIES["opportunist"] = {
  title: "Opportunist", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Your hits on someone in Recovery do ×2.25 damage instead of ×2.",
};
SKILL_ABILITIES["cool-head"] = {
  title: "Cool Head", attr: "INT", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "+8 seconds on your Command Window.",
};
SKILL_ABILITIES["slow-panic"] = {
  title: "Slow Panic", attr: "WIL", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "When your Command Window runs out, everyone else moves at 0.1× speed instead of 0.2×.",
};
SKILL_ABILITIES["first-off-the-line"] = {
  title: "First Off the Line", attr: "REA", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Your Decision meter starts every fight at 30% instead of 0%.",
};
SKILL_ABILITIES["kip-up"] = {
  title: "Kip-Up", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Stand Up works like a Move: when you're up, you act right away.",
};
SKILL_ABILITIES["hit-the-deck"] = {
  title: "Hit the Deck", attr: "DEX", requires: {DEX: 3}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Going Prone works like a Move: once you're down, you act right away.",
};
SKILL_ABILITIES["low-guard"] = {
  title: "Low Guard", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Being prone no longer lowers your Defense against melee.",
};
SKILL_ABILITIES["door-knocker"] = {
  title: "Door Knocker", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Closed doors cost you half the usual extra time.",
};
SKILL_ABILITIES["pack-mule"] = {
  title: "Pack Mule", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "You move at 75% speed while carrying a body, instead of 50%.",
};
SKILL_ABILITIES["quick-hands"] = {
  title: "Quick Hands", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Drawing a weapon takes 0.25 s less.",
};
SKILL_ABILITIES["pickpocket"] = {
  title: "Pickpocket", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Loot takes 1 second instead of 2.",
};
SKILL_ABILITIES["steady-aim"] = {
  title: "Steady Aim", attr: "PER", requires: {}, mini: true,
  needs: (c) => canAim(c), needsText: "Aim",
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Each Aim takes 0.25 s less (an Aim never goes below 0.25 s).",
};
SKILL_ABILITIES["clear-eyes"] = {
  title: "Clear Eyes", attr: "PER", requires: { PER: 8 }, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "Flashbangs no longer interrupt your actions (the rest of the flash still hits you).",
};
SKILL_ABILITIES["shrug-it-off"] = {
  title: "Shrug It Off", attr: "WIL", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Every character",
  text: "A Stagger stops your stopwatch for 1.25 s instead of 2.",
};
SKILL_ABILITIES["deep-breath"] = {
  // Jason, 2026-12-13: it helps aiming now (it was +1 Exertion at the start of a fight). The effect is in combat.js
  // (breathFor): one Aim that takes no time, up to the usual 4 in all*.
  title: "Deep Breath", attr: "WIL", requires: {},
  needs: (c) => canAim(c) && Boolean(c?.attributes?.WIL?.visible), needsText: "Aim and Willpower",
  sources: [{ rating: "WIL", balls: { 4: 1, 6: 2, 8: 4 } }, { skill: "Firearms", balls: { 2: 1, 3: 2, 4: 4 } }],
  text: "When you shoot, you can spend 1 Exertion to add one Aim that takes no time. Once per shot, up to the usual 4 Aims.",
};
// Showstopper (Jason, 2026-11-29; first called "Narrative Advantage"): the
// GM rewards a well-narrated attack with ×1.0 to ×1.5 damage.
SKILL_ABILITIES.showstopper = {
  title: "Showstopper", attr: "CHA", requires: {},
  sources: [{ rating: "CHA", balls: { 4: 1, 5: 2 } }, { skill: "Persuade", balls: { 1: 2, 2: 4 } }],
  text: "Narrate your attack well: the GM rewards it with up to ×1.5 damage (×1.0 to ×1.5, in steps of 0.1), its own multiplier.",
};
// Joker (Jason, 2026-12-07): a special rare Ability. Gambling 6: 1 ball, 7: 2; Null 12: 1, 14: 2 (*they
// add up; Jason's numbers, 2026-12-13). The effect is in rules.js computeDamage (joker).
SKILL_ABILITIES.joker = {
  title: "Joker", attr: "CHA", requires: {},
  sources: [{ skill: "Gambling", balls: { 6: 1, 7: 2 } }, { rating: "NUL", balls: { 12: 1, 14: 2 } }], tagText: "Gambling 6",
  text: "Your biggest damage multiplier is doubled.",
};
// Vector (Jason, 2026-12-13): "Multiply all your damage by your Vector score (Vector score of 60 multiplies your damage by
// 1.6)" and "1 ball added after Milestone 5, period": first possible at Milestone 6, then Milestone 10 (Jason, 2026-12-22), for everyone. Its own multiplier on
// every hit they deal (chaostricks.js withChaos). *No Attribute: gold card with the rainbow sheen.
export const VECTOR_AFTER = 9; // Milestones already behind them: the 10th award is the first that can offer it
SKILL_ABILITIES.vector = {
  title: "Vector", attr: null, requires: {}, tagText: "Every character",
  ballsFor: (c) => (characterMilestones(c) >= VECTOR_AFTER ? 1 : 0),
  text: "Multiply all your damage by your Vector Score (a Score of 60 is ×1.6).",
};
export const vectorMult = (c) => (ownsAbility(c, "vector") ? 1 + Math.max(0, Number(c?.network?.vectorScore) || 0) / 100 : 1);
// Vector Score balls (Jason, 2026-12-22): Abilities about being unpredictable get more balls as the score rises, on top of
// their usual ones: "1, 4, 8, 16" at 45, 60, 75 and 100%. "Vector stops at 4." They never open an Ability by themselves
// (Joker still needs its Gambling or Null); only Unpredictable has a second way in (`orScore` in classabilities.js).
export const SCORE_BALLS = [[100, 16], [75, 8], [60, 4], [45, 1]];
export const SCORE_ABILITIES = {
  "ce:unpredictable": 16, "ce:agent-of-chaos": 16, "ce:hard-to-read": 16, "ce:too-weird-to-doubt": 16, "ce:second-guess": 16,
  "ce:wildcard": 16, "ce:change-of-plans": 16, "ce:black-swan": 16, "bc:off-the-books": 16, "ge:unwritten": 16, joker: 16, vector: 4,
}; // id -> the most balls its score can add
export const vectorScoreOf = (c) => Number(c?.network?.vectorScore) || 0;
export const scoreBalls = (id, c) => (SCORE_ABILITIES[id] ? Math.min(SCORE_ABILITIES[id], (SCORE_BALLS.find(([at]) => vectorScoreOf(c) >= at) || [0, 0])[1]) : 0);
// Anticipation (Jason, 2026-11-29; first called "Fast thinker"): the Decision
// meter starts filling during Recovery (II: already during Execution). The
// turn still begins only once Recovery is over and Decision is full.
SKILL_ABILITIES.anticipation = {
  title: "Anticipation", attr: "REA", requires: {},
  sources: [{ rating: "REA", balls: { 8: 1, 9: 2, 10: 4 } }, { skill: "Awareness", balls: { 3: 1, 4: 2, 5: 4 } }],
  text: "Your Decision meter starts filling as soon as you're in Recovery. Your turn begins once Recovery is over and Decision is full.",
};
SKILL_ABILITIES["anticipation-2"] = {
  title: "Anticipation II", attr: "REA", requires: {},
  needs: (c) => ownsAbility(c, "anticipation"), needsText: "Anticipation",
  sources: [{ rating: "REA", balls: { 12: 1, 13: 2, 14: 4 } }, { skill: "Composure", balls: { 4: 1, 5: 2, 6: 4 } }],
  text: "Your Decision meter starts filling as soon as you're in Execution (and keeps filling through Recovery). Your turn begins once Recovery is over and Decision is full.",
};
// Quick Aim I–V (Jason, 2026-11-29): each level takes 0.25 s off every Aim
// (1.5 s → 0.25 s with all five). Each needs the level before it.
// (The effect is in rules.js aimSecondsFor. IV and V repeat III's table on
// purpose: Jason, "Keep as pasted".)
const QUICK_AIM_TABLES = [
  { per: { 4: 1, 5: 2, 6: 4, 7: 8 }, fir: { 1: 1, 3: 2, 5: 4 } },
  { per: { 8: 1, 9: 2, 10: 4, 11: 8 }, fir: { 2: 1, 4: 2, 6: 4 } },
  { per: { 12: 1, 13: 2, 14: 4, 15: 8 }, fir: { 7: 1, 8: 2, 9: 4 } },
  { per: { 12: 1, 13: 2, 14: 4, 15: 8 }, fir: { 7: 1, 8: 2, 9: 4 } },
  { per: { 12: 1, 13: 2, 14: 4, 15: 8 }, fir: { 7: 1, 8: 2, 9: 4 } },
];
const ROMAN = ["I", "II", "III", "IV", "V"];
QUICK_AIM_TABLES.forEach((t, i) => {
  const prev = i ? `quick-aim-${i}` : null;
  SKILL_ABILITIES[`quick-aim-${i + 1}`] = {
    title: `Quick Aim ${ROMAN[i]}`, attr: "PER", requires: {},
    ...(prev ? { needs: (c) => ownsAbility(c, prev), needsText: `Quick Aim ${ROMAN[i - 1]}` } : {}),
    sources: [{ rating: "PER", balls: t.per }, { skill: "Firearms", balls: t.fir }],
    text: `Each Aim takes 0.25 s less${i ? ` (on top of Quick Aim ${ROMAN[i - 1]})` : ""}: ${(1.5 - 0.25 * (i + 1)).toFixed(2)} s per Aim with ${i ? "every level so far" : "this"}.`,
  };
});
// Killing Edge I–V (Jason, 2026-12-15: "I want to make Melee very strong"). Each level is its own ×1.25 damage
// multiplier on Punches and melee weapon hits (separate multipliers, so an Amp scales each one). Rare balls: level L
// gets 1 ball at Skill L + 2, then 2, 4, 8 (max 8), from Melee and from Brawn alike (up to 16 together). Each needs
// the level before it. (The effect is in combat.js, attackDamage.)
export const KILLING_EDGE = { mult: 1.25, levels: 5 };
const keBalls = (L) => ({ [L + 2]: 1, [L + 3]: 2, [L + 4]: 4, [L + 5]: 8 });
for (let i = 1; i <= KILLING_EDGE.levels; i += 1) {
  const prev = i > 1 ? `killing-edge-${i - 1}` : null;
  SKILL_ABILITIES[`killing-edge-${i}`] = {
    title: `Killing Edge ${ROMAN[i - 1]}`, attr: "STR", requires: {},
    ...(prev ? { needs: (c) => ownsAbility(c, prev), needsText: `Killing Edge ${ROMAN[i - 2]}` } : {}),
    sources: [{ skill: "Melee", balls: keBalls(i) }, { skill: "Brawn", balls: keBalls(i) }],
    text: i === 1 ? "Your Punches and melee weapon hits get a ×1.25 damage multiplier."
      : "Another ×1.25 damage multiplier on your melee hits.",
  };
}
// How many Killing Edge levels this character owns (I, II … in order).
export function killingEdgeLevels(c) {
  let n = 0;
  while (n < KILLING_EDGE.levels && ownsAbility(c, `killing-edge-${n + 1}`)) n += 1;
  return n;
}
// Custom Strikes (Jason, 2026-11-29): build your own Punch and Katana
// attacks with three sliders. Each phase moves −50% to +50% of its time in
// 10% steps:
//   Wind-up (Preparation): each step ±1 To-Hit.
//   Swing (Execution): each step ±×0.1 damage (×0.5 to ×1.5).
//   Follow-through (Recovery): at least as long (in steps) as the bigger
//     bonus you bought; it can only go below normal if neither is above.
// Up to 3 saved, named moves (character.customStrikes); the Melee window
// can also tweak a move just this once.
SKILL_ABILITIES["custom-strikes"] = {
  title: "Custom Strikes", attr: "DEX", requires: {}, requiresSkills: { Melee: 4 },
  sources: [{ skill: "Melee", balls: { 4: 1, 5: 2, 6: 4, 7: 8 } }, { rating: "DEX", balls: { 6: 1, 8: 2, 10: 4 } }],
  text: "Build your own Punch and Katana attacks. Longer wind-up: more To-Hit. Longer swing: more damage. A big bonus needs a longer follow-through. Save up to 3 named moves, or tweak one in the Melee window.",
};
export const STRIKE_RULES = { minStep: -5, maxStep: 5, stepShare: 0.1, toHitPerStep: 1, damagePerStep: 0.1, maxSaved: 3, nameLength: 20 };

// A valid strike: whole steps from −5 to +5, Recovery at least the bigger bonus.
export function clampStrike(s = {}) {
  const step = (v) => Math.max(STRIKE_RULES.minStep, Math.min(STRIKE_RULES.maxStep, Math.round(Number(v) || 0)));
  const prep = step(s.prep);
  const exec = step(s.exec);
  const bonus = Math.max(prep, exec, 0);
  const rec = Math.max(step(s.rec), bonus > 0 ? bonus : STRIKE_RULES.minStep);
  const name = String(s.name || "").trim().slice(0, STRIKE_RULES.nameLength);
  return { ...(name ? { name } : {}), prep, exec, rec };
}

// What a strike does: To-Hit, damage multiplier, and each phase's time factor.
export function strikeEffects(s) {
  const k = clampStrike(s);
  return {
    toHit: k.prep * STRIKE_RULES.toHitPerStep,
    damage: Math.round((1 + k.exec * STRIKE_RULES.damagePerStep) * 100) / 100,
    factor: { preparation: 1 + k.prep * STRIKE_RULES.stepShare, execution: 1 + k.exec * STRIKE_RULES.stepShare, recovery: 1 + k.rec * STRIKE_RULES.stepShare },
  };
}
export const isPlainStrike = (s) => !s || (!s.prep && !s.exec && !s.rec);

// A character's saved moves, cleaned (up to 3).
export function savedStrikes(character) {
  return (Array.isArray(character?.customStrikes) ? character.customStrikes : []).slice(0, STRIKE_RULES.maxSaved).map(clampStrike);
}

// Which phases fill this character's Decision meter early.
export function earlyDecisionPhases(character) {
  if (ownsAbility(character, "anticipation-2")) return ["execution", "recovery"];
  if (ownsAbility(character, "anticipation")) return ["recovery"];
  return [];
}
// Jidōhanbaiki (Jason, 2026-11-29): the vending machine. Tap it on the
// Abilities tab to see your lottery as balls (colour and icon only: no names
// or rules until one is drawn); at a Milestone, three balls drop out of its
// three chutes before the cards appear.
SKILL_ABILITIES.jidohanbaiki = {
  title: "Jidōhanbaiki", attr: "INT", requires: {},
  sources: [{ rating: "INT", balls: { 6: 1, 8: 2, 10: 4, 12: 8 } }, { skill: "Gambling", balls: { 3: 1, 4: 2, 5: 4 } }],
  text: "See your Ability lottery as a vending machine. Tap this on your Abilities tab to see every ball in it. Each Milestone card also shows how many balls that Ability had.",
};
// Lock-On (Jason, 2026-11-29): lock offered Abilities at a Milestone; each
// stays in its slot at every Milestone until it's taken or unlocked (up to
// three, one per slot: Jason).
SKILL_ABILITIES["lock-on"] = {
  title: "Lock-On", attr: "INT", requires: {},
  sources: [{ rating: "INT", balls: { 4: 1, 5: 2, 6: 4, 7: 8 } }, { skill: "Mechanics", balls: { 2: 1, 3: 2, 4: 4 } }],
  text: "At a Milestone, lock any of the offered Abilities (🔒). Each stays in its slot at every Milestone until you take it or unlock it.",
};

// Revered Advancement (Jason, 2026-12-24): "Unlocked when a player has earned 100 XP with 2 balls. 150 XP = 4 balls. 200 XP =
// 8 balls (max). You may spend 8 Reverence to gain 1 Milestone." Earned = every XP they ever got, spent or not*.
export const REVERED_COST = 8;
export const REVERED_BALLS = [[200, 8], [150, 4], [100, 2]];
export const xpEarned = (c) => Math.max(0, Number(c?.xp) || 0) + Math.max(0, Number(c?.xpSpent) || 0);
SKILL_ABILITIES["revered-advancement"] = {
  title: "Revered Advancement", attr: null, requires: {}, tagText: "100 XP earned",
  ballsFor: (c) => (REVERED_BALLS.find(([xp]) => xpEarned(c) >= xp) || [0, 0])[1],
  text: "You may spend 8 Reverence to gain 1 Milestone.",
};

// Two extremely rare ones (Jason, 2026-12-24), 1 ball each once their conditions are met.
// The One: "Exploding dice explode when the number 1 is rolled as well" (Brutal Explosions' damage dice too).
export const THE_ONE = "the-one";
export const ONE_NEEDS = { explode: 4, score: 90 };
export const explodingAttributes = (c) => attributeKeys(c).filter((a) => hasAbility(c, "explode", a)).length;
SKILL_ABILITIES[THE_ONE] = {
  title: "The One", attr: null, requires: {}, tagText: "Exploding dice",
  needs: (c) => explodingAttributes(c) >= ONE_NEEDS.explode && vectorScoreOf(c) > ONE_NEEDS.score, ballsFor: () => 1,
  text: "Your exploding dice also explode when they roll a 1.",
};
SKILL_ABILITIES[GOLDEN_TOKEN] = { // (engine/goldentoken.js, engine/tokenpool.js)
  title: "The Golden Token", attr: "CHA", requires: {}, tagText: "One time",
  needs: (c) => attributeRating(c, "CHA") >= TOKEN_RULES.cha && vectorScoreOf(c) >= TOKEN_RULES.score, ballsFor: () => 1,
  text: "Use it once, on your Abilities tab. At your next Milestone, you choose only from Abilities you've never had a chance of being offered.",
};
SKILL_ABILITIES[FULL_MOON] = {
  title: "Full Moon", attr: "CHA", requires: {}, tagText: "Amp",
  needs: (c) => attributeRating(c, "CHA") >= MOON.cha && MOON.skills.every((k) => skillLevel(c, k) >= MOON.skill) && vectorScoreOf(c) >= MOON.score, ballsFor: () => 1,
  text: "Your Amp follows the moon: ×1 at the new moon, up to ×2 at the full moon. The moon goes through all its phases every 2 in-game days.",
};
// The secret ones are never in the lottery (needs: never): a Milestone adds one itself (engine/milestoneoffers.js).
SKILL_ABILITIES[TELEPATHY] = {
  title: "Telepathy", attr: "WIL", requires: {}, tagText: "???", needs: () => false, ballsFor: () => 0,
  text: "???", // Jason, 2026-12-26: question marks for both descriptions
};
SKILL_ABILITIES[LOGO_BALL] = {
  title: "26letterpublishing", attr: null, requires: {}, tagText: "???", needs: () => false, ballsFor: () => 0,
  text: "???",
};
SKILL_ABILITIES[EARTH] = {
  title: "Earth", attr: "HTH", requires: {}, tagText: "Healing",
  needs: (c) => attributeRating(c, "HTH") >= EARTH_RULES.hth && EARTH_RULES.skills.every((k) => skillLevel(c, k) >= EARTH_RULES.skill) && vectorScoreOf(c) >= EARTH_RULES.score, ballsFor: () => 1,
  text: "You heal 1 Stability and 1 Core every second.",
};
// The seven other planets (engine/planets.js): one Attribute at 10, three Skills at 3, Vector Score 60.
for (const [id, p] of Object.entries(PLANETS)) SKILL_ABILITIES[id] = {
  title: p.title, attr: p.attr, requires: {}, tagText: p.tagText, text: p.text, ballsFor: () => 1,
  needs: (c) => attributeRating(c, p.attr) >= PLANET_NEEDS.rating && p.skills.every((k) => skillLevel(c, k) >= PLANET_NEEDS.skill) && vectorScoreOf(c) >= PLANET_NEEDS.score,
};
SKILL_ABILITIES[BOWLING_BALL] = {
  title: "The Bowling Ball", attr: "STR", requires: {}, tagText: "Momentum",
  needs: (c) => ownsAbility(c, "momentum") && attributeRating(c, "STR") >= BOWLING.str && attributeRating(c, "HTH") >= BOWLING.hth && vectorScoreOf(c) >= BOWLING.score, needsText: "Momentum Attack", ballsFor: () => 1,
  text: "Momentum Attack adds +0.75 for each hex instead of +0.25. After a Sprint, you drift twice as far.",
};
SKILL_ABILITIES[SOCCER_BALL] = {
  title: "The Soccer Ball", attr: "DEX", requires: {}, tagText: "Throwing",
  needs: (c) => attributeRating(c, "DEX") >= SOCCER.dex && SOCCER.skills.every((k) => skillLevel(c, k) >= SOCCER.skill) && vectorScoreOf(c) >= SOCCER.score, ballsFor: () => 1,
  text: "Throwing back a grenade takes 80% less time.",
};
SKILL_ABILITIES[MARBLE] = {
  title: "The Marble", attr: "DEX", requires: {}, tagText: "Movement",
  needs: (c) => skillLevel(c, "Athletics") >= MARBLE_RULES.athletics && vectorScoreOf(c) >= MARBLE_RULES.score, ballsFor: () => 1,
  text: "+5 Move Speed.",
};
SKILL_ABILITIES[BASE_BALL] = {
  title: "Base Ball", attr: "STR", requires: {}, tagText: "Throwing",
  needs: (c) => attributeRating(c, "STR") >= BASE.str && vectorScoreOf(c) >= BASE.score, ballsFor: () => 1,
  text: "You throw twice as far, and everything you throw deals twice the damage.",
};
SKILL_ABILITIES[EYE_BALL] = {
  title: "The Eye Ball", attr: "PER", requires: {}, tagText: "Tripod",
  needs: (c) => ownsAbility(c, "quick-aim-5") && vectorScoreOf(c) >= EYE.score, needsText: "Quick Aim V", ballsFor: () => 1,
  text: "With a Tripod set up and all 4 Aims, you can open the Eye: Amp ×4, but +6 s Preparation and +6 s Recovery.",
};
SKILL_ABILITIES[SOLAR_ECLIPSE] = {
  title: "Solar Eclipse", attr: null, requires: {}, tagText: "Hallucinations",
  needs: (c) => nulRating(c) >= ECLIPSE.nul && vectorScoreOf(c) >= ECLIPSE.score, ballsFor: () => 1,
  text: "Each time you would hallucinate, there is a 50% chance it goes to another random PC instead.",
};
SKILL_ABILITIES[MAGIC_8] = {
  title: "Magic 8 Ball", attr: null, requires: {}, tagText: "Once per session",
  needs: (c) => nulRating(c) >= EIGHT.nul && vectorScoreOf(c) > EIGHT.score, ballsFor: () => 1,
  text: "Once per session, shake it for 1 of 8 awards.",
};

// The third pool ball (Jason, 2026-12-24; engine/sixball.js).
SKILL_ABILITIES[SIX_BALL] = {
  title: "The Existential 6 Ball", attr: null, requires: {}, tagText: "After a hit",
  needs: (c) => nulRating(c) >= SIX.rating && attributeRating(c, "PER") >= SIX.rating && vectorScoreOf(c) > SIX.score, ballsFor: () => 1,
  text: "After you hit a character, even for no damage, their next HP icon becomes a 6 Ball. It breaks from just 6 damage.",
};

// The rest of the pool balls (Jason, 2026-12-24; engine/poolballs.js, engine/poolfight.js), 1 ball each. over: the Vector Score
// has to be higher than this.
const poolBall = (id, title, tagText, over, needs, text) => { SKILL_ABILITIES[id] = { title, attr: null, requires: {}, tagText, needs: (c) => (over == null || vectorScoreOf(c) > over) && needs(c), ballsFor: () => 1, text }; };
const rated = (c, key, r) => attributeRating(c, key) >= r;
poolBall(CUE, "Scratch", "Always on", null, (c) => vectorScoreOf(c) > 190 || (["Signal Hunter", "Chaos Engineer"].includes(c.className) && vectorScoreOf(c) >= 90),
  "The Network can't detect you anymore. All of your Network settings stay at 0.");
poolBall(BALL_2, "Double Tap", "Every hit", 122, (c) => rated(c, "STR", 16) || rated(c, "PER", 16), "Your attacks deal their damage twice.");
poolBall(BALL_3, "Triple Threat", "3-Round Bursts", 129, () => true, "Normally, a 3-Round Burst gets only half the bonus from each damage multiplier. Yours get all of it.");
poolBall(BALL_4, "The Fourth Wall", "Every fight", 139, (c) => rated(c, "CHA", 16), "If you have Showstopper, you always get its maximum bonus. You choose what every NPC does on their first turn of each fight.");
poolBall(BALL_5, "High Five", "Attribute rolls", 104, (c) => attributeKeys(c).filter((k) => rated(c, k, 6)).length >= 8, "Whenever you roll an Attribute, add 1d12 to the dice. Damage rolls don't count.");
poolBall(BALL_7, "Seventh Heaven", "One time", 106, (c) => Boolean(c.poolSeen?.sessions) && !c.sevenSpent, "The next time your whole party goes down, the fight starts over. Then this ball is destroyed.");
poolBall(BALL_9, "Nine Pins", "When you defeat an enemy", 190, (c) => nulRating(c) >= 10, "When you defeat an enemy, their body flies into another random enemy.");
poolBall(BALL_10, "Perfect Ten", "Milestones", 109, (c) => (c.abilities || []).some((a) => isPoolBall(a.id || a.name)), "You can be offered pool balls more often. Normally, after you take one, you can't be offered another for 10 Milestones.");
poolBall(BALL_11, "This One Goes to 11", "Whole party", 110, () => true, "Everyone in your party gets Amp ×1.1 on every attack.");
poolBall(BALL_12, "The Twelfth Hour", "Every 12 hours", 111, (c) => Boolean(c.poolSeen?.days), "Every 12 in-game hours, a random player's random die grows one size, for free.");
poolBall(BALL_13, "Unlucky Thirteen", "Enemy rolls", 129, (c) => attributeKeys(c).filter((k) => rated(c, k, 14)).length >= 8, "Whenever an enemy NPC rolls higher than 14, there is a 13% chance they get −13 to that roll.");
poolBall(BALL_14, "Lucky Fourteen", "Party rolls", 113, () => true, "Whenever anyone in your party rolls less than 14, there is a 14% chance they get +14 to that roll. Every point below 14 adds 5% to the chance.");
poolBall(BALL_15, "15 Minutes of Fame", "Once per session", 114, (c) => (c.record?.crits || 0) >= POOL.crits, "Once per session, for 15 minutes, every success your party rolls is a Critical Success.");
poolBall(BALL_16, "Sweet Sixteen", "Whole party", 115, () => true, "Everyone in your party gets Mastery! for every Attribute.");

// "Add a Ban Hammer ball each time one Ability is passed on three times" (Jason, 2026-12-22): character.passed counts,
// per Ability, how often it was offered and left. Taking the XP passes on all of them; a card locked with Lock-On isn't
// passed on; one swapped away with One Free Reroll is. One ball per Ability, whoever the character is.
export const PASSES_FOR_BALL = 3;
export function notePassed(c, ids) {
  if (!ids.length) return;
  c.passed = { ...c.passed };
  for (const id of ids) c.passed[id] = (c.passed[id] || 0) + 1;
}
export const passedBalls = (c) => Object.values(c?.passed || {}).filter((n) => n >= PASSES_FOR_BALL).length;
// Ban Hammer (Jason, 2026-11-29): ban any offered Abilities at a Milestone
// (any number: Jason). A banned card's slot stays empty this time (Jason),
// and it stays out of the lottery until nothing else is left.
SKILL_ABILITIES["ban-hammer"] = {
  title: "Ban Hammer", attr: "INT", requires: {},
  sources: [
    { rating: "INT", balls: { 3: 1, 4: 2, 5: 4 } },
    { skill: "Self-Control", balls: { 2: 1, 3: 2, 4: 4 } },
    { skill: "Disarm", balls: { 2: 1, 3: 2, 4: 4 } },
  ],
  ballsFor: (c) => sourceBalls(c, SKILL_ABILITIES["ban-hammer"]) + passedBalls(c),
  text: "At a Milestone, smash any offered Abilities you don't want (🔨), up to 10 bans in all. They leave your lottery until every other Ability has been chosen.",
};

// Rarity Detector (Jason, 2026-12-02): each offered Ability on a Milestone card shows how rare it is
// in this character's lottery, as a word only (from its balls: rarityWord).
SKILL_ABILITIES["rarity-detector"] = {
  title: "Rarity Detector", attr: "INT", requires: {},
  sources: [
    { rating: "INT", balls: { 5: 1, 6: 2, 7: 4, 8: 8 } },
    { skill: "Gambling", balls: { 1: 1, 2: 2, 3: 4 } },
    { skill: "Intuition", balls: { 1: 2, 2: 4, 3: 8 } },
  ],
  text: "At a Milestone, each offered Ability shows how rare it is in your lottery: Rare, Uncommon, Common or Frequent.",
};
// One Free Reroll (Jason, 2026-12-02): once per Milestone award, redraw the offered Abilities.
// Cards locked with Lock-On stay; the new draw never repeats the cards just offered.
SKILL_ABILITIES["one-free-reroll"] = {
  title: "One Free Reroll", attr: "CHA", requires: {},
  sources: [
    { rating: "CHA", balls: { 4: 1, 5: 2, 6: 4, 7: 8 } },
    { skill: "Persuade", balls: { 1: 1, 2: 2, 3: 4 } },
    { skill: "Gambling", balls: { 1: 1, 2: 2, 3: 4 } },
  ],
  text: "Once at every Milestone award, tap Reroll to draw new Abilities. Cards you locked stay put.",
};
// Well Rounded Master (Jason, 2026-12-05): a late-game Ability. At every Milestone that is a multiple of 5
// the XP choice is greyed out, and the Ability you pick comes with that Milestone's XP anyway. If no Ability
// came up (*or every offered one is banned), the XP stays open. Balls by the total of all 8 Attribute
// Ratings: 56-75: 2 · 76-95: 4 · 96+: 6. *No Attribute: gold card with the rainbow sheen.
export const WELL_ROUNDED = { every: 5, balls: [[96, 6], [76, 4], [56, 2]] };
export const ratingTotal = (c) => ATTRIBUTES.reduce((sum, a) => sum + attributeRating(c, a), 0);
SKILL_ABILITIES["well-rounded"] = {
  title: "Well Rounded Master", attr: null, requires: {}, tagText: "All Attributes",
  ballsFor: (c) => (WELL_ROUNDED.balls.find(([total]) => ratingTotal(c) >= total) || [0, 0])[1],
  text: "At every 5th Milestone, you get both the XP and an Ability, instead of choosing one.",
};
// A Milestone's XP reward (Jason, 2026-12-14: "Milestone 1 should start off awarding 4 XP instead of 1").
// *Still 1 more each Milestone: 4, 5, 6 …
export const MILESTONE_START_XP = 4;
export const milestoneXp = (n) => Math.max(1, Math.floor(n)) + MILESTONE_START_XP - 1;
// Is the XP greyed out at Milestone n? options: the offered Ability ids; bans: the ones smashed (Ban Hammer).
export function wellRoundedXp(character, n, options = [], bans = []) {
  if (!ownsAbility(character, "well-rounded") || !(n > 0) || n % WELL_ROUNDED.every) return false;
  return options.some((id) => !bans.includes(id));
}
// The rarity word for a number of balls (Claude Code's tiers, Jason agreed 2026-12-02).
export function rarityWord(balls) {
  if (!(balls > 0)) return null;
  if (balls <= 1) return "Rare";
  if (balls <= 3) return "Uncommon";
  if (balls <= 9) return "Common";
  return "Frequent";
}
// One Free Reroll on the GM's computer: new options for a waiting Milestone, keeping the slots in
// keepSlots (Lock-On locks the player has set). Returns the new { options, locked } or null.
export function rerollOptions(character, entry, keepSlots = [], rng = Math.random, exclude = [], from = null) {
  if (!ownsAbility(character, "one-free-reroll") || entry?.rerolled || !entry?.options?.length) return null;
  const canLock = ownsAbility(character, "lock-on");
  const keep = new Set((canLock ? keepSlots : []).map(Number).filter((s) => Number.isInteger(s) && entry.options[s]));
  const kept = [...keep].map((s) => entry.options[s]);
  const fresh = drawAbilities(character, rng, entry.options.length - keep.size, [...entry.options, ...exclude], from);
  const options = [];
  const locked = [];
  for (let slot = 0; slot < entry.options.length; slot += 1) {
    if (keep.has(slot)) { locked.push(options.length); options.push(entry.options[slot]); }
    else if (fresh.length) options.push(fresh.shift());
  }
  return { options, locked, kept };
}

// Jason: "Lets limit it to 10 bans max." Banned Abilities you later take
// (once they're back) free their ban.
export const BAN_LIMIT = 10;
export const activeBans = (character) => (character?.bannedAbilities || []).filter((id) => !ownsAbility(character, id));
export const bansLeft = (character) => Math.max(0, BAN_LIMIT - activeBans(character).length);

// The bans a player adds after a Milestone: offered Abilities only, never
// the one they took, at most BAN_LIMIT in all. Returns the new ban list.
export function bansFrom(character, options, bans, pick) {
  const out = activeBans(character).filter((id) => id !== pick);
  for (const id of Array.isArray(bans) ? bans : []) {
    if (out.length >= BAN_LIMIT) break;
    if (options?.includes(id) && id !== pick && !out.includes(id)) out.push(id);
  }
  return out;
}

// A Milestone's three offers with Lock-On: locked slots keep their Ability
// (character.lockedAbilities = { slot: id }), the others are drawn.
// Returns { options: [id], locked: [slot index] }.
// exclude: ids waiting in earlier, unanswered Milestones (not offered twice).
export function drawWithLocks(character, rng = Math.random, n = 3, exclude = [], from = null) {
  const locks = ownsAbility(character, "lock-on") ? character.lockedAbilities || {} : {};
  const keep = Object.entries(locks).filter(([, id]) => id && !ownsAbility(character, id) && !exclude.includes(id) && abilityInfo(id).kind);
  const lockedIds = keep.map(([, id]) => id);
  const fresh = drawAbilities(character, rng, n, [...lockedIds, ...exclude], from);
  const options = [];
  const locked = [];
  for (let slot = 0; slot < n; slot += 1) {
    const mine = keep.find(([s]) => Number(s) === slot);
    if (mine) { locked.push(options.length); options.push(mine[1]); }
    else if (fresh.length) options.push(fresh.shift());
  }
  return { options, locked };
}

// After a Milestone choice: save the player's bans (Ban Hammer) and locks
// (Lock-On) on the character. Bans first; a banned card can't stay locked.
export function applyMilestoneMarks(c, options, pick, { locks, bans } = {}) {
  if (ownsAbility(c, "ban-hammer")) {
    c.bannedAbilities = bansFrom(c, options, bans, pick);
    if (!c.bannedAbilities.length) delete c.bannedAbilities;
  }
  if (ownsAbility(c, "lock-on")) {
    const banned = new Set(c.bannedAbilities || []);
    c.lockedAbilities = Object.fromEntries(Object.entries(locksFrom(options, locks, pick)).filter(([, id]) => !banned.has(id)));
    if (!Object.keys(c.lockedAbilities).length) delete c.lockedAbilities;
  }
  const kept = new Set(Object.values(c.lockedAbilities || {}));
  notePassed(c, options.filter((id) => id !== pick && id !== "xp" && !kept.has(id)));
}

// The locks a player leaves after a Milestone: the slots they locked
// (up to one per slot), minus the Ability they took.
export function locksFrom(options, slots, pick) {
  const out = {};
  for (const s of Array.isArray(slots) ? slots : []) {
    const slot = Number(s);
    const id = options?.[slot];
    if (Number.isInteger(slot) && id && id !== pick) out[slot] = id;
  }
  return out;
}
export const SHOWSTOPPER = { min: 1, max: 1.5, step: 0.1 };
export const clampShowstopper = (v) => Math.min(SHOWSTOPPER.max, Math.max(SHOWSTOPPER.min, Math.round((Number(v) || 1) * 10) / 10));
export const QUICK_CHANGE_SECONDS = 5;
export const ADRENALINE_EXERTION = 2;

// Practice Roll: what a check's Reverence reroll costs this character now.
// Chaos Engineer bonuses on a check: Lucky 7's, +2 for each 7 rolled on any check, in fights too, never damage (Jason,
// 2026-12-23: "Each 7 rolled should count. It should work for all checks"; a 7 that fused still counts, so pass the
// run's `sevens`); Agent of Chaos, outside fights, +1 per 20% of Vector Score (up to +8).
export const luckySevens = (character, sevens) => (ownsAbility(character, "ce:lucky-sevens") ? 2 * (sevens || 0) : 0);
export function checkBonus(character, results = [], { inFight = false, sevens = results.filter((v) => v === 7).length } = {}) {
  let bonus = luckySevens(character, sevens) + eightRoll(character);
  if (!inFight && ownsAbility(character, "ce:agent-of-chaos")) bonus += Math.min(8, Math.floor((Number(character?.network?.vectorScore) || 0) / 20));
  return bonus;
}
// Luck Snowball (Chaos Engineer): every Critical Success gives +1 Reverence (up to 10 held, and 10 automatic a session:
// engine/revglitch.js). Returns true if it did.
export function luckSnowball(character, session = null) {
  if (!ownsAbility(character, "ce:luck-snowball") || character.team === "npc") return false;
  return autoReverence(character, revGain(character, 1), session) > 0;
}
// Coin Flip (Jason, 2026-12-13): winning the toss gives +1 Reverence too (*Coin Flip II's flips as well). True if it did.
export function coinReverence(character, session = null) {
  return autoReverence(character, revGain(character, 1), session) > 0;
}
// Superior Reverence (Ghost Eyes, Null 10): spend 3 Reverence for a Milestone of their own (Jason, 2026-12-06); once per session (Jason, 2026-12-07).
// The entry's n is unique (the party's Milestone + .01, .02 …); xp is what it's worth (the party's Milestone count)*.
export const SUPERIOR_COST = 3;
export function superiorMilestoneN(character, partyMilestones) {
  const used = new Set((character?.pendingMilestones || []).map((m) => m.n));
  let k = 1;
  while (used.has(partyMilestones + k / 100)) k += 1;
  return partyMilestones + k / 100;
}
// Coin Flip / Coin Flip II (Chaos Engineer): instead of rolling a GM check outside a fight, flip a coin.
// Heads: double the Difficulty, a critical success. Tails: one under it (a failure)*.
// Three times a session (II: five); II can spend 2 Reverence (1 with Kismet) to flip again (Jason, 2026-12-31).
export const COIN_FLIPS = 3, COIN_FLIPS_2 = 5, TWO_HEADED = 0.1;
export function coinFlipsLeft(character, session = 0) {
  const per = ownsAbility(character, "ce:coin-flip-2") ? COIN_FLIPS_2 : ownsAbility(character, "ce:coin-flip") ? COIN_FLIPS : 0;
  const used = character?.coinFlips?.session === session ? character.coinFlips.used || 0 : 0;
  return Math.max(0, per - used);
}
export const coinTotal = (dc, heads) => (heads ? dc * 2 : Math.max(0, dc - 1));
// One toss. II's coin is gold, and 1 in 10 of them have two heads (Jason, 2026-12-31): a new chance on every toss*.
export function tossCoin(character, random = Math.random) {
  const gold = ownsAbility(character, "ce:coin-flip-2");
  const twoHeaded = gold && random() < TWO_HEADED;
  return { gold, twoHeaded, heads: twoHeaded || random() < 0.5 };
}
export const coinReflipCost = (character) => (ownsAbility(character, "ce:kismet") ? 1 : revCost(character, 2));
export function useCoinFlip(character, session = 0) {
  if (!coinFlipsLeft(character, session)) return false;
  character.coinFlips = { session, used: (character.coinFlips?.session === session ? character.coinFlips.used || 0 : 0) + 1 };
  return true;
}
// Kismet (Chaos Engineer): every reroll costs 1.
export function rerollCost(character, { check = true } = {}) {
  if (ownsAbility(character, "ce:kismet")) return 1;
  return check && ownsAbility(character, "practice-roll") && !character.practiceRollSpent ? 1 : revCost(character, 2);
}
// Is it the Practice Roll that makes this reroll cost 1? (Not Kismet, and not the Magic 8 Ball's half price: it isn't used up then.)
export const usesPracticeRoll = (character, { check = true } = {}) => check && ownsAbility(character, "practice-roll") && !character.practiceRollSpent && !ownsAbility(character, "ce:kismet") && !eightOn(character, "reverence");

// Balls from an Ability's sources (each table capped at its last level).
function sourceBalls(character, s) {
  return s.sources.reduce((sum, src) => {
    const level = src.skill ? skillLevel(character, src.skill) : attributeRating(character, src.rating);
    let n = 0;
    for (const [r, b] of Object.entries(src.balls)) if (level >= Number(r)) n = b;
    return sum + n;
  }, 0);
}

export const CARNAGE_POINTS = 5;
// Weapon Mastery: one size bigger, but never past d12 (Jason: "Avoid having d20's the max").
export const masteryUp = (sides) => (sides >= 12 ? sides : sides + 2);
export const STAGGER_SECONDS = 2;
export const POISE_BACK_SECONDS = 30; // a spent Poise point comes back after this much fight time, for everyone (Jason, 2026-12-24)
export const NPC_GUN_STAGGER = 7; // NPCs of this Rating or higher Stagger with critical Firearms hits too (Jason, 2026-12-24)
export { MOMENTUM_PER_HEX } from "./bowlingball.js";

// Poise points a character has in a fight (before any are spent).
// NPCs (Jason, 2026-12-06: "lets give npcs poise to prevent stun locks"): every NPC has Poise without the Ability,
// *1 + 1 per 2 levels of Composure, unless the GM set a number on the NPC (npcPoise). Real NPCs only (built from the
// NPC library or Quick NPC); the bare test fighters (makeDuelFighter) keep the old rule.
export const npcPoiseDefault = (character) => 1 + Math.floor(skillLevel(character, "Composure") / 2);
export function poiseMax(character) {
  if (character?.team === "npc" && (character.npcTemplate || Number.isFinite(character.npcPoise))) return Number.isFinite(character.npcPoise) ? Math.max(0, character.npcPoise) : Math.max(npcPoiseDefault(character), ownsAbility(character, "poise") ? Math.floor(skillLevel(character, "Composure") / 2) : 0);
  // Composed (Signal Hunter): Poise points without Poise Under Pressure, then doubled.
  const composed = ownsAbility(character, "sh:composed");
  const base = ownsAbility(character, "poise") || composed ? Math.floor(skillLevel(character, "Composure") / 2) : 0;
  return composed ? base * 2 : base;
}
// How an NPC answers a Poise prompt by itself*: it spends to shrug off Staggers, interrupts, knockdowns and Tackles
// (no stun locks) and keeps its Poise on a stopwatch-phase damage multiplier. "Turn off Poise" (Jason, 2026-12-24;
// character.poiseManual, the GM's tiny button on the NPC's Vitals): it stops doing that and the GM is asked instead.
export function npcPoiseAnswer(step, offer = []) {
  if (step === "poise-tackle") return { spend: true };
  if (step === "poise-hit") return { ignore: [...offer] };
  return { spend: false };
}

// Which of those powers up this attack's damage (rockets: none).
export function powerAbilityFor(profile) {
  if (!profile || profile.rocket) return null;
  if (profile.kind === "gun") return "broken-vessel";
  if (profile.kind === "punch" || profile.kind === "melee") return "mega-melee";
  return null;
}

// The basic rules in one to three plain sentences (Jason, 2026-12-13: each bullet reads on its own), for the Milestone cards ({A} = the
// Attribute).
const CARD_RULES = {
  fusion: ["Two matching {A} dice fuse into one worth both (5 + 5 → 10)", "Only on checks, and each die fuses once"],
  explode: ["A {A} die that rolls its max adds a new die one size bigger", "The new die can explode too"],
  mastery: ["Grow your {A} d10s into d12s for 12 XP each", "One for each Milestone's XP you take", "{A} can go past 16, up to 20"],
  "broken-vessel": ["Spend Exertion to multiply your gun damage", "×1.5 for 1 point, +0.5 for each extra point", "Doesn't work with rocket launchers"],
  "mega-melee": ["Spend Exertion to multiply your Melee damage", "×1.5 for 1 point, +0.5 for each extra point"],
  stagger: ["Your critical Melee hits stop the target's stopwatch for 2 seconds"],
  poise: ["Get 1 Poise point for every 2 levels of Composure", "Spend one to ignore a Stagger or an interrupt", "Or spend one after a failed Dodge to cancel the stopwatch damage bonus"],
  "ban-hammer": ["Smash offered Abilities (🔨)", "They leave your lottery until all others are chosen", "Up to 10 bans"],
  "revered-advancement": ["Spend 8 Reverence to gain 1 Milestone"],
  "lock-on": ["Lock an offered Ability (🔒) to keep it for your next Milestone", "It stays until you take it or unlock it"],
  [THE_ONE]: ["Your exploding dice also explode when they roll a 1"],
  [SIX_BALL]: ["After you hit a character, even for no damage, their next HP icon becomes a 6 Ball", "It breaks from just 6 damage"],
  [CUE]: ["The Network can't detect you", "All of your Network settings stay at 0"],
  [BALL_2]: ["Your attacks deal their damage twice"],
  [BALL_3]: ["Normally, a 3-Round Burst gets only half the bonus from each damage multiplier", "Yours get all of it"],
  [BALL_4]: ["If you have Showstopper, you always get its maximum bonus", "You choose every NPC's first action in each fight"],
  [BALL_5]: ["Add 1d12 whenever you roll an Attribute", "Checks, To-Hit, and Dodge, but not damage"],
  [BALL_7]: ["The next time your whole party goes down, the fight starts over", "Then this ball is destroyed"],
  [BALL_9]: ["When you defeat an enemy, their body flies into another random enemy"],
  [BALL_10]: ["You can be offered pool balls more often", "Normally, after you take one, you can't be offered another for 10 Milestones"],
  [BALL_11]: ["Everyone in your party gets Amp ×1.1 on every attack"],
  [BALL_12]: ["Every 12 in-game hours, a random player's random die grows one size", "It costs no XP"],
  [BALL_13]: ["Enemy NPC rolls over 14 have a 13% chance of −13", "Damage rolls don't count"],
  [BALL_14]: ["Your party's rolls under 14 have a 14% chance of +14", "+5% for every point below 14", "Damage rolls don't count"],
  [BALL_15]: ["Once per session, for 15 minutes, every success your party rolls is a Critical Success"],
  [BALL_16]: ["Everyone in your party gets Mastery! for every Attribute"],
  [MAGIC_8]: ["Once per session, shake it for 1 of 8 awards", "Everyone in the party shares the award"],
  "rarity-detector": ["Milestone cards show how rare each Ability is for you"],
  "one-free-reroll": ["Once per Milestone, reroll the Abilities you're offered", "Cards you locked stay (see Lock-On)"],
  "well-rounded": ["At every 5th Milestone, you get both the XP and an Ability, instead of choosing one"],
  jidohanbaiki: ["See your Ability lottery as a vending machine", "Tap this on your Abilities tab to see every ball in it", "Each Milestone card also shows how many balls that Ability had"],
  "custom-strikes": ["Design your own Punch and Katana attacks", "A slower wind-up hits more often, a slower swing hits harder", "Save up to 3 moves"],
  "killing-edge-1": ["Your Punches and melee weapon hits get a ×1.25 damage multiplier"],
  "killing-edge-2": ["Another ×1.25 damage multiplier on your melee hits"],
  "killing-edge-3": ["Another ×1.25 damage multiplier on your melee hits"],
  "killing-edge-4": ["Another ×1.25 damage multiplier on your melee hits"],
  "killing-edge-5": ["Another ×1.25 damage multiplier on your melee hits"],
  "quick-aim-1": ["Each Aim takes 1.25 seconds instead of 1.5"],
  "quick-aim-2": ["Each Aim now takes 1 second"],
  "quick-aim-3": ["Each Aim now takes 0.75 seconds"],
  "quick-aim-4": ["Each Aim now takes 0.5 seconds"],
  "quick-aim-5": ["Each Aim now takes 0.25 seconds"],
  anticipation: ["Your Decision meter starts filling during Recovery"],
  "anticipation-2": ["Your Decision meter starts filling during Execution"],
  showstopper: ["Describe your attack well and the GM can multiply its damage by up to ×1.5"],
  joker: ["Your biggest damage multiplier is doubled (×3 becomes ×6)"],
  vector: ["Multiply all your damage by your Vector Score (a Score of 60 is ×1.6)"],
  "quick-change": ["Changing armor in a fight takes 5 seconds instead of 10"],
  adrenaline: ["Start every fight with +2 Exertion (never past your maximum)"],
  "adrenaline-2": ["Gain 1 Exertion back at the start of your turn", "Needs Adrenaline"],
  energy: ["+1 Max Exertion"],
  "energy-2": ["Another +1 Max Exertion", "Refills when you rest", "Needs Energy"],
  "practice-roll": ["Your first reroll of a check each session costs 1 Reverence instead of 2"],
  sidestep: ["After you Dodge an attack, you can hop 1 hex in any direction"],
  committed: ["You no longer get −2 Defense during Execution"],
  "quick-recovery": ["You keep your highest defense die during Recovery"],
  coiled: ["+2 Defense during Preparation"],
  "thick-hide": ["Hits on you during Preparation do ×1.25 damage instead of ×1.5"],
  opportunist: ["Your hits on someone in Recovery do ×2.25 damage instead of ×2"],
  "cool-head": ["Your Command Window lasts 8 seconds longer"],
  "slow-panic": ["When your Command Window runs out, everyone else moves at 0.1× speed instead of 0.2×"],
  "first-off-the-line": ["Your Decision meter starts every fight at 30%"],
  "kip-up": ["You can act the moment you stand up"],
  "hit-the-deck": ["You can act the moment you go prone"],
  "low-guard": ["Being prone no longer lowers your Defense against melee"],
  "door-knocker": ["Closed doors slow you down half as much"],
  "pack-mule": ["You move at 75% speed while carrying a body, instead of 50%"],
  "quick-hands": ["Drawing a weapon takes 0.25 seconds less"],
  pickpocket: ["Looting takes 1 second instead of 2"],
  "steady-aim": ["Each Aim takes 0.25 seconds less (never below 0.25)"],
  "clear-eyes": ["Flashbangs no longer interrupt your actions"],
  "shrug-it-off": ["A Stagger stops you for 1.25 seconds instead of 2"],
  ...Object.fromEntries(Object.entries(PLANETS).map(([id, p]) => [id, p.rules])),
  [GOLDEN_TOKEN]: ["Use it once, on your Abilities tab", "At your next Milestone, you choose only from Abilities you've never had a chance of being offered"],
  [TELEPATHY]: ["???"],
  [LOGO_BALL]: ["???"],
  [FULL_MOON]: ["Your Amp follows the moon: ×1 at the new moon, up to ×2 at the full moon", "A full moon every 2 in-game days"],
  [EARTH]: ["You heal 1 Stability and 1 Core every second"],
  [BOWLING_BALL]: ["Momentum Attack adds +0.75 for each hex", "You drift twice as far after a Sprint"],
  [MARBLE]: ["+5 Move Speed"],
  [SOLAR_ECLIPSE]: ["Each time you would hallucinate, there is a 50% chance it goes to another random PC instead"],
  [SOCCER_BALL]: ["Throwing back a grenade takes 80% less time"],
  [BASE_BALL]: ["You throw twice as far", "Everything you throw deals twice the damage"],
  [EYE_BALL]: ["With a Tripod set up and all 4 Aims, tap the eye to open it", "Amp ×4 on that shot", "+6 s Preparation and +6 s Recovery"],
  "deep-breath": ["Spend 1 Exertion when you shoot to add one Aim that takes no time"],
  "guard-up": ["Guard for 5 seconds: add (Dodge × 2) + 3 to every defense roll", "After 1 second, the bonus drops by 1 every half second", "You can't do anything else while guarding"],
  counterattack: ["When a melee attack critically fails against your Guard Up, time freezes for 3 seconds", "Attack as much as you can, but you can't move"],
  carnage: ["+1 damage die for every 5 points your To-Hit beats the Dodge"],
  shrapnel: ["Each die that explodes on your To-Hit roll adds 1 more damage die"],
  shatterpoint: ["Fused dice on To-Hit rolls add +1d20 to your damage"],
  "wm-melee": ["Your Melee damage dice are one size bigger, up to d12"],
  "wm-firearms": ["Your gun damage dice are one size bigger, up to d12", "Doesn't work with rocket launchers"],
  "brutal-fusion": ["Two matching damage dice fuse into one worth double their total (5 + 5 → 20)", "Needs STR or PER Die Fusion"],
  "brutal-explosions": ["A damage die that rolls its max adds a new die one size bigger", "The new die can explode too", "Needs STR or PER Dice Explosions!"],
  cascade: ["A critical hit rolls twice as many damage dice"],
  mentor: ["Every Milestone, a random party member gets +1 to a random Skill you're better at"],
  "calm-beast": ["Animals never attack you", "+1 Reverence per new animal you pet", "The GM runs it"],
  "stubborn-pulse": ["Your death save difficulties are reduced by 5"],
  "long-fade": ["You have 60 seconds before a death save instead of 20", "1 second less for each death save you've already rolled"],
  sprint: ["After a 2-second run-up, you move at ×1.8 speed", "+2 Dodge while running", "You keep running during your next action's Recovery"],
  momentum: ["Move, then Punch or Slash right away for bonus damage", "+0.25 to the multiplier for each hex you moved"],
};

export const abilityId = (kind, attr) => `${kind}:${attr}`;

// Name, text and Attribute of an Ability id. Old placeholder names ("Ability
// 1") and anything unknown come back as a plain name with no effect.
export function abilityInfo(idOrName) {
  const s = SKILL_ABILITIES[idOrName];
  if (s) {
    const tag = s.tagText || (s.sources ? s.sources.map((src) => src.skill || src.rating).join(" · ") : s.skill ? `${s.skill} Skill` : `${s.rating} Attribute`);
    return { id: idOrName, kind: idOrName, attr: s.attr, skill: s.skill, pool: "universal", name: s.title, text: s.text, rules: CARD_RULES[idOrName], tag };
  }
  const [kind, attr] = String(idOrName || "").split(":");
  const u = UNIVERSAL[kind];
  if (u && (ATTRIBUTES.includes(attr) || attr === NULL_ATTR)) {
    return { id: idOrName, kind, attr, pool: "universal", name: `${attr} ${u.title}`, text: u.text, rules: CARD_RULES[kind].map((r) => r.replaceAll("{A}", attr)), tag: `${attr} Attribute` };
  }
  const h = heritageInfo(idOrName);
  if (h) return h;
  return { id: idOrName, kind: null, attr: null, pool: null, name: String(idOrName || "Ability"), text: "No effect yet." };
}

// The Abilities tab's sections (Jason, 2026-12-01: dropdown sections once a
// character has 10 Abilities). In this order; empty ones aren't shown.
export const ABILITY_SECTIONS = ["Dice", "Offense", "Defense", "Speed", "Stamina", "Milestones", "Null", "Class", "Race", "Other"];
export const SECTIONS_AT = 10;
const SECTION_OF = {
  Dice: ["fusion", "explode", "mastery", "brutal-fusion", "brutal-explosions", "shrapnel", "shatterpoint", "cascade", THE_ONE, BALL_5, BALL_12, BALL_13, BALL_14, BALL_15, BALL_16],
  Offense: ["broken-vessel", "mega-melee", "carnage", "wm-melee", "wm-firearms", "showstopper", "joker", "vector", "momentum", "opportunist", "stagger", "custom-strikes", "killing-edge-1", "killing-edge-2", "killing-edge-3", "killing-edge-4", "killing-edge-5", BOWLING_BALL, BASE_BALL, EYE_BALL, FULL_MOON, SIX_BALL, BALL_2, BALL_3, BALL_4, BALL_9, BALL_11],
  Defense: ["guard-up", "counterattack", "sidestep", "poise", "committed", "coiled", "quick-recovery", "thick-hide", "low-guard", "shrug-it-off", "clear-eyes", EARTH],
  Speed: [SOCCER_BALL, "anticipation", "anticipation-2", "quick-aim-1", "quick-aim-2", "quick-aim-3", "quick-aim-4", "quick-aim-5", "steady-aim", "deep-breath", "sprint", "quick-change", "quick-hands", "pickpocket", "kip-up", "hit-the-deck", "first-off-the-line", "door-knocker", "pack-mule", MARBLE],
  Stamina: ["stubborn-pulse", "long-fade", "cool-head", "slow-panic", "energy", "energy-2", "adrenaline", "adrenaline-2", "practice-roll"],
  Milestones: ["mentor", "jidohanbaiki", "lock-on", "ban-hammer", "rarity-detector", "one-free-reroll", "well-rounded", "revered-advancement", BALL_10, GOLDEN_TOKEN],
};
for (const [id, p] of Object.entries(PLANETS)) SECTION_OF[p.section].push(id);
const SECTION_BY_KIND = Object.fromEntries(Object.entries(SECTION_OF).flatMap(([sec, ids]) => ids.map((id) => [id, sec])));
// Which section an Ability goes in (an old or unknown one: Other).
export function abilitySection(idOrName) {
  const info = abilityInfo(idOrName);
  if (info.pool === "null") return "Null";
  if (info.pool === "class") return "Class";
  if (info.pool === "race") return "Race";
  return SECTION_BY_KIND[info.kind] || "Other";
}

export function ownsAbility(character, id) {
  return (character?.abilities || []).some((a) => (a.id || a.name) === id);
}

export function hasAbility(character, kind, attr) {
  return ownsAbility(character, abilityId(kind, attr));
}

// How many balls an Ability has at a Rating (or, for a Skill Ability, a
// Skill level).
// ---------- Class and Race Abilities (Jason, 2026-11-30) ----------
// "75% of the new abilities to show are class and 25% are race. These
// abilities will take up the bulk of early session abilities." They drop
// off "not artificially, just via the number of balls in the pool".
// Four tiers (Jason: "5 class abilities with the most weight, 5 that are a
// bit more rare, 5 that wouldn't show up until around milestone 10, and 5
// that are powerful but unlocked through chains or attribute ratings"):
//
//   tier     Class: n x balls   Race: n x balls   joins the lottery (Commons halve when the Mid-game opens)
//   common       5 x 4              4 x 2          from the start
//   rare         5 x 2              3 x 1          from the start
//   mid          5 x 2              4 x 1          once you own 4 Class (2 Race) Abilities
//   power        5 x 1              4 x 1          its chain (`needs`) and/or `rating`
//
// From the start that is 30 Class balls to 11 Race (73% Class). Owning 4
// Class Abilities typically happens around Milestone 9 (7 to 11), so the
// mid tier refills the pool as the commons run out. The balls never grow;
// the general Abilities double (1, 2, 4, 8, 16) as Attributes and Skills
// rise and catch up. Jason: "if we add a bunch more abilities, we could add
// more balls" (TIER_BALLS, or `balls` on one Ability).
// CLASS_ABILITIES["Drone Shepherd"] = [{ id, tier, title, attr, text, needs?, rating?, balls? }].
export const TIERS = ["common", "rare", "mid", "power"];
export const TIER_BALLS = { class: { common: 4, rare: 2, mid: 2, power: 1 }, race: { common: 2, rare: 1, mid: 1, power: 1 } };
export const MID_OPENS = { class: 4, race: 2 }; // owned Abilities of that pool
export const CLASS_ABILITIES = { ...REAL_CLASS_ABILITIES };
export const RACE_ABILITIES = {};
// The +4 formula (Jason, 2026-12-05): Class bonus + balls from one Skill or Attribute, doubling as it rises.
export function formulaBalls(character, from, noBonus = false) {
  if (!from) return CLASS_BONUS;
  // Several sources add up (Loyalty Card: Gambling and Persuade).
  return [].concat(from).reduce((sum, f) => {
    const level = f.skill ? skillLevel(character || {}, f.skill) : character?.attributes ? attributeRating(character, f.rating) : 0;
    const steps = level - f.start;
    return sum + (steps < 0 ? 0 : 2 ** Math.min(4, steps));
  }, noBonus ? 0 : CLASS_BONUS);
}
// Commons halve once the Mid-game tier opens (Jason, 2026-11-30: weaker
// ones "loose balls after 8 so that they become more rare later on"; timed
// by the Mid-game unlock, not the Milestone count; only Common). Class 4 -> 2,
// Race 2 -> 1; never below 1.
// milestoneBalls (Chaotic Nature): 1 ball after `from` Milestones, doubling with each one up to `top`, then halving down to 1.
export function milestoneBalls({ from, top }, done) {
  if (done < from) return 0;
  const up = 2 ** (done - from);
  return up <= top ? up : Math.max(1, Math.floor((top * top) / up));
}
export function heritageBalls(e, character = null) {
  if (e.milestoneBalls) return milestoneBalls(e.milestoneBalls, milestonesEarned(character));
  if (e.from) return formulaBalls(character, e.from, e.noBonus);
  const base = e.balls ?? TIER_BALLS[e.pool]?.[e.tier || "common"] ?? 1;
  const faded = e.balls == null && (e.tier || "common") === "common" && character && ownedFromPool(character, e.pool) >= MID_OPENS[e.pool]; // fixed balls (Cyborg Ninja) never fade
  return faded ? Math.max(1, Math.floor(base / 2)) : base;
}

// Placeholder Abilities (Jason, 2026-11-30: "create placeholder abilities for
// races and classes and add them to the app"): every Class and Race without
// real Abilities gets the planned tier sizes, in campaigns too, with no
// effect. A Class or Race with real Abilities uses those instead. Level Up
// Endless can switch them off (character.testPools === false). They are
// blank: "Ability 2 Common", numbered within their tier, no text.
// Powerful ones: some chained to a Common, the rest at an Attribute Rating of 8.
export const PLACEHOLDER_POOLS = {
  class: { common: 5, rare: 5, mid: 5, power: 5, chained: 3 },
  race: { common: 4, rare: 3, mid: 4, power: 4, chained: 2 },
};
export const TIER_WORD = { common: "Common", rare: "Rare", mid: "Mid-game", power: "Powerful" };
const slug = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-");
function placeholderPool(kind, name) {
  const size = PLACEHOLDER_POOLS[kind];
  const base = `ph:${kind}:${slug(name)}:`;
  const seed = [...String(name)].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const list = [];
  let n = 0;
  for (const tier of TIERS) {
    for (let i = 0; i < size[tier]; i += 1) {
      n += 1;
      const e = { id: base + n, tier, title: `Ability ${i + 1} ${TIER_WORD[tier]}`, attr: null, text: "" }; // blank (Jason: "blank like ability 2 common")
      if (tier === "power") {
        if (i < size.chained) e.needs = base + (i + 1); // the matching Common
        else e.rating = { [ATTRIBUTES[(seed + i * 3) % ATTRIBUTES.length]]: 8 };
      }
      list.push(e);
    }
  }
  return list;
}

// The Class and Race Abilities a character's lottery draws from.
export function heritagePools(character) {
  const out = [];
  const add = (kind, name, real) => {
    if (!name) return;
    const mine = real[name] || [];
    for (const e of mine) out.push({ tier: "common", ...e, pool: kind });
    if (!(name in real) && character?.testPools !== false) for (const e of placeholderPool(kind, name)) out.push({ ...e, pool: kind });
  };
  add("class", character?.className, CLASS_ABILITIES);
  // Races left the draws (Jason, 2026-12-07): each has a starting Ability instead (creation.js RACE_ABILITY).
  return out;
}

// How many Abilities of a pool ("class" / "race") the character owns.
export const ownedFromPool = (character, pool) => (character?.abilities || []).filter((a) => heritageInfo(a.id)?.pool === pool).length;

// Has an Ability joined the lottery? Mid tier: enough owned from its pool.
// Any tier: its chain (`needs`) and Attribute Ratings (`rating`).
export const heritageOpen = (character, e) => (e.tier !== "mid" || ownedFromPool(character, e.pool) >= MID_OPENS[e.pool])
  && [].concat(e.needs || []).every((id) => ownsAbility(character, id))
  && (Object.entries(e.rating || {}).every(([a, r]) => attributeRating(character, a) >= r && (r > 1 || character?.attributes?.[a]?.visible !== false)) || Boolean(e.orScore && vectorScoreOf(character) >= e.orScore))
  && Object.entries(e.skills || {}).every(([k, r]) => skillLevel(character, k) >= r)
  && (!e.ownClass || ownedFromPool(character, e.pool) >= e.ownClass)
  && (!e.cyber || e.cyber.some((id) => cyberCount(character, id) > 0)); // Cyborg Ninja: a Cybernetic installed first

// ---------- Ghost Eyes Abilities (Jason, 2026-12-06) ----------
// Anyone with Ghost Eyes installed draws them; the high-Null ones join once Null is high enough.
export const hasGhostEyes = (character) => cyberCount(character, "ghost-eye") > 0;
const GHOST_BY_ID = Object.fromEntries(GHOST_EYES.map((e) => [e.id, e]));
export const ghostOpen = (character, e) => hasGhostEyes(character) && (!e.className || character?.className === e.className) && (!e.nul || (character?.attributes?.NUL ? attributeRating(character, "NUL") : 0) >= e.nul);
const nulRating = (character) => (character?.attributes?.NUL ? attributeRating(character, "NUL") : 0);
// ballsByNul: balls by Null Rating (the highest Rating it reaches counts; 16 is the top Rating)
const ballsByNul = (table, character) => { let n = 0; for (const [at, balls] of Object.entries(table)) if (nulRating(character) >= Number(at)) n = balls; return n; };
export const ghostBalls = (e, character = null) => (e.ballsPerMilestones ? Math.floor(characterMilestones(character) / e.ballsPerMilestones) : e.ballsByNul ? ballsByNul(e.ballsByNul, character) : (character?.className === "Ghostwalker" ? e.ownBalls : null) ?? e.balls ?? GHOST_HIGH_BALLS);

function heritageInfo(id) {
  const g = GHOST_BY_ID[id];
  if (g) return { id, kind: id, attr: "NUL", pool: "null", name: g.title, text: g.text, tier: "common", tag: g.nul ? `Ghost Eyes · Null ${g.nul}` : "Ghost Eyes", effectKind: g.kind };
  for (const [kind, table] of [["class", CLASS_ABILITIES], ["race", RACE_ABILITIES]]) {
    for (const [name, list] of Object.entries(table)) {
      const e = list.find((x) => x.id === id);
      if (e) return { id, kind: id, attr: e.attr || null, pool: kind, name: e.title, text: e.text, tier: e.tier || "common", rules: e.rules, tag: `${name} ${kind === "class" ? "Class" : "Race"}`, effectKind: e.kind, ...(e.color ? { color: e.color } : {}) };
    }
  }
  const m = /^ph:(class|race):([a-z0-9-]+):(\d+)$/.exec(String(id || ""));
  if (m) {
    const name = (m[1] === "class" ? ALL_CLASS_NAMES : RACES).find((x) => slug(x) === m[2]); // old Classes' placeholders still read
    const e = name && placeholderPool(m[1], name).find((x) => x.id === id);
    if (e) return { id, kind: id, attr: null, pool: m[1], tier: e.tier, name: e.title, text: e.text, tag: `${name} ${m[1] === "class" ? "Class" : "Race"}` };
  }
  return null;
}

export function ballsAt(kind, rating) {
  const table = (UNIVERSAL[kind] || SKILL_ABILITIES[kind])?.balls || {};
  let n = 0;
  for (const [r, b] of Object.entries(table)) if (rating >= Number(r)) n = b;
  return n;
}

// Every Ability in this character's lottery right now: [{ id, balls }].
// Ban Hammer: banned Abilities (character.bannedAbilities) stay out until
// nothing else is left in the lottery (Jason: "until all other abilities
// have been chosen").
export function lottery(character) {
  const all = fullLottery(character);
  const banned = new Set(character?.bannedAbilities || []);
  if (!banned.size) return all;
  const open = all.filter((e) => !banned.has(e.id));
  return open.length ? open : all;
}

// Every Ability in the game this character could own, whatever its requirements (the Golden Token): the ones for each of their
// Attributes, the Skill and rare ones, every Class's, and the Ghost Eyes ones.
export const everyAbilityId = (character) => [
  ...attributeKeys(character).filter((a) => character?.attributes?.[a] && character.attributes[a].visible !== false).flatMap((a) => Object.keys(UNIVERSAL).map((kind) => abilityId(kind, a))),
  ...Object.keys(SKILL_ABILITIES).filter((id) => !SECRETS.includes(id)), ...Object.values(CLASS_ABILITIES).flat().map((e) => e.id), ...GHOST_EYES.map((e) => e.id),
];

function fullLottery(character) {
  const list = [];
  // Null too, for those who have it (Jason, 2026-12-22).
  for (const attr of attributeKeys(character)) {
    const rating = attributeRating(character, attr);
    for (const kind of Object.keys(UNIVERSAL)) {
      const id = abilityId(kind, attr);
      if (kind === "mastery" && partyMastery(character)) continue; // the 16 Ball already gives it
      const balls = ballsAt(kind, rating);
      if (balls > 0 && !ownsAbility(character, id)) list.push({ id, balls });
    }
  }
  for (const [id, s] of Object.entries(SKILL_ABILITIES)) {
    if (ownsAbility(character, id)) continue;
    if (isPoolBall(id) && poolBallsOut(character)) continue; // one was chosen in the last 10 Milestone awards
    if (!Object.entries(s.requires).every(([a, r]) => attributeRating(character, a) >= r)) continue;
    if (!Object.entries(s.requiresSkills || {}).every(([k, r]) => skillLevel(character, k) >= r)) continue;
    if (s.needs && !s.needs(character)) continue;
    const balls = s.ballsFor ? s.ballsFor(character) : s.sources ? sourceBalls(character, s) : ballsAt(id, s.skill ? skillLevel(character, s.skill) : attributeRating(character, s.rating));
    if (balls > 0) list.push({ id, balls });
  }
  for (const e of heritagePools(character)) {
    if (ownsAbility(character, e.id) || !heritageOpen(character, e)) continue;
    const balls = heritageBalls(e, character);
    if (balls > 0) list.push({ id: e.id, balls });
  }
  for (const e of GHOST_EYES) {
    const balls = ghostBalls(e, character);
    if (balls > 0 && !ownsAbility(character, e.id) && ghostOpen(character, e)) list.push({ id: e.id, balls });
  }
  for (const e of list) e.balls += scoreBalls(e.id, character);
  return list;
}

// Draw up to n different Abilities, each draw weighted by balls.
// exclude: ids already showing elsewhere (locked, or waiting in an unanswered
// Milestone). They stay out of this draw but do NOT count as owned, so an
// Ability that needs one of them (Quick Aim II, Anticipation II) can't sneak in.
// from: another pool to draw from (the Golden Token's).
export function drawAbilities(character, rng = Math.random, n = 3, exclude = [], from = null) {
  const skip = new Set(exclude);
  const pool = (from || lottery(character)).filter((e) => !skip.has(e.id));
  const picks = [];
  while (picks.length < n && pool.length) {
    const total = pool.reduce((s, e) => s + e.balls, 0);
    let ball = rng() * total;
    let i = 0;
    while (i < pool.length - 1 && ball >= pool[i].balls) { ball -= pool[i].balls; i++; }
    picks.push(pool[i].id);
    pool.splice(i, 1);
  }
  return picks;
}

// ---------- Dice effects -------------------------------------------------

// dieUp / rollingDice live in rules.js so the Aim dice can use them.
export { dieUp, rollingDice };

// A roll that can grow. Fusion and Explosions work on Attribute checks
// (Jason: checks only, not damage). `owners` names the Attribute each die
// belongs to. Exertion d12s belong to the Attribute being rolled, so they
// fuse and explode with its dice (Jason, 2026-12-23).
//
// Each throw of the dice is settled as it lands:
//   1. Matching dice of an Attribute with Die Fusion fuse in pairs into one
//      die worth both (like Spaceship Architect: once; a fused die never fuses
//      again). A newly thrown die can also fuse with a die already in the
//      pool that hasn't fused (Jason: "sprouted dice can fuse with other dice
//      in the pool that are not fused to other dice"). Waiting dice pair
//      first, then the new dice in order.
//   2. Every die showing its max, of an Attribute with Dice Explosions!,
//      sprouts a die one size bigger, fused or not (Jason: two d6s on 6 fuse
//      into a 12 and add 2d8). The sprouted dice are thrown next, while the
//      fused die is still on screen, and can fuse and explode again.
// `values` is the pool the check keeps its top two from (fused dice, then
// the unfused ones); `loose` the unfused dice, [{ attr, value }].
//
// A damage roll can run the same way (opts.damage): opts.brutal = { fuse, explode } (brutalOf). With Brutal Fusion
// damage dice fuse and a pair counts double (5 + 5 → 20; Jason: "Double is good"); with Brutal Explosions they explode.
export function brutalOf(character) {
  const fuse = ownsAbility(character, "brutal-fusion"), explode = ownsAbility(character, "brutal-explosions");
  return fuse || explode ? { fuse, explode } : null;
}
export const brutalName = (b) => (b?.fuse && b?.explode ? "Brutal Fusion and Brutal Explosions" : b?.fuse ? "Brutal Fusion" : "Brutal Explosions");
export function newDiceRun(sides, owners, opts = {}) {
  return { values: [], loose: [], throws: [], fused: [], sevens: 0, damage: Boolean(opts.damage), brutal: opts.brutal || null, ...(opts.exertion ? { exertion: opts.exertion } : {}), pending: { sides: [...sides], owners: [...owners] } };
}
const runFuses = (run, character, attr) => (run.damage ? Boolean(run.brutal?.fuse) : Boolean(attr) && hasAbility(character, "fusion", attr));
const runExplodes = (run, character, attr) => (run.damage ? Boolean(run.brutal?.explode) : Boolean(attr) && hasAbility(character, "explode", attr));
// What a fused pair of face v is worth: both dice (checks), doubled for damage.
export const fusedValue = (run, v) => (run?.damage ? v * 4 : v * 2);

// The unfused dice waiting in the pool that a new die of this Attribute could
// still fuse with (for the 3D dice): [{ group: attr, value }].
export function fusePartners(run, character) {
  return (run?.loose || []).filter((d) => runFuses(run, character, d.attr)).map((d) => ({ group: d.attr, value: d.value }));
}

// The whole pool so far, for the 3D table: fused dice first, then the rest (rollPool's `table`).
export function tableDice(run) {
  return [...(run?.fused || []).map((f) => ({ fused: true, value: f.value })), ...(run?.loose || []).map((d) => ({ sides: d.sides, value: d.value, group: d.attr, ...(d.exertion ? { exertion: true } : {}) }))];
}

export function addThrow(run, character, results) {
  const { sides, owners } = run.pending;
  run.loose ||= [];
  const fusedIdx = new Set();
  const usedLoose = new Set();
  if (character) {
    // Waiting dice first (marked -1 - their place in `loose`), then the new ones.
    const groups = new Map();
    const add = (attr, v, ref) => {
      if (!runFuses(run, character, attr)) return;
      const key = `${attr}:${v}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(ref);
    };
    run.loose.forEach((d, j) => add(d.attr, d.value, -1 - j));
    results.forEach((v, i) => add(owners[i], v, i));
    for (const refs of groups.values()) {
      for (let k = 0; k + 1 < refs.length; k += 2) {
        const [a, b] = [refs[k], refs[k + 1]];
        if (a < 0 && b < 0) continue; // two waiting dice never match (they'd have fused already)
        for (const r of [a, b]) (r < 0 ? usedLoose : fusedIdx).add(r < 0 ? -1 - r : r);
        const value = b >= 0 ? results[b] : results[a];
        const attr = b >= 0 ? owners[b] : owners[a];
        run.fused.push({ attr, from: value, value: fusedValue(run, value), withPool: a < 0 });
      }
    }
  }
  run.loose = run.loose.filter((_, j) => !usedLoose.has(j));
  const next = { sides: [], owners: [] };
  // Exertion d12s come last in the first throw; they only keep their own color.
  const gold = run.exertion && !run.throws.length ? sides.length - run.exertion : Infinity;
  results.forEach((v, i) => {
    if (!fusedIdx.has(i)) run.loose.push({ attr: owners[i], value: v, sides: sides[i], ...(i >= gold ? { exertion: true } : {}) });
    // A die at its max still explodes when it fused (Jason: 2d6 both on 6
    // fuse into a 12, and 2d8 are added to the pool).
    const attr = owners[i];
    if (character && (v === sides[i] || (v === 1 && ownsAbility(character, THE_ONE))) && runExplodes(run, character, attr)) {
      next.sides.push(dieUp(sides[i]));
      next.owners.push(attr);
    }
  });
  run.throws.push({ sides: [...sides], results: [...results] });
  run.sevens = (run.sevens || 0) + results.filter((v) => v === 7).length; // Lucky 7's
  run.values = [...run.fused.map((f) => f.value), ...run.loose.map((d) => d.value)];
  run.pending = next.sides.length ? next : null;
  return run;
}

// Which Attribute each die of a check belongs to: the main Attribute's dice,
// then any extra Attribute's dice (Aim's PER), then Exertion d12s (the main Attribute's).
export function checkOwners({ attribute, count, extra = null, exertion = 0 }) {
  return [
    ...Array(count).fill(attribute),
    ...Array(extra?.count || 0).fill(extra?.attribute || null),
    ...Array(exertion).fill(attribute),
  ];
}

// Replay a finished run from its throws (the GM checks a phone's roll).
// Returns the run, or null if the throws don't match the dice.
export function replayRun(character, sides, owners, throws) {
  const run = newDiceRun(sides, owners);
  for (const results of throws || []) {
    if (!run.pending) return null;
    const want = run.pending.sides;
    if (!Array.isArray(results) || results.length !== want.length || !results.every((v, i) => Number.isInteger(v) && v >= 1 && v <= want[i])) return null;
    addThrow(run, character, results);
  }
  return run.pending ? null : run;
}

// Abilities that change how this Attribute's dice roll, for labels.
export function diceAbilitiesFor(character, attr) {
  return Object.keys(UNIVERSAL).filter((kind) => hasAbility(character, kind, attr));
}
