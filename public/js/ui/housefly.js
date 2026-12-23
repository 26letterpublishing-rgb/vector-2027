// Housefly (Ghost Eyes hallucination #66, Jason 2026-12-16): "do the same thing for a housefly" (as the centipede).
// Approved on housefly-preview.html: "Make it's eyes black with a hint of greenish blue. Have the fly linger and pause
// longer", speed 2.25×, size 2.25×, "Darkness is 35% Push it".
// Seen from above. It zips in from off screen on a jittery path, lands, sits still, walks in short darting steps,
// rubs its front legs together, sits a while, hops to a second spot, does it again, then flies off*. Taps go through it.
const mult = 2.25, size = 2.25, dark = 0.35; // Jason's picks on the preview's sliders
let ctx = null, W = 0, H = 0, dpr = 1, resize = () => {};
const rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function housefly() {
  const S0 = Math.max(0.85, Math.min(1.3, Math.min(W, H) / 430));
  let S = S0 * size;
  const spot = () => ({ x: rand(0.18, 0.82) * W, y: rand(0.18, 0.75) * H });
  const offEdge = () => { const a = rand(0, Math.PI * 2), r = Math.hypot(W, H) * 0.65; return { x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r }; };
  const start = offEdge();
  let x = start.x, y = start.y, vx = 0, vy = 0, heading = 0, t = 0;
  // Jason: "Have the fly linger and pause longer" (it sits dead still in the "rest" steps)
  let plan = [{ do: "fly", to: spot() }, { do: "rest", sec: rand(1.5, 2.5) }, { do: "walk", n: Math.floor(rand(2, 4)) }, { do: "groom", sec: rand(2.5, 4) },
    { do: "rest", sec: rand(1.5, 3) }, { do: "walk", n: Math.floor(rand(1, 3)) }, { do: "rest", sec: rand(1, 2) },
    { do: "fly", to: spot(), hop: true }, { do: "rest", sec: rand(1.5, 3) }, { do: "walk", n: Math.floor(rand(1, 3)) }, { do: "groom", sec: rand(2, 3.5) },
    { do: "rest", sec: rand(1.5, 2.5) }, { do: "fly", to: offEdge(), away: true }];
  let cur = null, curT = 0, flying = false, walkPh = 0, groomPh = 0, wingPh = 0, done = false;
  let dart = null; // a walking dart: { fromX, fromY, toX, toY, dur, t } or a pause { wait }
  function next() {
    cur = plan.shift(); curT = 0;
    if (!cur) { done = true; return; }
    if (cur.do === "fly") { flying = true; if (cur.hop) { vx += Math.cos(heading) * 120 * S; vy += Math.sin(heading) * 120 * S; } }
    if (cur.do === "walk") { cur.left = cur.n; dart = { wait: rand(0.15, 0.4) }; }
  }
  next();
  function step(dt) {
    S = S0 * size; t += dt; curT += dt;
    if (!cur) return;
    if (cur.do === "fly") {
      wingPh += dt * 60;
      // fly toward the target with a jittery, zigzag path; slow down to land
      const dx = cur.to.x - x, dy = cur.to.y - y, d = Math.hypot(dx, dy);
      const top = (cur.hop ? 380 : 620) * S;
      const want = Math.min(top, d * 3.2 + (cur.away ? top : 0));
      const jit = cur.away ? 900 : Math.min(900, d * 6);
      vx += ((dx / (d || 1)) * want - vx) * Math.min(1, dt * 6) + rand(-1, 1) * jit * S * dt;
      vy += ((dy / (d || 1)) * want - vy) * Math.min(1, dt * 6) + rand(-1, 1) * jit * S * dt;
      x += vx * dt; y += vy * dt;
      const sp = Math.hypot(vx, vy);
      if (sp > 30 * S) heading += angDiff(heading, Math.atan2(vy, vx)) * Math.min(1, dt * 10);
      if (cur.away && (x < -60 || x > W + 60 || y < -60 || y > H + 60)) { done = true; return; }
      if (!cur.away && d < 2 * S && sp < 40 * S) { flying = false; vx = vy = 0; heading += rand(-0.6, 0.6); next(); }
      if (!cur.away && curT > 6) { x = cur.to.x; y = cur.to.y; flying = false; next(); }
      return;
    }
    if (cur.do === "walk") {
      if (dart.wait != null) {
        dart.wait -= dt;
        if (dart.wait <= 0) {
          if (cur.left-- <= 0) { next(); return; }
          // turn a bit, then dart forward (keep on screen)
          let a = heading + rand(-1.2, 1.2), L = rand(14, 38) * S;
          const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L;
          if (tx < 30 || tx > W - 30 || ty < 30 || ty > H - 30) a = Math.atan2(H / 2 - y, W / 2 - x);
          dart = { fromX: x, fromY: y, a0: heading, a, L, dur: L / (70 * S), t: 0 };
        }
        return;
      }
      dart.t += dt;
      const turn = Math.min(1, dart.t / 0.12);
      heading = dart.a0 + angDiff(dart.a0, dart.a) * turn;
      const f = Math.min(1, Math.max(0, (dart.t - 0.08) / dart.dur));
      const e = f * f * (3 - 2 * f);
      x = dart.fromX + Math.cos(dart.a) * dart.L * e; y = dart.fromY + Math.sin(dart.a) * dart.L * e;
      walkPh += dt * 28 * (f > 0 && f < 1 ? 1 : 0);
      if (f >= 1) dart = { wait: rand(0.7, 2) };
      return;
    }
    if (cur.do === "groom") { groomPh += dt * 16; if (curT >= cur.sec) next(); }
    if (cur.do === "rest" && curT >= cur.sec) next();
  }
  const draw = () => drawHousefly(ctx, { x, y, S, heading, air: flying, buzz: flying, walkPh, groomPh, wingPh, grooming: cur?.do === "groom" });
  return { step, draw, get done() { return done; } };
}

