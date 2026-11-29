// Jidōhanbaiki (Ability, Jason 2026-11-29): the vending machine that holds a
// character's Ability lottery.
//   - Preview (tap the Ability on the Abilities tab): every ball in the
//     lottery behind the glass, in its Attribute's colour with the Ability's
//     icon. No names or rules: nothing is revealed until it's drawn.
//   - Milestone: the machine rattles, then the drawn balls drop out of its
//     three chutes at once and pop, and the Milestone cards appear.
// openVendingMachine({ character, pool: [{ id, balls }], drawn: [id] | null, onDone })
import { abilityInfo } from "../engine/abilities.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { abilityIcon } from "./abilityicons.js";
import { sound } from "./sound.js";
import { escapeHtml } from "./history.js";

const W = 300, H = 250; // the glass window, in SVG units

// Jason: "obnoxious" Japanese TV-commercial text after the draw. Each burst
// pops in somewhere around the machine: the Japanese big, romaji + English small.
const HYPE = [
  ["大当たり！", "ŌATARI · JACKPOT!"],
  ["今だけ！", "IMA DAKE · ONLY NOW!"],
  ["激アツ！", "GEKIATSU · SUPER HOT!"],
  ["新発売！", "SHIN HATSUBAI · NEW!"],
  ["おめでとう！", "OMEDETŌ · CONGRATS!"],
  ["限定！", "GENTEI · LIMITED!"],
  ["最高！", "SAIKŌ · THE BEST!"],
];
// Where the bursts land, around the machine (% of the screen), and their tilt.
const SPOTS = [[8, 14, -12], [70, 10, 10], [4, 52, 8], [74, 48, -9], [12, 80, -6], [66, 82, 12], [38, 4, -4]];
function hype(layer, t) {
  const order = [...HYPE.keys()].sort(() => Math.random() - 0.5);
  order.forEach((k, i) => {
    setTimeout(() => {
      if (!layer.isConnected) return;
      const [jp, en] = HYPE[k];
      const [x, y, tilt] = SPOTS[i % SPOTS.length];
      const b = document.createElement("div");
      b.className = `vm-hype tone${i % 3}`;
      b.style.cssText = `left:${x}%;top:${y}%;--tilt:${tilt}deg`;
      b.innerHTML = `<span class="vm-hype-jp">${jp}</span><span class="vm-hype-en">${en}</span>`;
      layer.append(b);
      sound.blip(700 + i * 90);
    }, (i * 230) * t);
  });
}
const MAX_SHOWN = 160;  // a huge lottery is shown in proportion

function ballColor(id) {
  return ATTRIBUTE_COLORS[abilityInfo(id).attr] || "#ffcf42";
}

// One ball: a glossy sphere in the colour, the Ability's icon on it.
function ballSVG(id, cx, cy, r, { attrs = "", delay = 0 } = {}) {
  const a = abilityInfo(id);
  const color = ballColor(id);
  const icon = abilityIcon(a.kind).replace("<svg ", `<svg x="${(cx - r * 0.62).toFixed(1)}" y="${(cy - r * 0.62).toFixed(1)}" width="${(r * 1.24).toFixed(1)}" height="${(r * 1.24).toFixed(1)}" color="#0b0f14" `);
  return `<g class="vm-ball" ${attrs} style="--c:${color};--d:${delay}s">
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#vmShade)"/>
    ${icon}
    <ellipse cx="${(cx - r * 0.35).toFixed(1)}" cy="${(cy - r * 0.42).toFixed(1)}" rx="${(r * 0.32).toFixed(1)}" ry="${(r * 0.2).toFixed(1)}" fill="#fff" opacity=".55"/>
  </g>`;
}

// Every ball of the pool, shuffled and stacked from the bottom of the glass.
function packBalls(pool) {
  const total = pool.reduce((s, e) => s + e.balls, 0);
  const scale = total > MAX_SHOWN ? MAX_SHOWN / total : 1;
  let list = [];
  for (const e of pool) for (let i = 0; i < Math.max(1, Math.round(e.balls * scale)); i += 1) list.push(e.id);
  list = list.sort(() => Math.random() - 0.5);
  const n = list.length;
  const r = Math.max(7, Math.min(22, Math.sqrt((W * H * 0.62) / Math.max(1, n) / Math.PI)));
  const cols = Math.max(1, Math.floor(W / (r * 2.05)));
  const rowH = r * 1.8;
  return {
    r, total,
    balls: list.map((id, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const shift = row % 2 ? r : 0;
      const cx = Math.min(W - r, r + 2 + col * r * 2.05 + shift + (Math.random() - 0.5) * r * 0.3);
      const cy = H - r - 2 - row * rowH + (Math.random() - 0.5) * r * 0.25;
      return { id, cx, cy: Math.max(r, cy) };
    }),
  };
}

