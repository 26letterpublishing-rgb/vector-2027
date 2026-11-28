// Decision rings (Visual Design handoff section 4). Two tilted discs, one
// slice per character. A slice fills outward as that character's Decision
// meter fills; a full slice gets a white outline. The front wall of each
// slice shows that character's next 10 HP marks, painted onto the curve.
import { CONFIG } from "../engine/config.js";
import { hpThreshold } from "../engine/rules.js";

const CX = 100;
const CY = 64;
const RX = 92;
const RY = 41;
const K = RY / RX;
const DEPTH = 26;
const IRX = RX - 7;
const IRY = RY - 3.2;

const RIMS = {
  allies: { fill: "#2fbf6f", stroke: "#0f3a24" },
  enemies: { fill: "#ff3fa4", stroke: "#3a1430" }, // magenta (was red)
};

const P = (deg, rx = RX, ry = RY, dy = 0) => {
  const a = (deg * Math.PI) / 180;
  return [CX + rx * Math.cos(a), CY + ry * Math.sin(a) + dy];
};
const f = (n) => n.toFixed(2);

function sectorPath(a, b, rx, ry) {
  if (b - a >= 359.99) return `M${f(CX - rx)} ${CY}A${rx} ${ry} 0 1 1 ${f(CX + rx)} ${CY}A${rx} ${ry} 0 1 1 ${f(CX - rx)} ${CY}Z`;
  const [x1, y1] = P(a, rx, ry);
  const [x2, y2] = P(b, rx, ry);
  return `M${CX} ${CY}L${f(x1)} ${f(y1)}A${rx} ${ry} 0 ${b - a > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}Z`;
}

function wallPath(a, b, top = 0, bottom = DEPTH) {
  const [x1, y1] = P(a, RX, RY, top);
  const [x2, y2] = P(b, RX, RY, top);
  const [x3, y3] = P(b, RX, RY, bottom);
  const [x4, y4] = P(a, RX, RY, bottom);
  return `M${f(x1)} ${f(y1)}A${RX} ${RY} 0 0 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${RX} ${RY} 0 0 0 ${f(x4)} ${f(y4)}Z`;
}

function iconShape(type, color) {
  if (type === "S") return `<circle r="4.2" fill="${color.fill}" stroke="${color.stroke}" stroke-width=".8"/>`;
  return `<path d="M-3.3 -3.3L3.3 3.3M3.3 -3.3L-3.3 3.3" stroke="${color.fill}" stroke-width="2.4" stroke-linecap="round"/>`;
}
const ICON_COLORS = { S: { fill: "#38bdf8", stroke: "#bae6fd" }, C: { fill: "#fb7185", stroke: "#fb7185" } };

function marksOf(character) {
  return [...Array(character.hp.stability).fill("S"), ...Array(character.hp.core).fill("C")];
}

