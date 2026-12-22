// Cybernetics (Jason, 2026-12-06): Black Market implants. Bought with Yomi like
// any Black Market item, then used once to install (a fake does nothing).
// Installed ones live on the character: c.cybernetics = { [id]: count }.
// Each can be bought once (arms twice); Ghost Eyes and the Targeting Eye
// rule each other out; none can be removed. "The black market is supposed to
// be OP and yomi is hard to obtain": no caps.
// No imports: rules.js uses this.

export const CYBERNETICS = {
  "ghost-eye": { name: "Ghost Eyes", max: 1, excludes: "targeting-eye" },
  "cyber-arm": { name: "Cybernetic Arm", max: 2 },
  // Jason (2026-12-06): "The Cybernetic arm purchase is for one arm. If it shows up in the shop a second time it
  // changes to the x2 version. You can't buy two arms at once." The first listing is one arm; once that arm is
  // installed, the second one is listed under its own name*. Installing it adds a second "cyber-arm".
  "cyber-arm-2": { name: "Cybernetic Arm (Second)", max: 1, installs: "cyber-arm", needs: "cyber-arm" },
  "subdermal-plating": { name: "Subdermal Plating", max: 1 },
  "reflex-wiring": { name: "Reflex Wiring", max: 1 },
  "hydraulic-legs": { name: "Hydraulic Legs", max: 1 },
  "synthetic-lungs": { name: "Synthetic Lungs", max: 1 },
  "pain-editor": { name: "Pain Editor", max: 1 },
  "targeting-eye": { name: "Targeting Eye", max: 1, excludes: "ghost-eye" },
};
export const CYBER_RULES = {
  armAmpPerMilestone: [0, 0.1, 0.15], // one arm, two arms (Amp = 1 + this × Milestones)
  platingEvery: 2,                     // +1 Threshold per 2 Milestones
  reflexFactor: 2,                     // Decision fills twice as fast
  legsFactor: 2,                       // Move Speed doubled
  lungsExertion: 2,                    // +2 Exertion max
  eyeMax: 8,                           // Targeting Eye: up to +8 To-Hit per enemy
};

export const isCybernetic = (id) => Boolean(CYBERNETICS[id]);
// The installed Cybernetic a listing becomes ("cyber-arm-2" is the second "cyber-arm").
const family = (id) => CYBERNETICS[id]?.installs || id;
export const cyberCount = (c, id) => Math.max(0, Math.floor(Number(c?.cybernetics?.[id]) || 0));
// The character's own Milestones (Jason: "total milestones your character has").
export const characterMilestones = (c) => Math.max(0, Math.floor(Number(c?.milestonesSeen) || 0));

// Arms: Amp on every attack that uses the STR multiplier and doesn't shoot a bullet.
export function armAmp(c) {
  const arms = Math.min(2, cyberCount(c, "cyber-arm"));
  return arms ? 1 + CYBER_RULES.armAmpPerMilestone[arms] * characterMilestones(c) : 1;
}
export const platingThreshold = (c) => (cyberCount(c, "subdermal-plating") ? Math.floor(characterMilestones(c) / CYBER_RULES.platingEvery) : 0);
export const reflexFactor = (c) => (cyberCount(c, "reflex-wiring") ? CYBER_RULES.reflexFactor : 1);
export const legsFactor = (c) => (cyberCount(c, "hydraulic-legs") ? CYBER_RULES.legsFactor : 1);
export const lungsExertion = (c) => (cyberCount(c, "synthetic-lungs") ? CYBER_RULES.lungsExertion : 0);
export const painEditor = (c) => cyberCount(c, "pain-editor") > 0;
export const targetingEye = (c) => cyberCount(c, "targeting-eye") > 0;

