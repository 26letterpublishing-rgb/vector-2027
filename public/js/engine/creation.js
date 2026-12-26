// Character creation (Character Sheet and Attribute Unlocks r112526).
//   1. Choose Race.  2. Choose Class.  3. Choose 4 Skills that define you.
// Every chosen Skill starts at Level 2 and counts toward one Attribute:
// the first Skill in a family reveals that Attribute at Rating 1, each more
// one adds +1. Melee and Firearms (listed twice, in parentheses) first try to
// reveal STR / PER; if that Attribute is already showing they add to DEX.
// They are resolved after the other Skills, which reproduces all three worked
// examples in the source document. No starting XP.
import { ATTRIBUTES, SKILLS, ALL_SKILLS, NULL_SKILLS, SECRET_SKILLS, CONFIG } from "./config.js";
import { dicePoolForRating } from "./dice.js";
import { exertionMax } from "./rules.js";
import { giveGhostwalkerEyes, NINJA_CLASS, ninjaPickError, installStartingCybernetics } from "./cybernetics.js";
import { cleanProfile, newNetwork } from "./network.js";
import { SPRITES, PC_SPRITES } from "../ui/sprites.js";

export const RACES = ["Human", "Xithx", "Nordic Flaxen", "Draco Prime", "Grey"];
// Jason, 2026-12-01: the race "Greys" is now "Grey". Older saves are renamed when they load.
export const raceName = (race) => (race === "Greys" ? "Grey" : race);
// Xithx are NPCs only (Jason, 2026-11-30: "maybe they should simply be an
// unplayable race" ... "yes, and yes"): fewer than ten are on Earth, so
// players choose from the other four; the GM can still make Xithx NPCs. A
// character saved as Xithx before this keeps working.
export const NPC_ONLY_RACES = ["Xithx"];
export const HUMAN_START_XP = 20;
// Race starting Abilities (Jason, 2026-12-07) replace Race Abilities from the Milestone draws. Characters made before
// get them when their room or campaign loads: the blank Race cards they drew go*, and a Human gets the 20 XP once*.
// Brutal Dice became Brutal Fusion and Brutal Explosions (Jason, 2026-12-13): whoever had it gets both. Cards already
// offered or locked become Brutal Fusion*; a ban covers both*.
export function splitBrutal(c) {
  const had = (c?.abilities || []).find((a) => a?.id === "brutal");
  if (had) {
    const { name: _, ...rest } = had;
    c.abilities = c.abilities.flatMap((a) => (a?.id !== "brutal" ? [a] : [["brutal-fusion", "Brutal Fusion"], ["brutal-explosions", "Brutal Explosions"]]
      .filter(([id]) => !c.abilities.some((x) => x?.id === id)).map(([id, name]) => ({ ...rest, id, name }))));
  }
  if (c?.bannedAbilities?.includes("brutal")) c.bannedAbilities = [...new Set(c.bannedAbilities.flatMap((id) => (id === "brutal" ? ["brutal-fusion", "brutal-explosions"] : [id])))];
  for (const [slot, id] of Object.entries(c?.lockedAbilities || {})) if (id === "brutal") c.lockedAbilities[slot] = "brutal-fusion";
  for (const m of c?.pendingMilestones || []) if (Array.isArray(m?.options)) m.options = m.options.map((id) => (id === "brutal" ? "brutal-fusion" : id));
  return c;
}
export function applyRaceStart(c) {
  splitBrutal(c);
  if (!c || c.team === "npc") return c;
  if (Array.isArray(c.abilities)) c.abilities = c.abilities.filter((a) => !/^ph:race:/.test(String(a?.id || "")));
  if (!c.raceStart) {
    if (c.race === "Human") c.xp = (c.xp || 0) + HUMAN_START_XP;
    c.raceStart = true;
  }
  return c;
}
// Draco Prime: Shapeshift (Jason, 2026-12-07: "change their character icons at any time"). trueSprite keeps their own
// icon while they wear another; going back to it clears it. Any icon in the game, Xithx's included*.
export const SHAPESHIFT_RACE = "Draco Prime";
export const ownSprite = (c) => c.trueSprite || c.sprite;
export const canShapeshiftTo = (sprite) => SPRITES.includes(sprite);
export function shapeshift(c, sprite) {
  if (!canShapeshiftTo(sprite)) return false;
  if (!c.trueSprite) c.trueSprite = c.sprite;
  c.sprite = sprite;
  if (sprite === c.trueSprite) delete c.trueSprite;
  return true;
}
// The one-line Race starting Ability shown in creation and on the sheet.
export const RACE_ABILITY = {
  Human: { name: "Head Start", text: "You start with 20 XP to spend." },
  "Nordic Flaxen": { name: "Sturdy Frame", text: "Your Threshold is doubled, for Stability and Core marks alike. Armor stays the same." },
  "Draco Prime": { name: "Shapeshift", text: "Change your character icon any time, even mid-fight, to look like someone else." },
  Grey: { name: "Engineered Mind", text: "INT, PER, REA and WIL dice cost 2 XP less. Your Core marks soak only half your Threshold." },
};
export const PLAYABLE_RACES = RACES.filter((r) => !NPC_ONLY_RACES.includes(r));
// What each Race is, shown when it's picked (Jason, 2026-11-30: "small text
// after you click ALL races that explain what they are. Even humans").
// From "03 Other Resources/Full Lore/AI Handoff/VECTOR - Master Lore Handoff.md".
export const RACE_TEXT = {
  // Jason, 2026-12-02: no other races in the Human text.
  Human: "Most of Earth, and the people every system was built around. Humans run the shops, fill the offices and keep the lights on, and most never question the system they live in. They have no special gifts, just grit, luck and a knack for adapting to anything. The Network watches humans closer than anyone, which is exactly why the clever ones have learned to slip through its cracks.",
  "Nordic Flaxen": "The most visible of Earth's alien peoples. Flaxen mostly look human and live openly among humans, and many were born and raised right here, with the local accent to prove it. Being Flaxen says nothing about where your loyalties lie. Anyone who tries to guess a Flaxen's side from the name alone usually guesses wrong.",
  "Draco Prime": "More common than anyone admits, and almost never seen. The Prime once moved among government leaders, back when governments held real power. Now they're found among the corporate elite, often wearing the face of someone important, and they rarely show their true forms. Humanity's welfare seems to matter to them only by accident. What they want in the end, nobody knows.",
  Grey: "A biologically engineered people. Some Greys seem to have souls, while others act more like drones. They generally care about humanity's survival and growth, but they rarely step in, unless another alien people threatens to harm or rule humans. The Greys have made larger forms too: the Tall Greys, whose white-skinned members are called Tall Whites.",
};
// Classes (Jason, 2026-11-28: "I'd like the Classes to be changed to the ones
// mentioned in the txt files"): the 12 concepts Jason singled out or brought
// back in "02 Complication Phase/Races and Classes/AI Handoff/VECTOR - Races
// and Classes Handoff.md". They replace the placeholders "Class 1"–"Class 12"
// in the same order. Jason (2026-11-28): "Ghostwalker and Digital Ghost sound
// too similar": Ghostwalker is the character with Ghost Eyes, and Digital
// Ghosts became Trace Eraser. No mechanical effect yet; later they add to the pool of
// Abilities offered at Milestones.
// The first 12 (kept for old "Class N" names and old placeholder Abilities).
export const OLD_CLASSES = [
  "Drone Shepherd", "Surveillance Specialist", "Trace Eraser", "Statistics Junkie",
  "Ghostwalker", "Data Auditor", "Signal Hunter", "Future Broker",
  "Overlay Tactician", "Pattern Breaker", "Chaos Engineer", "Black Courier",
];
// Jason (2026-12-06): "Some of these feel a bit too similar... I'd like fewer classes. Let's do 6 classes."
// Surveillance Specialist, Pattern Breaker, Data Auditor and Statistics Junkie became the Signal Hunter (watching
// and investigating; luck and odds stay the Chaos Engineer's); Trace Eraser joined the Ghostwalker; Future
// Broker joined the Black Courier (favours and deals). Then (Jason, same day): "Let's fold overlay into shepherd,
// and add a new class: cyborg ninja." The Drone Shepherd keeps battlefield control.
export const CLASSES = ["Drone Shepherd", "Ghostwalker", "Signal Hunter", "Cyborg Ninja", "Chaos Engineer", "Black Courier"];
// Every Class name there has ever been (old placeholder Abilities still read).
export const ALL_CLASS_NAMES = [...new Set([...OLD_CLASSES, ...CLASSES])];
// One-line themes from the same handoff, shown when choosing a Class.
export const CLASS_TEXT = {
  "Drone Shepherd": "Tends a flock of small drones.",
  Ghostwalker: "Sees the world through Ghost Eyes: gray irises with a pale blue glow. Leaves no trace behind.",
  "Signal Hunter": "Watches people, places and the Network, and connects what they find.",
  "Cyborg Ninja": "Part machine, all blade: speed, steel and strikes nobody sees coming.",
  "Chaos Engineer": "Answers a culture of prediction with deliberate unpredictability.",
  "Black Courier": "Moves what must cross the city out of public view, and knows who owes whom.",
};
// Characters made before the names existed ("Class 3") get the name in the
// same position ("Statistics Junkie"). "Statistics Junkies" became
// "Statistics Junkie" (Jason, 2026-11-30, so it reads "a professional
// Statistics Junkie"). Anything else is kept as it is.
// The 6 Classes (2026-12-06): the merged ones move to the Class they joined.
const RENAMED_CLASSES = {
  "Statistics Junkies": "Signal Hunter", "Statistics Junkie": "Signal Hunter", "Surveillance Specialist": "Signal Hunter",
  "Pattern Breaker": "Signal Hunter", "Data Auditor": "Signal Hunter", "Trace Eraser": "Ghostwalker", "Future Broker": "Black Courier",
  "Overlay Tactician": "Drone Shepherd",
};
export function upgradeClassName(name) {
  const m = /^Class (\d{1,2})$/.exec(String(name ?? ""));
  const named = m && OLD_CLASSES[Number(m[1]) - 1] ? OLD_CLASSES[Number(m[1]) - 1] : name;
  return RENAMED_CLASSES[named] || named;
}
// Retired Skills (Jason, 2026-11-28: "If there is a Poise skill, remove
// it"). Their levels are added to the Skill that took their place.
export const RETIRED_SKILLS = { Poise: "Composure" };
export function upgradeSkills(skills) {
  const out = { ...(skills || {}) };
  for (const [old, now] of Object.entries(RETIRED_SKILLS)) {
    if (out[old] == null) continue;
    const add = Math.max(0, Math.floor(Number(out[old]) || 0));
    delete out[old];
    if (add) out[now] = (Number(out[now]) || 0) + add;
  }
  return out;
}
export const upgradeSkillName = (s) => RETIRED_SKILLS[s] || s;
export const STARTING_SKILLS = 4;
export const STARTING_SKILL_LEVEL = 2;

