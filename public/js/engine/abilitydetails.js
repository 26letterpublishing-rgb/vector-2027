// The longer explanation in a Milestone's "Choose this Ability?" window (Jason, 2026-12-14: "Abilities should show
// more details on how they work in the confirmation window"). Pure data and text, no DOM.
// Per Ability: `use` = how it comes up in play, `example` = one worked example. {A} = the Attribute.
// Class, Race and Ghost Eyes Abilities have only their own full text (Jason's words) and the game words below.
import { abilityInfo } from "./abilities.js";
import { attributeDice, skillLevel } from "./rules.js";
import { DIE_UPGRADE_COST, raceDiscount } from "./advancement.js";

const ALWAYS = "Always on. You don't have to do anything.";
const AT_MILESTONE = "Works when you choose a Milestone reward, right on the cards.";

export const ABILITY_DETAILS = {
  // Dice
  fusion: { use: "Happens by itself whenever you roll {A} for a check.", example: "You roll 5, 5 and 3 on your {A} dice. The two 5s become one 10, so you have a 10 and a 3." },
  explode: { use: "Happens by itself whenever you roll {A} for a check.", example: "Your d6 lands on 6, so a d8 joins the roll. If that d8 lands on 8, a d10 joins too." },
  mastery: { use: "On your Stats tab, tap an {A} d10 to spend XP on it.", example: "A d10 becomes a d12, so it can roll as high as 12." },
  "brutal-fusion": { use: "Happens by itself when you roll damage.", example: "You roll 5, 5 and 2 for damage. The 5s become 20, so you have 22 instead of 12." },
  "brutal-explosions": { use: "Happens by itself when you roll damage.", example: "A d8 lands on 8, so you add a d10 to the damage." },
  shrapnel: { use: "Happens by itself when your attack hits.", example: "Two dice explode on your To-Hit roll, so you roll 2 more damage dice, the size of your weapon's biggest die." },
  shatterpoint: { use: "Happens by itself when your attack hits.", example: "One pair fuses on your To-Hit roll, so you roll 1d20 more damage." },
  cascade: { use: "Happens by itself on a critical hit.", example: "A weapon that rolls 2d6 rolls 4d6, and the total still doubles for the critical." },
  // Offense
  "broken-vessel": { use: "You're asked how much Exertion to spend just before you roll a gun's damage. You can spend none.", example: "Spend 2 Exertion for ×2: a shot worth 12 damage does 24." },
  "mega-melee": { use: "You're asked how much Exertion to spend just before you roll melee damage. You can spend none.", example: "Spend 2 Exertion for ×2: a punch worth 12 damage does 24." },
  carnage: { use: "Happens by itself when your attack hits.", example: "Your To-Hit beats their Dodge by 11, so you roll 2 more damage dice." },
  "wm-melee": { use: ALWAYS, example: "A blade that rolls 2d6 rolls 2d8 in your hands." },
  "wm-firearms": { use: ALWAYS, example: "A gun that rolls 2d6 rolls 2d8 in your hands." },
  showstopper: { use: "Describe your attack out loud. The GM sets the bonus each time you attack.", example: "The GM loves it and gives you ×1.5: a hit for 20 does 30." },
  joker: { use: ALWAYS, example: "A hit with a ×2 and a ×3 normally does ×6. The ×3 becomes ×6, so it does ×12." },
  vector: { use: ALWAYS, example: "With a Vector Score of 60, a hit for 20 does 32. If your Score changes, so does this." },
  "killing-edge-1": { use: ALWAYS, example: "Hit someone with your Katana: the damage gets a ×1.25 Killing Edge I multiplier." },
  "killing-edge-2": { use: ALWAYS, example: "Hit someone with your Katana: the damage gets a ×1.25 Killing Edge II multiplier." },
  "killing-edge-3": { use: ALWAYS, example: "Hit someone with your Katana: the damage gets a ×1.25 Killing Edge III multiplier." },
  "killing-edge-4": { use: ALWAYS, example: "Hit someone with your Katana: the damage gets a ×1.25 Killing Edge IV multiplier." },
  "killing-edge-5": { use: ALWAYS, example: "Hit someone with your Katana: the damage gets a ×1.25 Killing Edge V multiplier." },
  momentum: { use: "Move, then Punch or Slash as your next action. Any other action in between loses the bonus.", example: "You move 3 hexes and punch: ×1.75 damage." },
  opportunist: { use: ALWAYS, example: "A plain hit of 20 on someone in Recovery does 45 instead of 40." },
  stagger: { use: "Happens by itself on your critical Melee hits.", example: "You land a critical punch on someone winding up a shot. Their shot comes 2 seconds later, giving you time to act or move." },
  "custom-strikes": { use: "Build a move in the Melee window when you attack, and save it with a name.", example: "Make the wind-up 20% longer for +2 To-Hit, or the swing 20% longer for +0.2 to its damage multiplier." },
  // Defense
  "guard-up": { use: "A new button in your combat actions.", example: "With Dodge 4, you add 11 to your defense rolls for the first second." },
  counterattack: { use: "Use Guard Up. If a melee attack against you critically fails, your chance comes by itself.", example: "Someone badly misses a punch while you guard. You get 3 seconds to hit back while everyone else is frozen, with +4 To-Hit." },
  sidestep: { use: "You're asked right after a successful Dodge. You can also stay where you are.", example: "Dodge a punch, then hop 1 hex so you're out of arm's reach." },
  poise: { use: "You're asked when a point could help. You choose whether to spend it.", example: "A hit is about to interrupt your attack. Spend 1 Poise, and your attack carries on." },
  committed: { use: ALWAYS, example: "Normally, being attacked while your own action is landing costs you 2 Defense. Now it costs nothing." },
  coiled: { use: ALWAYS, example: "Someone attacks while you're winding up a punch: you add 2 to your Dodge." },
  "quick-recovery": { use: ALWAYS, example: "You roll 8, 5 and 3 to Dodge during Recovery. Normally the 8 is taken away. Now you keep it." },
  "thick-hide": { use: ALWAYS, example: "A plain hit of 20 during your Preparation does 25 instead of 30." },
  "low-guard": { use: ALWAYS, example: "Normally, lying down costs you 4 Defense against melee. Now it costs nothing." },
  "shrug-it-off": { use: ALWAYS, example: "A Stagger that would stop you for 2 seconds stops you for 1.25." },
  "clear-eyes": { use: ALWAYS, example: "A Flashbang goes off while you're lining up a shot. You still fire, but the flash makes it harder to hit." },
  // Speed
  anticipation: { use: ALWAYS, example: "Your Recovery takes 3 seconds and your meter takes 5. Your next turn comes after 5 seconds instead of 8." },
  "anticipation-2": { use: ALWAYS, example: "Execution takes 2 seconds, Recovery 3 and your meter 5. Your next turn comes 5 seconds after Execution starts, instead of 10." },
  "quick-aim-1": { use: ALWAYS, example: "Aiming 4 times takes 5 seconds instead of 6." },
  "quick-aim-2": { use: ALWAYS, example: "Aiming 4 times takes 4 seconds instead of 5." },
  "quick-aim-3": { use: ALWAYS, example: "Aiming 4 times takes 3 seconds instead of 4." },
  "quick-aim-4": { use: ALWAYS, example: "Aiming 4 times takes 2 seconds instead of 3." },
  "quick-aim-5": { use: ALWAYS, example: "Aiming 4 times takes 1 second instead of 2." },
  "steady-aim": { use: ALWAYS, example: "Aiming 4 times takes 1 second less in all." },
  "deep-breath": { use: "Turn it on in the Fire Gun window when you shoot.", example: "Spend 1 Exertion and Aim once: you get the Aim's bonus, and the shot comes as fast as if you hadn't aimed." },
  sprint: { use: "A new button next to Move.", example: "Use it to cross open ground: after the run-up you cover 9 hexes in the time a Move covers 5." },
  "quick-change": { use: ALWAYS, example: "Put on a vest in the middle of a fight in 5 seconds." },
  "quick-hands": { use: ALWAYS, example: "A gun that takes 1 second to draw takes 0.75." },
  pickpocket: { use: ALWAYS, example: "Grab a fallen enemy's gear in 1 second and get back to the fight." },
  "kip-up": { use: ALWAYS, example: "You're knocked down. Stand up, then attack right away, without waiting for your Decision meter." },
  "hit-the-deck": { use: ALWAYS, example: "Drop to the ground, then shoot right away, without waiting for your Decision meter." },
  "first-off-the-line": { use: ALWAYS, example: "If your meter takes 10 seconds to fill, your first turn comes after 7." },
  "door-knocker": { use: ALWAYS, example: "A closed door adds 0.75 seconds to your Move instead of 1.5." },
  "pack-mule": { use: ALWAYS, example: "Carry a fallen friend to safety in two thirds of the usual time." },
  // Stamina
  "stubborn-pulse": { use: "Always on. It matters when you're dying.", example: "A death save that needs 15 needs 10 for you." },
  "long-fade": { use: "Always on. It matters when you're dying.", example: "Your friends have a full minute to reach you before your first death save." },
  "cool-head": { use: ALWAYS, example: "Your turn starts, and you have 8 more seconds to think before you must choose." },
  "slow-panic": { use: "Always on. It matters when you run out of time to choose.", example: "Others cover half as much ground while your time is up." },
  tanky: { use: ALWAYS, example: "With HTH 6 and Resilience 4, a Threshold of 18 becomes 30." },
  energy: { use: ALWAYS, example: "If your maximum is 2, it becomes 3." },
  "energy-2": { use: ALWAYS, example: "If your maximum is 3, it becomes 4." },
  adrenaline: { use: "Happens by itself when a fight starts.", example: "You're down to 1 Exertion of 4. The next fight starts you at 3." },
  "adrenaline-2": { use: "Happens by itself when your turn starts.", example: "You spend 1 Exertion to hit harder. When your next turn starts, you have it back." },
  "practice-roll": { use: "Happens by itself the first time you reroll each session.", example: "You have 1 Reverence and a bad roll. That's enough for your first reroll this session." },
  // Milestones and the story
  mentor: { use: "Happens by itself at every Milestone.", example: "You have Stealth 4 and a friend has Stealth 1. At the next Milestone, theirs could become 2." },
  "calm-beast": { use: "Always on. The GM plays the animals.", example: "A guard dog runs at your party. It walks right past you, and you can pet it." },
  jidohanbaiki: { use: "Tap it on your Abilities tab any time to look inside.", example: "The more balls an Ability has in the machine, the more likely it is to come up." },
  "lock-on": { use: AT_MILESTONE, example: "You want two of the three cards. Lock one, take the other, and the locked one is offered again next time." },
  "ban-hammer": { use: AT_MILESTONE, example: "Smash a card you'll never want, and it stops taking up one of your three slots." },
  "rarity-detector": { use: AT_MILESTONE, example: "A card marked Rare may not come up again for a long time. A Frequent one probably will." },
  "revered-advancement": { use: "Tap the button under your Reverence.", example: "You have 9 Reverence. Spend 8 and a Milestone reward is yours to choose, with 1 Reverence left." },
  "the-one": { use: "Always on.", example: "You roll a 1 on a d8 that can explode. It adds a d10, just as an 8 would." },
  "existential-6-ball": { use: "Always on, whenever you hit someone in a fight.", example: "Their HP icons each take 40 damage. You hit, and the next one becomes a 6 Ball. Your next hit for 46 loses only 6 to it, and 40 carries on." },
  mercury: { use: "Always on.", example: "Your Decision meter would take 8 seconds to fill. Now it takes 4." },
  venus: { use: "On from the start of each fight. It ends the first time you attack someone, and it's back in the next fight. Drones that shoot by themselves don't end it.", example: "You walk past two guards to the door. They can only shoot at your friends, until you throw a punch." },
  mars: { use: "Always on in a fight. It multiplies with any other Amp you have.", example: "You defeat a guard, and your Amp goes from ×1 to ×1.25. You defeat a second one, and it's ×1.5." },
  jupiter: { use: "Always on in a fight.", example: "A guard 3 hexes from you runs for the door. The move would take 4 seconds, but now it takes 8. If the guard ran at you, it would still take 4." },
  saturn: { use: "It works by itself, on the first hit that would damage you, even a small one. Fire and other damage over time go around it.", example: "A bullet would do 400 damage to you. The ring stops all of it. For the next 60 seconds you have no ring." },
  uranus: { use: "Always on, with any kind of attack. Mechs don't fall over.", example: "Your pistol shot is a critical hit. The guard takes the damage and falls prone." },
  neptune: { use: "Always on in a fight. A miss doesn't end it, but attacking someone else does.", example: "You hit the same guard three times: the first hit does its normal damage, the second does ×1.25, and the third does ×1.5." },
  "golden-token": { use: "Tap it on your Abilities tab, then open your next Milestone. It works once.", example: "You're a Black Courier. Your next Milestone offers a Chaos Engineer's Ability and two others you have never been offered. Locked cards wait for the Milestone after that." },
  telepathy: { use: "???", example: "???" },
  "26letterpublishing": { use: "???", example: "???" },
  "full-moon": { use: "Always on, for every attack. The moon goes by the in-game date, so rests and skipped time move it too.", example: "At a half moon your hits get Amp ×1.5. 12 in-game hours later the moon is full, and they get Amp ×2." },
  earth: { use: "Always on, in and out of fights. It stops while you're down.", example: "You have 4 Stability and 6 Core. 3 seconds later you have 7 Stability and 9 Core." },
  "the-bowling-ball": { use: "Move, then Punch or Slash as your next action. The drift happens by itself during the action after a Sprint.", example: "You move 8 hexes and punch: ×7 damage instead of ×3." },
  "the-soccer-ball": { use: "Always on, when you use Throw It Back on a grenade that landed on your hex or next to it.", example: "Throwing a grenade back took you 1.26 seconds. Now it takes 0.33. No phase goes below 0.1 seconds." },
  "the-marble": { use: "Always on, whenever you move.", example: "Your Move Speed was 9. Now it is 14, so a 10-hex run takes 2.1 seconds instead of 3.3." },
  "base-ball": { use: "Always on, whenever you throw something.", example: "You could throw a grenade 16 hexes. Now you can throw it 32, and it deals twice the damage." },
  "eye-ball": { use: "Tap the eye in the Fire Gun window, with a Tripod set up and all 4 Aims.", example: "Your Perception multiplier is ×12. With the Eye open it's ×48, and the shot takes 12 more seconds in all." },
  "solar-eclipse": { use: "Always on. The other PC's player has to be connected. If nobody else can have the hallucination, you do.", example: "You are about to hallucinate, and the 50% chance works. Another PC in your party, picked at random, hallucinates instead. If it comes with a prize, the prize is theirs." },
  "magic-8-ball": { use: "Tap it on your Abilities tab, once per session.", example: "You shake it and it shows a 5. Everyone in the party has a ×2 Amp for the rest of the session." },
  "pool-cue": { use: "Always on.", example: "The GM can't raise any of your Network settings. They all stay at 0." },
  "pool-2": { use: "Always on, whenever you hit someone in a fight.", example: "You hit for 40. They take 40, and then they take 40 again." },
  "pool-3": { use: "Happens by itself when you fire a 3-Round Burst.", example: "Your burst hits someone in Recovery. The multiplier is ×2 instead of ×1.5." },
  "pool-4": { use: "When an NPC's first turn comes up, their actions appear on your screen.", example: "A guard is about to take their first turn. You have them shoot the other guard." },
  "pool-5": { use: "Always on. The d12 is added for you.", example: "Your Reaction is 2d8. When you Dodge, you roll 2d8 and 1d12 and keep the two highest." },
  "pool-7": { use: "Happens by itself, one time.", example: "The last of you goes down. The ball breaks, and everyone is back where the fight began with the HP, ammo, and items they had." },
  "pool-9": { use: "Happens by itself when you defeat an enemy.", example: "You defeat an enemy with a Rating of 5. Their body hits another enemy for 500 damage. If that defeats them, they fly too." },
  "pool-10": { use: "Always on.", example: "You choose a pool ball at one Milestone, and you could be offered another at the next one." },
  "pool-11": { use: "Always on, for the whole party.", example: "A hit has a ×2 multiplier. With Amp ×1.1, it becomes ×2.2." },
  "pool-12": { use: "Happens by itself on the in-game clock. Rests and passed time count, but skipping ahead gives 1 die at most.", example: "The party rests for 12 hours, and a friend's d6 in Dexterity becomes a d8. Only someone with Mastery! can have a d10 grow." },
  "pool-13": { use: "Happens by itself while you are in the fight.", example: "An enemy rolls 20 to hit you. The ball turns it into a 7, and they miss." },
  "pool-14": { use: "Happens by itself, for the whole party.", example: "A friend rolls a 6, which is 8 points below 14. They have a 54% chance to turn it into a 20." },
  "pool-15": { use: "Tap it on your Abilities tab, once per session.", example: "For the next 15 real minutes, a hit that would barely land is a Critical Success." },
  "pool-16": { use: "Always on, for the whole party. Buy the d12s on your Stats tab.", example: "Any d10 can grow into a d12 for 12 XP, once for each Milestone's XP you take." },
  "one-free-reroll": { use: AT_MILESTONE, example: "You don't like any of the three cards. Tap Reroll for three new ones." },
  "well-rounded": { use: "Happens by itself at Milestones 5, 10, 15 and so on.", example: "At Milestone 5 you choose an Ability and also get 8 XP." },
};

