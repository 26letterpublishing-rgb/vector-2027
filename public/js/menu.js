// Vector main menu: Host a Game (GM), Join a Game (player), and the
// temporary Explore Features button (the naked-combat playtest, duel.html).
import { mountTurnPhone } from "./ui/turnphone.js";
import { RACE_TEXT, PLAYABLE_RACES, CLASSES, CLASS_TEXT, STARTING_SKILLS, STARTING_SKILL_LEVEL, SKILL_TEXT, startingRatings, buildCharacter, validateChoices, skillFamily, cleanBirthday, randomBirthday, createCharacter, newbieSkills, colorOwner, spriteOwner } from "./engine/creation.js";
import { openModal, showAttributeCard, createPlayerPopups, holdMessage, confirmBox } from "./ui/playerui.js";
import { showEndCredits } from "./ui/endcredits.js";
import { sound } from "./ui/sound.js";
import "./ui/magnifier.js";
import { keepAwake } from "./ui/stayawake.js";
keepAwake(); // the screen stays on, everywhere in Vector
import { startBackground, startAmbience, typeScreen, retype, clearScreen, logoCanvas, statusHTML, startLiveScores, chooseTick, countAnswer, swell, tink, formSignature, showSignature, resetSignature, resetTitleLooks } from "./ui/terminal.js";
import { startTitleSong, stopTitleSong, TIMING as SONG_TIMING } from "./ui/titlesong.js";
import { exploreOpen, watchSecretExplore } from "./ui/secretexplore.js";
import { makeTestCharacter } from "./engine/testcharacter.js";
import { ALL_SKILLS, ATTRIBUTE_NAMES } from "./engine/config.js";
import { LobbyHost, LobbyGuest, roomExists } from "./net/lobby.js";
import { lanInfo, joinOrigins, sameWifiNote } from "./net/room.js";
import { answerAsGm, gmElsewhere } from "./net/gmpresence.js";
import { lastPlayerInUse, adoptPlayerId, claimPlayerId, freshPlayerId, tabPlayerName, lastPlayerName, savePlayerName } from "./net/identity.js";
import { PC_SPRITES as SPRITES } from "./ui/sprites.js";
import { iconStripHTML, bindIconStrip } from "./ui/iconstrip.js";
import { sheetHTML, spriteHTML } from "./ui/sheetview.js";
import { escapeHtml } from "./ui/history.js";
import { startAttributeTinting, ATTRIBUTE_COLORS } from "./ui/attrcolors.js";
import { markTerms, bindTerms, termNotesFor } from "./ui/glossary.js";
import { creationPanelHTML, PANEL_COLORS } from "./ui/creationpanel.js";
import { gmTabBarHTML, gmTabHTML, bindGmTools, loadRequestHTML, gmState, offerBackup, showItemUse, canStartEncounter } from "./gmtools.js";
import { takeSnapshot, SNAP_EVERY_MS, BACKUP_EVERY_MS, lastBackup } from "./ui/snapshots.js";
import { pickCharacterFile } from "./ui/printsheet.js";
import { clockMs, isRunning, formatPlayTime, formatGameDate, gameDate, MONTHS, clockNudge } from "./engine/playclock.js";
import { buildEncounter, loadNpcs } from "./engine/npcs.js";
import { PhysicalDiceRoller } from "./dice-roller.js";
import { ID_FIELDS, silhouetteChoices, silhouetteFor, randomProfile, randomIdValue } from "./engine/network.js";
import { networkProfileHTML, portraitHTML } from "./ui/networkprofile.js";
import { setupHTML, bindSetup } from "./ui/setupui.js";
import { classicSetup } from "./engine/roomsetup.js";
import { storyPageHTML, bindStory, storyCount, storyPageError } from "./ui/backstoryui.js";
import { cleanAnswers, answersError, answerSkills, knewParent, SEXES } from "./engine/backstory.js";
import { CYBERNETICS, NINJA_CLASS, NINJA_PICKS, NINJA_CHOICES, ninjaPickError, randomNinjaPicks } from "./engine/cybernetics.js";
import { bmItem } from "./engine/blackmarket.js";
import { takeDrafts, putDrafts, focusDraft, swap } from "./ui/drafts.js";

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
    sex: null, // the first step (Jason, 2026-12-08: "ask for Sex first in character creation")
    birthday: randomBirthday(), // filled in at random; the player can change it
    profile: null, // Network ID, filled with random values on that step
    // Backstory questions (engine/backstory.js), when the GM's setup uses them.
    mode: null, // "story" | "classic" (Optional mode: the player chooses)
    answers: { seed: Math.floor(Math.random() * 1e9), lostAge: null },
    storyPage: 0,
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

function forgetJoin() { sessionStorage.removeItem(JOIN_KEY); localStorage.removeItem(JOIN_KEY); }

function savedJoin() {
  // The tab's own room, else the last room this browser joined (a phone that
  // closed its browser can still rejoin).
  try { return JSON.parse(sessionStorage.getItem(JOIN_KEY) || localStorage.getItem(JOIN_KEY) || "null"); } catch { return null; }
}

function go(screen, message = "") {
  if (screen !== "gm" && ui.gm) ui.gm.setOrder = null; // left the GM screen: closed Settings sections move down next time
  ui.screen = screen;
  ui.message = message;
  render();
  window.scrollTo({ top: 0 });
}

// The Network terminal look (Jason, 2026-12-01): the menu, Join, Explore, the GM's campaign
// setup and the player's character creation. Not the GM's room tools or the player's home.
const termScreen = () => ["title", "join", "explore", "newbieWait"].includes(ui.screen)
  || (ui.screen === "gm" && ui.inSetup)
  || (ui.screen === "player" && ui.guest && !ui.guest.character && ui.guest.status !== "kicked");

function render() {
  if (ui.transitioning) { ui.renderAgain = true; return; }
  document.body.dataset.screen = ui.screen;
  // A half-made character survives a page refresh.
  try { sessionStorage.setItem("vector.wizard", JSON.stringify(ui.wizard)); } catch { /* storage may be blocked */ }
  const html = { title: titleHTML, join: joinHTML, gm: gmHTML, player: playerHTML, explore: exploreHTML, newbieWait: newbieWaitHTML }[ui.screen]();
  const term = termScreen();
  const screenKey = [ui.screen, ui.inSetup ? `setup${ui.setup?.page}` : ui.gm?.tab, ui.wizard.step, ui.wizard.storyPage, ui.wizard.mode, Boolean(ui.guest?.character)].join("|");
  const changed = screenKey !== ui.lastScreenKey;
  // The signature leaves with the screen: gone as soon as the menu is left, and a fresh one on each return
  if (changed && ui.screen === "title") resetSignature();
  // The title song easter egg (Jason, 2026-12-07, preview: titlesong-preview.html): leaving the title screen stops it;
  // coming back (Back, Main menu) starts the title screen over "totally reset, so the song and sequence will play
  // again": the pixel VECTOR and 26 mark and a green ZOMBIEMOUSE, then the logo forms and the wait begins.
  if (changed && ui.screen !== "title") stopTitleSong();
  if (changed && ui.screen === "title") { stopTitleSong(); resetTitleLooks(); }
  showSignature(term && ui.screen === "title");
  // A new terminal screen: what's on screen vanishes at random, a short pause, then the new one types in
  if (term && changed && ui.wasTerm && !ui.noTransition && root.querySelector(".ch.on")) {
    ui.transitioning = true;
    clearScreen(root).then(() => new Promise((r) => setTimeout(r, 700))).then(() => {
      ui.transitioning = false; ui.renderAgain = false; ui.noTransition = true;
      try { render(); } finally { ui.noTransition = false; }
    });
    return;
  }
  const prevKeyed = term && !changed ? Object.fromEntries([...root.querySelectorAll("[data-type-key]")].map((e) => [e.dataset.typeKey, e.textContent])) : {};
  // What's being typed keeps its text, focus and cursor through the redraw (ui/drafts.js).
  const docks = () => [root, ...document.querySelectorAll("body > .qc-dock")];
  // A form left half-typed on another GM tab is still there on coming back (2026-12-23).
  const left = takeDrafts(docks()), away = (ui.awayDrafts ||= new Map());
  if (changed && ui.lastScreenKey) away.set(ui.lastScreenKey, new Map([...left.kept].filter(([, d]) => d.form)));
  const drafts = changed ? null : left, back = changed ? away.get(screenKey) : null;
  swap(() => document.querySelectorAll("body > .qc-dock").forEach((n) => n.remove())); // the GM's Quick Check panel (gmstory.js)
  document.body.classList.toggle("term", term);
  root.classList.remove("term-clearing");
  if (changed) ui.statusCache = {};
  // The logo on screen now (the title song may have swapped the pixel one for the vector one) carries over a redraw
  const liveLogo = root.querySelector(".term-logo");
  if (liveLogo && !changed) ui.logoCv = liveLogo;
  swap(() => { root.innerHTML = html; });
  if (ui.screen === "player") markTerms(root); // Karma, Ghost Eyes: tap to read (Jason, 2026-12-04)
  // The same screen redrawn (an answer picked): no fade-in replay.
  if (!changed) root.querySelectorAll(".fade-in").forEach((el) => el.classList.remove("fade-in"));
  ui.lastScreenKey = screenKey;
  ui.wasTerm = term;
  if (term) drawTerm(changed, prevKeyed);
  putDrafts([root], drafts || { kept: back || new Map() });
  bind();
  if (drafts) focusDraft(docks(), drafts);
}