// Skills listed under a second family in parentheses: they try that family
// first, otherwise they add to their governing Attribute.
export const TRY_FIRST = { Melee: { tries: "STR", governs: "DEX" }, Firearms: { tries: "PER", governs: "DEX" } };

// The family a Skill counts toward (for every Skill except the TRY_FIRST ones).
export function skillFamily(skill) {
  if (TRY_FIRST[skill]) return TRY_FIRST[skill].governs;
  if (Object.values(NULL_SKILLS).includes(skill)) return "NUL";
  if (Object.values(SECRET_SKILLS).includes(skill)) return "WIL";
  return ATTRIBUTES.find((key) => SKILLS[key].includes(skill)) || null;
}

// Draft one-line descriptions (Claude Code, 2026-11-28) for Jason to review.
export const SKILL_TEXT = {
  "Digital Invisibility": "Go unseen by cameras, scanners, and the Network. Adds to Null rolls.",
  "Reality Bending": "Push at what is real until it gives. Adds to Null rolls.",
  Telepathy: "Speak without words to anyone you can see.",
  "Animal Ken": "Read, calm and handle animals.",
  Athletics: "Run, climb, jump and swim. Adds to your Move Speed.",
  Awareness: "Notice what is around you. Lengthens your Command Window.",
  Brawn: "Lift, push, carry and force things with raw strength.",
  "Break Free": "Escape grabs, holds and restraints.",
  Composure: "Steady hands and balance under pressure. Shortens Recovery.",
  Computers: "Use, search and break into computer systems.",
  Creativity: "Improvise, invent and find unusual solutions.",
  Deceive: "Lie convincingly and mislead people.",
  Disarm: "Knock or twist a weapon out of someone's hands.",
  Disguise: "Change how you look to pass as someone else.",
  Dodge: "Get out of the way of attacks. Added to Dodge rolls.",
  Firearms: "Aim and fire guns.",
  Gambling: "Read odds and opponents in games of chance.",
  Incognito: "Blend into a crowd and go unnoticed.",
  Initiative: "Think fast. Your Decision meter fills sooner.",
  Intimidate: "Make people back down through threat or presence.",
  Intuition: "Trust your gut; sense when something is wrong.",
  Investigate: "Search scenes and piece clues together.",
  Mathematics: "Calculate, estimate and work with numbers.",
  Mechanics: "Repair, build and sabotage machines.",
  Medical: "Treat wounds and stabilize the injured.",
  Melee: "Fight hand to hand. Added to To-Hit and speeds up punches.",
  Navigate: "Find your way through cities, maps and networks.",
  Ordnance: "Handle explosives and heavy weapons. Aims and fires the Rocket Launcher.",
  Persuade: "Convince people with reason and charm.",
  Psychology: "Understand how people think and what drives them.",
  Resilience: "Shrug off pain and injury. Each level cancels 1 point of the penalty from lost Core marks.",
  "Resist Death": "Hold on when you should go down.",
  "Self-Control": "Keep your nerve; resist fear and temptation.",
  Stealth: "Move without being seen or heard.",
  Teaching: "Pass your know-how on to others.",
  Technology: "Understand and operate advanced devices.",
  Thievery: "Pick locks, lift wallets and palm objects.",
  Vehicles: "Drive and pilot vehicles.",
};

