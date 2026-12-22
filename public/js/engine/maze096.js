// 096 (hallucinations #88 and #89; Jason, 2026-12-22): the rules of the maze, its made-up leaderboard, and the Karma in it, which
// is real. "There is no escape. 096 will always kill the player, but a high score will display for how long you survived."
// The pictures and the sound: ui/maze096.js. In a room the GM's computer gives the Karma.

// The rules, without any drawing. Tiles and seconds. 0 floor, 1 wall.
export const N = 21, RULES = { walk: 2.7, back: 0.8, body: 0.2, catch: 0.62, wakes: 6, freeze: 1, karma: 5, eyes: 5, eyeBack: 14, shots: 6 };
// "It gets faster and faster as time progresses" (Jason): t = seconds since it woke. It passes the player's own speed after
// about 70 seconds and never stops gaining, so nobody gets away.
export const pace = (t) => 1.5 + t * 0.012 + (t / 95) ** 3 * 0.9;
export const idx = (x, y) => y * N + x, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function makeMaze(rng) {
  const g = new Uint8Array(N * N).fill(1), stack = [[1, 1]]; g[idx(1, 1)] = 0;
  const cell = (x, y) => x > 0 && y > 0 && x < N - 1 && y < N - 1;
  while (stack.length) {
    const [x, y] = stack.at(-1), next = DIRS.filter(([dx, dy]) => cell(x + dx * 2, y + dy * 2) && g[idx(x + dx * 2, y + dy * 2)]);
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = next[Math.floor(rng() * next.length)]; g[idx(x + dx, y + dy)] = 0; g[idx(x + dx * 2, y + dy * 2)] = 0; stack.push([x + dx * 2, y + dy * 2]);
  }
  // No dead ends: every one is opened into a loop, so there is always another way to run.
  for (let y = 1; y < N; y += 2) for (let x = 1; x < N; x += 2) {
    const shut = DIRS.filter(([dx, dy]) => cell(x + dx * 2, y + dy * 2) && g[idx(x + dx, y + dy)]), open = DIRS.filter(([dx, dy]) => !g[idx(x + dx, y + dy)]).length;
    if (shut.length && (open === 1 || rng() < 0.08)) { const [dx, dy] = shut[Math.floor(rng() * shut.length)]; g[idx(x + dx, y + dy)] = 0; }
  }
  return g;
}
export function distances(g, x, y) { // steps from (x, y) to every tile
  const d = new Int16Array(N * N).fill(-1), q = [idx(x, y)]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) for (const k of [1, -1, N, -N]) { const j = q[i] + k; if (!g[j] && d[j] < 0) { d[j] = d[q[i]] + 1; q.push(j); } }
  return d;
}
export const floors = (g) => [...g.keys()].filter((i) => !g[i]);
export function newRun(rng = Math.random, coins = RULES.karma) { // coins: how much of the Karma is still there
  const g = makeMaze(rng), start = [1 + 2 * Math.floor(rng() * 10), 1 + 2 * Math.floor(rng() * 10)], d = distances(g, ...start);
  const far = floors(g).filter((i) => (i % N) % 2 && Math.floor(i / N) % 2).sort((a, b) => d[b] - d[a])[Math.floor(rng() * 4)];
  const open = DIRS.find(([dx, dy]) => !g[idx(start[0] + dx, start[1] + dy)]);
  const s = { g, t: 0, x: start[0] + 0.5, y: start[1] + 0.5, a: Math.atan2(open[1], open[0]), m: { x: (far % N) + 0.5, y: Math.floor(far / N) + 0.5, to: null, frozen: 0, awake: false }, d, at: idx(...start), items: [], karma: 0, gun: 0, froze: 0, rng, end: false };
  const spots = floors(g).filter((i) => d[i] > 3).sort(() => rng() - 0.5);
  for (let i = 0; i < coins; i++) s.items.push(put("karma", spots.pop()));
  for (let i = 0; i < RULES.eyes; i++) s.items.push(put("eye", spots.pop()));
  s.items.push(put("gun", spots.filter((i) => d[i] < 16).pop() ?? spots.pop()));
  return s;
}
const put = (kind, i) => ({ kind, x: (i % N) + 0.5, y: Math.floor(i / N) + 0.5, gone: 0 });
const wallAt = (g, x, y) => x < 0 || y < 0 || x >= N || y >= N || g[idx(Math.floor(x), Math.floor(y))] === 1;
function slide(s, dx, dy) {
  const r = RULES.body, hit = (x, y) => wallAt(s.g, x - r, y - r) || wallAt(s.g, x + r, y - r) || wallAt(s.g, x - r, y + r) || wallAt(s.g, x + r, y + r);
  if (!hit(s.x + dx, s.y)) s.x += dx; if (!hit(s.x, s.y + dy)) s.y += dy;
}
export function sees(g, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1); for (let i = 1; i < n; i++) if (wallAt(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false; return true; }
// How far off it is on foot (what the ears go by).
export const footDistance = (s) => { const straight = Math.hypot(s.m.x - s.x, s.m.y - s.y), steps = s.d[idx(Math.floor(s.m.x), Math.floor(s.m.y))]; return Math.max(straight, steps - 0.7); };
// One step. input: { fwd, side (each -1 to 1), turn (radians) }. Returns what happened: ["wakes", "karma", "eye", "gun", "caught"].
export function step(s, input, dt) {
  const ev = []; if (s.end) return ev;
  s.t += dt; s.a += input.turn || 0;
  let f = input.fwd || 0, r = input.side || 0; const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const v = RULES.walk * dt * (f < 0 ? RULES.back : 1), ca = Math.cos(s.a), sa = Math.sin(s.a);
  s.moved = Math.hypot(f, r); slide(s, (ca * f - sa * r) * v, (sa * f + ca * r) * v);
  const at = idx(Math.floor(s.x), Math.floor(s.y)); if (at !== s.at) { s.at = at; s.d = distances(s.g, Math.floor(s.x), Math.floor(s.y)); }
  for (const it of s.items) {
    if (it.gone) { if (it.kind === "eye" && s.t - it.gone > RULES.eyeBack) { const spots = floors(s.g).filter((i) => s.d[i] > 5 && !s.items.some((o) => !o.gone && idx(Math.floor(o.x), Math.floor(o.y)) === i)); Object.assign(it, put("eye", spots[Math.floor(s.rng() * spots.length)])); } continue; }
    if (Math.hypot(it.x - s.x, it.y - s.y) > 0.5) continue;
    it.gone = s.t; ev.push(it.kind);
    if (it.kind === "karma") s.karma += 1; if (it.kind === "gun") s.gun = RULES.shots; if (it.kind === "eye") { s.m.frozen = RULES.freeze; s.froze += 1; }
  }
  const m = s.m;
  if (!m.awake) { if (s.t >= RULES.wakes || footDistance(s) < 3) { m.awake = true; m.since = s.t; ev.push("wakes"); } }
  else if (m.frozen > 0) m.frozen -= dt;
  else {
    let go = pace(s.t - m.since) * dt; m.speed = go / dt;
    for (let i = 0; i < 6 && go > 1e-6; i++) {
      const steps = s.d[idx(Math.floor(m.x), Math.floor(m.y))];
      if (steps <= 1 && sees(s.g, m.x, m.y, s.x, s.y)) m.to = [s.x, s.y];
      else if (!m.to || Math.hypot(m.to[0] - m.x, m.to[1] - m.y) < 1e-4 || m.direct) {
        const mx = Math.floor(m.x), my = Math.floor(m.y); let best = null;
        for (const [dx, dy] of DIRS) { const e = s.d[idx(mx + dx, my + dy)]; if (e >= 0 && (best === null || e < best[0])) best = [e, mx + dx + 0.5, my + dy + 0.5]; }
        const c = [mx + 0.5, my + 0.5]; m.to = m.direct && Math.hypot(c[0] - m.x, c[1] - m.y) > 1e-4 ? c : [best[1], best[2]];
      }
      m.direct = steps <= 1;
      const d = Math.hypot(m.to[0] - m.x, m.to[1] - m.y); if (d < 1e-6) { m.to = null; if (steps <= 1) break; continue; }
      const k = Math.min(1, go / d); m.x += (m.to[0] - m.x) * k; m.y += (m.to[1] - m.y) * k; go -= d * k;
    }
    if (Math.hypot(m.x - s.x, m.y - s.y) < RULES.catch) { s.end = true; ev.push("caught"); }
  }
  return ev;
}
// ---- The leaderboard: all made up (Jason: "The leaderboard is made up and the player will place on the leaderboard on the hundreds") ----
const NAMES = ["xXOPjohnsonXx", "GhostEye69", "dont_look_back", "NullPointerNeil", "CartMartKyle", "xX_Stability0_Xx", "Bootsy_Collider", "mom_said_no", "RunnerUp404", "HexDaddy", "ihave12INT", "Definitely_A_PC", "LootGoblin2081", "SniperNoSniping", "PuckLord", "grandma_ATB", "crit_happens", "AFK_and_alive", "TinyAntSquisher", "Sir_Dodges_A_Lot", "0xDEADBEEF", "wall_hugger", "BigReverence", "karmaKaren", "NotTheNetwork", "left_or_right", "WhyIsItCrying", "screamqueen_77", "DroneDad", "pls_buff_running", "gary", "TurnedAround1x", "sprint_only", "ShoelacesUntied", "HidUnderDesk", "MilestoneMitch", "zzz_player2", "VectorVictor", "Tony", "l00ked_at_it", "MazeRunnerUp", "gun_does_nothing", "peekaboo", "FiveMoreMinutes", "coldhands", "it_saw_me_first"];
const TOP = [["xXOPjohnsonXx", 1096.96], ["GhostEye69", 1021.4], ["NotTheNetwork", 960.96]];
// Places go by time: 100th survived 6 minutes, 999th 8 seconds; longer is always better, and nobody leaves the hundreds.
export const placeOf = (t) => Math.max(103, Math.min(997, Math.ceil(100 + (899 * Math.log(t / 360)) / Math.log(8 / 360))));
export function leaderboard(t, name, rng = Math.random) {
  const place = placeOf(t), pool = NAMES.slice(3).filter((n) => n !== "NotTheNetwork").sort(() => rng() - 0.5), rows = [];
  for (let p = place - 2; p <= place + 2; p++) { const k = p - place; rows.push(k ? { place: p, name: pool.pop(), t: Math.max(0, k < 0 ? t + (-k - 0.5 + rng() * 0.4) * Math.max(0.1, t * 0.006) : t - (k - 0.5 + rng() * 0.4) * Math.max(0.1, t * 0.006)) } : { place: p, name, t, you: true }); }
  return { place, top: TOP.map(([n, s], i) => ({ place: i + 1, name: n, t: s })), rows };
}

// ---- What's real ----
// id: which game. coin: 1 to 5, each counts once a game. caught: how long they lasted (seconds), once. Returns { text } (text: for
// the GM's Inbox, when it's over) or null.
export function applyMazePrize(c, { id, coin = null, caught = null, place = 0 } = {}) {
  const game = Math.floor(Number(id));
  if (!c || !(game > 0) || game > 1e15) return null;
  const had = c.mazeGame?.id === game ? c.mazeGame : { id: game, got: [], done: false };
  if (coin != null) {
    if (!Number.isInteger(coin) || coin < 1 || coin > RULES.karma || had.done || had.got.includes(coin)) return null;
    c.mazeGame = { ...had, got: [...had.got, coin] };
    c.karma = (c.karma || 0) + 1;
    return { text: "" };
  }
  const t = Number(caught);
  if (caught == null || !(t >= 0) || t > 36000 || had.done) return null;
  c.mazeGame = { ...had, done: true };
  return { text: `was caught by 096 after ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")} (place ${placeOf(t)})${had.got.length ? ` and kept ${had.got.length} Karma from the maze (now ${c.karma})` : ""}` };
}
