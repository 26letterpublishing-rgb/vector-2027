// Terrain heights (Jason, 2026-11-28). The GM raises hexes up to 4 levels
// above the ground by painting the arena during setup.
//   Going down, staying level or climbing 1 level: free.
//   Climbing 2 levels: +4 move (counts like walking 4 more hexes).
//   Climbing 3 levels: +8 move, and only with Athletics 3 or more.
//   Climbing 4 levels (or 3 without Athletics 3): a wall.
// Moves stay straight lines on open ground; when a straight line would hit
// a wall (or a detour is quicker), the move takes the quickest route around.
// Punches reach adjacent hexes only within 1 level.
import { hexAt, hexCenter, hexDistance, inBoard, SQRT3 } from "./hexgrid.js";
import { hasWalls, crossings } from "./walls.js";

export const MAX_LEVEL = 4;
export const CLIMB_RULES = { freeUp: 1, twoUp: 4, threeUp: 8, threeUpAthletics: 3 };
export const PUNCH_MAX_LEVEL_GAP = 1;

const key = ({ col, row }) => `${col},${row}`;

// Map objects (engine/mapobjects.js) add their height on top of the ground's:
// board.objectHeights, "col,row" -> levels (a car's roof 2, a table 1).
export function heightOf(board, hex) {
  if (!hex) return 0;
  const k = key(hex);
  const ground = board.heights?.[k] || 0;
  const add = board.objectHeights?.[k] || 0;
  return add ? Math.min(4, ground + add) : ground;
}

export function hasTerrain(board) {
  return Boolean((board.heights && Object.keys(board.heights).length) || (board.objectHeights && Object.keys(board.objectHeights).length));
}

// Extra move for one step from a hex at fromH to a hex at toH.
export function climbExtra(fromH, toH, athletics = 0) {
  const up = toH - fromH;
  if (up <= CLIMB_RULES.freeUp) return 0;
  if (up === 2) return CLIMB_RULES.twoUp;
  if (up === 3) return athletics >= CLIMB_RULES.threeUpAthletics ? CLIMB_RULES.threeUp : Infinity;
  return Infinity;
}

// Raise (+1) or lower (-1) hexes, each once, clamped 0..MAX_LEVEL. Returns
// how many changed.
export function paintHeights(board, hexes, delta) {
  board.heights ||= {};
  let changed = 0;
  for (const hex of hexes) {
    if (!inBoard(board, hex)) continue;
    const k = key(hex);
    const now = board.heights[k] || 0;
    const next = Math.max(0, Math.min(MAX_LEVEL, now + delta));
    if (next === now) continue;
    if (next) board.heights[k] = next; else delete board.heights[k];
    changed += 1;
  }
  return changed;
}

// Flat-top, odd columns shifted down (see hexgrid.hexCenter).
export function neighbors(board, { col, row }) {
  const odd = col & 1;
  const steps = odd
    ? [[1, 0], [1, 1], [0, -1], [0, 1], [-1, 0], [-1, 1]]
    : [[1, -1], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 0]];
  return steps.map(([dc, dr]) => ({ col: col + dc, row: row + dr })).filter((h) => inBoard(board, h));
}

// The hexes a straight line passes through, in order.
export function straightHexes(board, from, to) {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(len / (board.radius * 0.15)));
  const list = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const hex = hexAt(board, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    const last = list[list.length - 1];
    if (!last || last.col !== hex.col || last.row !== hex.row) list.push(hex);
  }
  return list;
}

const hexUnits = (board, a, b) => Math.hypot(b.x - a.x, b.y - a.y) / (SQRT3 * board.radius);

