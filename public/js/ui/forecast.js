// The INT 18 and INT 20 Insights as a window shows them (Jason, 2026-12-24; numbers: engine/forecast.js).
//   oddsHTML    a small pie chart: hit, miss, and how much of each is a critical
//   timingHTML  "Hits during Recovery", with the target's stopwatch and a pin where the hit lands
import { pinnedWatchSVG } from "./stopwatch.js";

const COLORS = { crit: "#39e58f", hit: "#1f8f5a", miss: "#7a5a8c", critFail: "#ff3fa4" };
const PHASES = { decision: ["Decision", "#4ade80"], preparation: ["Preparation", "#f2c94c"], execution: ["Execution", "#ff3fa4"], recovery: ["Recovery", "#8b5cf6"] };

// Rough on purpose: whole numbers, and never a flat 0% or 100% for something that could still happen.
export function roughPercent(chance) {
  const n = chance * 100;
  if (n < 1e-7) return "0%";
  if (n > 100 - 1e-7) return "100%";
  return n < 1 ? "<1%" : n > 99 ? ">99%" : `${Math.round(n)}%`;
}

function pieSVG(parts) {
  const at = (deg) => `${(50 + 48 * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(50 - 48 * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
  let from = 0, out = "";
  for (const [color, share] of parts) {
    const size = Math.max(0, share) * 360, to = from + size;
    if (size >= 359.9) out += `<circle cx="50" cy="50" r="48" fill="${color}"/>`;
    else if (size > 0.05) out += `<path d="M50 50L${at(from)}A48 48 0 ${size > 180 ? 1 : 0} 1 ${at(to)}Z" fill="${color}" stroke="#0a141b" stroke-width="1.5" stroke-linejoin="round"/>`;
    from = to;
  }
  return `<svg class="fc-pie" viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
}

// odds: { hit, crit, miss, critFail }, the criticals being part of the hits and the misses.
export function oddsHTML(odds, { good = "Hit", bad = "Miss", foot = "" } = {}) {
  const row = (key, label, minor) => `<div class="${minor ? "minor" : ""}"><i style="background:${COLORS[key]}"></i>${label}<b>${roughPercent(odds[key])}</b></div>`;
  return `<div class="fc-box fc-odds">${pieSVG([[COLORS.crit, odds.crit], [COLORS.hit, odds.hit - odds.crit], [COLORS.miss, odds.miss - odds.critFail], [COLORS.critFail, odds.critFail]])}
    <div class="fc-nums">${row("hit", good)}${row("crit", "Crit success", true)}${row("miss", bad)}${row("critFail", "Crit failure", true)}${foot ? `<p>${foot}</p>` : ""}</div></div>`;
}

// when: engine/forecast.js phaseWhen()
export function timingHTML(when) {
  const [name, color] = PHASES[when.phase];
  return `<div class="fc-box fc-timing" style="--phase:${color}">${pinnedWatchSVG(when)}
    <div>Hits during <b>${name}</b><p>${when.from == null ? "" : `<span><i class="now"></i>now</span>`}<span><i class="hit"></i>your hit</span></p></div></div>`;
}
