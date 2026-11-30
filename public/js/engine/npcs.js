// GM's NPC library and encounter building.
// An NPC template is simple for now: name, icon, ATB colour, a Rating that
// sets every Attribute (cheapest dice, like the duel fighters) and one Skill
// level for every Skill. The library is saved in the GM's browser.
import { ALL_SKILLS, CONFIG } from "./config.js";
import { makeDuelFighter, exertionMax } from "./rules.js";
import { darkTint, RACES } from "./creation.js";
import { playerNetworkView } from "./network.js";
import { clampArena } from "./hexgrid.js";

const KEY = "vector.npcs";

export const DEFAULT_NPCS = [
  { id: "op-johnson", name: "OP Johnson", sprite: "Combat-Specialist", color: "#fb923c", rating: 1, skill: 1 },
  { id: "street-thug", name: "Street Thug", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1 },
  { id: "network-enforcer", name: "Network Enforcer", sprite: "Cyborg-Synthetic-Arm", color: "#ef4444", rating: 5, skill: 2 },
];

export function loadNpcs(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || "null");
    if (Array.isArray(list)) return list;
  } catch { /* fall through */ }
  return DEFAULT_NPCS.map((n) => ({ ...n }));
}

export function saveNpcs(list, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(list));
}

export function validateNpc(t) {
  if (!String(t.name || "").trim()) return "Give the NPC a name.";
  if (!(t.rating >= 1 && t.rating <= 16)) return "Rating is 1 to 16.";
  if (!(t.skill >= 0 && t.skill <= 6)) return "Skill level is 0 to 6.";
  if (!/^#[0-9a-fA-F]{6}$/.test(t.color || "")) return "Pick an ATB color.";
  if (t.race && !RACES.includes(t.race)) return "Unknown Race.";
  return null;
}

// A full fighter (same shape the combat engine uses) from a template.
export function buildNpc(template, id, name = template.name) {
  const c = makeDuelFighter({ id, name, team: "npc", rating: template.rating, sprite: template.sprite });
  c.skills = Object.fromEntries(ALL_SKILLS.map((s) => [s, template.skill]));
  c.color = template.color;
  c.colorDark = darkTint(template.color);
  c.npcTemplate = template.id;
  if (template.race) c.race = template.race; // optional; Xithx are NPC-only
  c.exertion.max = exertionMax(c);
  c.exertion.current = c.exertion.max;
  c.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks };
  return c;
}

// Everything the fight screen needs to start an encounter.
//   pcs:  [{ character, playerId }] from the party
//   npcs: [{ template, count }]
// NPCs picked more than once are numbered ("Street Thug 1", "Street Thug 2").
export function buildEncounter({ pcs, npcs, mode = "teams", arena = null }) {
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
  return { fighters, seats, mode: mode === "ffa" ? "ffa" : "teams", arena: clampArena(arena || {}) };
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
  place(fighters.filter((f) => f.team === "pc"), [1, 0, 2]);
  place(fighters.filter((f) => f.team !== "pc"), [board.cols - 2, board.cols - 1, board.cols - 3]);
  return hexes;
}
