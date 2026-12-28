// The Turn Puck, formerly "Decision ring" (Visual Design handoff section 4). One tilted disc holds every
// participant: one slice per character in that character's identity colour.
// The rim above each slice shows its side (green = allies, magenta = enemies).
// A slice fills outward as that character's Decision meter fills; a full
// slice gets a white outline. The front wall shows the next 10 HP marks.
// Hovering or tapping a slice spins it to the front and raises it like a
// pulled-out pie piece, revealing every HP mark, one type per row.
import { isSix } from "../engine/sixball.js";
import { CONFIG } from "../engine/config.js";
import { hpThreshold, fightSide } from "../engine/rules.js";
import { armorTrack } from "../engine/armor.js";
import { wornArmor } from "../engine/shop.js";
import { isExtra } from "../engine/extrastability.js";

const CX = 100;
const CY = 64;
const RX = 92;
const RY = 41;
const K = RY / RX;
const DEPTH = 26;
const IRX = RX - 7;
const IRY = RY - 3.2;
const LIFT = 34;          // how far a raised slice's top lifts
const ROW_PITCH = 16;     // expanded wall: one row per HP type
const FIRST_ROW = 10;

const TEAM_RIM = { pc: { fill: "#2fbf6f", stroke: "#0f3a24" }, npc: { fill: "#ff3fa4", stroke: "#3a1430" } };
const ICON_COLORS = {
  S: { fill: "#38bdf8", stroke: "#bae6fd" }, C: { fill: "#fb7185", stroke: "#fb7185" },
  // Armor, ahead of the HP marks: □ Shell and △ Shield.
  // Colours from Jason's late-game reference: white squares, orange triangles.
  shell: { fill: "#e8ecf2", stroke: "#ffffff" }, shield: { fill: "#ff9f3a", stroke: "#ffd6a0" },
  six: { fill: "#0a8a45", stroke: "#7dffc0" }, // the Existential 6 Ball, on the next HP icon
};
// A boss's extra Stability (engine/extrastability.js) is drawn as plain ○ rows: the next 3 rows, then "+40 ○".
const EXTRA_ROWS = 3;
const isArmor = (type) => type === "shell" || type === "shield";

