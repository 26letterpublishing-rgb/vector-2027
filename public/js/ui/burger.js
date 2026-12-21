// Hallucination #78 (Jason, 2026-12-21; approved on burger-preview.html): when the character tabs close, the Turn Puck is
// a cheeseburger, the puck's own shape. "Have the cheeseburger already changed before the tab closes": call this while the
// open tab covers the puck; it counts as hidden only once it has been seen. Each tap takes a bite; the 5th finishes it and the puck is back. Anything that
// covers it (a tab, a popup) puts the puck back too. Only a picture over the puck: the puck itself is never touched.
//   await burgerPuck(wrap, { drop })   wrap: the puck's .ring-wrap; drop(): true ends it. "eaten" | "gone"
import { sound } from "./sound.js";

export const BITES = 5;
const NS = "http://www.w3.org/2000/svg";
const rand = (a, b) => a + Math.random() * (b - a);
const n1 = (v) => v.toFixed(1);

const CSS = `
.rings .bg-puck, .bg-puck { position: absolute; z-index: 3; margin: 0; overflow: visible; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.bg-puck .bg-all { transform-box: fill-box; transform-origin: 50% 90%; }
.bg-puck.chomp .bg-all { animation: bg-chomp .26s ease-out; }
@keyframes bg-chomp { 25% { transform: scale(1.05, .9); } 60% { transform: scale(.98, 1.04); } }
.bg-puck.last { pointer-events: none; }
`;

