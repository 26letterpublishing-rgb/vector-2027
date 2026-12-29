// GM's NPC library and encounter building.
// An NPC template is simple for now: name, icon, ATB colour, a Rating that
// sets every Attribute (cheapest dice, like the duel fighters) and one Skill
// level for every Skill. The library is saved in the GM's browser.
import { ALL_SKILLS, CONFIG } from "./config.js";
import { TOP_RATING } from "./dice.js";
import { makeDuelFighter, exertionMax, NPC_MULT_MAX, fightSide } from "./rules.js";
import { darkTint, RACES } from "./creation.js";
import { playerNetworkView } from "./network.js";
import { clampArena } from "./hexgrid.js";
import { applyNpcGear, npcGearError } from "./npcgear.js";

const KEY = "vector.npcs";

export const DEFAULT_NPCS = [
  { id: "street-thug", name: "Street Thug", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1, threshold: 1 }, // Jason 2026-12-20: Threshold 1
  { id: "network-enforcer", name: "Network Enforcer", sprite: "Cyborg-Synthetic-Arm", color: "#ef4444", rating: 5, skill: 2 },
  { id: "corporate-soldier", name: "Corporate Soldier", sprite: "Combat-Specialist", color: "#64748b", rating: 10, skill: 3 }, // Jason 2026-12-21: every Attribute 10, every Skill 3
];

// OP Johnson (Jason 2026-12-21): a joke character for Explore Features only, never in the main game.
export const OP_JOHNSON = { id: "op-johnson", name: "OP Johnson", sprite: "Combat-Specialist", color: "#fb923c", rating: TOP_RATING, skill: 6 }; // "Max out OP Johnson whenever he is mentioned"

// A saved library or campaign file from before 2026-12-21 may still hold OP Johnson: he becomes the Corporate Soldier.
export function retireOpJohnson(list) {
  const soldier = DEFAULT_NPCS.find((n) => n.id === "corporate-soldier");
  const has = list.some((n) => n.id === soldier.id);
  let swapped = false;
  return list.flatMap((n) => {
    if (n.id !== OP_JOHNSON.id) return [n];
    if (has || swapped) return [];
    swapped = true;
    return [{ ...soldier }];
  });
}

export function loadNpcs(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || "null");
    if (Array.isArray(list)) return retireOpJohnson(list);
  } catch { /* fall through */ }
  return DEFAULT_NPCS.map((n) => ({ ...n }));
}

export function saveNpcs(list, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(list));
}

// Jason, 2026-12-28: NPC Skills have no cap, but it's suggested the GM never goes above 6.
export const NPC_SKILL_SUGGESTED = 6;