// A defeated character's slice keeps its shape and depth but is drained of
// colour: their identity colour blended toward slate grey.
export function drained(hex, amount = 0.62) {
  const n = parseInt(hex.slice(1), 16);
  const grey = [74, 84, 80];
  const mix = (c, g) => Math.round(c * (1 - amount) + g * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return `rgb(${mix(r, grey[0])},${mix(g, grey[1])},${mix(b, grey[2])})`;
}

const rad = (d) => (d * Math.PI) / 180;
const P = (deg, rx = RX, ry = RY, dy = 0) => [CX + rx * Math.cos(rad(deg)), CY + ry * Math.sin(rad(deg)) + dy];
const f = (n) => n.toFixed(2);

function sectorPath(a, b, rx, ry, dy = 0) {
  if (b - a >= 359.99) {
    return `M${f(CX - rx)} ${f(CY + dy)}A${rx} ${ry} 0 1 1 ${f(CX + rx)} ${f(CY + dy)}A${rx} ${ry} 0 1 1 ${f(CX - rx)} ${f(CY + dy)}Z`;
  }
  const [x1, y1] = P(a, rx, ry, dy);
  const [x2, y2] = P(b, rx, ry, dy);
  return `M${CX} ${f(CY + dy)}L${f(x1)} ${f(y1)}A${rx} ${ry} 0 ${b - a > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}Z`;
}

function wallPath(a, b, top, bottom) {
  const [x1, y1] = P(a, RX, RY, top);
  const [x2, y2] = P(b, RX, RY, top);
  const [x3, y3] = P(b, RX, RY, bottom);
  const [x4, y4] = P(a, RX, RY, bottom);
  return `M${f(x1)} ${f(y1)}A${RX} ${RY} 0 0 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${RX} ${RY} 0 0 0 ${f(x4)} ${f(y4)}Z`;
}

// Parts of the arc [a, b] that face the viewer (SVG angles 0..180).
// Works for any starting angle: the arc is first shifted into [0, 360).
function frontParts(a, b) {
  const span = b - a;
  const start = ((a % 360) + 360) % 360;
  const parts = [];
  for (const k of [-360, 0, 360]) {
    const lo = Math.max(start + k, 0);
    const hi = Math.min(start + span + k, 180);
    if (hi - lo > 0.01) parts.push([lo, hi]);
  }
  return parts;
}

function iconShape(type, color, lost = false) {
  if (type === "six") return `<circle r="4.8" fill="${color.fill}" stroke="${color.stroke}" stroke-width=".5"/>${color.fill === ICON_COLORS.six.fill ? `<circle r="2.7" fill="#fff"/><g transform="scale(.92)"><path d="M1 -1.35C.2 -1.9 -1.1 -1.2 -1.1 .35A1.12 1.12 0 1 0 -.75 -.35" fill="none" stroke="#000" stroke-width=".72" stroke-linecap="round"/><path d="M-1 2.1H1" stroke="#000" stroke-width=".4"/></g>` : ""}`;
  if (type === "shell") {
    return lost ? `<rect x="-3.8" y="-3.8" width="7.6" height="7.6" rx="1" fill="#05090b" stroke="rgba(255,255,255,.12)" stroke-width=".6"/>`
      : `<rect x="-3.8" y="-3.8" width="7.6" height="7.6" rx="1" fill="${color.fill}" stroke="${color.stroke}" stroke-width=".8"/>`;
  }
  if (type === "shield") {
    return lost ? `<path d="M0 -4.6L4.4 3.6H-4.4Z" fill="#05090b" stroke="rgba(255,255,255,.12)" stroke-width=".6" stroke-linejoin="round"/>`
      : `<path d="M0 -4.6L4.4 3.6H-4.4Z" fill="${color.fill}" stroke="${color.stroke}" stroke-width=".8" stroke-linejoin="round"/>`;
  }
  if (lost) {
    if (type === "S") return `<ellipse rx="4.2" ry="4.2" fill="#05090b" stroke="rgba(255,255,255,.12)" stroke-width=".6"/>`;
    return `<path d="M-3.3 -3.3L3.3 3.3M3.3 -3.3L-3.3 3.3" stroke="rgba(255,255,255,.14)" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  if (type === "S") return `<circle r="4.2" fill="${color.fill}" stroke="${color.stroke}" stroke-width=".8"/>`;
  return `<path d="M-3.3 -3.3L3.3 3.3M3.3 -3.3L-3.3 3.3" stroke="${color.fill}" stroke-width="2.4" stroke-linecap="round"/>`;
}

// An icon painted onto the curved wall at angle t (degrees) and height y.
// minSin: how edge-on an icon may turn before it's not drawn.
function paintedIcon(t, y, scale, inner, minSin = 0.18) {
  const s = Math.sin(rad(t));
  if (t <= 0 || t >= 180 || s < minSin) return "";
  const x = CX + RX * Math.cos(rad(t));
  const m = `matrix(${f(s * scale)} ${f(-K * Math.cos(rad(t)) * scale)} 0 ${f(scale)} ${f(x)} ${f(y)})`;
  return `<g transform="${m}">${inner}</g>`;
}

// One HP mark as a flat, standalone icon (the same drawing as on the ring,
// without the wall's curve): "S" Stability ○ or "C" Core ✕; lost = a hole.
export function markIconSVG(type, lost = false, size = 18) {
  return `<svg class="mark-icon ${type === "S" ? "s" : "c"}${lost ? " lost" : ""}" width="${size}" height="${size}" viewBox="-6 -6 12 12" aria-hidden="true">${shadowed(type, lost)}</svg>`;
}

const shadowed = (type, lost) => (lost ? iconShape(type, null, true)
  : `<g transform="translate(.6 .8)" opacity=".6">${iconShape(type, { fill: "#000", stroke: "#000" })}</g>${iconShape(type, ICON_COLORS[type])}`);

// rotation: degrees added to every slice angle (spin).
// raise: { [unitId]: 0..1 } how far each slice is pulled up.
// A breaking HP mark (damage show): the mark balloons, flashes white and
// throws shards outward, then fades. t runs 0..1.
function shatter(type, t, seed) {
  const color = ICON_COLORS[type];
  const ease = 1 - Math.pow(1 - t, 2);
  const fade = (1 - t).toFixed(3);
  let shards = "";
  if (type === "shield") {
    // △ Shield: shatters into a spray of little triangles flying outward.
    for (let k = 0; k < 10; k += 1) {
      const a = rad(seed + k * 36);
      const d = 3 + 15 * ease;
      shards += `<path d="M0 -1.8L1.6 1.2H-1.6Z" fill="${k % 2 ? "#fff" : color.fill}" transform="translate(${f(Math.cos(a) * d)} ${f(Math.sin(a) * d)}) rotate(${f(seed + k * 70 + t * 400)})"/>`;
    }
  } else if (type === "shell") {
    // □ Shell: cracks, and square chips break off and fall.
    for (let k = 0; k < 6; k += 1) {
      const a = rad(seed + k * 60);
      const d = 2 + 6 * ease;
      shards += `<rect x="-1.2" y="-1.2" width="2.4" height="2.4" fill="${k % 2 ? color.stroke : color.fill}" transform="translate(${f(Math.cos(a) * d)} ${f(Math.sin(a) * d + 14 * t * t)}) rotate(${f(k * 40 + t * 200)})"/>`;
    }
    shards += `<path d="M-3 -2L-.5 .3L1 -1.2L3 2" fill="none" stroke="#fff" stroke-width=".9" opacity="${f(1 - t)}"/>`;
  } else for (let k = 0; k < 7; k += 1) {
    const a = rad(seed + k * (360 / 7));
    const d1 = 3 + 9 * ease;
    const d2 = d1 + 3 + 6 * (1 - t);
    shards += `<line x1="${f(Math.cos(a) * d1)}" y1="${f(Math.sin(a) * d1)}" x2="${f(Math.cos(a) * d2)}" y2="${f(Math.sin(a) * d2)}" stroke="${k % 2 ? "#fff" : color.stroke}" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  return `<g opacity="${fade}">
    <circle r="${f(4 + 11 * ease)}" fill="none" stroke="#fff" stroke-width="${f(0.4 + 1.8 * (1 - t))}"/>
    <g transform="scale(${f(1 + 1.4 * ease)})">${iconShape(type, t < 0.35 ? { fill: "#fff", stroke: "#fff" } : color)}</g>
    ${shards}</g>`;
}

// About to act (Jason, 2026-11-28, like Spaceship Architect): in the last
// URGENT_SECONDS before a fighter's Decision meter fills, their slice flashes,
// faster and faster: about 1 flash a second at 3 s left, 7 a second at the end.
// The flash's phase is worked out from the time left, so it speeds up smoothly
// and holds still when the clock stops.
export const URGENT_SECONDS = 3;
// …but never while the meter is 75% full or less (Jason, 2026-11-28: a very
// fast fighter would otherwise flash from the moment their meter starts).
export const URGENT_MIN_FILL = 0.75;
export const isUrgent = (left, fill) => left > 0 && left <= URGENT_SECONDS && fill > URGENT_MIN_FILL;
export function urgentFlash(left) {
  const r = Math.max(0, Math.min(URGENT_SECONDS, left));
  // Frequency 7 - 2r flashes/s; integrated from 3 s down to r.
  const cycles = (7 * URGENT_SECONDS - URGENT_SECONDS ** 2) - (7 * r - r * r);
  return (1 - Math.cos(2 * Math.PI * cycles)) / 2; // 0 (off) .. 1 (bright)
}

// pops: [{ unitId, type: "S"|"C", index, t }] marks breaking right now.
// urgent: { unitId: seconds until their meter fills } (only the last few).
// The fighter choosing right now (everyone else waits, the clock is stopped):
// their slice's inner colours pulse gently, like breathing (Jason, 2026-11-28).
export const PULSE_SECONDS = 1.4;
export const activePulse = (nowMs) => (1 - Math.cos((2 * Math.PI * nowMs) / (PULSE_SECONDS * 1000))) / 2;

// ...and it rises a few pixels (Jason: "raise up just a few pixels. Nothing
// too dramatic"). lifts: { unitId: 0..1 } eased by the caller.
export const ACTIVE_LIFT = 4;

// active: the unit choosing now; now: performance.now() for its pulse.
// A downed NPC leaves the Turn Puck (Jason, 2026-12-24). PCs stay, and so does anyone asleep (they can wake up) or
// waiting on a death save.
export function staysOnPuck(combat, unit) {
  if (!unit.defeated || unit.character.team === "pc") return true;
  return combat.sleeping(unit) || Boolean(unit.deathSave) || (combat.state.deathChoices || []).includes(unit.id);
}

// sizes: how open each slice is (1 = a full share); one that is leaving shrinks to 0 and the others close the gap.
export function ringSVG(units, { rotation = 0, raise = {}, pops = [], urgent = {}, active = null, now = 0, lifts = {}, sizes = {} } = {}) {
  const share = (u) => sizes[u.id] ?? 1;
  const unitSpan = 360 / Math.max(0.001, units.reduce((sum, u) => sum + share(u), 0) || 1);
  let turned = 0;
  const layers = units.map((unit) => {
    const span = share(unit) * unitSpan;
    const a = -90 + turned + rotation;
    turned += span;
    return { unit, a, b: a + span, r: raise[unit.id] || 0, lift: lifts[unit.id] || 0 };
  });

  const drawSlice = (L) => {
    const { unit, a, b, r, lift } = L;
    const c = unit.character;
    const rim = TEAM_RIM[fightSide(c)]; // ally NPCs get the party's green rim
    const top = -LIFT * r - ACTIVE_LIFT * lift;
    // Armor (in the order hits meet it), then Stability, then Core. During
    // the damage show the show supplies the armor as it is right now.
    const armor = c.armorView || armorTrack(wornArmor(c));
    const armorRows = [];
    const worn = armor.filter((p) => !isExtra(p) && !isSix(p)), extra = armor.slice(worn.length);
    for (let i = 0; i < worn.length; i += 10) armorRows.push(worn.slice(i, i + 10).map((p, j) => ({ type: p.shape, lost: Boolean(p.broken), idx: i + j })));
    // The 6 Ball: first among a boss's extra Stability; with none left, on the next ○ or ✕ of their own.
    const six = armor.find((p) => isSix(p) && !p.broken), overExtra = extra.some((p) => p.over === "extra");
    if (!overExtra) while (extra.length && isSix(extra[0])) extra.shift();
    const extraAt = armor.length - extra.length;
    const sixS = six && !overExtra && c.hp.stability > 0 ? c.hp.stability - 1 : -1, sixC = six && !overExtra && c.hp.stability <= 0 ? c.hp.core - 1 : -1;
    // Extra Stability: rows already used up fold away (one breaking right now stays until it's gone).
    const popping = new Set(pops.filter((p) => p.extra && p.unitId === unit.id).map((p) => p.index));
    const extraRows = [];
    for (let i = 0; i < extra.length; i += 10) {
      const row = extra.slice(i, i + 10).map((p, j) => ({ type: isSix(p) && !p.broken ? "six" : "S", extra: true, lost: Boolean(p.broken), idx: extraAt + i + j }));
      if (row.some((m) => !m.lost || popping.has(m.idx))) extraRows.push(row);
    }
    const extraMore = extraRows.slice(EXTRA_ROWS).flat().filter((m) => !m.lost).length;
    armorRows.push(...extraRows.slice(0, EXTRA_ROWS));
    const rows = [
      ...armorRows,
      Array.from({ length: CONFIG.stabilityMarks }, (_, j) => ({ type: j === sixS ? "six" : "S", lost: j >= c.hp.stability, idx: j })),
      Array.from({ length: CONFIG.coreMarks }, (_, j) => ({ type: j === sixC ? "six" : "C", lost: j >= c.hp.core, idx: j })),
    ];
    const needed = top + FIRST_ROW + rows.length * ROW_PITCH + 2;
    const bottom = Math.max(DEPTH, DEPTH + (needed - DEPTH) * r);
    const parts = frontParts(a, b);
    const wallColor = unit.defeated ? drained(c.color) : c.color;
    let wall = "";
    for (const [pa, pb] of parts) {
      wall += `<path class="wall" d="${wallPath(pa, pb, top, bottom)}" fill="${wallColor}" ${unit.defeated ? `stroke="${drained(c.color, 0.4)}" stroke-width=".8"` : ""} data-unit="${unit.id}"/>`;
      if (pb - pa > 5) wall += `<path d="${wallPath(pa + 2, pb - 2, top + 5, bottom - 5)}" fill="rgba(4,10,8,.62)" data-unit="${unit.id}"/>`;
      // Lighting (Jason 2026-11-28, kept): light from above, shadow below,
      // and the wall darkening as it curves away at the sides.
      wall += `<path d="${wallPath(pa, pb, top, bottom)}" fill="url(#rlWallV)" pointer-events="none"/><path d="${wallPath(pa, pb, top, bottom)}" fill="url(#rlWallH)" pointer-events="none"/>`;
      // A thin highlight where the light catches the top edge.
      const [hx1, hy1] = P(pa, RX, RY, top);
      const [hx2, hy2] = P(pb, RX, RY, top);
      wall += `<path d="M${f(hx1)} ${f(hy1)}A${RX} ${RY} 0 0 1 ${f(hx2)} ${f(hy2)}" fill="none" stroke="url(#rlEdge)" stroke-width=".9" pointer-events="none"/>`;
    }
    // Rim and top face (lifted with the slice).
    let face = `<path d="${sectorPath(a, b, RX, RY, top)}" fill="${rim.fill}" stroke="${rim.stroke}" stroke-width="1.2" data-unit="${unit.id}"/>`;
    // Anticipation (Ability): the slice fills early, during Recovery (II: Execution).
    const progress = unit.phase === "decision" ? Math.min(1, unit.atb / CONFIG.atbThreshold) : Math.min(1, (unit.preFill || 0) / CONFIG.atbThreshold);
    face += `<path d="${sectorPath(a, b, IRX, IRY, top)}" fill="${unit.defeated ? drained(c.colorDark, 0.45) : c.colorDark}" data-unit="${unit.id}"/>`;
    if (progress > 0 && !unit.defeated) {
      face += `<path d="${sectorPath(a, b, IRX, IRY, top)}" fill="${c.color}" fill-opacity=".85" transform="translate(${CX} ${f(CY + top)}) scale(${progress.toFixed(4)}) translate(${-CX} ${f(-(CY + top))})" data-unit="${unit.id}"/>`;
    }
    // Lighting on the top face: a soft highlight from the upper left.
    face += `<path d="${sectorPath(a, b, RX, RY, top)}" fill="url(#rlFace)" pointer-events="none"/>`;
    // Choosing now: the inner colours breathe (brighter, then back), with a
    // soft glow at the inner edge in their own colour.
    if (active === unit.id && !unit.defeated) {
      const p = activePulse(now);
      face += `<path d="${sectorPath(a, b, IRX, IRY, top)}" fill="#fff" fill-opacity="${(p * 0.28).toFixed(3)}" stroke="${c.color}" stroke-opacity="${(0.4 + p * 0.6).toFixed(3)}" stroke-width="${(1 + p * 1.8).toFixed(2)}" pointer-events="none"/>`;
    }
    // About to act: only the inner colours of the slice flash, faster and
    // faster (Jason: "Just have the inner colors flash, not the whole thing").
    if (urgent[unit.id] != null && !unit.defeated) {
      const glow = urgentFlash(urgent[unit.id]);
      face += `<path d="${sectorPath(a, b, IRX, IRY, top)}" fill="#fff" fill-opacity="${(glow * 0.5).toFixed(3)}" pointer-events="none"/>`;
    }
    if (unit.ready && !unit.defeated) face += `<path d="${sectorPath(a, b, IRX, IRY, top)}" fill="none" stroke="#fff" stroke-width="1.6"/>`;
    if (units.length > 1) {
      for (const edge of [a, b]) {
        const [sx, sy] = P(edge, RX, RY, top);
        face += `<line x1="${CX}" y1="${f(CY + top)}" x2="${f(sx)}" y2="${f(sy)}" stroke="#0b100e" stroke-width="1.2"/>`;
      }
    }

    // HP icons on the front wall.
    let icons = "";
    let popFx = "";
    const main = [...parts].sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
    // A defeated slice still shows its (empty) HP rows when raised.
    if (main && (!unit.defeated || r > 0.5)) {
      const center = (a + b) / 2;
      const centerFront = ((center % 360) + 360) % 360;
      const pitch = Math.min(11.5, ((b - a) * 0.88) / 10);
      const scale = Math.max(0.5, pitch / 11.5) * 1.55;
      const angleFor = (j) => centerFront + 4.5 * pitch - j * pitch;
      if (r > 0.5) {
        // Raised: every mark, one type per row, lost marks shown as holes.
        // Centre the block of rows in the wall's visible height.
        const firstRowY = (top + bottom) / 2 - ((rows.length - 1) * ROW_PITCH) / 2;
        rows.forEach((marks, row) => {
          const y0 = firstRowY + row * ROW_PITCH;
          marks.forEach((m, j) => {
            const t = angleFor(j);
            const [, y] = P(t, RX, RY, y0);
            icons += paintedIcon(t, y, scale * 0.9, shadowed(m.type, m.lost));
          });
          for (const pop of pops) {
            if (pop.unitId !== unit.id) continue;
            // Armor pops carry their place in the armor rows; HP pops their mark.
            const j = marks.findIndex((m) => (isArmor(pop.type) ? isArmor(m.type) && m.idx === pop.index : m.type === pop.type && Boolean(m.extra) === Boolean(pop.extra) && m.idx === pop.index));
            if (j < 0) continue;
            const t = angleFor(j);
            const [, y] = P(t, RX, RY, y0);
            popFx += paintedIcon(t, y, scale * 0.9, shatter(pop.look || pop.type, pop.t, pop.index * 37));
          }
        });
        if (extraMore) {
          const [x, y] = P(centerFront, RX, RY, bottom + 11);
          icons += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" font-size="9" font-weight="700" fill="#bae6fd" stroke="#04080a" stroke-width="2.5" paint-order="stroke">+${extraMore} ○</text>`;
        }
      } else {
        // Resting: the next marks to be hit, in damage order (armor first),
        // centred on the part of this slice's wall that faces the viewer
        // (a slice off to the side only shows a strip, so it gets fewer marks).
        const intactArmor = armor.filter((p) => !p.broken);
        const marks = [...intactArmor.map((p) => (isExtra(p) ? "S" : p.shape)), ...Array(Math.max(0, c.hp.stability - (sixS >= 0 ? 1 : 0))).fill("S"), ...Array(Math.max(0, c.hp.core - (sixC >= 0 ? 1 : 0))).fill("C")];
        const threshold = intactArmor.length ? intactArmor[0].threshold : hpThreshold(c) ?? 1;
        // Every slice lays its 10 marks out from its own centre, the same way.
        // A slice turned to the side just shows whichever of them are on the
        // strip of wall facing the viewer, squeezed as the wall turns away
        // (Jason: "It should look like it's rotated out of view").
        const rScale = scale;
        // Angles wrapped into 0-360 (a slice whose centre is past 180 lays its
        // row out beyond 360; unwrapped, those marks never showed).
        const restAngle = (j) => ((angleFor(j) % 360) + 360) % 360;
        const onShow = (t) => t >= main[0] && t <= main[1] && Math.sin(rad(t)) >= 0.06;
        const count = 10;
        marks.slice(0, count).forEach((type, j) => {
          if (!onShow(restAngle(j))) return;
          const t = restAngle(j);
          const [x, y] = P(t, RX, RY, top + DEPTH / 2);
          const painted = paintedIcon(t, y, rScale, shadowed(type, false) + (j === 0 ? `<rect x="-6" y="-6" width="12" height="12" rx="3" fill="none" stroke="#fff" stroke-width=".7"/>` : ""), 0.06);
          if (!painted) return;
          icons += painted;
          if (j === 0 && Math.sin(rad(t)) > 0.5) {
            const chipX = Math.min(170, Math.max(30, x));
            const chipY = CY + DEPTH + RY * Math.sin(rad(t)) + 4;
            icons += `<line x1="${f(x)}" y1="${f(y + 6)}" x2="${f(chipX)}" y2="${f(chipY)}" stroke="#fff" stroke-opacity=".6" stroke-dasharray="2 2"/>`;
            icons += `<g transform="translate(${f(chipX - 24)} ${f(chipY)})"><rect width="48" height="16" rx="8" fill="rgba(4,10,8,.88)" stroke="rgba(255,255,255,.55)"/><g transform="translate(11 8) scale(1.1)">${iconShape(type, ICON_COLORS[type])}</g><text x="30" y="11.6" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">T${threshold}</text></g>`;
          }
        });
        const hidden = marks.slice(count);
        const tEnd = restAngle(count - 1);
        if (hidden.length && tEnd > 5 && tEnd < 175) {
          const sh = hidden.filter((x) => x === "shell").length;
          const sd = hidden.filter((x) => x === "shield").length;
          const s = hidden.filter((x) => x === "S").length;
          const cc = hidden.filter((x) => x === "C").length;
          const [x, y] = P(tEnd, RX, RY, DEPTH + 10);
          icons += `<text x="${f(Math.min(184, x))}" y="${f(y)}" text-anchor="middle" font-size="8.5" fill="#cfe9d8">${sd ? `△${sd} ` : ""}${sh ? `□${sh} ` : ""}${s ? `○${s} ` : ""}${cc ? `✕${cc}` : ""}</text>`;
        }
      }
    }
    return { wall, face, icons: icons + popFx };
  };

  // Resting slices first, the raised slice last so it sits on top.
  // A slightly lifted slice (choosing now) is drawn over its neighbours too.
  const up = (L) => L.r >= 0.001 || L.lift >= 0.001;
  const ordered = [...layers].sort((x, y) => (x.r + x.lift * 0.001) - (y.r + y.lift * 0.001));
  const resting = ordered.filter((L) => !up(L)).map(drawSlice);
  const raised = ordered.filter(up).map(drawSlice);
  // Soft lighting layers (transparent, so every slice keeps its colour).
  const defs = `<defs>
    <linearGradient id="rlWallV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
    <linearGradient id="rlWallH" gradientUnits="userSpaceOnUse" x1="${CX - RX}" y1="0" x2="${CX + RX}" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".22" stop-color="#000" stop-opacity=".12"/><stop offset=".42" stop-color="#fff" stop-opacity=".06"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
    <linearGradient id="rlEdge" gradientUnits="userSpaceOnUse" x1="${CX - RX}" y1="0" x2="${CX + RX}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff" stop-opacity=".55"/><stop offset=".7" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="rlFace" gradientUnits="userSpaceOnUse" cx="${CX - 28}" cy="${CY - 22}" r="${RX * 1.15}" gradientTransform="translate(${CX - 28} ${CY - 22}) scale(1 ${K.toFixed(3)}) translate(${-(CX - 28)} ${-(CY - 22)})"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>
  </defs>`;
  return `${defs}
    <ellipse cx="${CX}" cy="${CY + DEPTH + 8}" rx="92" ry="24" fill="rgba(0,0,0,.55)"/>
    ${resting.map((s) => s.wall).join("")}
    ${resting.map((s) => s.face).join("")}
    <ellipse cx="${CX}" cy="${CY}" rx="16" ry="7.5" fill="#0b100e" stroke="#2fbf6f" stroke-width="2"/>
    ${resting.map((s) => s.icons).join("")}
    ${raised.map((s) => s.wall + s.face + s.icons).join("")}`;
}

// Rotation that brings slice `index` of `count` to the front centre. (`count` can be a list of slice sizes instead.)
export function rotationFor(index, count) {
  if (Array.isArray(count)) {
    const span = 360 / (count.reduce((a, b) => a + b, 0) || 1);
    return 180 - (count.slice(0, index).reduce((a, b) => a + b, 0) + (count[index] ?? 1) / 2) * span;
  }
  const span = 360 / Math.max(1, count);
  return 180 - index * span - span / 2;
}
