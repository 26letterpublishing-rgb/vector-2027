// Vector main menu: Host a Game (GM), Join a Game (player), and the
// temporary Explore Features button (the naked-combat playtest, duel.html).
import { RACES, CLASSES, STARTING_SKILLS, STARTING_SKILL_LEVEL, SKILL_TEXT, startingRatings, buildCharacter, validateChoices, skillFamily } from "./engine/creation.js";
import { attributeCardData } from "./engine/attributeinfo.js";
import { spinDice } from "./ui/die3d.js";
import { sound } from "./ui/sound.js";
import { ALL_SKILLS, ATTRIBUTE_NAMES } from "./engine/config.js";
import { LobbyHost, LobbyGuest, roomExists } from "./net/lobby.js";
import { lanInfo } from "./net/room.js";
import { claimPlayerId, tabPlayerName, lastPlayerName, savePlayerName } from "./net/identity.js";
import { SPRITES } from "./ui/sprites.js";
import { sheetHTML, spriteHTML } from "./ui/sheetview.js";
import { escapeHtml } from "./ui/history.js";
import { startAttributeTinting, ATTRIBUTE_COLORS } from "./ui/attrcolors.js";
import { gmTabBarHTML, gmTabHTML, bindGmTools } from "./gmtools.js";
import { buildEncounter } from "./engine/npcs.js";
import { PhysicalDiceRoller } from "./dice-roller.js";
import { openPrompt, openPhysicalDice } from "./ui/rollprompt.js";
import { showRollConfirm, REROLL_COST } from "./ui/rollconfirm.js";
import { checkTotal } from "./engine/dice.js";
import { attributeDice, skillLevel, corePenalty } from "./engine/rules.js";

const $ = (id) => document.getElementById(id);
const root = $("menu");
const JOIN_KEY = "vector.join";

// ATB colour swatches (the ring and Decision-pie colour). Any colour can be
// picked with the custom picker too. Red is reserved for game-wide pauses.
const ATB_SWATCHES = ["#14b8a6", "#4ade80", "#38bdf8", "#6366f1", "#a855f7", "#ec4899", "#fb923c", "#facc15", "#a3e635", "#e2e8f0"];

function freshWizard() {
  return {
    step: 0, name: "", color: ATB_SWATCHES[Math.floor(Math.random() * ATB_SWATCHES.length)],
    sprite: SPRITES[Math.floor(Math.random() * SPRITES.length)], race: null, className: null, skills: [],
  };
}

const ui = {
  screen: "title",
  host: null,
  guest: null,
  lan: null,
  message: "",
  open: {},            // GM: which roster sheets are expanded
  wizard: freshWizard(),
  sending: false,
};
try {
  const saved = JSON.parse(sessionStorage.getItem("vector.wizard") || "null");
  if (saved && Array.isArray(saved.skills)) ui.wizard = { ...ui.wizard, ...saved };
} catch { /* ignore */ }

lanInfo().then((info) => { ui.lan = info; if (ui.screen === "gm") render(); });

function savedJoin() {
  try { return JSON.parse(sessionStorage.getItem(JOIN_KEY) || "null"); } catch { return null; }
}

function go(screen, message = "") {
  ui.screen = screen;
  ui.message = message;
  render();
  window.scrollTo({ top: 0 });
}

function render() {
  document.body.dataset.screen = ui.screen;
  // A half-made character survives a page refresh.
  try { sessionStorage.setItem("vector.wizard", JSON.stringify(ui.wizard)); } catch { /* storage may be blocked */ }
  const html = { title: titleHTML, join: joinHTML, gm: gmHTML, player: playerHTML }[ui.screen]();
  root.innerHTML = html;
  bind();
}

// ------------------------------------------------------------- title ----
function titleHTML() {
  const hosting = LobbyHost.saved();
  const joined = savedJoin();
  const resume = hosting
    ? `<button class="menu-btn resume" data-go="resume-gm" type="button">Return to room ${escapeHtml(hosting.code)}<small>You are the GM</small></button>`
    : joined
      ? `<button class="menu-btn resume" data-go="resume-player" type="button">Rejoin room ${escapeHtml(joined.code)}<small>as ${escapeHtml(joined.name)}</small></button>`
      : "";
  return `<section class="title-screen">
    <img class="cover" src="assets/cover.jpg" alt="Vector: Escape the Network" width="1024" height="1536">
    <nav class="menu-buttons" aria-label="Main menu">
      ${resume}
      <button class="menu-btn primary" data-go="host" type="button">Host a Game<small>Create a room · you are the GM</small></button>
      <button class="menu-btn" data-go="join" type="button">Join a Game<small>Enter the GM's room code</small></button>
      <a class="menu-btn dev" href="duel.html">Explore Features<small>Naked combat playtest · dev preview</small></a>
    </nav>
    ${ui.message ? `<div class="menu-msg">${escapeHtml(ui.message)}</div>` : ""}
  </section>`;
}

