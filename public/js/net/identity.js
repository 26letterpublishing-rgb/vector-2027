// Player identity per browser tab.
//
// Each tab is its own person, so one computer can playtest a GM tab plus
// several player tabs. A tab keeps its id across reloads (sessionStorage).
// A brand-new tab reuses this browser's last id (localStorage), so a phone
// that closed its browser comes back as the same player, unless another
// open tab on this computer is already using that id. Tabs ask each other
// over a BroadcastChannel; a duplicated tab (which copies sessionStorage)
// also notices the original is alive and takes a fresh id.

const SESSION_KEY = "vector.playerId";
const LAST_KEY = "vector.playerId";
const ASK_MS = 150;

let claimed = null;
let channel = null;

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function openChannel() {
  if (channel || typeof BroadcastChannel === "undefined") return channel;
  channel = new BroadcastChannel("vector-player-ids");
  channel.onmessage = (event) => {
    // Answer "is anyone using X?" for the id this tab holds.
    if (event.data?.ask && claimed && event.data.ask === claimed) channel.postMessage({ taken: claimed, nonce: event.data.nonce });
  };
  return channel;
}

function inUseElsewhere(id) {
  const ch = openChannel();
  if (!ch || !id) return Promise.resolve(false);
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2);
    const onReply = (event) => {
      if (event.data?.taken === id && event.data.nonce === nonce) { ch.removeEventListener("message", onReply); resolve(true); }
    };
    ch.addEventListener("message", onReply);
    ch.postMessage({ ask: id, nonce });
    setTimeout(() => { ch.removeEventListener("message", onReply); resolve(false); }, ASK_MS);
  });
}

// Is this browser's remembered player already being played in another open tab?
export function lastPlayerInUse() {
  return inUseElsewhere(localStorage.getItem(LAST_KEY));
}

// Resolve (once per page) the id this tab plays as.
export async function claimPlayerId() {
  if (claimed) return claimed;
  let id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(LAST_KEY);
  if (!id || await inUseElsewhere(id)) id = newId();
  claimed = id;
  openChannel();
  sessionStorage.setItem(SESSION_KEY, id);
  localStorage.setItem(LAST_KEY, id);
  return id;
}

// A brand-new identity for this tab ("Join as new player"): the old one is
// left to its character in the room.
export function freshPlayerId() {
  claimed = newId();
  openChannel();
  sessionStorage.setItem(SESSION_KEY, claimed);
  localStorage.setItem(LAST_KEY, claimed);
  return claimed;
}

// The Newbie Room's player tab plays as the id the GM tab made for it (this
// tab only: the browser's remembered player isn't touched).
export function adoptPlayerId(id) {
  claimed = String(id).replace(/[^a-f0-9]/gi, "").slice(0, 40) || newId();
  openChannel();
  sessionStorage.setItem(SESSION_KEY, claimed);
  return claimed;
}

// This tab's player name: the tab's own, else the browser's last one.
export function tabPlayerName() {
  return sessionStorage.getItem("vector.playerName") || "";
}
export function lastPlayerName() {
  return sessionStorage.getItem("vector.playerName") || localStorage.getItem("vector.playerName") || "";
}
export function savePlayerName(name) {
  sessionStorage.setItem("vector.playerName", name);
  localStorage.setItem("vector.playerName", name);
}
