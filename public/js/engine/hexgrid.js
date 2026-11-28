// Flat-top hex grid geometry (Visual Design handoff: radius 32, columns 48
// apart, rows 55.4 apart, odd columns offset half a row).
// Hexes use offset coordinates {col, row}; positions are map pixels {x, y}.
// Characters move in straight lines; a character is "on" the hex that
// contains the centre of its icon (where the majority of the icon sits).

export const SQRT3 = Math.sqrt(3);

export function createBoard({ cols = 8, rows = 4, radius = 32, margin = 4 } = {}) {
  return { cols, rows, radius, margin };
}

// Arena sizes the GM can pick before a fight (Jason, 2026-11-28: "tools to
// expand the combat area for larger arenas"). Small is the original board and
// also the closest the camera ever zooms in, so it is the minimum size.
export const ARENA_PRESETS = [
  { id: "small", label: "Small", cols: 8, rows: 4 },
  { id: "medium", label: "Medium", cols: 12, rows: 6 },
  { id: "large", label: "Large", cols: 16, rows: 8 },
  { id: "huge", label: "Huge", cols: 24, rows: 12 },
];
// Jason, 2026-11-28: custom arenas up to 64 x 32. A typed value past a limit
// is set to that limit.
export const ARENA_LIMITS = { cols: [8, 64], rows: [4, 32] };

export function clampArena({ cols = 8, rows = 4 } = {}) {
  const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, Math.round(Number(v) || lo)));
  return { cols: clamp(cols, ARENA_LIMITS.cols), rows: clamp(rows, ARENA_LIMITS.rows) };
}

export function arenaPreset({ cols, rows }) {
  return ARENA_PRESETS.find((p) => p.cols === cols && p.rows === rows) || null;
}

export function arenaLabel(arena) {
  const preset = arenaPreset(arena);
  return `${preset ? preset.label : "Custom"} · ${arena.cols} × ${arena.rows}`;
}

export function boardSize(board) {
  const { cols, rows, radius: R, margin } = board;
  return {
    width: margin * 2 + R * 2 + (cols - 1) * R * 1.5,
    height: margin * 2 + SQRT3 * R * rows + (cols > 1 ? (SQRT3 * R) / 2 : 0),
  };
}

function origin(board) {
  return { x: board.margin + board.radius, y: board.margin + (SQRT3 * board.radius) / 2 };
}

export function hexCenter(board, { col, row }) {
  const R = board.radius;
  const o = origin(board);
  return { x: o.x + col * R * 1.5, y: o.y + SQRT3 * R * (row + 0.5 * (col & 1)) };
}

export function hexCorners(board, hex) {
  const c = hexCenter(board, hex);
  const R = board.radius;
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i;
    return { x: c.x + R * Math.cos(angle), y: c.y + R * Math.sin(angle) };
  });
}

function axialRound(q, r) {
  let x = q; let z = r; let y = -x - z;
  let rx = Math.round(x); let ry = Math.round(y); let rz = Math.round(z);
  const dx = Math.abs(rx - x); const dy = Math.abs(ry - y); const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { q: rx, r: rz };
}

function axialToOffset({ q, r }) {
  return { col: q, row: r + (q - (q & 1)) / 2 };
}

function offsetToAxial({ col, row }) {
  return { q: col, r: row - (col - (col & 1)) / 2 };
}

export function hexAt(board, point) {
  const o = origin(board);
  const x = point.x - o.x;
  const y = point.y - o.y;
  const R = board.radius;
  const q = ((2 / 3) * x) / R;
  const r = ((-1 / 3) * x + (SQRT3 / 3) * y) / R;
  return axialToOffset(axialRound(q, r));
}

export function inBoard(board, { col, row }) {
  return col >= 0 && row >= 0 && col < board.cols && row < board.rows;
}

export function sameHex(a, b) {
  return a.col === b.col && a.row === b.row;
}

export function hexDistance(a, b) {
  const A = offsetToAxial(a);
  const B = offsetToAxial(b);
  return (Math.abs(A.q - B.q) + Math.abs(A.q + A.r - B.q - B.r) + Math.abs(A.r - B.r)) / 2;
}

// Straight-line distance between two map points, in hexes
// (adjacent hex centres are exactly 1 apart).
export function distanceInHexes(board, a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y) / (SQRT3 * board.radius);
}

export function allHexes(board) {
  const hexes = [];
  for (let col = 0; col < board.cols; col += 1) for (let row = 0; row < board.rows; row += 1) hexes.push({ col, row });
  return hexes;
}

// Heading in degrees for a sprite drawn facing right (east), the way the
// approved character sprites are drawn. 0 = east, 90 = south (SVG y is down).
export function headingDegrees(from, to) {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

// Smallest turn (degrees, 0..180) between two headings.
export function turnBetween(a, b) {
  const d = Math.abs(((b - a) % 360 + 540) % 360 - 180);
  return d;
}
