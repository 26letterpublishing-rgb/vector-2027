// Ants (Ghost Eyes hallucination #86, Jason 2026-12-22): "Ants. Tiny ants. At first one then 3 then dozens. They are small
// enough that its difficult to tell they have a walking animation." Approved on ants-preview.html.
// *The first ant finds a way across the screen, stopping to feel about; the three follow the same trail; then the dozens
// walk it both ways, some straying. Ants that meet stop for a moment. "tapping one kills it" (Jason): the tap still
// reaches the game underneath*. Silent*.
const ANT = { len: 6.5, speed: 40 }; // px, px a second
const many = 60;
let ctx = null, W = 0, H = 0, dpr = 1;
const rand = (a, b) => a + Math.random() * (b - a);
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// The trail: from just off one edge, wandering through the middle, to just off another. A point every 2 px.
function makeTrail() {
  const m = 16, side = Math.floor(Math.random() * 4);
  const edge = (s) => { const f = rand(0.15, 0.7); return s === 0 ? [-m, H * f] : s === 1 ? [W + m, H * f] : s === 2 ? [W * f, -m] : [W * f, H + m]; };
  const a = edge(side), b = edge(Math.random() < 0.7 ? side ^ 1 : (side + 2) % 4), mid = [];
  for (const f of [0.22, 0.42, 0.62, 0.82]) {
    const x = a[0] + (b[0] - a[0]) * f + rand(-0.2, 0.2) * W, y = a[1] + (b[1] - a[1]) * f + rand(-0.14, 0.14) * H;
    mid.push([Math.max(W * 0.08, Math.min(W * 0.92, x)), Math.max(H * 0.08, Math.min(H * 0.86, y))]);
  }
  const p = [a, a, ...mid, b, b], fine = [];
  for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < 60; k++) {
    const t = k / 60, q = (n) => 0.5 * (2 * p[i][n] + (p[i + 1][n] - p[i - 1][n]) * t + (2 * p[i - 1][n] - 5 * p[i][n] + 4 * p[i + 1][n] - p[i + 2][n]) * t * t + (3 * p[i][n] - p[i - 1][n] - 3 * p[i + 1][n] + p[i + 2][n]) * t * t * t);
    fine.push([q(0), q(1)]);
  }
  fine.push(b);
  const out = [fine[0]];
  let need = 2;
  for (let i = 1; i < fine.length; i++) {
    let [x, y] = fine[i - 1]; const [bx, by] = fine[i];
    for (;;) { const d = Math.hypot(bx - x, by - y); if (d < need) { need -= d; break; } x += (bx - x) * need / d; y += (by - y) * need / d; out.push([x, y]); need = 2; }
  }
  out.push(b);
  return out;
}

