// A coin toss worked out with real physics (Jason, 2026-12-31): a stiff disc thrown up, tumbling, that hits a hard
// glossy table on its rim, bounces, sometimes spins on its edge, and rattles down flat. Lengths are in coin radii.
// The whole toss is worked out before it is shown, so the sound can be made from the same hits.
// Which face ends up on top is NOT decided here: a coin is the same both ways up, so ui/coinflip.js puts the face the
// toss asked for on the side that lands up. Every path stays a real one, and heads stays exactly as likely as it should.
export const HALF = 0.07;            // half the coin's thickness
export const STEP = 1 / 4000;        // seconds per physics step
export const FRAME = 20;             // steps between kept poses (200 a second)
const G = 38, K = 160000, ZETA = 0.3, C = 2 * ZETA * Math.sqrt(K), MU = 0.16;
const I3 = 0.5, I1 = 0.25 + (4 * HALF * HALF) / 12; // mass 1: round its own axis, and round a line across it

// start: { up, spin: [x, y, z], normal: [x, y, z] } → { frames: Float32Array (x, y, z, qx, qy, qz, qw)*, force, time, … } or null if it takes too long.
export function simulate(start, { maxTime = 7.5 } = {}) {
  let px = 0, py = 1.3, pz = 0, vx = start.drift?.[0] || 0, vy = start.up, vz = start.drift?.[1] || 0;
  let [wx, wy, wz] = start.spin;
  let [qx, qy, qz, qw] = fromUp(start.normal);
  const frames = [], force = [], slip = [];
  let firstHit = -1, edge = 0, hits = 0, calm = 0, touchingBefore = false, far = 0, top = py;
  const steps = Math.round(maxTime / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (i % FRAME === 0) frames.push(px, py, pz, qx, qy, qz, qw);
    // the coin's axis (its local y)
    const nx = 2 * (qx * qy - qw * qz), ny = 1 - 2 * (qx * qx + qz * qz), nz = 2 * (qy * qz + qw * qx);
    let fx = 0, fy = -G, fz = 0, tx = 0, ty = 0, tz = 0, sumN = 0, sumSlip = 0;
    const level = Math.sqrt(Math.max(0, 1 - ny * ny)); // 0 flat, 1 on edge
    if (py - level - HALF * Math.abs(ny) < 0.001) {
      // Downhill along the face, and across it: the rim's lowest spot, and two more a third of the way round (they only
      // touch once it lies nearly flat).
      let ax, ay, az;
      if (level > 1e-7) { ax = (ny * nx) / level; ay = -level; az = (ny * nz) / level; } else { ax = 1; ay = 0; az = 0; }
      const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
      for (const side of [HALF, -HALF]) for (let k = 0; k < 3; k += 1) {
        const co = COS[k], si = SIN[k];
        const rx = side * nx + co * ax + si * bx, ry = side * ny + co * ay + si * by, rz = side * nz + co * az + si * bz;
        const deep = -(py + ry);
        if (deep <= 0) continue;
        const ux = vx + wy * rz - wz * ry, uy = vy + wz * rx - wx * rz, uz = vz + wx * ry - wy * rx;
        const N = Math.max(0, K * deep - C * uy);
        const s = Math.hypot(ux, uz), f = (-MU * N) / Math.max(s, 0.25), gx = f * ux, gz = f * uz;
        fx += gx; fy += N; fz += gz;
        tx += ry * gz - rz * N; ty += rz * gx - rx * gz; tz += rx * N - ry * gx;
        sumN += N; sumSlip += N * s;
      }
    }
    const touching = sumN > 0;
    if (i % 2 === 0) { force.push(sumN); slip.push(sumN ? sumSlip / sumN : 0); }
    if (touching && !touchingBefore) { hits += 1; if (firstHit < 0) firstHit = i * STEP; }
    touchingBefore = touching;
    // turning: torque → spin, in the coin's own frame (two inertias)
    const L3 = wx * nx + wy * ny + wz * nz;               // spin round its own axis
    const cx = wy * nz - wz * ny, cy = wz * nx - wx * nz, cz = wx * ny - wy * nx; // w × n
    const k3 = (I3 - I1) * L3;
    const mx = tx + k3 * -cx * 1, my = ty + k3 * -cy, mz = tz + k3 * -cz; // minus w × (I w) = -(I3-I1)L3 (w × n)
    const mn = mx * nx + my * ny + mz * nz;
    wx += STEP * ((mx - mn * nx) / I1 + (mn * nx) / I3);
    wy += STEP * ((my - mn * ny) / I1 + (mn * ny) / I3);
    wz += STEP * ((mz - mn * nz) / I1 + (mn * nz) / I3);
    vx += STEP * fx; vy += STEP * fy; vz += STEP * fz;
    if (firstHit >= 0) { // what the table and the air take away; more as it gets close to flat
      const loss = 1 - STEP * (level > 0.9 ? 1 : 2.2 + 1.9 / (1 + (level * 6) ** 2)); wx *= loss; wy *= loss; wz *= loss;
    }
    px += STEP * vx; py += STEP * vy; pz += STEP * vz;
    const hx = 0.5 * STEP * wx, hy = 0.5 * STEP * wy, hz = 0.5 * STEP * wz;
    const ox = qx, oy = qy, oz = qz, ow = qw;
    qx = ox + hx * ow + hy * oz - hz * oy; qy = oy + hy * ow + hz * ox - hx * oz; qz = oz + hz * ow + hx * oy - hy * ox; qw = ow - hx * ox - hy * oy - hz * oz;
    const l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw); qx *= l; qy *= l; qz *= l; qw *= l;
    if (py > top) top = py;
    if (firstHit >= 0) {
      if (level > 0.85 && py < 1.12 && Math.abs(wy) > 7) edge += STEP; // spinning on its edge
      far = Math.max(far, Math.hypot(px, pz));
      if (!(py < 30)) return null;
      calm = level < 0.012 && Math.abs(vy) < 0.25 && Math.abs(wx) + Math.abs(wz) < 1.2 ? calm + 1 : 0;
      if (calm > 300) return { frames: new Float32Array(frames), force: new Float32Array(force), slip: new Float32Array(slip), time: i * STEP, firstHit, edge, hits, far, top, up: ny > 0 ? 1 : -1, end: [px, py, pz, qx, qy, qz, qw] };
    }
  }
  return null;
}
const COS = [1, -0.5, -0.5], SIN = [0, Math.sqrt(3) / 2, -Math.sqrt(3) / 2];
function fromUp([x, y, z]) { // the turn that takes straight up to this direction
  const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
  if (y < -0.9999) return [1, 0, 0, 0];
  const w = 1 + y, k = 1 / Math.hypot(z, w, x);
  return [z * k, 0, -x * k, w * k];
}