// Game words, explained when they appear in an Ability's text. Never a word the text doesn't use.
export const GAME_WORDS = [
  ["Exertion", /\bExertion\b/, "Points you spend to push harder, such as adding a d12 to a roll. They come back when you rest."],
  ["Reverence", /\bReverence\b/, "A rare reward from the GM. You can spend it to reroll a bad roll."],
  ["Decision meter", /\bDecision( meter)?\b/, "Your slice of the Turn Puck in a fight. When it's full, your turn starts."],
  ["Command Window", /\bCommand Window\b/, "The time you have to choose an action once your turn starts."],
  ["Preparation", /\bPreparation\b|[Ww]ind-up|winding up/, "The first part of an action: winding up."],
  ["Execution", /\bExecution\b/, "The middle part of an action: doing it. An attack lands at the end of this."],
  ["Recovery", /\bRecovery\b/, "The last part of an action: getting ready again. It's when you're easiest to hurt."],
  ["To-Hit", /\bTo-Hit\b/, "The roll you make to land an attack. The target rolls Dodge against it."],
  ["Critical", /\b[Cc]ritical(ly)?\b/, "One side rolled at least twice what it needed. A critical hit does double damage."],
  ["Stagger", /\bStagger(s|ed)?\b/, "Their clock stops, so everything they're doing takes longer."],
  ["Interrupt", /\binterrupt(s|ed)?\b/, "The action is canceled before it happens."],
  ["Poise", /\bPoise\b/, "Points you spend to shrug off things that would stop you. Full again every fight, and 1 comes back every 30 seconds of fight time."],
  ["Amp", /\bAmp\b/, "Makes every damage bonus on the hit stronger."],
  ["Vector Score", /\bVector Score\b/, "How often the Network fails to predict what you'll do."],
  ["Aim", /\bAim(s|ing)?\b/, "Extra time spent lining up a shot, for a better chance to hit."],
  ["Prone", /\b[Pp]rone\b/, "Lying on the ground."],
  ["Check", /\bchecks?\b/, "A roll to see whether you manage something."],
  ["Yomi", /\bYomi\b/, "The Black Market's money."],
];
export const WORDS_SHOWN = 4;

