// Action stopwatch (Visual Design handoff section 3), drawn as inline SVG.
// Band runs clockwise from 12 o'clock: Preparation (yellow), Execution
// (magenta), Recovery (purple), sized by real phase durations. The outer edge
// grows from r 40.5 to 46.5 across Preparation + Execution; Recovery stays at
// 40.5, so the step marks the moment the action resolves. Colours wipe away
// clockwise as time passes.

import { escapeHtml } from "./history.js";
const COLORS = { preparation: "#f2c94c", execution: "#ff3fa4", recovery: "#8b5cf6" };
const CX = 50;
const CY = 50;
const INNER = 29;
const R0 = 40.5;
const R1 = 46.5;
const MIN_SEG_DEG = 4; // keep tiny phases visible

function pt(deg, r) {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
}

function segments(timing) {
  const raw = ["preparation", "execution", "recovery"].map((phase) => ({ phase, seconds: Math.max(0, timing[phase] || 0) }));
  const total = raw.reduce((s, x) => s + x.seconds, 0) || 1;
  // Proportional angles with a minimum for non-zero phases.
  let degs = raw.map((x) => (x.seconds > 0 ? Math.max(MIN_SEG_DEG, (x.seconds / total) * 360) : 0));
  const sum = degs.reduce((s, x) => s + x, 0) || 1;
  degs = degs.map((d) => (d * 360) / sum);
  let start = 0;
  return raw.map((x, i) => {
    const seg = { ...x, start, end: start + degs[i] };
    start += degs[i];
    return seg;
  });
}

// Map elapsed seconds to dial degrees using the same (min-adjusted) segments.
function elapsedDegrees(segs, elapsed) {
  let left = elapsed;
  for (const seg of segs) {
    if (seg.seconds <= 0) continue;
    if (left <= seg.seconds) return seg.start + ((seg.end - seg.start) * left) / seg.seconds;
    left -= seg.seconds;
  }
  return 360;
}

function tickInterval(total) {
  for (const step of [60, 300, 30, 10, 5, 1, 0.5, 0.25, 0.1, 0.05, 0.02, 0.01]) if (total / step >= 4 && total / step <= 60) return step; // minute-long dials: minute ticks
  return 0.01;
}

