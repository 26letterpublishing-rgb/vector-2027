// Blood (Ghost Eyes hallucination #39 (first numbered #66), Jason 2026-12-16; approved on blood-preview.html, then "lets go 4x speed and
// add it"): glossy blood seeps from the top right corner, its drips run down and merge, and it takes over the screen
// right to left. 3 quick taps wash it away; otherwise it washes away by itself when its time is up.
//   "photo realistic blood slowly flowing from the top right corner of the screen"
//   "When the streaks get close to each other they would merge together ... starts at the top right, then it slowly
//    merges left, so eventually the whole screen is covered. If the app is tapped 3 times rapidly it will wash away.
//    Otherwise the full animation lasts 60 seconds before it washes away naturally." (at 1× speed)
//   "Make it flow right to left in a smooth takeover"; "These areas in the larger pool would fade away. Make the
//    color red darker"; "lets go 4x speed".
// Drawn with WebGL: every bit of blood is a soft ball added into a "how much blood is here" map (plus one smooth
// layer for the spreading sheet); where there's enough, it's blood, so close streaks melt into each other. The map's
// slope gives the surface's shape, lit like a wet, glossy liquid. Screen only; taps still reach the game.
// The timings below are at 1×; speed (4) plays the flow 4 times as fast: covered by about 13 s, washed at 15 s.
// *The wash itself plays at 1× (3.2 s), so it can be seen.
export const BLOOD = {
  speed: 4,
  startSec: 3, // the sheet starts coming in from the right edge...
  sweepSec: 16, // ...takes this long to sweep across to the left edge (along the top)...
  downSec: 34, // ...and this much longer to run down to the bottom, behind its drips (whole screen by about 53 s)
  lastSec: 60, // then it washes away by itself
  washSec: 3.2, // real seconds
  tapMs: 900, // 3 taps within this = wash
};