export function openVendingMachine({ character, pool = [], drawn = null, onDone = () => {} }) {
  const preview = !drawn;
  const packed = packBalls(pool);
  const kinds = pool.length;
  const layer = document.createElement("div");
  layer.className = `vm-layer${preview ? " preview" : " drawing"}`;
  layer.innerHTML = `
    <div class="vm" role="dialog" aria-label="Jidōhanbaiki">
      <div class="vm-sign"><span class="vm-kanji">自動販売機</span><span class="vm-roman">JIDŌHANBAIKI</span></div>
      <div class="vm-window">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <defs><radialGradient id="vmShade" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>
          ${packed.balls.map((b, i) => ballSVG(b.id, b.cx, b.cy, packed.r, { attrs: `data-ball="${escapeHtml(b.id)}"`, delay: ((i % 17) * 0.11).toFixed(2) })).join("")}
        </svg>
        ${packed.balls.length ? "" : `<div class="vm-empty">Empty. Raise your Attributes and Skills to fill it.</div>`}
        <div class="vm-glare"></div>
      </div>
      <div class="vm-panel">
        <div class="vm-count"><b>${packed.total}</b> ball${packed.total === 1 ? "" : "s"} · <b>${kinds}</b> Abilit${kinds === 1 ? "y" : "ies"}</div>
        <div class="vm-slot" aria-hidden="true"><span></span></div>
      </div>
      <div class="vm-chutes">${[0, 1, 2].map((i) => `<div class="vm-chute" data-chute="${i}"><span></span></div>`).join("")}</div>
      <div class="vm-tray" data-tray></div>
      ${preview ? `<p class="vm-note">Colours and icons only: what a ball is stays a secret until it's drawn at a Milestone.</p><button type="button" class="chip-btn vm-close" data-close>Close</button>` : `<p class="vm-note" data-skip>Tap to skip</p>`}
    </div>`;
  document.body.append(layer);
  let finished = false;
  const close = () => {
    if (finished) return;
    finished = true;
    layer.classList.add("closing");
    setTimeout(() => { layer.remove(); onDone(); }, 220);
  };
  if (preview) {
    layer.querySelector("[data-close]").addEventListener("click", close);
    layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
    // Tapping a ball only jiggles it: no secrets.
    layer.querySelectorAll("[data-ball]").forEach((b) => b.addEventListener("click", () => {
      b.classList.remove("poke"); void b.getBoundingClientRect(); b.classList.add("poke");
      sound.blip(520 + Math.random() * 300);
    }));
    return { close };
  }

  // Milestone: rattle, then the drawn balls drop out of the chutes at once.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t = reduced ? 0.4 : 1;
  layer.addEventListener("click", close);
  setTimeout(() => { layer.classList.add("rattle"); sound.diceRoll(); }, 350 * t);
  setTimeout(() => {
    layer.classList.remove("rattle");
    const tray = layer.querySelector("[data-tray]");
    drawn.slice(0, 3).forEach((id, i) => {
      // The ball leaves the glass…
      const inside = [...layer.querySelectorAll(`[data-ball="${CSS.escape(id)}"]:not(.gone)`)][0];
      inside?.classList.add("gone");
      // …and drops out of chute i.
      const drop = document.createElement("div");
      drop.className = "vm-drop";
      drop.style.setProperty("--i", i);
      drop.innerHTML = `<svg viewBox="-30 -30 60 60" aria-hidden="true"><defs><radialGradient id="vmShadeDrop${i}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>${ballSVG(id, 0, 0, 26).replace(/url\(#vmShade\)/g, `url(#vmShadeDrop${i})`)}</svg>`;
      tray.append(drop);
    });
    [0, 1, 2].forEach((i) => layer.querySelector(`[data-chute="${i}"]`)?.classList.toggle("open", i < drawn.length));
    if (drawn.length) { sound.blip(330); setTimeout(() => sound.blip(262), 120); setTimeout(() => sound.blip(392), 240); }
    // The TV-commercial hype starts as the balls land.
    if (drawn.length) hype(layer, t);
  }, 1250 * t);
  // A little longer than before, so the hype can land.
  setTimeout(() => { layer.classList.add("pop"); sound.raiseChime(); }, 3000 * t);
  setTimeout(close, 3700 * t);
  return { close };
}
