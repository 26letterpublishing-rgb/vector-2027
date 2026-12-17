// The Network Profile card: the character's Network ID (silhouette,
// thumbprint, ID details), the Vector Score, and the hidden influence
// ratings bleeding through as the score falls (see engine/network.js).
// Used by the creation wizard (ID step preview) and the sheet's Network tab.
import {
  NETWORK_STATS, ELIMINATION, ID_FIELDS, ANOMALY_ABOVE, DEFAULT_VECTOR_SCORE, revealStage, scoreLook, decodeFraction,
  encodeMeaning, meaningOf, junk, hashSeed, rng, inkColor, gibberishLines, CREDIT_START, creditBand, textClarity, scrambleText, TRUE_VALUES_AT, silhouetteFor } from "../engine/network.js";
import { escapeHtml } from "./history.js";

// ---------------------------------------------------------- thumbprint ---
// One ridge field drives both looks: smooth contour lines normally, and an
// 8-bit block version once the profile degrades.
function ridgeField(seed) {
  const random = rng(seed || 1);
  const p = [random() * 6.28, random() * 6.28, random() * 6.28];
  const a = [0.07 + random() * 0.06, 0.03 + random() * 0.04, 0.02 + random() * 0.03];
  const cx = 30 + (random() - 0.5) * 6, cy = 34 + (random() - 0.5) * 8;
  const warp = (t) => 1 + a[0] * Math.sin(2 * t + p[0]) + a[1] * Math.sin(3 * t + p[1]) + a[2] * Math.sin(5 * t + p[2]);
  return { random, cx, cy, warp, rings: 11 };
}
const OVAL = { cx: 30, cy: 36, rx: 22, ry: 29 };
const inOval = (x, y) => ((x - OVAL.cx) / OVAL.rx) ** 2 + ((y - OVAL.cy) / OVAL.ry) ** 2 <= 1;

export function thumbprintSVG(seed, { pixel = false, color = "#4ade80" } = {}) {
  const f = ridgeField(seed);
  let body = "";
  if (pixel) {
    const cell = 4;
    for (let y = 0; y < 72; y += cell) {
      for (let x = 0; x < 60; x += cell) {
        const px = x + cell / 2, py = y + cell / 2;
        if (!inOval(px, py)) continue;
        const dx = (px - f.cx) / 0.8, dy = py - f.cy;
        const rho = Math.hypot(dx, dy) / f.warp(Math.atan2(dy, dx));
        if ((rho / 2.6) % 1 < 0.5) body += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}"/>`;
      }
    }
    return `<svg class="thumbprint pixel" viewBox="0 0 60 72" shape-rendering="crispEdges" aria-hidden="true"><g fill="${color}">${body}</g></svg>`;
  }
  for (let k = 1; k <= f.rings * 1.6; k += 1) {
    const r = k * 2.6;
    const gap = f.random() * 6.28, gapLen = 0.25 + f.random() * 0.5;
    let d = "", pen = false;
    for (let i = 0; i <= 72; i += 1) {
      const t = (i / 72) * 6.283;
      const inGap = Math.abs(((t - gap + 9.42) % 6.283) - 3.14) < gapLen / 2;
      const rr = r * f.warp(t);
      const x = f.cx + Math.cos(t) * rr * 0.8, y = f.cy + Math.sin(t) * rr;
      if (inGap || !inOval(x, y)) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      pen = true;
    }
    if (d) body += `<path d="${d}"/>`;
  }
  return `<svg class="thumbprint" viewBox="0 0 60 72" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="1.1" stroke-linecap="round">${body}</g></svg>`;
}