// Plays it once. Resolves when it has washed away (false if this device can't draw it).
export function bloodFlow({ speed = BLOOD.speed } = {}) {
  const B = BLOOD;
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9850";
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return Promise.resolve(false);
  document.body.append(cv);
  const FIELD_SCALE = 0.5;
  const T = 0.11;

  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function program(vs, fs) { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p; }

  const ballProg = program(`
  attribute vec2 a_pos; attribute vec2 a_uv; uniform vec2 u_size; varying vec2 v_uv;
  void main(){ v_uv = a_uv; gl_Position = vec4(a_pos.x / u_size.x * 2.0 - 1.0, 1.0 - a_pos.y / u_size.y * 2.0, 0.0, 1.0); }`, `
  precision mediump float; varying vec2 v_uv;
  void main(){ float d = dot(v_uv, v_uv); if (d > 1.0) discard; float f = (1.0 - d); gl_FragColor = vec4(f * f * 0.305, 0.0, 0.0, 1.0); }`);
  // The spreading sheet: one smooth layer (no separate blobs), filling in from the right as a slowly moving front
  const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  const sheetProg = program(`
  attribute vec2 a_pos; varying vec2 v_uv;
  void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`, `
  precision highp float; varying vec2 v_uv; uniform float u_t; uniform float u_wash; uniform vec2 u_res;
  ${NOISE}
  void main(){
    float x = v_uv.x * u_res.x, y = (1.0 - v_uv.y) * u_res.y;
    // washing: the sheet drains down in uneven lanes (as the drips do)
    float lane = 0.8 + 0.2 * sin(x * 0.031 + 1.7) + 0.1 * sin(x * 0.087);
    y -= u_res.y * 1.35 * pow(u_wash, 1.7) * lane;
    if (y < 0.0) { gl_FragColor = vec4(0.0); return; }
    // when the blood reaches this spot: right side first, sweeping left (a little later further down). The wobble
    // is gentle enough that no spot is reached before the blood next to it, so nothing appears ahead of the front.
    float n = noise(vec2(x / 70.0, y / 420.0)) * 0.65 + noise(vec2(x / 160.0 + 7.0, y / 600.0)) * 0.35;
    float arr = ${B.startSec.toFixed(1)} + ${B.sweepSec.toFixed(1)} * (1.0 - x / u_res.x) + ${B.downSec.toFixed(1)} * (y / u_res.y) + (n - 0.5) * 2.4;
    float s = clamp((u_t - arr) / 1.4, 0.0, 1.0);
    s = s * s * (3.0 - 2.0 * s) * (1.0 - 0.45 * pow(u_wash, 1.5));
    gl_FragColor = vec4(s * 0.49, 0.0, 0.0, 1.0);
  }`);
  const shadeProg = program(`
  attribute vec2 a_pos; varying vec2 v_uv;
  void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`, `
  precision highp float; varying vec2 v_uv; uniform sampler2D u_field; uniform vec2 u_texel; uniform vec2 u_shadow;
  uniform float u_time; uniform vec2 u_res; uniform float u_wash;
  const float T = ${T.toFixed(3)};
  ${NOISE}
  float field(vec2 p){ return texture2D(u_field, p).r; }
  // The surface: rounded at the edges, with a slow ripple where it's deep (blood still running down underneath)
  float height(vec2 p){
    float f = field(p);
    float h = 1.0 - exp(-max(f - T, 0.0) * 7.0);
    vec2 q = p * u_res / 150.0;
    float r = noise(q * vec2(1.6, 0.35) + vec2(0.0, -u_time * 0.12)) * 0.65 + noise(q * vec2(3.0, 0.9) + vec2(0.0, -u_time * 0.3)) * 0.35;
    return h + (r - 0.5) * 0.22 * smoothstep(0.4, 1.0, h);
  }
  void main(){
    float f = field(v_uv);
    float m = smoothstep(T - 0.008, T + 0.008, f);
    float sh = smoothstep(T - 0.04, T + 0.012, field(v_uv - u_shadow)) * 0.38;
    if (m <= 0.0 && sh <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec2 e = u_texel * 1.2;
    float h = height(v_uv);
    float hx = height(v_uv + vec2(e.x, 0.0)) - height(v_uv - vec2(e.x, 0.0));
    float hy = height(v_uv + vec2(0.0, e.y)) - height(v_uv - vec2(0.0, e.y));
    vec3 n = normalize(vec3(-hx * 3.0, -hy * 3.0, 1.0));
    vec3 L = normalize(vec3(-0.45, 0.65, 1.0)), V = vec3(0.0, 0.0, 1.0), H = normalize(L + V);
    vec3 thin = vec3(0.50, 0.02, 0.03), thick = vec3(0.12, 0.0, 0.006); // darker (Jason)
    vec3 base = mix(thin, thick, smoothstep(0.05, 0.95, h));
    // Washing: the blood thins out, paler and see-through, as the water carries it off
    base = mix(base, vec3(0.7, 0.16, 0.18), u_wash * 0.55);
    float diff = 0.55 + 0.45 * max(dot(n, L), 0.0);
    float nh = max(dot(n, H), 0.0);
    float spec = pow(nh, 90.0) * 1.5 + pow(nh, 16.0) * 0.22;
    float rim = pow(1.0 - n.z, 2.0) * 0.35;
    // a broad, soft reflection of the room across the wet surface, bent by its ripples
    float sheen = smoothstep(0.75, 0.0, length((v_uv - vec2(0.25, 0.8)) * vec2(1.0, 1.6) + n.xy * 1.4)) * 0.11;
    vec3 col = base * diff + vec3(1.0, 0.93, 0.92) * spec + vec3(0.5, 0.02, 0.03) * rim * (1.0 - h) + vec3(0.75, 0.38, 0.38) * sheen;
    float k = 1.0 - u_wash * 0.65;
    float a = (m + (1.0 - m) * sh) * k;
    gl_FragColor = vec4(col * m * k, a);
  }`);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const ballBuf = gl.createBuffer();
  let fieldTex = null, fbo = null, W = 0, H = 0, FW = 0, FH = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    FW = Math.max(2, Math.round(W * FIELD_SCALE * dpr)); FH = Math.max(2, Math.round(H * FIELD_SCALE * dpr));
    if (fieldTex) gl.deleteTexture(fieldTex);
    fieldTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FW, FH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!fbo) fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---------------------------------------------------------------- the flow ---
  const rand = (a, b) => a + Math.random() * (b - a);
  const R = (r) => r / 0.63; // a visible radius r needs a soft ball this much bigger
  let state = "off", t = 0, washT = 0, drips = [], pool = [], nextDrip = 0;
  // Where the sheet's edge is (CSS px down) in column x at time t, roughly (the shader's front without its wobble)
  const edgeY = (x) => H * (t - 1.2 - B.startSec - B.sweepSec * (1 - x / W)) / B.downSec;
  const frontX = () => W - W * Math.max(0, t - B.startSec) / B.sweepSec;
  function start() {
    t = 0; washT = 0; drips = []; nextDrip = 1.0; state = "flow";
    pool = Array.from({ length: 30 }, () => ({ a: rand(Math.PI * 0.5, Math.PI), d: Math.pow(Math.random(), 0.7), r: rand(14, 28), ph: rand(0, 6.3), sp: rand(0.3, 0.9) }));
  }
  function spawnDrip() {
    // Out of the blood that's already there: the corner pool at first, then just inside the sheet's lower edge
    let x, y;
    if (t < B.startSec + 2) { x = W - rand(4, 50); y = rand(14, 40); }
    else {
      // from the leading edge as it sweeps left (most), or from its lower edge
      if (Math.random() < 0.45) {
        y = rand(10, Math.max(12, Math.min(H * 0.7, edgeY(W))));
        x = W * (1 - (t - 1.2 - B.startSec - B.downSec * (y / H)) / B.sweepSec) + 8;
        if (x < 4 || x > W - 4) return;
      } else {
        x = rand(Math.max(0, frontX() + 10), W - 4);
        y = edgeY(x);
        if (y < 8 || y > H * 0.85) return;
      }
    }
    const fat = rand(0.8, 1.25);
    drips.push({
      x0: x, x, y, last: y, ph1: rand(0, 6.3), ph2: rand(0, 6.3), w1: rand(0.008, 0.016), w2: rand(0.025, 0.045),
      vmax: rand(48, 82), n1: rand(0.25, 0.6), n2: rand(0.9, 1.7), p1: rand(0, 6.3), p2: rand(0, 6.3), born: t,
      head: rand(6.5, 9.5) * fat, trail: rand(3.6, 5.2) * fat, pts: [], stopAt: rand(0.7, 1.25) * H, joined: false, bead: 0,
    });
  }
  const wander = (d, y) => d.x0 + 5 * Math.sin(y * d.w1 + d.ph1) + 2.2 * Math.sin(y * d.w2 + d.ph2);
  function step(dt) {
    t += dt;
    if (state === "wash") { washT += dt; if (washT >= B.washSec) state = "off"; return; }
    if (t >= B.lastSec) { wash(); return; }
    if (t >= nextDrip && drips.length < 34 && frontX() > -40) { spawnDrip(); nextDrip = t + rand(0.7, 1.8); }
    const live = drips.filter((d) => !d.joined);
    for (const d of live) {
      const n = 0.55 + 0.3 * Math.sin(t * d.n1 + d.p1) + 0.2 * Math.sin(t * d.n2 + d.p2);
      const left = Math.max(0, Math.min(1, (d.stopAt - d.y) / 160));
      d.v = d.vmax * Math.max(0.1, n - 0.28) * 1.7 * (0.15 + 0.85 * left) * Math.min(1, Math.max(0, (t - d.born - 0.6) / 1.2));
      d.y += d.v * dt;
    }
    // Streaks that come close lean into each other, and a drip that catches up with another joins it
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.joined || b.joined) continue;
      const dx = b.x - a.x, reach = (a.trail + b.trail) * 2.6;
      if (Math.abs(dx) < reach && Math.abs(a.y - b.y) < 90) {
        const pull = Math.sign(dx) * Math.min(Math.abs(dx) * 0.5, 7) * dt;
        a.x0 += pull; b.x0 -= pull;
        if (Math.abs(dx) < (a.head + b.head) * 0.7 && Math.abs(a.y - b.y) < (a.head + b.head)) {
          const [keep, gone] = a.y >= b.y ? [a, b] : [b, a];
          gone.joined = true;
          keep.head = Math.min(15, keep.head * 1.18); keep.trail = Math.min(8, keep.trail * 1.12); keep.vmax *= 1.1; keep.stopAt = Math.max(keep.stopAt, H * 1.1);
        }
      }
    }
    for (const d of live) {
      d.x = wander(d, d.y);
      while (d.y - d.last >= 4) {
        d.last += 4;
        const k = d.pts.length;
        d.pts.push({ x: wander(d, d.last), y: d.last, r: Math.max(2.4, d.trail * (1 - k * 0.0006)) * (0.92 + 0.08 * Math.sin(k * 0.9 + d.ph1)), born: t });
      }
      // the bead swells out of the edge over its first second, and swells more while it's stopped
      d.bead = d.head * Math.min(1, (t - d.born) / 1.2) * (1 + 0.35 * (1 - Math.min(1, d.v / 8)) * Math.min(1, t / 4));
    }
  }
  function wash() { if (state === "flow") { state = "wash"; washT = 0; } }

  // Every ball this frame: [x, y, visible radius]
  function balls() {
    const out = [];
    if (state === "off") return out;
    const add = (x, y, r, seed) => out.push([x, y, r, seed]);
    const P = Math.min(W, H) * 0.16 * (1 - Math.exp(-t / 5)) + 6;
    for (const b of pool) { const wob = 1 + 0.04 * Math.sin(t * b.sp + b.ph); add(W + Math.cos(b.a) * P * b.d * wob, Math.sin(b.a) * P * b.d * wob - 2, b.r * Math.min(1, 0.4 + t / 5), b.ph); }
    // Once the pool has covered a streak, the streak melts into it over a few seconds (Jason: "These areas in the
    // larger pool would fade away")
    const melt = (x, y) => { const under = t - (B.startSec + B.sweepSec * (1 - x / W) + B.downSec * (y / H)) - 1.5; return under <= 0 ? 1 : Math.max(0, 1 - under / 4); };
    for (const d of drips) {
      // the trails keep widening as more blood runs down them, so neighbours merge
      for (const p of d.pts) { const k = melt(p.x, p.y); if (k > 0) add(p.x, p.y, (p.r + Math.min(9, (t - p.born) * 0.32)) * k, p.born); }
      const k = melt(d.x, d.y);
      if (!d.joined && k > 0) { add(d.x, d.y, d.bead * k, d.p1); add(d.x, d.y - d.bead * 0.7, d.bead * 0.8 * k, d.p2); }
    }
    if (state === "wash") {
      // The water comes down from the top: everything slides down and off, faster as it goes, thinning as it goes
      const w = washT / B.washSec;
      return out.map(([x, y, r, s]) => {
        // it drains in uneven streaks across the screen, the top thinning out first
        const lane = 0.8 + 0.2 * Math.sin(x * 0.031 + 1.7) + 0.1 * Math.sin(x * 0.087);
        const fall = H * 1.35 * Math.pow(w, 1.7) * lane * (0.95 + 0.1 * ((s * 9.13) % 1));
        return [x, y + fall, r * (1 - 0.45 * Math.pow(w, 1.5) * (1.2 - y / H))];
      });
    }
    return out;
  }

  // ----------------------------------------------------------------- drawing ---
  function draw() {
    const list = balls();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (state === "off") return;
    const v = new Float32Array(list.length * 24);
    let i = 0;
    const corner = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
    for (const [x, y, r] of list) {
      const s = R(Math.max(0, r));
      for (const [u, w] of corner) { v[i++] = x + u * s; v[i++] = y - w * s; v[i++] = u; v[i++] = w; }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, FW, FH);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(ballProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, ballBuf);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
    const ap = gl.getAttribLocation(ballProg, "a_pos"), au = gl.getAttribLocation(ballProg, "a_uv");
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(au); gl.vertexAttribPointer(au, 2, gl.FLOAT, false, 16, 8);
    gl.uniform2f(gl.getUniformLocation(ballProg, "u_size"), W, H);
    gl.drawArrays(gl.TRIANGLES, 0, list.length * 6);
    gl.disableVertexAttribArray(au);
    gl.useProgram(sheetProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const qp = gl.getAttribLocation(sheetProg, "a_pos");
    gl.enableVertexAttribArray(qp); gl.vertexAttribPointer(qp, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(sheetProg, "u_t"), t);
    gl.uniform1f(gl.getUniformLocation(sheetProg, "u_wash"), state === "wash" ? Math.min(1, washT / B.washSec) : 0);
    gl.uniform2f(gl.getUniformLocation(sheetProg, "u_res"), W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.disable(gl.BLEND);
    gl.useProgram(shadeProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const sp = gl.getAttribLocation(shadeProg, "a_pos");
    gl.enableVertexAttribArray(sp); gl.vertexAttribPointer(sp, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.uniform1i(gl.getUniformLocation(shadeProg, "u_field"), 0);
    gl.uniform2f(gl.getUniformLocation(shadeProg, "u_texel"), 1 / FW, 1 / FH);
    gl.uniform2f(gl.getUniformLocation(shadeProg, "u_shadow"), 2.5 / W, -4 / H);
    gl.uniform2f(gl.getUniformLocation(shadeProg, "u_res"), W, H);
    gl.uniform1f(gl.getUniformLocation(shadeProg, "u_time"), t);
    gl.uniform1f(gl.getUniformLocation(shadeProg, "u_wash"), state === "wash" ? Math.min(1, washT / B.washSec) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // 3 quick taps anywhere wash it away (the taps still reach the game)
  let taps = [];
  const onTap = () => {
    if (state !== "flow") return;
    const now = performance.now();
    taps = taps.filter((x) => now - x < B.tapMs).concat(now);
    if (taps.length >= 3) { taps = []; wash(); }
  };
  addEventListener("pointerdown", onTap, true);
  addEventListener("resize", resize);
  resize();
  start();
  return new Promise((done) => {
    let lastT = performance.now();
    const loop = (now) => {
      const real = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      step(state === "wash" ? real : real * speed);
      draw();
      if (state !== "off") { requestAnimationFrame(loop); return; }
      removeEventListener("pointerdown", onTap, true);
      removeEventListener("resize", resize);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cv.remove();
      done(true);
    };
    requestAnimationFrame(loop);
  });
}
