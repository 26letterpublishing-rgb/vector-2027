// Abilities (Jason, 2026-11-28): after each Milestone the player is offered
// three random Abilities (or the XP). The draw is a weighted lottery: every
// Ability the character qualifies for puts "balls" in, and raising an
// Attribute adds balls to that Attribute's Abilities, so a player can load the
// draw toward the build they want ("Character Sheet and Attribute Unlocks
// r112526": "Deliberate investment in an Attribute can load the weighted ball
// system toward a desired Aspect"). An Ability already owned leaves the lottery.
//
// Pure functions only: no randomness except through the rng passed in.
import { ATTRIBUTES, MINI_RULES } from "./config.js";
import { CLASSES, ALL_CLASS_NAMES, RACES } from "./creation.js";
import { attributeRating, skillLevel, dieUp, rollingDice, canAim } from "./rules.js";
import { REAL_CLASS_ABILITIES, GHOST_EYES, CLASS_BONUS, GHOST_HIGH_BALLS } from "./classabilities.js";
import { cyberCount, characterMilestones } from "./cybernetics.js";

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
    text: "Every die you roll for this Attribute is one size bigger (d4→d6 … d10→d12, d12→d20).",
    balls: { 15: 1, 16: 2 },
  },
};

// Universal Abilities that come from a Skill (Jason, 2026-11-28). Balls by
// Skill level; `requires` is the Attribute Ratings needed to be in the draw
// at all. `attr` colours its card (the multiplier it powers up).
export const POWER_PER_EXERTION = 0.5;
export const SKILL_ABILITIES = {
  "broken-vessel": {
    title: "Broken Vessel Shot", skill: "Firearms", attr: "PER", requires: { PER: 3, DEX: 3 },
    balls: { 3: 1, 4: 4, 5: 16 },
    text: "When you're about to roll a gun's damage, spend Exertion for a damage multiplier of its own: ×1.5 for 1 point, +0.5 more per point. Not for rocket launchers.",
  },
  "mega-melee": {
    title: "Mega-Power Melee", skill: "Melee", attr: "STR", requires: { STR: 3, DEX: 3 },
    balls: { 3: 1, 4: 4, 5: 16 },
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
    balls: { 2: 1, 3: 4, 4: 8, 5: 16 },
    text: "1 Poise point per 2 levels of Composure, full again every fight. Spend one to ignore a Stagger or an interrupt, or after a failed Dodge to cancel the damage multiplier from your stopwatch phase.",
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
  text: "Your death saves are 5 easier: every death save difficulty is 5 lower.",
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
// skill you have higher than them." (engine/teaching.js). The name is a placeholder.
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
const ownsAny = (prefix) => (c) => (c?.abilities || []).some((a) => String(a.id || "").startsWith(prefix));
Object.assign(SKILL_ABILITIES, {
  carnage: {
    title: "Carnage", rating: "DEX", attr: "DEX", requires: {},
    balls: { 6: 1, 8: 2, 10: 4, 12: 8 },
    text: "For every 5 points your To-Hit beats the Dodge, add 1 more weapon damage die (the size of the weapon's biggest die). A rocket counts how far it beats the number it needs to land.",
  },
  shrapnel: {
    title: "Shrapnel", skill: "Ordnance", attr: "PER", requires: {},
    needs: ownsAny("explode:"), needsText: "any Dice Explosions!",
    balls: { 4: 1, 5: 2, 6: 4, 7: 8 },
    text: "Every die that explodes on your To-Hit roll adds 1 weapon damage die.",
  },
  shatterpoint: {
    title: "Shatterpoint", skill: "Mathematics", attr: "INT", requires: {},
    needs: ownsAny("fusion:"), needsText: "any Die Fusion",
    balls: { 4: 1, 5: 2, 6: 4, 7: 8 },
    text: "Every fused pair on your To-Hit roll adds 1d20 to the damage roll.",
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
  brutal: {
    title: "Brutal Dice", rating: "STR", attr: "STR", requires: {},
    needs: (c) => ownsAbility(c, "fusion:STR") || ownsAbility(c, "explode:STR"), needsText: "STR Die Fusion or STR Dice Explosions!",
    balls: { 8: 1, 10: 2, 12: 4, 14: 8 },
    text: "Your damage dice explode and fuse. A die on its max sprouts a die one size bigger into the damage; a matching pair fuses and counts double (5 + 5 → 20).",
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
  "practice-roll": {
    title: "Practice Roll", attr: "CHA", requires: {},
    sources: [{ rating: "CHA", balls: { 4: 1, 5: 2 } }, { skill: "Gambling", balls: { 1: 1, 2: 2, 3: 4 } }, { skill: "Mathematics", balls: { 1: 1, 2: 2, 3: 4 } }],
    text: "The first time each session you spend Reverence to reroll a check (To-Hit, Dodge or a GM's check), it costs 1 instead of 2.",
  },
  sidestep: {
    title: "Sidestep", attr: "REA", requires: {},
    sources: [{ rating: "REA", balls: { 4: 1, 5: 2, 6: 3 } }, { skill: "Composure", balls: { 1: 1, 2: 2, 3: 4 } }],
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
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "You no longer get −2 Defense during Execution.",
};
SKILL_ABILITIES["quick-recovery"] = {
  title: "Quick Recovery", attr: "REA", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.quickRecoveryBalls, tagText: "Rare",
  text: "Caught in Recovery, your highest defense die is no longer set aside (the −2 still applies).",
};
SKILL_ABILITIES["coiled"] = {
  title: "Coiled", attr: "REA", requires: {}, mini: true, // REA like Dodge (Jason, 2026-12-02)
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "+1 Defense during Preparation.",
};
SKILL_ABILITIES["thick-hide"] = {
  title: "Thick Hide", attr: "HTH", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Hits on you during Preparation do ×1.25 damage instead of ×1.5.",
};
SKILL_ABILITIES["opportunist"] = {
  title: "Opportunist", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Your hits on someone in Recovery do ×2.25 damage instead of ×2.",
};
SKILL_ABILITIES["cool-head"] = {
  title: "Cool Head", attr: "INT", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "+8 seconds on your Command Window.",
};
SKILL_ABILITIES["slow-panic"] = {
  title: "Slow Panic", attr: "WIL", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "When your Command Window runs out, everyone else moves at 0.1× speed instead of 0.2×.",
};
SKILL_ABILITIES["first-off-the-line"] = {
  title: "First Off the Line", attr: "REA", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Your Decision meter starts every fight at 30% instead of 0%.",
};
SKILL_ABILITIES["kip-up"] = {
  title: "Kip-Up", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Stand Up works like a Move: when you're up, you act right away.",
};
SKILL_ABILITIES["hit-the-deck"] = {
  title: "Hit the Deck", attr: "DEX", requires: {DEX: 3}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Going Prone works like a Move: once you're down, you act right away.",
};
SKILL_ABILITIES["low-guard"] = {
  title: "Low Guard", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "While prone you get −2 Defense against melee instead of −4.",
};
SKILL_ABILITIES["door-knocker"] = {
  title: "Door Knocker", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Closed doors cost you half the usual extra time.",
};
SKILL_ABILITIES["pack-mule"] = {
  title: "Pack Mule", attr: "STR", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Carrying a body, you move at ¾ speed instead of ½.",
};
SKILL_ABILITIES["quick-hands"] = {
  title: "Quick Hands", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Drawing a weapon takes 0.25 s less.",
};
SKILL_ABILITIES["pickpocket"] = {
  title: "Pickpocket", attr: "DEX", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Loot takes 1 second instead of 2.",
};
SKILL_ABILITIES["steady-aim"] = {
  title: "Steady Aim", attr: "PER", requires: {}, mini: true,
  needs: (c) => canAim(c), needsText: "Aim",
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Each Aim takes 0.25 s less (an Aim never goes below 0.25 s).",
};
SKILL_ABILITIES["clear-eyes"] = {
  title: "Clear Eyes", attr: "PER", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "Flashbangs no longer interrupt your actions (the rest of the flash still hits you).",
};
SKILL_ABILITIES["shrug-it-off"] = {
  title: "Shrug It Off", attr: "WIL", requires: {}, mini: true,
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "A Stagger stops your stopwatch for 1.5 s instead of 2.",
};
SKILL_ABILITIES["deep-breath"] = {
  title: "Deep Breath", attr: "WIL", requires: {}, mini: true,
  needs: (c) => Boolean(c?.attributes?.WIL?.visible), needsText: "Willpower",
  ballsFor: () => MINI_RULES.balls, tagText: "Rare",
  text: "+1 Exertion at the start of each fight (never past your maximum).",
};
// Showstopper (Jason, 2026-11-29; first called "Narrative Advantage"): the
// GM rewards a well-narrated attack with ×1.0 to ×1.5 damage.
SKILL_ABILITIES.showstopper = {
  title: "Showstopper", attr: "CHA", requires: {},
  sources: [{ rating: "CHA", balls: { 4: 1, 5: 2 } }, { skill: "Persuade", balls: { 1: 2, 2: 4 } }],
  text: "Narrate your attack well: the GM rewards it with up to ×1.5 damage (×1.0 to ×1.5, in steps of 0.1), its own multiplier.",
};
// Joker (Jason, 2026-12-07): a special rare Ability. 1 ball at Gambling 7 and 1 at Null 12 (*they add up: 2 with
// both). The effect is in rules.js computeDamage (joker).
SKILL_ABILITIES.joker = {
  title: "Joker", attr: "CHA", requires: {},
  sources: [{ skill: "Gambling", balls: { 7: 1 } }, { rating: "NUL", balls: { 12: 1 } }], tagText: "Rare · Gambling 7 · Null 12",
  text: "Your biggest damage multiplier is doubled.",
};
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
  text: "Tap this Ability on your Abilities tab to look inside the machine: every ball in your lottery, by color and icon. At a Milestone, your three draws drop out of its chutes.",
};
// Lock-On (Jason, 2026-11-29): lock offered Abilities at a Milestone; each
// stays in its slot at every Milestone until it's taken or unlocked (up to
// three, one per slot: Jason).
SKILL_ABILITIES["lock-on"] = {
  title: "Lock-On", attr: "INT", requires: {},
  sources: [{ rating: "INT", balls: { 4: 1, 5: 2, 6: 4, 7: 8 } }, { skill: "Mechanics", balls: { 2: 1, 3: 2, 4: 4 } }],
  text: "At a Milestone, lock any of the offered Abilities (🔒). Each stays in its slot at every Milestone until you take it or unlock it.",
};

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
  text: "At every 5th Milestone (5, 10, 15 …) the XP is greyed out, but the Ability you choose comes with the XP too.",
};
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
export function rerollOptions(character, entry, keepSlots = [], rng = Math.random, exclude = []) {
  if (!ownsAbility(character, "one-free-reroll") || entry?.rerolled || !entry?.options?.length) return null;
  const canLock = ownsAbility(character, "lock-on");
  const keep = new Set((canLock ? keepSlots : []).map(Number).filter((s) => Number.isInteger(s) && entry.options[s]));
  const kept = [...keep].map((s) => entry.options[s]);
  const fresh = drawAbilities(character, rng, entry.options.length - keep.size, [...entry.options, ...exclude]);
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
export function drawWithLocks(character, rng = Math.random, n = 3, exclude = []) {
  const locks = ownsAbility(character, "lock-on") ? character.lockedAbilities || {} : {};
  const keep = Object.entries(locks).filter(([, id]) => id && !ownsAbility(character, id) && !exclude.includes(id) && abilityInfo(id).kind);
  const lockedIds = keep.map(([, id]) => id);
  const fresh = drawAbilities(character, rng, n, [...lockedIds, ...exclude]);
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
// Chaos Engineer bonuses on a check (Jason, 2026-12-05): Lucky 7's, +2 for each die showing 7 on a Skill check;
// Agent of Chaos, outside fights, +1 per 20% of Vector Score (up to +8).
export function checkBonus(character, results = [], { skill = true, inFight = false } = {}) {
  let bonus = 0;
  if (skill && ownsAbility(character, "ce:lucky-sevens")) bonus += 2 * results.filter((v) => v === 7).length;
  if (!inFight && ownsAbility(character, "ce:agent-of-chaos")) bonus += Math.min(8, Math.floor((Number(character?.network?.vectorScore) || 0) / 20));
  return bonus;
}
// Luck Snowball (Chaos Engineer): every Critical Success gives +1 Reverence (capped like any Reverence). Returns true if it did.
export const REVERENCE_CAP = 10;
export function luckSnowball(character) {
  if (!ownsAbility(character, "ce:luck-snowball") || character.team === "npc") return false;
  const before = character.reverence || 0;
  character.reverence = Math.min(REVERENCE_CAP, before + 1);
  character.reverenceUnlocked = true;
  return character.reverence > before;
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
// Heads: exactly the Difficulty (II: double it, a critical success). Tails: one under it (a failure)*.
// Once a session (II: twice); II can spend 2 Reverence (1 with Kismet) to flip again.
export function coinFlipsLeft(character, session = 0) {
  const per = ownsAbility(character, "ce:coin-flip-2") ? 2 : ownsAbility(character, "ce:coin-flip") ? 1 : 0;
  const used = character?.coinFlips?.session === session ? character.coinFlips.used || 0 : 0;
  return Math.max(0, per - used);
}
export const coinTotal = (character, dc, heads) => (heads ? (ownsAbility(character, "ce:coin-flip-2") ? dc * 2 : dc) : Math.max(0, dc - 1));
export const coinReflipCost = (character) => (ownsAbility(character, "ce:kismet") ? 1 : 2);
export function useCoinFlip(character, session = 0) {
  if (!coinFlipsLeft(character, session)) return false;
  character.coinFlips = { session, used: (character.coinFlips?.session === session ? character.coinFlips.used || 0 : 0) + 1 };
  return true;
}
// Kismet (Chaos Engineer): every reroll costs 1.
export function rerollCost(character, { check = true } = {}) {
  if (ownsAbility(character, "ce:kismet")) return 1;
  return check && ownsAbility(character, "practice-roll") && !character.practiceRollSpent ? 1 : 2;
}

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
export const MOMENTUM_PER_HEX = 0.25;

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
// (no stun locks) and keeps its Poise on a stopwatch-phase damage multiplier.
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

// The basic rules in three short lines, for the Milestone cards ({A} = the
// Attribute).
const CARD_RULES = {
  fusion: ["Two matching {A} dice fuse into one", "Worth both added (5 + 5 → 10)", "Checks only · fuses once"],
  explode: ["A {A} die on its max sprouts a bigger die", "d4 → d6 … d12 → d20", "Joins the pool · can chain"],
  mastery: ["Every {A} die is one size bigger", "d10 → d12 · d12 → d20", "Always on"],
  "broken-vessel": ["Spend Exertion before gun damage", "Its own multiplier: +0.5 per point", "Stacks · not rocket launchers"],
  "mega-melee": ["Spend Exertion before melee damage", "Its own multiplier: +0.5 per point", "Stacks · Punch and blades"],
  stagger: ["Critical Melee hits stagger", "Target's stopwatch stops for 2 s", "Punch and blades"],
  poise: ["1 Poise point per 2 Composure", "Ignore a Stagger or an interrupt", "Or cancel the phase multiplier on a failed Dodge"],
  "ban-hammer": ["Smash offered Abilities (🔨)", "They leave your lottery until all others are chosen", "Up to 10 bans"],
  "lock-on": ["Lock offered Abilities (🔒)", "They stay in their slot", "Until you take or unlock them"],
  "rarity-detector": ["Milestone cards show each Ability's rarity", "Rare · Uncommon · Common · Frequent", "From your own lottery"],
  "one-free-reroll": ["Reroll the offered Abilities", "Once per Milestone award", "Locked cards stay"],
  "well-rounded": ["Every 5th Milestone: XP greyed out", "Choose an Ability, get the XP too", "No Abilities offered: XP stays open"],
  jidohanbaiki: ["See your lottery as balls", "Tap it on your Abilities tab", "Milestones drop from its chutes"],
  "custom-strikes": ["Build your own Punch / Katana", "Wind-up ↔ To-Hit · Swing ↔ damage", "Save up to 3 named moves"],
  "quick-aim-1": ["Each Aim: −0.25 s", "1.5 s → 1.25 s per Aim", "Aim faster, shoot sooner"],
  "quick-aim-2": ["Each Aim: another −0.25 s", "1.0 s per Aim", "Needs Quick Aim I"],
  "quick-aim-3": ["Each Aim: another −0.25 s", "0.75 s per Aim", "Needs Quick Aim II"],
  "quick-aim-4": ["Each Aim: another −0.25 s", "0.5 s per Aim", "Needs Quick Aim III"],
  "quick-aim-5": ["Each Aim: another −0.25 s", "0.25 s per Aim", "Needs Quick Aim IV"],
  anticipation: ["Decision starts filling", "as soon as you're in Recovery", "Act the moment Recovery ends"],
  "anticipation-2": ["Decision starts filling", "already in Execution", "Needs Anticipation"],
  showstopper: ["Narrate your attack", "The GM rewards it: ×1.0 to ×1.5", "Its own damage multiplier"],
  joker: ["Your biggest damage multiplier", "is doubled", "×3 Strength becomes ×6"],
  "quick-change": ["Armor on or off mid-fight", "takes 5 seconds instead of 10", "Still counts as Recovery"],
  adrenaline: ["+2 Exertion at the start", "of every fight", "Never past your maximum"],
  energy: ["+1 Max Exertion", "Refills when you rest", "One more d12 to spend"],
  "energy-2": ["Another +1 Max Exertion", "Refills when you rest", "Needs Energy"],
  "practice-roll": ["First check reroll each session", "costs 1 Reverence, not 2", "To-Hit, Dodge and GM checks"],
  sidestep: ["After a successful Dodge", "hop 1 hex any way, at once", "Your action carries on"],
  "committed": ["No −2 Defense","during Execution","Always on"],
  "quick-recovery": ["In Recovery","keep your highest defense die","The −2 still applies"],
  "coiled": ["+1 Defense","during Preparation","Always on"],
  "thick-hide": ["Hit in Preparation?","×1.25 damage, not ×1.5","Always on"],
  "opportunist": ["Hit someone in Recovery","×2.25 damage, not ×2","Always on"],
  "cool-head": ["+8 s","on your Command Window","Every turn"],
  "slow-panic": ["Command Window ran out?","Others move at 0.1×, not 0.2×","Until you choose"],
  "first-off-the-line": ["Decision meter starts","each fight at 30%","Instead of 0%"],
  "kip-up": ["Stand Up like a Move","act the moment you're up","No waiting for Decision"],
  "hit-the-deck": ["Go Prone like a Move","act the moment you're down","No waiting for Decision"],
  "low-guard": ["Prone vs melee:","−2 Defense, not −4","Always on"],
  "door-knocker": ["Closed doors","cost half the extra time","On every Move"],
  "pack-mule": ["Carry Body","at ¾ speed, not ½","Always on"],
  "quick-hands": ["Draw","0.25 s faster","On its own or before a shot"],
  "pickpocket": ["Loot","in 1 s, not 2","Same weapons as always"],
  "steady-aim": ["Each Aim 0.25 s faster","Never below 0.25 s","With Quick Aim too"],
  "clear-eyes": ["Flashbang?","your action isn't interrupted","The rest still applies"],
  "shrug-it-off": ["Staggered?","1.5 s, not 2","Always on"],
  "deep-breath": ["+1 Exertion","at the start of each fight","Never past your maximum"],
  "guard-up": ["0.1 s, then 5 s of guarding", "+(Dodge × 2) + 3 to every defense", "−1 every 0.5 s after the first second"],
  counterattack: ["Guarding, and a melee attack crit-fails?", "Strike back: time freezes 3 s", "Attack, but you can't move · needs Guard Up"],
  carnage: ["+1 weapon die per 5 points you beat the Dodge", "Size of the weapon's biggest die", "Rockets: beat the number to land"],
  shrapnel: ["Each die that explodes on To-Hit", "adds 1 weapon damage die", "Needs any Dice Explosions!"],
  shatterpoint: ["Each fused pair on To-Hit", "adds 1d20 to the damage", "Needs any Die Fusion"],
  "wm-melee": ["Melee damage dice one size bigger", "Blades and Punch · never past d12", "Added dice grow too"],
  "wm-firearms": ["Gun damage dice one size bigger", "Never past d12 · not rockets", "Added dice grow too"],
  brutal: ["Damage dice explode and fuse", "A fused pair counts double (5+5 → 20)", "Needs STR Fusion or Explosions"],
  cascade: ["A critical hit rolls", "twice as many damage dice", "Added dice included"],
  mentor: ["Every Milestone", "a random PC: +1 to a random Skill", "One you have higher than they do"],
  "calm-beast": ["Animals never attack you", "+1 Reverence per new animal you pet", "The GM runs it"],
  "stubborn-pulse": ["Death save difficulty −5", "Every death save", "Always on"],
  "long-fade": ["Death save after 60 s, not 20", "−1 s per death save rolled before", "Needs Resist Death 3"],
  sprint: ["2 s run-up, then ×1.8 Move Speed", "Dodge +2 while running", "Keep going during your next Recovery"],
  momentum: ["Move, then Punch or Slash next", "+0.25 damage multiplier per hex", "Up to your Move Speed · needs Athletics 3"],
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
  if (u && ATTRIBUTES.includes(attr)) {
    return { id: idOrName, kind, attr, pool: "universal", name: `${attr} ${u.title}`, text: u.text, rules: CARD_RULES[kind].map((r) => r.replace("{A}", attr)), tag: `${attr} Attribute` };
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
  Dice: ["fusion", "explode", "mastery", "brutal", "shrapnel", "shatterpoint", "cascade"],
  Offense: ["broken-vessel", "mega-melee", "carnage", "wm-melee", "wm-firearms", "showstopper", "joker", "momentum", "opportunist", "stagger", "custom-strikes"],
  Defense: ["guard-up", "counterattack", "sidestep", "poise", "committed", "coiled", "quick-recovery", "thick-hide", "low-guard", "shrug-it-off", "clear-eyes"],
  Speed: ["anticipation", "anticipation-2", "quick-aim-1", "quick-aim-2", "quick-aim-3", "quick-aim-4", "quick-aim-5", "steady-aim", "sprint", "quick-change", "quick-hands", "pickpocket", "kip-up", "hit-the-deck", "first-off-the-line", "door-knocker", "pack-mule"],
  Stamina: ["stubborn-pulse", "long-fade", "cool-head", "slow-panic", "energy", "energy-2", "adrenaline", "deep-breath", "practice-roll"],
  Milestones: ["mentor", "jidohanbaiki", "lock-on", "ban-hammer", "rarity-detector", "one-free-reroll", "well-rounded"],
};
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
  const level = from.skill ? skillLevel(character || {}, from.skill) : character?.attributes ? attributeRating(character, from.rating) : 0;
  const steps = level - from.start;
  return (noBonus ? 0 : CLASS_BONUS) + (steps < 0 ? 0 : 2 ** Math.min(4, steps));
}
// Commons halve once the Mid-game tier opens (Jason, 2026-11-30: weaker
// ones "loose balls after 8 so that they become more rare later on"; timed
// by the Mid-game unlock, not the Milestone count; only Common). Class 4 -> 2,
// Race 2 -> 1; never below 1.
export function heritageBalls(e, character = null) {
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
  && Object.entries(e.rating || {}).every(([a, r]) => attributeRating(character, a) >= r)
  && Object.entries(e.skills || {}).every(([k, r]) => skillLevel(character, k) >= r)
  && (!e.ownClass || ownedFromPool(character, e.pool) >= e.ownClass)
  && (!e.cyber || e.cyber.some((id) => cyberCount(character, id) > 0)); // Cyborg Ninja: a Cybernetic installed first

// ---------- Ghost Eyes Abilities (Jason, 2026-12-06) ----------
// Anyone with Ghost Eyes installed draws them; the high-Null ones join once Null is high enough.
export const hasGhostEyes = (character) => cyberCount(character, "ghost-eye") > 0;
const GHOST_BY_ID = Object.fromEntries(GHOST_EYES.map((e) => [e.id, e]));
export const ghostOpen = (character, e) => hasGhostEyes(character) && (!e.className || character?.className === e.className) && (!e.nul || (character?.attributes?.NUL ? attributeRating(character, "NUL") : 0) >= e.nul);
export const ghostBalls = (e, character = null) => (e.ballsPerMilestones ? Math.floor(characterMilestones(character) / e.ballsPerMilestones) : e.balls ?? GHOST_HIGH_BALLS);

function heritageInfo(id) {
  const g = GHOST_BY_ID[id];
  if (g) return { id, kind: id, attr: "NUL", pool: "null", name: g.title, text: g.text, tier: "common", tag: g.nul ? `Ghost Eyes · Null ${g.nul}` : "Ghost Eyes", effectKind: g.kind };
  for (const [kind, table] of [["class", CLASS_ABILITIES], ["race", RACE_ABILITIES]]) {
    for (const [name, list] of Object.entries(table)) {
      const e = list.find((x) => x.id === id);
      if (e) return { id, kind: id, attr: e.attr || null, pool: kind, name: e.title, text: e.text, tier: e.tier || "common", rules: e.rules, tag: `${name} ${kind === "class" ? "Class" : "Race"}`, effectKind: e.kind };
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

function fullLottery(character) {
  const list = [];
  for (const attr of ATTRIBUTES) {
    const rating = attributeRating(character, attr);
    for (const kind of Object.keys(UNIVERSAL)) {
      const id = abilityId(kind, attr);
      const balls = ballsAt(kind, rating);
      if (balls > 0 && !ownsAbility(character, id)) list.push({ id, balls });
    }
  }
  for (const [id, s] of Object.entries(SKILL_ABILITIES)) {
    if (ownsAbility(character, id)) continue;
    if (!Object.entries(s.requires).every(([a, r]) => attributeRating(character, a) >= r)) continue;
    if (!Object.entries(s.requiresSkills || {}).every(([k, r]) => skillLevel(character, k) >= r)) continue;
    if (s.needs && !s.needs(character)) continue;
    const balls = s.ballsFor ? s.ballsFor(character) : s.sources ? sourceBalls(character, s) : ballsAt(id, s.skill ? skillLevel(character, s.skill) : attributeRating(character, s.rating));
    if (balls > 0) list.push({ id, balls });
  }
  for (const e of heritagePools(character)) {
    if (!ownsAbility(character, e.id) && heritageOpen(character, e)) list.push({ id: e.id, balls: heritageBalls(e, character) });
  }
  for (const e of GHOST_EYES) {
    const balls = ghostBalls(e, character);
    if (balls > 0 && !ownsAbility(character, e.id) && ghostOpen(character, e)) list.push({ id: e.id, balls });
  }
  return list;
}

// Draw up to n different Abilities, each draw weighted by balls.
// exclude: ids already showing elsewhere (locked, or waiting in an unanswered
// Milestone). They stay out of this draw but do NOT count as owned, so an
// Ability that needs one of them (Quick Aim II, Anticipation II) can't sneak in.
export function drawAbilities(character, rng = Math.random, n = 3, exclude = []) {
  const skip = new Set(exclude);
  const pool = lottery(character).filter((e) => !skip.has(e.id));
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

// dieUp / rollingDice (Mastery!) live in rules.js so the Aim dice can use them.
export { dieUp, rollingDice };

// A roll that can grow. Fusion and Explosions work on Attribute checks
// (Jason: checks only, not damage). `owners` names the Attribute each die
// belongs to (null for an Exertion d12, which never fuses or explodes).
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
// A damage roll can run the same way (opts.damage): with Brutal Dice
// (opts.brutal) every damage die fuses and explodes, and a fused pair counts
// double (5 + 5 → 20; Jason: "Double is good").
export function newDiceRun(sides, owners, opts = {}) {
  return { values: [], loose: [], throws: [], fused: [], damage: Boolean(opts.damage), brutal: Boolean(opts.brutal), pending: { sides: [...sides], owners: [...owners] } };
}
const runFuses = (run, character, attr) => (run.damage ? run.brutal : Boolean(attr) && hasAbility(character, "fusion", attr));
const runExplodes = (run, character, attr) => (run.damage ? run.brutal : Boolean(attr) && hasAbility(character, "explode", attr));
// What a fused pair of face v is worth: both dice (checks), doubled for damage.
export const fusedValue = (run, v) => (run?.damage ? v * 4 : v * 2);

// The unfused dice waiting in the pool that a new die of this Attribute could
// still fuse with (for the 3D dice): [{ group: attr, value }].
export function fusePartners(run, character) {
  return (run?.loose || []).filter((d) => runFuses(run, character, d.attr)).map((d) => ({ group: d.attr, value: d.value }));
}

// The whole pool so far, for the 3D table: fused dice first, then the rest (rollPool's `table`).
export function tableDice(run) {
  return [...(run?.fused || []).map((f) => ({ fused: true, value: f.value })), ...(run?.loose || []).map((d) => ({ sides: d.sides, value: d.value, group: d.attr }))];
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
  results.forEach((v, i) => {
    if (!fusedIdx.has(i)) run.loose.push({ attr: owners[i], value: v, sides: sides[i] });
    // A die at its max still explodes when it fused (Jason: 2d6 both on 6
    // fuse into a 12, and 2d8 are added to the pool).
    const attr = owners[i];
    if (character && v === sides[i] && runExplodes(run, character, attr)) {
      next.sides.push(dieUp(sides[i]));
      next.owners.push(attr);
    }
  });
  run.throws.push({ sides: [...sides], results: [...results] });
  run.values = [...run.fused.map((f) => f.value), ...run.loose.map((d) => d.value)];
  run.pending = next.sides.length ? next : null;
  return run;
}

// Which Attribute each die of a check belongs to: the main Attribute's dice,
// then any extra Attribute's dice (Aim's PER), then Exertion d12s (null).
export function checkOwners({ attribute, count, extra = null, exertion = 0 }) {
  return [
    ...Array(count).fill(attribute),
    ...Array(extra?.count || 0).fill(extra?.attribute || null),
    ...Array(exertion).fill(null),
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
