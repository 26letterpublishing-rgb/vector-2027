// Save failsafes (Jason, 2026-12-04: "I don't want to have a 6 hour session with several Milestone awards
// and item purchases suddenly revert back to hour 2"). The GM's campaign already saves to this browser on
// every change; snapshots are extra copies of it, kept in IndexedDB (room for many, unlike localStorage):
// one every 15 minutes and one after each Milestone. The last 24 timed ones are kept, and Milestone ones
// for the whole session. Restoring writes a snapshot back and reloads the page.

import { CLOCK_KEY, clockMs } from "../engine/playclock.js";

const DB = "vector-snapshots";
const STORE = "snaps";
export const SNAP_EVERY_MS = 15 * 60 * 1000;
export const SNAP_KEEP = 24;
export const BACKUP_EVERY_MS = 4 * 60 * 60 * 1000; // "only do backup reminders every 4 hours"
// Kept with the room's own keys: the GM's NPCs and Command Window bonus (shared by every room).
const SHARED_KEYS = ["vector.npcs", "vector.commandWindowBonus"];

// Every localStorage key of this room (vector.roster.CODE, vector.inbox.CODE...) plus the shared ones.
export function roomData(code, storage = globalThis.localStorage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && (key.endsWith(`.${code}`) || SHARED_KEYS.includes(key)) && !key.startsWith("vector.lastBackup.")) data[key] = storage.getItem(key);
  }
  return data;
}

// Which snapshots to drop: timed ones past the newest SNAP_KEEP; Milestone ones from earlier sessions.
export function snapshotsToDrop(list, session) {
  const timed = list.filter((s) => s.reason !== "milestone").sort((a, b) => b.at - a.at);
  return [
    ...timed.slice(SNAP_KEEP),
    ...list.filter((s) => s.reason === "milestone" && s.session !== session),
  ].map((s) => s.id);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("no IndexedDB"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = work(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(out?.result ?? out); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

// This room's snapshots, newest first (without their data).
export async function listSnapshots(code) {
  const all = await tx("readonly", (s) => s.getAll());
  return (all || []).filter((s) => s.code === code).sort((a, b) => b.at - a.at);
}

// host: the GM's LobbyHost. reason: "timed" | "milestone" | "end". keep: a snapshot not to drop (the one about to be restored).
export async function takeSnapshot(host, reason = "timed", keep = null) {
  if (!host?.code) return null;
  const snap = {
    id: `${host.code}-${Date.now()}`,
    code: host.code,
    at: Date.now(),
    reason,
    session: host.clock?.session || 0,
    milestones: host.milestones || 0,
    party: Object.keys(host.characters || {}).length,
    data: roomData(host.code),
  };
  try {
    await tx("readwrite", (s) => s.put(snap));
    const drop = snapshotsToDrop(await listSnapshots(host.code), snap.session).filter((id) => id !== keep);
    if (drop.length) await tx("readwrite", (s) => { for (const id of drop) s.delete(id); });
    return snap;
  } catch { return null; } // private browsing or storage blocked: the normal saves still run
}

// The snapshot's data with its play clock paused at the moment it was taken (a running clock would add all the time since).
export function pausedClock(snap) {
  const key = CLOCK_KEY(snap.code);
  if (!snap.data[key]) return snap.data;
  try {
    const clock = JSON.parse(snap.data[key]);
    return { ...snap.data, [key]: JSON.stringify({ ...clock, totalMs: clockMs(clock, snap.at), runningSince: null }) };
  } catch { return snap.data; }
}

export async function restoreSnapshot(id) {
  const snap = await tx("readonly", (s) => s.get(id));
  if (!snap?.data) return false;
  // What the room got since then goes too (the Black Market opened, say), and the play clock stops where it was.
  for (const key of Object.keys(roomData(snap.code))) if (!(key in snap.data) && !SHARED_KEYS.includes(key)) localStorage.removeItem(key);
  const data = pausedClock(snap);
  for (const [key, value] of Object.entries(data)) {
    try { localStorage.setItem(key, value); } catch { return false; }
  }
  return true;
}

// The 4-hour "Save a backup file?" reminder: when the last file was saved (or hosting began).
const backupKey = (code) => `vector.lastBackup.${code}`;
export function lastBackup(code) { return Number(localStorage.getItem(backupKey(code))) || 0; }
export function markBackup(code, at = Date.now()) { try { localStorage.setItem(backupKey(code), String(at)); } catch { /* storage blocked */ } }