// ---- The drawing, in the puck's own space (ui/rings.js: centre 100, 64; 92 × 41; 26 deep) ----
const RATIO = 41 / 92;
// The front edge of a layer (left to right): cy its height, rx its width, wave its ruffles.
function front(cy, rx, wave = 0, count = 0, phase = 0) {
  const pts = [];
  for (let d = 180; d >= 0; d -= 3) {
    const a = (d * Math.PI) / 180, w = wave ? Math.sin((d / 180) * Math.PI * 2 * count + phase) * wave : 0;
    pts.push([100 + (rx + w * 0.5) * Math.cos(a), cy + rx * RATIO * Math.sin(a) + w]);
  }
  return pts;
}
const line = (pts) => pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L");
// A layer: its front edge, closed over the back.
const layer = (cy, rx, thick, wave, count, phase) => `M${line(front(cy + thick, rx, wave, count, phase))}L${n1(100 + rx)} ${cy}A${rx} ${n1(rx * RATIO)} 0 0 0 ${n1(100 - rx)} ${cy}Z`;
// Melted cheese: corners hang over the patty.
function cheese() {
  const out = front(68, 90).map(([x, y], i, all) => {
    const t = i / (all.length - 1); let drop = 1.5;
    for (const [at, size, w] of [[0.16, 7, 0.07], [0.36, 13, 0.1], [0.6, 8, 0.06], [0.8, 12, 0.08]]) drop += size * Math.max(0, 1 - Math.abs(t - at) / w) ** 1.15;
    return [x, y + drop];
  });
  return `M${line(out)}L190 66A90 40 0 0 0 10 66Z`;
}
const CROWN = "M8 57C6 22 48 1 100 1C152 1 194 22 192 57A92 41 0 0 1 8 57Z";
const SEEDS = [[100, 11, 4], [78, 15, -22], [124, 15, 24], [56, 24, -34], [146, 25, 30], [90, 27, 10], [112, 29, -14], [68, 36, -20], [134, 38, 22], [36, 40, -48], [166, 41, 46], [100, 45, 6], [52, 51, -24], [150, 54, 26], [82, 58, -8], [118, 60, 12], [28, 58, -40], [174, 60, 40], [100, 77, 4], [64, 70, -14], [138, 72, 16]];
function burger() {
  const bun = layer(74, 90, 17), patty = layer(70, 91, 10, 1.1, 13), tomato = layer(62, 89, 5), lettuce = layer(58, 92, 6, 2.6, 15);
  const outside = `
    <path d="${bun}" fill="url(#bgBase)"/><path d="M${line(front(90, 88))}" fill="none" stroke="#8a4f1a" stroke-opacity=".5" stroke-width="2"/>
    <path d="${patty}" fill="url(#bgPatty)"/>${Array.from({ length: 26 }, (_, i) => { const a = ((12 + i * 6.2) * Math.PI) / 180, y = 74 + (i * 7) % 5; return `<ellipse cx="${n1(100 + 89 * Math.cos(a))}" cy="${n1(y + 40 * Math.sin(a))}" rx="${n1(1.2 + (i % 3) * 0.6)}" ry="1" fill="${i % 2 ? "#2e1409" : "#8a4a28"}" opacity=".8"/>`; }).join("")}
    <path d="${cheese()}" fill="url(#bgCheese)" stroke="#d98a06" stroke-width=".7"/>
    <path d="${tomato}" fill="#d9331f"/><path d="M${line(front(65.5, 88))}" fill="none" stroke="#ff8064" stroke-width="1.3" stroke-dasharray="24 5"/>
    <path d="${lettuce}" fill="url(#bgLeaf)" stroke="#2f7d1e" stroke-width=".8"/><path d="M${line(front(61, 90, 2, 15, 0.6))}" fill="none" stroke="#b9ec74" stroke-width="1.1" opacity=".8"/>
    <path d="${CROWN}" fill="url(#bgCrown)"/><path d="${CROWN}" fill="url(#bgShade)"/>
    <ellipse cx="70" cy="22" rx="30" ry="9" fill="#fff" opacity=".2" transform="rotate(-14 70 22)"/>
    ${SEEDS.map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse cy=".9" rx="3.5" ry="2" fill="#7a4212" opacity=".45"/><ellipse rx="3.4" ry="1.9" fill="#fbe8b8"/><ellipse cx="-.8" cy="-.5" rx="1.5" ry=".6" fill="#fff" opacity=".8"/></g>`).join("")}`;
  // What a bite shows: the same layers, cut open.
  const inside = `
    <path d="${bun}" fill="#f3d79c"/><path d="${patty}" fill="#7d3f25"/><path d="${cheese()}" fill="#ffc93a"/><path d="${tomato}" fill="#ff6a4d"/><path d="${lettuce}" fill="#a5dc5c"/>
    <path d="${CROWN}" fill="#f7dfa9"/><g clip-path="url(#bgClip)">${Array.from({ length: 60 }, (_, i) => `<circle cx="${n1(14 + ((i * 47) % 172))}" cy="${n1(14 + ((i * 29) % 74))}" r="${n1(0.7 + (i % 3) * 0.5)}" fill="#e2bd78"/>`).join("")}</g>`;
  return { outside, inside };
}
// Where the bites go: two from each side, the outer one first (the 5th takes the middle). Each is an ellipse whose
// edge toward the middle has teeth marks. [x, y, rx, ry]
const SPOTS = { right: [[196, 60, 43, 64], [165, 72, 41, 78]], left: [[3, 70, 41, 64], [35, 62, 42, 78]] };
function teeth([x, y, rx, ry], side, grow = 0) {
  let out = `<ellipse cx="${x}" cy="${y}" rx="${rx + grow}" ry="${ry + grow}"/>`;
  for (let k = -4; k <= 4; k += 1) {
    const a = (side === "right" ? Math.PI : 0) + k * 0.26;
    out += `<circle cx="${n1(x + Math.cos(a) * (rx - 4))}" cy="${n1(y + Math.sin(a) * (ry - 4))}" r="${8.2 + grow}"/>`;
  }
  return out;
}

// ---- Sound: a crunch, and a gulp for the last one ----
function crunch(last) {
  if (!sound.ready?.() || !sound.master) return;
  try {
    const ctx = sound.ctx, t0 = ctx.currentTime + 0.01, len = Math.floor(ctx.sampleRate * 0.34), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let k = 0; k < 16; k += 1) { // many little snaps, thickest at the start
      const at = Math.floor(Math.random() ** 1.7 * 0.27 * ctx.sampleRate), size = rand(0.3, 1), fall = rand(60, 260);
      for (let i = 0; i < 1500 && at + i < len; i += 1) d[at + i] += (Math.random() * 2 - 1) * size * Math.exp(-i / fall);
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = rand(1100, 1700); f.Q.value = 0.6; g.gain.value = 0.5;
    s.connect(f).connect(g).connect(sound.master); s.start(t0);
    const o = ctx.createOscillator(), og = ctx.createGain(), at = last ? t0 + 0.42 : t0, dur = last ? 0.2 : 0.09;
    o.frequency.setValueAtTime(last ? 170 : 130, at); o.frequency.exponentialRampToValueAtTime(last ? 420 : 60, at + dur);
    og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(0.22, at + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(og).connect(sound.master); o.start(at); o.stop(at + dur + 0.02);
  } catch { /* no sound */ }
}
function crumbs(svg, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const c = document.createElementNS(NS, "rect"), s = rand(1.5, 4.5);
    for (const [k, v] of Object.entries({ x: -s / 2, y: -s / 2, width: s, height: s, rx: s / 3, fill: ["#e0a04c", "#f7dfa9", "#7cc142", "#ffc93a", "#5b2c18", "#e0452e"][i % 6] })) c.setAttribute(k, v);
    svg.append(c);
    const dx = rand(-46, 46), up = rand(8, 34), turn = rand(-400, 400), at = (px, py, r) => `translate(${n1(px)}px, ${n1(py)}px) rotate(${Math.round(r)}deg)`;
    c.animate([{ transform: at(x, y, 0) }, { transform: at(x + dx * 0.55, y - up, turn / 2), offset: 0.35, easing: "ease-in" }, { transform: at(x + dx, y + 70, turn), opacity: 0 }], { duration: rand(520, 860), fill: "forwards" }).onfinish = () => c.remove();
  }
}

let on = false;
export const burgerOn = () => on;
export async function burgerPuck(wrap, { drop = () => false } = {}) {
  const ring = wrap?.querySelector("svg");
  if (on || !ring) return false;
  on = true;
  if (!document.getElementById("bgStyle")) { const s = document.createElement("style"); s.id = "bgStyle"; s.textContent = CSS; document.head.append(s); }
  const { outside, inside } = burger(), svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "bg-puck"); svg.setAttribute("viewBox", "0 -36 200 188"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "A cheeseburger");
  const whole = `x="-20" y="-40" width="240" height="200"`;
  svg.innerHTML = `<defs>
    <linearGradient id="bgCrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0ad51"/><stop offset=".55" stop-color="#d98631"/><stop offset="1" stop-color="#b9651d"/></linearGradient>
    <radialGradient id="bgShade" cx=".38" cy=".2" r=".85"><stop offset=".35" stop-color="#5a2a08" stop-opacity="0"/><stop offset="1" stop-color="#5a2a08" stop-opacity=".55"/></radialGradient>
    <linearGradient id="bgBase" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="#e3a552"/><stop offset="1" stop-color="#b26a22"/></linearGradient>
    <linearGradient id="bgPatty" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#6b341c"/><stop offset="1" stop-color="#3d1b0d"/></linearGradient>
    <linearGradient id="bgCheese" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#ffd24a"/><stop offset="1" stop-color="#ffab12"/></linearGradient>
    <linearGradient id="bgLeaf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3f9427"/><stop offset=".45" stop-color="#82cc42"/><stop offset="1" stop-color="#3f9427"/></linearGradient>
    <clipPath id="bgClip"><path d="${CROWN}"/></clipPath>
    <mask id="bgOut" maskUnits="userSpaceOnUse" ${whole}><rect ${whole} fill="#fff"/><g data-m fill="#000"></g></mask>
    <mask id="bgIn" maskUnits="userSpaceOnUse" ${whole}><rect ${whole} fill="#fff"/><g data-m fill="#000"></g></mask></defs>
    <g class="bg-all"><g mask="url(#bgIn)" data-in style="display:none">${inside}</g><g mask="url(#bgOut)">${outside}</g></g>`;
  // Exactly over the puck, wherever the page puts it.
  const place = () => { const r = ring.getBoundingClientRect(), w = wrap.getBoundingClientRect(); Object.assign(svg.style, { left: `${r.left - w.left}px`, top: `${r.top - w.top}px`, width: `${r.width}px`, height: `${r.height}px` }); };
  const position = wrap.style.position; if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
  place(); wrap.append(svg);
  const kids = [...wrap.children].filter((e) => e !== svg); // the puck and its caption
  const was = kids.map((e) => e.style.visibility); kids.forEach((e) => { e.style.visibility = "hidden"; });
  const [out, inn] = svg.querySelectorAll("[data-m]"), left = { right: [...SPOTS.right], left: [...SPOTS.left] };
  let bites = 0, timer = null, seen = false;
  const how = await new Promise((done) => {
    timer = setInterval(() => {
      if (drop() || !svg.isConnected) { done("gone"); return; }
      place();
      if (bites >= BITES) return;
      // Covered? Look at three points of it.
      const r = svg.getBoundingClientRect();
      const covered = [0.3, 0.5, 0.7].filter((k) => { const el = document.elementFromPoint(r.left + r.width * k, r.top + r.height * 0.6); return el && !svg.contains(el) && !wrap.contains(el) && !el.contains(svg); }).length;
      if (!covered) seen = true;
      else if (covered >= 2 && seen) done("gone");
    }, 150);
    svg.addEventListener("click", (e) => {
      e.stopPropagation();
      if (bites >= BITES) return;
      bites += 1;
      const last = bites >= BITES, r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 200, y = ((e.clientY - r.top) / r.height) * 188 - 36;
      crunch(last);
      svg.classList.remove("chomp"); void svg.getBoundingClientRect(); svg.classList.add("chomp");
      if (last) { svg.classList.add("last"); svg.querySelector(".bg-all").style.display = "none"; crumbs(svg, 100, 70, 34); setTimeout(() => done("eaten"), 750); return; }
      const side = (x > 100 && left.right.length) || !left.left.length ? "right" : "left", spot = left[side].shift(); // the side they tapped
      out.insertAdjacentHTML("beforeend", teeth(spot, side)); inn.insertAdjacentHTML("beforeend", teeth(spot, side, -5));
      svg.querySelector("[data-in]").style.display = "";
      crumbs(svg, side === "right" ? spot[0] - 22 : spot[0] + 22, spot[1] + 10, 13);
    });
  });
  clearInterval(timer);
  svg.remove(); wrap.style.position = position;
  kids.forEach((e, i) => { e.style.visibility = was[i]; });
  on = false;
  return how;
}
