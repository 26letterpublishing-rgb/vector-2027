// Ghost Eyes hallucination #73, the jelly screen (Jason, 2026-12-20; approved 2026-12-21 on jelly-preview.html):
// "The app takes a screenshot of its current state. The next time the player tries to tap or interact with the app,
// whatever they touch warps like a pond of clear jelly, with slow ripples ... "scribbling" over everything ... would
// get rid of the hallucination and reveal the true app underneath."
// A clear layer waits over the app; the first touch pictures the screen (screenpicture.js) and the picture becomes the
// jelly. Buttons work again once it's wiped away. The real app keeps running underneath the whole time.
import { screenPicture } from "./screenpicture.js";
import { sound } from "./sound.js";

const CELL = 5;           // px per cell of the jelly
const BRUSH = 36;         // px, how wide a finger wipes
const WIPE = 0.12;        // how much 10 px of dragging wears away
const ENOUGH = 0.65;      // this share wiped: the rest slides off by itself
const RING_S = 0.55;      // seconds between ripples
const LONGEST_MS = 60000; // *it slides off by itself this long after the first touch, so nobody is ever stuck

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D pic, sim; uniform vec2 size, grid; uniform float ratio; out vec4 o;
vec4 S(vec2 p){ return texture(sim, (p / ${CELL.toFixed(1)} + .5) / grid); }
float film(float w){ return 1. - smoothstep(.55, .72, w); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, ratio * size.y - gl_FragCoord.y) / ratio;
  float e = ${CELL.toFixed(1)} * 1.2;
  vec4 c = S(p), l = S(p - vec2(e,0)), r = S(p + vec2(e,0)), t = S(p - vec2(0,e)), b = S(p + vec2(0,e));
  vec2 g = vec2(r.z - l.z, b.z - t.z);                 // slope of the ripples
  float a = film(c.w);
  vec2 rim = vec2(film(r.w) - film(l.w), film(b.w) - film(t.w)); // rounded edge of what is left
  vec2 n = g + rim * .55;
  vec2 off = c.xy + g * 26. + rim * 7.;
  vec2 q = p - off;
  vec3 col = vec3(texture(pic, (q - off * .03) / size).r, texture(pic, q / size).g, texture(pic, (q + off * .03) / size).b);
  vec3 N = normalize(vec3(-n * 1.6, 1.));
  float shine = pow(max(dot(N, normalize(vec3(-.45, -.65, .9))), 0.), 46.) - pow(.7514, 46.);
  float stir = clamp(length(n) * 1.5 + length(c.xy) * .012, 0., 1.);
  col += vec3(.75, .95, 1.) * max(shine, 0.) * stir * .85;
  col = mix(col, col * vec3(.93, 1.04, 1.06) + vec3(.012, .03, .035), stir);
  col += vec3(.35, .5, .5) * smoothstep(.15, .75, length(rim)) * .35;
  o = vec4(col, 1.) * a;
}`;

// A soft wet blub, through the Effects volume.
function blub(f = 150, vol = 0.35, len = 0.22) {
  sound.unlock?.();
  const ac = sound.ctx, to = ac && sound.fx; if (!to) return;
  const t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.3, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
}

let webgl2 = null;
export function canJelly() {
  if (webgl2 == null) { const g = document.createElement("canvas").getContext("webgl2"); webgl2 = Boolean(g); g?.getExtension("WEBGL_lose_context")?.loseContext(); }
  return webgl2;
}
export const jellyShowing = () => Boolean(document.querySelector(".jelly-layer"));

// drop(): true = a fight began, take it away at once (it would hide the fight).
// Resolves "done" (it played) or "untouched" (dropped before anyone touched it).
export function jellyScreen({ drop = () => false } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "jelly-layer ds-own"; // ds-own: left out of screen pictures
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;touch-action:none;z-index:9850";
  document.body.append(cv);
  let gl = null, tex, u, W, H, nx, ny, h, hv, dx, dy, dvx, dvy, wear, data, rings = [], state = "armed", last = 0, acc = 0, endT = 0, begun = 0, lastBlub = 0, finish;
  const over = new Promise((r) => { finish = r; });

  function setup() {
    gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error("no WebGL2");
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader"); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(["pic", "sim", "size", "grid", "ratio"].map((k) => [k, gl.getUniformLocation(prog, k)]));
    tex = [0, 1].map((i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; });
  }
  function begin() {
    W = innerWidth; H = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(W, H)); // small enough for a phone's memory
    cv.width = Math.round(W * ratio); cv.height = Math.round(H * ratio);
    nx = Math.ceil(W / CELL) + 1; ny = Math.ceil(H / CELL) + 1;
    [h, hv, dx, dy, dvx, dvy, wear] = Array.from({ length: 7 }, () => new Float32Array(nx * ny));
    data = new Float32Array(nx * ny * 4);
    setup();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0);
    gl.uniform1i(u.pic, 0); gl.uniform1i(u.sim, 1); gl.uniform2f(u.size, W, H); gl.uniform2f(u.grid, nx, ny); gl.uniform1f(u.ratio, cv.height / H);
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, screenPicture(2));
    state = "on"; begun = last = performance.now(); requestAnimationFrame(frame);
  }
  const slideOff = () => { if (state === "on") { state = "ending"; blub(70, 0.5, 0.5); } };

  function brush(x, y, radius, fn) {
    const R = radius / CELL, cx = x / CELL, cy = y / CELL;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(ny - 1, Math.ceil(cy + R)); j += 1)
      for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(nx - 1, Math.ceil(cx + R)); i += 1) {
        const d = Math.hypot(i - cx, j - cy) / R;
        if (d < 1) fn(j * nx + i, (1 - d * d) ** 2);
      }
  }
  function drip(x, y, amp) { rings.push({ x, y, t: 0, amp }); if (rings.length > 14) rings.shift(); }
  function drag(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / 10));
    for (let s = 1; s <= steps; s += 1) {
      const x = x0 + ((x1 - x0) * s) / steps, y = y0 + ((y1 - y0) * s) / steps, px = (x1 - x0) / steps, py = (y1 - y0) / steps, k = len / steps / 10;
      brush(x, y, BRUSH * 1.5, (i, f) => { dvx[i] += px * f * 0.034; dvy[i] += py * f * 0.034; });
      brush(x, y, BRUSH, (i, f) => { wear[i] += WIPE * k * f ** 0.5; });
    }
  }

  function step(dt) {
    for (const r of rings) { r.t += dt; const a = r.amp * Math.sin((r.t / RING_S) * Math.PI * 2) * Math.exp(-r.t * 1.5); brush(r.x, r.y, 16, (i, f) => { hv[i] += a * f; }); }
    rings = rings.filter((r) => r.t < 2.4);
    const relax = (p, v, pull, back, drop) => {
      for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
        const k = j * nx + i;
        const avg = (p[i ? k - 1 : k] + p[i < nx - 1 ? k + 1 : k] + p[j ? k - nx : k] + p[j < ny - 1 ? k + nx : k]) / 4;
        v[k] = (v[k] + (avg - p[k]) * pull - p[k] * back) * drop;
      }
      for (let k = 0; k < p.length; k += 1) p[k] += v[k];
    };
    relax(h, hv, 0.36, 0.0008, 0.988);
    relax(dx, dvx, 0.3, 0.012, 0.955); relax(dy, dvy, 0.3, 0.012, 0.955);
    if (state === "ending") { // what is left thins out, from the wiped edges and from the top down
      endT += dt;
      for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) { const k = j * nx + i; wear[k] += 0.004 + 0.02 * Math.max(0, endT * 1.4 - j / ny); dvy[k] += 0.05 * (1 - Math.min(1, wear[k])); }
    }
  }
  function frame(now) {
    if (state !== "on" && state !== "ending") return;
    acc = Math.min(acc + Math.max(0, now - last) / 1000, 0.05); last = now;
    while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
    let clear = 0;
    for (let k = 0; k < wear.length; k += 1) { data[k * 4] = dx[k]; data[k * 4 + 1] = dy[k]; data[k * 4 + 2] = h[k]; data[k * 4 + 3] = wear[k]; if (wear[k] > 0.66) clear += 1; }
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, nx, ny, 0, gl.RGBA, gl.FLOAT, data);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const share = clear / wear.length;
    if (share > ENOUGH || now - begun > LONGEST_MS) slideOff();
    if (share > 0.995) { stop("done"); return; }
    requestAnimationFrame(frame);
  }

  const fingers = new Map();
  cv.addEventListener("pointerdown", (e) => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* gone */ }
    if (state === "armed") { try { begin(); } catch (err) { console.warn("jelly", err); stop("done"); return; } }
    if (state !== "on") return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    drip(e.clientX, e.clientY, 0.075);
    brush(e.clientX, e.clientY, BRUSH, (i, f) => { wear[i] += 0.1 * f; });
    blub(120 + Math.random() * 60);
  });
  cv.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId); if (!f || state !== "on") return;
    const list = e.getCoalescedEvents?.() || [];
    for (const p of list.length ? list : [e]) { drag(f.x, f.y, p.clientX, p.clientY); f.x = p.clientX; f.y = p.clientY; }
    if (Math.hypot(f.x - f.sx, f.y - f.sy) > 70) { f.sx = f.x; f.sy = f.y; drip(f.x, f.y, 0.035); if (e.timeStamp - lastBlub > 170) { lastBlub = e.timeStamp; blub(95 + Math.random() * 120, 0.14, 0.16); } }
  });
  for (const k of ["pointerup", "pointercancel"]) cv.addEventListener(k, (e) => fingers.delete(e.pointerId));
  cv.addEventListener("wheel", (e) => { if (state !== "armed") e.preventDefault(); }, { passive: false }); // the picture can't scroll
  for (const k of ["touchstart", "touchmove"]) cv.addEventListener(k, (e) => e.preventDefault(), { passive: false }); // (magnifier.js leaves these alone too)

  // A turned phone no longer matches the picture; a fight must not be hidden.
  const turned = () => { if (state !== "armed" && (innerWidth !== W || Math.abs(innerHeight - H) > 120)) stop("done"); };
  addEventListener("resize", turned);
  const watch = setInterval(() => { if (drop()) stop(state === "armed" ? "untouched" : "done"); }, 250);
  cv.addEventListener("webglcontextlost", () => stop("done"));
  function stop(how) {
    if (state === "off") return;
    state = "off"; clearInterval(watch); removeEventListener("resize", turned); cv.remove();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    finish(how);
  }
  return over;
}