// ---------------------------------------------------------- silhouette ---
// Placeholder head-and-shoulders silhouettes until the AI-generated art
// (3 per race, 6 more for Humans) exists.
// Each silhouette is one or more shapes (drawn on top of each other).
const HEAD = "M50 14c-11 0-18 8-18 19 0 7 3 13 7 17l-1 7c-15 4-26 12-28 33h80c-2-21-13-29-28-33l-1-7c4-4 7-10 7-17 0-11-7-19-18-19z";
const SILHOUETTE_PATHS = [
  // short hair
  [HEAD],
  // long hair
  ["M50 12c-13 0-21 9-21 22 0 6 1 12 0 19-1 5-5 9-8 12 6 1 12 0 17-3l-1 1c-14 5-23 13-25 31h76c-2-18-11-26-25-31l-1-1c5 3 11 4 17 3-3-3-7-7-8-12-1-7 0-13 0-19 0-13-8-22-21-22z"],
  // hood
  ["M50 9c-17 0-27 13-27 29 0 9 3 16 6 20-10 6-17 14-18 32h78c-1-18-8-26-18-32 3-4 6-11 6-20 0-16-10-29-27-29zm0 14c8 0 13 6 13 14 0 9-5 16-13 16s-13-7-13-16c0-8 5-14 13-14z"],
  // mohawk
  [HEAD, "M43 19 46 4 49 15 51 1 54 15 57 5 58 20z"],
  // cap with a visor
  [HEAD, "M31 30c0-12 8-20 19-20s19 8 19 20z", "M28 29h44c3 0 3 5 0 5H28c-3 0-3-5 0-5z"],
  // hair bun
  [HEAD, "M42 9a8 8 0 1 0 16 0 8 8 0 1 0-16 0z", "M35 22c3-6 9-9 15-9s12 3 15 9c-5-2-10-3-15-3s-10 1-15 3z"],
  // curly hair (Jason, 2026-12-04: replaces the alien head; the Greys have their own set below)
  [HEAD, "M29 26a7 7 0 1 0 14 0 7 7 0 1 0-14 0z", "M36 18a7 7 0 1 0 14 0 7 7 0 1 0-14 0z", "M45 15a7 7 0 1 0 14 0 7 7 0 1 0-14 0z",
    "M54 18a7 7 0 1 0 14 0 7 7 0 1 0-14 0z", "M58 27a7 7 0 1 0 14 0 7 7 0 1 0-14 0z", "M27 35a5 5 0 1 0 10 0 5 5 0 1 0-10 0z", "M63 35a5 5 0 1 0 10 0 5 5 0 1 0-10 0z"],
  // buzz cut (a flat top)
  [HEAD, "M33 31V20c0-3 2-5 5-5h24c3 0 5 2 5 5v11z"],
  // glasses (lenses cut out, the arms showing past the head)
  [`${HEAD}M38 33a5 5 0 1 0 10 0 5 5 0 1 0-10 0zM52 33a5 5 0 1 0 10 0 5 5 0 1 0-10 0z`, "M28 31.5h6v2.5h-6zM66 31.5h6v2.5h-6z"],
  // ponytail
  [HEAD, "M64 21c9 2 13 11 11 23-1 6-4 10-8 12 2-6 2-12 0-17-1-6-2-11-3-18z", "M62 19h6v5h-6z"],
  // ---- the Greys (10-14): big heads, narrow shoulders, eyes cut out ----
  // almond eyes
  ["M50 4c-17 0-27 11-27 25 0 12 12 24 22 29l-1 8c-12 3-22 10-24 24h60c-2-14-12-21-24-24l-1-8c10-5 22-17 22-29 0-14-10-25-27-25zM35 30c5-3 11-1 13 5-5 2-11 0-13-5zm30 0c-5-3-11-1-13 5 5 2 11 0 13-5z"],
  // tall dome, slanted eyes
  ["M50 1c-14 0-22 13-22 29 0 12 10 23 18 28l-1 8c-11 3-20 10-22 24h54c-2-14-11-21-22-24l-1-8c8-5 18-16 18-28 0-16-8-29-22-29zM37 33c4-5 10-4 12 2-5 3-10 2-12-2zm26 0c-4-5-10-4-12 2 5 3 10 2 12-2z"],
  // wide head, wraparound eyes
  ["M50 6c-21 0-31 10-31 22 0 11 14 23 26 30l-1 8c-12 3-22 10-24 24h60c-2-14-12-21-24-24l-1-8c12-7 26-19 26-30 0-12-10-22-31-22zM27 27c7-2 15 0 20 7-8 2-16 0-20-7zm46 0c-7-2-15 0-20 7 8 2 16 0 20-7z"],
  // hooded: only the eyes show in the dark of the hood
  ["M50 2c-20 0-30 14-30 31 0 10 4 18 8 23-10 6-16 15-17 34h78c-1-19-7-28-17-34 4-5 8-13 8-23 0-17-10-31-30-31zM50 13c11 0 18 8 18 19 0 11-8 21-18 21s-18-10-18-21c0-11 7-19 18-19z",
    "M37 28c5-1 10 2 11 7-6 1-10-2-11-7z", "M63 28c-5-1-10 2-11 7 6 1 10-2 11-7z"],
  // round eyes, a suit collar
  ["M50 4c-17 0-27 11-27 25 0 12 12 24 22 29l-1 8c-12 3-22 10-24 24h60c-2-14-12-21-24-24l-1-8c10-5 22-17 22-29 0-14-10-25-27-25zM37 31a6 6 0 1 0 12 0 6 6 0 1 0-12 0zm14 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0zM44 70l6 9 6-9z"],
  // ---- more human ones (15-16, Jason 2026-12-04: fill the picker's bottom row) ----
  // headphones: the band over the head, a cup over each ear
  [HEAD, "M28 34c0-16 10-25 22-25s22 9 22 25h-4c0-13-8-21-18-21s-18 8-18 21z", "M24 28h9c1 0 2 1 2 2v11c0 1-1 2-2 2h-9c-1 0-2-1-2-2V30c0-1 1-2 2-2z", "M67 28h9c1 0 2 1 2 2v11c0 1-1 2-2 2h-9c-1 0-2-1-2-2V30c0-1 1-2 2-2z"],
  // beanie with a pom-pom
  [HEAD, "M31 29c0-12 8-19 19-19s19 7 19 19z", "M29 26h42c2 0 3 1 3 3v3c0 2-1 3-3 3H29c-2 0-3-1-3-3v-3c0-2 1-3 3-3z", "M44 7a6 6 0 1 0 12 0 6 6 0 1 0-12 0z"],
];
// Draco Prime (Jason, 2026-12-04): the human silhouettes with reptile eyes: almond holes, each with a slit pupil
let maskNo = 0;
const DRACO_EYES = "M37 33c3-4 9-4 11 0-2 4-8 4-11 0zM52 33c2-4 8-4 11 0-3 4-9 4-11 0z";
// Ghost Eyes (Jason, 2026-12-06): pale blue glowing eyes, grey irises, in dark sockets. Where they sit on each
// silhouette (the hood, the Greys, the cap and the beanie have their own).
const GHOST_EYES_AT = { 2: [[45, 35], [55, 35]], 4: [[43, 39], [57, 39]], 16: [[43, 38.5], [57, 38.5]], 10: [[41.5, 32.5], [58.5, 32.5]],
  11: [[43, 34], [57, 34]], 12: [[37, 30], [63, 30]], 13: [[43, 31.5], [57, 31.5]], 14: [[43, 31], [57, 31]] };