// -------------------------------------------------------------- join ----
function joinHTML() {
  const code = new URLSearchParams(location.search).get("join") || savedJoin()?.code || "";
  const name = lastPlayerName();
  return `<section class="panel-screen narrow fade-in">
    <button class="back-link" data-go="title" type="button">‹ Menu</button>
    <h1>Join a Game</h1>
    <label class="field">Your name<input id="joinName" maxlength="24" autocomplete="nickname" value="${escapeHtml(name)}" placeholder="What should the table call you?"></label>
    <label class="field">Room code<input id="joinCode" class="code-input" maxlength="4" autocomplete="off" autocapitalize="characters" value="${escapeHtml(code.toUpperCase())}" placeholder="ABCD"></label>
    <button class="menu-btn primary" id="joinGo" type="button">Join</button>
    <div class="menu-msg">${escapeHtml(ui.message)}</div>
    <p class="fine">Ask the GM for the 4-letter code. Your phone must be on the same Wi-Fi as the GM's computer.</p>
  </section>`;
}

async function join(code, name) {
  code = code.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 4) return go("join", "Room codes are 4 letters.");
  if (!name) return go("join", "Enter your name.");
  if (!(await roomExists(code))) {
    sessionStorage.removeItem(JOIN_KEY);
    return go("join", `There's no room ${code} on this server. Check the code with the GM.`);
  }
  savePlayerName(name);
  sessionStorage.setItem(JOIN_KEY, JSON.stringify({ code, name }));
  const playerId = await claimPlayerId(); // each tab is its own player
  ui.guest?.close();
  ui.guest = new LobbyGuest({
    code, name, playerId,
    onLobby: () => { if (ui.screen === "player") renderPlayerSoft(); },
    onCreated: () => {
      ui.sending = false;
      ui.message = "";
      ui.wizard = freshWizard(); // if the GM later allows a new character, start from step 1
      render();
    },
    onError: (text) => { ui.sending = false; ui.message = text; render(); },
    onStatus: () => { if (ui.screen === "player") renderPlayerSoft(); },
    onKicked: () => { sessionStorage.removeItem(JOIN_KEY); render(); },
    // The GM started a fight: go to the fight screen, seated as our character.
    onEncounter: () => { if (!ui.leaving) { ui.leaving = true; location.href = `duel.html?room=${code}`; } },
    // Let any unlock celebration or GM notice be dismissed first.
    onCheck: (check) => {
      const tryOpen = () => (document.querySelector(".modal-layer") ? setTimeout(tryOpen, 300) : openCheck(check));
      setTimeout(tryOpen, 400);
    },
    onGift: (gift) => showGift(gift),
    onMessage: (text) => showNotice("Message from the GM", text, "#4ade80"),
  });
  ui.guest.connect();
  go("player");
}

// --------------------------------------------------------------- GM -----
async function hostGame() {
  ui.host?.close();
  ui.host = new LobbyHost({ onChange: () => { if (ui.screen === "gm") render(); } });
  try {
    await ui.host.open();
    go("gm");
  } catch (error) {
    go("title", `Couldn't create a room: ${error.message}`);
  }
}

function joinLinks(code) {
  const port = ui.lan?.port || location.port || 80;
  const hosts = ui.lan?.addresses?.length ? ui.lan.addresses : [location.hostname];
  return hosts.map((h) => `http://${h}:${port}/?join=${code}`);
}

function gmHTML() {
  const h = ui.host;
  if (h.status === "replaced") {
    return `<section class="panel-screen narrow fade-in"><h1>Room ${escapeHtml(h.code)} is open somewhere else</h1>
      <p>This room's GM screen was opened in another tab or on another device, so this one stepped aside. Only one GM screen can run a room at a time.</p>
      <button class="menu-btn primary" data-go="take-over" type="button">Use this tab<small>The other GM screen will step aside instead</small></button>
      <button class="back-link" data-go="title" type="button">‹ Menu</button></section>`;
  }
  if (h.status === "closed") {
    return `<section class="panel-screen narrow fade-in"><h1>Room closed</h1>
      <p>The server was restarted, so room ${escapeHtml(h.code)} is gone. Characters made in it are still saved on this computer.</p>
      <button class="menu-btn primary" data-go="host" type="button">Host a new room</button>
      <button class="back-link" data-go="title" type="button">‹ Menu</button></section>`;
  }
  const online = h.players.filter((p) => p.online).length;
  return `<section class="panel-screen fade-in">
    <div class="screen-top"><button class="back-link" data-go="title" type="button">‹ Menu</button><span class="status-pill ${h.status === "live" ? "live" : "warn"}">${h.status === "live" ? `room open · ${online} online` : "connecting…"}</span></div>
    <header class="room-head compact">
      <div><div class="kicker">GM · room code</div><div class="big-code">${escapeHtml(h.code)}</div></div>
      <div class="join-links"><div class="kicker">players open</div>${joinLinks(h.code).map((l) => `<code>${escapeHtml(l)}</code>`).join("")}<small>or Join a Game on the menu with the code. Same Wi-Fi as this computer.</small></div>
    </header>
    ${gmTabBarHTML(ui)}
    <div class="gm-tab-body">${gmTabHTML(ui, { partyHTML })}</div>
  </section>`;
}

