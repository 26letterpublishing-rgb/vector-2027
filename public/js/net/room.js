// Multi-device rooms. The GM's browser runs the one true game (the Combat
// engine); phones are guests that mirror it and send their choices back.
// Transport: Server-Sent Events from server.js (no outside services).
//
// GM -> players messages
//   { type: "sync", state, events, seats }   ~30 times a second while anyone is connected
//   { type: "full", state, log, seats }      sent to a player when they connect
//   { type: "seat", seat, error }            answer to a join request
//   { type: "error", text }                  an intent the GM rejected
// Player -> GM messages
//   { type: "join", seat }                   take (or leave, seat: null) a fighter
//   { type: "intent", action, args }         a game action for the player's own fighter

import { serverDownText } from "./lobby.js";
import { streamSettings } from "../engine/streamlayout.js";
import { timeoutSignal, watchStream } from "./watchdog.js";

const SYNC_MS = 33;
// The duel's room is separate from the main-menu game room ("vector.host").
const DUEL_HOST_KEY = "vector.duelHost";

async function post(url, body) {
  let response;
  try { response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...timeoutSignal() }); }
  catch { throw Object.assign(new Error(serverDownText()), { offline: true }); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

export function snapshotOf(state) {
  const { log, ...rest } = state;
  return JSON.parse(JSON.stringify(rest));
}

// ------------------------------------------------------------------ GM ----
export class HostRoom {
  // onIntent(playerId, message) -> string|null (an error text for the player)
  constructor({ combat, onIntent, onChange, onOther, onReopen, storageKey = DUEL_HOST_KEY }) {
    this.storageKey = storageKey;
    this.combat = combat;
    this.onIntent = onIntent;
    this.onOther = onOther;
    this.onReopen = onReopen;
    this.onChange = onChange || (() => {});
    this.code = null;
    this.token = null;
    this.players = [];        // [{ id, name, online }]
    this.wentOff = {};        // player id -> when their phone dropped out
    this.watchers = 0;        // stream overlays watching (stream-overlay.html)
    this.seats = {};          // unitId -> playerId
    this.events = [];
    this.lastSync = 0;
    this.inFlight = false;
    this.status = "off";      // off | connecting | live | closed
    this.unloading = false;
    addEventListener("pagehide", () => { this.unloading = true; });
    combat.on((event) => { if (this.code) this.events.push(event); });
  }

  async host() {
    const saved = JSON.parse(sessionStorage.getItem(this.storageKey) || "null");
    if (saved) {
      this.code = saved.code;
      this.token = saved.token;
      this.seats = saved.seats || {};
    } else {
      const { code, gmToken } = await post("/api/room", {});
      this.code = code;
      this.token = gmToken;
    }
    this.save();
    this.connect();
  }

  // Run in an existing room (an encounter in the lobby's room), with seats
  // already given out: { unitId: playerId }. A reload keeps the seats.
  useRoom({ code, token, seats = {} }) {
    const saved = JSON.parse(sessionStorage.getItem(this.storageKey) || "null");
    this.code = code;
    this.token = token;
    this.seats = saved?.code === code ? saved.seats || seats : { ...seats };
    this.save();
    this.connect();
  }

  resumeIfHosting() {
    if (sessionStorage.getItem(this.storageKey)) this.host().catch(() => this.stop());
  }

  save() {
    sessionStorage.setItem(this.storageKey, JSON.stringify({ code: this.code, token: this.token, seats: this.seats }));
  }

  connect() {
    this.status = "connecting";
    this.onChange();
    this.source?.close();
    const source = new EventSource(`/api/room/${this.code}/stream?token=${encodeURIComponent(this.token)}`);
    this.source = source;
    this.dog ||= watchStream(() => { if (this.code && this.token && this.status !== "replaced" && this.status !== "closed" && !this.reopening) this.connect(); });
    this.dog.fresh();
    source.onopen = () => { this.status = "live"; this.cameBack = true; this.onChange(); };
    source.onerror = () => {
      // The server forgot this room (it was restarted). Ignore the error a
      // page reload causes: the room should survive a GM refresh.
      // A reload closes the stream before "pagehide", so wait a moment:
      // if this page is still here a second later, the room really is gone.
      if (source.readyState === EventSource.CLOSED && !this.unloading) {
        setTimeout(() => {
          if (this.source !== source || this.unloading) return;
          this.reopen();
        }, 1000);
      }
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  // The server forgot the room (restart, or Render waking from sleep): ask
  // for the same code back and carry on; the game itself lives on this page.
  // Retries while the server wakes up; gives up only if the code was taken.
  async reopen(attempt = 0) {
    if (this.unloading || this.reopening || !this.code) return;
    this.reopening = true;
    this.status = "connecting";
    this.onChange();
    try {
      const { code, gmToken } = await post("/api/room", { code: this.code, token: this.token }); // (the old key: asked twice, it's still our room)
      this.reopening = false;
      if (code !== this.code) {
        // Someone else has the code now: this room really is gone.
        sessionStorage.removeItem(this.storageKey);
        this.status = "closed";
        this.onChange();
        return;
      }
      this.token = gmToken;
      this.save();
      this.onReopen?.(code, gmToken);
      this.connect();
    } catch {
      this.reopening = false;
      if (attempt < 40) setTimeout(() => this.reopen(attempt + 1), Math.min(5000, 1000 + attempt * 500));
      else { sessionStorage.removeItem(this.storageKey); this.status = "closed"; this.onChange(); }
    }
  }

  stop() {
    this.source?.close();
    this.source = null;
    sessionStorage.removeItem(this.storageKey);
    Object.assign(this, { code: null, token: null, players: [], seats: {}, events: [], status: "off" });
    this.onChange();
  }

  receive(msg) {
    this.dog?.heard(msg);
    if (msg.type === "beat") return;
    if (msg.type === "replaced") {
      // Another tab or device opened this room as GM: step aside instead of
      // fighting over it (which made players' screens flicker).
      this.source?.close();
      this.status = "replaced";
      this.onChange();
    } else if (msg.type === "players") {
      // Players who were already waiting when this GM screen connected (they
      // got here first) need the whole game, not just the next update.
      const before = new Set(this.players.filter((p) => p.online).map((p) => p.id));
      this.players = msg.players;
      for (const p of this.players) if (p.online) delete this.wentOff[p.id]; else if (before.has(p.id)) this.wentOff[p.id] = Date.now();
      // This computer was the one that dropped out: everyone gets the whole game again, and what never left it.
      const back = this.cameBack;
      this.cameBack = false;
      for (const p of this.players) if (p.online && (back || !before.has(p.id))) this.sendFull(p.id);
      this.onChange();
      if (back) for (const p of this.players) if (p.online) this.onHello?.(p.id);
    } else if (msg.type === "watchers") {
      this.watchers = msg.count || 0;
    } else if (msg.type === "hello") {
      this.sendFull(msg.from);
      this.onHello?.(msg.from);
    } else if (msg.type === "from-player") {
      this.fromPlayer(msg.from, msg.message || {});
    }
  }

  fromPlayer(playerId, message) {
    if (message.type === "join") {
      const seat = message.seat;
      const leave = () => { for (const [unitId, id] of Object.entries(this.seats)) if (id === playerId) delete this.seats[unitId]; };
      let error = null;
      if (seat != null) {
        const unit = this.combat.unit(seat);
        if (!unit || unit.character.team !== "pc") error = "That fighter can't be played from a phone.";
        else if (this.seats[seat] && this.seats[seat] !== playerId) error = "Someone else already has that seat.";
        else { leave(); this.seats[seat] = playerId; }
      } else leave();
      this.save();
      this.onChange();
      this.toPlayers({ type: "seat", seat: error ? null : seat, error }, playerId);
      this.lastSync = 0;
      return;
    }
    if (message.type === "intent") {
      const seat = this.seatOf(playerId);
      if (!seat) return this.toPlayers({ type: "error", text: "Take a seat first." }, playerId);
      const error = this.onIntent(seat, message);
      if (error) this.toPlayers({ type: "error", text: error }, playerId);
      return;
    }
    // Anything else (e.g. a Cart Mart checkout mid-fight) goes to the page.
    this.onOther?.(playerId, message);
  }

  seatOf(playerId) {
    return Object.keys(this.seats).find((unitId) => this.seats[unitId] === playerId) || null;
  }

  // The player sitting in this fighter's seat, if they are connected now.
  remotePlayer(unitId) {
    const id = this.seats[unitId];
    if (!id) return null;
    return this.players.find((p) => p.id === id && p.online) || null;
  }

  // This fighter's phone dropped out less than ms ago (it may well be coming back).
  justDropped(unitId, ms) {
    const id = this.seats[unitId], at = id && this.wentOff[id];
    return Boolean(at && !this.remotePlayer(unitId) && Date.now() - at < ms);
  }

  kick(playerId) {
    for (const [unitId, id] of Object.entries(this.seats)) if (id === playerId) delete this.seats[unitId];
    this.save();
    this.onChange();
    return post(`/api/room/${this.code}/kick`, { token: this.token, player: playerId }).catch(() => {});
  }

  seatInfo() {
    const info = {};
    for (const [unitId, id] of Object.entries(this.seats)) {
      const p = this.players.find((x) => x.id === id);
      info[unitId] = { player: id, name: p?.name || "Player", online: Boolean(p?.online) };
    }
    return info;
  }

  toPlayers(message, to) {
    if (!this.code) return Promise.resolve();
    return post(`/api/room/${this.code}/to-players`, { token: this.token, to, message }).catch(() => {});
  }

  sendFull(playerId) {
    const s = this.combat.state;
    this.toPlayers({ type: "full", state: snapshotOf(s), log: s.log.slice(-120), seats: this.seatInfo(), stream: streamSettings() }, playerId);
  }

  // Called every animation frame.
  tick(now) {
    if (!this.code || this.status !== "live" || this.over) return; // over: the fight has ended, a late update would bring it back
    if (!this.players.some((p) => p.online) && !this.watchers) { this.events = []; return; }
    if (this.inFlight || now - this.lastSync < SYNC_MS) return;
    this.lastSync = now;
    const events = this.events;
    this.events = [];
    this.inFlight = true;
    const message = { type: "sync", state: snapshotOf(this.combat.state), events, seats: this.seatInfo() };
    this.toPlayers(message).then((sent) => {
      this.inFlight = false;
      // An update that couldn't be sent took its log lines with it: the next one that gets through is followed by the whole game.
      if (!sent) this.missed = true;
      else if (this.missed && !this.over) { this.missed = false; this.sendFull(); }
    });
  }
}

// --------------------------------------------------------------- guest ----
export class GuestRoom {
  // playerId: this tab's identity (see identity.js claimPlayerId).
  // onOther(msg): room-lobby messages (party, checks, gifts…) for the
  // player's home screen, which shares this one connection.
  // watch: a stream overlay (no name, no seat; the server never lists it as a player).
  constructor({ code, name, playerId, watch = false, onFull, onSync, onSeat, onError, onStatus, onKicked, onEncounterOver, onOther }) {
    this.code = code.toUpperCase();
    this.name = name;
    this.handlers = { onFull, onSync, onSeat, onError, onStatus, onKicked, onEncounterOver, onOther };
    this.playerId = playerId;
    this.watch = watch;
    this.seat = null;
    this.seats = {};
    this.gmOnline = false;
    this.status = "connecting"; // connecting | live | closed | kicked
  }

  connect() {
    const url = this.watch ? `/api/room/${this.code}/stream?watch=${this.playerId}` : `/api/room/${this.code}/stream?player=${this.playerId}&name=${encodeURIComponent(this.name)}`;
    this.source?.close();
    const source = new EventSource(url);
    this.source = source;
    this.dog ||= watchStream(() => { if (this.status !== "kicked") this.connect(); });
    this.dog.fresh();
    source.onopen = () => { this.status = "live"; this.handlers.onStatus?.(); };
    source.onerror = () => {
      if (this.status === "kicked") return;
      this.status = source.readyState === EventSource.CLOSED ? "closed" : "connecting";
      this.handlers.onStatus?.();
      // The room is gone for now (server restart / waking up): keep trying
      // until the GM's screen reopens it.
      if (source.readyState === EventSource.CLOSED) setTimeout(() => { if (this.source === source && this.status !== "kicked") this.connect(); }, 3000);
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  receive(msg) {
    this.dog?.heard(msg);
    if (msg.type === "beat") return;
    // Anything else the GM's computer sends proves it's there, whatever the last "gm" notice said.
    if (!this.gmOnline && msg.type !== "gm" && msg.type !== "kicked" && msg.type !== "stream-screens" /* (from the server) */) { this.gmOnline = true; this.handlers.onStatus?.(); }
    if (msg.seats) {
      this.seats = msg.seats;
      // Our seat as the GM sees it (survives reconnects and GM reloads).
      this.seat = Object.keys(msg.seats).find((unitId) => msg.seats[unitId].player === this.playerId) || null;
    }
    if (msg.type === "gm") { this.gmOnline = msg.online; this.handlers.onStatus?.(); }
    else if (msg.type === "full") { this.gmOnline = true; this.handlers.onFull?.(msg); }
    else if (msg.type === "sync") { this.gmOnline = true; this.handlers.onSync?.(msg); }
    else if (msg.type === "seat") { if (!msg.error) this.seat = msg.seat; this.handlers.onSeat?.(msg); }
    else if (msg.type === "error") this.handlers.onError?.(msg.text);
    // The GM ended the encounter.
    else if (msg.type === "encounter-over") this.handlers.onEncounterOver?.();
    else if (msg.type === "kicked") {
      this.status = "kicked";
      this.source?.close();
      this.handlers.onKicked?.();
    } else this.handlers.onOther?.(msg);
  }

  send(message) {
    return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message })
      .catch((error) => this.handlers.onError?.(error.message));
  }

  join(seat) { return this.send({ type: "join", seat }); }
  intent(action, args = {}) { return this.send({ type: "intent", action, args }); }
}

// Where players open the game. On a real web address (e.g. Render) that is
// this site itself; on the GM's own computer, its Wi-Fi addresses.
export function isOnline() {
  const h = location.hostname;
  return !(h === "localhost" || h === "127.0.0.1" || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.endsWith(".local"));
}
// What players need: the same Wi-Fi at home, nothing online.
export const sameWifiNote = (text) => (isOnline() ? "" : text);
export function joinOrigins(lan) {
  const h = location.hostname;
  if (isOnline()) return [location.origin];
  const port = lan?.port || location.port || 80;
  const hosts = lan?.addresses?.length ? lan.addresses : [h];
  return hosts.map((x) => `http://${x}:${port}`);
}

export async function lanInfo() {
  try {
    const response = await fetch("/api/info");
    return await response.json();
  } catch {
    return null;
  }
}