// After a terminal screen is drawn: the status lines, the logo, then the typing.
function drawTerm(changed, prevKeyed) {
  startBackground();
  startAmbience();
  // Status lines: a random pick, kept while this screen stays up
  for (const slot of root.querySelectorAll("[data-status]")) {
    const [list, n] = slot.dataset.status.split(":");
    slot.outerHTML = (ui.statusCache[slot.dataset.status] ||= statusHTML(list, Number(n) || 1));
  }
  // The logo keeps building across redraws of the menu
  const logoSlot = root.querySelector(".logo-slot");
  // On the title screen the logo forms a little quicker (Jason: "Have the logo appear 8 seconds sooner") and, once it
  // is in, the title song's wait begins (not in the GM menu hidden inside the fight page).
  const onLogo = () => { if (ui.screen === "title" && !ui.embedded) startTitleSong(() => ui.screen === "title"); };
  if (logoSlot) logoSlot.replaceWith(changed || !ui.logoCv ? (ui.logoCv = ui.screen === "title" ? logoCanvas(onLogo, { late: SONG_TIMING.logoLate }) : logoCanvas()) : ui.logoCv);
  // The Race / Class panel: a new pick unfolds, then scrolls into view
  const panel = root.querySelector("[data-panel]");
  if (panel && !panel.classList.contains("open")) {
    ui.panelKey = panel.dataset.panel;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      panel.classList.add("open");
      setTimeout(() => panel.isConnected && panel.scrollIntoView({ block: "nearest", behavior: "smooth" }), 380);
    }));
  }
  if (changed) {
    if (ui.screen === "player" || ui.inSetup) countAnswer(); // after three answers, pages type 2 s faster
    // Character creation (the player screen) finishes about 15% sooner (Jason, 2026-12-04).
    const creating = ui.screen === "player";
    const typed = typeScreen(root, { slowStart: ui.screen === "title", within: creating ? 5100 : ui.inSetup ? 6000 : 0, pace: creating ? 0.85 : 1 });
    // Jason, 2026-12-02: the ZOMBIEMOUSE byline and the 26 Letter Publishing mark animate 3 s after the
    // main menu has finished typing, every time the menu is reached (Back included).
    if (ui.screen === "title") {
      const visit = (ui.titleVisit = (ui.titleVisit || 0) + 1);
      resetSignature();
      Promise.resolve(typed).then(() => setTimeout(() => {
        if (ui.titleVisit === visit && ui.screen === "title" && document.body.classList.contains("term")) formSignature();
      }, 3000));
    }
    startLiveScores(root);
    return;
  }
  // Same screen: what didn't change shows at once; what changed (a race's description) deletes and retypes
  const changedKeyed = [...root.querySelectorAll("[data-type-key]")].filter((e) => prevKeyed[e.dataset.typeKey] !== e.textContent);
  changedKeyed.forEach((e) => e.setAttribute("data-no-type", ""));
  typeScreen(root, { instant: true });
  changedKeyed.forEach((e) => { e.removeAttribute("data-no-type"); retype(e, prevKeyed[e.dataset.typeKey]); });
}

// ------------------------------------------------- Explore / Newbie Room --
// Jason, 2026-11-30: "an option for Explore Features where I can test a 'new'
// game with 1 fresh new character with only a few things unlocked."
function exploreHTML() {
  return `<section class="term-screen">
    <div data-status="explore:1"></div>
    <h1 class="term-head">EXPLORE FEATURES</h1>
    <p class="term-line"><b>DEBUG MODE: GM ONLY</b></p>
    <p class="term-line">If you are a player, DO NOT CONTINUE!!!!!</p>
    <p class="term-line">If you ever plan to play Vector as a PC, DO NOT CONTINUE!!!!!</p>
    <p class="term-line">These features will spoil your experience and reveal everything the game has to offer.</p>
    <p class="term-line term-danger">You have been warned.</p>
    <p class="term-line">Playtest Sandbox: three ready-made characters with everything on sale. Try any feature.</p>
    <p class="term-line">Newbie Room: a new game with one brand-new character. You are the GM in this tab, and the player is in a second tab.</p>
    <nav class="term-opts">
      <a class="term-opt" href="duel.html">&gt; PLAYTEST SANDBOX</a>
      <button class="term-opt" data-go="newbie" type="button">&gt; NEWBIE ROOM</button>
      <button class="term-opt back" data-go="title" type="button">&lt; BACK</button>
    </nav>
    ${ui.message ? `<div class="term-msg">${escapeHtml(ui.message)}</div>` : ""}
  </section>`;
}
function newbieWaitHTML() {
  return `<section class="term-screen"><h1 class="term-head">NEWBIE ROOM</h1><p class="term-line">Waiting for the GM tab to open the room...</p><div class="term-msg">${escapeHtml(ui.message)}</div></section>`;
}
const NEWBIE_NAMES = ["Sam", "Alex", "Riley", "Jordan", "Casey", "Morgan", "Taylor", "Quinn", "Jamie", "Avery", "Robin", "Drew"];
const newbieId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
const newbieLink = (pid, code) => `./?newbie=${pid}&code=${code}`;
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
// GM tab: make a new room and the character, then offer a link that opens
// the player tab (a clicked link always opens; "noopener" gives the new tab
// its own fresh memory, so it can't think it's the GM).
async function startNewbieRoom() {
  const pid = newbieId();
  ui.host?.close();
  LobbyHost.forget();
  await hostGame();
  const h = ui.host;
  if (!h?.code) return;
  h.setup = classicSetup(); // the Newbie Room skips the campaign setup
  const race = pickOne(PLAYABLE_RACES);
  const c = createCharacter({
    id: `pc-${pid.slice(0, 8)}`, name: `${pickOne(NEWBIE_NAMES)} (Newbie)`.slice(0, 32), race, ...newbieClass(), skills: newbieSkills(),
    sprite: pickOne(SPRITES), color: pickOne(ATB_SWATCHES), profile: randomProfile(race), birthday: randomBirthday(),
  });
  c.playerId = pid;
  h.characters[pid] = c;
  h.newbie = true; // (the room remembers it: Test all Hallucinations, 5 s between hallucinations)
  h.save();
  h.broadcast();
  ui.newbieLink = newbieLink(pid, h.code);
  try { sessionStorage.setItem("vector.newbieLink", JSON.stringify({ code: h.code, link: ui.newbieLink })); } catch { /* storage blocked */ }
  render();
}
// "Test all Hallucinations" (Jason, 2026-12-28): "it will open a tab for a new character that is capable of seeing all the
// hallucinations." A real link, so the tab always opens; the click makes its character first.
function addTestCharacter(pid) {
  const h = ui.host;
  if (!h?.newbie || h.characters[pid]) return;
  const race = pickOne(PLAYABLE_RACES), party = Object.values(h.characters);
  const free = (list, used) => pickOne(list.filter((x) => !used.includes(x)).length ? list.filter((x) => !used.includes(x)) : list);
  const c = makeTestCharacter({
    id: `pc-${pid.slice(0, 8)}`, name: `${pickOne(NEWBIE_NAMES)} (Test)`, race, skills: newbieSkills(),
    sprite: free(SPRITES, party.map((x) => x.sprite)), color: free(ATB_SWATCHES, party.map((x) => x.color)), profile: randomProfile(race), birthday: randomBirthday(),
  }, { party: h.characters, now: h.clockNow });
  c.playerId = pid;
  h.characters[pid] = c;
  h.save();
  h.broadcast();
}
// The GM tab's reminder, until the player tab has joined.
function newbieBannerHTML(h) {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("vector.newbieLink") || "null"); } catch { /* ignore */ }
  if (!saved || saved.code !== h.code) return "";
  const joined = h.players.some((p) => p.online);
  return `<div class="newbie-banner"><b>Newbie Room</b><span>${joined ? "The player tab is in. Put the two tabs side by side." : "Open the player tab, then put the two tabs side by side."}</span><a class="mini-btn go" href="${escapeHtml(saved.link)}" target="_blank" rel="noopener">Open the player tab ↗</a></div>`;
}
// Player tab: become that player and join the room once the GM tab has it.
function startNewbiePlayer(pid, code) {
  code = String(code || "").toUpperCase().replace(/[^A-Z]/g, "");
  if (!code) { ui.message = "Open this from the GM tab's Newbie Room link."; return go("newbieWait"); }
  adoptPlayerId(pid);
  sessionStorage.setItem("vector.playerName", "Newbie Player");
  history.replaceState(null, "", `./?join=${code}`);
  join(code, "Newbie Player", { remember: false });
}

// ------------------------------------------------------------- title ----
function titleHTML() {
  const hosting = LobbyHost.saved();
  const joined = savedJoin();
  // The last room this browser hosted (even after the browser was closed):
  // reopen it with the same code and party.
  const last = !hosting && LobbyHost.lastHosted();
  const party = last?.party?.length ? last.party.slice(0, 4).join(", ") + (last.party.length > 4 ? "…" : "") : "";
  // Another tab is already the GM of that room: don't offer to take it over
  // (that pushed the other tab out). Checked just after the menu shows.
  const gmCode = (hosting || last)?.code;
  if (gmCode && ui.gmCheckFor !== gmCode) {
    ui.gmCheckFor = gmCode;
    gmElsewhere(gmCode).then((busy) => { ui.gmBusy = busy ? gmCode : null; if (ui.screen === "title" && busy) render(); });
  }
  const busyNote = gmCode && ui.gmBusy === gmCode ? `<div class="term-msg">Room ${escapeHtml(gmCode)} is open as GM in another tab.</div>` : "";
  // …and the same for the player this browser remembers.
  if (joined && !sessionStorage.getItem(JOIN_KEY) && ui.playerCheckDone !== joined.code) {
    ui.playerCheckDone = joined.code;
    lastPlayerInUse().then((busy) => { ui.playerBusy = busy; if (ui.screen === "title" && busy) render(); });
  }
  const playerNote = joined && ui.playerBusy ? `<div class="term-msg">${escapeHtml(joined.name)} is playing in room ${escapeHtml(joined.code)} in another tab. Join a Game to play someone else.</div>` : "";
  const resume = hosting && busyNote ? busyNote
    : !hosting && joined && playerNote ? playerNote
    : !hosting && !joined && busyNote ? busyNote
    : hosting
    ? `<button class="term-opt resume" data-go="resume-gm" type="button">&gt; RETURN TO ROOM ${escapeHtml(hosting.code)}</button>`
    : joined
      ? `<button class="term-opt resume" data-go="resume-player" type="button">&gt; REJOIN ${ui.leftDead ? `ROOM ${escapeHtml(joined.code)}` : `${escapeHtml(joined.code)} AS ${escapeHtml(joined.name.toUpperCase())}`}</button>`
      : party
        ? `<button class="term-opt resume" data-go="reopen-gm" data-code="${escapeHtml(last.code)}" type="button">&gt; REOPEN ROOM ${escapeHtml(last.code)}</button>`
        : "";
  // The Network menu (Jason, 2026-12-01): the VECTOR logo builds itself, dim status lines, typed options.
  const notes = resume.startsWith("<div") ? resume : "";
  return `<section class="term-screen title-term">
    <div class="logo-slot"></div>
    <div data-status="title:3"></div>
    <nav class="term-opts" aria-label="Main menu">
      ${notes ? "" : resume}
      <button class="term-opt" data-go="host" type="button">&gt; HOST A GAME</button>
      <button class="term-opt" data-go="join" type="button">&gt; JOIN A GAME</button>
      ${exploreOpen() ? `<button class="term-opt" data-go="explore" type="button">&gt; EXPLORE FEATURES</button>` : ""}
    </nav>
    ${notes}
    ${ui.message ? `<div class="term-msg">${escapeHtml(ui.message)}</div>` : ""}
  </section>`;
}

