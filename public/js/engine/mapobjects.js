// Map objects (Jason, 2026-12-07: "New map objects ... Placeable while adding
// walls, super simple interface"; approved from objects-preview.html the same
// day). Pure rules, no DOM, plain data. combat.js keeps them in state.objects.
//
//   Car           2 hexes: hood (height 1) and roof (height 2). Two △ Shields,
//                 Threshold 30. Both broken: explodes, 3d12.
//   Red Barrel    1 hex. One △ 35. Broken: explodes, 6d12.
//   Propane Tank  1 hex. One △ 35. Broken: explodes, 6d12.
//   Table         1 hex, height 1. Cosmetic.
//   Chair         1 hex. Cosmetic.
//   Security Camera  1 hex, on a pole. Sweeps a 60° cone 6 hexes long while
//                 the fight runs; the cone turns red when a PC is in it and in
//                 line of sight. One △ 10: shot down, it sparks and goes dark*.
//   Crate         1 hex, height 1. One △ 10: breaks into planks (no blast)*.
// The GM's picker has 5 buttons (Jason, 2026-12-07): Car · Explosive (Red
// Barrel or Propane Tank) · Furniture (Table or Chair) · Security Camera · Crate.
// (* Claude Code's calls.)
//
// Triangles work like armor Shields (engine/armor.js): a single hit below the
// Threshold does nothing; at or above, one △ breaks and the rest of that hit
// stops. Hits never add up.
// Explosions use the "full on the hex, half 1 hex away" blast (Special
// Delivery), no Dodge, no Attribute multiplier (an object has none); the
// target's phase multiplier applies to fighters as usual. Every blast also
// opens the walls round its hex (Jason, 2026-11-29). An object caught in a
// blast takes it as one hit on its Triangle: break the last one and it
// explodes too (a chain reaction), CHAIN_DELAY seconds of fight time later
// (Jason: "it should follow atb time", 0.5 s).
// Cars, Red Barrels and Propane Tanks take ×2 damage from explosions (Jason, 2026-12-07).
import { hexCenter, hexDistance, inBoard, sameHex } from "./hexgrid.js";
import { neighbors } from "./terrain.js";
import { resolveArmorHit } from "./armor.js";
import { computeDamage } from "./rules.js";
import { nearestWall } from "./walls.js";

export const OBJECT_TYPES = {
  car: { id: "car", name: "Car", hexes: 2, heights: [1, 2], triangles: [30, 30], blast: { dice: 3, sides: 12 }, blastTaken: 2, art: "car", wreck: "car-wreck" },
  "red-barrel": { id: "red-barrel", name: "Red Barrel", hexes: 1, heights: [0], triangles: [35], blast: { dice: 6, sides: 12 }, blastTaken: 2, art: "red-barrel", wreck: "scorch" },
  "propane-tank": { id: "propane-tank", name: "Propane Tank", hexes: 1, heights: [0], triangles: [35], blast: { dice: 6, sides: 12 }, blastTaken: 2, art: "propane-tank", wreck: "scorch" },
  table: { id: "table", name: "Table", hexes: 1, heights: [1], triangles: [], blast: null, art: "table" },
  chair: { id: "chair", name: "Chair", hexes: 1, heights: [0], triangles: [], blast: null, art: "chair" },
  camera: { id: "camera", name: "Security Camera", hexes: 1, heights: [0], triangles: [10], blast: null, art: "camera", wreck: "camera-broken", view: { degrees: 60, hexes: 6, sweep: 20, mount: 2 } },
  crate: { id: "crate", name: "Crate", hexes: 1, heights: [1], triangles: [10], blast: null, art: "crate", wreck: "debris" },
};
// The picker: 5 buttons; Explosive and Furniture each have two looks.
export const PICKER = [
  { id: "car", label: "Car", looks: ["car"] },
  { id: "explosive", label: "Explosive", looks: ["red-barrel", "propane-tank"] },
  { id: "furniture", label: "Furniture", looks: ["table", "chair"] },
  { id: "camera", label: "Camera", looks: ["camera"] },
  { id: "crate", label: "Crate", looks: ["crate"] },
];
export const OBJECT_IDS = Object.keys(OBJECT_TYPES);
export const CHAIN_DELAY = 0.5;
// *Hitting an object (engine/objectcombat.js): it can't Dodge, so the To-Hit must reach this (as a rocket landing on a hex).
export const OBJECT_TO_HIT = 6;
// The picker button an object belongs to, and its other look (tap again to swap).
export const pickerOf = (type) => PICKER.find((p) => p.looks.includes(type)) || null;
export function otherLook(type) {
  const p = pickerOf(type);
  if (!p || p.looks.length < 2) return null;
  return p.looks[(p.looks.indexOf(type) + 1) % p.looks.length];
}