// Ratings revealed by an ordered list of Skills. Returns
// { ratings: {ATTR: rating}, steps: [{ skill, attribute, rating, revealed }] }.
export function startingRatings(skills) {
  const ratings = {};
  const steps = [];
  const bump = (skill, attribute) => {
    const revealed = !ratings[attribute];
    ratings[attribute] = (ratings[attribute] || 0) + 1;
    steps.push({ skill, attribute, rating: ratings[attribute], revealed });
  };
  for (const skill of skills) if (!TRY_FIRST[skill]) bump(skill, skillFamily(skill));
  for (const skill of skills) {
    const rule = TRY_FIRST[skill];
    if (rule) bump(skill, ratings[rule.tries] ? rule.governs : rule.tries);
  }
  return { ratings, steps };
}

// A birthday is { month: 1-12, day: 1-31 } (no year); null if it isn't a real date.
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function cleanBirthday(b) {
  const month = Math.floor(Number(b?.month));
  const day = Math.floor(Number(b?.day));
  return month >= 1 && month <= 12 && day >= 1 && day <= MONTH_DAYS[month - 1] ? { month, day } : null;
}
export function randomBirthday(rng = Math.random) {
  const month = 1 + Math.floor(rng() * 12);
  return { month, day: 1 + Math.floor(rng() * (month === 2 ? 28 : MONTH_DAYS[month - 1])) };
}