// The drawing, seen from above; +x is its front. air: off the ground (legs tucked, a soft shadow). buzz: wings going.
// (Also the fly in the Stats web, ui/webfly.js.)
export function drawHousefly(ctx, { x, y, S, heading, air = false, buzz = false, walkPh = 0, groomPh = 0, wingPh = 0, grooming = false }) {
  function legs(rubbing) {
    ctx.strokeStyle = "#0c0c0c"; ctx.lineCap = "round"; ctx.lineJoin = "round";
    // [base x, base y, knee angle, length] per side; tripod gait: legs 0,2 of one side move with leg 1 of the other
    const L = [[3, 2.2, -0.55, 1.0], [0.5, 2.6, 0.05, 1.05], [-2.4, 2.4, 0.7, 1.25]];
    for (const sd of [-1, 1]) L.forEach(([bx, by, ang, len], i) => {
      const tri = (i % 2 === 0) === (sd > 0) ? 1 : -1;
      let sw = air ? 0.35 : Math.sin(walkPh) * 0.28 * tri;
      let a = (Math.PI / 2 + ang + sw) * sd;
      let reach = (air ? 0.75 : 1) * len;
      if (i === 0 && rubbing) { a = sd * (0.25 + Math.sin(groomPh) * 0.12); reach = 0.85; } // front legs rubbing together
      const kx = bx * S + Math.cos(a) * 5.5 * S * reach, ky = by * S * sd + Math.sin(a) * 5.5 * S * reach;
      const b2 = a + sd * (i === 0 ? -0.5 : i === 2 ? 0.5 : 0.1) * (rubbing && i === 0 ? -1.4 : 1);
      const fx = kx + Math.cos(b2) * 6 * S * reach, fy = ky + Math.sin(b2) * 6 * S * reach;
      ctx.lineWidth = 1.3 * S; ctx.beginPath(); ctx.moveTo(bx * S, by * S * sd); ctx.lineTo(kx, ky); ctx.stroke();
      ctx.lineWidth = 0.9 * S; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    });
  }
  function wing(sd, open, alpha) {
    ctx.save(); ctx.rotate(sd * open); ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, 0, -15 * S, 0);
    g.addColorStop(0, "rgba(190,190,200,.55)"); g.addColorStop(1, "rgba(150,160,175,.3)");
    ctx.fillStyle = g; ctx.strokeStyle = "rgba(40,40,45,.5)"; ctx.lineWidth = 0.5 * S;
    ctx.beginPath(); ctx.moveTo(1 * S, 0.5 * S * sd); ctx.quadraticCurveTo(-6 * S, 5.5 * S * sd, -15 * S, 3.2 * S * sd); ctx.quadraticCurveTo(-17 * S, 0.8 * S * sd, -12 * S, -0.2 * S * sd); ctx.quadraticCurveTo(-5 * S, -0.6 * S * sd, 1 * S, 0.5 * S * sd); ctx.fill(); ctx.stroke();
    // veins
    ctx.strokeStyle = "rgba(30,30,35,.35)"; ctx.lineWidth = 0.4 * S;
    for (const k of [0.8, 2, 3.2]) { ctx.beginPath(); ctx.moveTo(0, 0.5 * S * sd); ctx.quadraticCurveTo(-7 * S, k * 1.1 * S * sd, -14 * S, k * 0.75 * S * sd); ctx.stroke(); }
    ctx.restore();
  }
    const lift = air ? 1 : 0;
    // shadow: tight when it's standing, soft and further off while it flies
    ctx.save(); ctx.translate(x + (3 + lift * 9) * S, y + (4 + lift * 14) * S); ctx.rotate(heading);
    ctx.filter = `blur(${(1.5 + lift * 3) * S}px)`; ctx.fillStyle = `rgba(0,0,0,${air ? 0.25 : 0.5})`;
    ctx.beginPath(); ctx.ellipse(-2 * S, 0, 9 * S, 4.2 * S, 0, 0, 7); ctx.fill(); ctx.restore(); ctx.filter = "none";
    ctx.save(); ctx.translate(x, y); ctx.rotate(heading);
    legs(grooming);
    // wings: folded back in a V when standing, a fast blur when flying
    if (buzz) { for (let k = 0; k < 5; k++) { const o = 0.35 + 0.9 * (0.5 + 0.5 * Math.sin(wingPh + k * 1.2)); for (const sd of [-1, 1]) wing(sd, o, 0.32); } }
    // abdomen: grey and black checkered, slight shine
    const ab = ctx.createRadialGradient(-6 * S, -1.5 * S, 0.5, -6 * S, 0, 6.5 * S);
    ab.addColorStop(0, "#6b6a66"); ab.addColorStop(0.6, "#3a3936"); ab.addColorStop(1, "#141413");
    ctx.fillStyle = ab; ctx.beginPath(); ctx.ellipse(-6 * S, 0, 6.3 * S, 4.4 * S, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.45)";
    for (const [px, py] of [[-4, -1.8], [-7.5, 1.6], [-4, 1.8], [-7.5, -1.6], [-10, 0]]) { ctx.beginPath(); ctx.ellipse(px * S, py * S, 1.4 * S, 1.1 * S, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = "rgba(200,180,140,.12)"; ctx.beginPath(); ctx.ellipse(-6 * S, -1.6 * S, 3.5 * S, 1 * S, 0, 0, 7); ctx.fill();
    if (!buzz) { wing(-1, 0.22, 1); wing(1, 0.22, 1); }
    // thorax: grey with four dark stripes, bristly
    ctx.fillStyle = "#4d4c48"; ctx.beginPath(); ctx.ellipse(1.4 * S, 0, 4.3 * S, 3.5 * S, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(10,10,10,.75)"; ctx.lineWidth = 0.75 * S;
    for (const k of [-1.9, -0.65, 0.65, 1.9]) { ctx.beginPath(); ctx.moveTo(-1.8 * S, k * S); ctx.lineTo(4.6 * S, k * 0.8 * S); ctx.stroke(); }
    ctx.fillStyle = "#151514";
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; ctx.fillRect(1.4 * S + Math.cos(a) * 3.9 * S, Math.sin(a) * 3.1 * S, 0.5 * S, 0.5 * S); }
    // head with the big red-brown eyes
    ctx.fillStyle = "#2a2a28"; ctx.beginPath(); ctx.ellipse(6.4 * S, 0, 2.2 * S, 3.4 * S, 0, 0, 7); ctx.fill();
    for (const sd of [-1, 1]) {
      const eg = ctx.createRadialGradient(6.6 * S, sd * 1.9 * S - 0.6 * S, 0.3, 6.4 * S, sd * 2 * S, 2.2 * S);
      eg.addColorStop(0, "#1f4a4a"); eg.addColorStop(0.45, "#0b1a1c"); eg.addColorStop(1, "#020404"); // black with a hint of greenish blue (Jason)
      ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(6.4 * S, sd * 1.95 * S, 2.1 * S, 1.9 * S, sd * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(150,235,225,.45)"; ctx.beginPath(); ctx.arc(6.9 * S, sd * 1.5 * S, 0.45 * S, 0, 7); ctx.fill();
    }
    ctx.restore();
}

export function buzzAround() {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9850;filter:brightness(${1 - dark})`;
  ctx = cv.getContext("2d");
  document.body.append(cv);
  resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  addEventListener("resize", resize);
  resize();
  const f = housefly();
  return new Promise((ok) => {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000) * mult; last = now;
      // small sub-steps so fast speeds stay smooth
      const n = Math.ceil(dt / 0.016); for (let i = 0; i < n && !f.done; i++) f.step(dt / n);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (f.done) { removeEventListener("resize", resize); cv.remove(); ok(); return; }
      f.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