// Two blast rules to compare (the preview offers both; the first is the default).
export const BLAST_RULES = {
  half: { id: "half", label: "Full on the hex, half 1 hex away", shares: [1, 0.5] },
  falloff: { id: "falloff", label: "Grenade falloff: 100 / 75 / 50 / 25%", shares: [1, 0.75, 0.5, 0.25] },
};

const key = (h) => `${h.col},${h.row}`;
// The roof's direction from the hood: the 6 neighbours, in turning order
// (degrees, 0 = east, 90 = south; flat-top hexes have neighbours at ±30, ±90, ±150).
const DIRS = [30, 90, 150, 210, 270, 330];
const angleTo = (board, a, b) => { const p = hexCenter(board, a), q = hexCenter(board, b); return ((Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + 360) % 360; };
function neighborAt(board, hex, deg) {
  return neighbors(board, hex).find((n) => Math.abs(((angleTo(board, hex, n) - deg + 540) % 360) - 180) < 5) || null;
}

// Every hex an object covers: [hood/only hex, roof hex].
export function objectHexes(o) { return o.roof ? [o.hex, o.roof] : [o.hex]; }
export function objectAt(objects, hex) { return objects.find((o) => !o.gone && !o.flat && objectHexes(o).some((h) => sameHex(h, hex))) || null; }
// Height an object adds on a hex (a wreck keeps its shape; a scorch mark is flat).
export function objectHeightAt(objects, hex) {
  const o = objectAt(objects, hex);
  if (!o || o.flat) return 0;
  const i = objectHexes(o).findIndex((h) => sameHex(h, hex));
  return OBJECT_TYPES[o.type].heights[i] || 0;
}
// A copy of the board whose heights include the objects (for lineOfSight,
// levelGapOk, planMove...: those rules then treat a car's roof like a raised hex).
export function boardWithObjects(board, objects) {
  const heights = { ...(board.heights || {}) };
  for (const o of objects) for (const h of objectHexes(o)) { const add = objectHeightAt(objects, h); if (add) heights[key(h)] = Math.min(4, (heights[key(h)] || 0) + add); }
  return { ...board, heights, objectHeights: {} };
}
// The heights the objects add, "col,row" -> levels, kept on the board as
// board.objectHeights (terrain.js heightOf adds them to the ground's height,
// so moves, punches, high ground and line of sight all see them).
export function objectHeightsOf(objects) {
  const out = {};
  for (const o of objects) for (const h of objectHexes(o)) { const add = objectHeightAt(objects, h); if (add) out[key(h)] = add; }
  return out;
}
export function objectCenter(board, o) {
  const a = hexCenter(board, o.hex);
  if (!o.roof) return a;
  const b = hexCenter(board, o.roof);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

let seq = 0;
// Place an object with its hood (or only) hex on `hex`. A car's roof goes on
// the first free neighbour, turning from `dir`. Returns the object or { error }.
export function placeObject(board, objects, type, hex, dir = 30, id = null) {
  const def = OBJECT_TYPES[type];
  if (!def || !inBoard(board, hex)) return { error: "Off the map." };
  if (objectAt(objects, hex)) return { error: "Something is already there." };
  const o = { id: id || `o${++seq}`, type, hex: { ...hex }, dir, triangles: def.triangles.map((threshold) => ({ shape: "shield", threshold, broken: false })) };
  if (def.hexes === 2) {
    const start = DIRS.indexOf(dir) < 0 ? 0 : DIRS.indexOf(dir);
    for (let i = 0; i < DIRS.length; i += 1) {
      const d = DIRS[(start + i) % DIRS.length];
      const roof = neighborAt(board, hex, d);
      if (roof && !objectAt(objects, roof)) { o.roof = roof; o.dir = d; break; }
    }
    if (!o.roof) return { error: "No room for a car here (it needs a free hex next to it)." };
  }
  objects.push(o);
  return o;
}
// Tap again: turn it 60°. A car swings its roof round the hood to the next free hex.
export function rotateObject(board, objects, o) {
  if (!o.roof) { o.dir = (o.dir + 60) % 360; return true; }
  const others = objects.filter((x) => x !== o);
  const start = DIRS.indexOf(o.dir);
  for (let i = 1; i <= DIRS.length; i += 1) {
    const d = DIRS[(start + i) % DIRS.length];
    const roof = neighborAt(board, o.hex, d);
    if (roof && !objectAt(others, roof)) { o.roof = roof; o.dir = d; return true; }
  }
  return false;
}
export function removeObject(objects, o) { const i = objects.indexOf(o); if (i >= 0) objects.splice(i, 1); return i >= 0; }
// Can still be hit (has an intact Triangle).
export const breakable = (o) => !o.destroyed && o.triangles.some((t) => !t.broken);
export const canExplode = (o) => Boolean(OBJECT_TYPES[o.type].blast) && !o.destroyed;
export const intactTriangles = (o) => o.triangles.filter((t) => !t.broken).length;

// One hit on an object. Returns { effect: "none" | "nothing" | "broke" | "explode", broke, left }.
export function hitObject(o, damage) {
  if (!breakable(o)) return { effect: "none", broke: 0, left: 0 };
  const track = o.triangles.map((t, index) => ({ ...t, index }));
  const r = resolveArmorHit(track, damage);
  for (const p of r.broke) o.triangles[p.index].broken = true;
  const left = intactTriangles(o);
  return { effect: !r.broke.length ? "nothing" : left ? "broke" : OBJECT_TYPES[o.type].blast ? "explode" : "destroyed", broke: r.broke.length, left };
}

// Roll an object's blast dice. rng() in [0, 1); max: every die at its top face (testing).
export function rollBlast(o, rng = Math.random, { max = false } = {}) {
  const { dice, sides } = OBJECT_TYPES[o.type].blast;
  const results = Array.from({ length: dice }, () => (max ? sides : 1 + Math.floor(rng() * sides)));
  return { results, raw: results.reduce((a, b) => a + b, 0), sides };
}

// Who and what a blast reaches: distance from the nearest exploding hex.
// fighters: [{ id, hex, phase }]. Returns { fighters: [{ id, distance, share, damage }], objects: [{ o, distance, share, damage }] }.
export function blastPlan(board, objects, o, raw, fighters, rule = BLAST_RULES.half) {
  const centre = objectHexes(o);
  const reach = rule.shares.length - 1;
  const dist = (h) => Math.min(...centre.map((c) => hexDistance(c, h)));
  const out = { fighters: [], objects: [] };
  for (const f of fighters) {
    if (!f.hex) continue;
    const d = dist(f.hex);
    if (d > reach) continue;
    const share = rule.shares[d];
    // No Attribute (rating 1 = ×1), no critical; the fighter's phase multiplier.
    const dmg = computeDamage({ raw, strRating: 1, critical: false, targetPhase: f.phase || "decision", blast: share });
    out.fighters.push({ id: f.id, distance: d, share, damage: dmg.applied, phaseMult: dmg.phase });
  }
  for (const x of objects) {
    if (x === o || x.gone || !breakable(x)) continue;
    const d = Math.min(...objectHexes(x).map(dist));
    if (d > reach) continue;
    const taken = OBJECT_TYPES[x.type].blastTaken || 1;
    out.objects.push({ o: x, distance: d, share: rule.shares[d], taken, damage: Math.floor(raw * rule.shares[d] + 1e-9) * taken });
  }
  return out;
}

// After the blast: a car becomes a burnt-out wreck (same hexes, same heights),
// a barrel or tank leaves a flat scorch mark.
// A broken crate leaves planks, a shot-down camera stays on its pole, dark.
export function explodeObject(o) {
  o.destroyed = true;
  for (const t of o.triangles) t.broken = true;
  if (o.type !== "car" && o.type !== "camera") o.flat = true;
}

// ---- Security Camera ----
// Where it looks now (degrees). While the fight runs it sweeps ±sweep° about
// its facing, one full look back and forth every 6 s; paused, it holds still.
export function cameraLook(o, seconds) {
  const v = OBJECT_TYPES.camera.view;
  return o.dir + Math.sin((seconds / 6) * Math.PI * 2) * v.sweep;
}
// Is a point inside the cone (angle and reach) from the camera's hex?
export function inCone(board, o, look, pos) {
  const v = OBJECT_TYPES.camera.view;
  const c = hexCenter(board, o.hex);
  const dx = pos.x - c.x, dy = pos.y - c.y;
  const d = Math.hypot(dx, dy) / (Math.sqrt(3) * board.radius);
  if (d > v.hexes + 0.5 || d < 0.01) return d < 0.01;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.abs(((ang - look) % 360 + 540) % 360 - 180) <= v.degrees / 2;
}
// The camera sees a fighter: in the cone and in line of sight. The lens sits
// `mount` levels above its hex (on a pole), so cars and tables don't hide
// anyone; walls and tall terrain do. lineOfSight comes from engine/terrain.js.
export function cameraSees(board, objects, o, look, pos, lineOfSight, opened = {}) {
  if (o.destroyed || !inCone(board, o, look, pos)) return false;
  const sight = boardWithObjects(board, objects);
  const k = key(o.hex);
  sight.heights[k] = (sight.heights[k] || 0) + OBJECT_TYPES.camera.view.mount;
  return lineOfSight(sight, hexCenter(board, o.hex), pos, opened).clear;
}

// The walls round an exploding hex open (as combat.breachWalls, not "big").
// opened: the fight's openedDoors map. Returns how many holes were made.
export function breachAround(board, o, opened) {
  let n = 0;
  for (const h of objectHexes(o)) {
    const c = hexCenter(board, h);
    const r = board.radius * 1.05;
    if (!nearestWall(board, c, r)) continue;
    opened[`~o${o.id}-${key(h)}`] = { x: +c.x.toFixed(1), y: +c.y.toFixed(1), r: +r.toFixed(1) };
    n += 1;
  }
  return n;
}