export function validateNpc(t) {
  if (!String(t.name || "").trim()) return "Give the NPC a name.";
  if (!(t.rating >= 1 && t.rating <= TOP_RATING)) return `Rating is 1 to ${TOP_RATING}.`;
  if (!(Number.isSafeInteger(t.skill) && t.skill >= 0)) return "Skill level is a whole number, 0 or higher.";
  if (!/^#[0-9a-fA-F]{6}$/.test(t.color || "")) return "Pick an ATB color.";
  if (t.race && !RACES.includes(t.race)) return "Unknown Race.";
  if (t.poise != null && !(t.poise >= 0 && t.poise <= 10)) return "Poise is 0 to 10.";
  for (const [k, label] of [["meleeMult", "Melee"], ["firearmsMult", "Firearms"]]) {
    if (t[k] != null && !(Number.isFinite(t[k]) && Math.abs(t[k]) <= NPC_MULT_MAX)) return `${label} multiplier modifier is −${NPC_MULT_MAX} to +${NPC_MULT_MAX}.`;
  }
  return npcGearError(t); // Threshold, weapon, armor and clothing (npcgear.js)
}

// A template read from a file that already passed validateNpc: every field the NPC editor saves, and nothing else.
// A new template field must be added here too, or campaign files lose it.
export function cleanNpc(t) {
  const out = { id: t.id.slice(0, 60), name: String(t.name).trim().slice(0, 32), sprite: /^[\w-]{1,40}$/.test(t.sprite) ? t.sprite : "Commuter", color: t.color, rating: Math.floor(t.rating), skill: Math.floor(t.skill) };
  if (t.race) out.race = t.race;
  if (t.ally) out.ally = true;
  for (const k of ["poise", "meleeMult", "firearmsMult", "threshold", "stability"]) if (Number.isFinite(t[k])) out[k] = t[k];
  if (t.weapon?.id) out.weapon = { from: t.weapon.from === "bm" ? "bm" : "cm", id: t.weapon.id };
  const wear = Object.entries(t.wear || {}).filter(([, id]) => id);
  if (wear.length) out.wear = Object.fromEntries(wear);
  return out;
}

// A full fighter (same shape the combat engine uses) from a template.
export function buildNpc(template, id, name = template.name) {
  const c = makeDuelFighter({ id, name, team: "npc", rating: template.rating, sprite: template.sprite });
  c.skills = Object.fromEntries(ALL_SKILLS.map((s) => [s, template.skill]));
  c.color = template.color;
  c.colorDark = darkTint(template.color);
  c.npcTemplate = template.id;
  if (template.race) c.race = template.race; // optional; Xithx are NPC-only
  if (template.ally) c.ally = true; // fights on the party's side (rules.js fightSide)
  if (Number.isFinite(template.poise)) c.npcPoise = template.poise; // the GM's Poise (else 1 + Composure ÷ 2)
  // The GM's damage multiplier modifiers (rules.js npcMultMod): + or − on STR's for melee and PER's for guns.
  const mult = {};
  if (Number.isFinite(template.meleeMult)) mult.melee = template.meleeMult;
  if (Number.isFinite(template.firearmsMult)) mult.firearms = template.firearmsMult;
  if (Object.keys(mult).length) c.npcMult = mult;
  c.exertion.max = exertionMax(c);
  c.exertion.current = c.exertion.max;
  c.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks };
  applyNpcGear(c, template); // the GM's Threshold, weapon, armor and clothing
  return c;
}

// Everything the fight screen needs to start an encounter.
//   pcs:  [{ character, playerId }] from the party
//   npcs: [{ template, count }]
// NPCs picked more than once are numbered ("Street Thug 1", "Street Thug 2").
// loaded: an encounter file (engine/encounterfile.js). Its NPCs join the fight on their saved hexes, and its
// arena and map (raised hexes, walls, objects, Mechs) replace the GM's; the Encounter tab starts its rules
// and floor at the file's, and the GM can still change those.
export function buildEncounter({ pcs, npcs, mode = "teams", arena = null, floor = "plain", loaded = null }) {
  const fighters = [];
  const seats = {};
  for (const { character, playerId } of pcs) {
    const c = JSON.parse(JSON.stringify(character));
    c.team = "pc";
    // Fight snapshots reach every player: send only what has bled through.
    if (c.network) c.network = playerNetworkView(c.network);
    c.colorDark = c.colorDark || darkTint(c.color || "#14b8a6");
    fighters.push(c);
    if (playerId) seats[c.id] = playerId;
  }
  for (const { template, count } of npcs) {
    for (let i = 1; i <= count; i += 1) {
      const name = count > 1 ? `${template.name} ${i}` : template.name;
      fighters.push(buildNpc(template, `npc-${template.id}-${i}`, name));
    }
  }
  let layout = null;
  if (loaded) {
    const hexes = {};
    for (const { character, hex } of loaded.npcs) {
      fighters.push(JSON.parse(JSON.stringify(character)));
      if (hex) hexes[character.id] = { ...hex };
    }
    arena = loaded.arena;
    layout = { name: loaded.name, heights: loaded.heights, walls: loaded.walls, objects: loaded.objects, mechs: loaded.mechs, hexes, fog: Boolean(loaded.fog) };
  }
  return { fighters, seats, mode: mode === "ffa" ? "ffa" : "teams", arena: clampArena(arena || {}), floor: typeof floor === "string" ? floor : "plain", ...(layout ? { layout } : {}) };
}

