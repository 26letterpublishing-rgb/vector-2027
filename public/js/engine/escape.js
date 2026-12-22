// Vector: Escape the Network, the small side-scrolling game (hallucination #87; Jason, 2026-12-22): its rules, its level and
// its prizes, which are real. The picture and the sound: ui/escape.js. In a room the GM's computer gives the prizes.
import { giveYomi } from "./blackmarket.js";

// The rules, without any drawing. Units are tiles and seconds; y goes down. Everything that moves depends only on the time
// since the try began, so every try plays the same and can be learned.
export const GAME = { lives: 3, seconds: 60, karma: 3, firstTry: 3, dt: 1 / 120 }; // "a first try bonus of +3 karma" (Jason)
export const worth = (lives) => lives * GAME.karma + (lives === GAME.lives ? GAME.firstTry : 0);
export const P = { w: 0.64, h: 0.84, run: 8, accel: 70, airAccel: 48, stop: 80, airStop: 26, g: 48, jump: 17.6, cut: 0.45, fall: 18, slide: 4.5, wallX: 8.2, wallY: 16.2, lock: 0.13, coyote: 0.1, buffer: 0.13 };
export const SEEN = 0.12; // seconds in a camera's light before it has you
export const LEVEL = (() => {
  const W = 112, H = 20, g = new Uint8Array(W * H); // 1 solid, 2 a tile that gives way, 3 a secret pocket (looks solid until found)
  const box = (x0, x1, y0, y1, v = 1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * W + x] = v; };
  box(0, 0, 0, 19);                                  // the left wall
  box(1, 12, 16, 19); box(9, 12, 15, 15);            // start
  box(16, 26, 16, 19); box(20, 22, 0, 8); box(20, 22, 13, 13); // camera 1, and a ledge to hide under
  box(30, 41, 16, 19);                               // past the first drone
  box(33, 35, 0, 12); box(39, 41, 8, 15);            // the shaft: up, off the walls
  box(44, 46, 9, 9, 2); box(49, 51, 10, 10, 2); box(54, 72, 10, 19); // tiles that give way
  box(56, 72, 0, 4); box(59, 61, 7, 7); box(67, 69, 7, 7); // a corridor: two cameras, a ledge under each
  box(73, 85, 17, 19); box(76, 85, 0, 11);           // the drop, and a drone below
  box(88, 90, 15, 15, 2); box(93, 95, 13, 13, 2); box(98, 111, 11, 19); // the climb out
  box(101, 105, 0, 4); box(102, 104, 8, 8); box(111, 111, 0, 10);
  // "The areas that have invisible walls, add secret pockets there that give +2 Yomi tokens" (Jason): at the top of each climb
  const secrets = [[34, 34.75, 2], [76, 77.25, 2], [84, 84.75, 6], [104, 104.75, 0]].map(([x, tx, yomi]) => { box(x, x + 1, 1, 2, 3); return { x, yomi, at: [tx, 2.45] }; }); // the third: 6; the last, above the Karma: a personal Milestone (Jason)
  const deg = Math.PI / 180;
  return { W, H, g, secrets, start: [3, 16 - P.h / 2], karma: [108.5, 10],
    // at, where it looks (90 = straight down), how far it swings, seconds a sweep, where in the sweep it starts, reach
    cams: [
      { x: 21.5, y: 9.1, look: 90 * deg, swing: 40 * deg, every: 3.6, phase: 0, reach: 8.2, half: 11 * deg },
      { x: 60.5, y: 5.1, look: 90 * deg, swing: 48 * deg, every: 3.2, phase: 0, reach: 6.4, half: 11 * deg },
      { x: 68.5, y: 5.1, look: 90 * deg, swing: 48 * deg, every: 3.2, phase: Math.PI, reach: 6.4, half: 11 * deg },
      { x: 103.5, y: 5.1, look: 90 * deg, swing: 46 * deg, every: 3, phase: 1, reach: 7.2, half: 11 * deg },
    ],
    // from, to, seconds there and back, where it starts
    drones: [
      { a: [28.5, 9], b: [28.5, 16], every: 2.4, phase: 0 },
      { a: [44, 5.6], b: [52.5, 5.6], every: 3.4, phase: 2 },
      { a: [78, 16.2], b: [84, 16.2], every: 3, phase: 0 },
      { a: [96.9, 6], b: [96.9, 13], every: 2.6, phase: 3 },
    ] };
})();
export const camAngle = (c, t) => c.look + c.swing * Math.sin((t / c.every) * 2 * Math.PI + c.phase);
export const droneAt = (d, t) => { const k = (1 - Math.cos((t / d.every) * 2 * Math.PI + d.phase)) / 2; return [d.a[0] + (d.b[0] - d.a[0]) * k, d.a[1] + (d.b[1] - d.a[1]) * k]; };
export const newTry = () => ({ t: 0, x: LEVEL.start[0], y: LEVEL.start[1], vx: 0, vy: 0, ground: false, wall: 0, sinceGround: 9, sinceWall: 9, lastWall: 0, buffer: 9, held: false, lock: 0, rising: false, seen: 0, face: 1, going: {}, got: [], end: null });
export const tileAt = (s, x, y) => {
  if (x < 0 || x >= LEVEL.W) return 1;
  if (y < -1) return 1; // the top of the screen: nobody climbs out over the walls
  if (y < 0) y = 0;
  if (y >= LEVEL.H) return 0;
  const i = y * LEVEL.W + x, v = LEVEL.g[i];
  if (v === 3) return 0;
  return v === 2 && s.going[i] !== undefined && s.t - s.going[i] > 0.5 ? 0 : v;
};
const hits = (s, x, y) => { // the tile the player's box is in, if any
  for (let ty = Math.floor(y - P.h / 2); ty <= Math.floor(y + P.h / 2 - 1e-6); ty++) for (let tx = Math.floor(x - P.w / 2); tx <= Math.floor(x + P.w / 2 - 1e-6); tx++) if (tileAt(s, tx, ty)) return [tx, ty];
  return null;
};
// How far a line gets before a wall stops it.
export function ray(s, x, y, a, reach) {
  const dx = Math.cos(a), dy = Math.sin(a);
  for (let d = 0.15; d < reach; d += 0.15) if (tileAt(s, Math.floor(x + dx * d), Math.floor(y + dy * d))) return d;
  return reach;
}
export function inLight(s, c, grow = 0) {
  const a = camAngle(c, s.t);
  for (const [ox, oy] of [[0, 0], [-0.2, -0.28], [0.2, -0.28], [-0.2, 0.3], [0.2, 0.3]]) {
    const dx = s.x + ox - c.x, dy = s.y + oy - c.y, d = Math.hypot(dx, dy);
    if (d > c.reach + grow) continue;
    const to = Math.atan2(dy, dx), off = Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a)));
    if (off < c.half + grow * 0.12 && ray(s, c.x, c.y, to, d) >= d - 0.16) return true;
  }
  return false;
}
// One step. input: { dir: -1 | 0 | 1, jump: held or not }. grow makes everything catch from further off (for testing).
export function step(s, input, dt = GAME.dt, grow = 0) {
  if (s.end) return null;
  let ev = null;
  s.t += dt; s.lock -= dt; s.sinceGround += dt; s.sinceWall += dt; s.buffer += dt;
  if (input.jump && !s.held) s.buffer = 0;
  const letGo = !input.jump && s.held;
  s.held = input.jump;
  const dir = s.lock > 0 ? 0 : input.dir;
  if (dir) { s.face = dir; const a = (s.ground ? P.accel : P.airAccel) * (s.vx * dir < 0 ? 1.6 : 1) * dt; s.vx = Math.max(-P.run, Math.min(P.run, s.vx + dir * a)); }
  else if (s.lock <= 0) { const a = (s.ground ? P.stop : P.airStop) * dt; s.vx = Math.abs(s.vx) <= a ? 0 : s.vx - Math.sign(s.vx) * a; }
  if (s.buffer < P.buffer) {
    if (s.sinceGround < P.coyote) { s.vy = -P.jump; s.buffer = 9; s.sinceGround = 9; s.rising = true; ev = "jump"; }
    else if (s.sinceWall < P.coyote) { s.vy = -P.wallY; s.vx = -s.lastWall * P.wallX; s.face = -s.lastWall; s.lock = P.lock; s.buffer = 9; s.sinceWall = 9; s.rising = true; ev = "wall"; }
  }
  if (letGo && s.rising && s.vy < 0) { s.vy *= P.cut; s.rising = false; }
  if (s.vy >= 0) s.rising = false;
  s.vy = Math.min(P.fall, s.vy + P.g * dt);
  if (s.wall && s.vy > P.slide && input.dir === s.wall) s.vy = P.slide;
  // sideways, then up or down
  s.x += s.vx * dt; s.wall = 0;
  let h = hits(s, s.x, s.y);
  if (h) { const right = s.vx > 0; s.x = right ? h[0] - P.w / 2 - 1e-4 : h[0] + 1 + P.w / 2 + 1e-4; s.vx = 0; }
  s.y += s.vy * dt;
  const was = s.ground; s.ground = false;
  h = hits(s, s.x, s.y);
  if (h) {
    if (s.vy > 0) { s.y = h[1] - P.h / 2 - 1e-4; s.ground = true; s.sinceGround = 0; if (!was && s.vy > 6) ev ||= "land"; } else s.y = h[1] + 1 + P.h / 2 + 1e-4;
    s.vy = 0;
  }
  if (!s.ground) for (const d of [1, -1]) { const w = hits(s, s.x + d * 0.08, s.y); if (w && w[0] > 0 && w[0] < LEVEL.W) { s.wall = d; s.lastWall = d; s.sinceWall = 0; } }
  if (s.ground) for (const ox of [-0.25, 0.25]) { const tx = Math.floor(s.x + ox), ty = Math.floor(s.y + P.h / 2 + 0.1), i = ty * LEVEL.W + tx; if (LEVEL.g[i] === 2 && s.going[i] === undefined) { for (let k = tx; LEVEL.g[ty * LEVEL.W + k] === 2; k--) s.going[ty * LEVEL.W + k] = s.t; for (let k = tx + 1; LEVEL.g[ty * LEVEL.W + k] === 2; k++) s.going[ty * LEVEL.W + k] = s.t; ev ||= "give"; } }
  LEVEL.secrets.forEach((q, i) => { if (!s.got.includes(i) && Math.abs(s.x - q.at[0]) < 0.75 && Math.abs(s.y - q.at[1]) < 0.8) { s.got.push(i); ev = "secret"; } });
  // caught?
  let lit = null;
  for (const c of LEVEL.cams) if (Math.abs(c.x - s.x) < c.reach + 1 && inLight(s, c, grow)) lit = c;
  s.seen = lit ? s.seen + dt : Math.max(0, s.seen - dt * 2); s.by = lit || s.by;
  if (s.seen > SEEN) s.end = "camera";
  for (const d of LEVEL.drones) { const [x, y] = droneAt(d, s.t); if (Math.abs(x - s.x) < 0.42 + P.w / 2 - 0.08 + grow && Math.abs(y - s.y) < 0.24 + P.h / 2 - 0.08 + grow) s.end = "drone"; }
  if (s.y > LEVEL.H + 1) s.end = "fall";
  if (Math.abs(s.x - LEVEL.karma[0]) < 0.85 && Math.abs(s.y - LEVEL.karma[1]) < 1) s.end = "karma";
  return s.end || ev;
}