// Party tab: players, their characters, and room housekeeping.
function partyHTML() {
  const h = ui.host;
  const players = h.players;
  const roster = players.length ? players.map((p) => rosterCardHTML(p, h.characters[p.id])).join("") : `<div class="empty">No one has joined yet. Share the code or a link above.</div>`;
  // Characters whose player isn't connected right now still belong to the room.
  const away = Object.entries(h.characters).filter(([pid]) => !players.some((p) => p.id === pid))
    .map(([pid, c]) => rosterCardHTML({ id: pid, name: "player away", online: false, away: true }, c)).join("");
  const made = Object.keys(h.characters).length;
  return `<div class="gm-panel">
    <h2>Party <span class="count">${made} character${made === 1 ? "" : "s"} · ${players.filter((p) => p.online).length} online</span></h2>
    <div class="roster">${roster}${away}</div>
    <div class="gm-tools">
      <a class="tool link" href="duel.html"><b>Explore Features ›</b><small>Naked combat playtest (dev preview, removed before launch).</small></a>
      <button class="tool danger" data-go="close-room" type="button"><b>Close room</b><small>Disconnects everyone. Saved characters stay on this computer.</small></button>
    </div>
  </div>`;
}

// Encounter tab → the fight screen (duel.html in encounter mode), in this
// same room. Players' screens follow.
function startEncounter(choice) {
  const encounter = buildEncounter(choice);
  if (encounter.fighters.length < 2) return;
  const h = ui.host;
  sessionStorage.setItem("vector.encounter", JSON.stringify({ code: h.code, token: h.token, ...encounter }));
  h.announceEncounter().finally(() => { location.href = "duel.html?encounter=1"; });
}

function rosterCardHTML(player, c) {
  const status = player.away ? "" : `<span class="dot ${player.online ? "on" : ""}"></span>${escapeHtml(player.name)}${player.online ? "" : " · offline"}`;
  if (!c) {
    return `<article class="roster-card pending"><div class="who">${spriteHTML("Commuter", 44, "ghost")}<div><b>Creating a character…</b><small>${status}</small></div></div>
      <div class="roster-actions"><button class="mini-btn warn" data-kick="${player.id}" type="button">Remove player</button></div></article>`;
  }
  const open = ui.open[player.id];
  return `<article class="roster-card">
    <div class="who">${spriteHTML(c.sprite, 44)}<div><b>${escapeHtml(c.name)}</b><small>${escapeHtml(c.race)} · ${escapeHtml(c.className)}</small><small>${status}</small></div></div>
    <div class="roster-actions">
      <button class="mini-btn" data-sheet="${player.id}" type="button">${open ? "Hide sheet" : "View sheet"}</button>
      <button class="mini-btn" data-recreate="${player.id}" type="button">New character</button>
      ${player.away ? "" : `<button class="mini-btn warn" data-kick="${player.id}" type="button">Remove player</button>`}
    </div>
    ${open ? sheetHTML(c) : ""}
  </article>`;
}

// ------------------------------------------------------------ player ----
function playerHTML() {
  const g = ui.guest;
  const top = `<div class="screen-top"><button class="back-link" data-go="leave" type="button">‹ Leave room</button><span class="status-pill ${g.status === "live" && g.gmOnline ? "live" : "warn"}" id="playerStatus">${statusText()}</span></div>`;
  if (g.status === "kicked") {
    return `<section class="panel-screen narrow fade-in">${top}<h1>Removed</h1><p>The GM removed you from room ${escapeHtml(g.code)}.</p><button class="menu-btn" data-go="title" type="button">Back to the menu</button></section>`;
  }
  const c = g.character;
  if (c) {
    const others = Object.entries(g.characters).filter(([pid]) => pid !== g.playerId);
    return `<section class="panel-screen narrow fade-in">${top}
      <div class="kicker">room ${escapeHtml(g.code)} · ${escapeHtml(g.name)}</div>
      <div class="char-head">${spriteHTML(c.sprite, 64)}<div><h1>${escapeHtml(c.name)}</h1><small>${escapeHtml(c.race)} · ${escapeHtml(c.className)}</small></div></div>
      ${sheetHTML(c)}
      <div class="waiting-card"><span class="pulse-dot"></span>Waiting for the GM. When a fight starts, your screen moves to it.</div>
      ${others.length ? `<h2>Your party</h2><div class="party">${others.map(([, o]) => `<div class="party-member">${spriteHTML(o.sprite, 36)}<span><b>${escapeHtml(o.name)}</b><small>${escapeHtml(o.race)} · ${escapeHtml(o.className)}</small></span></div>`).join("")}</div>` : ""}
    </section>`;
  }
  return `<section class="panel-screen narrow fade-in">${top}${wizardHTML()}</section>`;
}