// -------------------------------------------------------------- join ----
function joinHTML() {
  const code = ui.joinDraft?.code ?? (new URLSearchParams(location.search).get("join") || savedJoin()?.code || "");
  const name = ui.joinDraft?.name ?? lastPlayerName();
  // Jason (2026-12-01): the code box sits right on this screen; after 4 letters a bigger ENTER types in.
  return `<section class="term-screen">
    <div data-status="join:1"></div>
    <h1 class="term-head">JOIN A GAME</h1>
    <p class="term-line">Enter the GM's room code.</p>
    <p class="term-line">Ask your GM for it.${sameWifiNote(" Same Wi-Fi as the GM's computer.")}</p>
    <div class="term-field"><div class="term-label">&gt; YOUR NAME</div><input id="joinName" class="term-box name" maxlength="24" autocomplete="nickname" value="${escapeHtml(name)}" aria-label="Your name"></div>
    <div class="term-field"><div class="term-label">&gt; ENTER A CODE</div><input id="joinCode" class="term-box" maxlength="4" autocomplete="off" autocapitalize="characters" value="${escapeHtml(code.toUpperCase())}" aria-label="Room code"></div>
    <button class="term-enter" id="joinGo" type="button" data-no-type>ENTER</button>
    <nav class="term-opts">
      <button class="term-opt" id="joinNew" type="button" ${savedJoin()?.code === code.toUpperCase() && code ? "" : `style="display:none"`}>&gt; JOIN AS A NEW PLAYER</button>
      <button class="term-opt back" data-go="title" type="button">&lt; BACK</button>
    </nav>
    <div class="term-msg">${escapeHtml(ui.message)}</div>
  </section>`;
}

async function join(code, name, { fresh = false, remember = true } = {}) {
  code = code.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 4) return go("join", "Room codes are 4 letters.");
  if (!name) return go("join", "Enter your name.");
  if (!(await roomExists(code))) {
    forgetJoin();
    return go("join", `There's no room ${code} on this server. Check the code with the GM.`);
  }
  if (remember) savePlayerName(name); else sessionStorage.setItem("vector.playerName", name);
  sessionStorage.setItem(JOIN_KEY, JSON.stringify({ code, name }));
  if (remember) localStorage.setItem(JOIN_KEY, JSON.stringify({ code, name })); // (a Newbie Room tab isn't remembered)
  // "Join as new player": a fresh identity, so this tab makes a new character
  // instead of picking up the one this browser already has in the room.
  if (fresh) { freshPlayerId(); sessionStorage.removeItem("vector.wizard"); ui.wizard = freshWizard(); }
  // A half-made character belongs to its room: another room starts fresh.
  if (ui.wizard.room !== code) ui.wizard = freshWizard();
  ui.wizard.room = code;
  const playerId = await claimPlayerId(); // each tab is its own player
  ui.guest?.close();
  // A player's home is the fight screen once they have a character (Jason,
  // 2026-11-28); the menu is only for joining and character creation.
  const goHome = () => { if (!ui.leaving) { ui.leaving = true; location.href = `duel.html?room=${code}`; } };
  const popups = createPlayerPopups({ getCharacter: () => ui.guest?.character, lobby: { sendCheckResult: (...a) => ui.guest.sendCheckResult(...a), spendReverence: (...a) => ui.guest.spendReverence(...a), invertCheck: (id) => ui.guest.invertCheck(id) }, getRoller: diceRoller });
  ui.guest = new LobbyGuest({
    code, name, playerId,
    onCredits: (msg) => showEndCredits(msg.data || {}),
    onLobby: () => {
      if (ui.guest.character) return goHome();
      if (ui.screen === "player") renderPlayerSoft();
    },
    onCreated: () => {
      ui.sending = false;
      ui.message = "";
      ui.wizard = freshWizard(); // if the GM later allows a new character, start from step 1
      sessionStorage.removeItem("vector.wizard");
      goHome();
    },
    onError: (text) => { ui.sending = false; ui.message = text; render(); },
    onQueued: (text) => { ui.message = text; render(); }, // waits for the GM's computer (2026-12-15)
    onStatus: () => { if (ui.screen === "player") renderPlayerSoft(); },
    onKicked: () => { forgetJoin(); render(); },
    // The GM started a fight: go to the fight screen, seated as our character.
    // Without one yet they stay here and finish making it.
    onEncounter: () => { if (ui.guest?.character) goHome(); },
    // The GM accepted (the character then arrives with the lobby, which goes
    // home) or declined a character loaded from a file.
    onLoadDone: (msg) => { if (!msg.ok) { ui.message = msg.text; render(); } },
    ...popups,
    // A GM message mid-creation waits for the home screen, after the tutorial (Jason, 2026-12-04)
    // A picture or PDF goes straight to the inbox, no popup (Jason, 2026-12-04).
    onMessage: (text, msg) => (msg?.file ? holdMessage({ text, file: msg.file }) : ui.guest?.character ? popups.onMessage(text, msg) : holdMessage(text)),
  });
  ui.guest.connect();
  go("player");
  // The GM's computer offline: the room setup this phone already has, so creation can go on (2026-12-11).
  setTimeout(() => { if (ui.guest && !ui.guest.gotLobby) ui.guest.restoreCache(); }, 1500);
}

// Save failsafes (Jason, 2026-12-04): a snapshot of the campaign every 15 minutes (Milestones take one
// too, above), and a "Save a backup file?" reminder every 4 hours of hosting.
const failsafe = { code: "", snapAt: 0, since: 0 };
setInterval(() => {
  const h = ui.host;
  if (!h?.code) return;
  const now = Date.now();
  if (failsafe.code !== h.code) Object.assign(failsafe, { code: h.code, snapAt: now, since: now });
  if (now - failsafe.snapAt >= SNAP_EVERY_MS) {
    failsafe.snapAt = now;
    takeSnapshot(h, "timed").then(() => { gmState(ui).snaps = null; });
  }
  // Not over a running fight (the GM Menu inside it), and not on top of another dialog.
  if (!ui.embedded && ui.screen === "gm" && now - Math.max(lastBackup(h.code), failsafe.since) >= BACKUP_EVERY_MS && !document.querySelector(".modal-layer")) {
    failsafe.since = now;
    offerBackup(ui, { kicker: "4 hours of hosting", title: "Save a backup file?", text: "Your campaign saves to this browser as you play. A file is an extra copy in case this computer has a problem." });
  }
}, 30 * 1000);

// --------------------------------------------------------------- GM -----
async function hostGame({ reopenCode = null } = {}) {
  // Return to room: keep the room this tab remembers (closing it forgot the code, so a new empty room opened).
  ui.host?.close({ keep: true });
  const mine = ui.host = new LobbyHost({ onChange: () => { if (ui.screen === "gm" && ui.host === mine) render(); } });
  ui.host.onMilestone = () => takeSnapshot(ui.host, "milestone").then(() => { gmState(ui).snaps = null; });
  ui.host.onItemUse = showItemUse;
  // No answer from the server: keep quietly trying for about 30 seconds (it may be waking up or restarting)
  const started = Date.now(), from = ui.screen;
  // Tapped on to another screen (Join a Game) while the room was opening: leave them there (2026-12-23). The room
  // is kept, so the menu offers to return to it.
  const movedOn = () => {
    if (ui.host !== mine) return true; // Host was tapped again meanwhile
    if ([from, "title", "gm"].includes(ui.screen)) return false;
    mine.close({ keep: true });
    ui.host = null;
    return true;
  };
  for (;;) {
    try {
      await mine.open({ reopenCode });
      if (movedOn()) return;
      go("gm");
      return;
    } catch (error) {
      if (movedOn()) return;
      if (error.offline && Date.now() - started < 30000) { go("title", "Connecting to the server…"); await new Promise((r) => setTimeout(r, 3000)); continue; }
      go("title", error.offline ? error.message : `Couldn't create a room: ${error.message}`);
      return;
    }
  }
}

function joinLinks(code) {
  return joinOrigins(ui.lan).map((o) => `${o}/?join=${code}`);
}

function gmHTML() {
  const h = ui.host;
  ui.inSetup = false;
  if (h.status === "replaced") {
    return `<section class="panel-screen narrow fade-in"><h1>Room ${escapeHtml(h.code)} is open somewhere else</h1>
      <p>This room's GM screen was opened in another tab or on another device, so this one stepped aside. Only one GM screen can run a room at a time.</p>
      <button class="menu-btn primary" data-go="take-over" type="button">Use this tab<small>The other GM screen will step aside instead</small></button>
      <button class="back-link" data-go="title" type="button">‹ Menu</button></section>`;
  }
  if (h.status === "closed") {
    return `<section class="panel-screen narrow fade-in"><h1>Room closed</h1>
      <p>The server was restarted, so room ${escapeHtml(h.code)} is gone. Characters made in it are still saved on this computer.</p>
      <button class="menu-btn primary" data-go="reopen-gm" data-code="${escapeHtml(h.code)}" type="button">Reopen room ${escapeHtml(h.code)}<small>Same code, same party</small></button>
      <button class="menu-btn" data-go="host" type="button">Host a new room<small>A new code and an empty party</small></button>
      <button class="back-link" data-go="title" type="button">‹ Menu</button></section>`;
  }
  // A new room: the campaign setup comes first (engine/roomsetup.js).
  ui.inSetup = !ui.embedded && !h.setup;
  if (ui.inSetup) return `<div class="term-status-slot"><div data-status="${ui.setup?.page ? "setup" : "host"}:1"></div></div>${setupHTML(ui)}`;
  const online = h.players.filter((p) => p.online).length;
  return `<section class="panel-screen fade-in">
    <div class="screen-top"><button class="back-link" data-go="gm-menu" type="button">‹ Menu</button><span class="status-pill ${h.status === "live" || h.embedded ? "live" : "warn"}">${h.embedded ? `fight running · ${online} online` : h.status === "live" ? `room open · ${online} online` : "connecting…"}</span></div>
    <header class="room-head compact">
      <div><div class="kicker">GM · room code</div><div class="big-code">${escapeHtml(h.code)}</div></div>
      <div class="join-links"><div class="kicker">players open</div>${joinLinks(h.code).map((l) => `<code>${escapeHtml(l)}</code>`).join("")}<small>or Join a Game on the menu with the code.${sameWifiNote(" Same Wi-Fi as this computer.")}</small></div>
    </header>
    ${ui.embedded ? fightBannerHTML() : playClockBarHTML(h)}
    ${ui.embedded ? "" : newbieBannerHTML(h)}
    ${gmTabBarHTML(ui)}
    <div class="gm-tab-body" data-gm-body="${escapeHtml(ui.gm?.tab || "party")}">${gmTabHTML(ui, { partyHTML })}</div>
  </section>`;
}

