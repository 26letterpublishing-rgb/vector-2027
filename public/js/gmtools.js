// GM tools in the room lobby, as tabs: Party, Inbox, Script, Encounter, NPCs, Prompt & Give, Network, Settings
// (the Script tab and the floating Quick Check panel are in gmstory.js).
// menu.js owns the screen; this module renders the tab contents and wires
// their buttons. Everything the GM does goes through ui.host (LobbyHost).
import { TOP_RATING } from "./engine/dice.js";
import { GROWTH } from "./engine/networkgrowth.js";
import { closedSections, foldCard, foldable, setSectionClosed, settingsOrder } from "./ui/gmsettings.js";
import { milestoneXp } from "./engine/abilities.js";
import { ATTRIBUTES, ATTRIBUTE_NAMES, EVERY_SKILL, SECRET_SKILLS, CONFIG } from "./engine/config.js";
import { pickableSkills } from "./engine/secretballs.js";
import { EXTRA_STABILITY_MAX } from "./engine/extrastability.js";
import { loadNpcs, saveNpcs, validateNpc, buildNpc, NPC_SKILL_SUGGESTED } from "./engine/npcs.js";
import { NPC_CM_WEAPONS, NPC_BM_WEAPONS, NPC_WEAR_ORDER, NPC_THRESHOLD_MAX, npcWearChoices, npcWeaponListing, CUSTOM_PREFIX, isCustomWear, parseNpcArmor } from "./engine/npcgear.js";
import { SLOT_NAMES, pointText } from "./engine/armor.js";
import { GEAR_MOVE } from "./engine/gearmove.js";
import { itemArt } from "./ui/itemart.js";
import { decisionFillSeconds, actionTiming, hpThreshold, exertionMax, attributeRating, strengthMultiplier, NPC_MULT_MAX, NPC_MULT_MIN } from "./engine/rules.js";
import { GIFT_KINDS } from "./net/lobby.js";
import { BM_DEALERS, BM_RULES, bmOutcomesFor, maxTellMinutes } from "./engine/blackmarket.js";
import { bmArtURL } from "./ui/blackmarket.js";
import { FLOORS, floorOf, floorSrc, FLOOR_SHADE } from "./ui/floors.js";
import { ARENA_PRESETS, ARENA_LIMITS, clampArena, arenaPreset, arenaLabel } from "./engine/hexgrid.js";
import { SPRITES } from "./ui/sprites.js";
import { RACES, NPC_ONLY_RACES } from "./engine/creation.js";
import { spriteHTML } from "./ui/sheetview.js";
import { newQuickCard, mountQuickCard } from "./ui/quicknpc.js";
import { escapeHtml } from "./ui/history.js";
import { sound } from "./ui/sound.js";
import { music } from "./ui/music.js";
import { MUSIC_LEVELS } from "./engine/musicrules.js";
import { gmAudio, setGmAudio } from "./ui/audioprefs.js";
import { streamPlayers, streamIds, streamShow, STREAM_FEATURES, STREAM_MAX } from "./engine/streamlayout.js";
import { openPrintSheet, downloadCharacter, pickCharacterFile, downloadJSON, pickJSONFile } from "./ui/printsheet.js";
import { parseEncounterFile, encounterSummary, ENCOUNTER_FILE_MAX } from "./engine/encounterfile.js";
import { campaignFile, campaignFileName, readCampaignFile } from "./engine/campaignfile.js";
import { openModal, confirmBox, textBox } from "./ui/playerui.js";
import { showEndCredits, prepareEndCreditsSong } from "./ui/endcredits.js";
import { networkIdNo } from "./ui/networkprofile.js";
import { silhouetteFor } from "./engine/network.js";
import { DEFAULT_NPCS } from "./engine/npcs.js";
import { openBoard, fileChipHTML } from "./ui/whiteboard.js";
import { netToolsHTML, bindNetTools } from "./gmnetwork.js";
import { FILE_MAX, fileKind } from "./engine/inbox.js";
import { listSnapshots, restoreSnapshot, takeSnapshot, markBackup } from "./ui/snapshots.js";
import { scriptHTML, bindScript, quickCheckHTML, bindQuickCheck } from "./gmstory.js";
import { defaultDifficulty } from "./engine/story.js";
import { clockMs, formatPlayTime, cleanStartDate, formatGameDate, gameDate } from "./engine/playclock.js";
import { TRUE_VALUES_AT, NETWORK_STATS, DEFAULT_VECTOR_SCORE, SCORE_MIN, SCORE_MAX, GIBBERISH_FROM, GIBBERISH_FULL, SLIDERS_FROM, CLEAR_AT, SESSION_RISE, scoreLook, revealStage, CREDIT_START, CREDIT_RANGE, CREDIT_WOBBLE, CREDIT_DRAG_PER_POINT, CREDIT_KARMA_MAX, creditBand } from "./engine/network.js";
import { clearDrafts } from "./ui/drafts.js";
import { CUE, ownsBall } from "./engine/poolballs.js";
import { doubleTap } from "./ui/doubletap.js";
import { pickedWho, tapWho } from "./engine/who.js";

const creditChangeText = (d) => (d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : "no change");
// Latest change as a small green up / red down arrow (Jason, 2026-11-28).
const creditArrowHTML = (d) => (d > 0 ? `<span class="credit-delta up">▲${d}</span>` : d < 0 ? `<span class="credit-delta down">▼${-d}</span>` : `<span class="credit-delta">–</span>`);

export const GM_TABS = [
  ["party", "Party"],
  ["inbox", "Inbox"],
  ["script", "Script"],
  ["encounter", "Encounter"],
  ["npcs", "NPCs"],
  ["prompt", "Prompt & Give"],
  ["network", "Network"],
  ["settings", "Settings"],
];
// GM interface sounds (Jason, 2026-11-30): a quiet tick when changing tabs,
// a soft click on other buttons. On by default; Settings turns them off.
const GM_CLICKS_KEY = "vector.gmClicks";
export const gmClicksOn = () => { try { return localStorage.getItem(GM_CLICKS_KEY) !== "0"; } catch { return true; } };
if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    if (!gmClicksOn() || !document.querySelector(".gm-tabs")) return; // the GM screen only
    const b = e.target.closest?.("button");
    if (!b || b.disabled || b.matches("[data-gm-clicks]")) return;
    if (b.matches("[data-gm-tab]")) sound.uiTick(); else sound.uiClick();
  });
}

const ATB_SWATCHES = ["#fb923c", "#f43f5e", "#ef4444", "#facc15", "#a3e635", "#38bdf8", "#a855f7", "#ec4899", "#e2e8f0", "#14b8a6"];

export function gmState(ui) {
  ui.gm ||= {
    tab: sessionStorage.getItem("vector.gmTab") || "party",
    npcs: loadNpcs(),
    edit: null,                       // NPC template being edited (a copy) or null
    enc: { pcs: null, npcs: {}, quick: [], mode: "teams", arena: { cols: 8, rows: 4 }, floor: savedFloor() }, // pcs: { playerId: bool } (null = everyone); quick: one-off NPCs [{ template, count }]
    who: null,                        // Prompt & Give: [playerId] picked at the top (null = everyone)
    help: {},                         // which "?" lines are open
    qcard: null,                      // the Quick NPC card being filled in, or null
    notice: "",
  };
  return ui.gm;
}

export function gmTabBarHTML(ui) {
  const g = gmState(ui);
  const unread = ui.host?.inboxUnread || 0;
  const badge = (id) => (id === "inbox" && unread ? ` <span class="gm-badge" aria-label="${unread} new">${unread}</span>` : "");
  return `<nav class="gm-tabs" role="tablist">${GM_TABS.map(([id, label]) => `<button type="button" role="tab" class="gm-tab ${g.tab === id ? "on" : ""}" data-gm-tab="${id}" aria-selected="${g.tab === id}">${label}${badge(id)}</button>`).join("")}</nav>`;
}

// Rolls the GM asked for: who's still rolling and how each one went, on
// every tab (Jason, 2026-11-29: "it doesn't give the GM feedback on how the
// requested roll went").
export function rollsStripHTML(ui) {
  const list = (ui.host.checks || []).slice(0, 8);
  if (!list.length) return "";
  const fresh = (k) => k.doneAt && Date.now() - k.doneAt < 8000;
  const row = (k) => {
    const what = `${k.attr}${k.skill ? ` + ${escapeHtml(k.skill)}` : ""}${k.dc ? ` vs ${k.dc}` : ""}`;
    const res = k.status === "waiting" ? `<span class="waiting">rolling…</span>`
      : `<b class="roll-total">${k.total}</b>${k.success == null ? ` <span class="roll-open">open roll</span>` : k.success ? ` <span class="pass">✓ ${k.critical === "success" ? "critical success" : "success"}${k.rewarded ? " · reward sent" : ""}</span>` : ` <span class="fail">✗ ${k.critical === "fail" ? "critical failure" : "failed"}</span>`}${k.unchecked ? ` <small title="The dice didn't match what the GM's screen expected">(unverified)</small>` : ""}${k.typed ? ` <small title="Physical dice: the player did the math and typed the result">(typed)</small>` : ""}`;
    return `<div class="roll-chip ${k.status === "waiting" ? "is-waiting" : k.success === false ? "is-fail" : k.success ? "is-pass" : "is-open"} ${fresh(k) ? "fresh" : ""}"><span><b>${escapeHtml(k.name)}</b> · ${what}${k.text ? ` <small>${escapeHtml(k.text)}</small>` : ""}</span><span>${res}</span></div>`;
  };
  return `<section class="rolls-strip" aria-label="Requested rolls"><div class="rolls-head"><b>Rolls</b><button type="button" class="mini-btn" data-clear-rolls>Clear</button></div>${list.map(row).join("")}</section>`;
}

export function gmTabHTML(ui, { partyHTML }) {
  const g = gmState(ui);
  if (g.tab !== "settings") g.setOrder = null; // left Settings: closed sections move down next time
  const notice = (g.notice ? `<div class="gm-notice fade-in">${escapeHtml(g.notice)}</div>` : "") + rollsStripHTML(ui) + `<div class="qc-dock">${quickCheckHTML(ui, g)}</div>`;
  if (g.tab === "inbox") return notice + inboxHTML(ui, g);
  if (g.tab === "script") return notice + scriptHTML(ui, g);
  if (g.tab === "encounter") return notice + encounterHTML(ui);
  if (g.tab === "npcs") return notice + npcsHTML(ui);
  if (g.tab === "prompt") return notice + promptHTML(ui);
  if (g.tab === "network") return notice + networkHTML(ui);
  if (g.tab === "settings") return notice + settingsHTML(ui);
  return notice + partyHTML();
}

// ------------------------------------------------------------ Settings -----
// Character files, like Spaceship Architect: print a sheet (US Letter, two
// sides), export a character to a file, or load one from a file.

// A player asked to use a character from their saved file (shown on their
// Party card and in Settings).
export function loadRequestHTML(ui, pid) {
  const req = ui.host.loadRequests?.[pid];
  if (!req) return "";
  const c = req.character;
  const had = ui.host.characters[pid];
  return `<div class="load-request fade-in"><b>Wants to load ${escapeHtml(c.name)} from a saved file</b>
    <small>${escapeHtml(c.race || "")} · ${escapeHtml(c.className || "")} · ${c.xp || 0} XP${c.deceased ? " · dead, and stays dead" : ""}${had ? ` · replaces ${escapeHtml(had.name)}` : ""}</small>
    <div class="roster-actions"><button class="mini-btn" type="button" data-load-view="${pid}">View sheet</button><button class="mini-btn go" type="button" data-load-accept="${pid}">Accept</button><button class="mini-btn warn" type="button" data-load-decline="${pid}">Decline</button></div></div>`;
}

// Fight music (Jason, 2026-12-01): the song and who hears what. Saved on this computer and sent
// to every phone with the fight. Change it mid-fight from here (⇦ GM Menu): it switches on the next bar.
// Random Music (Jason, 2026-12-02): on, each fight rolls its own song and the Song picker dims.
// Song preview (Jason, 2026-12-14): play the chosen song on this computer at the level picked on the slider
// (the levels a fight climbs through: Lounge to Last Stand). It stops when the GM leaves the Settings tab.
const songPreview = { on: false, level: 0 };
function stopSongPreview() { if (songPreview.on) { songPreview.on = false; music.stop(); } }
function fightMusicHTML(ui) {
  const a = gmAudio();
  const onOff = (name) => `<div class="roster-actions"><button type="button" class="mini-btn ${a[name] ? "go" : ""}" data-gm-audio="${name}" data-v="1" aria-pressed="${a[name]}">On</button><button type="button" class="mini-btn ${a[name] ? "" : "go"}" data-gm-audio="${name}" data-v="0" aria-pressed="${!a[name]}">Off</button></div>`;
  return `<section class="tool-card"><h2>Fight music</h2>
      <p class="fine">Music plays during fights, getting more intense as the fight does. Your speaker plays it; players' phones play the hit sounds. Each player sets their own volumes in their Settings.</p>
      <label class="field"${a.randomSong ? ` style="opacity:.45" title="Random Music is on"` : ""}>Song<select data-gm-song>${music.songs().map((x) => `<option value="${x.id}" ${x.id === a.song ? "selected" : ""}>${escapeHtml(x.name)}: ${escapeHtml(x.desc)}</option>`).join("")}</select></label>
      <div class="roster-actions song-preview">${ui?.embedded ? `<button type="button" class="mini-btn" disabled title="The fight's music is playing">▶ Preview (not during a fight)</button>` : `<button type="button" class="mini-btn ${songPreview.on ? "go" : ""}" data-song-preview aria-pressed="${songPreview.on}">${songPreview.on ? "■ Stop" : "▶ Preview"}</button>`}</div>
      <label class="song-level">Level <b data-song-level-name>${MUSIC_LEVELS[songPreview.level]}</b><input type="range" data-song-level min="0" max="${MUSIC_LEVELS.length - 1}" step="1" value="${songPreview.level}" aria-label="Song level"></label>
      <div class="fine">Random Music: a different song each fight</div>${onOff("randomSong")}
      <div class="fine">Music on players' phones</div>${onOff("musicOnPhones")}
      <div class="fine">Hit riffs and crit sounds on players' phones</div>${onOff("hitsOnPhones")}
      <div class="fine">Hit riffs and crit sounds on this computer</div>${onOff("hitsOnGm")}
    </section>`;
}