// wipe: false keeps the coloured band whole and only sweeps the second hand
// (used by the character sheet's demo stopwatch).
// clock: show times as m:ss instead of seconds (Ghost Eyes #19, "Abilities take 20 minutes").
const mss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function stopwatchSVG({ timing, elapsed = 0, label = "", total = null, wipe: wipeBand = true, clock = false }) {
  const segs = segments(timing);
  const seconds = total ?? segs.reduce((s, x) => s + x.seconds, 0);
  const stepDeg = segs[1].end; // end of Execution
  const outer = (deg) => (deg <= stepDeg && stepDeg > 0 ? R0 + ((R1 - R0) * deg) / stepDeg : R0);
  const wipe = Math.min(360, Math.max(0, elapsedDegrees(segs, elapsed)));

  let band = "";
  for (const seg of segs) {
    const from = wipeBand ? Math.max(seg.start, wipe) : seg.start;
    if (seg.end - from <= 0.05) continue;
    const pts = [];
    for (let d = from; d < seg.end; d += 3) pts.push(pt(d, seg.phase === "recovery" ? R0 : outer(d)));
    pts.push(pt(seg.end, seg.phase === "recovery" ? R0 : outer(seg.end - 1e-6)));
    const inner = [];
    for (let d = seg.end; d > from; d -= 3) inner.push(pt(d, INNER));
    inner.push(pt(from, INNER));
    const path = [...pts, ...inner].map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("") + "Z";
    band += `<path d="${path}" fill="${COLORS[seg.phase]}"/>`;
  }

  let ticks = "";
  if (seconds > 0) {
    const step = tickInterval(seconds);
    for (let s = step; s < seconds - 1e-9; s += step) {
      const d = elapsedDegrees(segs, s);
      const [x1, y1] = pt(d, INNER);
      const [x2, y2] = pt(d, d <= stepDeg ? outer(d) : R0);
      ticks += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#fff4e0" stroke-width=".8" opacity=".75"/>`;
    }
  }
  if (stepDeg > 0 && stepDeg < 360) {
    const [x1, y1] = pt(stepDeg, INNER);
    const [x2, y2] = pt(stepDeg, R1);
    ticks += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#fff4e0" stroke-width="2"/>`;
  }
  // Wipe hand
  let hand = "";
  if (!wipeBand) {
    // A little second hand from the centre to the bezel.
    const [x2, y2] = pt(wipe, R1 + 1);
    hand = `<line x1="50" y1="50" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#fff4e0" stroke-width="1.6" stroke-linecap="round"/><circle cx="50" cy="50" r="2.6" fill="#fff4e0"/>`;
  } else if (elapsed > 0 && wipe < 360) {
    const [x1, y1] = pt(wipe, INNER - 2);
    const [x2, y2] = pt(wipe, R1 + 1);
    hand = `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#fff" stroke-width="1.4"/>`;
  }
  const remaining = Math.max(0, seconds - elapsed);
  const shown = elapsed > 0 ? remaining : seconds;
  const text = escapeHtml(label); // (a Custom Strike's name is typed by a player)
  const name = label.length > 7 ? `<tspan font-size="9.5">${text}</tspan>` : text;
  if (!wipeBand) {
    // Demo dial: whole band, running time in the middle, hand on top.
    return `
    <text x="50" y="-10" text-anchor="middle" font-size="16" font-weight="700" fill="#f5a742">${clock ? mss(seconds) : `${seconds.toFixed(seconds < 1 ? 3 : 2)}s`}</text>
    <rect x="43" y="-5" width="14" height="6" rx="1.5" fill="#a8825a"/>
    <circle cx="50" cy="50" r="48.5" fill="#1a120a" stroke="#a8825a" stroke-width="3"/>
    ${band}${ticks}
    <circle cx="50" cy="50" r="${INNER}" fill="#1a120a"/>
    <text x="50" y="40" text-anchor="middle" font-size="8.5" font-weight="700" fill="#a8825a">${escapeHtml(label)}</text>
    <text x="50" y="68" text-anchor="middle" font-size="10" font-weight="700" fill="#f5a742">${clock ? mss(Math.min(elapsed, seconds)) : `${Math.min(elapsed, seconds).toFixed(2)}s`}</text>
    ${hand}`;
  }
  return `
    <text x="50" y="-10" text-anchor="middle" font-size="16" font-weight="700" fill="#f5a742">${shown.toFixed(seconds < 1 ? 3 : 2)}s</text>
    <rect x="43" y="-5" width="14" height="6" rx="1.5" fill="#a8825a"/>
    <circle cx="50" cy="50" r="48.5" fill="#1a120a" stroke="#a8825a" stroke-width="3"/>
    ${band}${ticks}${hand}
    <circle cx="50" cy="50" r="${INNER}" fill="#1a120a"/>
    <text x="50" y="54" text-anchor="middle" font-size="12" font-weight="700" fill="#f5a742">${name}</text>`;
}

// Where a hit lands (INT 20 Insight; ui/forecast.js): the dial with a white pin for now and a blue one for the hit, no words on it.
// timing: their action, or null for the Decision dial (a full circle is their next turn; from and at are then 0 to 1).
// from: now, or null when they aren't on this dial yet. at: when it lands.
export function pinnedWatchSVG({ timing, from, at }) {
  const segs = timing && segments(timing);
  const dial = timing ? stopwatchSVG({ timing, elapsed: from || 0 })
    : stopwatchSVG({ timing: { recovery: 1 }, elapsed: from || 0 }).replaceAll(COLORS.recovery, "#4ade80");
  const deg = (v) => (timing ? elapsedDegrees(segs, v) : v * 360);
  const path = (points) => points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("");
  const pin = (d, tip, half, far, fill) => `<path d="${path([pt(d, tip), pt(d - half, far), pt(d + half, far)])}Z" fill="${fill}" stroke="#06121a" stroke-width="1.2" stroke-linejoin="round"/>`;
  const land = deg(at), line = path([pt(land, INNER), pt(land, 43)]);
  return `<svg class="fc-watch" viewBox="-13 -13 126 126" aria-hidden="true">${dial}${from == null ? "" : pin(deg(from), 46, 8, 61, "#fff")}
    <g class="fc-pin"><path d="${line}" stroke="#06121a" stroke-width="7"/><path d="${line}" stroke="#28d7ff" stroke-width="4"/>${pin(land, 43, 10, 62, "#28d7ff")}</g></svg>`;
}

// 26px conic-gradient dial for action buttons.
export function miniDialStyle(timing) {
  const segs = segments(timing);
  const stops = segs.filter((s) => s.end > s.start).map((s) => `${COLORS[s.phase]} ${s.start}deg ${s.end}deg`);
  return `background: conic-gradient(${stops.join(", ") || "#2a3a30 0deg 360deg"});`;
}

export const PHASE_COLORS = COLORS;
