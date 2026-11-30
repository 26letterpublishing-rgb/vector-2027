// The GM's inbox (Jason, 2026-11-29: "The GM can also send and receive
// messages through it. Later on when we add rest, players will be able to
// request a rest. That will add an inbox notification with 'approve/deny'.").
// Plain data, kept per room by LobbyHost. Each entry:
//   { id, at, kind, from, fromName, to, toName, text, unread,
//     request?: { action, label, status: "pending" | "approved" | "denied" },
//     check?:   { attr, skill, total, results, unchecked } }
// kind: "message" (either way), "self-check" (a player's own roll), "request".
// from / to: a playerId or "gm" ("all" for a message to everyone).
export const INBOX_MAX = 200;
export const INBOX_TEXT_MAX = 400;
export const INBOX_KINDS = ["message", "self-check", "request"];

const str = (v, n) => String(v ?? "").slice(0, n);

export function inboxEntry({ kind = "message", from, fromName = "", to, toName = "", text = "", request = null, check = null, unread }) {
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
  if (request) e.request = { action: str(request.action, 40), label: str(request.label, 120), status: ["approved", "denied"].includes(request.status) ? request.status : "pending", ...(Number.isFinite(Number(request.hours)) && request.hours != null ? { hours: Number(request.hours) } : {}) };
  if (check) e.check = { attr: str(check.attr, 4), skill: str(check.skill, 40), total: Number(check.total) || 0, results: Array.isArray(check.results) ? check.results.slice(0, 12).map(Number) : [], ...(check.unchecked ? { unchecked: true } : {}), ...(check.typed ? { typed: true } : {}) };
  return e;
}

// A stored inbox, never trusted as-is (it comes from localStorage or a file).
export function cleanInbox(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && typeof e === "object" && e.id).slice(-INBOX_MAX).map((e) => ({
    ...inboxEntry(e), id: str(e.id, 40), at: Number(e.at) || 0, unread: Boolean(e.unread),
  }));
}

export function addToInbox(list, entry) {
  return [...list, entry].slice(-INBOX_MAX);
}

export const unreadCount = (list) => list.filter((e) => e.unread).length;