// Stream overlay (Jason, 2026-12-18): the address to paste into OBS or Streamlabs as a Browser Source (1920 × 1080).
// It follows this room's fights: the G.M.'s camera on the left, the fight screen in the middle, the players' cameras on
// the right, every roll thrown over the roller's camera.
function streamHTML(h, party = []) {
  if (!h.code) return "";
  const ids = streamIds(), show = streamShow();
  const pick = (pid, id, label) => { const on = ids.includes(pid) === id; return `<button type="button" class="mini-btn ${on ? "go" : ""}" data-stream-id="${escapeHtml(pid)}" data-v="${id ? 1 : 0}" aria-pressed="${on}">${label}</button>`; };
  const shown = party.length ? `<div class="field">What each player's box shows</div>
      <div class="sheet-list">${party.map(({ pid, c }) => `<div class="sheet-row">${spriteHTML(c.sprite, 32)}<span><b>${escapeHtml(c.name)}</b><small>${escapeHtml(h.players.find((p) => p.id === pid)?.name || "player away")}</small></span><div class="roster-actions">${pick(pid, false, "Camera")}${pick(pid, true, "ID picture")}</div></div>`).join("")}</div>` : "";
  const url = `${location.origin}/stream-overlay.html?room=${h.code}&obs=1`;
  return `<section class="tool-card"><h2>Stream overlay</h2>
      <p class="fine">For streaming on Twitch or YouTube with OBS or Streamlabs. It shows this room's fights as they happen; players still play on their phones.</p>
      <div class="field">Players on the stream</div>
      <div class="roster-actions" role="group" aria-label="Players on the stream">${Array.from({ length: STREAM_MAX }, (_, i) => i + 1).map((n) => `<button type="button" class="mini-btn ${n === streamPlayers() ? "go" : ""}" data-stream-players="${n}" aria-pressed="${n === streamPlayers()}">${n}</button>`).join("")}</div>
      <p class="fine">The camera boxes resize to fit. An open overlay changes right away; then move your cameras to match.</p>
      ${shown}
      <div class="field">What else the stream shows</div>
      <div class="roster-actions" role="group" aria-label="What else the stream shows">${STREAM_FEATURES.map((f) => `<button type="button" class="mini-btn ${show[f.id] ? "go" : ""}" data-stream-show="${f.id}" aria-pressed="${show[f.id]}">${escapeHtml(f.label)}: ${show[f.id] ? "on" : "off"}</button>`).join("")}</div>
      <p class="fine">Phone icons: a small phone in the corner of each player's camera shows whether they have the map, their sheet, equipment, the Network, or dice open. The Black Market, messages, hallucinations, and private rolls only show as a plain phone.</p>
      <p class="fine">Messages, notes, items, Network task words and secret Difficulties never go on the stream.</p>
      <label class="field">Overlay address<input type="text" readonly value="${escapeHtml(url)}" data-overlay-url onfocus="this.select()"></label>
      <div class="roster-actions"><button type="button" class="mini-btn go" data-overlay-copy>Copy address</button><a class="mini-btn" href="${escapeHtml(url.replace("&obs=1", ""))}" target="_blank" rel="noopener">Open it to look</a></div>
      <ol class="fine" style="margin:12px 0 0;padding-left:22px;display:grid;gap:6px">
        <li>Press <b>Copy address</b>.</li>
        <li>In OBS, under <b>Sources</b>, press <b>+</b>, choose <b>Browser</b> and press <b>OK</b>.</li>
        <li>In the window that opens, paste the address into <b>URL</b>.</li>
        <li>In the same window, set <b>Width</b> to <b>1920</b> and <b>Height</b> to <b>1080</b> (OBS starts them at 800 and 600), then press <b>OK</b>.</li>
        <li>If it doesn't fill the picture: open OBS <b>Settings</b> › <b>Video</b> and set <b>Base (Canvas) Resolution</b> to <b>1920x1080</b>. Then click the overlay and press <b>Ctrl+F</b> to fit it to the screen.</li>
        <li>In the Sources list, drag the overlay <b>above</b> your cameras, then move each camera behind its box.</li>
      </ol>
      <p class="fine">Streamlabs works the same way; its source is called <b>Browser Source</b>. A new room has a new address, so copy it again.</p>
    </section>`;
}

// Show Lore Videos (Jason, 2026-12-12): on by default; a new one each session or each Milestone.
function loreHTML(h) {
  const l = h.lore;
  const btn = (attr, v, label, on) => `<button type="button" class="mini-btn ${on ? "go" : ""}" ${attr}="${v}" aria-pressed="${on}">${label}</button>`;
  return `<section class="tool-card"><h2>Show Lore Videos</h2>
      <p class="fine">Vector's story, one short episode at a time, on every player's screen. They can skip it, and find it again in their inbox.</p>
      <div class="roster-actions">${btn("data-lore-on", 1, "On", l.on)}${btn("data-lore-on", 0, "Off", !l.on)}</div>
      ${l.on ? `<div class="roster-actions">${btn("data-lore-every", "session", "Each Session", l.every === "session")}${btn("data-lore-every", "milestone", "Each Milestone", l.every === "milestone")}</div>
      <p class="fine">${l.every === "session" ? "Plays when players join after a session ends, or at Begin Session if they're already here." : "Plays at each Milestone, before the awards."} If you switch, players catch up on any they missed at the next ${l.every === "session" ? "session" : "Milestone"}.</p>` : ""}
    </section>`;
}

// Black Market dealers (Jason, 2026-12-28): "in the gm settings. they can choose from a dropdown list of dealers to remove."
function dealersHTML(h, g) {
  const { online, removed } = h.bmRoom;
  const opts = (list) => [...list].sort((a, b) => a.localeCompare(b)).map((n) => `<option value="${escapeHtml(n)}" ${g.dealerPick === n ? "selected" : ""}>@${escapeHtml(n)}</option>`).join("");
  const others = BM_DEALERS.map((d) => d.name).filter((n) => !online.includes(n) && !removed.includes(n));
  return `<section class="tool-card"><h2>Black Market dealers${removed.length ? ` <span class="count">${removed.length} removed</span>` : ""}</h2>
      <p class="fine">Remove a dealer who was killed, arrested, or scared off. They never show up again in this campaign, and another dealer takes over their listings. Players aren't told. Orders already paid for stay open in your Inbox.</p>
      <label class="field">Dealer<select data-dealer-pick><option value="">Choose a dealer…</option><optgroup label="Online this session">${opts(online)}</optgroup>${others.length ? `<optgroup label="Not online">${opts(others)}</optgroup>` : ""}</select></label>
      <div class="roster-actions"><button type="button" class="mini-btn warn" data-dealer-remove ${g.dealerPick ? "" : "disabled"}>Remove dealer</button></div>
      ${removed.length ? `<div class="sheet-rows">${removed.map((n) => `<div class="session-fix"><span>@${escapeHtml(n)}</span><button type="button" class="mini-btn" data-dealer-back="${escapeHtml(n)}">Bring back</button></div>`).join("")}</div><small class="fine">A dealer you bring back can show up again from the next session on.</small>` : ""}
    </section>`;
}

function settingsHTML(ui) {
  const g = gmState(ui);
  const h = ui.host;
  const party = partyEntries(ui);
  const requests = Object.keys(h.loadRequests || {});
  const playerName = (pid) => h.players.find((p) => p.id === pid)?.name || "player away";
  const rows = party.length
    ? party.map(({ pid, c }) => `<div class="sheet-row">${spriteHTML(c.sprite, 32)}<span><b>${escapeHtml(c.name)}</b><small>${escapeHtml(playerName(pid))}</small></span>
        <button class="mini-btn" type="button" data-sheet-print="${pid}">Print</button><button class="mini-btn" type="button" data-sheet-export="${pid}">Export</button></div>`).join("")
    : `<div class="empty">No characters yet.</div>`;
  // Who can receive a loaded character: everyone in the room, plus away characters' players.
  const targets = [...new Set([...h.players.map((p) => p.id), ...Object.keys(h.characters)])];
  const draft = g.loadDraft;
  const loadBox = draft
    ? `<div class="load-draft fade-in">${spriteHTML(draft.sprite, 40)}<span><b>${escapeHtml(draft.name)}</b><small>${escapeHtml(draft.race || "")} · ${escapeHtml(draft.className || "")} · ${draft.xp || 0} XP</small></span>
        ${targets.length ? `<label class="field">Give to<select data-load-to>${targets.map((pid) => `<option value="${pid}">${escapeHtml(playerName(pid))}${h.characters[pid] ? ` (replaces ${escapeHtml(h.characters[pid].name)})` : " (no character yet)"}</option>`).join("")}</select></label>` : `<div class="empty">No players in the room yet. Once someone joins, give it to them.</div>`}
        <div class="roster-actions"><button class="mini-btn" type="button" data-load-print>View sheet</button>${targets.length ? `<button class="mini-btn go" type="button" data-load-give>Give character</button>` : ""}<button class="mini-btn warn" type="button" data-load-cancel>Cancel</button></div></div>`
    : "";
  // Campaign files (Jason, 2026-11-29): the whole campaign in one file.
  const parts = {};
  parts.campaign = `<section class="tool-card"><h2>Campaign</h2>
      <p class="fine">Your campaign lives in this browser: the party, the play clock (Session ${h.clock?.session || 0}), ${h.milestones} Milestone${h.milestones === 1 ? "" : "s"}, your NPCs. Clearing the browser or changing computers loses it, so <b>save it to a file</b> now and then (after every session is a good habit).</p>
      <div class="roster-actions"><button class="menu-btn primary small" type="button" data-campaign-save>Save campaign to file</button><button class="menu-btn small" type="button" data-campaign-load>Load campaign from file…</button></div>
      <small class="fine">Loading replaces this room's party, play clock and Milestones with the file's. Players get their characters back when they join this room from the same device.</small>
    </section>`;
  parts.snapshots = snapshotsHTML(g);
  parts.lore = loreHTML(h);
  parts.music = fightMusicHTML(ui);
  parts.stream = streamHTML(h, party);
  parts.command = `<section class="tool-card"><h2>Command Window bonus <span class="count">${cwBonus() ? `+${cwBonus()}s for every PC` : "off"}</span></h2>
      <label class="field cw-field">Extra seconds for every PC to choose an action (for tables that don't want to rush players)<span><input type="number" data-cw-bonus min="0" max="3600" step="1" value="${cwBonus()}"> s</span></label>
      <small class="fine">Saved on this computer for every fight you run. You can also change it mid-fight in the fight's Settings.</small>
    </section>`;
  parts.sounds = `<section class="tool-card"><h2>Interface sounds</h2>
      <p class="fine">A quiet tick when you change tabs and a soft click on other buttons, on this computer.</p>
      <div class="roster-actions"><button type="button" class="mini-btn ${gmClicksOn() ? "go" : ""}" data-gm-clicks="1" aria-pressed="${gmClicksOn()}">On</button><button type="button" class="mini-btn ${gmClicksOn() ? "" : "go"}" data-gm-clicks="0" aria-pressed="${!gmClicksOn()}">Off</button></div>
    </section>`;
  parts.calendar = `<section class="tool-card"><h2>Calendar <span class="count">today: ${formatGameDate(gameDate(h.clock.startDate, clockMs(h.clock)))}</span></h2>
      <p class="fine">The campaign's first day. The in-game date counts from it with the play clock (Pass time and resting move it too). Characters' birthdays follow this calendar.</p>
      <label class="field">Campaign starts on<input type="date" data-start-date value="${cleanStartDate(h.clock.startDate)}" min="1900-01-01" max="9999-12-31"></label>
      ${h.clock.session > 0 ? `<div class="session-fix"><span>Session</span><select data-session-to aria-label="Session number">${Array.from({ length: h.clock.session + 1 }, (_, n) => h.clock.session - n).map((n) => `<option value="${n}">${n}${n === h.clock.session ? " (now)" : ""}</option>`).join("")}</select><button type="button" class="mini-btn" data-session-set disabled>Set</button><small>Began one by mistake? Set it back.</small></div>` : ""}
    </section>`;
  parts.dealers = dealersHTML(h, g);
  // Someone is waiting on these: always first, and open again when a new one comes in.*
  const waiting = requests.length ? `<section class="tool-card"><h2>Requests from players</h2>${requests.map((pid) => `<div class="req-who">${escapeHtml(playerName(pid))}</div>${loadRequestHTML(ui, pid)}`).join("")}</section>` : "";
  parts.sheets = `<section class="tool-card"><h2>Character sheets</h2>
      <p class="fine"><b>Print</b> opens a two-sided US Letter (8.5 × 11) sheet ready to print or save as a PDF. <b>Export</b> saves the character to a file on this computer.</p>
      <div class="sheet-rows">${rows}</div>
    </section>`;
  parts.load = `<section class="tool-card"><h2>Load a character from a file</h2>
      <p class="fine">Bring in a character saved with Export (from this room, another room or a player's device) and give it to a player. It replaces their current character.</p>
      ${loadBox || `<button class="menu-btn small" type="button" data-sheet-load>Load from file…</button>`}
    </section>`;
  parts.ends = `<section class="tool-card"><h2>Campaign Ends</h2>
      <p class="fine">Roll the end credits on your screen and every player's: the cast, your NPCs and the campaign's record, over the Vector Theme. It's only a show: nothing is changed or deleted, and Skip or the song ending brings everyone back.</p>
      <button class="menu-btn small" type="button" data-campaign-ends>End Campaign</button>
    </section>`;
  const closed = closedSections();
  g.setOrder ||= settingsOrder(closed);
  return `<div class="gm-panel">
    ${foldable("requests", waiting, g.requestsClosed === requests.join())}
    ${g.setOrder.map((id) => foldable(id, parts[id], closed.includes(id))).join("\n    ")}
  </div>`;
}

// Campaign Ends (Jason, 2026-12-16): the credits' cast, NPCs and record, from the GM's room.
export function creditsData(ui) {
  const h = ui.host, g = gmState(ui);
  const cast = partyEntries(ui).map(({ pid, c }) => {
    const key = silhouetteFor(c.race, c.profile?.silhouette);
    return {
      character: c.name || "Unnamed",
      player: h.players.find((p) => p.id === pid)?.name || "",
      id: networkIdNo(c),
      score: c.network?.vectorScore != null ? Math.round(c.network.vectorScore) : null,
      portrait: typeof key === "string" ? `assets/portraits/${key}${c.cybernetics?.["ghost-eye"] ? "-ghost" : ""}.png` : "",
    };
  });
  // the GM's own NPCs (not the three Vector starts with)
  const builtIn = new Set(DEFAULT_NPCS.map((n) => n.id));
  const npcs = [...new Set((g.npcs || []).filter((n) => !builtIn.has(n.id)).map((n) => String(n.name || "").trim()).filter(Boolean))];
  const ms = clockMs(h.clock), start = cleanStartDate(h.clock.startDate);
  const record = { playTime: formatPlayTime(ms), milestones: h.milestones || 0, from: formatGameDate(gameDate(start, 0)), to: formatGameDate(gameDate(start, ms)), topDamage: h.topDamage };
  return { room: h.code || "", cast, npcs, record };
}