function statusText() {
  const g = ui.guest;
  if (g.status === "kicked") return "removed";
  if (g.status !== "live") return "reconnecting…";
  return g.gmOnline ? `room ${g.code}` : "GM offline";
}

// Lobby updates shouldn't wipe a half-filled form: only re-render when
// what's on screen depends on it.
function renderPlayerSoft() {
  const g = ui.guest;
  // Connection blips (GM offline/online, reconnecting) only touch the status
  // pill and the Create button; the whole form is redrawn only when what it
  // shows really changes (kicked, character created or deleted, party size).
  const c = g.character;
  const visible = c ? Object.keys(c.attributes).filter((k) => c.attributes[k].visible) : [];
  // The GM revealed an Attribute (a check that used it): celebrate it.
  if (c && ui.prevVisible && ui.prevCharacter === c.id) {
    const fresh = visible.filter((k) => !ui.prevVisible.includes(k));
    const next = () => { const k = fresh.shift(); if (k) showAttributeCard(c, { key: k, unlocked: true, via: "the GM's check" }, "the GM's check", next); };
    next();
  }
  ui.prevVisible = visible;
  ui.prevCharacter = c?.id;
  const key = JSON.stringify([g.status === "kicked", Boolean(c), Object.keys(g.characters).length, c?.created,
    c?.xp, c?.karma, c?.reverence, c?.reverenceUnlocked, c?.items?.length, visible]);
  const pill = $("playerStatus");
  if (pill) { pill.textContent = statusText(); pill.className = `status-pill ${g.status === "live" && g.gmOnline ? "live" : "warn"}`; }
  if (key !== ui.playerKey) { ui.playerKey = key; render(); return; }
  const create = root.querySelector('[data-wiz="create"]');
  if (create) {
    create.disabled = Boolean(stepError()) || ui.sending || !g.gmOnline;
    const msg = root.querySelector(".wizard-nav")?.previousElementSibling;
    if (msg?.classList.contains("menu-msg") && !ui.message) msg.textContent = g.gmOnline ? "" : "Waiting for the GM's computer to connect…";
  }
}

// ----------------------------------------------------- character wizard ---
// Name and ATB colour first, icon last (Jason, 2026-11-28). The icon step
// also shows the finished sheet and the Create button.
const STEPS = ["Name & Color", "Race", "Class", "Skills", "Icon"];