// Starting hexes: PCs down the left edge, NPCs down the right, each column
// centred top to bottom so they fit any arena size.
export function startingHexes(fighters, board = { cols: 8, rows: 4 }) {
  const hexes = {};
  const place = (list, cols) => list.forEach((f, i) => {
    const column = Math.floor(i / board.rows);
    const inColumn = Math.min(board.rows, list.length - column * board.rows);
    const top = Math.floor((board.rows - inColumn) / 2);
    hexes[f.id] = { col: cols[column % cols.length], row: top + (i % board.rows) };
  });
  place(fighters.filter((f) => fightSide(f) === "pc"), [1, 0, 2]); // PCs, then their allies
  place(fighters.filter((f) => fightSide(f) !== "pc"), [board.cols - 2, board.cols - 1, board.cols - 3]);
  return hexes;
}

// ---------- Quick NPC (Jason, 2026-12-06) ----------
// "easier npc add for gm / lvl default based on milestone / random name/color/icon
// chosen but can be customized". Level = the NPC's Rating (every Attribute).
// Level +1 every 5 Milestones (from 1, up to 20: d12s from 17; Jason, 2026-12-28); every Skill +1 every 15
// Milestones, the first at 10 (from 1, up to 6): 10, 25, 40, 55...
export const npcLevelFor = (milestones) => Math.min(TOP_RATING, 1 + Math.floor(Math.max(0, milestones || 0) / 5));
export const npcSkillFor = (milestones) => { const m = Math.max(0, milestones || 0); return Math.min(6, m < 10 ? 1 : 2 + Math.floor((m - 10) / 15)); };

export const NPC_SWATCHES = ["#fb923c", "#f43f5e", "#ef4444", "#facc15", "#a3e635", "#38bdf8", "#a855f7", "#ec4899", "#e2e8f0", "#14b8a6"];
export const NPC_FIRST_NAMES = ["Marcus", "Dana", "Rook", "Ivy", "Silas", "Nadia", "Theo", "Juno", "Cass", "Dmitri", "Lena", "Omar", "Priya", "Wade", "Kenji", "Sloane", "Reza", "Mara", "Felix", "Tamsin", "Hugo", "Zara", "Bram", "Esme", "Cole", "Yara", "Gideon", "Noor", "Pike", "Vera"];
export const NPC_LAST_NAMES = ["Vance", "Okafor", "Reyes", "Kim", "Novak", "Strand", "Mercer", "Achebe", "Lindqvist", "Doyle", "Petrov", "Haddad", "Cross", "Yamada", "Burke", "Salas", "Quint", "Moreau", "Kowalski", "Graves", "Tan", "Osei", "Hale", "Ivers", "Mbeki", "Roth", "Castell", "Webb", "Sato", "Flint"];

const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];
// A random "First Last" no one in the fight already has.
export function randomNpcName(used = [], rng = Math.random) {
  const taken = new Set(used);
  for (let i = 0; i < 60; i += 1) { const n = `${pickOne(NPC_FIRST_NAMES, rng)} ${pickOne(NPC_LAST_NAMES, rng)}`; if (!taken.has(n)) return n; }
  return `${pickOne(NPC_FIRST_NAMES, rng)} ${pickOne(NPC_LAST_NAMES, rng)}`;
}
// A random ATB color no one in the fight has (any, once all are taken).
export function randomNpcColor(used = [], rng = Math.random) {
  const taken = new Set(used.map((c) => String(c || "").toLowerCase()));
  const free = NPC_SWATCHES.filter((c) => !taken.has(c));
  return pickOne(free.length ? free : NPC_SWATCHES, rng);
}
// A one-off NPC template (not in the library unless the GM saves it).
export function quickNpcTemplate({ name, sprite, color, level, skill, ally, gun, chest }, now = Date.now(), rng = Math.random) {
  return { id: `q${now.toString(36)}${Math.floor(rng() * 1296).toString(36)}`, name: String(name || "").trim().slice(0, 32) || "NPC", sprite, color, rating: level, skill, ...(ally ? { ally: true } : {}), ...(gun ? { weapon: { from: "cm", id: gun } } : {}), ...(chest ? { wear: { chest } } : {}) };
}