// ------------------------------------------------------------- Network -----
// The GM's secret record (Network Deep Dive, 11-26-2026 update): each PC's
// name, F: P: C: O: R: (0-10), the black-market Elimination factor, and the
// Vector Score. Players only see a rating once their profile lets it bleed through.
const STAGE_TEXT = { hidden: "ratings hidden", gibberish: "gibberish", sliders: "meters, glitchy", plain: "fully readable" };
function networkHTML(ui) {
  const party = partyEntries(ui);
  const tools = netToolsHTML(ui, gmState(ui), party); // The Network's tasks and requests (gmnetwork.js)
  if (!party.length) return `<div class="gm-panel"><div class="empty">No characters yet. Each PC starts at a ${DEFAULT_VECTOR_SCORE}% Vector Score.</div>${tools}</div>`;
  const rows = party.map(({ pid, c }) => {
    const n = c.network;
    const look = scoreLook(n.vectorScore);
    const num = (key, value, cls = "") => `<td><input type="number" ${ownsBall(c, CUE) && key !== "vectorScore" ? 'disabled title="Locked at 0 by their Cue Ball" ' : ""}class="${cls}" min="${key === "vectorScore" ? SCORE_MIN : 0}" max="${key === "vectorScore" ? SCORE_MAX : 10}" value="${value}" data-net="${pid}" data-key="${key}" aria-label="${escapeHtml(c.name)} ${key}"></td>`;
    return `<tr><td><div class="who">${spriteHTML(c.sprite, 28)}<b>${escapeHtml(c.name)}</b></div></td>
      ${NETWORK_STATS.map((s) => num(s.key, n.ratings[s.key])).join("")}
      ${num("elimination", n.elimination)}
      <td><input type="number" class="vs" style="color:${look.color}" min="${SCORE_MIN}" max="${SCORE_MAX}" value="${n.vectorScore}" data-net="${pid}" data-key="vectorScore" aria-label="${escapeHtml(c.name)} Vector Score">%<div class="stage">${STAGE_TEXT[revealStage(n.vectorScore)]}</div></td>
      <td><input type="number" class="credit" style="color:${creditBand(n.creditScore ?? CREDIT_START).color}" min="${CREDIT_RANGE[0]}" max="${CREDIT_RANGE[1]}" value="${n.creditScore ?? CREDIT_START}" data-net="${pid}" data-key="creditScore" aria-label="${escapeHtml(c.name)} Credit Score">${creditArrowHTML(n.creditChange)}</td></tr>`;
  }).join("");
  return `<div class="gm-panel">
    ${tools}
    <section class="tool-card"><h2>Network ratings</h2>
      <p class="fine">Secret ratings from 0 (no influence) to 10 (one or more Networks actively sabotaging that part of their life). Players see them only as their Vector Score rises: gibberish lines appearing above ${GIBBERISH_FROM}% (all five by ${GIBBERISH_FULL}%), meters above ${SLIDERS_FROM}% (scrambled text and random levels; true levels from ${TRUE_VALUES_AT}%), clear plain words at ${CLEAR_AT}% and up. From ${GROWTH.from}% up, one of them may rise by 1 each time you begin a session; they never fall by themselves. <b>E</b> (Elimination) is set only by black-market Networks and shows up only if above 0.</p>
      <div class="gm-net-wrap"><table class="gm-net-table">
        <tr><th>PC</th>${NETWORK_STATS.map((s) => `<th title="${s.label}">${s.short}:</th>`).join("")}<th title="Elimination">E:</th><th>Vector</th><th title="Credit Score">Credit</th></tr>
        ${rows}
      </table></div>
      <p class="fine"><b>Credit</b> Score (${CREDIT_RANGE[0]}–${CREDIT_RANGE[1]}, starts at ${CREDIT_START}) is on every player's profile. It moves each new session: up to ±${CREDIT_WOBBLE} by luck, −${CREDIT_DRAG_PER_POINT} for each point of F: and R:, and up to +${CREDIT_KARMA_MAX} for a big unspent Karma balance. You can also type a value.</p>
      <button class="menu-btn primary small" type="button" data-net-session>Begin Session ${ui.host.clock.session + 1}: every PC +${SESSION_RISE[0]}–${SESSION_RISE[1]}%, Credit Scores move</button>
      <small class="fine">Same as Begin Session on the play clock bar above: it also starts the play clock.</small>
    </section>
  </div>`;
}

// ------------------------------------------------------------ encounter ----
// A "?" that opens a line of help, so the tabs stay short (Jason, 2026-12-30).
const helpButton = (g, id) => `<button type="button" class="help-btn" data-gm-help="${id}" aria-label="Help" aria-expanded="${Boolean(g.help[id])}">?</button>`;
const helpText = (g, id, html) => (g.help[id] ? `<p class="fine">${html}</p>` : "");

function partyEntries(ui) {
  const h = ui.host;
  return Object.entries(h.characters).map(([pid, c]) => ({ pid, c, online: h.players.some((p) => p.id === pid && p.online) }));
}

// Who fights: everyone until the GM picks; a dead character only if they're ticked by hand.
// Nobody is put in a fight during their first tour (Jason, 2026-12-23).
const chosenIn = (g, pid, c) => !c?.touring && (g.enc.pcs && pid in g.enc.pcs ? Boolean(g.enc.pcs[pid]) : !c?.deceased);

// Names and colors already in this fight (the Quick NPC card avoids them).
function encounterTaken(ui) {
  const g = gmState(ui);
  const party = partyEntries(ui).filter(({ pid, c }) => chosenIn(g, pid, c)).map(({ c }) => c);
  const npcs = [...g.npcs.filter((t) => g.enc.npcs[t.id]).map((t) => ({ t, n: g.enc.npcs[t.id] })), ...(g.enc.quick || []).map((q) => ({ t: q.template, n: q.count }))];
  return {
    usedNames: [...party.map((c) => c.name), ...npcs.flatMap(({ t, n }) => (n > 1 ? Array.from({ length: n }, (_, i) => `${t.name} ${i + 1}`) : [t.name]))],
    usedColors: [...party.map((c) => c.color), ...npcs.map(({ t }) => t.color)],
  };
}
const quickCtx = (ui) => ({ milestones: ui.host.milestones || 0, where: "enc", ...encounterTaken(ui) });

function encounterHTML(ui) {
  const g = gmState(ui);
  const party = partyEntries(ui);
  const chosenPc = (pid) => chosenIn(g, pid, ui.host.characters[pid]);
  const pcCount = party.filter((e) => chosenPc(e.pid)).length;
  g.enc.quick ||= [];
  const loaded = g.enc.loaded || null;
  const npcCount = Object.values(g.enc.npcs).reduce((a, b) => a + b, 0) + g.enc.quick.reduce((a, q) => a + q.count, 0) + (loaded ? loaded.npcs.length : 0);
  const total = pcCount + npcCount;
  const ready = canStartEncounter(pcCount, npcCount);
  // Two columns (Jason, 2026-12-30, on "GM Tab Layouts Preview.html"): who fights on the left; the settings and Start Combat
  // on the right, where they stay in sight. On a phone the right side goes underneath.
  // An encounter file (Jason, 2026-12-11): load the NPCs and map saved with Export Encounter on the fight's setup screen.
  const saved = loaded
    ? `<div class="enc-loaded"><span><b>${escapeHtml(loaded.name)}</b><small>${escapeHtml(encounterSummary(loaded))}</small></span>
        <button class="mini-btn" type="button" data-enc-load>Load another</button><button class="mini-btn warn" type="button" data-enc-unload>Remove</button></div>`
    : `<button type="button" class="mini-btn" data-enc-load>⇧ Load encounter file</button>`;
  const pcs = party.length
    ? party.map(({ pid, c, online }) => `<label class="gm-chip ${chosenPc(pid) ? "on" : ""}" style="--c:${escapeHtml(c.color || "#14b8a6")}">
        ${spriteHTML(c.sprite, 36)}<span class="t"><b>${escapeHtml(c.name)}</b><small><span class="dot ${online ? "on" : ""}"></span>${c.deceased ? "DECEASED" : c.touring ? "still in the tutorial: can join when it's finished" : online ? "online" : "offline"}</small></span>
        <input type="checkbox" data-enc-pc="${pid}" ${chosenPc(pid) ? "checked" : ""} ${c.touring ? "disabled" : ""}></label>`).join("")
    : `<div class="empty">No characters yet. Players make one after joining. You can still run a fight with NPCs only.</div>`;
  const npcRow = (t, n, tags, at) => `<div class="gm-chip ${n ? "on" : ""}" style="--c:${escapeHtml(t.color)}">${spriteHTML(t.sprite, 36)}
      <span class="t"><b>${escapeHtml(t.name)}</b>${tags}<small>Rating ${t.rating} · Skills ${t.skill}</small></span>
      <span class="stepper"><button type="button" ${at} data-d="-1" aria-label="One fewer" ${n ? "" : "disabled"}>−</button><b>${n}</b><button type="button" ${at} data-d="1" aria-label="One more">+</button></span></div>`;
  const ally = (t) => (t.ally ? '<span class="ally-tag">Ally</span>' : "");
  const npcs = g.npcs.map((t) => npcRow(t, g.enc.npcs[t.id] || 0, ally(t), `data-enc-npc="${t.id}"`)).join("");
  const quick = g.enc.quick.map((q, i) => npcRow(q.template, q.count, `<span class="qn-tag">one-off</span>${ally(q.template)}`, `data-enc-quick="${i}"`)).join("");
  const why = ready ? "" : "Pick at least two fighters (or just NPCs, to set up an encounter to export).";
  const customArena = !arenaPreset(g.enc.arena);
  const arena = loaded ? `<span class="side-label">Arena <b>${escapeHtml(arenaLabel(loaded.arena))}</b> · from the encounter file</span>`
    : `<span class="side-label">Arena <b>${escapeHtml(arenaLabel(g.enc.arena))}</b></span>
      <div class="arena-sizes">${ARENA_PRESETS.map((p, i) => `<button type="button" class="${g.enc.arena.cols === p.cols && g.enc.arena.rows === p.rows ? "on" : ""}" data-enc-arena="${p.cols}x${p.rows}" title="${p.cols} × ${p.rows} hexes"><i style="width:${10 + i * 7}px;height:${6 + i * 4}px"></i>${p.label}</button>`).join("")}</div>
      <label class="arena-custom ${customArena ? "on" : ""}">Custom <span><input type="number" data-enc-arena-cols min="${ARENA_LIMITS.cols[0]}" max="${ARENA_LIMITS.cols[1]}" value="${g.enc.arena.cols}" aria-label="Arena width"> × <input type="number" data-enc-arena-rows min="${ARENA_LIMITS.rows[0]}" max="${ARENA_LIMITS.rows[1]}" value="${g.enc.arena.rows}" aria-label="Arena height"></span></label>`;
  return `<div class="gm-panel enc-cols">
    <div class="enc-who">
      <h2>Party <span class="count">${pcCount} of ${party.length} in this fight</span></h2>
      <div class="gm-chips">${pcs}</div>
      <div class="gm-head"><h2>${loaded ? "More NPCs" : "NPCs"} <span class="count">${loaded ? `${npcCount - loaded.npcs.length} added · ${npcCount} in this fight` : `${npcCount} in this fight`}</span></h2>
        ${g.qcard ? "" : `<button type="button" class="mini-btn go" data-enc-quick-new>＋ Quick NPC</button>`}</div>
      ${g.qcard ? `<div data-qn-host></div>` : ""}
      <div class="gm-rows">${npcs || `<div class="empty">No NPCs saved yet. Add a Quick NPC, or make some in the NPCs tab.</div>`}${quick}</div>
    </div>
    <div class="enc-side">
      <div class="gm-head"><h2>The fight</h2>${helpButton(g, "enc")}</div>
      ${helpText(g, "enc", "Load an encounter file saved with Export Encounter on a fight's setup screen: its NPCs, arena and map join the PCs you picked. Bigger arenas zoom the map out; it zooms back in automatically as fighters close in. You can still change the arena on the fight's setup screen. You can play the characters of players who are offline.")}
      <div class="gm-seg">
        <button type="button" class="${g.enc.mode === "teams" ? "on" : ""}" data-enc-mode="teams" title="PCs fight NPCs together" aria-pressed="${g.enc.mode === "teams"}">Party vs NPCs</button>
        <button type="button" class="${g.enc.mode === "ffa" ? "on" : ""}" data-enc-mode="ffa" title="Everyone fights everyone" aria-pressed="${g.enc.mode === "ffa"}">Free-for-all</button>
      </div>
      ${arena}
      ${floorPickHTML(g)}
      ${saved}
      <button class="menu-btn primary start-combat" type="button" data-enc-start ${ready ? "" : "disabled"}>Start Combat<small>${total} fighter${total === 1 ? "" : "s"}</small></button>
      ${why ? `<div class="menu-msg">${why}</div>` : ""}
    </div>
  </div>`;
}

// Map floor (Jason, 2026-12-08: "small and tucked away"): a closed "Floor" line under the Arena; opening it shows
// the floors and one tile of the one picked. Remembered on this computer*.
const FLOOR_KEY = "vector.encFloor";
function savedFloor() { try { return floorOf(localStorage.getItem(FLOOR_KEY)).key; } catch { return "plain"; } }
function floorPickHTML(g) {
  const f = floorOf(g.enc.floor);
  const tile = f.box
    ? `<img src="${floorSrc(f)}" alt="" style="filter:brightness(${FLOOR_SHADE})">`
    : `<svg viewBox="-50 -44 100 88" aria-hidden="true"><polygon points="47,0 23.5,40.7 -23.5,40.7 -47,0 -23.5,-40.7 23.5,-40.7" fill="#121b16" stroke="#2f4236" stroke-width="2.5"/></svg>`;
  return `<details class="floor-pick" ${g.floorOpen ? "open" : ""}><summary>Floor: ${escapeHtml(f.name)}</summary>
      <div class="floor-body"><div class="floor-opts">${FLOORS.map((o) => `<button type="button" class="${o.key === f.key ? "on" : ""}" data-enc-floor="${o.key}">${escapeHtml(o.name)}</button>`).join("")}</div>
      <div class="floor-tile">${tile}</div></div></details>`;
}