function wizardHTML() {
  const w = ui.wizard;
  const dots = STEPS.map((s, i) => `<span class="${i === w.step ? "on" : i < w.step ? "done" : ""}">${s}</span>`).join("");
  let body = "";
  if (w.step === 0) {
    const custom = !ATB_SWATCHES.includes(w.color);
    body = `<h1>Create your character</h1>
      <p class="fine">You can make <b>one</b> character in this room.</p>
      <label class="field">Character name<input id="wName" maxlength="32" value="${escapeHtml(w.name)}" placeholder="Name"></label>
      <div class="field-label">ATB color <small>your ring on the map and your slice of the Decision pie</small></div>
      <div class="swatches">${ATB_SWATCHES.map((c) => `<button type="button" class="swatch ${w.color === c ? "on" : ""}" data-color="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join("")}
        <label class="swatch custom ${custom ? "on" : ""}" style="--c:${escapeHtml(w.color)}" title="Any color"><input type="color" id="wColor" value="${escapeHtml(w.color)}" aria-label="Pick any color"><span>+</span></label></div>
      <div class="color-preview" style="--c:${escapeHtml(w.color)}"><span class="ring"></span><span class="pie"></span><b>${escapeHtml(w.name || "Your character")}</b></div>`;
  } else if (w.step === 1) {
    body = `<h1>Choose a Race</h1><p class="fine">Race shapes who you are. It has no rules effect yet; later it adds to the Aspects you can earn.</p>
      <div class="choice-grid">${RACES.map((r) => `<button type="button" class="choice ${w.race === r ? "on" : ""}" data-race="${r}">${escapeHtml(r)}</button>`).join("")}</div>`;
  } else if (w.step === 2) {
    body = `<h1>Choose a Class</h1><p class="fine">Class names are placeholders for now and have no rules effect yet.</p>
      <div class="choice-grid">${CLASSES.map((c) => `<button type="button" class="choice ${w.className === c ? "on" : ""}" data-class="${c}">${escapeHtml(c)}</button>`).join("")}</div>`;
  } else if (w.step === 3) {
    const left = STARTING_SKILLS - w.skills.length;
    body = `<h1>Choose ${STARTING_SKILLS} Skills</h1><p class="fine">The four things you can already do. Each starts at Level 2 and reveals or raises an Attribute on your sheet. ${left ? `<b>${left} to go.</b>` : "<b>All four chosen.</b>"}</p>
      <div class="skill-grid">${ALL_SKILLS.map((s) => {
        const i = w.skills.indexOf(s);
        const full = i < 0 && !left;
        // Outline in the colour of the Attribute that governs the Skill.
        return `<button type="button" class="skill-pick ${i >= 0 ? "on" : ""}" style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}" data-skill="${escapeHtml(s)}" ${full ? "disabled" : ""}>${i >= 0 ? `<span class="order">${i + 1}</span>` : ""}<b>${escapeHtml(s)}</b><small>${escapeHtml(SKILL_TEXT[s] || "")}</small></button>`;
      }).join("")}</div>
      ${previewHTML()}`;
  } else {
    const c = buildCharacter({ ...w, name: w.name || "Unnamed" });
    const { steps } = startingRatings(w.skills);
    const effects = steps.map((s) => `<li><b>${escapeHtml(s.skill)}</b> ${s.revealed ? "reveals" : "raises"} ${ATTRIBUTE_NAMES[s.attribute]} (${s.attribute}) ${s.revealed ? "at" : "to"} ${s.rating}</li>`).join("");
    body = `<h1>Choose your icon</h1>
      <p class="fine">Any icon, any race. This is you on the map.</p>
      <div class="icon-grid">${SPRITES.map((s) => `<button type="button" class="icon-pick ${w.sprite === s ? "on" : ""}" data-sprite="${s}" title="${s.replaceAll("-", " ")}" style="--c:${escapeHtml(w.color)}">${spriteHTML(s, 48)}</button>`).join("")}</div>
      <div class="kicker" style="margin-top:6px">your character</div>
      <div class="char-head"><span class="token-preview" style="--c:${escapeHtml(w.color)}">${spriteHTML(w.sprite, 56)}</span><div><h1>${escapeHtml(w.name)}</h1><small>${escapeHtml(w.race)} · ${escapeHtml(w.className)}</small></div></div>
      ${sheetHTML(c)}
      <ul class="effects">${effects}</ul>
      <p class="fine">Once created, only the GM can let you start over.</p>`;
  }
  const error = stepError();
  const next = w.step < STEPS.length - 1
    ? `<button class="menu-btn primary" data-wiz="next" type="button" ${error ? "disabled" : ""}>Next</button>`
    : `<button class="menu-btn primary" data-wiz="create" type="button" ${error || ui.sending || !ui.guest.gmOnline ? "disabled" : ""}>${ui.sending ? "Creating…" : "Create character"}</button>`;
  return `<div class="kicker">room ${escapeHtml(ui.guest.code)} · ${escapeHtml(ui.guest.name)}</div>
    <div class="steps">${dots}</div>
    <div class="wizard-body fade-in">${body}</div>
    <div class="menu-msg">${escapeHtml(ui.message || (w.step === STEPS.length - 1 && !ui.guest.gmOnline ? "Waiting for the GM's computer to connect…" : ""))}</div>
    <div class="wizard-nav">${w.step ? `<button class="menu-btn" data-wiz="back" type="button">Back</button>` : ""}${next}</div>`;
}

// A slim bar pinned to the bottom while choosing Skills: what the picks
// reveal so far. The full sheet is on the Review step.
function previewHTML() {
  const w = ui.wizard;
  if (!w.skills.length) return `<div class="preview"><span class="kicker">your sheet</span><span class="sheet-empty">Pick a Skill to see what it reveals.</span></div>`;
  const { ratings, steps } = startingRatings(w.skills);
  const chips = Object.entries(ratings).map(([key, r]) => `<span class="attr-chip" title="${ATTRIBUTE_NAMES[key]}">${key} <b>${r}</b></span>`).join("");
  const last = steps.find((s) => s.skill === w.skills[w.skills.length - 1]);
  const lastText = last ? `${last.skill} ${last.revealed ? "reveals" : "raises"} ${ATTRIBUTE_NAMES[last.attribute]}${last.revealed ? "" : ` to ${last.rating}`}` : "";
  return `<div class="preview"><span class="kicker">your sheet · ${w.skills.length}/${STARTING_SKILLS}</span><span class="attr-chips">${chips}</span><span class="last-effect">${escapeHtml(lastText)}</span></div>`;
}

function stepError() {
  const w = ui.wizard;
  if (w.step === 0) return w.name.trim() ? null : "name";
  if (w.step === 1) return w.race ? null : "race";
  if (w.step === 2) return w.className ? null : "class";
  if (w.step === 3) return w.skills.length === STARTING_SKILLS ? null : "skills";
  return validateChoices(w);
}

// ------------------------------------------- skill confirm + celebrations ---
// A small modal layer shared by the confirm box and the celebration cards.
function openModal(html, { onClose } = {}) {
  const layer = document.createElement("div");
  layer.className = "modal-layer";
  layer.innerHTML = html;
  document.body.appendChild(layer);
  const close = () => {
    if (!layer.isConnected) return;
    layer.classList.add("closing");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { layer.remove(); onClose?.(); }, 180);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  return { layer, close };
}

function confirmSkill(skill, onYes) {
  const color = ATTRIBUTE_COLORS[skillFamily(skill)];
  const left = STARTING_SKILLS - ui.wizard.skills.length;
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="Learn ${escapeHtml(skill)}?">
      <div class="kicker">learn this skill?</div>
      <h2>${escapeHtml(skill)}</h2>
      <p>${escapeHtml(SKILL_TEXT[skill] || "")}</p>
      <div class="fine">Starts at Level ${STARTING_SKILL_LEVEL}. ${left === 1 ? "This is your last pick." : `${left - 1} more to choose after this.`}</div>
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">Not yet</button>
        <button class="menu-btn primary" data-answer="yes" type="button">Yes, learn it</button>
      </div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  const yes = layer.querySelector('[data-answer="yes"]');
  yes.addEventListener("click", () => { sound.blip(1046); close(); onYes(); });
  yes.focus();
}

// After a Skill is learned: one card per Attribute it revealed ("NEW
// ATTRIBUTE UNLOCKED!"), or a smaller card when it raised one instead.
function celebrate(skill, before) {
  const w = ui.wizard;
  const { ratings: after, steps } = startingRatings(w.skills);
  const character = buildCharacter(w);
  const cards = [];
  for (const [key, rating] of Object.entries(after)) {
    const via = [...steps].reverse().find((s) => s.attribute === key)?.skill || skill;
    if (!before[key]) cards.push({ key, unlocked: true, via });
    else if (rating > before[key]) cards.push({ key, unlocked: false, from: before[key], via });
  }
  // New ones first; the Skill just learned before any knock-on effects.
  cards.sort((a, b) => (b.unlocked - a.unlocked) || ((b.via === skill) - (a.via === skill)));
  const next = () => {
    const card = cards.shift();
    if (card) showAttributeCard(character, card, skill, next);
  };
  next();
}

function showAttributeCard(character, { key, unlocked, from, via }, skill, onDone) {
  const data = attributeCardData(character, key);
  const color = ATTRIBUTE_COLORS[key];
  const title = unlocked ? "NEW ATTRIBUTE UNLOCKED!" : `${data.name.toUpperCase()} UP!`;
  // Each letter hops in on its own, but words never break in the middle.
  let i = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${i++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: unlocked ? 46 : 18 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffcf42", "#4ade80", "#48c8ff", "#ff7ac8"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  // Melee/Firearms can shift to DEX when a later pick covers STR/PER.
  const knockOn = via !== skill ? `<div class="via-note">Learning ${escapeHtml(skill)} moved ${escapeHtml(via)} over to ${escapeHtml(data.name)}.</div>` : "";
  const { layer, close } = openModal(`
    <div class="celebrate ${unlocked ? "unlocked" : "raised"}" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">${escapeHtml(data.name)}</span> <span class="attr-key">${key}</span></div>
        <div class="die-stage" aria-label="${data.dice.length}d${data.dice[0]}"></div>
        <div class="attr-rating">${unlocked ? `Rating <b>${data.rating}</b>` : `Rating <b>${from}</b> → <b>${data.rating}</b>`} · <b>${diceLabel(data.dice)}</b></div>
        <p class="tagline">${escapeHtml(data.tagline)}</p>
        <p class="attr-text">${escapeHtml(data.text)}</p>
        <div class="affects">${data.affects.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("")}</div>
        <div class="via">${unlocked ? "Unlocked" : "Raised"} by <b>${escapeHtml(via)}</b></div>
        ${knockOn}
        <button class="menu-btn primary" data-ok type="button">${unlocked ? "Awesome!" : "Nice!"}</button>
      </div>
    </div>`, { onClose: () => { spinner.stop(); onDone(); } });
  const spinner = spinDice(layer.querySelector(".die-stage"), data.dice, color);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  if (unlocked) sound.unlockFanfare(); else sound.raiseChime();
  if (unlocked) saveTutorial(data);
}

const diceLabel = (pool) => {
  const counts = {};
  for (const d of pool) counts[d] = (counts[d] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}D${d}`).join(" + ");
};

