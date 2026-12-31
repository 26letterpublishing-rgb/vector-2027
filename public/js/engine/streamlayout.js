// The stream overlay's camera layout (stream-overlay.html). Jason, 2026-12-18: the GM picks 1 to 6 players and the
// windows resize to suit: "6 players would be two columns of 3. If only 1 or 2 players were joining, the overlay would
// adjust to make their windows larger."
export const STREAM_MAX = 6, STREAM_DEFAULT = 4;
export const PLATE_H = 64; // what's under each player's camera: gap, name, HP marks
export const GM_PLATE_H = 66;
const ROW_H = 92; // the height kept for it (Attributes were there until 2026-12-19): the cameras stay where the GMs lined them up
export const clampPlayers = (n) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v > 0 ? Math.min(STREAM_MAX, v) : STREAM_DEFAULT; };

// All cameras are 4:3. The players' side runs from x 1248 to 1908; 1080 tall.
const LEFT = 1248, RIGHT = 1908, H = 1080;
export const GM_SLOT = [24, 300, 648, 486];
const SHAPES = { // rows of [how many], camera width, gap between rows
  1: { rows: [1], w: 648, gap: 0 },
  2: { rows: [1, 1], w: 560, gap: 24 },
  3: { rows: [1, 1, 1], w: 328, gap: 18 },
  4: { rows: [2, 2], w: 320, gap: 60 },
  5: { rows: [2, 2, 1], w: 320, gap: 22 },
  6: { rows: [2, 2, 2], w: 320, gap: 22 },
};
// [x, y, width, height] for each player's camera, in order.
export function playerSlots(count) {
  const { rows, w, gap } = SHAPES[clampPlayers(count)], h = (w * 3) / 4, across = 20;
  const total = rows.length * (h + ROW_H) + (rows.length - 1) * gap;
  const top = rows.length === 1 ? GM_SLOT[1] : Math.round((H - total) / 2); // one player: level with the G.M.
  return rows.flatMap((n, r) => {
    const width = n * w + (n - 1) * across, x0 = Math.round((LEFT + RIGHT - width) / 2);
    return Array.from({ length: n }, (_, i) => [x0 + i * (w + across), top + r * (h + ROW_H + gap), w, h]);
  });
}

// The GM's choice, kept on the GM's computer (the lobby and the fight page share it).
const KEY = "vector.streamPlayers";
export function streamPlayers() { try { return clampPlayers(localStorage.getItem(KEY) || STREAM_DEFAULT); } catch { return STREAM_DEFAULT; } }
export function saveStreamPlayers(n) { try { localStorage.setItem(KEY, String(clampPlayers(n))); } catch { /* storage may be blocked */ } }
// Players who aren't on camera (Jason: "The GM can toggle their camera or their Vector ID image"): a list of player ids.
// Everyone starts on camera.
const ID_KEY = "vector.streamIds";
export function streamIds() { try { const l = JSON.parse(localStorage.getItem(ID_KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; } catch { return []; } }
export function setStreamId(playerId, on) {
  const list = streamIds().filter((x) => x !== playerId);
  if (on) list.push(playerId);
  try { localStorage.setItem(ID_KEY, JSON.stringify(list.slice(-60))); } catch { /* storage may be blocked */ }
}
// What the stream shows besides the cameras, the fight and its rolls (Jason, 2026-12-18: "Skill checks should definitely
// show", "Make everything we discussed"). The GM turns each on or off in Settings › Stream overlay.
export const STREAM_FEATURES = [
  { id: "checks", label: "Skill checks", on: true },
  { id: "self", label: "Self-checks (players start these themselves)", on: false },
  { id: "attributes", label: "Attributes", on: true },
  { id: "health", label: "Health", on: true },
  { id: "cards", label: "Cards and achievements", on: true },
  { id: "turn", label: "Glow on whoever is deciding", on: true },
  { id: "hits", label: "Critical hits and new records", on: true },
  { id: "deaths", label: "Death saves", on: true },
  { id: "party", label: "The party between fights", on: true },
  { id: "phones", label: "Phone icons", on: false }, // what each player has open (Jason, 2026-12-30: "off by default")
];
export function cleanStreamShow(raw) {
  return Object.fromEntries(STREAM_FEATURES.map((f) => [f.id, typeof raw?.[f.id] === "boolean" ? raw[f.id] : f.on]));
}
const SHOW_KEY = "vector.streamShow";
export function streamShow() { try { return cleanStreamShow(JSON.parse(localStorage.getItem(SHOW_KEY) || "null")); } catch { return cleanStreamShow(null); } }
export function setStreamShow(id, on) {
  try { localStorage.setItem(SHOW_KEY, JSON.stringify(cleanStreamShow({ ...streamShow(), [id]: Boolean(on) }))); } catch { /* storage may be blocked */ }
}
// What an open overlay is told.
export const streamSettings = () => ({ players: streamPlayers(), ids: streamIds(), show: streamShow() });