// How many of this Cybernetic the character has or is getting: installed, in
// their bag (not yet installed), or on order. Fakes count: nobody knows yet.
export function cyberOwned(c, id) {
  const f = family(id);
  const bag = (c?.items || []).filter((i) => i.blackMarket && family(i.blackMarket) === f).reduce((n, i) => n + (i.amount || 1), 0);
  const ordered = (c?.bmOrders || []).filter((o) => o.itemId && family(o.itemId) === f && o.status !== "done").length;
  return cyberCount(c, f) + bag + ordered;
}
// Why this character can't buy it ("" when they can).
export function cyberBlocked(c, id) {
  const def = CYBERNETICS[id];
  if (!def) return "";
  if (id === "cyber-arm") return cyberOwned(c, id) ? "You already have one." : ""; // one arm at a time
  if (def.needs) {
    if (!cyberCount(c, def.needs)) return `Needs a ${CYBERNETICS[def.needs].name} installed first.`;
    return cyberOwned(c, id) >= CYBERNETICS[def.needs].max ? `You can only have ${CYBERNETICS[def.needs].max}.` : "";
  }
  if (cyberOwned(c, id) >= def.max) return def.max > 1 ? `You can only have ${def.max}.` : "You already have one.";
  if (def.excludes && cyberOwned(c, def.excludes)) return `Not compatible with ${CYBERNETICS[def.excludes].name}.`;
  return "";
}
// Install it (useItem). Returns the text for the player, or an error.
export function installCyber(c, id) {
  const def = CYBERNETICS[id];
  if (!def) return { ok: false, error: "That isn't a Cybernetic." };
  if (def.installs) {
    const base = CYBERNETICS[def.installs];
    if (def.needs && !cyberCount(c, def.needs)) return { ok: false, error: `Install a ${CYBERNETICS[def.needs].name} first.` };
    if (cyberCount(c, def.installs) >= base.max) return { ok: false, error: `You already have ${base.max}.` };
    c.cybernetics ||= {};
    c.cybernetics[def.installs] = cyberCount(c, def.installs) + 1;
    return { ok: true };
  }
  if (cyberCount(c, id) >= def.max) return { ok: false, error: def.max > 1 ? `You already have ${def.max}.` : "You already have one installed." };
  if (def.excludes && cyberCount(c, def.excludes)) return { ok: false, error: `Not compatible with ${CYBERNETICS[def.excludes].name}.` };
  c.cybernetics ||= {};
  c.cybernetics[id] = cyberCount(c, id) + 1;
  if (id === "ghost-eye") { revealNull(c); c.ghostPenalty = GHOST_PENALTY; }
  return { ok: true };
}
// New Ghost Eyes: hallucinations are 30% less likely at first (Jason, 2026-12-22: first 16, then "let's do 30%"; ghostPenalty in engine/hallucinations.js).
export const GHOST_PENALTY = 30;
// Ghost Eyes reveal Null (Jason, 2026-12-06): the 9th Attribute, at 1d4 (Rating 1).
export function revealNull(c) {
  c.attributes ||= {};
  if (!c.attributes.NUL) c.attributes.NUL = { dice: [4], visible: true };
  else c.attributes.NUL.visible = true;
}
// Ghostwalkers start with Ghost Eyes (Jason, 2026-12-06). Older Ghostwalkers get them when loaded.
export function giveGhostwalkerEyes(c) {
  if (c?.className !== "Ghostwalker" || cyberCount(c, "targeting-eye")) return false;
  if (!cyberCount(c, "ghost-eye")) { c.cybernetics = { ...(c.cybernetics || {}), "ghost-eye": 1 }; }
  revealNull(c);
  return true;
}
// For the sheet: [{ id, name, count }].
export const installedCybernetics = (c) => Object.keys(CYBERNETICS).filter((id) => !CYBERNETICS[id].installs && cyberCount(c, id)).map((id) => ({ id, name: CYBERNETICS[id].name, count: cyberCount(c, id) }));

// Cyborg Ninjas (Jason, 2026-12-06): "start with 3 Cybernetic implants they get to choose immediately after
// confirmation of their class. They can choose any except for Ghost Eyes." Both arms are allowed* (2 of the 3
// picks). "cyber-arm-2" is the second arm; it needs the first.
export const NINJA_CLASS = "Cyborg Ninja";
export const NINJA_PICKS = 3;
export const NINJA_CHOICES = Object.keys(CYBERNETICS).filter((id) => id !== "ghost-eye");
export function ninjaPickError(picks) {
  if (!Array.isArray(picks) || picks.length !== NINJA_PICKS) return `Choose ${NINJA_PICKS} Cybernetics.`;
  if (new Set(picks).size !== picks.length) return "Each Cybernetic can only be chosen once.";
  if (!picks.every((id) => NINJA_CHOICES.includes(id))) return "That Cybernetic can't be chosen.";
  if (picks.includes("cyber-arm-2") && !picks.includes("cyber-arm")) return "The second Cybernetic Arm needs the first.";
  return null;
}
// Installs the picks (no Yomi, nothing to use first).
export function installStartingCybernetics(c, picks) {
  c.cybernetics ||= {};
  for (const id of picks) {
    const f = family(id);
    c.cybernetics[f] = cyberCount(c, f) + 1;
  }
}
// Random picks for a quick character (the Newbie Room).
export function randomNinjaPicks(rng = Math.random) {
  const pool = NINJA_CHOICES.filter((id) => id !== "cyber-arm-2");
  const picks = [];
  while (picks.length < NINJA_PICKS) {
    const opts = pool.filter((id) => !picks.includes(id)).concat(picks.includes("cyber-arm") && !picks.includes("cyber-arm-2") ? ["cyber-arm-2"] : []);
    picks.push(opts[Math.floor(rng() * opts.length)]);
  }
  return picks;
}
