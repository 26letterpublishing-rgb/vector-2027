// Pixel art for the map objects (preview, 2026-12-07): Car, Red Barrel,
// Propane Tank, Table, Chair, plus what an explosion leaves (a burnt-out car,
// a scorch mark). Top-down, facing right (east) like the character sprites,
// painted at their pixel scale: a character's 64 px frame is drawn 40 map
// units wide, so 1 px here = 0.625 map units (PX_UNITS).
// Pure JS (no DOM): objectSVG(id) returns an SVG document string. The same
// drawings are saved as public/assets/objects/<id>.svg (node, see the bottom).

export const PX_UNITS = 40 / 64;

const INK = "#121417";

// A small pixel canvas: palette colours (or null) in a w × h grid.
class Px {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) this.set(i, j, c); }
  // Rounded rectangle (corner radius r), pixel-centre test.
  round(x, y, w, h, r, c) {
    for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) {
      const cx = Math.min(Math.max(i + 0.5, x + r), x + w - r);
      const cy = Math.min(Math.max(j + 0.5, y + r), y + h - r);
      if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= r * r) this.set(i, j, c);
    }
  }
  // Ellipse (or ring, with inner radii) centred on (cx, cy).
  disc(cx, cy, rx, ry, c, inner = 0) {
    for (let j = Math.floor(cy - ry); j <= cy + ry; j += 1) for (let i = Math.floor(cx - rx); i <= cx + rx; i += 1) {
      const d = ((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2;
      const din = inner ? ((i + 0.5 - cx) / (rx * inner)) ** 2 + ((j + 0.5 - cy) / (ry * inner)) ** 2 : 2;
      if (d <= 1 && din > 1) this.set(i, j, c);
    }
  }
  // Paint only where something is already painted (shading inside a shape).
  within(fn) { const before = this.p.slice(); fn(); for (let k = 0; k < this.p.length; k += 1) if (before[k] == null) this.p[k] = null; }
  // A 1 px dark outline round everything painted.
  outline(c = INK) {
    const add = [];
    for (let y = 0; y < this.h; y += 1) for (let x = 0; x < this.w; x += 1) {
      if (this.get(x, y) != null) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = this.get(x + dx, y + dy); return n != null && n !== c; })) add.push([x, y]);
    }
    for (const [x, y] of add) this.set(x, y, c);
  }
  svg() {
    let body = "";
    for (let y = 0; y < this.h; y += 1) {
      let x = 0;
      while (x < this.w) {
        const c = this.get(x, y);
        let run = 1;
        while (x + run < this.w && this.get(x + run, y) === c) run += 1;
        if (c != null) body += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${c}"/>`;
        x += run;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" shape-rendering="crispEdges">${body}</svg>`;
  }
}

// A repeatable "random" for specks and embers.
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---- Car: 156 × 66 px (about 98 × 41 map units, two hexes long). ----
// Front (hood) to the right. Rear half = the roof hex, front half = the hood hex.
function car({ wreck = false } = {}) {
  const P = wreck
    ? { body: "#2b2724", light: "#3d3632", dark: "#1a1715", glass: "#0b0a09", glint: "#3d3632", lamp: "#26211e", tail: "#26211e", tyre: "#0e0d0c", rim: "#2b2724", crease: "#141210" }
    : { body: "#2f6f9f", light: "#5d9fcf", dark: "#1f4b6e", glass: "#16222e", glint: "#8fc9ee", lamp: "#fff3b0", tail: "#c2410c", tyre: "#16181b", rim: "#6b7280", crease: "#24577e" };
  const g = new Px(156, 66);
  // Tyres poke out at the sides.
  for (const x of [22, 110]) { g.rect(x, 1, 22, 8, P.tyre); g.rect(x, 57, 22, 8, P.tyre); g.rect(x + 8, 2, 6, 2, P.rim); g.rect(x + 8, 62, 6, 2, P.rim); }
  if (wreck) { g.rect(22, 1, 22, 8, null); g.rect(110, 57, 22, 8, null); } // two wheels blown off
  // Body.
  g.round(3, 6, 150, 54, 11, P.body);
  g.within(() => {
    g.rect(3, 6, 150, 5, P.light);       // lit top edge
    g.rect(3, 55, 150, 5, P.dark);       // shaded bottom edge
  });
  // Side mirrors.
  g.rect(96, 2, 5, 5, P.body); g.rect(96, 59, 5, 5, P.body);
  // Trunk lid line and rear window.
  g.rect(16, 12, 2, 42, P.crease);
  g.round(18, 13, 13, 40, 4, P.glass);
  // Roof (the cabin top): lighter, with a highlight.
  g.round(31, 11, 42, 44, 5, P.light);
  g.rect(35, 15, 34, 3, wreck ? P.body : "#7fb6de");
  // Windshield (raked), then the hood with its two creases.
  for (let i = 0; i < 18; i += 1) { const inset = Math.round(i / 3); g.rect(73 + i, 12 + inset, 1, 42 - inset * 2, P.glass); }
  g.rect(78, 18, 2, 10, P.glint); g.rect(82, 20, 2, 6, P.glint);
  g.rect(97, 20, 52, 2, P.crease); g.rect(97, 44, 52, 2, P.crease);
  // Lights.
  g.rect(148, 11, 5, 9, P.lamp); g.rect(148, 46, 5, 9, P.lamp);
  g.rect(3, 12, 3, 8, P.tail); g.rect(3, 46, 3, 8, P.tail);
  if (wreck) {
    // Burnt through: holes, soot streaks and glowing embers.
    const r = seeded(7);
    for (let k = 0; k < 70; k += 1) g.set(8 + r() * 140, 9 + r() * 48, r() < 0.5 ? "#100e0d" : "#4a423c");
    g.disc(52, 33, 13, 10, "#0d0b0a"); g.disc(118, 30, 9, 8, "#0d0b0a");
    for (let k = 0; k < 26; k += 1) g.set(10 + r() * 136, 10 + r() * 46, ["#f97316", "#fbbf24", "#ea580c"][k % 3]);
  }
  g.outline();
  return g;
}

// ---- Red Barrel: a 55-gallon drum seen from above. 42 × 42 px. ----
function barrel() {
  const g = new Px(42, 42);
  g.disc(21, 21, 20, 20, "#b91c1c");
  g.disc(21, 21, 20, 20, "#7f1414", 0.86);        // rolled rim
  g.disc(21, 21, 15, 15, "#991b1b", 0.9);         // the lid's inner ring
  g.within(() => { g.disc(14, 13, 9, 7, "#e0413a"); g.disc(12, 11, 4, 3, "#f87171"); }); // shine
  // Two bungs.
  g.disc(12, 28, 3.2, 3.2, "#9ca3af"); g.set(12, 28, "#4b5563"); g.set(11, 28, "#4b5563");
  g.disc(30, 14, 2.4, 2.4, "#9ca3af"); g.set(30, 14, "#4b5563");
  // Hazard diamond: a yellow flame sign.
  for (let i = 0; i <= 6; i += 1) g.rect(28 - i, 22 + i, 1 + i * 2, 1, "#facc15");
  for (let i = 0; i < 6; i += 1) g.rect(23 + i, 29 + i, 11 - i * 2, 1, "#facc15");
  g.rect(27, 26, 3, 5, "#1f1300"); g.rect(28, 25, 1, 1, "#1f1300");
  g.outline();
  return g;
}

// ---- Propane Tank: a white cylinder seen from above: domed top, steel
// collar with two hand holes, brass valve. 40 × 40 px. ----
function propane() {
  const g = new Px(40, 40);
  g.disc(20, 20, 19, 19, "#dfe7ee");
  g.within(() => { g.disc(26, 27, 18, 18, "#b4c2cf"); g.disc(20, 20, 12, 12, "#e9eff4"); g.disc(14, 13, 6, 5, "#ffffff"); });
  // Collar ring with two hand holes.
  g.disc(20, 20, 11, 11, "#6b7a88", 0.68);
  g.rect(9, 17, 4, 6, "#dfe7ee"); g.rect(27, 17, 4, 6, "#c7d2dc");
  // Valve: brass body, handwheel.
  g.disc(20, 20, 5, 5, "#c9a227");
  g.disc(20, 20, 5, 5, "#8a6d12", 0.7);
  g.rect(19, 19, 2, 2, "#1d1a12");
  g.rect(20, 13, 2, 3, "#9ca3af"); // relief valve nub
  // Band of the label (green stripe) so it reads at a glance.
  g.within(() => g.rect(0, 31, 40, 3, "#3f9b6b"));
  g.outline();
  return g;
}

// ---- Table: a square wooden table, planks running across. 70 × 70 px. ----
function table() {
  const g = new Px(70, 70);
  g.round(2, 2, 66, 66, 5, "#8b5a2b");
  g.within(() => {
    for (let y = 2; y < 68; y += 11) g.rect(2, y, 66, 1, "#5f3b1a");   // plank gaps
    for (let y = 3; y < 68; y += 11) g.rect(2, y, 66, 1, "#a8733f");   // lit plank edges
    g.rect(2, 64, 66, 4, "#6b4220");
  });
  const r = seeded(3);
  for (let k = 0; k < 40; k += 1) g.set(4 + r() * 62, 5 + r() * 58, "#7a4d24"); // grain
  for (const [x, y] of [[6, 6], [62, 6], [6, 61], [62, 61]]) g.set(x, y, "#3a2410");
  g.outline();
  return g;
}

// ---- Chair: seat with the backrest behind it (facing right). 34 × 34 px. ----
function chair() {
  const g = new Px(34, 34);
  g.round(9, 6, 22, 22, 3, "#8b5a2b");
  g.within(() => { g.rect(9, 6, 22, 3, "#a8733f"); g.rect(9, 25, 22, 3, "#6b4220"); });
  g.round(3, 4, 6, 26, 2, "#6b4220");               // backrest
  g.rect(4, 5, 4, 2, "#8b5a2b");
  g.outline();
  return g;
}

// ---- Scorch mark (where a barrel or tank exploded). 60 × 60 px. ----
function scorch() {
  const g = new Px(60, 60);
  const r = seeded(11);
  for (let k = 0; k < 9; k += 1) {
    const a = r() * Math.PI * 2, d = r() * 12;
    g.disc(30 + Math.cos(a) * d, 30 + Math.sin(a) * d, 9 + r() * 9, 8 + r() * 9, "rgba(8,7,6,.78)");
  }
  g.disc(30, 30, 12, 11, "rgba(3,3,3,.9)");
  for (let k = 0; k < 40; k += 1) { const a = r() * Math.PI * 2, d = 6 + r() * 20; g.set(30 + Math.cos(a) * d, 30 + Math.sin(a) * d, "#4a4540"); }
  for (let k = 0; k < 14; k += 1) { const a = r() * Math.PI * 2, d = r() * 12; g.set(30 + Math.cos(a) * d, 30 + Math.sin(a) * d, k % 2 ? "#f97316" : "#fbbf24"); }
  return g;
}

// ---- Security Camera: on a pole, seen from above. The round pole cap sits
// at (12, 15); the housing points right, lens at the front. 44 × 30 px.
// It turns about the pole cap. ----
function camera({ broken = false } = {}) {
  const g = new Px(44, 30);
  const P = broken ? { body: "#3a3f47", light: "#4b5563", dark: "#1f2328", lens: "#0b0c0e", glow: "#1f2328" } : { body: "#d7dde3", light: "#f4f7f9", dark: "#8f9aa5", lens: "#0f172a", glow: "#38e8ff" };
  g.disc(12, 15, 8, 8, "#4b5563");                 // pole cap / wall mount
  g.disc(12, 15, 8, 8, "#2b3036", 0.6);
  g.rect(14, 13, 8, 4, "#6b7280");                 // arm
  g.round(18, 7, 20, 16, 3, P.body);               // housing
  g.within(() => { g.rect(18, 7, 20, 3, P.light); g.rect(18, 20, 20, 3, P.dark); });
  g.rect(36, 6, 6, 18, P.dark);                    // sun hood
  g.rect(38, 10, 4, 10, P.lens);
  g.rect(40, 13, 2, 3, P.glow);                    // the lens glint
  g.rect(21, 11, 3, 2, broken ? "#1f2328" : "#4ade80"); // status light
  if (broken) { g.set(39, 11, "#9ca3af"); g.set(40, 12, "#9ca3af"); g.set(41, 17, "#9ca3af"); g.set(26, 14, "#111"); g.set(27, 15, "#111"); g.set(28, 15, "#111"); }
  g.outline();
  return g;
}

// ---- Crate: a wooden shipping crate from above, braced corner to corner. 46 × 46 px. ----
function crate() {
  const g = new Px(46, 46);
  g.rect(2, 2, 42, 42, "#a8733f");
  g.within(() => {
    g.rect(2, 2, 42, 5, "#7a4d24"); g.rect(2, 39, 42, 5, "#7a4d24"); g.rect(2, 2, 5, 42, "#7a4d24"); g.rect(39, 2, 5, 42, "#7a4d24"); // frame
    for (let i = 0; i < 32; i += 1) { g.rect(7 + i, 7 + i, 3, 1, "#8b5a2b"); g.rect(36 - i, 7 + i, 3, 1, "#8b5a2b"); } // braces
    for (const y of [17, 28]) g.rect(7, y, 32, 1, "#8b5a2b");
    g.rect(2, 2, 42, 1, "#c08a52");
  });
  for (const [x, y] of [[4, 4], [41, 4], [4, 41], [41, 41]]) g.set(x, y, "#3a2410");
  g.outline();
  return g;
}

// ---- Debris: a broken crate's planks and splinters. 56 × 56 px. ----
function debris() {
  const g = new Px(56, 56);
  const r = seeded(5);
  for (let k = 0; k < 9; k += 1) {
    const x = 6 + r() * 38, y = 6 + r() * 42, horiz = r() < 0.5, len = 7 + r() * 12;
    if (horiz) g.rect(x, y, len, 3, k % 2 ? "#8b5a2b" : "#a8733f"); else g.rect(x, y, 3, len, k % 2 ? "#7a4d24" : "#a8733f");
  }
  for (let k = 0; k < 40; k += 1) g.set(4 + r() * 48, 4 + r() * 48, ["#c08a52", "#6b4220", "#5f3b1a"][k % 3]);
  g.outline();
  return g;
}

const ART = { car: () => car(), "car-wreck": () => car({ wreck: true }), "red-barrel": barrel, "propane-tank": propane, table, chair, scorch, camera: () => camera(), "camera-broken": () => camera({ broken: true }), crate, debris };
// Where each picture turns about (pixels): the camera turns on its pole.
export const ART_PIVOT = { camera: [12, 15], "camera-broken": [12, 15] };
export const ART_IDS = Object.keys(ART);
const cache = new Map();
function grid(id) { if (!cache.has(id)) cache.set(id, ART[id]()); return cache.get(id); }
// { svg, w, h } in pixels.
export function objectArt(id) { const g = grid(id); return { svg: g.svg(), w: g.w, h: g.h }; }
export const objectSVG = (id) => grid(id).svg();
