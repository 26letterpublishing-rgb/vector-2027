// Walls as straight lines (Jason, 2026-11-28: "they need to be straight
// lines... the app will need to estimate to its best ability what hexes the
// walls prevent walking through").
//
// A wall is a line segment on the map: { id, a: {x, y}, b: {x, y}, type }.
//   type "wall"  can't be passed or punched through
//   type "door"  opens when someone moves through it (+1.5 s on that move)
//                and stays open until Reset Combat; closed doors block punches
//   type "open"  a doorway: a gap that's drawn but blocks nothing
// Estimating what a wall blocks: any straight path (a move, a punch, or the
// step between two neighbouring hex centres used for finding routes) that
// crosses a wall line is blocked by it.
// The GM draws walls in setup; doors and doorways are cut into a wall.
export const DOOR_SECONDS = 1.5;
export const WALL_TYPES = ["wall", "door", "open"];

export function wallsOf(board) {
  return Array.isArray(board.walls) ? board.walls : [];
}

export function hasWalls(board) {
  return wallsOf(board).length > 0;
}

// Do segments p1-p2 and q1-q2 cross (touching counts)?
export function segmentsCross(p1, p2, q1, q2) {
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const eps = 1e-9;
  const d1 = cross(q1, q2, p1), d2 = cross(q1, q2, p2);
  const d3 = cross(p1, p2, q1), d4 = cross(p1, p2, q2);
  if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) return true;
  const onSeg = (o, a, p) => Math.abs(cross(o, a, p)) <= eps && Math.min(o.x, a.x) - eps <= p.x && p.x <= Math.max(o.x, a.x) + eps && Math.min(o.y, a.y) - eps <= p.y && p.y <= Math.max(o.y, a.y) + eps;
  return onSeg(q1, q2, p1) || onSeg(q1, q2, p2) || onSeg(p1, p2, q1) || onSeg(p1, p2, q2);
}

// What a straight path from p to q runs into: blocked (by a wall) and the
// closed doors it passes through (their ids).
// Explosions (Jason, 2026-11-29) blow holes in walls: opened["~b<n>"] =
// { x, y, r }, a circle where walls and doors no longer block.
export const breachesOf = (opened = {}) => Object.values(opened).filter((v) => v && typeof v === "object" && Number.isFinite(v.r));
function crossPoint(p, q, a, b) {
  const d = (q.x - p.x) * (b.y - a.y) - (q.y - p.y) * (b.x - a.x);
  if (Math.abs(d) < 1e-9) return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const t = ((a.x - p.x) * (b.y - a.y) - (a.y - p.y) * (b.x - a.x)) / d;
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}
export function crossings(board, p, q, opened = {}) {
  // A gun that shoots through walls (Anti-Materiel .50, Lance Rail Sniper).
  if (opened.throughWalls) return { blocked: false, doors: [] };
  const doors = [];
  const holes = breachesOf(opened);
  for (const w of wallsOf(board)) {
    if (w.type === "open" || (w.type === "door" && opened[w.id])) continue;
    if (!segmentsCross(p, q, w.a, w.b)) continue;
    if (holes.length) { const c = crossPoint(p, q, w.a, w.b); if (holes.some((h) => Math.hypot(c.x - h.x, c.y - h.y) <= h.r)) continue; }
    if (w.type === "wall") return { blocked: true, doors };
    doors.push(w.id);
  }
  return { blocked: false, doors };
}

// ---- editing (GM, setup) ----
export function addWall(board, a, b, type = "wall") {
  if (!WALL_TYPES.includes(type)) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 1) return null;
  board.walls = wallsOf(board);
  board.wallSeq = (board.wallSeq || 0) + 1;
  const wall = { id: `w${board.wallSeq}`, a: { x: +a.x.toFixed(2), y: +a.y.toFixed(2) }, b: { x: +b.x.toFixed(2), y: +b.y.toFixed(2) }, type };
  board.walls.push(wall);
  return wall.id;
}

export function removeWall(board, id) {
  const list = wallsOf(board);
  const i = list.findIndex((w) => w.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  return true;
}

// The wall nearest a point (within maxDist): { wall, t (0-1 along it), d }.
export function nearestWall(board, point, maxDist = Infinity) {
  let best = null;
  for (const w of wallsOf(board)) {
    const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y;
    const t = Math.max(0, Math.min(1, ((point.x - w.a.x) * dx + (point.y - w.a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
    const d = Math.hypot(w.a.x + dx * t - point.x, w.a.y + dy * t - point.y);
    if (d <= maxDist && (!best || d < best.d)) best = { wall: w, t, d };
  }
  return best;
}

// Cut a door or doorway (about `width` map units wide) into a wall at the
// point nearest `point`. The wall is split into wall | opening | wall.
// Clicking an existing door/doorway turns it into the chosen type instead.
export function cutOpening(board, wallId, point, type, width) {
  const w = wallsOf(board).find((x) => x.id === wallId);
  if (!w || !["door", "open"].includes(type)) return false;
  if (w.type !== "wall") { if (w.type === type) return false; w.type = type; return true; }
  const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
  const half = Math.min(0.5, width / 2 / len);
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y;
  let t = Math.max(0, Math.min(1, ((point.x - w.a.x) * dx + (point.y - w.a.y) * dy) / (dx * dx + dy * dy)));
  t = Math.max(half, Math.min(1 - half, t));
  const at = (s) => ({ x: w.a.x + dx * s, y: w.a.y + dy * s });
  const p1 = at(t - half), p2 = at(t + half);
  const { a, b } = w;
  removeWall(board, w.id);
  if (Math.hypot(p1.x - a.x, p1.y - a.y) >= 1) addWall(board, a, p1, "wall");
  addWall(board, p1, p2, type);
  if (Math.hypot(b.x - p2.x, b.y - p2.y) >= 1) addWall(board, p2, b, "wall");
  return true;
}

// Snap a point for drawing: to an existing wall end nearby, else to a hex
// corner or centre nearby, else leave it where it is.
export function snapPoint(board, point, { corners = [], radius = 10 } = {}) {
  let best = null;
  const consider = (p) => {
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d <= radius && (!best || d < best.d)) best = { p, d };
  };
  for (const w of wallsOf(board)) { consider(w.a); consider(w.b); }
  if (best) return { x: best.p.x, y: best.p.y };
  for (const c of corners) consider(c);
  // Copy x/y explicitly: the pointer position is a DOMPoint, whose x and y
  // don't survive "{ ...point }" (that bug made drawing fail whenever an end
  // wasn't near a corner or wall end).
  return best ? { x: best.p.x, y: best.p.y } : { x: point.x, y: point.y };
}

// Four walls round a rectangle (a house), from one corner to the opposite.
export function addRoom(board, a, b) {
  const tl = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const br = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  if (br.x - tl.x < 4 || br.y - tl.y < 4) return 0;
  const tr = { x: br.x, y: tl.y }, bl = { x: tl.x, y: br.y };
  return [addWall(board, tl, tr), addWall(board, tr, br), addWall(board, br, bl), addWall(board, bl, tl)].filter(Boolean).length;
}
