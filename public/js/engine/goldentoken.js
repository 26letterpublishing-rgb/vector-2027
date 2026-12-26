// The Golden Token (Jason, 2026-12-25): a one-time ball. Used on the Abilities tab, it makes the next Milestone draw only
// from Abilities that have never been in this character's pool, 1 ball each, even other Classes'. "only those, and only
// once. Its a way to guarantee a choice of 3 never-before-seen abilities."
// character.goldenToken = "ready" (used, waiting for the next Milestone) | "spent".
// character.hadInPool   = [Ability ids that have been in their pool] (notePool in engine/tokenpool.js).
// No imports: engine/abilities.js reads this while it loads.
export const GOLDEN_TOKEN = "golden-token";
export const TOKEN_RULES = { cha: 17, score: 180 };

// "leave out abilities that could possibly do nothing (assume characters are "naked" ...) and leave out the II-V upgrades".
// Naked: no other Ability, no gear, no Cybernetics, no Drones, no Skill levels, no Null. A NEW ABILITY that needs any of
// those goes in one of these lists.
export const TOKEN_LEAVES_OUT = {
  // The next step of an Ability that upgrades.
  upgrades: ["adrenaline-2", "energy-2", "anticipation-2", "quick-aim-2", "quick-aim-3", "quick-aim-4", "quick-aim-5", "killing-edge-2", "killing-edge-3", "killing-edge-4", "killing-edge-5", "ce:coin-flip-2"],
  // Only changes another Ability.
  ability: ["shrapnel", "shatterpoint", "the-one", "counterattack", "the-bowling-ball", "pool-10", "ce:blackout", "sh:nerve-read"],
  // A Skill level, or an Attribute they may not have or not have enough of (Exertion comes from Willpower).
  rating: ["poise", "tanky", "mentor", "mega-melee", "adrenaline", "energy", "hit-the-deck", "sh:composed", "sh:talk-them-through", "sh:leaked-script"],
  // A weapon, armor, or something in the inventory.
  gear: ["broken-vessel", "wm-firearms", "quick-change", "quick-hands", "steady-aim", "deep-breath", "quick-aim-1", "base-ball", "eye-ball", "pool-3", "cn:blade-deflect",
    "bc:customs-clearance", "bc:smugglers-pockets", "bc:repair-kit", "bc:bulk-order", "bc:aftermarket", "bc:black-market-arsenal", "bc:white-phosphorus", "ge:mandela-catalog"],
  // The Black Market, which a campaign may not have open.
  market: ["bc:no-questions-asked", "bc:vouched-for", "bc:off-the-books", "bc:second-opinion", "bc:fence", "bc:exchange-rate", "sh:signal-to-noise"],
  cybernetics: ["cn:hidden-holsters", "cn:heat-vision", "cn:hurt-me-more"],
  drones: ["ds:lay-of-the-land", "ds:tiny-guns", "ds:distractions", "ds:hush-rotors", "ds:doorstep-delivery", "ds:eye-in-the-sky", "ds:chameleon-shell", "ds:messenger", "ds:relay-chain", "ds:advanced-lift",
    "ds:flock-plus", "ds:long-leash", "ds:fetch", "ds:spotter-drone", "ds:flyover", "ds:smoke-drop", "ds:heat-count", "ds:kamikaze-drone", "ds:gun-drone", "ds:overwatch", "ds:emp-burst", "ds:drone-shield",
    "ds:swarm-strike", "ds:hunter-killer", "ds:sky-lift"],
  null: ["ge:blind-spot", "ge:static-touch", "ge:unobserved", "ge:reality-bending", "ge:erase-witness", "ge:mandela-effect", "ge:retroactive-null", "ge:overwrite", "ge:unseen-movement"],
};
const OUT = new Set([GOLDEN_TOKEN, ...Object.values(TOKEN_LEAVES_OUT).flat()]);
export const tokenLeavesOut = (id) => OUT.has(id);
export const tokenReady = (c) => c?.goldenToken === "ready";