// Every unlock popup is kept for the inbox's "Tutorial Notifications"
// (the doc: tutorials never delete).
function saveTutorial(data) {
  try {
    const list = JSON.parse(localStorage.getItem("vector.tutorials") || "[]");
    if (!list.some((t) => t.key === data.key)) {
      list.push({ key: data.key, title: `${data.name} (${data.key})`, tagline: data.tagline, text: data.text, at: new Date().toISOString() });
      localStorage.setItem("vector.tutorials", JSON.stringify(list));
    }
  } catch { /* storage may be blocked */ }
}

// ---------------------------------------- player: checks, gifts, messages ---
let roller = null;
function diceRoller() {
  roller ||= new PhysicalDiceRoller({
    shell: $("diceRollShell"), stage: $("diceRollStage"), title: $("diceRollTitle"), subtitle: $("diceRollSubtitle"),
    result: $("diceRollResult"), actions: $("diceRollActions"), canvasHost: $("diceRollCanvas"),
    onRollStart: () => sound.diceRoll(),
  });
  return roller;
}
const poolText = (pool) => {
  const n = {};
  for (const d of pool) n[d] = (n[d] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[0] - a[0]).map(([d, k]) => `${k}d${d}`).join(" + ");
};
// Reverence is hidden until the GM awards the first point.
const reverenceOf = (c) => (c?.reverenceUnlocked ? c.reverence || 0 : null);