// The play clock: total play time across sessions (Begin Session, Pause /
// Resume, like Spaceship Architect). Pass time is in Prompt & Give.
// ---- The GM Menu over a running fight (Jason, 2026-11-30: "a small 'Exit to
// GM Menu' ... when the GM clicks the Encounter tab it returns them to the
// combat interface"). Things that would clash with the fight wait for its end.
const FIGHT_LOCKED = [
  ["[data-clock-begin], [data-clock-toggle], [data-clock-end], [data-pass-time], [data-pass-quick]", "The play clock runs from the fight screen. Change it after the fight."],
  ["[data-ib-attach]", "Send pictures and PDFs after the fight."],
  ["[data-enc-start]", "A fight is already running."],
  ["[data-campaign-load]", "Load a campaign after the fight."],
  ['[data-go="close-room"], [data-go="title"], [data-go="take-over"]', "Leave the room from the fight screen (Stop Combat, then Back to Lobby)."],
  ["[data-inbox-approve][data-rest]", "Approve rests after the fight."],
];
function backToFight() { window.parent.postMessage({ type: "close-gm-menu" }, location.origin); }
function startEmbedded() {
  document.body.classList.add("embedded");
  ui.embedded = true;
  ui.host = new LobbyHost({ onChange: () => { if (ui.screen === "gm") render(); } });
  ui.host.onMilestone = () => takeSnapshot(ui.host, "milestone").then(() => { gmState(ui).snaps = null; });
  ui.host.onItemUse = showItemUse;
  ui.host.fightHp = (...args) => window.parent.vectorFightHp?.(...args) || null; // Heal, Restore, Kill: the fighter on the map
  if (!ui.host.attachEmbedded()) { document.body.innerHTML = "<p style='padding:20px'>No room to show.</p>"; return; }
  // Open on the Party tab (the Encounter tab is the way back to the fight).
  if ((sessionStorage.getItem("vector.gmTab") || "party") === "encounter") sessionStorage.setItem("vector.gmTab", "party");
  go("gm");
  // Players' messages and who's online come from the fight page.
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === "from-player") ui.host.fromPlayer(e.data.from, e.data.message || {});
    else if (e.data.type === "hello") { ui.host.loadRoster(); ui.host.broadcast(e.data.from); ui.host.resendChecks(e.data.from); } // a phone came (back) mid-fight
    else if (e.data.type === "token") { if (e.data.code === ui.host.code) ui.host.token = e.data.token; } // the server restarted: the room's new key
    // Fights (2026-12-06): an item used mid-fight goes in the Inbox, already read (no Undo: the fight has moved on*).
    else if (e.data.type === "fight-item-use") ui.host.toInbox({ kind: "item-use", from: e.data.from, fromName: e.data.fromName, to: "gm", toName: "GM", text: String(e.data.text || ""), unread: false });
    else if (e.data.type === "players") { ui.host.players = e.data.players || []; if (ui.screen === "gm") render(); }
    else if (e.data.type === "shown") { ui.host.loadRoster(); if (ui.gm) ui.gm.npcs = loadNpcs(); if (ui.gm?.tab === "encounter") ui.gm.tab = "party"; render(); }
  });
  window.parent.postMessage({ type: "gm-menu-ready" }, location.origin);
  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-gm-tab="encounter"], [data-back-to-fight]')) { e.preventDefault(); e.stopImmediatePropagation(); backToFight(); return; }
    // A Restore gift waits for the fight's end (HP live in the fight).
    const give = e.target.closest("[data-give]");
    if (give && document.querySelector('[data-g="kind"]')?.value === "Restore") return lockSay(e, "Give Restore after the fight (HP are changing in it).");
    for (const [sel, text] of FIGHT_LOCKED) if (e.target.closest(sel)) return lockSay(e, text);
  }, true);
  document.addEventListener("change", (e) => { if (e.target.matches("[data-start-date]")) { lockSay(e, "Change the calendar after the fight."); render(); } }, true);
}
function lockSay(e, text) {
  e.preventDefault();
  e.stopImmediatePropagation();
  ui.gm.notice = text;
  render();
}
function fightBannerHTML() {
  return `<div class="fight-banner"><span>⚔ A fight is running</span><button class="mini-btn go" type="button" data-back-to-fight>Back to the fight</button></div>`;
}

function playClockBarHTML(h) {
  const k = h.clock;
  const running = isRunning(k);
  const nudge = clockNudge(k); // the button that glows while the clock is stopped
  const status = !k.session ? "not started" : running ? "running" : nudge === "begin" ? "session ended" : "paused";
  return `<div class="play-clock-bar ${running ? "running" : ""}">
    <span class="pc-label">${k.session ? `Session ${k.session}` : "Play time"}</span>
    <b class="pc-time" data-play-clock>${formatPlayTime(clockMs(k))}</b>
    <span class="pc-date" data-game-date>${formatGameDate(gameDate(k.startDate, clockMs(k)))}</span>
    <span class="pc-status">${status}</span>
    ${k.session ? `<button class="mini-btn ${nudge === "resume" ? "rainbow-glow" : ""}" type="button" data-clock-toggle>${running ? "⏸ Pause" : "▶ Resume"}</button>` : ""}
    <button class="mini-btn go ${nudge === "begin" ? "rainbow-glow" : ""}" type="button" data-clock-begin>Begin Session ${k.session + 1}</button>
    ${k.session ? `<button class="mini-btn" type="button" data-clock-end>End Session ${k.session}</button>` : ""}
  </div>${k.stoppedAt && !running ? `<p class="fine">Vector was closed, so the play clock stopped on ${new Date(k.stoppedAt).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Tap Resume or Begin Session when you play again.</p>` : ""}`;
}
setInterval(() => {
  const el = document.querySelector("[data-play-clock]");
  if (el && ui.host) el.textContent = formatPlayTime(clockMs(ui.host.clock));
  const date = document.querySelector("[data-game-date]");
  if (date && ui.host) { const t = formatGameDate(gameDate(ui.host.clock.startDate, clockMs(ui.host.clock))); if (date.textContent !== t) date.textContent = t; }
}, 500);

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
      <button class="tool danger" data-go="close-room" type="button"><b>Close room</b><small>Disconnects everyone. Saved characters stay on this computer.</small></button>
    </div>
  </div>`;
}

// Encounter tab → the fight screen (duel.html in encounter mode), in this
// same room. Players' screens follow.
function startEncounter(choice) {
  const encounter = buildEncounter(choice);
  const pcs = encounter.fighters.filter((f) => f.team === "pc").length;
  if (!canStartEncounter(pcs, encounter.fighters.length - pcs)) return;
  const h = ui.host;
  sessionStorage.setItem("vector.encounter", JSON.stringify({ code: h.code, token: h.token, fight: Date.now(), ...encounter }));
  h.announceEncounter().finally(() => { location.href = "duel.html?encounter=1"; });
}

function testGhostsHTML() {
  const pid = newbieId();
  return `<a class="mini-btn" data-test-ghosts="${pid}" href="${escapeHtml(newbieLink(pid, ui.host.code))}" target="_blank" rel="noopener" title="Newbie Room only: opens a new character who can see every hallucination, half a second apart">👁 Test all Hallucinations</a>`;
}
function rosterCardHTML(player, c) {
  const status = player.away ? "" : `<span class="dot ${player.online ? "on" : ""}"></span>${escapeHtml(player.name)}${player.online ? "" : " · offline"}`;
  if (!c) {
    return `<article class="roster-card pending"><div class="who">${spriteHTML("Commuter", 44, "ghost")}<div><b>Creating a character…</b><small>${status}</small></div></div>
      <div class="roster-actions"><button class="mini-btn warn" data-kick="${player.id}" type="button">Remove player</button></div>${loadRequestHTML(ui, player.id)}</article>`;
  }
  const open = ui.open[player.id];
  // HP tools (playtest, 2026-12-04): Heal any time; at 0 HP or less, Restore to 1 HP or Permanently Kill.
  const down = c.hp && c.hp.core <= 0;
  const hp = c.hp ? `${c.hp.stability} ○ · ${c.hp.core} ✕` : "";
  const hpTools = c.deceased
    ? `<div class="roster-hp deceased"><b>DECEASED</b> <small>waiting for the player to make a new character</small></div>`
    : `<div class="roster-hp ${down ? "down" : ""}"><span>HP ${hp}${down ? " · <b>DOWN</b>" : ""}</span>
      ${down ? `<button class="mini-btn" data-revive="${player.id}" type="button">Restore to 1 HP</button><button class="mini-btn warn" data-kill="${player.id}" type="button">Permanently Kill</button>` : ""}
      <span class="heal-row"><input type="number" min="1" max="40" value="5" data-heal-amt="${player.id}" aria-label="HP to heal"><button class="mini-btn" data-heal="${player.id}" type="button">Heal</button><button class="mini-btn" data-heal-full="${player.id}" type="button">Heal full</button></span>
      ${c.exertion ? `<span class="exert-row"><span>Exertion ${c.exertion.current} / ${c.exertion.max}</span><button class="mini-btn" data-exert-less="${player.id}" type="button" ${c.exertion.current > 0 ? "" : "disabled"}>−1 Exertion</button></span>` : ""}
      ${ui.host?.newbie && !c.ghostTest ? testGhostsHTML() : ""}
      ${(c.items || []).some((i) => i.blackMarket === "kill-agent-alarm") ? `<button class="mini-btn warn" data-kill-alarm="${player.id}" type="button" title="They own a Kill Agent Alarm: it beeps and flashes red on their phone">🚨 Kill Agent Alarm</button>` : ""}</div>`;
  return `<article class="roster-card ${c.deceased ? "deceased" : ""}">
    <div class="who">${spriteHTML(c.sprite, 44)}<div><b>${escapeHtml(c.name)}</b><small>${escapeHtml(c.race)} · ${escapeHtml(c.className)}</small><small>${status}</small></div></div>
    ${hpTools}
    <div class="roster-actions">
      <button class="mini-btn" data-sheet="${player.id}" type="button">${open ? "Hide sheet" : "View sheet"}</button>
      <button class="mini-btn" data-recreate="${player.id}" type="button">New character</button>
      ${player.away ? "" : `<button class="mini-btn warn" data-kick="${player.id}" type="button">Remove player</button>`}
    </div>
    ${loadRequestHTML(ui, player.id)}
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
  return `<section class="panel-screen narrow fade-in">${top}<div class="term-status-slot"><div data-status="create:1"></div></div>${wizardHTML()}</section>`;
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
  const key = JSON.stringify([g.setup?.backstory, g.setup?.races, g.status === "kicked", Boolean(c), Object.keys(g.characters).length, c?.created,
    c?.xp, c?.karma, c?.reverence, c?.reverenceUnlocked, c?.items?.length, visible]);
  const pill = $("playerStatus");
  if (pill) { pill.textContent = statusText(); pill.className = `status-pill ${g.status === "live" && g.gmOnline ? "live" : "warn"}`; }
  if (key !== ui.playerKey) { ui.playerKey = key; render(); return; }
  const load = root.querySelector('[data-wiz="load"]');
  if (load) load.disabled = !g.gmOnline;
  const create = root.querySelector('[data-wiz="create"]');
  if (create) {
    create.disabled = Boolean(stepError()) || ui.sending;
    const msg = root.querySelector(".wizard-nav")?.previousElementSibling;
    if (msg?.classList.contains("menu-msg") && !ui.message) msg.textContent = g.gmOnline ? "" : OFFLINE_CREATE;
  }
}

