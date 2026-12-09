// Map floors (Jason, 2026-12-08): the GM picks a floor in Encounter setup; every screen in the fight draws
// the hexes with it. Approved on hex-floors-preview.html. "plain" is the original dark green.
// box: where the hex sits inside each 256 × 256 picture [left, right, top, bottom] (measured).
export const FLOORS = [
  { key: "plain", name: "Default" },
  { key: "asphalt", name: "Asphalt", box: [23, 248, 25, 230] },
  { key: "concrete", name: "Concrete", box: [10, 237, 25, 230] },
  { key: "industrial-steel", name: "Industrial", box: [3, 233, 25, 229] },
  { key: "paving", name: "Paving", box: [15, 241, 25, 229] },
];
export const FLOOR_SHADE = 0.7; // "Dim" in the preview*: the pictures are much brighter than the map's dark green

export const floorOf = (key) => FLOORS.find((f) => f.key === key) || FLOORS[0];
export const floorSrc = (f) => `img/floors/${f.key}.png`;

const SQRT3 = Math.sqrt(3);
const n = (v) => Number(v.toFixed(4));

// SVG <defs> content for a floor, or "" for Default.
// #floorTex fills one hex polygon (objectBoundingBox: each hex, raised or not, gets the picture fitted to it).
// #floorTile tiles a whole flat grid path (big arenas), lined up with the hex centres.
export function floorDefs(key, board, inset = 1) {
  const f = floorOf(key);
  if (!f.box) return "";
  const [x0, x1, y0, y1] = f.box;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const shade = `<filter id="floorShade" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="${FLOOR_SHADE}"/><feFuncG type="linear" slope="${FLOOR_SHADE}"/><feFuncB type="linear" slope="${FLOOR_SHADE}"/></feComponentTransfer></filter>`;
  const pic = (x, y, width, height) => `<image href="${floorSrc(f)}" x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" preserveAspectRatio="none" filter="url(#floorShade)" style="image-rendering:pixelated"/>`;
  const tex = `<pattern id="floorTex" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox" width="1" height="1">${pic(-x0 / w, -y0 / h, 256 / w, 256 / h)}</pattern>`;
  if (!board) return shade + tex;
  // One tile is 3R × √3R; hex centres at its corners and at (1.5R, √3R/2).
  const R = board.radius, H = SQRT3 * R;
  const hw = 2 * R * inset, hh = H * inset, sx = hw / w, sy = hh / h;
  const at = (cx, cy) => pic(cx - hw / 2 - x0 * sx, cy - hh / 2 - y0 * sy, 256 * sx, 256 * sy);
  const ox = board.margin + R, oy = board.margin + H / 2; // hex (0, 0)'s centre
  const tile = `<pattern id="floorTile" patternUnits="userSpaceOnUse" x="${n(ox)}" y="${n(oy)}" width="${n(3 * R)}" height="${n(H)}">${[[0, 0], [3 * R, 0], [0, H], [3 * R, H], [1.5 * R, H / 2]].map(([x, y]) => at(x, y)).join("")}</pattern>`;
  return shade + tex + tile;
}