// The GM's Command Window bonus (shared with the fight screen's Settings).
const CW_BONUS_KEY = "vector.commandWindowBonus";
function cwBonus() {
  try { return Math.max(0, Math.min(3600, Math.round(Number(localStorage.getItem(CW_BONUS_KEY)) || 0))); } catch { return 0; }
}

// Two fighters, or NPCs alone (a GM setting up an encounter to export).
export const canStartEncounter = (pcCount, npcCount) => pcCount + npcCount >= 2 || (pcCount === 0 && npcCount >= 1);

// What the GM picked, ready for buildEncounter().
export function encounterChoice(ui) {
  const g = gmState(ui);
  const pcs = partyEntries(ui).filter(({ pid, c }) => chosenIn(g, pid, c)).map(({ pid, c }) => ({ character: c, playerId: pid }));
  const npcs = g.npcs.filter((t) => g.enc.npcs[t.id]).map((t) => ({ template: t, count: g.enc.npcs[t.id] }));
  for (const q of g.enc.quick || []) if (q.count > 0) npcs.push({ template: q.template, count: q.count });
  return { pcs, npcs, mode: g.enc.mode, arena: g.enc.arena, floor: floorOf(g.enc.floor).key, loaded: g.enc.loaded || null };
}

// ----------------------------------------------------------------- NPCs ----
function npcsHTML(ui) {
  const g = gmState(ui);
  if (g.edit) return npcEditorHTML(g.edit);
  const list = g.npcs.map((t) => `<article class="npc-card" style="--c:${escapeHtml(t.color)}">
      <div class="who">${spriteHTML(t.sprite, 44)}<div><b>${escapeHtml(t.name)}</b>${t.ally ? '<span class="ally-tag">Ally</span>' : ""}<small>${t.race ? `${escapeHtml(t.race)} · ` : ""}Rating ${t.rating} · every Skill at ${t.skill}</small><small>${escapeHtml(npcSummary(t))}</small></div></div>
      <div class="roster-actions">
        <button class="mini-btn" type="button" data-npc-edit="${t.id}">Edit</button>
        <button class="mini-btn" type="button" data-npc-copy="${t.id}">Duplicate</button>
        <button class="mini-btn warn" type="button" data-npc-delete="${t.id}">Delete</button>
      </div></article>`).join("");
  return `<div class="gm-panel">
    <div class="panel-head"><h2>NPC library <span class="count">${g.npcs.length} saved on this computer</span></h2>
      <button class="menu-btn primary small" type="button" data-npc-new>+ New NPC</button></div>
    <div class="roster">${list || `<div class="empty">No NPCs yet.</div>`}</div>
  </div>`;
}

// NPC gear and Threshold (Jason, 2026-12-08; engine/npcgear.js, approved preview npcgear-preview.html).
let npcWeaponTab = "cm";
const npcWeaponPic = (w) => (!w ? `<span class="npc-none">∅</span>` : w.bm ? `<img class="npc-bm-art" src="${bmArtURL(w.name)}" alt="">` : itemArt(w));
const npcArmorText = (c) => {
  const move = GEAR_MOVE[c?.id] ? ` · Move Speed ${GEAR_MOVE[c.id] > 0 ? "+" : "−"}${Math.abs(GEAR_MOVE[c.id])}` : "";
  return (c?.armor?.length ? `Armor ${c.armor.map(pointText).join(" ")}` : "Clothing, no armor") + move;
};
const fmtMult = (n) => String(Math.round(n * 10) / 10);
// "×25 from PER" or "×25 from PER → ×30".
const multHint = (base, mod, from) => `×${fmtMult(base)} from ${from}${Number.isFinite(mod) && mod !== 0 ? ` → <b>×${fmtMult(Math.max(NPC_MULT_MIN, base + mod))}</b>` : ""}`;
function npcAutoThreshold(t) { return hpThreshold(buildNpc({ ...t, threshold: null }, "preview")); }
// Extra Stability (Jason, 2026-12-20; engine/extrastability.js): for boss fights.
const extraStabilityText = (n) => (n > 0 ? `<b>${CONFIG.stabilityMarks + n} ○</b> Stability in all, plus ${CONFIG.coreMarks} ✕ Core. Every hit that gets past armor breaks at least one.` : `For bosses: ○ marks on top of the usual ${CONFIG.stabilityMarks}.`);
function npcGearHTML(t) {
  const auto = npcAutoThreshold(t);
  const w = npcWeaponListing(t.weapon);
  const list = npcWeaponTab === "bm" ? NPC_BM_WEAPONS.map((i) => ({ ...i, bm: true })) : NPC_CM_WEAPONS;
  const tiles = [`<button type="button" class="npc-wtile ${!t.weapon ? "on" : ""}" data-npc-weapon=""><span class="npc-none">∅</span>No weapon</button>`]
    .concat(list.map((x) => `<button type="button" class="npc-wtile ${t.weapon?.id === x.id ? "on" : ""}" data-npc-weapon="${x.id}" data-from="${x.bm ? "bm" : "cm"}" title="${escapeHtml(x.name)}">${npcWeaponPic(x)}${escapeHtml(x.name)}</button>`)).join("");
  const slots = NPC_WEAR_ORDER.map((s) => {
    const choices = npcWearChoices(s);
    const pick = choices.find((c) => c.id === t.wear?.[s]);
    // Custom armor (Jason, 2026-12-08): the GM types this body part's points.
    const custom = isCustomWear(t.wear?.[s]);
    const text = custom ? t.wear[s].slice(CUSTOM_PREFIX.length) : "";
    let note = "&nbsp;";
    if (custom) {
      try { const pts = parseNpcArmor(text); note = pts.length ? `Armor ${pts.map(pointText).join(" ")}` : "No points yet: this body part is exposed."; } catch (err) { note = `<span class="npc-custom-err">${escapeHtml(err.message)}</span>`; }
    } else if (pick) note = npcArmorText(pick);
    return `<div class="npc-slot"><div class="npc-pic">${custom ? `<span class="npc-none">⛨</span>` : !pick ? "" : pick.bm ? `<img class="npc-bm-art" src="${bmArtURL(pick.name)}" alt="">` : itemArt(pick)}</div><div class="grow">
      <label for="npc-slot-${s}">${SLOT_NAMES[s]}</label>
      <select id="npc-slot-${s}" data-npc-wear="${s}"><option value="">Nothing</option><option value="custom" ${custom ? "selected" : ""}>Custom armor…</option>${choices.map((c) => `<option value="${c.id}" ${t.wear?.[s] === c.id ? "selected" : ""}>${escapeHtml(c.name)}${c.bm ? " (Black Market)" : ""}</option>`).join("")}</select>
      ${custom ? `<input type="text" class="npc-custom" data-npc-custom="${s}" value="${escapeHtml(text)}" placeholder="e.g. 5S 5S 3T" aria-label="${SLOT_NAMES[s]} armor points" spellcheck="false">` : ""}
      <small>${note}</small></div></div>`;
  }).join("");
  // Damage multipliers (Jason, 2026-12-08): a + or − on the STR (melee) or PER (guns) multiplier; blank = none.
  const pc = buildNpc({ ...t, meleeMult: null, firearmsMult: null }, "preview");
  const autoMult = { meleeMult: strengthMultiplier(attributeRating(pc, "STR")), firearmsMult: strengthMultiplier(attributeRating(pc, "PER")) };
  const multRow = (k, label, from) => `<label class="npc-mult"><span>${label}</span><span class="npc-mult-x">±</span><input type="number" min="-${NPC_MULT_MAX}" max="${NPC_MULT_MAX}" step="0.1" inputmode="decimal" data-npc-mult="${k}" value="${t[k] ?? ""}" placeholder="+0" aria-label="${label} damage multiplier, plus or minus"><small>${multHint(autoMult[k], t[k], from)}</small></label>`;
  return `<div class="npc-gear">
    <div class="field-label">Damage multipliers</div>
    <div class="npc-mults">${multRow("meleeMult", "Melee", "STR")}${multRow("firearmsMult", "Firearms", "PER")}</div>
    <div class="field-label">HP Threshold</div>
    <div class="npc-thr">
      <input type="number" min="1" max="${NPC_THRESHOLD_MAX}" step="1" inputmode="numeric" data-npc-thr value="${t.threshold ?? ""}" placeholder="${auto ?? ""}" aria-label="HP Threshold">
      <span class="npc-thr-auto">${t.threshold == null ? `Auto: <b>${auto ?? "—"}</b> from Health. Type a number to set it.` : `Auto would be ${auto ?? "—"}.`}</span>
      ${t.threshold != null ? `<button class="mini-btn" type="button" data-npc-thr-auto>Back to auto</button>` : ""}
    </div>
    <div class="field-label">Extra Stability</div>
    <div class="npc-thr">
      <input type="number" min="0" max="${EXTRA_STABILITY_MAX}" step="1" inputmode="numeric" data-npc-stab value="${t.stability || ""}" placeholder="0" aria-label="Extra Stability">
      <span class="npc-thr-auto npc-stab-text">${extraStabilityText(t.stability)}</span>
    </div>
    <div class="field-label">Weapon</div>
    <div class="npc-wsel"><div class="npc-pic">${npcWeaponPic(w)}</div><div class="grow"><b>${w ? escapeHtml(w.name) : "No weapon"}</b><small>${!w ? "Fights unarmed (Punch, Kick…)" : w.bm ? `Black Market · ${escapeHtml(w.text || "")}` : escapeHtml(w.tag || "")}</small></div></div>
    <div class="npc-wtabs"><button type="button" data-npc-wtab="cm" class="${npcWeaponTab === "cm" ? "on" : ""}">Cart Mart (${NPC_CM_WEAPONS.length})</button><button type="button" data-npc-wtab="bm" class="${npcWeaponTab === "bm" ? "on" : ""}">Black Market (${NPC_BM_WEAPONS.length})</button></div>
    <div class="npc-wgrid">${tiles}</div>
    <div class="field-label">Armor and clothing</div>
    <div class="npc-slots">${slots}</div>
  </div>`;
}

function npcSummary(t) {
  const c = buildNpc(t, "preview");
  const punch = actionTiming(c, "punch");
  return `Decides in ${decisionFillSeconds(c).toFixed(1)} s · Punch ${(punch.preparation.seconds + punch.execution.seconds + punch.recovery.seconds).toFixed(1)} s · HP Threshold ${hpThreshold(c) ?? "—"}${t.stability > 0 ? ` · Stability ${CONFIG.stabilityMarks + t.stability}` : ""} · Exertion ${exertionMax(c)}${npcWeaponListing(t.weapon) ? ` · ${npcWeaponListing(t.weapon).name}` : ""}`;
}