// ----------------------------------------------------- character wizard ---
// Name and ATB colour first, icon last (Jason, 2026-11-28). The icon step
// also shows the finished sheet and the Create button.
// With the backstory questions (Jason, 2026-11-30): Race, the story (which
// picks the name, birthday and four Skills), then Class, Network ID and the
// look (ATB colour and icon).
// The Race's lore plus its starting Ability (Jason, 2026-12-07).
// Race and Class panels (Jason, 2026-12-07): a pick unfolds its panel (ui/creationpanel.js). A redraw of the same
// pick shows it already open; a new pick unfolds it again (drawTerm).
const creationPanel = (kind, name) => {
  if (!name) return "";
  const key = kind + ":" + name;
  return `<div class="lore-panel${ui.panelKey === key ? " open" : ""}" data-panel="${escapeHtml(key)}"><div class="lp-inner">${creationPanelHTML(kind, name, { sex: ui.wizard?.sex, race: ui.wizard?.race })}</div></div>`;
};
// Sex comes first (Jason, 2026-12-08), so the Race and Class pictures can match it.
const CLASSIC_STEPS = [["sex", "Sex"], ["name", "Name & Color"], ["race", "Race"], ["class", "Class"], ["skills", "Skills"], ["id", "Network ID"], ["icon", "Icon"]];
const STORY_STEPS = [["sex", "Sex"], ["race", "Race"], ["story", "Your Story"], ["class", "Class"], ["id", "Network ID"], ["color", "Color"], ["icon", "Icon"]];
const roomSetup = () => ui.guest?.setup || null;
// Creating while the GM's computer is offline (2026-12-11): made on this phone, sent when it's back.
const OFFLINE_CREATE = "The GM's computer is offline. Your character will be made on this phone and sent to the GM when they're back.";
const storyMode = () => Boolean(roomSetup() && roomSetup().backstory !== "unused" && ui.wizard.mode !== "classic");
// Optional backstory, skipped: the Race was already chosen, so it isn't asked
// again (Jason, 2026-11-30: "it asks you for your race twice").
const skippedStory = () => roomSetup()?.backstory === "optional" && ui.wizard.mode === "classic";
// Skipped: the Sex and Race were already chosen on the story steps.
const baseSteps = () => (storyMode() ? STORY_STEPS : skippedStory() ? CLASSIC_STEPS.filter(([id]) => id !== "race" && id !== "sex") : CLASSIC_STEPS);
const STORY_STEP = STORY_STEPS.findIndex(([id]) => id === "story");
// Cyborg Ninjas pick 3 Cybernetics right after the Class (Jason, 2026-12-06; approved on public/cyborg-preview.html).
const stepList = () => (ui.wizard?.className === NINJA_CLASS ? baseSteps().flatMap((st) => (st[0] === "class" ? [st, ["cyber", "Cybernetics"]] : [st])) : baseSteps());
const stepId = (i = ui.wizard.step) => stepList()[i]?.[0];
const allowedRaces = () => PLAYABLE_RACES.filter((r) => !roomSetup() || roomSetup().races.includes(r));
// What gets sent (and checked): in story mode the name, birthday and Skills come from the answers.
function choicesOf(w) {
  if (!storyMode()) return w;
  const a = cleanAnswers(w.answers);
  return { ...w, name: a.name, birthday: a.birthday, skills: answerSkills(a).filter(Boolean) };
}
// The Network ID's Alias, Sex, Age and Birthday come from the story.
function storyProfile(w) {
  const a = w.answers;
  w.profile ||= randomProfile(w.race);
  if (a.nickname) w.profile.aliases = String(a.nickname).slice(0, 40);
  if (a.sex) w.profile.sex = a.sex;
  if (a.age) w.profile.age = String(a.age);
  if (a.birthday?.month && a.birthday?.day) w.profile.birthday = `${MONTHS[a.birthday.month - 1].slice(0, 3)} ${a.birthday.day}`;
}
const FROM_STORY = new Set(["aliases", "sex", "age", "birthday"]);
// The first step's Sex also answers the backstory's (it isn't asked there any more) and fills the Network ID.
function setSex(w, sex) {
  w.sex = sex;
  w.answers.sex = sex;
  if (w.profile) w.profile.sex = sex;
}

// Network ID step: every field starts filled with a plausible random value
// the player can keep, retype or re-roll (Jason, 2026-11-28).
function networkIdHTML() {
  const w = ui.wizard;
  w.profile ||= randomProfile(w.race);
  if (storyMode()) storyProfile(w);
  const p = w.profile;
  if (w.sex) p.sex = w.sex;
  p.silhouette = silhouetteFor(w.race, p.silhouette, p.sex); // a portrait for this Race and Sex
  const locked = (key) => (key === "sex" && w.sex) || (storyMode() && FROM_STORY.has(key));
  return `<h1>Your Network ID</h1>
    <p class="fine">What the Network has on file about you. It shows on your <b>Network Profile</b>. Keep these, type your own, or tap 🎲 to re-roll one.</p>
    <div class="field-label">Picture</div>
    <div class="sil-picks">${silhouetteChoices(w.race, p.sex).map((i, n) => `<button type="button" class="sil-pick ${p.silhouette === i ? "on" : ""}" data-sil="${i}" aria-label="Picture ${n + 1}">${portraitHTML(i, { ghostEyes: w.className === "Ghostwalker" })}</button>`).join("")}</div>
    <div class="id-grid">${ID_FIELDS.map((f) => locked(f.key)
      ? `<label class="id-${f.key}">${f.label}<span class="id-input"><input value="${escapeHtml(p[f.key] || "")}" disabled title="${f.key === "sex" ? "Chosen at the start" : "From your backstory"}"></span></label>`
      : `<label class="id-${f.key}">${f.label}<span class="id-input"><input data-id-field="${f.key}" maxlength="${f.max}" value="${escapeHtml(p[f.key] || "")}"><button type="button" class="dice-btn" data-id-roll="${f.key}" aria-label="Re-roll ${f.label}">🎲</button></span></label>`).join("")}</div>
    ${storyMode() ? `<p class="fine">Alias, Age and Birthday come from your backstory.</p>` : ""}
    <div class="id-tools"><button type="button" class="mini-btn" data-id-roll="all">🎲 Re-roll everything</button><button type="button" class="mini-btn" data-id-roll="thumb">New thumbprint</button></div>
    <div class="kicker" style="margin-top:6px">preview</div>
    <div id="npPreview">${networkProfileHTML(buildCharacter({ ...choicesOf(w), name: choicesOf(w).name || "Unnamed", id: "preview" }))}</div>`;
}

// Colors the other characters in this room already have (Jason, 2026-12-04: no two the same)
const colorTaken = (color) => {
  const g = ui.guest;
  if (!g) return null;
  return colorOwner(Object.entries(g.characters || {}).filter(([pid]) => pid !== g.playerId).map(([, c]) => c), color);
};
// Icons the other characters in this room already have (Jason, 2026-12-23: two PCs can't use the same one)
const spriteTaken = (sprite) => {
  const g = ui.guest;
  return g ? spriteOwner(Object.entries(g.characters || {}).filter(([pid]) => pid !== g.playerId).map(([, c]) => c), sprite) : null;
};
// ATB colour (the first step without the story, the last with it).
function colorHTML(w, label) {
  if (colorTaken(w.color) && !w.colorChosen) { const free = ATB_SWATCHES.find((c) => !colorTaken(c)); if (free) w.color = free; }
  const custom = !ATB_SWATCHES.includes(w.color);
  const mine = colorTaken(w.color);
  return `<div class="field-label">Color ID <small>your ring on the map</small></div>
      <div class="swatches">${ATB_SWATCHES.map((c) => { const who = colorTaken(c); return `<button type="button" class="swatch ${w.color === c ? "on" : ""} ${who ? "taken" : ""}" data-color="${c}" style="--c:${c}" ${who ? `disabled title="${escapeHtml(who)}'s color"` : ""} aria-label="${who ? `Color ${c}, taken by ${escapeHtml(who)}` : `Color ${c}`}"></button>`; }).join("")}
        <label class="swatch custom ${custom ? "on" : ""}" style="--c:${escapeHtml(w.color)}" title="Any color"><input type="color" id="wColor" value="${escapeHtml(w.color)}" aria-label="Pick any color"><span>+</span></label></div>
      ${mine ? `<p class="color-taken">${escapeHtml(mine)} already has this color. Pick another.</p>` : ""}
      <div class="color-preview" style="--c:${escapeHtml(w.color)}"><span class="ring"></span><span class="pie"></span><b>${escapeHtml(label || "Your character")}</b></div>`;
}

