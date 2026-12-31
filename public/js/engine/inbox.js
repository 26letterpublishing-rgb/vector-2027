// The GM's inbox (Jason, 2026-11-29: "The GM can also send and receive
// messages through it. Later on when we add rest, players will be able to
// request a rest. That will add an inbox notification with 'approve/deny'.").
// Plain data, kept per room by LobbyHost. Each entry:
//   { id, at, kind, from, fromName, to, toName, text, unread,
//     request?: { action, label, status: "pending" | "approved" | "denied" },
//     check?:   { attr, skill, total, results, unchecked } }
// kind: "message" (either way), "self-check" (a player's own roll), "request".
// from / to: a playerId or "gm" ("all" for a message to everyone, "several" for a few).
export const INBOX_MAX = 200;
export const INBOX_TEXT_MAX = 400;
export const INBOX_KINDS = ["message", "self-check", "request", "drop", "network", "item-use", "hallucination", "hack", "unlock"]; // unlock: a player unlocked Null (2026-12-11) // hallucination: Ghost Eyes (2026-12-06); hack: Signal Hunter (2026-12-07)

const str = (v, n) => String(v ?? "").slice(0, n);

// Pictures and PDFs the GM sends through the inbox (Jason, 2026-12-04: "images and PDFs", no video or
// audio), up to 10 MB, kept by the server while it runs. keep: "pin" stays; "auto" (the default) leaves
// everyone's inbox at End Session.
export const FILE_MAX = 10 * 1024 * 1024;
export const FILE_TYPES = { "image/png": "image", "image/jpeg": "image", "image/webp": "image", "image/gif": "image", "application/pdf": "pdf" };
export const fileKind = (type) => FILE_TYPES[String(type || "").toLowerCase()] || "";
export function cleanFile(f) {
  if (!f || typeof f !== "object" || !/^[a-zA-Z0-9_-]{6,40}$/.test(String(f.id || ""))) return null;
  return { id: String(f.id), name: str(f.name, 80), kind: f.kind === "pdf" ? "pdf" : "image", keep: f.keep === "pin" ? "pin" : "auto" };
}

export function inboxEntry({ kind = "message", from, fromName = "", to, toName = "", text = "", request = null, check = null, drop = null, file = null, net = null, use = null, unread }) {
  const e = {
    id: `ib-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    kind: INBOX_KINDS.includes(kind) ? kind : "message",
    from: str(from, 60), fromName: str(fromName, 60),
    to: str(to, 60), toName: str(toName, 60),
    text: str(text, INBOX_TEXT_MAX).trim(),
    // What the GM sent is read already; what arrives is new.
    unread: unread ?? from !== "gm",
  };
  // The Network (engine/networktasks.js): a broken chain of events waits for the GM's choice.
  if (net && net.kind === "chain") e.net = { kind: "chain", chainId: str(net.chainId, 60), step: Number(net.step) || 0, pid: str(net.pid, 60), ...(["continued", "ended"].includes(net.done) ? { done: net.done } : {}) };
  if (request) e.request = { action: str(request.action, 40), label: str(request.label, 120), status: ["approved", "denied"].includes(request.status) ? request.status : "pending", ...(request.taskId ? { taskId: str(request.taskId, 60) } : {}), ...(Number.isFinite(Number(request.hours)) && request.hours != null ? { hours: Number(request.hours) } : {}) };
  // A Black Market order (engine/blackmarket.js): stage "schedule" (the GM
  // sets the drop) → "done"; stage "receive" (the player was told) → "done".
  if (drop) e.drop = { playerId: str(drop.playerId, 60), orderId: str(drop.orderId, 40), item: str(drop.item, 60), stage: ["schedule", "receive", "done"].includes(drop.stage) ? drop.stage : "done", ...(drop.time ? { time: str(drop.time, 60), place: str(drop.place, 120), minutes: Number(drop.minutes) || 0 } : {}),
    // The dealer, their honesty and what was rolled (the GM's eyes only), and the prefilled drop.
    ...(drop.dealer ? { dealer: str(drop.dealer, 40), honesty: str(drop.honesty, 12), outcome: str(drop.outcome, 12) } : {}),
    ...(drop.suggest ? { suggest: { time: str(drop.suggest.time, 60), place: str(drop.suggest.place, 120), minutes: Number(drop.suggest.minutes) || 0 } } : {}) };
  // A used item (engine/itemuse.js): what Undo needs. Made by the GM's own computer.
  if (use && typeof use === "object" && use.playerId) {
    try { const copy = JSON.parse(JSON.stringify(use)); if (JSON.stringify(copy).length < 20000) e.use = copy; } catch { /* leave it out */ }
  }
  const f = cleanFile(file);
  if (f) e.file = f;
  if (check) e.check = { attr: str(check.attr, 4), skill: str(check.skill, 40), total: Number(check.total) || 0, results: Array.isArray(check.results) ? check.results.slice(0, 12).map(Number) : [], ...(check.unchecked ? { unchecked: true } : {}), ...(check.typed ? { typed: true } : {}) };
  return e;
}

// A stored inbox, never trusted as-is (it comes from localStorage or a file).
export function cleanInbox(raw) {
  if (!Array.isArray(raw)) return [];
  return newest(raw.filter((e) => e && typeof e === "object" && e.id)).slice(-INBOX_MAX * 3).map((e) => ({
    ...inboxEntry(e), id: str(e.id, 40), at: Number(e.at) || 0, unread: Boolean(e.unread),
  }));
}

// Still waiting for the GM: these never fall off the end and Clear inbox keeps them.
export const stillWaiting = (e) => e?.request?.status === "pending" || ["schedule", "receive"].includes(e?.drop?.stage) || (e?.net?.kind === "chain" && !e.net.done);
const newest = (list) => {
  let over = list.length - INBOX_MAX;
  return over > 0 ? list.filter((e) => over <= 0 || stillWaiting(e) || (over -= 1, false)) : list;
};
export function addToInbox(list, entry) {
  return newest([...list, entry]);
}

export const unreadCount = (list) => list.filter((e) => e.unread).length;