// The Newbie Room's character: 4 starting Skills that reveal as few
// Attributes as possible and unlock nothing extra (no Tackle, Prone, Aim,
// Exertion or Insight). Every such set is 4 Charm Skills; one at random.
let newbieSets = null;
export function newbieSkills(rng = Math.random) {
  if (!newbieSets) {
    let best = Infinity;
    newbieSets = [];
    const S = ALL_SKILLS;
    for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) for (let c = b + 1; c < S.length; c++) for (let d = c + 1; d < S.length; d++) {
      const skills = [S[a], S[b], S[c], S[d]];
      if (skills.includes("Brawn")) continue; // Brawn 2 unlocks Tackle
      const { ratings } = startingRatings(skills);
      const r = (k) => ratings[k] || 0;
      if (r("DEX") >= 3 || r("PER") >= 3 || r("WIL") >= 2 || r("INT") >= 2) continue; // Prone, Aim, Exertion, Insight
      const score = Object.values(ratings).filter(Boolean).length;
      if (score < best) { best = score; newbieSets = []; }
      if (score === best) newbieSets.push(skills);
    }
  }
  return [...newbieSets[Math.floor(rng() * newbieSets.length)]];
}

export function validateChoices({ name, race, className, skills, sprite, color, birthday, cybernetics }) {
  if (!String(name || "").trim()) return "Give your character a name.";
  if (!PLAYABLE_RACES.includes(race)) return "Choose a Race.";
  if (!CLASSES.includes(className)) return "Choose a Class.";
  if (className === NINJA_CLASS) { const e = ninjaPickError(cybernetics); if (e) return e; }
  if (!Array.isArray(skills) || skills.length !== STARTING_SKILLS) return `Choose ${STARTING_SKILLS} Skills.`;
  if (new Set(skills).size !== skills.length) return "Each Skill can only be chosen once.";
  if (!skills.every((s) => ALL_SKILLS.includes(s))) return "Unknown Skill.";
  if (sprite != null && !/^[A-Za-z-]{2,40}$/.test(sprite)) return "Unknown icon.";
  if (color != null && !/^#[0-9a-fA-F]{6}$/.test(color)) return "Pick an ATB color.";
  if (birthday != null && !cleanBirthday(birthday)) return "That birthday isn't a real date.";
  return null;
}

// The darker tint the Decision ring uses under the ATB colour (same formula
// as the duel's colour picker).
// Two characters in a room never share a Color ID (Jason, 2026-12-04: exact matches only; a close shade is fine).
// The name of whoever already has this color, or null.
export function colorOwner(characters, color) {
  const want = String(color || "").toLowerCase();
  const c = (characters || []).find((ch) => ch && String(ch.color || "").toLowerCase() === want);
  return c ? c.name || "Another player" : null;
}
// Two PCs in a room never share a character icon (Jason, 2026-12-23). The name of whoever has this one, or null. A
// Draco Prime counts by their own icon, so Shapeshift can still copy someone's look and blocks nobody.
export function spriteOwner(characters, sprite) {
  const c = (characters || []).find((ch) => ch && ownSprite(ch) === sprite);
  return c ? c.name || "Another player" : null;
}
// The icon itself when it's free, otherwise a free one at random (every icon taken: the same one).
export function freeSprite(characters, sprite, rng = Math.random) {
  if (!spriteOwner(characters, sprite)) return sprite;
  const free = PC_SPRITES.filter((s) => !spriteOwner(characters, s));
  return free.length ? free[Math.floor(rng() * free.length)] : sprite;
}
export function darkTint(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift) => Math.round(((n >> shift) & 255) * 0.28).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

// Build a full character (same shape the combat engine uses) from the
// player's choices. Hidden Attributes keep their 1d4 baseline but stay hidden.
export function createCharacter(choices) {
  const error = validateChoices(choices);
  if (error) throw new Error(error);
  // Hold unlocks after the first Milestone (Jason, 2026-11-29). Characters
  // made before that rule (and the GM's NPCs) keep it.
  // Insight waits for the first Milestone or session (Jason, 2026-12-11; engine/insight.js).
  return { ...buildCharacter(choices), holdLocked: true, insightUnlocked: 0 };
}

// The same build without validation, for the live preview while choosing
// (any number of Skills, name may be empty).
export function buildCharacter({ id = "preview", name = "", race = null, className = null, skills = [], sprite = "Commuter", color = "#14b8a6", profile = null, birthday = null, cybernetics = null }) {
  const { ratings } = startingRatings(skills);
  const attributes = {};
  for (const key of ATTRIBUTES) {
    attributes[key] = { dice: dicePoolForRating(ratings[key] || 1), visible: Boolean(ratings[key]) };
  }
  const character = {
    id, name: String(name).trim().slice(0, 32), team: "pc", sprite, color, colorDark: darkTint(color),
    ...(cleanBirthday(birthday) ? { birthday: cleanBirthday(birthday) } : {}),
    race, className, startingSkills: [...skills],
    attributes,
    skills: Object.fromEntries(skills.map((s) => [s, STARTING_SKILL_LEVEL])),
    hp: { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks },
    exertion: { current: 0, max: 0 },
    // Human (Race, Jason 2026-12-07): "Start with 20 experience", saved to spend from the first session.
    xp: race === "Human" ? HUMAN_START_XP : 0,
    raceStart: true,
    // Network ID (shown on the Network Profile) and the Network's scores.
    profile: cleanProfile(profile || {}),
    network: newNetwork(),
    created: new Date().toISOString(),
  };
  giveGhostwalkerEyes(character); // Ghostwalkers start with Ghost Eyes (and Null)
  // Cyborg Ninjas start with the 3 Cybernetics they picked (Jason, 2026-12-06).
  if (className === NINJA_CLASS && !ninjaPickError(cybernetics)) installStartingCybernetics(character, cybernetics);
  character.exertion.max = exertionMax(character);
  character.exertion.current = character.exertion.max;
  return character;
}