function wizardHTML() {
  const w = ui.wizard;
  if (!w.sex && SEXES.includes(w.answers?.sex)) w.sex = w.answers.sex; // a creation saved before the Sex step
  if (!roomSetup()) return `<div class="kicker">room ${escapeHtml(ui.guest.code)} · ${escapeHtml(ui.guest.name)}</div><div class="waiting-card"><span class="pulse-dot"></span>${ui.guest.gmOnline ? "The GM is still setting up the campaign. Character creation opens as soon as they're done." : "Waiting for the GM's computer to connect…"}</div>`;
  if (w.step >= stepList().length) w.step = stepList().length - 1;
  const STEPS = stepList().map(([, label]) => label);
  const id = stepId();
  const dots = STEPS.map((s, i) => (canJumpTo(i)
    ? `<button type="button" class="${i < w.step ? "done" : "reached"}" data-wiz-step="${i}" title="Go to ${s}">${s}</button>`
    : `<span class="${i === w.step ? "on" : i < w.step ? "done" : ""}">${s}</span>`)).join("");
  // The heading's Next (Jason: "the redundant NEXT button"), once the step is done.
  // One Next per screen, at the bottom (Jason, 2026-11-30: "I want lots of
  // 'Next's but I don't want multiple buttons").
  const headNext = (title, count = "") => `<div class="skill-head"><h1>${title}</h1>${count}</div>`;
  let body = "";
  const loadSaved = () => `<div class="load-saved">${ui.guest.loadPending
        ? `<span class="pulse-dot"></span>Waiting for the GM to accept <b>${escapeHtml(ui.guest.loadPending)}</b>…`
        : `<span>Already have a character? Bring it in from a file saved with <b>Export</b>. The GM accepts it first.</span><button class="mini-btn" type="button" data-wiz="load" ${ui.guest.gmOnline ? "" : "disabled"}>Load from file…</button>`}</div>`;
  if (id === "sex") {
    body = `${headNext("Create your character")}<p class="fine">First: your character's sex.</p>
      <div class="choice-grid">${SEXES.map((s) => `<button type="button" class="choice ${w.sex === s ? "on" : ""}" data-sex="${s}">${escapeHtml(s)}</button>`).join("")}</div>
      ${loadSaved()}`;
  } else if (id === "story") {
    if (roomSetup().backstory === "optional" && !w.mode) {
      body = `<h1>Your story</h1>
        <p class="fine">Answer a few questions about your life, and your backstory, name and four Skills come out of the answers. Or skip them: pick 4 Skills yourself and write your own backstory later.</p>
        <div class="choice-grid"><button type="button" class="choice" data-wiz-mode="story">Answer the questions<small class="choice-sub">About 18 quick questions</small></button>
        <button type="button" class="choice" data-wiz-mode="classic">Skip them<small class="choice-sub">Choose a name and 4 Skills</small></button></div>`;
    } else body = storyPageHTML(w, roomSetup());
  } else if (id === "name") {
    body = `<h1>Create your character</h1>
      <p class="fine">You can make <b>one</b> character in this room.</p>
      <label class="field">Character name<input id="wName" maxlength="32" value="${escapeHtml(w.name)}" placeholder="Name"></label>
      ${colorHTML(w, w.name)}
      ${(() => {
        // Birthday (Jason, 2026-11-30). Cart Mart's birthday treat is a surprise: never hinted at.
        const b = cleanBirthday(w.birthday) || (w.birthday = randomBirthday());
        const days = new Date(Date.UTC(2084, b.month, 0)).getUTCDate(); // 2084 is a leap year: Feb 29 allowed
        return `<div class="field-label">Birthday <small>no year needed</small></div>
          <div class="birthday-row"><select id="wBMonth" aria-label="Birthday month">${MONTHS.map((m, i) => `<option value="${i + 1}" ${b.month === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select>
          <select id="wBDay" aria-label="Birthday day">${Array.from({ length: days }, (_, i) => `<option value="${i + 1}" ${b.day === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div>`;
      })()}
`;
  } else if (id === "race") {
    body = `${headNext(storyMode() ? "Create your character: choose a Race" : "Choose a Race")}<p class="fine">Race shapes who you are.</p>
      <div class="choice-grid">${allowedRaces().map((r) => `<button type="button" class="choice ${w.race === r ? "on" : ""}" style="--ac:${PANEL_COLORS[r]}" data-race="${r}">${escapeHtml(r)}</button>`).join("")}</div>
      ${RACE_TEXT[w.race] && allowedRaces().includes(w.race) ? creationPanel("race", w.race) : ""}
`;
  } else if (id === "class") {
    // Jason, 2026-12-04: the Skills banked so far show here, so the Class is an informed choice.
    const banked = choicesOf(w).skills.filter(Boolean);
    body = `${headNext(storyMode() ? "So now you've decided to become a professional…" : "Choose a Class")}<p class="fine">Your Class adds its own Abilities to the ones you may be offered after you receive an award.</p>
      ${banked.length ? `<div class="class-skills"><span class="bs-sub">Your Skills so far</span><div class="class-skill-list">${banked.map((s) => `<span class="class-skill" style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}">${escapeHtml(s)}</span>`).join("")}</div></div>` : ""}
      <div class="choice-grid">${CLASSES.map((c) => `<button type="button" class="choice ${w.className === c ? "on" : ""}" style="--ac:${PANEL_COLORS[c]}" data-class="${c}">${escapeHtml(c)}<small class="choice-sub">${escapeHtml(CLASS_TEXT[c] || "")}</small></button>`).join("")}</div>
      ${creationPanel("class", w.className)}
      ${w.className ? termNotesFor(CLASS_TEXT[w.className]) : ""}`;
  } else if (id === "cyber") {
    body = cyberStepHTML(w);
  } else if (id === "skills") {
    const left = STARTING_SKILLS - w.skills.length;
    // The count right after the heading, big and magenta; once all four are
    // picked it becomes a second Next button (Jason, 2026-11-29).
    // The Skill list is long: once all four are picked, a Next sits right of
    // the 4/4 (Jason, 2026-11-30: "I asked earlier to have a redundant 'Next'
    // button to the right of the 4/4").
    const count = `<span class="skill-count" aria-live="polite">${w.skills.length}/${STARTING_SKILLS}</span>${left ? "" : `<button class="menu-btn primary skill-next" data-wiz="next" type="button">Next</button>`}`;
    body = `<div class="skill-head"><h1>Choose ${STARTING_SKILLS} Skills</h1>${count}</div><p class="fine">The four things you can already do. Each starts at Level 2 and reveals or raises an Attribute on your sheet.</p>
      <div class="skill-grid">${ALL_SKILLS.map((s) => {
        const i = w.skills.indexOf(s);
        const full = i < 0 && !left;
        // Outline in the colour of the Attribute that governs the Skill.
        return `<button type="button" class="skill-pick ${i >= 0 ? "on" : ""}" style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}" data-skill="${escapeHtml(s)}" ${full ? "disabled" : ""}>${i >= 0 ? `<span class="order">${i + 1}</span>` : ""}<b>${escapeHtml(s)}</b><small>${escapeHtml(SKILL_TEXT[s] || "")}</small></button>`;
      }).join("")}</div>
      ${previewHTML()}`;
  } else if (id === "id") {
    body = networkIdHTML();
  } else if (id === "color") {
    body = `<h1>Choose your Color ID</h1>${colorHTML(w, choicesOf(w).name)}`;
  } else {
    // A random starting icon someone has: a free one instead. One the player picked stays, marked as taken.
    if (!w.spriteChosen && spriteTaken(w.sprite)) { const free = SPRITES.filter((s) => !spriteTaken(s)); if (free.length) w.sprite = pickOne(free); }
    const cw = choicesOf(w);
    const c = buildCharacter({ ...cw, name: cw.name || "Unnamed" });
    const { steps } = startingRatings(cw.skills);
    const effects = steps.map((s) => `<li><b>${escapeHtml(s.skill)}</b> ${s.revealed ? "reveals" : "raises"} ${ATTRIBUTE_NAMES[s.attribute]} (${s.attribute}) ${s.revealed ? "at" : "to"} ${s.rating}</li>`).join("");
    body = `<h1>Choose your icon</h1>
      <p class="fine">Any icon, any race. This is you on the map.</p>
      ${iconStripHTML(SPRITES, w.sprite, w.color, spriteTaken)}
      <div class="kicker" style="margin-top:6px">your character</div>
      <div class="char-head"><span class="token-preview" style="--c:${escapeHtml(w.color)}">${spriteHTML(w.sprite, 56)}</span><div><h1>${escapeHtml(cw.name)}</h1><small>${escapeHtml(w.race)} · ${escapeHtml(w.className)}</small></div></div>
      ${storyMode() ? `<p class="fine">Your backstory is saved on your <b>Network Profile</b>, where you can change or add to it any time.</p>` : ""}
      <p class="fine">Once created, only the GM can let you start over.</p>`;
  }
  const error = stepError();
  // The race step (Jason): no plain Next; a bigger, brighter "CHOOSE [RACE]" once a race is picked
  const next = id === "race"
    ? `<button class="menu-btn primary race-confirm" data-wiz="next" data-type-key="race-next" type="button" ${error ? "disabled" : ""}>${w.race && !error ? `CHOOSE ${escapeHtml(w.race.toUpperCase())}` : ""}</button>`
    : w.step < STEPS.length - 1
    ? `<button class="menu-btn primary" data-wiz="next" type="button" ${error ? "disabled" : ""}>Next</button>`
    : `<button class="menu-btn primary" data-wiz="create" type="button" ${error || ui.sending ? "disabled" : ""}>${ui.sending ? "Creating…" : "Create character"}</button>`;
  return `<div class="kicker">room ${escapeHtml(ui.guest.code)} · ${escapeHtml(ui.guest.name)}</div>
    <div class="steps">${dots}</div>
    <div class="wizard-body fade-in">${body}</div>
    <div class="menu-msg">${escapeHtml(ui.message || (w.step === STEPS.length - 1 && !ui.guest.gmOnline ? OFFLINE_CREATE : ""))}</div>
    <div class="wizard-nav">${w.step || (id === "story" && w.storyPage) || skippedStory() ? `<button class="menu-btn" data-wiz="back" type="button">Back</button>` : ""}${next}</div>`;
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

// whole: the step as a whole (jumping past it), not just the story page on screen.
function stepError(step = ui.wizard.step, { whole = false } = {}) {
  const w = ui.wizard;
  const id = stepId(step);
  if (id === "sex") return SEXES.includes(w.sex) ? null : "sex";
  if (id === "name") return w.name.trim() ? null : "name";
  if (id === "race") return allowedRaces().includes(w.race) ? null : "race";
  if (id === "class") return w.className ? null : "class";
  if (id === "cyber") return ninjaPickError(w.cybernetics) ? "cyber" : null;
  if (id === "skills") return w.skills.length === STARTING_SKILLS ? null : "skills";
  if (id === "color") return colorTaken(w.color) ? "color" : null;
  if (id === "id") return null;
  if (id === "story") {
    if (roomSetup().backstory === "optional" && !w.mode) return "mode";
    if (whole || step !== w.step) {
      if (knewParent(w.answers) && w.answers.lostAge === null && !w.lostNever) return "lost";
      return answersError(cleanAnswers(w.answers), roomSetup(), w.race);
    }
    if (w.storyPage >= storyCount(w, roomSetup()) - 1) return stepError(step, { whole: true }); // the finished story: all of it must fit
    return storyPageError(w, roomSetup());
  }
  return validateChoices(choicesOf(w)) || (spriteTaken(w.sprite) ? "icon" : null);
}
// A step at the top can be tapped (Jason, 2026-11-30: "so they can change
// their minds"): any earlier step, or a later one already reached when every
// step before it is still complete.
function canJumpTo(i) {
  const w = ui.wizard;
  if (i === w.step) return false;
  if (i < w.step) return true;
  if (i > (w.maxStep || 0)) return false;
  for (let s = 0; s < i; s += 1) if (stepError(s, { whole: true })) return false;
  return true;
}

// ------------------------------------------- skill confirm + celebrations ---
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
  const cw = choicesOf(w);
  const { ratings: after, steps } = startingRatings(cw.skills);
  const character = buildCharacter(cw);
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
// ------------------------------------------------------------ events -----
function bind() {
  root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
    const where = b.dataset.go;
    if (where === "host") { ui.host?.close(); LobbyHost.forget(); ui.setup = null; hostGame(); }
    else if (where === "join") go("join");
    else if (where === "explore") go("explore");
    else if (where === "newbie") startNewbieRoom();
    else if (where === "title") go("title");
    // The GM screen's Menu button asks first (Jason, 2026-12-16: "so the GM doesn't accidently click it").
    else if (where === "gm-menu") confirmBox({ kicker: "GM · room " + (ui.host?.code || ""), title: "Go to the main menu?", text: "The room stays open. Use Return to Room on the menu to come back.", yes: "Exit Campaign", no: "Stay", color: "#f5a742", safe: true, onYes: () => go("title") });
    else if (where === "resume-gm") hostGame();
    else if (where === "reopen-gm") { LobbyHost.forget(); hostGame({ reopenCode: b.dataset.code }); }
    else if (where === "take-over") ui.host.connect();
    else if (where === "resume-player") { const s = savedJoin(); join(s.code, s.name); }
    else if (where === "close-room") {
      if (!confirm("Close the room? Everyone is disconnected. Characters stay saved on this computer.")) return;
      ui.host.close();
      go("title");
    } else if (where === "leave") {
      ui.guest?.close();
      ui.guest = null;
      forgetJoin();
      go("title");
    }
  }));

  const joinGo = $("joinGo");
  if (joinGo) {
    // Phones (Jason): the keyboard may still be holding the last letter when ENTER is tapped. Close it first
    // (that commits the letter), then read the boxes; a short code shows a note and keeps what was typed.
    const submit = () => {
      document.activeElement?.blur();
      setTimeout(() => {
        if (!$("joinCode")) return; // BACK was tapped right after ENTER
        const code = $("joinCode").value.toUpperCase().replace(/[^A-Z]/g, ""), name = $("joinName").value.trim();
        ui.joinDraft = { code, name };
        if (code.length !== 4) { const m = root.querySelector(".term-msg"); if (m) m.textContent = "Room codes are 4 letters."; return; }
        join(code, name);
      }, 80);
    };
    joinGo.addEventListener("click", submit);
    $("joinNew")?.addEventListener("click", () => {
      if (confirm("Join as a new player? You'll make a new character. Your other character stays in the party, and this device won't play it any more.")) join($("joinCode").value, $("joinName").value.trim(), { fresh: true });
    });
    // Only for the room this device is linked to.
    $("joinCode").addEventListener("input", () => { $("joinNew").style.display = savedJoin()?.code && $("joinCode").value === savedJoin().code ? "" : "none"; });
    for (const id of ["joinName", "joinCode"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    // ENTER types itself in (and brightens) once there are 4 letters and a name; it deletes itself again if not
    const enterChars = [...joinGo.textContent].map((c) => `<span class="ch">${c}</span>`);
    joinGo.innerHTML = enterChars.join("");
    let lit = false;
    const update = () => {
      const ready = $("joinCode").value.replace(/[^A-Za-z]/g, "").length === 4 && $("joinName").value.trim();
      if (Boolean(ready) === lit) return;
      lit = Boolean(ready);
      joinGo.classList.toggle("lit", lit);
      const chars = [...joinGo.querySelectorAll(".ch")];
      chars.forEach((c, i) => setTimeout(() => { c.classList.toggle("on", lit); if (lit) tink(); }, i * 70));
    };
    const tidy = (el) => { const v = el.value.toUpperCase().replace(/[^A-Z]/g, ""); if (v !== el.value) el.value = v; };
    $("joinCode").addEventListener("input", (e) => { if (!e.isComposing) tidy(e.target); ui.joinDraft = { ...(ui.joinDraft || {}), code: e.target.value }; tink(); update(); });
    $("joinCode").addEventListener("compositionend", (e) => { tidy(e.target); update(); });
    $("joinName").addEventListener("input", (e) => { ui.joinDraft = { ...(ui.joinDraft || {}), name: e.target.value }; tink(); update(); });
    update();
    ($("joinName").value ? $("joinCode") : $("joinName")).focus({ preventScroll: true });
  }

  // GM tabs (Encounter, NPCs, Prompt & Give).
  if (ui.screen === "gm" && ui.inSetup) bindSetup(root, ui, { render });
  else if (ui.screen === "gm" && ui.host?.status !== "replaced" && ui.host?.status !== "closed") {
    bindGmTools(root, ui, { render, startEncounter });
    // Small screens: the tab you're on is always in sight.
    const nav = root.querySelector(".gm-tabs"), on = nav?.querySelector(".gm-tab.on");
    if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
  }

  // GM roster tools.
  root.querySelectorAll("[data-sheet]").forEach((b) => b.addEventListener("click", () => { ui.open[b.dataset.sheet] = !ui.open[b.dataset.sheet]; render(); }));
  root.querySelectorAll("[data-recreate]").forEach((b) => b.addEventListener("click", () => {
    const c = ui.host.characters[b.dataset.recreate];
    if (confirm(`Delete ${c?.name || "this character"} so the player can create a new one? This can't be undone.`)) ui.host.deleteCharacter(b.dataset.recreate);
  }));
  root.querySelectorAll("[data-heal]").forEach((b) => b.addEventListener("click", () => ui.host.heal(b.dataset.heal, Number(root.querySelector(`[data-heal-amt="${b.dataset.heal}"]`)?.value) || 0)));
  root.querySelectorAll("[data-heal-full]").forEach((b) => b.addEventListener("click", () => ui.host.heal(b.dataset.healFull, Infinity)));
  // Newbie Room: Test all Hallucinations (Jason, 2026-12-16: "I want to test this.")
  root.querySelectorAll("[data-test-ghosts]").forEach((a) => a.addEventListener("click", () => { addTestCharacter(a.dataset.testGhosts); setTimeout(render, 500); })); // (then a fresh link, once this one has opened)
  root.querySelectorAll("[data-exert-less]").forEach((b) => b.addEventListener("click", () => ui.host.takeExertion(b.dataset.exertLess)));
  root.querySelectorAll("[data-revive]").forEach((b) => b.addEventListener("click", () => ui.host.reviveOne(b.dataset.revive)));
  root.querySelectorAll("[data-kill-alarm]").forEach((b) => b.addEventListener("click", () => ui.host.killAgentAlarm(b.dataset.killAlarm)));
  root.querySelectorAll("[data-kill]").forEach((b) => b.addEventListener("click", () => {
    const c = ui.host.characters[b.dataset.kill];
    if (confirm(`Permanently kill ${c?.name || "this character"}? Their sheet stays, stamped DECEASED, and the player makes a new character. This can't be undone.`)) ui.host.killForever(b.dataset.kill);
  }));
  root.querySelectorAll("[data-kick]").forEach((b) => b.addEventListener("click", () => {
    if (confirm("Remove this player from the room? Their character (if any) stays in the party.")) ui.host.kick(b.dataset.kick);
  }));

  // Character wizard.
  const w = ui.wizard;
  // Birthday: changing the month keeps the day inside it.
  const bMonth = $("wBMonth");
  const bDay = $("wBDay");
  const setBirthday = () => {
    const month = Number(bMonth.value);
    const max = new Date(Date.UTC(2084, month, 0)).getUTCDate();
    w.birthday = { month, day: Math.min(Number(bDay.value), max) };
    if (bDay.options.length !== max) render();
  };
  bMonth?.addEventListener("change", setBirthday);
  bDay?.addEventListener("change", setBirthday);
  const name = $("wName");
  if (name) name.addEventListener("input", () => {
    w.name = name.value;
    try { sessionStorage.setItem("vector.wizard", JSON.stringify(ui.wizard)); } catch { /* storage may be blocked */ } // a reload keeps it
    const next = root.querySelector('[data-wiz="next"]');
    if (next) next.disabled = Boolean(stepError());
    const label = root.querySelector(".color-preview b");
    if (label) label.textContent = w.name || "Your character";
  });
  // The icon strip (Jason, 2026-12-14): the icon in the ring is the pick; no redraw, so the strip keeps moving.
  bindIconStrip(root, SPRITES, { selected: w.sprite, taken: spriteTaken, onTick: () => sound.uiTick(), onPick: (s) => {
    w.sprite = s;
    w.spriteChosen = true;
    const create = root.querySelector('[data-wiz="create"]');
    if (create) create.disabled = Boolean(stepError() || ui.sending);
    try { sessionStorage.setItem("vector.wizard", JSON.stringify(w)); } catch { /* storage may be blocked */ }
    const head = root.querySelector(".char-head .token-preview");
    if (head) head.innerHTML = spriteHTML(s, 56);
  } });
  root.querySelectorAll("[data-color]").forEach((b) => b.addEventListener("click", () => { sound.answerPick(); w.color = b.dataset.color; w.colorChosen = true; render(); }));
  $("wColor")?.addEventListener("input", (e) => {
    w.color = e.target.value;
    w.colorChosen = true;
    // Live preview without rebuilding the form (keeps the picker open).
    root.querySelectorAll(".color-preview, .swatch.custom").forEach((n) => n.style.setProperty("--c", w.color));
    root.querySelectorAll(".swatch").forEach((n) => n.classList.toggle("on", n.classList.contains("custom")));
  });
  $("wColor")?.addEventListener("change", () => render());
  root.querySelectorAll("[data-sex]").forEach((b) => b.addEventListener("click", () => { sound.answerPick(); setSex(w, b.dataset.sex); render(); }));
  root.querySelectorAll("[data-race]").forEach((b) => b.addEventListener("click", () => { sound.answerPick(); w.race = b.dataset.race; if (w.storyPage && answersError(cleanAnswers(w.answers), roomSetup(), w.race)) w.storyPage = 0; render(); })); // (an answer the new Race can't have: the story starts over at its first question)
  root.querySelectorAll("[data-class]").forEach((b) => b.addEventListener("click", () => { sound.answerPick(); w.className = b.dataset.class; render(); }));
  root.querySelectorAll("[data-cy]").forEach((b) => b.addEventListener("click", () => { if (b.disabled) return; sound.answerPick(); toggleCyber(w, b.dataset.cy); render(); }));
  root.querySelectorAll("[data-skill]").forEach((b) => b.addEventListener("click", () => {
    const s = b.dataset.skill;
    const i = w.skills.indexOf(s);
    const keepScroll = () => { const y = window.scrollY; render(); window.scrollTo({ top: y }); };
    if (i >= 0) { w.skills.splice(i, 1); keepScroll(); return; } // un-picking needs no confirmation
    if (w.skills.length >= STARTING_SKILLS) return;
    confirmSkill(s, () => {
      // A second "Yes" (double tap, or two windows stacked up) mustn't add it twice.
      if (w.skills.includes(s) || w.skills.length >= STARTING_SKILLS) return;
      const before = startingRatings(w.skills).ratings;
      w.skills.push(s);
      keepScroll();
      celebrate(s, before);
    });
  }));
  root.querySelectorAll("[data-wiz-step]").forEach((b) => b.addEventListener("click", () => {
    const i = Number(b.dataset.wizStep);
    if (!canJumpTo(i)) return;
    w.maxStep = Math.max(w.maxStep || 0, w.step);
    w.step = i;
    ui.message = "";
    render();
    window.scrollTo({ top: 0 });
  }));
  root.querySelectorAll("[data-wiz]").forEach((b) => b.addEventListener("click", () => {
    const what = b.dataset.wiz;
    ui.message = "";
    if ((what === "next" && !stepError()) || what === "back") sound.nextClick();
    if (what === "next" && !stepError()) {
      if (stepId() === "story" && w.storyPage < storyCount(w, roomSetup()) - 1) w.storyPage += 1;
      else { w.step += 1; w.maxStep = Math.max(w.maxStep || 0, w.step); }
      render(); window.scrollTo({ top: 0 });
    } else if (what === "back") {
      if (stepId() === "story" && w.storyPage > 0) w.storyPage -= 1;
      else if (stepId() === "story" && roomSetup()?.backstory === "optional" && w.mode) w.mode = null;
      // Back from the first screen after skipping: the "Answer / Skip" choice again.
      else if (skippedStory() && w.step === 0) { w.mode = null; w.step = STORY_STEP; w.maxStep = STORY_STEP; }
      else w.step -= 1;
      render(); window.scrollTo({ top: 0 });
    } else if (what === "create" && !stepError()) {
      ui.sending = true;
      render();
      // The home screen points a red arrow at "Something new!" (fight/cards.js).
      try { sessionStorage.setItem("vector.newChar", "1"); } catch { /* storage blocked */ }
      if (storyMode()) {
        storyProfile(w);
        try { sessionStorage.setItem("vector.startCards", "1"); sessionStorage.setItem("vector.tutorial", "1"); } catch { /* storage blocked */ }
        ui.guest.create({ race: w.race, className: w.className, ...cyberChoice(w), sprite: w.sprite, color: w.color, profile: w.profile, answers: { ...w.answers, lostAge: w.lostNever ? null : w.answers.lostAge } });
      } else ui.guest.create({ name: w.name.trim(), race: w.race, className: w.className, ...cyberChoice(w), skills: [...w.skills], sprite: w.sprite, color: w.color, profile: w.profile || randomProfile(w.race), birthday: cleanBirthday(w.birthday) });
    } else if (what === "load") {
      pickCharacterFile().then((result) => {
        if (!result) return;
        if (!result.ok) { ui.message = result.error; render(); return; }
        ui.guest.requestLoad(result.character);
        render();
      });
    }
  }));

  // Optional backstory: answer the questions or skip them (the classic steps).
  root.querySelectorAll("[data-wiz-mode]").forEach((b) => b.addEventListener("click", () => {
    w.mode = b.dataset.wizMode;
    if (w.mode === "classic") { w.step = 0; w.maxStep = 0; }
    render(); window.scrollTo({ top: 0 });
  }));
  // The backstory pages.
  if (stepId() === "story" && root.querySelector(".bs-page")) {
    bindStory(root, w, {
      onChange: (redraw) => {
        w.skills = answerSkills(w.answers).filter(Boolean);
        try { sessionStorage.setItem("vector.wizard", JSON.stringify(w)); } catch { /* storage blocked */ }
        if (redraw) { const y = window.scrollY; render(); window.scrollTo({ top: y }); return; }
        const bad = Boolean(stepError());
        root.querySelectorAll('[data-wiz="next"]').forEach((b) => { b.disabled = bad; });
      },
      // No Attribute cards mid-story (Jason: "jolting"): they show on the home
      // screen once the character is made (fight/cards.js queueStartingCards).
    });
  }

  // Network ID step.
  const refreshId = () => {
    sessionStorage.setItem("vector.wizard", JSON.stringify(w));
    const box = $("npPreview");
    if (box) box.innerHTML = networkProfileHTML(buildCharacter({ ...choicesOf(w), name: choicesOf(w).name || "Unnamed", id: "preview" }));
  };
  root.querySelectorAll("[data-id-field]").forEach((input) => input.addEventListener("input", () => {
    w.profile[input.dataset.idField] = input.value;
    refreshId();
  }));
  root.querySelectorAll("[data-id-roll]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.idRoll;
    if (key === "all") w.profile = { ...randomProfile(w.race), silhouette: w.profile.silhouette };
    else if (key === "thumb") w.profile.thumbSeed = Math.floor(Math.random() * 1e9);
    else w.profile[key] = randomIdValue(key, w.race);
    const y = window.scrollY; render(); window.scrollTo({ top: y });
  }));
  root.querySelectorAll("[data-sil]").forEach((b) => b.addEventListener("click", () => {
    w.profile.silhouette = b.dataset.sil;
    const y = window.scrollY; render(); window.scrollTo({ top: y });
  }));
}