// ---- The prizes ----
export const MILESTONE_SECRET = LEVEL.secrets.length - 1; // the one above the Karma
// Give character c what they just got. id: which game (each prize counts once a game). secret: a pocket's number; lives: they
// escaped with that many left. Returns { text (for the GM's Inbox), milestone (the caller gives it) }, or null.
export function applyEscapePrize(c, { id, secret = null, lives = null } = {}) {
  const game = Math.floor(Number(id));
  if (!c || !(game > 0) || game > 1e15) return null;
  const had = c.escapeGame?.id === game ? c.escapeGame : { id: game, got: [], won: false };
  if (secret != null) {
    const q = Number.isInteger(secret) ? LEVEL.secrets[secret] : null;
    if (!q || had.got.includes(secret)) return null;
    c.escapeGame = { ...had, got: [...had.got, secret] };
    if (secret === MILESTONE_SECRET) return { text: "a personal Milestone, hidden in the game", milestone: true };
    return { text: `+${q.yomi} Yomi, hidden in the game (now ${giveYomi(c, q.yomi)})`, milestone: false };
  }
  if (!Number.isInteger(lives) || lives < 1 || lives > GAME.lives || had.won) return null;
  c.escapeGame = { ...had, won: true };
  c.karma = (c.karma || 0) + worth(lives);
  return { text: `+${worth(lives)} Karma for getting out${lives === GAME.lives ? " on the first try" : ` with ${lives} ${lives === 1 ? "life" : "lives"} left`} (now ${c.karma})`, milestone: false };
}

// ---- When it plays ----
// It waits in the ghost clock for the next Begin Session. w = { session: the number last seen, due, and a game that was cut
// short: id, lives, left (seconds), got (pockets) }. Returns the new one.
export function watchSession(w, session) {
  const n = Math.max(0, Math.floor(Number(session) || 0));
  if (!w) return { session: n, due: false }; // only sessions from here on
  return { ...w, session: n, due: Boolean(w.due) || n > w.session };
}
