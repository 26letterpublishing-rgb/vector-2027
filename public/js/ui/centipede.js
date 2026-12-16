// Centipede (Ghost Eyes hallucination #65, Jason 2026-12-16): "Animate a realistic centipede crawling across the
// screen". Approved on centipede-preview.html: "Make the colors darker and desaturated a bit more", "x3 speed is
// perfect", "1.25 is perfect [size]. add it."
// A big dark-brown centipede (21 body segments, a pair of legs on each) comes in from a random edge, crawls across on a
// wandering path, stops once for a second or two (antennae twitching)*, then scuttles off the far side. The body follows
// the head's exact trail; the legs ripple in waves front to back and only move while it moves. Taps go through it.
const mult = 3, size = 1.25; // Jason's picks on the preview's sliders
const CENT = { segs: 21, speed: 180, dashSpeed: 315, pauseSec: [1.2, 2.2] }; // speeds at 1× (×mult)
let ctx = null, W = 0, H = 0, dpr = 1, resize = () => {};
const rand = (a, b) => a + Math.random() * (b - a);

function centipede() {
  const S0 = Math.max(0.8, Math.min(1.35, Math.min(W, H) / 430)); // 1× size: about 60% of a phone's width long
  let S = S0 * size, gap = 10.5 * S; // follow the size slider live
  const sizeNow = () => { S = S0 * size; gap = 10.5 * S; };
  // start just off one edge, aim at a point on the opposite side
  const side = Math.floor(Math.random() * 4);
  const len = CENT.segs * gap + 40 * S;
  const edge = (s, f) => s === 0 ? [-len * 0.3, H * f] : s === 1 ? [W + len * 0.3, H * f] : s === 2 ? [W * f, -len * 0.3] : [W * f, H + len * 0.3];
  let [hx, hy] = edge(side, rand(0.2, 0.8));
  const [tx, ty] = edge(side ^ 1, rand(0.2, 0.8));
  let heading = Math.atan2(ty - hy, tx - hx), turn = 0, wiggle = rand(0, 9);
  const trail = []; // head positions, newest last
  for (let i = 0; i < 200; i++) trail.push([hx - Math.cos(heading) * (200 - i) * 2, hy - Math.sin(heading) * (200 - i) * 2]);
  let dist = 0, t = 0, pauseAt = rand(0.35, 0.6), paused = 0, pauseLeft = 0, done = false, antT = 0;
  const travelled = () => Math.hypot(hx - edge(side, 0.5)[0], hy - edge(side, 0.5)[1]) / Math.hypot(tx - edge(side, 0.5)[0], ty - edge(side, 0.5)[1]);
  function step(dt) {
    sizeNow();
    t += dt; antT += dt;
    let v = CENT.speed * S;
    if (paused === 0 && travelled() > pauseAt && hx > 0 && hx < W && hy > 0 && hy < H) { paused = 1; pauseLeft = rand(...CENT.pauseSec); }
    if (paused === 1) { pauseLeft -= dt; v = 0; antT += dt * 3; if (pauseLeft <= 0) paused = 2; }
    if (paused === 2) v = CENT.dashSpeed * S; // after the stop it hurries off
    v *= mult;
    // steer: a slow wander, pulled back toward the target
    wiggle += dt;
    const want = Math.atan2(ty - hy, tx - hx);
    let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    turn += ((Math.sin(wiggle * 0.9) * 0.9 + Math.sin(wiggle * 2.3) * 0.4) * 1.1 + d * 1.6 - turn) * Math.min(1, dt * 2.5);
    if (v > 0) heading += turn * dt;
    hx += Math.cos(heading) * v * dt; hy += Math.sin(heading) * v * dt;
    dist += v * dt;
    const last = trail[trail.length - 1];
    if (Math.hypot(hx - last[0], hy - last[1]) > 1.5) { trail.push([hx, hy]); if (trail.length > 1200) trail.shift(); }
    // gone once the tail is off screen
    if (paused === 2 && bodyPoints().every(off)) done = true; // every segment gone (a big one can span the screen)
    if (t > 40) done = true;
  }
  const off = (p) => { const m = 60 * S; return p.x < -m || p.x > W + m || p.y < -m || p.y > H + m; };
  // the body: points spaced `gap` apart along the trail behind the head
  function bodyPoints() {
    const pts = [{ x: hx, y: hy }];
    let need = gap, i = trail.length - 1, px = hx, py = hy;
    while (pts.length <= CENT.segs && i > 0) {
      const [qx, qy] = trail[i - 1];
      const d = Math.hypot(qx - px, qy - py);
      if (d >= need) { const f = need / d; px += (qx - px) * f; py += (qy - py) * f; pts.push({ x: px, y: py }); need = gap; }
      else { need -= d; px = qx; py = qy; i--; }
    }
    while (pts.length <= CENT.segs) { const a = pts.at(-1); pts.push({ x: a.x - Math.cos(heading) * gap, y: a.y - Math.sin(heading) * gap }); }
    for (let k = 0; k < pts.length; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; pts[k].a = Math.atan2(a.y - b.y, a.x - b.x); }
    return pts;
  }
  function leg(x, y, a, side, k, n, scale) {
    // one leg: thigh out to the side, shin bending down and back; swings with a wave running front to back
    const ph = dist / (13.5 * S) - k * 0.55; // same stride at the faster speed
    const swing = Math.sin(ph) * 0.42, lift = Math.max(0, Math.cos(ph)) * 0.25;
    const base = a + side * (Math.PI / 2 + 0.28) - side * swing;
    const L1 = 9 * S * scale * (1 - lift), L2 = 11 * S * scale;
    const kx = x + Math.cos(base) * L1, ky = y + Math.sin(base) * L1;
    const b2 = base + side * 0.75;
    const fx = kx + Math.cos(b2) * L2, fy = ky + Math.sin(b2) * L2;
    ctx.strokeStyle = "#1e0e07"; ctx.lineWidth = 2.6 * S * scale; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = n; ctx.lineWidth = 1.6 * S * scale; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = "#2a0d04"; ctx.beginPath(); ctx.arc(kx, ky, 1.3 * S * scale, 0, 7); ctx.fill();
  }
  function draw() {
    const pts = bodyPoints();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // soft shadow under it
    ctx.save(); ctx.translate(3 * S, 5 * S); ctx.filter = `blur(${4 * S}px)`; ctx.fillStyle = "rgba(0,0,0,.5)";
    for (const p of pts) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 8 * S, 8 * S, 0, 0, 7); ctx.fill(); }
    ctx.restore(); ctx.filter = "none";
    // legs (tail end first, so the front sits on top)
    for (let k = pts.length - 1; k >= 1; k--) {
      const p = pts[k], last = k === pts.length - 1;
      const col = `hsl(${30 + (k % 2) * 4}, 45%, ${32 - k * 0.3}%)` // darker, less saturated (Jason);
      if (last) { // the long trailing legs
        for (const sd of [-1, 1]) { const a = p.a + Math.PI + sd * 0.35; ctx.strokeStyle = col; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + Math.cos(a) * 14 * S, p.y + Math.sin(a) * 14 * S, p.x + Math.cos(a + sd * 0.25) * 30 * S, p.y + Math.sin(a + sd * 0.25) * 30 * S); ctx.stroke(); }
      } else { leg(p.x, p.y, p.a, -1, k, col, 1); leg(p.x, p.y, p.a, 1, k + 0.5, col, 1); }
    }
    // body plates, tail to head: dark reddish brown, a lighter stripe across each plate's back edge, glossy top light
    for (let k = pts.length - 1; k >= 1; k--) {
      const p = pts[k], w = (k > pts.length - 4 ? 6.2 - (k - pts.length + 4) * 0.9 : 7.2) * S, l = gap * 0.72;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      const g = ctx.createLinearGradient(0, -w, 0, w);
      g.addColorStop(0, "#110805"); g.addColorStop(0.3, "#3a1a10"); g.addColorStop(0.5, "#4e2516"); g.addColorStop(0.7, "#32160d"); g.addColorStop(1, "#0d0604");
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-l, -w, l * 2, w * 2, w * 0.55); ctx.fill();
      ctx.fillStyle = "rgba(170,120,80,.25)"; ctx.fillRect(-l, -w * 0.85, l * 0.28, w * 1.7); // the joint band
      ctx.fillStyle = "rgba(240,220,200,.16)"; ctx.beginPath(); ctx.ellipse(l * 0.1, -w * 0.35, l * 0.6, w * 0.18, 0, 0, 7); ctx.fill(); // shine
      ctx.restore();
    }
    // head: forcipules (fangs), head plate, antennae
    const h = pts[0], a = h.a;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
    ctx.strokeStyle = "#1a0602"; ctx.lineWidth = 2.4 * S;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(2 * S, sd * 4 * S); ctx.quadraticCurveTo(11 * S, sd * 6 * S, 12 * S, sd * 1.2 * S); ctx.stroke(); }
    const hg = ctx.createRadialGradient(1 * S, -2 * S, 1, 0, 0, 9 * S); hg.addColorStop(0, "#5e2c18"); hg.addColorStop(1, "#1a0905");
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(1 * S, 0, 8 * S, 7.5 * S, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#7a5638"; ctx.lineWidth = 1.3 * S;
    for (const sd of [-1, 1]) {
      const tw = Math.sin(antT * (sd > 0 ? 7 : 5.5) + sd) * 0.25 + Math.sin(antT * 13) * 0.08;
      ctx.beginPath(); ctx.moveTo(6 * S, sd * 3 * S);
      const a1 = sd * (0.45 + tw), a2 = sd * (0.25 + tw * 1.6);
      const mx = 6 * S + Math.cos(a1) * 18 * S, my = sd * 3 * S + Math.sin(a1) * 18 * S;
      ctx.quadraticCurveTo(mx, my, mx + Math.cos(a2) * 16 * S, my + Math.sin(a2) * 16 * S); ctx.stroke();
    }
    ctx.restore();
  }
  return { step, draw, get done() { return done; } };
}

export function crawlCentipede() {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9850";
  ctx = cv.getContext("2d");
  document.body.append(cv);
  resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  addEventListener("resize", resize);
  resize();
  const c = centipede();
  return new Promise((ok) => {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.step(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (c.done) { removeEventListener("resize", resize); cv.remove(); ok(); return; }
      c.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