// Plan a move from a map point to a destination hex.
// Returns { points, extras, length, extra, doors, total, routed } or null when the
// destination can't be reached. points: the path's corners (map points);
// extras[i]: extra move spent on segment i (its climbs); total = length +
// extra, in hexes, which sets the travel time.
// opts.opened: doors already opened ({edgeKey: true}); opts.doorHexes: what
// a closed door costs this mover, in hexes (1.5 s at their Move Speed).
export function planMove(board, from, destHex, athletics = 0, { opened = {}, doorHexes = 0 } = {}) {
  if (!inBoard(board, destHex)) return null;
  const to = hexCenter(board, destHex);
  const h = (hex) => heightOf(board, hex);
  const walls = hasWalls(board);
  // Walls on the step between two neighbouring hexes (centre to centre).
  const wallsOnStep = (a, b) => (walls ? crossings(board, hexCenter(board, a), hexCenter(board, b), opened) : { blocked: false, doors: [] });
  // Extra cost of stepping a -> b (Infinity = can't): climbing plus doors.
  const stepExtra = (a, b) => {
    const c = wallsOnStep(a, b);
    if (c.blocked) return Infinity;
    return climbExtra(h(a), h(b), athletics) + c.doors.length * doorHexes;
  };
  // 1. The straight line: climbs hex by hex, walls along the line itself.
  let straight = null;
  {
    const seq = straightHexes(board, from, to);
    const line = walls ? crossings(board, from, to, opened) : { blocked: false, doors: [] };
    let extra = line.blocked ? Infinity : line.doors.length * doorHexes;
    for (let i = 1; i < seq.length && extra !== Infinity; i += 1) extra += climbExtra(h(seq[i - 1]), h(seq[i]), athletics);
    const length = hexUnits(board, from, to);
    if (extra !== Infinity) straight = { points: [{ ...from }, to], extras: [extra], length, extra, doors: line.doors.length, total: length + extra, routed: false };
  }
  if (!hasTerrain(board) && !walls) return straight;
  // 2. The quickest route hex to hex (A*: 1 per step plus climbs).
  const start = hexAt(board, from);
  const goal = key(destHex);
  const open = [{ hex: start, g: 0, f: hexDistance(start, destHex) }];
  const best = new Map([[key(start), 0]]);
  const came = new Map();
  let found = null;
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const k = key(cur.hex);
    if (k === goal) { found = cur; break; }
    if (cur.g > (best.get(k) ?? Infinity)) continue;
    for (const next of neighbors(board, cur.hex)) {
      const step = 1 + stepExtra(cur.hex, next);
      if (step === Infinity) continue;
      const g = cur.g + step;
      const nk = key(next);
      if (g < (best.get(nk) ?? Infinity)) {
        best.set(nk, g);
        came.set(nk, cur.hex);
        open.push({ hex: next, g, f: g + hexDistance(next, destHex) });
      }
    }
  }
  if (!found) return straight;
  const hexes = [destHex];
  for (let k = goal; came.has(k);) { const prev = came.get(k); hexes.unshift(prev); k = key(prev); }
  const points = [{ ...from }, ...hexes.slice(1).map((hx) => hexCenter(board, hx))];
  const extras = [];
  let length = 0;
  let extra = 0;
  let doors = 0;
  for (let i = 1; i < points.length; i += 1) {
    // The first leg starts at the mover's exact spot, not the hex centre.
    const c = walls ? crossings(board, points[i - 1], points[i], opened) : { blocked: false, doors: [] };
    const e = c.blocked ? Infinity : climbExtra(h(hexes[i - 1]), h(hexes[i]), athletics) + c.doors.length * doorHexes;
    if (e === Infinity) return straight;
    extras.push(e);
    extra += e;
    doors += c.doors.length;
    length += hexUnits(board, points[i - 1], points[i]);
  }
  const routed = { points, extras, length, extra, doors, total: length + extra, routed: true };
  // Open ground stays a straight line unless going around is clearly quicker.
  return straight && straight.total <= routed.total + 0.25 ? straight : routed;
}

// Where a mover is after travelling `fraction` (0..1) of its path's total
// cost; climbs slow them on the segment where they happen. Also returns the
// heading of that segment.
// hexLen: map units per hex (SQRT3 x radius), to turn climb extras into distance.
export function pointAlong(path, extras, fraction, hexLen) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const len = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    const cost = len + (extras?.[i - 1] || 0) * hexLen;
    segs.push({ a: path[i - 1], b: path[i], len, cost });
    total += cost;
  }
  let left = Math.max(0, Math.min(1, fraction)) * total;
  for (const s of segs) {
    if (left <= s.cost || s === segs[segs.length - 1]) {
      const t = s.cost > 0 ? Math.min(1, left / s.cost) : 1;
      return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, heading: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) * 180 / Math.PI, segLen: s.len };
    }
    left -= s.cost;
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y, heading: null };
}

// Punch reach between two hexes: adjacent (or the same) and within 1 level.
export function levelGapOk(board, a, b) {
  return Math.abs(heightOf(board, a) - heightOf(board, b)) <= PUNCH_MAX_LEVEL_GAP;
}

// Walls (and closed doors) block a punch whose line, from the attacker to
// the target, crosses them; an opened door or a doorway doesn't.
export function punchClear(board, p, q, opened = {}) {
  if (!hasWalls(board) || !p || !q) return true;
  const c = crossings(board, p, q, opened);
  return !c.blocked && !c.doors.length;
}

// Line of sight (Jason, 2026-11-28): "Hexes that are 2 or more higher than
// the shooter act as walls. Walls also block line of sight." The straight
// line from the shooter to the target is blocked by a wall or closed door,
// or by any hex it passes through (not the shooter's or the target's own)
// that stands SIGHT_BLOCK_LEVELS or more above the shooter's hex.
// Returns { clear, reason: null | "wall" | "height", hex }.
export const SIGHT_BLOCK_LEVELS = 2;
export function lineOfSight(board, p, q, opened = {}) {
  if (!p || !q) return { clear: true, reason: null, hex: null };
  if (!punchClear(board, p, q, opened)) return { clear: false, reason: "wall", hex: null };
  if (!hasTerrain(board)) return { clear: true, reason: null, hex: null };
  const from = hexAt(board, p);
  const to = hexAt(board, q);
  const tooHigh = heightOf(board, from) + SIGHT_BLOCK_LEVELS;
  const same = (a, b) => a && b && a.col === b.col && a.row === b.row;
  // Walk the line in small steps (a quarter of a hex's radius).
  const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (board.radius * 0.25)));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const hex = hexAt(board, { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    if (!hex || same(hex, from) || same(hex, to)) continue;
    if (heightOf(board, hex) >= tooHigh) return { clear: false, reason: "height", hex };
  }
  return { clear: true, reason: null, hex: null };
}