export function ringSVG(units, side) {
  const rim = RIMS[side];
  const n = Math.max(1, units.length);
  const span = 360 / n;
  let walls = "";
  let tops = "";
  let icons = "";

  units.forEach((unit, i) => {
    const color = unit.character.color;
    const dark = unit.character.colorDark;
    const a = -90 + i * span;
    const b = a + span;
    // Front-half portion of this slice (SVG angles 0..180 face the viewer).
    const fa = Math.max(a, 0);
    const fb = Math.min(b, 180);
    const fa2 = Math.max(a + 360, 0);
    const fb2 = Math.min(b + 360, 180);
    const parts = [];
    if (fb > fa) parts.push([fa, fb]);
    if (fb2 > fa2) parts.push([fa2, fb2]);
    const defeated = unit.defeated;
    const wallColor = defeated ? "#26302a" : color;
    for (const [pa, pb] of parts) {
      walls += `<path d="${wallPath(pa, pb)}" fill="${wallColor}"/>`;
      if (pb - pa > 5) walls += `<path d="${wallPath(pa + 2, pb - 2, 5, DEPTH - 5)}" fill="rgba(4,10,8,.62)"/>`;
    }

    // Top face: dark tint + bright wedge scaled by Decision progress.
    const progress = unit.phase === "decision" ? Math.min(1, unit.atb / CONFIG.atbThreshold) : 0;
    tops += `<path d="${sectorPath(a, b, IRX, IRY)}" fill="${defeated ? "#151b17" : dark}"/>`;
    if (progress > 0 && !defeated) {
      tops += `<path d="${sectorPath(a, b, IRX, IRY)}" fill="${color}" fill-opacity=".85" transform="translate(${CX} ${CY}) scale(${progress.toFixed(4)}) translate(${-CX} ${-CY})"/>`;
    }
    if (unit.ready && !defeated) tops += `<path d="${sectorPath(a, b, IRX, IRY)}" fill="none" stroke="#fff" stroke-width="1.6"/>`;
    if (n > 1) {
      const [sx, sy] = P(a, IRX, IRY);
      tops += `<line x1="${CX}" y1="${CY}" x2="${f(sx)}" y2="${f(sy)}" stroke="${rim.fill}" stroke-width="1"/>`;
    }

    // HP icons on the front wall: the next 10 marks to be hit, left first.
    const main = parts.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
    if (!main || defeated) return;
    const center = (main[0] + main[1]) / 2;
    const pitch = Math.min(11.5, (span * 0.88) / 10);
    const scale = Math.max(0.5, pitch / 11.5) * 1.55;
    const marks = marksOf(unit.character);
    const window = marks.slice(0, 10);
    const threshold = hpThreshold(unit.character) ?? 1;
    window.forEach((type, j) => {
      const t = center + 4.5 * pitch - j * pitch;
      const s = Math.sin((t * Math.PI) / 180);
      if (t <= 0 || t >= 180 || s < 0.18) return;
      const [x, y] = P(t, RX, RY, DEPTH / 2);
      const m = `matrix(${f(s * scale)} ${f(-K * Math.cos((t * Math.PI) / 180) * scale)} 0 ${f(scale)} ${f(x)} ${f(y)})`;
      icons += `<g transform="${m}"><g transform="translate(.6 .8)" opacity=".6">${iconShape(type, { fill: "#000", stroke: "#000" })}</g>${iconShape(type, ICON_COLORS[type])}${j === 0 ? `<rect x="-6" y="-6" width="12" height="12" rx="3" fill="none" stroke="#fff" stroke-width=".7"/>` : ""}</g>`;
      if (j === 0) {
        // Next-hit chip below the wall with its Threshold.
        const chipX = Math.min(170, Math.max(30, x));
        const chipY = CY + DEPTH + RY * Math.sin((t * Math.PI) / 180) + 4;
        icons += `<line x1="${f(x)}" y1="${f(y + 6)}" x2="${f(chipX)}" y2="${f(chipY)}" stroke="#fff" stroke-opacity=".6" stroke-dasharray="2 2"/>`;
        icons += `<g transform="translate(${f(chipX - 24)} ${f(chipY)})"><rect width="48" height="16" rx="8" fill="rgba(4,10,8,.88)" stroke="rgba(255,255,255,.55)"/><g transform="translate(11 8) scale(1.1)">${iconShape(type, ICON_COLORS[type])}</g><text x="30" y="11.6" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">T${threshold}</text></g>`;
      }
    });
    const hidden = marks.slice(10);
    if (hidden.length) {
      const s = hidden.filter((x) => x === "S").length;
      const c = hidden.filter((x) => x === "C").length;
      const t = center - 4.5 * pitch;
      const [x, y] = P(Math.max(8, t), RX, RY, DEPTH + 10);
      icons += `<text x="${f(Math.min(184, x))}" y="${f(y)}" text-anchor="middle" font-size="8.5" fill="#cfe9d8">${s ? `○${s} ` : ""}${c ? `✕${c}` : ""}</text>`;
    }
  });

  return `
    <ellipse cx="${CX}" cy="${CY + DEPTH + 8}" rx="92" ry="24" fill="rgba(0,0,0,.55)"/>
    ${walls}
    <ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="${rim.fill}" stroke="${rim.stroke}" stroke-width="1.5"/>
    ${tops}
    <ellipse cx="${CX}" cy="${CY}" rx="16" ry="7.5" fill="#0b100e" stroke="${rim.fill}" stroke-width="2"/>
    ${icons}`;
}