// One way to throw it. wild 0: end over end. wild 1: the spin stands up more, the throws that can land spinning.
export function throwOf(random, wild) {
  const r = (a, b) => a + (b - a) * random(), turn = r(0, Math.PI * 2), c = Math.cos(turn), s = Math.sin(turn);
  const lean = wild ? r(0.75, 1.45) : r(-0.25, 0.25); // how far the spin's axis is lifted off level
  const fast = (wild ? r(24, 36) : r(25, 34)) * (random() < 0.5 ? -1 : 1);
  const axis = [Math.cos(lean) * c, Math.sin(lean), Math.cos(lean) * s];
  // the coin's face lies along that axis, so it goes end over end round it, with a little wobble
  const side = r(0, Math.PI * 2), e = [-s, 0, c], f = [-Math.sin(lean) * c, Math.cos(lean), -Math.sin(lean) * s], wob = r(-0.12, 0.12);
  const normal = [0, 1, 2].map((i) => Math.cos(side) * e[i] + Math.sin(side) * f[i] + wob * axis[i]);
  return { up: r(23, 26), spin: axis.map((a) => a * fast), normal, drift: [r(-0.8, 0.8), r(-0.8, 0.8)] };
}

// A throw worth showing. spinning: it lands on its edge and spins like a top before it falls (about 3 tosses in 10*).
// The whole path is then turned and moved on the table, so it ends in the middle with the picture the right way up
// (a little crooked): the same toss, seen from another side.
export const EDGE_SPIN = 0.3;
export function goodToss(random = Math.random, spinning = random() < EDGE_SPIN) {
  let best = null;
  for (let i = 0; i < 60 && !best; i += 1) {
    const t = simulate(throwOf(random, spinning ? 1 : 0), { maxTime: 6 });
    if (t && (spinning ? t.edge > 0.65 && t.time < 5.6 && t.far < 3.6 : t.time < 4.2 && t.far < 2.6 && t.hits > 2)) best = t;
  }
  for (let i = 0; i < 40 && !best; i += 1) best = simulate(throwOf(random, 0), { maxTime: 7 });
  const [ex, , ez, x, y, z, w] = best.end;
  const ux = -(2 * (x * z + w * y)), uz = -(1 - 2 * (x * x + y * y)); // where the picture's top points (local -z)
  const turn = Math.atan2(ux, uz) + Math.PI + (random() - 0.5) * 0.5, yaw = -turn;
  const s = Math.sin(yaw / 2), c = Math.cos(yaw / 2), S = Math.sin(yaw), C2 = Math.cos(yaw), f = best.frames;
  for (let i = 0; i < f.length; i += 7) {
    const px = f[i] - ex, pz = f[i + 2] - ez; f[i] = px * C2 + pz * S; f[i + 2] = pz * C2 - px * S;
    const [a, b, d, e] = [f[i + 3], f[i + 4], f[i + 5], f[i + 6]];
    f[i + 3] = c * a + s * d; f[i + 4] = c * b + s * e; f[i + 5] = c * d - s * a; f[i + 6] = c * e - s * b;
  }
  return { ...best, spinning };
}