// The GM asked for a check. Roll the 3D dice or enter physical dice, confirm
// (or spend 2 Reverence to reroll), and the result goes to the GM.
function openCheck(check) {
  const c = ui.guest?.character;
  if (!c) return;
  const pool = attributeDice(c, check.attr);
  const skillLv = check.skill ? skillLevel(c, check.skill) : 0;
  const total = (results) => checkTotal({ results, skill: skillLv, corePenalty: corePenalty(c) }).total;
  const title = `${ATTRIBUTE_NAMES[check.attr]}${check.skill ? ` + ${check.skill}` : ""}`;
  const describe = `${check.attr} ${poolText(pool)} · keep 2${check.skill ? ` · ${check.skill} +${skillLv}` : ""}${corePenalty(c) ? ` · Core −${corePenalty(c)}` : ""}`;
  const submit = (results) => {
    ui.guest.sendCheckResult(check.id, results);
    const t = total(results);
    const verdict = check.dc ? (t >= check.dc ? `Success (needed ${check.dc})` : `Failed (needed ${check.dc})`) : "Sent to the GM";
    showNotice(`${title}: ${t}`, verdict, check.dc ? (t >= check.dc ? "#4ade80" : "#ff3fa4") : "#4ade80");
  };
  const reroll = (again) => { ui.guest.spendReverence(2, `reroll ${title}`); again(); };
  const rollForMe = () => {
    const r = diceRoller();
    r.rollPool({
      sides: pool, fusion: false, title: `${c.name} · ${title}`, subtitle: describe,
      onResolved: (results) => { $("diceRollTitle").textContent = `${title} ${total(results)}`; },
      onSettled: (results) => {
        // Confirm only when a reroll is affordable; otherwise it goes straight in.
        if ((reverenceOf(ui.guest.character) ?? 0) < REROLL_COST) { r.stop(); submit(results); return; }
        showRollConfirm({
          host: $("diceRollActions"), total: total(results), label: title, reverence: reverenceOf(ui.guest.character),
          onConfirm: () => { r.stop(); submit(results); },
          onReroll: () => reroll(rollForMe),
        });
      },
    });
  };
  const physical = () => openPhysicalDice({
    key: `check:${check.id}`, title: `${c.name} · ${title}`, subtitle: describe, sides: pool,
    preview: (results) => `${title} ${total(results)}`,
    describe: (results) => results.map((v, i) => `d${pool[i]} = ${v}`).join(" · "),
    reverence: (reverenceOf(ui.guest.character) ?? 0) >= REROLL_COST ? reverenceOf(ui.guest.character) : null,
    onReroll: () => ui.guest.spendReverence(REROLL_COST, `reroll ${title}`),
    onSubmit: submit, onAuto: rollForMe,
  });
  openPrompt({
    kind: "check", key: `check:${check.id}`, urgent: false,
    kicker: "The GM asks for a check", title, target: check.text || "",
    lines: [["Roll", describe], ["Difficulty", check.dc ? String(check.dc) : "open roll"]],
    note: "Keep your two highest dice, add the Skill.",
    confirmLabel: "Roll for Me", cancelLabel: null,
    onConfirm: rollForMe, onPhysical: physical,
  });
}

function showGift({ kind, amount, text }) {
  const what = kind === "XP" ? `+${amount} XP` : kind === "Karma" ? `+${amount} Karma` : kind === "Reverence" ? `+${amount} Reverence` : `${text || kind}${amount > 1 ? ` ×${amount}` : ""}`;
  const extra = kind === "Reverence" ? "Spend 2 Reverence to reroll any of your rolls." : kind === "Item" || kind === "Award" ? kind : "";
  sound.raiseChime();
  showNotice(`The GM gave you ${what}`, extra || (text ? text : ""), "#ffcf42");
}