let glowNo = 0;
function withGhostEyes(svg, index) {
  const id = `ge-glow-${++glowNo}`;
  const at = GHOST_EYES_AT[index] || [[43, 33], [57, 33]];
  const eye = ([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.2" fill="#0b100e"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="6" ry="4" fill="#38bdf8" opacity=".9" filter="url(#${id})"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="2.5" fill="#bae6fd"/><circle cx="${x}" cy="${y}" r="1.5" fill="#64748b"/>`;
  const glow = `<defs><filter id="${id}" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2"/></filter></defs>`;
  return svg.replace(/<\/svg>$/, `${glow}${at.map(eye).join("")}</svg>`);
}
// The ID picture (Jason, 2026-12-08): Codex's portrait for the key (engine/network.js PORTRAITS), its Ghost Eyes
// version for a character with Ghost Eyes. The drawn silhouettes below stay only for an older numbered ID.
export function portraitHTML(key, { ghostEyes = false, cls = "portrait" } = {}) {
  if (typeof key !== "string") return silhouetteSVG(key, { ghostEyes });
  return `<img class="${cls}" src="assets/portraits/${key}${ghostEyes ? "-ghost" : ""}.png" alt="" draggable="false">`;
}
export function silhouetteSVG(index = 0, opts = {}) {
  const svg = plainSilhouetteSVG(index, opts);
  return opts.ghostEyes ? withGhostEyes(svg, index % SILHOUETTE_PATHS.length) : svg;
}
function plainSilhouetteSVG(index = 0, { color = "#4ade80", race = "" } = {}) {
  const shapes = SILHOUETTE_PATHS[index % SILHOUETTE_PATHS.length];
  const paths = shapes.map((d) => `<path d="${d}" fill="${color}" fill-rule="evenodd"/>`).join("");
  if (race !== "Draco Prime" || (index >= 10 && index <= 14)) return `<svg class="silhouette" viewBox="0 0 100 90" aria-hidden="true">${paths}</svg>`;
  const id = `draco-eyes-${++maskNo}`;
  return `<svg class="silhouette" viewBox="0 0 100 90" aria-hidden="true"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="90">`
    + `<rect width="100" height="90" fill="#fff"/><path d="${DRACO_EYES}" fill="#000"/><rect x="41.9" y="30.2" width="1.4" height="5.6" rx=".7" fill="#fff"/><rect x="56.9" y="30.2" width="1.4" height="5.6" rx=".7" fill="#fff"/></mask></defs>`
    + `<g mask="url(#${id})">${paths}</g>`
    // The hood (2) leaves the face open: there the eyes glow in the dark instead, slits cut out
    + (index === 2 ? `<path d="${DRACO_EYES}M41.9 30.2h1.4v5.6h-1.4zM56.9 30.2h1.4v5.6h-1.4z" fill="${color}" fill-rule="evenodd"/>` : "") + `</svg>`;
}

// Credit Score (flavor): the number, its band, and a small green ▲ / red ▼
// for its latest change (Jason, 2026-11-28).
export function creditHTML(net) {
  const score = net.creditScore ?? CREDIT_START;
  const d = net.creditChange || 0;
  const band = creditBand(score);
  const arrow = d > 0 ? `<span class="credit-delta up" title="Up ${d} last session">▲${d}</span>`
    : d < 0 ? `<span class="credit-delta down" title="Down ${-d} last session">▼${-d}</span>` : "";
  return `<div class="np-credit" style="--cs:${band.color}">Credit Score: <b data-glitch>${score}</b>${arrow}<small>${band.label}</small></div>`;
}

// ------------------------------------------------------------- the card ---
// The ID number on a character's Network profile (also in the end credits).
export const networkIdNo = (c) => String(hashSeed(`${c.id}:${c.name}`) % 1e8).padStart(8, "0");
export function networkProfileHTML(c) {
  const net = c.network || { vectorScore: DEFAULT_VECTOR_SCORE };
  const score = net.vectorScore;
  const look = scoreLook(score);
  const stage = revealStage(score);
  const p = c.profile || {};
  const seed = p.thumbSeed || hashSeed(c.id || c.name);
  const degraded = look.degrade > 0;
  const ink = inkColor(look.degrade);
  const idNo = networkIdNo(c);
  const field = (label, value) => `<div class="np-field"><span>${label}</span><b data-glitch>${escapeHtml(value || "—")}</b></div>`;
  const fields = [field("Race", c.race || "Unknown"), ...ID_FIELDS.map((f) => field(f.label, p[f.key]))].join("");

  // Influence ratings, as far as they have bled through.
  let influence = "";
  if (stage === "gibberish") {
    influence = NETWORK_STATS.slice(0, gibberishLines(score)).map(() => `<div class="np-stat junk-row"><span class="np-junk" data-junk="${8 + Math.floor(Math.random() * 10)}">${junk(14)}</span><span class="np-junk long" data-junk="${24 + Math.floor(Math.random() * 16)}">${junk(30)}</span></div>`).join("");
  } else if (stage === "sliders" || stage === "plain") {
    const list = [...NETWORK_STATS];
    if (net.elimination > 0) list.push(ELIMINATION);
    const decoded = decodeFraction(score);
    // Jason, 2026-11-30: the text is unreadable at 75% and reads by 90%; the
    // meters jump around at random until 82%, then show the true ratings.
    const clarity = textClarity(score);
    const fake = score < TRUE_VALUES_AT;
    influence = list.map((s) => {
      const value = s.key === "elimination" ? net.elimination : net.ratings?.[s.key] ?? 0;
      const shown = fake ? Math.floor(Math.random() * 11) : value;
      const meaning = fake ? meaningOf(s.key, shown) : meaningOf(s.key, value);
      const text = scrambleText(encodeMeaning(meaning, hashSeed(`${s.key}:${value}:${seed}`), decoded), clarity, hashSeed(`${s.key}:m:${score}`));
      const label = scrambleText(s.label, clarity, hashSeed(`${s.key}:l:${score}`));
      return `<div class="np-stat ${s.key === "elimination" ? "elim" : ""}">
        <div class="np-stat-head"><b data-glitch="inf">${escapeHtml(label)}</b><span class="np-val" data-glitch="inf" ${fake ? "data-fake-val" : ""}>${shown}</span></div>
        <div class="np-slider" style="--v:${shown / 10}" ${fake ? "data-fake-meter" : ""}><i></i>${Array.from({ length: 11 }, () => "<u></u>").join("")}</div>
        <div class="np-meaning ${clarity >= 1 && decoded >= 1 ? "plain" : ""}" data-glitch="inf">${escapeHtml(text)}</div></div>`;
    }).join("");
  }
  // The score counts up (Jason, 2026-12-01): it's how often the Network gets you wrong.
  const scoreCaption = score <= ANOMALY_ABOVE
    ? `The Network fails to predict your outcomes ${score}% of the time. Most civilians sit at 5–15%. Above 60% you are an anomaly, a <b>Vector</b>.`
    : `<b>Anomaly.</b> The Network can no longer reliably predict you. Businesses say "Abnormal"; the street says <b>Vector</b>.`;

  // The thumbprint fades into its 8-bit version as the profile degrades.
  const thumb = degraded
    ? `<span class="np-thumb-stack">${thumbprintSVG(seed, { color: ink }).replace("<svg", `<svg style="opacity:${(1 - look.degrade).toFixed(2)}"`)}${thumbprintSVG(seed, { pixel: true, color: ink }).replace("<svg", `<svg style="opacity:${look.degrade.toFixed(2)}"`)}</span>`
    : thumbprintSVG(seed, { color: ink });
  return `<div class="np-card ${degraded ? "degraded" : ""} ${look.degrade > 0.6 ? "heavy" : ""}" style="--np-ink:${ink};--np-degrade:${look.degrade}" data-np-score="${score}">
    <div class="np-top"><span class="kicker">network profile</span><span class="np-id">ID ${idNo}</span></div>
    <div class="np-id-row">
      <div class="np-pics"><div class="np-sil">${portraitHTML(silhouetteFor(c.race, p.silhouette), { ghostEyes: Boolean(c.cybernetics?.["ghost-eye"]) })}</div><div class="np-thumb">${thumb}</div></div>
      <div class="np-fields"><div class="np-name" data-glitch data-name>${escapeHtml(c.name || "Unnamed")}</div>${fields}</div>
    </div>
    <div class="np-score ${look.pulse ? "pulsing" : ""} ${look.flashing ? "flashing" : ""}" style="--vs:${look.color};--pulse:${look.pulse || 1}s">Vector Score: <b data-glitch data-num>${score}%</b></div>
    <p class="np-caption">${scoreCaption}</p>
    ${creditHTML(net)}
    ${influence ? `<div class="np-influence"><div class="kicker">${stage === "gibberish" ? "unreadable data" : "network influence"}</div>${influence}</div>` : ""}
  </div>`;
}

// ---------------------------------------------------------- the motion ---
// Gibberish keeps changing; below 10% letters flip, shift and swap; below 0%
// the name scrambles too. Stops by itself when the card leaves the page.
export function startProfileFx(rootEl) {
  const card = rootEl.querySelector(".np-card");
  if (!card) return () => {};
  const score = Number(card.dataset.npScore);
  const look = scoreLook(score);
  const calm = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const junkEls = [...card.querySelectorAll("[data-junk]")];
  const glitchEls = [...card.querySelectorAll("[data-glitch]")];
  const originals = new Map(glitchEls.map((el) => [el, el.textContent]));
  let tick = 0;
  const timer = setInterval(() => {
    if (!card.isConnected) { clearInterval(timer); return; }
    tick += 1;
    if (!calm || tick % 8 === 0) for (const el of junkEls) el.textContent = junk(Number(el.dataset.junk));
    // Meters that haven't settled yet (above 18%) jump to random levels.
    if (tick % (calm ? 12 : 5) === 0) {
      for (const el of card.querySelectorAll("[data-fake-meter]")) {
        const v = Math.floor(Math.random() * 11);
        el.style.setProperty("--v", v / 10);
        const num = el.previousElementSibling?.querySelector("[data-fake-val]");
        if (num) { num.textContent = v; originals.set(num, String(v)); }
      }
    }
    if (calm || (!look.glitch && !look.infGlitch)) return;
    // Put back anything glitched last time.
    for (const el of glitchEls) {
      if (el.dataset.g) { el.textContent = originals.get(el); el.style.transform = ""; delete el.dataset.g; }
    }
    for (const el of glitchEls) {
      // Leaked influence data has its own level (calms to nothing at 6%);
      // the rest of the profile glitches more and more as the score falls.
      const level = el.dataset.glitch === "inf" ? look.infGlitch : look.glitch;
      const chance = el.hasAttribute("data-name") ? level * level * 0.4 : level * 0.3;
      if (Math.random() > chance) continue;
      const text = originals.get(el);
      const roll = Math.random();
      el.dataset.g = "1";
      if (roll < 0.35) {
        // strange characters replace letters
        el.textContent = [...text].map((ch) => (ch !== " " && Math.random() < 0.25 ? junk(1) : ch)).join("");
      } else if (roll < 0.55 && el.hasAttribute("data-num")) {
        el.textContent = `${Math.floor(Math.random() * 200) - 99}%`;
      } else if (roll < 0.75) {
        el.style.transform = `translateX(${(Math.random() - 0.5) * 10}px)`;
      } else {
        // a letter (or the whole word) flips
        el.style.transform = Math.random() < 0.5 ? "scaleX(-1)" : "scaleY(-1)";
      }
    }
  }, calm ? 400 : 110);
  return () => clearInterval(timer);
}