// Choosing anything on a terminal screen: a soft double tick
root.addEventListener("click", (e) => { if (document.body.classList.contains("term") && e.target.closest("button, a")) chooseTick(); }, true);

// The intro (Jason, 2026-12-01): TAP TO CONNECT, "Loading Network..." for 6 seconds, a flash, then the menu.
// Once per browser session; links straight into a room skip it.
function startIntro(done) {
  if (sessionStorage.getItem("vector.introSeen")) return done();
  document.body.classList.add("term");
  startBackground();
  const box = document.createElement("div"); box.className = "term-intro";
  box.innerHTML = `<button class="term-tap" type="button">TAP TO CONNECT<span class="term-cursor"></span></button>`;
  document.body.append(box);
  // The whole screen is the button (Jason, 2026-12-04), not just the words
  box.addEventListener("click", async () => {
    sound.unlock();
    const t0 = performance.now();
    await Promise.race([document.fonts?.load('1em "Press Start 2P"').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
    startAmbience();
    box.innerHTML = `<div class="term-loading"><span>Loading Network...</span><span class="term-cursor"></span></div>`;
    // typeScreen hides the letters the moment it's called, so the line never shows fully written first (Jason, 2026-12-04)
    const typing = typeScreen(box);
    await new Promise((r) => setTimeout(r, 500));
    await typing;
    await new Promise((r) => setTimeout(r, Math.max(0, 6000 - (performance.now() - t0) - 700)));
    const flash = document.createElement("div"); flash.className = "term-flash go"; document.body.append(flash);
    swell();
    await new Promise((r) => setTimeout(r, 800)); // the white peak
    box.remove();
    setTimeout(() => flash.remove(), 700);
    sessionStorage.setItem("vector.introSeen", "1");
    done();
  }, { once: true });
}

// This tab answers "I'm the GM" while it runs a room (not inside a fight's GM Menu).
answerAsGm(() => (ui.host && !ui.embedded && ui.host.status === "live" ? ui.host.code : null));

// ------------------------------------------------------------- start -----
const params = new URLSearchParams(location.search);
const joinParam = (params.get("join") || "").toUpperCase();
// The GM Menu inside a running fight (duel.html shows this page on top).
const EMBEDDED = params.has("embedded") && window.parent !== window;
if (EMBEDDED) startEmbedded();
// ?reopen=CODE: the GM's own browser opens a room it still has saved.
else if (params.get("reopen")) {
  const code = params.get("reopen").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
  history.replaceState(null, "", "./");
  if (LobbyHost.hasSaved(code)) { LobbyHost.forget(); hostGame({ reopenCode: code }); }
  else go("title", `Room ${code} isn't saved in this browser. Open this link in the browser that hosted it.`);
}
else if (params.get("newbie")) startNewbiePlayer(params.get("newbie"), params.get("code"));
else if (joinParam) {
  // Rejoin straight away only if this tab joined before (a reload); a new
  // tab shows the join form, prefilled, so it can be a different person.
  const name = tabPlayerName();
  if (name) join(joinParam, name);
  else go("join");
} else if (params.get("left") && savedJoin()) { // a dead character left behind (fight/graveyard.js): the menu, with Rejoin Room on it
  history.replaceState(null, "", "./");
  ui.leftDead = true;
  go("title");
} else if (LobbyHost.saved()) hostGame();          // GM refreshed the page
else if (savedJoin()) {
  const s = savedJoin();
  // A reload of this tab rejoins; a new tab only rejoins if no other open tab
  // is already playing that player (otherwise it's someone new: the menu).
  if (sessionStorage.getItem("vector.join")) join(s.code, s.name);
  else lastPlayerInUse().then((busy) => (busy ? go("title") : join(s.code, s.name)));
}
else startIntro(() => go("title"));
startAttributeTinting();
bindTerms(); // tap-to-read terms (Karma, Ghost Eyes) in character creation
// Explore Features is hidden until unlocked on the title screen (ui/secretexplore.js, Jason 2026-12-20).
watchSecretExplore({ isTitle: () => ui.screen === "title" && !ui.embedded, onChange: (open) => { if (open) swell(); else tink(); render(); } });

// ---------------------------------------------------------------- Cyborg Ninja: the Cybernetics step ---
// Jason (2026-12-06): pick 3, any but Ghost Eyes, and "the player cannot see the price in Yomi".
const cyberName = (id) => (id === "cyber-arm-2" ? "Second Cybernetic Arm" : CYBERNETICS[id].name);
const cyberText = (id) => String(bmItem(id)?.text || "").replace(/\s*Permanent\.\s*$/, "").replace(/\s*Not compatible with [^.]*\./g, "").replace(/^A second arm to go with yours/, "A second arm to go with the first");
function cyberBlockedPick(w, id) {
  const picks = w.cybernetics || [];
  if (picks.includes(id)) return false;
  if (picks.length >= NINJA_PICKS) return true;
  return id === "cyber-arm-2" && !picks.includes("cyber-arm");
}
function toggleCyber(w, id) {
  const picks = w.cybernetics || [];
  if (picks.includes(id)) w.cybernetics = picks.filter((p) => p !== id && !(id === "cyber-arm" && p === "cyber-arm-2"));
  else if (!cyberBlockedPick(w, id)) w.cybernetics = [...picks, id];
}
const cyberChoice = (w) => (w.className === NINJA_CLASS ? { cybernetics: [...(w.cybernetics || [])] } : {});
function cyberStepHTML(w) {
  const picks = w.cybernetics || [];
  const left = NINJA_PICKS - picks.length;
  const count = `<span class="skill-count" aria-live="polite">${picks.length}/${NINJA_PICKS}</span>${left ? "" : `<button class="menu-btn primary skill-next" data-wiz="next" type="button">Next</button>`}`;
  return `<div class="skill-head"><h1>Choose ${NINJA_PICKS} Cybernetics</h1>${count}</div>
    <p class="fine">Part machine. These are built into you, and they're yours for good.</p>
    <div class="choice-grid cy-grid">${NINJA_CHOICES.map((id) => `<button type="button" class="choice ${picks.includes(id) ? "on" : ""}" data-cy="${id}" ${cyberBlockedPick(w, id) ? "disabled" : ""}>${escapeHtml(cyberName(id))}<small class="choice-sub">${escapeHtml(cyberText(id))}</small></button>`).join("")}</div>`;
}
// The Newbie Room's quick character: always a Ghostwalker (Jason, 2026-12-15: "make a newbie character a ghostwalker",
// to test the Ghost Eyes hallucinations; it was a random Class). A Cyborg Ninja would get 3 random Cybernetics.
function newbieClass() {
  const className = "Ghostwalker";
  return className === NINJA_CLASS ? { className, cybernetics: randomNinjaPicks() } : { className };
}

mountTurnPhone();