// What it means for this character, in numbers they already see on their sheet ("" = nothing to add).
function forYou(info, character) {
  if (!character) return "";
  if (info.kind === "mastery") {
    const n = attributeDice(character, info.attr).filter((d) => d === 10).length;
    const off = raceDiscount(character, info.attr), cost = off ? ` As a Grey, you pay ${DIE_UPGRADE_COST[10] - off} XP each instead of ${DIE_UPGRADE_COST[10]}.` : "";
    return (n ? `You have ${n} ${info.attr} d10${n === 1 ? "" : "s"} you could grow.` : `You have no ${info.attr} d10s to grow right now.`) + cost;
  }
  if (info.kind === "guard-up") { const d = skillLevel(character, "Dodge"); return `Your Dodge is ${d}, so you'd add ${d * 2 + 3}.`; }
  if (info.kind === "poise") { const k = skillLevel(character, "Composure"), n = Math.floor(k / 2); return `Your Composure is ${k}, so you'd have ${n} Poise point${n === 1 ? "" : "s"} each fight.`; }
  return "";
}

// { info, text, rules, use, example, you, words: [[word, meaning]] } for an Ability id.
export function abilityDetails(id, character = null) {
  const info = abilityInfo(id);
  const d = ABILITY_DETAILS[info.kind] || {};
  const fill = (s) => (s || "").replaceAll("{A}", info.attr || "");
  const own = [info.text, ...(info.rules || []), fill(d.use), fill(d.example)].join(" ");
  const words = GAME_WORDS.map(([word, re, meaning]) => ({ word, meaning, at: own.search(re) }))
    .filter((w) => w.at >= 0 && !info.name.includes(w.word)).sort((a, b) => a.at - b.at).slice(0, WORDS_SHOWN).map((w) => [w.word, w.meaning]);
  return { info, text: info.text || "", rules: info.rules || [], use: fill(d.use), example: fill(d.example), you: forYou(info, character), words };
}