function npcEditorHTML(t) {
  const error = validateNpc(t);
  const c = buildNpc(t, "preview");
  const dice = c.attributes.STR.dice;
  const diceText = (() => { const n = {}; for (const d of dice) n[d] = (n[d] || 0) + 1; return Object.entries(n).sort((a, b) => b[0] - a[0]).map(([d, k]) => `${k}d${d}`).join(" + "); })();
  return `<div class="gm-panel npc-editor">
    <div class="panel-head"><h2>${t.isNew ? "New NPC" : `Edit ${escapeHtml(t.name || "NPC")}`}</h2></div>
    <label class="field">Name<input data-npc-field="name" maxlength="32" value="${escapeHtml(t.name)}" placeholder="e.g. Street Thug"></label>
    <label class="npc-ally"><input type="checkbox" data-npc-field="ally" ${t.ally ? "checked" : ""}> Ally <small>fights on the players' side</small></label>
    <div class="form-grid">
      <label class="field">Rating <small>sets every Attribute</small><select data-npc-field="rating">${Array.from({ length: TOP_RATING }, (_, i) => `<option value="${i + 1}" ${t.rating === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>
      <label class="field">Race <small>optional</small><select data-npc-field="race"><option value="" ${t.race ? "" : "selected"}>None</option>${RACES.map((r) => `<option value="${r}" ${t.race === r ? "selected" : ""}>${r}${NPC_ONLY_RACES.includes(r) ? " (NPC only)" : ""}</option>`).join("")}</select></label>
      <label class="field">Skill level <small>every Skill, ${NPC_SKILL_SUGGESTED} or less suggested</small><input type="number" data-npc-field="skill" min="0" step="1" inputmode="numeric" value="${Number.isFinite(t.skill) ? t.skill : ""}"></label>
      <label class="field">Poise <small>shrugs off Staggers</small><select data-npc-field="poise"><option value="" data-npc-autopoise ${t.poise == null ? "selected" : ""}>Auto (${1 + Math.floor((t.skill || 0) / 2)})</option>${Array.from({ length: 11 }, (_, i) => `<option value="${i}" ${t.poise === i ? "selected" : ""}>${i}</option>`).join("")}</select></label>
    </div>
    <div class="npc-preview">Every Attribute: <b>${diceText}</b> · <span data-npc-summary>${escapeHtml(npcSummary(t))}</span></div>
    <div class="field-label">ATB color</div>
    <div class="swatches">${ATB_SWATCHES.map((col) => `<button type="button" class="swatch ${t.color === col ? "on" : ""}" data-npc-color="${col}" style="--c:${col}" aria-label="Color ${col}"></button>`).join("")}
      <label class="swatch custom ${ATB_SWATCHES.includes(t.color) ? "" : "on"}" style="--c:${escapeHtml(t.color)}"><input type="color" data-npc-field="color" value="${escapeHtml(t.color)}" aria-label="Any color"><span>+</span></label></div>
    <div class="field-label">Icon</div>
    <div class="icon-grid">${SPRITES.map((s) => `<button type="button" class="icon-pick ${t.sprite === s ? "on" : ""}" data-npc-sprite="${s}" title="${s.replaceAll("-", " ")}" style="--c:${escapeHtml(t.color)}">${spriteHTML(s, 48)}</button>`).join("")}</div>
    ${npcGearHTML(t)}
    ${error ? `<div class="menu-msg">${escapeHtml(error)}</div>` : ""}
    <div class="wizard-nav"><button class="menu-btn" type="button" data-npc-cancel>Cancel</button><button class="menu-btn primary" type="button" data-npc-save ${error ? "disabled" : ""}>Save NPC</button></div>
  </div>`;
}

// --------------------------------------------------------------- Inbox -----
// Jason, 2026-11-29: "The GM can also send and receive messages through it."
// Messages both ways, players' self-checks, and requests (approve / deny).
const inboxTime = (at) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function inboxHTML(ui, g) {
  const h = ui.host;
  const list = h.inbox.slice().reverse();
  const fresh = (e) => e.unread || g.freshInbox?.has(e.id);
  const row = (e) => {
    const who = e.from === "gm" ? `You → ${escapeHtml(e.toName || "Everyone")}` : `${escapeHtml(e.fromName)}`;
    let body = (e.text ? `<p>${escapeHtml(e.text)}</p>` : "") + (e.file ? `<div>${fileChipHTML(h.code, e.file, { gm: true })}</div>` : "");
    let tag = e.file ? (e.file.kind === "pdf" ? "pdf" : "picture") : "message";
    if (e.kind === "self-check" && e.check) {
      tag = "self-check";
      body = `<p>Rolled <b>${e.check.attr} + ${escapeHtml(e.check.skill)}</b>: <b class="roll-total">${e.check.total}</b> <small>${e.check.typed ? "(typed by the player)" : `(dice ${e.check.results.join(", ")})`}</small>${e.check.unchecked ? ` <small title="The dice didn't match what your screen expected">(unverified)</small>` : ""}</p>${e.text && e.text !== "Self-check" ? `<p>${escapeHtml(e.text)}</p>` : ""}`;
    } else if (e.kind === "drop" && e.drop) {
      // Black Market (Jason, 2026-12-01): set the drop, then mark it received.
      tag = "black market";
      const d = e.drop;
      // The dealer's honesty and what was rolled (Jason, 2026-12-06: the GM sees it and can change it).
      const OUT = { clean: "Clean deal", late: "Late (+2d20 minutes)", fake: "Fake (counterfeit)", ghost: "No-show (nothing at the drop)", snitch: "Snitch (Vector Score −1D4%)" };
      const outcome = d.dealer ? `<p class="fine">@${escapeHtml(d.dealer)} is <b>${escapeHtml(d.honesty)}</b>. Rolled: <b>${escapeHtml(OUT[d.outcome] || d.outcome)}</b>. Only you see this.</p>` : "";
      const pickOutcome = d.dealer && d.stage !== "done" ? `<label class="field">What happens<select data-drop-outcome="${e.id}">${bmOutcomesFor(d.item).map((k) => `<option value="${k}" ${k === d.outcome ? "selected" : ""}>${OUT[k]}</option>`).join("")}</select></label>` : "";
      const sg = d.suggest || {};
      body = `<p>${escapeHtml(e.text)}</p>${outcome}${d.stage === "schedule"
        ? `<div class="bm-drop-form" data-drop-form="${e.id}">
            ${pickOutcome}
            <label class="field">Drop time<input data-drop="time" maxlength="60" placeholder="e.g. 11:40 PM tonight" value="${escapeHtml(sg.time || "")}"></label>
            <label class="field">Drop place<input data-drop="place" maxlength="120" placeholder="e.g. Locker 17, Union Station" value="${escapeHtml(sg.place || "")}"></label>
            <label class="field">Player hears in (play-clock minutes, 1d${BM_RULES.tellDie}; Late adds 2d${BM_RULES.tellDie})<span class="bm-roll"><input data-drop="minutes" type="number" min="${d.instant ? 0 : 1}" max="${maxTellMinutes()}" placeholder="1–${maxTellMinutes()}" value="${d.instant ? 0 : sg.minutes || ""}">${d.instant ? `<small>No Questions Asked: they hear at once.</small>` : ""}</span></label>
            <div class="inbox-actions"><button type="button" class="mini-btn go" data-drop-send="${e.id}">Set the drop</button></div></div>`
        : d.stage === "receive"
          ? `${pickOutcome}<div class="inbox-actions"><button type="button" class="mini-btn go" data-drop-received="${e.id}">Received</button></div>`
          : d.time ? `<p class="inbox-status approved">✓ Drop set: ${escapeHtml(d.time)}, ${escapeHtml(d.place)} · they hear in ${d.minutes} min</p>` : `<p class="inbox-status approved">✓ Received: in their inventory</p>`}`;
    } else if (e.kind === "item-use" && e.use) {
      // A player used an item (Jason, 2026-12-06): already read, with Undo.
      tag = "item";
      body = `<p>${escapeHtml(e.text)}</p>${e.use.undone ? `<p class="inbox-status denied">↺ Undone: they have it back</p>` : `<div class="inbox-actions"><button type="button" class="mini-btn" data-use-undo="${e.id}">Undo</button></div>`}`;
    } else if (e.kind === "item-use") {
      tag = "item"; // used in a fight: no Undo
      body = `<p>${escapeHtml(e.text)}</p>`;
    } else if (e.kind === "network") {
      // The Network: a broken chain of events asks what happened (Jason, 2026-12-04).
      tag = "network";
      const n = e.net;
      body = `<p>${escapeHtml(e.text)}</p>${n?.kind === "chain" ? (n.done ? `<p class="inbox-status ${n.done === "continued" ? "approved" : "denied"}">${n.done === "continued" ? "✓ NPC completed this: the chain went on" : "✗ Chain of events ended"}</p>`
        : `<div class="inbox-actions"><button type="button" class="mini-btn go" data-chain-go="${e.id}">NPC completed this</button><button type="button" class="mini-btn" data-chain-end="${e.id}">End Chain of Events</button></div>`) : ""}`;
    } else if (e.kind === "request" && e.request) {
      tag = "request";
      const r = e.request;
      body = `<p>Asks: <b>${escapeHtml(r.label)}</b></p>${e.text ? `<p>${escapeHtml(e.text)}</p>` : ""}${r.status === "pending"
        ? `<div class="inbox-actions"><button type="button" class="mini-btn go" data-inbox-approve="${e.id}"${r.action === "rest" ? " data-rest" : ""}>Approve</button><button type="button" class="mini-btn" data-inbox-deny="${e.id}">Deny</button></div>`
        : `<p class="inbox-status ${r.status}">${r.status === "approved" ? "✓ Approved" : "✗ Denied"}</p>`}`;
    } else if (e.kind === "hallucination") {
      tag = "hallucination"; // Ghost Eyes (2026-12-06): a quiet line, already read, no Reply
    } else if (e.kind === "unlock") {
      tag = "unlock"; // Null unlocked (2026-12-11): what it can do, no Reply
    } else if (e.kind === "hack") {
      tag = "hack"; // Signal Hunter (2026-12-07): Read Receipts / Leaked Script, a quiet line, no Reply
    }
    return `<article class="inbox-entry ${e.from === "gm" ? "sent" : "got"} ${tag} ${fresh(e) ? "fresh" : ""}">
      <header><b>${who}</b><span class="inbox-tag">${tag}</span><time>${inboxTime(e.at)}</time></header>${body}
      ${e.from !== "gm" && e.from !== "network" && e.kind !== "request" && e.kind !== "drop" && e.kind !== "item-use" && e.kind !== "hallucination" && e.kind !== "hack" && e.kind !== "unlock" ? `<button type="button" class="mini-btn" data-inbox-reply="${escapeHtml(e.from)}">Reply</button>` : ""}</article>`;
  };
  const noParty = !Object.keys(h.characters).length;
  return `<div class="gm-panel">
    <section class="tool-card inbox-card"><h2>Inbox <span class="count">${list.length ? `${list.length} item${list.length === 1 ? "" : "s"}` : "empty"}</span></h2>
      <p class="fine">Messages from players, the self-checks they roll on their own Skills, and their requests to approve or deny.</p>
      <div class="inbox-send">
        <select data-ib="to" aria-label="Send to">${recipientOptions(ui)}</select>
        <textarea data-ib="text" data-keep="inbox-text" rows="2" maxlength="400" placeholder="Write a message…" aria-label="Message"></textarea>
        <button type="button" class="menu-btn primary" data-inbox-send ${noParty ? "disabled" : ""}>Send</button>
      </div>
      <div class="inbox-file-row">
        <button type="button" class="mini-btn" data-ib-attach>📎 Attach a picture or PDF</button>
        ${g.attach ? `<span class="file-name">${g.attach.kind === "pdf" ? "📄" : "🖼"} ${escapeHtml(g.attach.name)}</span>
          <span class="inbox-keep" role="radiogroup" aria-label="Keep the file?"><label><input type="radio" name="ib-keep" value="auto" ${g.attachKeep !== "pin" ? "checked" : ""}> Auto-delete at End Session</label><label><input type="radio" name="ib-keep" value="pin" ${g.attachKeep === "pin" ? "checked" : ""}> 📌 Pin</label></span>
          <button type="button" class="mini-btn" data-ib-detach aria-label="Remove the attachment">✕</button>` : `<small class="fine">Up to 10 MB. Pictures open as a shared whiteboard everyone can draw on.</small>`}
        <input type="file" data-ib-file accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" hidden>
      </div>
      <div class="inbox-list">${list.length ? list.map(row).join("") : `<div class="empty">Nothing yet. When a player writes to you or rolls a self-check, it shows up here.</div>`}</div>
      ${list.length ? `<button type="button" class="mini-btn" data-inbox-clear>Clear inbox</button>` : ""}
    </section></div>`;
}

// ------------------------------------------------------ Prompt & Give -----
function recipientOptions(ui, { everyone = true } = {}) {
  const party = partyEntries(ui);
  return `${everyone ? `<option value="all">Everyone</option>` : ""}${party.map(({ pid, c, online }) => `<option value="${pid}">${escapeHtml(c.name)}${online ? "" : " (offline)"}</option>`).join("")}`;
}

// "Pick who once" (Jason, 2026-12-30, on "GM Tab Layouts Preview.html"): the characters at the top, and every line under them
// goes to the ones picked. Results show in the Rolls box above the tabs, so they aren't repeated here*.
function promptHTML(ui) {
  const h = ui.host, g = gmState(ui);
  const noParty = !Object.keys(h.characters).length;
  // Milestone: who still has a reward to choose.
  const waiting = partyEntries(ui).filter(({ c }) => c.pendingMilestones?.length);
  const nextN = h.milestones + 1;
  const who = pickedWho(g, h.characters), all = who === "all", party = partyEntries(ui);
  const on = (pid, c) => (all ? !c.deceased : who.includes(pid));
  const names = all ? "Everyone" : who.length ? who.map((pid) => h.characters[pid].name).join(", ") : "nobody: tap a character";
  const off = noParty || !(all || who.length) ? "disabled" : "";
  const pool = h.bmPool, dc = defaultDifficulty(h.milestones);
  return `<div class="gm-panel">
    ${noParty ? `<div class="empty">Prompts and rewards go to characters. None in the party yet.</div>` : `<div class="gm-head"><h2>Who <span class="count" aria-live="polite">${escapeHtml(names)}</span></h2><button type="button" class="mini-btn ${all ? "go" : ""}" data-who-all aria-pressed="${all}">Everyone</button></div>
    <div class="gm-chips">${party.map(({ pid, c, online }) => `<button type="button" class="gm-chip ${on(pid, c) ? "on" : ""}" style="--c:${escapeHtml(c.color || "#14b8a6")}" data-who="${pid}" aria-pressed="${on(pid, c)}">${spriteHTML(c.sprite, 36)}<span class="t"><b>${escapeHtml(c.name)}</b>${c.deceased ? "<small>DECEASED</small>" : online ? "" : "<small>offline</small>"}</span><span class="tick" aria-hidden="true">${on(pid, c) ? "✓" : ""}</span></button>`).join("")}</div>`}
    <section class="tool-card pg-lines">
      <div class="pg-line"><h2>Check ${helpButton(g, "check")}</h2><div class="in">
          <select data-p="attr" aria-label="Attribute">${[...ATTRIBUTES, "NUL"].map((a) => `<option value="${a}">${a} · ${ATTRIBUTE_NAMES[a]}</option>`).join("")}</select>
          <select data-p="skill" aria-label="Skill"><option value="">No Skill</option>${pickableSkills(EVERY_SKILL, Object.values(SECRET_SKILLS), Object.values(h.characters || {})).map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}</select>
          <label class="pg-num">Difficulty<input data-p="dc" type="number" min="0" max="9999" value="${dc}"></label>
          <button type="button" class="mini-btn ${h.secretDc ? "go" : ""}" data-secret-dc aria-pressed="${h.secretDc}" title="Players and the stream see the roll and SUCCESS! or FAILURE, never the number">Secret: ${h.secretDc ? "on" : "off"}</button>
          <input class="wide" data-p="text" maxlength="200" placeholder="What are they trying?" aria-label="What are they trying?"></div>
        <button class="menu-btn primary small" type="button" data-send-check ${off}>Send</button>
        ${helpText(g, "check", `Difficulty 0 is an open roll; the default is ${dc} now. Secret: players and the stream see the roll and SUCCESS! or FAILURE, never the number. A hidden Attribute is revealed (Rating 1) when you ask for it, and the player sees it unlock.`)}</div>
      <div class="pg-line"><h2>Give</h2><div class="in">
          <select data-g="kind" aria-label="Reward">${GIFT_KINDS.map((k) => `<option value="${k}">${k === "Restore" ? "Restore HP & Exertion" : k}</option>`).join("")}</select>
          <label class="pg-num">Amount<input data-g="amount" type="number" min="1" max="999999" value="1"></label>
          <input class="wide" data-g="text" maxlength="80" placeholder="Item name or note" aria-label="Item name or note"></div>
        <button class="menu-btn primary small" type="button" data-give ${off}>Give</button></div>
      <div class="pg-line"><h2>Message</h2><div class="in"><input class="wide" data-m="text" maxlength="400" placeholder="Pops up on their screen" aria-label="Message"></div>
        <button class="menu-btn primary small" type="button" data-message ${all || who.length ? "" : "disabled"}>Send</button></div>
    </section>
    <span class="side-label">For the whole table</span>
    <div class="pg-duo">
      <section class="tool-card pass-time-card"><div class="gm-head"><h2>Pass time <span class="count">play time ${formatPlayTime(clockMs(h.clock))}</span></h2>${helpButton(g, "time")}</div>
        <div class="pass-quick">${[["+15 min", 15 * 60000], ["+1 hour", 3600000], ["+8 hours", 8 * 3600000], ["+1 day", 86400000]].map(([l, ms]) => `<button class="mini-btn" type="button" data-pass-quick="${ms}" data-label="${l.slice(1)}">${l}</button>`).join("")}</div>
        <div class="pass-row">
          <input data-pass="amount" type="number" min="1" max="9999" value="1" aria-label="How much time">
          <select data-pass="unit" aria-label="Unit"><option value="60000">minutes</option><option value="3600000" selected>hours</option><option value="86400000">days</option></select>
          <button class="menu-btn primary small" type="button" data-pass-time>Pass time</button>
        </div>
        ${helpText(g, "time", "Skip ahead (travel, sleep, a quiet afternoon). It adds to the play clock, so Cart Mart drones arrive sooner, and every player is told.")}
      </section>
      <section class="tool-card milestone-card"><div class="gm-head"><h2>Milestone <span class="count">${h.milestones ? `${h.milestones} completed` : "none yet"}</span></h2>${helpButton(g, "mile")}</div>
        <button class="menu-btn primary milestone-btn" type="button" data-milestone ${noParty ? "disabled" : ""}>🏆 Milestone Complete!<small>milestone ${nextN} · every player chooses a reward</small></button>
        ${helpText(g, "mile", `At the end of a session: every player chooses one of up to three Abilities drawn at random from their own lottery (weighted by their Attributes) or <b>${milestoneXp(nextN)} XP</b> (4 XP at Milestone 1, then 1 more each Milestone).`)}
        ${waiting.length ? `<div class="check-list">${waiting.map(({ c }) => `<div class="check-row"><span><b>${escapeHtml(c.name)}</b></span><span class="waiting">choosing a reward (${c.pendingMilestones.map((m) => `milestone ${m.xp ?? m.n}`).join(", ")})…</span></div>`).join("")}</div>` : ""}
        ${noParty ? "" : `<div class="gm-head pg-bm"><h2>Black Market <span class="count">${h.bmUnlocked ? "open for every player" : `${pool.points} / ${pool.target} points`}</span></h2>${helpButton(g, "bm")}</div>
        ${h.bmUnlocked ? "" : `<div class="bm-meter" aria-hidden="true"><i style="width:${Math.min(100, (pool.points / Math.max(1, pool.target)) * 100)}%"></i></div>`}
        ${helpText(g, "bm", h.bmUnlocked ? "Players shop it from their Equipment tab with Yomi (give Yomi above)." : `Opens for everyone at ${pool.target} points (${Object.keys(h.characters).length} PC${Object.keys(h.characters).length === 1 ? "" : "s"} × ${BM_RULES.pointsPerPc}). Each PC is worth Computers × Milestones completed (${pool.milestones}).`)}
        ${h.bmUnlocked || !g.help.bm ? "" : `<div class="check-list">${pool.perPc.map((p) => `<div class="check-row"><span><b>${escapeHtml(p.name)}</b> · Computers ${p.computers}</span><span>${p.points}</span></div>`).join("")}</div>`}`}
      </section>
    </div>
  </div>`;
}

// Snapshots (ui/snapshots.js): automatic copies of the campaign in this browser.
const snapReason = { timed: "every 15 min", milestone: "after a Milestone", end: "End Session" };
function snapshotsHTML(g) {
  const list = g.snaps;
  const rows = !list ? `<div class="empty">Loading…</div>`
    : list.length ? list.map((s) => `<div class="snap-row"><span><b>${new Date(s.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</b><small>${snapReason[s.reason] || s.reason} · Session ${s.session} · ${s.milestones} Milestone${s.milestones === 1 ? "" : "s"} · ${s.party} character${s.party === 1 ? "" : "s"}</small></span><button class="mini-btn" type="button" data-snap-restore="${escapeHtml(s.id)}">Restore</button></div>`).join("")
      : `<div class="empty">None yet. The first is taken 15 minutes after you start hosting.</div>`;
  return `<section class="tool-card"><h2>Restore a snapshot <span class="count">${list?.length || 0}</span></h2>
      <p class="fine">This browser keeps a copy of the campaign every 15 minutes and after each Milestone, in case something goes wrong. Restoring one puts the campaign back the way it was then.</p>
      <div class="snap-rows">${rows}</div>
    </section>`;
}

// Save the whole campaign to a file. Returns the file, or null if it wasn't saved.
async function saveCampaignNow(ui) {
  const g = gmState(ui);
  const h = ui.host;
  const file = campaignFile(h.campaignData({ npcs: g.npcs, commandWindowBonus: cwBonus() }));
  const ok = await downloadJSON(campaignFileName(h.code), JSON.stringify(file, null, 2), "Vector campaign");
  if (!ok) return null;
  markBackup(h.code);
  return file;
}

// "Save a backup file?" with a one-click save (End Session, and every 4 hours of hosting). The button is
// in the page, so the download comes straight from the GM's click.
export function offerBackup(ui, { kicker = "backup", title = "Save a backup file?", text = "" } = {}) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(kicker)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <div class="fine">One file with the whole campaign: the party, the play clock, Milestones, NPCs. Keep it somewhere safe.</div>
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">Not now</button>
        <button class="menu-btn primary" data-answer="yes" type="button">Save backup file</button>
      </div>
    </div>`);
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  const yes = layer.querySelector('[data-answer="yes"]');
  yes.addEventListener("click", async () => { yes.disabled = true; await saveCampaignNow(ui); close(); });
  yes.focus();
  return close;
}

// Load a campaign file into this room: the Settings tab, and the first campaign setup screen
// (Jason, 2026-12-04). say(text) shows the result. Returns true once loaded.
export async function loadCampaignFromFile(ui, say) {
  const g = gmState(ui);
  const h = ui.host;
  const picked = await pickJSONFile(20 * 1024 * 1024, "That file is too big to be a Vector campaign.");
  if (picked == null) return false;
  if (typeof picked === "object") { say(picked.error); return false; }
  const read = readCampaignFile(picked);
  if (!read.ok) { say(read.error); return false; }
  const c = read.campaign;
  const names = Object.values(c.party).map((x) => x.name);
  const now = Object.values(h.characters).map((x) => x.name);
  const when = c.savedAt ? new Date(c.savedAt).toLocaleString() : "an unknown date";
  const replaces = now.length || h.setup ? `\n\nThis REPLACES this room's party${now.length ? ` (${now.join(", ")})` : ""}, play clock and Milestones. Save the current campaign first if you want to keep it.` : "";
  if (!confirm(`Load the campaign saved ${when}?\n\nParty: ${names.join(", ") || "nobody"}\nSession ${c.clock.session} · ${c.milestones} Milestone${c.milestones === 1 ? "" : "s"}${c.npcs ? ` · ${c.npcs.length} NPC${c.npcs.length === 1 ? "" : "s"}` : ""}${replaces}`)) return false;
  h.loadCampaign(c);
  if (c.npcs) { g.npcs = c.npcs; saveNpcs(g.npcs); }
  try { localStorage.setItem(CW_BONUS_KEY, String(c.commandWindowBonus)); } catch { /* storage may be blocked */ }
  say(`Campaign loaded: ${names.length} character${names.length === 1 ? "" : "s"}, Session ${c.clock.session}.${read.skipped.length ? ` Couldn't read: ${read.skipped.join(", ")}.` : ""}`);
  return true;
}

// ---------------------------------------------------------------- events ---
export function bindGmTools(root, ui, { render, startEncounter }) {
  const g = gmState(ui);
  const h = ui.host;
  const say = (text) => { g.notice = text; render(); setTimeout(() => { if (g.notice === text) { g.notice = ""; render(); } }, 3200); };
  const keepScroll = () => { const y = window.scrollY; render(); window.scrollTo({ top: y }); };

  // The Story Console (Script tab) and the Quick Check panel (gmstory.js).
  // A file Keyword's encounter (gmkeywordfiles.js): the same as "Load encounter file" on the Encounter tab.
  if (g.tab === "script") bindScript(root, ui, g, { render, say, loadEncounter: (encounter) => {
    g.enc.loaded = encounter;
    g.enc.mode = encounter.mode;
    g.enc.floor = floorOf(encounter.floor).key;
    g.tab = "encounter";
    render();
  } });
  bindQuickCheck(root, ui, g, { render, say });
  root.querySelector("[data-clear-rolls]")?.addEventListener("click", () => { h.checks = (h.checks || []).filter((k) => k.status === "waiting"); render(); });
  root.querySelectorAll("[data-gm-tab]").forEach((b) => b.addEventListener("click", () => {
    g.tab = b.dataset.gmTab;
    sessionStorage.setItem("vector.gmTab", g.tab);
    g.notice = "";
    render();
  }));

  // Play clock (bar above the tabs) and Pass time (Prompt & Give)
  const beginSessionNow = () => {
    const next = h.clock.session + 1;
    if (!confirm(`Begin Session ${next}? The play clock starts, every PC's Vector Score rises ${SESSION_RISE[0]}–${SESSION_RISE[1]}% and their Credit Score moves.`)) return;
    const { drops, unlocked } = h.beginSession();
    say(`Session ${next} begins. ${Object.entries(drops).map(([name, d]) => `${name} +${d.drop}%, credit ${creditChangeText(d.credit)}`).join(", ")}${Object.entries(unlocked).map(([name, k]) => `. ${name} unlocks ${ATTRIBUTE_NAMES[k]}`).join("")}`);
  };
  root.querySelector("[data-clock-begin]")?.addEventListener("click", beginSessionNow);
  root.querySelector("[data-clock-toggle]")?.addEventListener("click", () => { h.toggleClock(); keepScroll(); });
  // End Session (Jason, 2026-12-04): pause the clock, clear auto-delete files, offer a backup file.
  root.querySelector("[data-clock-end]")?.addEventListener("click", () => {
    if (!confirm(`End Session ${h.clock.session}? The play clock pauses, and pictures and PDFs set to auto-delete leave everyone's inbox.`)) return;
    const removed = h.endSession();
    takeSnapshot(h, "end");
    g.snaps = null;
    say(`Session ${h.clock.session} ended. The play clock is paused.${removed ? ` ${removed} auto-delete file${removed === 1 ? "" : "s"} cleared.` : ""}`);
    offerBackup(ui, { kicker: "session ended", title: "Save a backup file?" });
  });
  // Settings: fold a section away or open it.
  root.querySelectorAll("[data-set-fold]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.setFold, card = b.closest(".set-card"), closed = !card.classList.contains("closed");
    if (id === "requests") g.requestsClosed = closed ? Object.keys(h.loadRequests || {}).join() : null;
    else setSectionClosed(id, closed);
    foldCard(card, closed);
    if (id === "music" && closed && songPreview.on) { stopSongPreview(); keepScroll(); } // its Stop button is hidden now
  }));
  // Settings: snapshots
  if (g.tab === "settings" && !g.snaps && !g.snapsLoading) {
    g.snapsLoading = true;
    listSnapshots(h.code).catch(() => []).then((list) => { g.snaps = list; g.snapsLoading = false; if (g.tab === "settings") render(); });
  }
  root.querySelectorAll("[data-snap-restore]").forEach((b) => b.addEventListener("click", async () => {
    const s = g.snaps?.find((x) => x.id === b.dataset.snapRestore);
    if (!s || !confirm(`Restore the snapshot from ${new Date(s.at).toLocaleString()}?

Session ${s.session} · ${s.milestones} Milestone${s.milestones === 1 ? "" : "s"} · ${s.party} character${s.party === 1 ? "" : "s"}

The campaign goes back to how it was then. Anything since is lost (a snapshot of right now is taken first, so you can undo this).`)) return;
    await takeSnapshot(h, "timed", s.id);
    if (await restoreSnapshot(s.id)) location.reload();
    else say("Couldn't restore that snapshot.");
  }));
  const pass = (ms, label) => { h.passTime(ms, label); say(`${label} passed. Play time ${formatPlayTime(clockMs(h.clock))}.`); };
  root.querySelector("[data-pass-time]")?.addEventListener("click", () => {
    if (doubleTap("pass-time")) return; // (the box is back at 1 after the first)
    const n = Math.max(1, Math.min(9999, Math.floor(Number(root.querySelector('[data-pass="amount"]').value) || 1)));
    const sel = root.querySelector('[data-pass="unit"]');
    const unit = sel.options[sel.selectedIndex].text;
    const ms = n * Number(sel.value);
    clearDrafts('[data-pass]');
    pass(ms, `${n} ${n === 1 ? unit.replace(/s$/, "") : unit}`);
  });
  root.querySelectorAll("[data-pass-quick]").forEach((b) => b.addEventListener("click", () => pass(Number(b.dataset.passQuick), b.dataset.label.trim())));

  // Settings: the campaign file
  root.querySelector("[data-campaign-save]")?.addEventListener("click", async () => {
    const file = await saveCampaignNow(ui);
    if (file) say(`Campaign saved: ${Object.keys(file.party).length} character${Object.keys(file.party).length === 1 ? "" : "s"}, Session ${file.clock.session}, ${file.milestones} Milestone${file.milestones === 1 ? "" : "s"}.`);
  });
  root.querySelector("[data-campaign-load]")?.addEventListener("click", () => loadCampaignFromFile(ui, say));

  // Settings: character files
  const meta =(pid) => ({ player: h.players.find((p) => p.id === pid)?.name || "", room: h.code });
  root.querySelectorAll("[data-sheet-print]").forEach((b) => b.addEventListener("click", () => {
    const c = h.characters[b.dataset.sheetPrint];
    if (c) openPrintSheet(c, meta(b.dataset.sheetPrint));
  }));
  root.querySelectorAll("[data-sheet-export]").forEach((b) => b.addEventListener("click", () => {
    const c = h.characters[b.dataset.sheetExport];
    if (c) downloadCharacter(c).then((ok) => { if (ok) say(`Saved ${c.name} to a file.`); });
  }));
  root.querySelector("[data-sheet-load]")?.addEventListener("click", async () => {
    const result = await pickCharacterFile();
    if (!result) return;
    if (!result.ok) return say(result.error);
    g.loadDraft = result.character;
    keepScroll();
  });
  root.querySelector("[data-load-cancel]")?.addEventListener("click", () => { g.loadDraft = null; keepScroll(); });
  root.querySelector("[data-load-print]")?.addEventListener("click", () => { if (g.loadDraft) openPrintSheet(g.loadDraft, { room: h.code }); });
  root.querySelector("[data-load-give]")?.addEventListener("click", () => {
    const pid = root.querySelector("[data-load-to]")?.value;
    const draft = g.loadDraft;
    if (!pid || !draft) return;
    const had = h.characters[pid];
    if (had && !confirm(`Replace ${had.name} with ${draft.name}? ${had.name} is lost unless you exported it.`)) return;
    const c = h.setCharacter(pid, draft);
    g.loadDraft = null;
    if (c) say(`${c.name} now belongs to ${meta(pid).player || "that player"}.`);
  });
  root.querySelectorAll("[data-load-accept]").forEach((b) => b.addEventListener("click", () => {
    const pid = b.dataset.loadAccept;
    const had = h.characters[pid];
    const next = h.loadRequests[pid]?.character;
    if (had && next && !confirm(`Replace ${had.name} with ${next.name} from the player's file? ${had.name} is lost unless you exported it.`)) return;
    h.acceptLoad(pid);
  }));
  root.querySelectorAll("[data-load-decline]").forEach((b) => b.addEventListener("click", () => h.declineLoad(b.dataset.loadDecline)));
  root.querySelectorAll("[data-load-view]").forEach((b) => b.addEventListener("click", () => {
    const req = h.loadRequests[b.dataset.loadView];
    if (req) openPrintSheet(req.character, meta(b.dataset.loadView));
  }));

  // Encounter
  root.querySelectorAll("[data-enc-pc]").forEach((b) => b.addEventListener("change", () => {
    g.enc.pcs ||= {};
    g.enc.pcs[b.dataset.encPc] = b.checked;
    keepScroll();
  }));
  root.querySelectorAll("[data-enc-npc]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.encNpc;
    g.enc.npcs[id] = Math.max(0, Math.min(12, (g.enc.npcs[id] || 0) + Number(b.dataset.d)));
    keepScroll();
  }));
  // Quick NPC: a card filled in from the Milestones, with a random name, color and icon.
  root.querySelector("[data-enc-quick-new]")?.addEventListener("click", () => { g.qcard = newQuickCard(quickCtx(ui)); keepScroll(); });
  const qhost = root.querySelector("[data-qn-host]");
  if (qhost && g.qcard) mountQuickCard(qhost, g.qcard, quickCtx(ui), {
    onCancel: () => { g.qcard = null; keepScroll(); },
    onAdd: (template, count, save) => {
      g.qcard = null;
      if (save) { g.npcs.push(template); saveNpcs(g.npcs); g.enc.npcs[template.id] = count; } else g.enc.quick.push({ template, count });
      const y = window.scrollY;
      say(`${template.name}${count > 1 ? ` ×${count}` : ""} added to this fight${save ? ", and saved to the NPC list" : ""}.`);
      window.scrollTo({ top: y });
    },
  });
  root.querySelectorAll("[data-enc-quick]").forEach((b) => b.addEventListener("click", () => {
    const i = Number(b.dataset.encQuick);
    const q = g.enc.quick[i];
    if (!q) return;
    q.count = Math.min(12, q.count + Number(b.dataset.d));
    if (q.count <= 0) g.enc.quick.splice(i, 1);
    keepScroll();
  }));
  root.querySelectorAll("[data-enc-mode]").forEach((b) => b.addEventListener("click", () => { g.enc.mode = b.dataset.encMode; keepScroll(); }));
  root.querySelector("[data-cw-bonus]")?.addEventListener("change", (e) => {
    const seconds = Math.max(0, Math.min(3600, Math.round(Number(e.target.value) || 0)));
    try { localStorage.setItem(CW_BONUS_KEY, String(seconds)); } catch { /* storage may be blocked */ }
    keepScroll();
  });
  root.querySelector(".floor-pick")?.addEventListener("toggle", (e) => { g.floorOpen = e.target.open; });
  root.querySelectorAll("[data-enc-floor]").forEach((b) => b.addEventListener("click", () => {
    g.enc.floor = b.dataset.encFloor;
    try { localStorage.setItem(FLOOR_KEY, g.enc.floor); } catch { /* storage may be blocked */ }
    keepScroll();
  }));
  root.querySelectorAll("[data-enc-arena]").forEach((b) => b.addEventListener("click", () => {
    const [cols, rows] = b.dataset.encArena.split("x").map(Number);
    g.enc.arena = { cols, rows };
    keepScroll();
  }));
  root.querySelectorAll("[data-enc-arena-cols], [data-enc-arena-rows]").forEach((n) => n.addEventListener("change", () => {
    g.enc.arena = clampArena({ cols: root.querySelector("[data-enc-arena-cols]").value, rows: root.querySelector("[data-enc-arena-rows]").value });
    keepScroll();
  }));
  root.querySelector("[data-enc-start]")?.addEventListener("click", () => startEncounter(encounterChoice(ui)));
  root.querySelectorAll("[data-enc-load]").forEach((b) => b.addEventListener("click", async () => {
    const text = await pickJSONFile(ENCOUNTER_FILE_MAX, "That file is too big to be an encounter.");
    if (!text) return;
    if (text.error) { say(text.error); return; }
    const r = parseEncounterFile(text);
    if (!r.ok) { say(r.error); return; }
    g.enc.loaded = r.encounter;
    g.enc.mode = r.encounter.mode;
    g.enc.floor = floorOf(r.encounter.floor).key;
    say(`Loaded "${r.encounter.name}": ${encounterSummary(r.encounter)}.`);
    keepScroll();
  }));
  root.querySelector("[data-enc-unload]")?.addEventListener("click", () => { g.enc.loaded = null; keepScroll(); });

  // NPCs
  const findNpc = (id) => g.npcs.find((t) => t.id === id);
  root.querySelector("[data-npc-new]")?.addEventListener("click", () => {
    g.edit = { id: `npc${Date.now().toString(36)}`, name: "", sprite: "Laborer", color: "#f43f5e", rating: 2, skill: 1, isNew: true };
    render();
  });
  root.querySelectorAll("[data-npc-edit]").forEach((b) => b.addEventListener("click", () => { const t = findNpc(b.dataset.npcEdit); g.edit = JSON.parse(JSON.stringify(t)); npcWeaponTab = t.weapon?.from === "bm" ? "bm" : "cm"; render(); }));
  root.querySelectorAll("[data-npc-copy]").forEach((b) => b.addEventListener("click", () => {
    const t = findNpc(b.dataset.npcCopy);
    g.npcs.push({ ...t, id: `npc${Date.now().toString(36)}`, name: `${t.name} (copy)` });
    saveNpcs(g.npcs);
    keepScroll();
  }));
  root.querySelectorAll("[data-npc-delete]").forEach((b) => b.addEventListener("click", () => {
    const t = findNpc(b.dataset.npcDelete);
    if (!confirm(`Delete ${t.name} from your NPC library?`)) return;
    g.npcs = g.npcs.filter((x) => x !== t);
    delete g.enc.npcs[t.id];
    saveNpcs(g.npcs);
    keepScroll();
  }));
  if (g.edit) {
    const e = g.edit;
    root.querySelectorAll("[data-npc-field]").forEach((input) => {
      const field = input.dataset.npcField;
      const apply = () => {
        if (field === "poise") { if (input.value === "") delete e.poise; else e.poise = Number(input.value); return; }
        if (field === "ally") { if (input.checked) e.ally = true; else delete e.ally; return; }
        if (field === "skill") { e.skill = input.value.trim() === "" ? NaN : Number(input.value); return; }
        e[field] = field === "rating" ? Number(input.value) : input.value;
      };
      if (field === "name") input.addEventListener("input", () => { apply(); const save = root.querySelector("[data-npc-save]"); if (save) save.disabled = Boolean(validateNpc(e)); });
      // Typed, so no redraw (it would swallow a click on Save): only what the Skill level changes.
      else if (field === "skill") input.addEventListener("input", () => {
        apply();
        const auto = root.querySelector("[data-npc-autopoise]");
        if (auto) auto.textContent = `Auto (${1 + Math.floor((e.skill || 0) / 2)})`;
        const line = root.querySelector("[data-npc-summary]");
        if (line && !validateNpc({ ...e, name: "x" })) line.textContent = npcSummary(e);
        checkTyped();
      });
      else if (field === "color") { input.addEventListener("input", apply); input.addEventListener("change", () => { apply(); keepScroll(); }); }
      else input.addEventListener("change", () => { apply(); keepScroll(); });
    });
    root.querySelectorAll("[data-npc-color]").forEach((b) => b.addEventListener("click", () => { e.color = b.dataset.npcColor; keepScroll(); }));
    root.querySelectorAll("[data-npc-sprite]").forEach((b) => b.addEventListener("click", () => { e.sprite = b.dataset.npcSprite; keepScroll(); }));
    // Gear and Threshold (engine/npcgear.js).
    const thr = root.querySelector("[data-npc-thr]");
    // Typing updates the template without redrawing (a redraw would swallow a click on Save).
    const checkTyped = () => {
      const error = validateNpc(e), save = root.querySelector("[data-npc-save]");
      if (save) save.disabled = Boolean(error);
      let msg = root.querySelector(".npc-editor > .menu-msg");
      if (error && !msg) { msg = document.createElement("div"); msg.className = "menu-msg"; root.querySelector(".npc-editor > .wizard-nav")?.before(msg); }
      if (msg) { if (error) msg.textContent = error; else msg.remove(); }
    };
    thr?.addEventListener("input", () => {
      const v = thr.value.trim();
      e.threshold = v === "" ? null : Number(v);
      const auto = root.querySelector(".npc-thr-auto"), a = thr.placeholder || "—";
      if (auto) auto.innerHTML = e.threshold == null ? `Auto: <b>${a}</b> from Health. Type a number to set it.` : `Auto would be ${a}.`;
      checkTyped();
    });
    const stab = root.querySelector("[data-npc-stab]");
    stab?.addEventListener("input", () => {
      const v = stab.value.trim();
      if (v === "" || Number(v) === 0) delete e.stability; else e.stability = Number(v);
      const text = root.querySelector(".npc-stab-text");
      if (text) text.innerHTML = extraStabilityText(e.stability);
      checkTyped();
    });
    root.querySelector("[data-npc-thr-auto]")?.addEventListener("click", () => { e.threshold = null; keepScroll(); });
    // Damage multipliers: blank = auto. Typing updates without a redraw (like the Threshold); leaving the box redraws.
    root.querySelectorAll("[data-npc-mult]").forEach((inp) => {
      const set = () => {
        const v = inp.value.trim();
        e[inp.dataset.npcMult] = v === "" ? null : Number(v);
        const error = validateNpc(e), save = root.querySelector("[data-npc-save]");
        if (save) save.disabled = Boolean(error);
      };
      inp.addEventListener("input", set);
      inp.addEventListener("change", () => { set(); keepScroll(); });
    });
    root.querySelectorAll("[data-npc-wtab]").forEach((b) => b.addEventListener("click", () => { npcWeaponTab = b.dataset.npcWtab; keepScroll(); }));
    root.querySelectorAll("[data-npc-weapon]").forEach((b) => b.addEventListener("click", () => {
      e.weapon = b.dataset.npcWeapon ? { from: b.dataset.from, id: b.dataset.npcWeapon } : null;
      const grid = root.querySelector(".npc-wgrid"), top = grid?.scrollTop;
      keepScroll();
      const again = document.querySelector(".npc-wgrid"); if (again && top != null) again.scrollTop = top;
    }));
    root.querySelectorAll("[data-npc-wear]").forEach((sel) => sel.addEventListener("change", () => {
      e.wear = { ...(e.wear || {}) };
      if (sel.value === "custom") e.wear[sel.dataset.npcWear] = CUSTOM_PREFIX; // then type the points
      else if (sel.value) e.wear[sel.dataset.npcWear] = sel.value; else delete e.wear[sel.dataset.npcWear];
      keepScroll();
      if (sel.value === "custom") document.querySelector(`[data-npc-custom="${sel.dataset.npcWear}"]`)?.focus();
    }));
    root.querySelectorAll("[data-npc-custom]").forEach((inp) => inp.addEventListener("change", () => {
      e.wear = { ...(e.wear || {}), [inp.dataset.npcCustom]: CUSTOM_PREFIX + inp.value.trim().slice(0, 200) };
      keepScroll();
    }));
    root.querySelector("[data-npc-cancel]")?.addEventListener("click", () => { g.edit = null; render(); });
    root.querySelector("[data-npc-save]")?.addEventListener("click", () => {
      if (validateNpc(e)) return;
      const { isNew, ...template } = e;
      template.name = template.name.trim();
      const i = g.npcs.findIndex((t) => t.id === template.id);
      if (i >= 0) g.npcs[i] = template; else g.npcs.push(template);
      saveNpcs(g.npcs);
      g.edit = null;
      say(`${template.name} saved to your NPC library.`);
    });
  }

  // Milestone Complete!
  root.querySelector("[data-milestone]")?.addEventListener("click", () => {
    const n = h.milestones + 1;
    if (!confirm(`Milestone ${n} complete? Every player chooses one of up to three Abilities or ${milestoneXp(n)} XP.`)) return;
    h.milestoneComplete();
    const fresh = (h.newWeapons || []).map((p) => `${p.name}${p.forced ? " (gap filler)" : ""}`);
    say(`Milestone ${n} complete! Every player is choosing a reward.${fresh.length ? ` New at Cart Mart: ${fresh.join(", ")}.` : ""}`);
  });

  // Inbox: opening it marks everything read (still highlighted this visit).
  if (g.tab === "inbox") {
    if (h.inboxUnread) {
      g.freshInbox = new Set([...(g.freshInbox || []), ...h.inbox.filter((e) => e.unread).map((e) => e.id)]);
      setTimeout(() => h.markInboxRead(), 0);
    }
    root.querySelector("[data-inbox-send]")?.addEventListener("click", async (ev) => {
      const area = root.querySelector('[data-ib="text"]');
      const to = root.querySelector('[data-ib="to"]').value;
      let file = null;
      if (g.attach) {
        ev.currentTarget.disabled = true;
        say("Uploading…");
        try { file = { ...(await h.uploadFile(g.attach.blob, g.attach.name)), keep: g.attachKeep === "pin" ? "pin" : "auto" }; }
        catch (error) { say(error.message); return; }
      }
      const n = h.message(to, area.value, file);
      if (n) { clearDrafts('[data-ib]'); g.attach = null; g.attachKeep = "auto"; }
      say(n ? (file ? `${file.kind === "pdf" ? "PDF" : "Picture"} sent. It's in their inbox.` : "Message sent.") : file ? "Nobody to send it to yet." : "Type a message first.");
    });
    // Attachments (Jason, 2026-12-04): pictures and PDFs, pinned or auto-deleted at End Session.
    root.querySelector("[data-ib-attach]")?.addEventListener("click", () => root.querySelector("[data-ib-file]").click());
    root.querySelector("[data-ib-file]")?.addEventListener("change", (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      if (!fileKind(f.type)) return say("Only pictures (PNG, JPG, WEBP, GIF) and PDFs can be sent.");
      if (f.size > FILE_MAX) return say("That file is over 10 MB.");
      g.attach = { blob: f, name: f.name, kind: fileKind(f.type) };
      render();
    });
    root.querySelectorAll('[name="ib-keep"]').forEach((r) => r.addEventListener("change", () => { g.attachKeep = r.value; }));
    root.querySelector("[data-ib-detach]")?.addEventListener("click", () => { g.attach = null; render(); });
    root.querySelectorAll("[data-open-board]").forEach((b) => b.addEventListener("click", () => {
      openBoard({ code: h.code, file: { id: b.dataset.openBoard, name: b.dataset.boardName }, color: "#ffffff", auth: { token: h.token }, isGm: true });
    }));
    root.querySelectorAll("[data-inbox-reply]").forEach((b) => b.addEventListener("click", () => {
      const sel = root.querySelector('[data-ib="to"]');
      if ([...sel.options].some((o) => o.value === b.dataset.inboxReply)) sel.value = b.dataset.inboxReply;
      root.querySelector('[data-ib="text"]').focus();
    }));
    // Black Market drops.
    root.querySelectorAll("[data-drop-outcome]").forEach((sel) => sel.addEventListener("change", () => { h.bmSetOutcome(sel.dataset.dropOutcome, sel.value); say("Changed."); }));
    root.querySelectorAll("[data-use-undo]").forEach((b) => b.addEventListener("click", () => {
      const why = h.undoBlocked(b.dataset.useUndo);
      say(why || (h.undoItemUse(b.dataset.useUndo) ? "Undone: they have it back." : "That can't be undone any more."));
    }));
    root.querySelectorAll("[data-drop-send]").forEach((b) => b.addEventListener("click", () => {
      const form = b.closest("[data-drop-form]");
      const v = (k) => form.querySelector(`[data-drop="${k}"]`).value;
      const error = h.bmSchedule(b.dataset.dropSend, { time: v("time"), place: v("place"), minutes: v("minutes") });
      if (!error) clearDrafts('[data-drop]', form); // (another order's form keeps what's typed)
      say(error || "Drop set. The player hears about it when the minutes are up on the play clock.");
    }));
    root.querySelectorAll("[data-drop-received]").forEach((b) => b.addEventListener("click", () => {
      say(h.bmReceive(b.dataset.dropReceived) ? "Received." : "That drop is gone.");
    }));
    root.querySelectorAll("[data-chain-go]").forEach((b) => b.addEventListener("click", () => { h.netChainDecision(b.dataset.chainGo, true); say("The chain goes on."); }));
    root.querySelectorAll("[data-chain-end]").forEach((b) => b.addEventListener("click", () => { h.netChainDecision(b.dataset.chainEnd, false); say("Chain of events ended."); }));
    root.querySelectorAll("[data-inbox-approve]").forEach((b) => b.addEventListener("click", () => h.resolveRequest(b.dataset.inboxApprove, true)));
    root.querySelectorAll("[data-inbox-deny]").forEach((b) => b.addEventListener("click", () => h.resolveRequest(b.dataset.inboxDeny, false)));
    root.querySelector("[data-inbox-clear]")?.addEventListener("click", () => {
      if (confirm("Clear the inbox? Requests still waiting for an answer stay.")) { g.freshInbox = null; h.clearInbox(); }
    });
  } else g.freshInbox = null;

  // Campaign Ends: a warning first (Jason: "are you sure you want to roll credits and end the campaign?"), then the
  // credits on every player's screen and this one.
  root.querySelector("[data-campaign-ends]")?.addEventListener("click", () => (prepareEndCreditsSong(), confirmBox({
    kicker: "Campaign Ends", title: "Are you sure you want to roll credits and end the campaign?",
    text: "Every player sees the credits too. Nothing is changed or deleted.", yes: "Roll credits", no: "Cancel", color: "#4ade80", safe: true,
    // Jason (2026-12-17): then "another prompt asks the GM what their name is. That name will replace 'The GM' in
    // the credits." *Filled in with the name used last time; left empty, it stays THE GM.
    onYes: () => {
      let last = ""; try { last = localStorage.getItem("vector.gmCreditName") || ""; } catch { /* storage blocked */ }
      textBox({
        kicker: "Campaign Ends", title: "What's your name?", text: "It goes in the credits: Directed by … Leave it empty for THE GM.",
        value: last, placeholder: "THE GM", yes: "Roll credits", no: "Cancel",
        onYes: (name) => {
          try { localStorage.setItem("vector.gmCreditName", name); } catch { /* storage blocked */ }
          const data = { ...creditsData(ui), director: name };
          ui.host.send({ type: "credits", data }); showEndCredits(data);
        },
      });
    },
  })));
  // Settings: interface sounds on or off.
  root.querySelectorAll("[data-gm-clicks]").forEach((b) => b.addEventListener("click", () => {
    try { localStorage.setItem(GM_CLICKS_KEY, b.dataset.gmClicks); } catch { /* storage blocked */ }
    if (b.dataset.gmClicks === "1") sound.uiToggle(true);
    render();
  }));
  // Settings: Lore Videos.
  root.querySelector("[data-dealer-pick]")?.addEventListener("change", (e) => {
    g.dealerPick = e.target.value;
    root.querySelector("[data-dealer-remove]").disabled = !g.dealerPick;
  });
  root.querySelector("[data-dealer-remove]")?.addEventListener("click", () => { const n = g.dealerPick; g.dealerPick = ""; h.bmRemoveDealer(n); });
  root.querySelectorAll("[data-dealer-back]").forEach((b) => b.addEventListener("click", () => h.bmBringBackDealer(b.dataset.dealerBack)));
  root.querySelectorAll("[data-lore-on]").forEach((b) => b.addEventListener("click", () => h.setLore({ on: b.dataset.loreOn === "1" })));
  root.querySelectorAll("[data-lore-every]").forEach((b) => b.addEventListener("click", () => h.setLore({ every: b.dataset.loreEvery })));
  // Settings: fight music.
  root.querySelector("[data-gm-song]")?.addEventListener("change", (e) => { setGmAudio("song", e.target.value); if (songPreview.on) music.setSong(e.target.value); render(); });
  root.querySelectorAll("[data-stream-players]").forEach((b) => b.addEventListener("click", () => h.setStreamPlayers(Number(b.dataset.streamPlayers))));
  root.querySelectorAll("[data-stream-show]").forEach((b) => b.addEventListener("click", () => h.setStreamShow(b.dataset.streamShow, b.getAttribute("aria-pressed") !== "true")));
  root.querySelectorAll("[data-stream-id]").forEach((b) => b.addEventListener("click", () => h.setStreamId(b.dataset.streamId, b.dataset.v === "1")));
  // Stream overlay: copy its address, room code included (Jason, 2026-12-18).
  root.querySelector("[data-overlay-copy]")?.addEventListener("click", async (e) => {
    const b = e.currentTarget, input = root.querySelector("[data-overlay-url]");
    let ok = true;
    // A plain http address (a phone or tablet on the home network) has no clipboard API: select and copy.
    try { await navigator.clipboard.writeText(input.value); } catch { input.focus(); input.select(); ok = document.execCommand("copy"); }
    b.textContent = ok ? "Copied!" : "Press Ctrl+C";
    setTimeout(() => { b.textContent = "Copy address"; }, 2000);
  });
  root.querySelector("[data-song-preview]")?.addEventListener("click", () => {
    if (songPreview.on) stopSongPreview();
    else if (!music.playing) {
      music.setSong(gmAudio().song);
      if (music.start()) { songPreview.on = true; music.setLevel(songPreview.level); }
    }
    render();
  });
  root.querySelector("[data-song-level]")?.addEventListener("input", (e) => {
    songPreview.level = Number(e.target.value) || 0;
    if (songPreview.on) music.setLevel(songPreview.level);
    const name = root.querySelector("[data-song-level-name]");
    if (name) name.textContent = MUSIC_LEVELS[songPreview.level];
  });
  if (!root.querySelector("[data-song-preview]")) stopSongPreview(); // left the Settings tab
  root.querySelectorAll("[data-gm-audio]").forEach((b) => b.addEventListener("click", () => { setGmAudio(b.dataset.gmAudio, b.dataset.v === "1"); render(); }));
  // Settings: set the session number back.
  root.querySelector("[data-session-to]")?.addEventListener("change", (e) => {
    root.querySelector("[data-session-set]").disabled = Number(e.target.value) === h.clock.session;
  });
  root.querySelector("[data-session-set]")?.addEventListener("click", () => {
    const to = Number(root.querySelector("[data-session-to]").value);
    const from = h.clock.session;
    if (to >= from) return;
    if (!confirm(`Set the session back from ${from} to ${to}?\n\nOnly the number changes. Vector Score and Credit Score changes, Insight and lore videos from Begin Session stay as they are.${to === 0 ? "\n\nSession 0 means the campaign hasn't begun: the play clock pauses." : ""}`)) return;
    h.setSession(to);
    say(`The session is now ${to}${to ? "" : " (not begun)"}. Begin Session will start Session ${to + 1}.`);
  });
  // Settings: the campaign's start date.
  root.querySelector("[data-start-date]")?.addEventListener("change", (e) => {
    const set = h.setStartDate(e.target.value);
    say(`The campaign now starts on ${formatGameDate(gameDate(set, 0))}.`);
  });

  // Prompt & Give & Message
  root.querySelectorAll("[data-who]").forEach((b) => b.addEventListener("click", () => { g.who = tapWho(g.who, b.dataset.who, h.characters); keepScroll(); }));
  root.querySelector("[data-who-all]")?.addEventListener("click", () => { g.who = g.who === null ? [] : null; keepScroll(); });
  root.querySelectorAll("[data-gm-help]").forEach((b) => b.addEventListener("click", () => { g.help[b.dataset.gmHelp] = !g.help[b.dataset.gmHelp]; keepScroll(); }));
  const val = (sel) => root.querySelector(sel)?.value;
  root.querySelector("[data-send-check]")?.addEventListener("click", () => {
    if (doubleTap("send-check")) return;
    const n = h.sendCheck(pickedWho(g, h.characters), { attr: val('[data-p="attr"]'), skill: val('[data-p="skill"]'), dc: Number(val('[data-p="dc"]')), text: val('[data-p="text"]') });
    if (n) clearDrafts('[data-p]');
    say(n ? `Check sent to ${n} character${n === 1 ? "" : "s"}.` : "Nobody to send it to.");
  });
  // Award (Jason, 2026-12-15): it needs a name. Until the note box has one the Give button is greyed out; pressing it
  // anyway lights up the note box.
  const giveBtn = root.querySelector("[data-give]"), giveNote = root.querySelector('[data-g="text"]');
  const awardBlank = () => val('[data-g="kind"]') === "Award" && !String(giveNote?.value || "").trim();
  const showGiveState = () => {
    if (!giveBtn || giveBtn.disabled) return;
    const blank = awardBlank();
    giveBtn.classList.toggle("greyed", blank);
    giveBtn.setAttribute("aria-disabled", String(blank));
    if (!blank) giveNote?.classList.remove("needs-fill");
  };
  root.querySelector('[data-g="kind"]')?.addEventListener("change", showGiveState);
  giveNote?.addEventListener("input", showGiveState);
  showGiveState();
  giveBtn?.addEventListener("click", () => {
    if (awardBlank()) {
      giveNote.classList.remove("needs-fill");
      void giveNote.offsetWidth; // restart the pulse
      giveNote.classList.add("needs-fill");
      giveNote.focus();
      return;
    }
    if (doubleTap("give")) return;
    const kind = val('[data-g="kind"]');
    const n = h.give(pickedWho(g, h.characters), kind, Number(val('[data-g="amount"]')), val('[data-g="text"]'));
    const full = !n && kind === "Reverence" && h.targets(pickedWho(g, h.characters)).length;
    if (n) clearDrafts('[data-g]');
    say(n ? `${kind} given to ${n} character${n === 1 ? "" : "s"}.` : full ? "Already at 10 Reverence." : "Nobody to give it to.");
  });
  root.querySelector("[data-message]")?.addEventListener("click", () => {
    if (doubleTap("message")) return;
    const n = h.message(pickedWho(g, h.characters), val('[data-m="text"]'));
    if (n) clearDrafts('[data-m]');
    say(n ? "Message sent." : "Type a message first.");
  });

  // Network
  root.querySelectorAll("[data-net]").forEach((input) => input.addEventListener("change", () => {
    const { net: pid, key } = input.dataset;
    if (!input.value.trim()) return keepScroll(); // an emptied box keeps the old number
    if (key === "vectorScore" || key === "elimination" || key === "creditScore") h.setNetwork(pid, { [key]: Number(input.value) });
    else h.setNetwork(pid, { ratings: { [key]: Number(input.value) } });
    keepScroll();
  }));
  root.querySelector("[data-net-session]")?.addEventListener("click", beginSessionNow);
  bindNetTools(root, ui, g, { render, say });
}

