// Game room lobby (main menu). Like the duel room, the GM's device is in
// charge: it keeps the roster of characters (saved in the GM browser's
// localStorage) and builds each character from the player's choices with
// the rules engine, so a player can't send a made-up sheet.
//
// Player -> GM   { type: "create", choices: { name, race, className, skills, sprite } }
// GM -> players  { type: "lobby", players, characters }
//                { type: "created" } | { type: "error", text }
import { createCharacter, validateChoices } from "../engine/creation.js";

async function post(url, body) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

const HOST_KEY = "vector.host";
const rosterKey = (code) => `vector.roster.${code}`;

export class LobbyHost {
  constructor({ onChange }) {
    this.onChange = onChange || (() => {});
    this.code = null;
    this.token = null;
    this.players = [];
    this.characters = {};   // playerId -> character
    this.status = "off";    // off | connecting | live | closed | replaced (GM'd from another tab)
    this.unloading = false;
    addEventListener("pagehide", () => { this.unloading = true; });
    // Another tab on this computer changed the saved party: follow it.
    addEventListener("storage", (event) => {
      if (!this.code || event.key !== rosterKey(this.code)) return;
      this.loadRoster();
      if (this.status === "live") this.broadcast();
      this.onChange();
    });
  }

  static forget() { sessionStorage.removeItem(HOST_KEY); }

  static saved() {
    try { return JSON.parse(sessionStorage.getItem(HOST_KEY) || "null"); } catch { return null; }
  }

  async open() {
    const saved = LobbyHost.saved();
    if (saved) Object.assign(this, { code: saved.code, token: saved.token });
    else {
      const { code, gmToken } = await post("/api/room", {});
      Object.assign(this, { code, token: gmToken });
      sessionStorage.setItem(HOST_KEY, JSON.stringify({ code, token: gmToken }));
    }
    this.connect();
  }

  // The saved party is the source of truth: read it fresh whenever this GM
  // screen (re)connects, so a screen that was set aside never brings back
  // an out-of-date party.
  loadRoster() {
    try { this.characters = JSON.parse(localStorage.getItem(rosterKey(this.code)) || "{}"); } catch { this.characters = {}; }
  }

  connect() {
    this.loadRoster();
    this.source?.close();
    this.status = "connecting";
    this.onChange();
    const source = new EventSource(`/api/room/${this.code}/stream?token=${encodeURIComponent(this.token)}`);
    this.source = source;
    source.onopen = () => { this.status = "live"; this.onChange(); };
    source.onerror = () => {
      if (source.readyState !== EventSource.CLOSED || this.unloading) return;
      // A reload also closes the stream; only give up if this page is still here.
      setTimeout(() => {
        if (this.source !== source || this.unloading) return;
        sessionStorage.removeItem(HOST_KEY);
        this.status = "closed";
        this.onChange();
      }, 1000);
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  close() {
    this.source?.close();
    this.source = null;
    sessionStorage.removeItem(HOST_KEY);
    this.status = "off";
  }

  save() {
    localStorage.setItem(rosterKey(this.code), JSON.stringify(this.characters));
  }

  receive(msg) {
    if (msg.type === "replaced") {
      // This room was opened as GM somewhere else; step aside quietly.
      this.source?.close();
      this.status = "replaced";
      this.onChange();
      return;
    }
    if (msg.type === "players") { this.players = msg.players; this.broadcast(); this.onChange(); }
    else if (msg.type === "hello") this.broadcast(msg.from);
    else if (msg.type === "from-player") this.fromPlayer(msg.from, msg.message || {});
  }

  fromPlayer(playerId, message) {
    if (message.type !== "create") return;
    if (this.characters[playerId]) return this.send({ type: "error", text: "You already have a character in this room. Ask the GM if you need a new one." }, playerId);
    const choices = message.choices || {};
    const error = validateChoices(choices);
    if (error) return this.send({ type: "error", text: error }, playerId);
    const character = createCharacter({ ...choices, id: `pc-${playerId.slice(0, 8)}` });
    character.playerId = playerId;
    this.characters[playerId] = character;
    this.save();
    this.send({ type: "created" }, playerId);
    this.broadcast();
    this.onChange();
  }

  // GM tool: let this player make a new character (deletes the current one).
  deleteCharacter(playerId) {
    delete this.characters[playerId];
    this.save();
    this.broadcast();
    this.onChange();
  }

  kick(playerId) {
    return post(`/api/room/${this.code}/kick`, { token: this.token, player: playerId }).catch(() => {});
  }

  send(message, to) {
    return post(`/api/room/${this.code}/to-players`, { token: this.token, to, message }).catch(() => {});
  }

  broadcast(to) {
    if (!this.code) return;
    this.send({ type: "lobby", players: this.players, characters: this.characters }, to);
  }
}

export class LobbyGuest {
  // playerId: this tab's identity (see identity.js claimPlayerId).
  constructor({ code, name, playerId, onLobby, onCreated, onError, onStatus, onKicked }) {
    this.code = code.toUpperCase();
    this.name = name;
    this.handlers = { onLobby, onCreated, onError, onStatus, onKicked };
    this.playerId = playerId;
    this.players = [];
    this.characters = {};
    this.gmOnline = false;
    this.status = "connecting"; // connecting | live | closed | kicked
  }

  get character() { return this.characters[this.playerId] || null; }

  connect() {
    const source = new EventSource(`/api/room/${this.code}/stream?player=${this.playerId}&name=${encodeURIComponent(this.name)}`);
    this.source = source;
    source.onopen = () => { this.status = "live"; this.handlers.onStatus?.(); };
    source.onerror = () => {
      if (this.status === "kicked") return;
      this.status = source.readyState === EventSource.CLOSED ? "closed" : "connecting";
      this.handlers.onStatus?.();
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  close() { this.source?.close(); }

  receive(msg) {
    if (msg.type === "gm") { this.gmOnline = msg.online; this.handlers.onStatus?.(); }
    else if (msg.type === "lobby") {
      this.gmOnline = true;
      this.players = msg.players || [];
      this.characters = msg.characters || {};
      this.handlers.onLobby?.();
    } else if (msg.type === "created") this.handlers.onCreated?.();
    else if (msg.type === "error") this.handlers.onError?.(msg.text);
    else if (msg.type === "kicked") {
      this.status = "kicked";
      this.source?.close();
      this.handlers.onKicked?.();
    }
  }

  create(choices) {
    return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: { type: "create", choices } })
      .catch((error) => this.handlers.onError?.(error.message));
  }
}

export async function roomExists(code) {
  // A quick check before showing the lobby: the server answers 404 for unknown rooms.
  try {
    const response = await fetch(`/api/room/${code}/check`);
    return response.status !== 404;
  } catch {
    return false;
  }
}
