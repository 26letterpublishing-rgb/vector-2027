// Encounter files (Jason, 2026-12-11): "The GM should be able to set up combat with NPCs only, then ...
// click export encounter. Then, when the gm goes to set up a combat encounter, they could select all pcs
// involved and then load the encounter from a save file."
// A file holds the NPCs (their characters and starting hexes), the arena, floor, rules, raised hexes,
// walls, map objects and parked Mechs. PCs are never saved in it.
import { clampArena, hexAt, inBoard } from "./hexgrid.js";
import { OBJECT_TYPES } from "./mapobjects.js";
import { MECHS } from "./config.js";
import { fogOn } from "./fog.js";

export const ENCOUNTER_FILE_KIND = "vector-encounter";
export const ENCOUNTER_FILE_VERSION = 1;
export const ENCOUNTER_FILE_MAX = 2 * 1024 * 1024;
const MAX_NPCS = 60;
const WALL_TYPES = ["wall", "door", "open"];

const clean = (s, max = 60) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const intIn = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
const hexIn = (board, h) => {
  const col = intIn(h?.col, 0, board.cols - 1), row = intIn(h?.row, 0, board.rows - 1);
  return col == null || row == null ? null : { col, row };
};

// The file's contents, from the fight page's setup (GM, before Begin Combat).
export function exportEncounter(combat, { name = "", floor = "plain" } = {}) {
  const s = combat.state, board = combat.board;
  const npcs = s.units.filter((u) => u.character.team !== "pc").map((u) => {
    const c = JSON.parse(JSON.stringify(u.character));
    return { character: c, hex: u.pos ? hexAt(board, u.pos) : null };
  });
  return {
    kind: ENCOUNTER_FILE_KIND,
    version: ENCOUNTER_FILE_VERSION,
    name: clean(name) || "Encounter",
    saved: new Date().toISOString(),
    arena: { cols: board.cols, rows: board.rows },
    floor: s.arena?.floor || floor,
    fog: fogOn(s),
    mode: combat.freeForAll ? "ffa" : "teams",
    heights: { ...(board.heights || {}) },
    walls: (board.walls || []).map((w) => ({ a: { ...w.a }, b: { ...w.b }, type: w.type })),
    objects: (s.objects || []).filter((o) => !o.gone).map((o) => ({ type: o.type, hex: { ...o.hex }, dir: o.dir })),
    mechs: (s.mechs || []).filter((m) => m.placed).map((m) => ({ type: m.type, color: m.color, hex: combat.mechHex(m) })),
    npcs,
  };
}

export const encounterFileName = (name) => `${clean(name).replace(/[^\w -]+/g, "").trim().replace(/\s+/g, " ") || "Encounter"} (Vector encounter).json`;

// Read a file the GM picked. Returns { ok: true, encounter } or { ok: false, error }.
export function parseEncounterFile(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file isn't a Vector encounter." }; }
  if (!raw || raw.kind !== ENCOUNTER_FILE_KIND) return { ok: false, error: "That file isn't a Vector encounter." };
  if (Number(raw.version) > ENCOUNTER_FILE_VERSION) return { ok: false, error: "That encounter was saved by a newer version of Vector." };
  const arena = clampArena(raw.arena || {});
  const board = { cols: arena.cols, rows: arena.rows };
  const heights = {};
  for (const [k, v] of Object.entries(raw.heights || {})) {
    const [col, row] = String(k).split(",").map(Number);
    const h = hexIn(board, { col, row }), level = intIn(v, 1, 4);
    if (h && level) heights[`${h.col},${h.row}`] = level;
  }
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
  const walls = (Array.isArray(raw.walls) ? raw.walls : []).slice(0, 500).flatMap((w) => {
    const pts = [w?.a?.x, w?.a?.y, w?.b?.x, w?.b?.y].map(num);
    return pts.includes(null) || !WALL_TYPES.includes(w.type) ? [] : [{ a: { x: pts[0], y: pts[1] }, b: { x: pts[2], y: pts[3] }, type: w.type }];
  });
  const objects = (Array.isArray(raw.objects) ? raw.objects : []).slice(0, 200).flatMap((o) => {
    const hex = hexIn(board, o?.hex);
    return hex && OBJECT_TYPES[o.type] ? [{ type: o.type, hex, dir: num(o.dir) ?? 0 }] : [];
  });
  const mechs = (Array.isArray(raw.mechs) ? raw.mechs : []).slice(0, 50).flatMap((m) => {
    const hex = hexIn(board, m?.hex);
    return hex && MECHS[m.type] ? [{ type: m.type, color: clean(m.color, 20) || "Grey", hex }] : [];
  });
  const npcs = (Array.isArray(raw.npcs) ? raw.npcs : []).slice(0, MAX_NPCS).flatMap((n, i) => {
    const c = n?.character;
    if (!c || typeof c !== "object" || !clean(c.name)) return [];
    return [{ character: { ...c, id: `npc-file-${i + 1}`, name: clean(c.name), team: "npc" }, hex: hexIn(board, n.hex) }];
  });
  if (!npcs.length) return { ok: false, error: "That encounter has no NPCs in it." };
  return {
    ok: true,
    encounter: {
      name: clean(raw.name) || "Encounter",
      arena, floor: clean(raw.floor, 30) || "plain", mode: raw.mode === "ffa" ? "ffa" : "teams", fog: raw.fog === true,
      heights, walls, objects, mechs, npcs,
    },
  };
}

// One line about a loaded file, for the Encounter tab.
export function encounterSummary(e) {
  const bits = [`${e.npcs.length} NPC${e.npcs.length === 1 ? "" : "s"}`, `${e.arena.cols} × ${e.arena.rows}`];
  const raised = Object.keys(e.heights).length;
  if (raised) bits.push(`${raised} raised hex${raised === 1 ? "" : "es"}`);
  if (e.walls.length) bits.push(`${e.walls.length} wall${e.walls.length === 1 ? "" : "s"}`);
  if (e.objects.length) bits.push(`${e.objects.length} object${e.objects.length === 1 ? "" : "s"}`);
  if (e.mechs.length) bits.push(`${e.mechs.length} Mech${e.mechs.length === 1 ? "" : "s"}`);
  return bits.join(" · ");
}

// Starting hexes once the party joins: the saved NPCs keep their saved hexes; everyone else (the PCs and any
// NPCs added on top) keeps their usual spot unless it's taken, then takes the nearest free hex.
// blocked: more hexes nobody starts on (every hex of every object, a car's roof too, and the Mechs).
export function mergeStartHexes(defaults, layout, board, movableIds, blocked = []) {
  const out = { ...defaults, ...layout.hexes };
  const taken = new Set([...Object.values(layout.hexes), ...layout.mechs.map((m) => m.hex), ...layout.objects.map((o) => o.hex), ...blocked].map((h) => `${h.col},${h.row}`));
  const all = [];
  for (let col = 0; col < board.cols; col += 1) for (let row = 0; row < board.rows; row += 1) all.push({ col, row });
  for (const id of movableIds) {
    const want = defaults[id];
    if (!want) continue;
    let best = want;
    if (taken.has(`${want.col},${want.row}`) || !inBoard(board, want)) {
      best = all.filter((h) => !taken.has(`${h.col},${h.row}`))
        .sort((a, b) => (a.col - want.col) ** 2 + (a.row - want.row) ** 2 - ((b.col - want.col) ** 2 + (b.row - want.row) ** 2))[0] || want;
    }
    out[id] = best;
    taken.add(`${best.col},${best.row}`);
  }
  return out;
}