function showNotice(title, text, color) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(ui.guest?.character?.name || "")}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <div class="confirm-actions"><button class="menu-btn primary" data-ok type="button">OK</button></div>
    </div>`);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus();
}

// ------------------------------------------------------------ events -----
function bind() {
  root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
    const where = b.dataset.go;
    if (where === "host") { ui.host?.close(); LobbyHost.forget(); hostGame(); }
    else if (where === "join") go("join");
    else if (where === "title") go("title");
    else if (where === "resume-gm") hostGame();
    else if (where === "take-over") ui.host.connect();
    else if (where === "resume-player") { const s = savedJoin(); join(s.code, s.name); }
    else if (where === "close-room") {
      if (!confirm("Close the room? Everyone is disconnected. Characters stay saved on this computer.")) return;
      ui.host.close();
      go("title");
    } else if (where === "leave") {
      ui.guest?.close();
      ui.guest = null;
      sessionStorage.removeItem(JOIN_KEY);
      go("title");
    }
  }));

  const joinGo = $("joinGo");
  if (joinGo) {
    const submit = () => join($("joinCode").value, $("joinName").value.trim());
    joinGo.addEventListener("click", submit);
    for (const id of ["joinName", "joinCode"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    $("joinCode").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });
    ($("joinName").value ? $("joinCode") : $("joinName")).focus();
  }

  // GM tabs (Encounter, NPCs, Prompt & Give).
  if (ui.screen === "gm" && ui.host?.status !== "replaced" && ui.host?.status !== "closed") bindGmTools(root, ui, { render, startEncounter });

  // GM roster tools.
  root.querySelectorAll("[data-sheet]").forEach((b) => b.addEventListener("click", () => { ui.open[b.dataset.sheet] = !ui.open[b.dataset.sheet]; render(); }));
  root.querySelectorAll("[data-recreate]").forEach((b) => b.addEventListener("click", () => {
    const c = ui.host.characters[b.dataset.recreate];
    if (confirm(`Delete ${c?.name || "this character"} so the player can create a new one? This can't be undone.`)) ui.host.deleteCharacter(b.dataset.recreate);
  }));
  root.querySelectorAll("[data-kick]").forEach((b) => b.addEventListener("click", () => {
    if (confirm("Remove this player from the room? Their character (if any) stays in the party.")) ui.host.kick(b.dataset.kick);
  }));

  // Character wizard.
  const w = ui.wizard;
  const name = $("wName");
  if (name) name.addEventListener("input", () => {
    w.name = name.value;
    const next = root.querySelector('[data-wiz="next"]');
    if (next) next.disabled = Boolean(stepError());
    const label = root.querySelector(".color-preview b");
    if (label) label.textContent = w.name || "Your character";
  });
  root.querySelectorAll("[data-sprite]").forEach((b) => b.addEventListener("click", () => {
    w.sprite = b.dataset.sprite;
    const y = window.scrollY; render(); window.scrollTo({ top: y });
  }));
  root.querySelectorAll("[data-color]").forEach((b) => b.addEventListener("click", () => { w.color = b.dataset.color; render(); }));
  $("wColor")?.addEventListener("input", (e) => {
    w.color = e.target.value;
    // Live preview without rebuilding the form (keeps the picker open).
    root.querySelectorAll(".color-preview, .swatch.custom").forEach((n) => n.style.setProperty("--c", w.color));
    root.querySelectorAll(".swatch").forEach((n) => n.classList.toggle("on", n.classList.contains("custom")));
  });
  $("wColor")?.addEventListener("change", () => render());
  root.querySelectorAll("[data-race]").forEach((b) => b.addEventListener("click", () => { w.race = b.dataset.race; render(); }));
  root.querySelectorAll("[data-class]").forEach((b) => b.addEventListener("click", () => { w.className = b.dataset.class; render(); }));
  root.querySelectorAll("[data-skill]").forEach((b) => b.addEventListener("click", () => {
    const s = b.dataset.skill;
    const i = w.skills.indexOf(s);
    const keepScroll = () => { const y = window.scrollY; render(); window.scrollTo({ top: y }); };
    if (i >= 0) { w.skills.splice(i, 1); keepScroll(); return; } // un-picking needs no confirmation
    if (w.skills.length >= STARTING_SKILLS) return;
    confirmSkill(s, () => {
      const before = startingRatings(w.skills).ratings;
      w.skills.push(s);
      keepScroll();
      celebrate(s, before);
    });
  }));
  root.querySelectorAll("[data-wiz]").forEach((b) => b.addEventListener("click", () => {
    const what = b.dataset.wiz;
    ui.message = "";
    if (what === "next" && !stepError()) { w.step += 1; render(); window.scrollTo({ top: 0 }); }
    else if (what === "back") { w.step -= 1; render(); window.scrollTo({ top: 0 }); }
    else if (what === "create" && !stepError()) {
      ui.sending = true;
      render();
      ui.guest.create({ name: w.name.trim(), race: w.race, className: w.className, skills: [...w.skills], sprite: w.sprite, color: w.color });
    }
  }));
}

// ------------------------------------------------------------- start -----
const params = new URLSearchParams(location.search);
const joinParam = (params.get("join") || "").toUpperCase();
if (joinParam) {
  // Rejoin straight away only if this tab joined before (a reload); a new
  // tab shows the join form, prefilled, so it can be a different person.
  const name = tabPlayerName();
  if (name) join(joinParam, name);
  else go("join");
} else if (LobbyHost.saved()) hostGame();          // GM refreshed the page
else if (savedJoin()) { const s = savedJoin(); join(s.code, s.name); }
else go("title");
startAttributeTinting();