function ants() {
  const trail = makeTrail(), end = (trail.length - 1) * 2;
  const at = (s) => { const i = Math.max(0, Math.min(trail.length - 2, Math.floor(s / 2))), a = trail[i], b = trail[i + 1]; return { x: a[0], y: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const pace = Math.max(1, end / 1100); // *a big computer screen: quicker, so it lasts about as long as on a phone
  const list = [], smudges = [], waiting = [];
  let t = 0, stage = 0, done = false;
  // dir 1: along the trail; -1: back. scout: the very first one.
  function add(dir, o = {}) {
    const s = dir > 0 ? 0 : end, p = at(s);
    list.push({ s, dir, x: p.x + rand(-3, 3), y: p.y + rand(-3, 3), a: p.a + (dir > 0 ? 0 : Math.PI), v: rand(0.85, 1.2), lane: rand(-1, 1), wob: rand(0, 9), wf: rand(0.7, 1.5), ph: rand(0, 6), big: 2 ** rand(-1, 1) /* "randomize their sizes from x2 to x.5" */, shade: rand(-4, 5),
      stop: 0, nextStop: rand(1.5, 5), met: 0, stray: 0, flee: 0, ...o });
  }
  const start = (n) => {
    stage = n;
    if (n === 1) add(1, { scout: true, v: 1, lane: 0.2, nextStop: 1.5 });
    if (n === 2) for (let i = 0; i < 3; i++) waiting.push({ t: t + i * rand(0.7, 1.3), dir: 1 });
    if (n === 3) for (let i = 0; i < many; i++) waiting.push({ t: t + 22 * Math.pow(i / many, 0.75) + rand(0, 0.6), dir: i > 6 && Math.random() < 0.4 ? -1 : 1 }); // a few, then more and more
  };
  function step(dt) {
    t += dt;
    if (stage === 0) start(1);
    if (stage === 1 && (!list.length || list[0].s > end * 0.72)) start(2);
    if (stage === 2 && !waiting.length && (!list.some((n) => !n.scout) || list.filter((n) => !n.scout).every((n) => n.s > end * 0.55))) start(3);
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].t <= t) { add(waiting[i].dir); waiting.splice(i, 1); }
    for (const n of list) {
      n.wob += dt; n.met -= dt;
      const base = ANT.speed * n.v * pace;
      let v = base, want = n.a, quick = 7;
      if (n.stop > 0) { n.stop -= dt; v = 0; n.a += Math.sin(n.wob * 9) * 1.6 * dt; }        // standing, feeling about
      else if (n.flee > 0) { n.flee -= dt; v = base * 3; want = n.a + rand(-1, 1) * 0.9; if (n.flee <= 0) n.stray = rand(2, 4); }
      else if (n.stray > 0) { // off the trail, casting about in loops
        n.stray -= dt; v = base * 0.9;
        want = n.a + (Math.sin(n.wob * 1.7 * n.wf) + Math.sin(n.wob * 4.1)) * 0.9;
        if (n.x < 14 || n.x > W - 14 || n.y < 14 || n.y > H - 14) want = Math.atan2(H / 2 - n.y, W / 2 - n.x);
        if (n.stray <= 0) { // back to the nearest part of the trail
          let best = 1e9; for (let i = 0; i < trail.length; i += 4) { const d = Math.hypot(trail[i][0] - n.x, trail[i][1] - n.y); if (d < best) { best = d; n.s = i * 2; } }
        }
      } else {
        n.nextStop -= dt;
        if (n.nextStop <= 0) {
          n.nextStop = n.scout ? rand(1.2, 3.2) : rand(4, 14);
          n.stop = n.scout ? rand(0.3, 1.1) : rand(0.1, 0.5);
          if (Math.random() < (n.scout ? 0.35 : 0.12) && n.s > 60 && n.s < end - 60) { n.stop = 0; n.stray = rand(1.2, n.scout ? 2.6 : 5); }
        }
        const ahead = at(n.s + n.dir * 12), off = (n.lane * 3.2 + Math.sin(n.wob * n.wf * 2.2) * (n.scout ? 5 : 2));
        const tx = ahead.x - Math.sin(ahead.a) * off, ty = ahead.y + Math.cos(ahead.a) * off, d = Math.hypot(tx - n.x, ty - n.y);
        want = Math.atan2(ty - n.y, tx - n.x) + Math.sin(n.wob * 11 * n.wf) * 0.16; quick = 9;
        if (d < 26) n.s += n.dir * v * dt; // (further off: walk back to it first)
      }
      n.a += turnTo(n.a, want) * Math.min(1, dt * quick * pace);
      n.x += Math.cos(n.a) * v * dt; n.y += Math.sin(n.a) * v * dt; n.ph += v * dt;
      if ((n.dir > 0 ? n.s >= end - 4 : n.s <= 4 && n.age > 2) || n.x < -40 || n.x > W + 40 || n.y < -40 || n.y > H + 40) n.gone = true;
      n.age = (n.age || 0) + dt;
    }
    // Two that meet head on: a touch of the antennae, then on past each other.
    if (stage === 3) for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) {
      const a = list[i], b = list[k];
      if (a.dir === b.dir || a.met > 0 || b.met > 0 || a.flee > 0 || b.flee > 0) continue;
      if (Math.abs(a.x - b.x) < 6 && Math.abs(a.y - b.y) < 6) { a.met = b.met = rand(2, 5); if (Math.random() < 0.6) a.stop = b.stop = rand(0.12, 0.35); }
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) list.splice(i, 1);
    for (let i = smudges.length - 1; i >= 0; i--) if ((smudges[i].left -= dt) <= 0) smudges.splice(i, 1);
    if (stage === 3 && !waiting.length && !list.length && !smudges.length) done = true;
    if (t > 180) done = true;
  }
  // "tapping one kills it" (Jason): the nearest ant within a fingertip (*22 px) is squashed; *the others close by run.
  function touch(x, y) {
    const near = (n) => Math.hypot(n.x - x, n.y - y);
    const hit = list.reduce((best, n) => (near(n) < (best ? near(best) : 22) ? n : best), null);
    if (hit) { smudges.push({ x: hit.x, y: hit.y, a: hit.a, big: hit.big, left: 6 }); list.splice(list.indexOf(hit), 1); }
    for (const n of list) if (near(n) < 70) { n.a = Math.atan2(n.y - y, n.x - x) + rand(-0.4, 0.4); n.flee = rand(0.5, 1.1); n.stop = 0; n.stray = 0; }
    return !!hit;
  }
  function draw() {
    ctx.lineCap = "round";
    for (const m of smudges) {
      const L = ANT.len * m.big; ctx.save(); ctx.globalAlpha = Math.min(1, m.left / 2); ctx.translate(m.x, m.y); ctx.rotate(m.a);
      ctx.fillStyle = "#4a2a18"; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.5, L * 0.26, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "#5d3820"; ctx.lineWidth = L * 0.07; ctx.beginPath(); for (const [p, q] of [[-0.2, -0.5], [0.15, -0.55], [0.3, 0.45], [-0.3, 0.5]]) { ctx.moveTo(p * L * 0.5, 0); ctx.lineTo(p * L, q * L); } ctx.stroke(); ctx.restore();
    }
    for (const n of list) {
      const L = ANT.len * n.big, lt = 34 + n.shade;
      ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.a);
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.ellipse(-L * 0.02, L * 0.12, L * 0.52, L * 0.2, 0, 0, 7); ctx.fill(); // its shadow
      // Six legs, three and three in turn (as ants walk), a stride about its own length
      ctx.strokeStyle = `hsl(22, 42%, ${lt - 5}%)`; ctx.lineWidth = Math.max(0.35, L * 0.06); ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const sd = k % 2 ? 1 : -1, row = k >> 1, sw = Math.sin(n.ph / L * 6.3 + ((k + row) % 2 ? Math.PI : 0)) * 0.13;
        const root = L * (0.12 - row * 0.09), reach = L * ([0.34, 0.02, -0.36][row] + sw);
        ctx.moveTo(root, 0); ctx.lineTo((root + reach) / 2 + L * 0.04, sd * L * 0.26); ctx.lineTo(root + reach * 0.9, sd * L * 0.4);
      }
      const f = Math.sin(n.wob * (n.stop > 0 ? 16 : 9)) * 0.05; // antennae
      ctx.moveTo(L * 0.4, 0); ctx.lineTo(L * 0.52, -L * 0.13); ctx.lineTo(L * 0.7, -L * (0.12 + f)); ctx.moveTo(L * 0.4, 0); ctx.lineTo(L * 0.52, L * 0.13); ctx.lineTo(L * 0.7, L * (0.12 - f));
      ctx.stroke();
      ctx.fillStyle = `hsl(20, 46%, ${lt - 9}%)`; ctx.beginPath(); ctx.ellipse(-L * 0.31, 0, L * 0.21, L * 0.145, 0, 0, 7); ctx.fill(); // the back end
      ctx.fillStyle = `hsl(22, 50%, ${lt}%)`; ctx.beginPath(); ctx.ellipse(L * 0.05, 0, L * 0.16, L * 0.08, 0, 0, 7); ctx.fill();      // the middle
      ctx.beginPath(); ctx.ellipse(L * 0.32, 0, L * 0.12, L * 0.105, 0, 0, 7); ctx.fill();                                            // the head
      ctx.fillStyle = "rgba(255,225,195,.28)"; ctx.beginPath(); ctx.ellipse(-L * 0.33, -L * 0.05, L * 0.09, L * 0.035, 0, 0, 7); ctx.fill(); // a glint
      ctx.restore();
    }
  }
  return { step, draw, touch, get done() { return done; } };
}

export function antsMarch() {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9850";
  ctx = cv.getContext("2d");
  document.body.append(cv);
  const resize = () => { dpr = Math.min(3, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  addEventListener("resize", resize);
  resize();
  const all = ants();
  const tap = (e) => { all.touch(e.clientX, e.clientY); };
  addEventListener("pointerdown", tap, true);
  return new Promise((ok) => {
    let last = performance.now();
    const over = () => { removeEventListener("resize", resize); removeEventListener("pointerdown", tap, true); cv.remove(); ok(); };
    const frame = (now) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      all.step(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (all.done) { over(); return; }
      all.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