// ---------- A player used an item (Jason, 2026-12-06) ----------
// Roleplay items (and every counterfeit): the standard popup, OK to close.
// Items that just apply an effect (healing etc.): a small card slides in and goes.
export function showItemUse({ name, item, text, kind }) {
  const art = item?.blackMarket ? `<img src="${bmArtURL(item.name, 3)}" alt="">` : ITEM_PICTURES.has(item?.catalogId) ? `<img src="assets/items/${item.catalogId}.png" alt="">` : `<span><img class="generic-item-art" src="assets/cartmart/generic-item.png" alt=""></span>`;
  if (kind === "auto") {
    let box = document.querySelector(".use-cards");
    if (!box) { box = document.createElement("div"); box.className = "use-cards"; document.body.append(box); }
    const card = document.createElement("div");
    card.className = "use-card";
    card.setAttribute("role", "status");
    card.innerHTML = `<span class="use-icon">${art}</span><div><b>${escapeHtml(name)} used ${escapeHtml(item?.name || "an item")}</b><small>${escapeHtml(text)}</small></div>`;
    box.append(card);
    sound.uiTone?.(1500, 0.05, 0.03, "sine", 1800);
    setTimeout(() => { card.classList.add("out"); setTimeout(() => card.remove(), 360); }, 5000);
    return;
  }
  const fake = kind === "counterfeit";
  sound.uiTone?.(660, 0.12, 0.05, "triangle", 880);
  const { layer, close } = openModal(`<div class="confirm-card pop-in" style="--attr:${fake ? "#ff3fa4" : "#4ade80"}" role="dialog" aria-label="${escapeHtml(item?.name || "")}">
    <div class="kicker">${escapeHtml(name)} used an item</div><h2>${escapeHtml(item?.name || "")}</h2><p>${escapeHtml(fake ? "It was counterfeit: nothing happened." : text)}</p>
    <div class="confirm-actions"><button class="menu-btn primary" data-ok type="button">OK</button></div></div>`);
  layer.querySelector("[data-ok]").addEventListener("click", close);
}
