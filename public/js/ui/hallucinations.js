// Ghost Eyes hallucinations in the real player app (Jason, 2026-12-06; inspired by Eternal Darkness).
// Ported from the approved standalone preview (ghosteyes-preview.html, js/preview/ghosteyes.js).
// - Only on the Ghost-Eyed player's own device (duel.html?room=CODE). Nothing real changes, except the
//   time a blue screen costs in a fight. Dead buttons, reversed text and anything that covers the
//   whole screen or opens the sheet / a shop play only out of combat.
// - Timing rules (wait by Null, present-only, never stack): engine/hallucinations.js.
// - True ones show real hidden information and look exactly like the others. What only the GM's
//   computer knows arrives on this player's character view as `ghost` (LobbyHost.ghostView).
// - After each one the GM's Inbox gets a quiet line (LobbyGuest.hallucinated).
// - Explore Features (no room) has a small "play one" control in Settings; real rooms never do.
// Everything works on the real screens from the outside (DOM patches that re-apply when a screen
// redraws), so the shared files only needed small hooks.
import { $, app, combat, guest, lobbyClient, roller, map, board, openSheet, closePanels, ring, ENCOUNTER, viewUnitId } from "../main.js";
import { renderSheet } from "../fight/sheet.js";
import { openShop } from "../fight/equipment.js";
import { showDroneDelivery, cartMartOpen, closeCartMart } from "./cartmart.js";
import { sound } from "./sound.js";
import { tink, thunk } from "./terminal.js";
import { skullAttack } from "./skullattack.js";
import { showFakeApp, fakeAppShowing } from "./afkapp.js";
import { showCrackedScreen, crackShowing } from "./crackscreen.js";
import { showIncomingCall, callShowing } from "./phonecall.js";
import { HELLO_FROM, LOGO_CALL_SECONDS, makeLogoCaller } from "./logocall.js";
import { showPhoneAlert, alertShowing } from "./phonealert.js";
import { showJumpscare, jumpscareShowing } from "./jumpscare.js";
import { showEmergencyAlert, emergencyShowing } from "./emergencyalert.js";
import { showFakeDeath, fakeDeathShowing } from "./fakedeath.js";
import { showLowBattery, lowBatteryShowing } from "./lowbattery.js";
import { netCardShowing } from "./netachievement.js";
import { giftShowing } from "./giftcards.js";
import { deceasedPatch, ripDate } from "./deceased.js";
import { playBrokenJingle, JINGLE } from "./brokenjingle.js";
import { addKillTask } from "./killtask.js";
import { renamer, RENAMED_MS } from "./renamed.js";
import { predictable } from "./predictable.js";
import { videoApp } from "./videoapp.js";
import { bloodFlow } from "./bloodflow.js";
import { acidTrip } from "./acidtrip.js";
import { jellyScreen, canJelly, jellyShowing } from "./jelly.js";
import { questionMark, misfortune } from "./misfortune.js";
import { applyWheelPrize } from "../engine/misfortune.js";
import { clawMachine } from "./clawmachine.js";
import { ballColor, ballSkin, bigSkin, kindOf as ballKind } from "./vending.js";
import { cosmos, COSMOS_CARD } from "./cosmos.js";
import { rollUp, findPieces } from "./rollup.js";
import { blackCat, findThings } from "./blackcat.js";
import { playScanner } from "./scanner.js";
import { hurryUp } from "./hurryup.js";
import { burstCard } from "./cosmos-card.js";
import { showInsightCard } from "./playerui.js";
import { queueCard, runCardQueue } from "../fight/cards.js";
import { insightTier } from "../engine/insight.js";
import { applyClawPrize } from "../engine/clawprize.js";
import { escapeTheNetwork } from "./escape.js";
import { applyEscapePrize, watchSession } from "../engine/escape.js";
import { cryingPicture, hallway } from "./maze096.js";
import { applyMazePrize } from "../engine/maze096.js";
import { characterMilestones } from "../engine/cybernetics.js";
import { lottery, abilityInfo } from "../engine/abilities.js";
import { abilityColor } from "./attrcolors.js";
import { abilityIconURL } from "./abilityicons.js";
import { tintPicture } from "./itemart.js";
import { armExtraDie } from "../engine/extradie.js";
import { crawlCentipede } from "./centipede.js";
import { buzzAround } from "./housefly.js";
import { antsMarch } from "./ants.js";
import { webSpider } from "./webspider.js";
import { webFly } from "./webfly.js";
import { helloTalk } from "./hello.js";
import { hexbert } from "./hexbert.js";
import { mimicPuck, mimicOn } from "./mimic.js";
import { onBoardShown, openBoard } from "./whiteboard.js";
import { impostor, faceDots } from "./impostor.js";
import { overlap, MENUS } from "./overlap.js";
import { applyHello, endFor as helloEnd } from "../engine/hello.js";
import { holdChart, chartLies } from "./statsview.js";
import { hasStatsView } from "../engine/statsview.js";
import { hideSpiderHead, spiderHeadSpot } from "./spiderhead.js";
import { magnifyAt, closeMagnifier } from "./magnifier.js";
import { nextHint, activeHint, showHint } from "./ghosttest.js"; // Test all Hallucinations
import { skullFlyBy } from "./skullflyby.js";
import { settingsGlitch, showBug, selfMessageText, fakeItemHTML, wireFakeItem, countdown, mirrorScreen, gameAd, cardPermission, notificationPing, helloVoice, impLaugh, loadImpLaugh } from "./hallucinations-extra.js";
import { deathSceneShowing } from "./deathscene.js";
import { fakeDelete, fakeDeleteOn } from "./fakedelete.js";
import { burgerPuck, burgerOn } from "./burger.js";
import { helper, helperOn } from "./helper.js";
import { droneVisit } from "./droneraid.js";
import { hold, slotTaken, setProbe, onMakeWay, makeWay, GONE } from "./ghostslot.js"; // one at a time
import { tokenBox } from "./tokenbox.js";
import { gameDate as gameDateOf, formatGameDate, DEFAULT_START_DATE } from "../engine/playclock.js";
import { attributeRating } from "../engine/rules.js";
import { CONFIG } from "../engine/config.js";
import { NETWORK_STATS, ELIMINATION, silhouetteFor } from "../engine/network.js";
import { hexCenter } from "../engine/hexgrid.js";
import { BM_DEALERS, bmDealer } from "../engine/blackmarket.js";
import { ECLIPSE, eclipsed } from "../engine/eclipse.js";
import { FATE_TEXT, COSMOS_INSIGHTS, hallucinates, hasGhostEyes, isPresent, newGhostClock, tickGhostQueue, ghostPenalty, pickLeastSeen, seenFromClocks, PresentTimers, ghostIntel, markIgnored, markDone, watchMilestone, tooEarly, kindOf, kindPlays, AFK_MS } from "../engine/hallucinations.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const GLYPHS = "▓▒░█▚▞▙▟#%&@$¤§∆∑ΞЖЯ";
const garble = (n) => Array.from({ length: n }, () => pick([...GLYPHS])).join("");
const cssStr = (t) => `"${String(t).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ")}"`;

// ------------------------------------------------------------ who and where ---
const ROOM = new URLSearchParams(location.search).has("room");
const explore = () => !ROOM && !ENCOUNTER;
let previewCharacter = null; // playHallucination({ character }) outside a room
let previewStory = null; // playHallucination({ chapter }) outside a room: a sample next chapter (#40)
function me() {
  if (ROOM) return lobbyClient?.character || null;
  if (previewCharacter) return previewCharacter;
  if (explore()) return combat.unit(viewUnitId())?.character || null;
  return null; // the GM's fight screen: never
}
// The Newbie Room's test character (engine/testcharacter.js): this phone plays every hallucination, one after another.
const testing = () => Boolean(ROOM && lobbyClient?.newbie && me()?.ghostTest);
const mySeat = () => (ROOM ? guest?.seat || null : viewUnitId());
// The fighter it plays on: the player's own, or in an Explore preview from the GM view, the one previewed.
const myUnitId = () => mySeat() || (previewCharacter && combat.state.units.find((u) => u.character === previewCharacter || (previewCharacter.id && u.character?.id === previewCharacter.id))?.id) || null;
const inFight = () => combat.state.status === "running";
// Jason, 2026-12-21: dice come first. Something the player has to answer or watch: a GM's check (its window opens about a
// second after it arrives), an open dice window, dice being rolled, a story video, the end credits, a death save.
const playerNeeded = () => Boolean(document.querySelector(".vector-modal, .lore-layer, .ec")) || !($("diceRollShell")?.hidden ?? true) || Date.now() - (app.gmCallAt || 0) < 3000 || deathSceneShowing() || document.body.classList.contains("gy") || Boolean(document.querySelector(".tb-layer"));
// The out-of-fight ones that cover the screen leave for those, and for a fight that starts.
const mustGo = () => inFight() || playerNeeded();
// One that covers the screen and runs on its own time: run(signal) is told to stop when the player needs the screen.
function leavable(run, { fight = false } = {}) {
  const c = new AbortController(), off = onMakeWay(() => c.abort(), { fight });
  return Promise.resolve(run(c.signal)).catch((e) => { if (e !== GONE) throw e; }).finally(off);
}
// The same for a plain overlay: it's simply taken away.
const clearable = (ov, more = () => {}) => onMakeWay(() => { ov.remove(); more(); }, { fight: true, alive: () => ov.isConnected });
const joinName = () => lobbyClient?.name || me()?.name || "you";
// The other player characters on this device (whole characters, for #15).
function partyCharacters() {
  const c = me();
  if (ROOM) return Object.values(lobbyClient?.characters || {}).filter((x) => x && x.id !== c?.id && x.attributes);
  return combat.state.units.filter((u) => u.character.team === "pc" && u.id !== mySeat()).map((u) => u.character);
}
function partyNames() {
  const c = me();
  if (ROOM) return Object.values(lobbyClient?.characters || {}).filter((x) => x.id !== c?.id).map((x) => x.name);
  return combat.state.units.filter((u) => u.character.team === "pc" && u.id !== mySeat()).map((u) => u.character.name);
}
// The real hidden information on this device: the GM's computer sends it with the character view
// (kept, so a fight-page update without it doesn't lose it). Explore Features works it out here.
let intelCache = null;
function intel() {
  const c = me();
  if (!c) return null;
  if (!ROOM) return ghostIntel({ ...c, cybernetics: { ...(c.cybernetics || {}), "ghost-eye": 1 } }, { honesty: (n) => bmDealer(n)?.honesty || "", story: previewStory });
  if (c.ghost) intelCache = { id: c.id, ...c.ghost };
  const known = intelCache?.id === c.id ? intelCache : null;
  if (!testing()) return known;
  // The test character: samples of whatever this room doesn't have.
  const some = (o, sample) => (Object.keys(o || {}).length ? o : sample);
  return { ...known, ratings: some(known?.ratings, { [NETWORK_STATS[0].key]: 7 }), dealers: some(known?.dealers, { [BM_DEALERS[0].name]: BM_DEALERS[0].honesty }), chapter: known?.chapter || "The Long Night" };
}
function enemies() {
  const mine = combat.unit(mySeat());
  if (!mine) return [];
  return combat.state.units.filter((u) => u.pos && !u.defeated && combat.isEnemy(mine, u) && !map.hides?.(u));
}
const tokenEl = (id) => document.querySelector(`#map .token[data-unit="${CSS.escape(String(id))}"]`);
// #67 and #79: hidden until it's found, one at a time (headUp). It's active only from then on: others can play meanwhile.
let headUp = false;
const canLens = () => navigator.maxTouchPoints > 1 || testing(); // (the test character has a lens on the mouse: testLens)
function lensHead(id, escape, after = () => {}) {
  headUp = true;
  hold(hideSpiderHead({ escape }).then((seen) => { headUp = false; if (seen) { found(id); after(); } }), { paused: () => Boolean(spiderHeadSpot()) });
}
function rememberLensHead() {
  if (ROOM) { lobbyClient?.lensHeadSeen(); return; }
  const c = me(); if (c) c.lensHeadSeen = true;
}
// #78: the player's token if they can see it (not behind an open tab), and the picture sheet it shows (a Mech's while piloting).
let dronesHere = false;
function myTokenInView() {
  const el = myUnitId() ? tokenEl(myUnitId()) : null;
  if (!el || el.getAttribute("visibility") === "hidden") return null;
  const b = tokenBox(el);
  return document.elementFromPoint(b.x, b.y)?.closest("#map") ? el : null;
}
const mySheet = () => (myUnitId() && tokenEl(myUnitId())?.querySelector("image")?.getAttribute("href")) || `assets/sprites/${me()?.sprite}-256x64.png`;

// ------------------------------------------------------------ presence ---
let lastInput = Date.now(), wokeAt = 0;
// Jason, 2026-12-15: "The hallucinations should activate regardless of whether or not the player is actively touching
// the screen": present = the page is showing (a hidden page would only waste them). lastInput still picks the away ones (#48).
const present = () => isPresent({ hidden: document.hidden, lastInput: Date.now(), now: Date.now() });
// Something already on screen keeps counting down while the page is showing, touched or not (Jason,
// 2026-12-06: the black and white "seemed to remain indefinitely" while they just watched)*.
const showing = () => !document.hidden;
const timers = new PresentTimers(); // timed ones count down only while the player is here
const brief = (ms) => (testing() && ms > 20000 ? 8000 : ms); // (the test character: an hour's hallucination takes 8 seconds)
const later = (fn, ms) => timers.add(fn, brief(ms));
const freeTimers = new PresentTimers(); // black and white's (#9): the only one that may overlap others

// "No flashing" (Settings): flashes become fades. Saved on this device like the other settings.
const NO_FLASH_KEY = "vector.noFlash";
const noFlashOn = () => { try { return localStorage.getItem(NO_FLASH_KEY) === "1"; } catch { return false; } };

// ------------------------------------------------------------ sound ---
// Through the app's Effects bus (or Music for the fight whisper), so the player's volumes apply.
function bus(kind = "fx") { sound.unlock?.(); return sound.ctx && sound[kind] ? sound[kind] : null; }
function tone(freq, at, len, type = "square", vol = 0.12) {
  const out = bus(); if (!out) return;
  const a = sound.ctx, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, a.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + len);
  o.connect(g).connect(out); o.start(a.currentTime + at); o.stop(a.currentTime + at + len + 0.05);
}
// Whispers: breathy band-passed noise that swells like syllables. Returns stop().
function whisper(seconds = 30, kind = "fx") {
  const out = bus(kind); if (!out) return () => {};
  const a = sound.ctx, buf = a.createBuffer(1, Math.floor(a.sampleRate * seconds), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 2.5; g.gain.value = 0;
  const now = a.currentTime;
  for (let t = 0; t < seconds; t += 0.18 + Math.random() * 0.25) {
    g.gain.setValueAtTime(0, now + t);
    g.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.12, now + t + 0.05);
    g.gain.linearRampToValueAtTime(0, now + t + 0.16 + Math.random() * 0.1);
    bp.frequency.setValueAtTime(1500 + Math.random() * 2500, now + t);
  }
  src.connect(bp).connect(g).connect(out); src.start();
  return () => { try { g.gain.cancelScheduledValues(a.currentTime); g.gain.setValueAtTime(0, a.currentTime); src.stop(); } catch { /* already stopped */ } };
}
// #14: the title screen's own sounds (ui/terminal.js): the VECTOR logo's cells locking in, then the typing tinks.
function blips(seconds = 3) {
  sound.unlock?.();
  for (let ms = 0; ms < seconds * 1000; ms += 22 + Math.random() * 40) setTimeout(ms < 900 && Math.random() < 0.6 ? thunk : tink, ms);
}
function gameOverSound() { [[220, 0], [196, 0.35], [174, 0.7], [110, 1.05]].forEach(([f, t]) => { tone(f, t, 0.5, "sawtooth", 0.5); tone(f * 1.5, t, 0.5, "square", 0.3); }); }
const thud = () => tone(70, 0, 0.4, "sine", 0.5);

// ------------------------------------------------------------ screen helpers ---
function overlay(cls, html = "") { const d = document.createElement("div"); d.className = `ge-ov ${cls}`; d.innerHTML = html; document.body.append(d); return d; }
function flash(soft = false) { const f = overlay(`flash ${soft || noFlashOn() ? "soft" : ""}`); later(() => f.remove(), 1500); }
function popAt(el, text, cls = "") {
  if (!el) return;
  const r = tokenBox(el);
  const d = document.createElement("div");
  d.className = `ge-pop ${cls}`; d.textContent = text;
  d.style.left = `${r.left + r.width / 2}px`; d.style.top = `${r.top - 10}px`;
  document.body.append(d); untilTap(() => d.remove());
}
function mask(el, text, center = false) {
  if (!el) return;
  el.classList.add("ge-masked"); el.classList.toggle("ge-center", center);
  el.style.setProperty("--ge-text", cssStr(text));
}
function unmask(el) { if (!el) return; el.classList.remove("ge-masked", "ge-center"); el.style.removeProperty("--ge-text"); }

// Patches that must survive a screen redrawing itself: re-applied after every change to the page.
// Each one is idempotent (it checks before it changes anything).
const ensures = new Map();
const dormant = new Set(); // patches armed but showing nothing yet: they don't take the slot
let observer = null, queued = false;
function runEnsures() {
  queued = false;
  if (!ensures.size) { observer?.disconnect(); return; }
  observer?.disconnect();
  for (const fn of [...ensures.values()]) { try { fn(); } catch (e) { console.warn("hallucination", e); } }
  observer ||= new MutationObserver(() => { if (!queued) { queued = true; queueMicrotask(runEnsures); } });
  observer.observe(document.body, { childList: true, subtree: true });
}
function ensure(key, fn) { ensures.set(key, fn); runEnsures(); }
function unensure(key) { ensures.delete(key); dormant.delete(key); }

// The sheet: open it on a tab (out of fights only), and put it back as it really is.
const sheetOpen = (tab) => $("cabinet").classList.contains("open") && (app.sheetTab || "attributes") === tab;
function showTab(tab) { if (!sheetOpen(tab)) openSheet(tab); }
function restoreSheet() { if ($("cabinet").classList.contains("open")) renderSheet(); }
const sheetBody = () => $("sheetBody");

// ------------------------------------------------------------ taps ---
// Hallucinations listen for "the next tap". consume: that tap does nothing else.
let hooks = [];
let scrollHooks = [];
const onNextTap = (fn, consume = false, free = false) => hooks.push({ fn, consume, free });
const onScroll = (fn) => scrollHooks.push(fn);
// Jason (2026-12-07): "make things like the inbox showing 99 so that they remain on screen until something is
// clicked. i don't want afk players to miss any hallucinations." So nothing ends on a timer while nobody has
// touched the screen: what shows stays until a tap, and a long one's countdown starts at the first tap.
const untilTap = (fn) => onNextTap(() => setTimeout(fn, 0));
const tapped = () => new Promise((r) => onNextTap(r));
// A sound that keeps coming back until the player taps (#5, #14, #28).
function untilTapSound(play, every) {
  let on = true, stop = () => {};
  onNextTap(() => { on = false; stop(); });
  const go = () => { if (!on) return; stop = play() || (() => {}); setTimeout(go, every); };
  go();
}
let deadTaps = null; // #4: buttons stop working
function installInput() {
  // #55: 12-30 s after Settings is opened. #60: as the Inbox opens.
  window.addEventListener("click", (ev) => {
    // (while another one is active they wait for the next time)
    if (armed.settings && ev.target.closest?.("#settingsBtn") && !slotTaken()) {
      armed.settings = false;
      hold(new Promise((r) => setTimeout(r, testing() ? 2000 : 12000 + Math.random() * 18000)).then(() => { if (playerNeeded()) armed.settings = true; else return settingsGlitch(); }).catch((e) => console.warn("hallucination 55", e)));
    }
    // #94: the next tap on the Turn Puck wakes it up. That tap is its own: it doesn't open a slice.
    if (armed.mimic && ev.target.closest?.("#ring") && mimicCan()) {
      armed.mimic = false; ev.stopPropagation(); ev.preventDefault();
      hold(playMimic({ x: ev.clientX, y: ev.clientY }).catch((e) => console.warn("hallucination 94", e)));
      return;
    }
    // #96: the next menu that changes the screen.
    if (armed.overlap && ev.target.closest?.(MENUS) && !ev.target.closest("#inboxMessages") && overlapCan()) {
      armed.overlap = false;
      hold(playOverlap(ev).catch((e) => console.warn("hallucination 96", e)));
    }
    if (armed.mirror && ev.target.closest?.("#inboxBtn") && !slotTaken()) { armed.mirror = false; hold(mirrorScreen(8000)); }
  }, true);
  window.addEventListener("click", (ev) => {
    if (deadTaps) { ev.stopPropagation(); ev.preventDefault(); deadTaps(); return; }
    if (!hooks.length) return;
    const list = hooks; hooks = [];
    let consume = false;
    for (const h of list) { try { h.fn(ev); } catch (e) { console.warn("hallucination", e); } consume ||= h.consume; }
    if (consume) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  const scrolled = () => { if (!scrollHooks.length) return; const list = scrollHooks; scrollHooks = []; list.forEach((f) => f()); };
  window.addEventListener("scroll", scrolled, { capture: true, passive: true });
  window.addEventListener("wheel", scrolled, { capture: true, passive: true });
  window.addEventListener("touchmove", scrolled, { capture: true, passive: true });
  // Present: touched, typed or scrolled in the last 2 minutes (and the page is showing).
  // (Not "scroll": the app scrolls by itself.) wokeAt: the touch that ended a while without one.
  for (const e of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(e, () => { const now = Date.now(); if (now - lastInput >= AFK_MS) wokeAt = now; lastInput = now; }, { capture: true, passive: true });
}

// ------------------------------------------------------------ the fight ---
const armed = { bsod: false, pathetic: false, huge: null, crits: false, sawRoll: false, settings: false, mirror: false, battery: false, sawFight: false, jelly: false, del: false, sawSettings: false, burger: false, mimic: false, board: false, overlap: false, ones: false, onesReady: false, onesRolling: false, patheticOk: false };
// The ones above that wait for their own moment, by number. They're kept in clock.armed, so a reload (every fight's end
// is one) puts them back in line instead of losing them; the GM already heard about those (clock.told).
const ARMED = { 22: "crits", 23: "ones", 24: "bsod", 25: "pathetic", 26: "huge", 31: "del", 37: "burger", 55: "settings", 60: "mirror", 72: "battery", 73: "jelly", 94: "mimic", 95: "board", 96: "overlap" };
// #37: the character tabs are open and have finished sliding over the Turn Puck: it becomes a cheeseburger behind them.
let sheetOpenAt = 0; // (a timer, not the slide's own "finished": that can stall while the page isn't redrawing)
function checkBurger() {
  if (!$("cabinet")?.classList.contains("open")) { sheetOpenAt = 0; return; }
  sheetOpenAt ||= Date.now();
  if (!armed.burger || burgerOn() || inFight() || !showing() || deathSceneShowing() || slotTaken()) return;
  if (Date.now() - sheetOpenAt < 600) return;
  armed.burger = false;
  const back = app.showMap?.(); // (the Stats view has no puck)
  hold(burgerPuck($("ring")?.closest(".ring-wrap"), { drop: () => inFight() || onStats() }).catch((e) => console.warn("hallucination 37", e)).finally(() => back?.()));
}
// #31: Settings opened, then closed with nothing else up: the fake "delete your character". In a fight it keeps waiting.
function checkFakeDelete() {
  if (!armed.del || fakeDeleteOn()) return;
  if ($("settingsPanel")?.classList.contains("open")) { armed.sawSettings = true; return; }
  if (!armed.sawSettings) return;
  if (mustGo() || slotTaken()) { armed.sawSettings = false; return; } // the next time, then
  if (!showing() || $("scrim")?.classList.contains("on") || document.querySelector(".modal-layer") || app.cardOpen || deathSceneShowing()) return;
  armed.del = false; armed.sawSettings = false;
  hold(fakeDelete({ drop: mustGo, calm: noFlashOn() }).catch((e) => console.warn("hallucination 31", e)));
}
// #73: laid over the screen whenever nothing else is on it; a fight that starts first only puts it off.
function armJelly() {
  if (!armed.jelly || mustGo() || jellyShowing()) return;
  armed.jelly = false;
  hold(jellyScreen({ drop: mustGo }).then((how) => { if (how === "untouched") armed.jelly = true; }));
}
// #75: the question mark, then the show. Dropped by a fight before the wheel stopped: the question mark again after it.
// (While a fight runs it stands still and gives up the slot; after it, it waits until nothing else is active.)
let wheelUp = false, wheelHold = null;
// Jason, 2026-12-21: a question mark that fades away untapped goes back in line, until it's tapped or ignored 3 times.
function markOver(own, id, tapped) {
  if (!own || own !== clock) return; // Explore Features has no line
  if (tapped) markDone(own, id);
  else if (markIgnored(own, id)) { lastPlayAt = Date.now(); runPlayed = Math.max(runPlayed, RUN_GAPS_MS.length + 1); } // the long gap first, not back at once
  saveClock();
}
async function offerWheel() {
  const own = clock;
  let tapped = false;
  wheelUp = true;
  while (await questionMark({ hide: () => mustGo() || slotTaken(wheelHold) })) {
    tapped = true;
    const out = bus();
    const prize = await misfortune({ audio: out ? { ctx: sound.ctx, out } : null, calm: noFlashOn(), drop: mustGo, onPrize: (p) => { if (ROOM) lobbyClient.wheelPrize(p); else applyWheelPrize(me(), p); app.sig = ""; } });
    if (prize) break;
  }
  wheelUp = false;
  markOver(own, "misfortune", tapped);
}
// #80: the same question mark, then the claw machine, full of the balls in this character's Ability pool right now.
let clawUp = false, clawHold = null;
async function offerClaw() {
  const own = clock;
  let tapped = false;
  clawUp = true;
  while (await questionMark({ hide: () => mustGo() || slotTaken(clawHold) })) {
    tapped = true;
    const pool = lottery(me()).map((e) => { const i = abilityInfo(e.id); return { ...e, name: i.name, tag: i.tag, text: i.text, color: abilityColor(i), icon: abilityIconURL(i.kind) || "assets/icons/_default.png" }; });
    if (!pool.length) break;
    const out = bus();
    const got = await clawMachine({ pool, looks: { skin: ballSkin, big: bigSkin, kind: ballKind, color: ballColor }, tint: tintPicture, audio: out ? { ctx: sound.ctx, out } : null, calm: noFlashOn(), drop: mustGo, onPrize: (id) => { if (ROOM) lobbyClient.clawPrize(id); else applyClawPrize(me(), id); app.sig = ""; } });
    if (got) break; // dropped by a fight before a ball was won or the tries ran out: the question mark again after it
  }
  clawUp = false;
  markOver(own, "claw-machine", tapped);
}
// #81: it waits in the queue for a Milestone that brings no Insight card (clock.cosmos, watched every tick), then takes its
// place among the unlock cards once the reward is chosen: a fake Insight card, and 3 minutes of too much information. A fight
// ends it; one that starts before the card shows puts it off until after the fight.
let cosmosAt = 0; // when it could first play: a moment later, in case another reward card is on its way
function cosmosReady() {
  if (!ROOM) return Boolean(me()); // Explore Features: at once
  const ok = Boolean(clock?.cosmos?.due) && !app.milestoneQueued && app.milestonePicked == null;
  if (!ok) { cosmosAt = 0; return false; }
  cosmosAt ||= Date.now();
  return Date.now() - cosmosAt > 1500;
}
function playCosmos() {
  const own = clock, sound3 = () => { const out = bus(); return out ? { ctx: sound.ctx, out } : null; };
  return new Promise((over) => {
    queueCard(async (done) => {
      if (inFight()) { if (own) { own.queue.push("cosmos"); saveClock(); } done(); return over(); }
      if (own) { delete own.cosmos; saveClock(); }
      loadImpLaugh();
      try {
        const { layer } = showInsightCard(me(), COSMOS_CARD), fight = setInterval(() => { if (inFight()) layer.remove(); }, 200);
        await burstCard(layer, { calm: noFlashOn(), audio: sound3() }).finally(() => { clearInterval(fight); layer.remove(); });
      } finally { done(); }
      if (!inFight()) await cosmos({ who: me()?.name || "", calm: noFlashOn(), audio: sound3(), laugh: impLaugh, drop: inFight });
      over();
    }, { always: true });
    runCardQueue();
  });
}
// #87: it waits in the queue for the next Begin Session (clock.escape, watched every tick), then plays ahead of the line, after
// the session's Lore Video. It stays in the queue until it's won or lost: one cut short by a fight, a GM's check or a reload
// comes back and carries on with the lives, time and pockets it had. Every prize is sent the moment it's earned.
let escapeAt = 0; // when it could first play: a moment later, so a Lore Video goes first
function escapeReady() {
  if (!me()) return false;
  if (!ROOM) return true; // Explore Features: at once
  if (!clock?.escape?.due || app.loreHold || app.milestoneQueued) { escapeAt = 0; return false; }
  escapeAt ||= Date.now();
  return Date.now() - escapeAt > 3000;
}
async function playEscape() {
  const own = ROOM ? clock : null, w = own ? (own.escape ||= { session: 0, due: true }) : {}, out = bus();
  w.due = true; w.id ||= Date.now(); escapeAt = 0;
  if (own) { if (!own.queue.includes("escape")) own.queue.push("escape"); saveClock(); }
  const prize = (p) => { p = { id: w.id, ...p }; if (ROOM) lobbyClient.escapePrize(p); else applyEscapePrize(me(), p); app.sig = ""; };
  try {
    await leavable((signal) => escapeTheNetwork({ signal, from: w.lives ? w : null, calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null,
      onSecret: (secret) => prize({ secret }), onWin: (lives) => prize({ lives }),
      onSave: (at) => { if (own) own.escape = { ...own.escape, ...at }; if (own === clock) saveClock(); }, // (own.escape is a new object every tick)
      onOver: () => { if (!own) return; own.queue = own.queue.filter((id) => id !== "escape"); delete own.escape; if (own === clock) saveClock(); } }), { fight: true });
  } finally { runCardQueue(); }
}
// #88: 096 is their profile picture, crying. "very quiet in the main menu and get louder when the tabs are accessed. 2 seconds
// after 096 is visible it runs away with a scream" (Jason). It stays quiet while anything else plays, in a fight, or while the
// player is needed; the longer nobody comes, the longer it rests between bouts. Found, it calls #89 for the next session.
let weeper = null;
function armCrying() {
  if (weeper) return false;
  const own = ROOM ? clock : null, pic = document.createElement("canvas"), since = Date.now(); pic.className = "h9-pic"; pic.width = 220; pic.height = 240;
  let left = !sheetOpen("network"), shown = false, ran = false, gone = false;
  const w = weeper = cryingPicture({ calm: noFlashOn(), audio: () => { const out = bus(); return out ? { ctx: sound.ctx, out } : null; }, onBolt: () => {
    ran = true; found("crying-096");
    if (own) { own.maze = { session: lobbyClient?.clock?.session || 0, due: false }; if (!own.queue.includes("maze-096")) own.queue.push("maze-096"); if (own === clock) saveClock(); }
  } });
  pic.addEventListener("h9-gone", () => { gone = true; pic.remove(); });
  dormant.add("h88");
  ensure("h88", () => {
    const box = sheetBody()?.querySelector(".np-sil");
    if (ran) { if (inFight()) w.stop(); else if (!gone && box && sheetOpen("network") && pic.parentNode !== box) box.append(pic); return; }
    const net = sheetOpen("network"); if (!net) left = true;
    const hush = mustGo() || !showing() || !me() || app.cardOpen || Boolean(document.querySelector(`${POPUPS}, .practice-layer`)) || (!shown && slotTaken());
    const see = !hush && net && left && Boolean(box);
    if (see !== shown) { shown = see; if (see) dormant.delete("h88"); else { dormant.add("h88"); pic.remove(); } }
    if (see && pic.parentNode !== box) box.append(pic);
    const r = see ? pic.getBoundingClientRect() : null;
    w.look(r && r.width && r.bottom > r.height * 0.6 && r.top < innerHeight - r.height * 0.6 ? pic : null);
    w.level(hush ? 0 : see ? 1.1 : $("cabinet").classList.contains("open") ? 0.5 : 0.2, see ? 0 : Math.min(25, (Date.now() - since) / 10000));
  });
  w.done.then(() => { unensure("h88"); pic.remove(); weeper = null; });
}
// #90 and #91: the Stats view, with nothing over it.
const statsInView = () => showing() && document.body.classList.contains("stats-view") && !$("cabinet").classList.contains("open") && !document.querySelector(`${POPUPS}, .practice-layer`) && !app.cardOpen;
function playWeb(show, after) {
  const demo = explore();
  if (demo) { // Explore's untrained fighters have nothing to drag: a copy with some dice stands in
    const c = me(), low = Object.values(c.attributes).every((a) => a.dice.reduce((s, d) => s + d, 0) < 8);
    app.statsPreview = low ? { ...c, attributes: Object.fromEntries(Object.entries(c.attributes).map(([k, a], i) => [k, k === "NUL" ? a : { ...a, dice: [10, [6, 10, 4, 8][i % 4]], visible: true }])) } : c;
    app.showStats();
  }
  const chart = holdChart($("statsZone")), out = bus();
  const back = () => { if (demo) { app.statsPreview = null; app.showStats(); } };
  if (!chart) { back(); return false; }
  if (demo) scrollTo({ top: 0 });
  return leavable((signal) => show({ chart, signal, audio: out ? { ctx: sound.ctx, out } : null }), { fight: true })
    .then(() => demo && !inFight() && new Promise((r) => setTimeout(r, after))).catch((e) => console.warn("hallucination, the web", e)).finally(back);
}
// #89: the session after #88 was found (clock.maze, watched every tick): the maze. Like #87 it plays ahead of the line, stays in
// the queue until 096 has caught them, and one cut short comes back: from the start, without the Karma already taken.
let mazeAt = 0;
function mazeReady() {
  if (!me()) return false;
  if (!ROOM) return true;
  if (!clock?.maze?.due || app.loreHold || app.milestoneQueued) { mazeAt = 0; return false; }
  mazeAt ||= Date.now();
  return Date.now() - mazeAt > 3000;
}
async function playMaze() {
  const own = ROOM ? clock : null, w = own ? (own.maze ||= { session: 0, due: true }) : {}, out = bus();
  w.due = true; w.id ||= Date.now(); mazeAt = 0; const id = w.id;
  if (own) { if (!own.queue.includes("maze-096")) own.queue.push("maze-096"); saveClock(); }
  const send = (p) => { p = { id, ...p }; if (ROOM) lobbyClient.mazePrize(p); else applyMazePrize(me(), p); app.sig = ""; };
  try {
    await leavable((signal) => hallway({ signal, name: me()?.name || "YOU", had: w.had || 0, calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null,
      onKarma: (coin) => { send({ coin }); if (own) { own.maze = { ...own.maze, had: coin }; if (own === clock) saveClock(); } },
      onCaught: ({ time, place }) => { send({ caught: Math.round(time * 10) / 10, place }); if (!own) return; own.queue = own.queue.filter((x) => x !== "maze-096"); delete own.maze; if (own === clock) saveClock(); } }), { fight: true });
  } finally { runCardQueue(); }
}
// #92: "this one would require that one to have been activated" (Jason): #2, on this phone, in any campaign*.
// (The Newbie Room doesn't count what was shown, so there it's this character's own clock.)
const sawISeeYou = () => !ROOM || (lobbyClient?.newbie ? Boolean(clock?.sawTwo) : Number(seen()["black-screen"]) > 0);
async function playHello() {
  const own = ROOM ? clock : null, awake = Date.now() - lastInput < AFK_MS;
  let over = false;
  // In line until it's over, so a reload or a fight in the middle doesn't lose it (the GM's line comes once).
  if (own) { if (!own.queue.includes("hello-talk")) own.queue.push("hello-talk"); setTimeout(() => { if (!over) { (own.told ||= []).push("hello-talk"); if (own === clock) saveClock(); } }, 0); }
  try {
    await leavable(async (signal) => { over = await helloTalk({ signal, name: joinName(), awake, calm: noFlashOn(), audio: () => { const out = bus(); return out ? { ctx: sound.ctx, out } : null; },
      endFor: (end) => helloEnd(me(), end), onEnd: (end) => { over = true; if (!end) return; if (ROOM) lobbyClient.helloEnd(end); else applyHello(me(), end); app.sig = ""; } }) || over; }, { fight: true });
  } catch (e) { over = true; throw e; } finally {
    if (over && own) { own.queue = own.queue.filter((id) => id !== "hello-talk"); own.told = (own.told || []).filter((id) => id !== "hello-talk"); if (own === clock) saveClock(); }
    runCardQueue();
  }
}
// #82: Gary plays on their screen for a minute and a half. He opens and closes the real sheet, so he starts only on a bare
// screen. A fight, or anything that needs the player (a GM's check), ends it at once; unlock cards wait (runCardQueue).
const POPUPS = ".modal-layer, .lore-layer, .vector-modal";
const garyCan = () => Boolean(me()) && showing() && !$("scrim")?.classList.contains("on") && !$("cabinet")?.classList.contains("open") && !document.querySelector(`${POPUPS}, .ru-layer`) && !app.cardOpen && !app.cardQueue?.length
  && performance.now() > 15000 && findPieces([$("app")]).length > 40; // (not while the page is still drawing itself)
async function playGary() {
  const out = bus(), from = Date.now() - 2000;
  try {
    await rollUp({ who: me()?.name || "", calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null, drop: () => inFight() || app.gmCallAt > from || Boolean(document.querySelector(POPUPS)),
      openSheet: () => { if (!$("cabinet").classList.contains("open")) openSheet("attributes"); }, closeSheet: closePanels });
  } finally { runCardQueue(); }
}
// #83: the black cat, on a bare screen with the map in view. A fight ends it; a GM's check or anything that opens scares him off.
const onStats = () => document.body.classList.contains("stats-view"); // the player switched away from the map
const catCan = () => showing() && !$("scrim")?.classList.contains("on") && !document.querySelector(POPUPS) && !app.cardOpen && !app.cardQueue?.length && performance.now() > 10000 && (document.body.classList.contains("stats-view") || findThings().length > 2);
async function playCat() {
  const back = app.showMap?.(), out = bus(), from = Date.now() - 2000;
  try { await blackCat({ calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null, drop: () => inFight() || onStats(), hush: () => app.gmCallAt > from }); }
  finally { back?.(); }
}
// #93: only with the map itself on screen, all of it. The Stats view, a fight, a GM's check or a dice window ends it; it waits under an open sheet or card.
const mapInView = () => { const r = $("map")?.getBoundingClientRect(); return Boolean(r?.width) && r.top >= 0 && r.bottom <= innerHeight; };
const overMap = () => $("scrim")?.classList.contains("on") || $("cabinet")?.classList.contains("open") || Boolean(document.querySelector(POPUPS));
const hexbertCan = () => showing() && Boolean(me()) && !onStats() && !overMap() && !app.cardOpen && !app.cardQueue?.length && mapInView();
async function playHexbert() {
  const out = bus();
  await leavable((signal) => hexbert({ svg: $("map"), calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null, covered: overMap, drop: () => signal.aborted || mustGo() || onStats() || Boolean(document.querySelector(".practice-layer")) }), { fight: true });
}
// #94: the Turn Puck is a mimic. In a fight or out of one; a hit being shown on the puck, dice, a check, or anything opened over it ends it.
const mimicCan = () => !slotTaken() && !mimicOn() && !playerNeeded() && !app.tut && !app.cardOpen && !onStats() && !overMap() && Boolean(ring.now?.units.length) && !ring.now.showing;
function playMimic(at) {
  const out = bus();
  return leavable((signal) => mimicPuck({ svg: $("ring"), at, ring, now: () => ring.now, calm: noFlashOn(), audio: out ? { ctx: sound.ctx, out } : null, drop: () => signal.aborted || playerNeeded() || onStats() || overMap() || ring.now.showing }));
}
// #96: old and new screens overlap. Anything that needs the screen ends it; before the code came, it tries again another time.
const overlapCan = () => !slotTaken() && !mustGo() && Boolean(me()) && !app.tut && !app.cardOpen && !document.querySelector(`${POPUPS}, .practice-layer`);
function playOverlap(first) {
  let told = false;
  return leavable((signal) => overlap({ first, signal, calm: noFlashOn(), onCode: () => { told = true; }, audio: () => { const out = bus(); return out ? { ctx: sound.ctx, out } : null; } }), { fight: true })
    .finally(() => { if (!told) armed.overlap = true; });
}
// #95: somebody else is drawing on the GM's picture. Nobody is. Whose color it borrows: a player who is here and hasn't drawn.
const HEX = /^#[0-9a-f]{6}$/i;
function boardMates(board) {
  if (board.sample) return [{ name: partyNames()[0] || "Sam", color: "#fb923c" }];
  const drawn = board.colors(), id = lobbyClient?.playerId, all = lobbyClient?.characters || {};
  const mates = (lobbyClient?.players || []).filter((p) => p.online && p.id !== id).map((p) => all[p.id]).filter((c) => c && !c.deceased && HEX.test(c.color) && c.color !== board.color && !drawn.has(c.color));
  return mates.length || !testing() ? mates : [{ name: partyNames()[0] || "Sam", color: board.color === "#fb923c" ? "#4ade80" : "#fb923c" }];
}
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function myFace() {
  const c = me(), key = silhouetteFor(c?.race || "Human", c?.profile?.silhouette, c?.profile?.sex);
  try { return faceDots(...await Promise.all([picture(`assets/portraits/${key}.png`), picture(`assets/portraits/${key}-ghost.png`)])); } catch { return []; }
}
async function playImpostor(board) {
  const mate = pick(boardMates(board));
  let told = false, stop = () => {}, gone = false;
  const out = () => { gone = true; stop(); };
  board.onClose(out);
  try {
    const face = await myFace();
    if (gone) return;
    await leavable((signal) => {
      const g = impostor({ board, name: mate.name, theirs: mate.color, mine: board.color, face, calm: noFlashOn() });
      stop = g.stop; signal.addEventListener("abort", g.stop);
      board.onDrew(g.drew); board.onOther((c) => { if (c.toLowerCase() === mate.color.toLowerCase()) g.hurry(); });
      board.draws((ctx, w, h) => {
        if (g.now() !== "copying") told = true;
        const dots = g.dots(); if (!dots) return;
        const r = w * 0.0062;
        ctx.globalAlpha = 0.55 * (dots.dim || 0); ctx.fillStyle = "#020604"; ctx.fillRect(0, 0, w, h);
        for (const p of dots) { ctx.globalAlpha = p.a; ctx.fillStyle = p.eye ? "#ffffff" : p.c; ctx.fillRect(p.x * w - r / 1.4, p.y * h - r / 1.4, r * 1.5, r * 1.5); }
        ctx.globalAlpha = 1;
      });
      return g.how;
    }, { fight: true });
  } finally {
    board.done();
    if (!told) armed.board = true; // closed before it gave itself away: the next picture, then
  }
}
// (Pictures are rare: with something in the way it starts once that is over, while the picture is still open.)
onBoardShown((board) => {
  const go = () => {
    if (board.closed()) return;
    if (!armed.board || slotTaken() || mustGo() || !me() || !boardMates(board).length) { setTimeout(go, 1000); return; }
    armed.board = false;
    hold(playImpostor(board).catch((e) => console.warn("hallucination 95", e)));
  };
  go();
});
// #85: "the table is sick of waiting for you to act". After this player's next action, a quiet "It's about time.";
// on their next turn the Command Window turns on them until they choose ("Finally!"). The GM's pause hides it.
const myDecision = () => { const p = combat.state.pending; return p?.type === "decision" && p.unitId === mySeat() && p.commandTotal != null ? p : null; };
async function playHurry() {
  const tick = () => new Promise((r) => setTimeout(r, 100));
  const h = hurryUp({ calm: noFlashOn(), audio: (() => { const out = bus(); return out ? { ctx: sound.ctx, out } : null; })(),
    paused: () => Boolean(combat.state.paused), seconds: () => { const p = myDecision(); return p && !p.expired ? p.commandRemaining : null; } });
  // A turn ends when the decision goes, or when a new one opens at once (Hold with everyone else holding): the
  // Command Window jumps back up.
  const turnEnds = async () => {
    let last = myDecision()?.commandRemaining ?? 0;
    for (let p = myDecision(); inFight() && p && p.commandRemaining <= last + 0.5; p = myDecision()) { last = p.commandRemaining; await tick(); }
  };
  // Their next action: a turn of theirs opens (or is open now) and they choose.
  while (inFight() && !myDecision()) await tick();
  await turnEnds();
  if (!inFight() || !combat.unit(mySeat())) return;
  await h.aboutTime();
  // The next turn.
  while (inFight() && !myDecision()) await tick();
  if (!inFight()) return;
  h.start();
  await turnEnds();
  if (!inFight()) { h.stop(); return; }
  await h.finish();
}
function bsod() {
  let taps = 0;
  sound.hush?.(true); // Jason (2026-12-06): every sound and the music go quiet while it shows
  const ov = overlay("bsod", `<h1>FATAL ERROR</h1><p>A fatal exception 0E has occurred at 0028:C0011E36.</p><p>The current application will be terminated.</p><p>* Press any key to continue _</p><p style="opacity:.6;margin-top:40px" data-left>5</p>`);
  ov.addEventListener("click", () => { taps += 1; ov.querySelector("[data-left]").textContent = String(5 - taps); if (taps >= 5) { ov.remove(); sound.hush?.(false); } });
  // However it goes away (the fight ends, the screen redraws), the sound comes back (Jason, 2026-12-17: "the audio
  // keeps going away. all of it").
  const t = setInterval(() => { if (!ov.isConnected) { clearInterval(t); sound.hush?.(false); } }, 500);
}
// The damage show's number reads `text` (the real damage is still applied and logged).
function overrideDamage(text, after = () => {}) {
  const until = performance.now() + 9000;
  let seen = false;
  const step = () => {
    const el = document.querySelector(".dmg-layer.dmg-front .dmg-num");
    if (el) { seen = true; if (el.textContent !== text) { el.textContent = text; el.dataset.text = text; } }
    if ((seen && !el) || performance.now() > until) { after(); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// #25 Pathetic! (Jason, 2026-12-15): armed, it plays on this player's next damage roll on an enemy, on the dice screen
// (ui/pathetic.js; main.js calls this when the damage dice settle). true: play it now (it's used up).
export function patheticNow(attackerId, targetId, { peek = false } = {}) {
  const mine = myUnitId();
  if (!armed.pathetic || !mine || attackerId !== mine || !targetId || targetId === mine) return false;
  if (peek) { armed.patheticOk = !slotTaken(); return armed.patheticOk; } // (asked first as the dice are thrown)
  if (!armed.patheticOk) return false;
  armed.pathetic = false; armed.patheticOk = false;
  return true;
}
function onCombatEvent(e) {
  if (e.type !== "damage") return;
  const mine = mySeat();
  if (!mine) return;
  if (armed.huge && e.targetId === mine && e.attackerId !== mine) {
    const n = armed.huge.text; armed.huge = null;
    overrideDamage(n, () => { thud(); flash(true); });
  }
}
async function critStorm() {
  const ov = overlay("crits");
  onMakeWay(() => ov.remove(), { alive: () => ov.isConnected });
  for (let i = 0; i < 5; i++) {
    const d = document.createElement("div");
    d.className = "cf"; d.textContent = "CRITICAL FAIL";
    d.style.left = `${5 + Math.random() * Math.max(10, innerWidth - 330)}px`; d.style.top = `${innerHeight * 0.25 + Math.random() * innerHeight * 0.45}px`;
    ov.append(d); thud();
    await wait(170);
  }
  await wait(1200); if (!ov.isConnected) return; await tapped();
  if (ov.isConnected) { flash(); ov.remove(); }
}

// #53, the Deceased ID: waits for the next visit to the Network tab, shows while they stay there, ends when they leave.
function armDeceased() {
  const st = { away: !sheetOpen("network"), shown: false };
  dormant.add("h53");
  ensure("h53", () => {
    const onNet = sheetOpen("network");
    if (!st.shown) {
      if (!onNet) { st.away = true; return; }
      if (!st.away || slotTaken()) return;
    } else if (!onNet) { unensure("h53"); return; } // they changed tabs: the real ID is back
    const card = sheetBody()?.querySelector(".np-card");
    if (!card || card.hasAttribute("data-ge-dead")) return;
    const shown = $("gameDateText")?.textContent || formatGameDate(gameDateOf(DEFAULT_START_DATE, 0));
    deceasedPatch(sheetBody(), ripDate(shown));
    card.setAttribute("data-ge-dead", "");
    st.shown = true; dormant.delete("h53"); found("deceased-id");
  });
}

// #64, the broken jingle: waits for the next visit to the Network tab, then 30 s (counted while the page is showing,
// wherever they go meanwhile), then plays.
// Can this device draw #39 (blood)? Asked once (each test makes a WebGL context, and a page may only have a few).
let webgl = null;
function hasWebGL() {
  if (webgl == null) { const g = document.createElement("canvas").getContext("webgl"); webgl = Boolean(g); g?.getExtension("WEBGL_lose_context")?.loseContext(); }
  return webgl;
}

function armBrokenJingle() {
  const st = { away: !sheetOpen("network") };
  dormant.add("h64");
  ensure("h64", () => {
    if (!sheetOpen("network")) { st.away = true; return; }
    if (!st.away || slotTaken()) return;
    unensure("h64");
    later(() => { hold(playBrokenJingle().done); }, JINGLE.waitSec * 1000);
  });
}

// #57, a message from yourself (Jason, 2026-12-16): in the Inbox, from the player's own character, dated tomorrow
// (the game's date); closing it (×) deletes it. It stays until they do.
function armSelfMessage() {
  const text = selfMessageText(), who = me()?.name || "You";
  const shown = $("gameDateText")?.textContent || formatGameDate(gameDateOf(DEFAULT_START_DATE, 0));
  const t = Date.parse(`${shown.replace(/^\w+,\s*/, "")} UTC`);
  const date = Number.isFinite(t) ? formatGameDate(new Date(t + 86400000)) : "Tomorrow";
  dormant.add("h57"); // (active only while the player is looking at it)
  ensure("h57", () => {
    $("inboxDot")?.classList.add("ge-dot-on");
    const box = $("inboxMessages");
    if (!box || !inboxTurn("h57", ".ge-self", "self-message")) return;
    let thread = box.querySelector(".inbox-thread");
    if (!thread) { box.insertAdjacentHTML("afterbegin", `<div class="inbox-head">Messages with the GM</div><div class="inbox-thread"></div>`); thread = box.querySelector(".inbox-thread"); }
    if (thread.querySelector(".ge-self")) return;
    thread.insertAdjacentHTML("beforeend", `<div class="inbox-msg theirs unread ge-self" style="position:relative;padding-right:26px"><small>${esc(who)} · ${esc(date)}</small><span>${esc(text)}</span><button type="button" class="ge-self-x" aria-label="Delete" style="position:absolute;top:2px;right:4px;background:none;border:0;font-size:16px;line-height:1;opacity:.7">×</button></div>`);
    thread.scrollTop = thread.scrollHeight;
  });
  const tap = (ev) => {
    if (!ev.target.closest?.(".ge-self-x")) { onNextTap(tap, false, true); return; }
    unensure("h57");
    $("inboxDot")?.classList.remove("ge-dot-on");
    document.querySelectorAll(".ge-self").forEach((n) => n.remove());
  };
  onNextTap(tap, false, true);
}
// #58, the "???" item (Jason, 2026-12-16): in the Equipment tab until it's tapped; then it glitches out of existence.
function armMysteryItem() {
  dormant.add("h58"); // (active only while the player is looking at it: activeNow)
  ensure("h58", () => {
    const body = sheetBody();
    if (!sheetOpen("equipment") || !body || body.querySelector("[data-hx-item]") || slotTaken()) return;
    const list = [...body.querySelectorAll(".equip-list")].pop();
    const holder = document.createElement("div");
    holder.innerHTML = fakeItemHTML();
    const item = holder.firstElementChild;
    if (list) list.append(item); else (body.querySelector("[data-blackmarket], .yomi-line")?.before(item) ?? body.firstElementChild?.append(item));
    wireFakeItem(item, () => unensure("h58"));
    found("mystery-item");
  });
}
// #36, the kill task (Jason, 2026-12-28): in the Network tab until it's tapped; then it glitches out of existence.
const targets = () => (ROOM ? Object.values(lobbyClient?.characters || {}).filter((x) => x && x.id !== me()?.id) : combat.state.units.filter((u) => u.character.team === "pc" && u.id !== mySeat()).map((u) => u.character)).filter((x) => x.name && !x.deceased).map((x) => x.name);
function armKillTask() {
  const id = `ge-${Date.now().toString(36)}`;
  let name = "";
  dormant.add("h36"); // (active only while the player is looking at it: activeNow)
  ensure("h36", () => {
    const list = sheetOpen("network") && sheetBody()?.querySelector(".nw-list");
    if (!list || list.querySelector("[data-ge-kill]") || slotTaken()) return;
    if (!name && !targets().length) return;
    name ||= pick(targets());
    addKillTask(list, { id, name, calm: noFlashOn() || document.body.classList.contains("reduced"), onTap: () => unensure("h36") });
    found("kill-task");
  });
}

// #35, completely predictable (Jason, 2026-12-28): it starts as the profile's Vector Score comes into view (the profile is
// below the tasks) and ends after three rounds, or when they leave the tab or a fight starts.
function armPredictable() {
  let game = null, eye = null, watched = null;
  dormant.add("h35");
  const begin = () => {
    if (game || slotTaken() || mustGo() || !sheetOpen("network")) return;
    eye.disconnect();
    hold(new Promise((over) => {
      game = predictable(() => { off(); unensure("h35"); restoreSheet(); over(); });
      const off = onMakeWay(() => game.stop(), { dice: false, fight: true });
    }));
    dormant.delete("h35"); found("predictable");
    runEnsures();
  };
  ensure("h35", () => {
    const card = sheetOpen("network") ? sheetBody()?.querySelector(".np-card") : null;
    if (game) { if (card) game.patch(card); else game.stop(); return; }
    if (!card) { watched = null; return; }
    if (card === watched) return;
    watched = card;
    eye?.disconnect();
    eye = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) begin(); }, { rootMargin: "0px 0px 120px 0px" });
    eye.observe(card.querySelector(".np-score") || card);
  });
}

// ------------------------------------------------------------ sheet patches ---
// One Stats / Abilities / Network / Equipment patch at a time per key; `tab` is where it shows.
function sheetPatch(key, tab, fn) {
  ensure(key, () => {
    const body = sheetBody();
    const root = body?.firstElementChild;
    if (!sheetOpen(tab) || !root || root.hasAttribute(`data-ge-${key}`)) return;
    fn(body);
    root.setAttribute(`data-ge-${key}`, "");
  });
}
function endSheetPatch(key) { unensure(key); restoreSheet(); }
function textNodes(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, textarea, input, .ge-ov, .ge-ad") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const out = [];
  while (walk.nextNode()) out.push(walk.currentNode);
  return out;
}
// A line for the Equipment tab, next to the Black Market (the true Black Market ones).
function bmLine(body, html) {
  const at = body.querySelector("[data-blackmarket]") || body.querySelector(".yomi-line");
  const line = document.createElement("div");
  line.className = "ge-line"; line.innerHTML = html;
  if (at) at.before(line); else body.firstElementChild.append(line);
}

// ------------------------------------------------------------ the 43 ---
// fight: "in" (only in a fight), "out" (only out of one), "any". ok(): can it show something real
// here right now (a true one needs its real information). run() returns false if it couldn't play.
const H = [
  { n: 1, name: "\"Your character just died\" in the Inbox", fight: "any", run() {
    dormant.add("h1"); // (active only while the player is looking at it)
    ensure("h1", () => {
      $("inboxDot")?.classList.add("ge-dot-on");
      const box = $("inboxMessages");
      if (!box || !inboxTurn("h1", ".ge-death", "inbox-death")) return;
      let thread = box.querySelector(".inbox-thread");
      if (!thread) { box.insertAdjacentHTML("afterbegin", `<div class="inbox-head">Messages with the GM</div><div class="inbox-thread"></div>`); thread = box.querySelector(".inbox-thread"); }
      if (!thread.querySelector(".ge-death")) { thread.insertAdjacentHTML("beforeend", `<div class="inbox-msg theirs unread ge-death"><small>GM</small><span>Your character just died</span></div>`); thread.scrollTop = thread.scrollHeight; }
    });
    const end = () => { unensure("h1"); $("inboxDot")?.classList.remove("ge-dot-on"); document.querySelectorAll(".ge-death").forEach((n) => n.remove()); };
    const tap = async (ev) => {
      const row = ev.target.closest?.(".ge-death");
      if (!row) { onNextTap(tap, false, true); return; }
      unensure("h1");
      // Opening it: the text glitches and the message vanishes.
      const small = row.querySelector("small"), span = row.querySelector("span");
      for (let k = 0; k < 12; k++) { span.textContent = garble(24); small.textContent = garble(3); span.className = "ge-glitchy"; await wait(70); }
      row.style.transition = "opacity .4s"; row.style.opacity = "0";
      await wait(400);
      end();
    };
    onNextTap(tap, false, true);
  } },
  { n: 2, name: "Black screen: \"i see you\"", fight: "out", run() {
    const ov = overlay("black", "<p>i see you</p>"); clearable(ov);
    ov.addEventListener("click", () => { flash(); ov.remove(); });
  } },
  { n: 3, name: "Upside-down screen", fight: "any", run() {
    document.documentElement.classList.add("ge-upside");
    let taps = 0;
    const again = () => onNextTap(() => { taps += 1; if (taps >= 2) document.documentElement.classList.remove("ge-upside"); else again(); });
    again();
  } },
  { n: 4, name: "Buttons stop working → GAME OVER", fight: "out", run() {
    let taps = 0, ov = null;
    const mine = deadTaps = () => {
      taps += 1;
      if (taps < 5) return;
      deadTaps = null;
      ov = overlay("over", "<h1>GAME OVER</h1>"); gameOverSound(); flash();
      later(() => ov.remove(), 2200);
    };
    onMakeWay(() => { if (deadTaps === mine) deadTaps = null; ov?.remove(); }, { fight: true, alive: () => deadTaps === mine || Boolean(ov?.isConnected) });
  } },
  { n: 5, name: "Whispers until you tap", fight: "any", run() { untilTapSound(() => whisper(30), 29500); } },
  { n: 6, name: "Text reversed for 10 s (after a tap)", fight: "out", run() {
    onNextTap(() => later(() => {
      const done = new Map(); // node -> [original, reversed]
      ensure("h6", () => {
        for (const n of textNodes(document.body)) {
          const known = done.get(n);
          if (known && n.nodeValue === known[1]) continue;
          if (!n.nodeValue.trim()) continue;
          const rev = [...n.nodeValue].reverse().join("");
          done.set(n, [n.nodeValue, rev]); n.nodeValue = rev;
        }
      });
      later(() => { unensure("h6"); for (const [n, [orig, rev]] of done) if (n.isConnected && n.nodeValue === rev) n.nodeValue = orig; }, 10000);
    }, 30));
  } },
  { n: 7, name: "Cart Mart delivery: \"Your ▓▒░ has arrived\"", fight: "out", run() {
    const close = showDroneDelivery([{ lines: [{ id: "", name: garble(9), qty: 1 }] }], me()?.name || ""), layer = [...document.querySelectorAll(".cm-delivery")].at(-1);
    onMakeWay(close, { fight: true, alive: () => layer.isConnected });
    return new Promise((r) => {
      const t = setInterval(() => {
        const h2 = document.querySelector(".cm-delivery .cm-deliv-text h2");
        if (!h2) { clearInterval(t); r(); return; }
        h2.innerHTML = `Your <span class="ge-glitchy">${esc(garble(9))}</span> has arrived! 📦`;
      }, 90);
    });
  } },
  // Jason (2026-12-07): "the year goes to 9999+ where the 9's spill off the screen. Then after something has been
  // clicked, after 2 seconds the timer says 'heat death of the universe' before returning to normal."
  { n: 8, name: "The clock races off the screen, then the heat death of the universe", fight: "any", ok: () => !$("playClock")?.classList.contains("hidden"), async run() {
    const [date, play] = [$("gameDateText"), $("playClockText")];
    let y = 1;
    for (let i = 0; i < 40; i++) {
      y = Math.min(999999999, Math.ceil(y * 1.6 + i));
      mask(date, `Year ${y.toLocaleString("en-US")}`); mask(play, `${Math.floor(y * 365.25).toLocaleString("en-US")}d`);
      await wait(60);
    }
    // Then nothing but 9s, faster and faster, until they run off the right edge of the screen.
    const room = (el) => { const r = el.getBoundingClientRect(), px = parseFloat(getComputedStyle(el).fontSize) || 12; return Math.ceil((innerWidth - r.left) / (px * 0.6)) + 12; };
    const need = Math.max(room(date), room(play));
    for (let n = 9; n <= need; n += 1 + Math.floor(n / 12)) {
      mask(date, `Year ${"9".repeat(n)}`); mask(play, `${"9".repeat(n + 3)}d`);
      await wait(45);
    }
    mask(date, `Year ${"9".repeat(need)}`); mask(play, `${"9".repeat(need + 3)}d`);
    // It stays like that until the player taps; 2 s later, the end of everything, then back to normal.
    await new Promise((r) => onNextTap(r));
    await new Promise((r) => later(r, 2000));
    mask(play, "heat death of the universe"); mask(date, "Year ∞");
    await new Promise((r) => later(r, 3500));
    [date, play].forEach(unmask);
  } },
  { n: 9, name: "Black and white for 2 minutes", fight: "any", run() { document.documentElement.classList.add("ge-gray"); onNextTap(() => freeTimers.add(() => document.documentElement.classList.remove("ge-gray"), brief(2 * 60000)), false, true); } },
  { n: 10, name: "A fake GM menu until you tap", fight: "out", run() {
    const mine = me()?.name || joinName();
    const others = partyNames();
    const LINES = ["knows. don't tell NAME.", "Vector Score 99%", "is not who they say they are", "owes the Network a favor"];
    const ov = overlay("gm", `<div class="ge-gm-title">GM · ROOM ${esc(lobbyClient?.code || "7QX")}</div>
      <div class="gtabs"><span class="on">Party</span><span>Inbox</span><span>Script</span><span>Encounter</span><span>NPCs</span><span>Prompt &amp; Give</span><span>Network</span><span>Settings</span></div>
      <div class="row"><b>${esc(mine)}</b><small>Vector Score 12% · ⚠ marked for removal</small></div>
      ${others.map((n, i) => `<div class="row"><b>${esc(n)}</b><small>${esc(LINES[i % LINES.length].replace("NAME", mine))}</small></div>`).join("")}
      <p style="color:#9bb0a2">Script · next: "${esc(mine)} wakes up"</p>`);
    ov.addEventListener("click", () => ov.remove()); clearable(ov);
  } },
  { n: 11, name: "Tabs out of order for 15 minutes", fight: "any", run() {
    const tabs = [...document.querySelectorAll("#cabinetTabs button[role=tab]:not(.hidden)")];
    if (tabs.length < 2) return false;
    const order = tabs.map((_, i) => i);
    do { order.sort(() => Math.random() - 0.5); } while (order.every((v, i) => v === i));
    tabs.forEach((b, i) => { b.style.order = String(order[i] + 1); });
    onNextTap(() => later(() => tabs.forEach((b) => { b.style.order = ""; }), 15 * 60000));
  } },
  { n: 12, name: "The game title becomes your name for 1 hour", fight: "any", run() {
    // Never over the title's real "waiting on someone" / "paused" status in a fight.
    ensure("h12", () => { const logo = $("logo"); if (!logo) return; if (logo.classList.contains("waiting")) unmask(logo); else if (!logo.classList.contains("ge-masked")) mask(logo, joinName().toUpperCase(), true); });
    onNextTap(() => later(() => { unensure("h12"); unmask($("logo")); }, 60 * 60000));
  } },
  { n: 13, name: "A red tint creeps in over 5 minutes", fight: "any", run() {
    const ov = overlay("tint"); const ms = testing() ? 9000 : 5 * 60000, steps = testing() ? 30 : 100;
    ov.style.transitionDuration = `${ms / steps}ms`;
    const step = (i) => { ov.style.opacity = String((0.45 * i) / steps); if (i < steps) later(() => step(i + 1), ms / steps); else untilTap(() => { ov.style.transitionDuration = "1.5s"; ov.style.opacity = "0"; later(() => ov.remove(), 1600); }); };
    step(1);
  } },
  { n: 14, name: "The intro's blips and bleeps until you tap", fight: "any", run() { untilTapSound(() => { blips(3); }, 5000); } },
  // Jason (2026-12-07): "change it so you see someone elses character sheet and stats for 15 seconds until you
  // scroll/change tabs." Their whole Stats tab (name, Attributes, dice, Skills) shows as if it were yours. It ends
  // when you scroll or leave the Stats tab, or 15 s after your first tap (*counted from the tap, so nobody away
  // from the screen misses it).
  { n: 15, name: "Someone else's character sheet as yours (15 s, or until you scroll)", fight: "out", where: () => sheetOpen("attributes"), ok: () => partyCharacters().length > 0, run() {
    const other = pick(partyCharacters());
    app.ghostSheet = other;
    showTab("attributes"); renderSheet();
    let over = false, watch = 0;
    const end = () => {
      if (over) return;
      over = true; clearInterval(watch);
      for (const e of ["wheel", "touchmove", "keydown"]) removeEventListener(e, end, true);
      $("sheetBody")?.removeEventListener("scroll", scrolled);
      if (app.ghostSheet === other) app.ghostSheet = null;
      restoreSheet();
    };
    // A real scroll only (opening the sheet resets its scroll position, which isn't the player).
    const opened = Date.now();
    const scrolled = () => { if (Date.now() - opened > 800) end(); };
    setTimeout(() => {
      if (over) return;
      for (const e of ["wheel", "touchmove", "keydown"]) addEventListener(e, end, { capture: true, passive: true });
      $("sheetBody")?.addEventListener("scroll", scrolled, { passive: true });
    }, 300);
    // Another tab, or the sheet closed.
    watch = setInterval(() => { if (!sheetOpen("attributes")) end(); }, 250);
    onNextTap(() => later(end, 15000));
  } },
  { n: 16, name: "Yomi and Karma read 0, then count back up", fight: "out", where: () => sheetOpen("equipment"), async run() {
    const c = me(); if (!c) return false;
    const real = { karma: c.karma || 0, yomi: c.yomi || 0 };
    let shown = { karma: 0, yomi: 0 };
    showTab("equipment");
    const paint = () => { mask(document.querySelector("#sheetBody .karma-value"), shown.karma.toLocaleString("en-US")); mask(document.querySelector("#sheetBody .yomi-line"), `¥ΘΜΙ :: ${shown.yomi.toLocaleString("en-US")}`); };
    ensure("h16", paint);
    await wait(1800); await tapped();
    for (let i = 1; i <= 20; i++) { shown = { karma: Math.round((real.karma * i) / 20), yomi: Math.round((real.yomi * i) / 20) }; paint(); await wait(60); }
    unensure("h16");
    document.querySelectorAll("#sheetBody .ge-masked").forEach(unmask);
  } },
  { n: 17, name: "The Inbox badge counts up to 99, then clears", fight: "any", async run() {
    const dot = $("inboxDot"); if (!dot) return false;
    dot.classList.add("ge-badge");
    for (let b = 1; b <= 99; b += Math.ceil((100 - b) / 12)) { dot.dataset.n = String(b); await wait(90); }
    dot.dataset.n = "99"; await wait(700); await tapped();
    dot.classList.add("ge-badge-off"); await wait(2500);
    dot.classList.remove("ge-badge", "ge-badge-off"); delete dot.dataset.n;
  } },
  { n: 18, name: "Every die shows 1d4 until you tap", fight: "out", where: () => sheetOpen("attributes"), run() {
    showTab("attributes");
    sheetPatch("h18", "attributes", (body) => {
      body.querySelectorAll(".character-attribute").forEach((card) => {
        const dice = card.querySelector(".character-dice");
        if (dice) dice.innerHTML = `<span class="character-die-choice at-max"><svg class="character-die d4" aria-hidden="true"><use href="assets/vector-dice-icons.svg#d4"></use></svg></span>`;
        const r = card.querySelector(".character-attribute-rating strong"); if (r) r.textContent = "1";
      });
    });
    onNextTap(() => setTimeout(() => endSheetPatch("h18"), 0));
  } },
  { n: 19, name: "Abilities take 20 minutes until you tap away", fight: "out", where: () => sheetOpen("actions"), run() {
    app.ghostMinutes = 20; app.vitalsStart = performance.now(); // the stopwatches show 20:00 too (main.js updateVitals)
    showTab("actions");
    sheetPatch("h19", "actions", (body) => {
      for (const n of textNodes(body)) { const v = n.nodeValue.replace(/\b\d+(?:\.\d+)?\s?s\b/g, "20:00"); if (v !== n.nodeValue) n.nodeValue = v; }
    });
    onNextTap(() => setTimeout(() => { app.ghostMinutes = 0; endSheetPatch("h19"); }, 0));
  } },
  { n: 20, name: "\"you have no skill\" for 60 s", fight: "out", where: () => sheetOpen("attributes"), run() {
    showTab("attributes");
    sheetPatch("h20", "attributes", (body) => {
      const list = body.querySelector(".skill-xp-list, .skill-groups, .sub");
      if (list) list.outerHTML = `<p class="ge-noskill">you have no skill</p>`;
      body.querySelectorAll(".skill-learn, .skill-info").forEach((n) => n.remove());
    });
    onNextTap(() => later(() => endSheetPatch("h20"), 60000));
  } },
  { n: 21, name: "Banner: \"Hello, [name]! It's time to wake up!\"", fight: "out", run() {
    const show = () => { shopForBanner("h21"); heroBanner("h21", `Hello, ${joinName()}! It's time to wake up!`, { tapToEnd: true, plain: true, sub: "Today's deals are waiting for you." }); };
    if (Date.now() - lastInput < AFK_MS) { show(); return; } // (a preview)
    onNextTap(() => setTimeout(() => { if (!mustGo()) show(); else if (clock) { clock.queue.push("wake-up-banner"); saveClock(); } }, 0)); // the tap that wakes it
  } },
  { n: 22, name: "After a roll: Critical Fail ×5, overlapping", fight: "any", run() { armed.crits = true; armed.sawRoll = false; } },
  { n: 23, name: "Skill check dice all land on 1 (real result used)", fight: "any", run() { armed.ones = true; } }, // (stepOnes hands it to the dice)
  { n: 24, name: "Blue screen when your turn arrives (timer keeps going)", fight: "in", ok: () => Boolean(combat.unit(mySeat())), run() { armed.bsod = true; } },
  { n: 25, name: "Damage counts down to 1, \"Pathetic!\" (a fake-out: real damage applied)", fight: "in", ok: () => Boolean(combat.unit(mySeat())), run() { armed.pathetic = true; } },
  { n: 26, name: "A 7-digit hit on an enemy's turn", fight: "in", ok: () => Boolean(combat.unit(mySeat())), run() {
    const text = (1000000 + Math.floor(Math.random() * 8999999)).toLocaleString("en-US");
    armed.huge = { text };
    // Nobody hits this player for a while: it shows over their token by itself.
    later(() => { if (armed.huge?.text === text) { armed.huge = null; popAt(tokenEl(mySeat()), `-${text}`, "huge"); thud(); flash(true); } }, 45000);
  } },
  { n: 27, name: "A phantom enemy on the map", fight: "in", ok: () => enemies().length > 0, run() { return phantom(); } },
  { n: 47, name: "The flaming skull bites you (nothing real happens)", fight: "in", ok: () => Boolean(myUnitId() && tokenEl(myUnitId())), run() {
    // In a room the GM's computer remembers the bite from this one's Inbox line (for #69); Explore Features, here.
    const c = me();
    return skullAttack(tokenEl(myUnitId()), { noFlash: noFlashOn(), unitId: myUnitId() }).then((ok) => { if (ok && !ROOM && c) c.skullBitten = true; }).catch((e) => console.warn("hallucination 47", e));
  } },
  // #48: picked at random like the rest (Jason, 2026-12-15: "Join the pool"); it waits until the player is away
  // (no touch for 3 minutes, out of a fight: AFK_MS) to play.
  { n: 48, name: "Away from the screen: it became a different app", fight: "out", run() {
    return leavable((signal) => showFakeApp({ signal }), { fight: true }).catch((e) => console.warn("hallucination 48", e));
  } },
  // #49 (Jason, 2026-12-07; approved on public/crack-preview.html): the other one that plays while the player is away.
  { n: 49, name: "Away from the screen: cracks across it", fight: "out", run() {
    return showCrackedScreen().catch((e) => console.warn("hallucination 49", e));
  } },
  // #50 (Jason, 2026-12-07; approved on public/call-preview.html): an unknown caller, at random, in or out of a fight*.
  { n: 50, name: "An unknown caller rings", fight: "any", run() {
    return leavable((signal) => showIncomingCall({ noFlash: noFlashOn(), signal })).catch((e) => console.warn("hallucination 50", e));
  } },
  // #51 (Jason, 2026-12-08; approved on public/alert-preview.html): a text message slides down with a water-drop chime
  // and slides back up, like a phone notification. One of two messages, at random*; in or out of a fight*.
  { n: 51, name: "A phone alert slides down", fight: "any", run() {
    return showPhoneAlert().catch((e) => console.warn("hallucination 51", e));
  } },
  // #52 (Jason, 2026-12-08; approved on public/jumpscare-preview.html, the 0.2 s version): the screen goes pure black;
  // the player's tap shows Jason's jumpscare picture for 0.2 s, then the app is back. No sound, no transitions. In or out
  // of a fight*.
  // #70 (Jason, 2026-12-16; approved on public/emergency-alert-preview.html): a very loud emergency-alert alarm (stops after
  // 20 s) and a red-on-black emergency alert, its top band flashing white/red, describing an outbreak without saying
  // "zombie". Dismiss stops the alarm and returns to the app. Any time. With No flashing on, the band fades slowly.
  { n: 70, name: "A loud emergency alert about an outbreak", fight: "any", run() {
    return leavable((signal) => showEmergencyAlert({ noFlash: noFlashOn(), signal })).catch((e) => console.warn("hallucination 70", e));
  } },
  // #71 (Jason, 2026-12-16; approved on public/fake-death-preview.html): a backstory-style page asks how the character
  // died, then who gets their loot (the other PCs, made-up names filling up to 4); once that has typed in, the death
  // save glitch for 2 s and the app is back. Nothing real changes. *Any time.
  { n: 71, name: "A backstory question about how you died", fight: "any", run() {
    const c = me();
    return leavable((signal) => showFakeDeath({ name: c?.name || joinName(), sex: c?.profile?.sex, others: partyNames(), signal })).catch((e) => console.warn("hallucination 71", e));
  } },
  // #72 (Jason, 2026-12-16; approved on public/low-battery-preview.html): once a fight or a practice ends, a black
  // screen with a blinking white low battery (3 s), black (8.2 s), bright red (3.35 s), then it glitches back to normal.
  // *It waits for the end-of-fight cards to close; *picked during a fight, that fight counts.
  { n: 72, name: "The battery dies after a fight", fight: "any", run() { armed.battery = true; armed.sawFight = Boolean(clock?.sawFight); } },
  { n: 52, name: "Black screen, then a face", fight: "any", run() {
    return leavable((signal) => showJumpscare({ signal })).catch((e) => console.warn("hallucination 52", e));
  } },
  // #53 (Jason, 2026-12-08; approved on public/deceased-preview.html): the next time the player goes to the Network tab,
  // their ID shows the skull, DECEASED, Aliases DEAD and Age "RIP <in-game date>"; changing tabs puts it back. *If they're
  // on the Network tab when it starts, it waits for them to leave and come back. *In or out of a fight.
  { n: 53, name: "Your Network ID says you're dead", fight: "any", run() { armDeceased(); } },
  // #54 (Jason, 2026-12-15): the scarecrow, one of the random ones like the rest. Picked in practice it plays at once;
  // picked anywhere else, it waits for the next practice and plays when the player hits the Training Dummy.
  { n: 54, name: "The Training Dummy grows and kills you", fight: "any", practice: true, run() { return inPractice() ? playScarecrow() : false; } },
  // #55-#63 (Jason, 2026-12-16; approved on public/new-hallucinations-preview.html). Code: ui/hallucinations-extra.js, ui/fakead.js.
  // #55: "Use the death save glitch animation you already created. Activated 12-30 seconds after the settings menu is accessed."
  { n: 55, name: "The death save glitch, 12-30 s after Settings opens", fight: "any", run() { armed.settings = true; } },
  // #56: "A tiny bug crawls around the screen. Tapping it kills it and then it vanishes"
  { n: 56, name: "A tiny bug crawls around the screen", fight: "any", run() { return showBug(); } },
  // #57: a message from your own character, dated tomorrow: "Don't." / "You shouldn't have done that." / "Avoid the time rift.  Trust me."
  { n: 57, name: "A message from yourself, dated tomorrow", fight: "any", run() { armSelfMessage(); } },
  // #58: a "???" item in Equipment that glitches out of existence when tapped
  { n: 58, name: "A \"???\" item in Equipment", fight: "any", run() { armMysteryItem(); } },
  // #59: a loud countdown from 20, faster from 15 to 11, then "Times Up!" with no explanation
  { n: 59, name: "A countdown, then \"Times Up!\"", fight: "any", run() { return countdown(); } },
  // #60: "Triggers when inbox is clicked. lasts for 8 seconds."
  { n: 60, name: "The screen mirrors when the Inbox opens", fight: "any", run() { armed.mirror = true; } },
  // #61: a full-screen ad for a dreadful pin-pulling game (Lava Pete: Pin Panic); covers the screen, so out of fights
  { n: 61, name: "A full-screen game ad (Skip in 999)", fight: "out", run() { return leavable((signal) => gameAd({ signal }), { fight: true }); } },
  // #62: "Vector would like to access your credit card number." Okay → (just kidding)
  { n: 62, name: "\"Vector would like to access your credit card number.\"", fight: "out", run() { return leavable((signal) => cardPermission({ signal }), { fight: true }); } },
  // #63: Jason's notification sound clip, once; it waits until the game's sound is on
  { n: 63, name: "A notification sound", fight: "any", ok: () => Boolean(sound.ready?.()), run() { notificationPing(); } },
  // #74 (Jason, 2026-12-21): their own voice saying "hello?", once, at any time out of a fight; nothing to see.
  // The whole recording plays (11.5 s; the word comes 5.5 s in); a fight that starts cuts it off*.
  { n: 74, name: "A voice says \"hello?\"", fight: "out", ok: () => Boolean(sound.ready?.()), run() { return helloVoice(inFight); } },
  // #75 (Jason, 2026-12-21; approved on misfortune-preview.html): a small question mark for 5 minutes; tapped, the game
  // show and its wheel. Never tapped: skipped. The prizes are real (engine/misfortune.js). *Out of fights: it covers the
  // screen. *While a fight runs the question mark hides and its time stands still.
  { n: 75, name: "A question mark that opens the wheel of misfortune (its prizes are real)", fight: "out", ok: () => Boolean(me()) && !wheelUp, run() { wheelHold = hold(offerWheel().catch((e) => { wheelUp = false; console.warn("hallucination 75", e); }), { paused: inFight }); } },
  // #76 (Jason, 2026-12-21; approved on extra-die-preview.html): their next check outside a fight gets one more die, a D12
  // (25%: a D20) that looks like Null's, with an imp's laugh, after their own dice have settled. Real: its number goes in
  // the pool (engine/extradie.js; the GM's computer arms it). Nothing shows when it's armed.
  { n: 76, name: "An extra die joins their next check outside a fight (real)", fight: "any", ok: () => Boolean(me() && !me().extraDie), run() {
    if (ROOM) { lobbyClient.armExtraDie(); return; }
    return armExtraDie(me());
  } },
  // #31 (was #77; Jason, 2026-12-21; approved on fakedelete-preview.html, "i love it"): the next time Settings is closed (outside a
  // fight), "Are you sure you want to delete your character permanently?"; any answer "deletes" it (ui/fakedelete.js).
  { n: 31, name: "Closing Settings \"deletes\" the character (nothing real happens)", fight: "any", run() { armed.del = true; armed.sawSettings = false; } },
  // #37 (was #78; Jason, 2026-12-21; approved on burger-preview.html): the next time the character tabs are opened (outside a fight),
  // the Turn Puck is a cheeseburger once they close; 5 taps eat it, and covering it puts the puck back (ui/burger.js).
  { n: 37, name: "The Turn Puck is a cheeseburger; 5 taps eat it", fight: "any", ok: () => !burgerOn(), run() { armed.burger = true; } },
  // #77 (Jason, 2026-12-21; approved on helper-preview.html): a cartoon bullet offers help and gives terrible advice (ui/helper.js).
  { n: 77, name: "A cheerful bullet gives terrible advice until it's closed", fight: "out", ok: () => !helperOn(), run() { return helper({ drop: mustGo }); } },
  // #78 (Jason, 2026-12-21; approved on droneraid-preview.html): one drone, 3 minutes later three, 2 minutes later a swarm
  // that carries the player's character off (ui/droneraid.js). One hallucination from the first drone to the last.
  { n: 78, name: "Drones: one, then three, then a swarm that carries their character off (about 5 minutes)", fight: "out", ok: () => Boolean(me()?.sprite) && !dronesHere, run() {
    if (dronesHere) return false; // a second visit and the first would wait for each other
    dronesHere = true;
    const back = app.showMap?.(); // the drones come for the character on the map, not the Stats view
    const h = hold(droneVisit({ token: myTokenInView, sprite: mySheet, drop: inFight, clear: () => !slotTaken(h), ...(testing() ? { gaps: [2000, 2000] } : {}) })
      .catch((e) => console.warn("hallucination 78", e)).finally(() => { dronesHere = false; back?.(); }), { paused: inFight }); // a fight's own can play meanwhile
  } },
  // #79 (Jason, 2026-12-21; approved on spider-escape-preview.html): #67 again, but 2 seconds after it's found the head leaps
  // at the glass and climbs out of the lens. Only for a character who has found #67 and seen it run off (c.lensHeadSeen).
  { n: 79, name: "The spider-legged head again, but it climbs out of the magnifier", fight: "any", ok: () => canLens() && Boolean(me()?.lensHeadSeen) && !headUp, run() { lensHead("lens-escape", true); } },
  // #80 (Jason, 2026-12-21; approved on claw-preview.html): the wheel's question mark, but it opens a claw machine full of the
  // balls in their own Ability pool. Three tries; a ball that's won is a real new Ability (engine/clawprize.js).
  { n: 80, name: "A question mark that opens a claw machine (a ball won is a real Ability)", fight: "out", ok: () => !clawUp && lottery(me()).length > 0, run() { clawHold = hold(offerClaw().catch((e) => { clawUp = false; console.warn("hallucination 80", e); }), { paused: inFight }); } },
  // #81 (Jason, 2026-12-21; approved on the cosmos previews): needs 6 Insights, then a Milestone without a real Insight card.
  { n: 81, name: "A fake Insight card, \"You feel the cosmos!\": 3 minutes of way too much information", fight: "out", ok: cosmosReady, run() { hold(playCosmos().catch((e) => console.warn("hallucination 81", e))); } },
  // #82 (Jason, 2026-12-21; approved on the Player 2 previews): "It should feel like someone else took over their game."
  { n: 82, name: "Somebody else plays: Gary rolls up the screen and the character sheet; a king gives him a trophy", fight: "out", ok: garyCan, run() { hold(playGary().catch((e) => console.warn("hallucination 82", e))); } },
  // #83 (Jason, 2026-12-21; approved on the black cat previews)
  { n: 83, name: "A black cat knocks things off the map (it can be petted)", fight: "out", ok: catCan, run() { hold(playCat().catch((e) => console.warn("hallucination 83", e))); } },
  // #84 (Jason, 2026-12-21; approved on scanner-preview.html): police radio chatter until a fight starts or Settings
  // opens, then 4 more seconds that break up into static. *Dice windows don't stop it (it covers nothing).
  // #85 (Jason, 2026-12-21; approved on hurryup-preview.html).
  { n: 85, name: "\"It's about time\", then a stressful turn: HURRY UP, loud ticking, arrows, \"Finally!\" (nothing real changes)", fight: "in", ok: () => Boolean(combat.unit(mySeat())), run() { return playHurry().catch((e) => console.warn("hallucination 85", e)); } },
  { n: 84, name: "Police scanner chatter until a fight or Settings", fight: "out", ok: () => Boolean(sound.ready?.()) && Boolean(document.getElementById("settingsBtn")), run() {
    let opened = false;
    const btn = document.getElementById("settingsBtn"), seen = () => { opened = true; };
    btn.addEventListener("click", seen, true);
    hold(playScanner(() => opened || inFight()).catch((e) => console.warn("hallucination 84", e)).finally(() => btn.removeEventListener("click", seen, true)));
  } },
  // #64 (Jason, 2026-12-16; approved on the broken jingle preview): 30 s after the Network tab is opened, the title
  // screen's broken jingle plays 4 times, a glitch glyph flashing for every note
  { n: 64, name: "The title screen's broken jingle, 4 times", fight: "any", ok: () => Boolean(sound.ready?.()), run() { armBrokenJingle(); } },
  // #65 (Jason, 2026-12-16; approved on centipede-preview.html at 3× speed, 1.25× size): a centipede crawls across the
  // screen. *In and out of fights: it only covers a strip of the screen and taps go through it.
  { n: 65, name: "A centipede crawls across the screen", fight: "any", run() { return crawlCentipede(); } },
  // #66 (Jason, 2026-12-16; approved on housefly-preview.html at 2.25× speed, 2.25× size, 35% darker): a housefly lands,
  // walks, grooms and lingers, then flies off. *In and out of fights, like the centipede: small, and taps go through it.
  { n: 66, name: "A housefly lands on the screen and lingers", fight: "any", run() { return buzzAround(); } },
  // #86 (Jason, 2026-12-22; approved on ants-preview.html). *In and out of fights, like the other bugs.
  { n: 86, name: "Tiny ants crawl over the screen: one, then three, then dozens", fight: "any", run() { return antsMarch(); } },
  // #87 (Jason, 2026-12-22; approved on escape-preview.html): "It would trigger at the start if a new session." Its prizes are real.
  { n: 87, name: "A small video game, Vector: Escape the Network (its prizes are real)", fight: "out", ok: escapeReady, run() { hold(playEscape().catch((e) => console.warn("hallucination 87", e))); } },
  // #88 and #89 (Jason, 2026-12-22; approved on 096-preview.html). #89 only ever follows #88: it's never drawn from the pool.
  { n: 88, name: "096 crying in their profile picture (its maze comes the session after)", fight: "out", run() { return armCrying(); } },
  { n: 89, name: "A horror game: run from 096 (the Karma they find in it is real)", fight: "out", follows: 88, ok: mazeReady, run() { hold(playMaze().catch((e) => console.warn("hallucination 89", e))); } },
  // #90 (Jason, 2026-12-23; approved on "Stats Web Spider Preview.html"): the spider-legged head on the Stats view (INT 4).
  // It plays as they come to it; what it lowered stays low until they leave it. Explore Features shows the view for it.
  { n: 90, name: "The spider turns their Stats chart into a web and drags their numbers down (they're back once they leave it)", fight: "out", where: () => statsInView(), ok: () => (explore() ? Boolean(me()) : hasStatsView(me())) && !chartLies(), run() { return playWeb(webSpider, 5000); } },
  // #91 (Jason, 2026-12-23; approved on "Fly in the Web - slow fade.html"): the housefly in the same web. The stats stay true.
  { n: 91, name: "A fly gets caught in a web on their Stats chart, and the spider takes it", fight: "out", where: () => statsInView(), ok: () => (explore() ? Boolean(me()) : hasStatsView(me())) && !chartLies(), run() { return playWeb(webFly, 1000); } },
  // #92 (Jason, 2026-12-28; approved on "Hello Hallucination Preview 5.html"): it talks back. Only for someone who has seen #2
  // ("i see you"); what it gives and takes is real (engine/hello.js). Cut short before the end, it comes back another time.
  { n: 92, name: "A black screen says hello and talks with them (what it gives or takes is real)", fight: "out", ok: () => sawISeeYou(), run() { return playHello().catch((e) => console.warn("hallucination 92", e)); } },
  // #93 (Jason, 2026-12-28; approved on "Hexbert Hallucination Preview 2.html"): "anytime outside of combat, while the stats screen is not showing".
  { n: 93, name: "The map rises into an arcade board and a game plays itself on it (H*xbert)", fight: "out", ok: hexbertCan, run() { return playHexbert().catch((e) => console.warn("hallucination 93", e)); } },
  // #94 (Jason, 2026-12-28; approved on "Mimic Hallucination Preview.html"): the next tap on the Turn Puck, in a fight or not, wakes a
  // monster whose teeth are the HP marks; it snaps at the tap, spins around once, and is the puck again (ui/mimic.js).
  { n: 94, name: "The Turn Puck is a mimic: the next tap on it gets bitten at", fight: "any", ok: () => !mimicOn(), run() { armed.mimic = true; } },
  // #95 (Jason, 2026-12-28; approved on "Whiteboard Hallucination Preview.html"): the next picture from the GM they open, with somebody
  // else in the room: that player seems to draw on it, until "this isn't Sam", "it's you" (ui/impostor.js).
  { n: 95, name: "Somebody draws on the GM's picture with them: \"this isn't Sam\", \"it's you\"", fight: "any", run() {
    armed.board = true;
    if (explore()) openBoard({ sample: "assets/cover-notitle.jpg", file: { name: "Picture" }, color: HEX.test(me()?.color) ? me().color : "#4ade80" });
  } },
  // #96 (Jason, 2026-12-28; approved on "Glitch Hallucination Preview 5.html"): from the next menu they open, pieces of the old screen
  // stay behind; the fifth change shows the app's code, which glitches back into the app (ui/overlap.js).
  { n: 96, name: "Menus overlap wrongly, then the app shows its code and glitches back", fight: "out", run() { armed.overlap = true; } },
  // #67 (Jason, 2026-12-16; approved on spiderhead-preview.html): a black, red-eyed spider-legged head hides somewhere
  // on screen, seen only through the pinch magnifier; found, it stares, its eye twitches, it steps, then scuttles off.
  // *Only on touch screens (the magnifier needs two fingers); it stays until it's found (Jason, 2026-12-22: Change).
  // In and out of fights: it can't be seen without the lens, and taps go through it.
  // #68 (Jason, 2026-12-16; approved on reverence-glitch-preview.html): the next time they spend Reverence with room
  // for more (under 10), it glitches: +1 instead, and what they bought still happens, free. Real (engine/revglitch.js:
  // the GM's computer arms it; every spend goes through it). Nothing shows when it's armed.
  { n: 68, name: "Reverence glitch: their next spend gives +1 instead (real; the thing bought is free)", fight: "any", ok: () => Boolean(me()?.reverenceUnlocked && !me()?.revGlitch), run() {
    if (ROOM) { lobbyClient.armRevGlitch(); return; }
    const c = me(); if (!c) return false;
    c.revGlitch = Date.now();
  } },
  // #69 (Jason, 2026-12-16; approved on skull-flyby-preview.html): only for a Ghostwalker the skull (#47) has bitten.
  // It flies past their screen roaring, then past every other active PC's, one after another, each starting 1.45 s
  // before the last one's is over, each roar 3 semitones higher. The only hallucination other players see.
  { n: 69, name: "The skull flies past them, then past every other PC (shared)", fight: "any", ok: () => Boolean(me()?.skullBitten), run() {
    if (ROOM) lobbyClient.skullFlyBy();
    return skullFlyBy({ fromLeft: true, pitch: 1 }).catch((e) => console.warn("hallucination 69", e));
  } },
  { n: 67, name: "A spider-legged head hides where only the magnifier can see it", fight: "any", ok: () => canLens() && !headUp, run() { lensHead("lens-head", false, rememberLensHead); } },
  // #38 (was #65; Jason, 2026-12-16; approved on video-app-preview.html): a video app's start screen fills the screen; tapped, a
  // grey bar loads to 98%, unloads, static, an old TV turning off, a glitchy flash, normal. Covers the screen: out of fights.
  { n: 38, name: "A video app's start screen, then the TV turns off", fight: "out", run() { return leavable((signal) => videoApp({ sound, noFlash: noFlashOn(), signal }), { fight: true }); } },
  // #39 (was #66; Jason, 2026-12-16; approved on blood-preview.html at "4x speed"): blood seeps from the top right corner, its drips
  // merge, it takes over the screen right to left, then washes away (3 quick taps, or after 15 s). *Out of fights: it
  // hides the whole screen. Needs WebGL.
  { n: 39, name: "Blood floods the screen from the top right corner", fight: "out", ok: () => hasWebGL(), run() { return bloodFlow(); } },
  // #41 (was #67; Jason, 2026-12-16; approved on acid-preview.html): the app turns psychedelic for about 30 s, acid trip style.
  // *Out of fights: the wobble moves what you tap.
  { n: 41, name: "The app turns psychedelic, acid trip style", fight: "out", run() { return acidTrip({ calm: noFlashOn() }); } },
  // #73 (Jason, 2026-12-20; approved 2026-12-21 on jelly-preview.html): the next touch turns the screen into clear jelly;
  // scribbling wipes it away. *Out of fights: it hides the screen. It waits, unseen, until they touch (armJelly).
  { n: 73, name: "The screen turns to jelly until they scribble it away", fight: "out", ok: () => canJelly(), run() { armed.jelly = true; armJelly(); } },
  { n: 28, name: "A whisper through the fight music", fight: "in", run() { untilTapSound(() => whisper(6, "music"), 8000); } },
  { n: 29, name: "A dealer's real honesty", fight: "out", where: () => sheetOpen("equipment"), truth: true, ok: () => Object.keys(intel()?.dealers || {}).length > 0, run() {
    const [name, honesty] = pick(Object.entries(intel().dealers));
    showTab("equipment");
    sheetPatch("h29", "equipment", (body) => bmLine(body, `@${esc(name)} <span class="ge-glitchy">[${esc(honesty.toLowerCase())}]</span>`));
    untilTap(() => endSheetPatch("h29"));
  } },
  { n: 30, name: "One of your secret Network ratings", fight: "out", where: () => sheetOpen("network"), truth: true, ok: () => Object.keys(intel()?.ratings || {}).length > 0, run() {
    const [key, value] = pick(Object.entries(intel().ratings));
    const label = [...NETWORK_STATS, ELIMINATION].find((s) => s.key === key)?.label || key;
    showTab("network");
    sheetPatch("h30", "network", (body) => {
      const at = body.querySelector(".np-score") || body.querySelector(".np-card");
      if (!at) return;
      const line = document.createElement("div");
      line.className = "ge-line ge-glitchy"; line.textContent = `${label.toUpperCase()}: ${value}`;
      at.after(line);
    });
    untilTap(() => endSheetPatch("h30"));
  } },
  // (The old #31, an enemy's Threshold, is gone: Jason, 2026-12-20. The fight's history already shows it on every hit.)
  { n: 32, name: "Every Network task: \"Kill [character]\"", fight: "out", where: () => sheetOpen("network"), ok: () => myTasks().length > 0 || explore() || testing(), run() {
    const others = partyNames();
    const who = others.length ? pick(others) : me()?.name || "yourself";
    showTab("network");
    sheetPatch("h32", "network", (body) => body.querySelectorAll(".nw-teaser").forEach((p) => { p.textContent = `Kill ${who}`; p.dataset.text = `Kill ${who}`; }));
    onNextTap(() => setTimeout(() => endSheetPatch("h32"), 0));
  } },
  { n: 33, name: "Every Attribute renamed for 4 minutes", fight: "out", where: () => sheetOpen("attributes"), run() {
    const names = renamer();
    document.body.classList.add("ge-renamed");
    ensure("h33", names.apply);
    return new Promise((over) => later(() => { unensure("h33"); names.undo(); document.body.classList.remove("ge-renamed"); over(); }, RENAMED_MS));
  } },
  { n: 34, name: "A Black Market order's real fate", fight: "out", where: () => sheetOpen("equipment"), truth: true, ok: () => liveFates().length > 0, run() {
    const [order, fate] = pick(liveFates());
    showTab("equipment");
    sheetPatch("h34", "equipment", (body) => bmLine(body, `[${esc(order.name)}] <span class="ge-glitchy">${esc(fate)}</span>`));
    untilTap(() => endSheetPatch("h34"));
  } },
  { n: 35, name: "Vector Score 0%: completely predictable", fight: "out", run() { armPredictable(); } },
  { n: 36, name: "A Black Market task: kill another PC", fight: "out", ok: () => targets().length > 0, run() { armKillTask(); } },
  // (The old #37, who acts next, is gone too: Jason, 2026-12-20. Everyone sees the Decision meters on the Turn Puck.)
  { n: 40, name: "Banner: the GM's next chapter title", fight: "out", where: () => cartMartOpen(), truth: true, ok: () => Boolean(intel()?.chapter), run() {
    shopForBanner("h40");
    heroBanner("h40", `COMING UP · ${intel().chapter}`);
    untilTap(() => endHero("h40"));
  } },
  { n: 42, name: "Wobble Toast (a different game)", fight: "out", run() { wobbleToast(); } },
  { n: 43, name: "The map's hexes bob wildly", fight: "in", run() {
    (map?.cells || []).forEach(({ cell }) => { cell.style.setProperty("--d", `${(0.25 + Math.random() * 0.5).toFixed(2)}s`); cell.style.setProperty("--a", `${4 + Math.floor(Math.random() * 12)}px`); });
    document.body.classList.add("ge-bob");
    untilTap(() => document.body.classList.remove("ge-bob"));
  } },
  { n: 44, name: "\"Reformatting phone memory\"", fight: "out", async run() {
    const ov = overlay("format", `<div style="font-size:40px">⟳</div><div style="font-weight:600">Reformatting phone memory…</div><div class="bar"><i></i></div><div data-p>0%</div><small style="color:#666">Do not turn off your device.</small>`); clearable(ov);
    for (let p = 0; p <= 100 && ov.isConnected; p += 1 + Math.floor(Math.random() * 4)) { ov.querySelector(".bar i").style.width = `${p}%`; ov.querySelector("[data-p]").textContent = `${p}%`; await wait(90); }
    ov.querySelector(".bar i").style.width = "100%"; ov.querySelector("[data-p]").textContent = "100%"; await wait(700); if (!ov.isConnected) return; await tapped(); ov.remove();
  } },
  { n: 45, name: "Fake ads along the bottom", fight: "out", async run() {
    const ADS = [
      ["toast", "🍞 WOBBLE TOAST", "99% of players can't pass fork 10! Can YOU? PLAY FREE"],
      ["mush", "🍄 Mushroom Merge Kingdom", "Merge mushrooms, build an empire! Install now"],
      ["virus", "⚠ 847 VIRUSES FOUND on your phone!", "Tap to clean"],
    ];
    for (const [cls, title, text] of ADS) {
      const ad = document.createElement("div");
      ad.className = `ge-ad ${cls}`; ad.innerHTML = `${esc(title)}<small>${esc(text)}</small><button class="x" type="button" aria-label="Close">×</button>`;
      document.body.append(ad);
      await tapped(); // each one stays until a tap (the × or anywhere)
      ad.remove();
    }
  } },
  { n: 46, name: "\"Your Vector Trial has ended\" ($86.99)", fight: "out", run() {
    const ov = overlay("modal trial", `<div class="card"><h3>Your Vector Trial has ended.</h3><p>Please purchase the full experience at the app store.</p><div class="price">Price: $86.99</div>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-x>Not now</button><button type="button" class="buy" data-x>Purchase</button></div></div>`); clearable(ov);
    // Jason (2026-12-07): "thank you for your order!" as if it went through (nothing is bought), and "clicking
    // anywhere on the trial activates the fake purchase" (Not now and the dark around it too).
    let bought = false;
    ov.addEventListener("click", () => {
      if (bought) return;
      bought = true;
      ov.querySelector(".card").innerHTML = `<h3>Thank you for your order!</h3><p>Your purchase is complete.</p>`;
      later(() => ov.remove(), 2500);
    });
  } },
];
// Stable ids (for previews and saved references) and short names for menus. `name` above is the
// longer line the GM's Inbox gets.
const IDS = {
  1: ["inbox-death", "Death message"], 2: ["black-screen", "I see you"], 3: ["upside-down", "Upside down"], 4: ["dead-buttons", "Dead buttons"],
  5: ["whispers", "Whispers"], 6: ["reversed-text", "Reversed text"], 7: ["glitch-delivery", "Glitched delivery"], 8: ["clock-race", "Clock race"],
  9: ["black-and-white", "Black and white"], 10: ["fake-gm-menu", "Fake GM menu"], 11: ["tabs-shuffled", "Tabs shuffled"], 12: ["title-your-name", "Your name as title"],
  13: ["red-tint", "Red tint"], 14: ["intro-blips", "Intro blips"], 15: ["name-swap", "Someone else's sheet"], 16: ["money-zero", "Money reads 0"],
  17: ["badge-99", "Inbox badge 99"], 18: ["dice-1d4", "Every die 1d4"], 19: ["abilities-20-min", "20-minute Abilities"], 20: ["no-skill", "No skill"],
  21: ["wake-up-banner", "Wake-up banner"], 22: ["crit-fail-storm", "Critical Fail ×5"], 23: ["dice-all-ones", "Dice all 1s"], 24: ["blue-screen", "Blue screen"],
  25: ["pathetic", "Pathetic!"], 26: ["seven-digit-hit", "7-digit hit"], 27: ["phantom-enemy", "Phantom enemy"], 28: ["fight-whisper", "Fight whisper"],
  29: ["dealer-honesty", "Dealer's honesty"], 30: ["network-rating", "Secret rating"], 31: ["fake-delete", "Delete your character"], 32: ["kill-tasks", "Kill tasks"],
  33: ["renamed-attributes", "Renamed Attributes"], 34: ["order-fate", "Order's fate"], 35: ["predictable", "Completely predictable"], 36: ["kill-task", "Kill task"],
  37: ["burger", "Cheeseburger puck"], 38: ["video-app", "Video app"], 39: ["blood", "Blood"], 40: ["chapter-banner", "Next chapter banner"], 41: ["acid-trip", "Psychedelic colors"], 42: ["wobble-toast", "Wobble Toast"], 43: ["bobbing-hexes", "Bobbing hexes"],
  44: ["reformatting", "Reformatting"], 45: ["fake-ads", "Fake ads"], 46: ["trial-ended", "Trial ended"], 47: ["skull", "The skull"], 54: ["scarecrow", "The scarecrow"], 48: ["away-app", "Away: a different app"], 49: ["cracked-screen", "Away: cracked screen"], 50: ["incoming-call", "Incoming call"], 51: ["phone-alert", "Phone alert"], 52: ["jumpscare", "Jumpscare"], 53: ["deceased-id", "Deceased ID"],
  93: ["hexbert", "H*xbert"], 94: ["mimic", "The Mimic"], 95: ["impostor", "Whiteboard impostor"], 96: ["overlap", "Overlapping screens"],
  92: ["hello-talk", "Hello, [player name]"],
  55: ["settings-glitch", "Settings glitch"], 56: ["bug", "A tiny bug"], 57: ["self-message", "Message from yourself"], 58: ["mystery-item", "??? item"],
  59: ["countdown", "Countdown"], 60: ["mirror", "Mirror"], 61: ["game-ad", "Game ad"], 62: ["card-access", "Credit card"], 63: ["notification-ping", "Notification sound"], 64: ["broken-jingle", "Broken jingle"], 84: ["police-scanner", "Police scanner"], 65: ["centipede", "Centipede"], 66: ["housefly", "Housefly"], 67: ["lens-head", "Head in the lens"], 68: ["reverence-glitch", "Reverence glitch"], 69: ["skull-flyby", "The skull flies past everyone"], 70: ["emergency-alert", "Emergency alert"], 71: ["fake-death", "Fake backstory death"], 72: ["low-battery", "Dead battery"], 73: ["jelly", "Jelly screen"], 74: ["hello", "Hello?"], 75: ["misfortune", "Wheel of misfortune"], 76: ["extra-die", "The extra die"], 77: ["helpful-bullet", "Helpful bullet"], 78: ["drone-swarm", "Drone swarm"], 79: ["lens-escape", "It gets out of the lens"], 80: ["claw-machine", "Claw machine"], 81: ["cosmos", "You feel the cosmos!"], 82: ["player-2", "Player 2"], 83: ["black-cat", "The black cat"], 85: ["stressful-turn", "The stressful turn"], 86: ["ants", "Ants"], 87: ["escape", "Escape the Network"], 88: ["crying-096", "096 is crying"], 89: ["maze-096", "The 096 maze"], 90: ["web-spider", "Spider on the Stats web"], 91: ["web-fly", "Fly in the Stats web"],
};
for (const h of H) { const [id, short] = IDS[h.n]; h.id = id; h.short = short; h.gmName = h.name; h.name = short; h.kind = kindOf(h.n); }
// [{ id, n, name (short), gmName (the GM's Inbox line), fight: "in" | "out" | "any", truth }]
export const HALLUCINATIONS = H;

function liveFates() { const c = me(), f = intel()?.fates || {}, real = (c?.bmOrders || []).filter((o) => o.status !== "done" && f[o.id]).map((o) => [o, f[o.id]]); return real.length || !testing() ? real : [[{ name: "Sample order" }, FATE_TEXT.fake]]; }
// The Network tasks on this device (Explore Features keeps them on the fighter itself).
const myTasks = () => (ROOM ? me()?.net?.tasks : me()?.netTasks) || [];

// Cart Mart's banner (#21, #40).
// plain: it looks exactly like a real Cart Mart banner (Jason, 2026-12-06, for #21); otherwise a dark glitchy one.
function heroBanner(key, text, { tapToEnd = false, plain = false, sub = "" } = {}) {
  ensure(key, () => {
    const hero = document.querySelector(".cm-app .cm-hero");
    if (!hero || hero.dataset.ge === key) return;
    hero.dataset.ge = key;
    hero.dataset.real = hero.innerHTML;
    if (!plain) hero.classList.add("ge-dark");
    hero.innerHTML = plain ? `<b>${esc(text)}</b><span>${esc(sub) || "&nbsp;"}</span>` : `<b class="ge-glitchy">${esc(text)}</b><span>&nbsp;</span>`;
  });
  // Tapping the banner turns it back into a normal one at once (and does nothing else).
  if (tapToEnd) {
    const tap = (ev) => { if (ev.target.closest?.(".cm-hero")) { ev.stopPropagation(); endHero(key); } else if (ensures.has(key) && cartMartOpen()) onNextTap(tap); else unensure(key); };
    onNextTap(tap);
  }
}
// Opens Cart Mart for its banner; a fight that starts puts both away (only if the shop was opened for it).
function shopForBanner(key) {
  if (cartMartOpen()) return;
  openShop();
  setTimeout(() => onMakeWay(() => { endHero(key); closeCartMart(); }, { dice: false, fight: true, alive: () => ensures.has(key) }), 0);
}
function endHero(key) {
  unensure(key);
  const hero = document.querySelector(`.cm-app .cm-hero[data-ge="${key}"]`);
  if (hero) { hero.innerHTML = hero.dataset.real || ""; delete hero.dataset.ge; hero.classList.remove("ge-dark"); }
}

// #27: a copy of a real enemy's token stands on an empty hex for a few seconds.
function phantom() {
  const en = pick(enemies());
  const real = tokenEl(en.id);
  if (!real || !map?.cells) return false;
  const taken = new Set(combat.state.units.filter((u) => u.pos).map((u) => JSON.stringify(combat.hexOf(u))));
  const near = map.cells.filter(({ hex, poly }) => !taken.has(JSON.stringify(hex)) && (() => { const r = poly.getBoundingClientRect(); return r.width > 0 && r.top > 40 && r.bottom < innerHeight - 40 && r.left > 0 && r.right < innerWidth; })());
  if (!near.length) return false;
  const { hex } = pick(near);
  const c = hexCenter(board, hex);
  const clone = real.cloneNode(true);
  clone.removeAttribute("data-unit");
  clone.classList.add("ge-phantom");
  clone.setAttribute("transform", (real.getAttribute("transform") || "").replace(/translate\([^)]*\)/, `translate(${c.x.toFixed(2)} ${c.y.toFixed(2)})`));
  real.parentNode.append(clone);
  untilTap(() => clone.remove());
  return true;
}

// ------------------------------------------------------------ Wobble Toast ---
// #42 (Jason: "not related to Vector at all"): its own bright cartoon game.
function wobbleToast() {
  const W = Math.min(innerWidth, 520), H = innerHeight;
  const ov = overlay("toastgame", `<canvas width="${W}" height="${H}"></canvas>`);
  const cv = ov.querySelector("canvas"), g = cv.getContext("2d");
  clearable(ov, () => cancelAnimationFrame(raf));
  let state = "title", y = H * 0.43, vy = 0, x0 = 0, score = 0, started = 0, raf = 0, ended = false;
  const forks = [];
  const GAP = Math.max(190, H * 0.27);
  const flap = () => { vy = -7.2; tone(880, 0, 0.08, "triangle", 0.08); };
  ov.addEventListener("click", () => {
    if (state === "title") { state = "play"; started = performance.now(); for (let i = 0; i < 4; i++) forks.push({ x: W + 70 + i * 200, gap: GAP / 2 + 60 + Math.random() * (H - GAP - 180) }); }
    if (state === "play") flap();
  });
  function drawToast(cx, cy, tilt) {
    g.save(); g.translate(cx, cy); g.rotate(tilt);
    g.fillStyle = "#b5651d"; g.beginPath(); g.roundRect(-26, -24, 52, 50, 14); g.fill();
    g.fillStyle = "#f6d28b"; g.beginPath(); g.roundRect(-20, -17, 40, 37, 10); g.fill();
    g.fillStyle = "#3b2414"; g.beginPath(); g.arc(-8, -3, 3.5, 0, 7); g.arc(8, -3, 3.5, 0, 7); g.fill();
    g.strokeStyle = "#3b2414"; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 5, 6, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = "#ffe066"; g.fillRect(-12, -30, 24, 8); // butter
    g.restore();
  }
  function drawFork(x, gapY) {
    g.fillStyle = "#c9d3dc";
    g.fillRect(x + 22, 0, 16, Math.max(0, gapY - GAP / 2 - 60));
    for (let t = 0; t < 4; t++) g.fillRect(x + 4 + t * 14, gapY - GAP / 2 - 70, 8, 70);
    g.fillRect(x, gapY - GAP / 2 - 80, 60, 16);
    const by = gapY + GAP / 2;
    for (let t = 0; t < 4; t++) g.fillRect(x + 4 + t * 14, by, 8, 70);
    g.fillRect(x, by + 64, 60, 16);
    g.fillRect(x + 22, by + 78, 16, H - by);
  }
  function frame(now) {
    if (!ov.isConnected) return;
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#7fd3ff"); sky.addColorStop(1, "#d6f3ff"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    x0 = (x0 + (state === "play" ? 2.2 : 0.6)) % W;
    g.fillStyle = "#ffffffd0";
    for (let i = 0; i < 4; i++) { const cx = ((i * 140 - x0 * 0.4) % (W + 120) + W + 120) % (W + 120) - 60; g.beginPath(); g.arc(cx, 90 + (i * 37) % 80, 26, 0, 7); g.arc(cx + 24, 84 + (i * 37) % 80, 20, 0, 7); g.arc(cx - 22, 92 + (i * 37) % 80, 18, 0, 7); g.fill(); }
    g.fillStyle = "#7ed957"; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, H - 60 - 14 * Math.sin((x + x0) / 40)); g.lineTo(W, H); g.fill();
    if (state === "title") {
      drawToast(W / 2, H * 0.43 + Math.sin(now / 250) * 10, Math.sin(now / 400) * 0.2);
      g.textAlign = "center"; g.fillStyle = "#ff7a1a"; g.strokeStyle = "#5a2a00"; g.lineWidth = 6;
      g.font = "900 54px 'Trebuchet MS', 'Comic Sans MS', system-ui"; g.strokeText("WOBBLE", W / 2, H * 0.22); g.fillText("WOBBLE", W / 2, H * 0.22);
      g.fillStyle = "#ffd23f"; g.strokeText("TOAST", W / 2, H * 0.22 + 58); g.fillText("TOAST", W / 2, H * 0.22 + 58);
      g.fillStyle = "#1d3b6b"; g.font = "700 20px 'Trebuchet MS', system-ui"; g.fillText("tap to flap!", W / 2, H * 0.58);
    } else {
      vy += 0.42; y += vy;
      for (const f of forks) { f.x -= 3; if (f.x < -70) { f.x += 800; f.gap = GAP / 2 + 60 + Math.random() * (H - GAP - 180); score += 1; tone(1320, 0, 0.06, "sine", 0.06); } drawFork(f.x, f.gap); }
      drawToast(110, y, Math.max(-0.5, Math.min(1, vy / 10)));
      const hit = forks.some((f) => f.x < 136 && f.x + 60 > 84 && (y - 24 < f.gap - GAP / 2 || y + 26 > f.gap + GAP / 2)) || y > H - 70 || y < -40;
      g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#1d3b6b"; g.lineWidth = 6; g.font = "900 48px 'Trebuchet MS', system-ui";
      g.strokeText(String(score), W / 2, 90); g.fillText(String(score), W / 2, 90);
      if (hit && state === "play") { state = "dead"; tone(160, 0, 0.4, "sawtooth", 0.15); }
      if (state === "dead") { g.fillStyle = "#e67e22"; g.strokeText("TOASTED!", W / 2, H / 2); g.fillText("TOASTED!", W / 2, H / 2); }
      if ((state === "dead" || now - started > 8000) && !ended) { ended = true; later(() => { cancelAnimationFrame(raf); ov.style.transition = "opacity .5s"; ov.style.opacity = "0"; later(() => ov.remove(), 500); }, 1200); }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  // Nobody taps: it goes away by itself.
}

// ------------------------------------------------------------ playing one ---
// Jason (2026-12-17): "a lot of the hallucinations overlap" (the countdown, then the emergency alert at once; the
// credit card popup over "I SEE YOU"). The next one waits while any is still on screen: its overlay, the extra batch's
// screens, the crawling canvases, the upside-down or grey page, or an unfinished one that runs on its own time.
// Jason (2026-12-21): waits count too, for as long as they last ("one currently active hallucination"), and only black
// and white may overlap. So one is active (ui/ghostslot.js) from the moment it starts until all of it is over: its
// screens, its timers, a tap it waits for, a changed screen. One that still waits for its moment ("the next time you
// open Settings") shows nothing and takes no slot; if its moment comes while another is active, it waits for the next.
const ON_SCREEN = ".fd-layer, .hp-layer, .ge-ov, .ge-pop, .hx-bug, .hx-count, .hx-up, .hx-perm-back, .hx-ad, html.ge-upside, html.hx-mirror";
function activeNow() {
  if (deadTaps || armed.onesRolling || timers.size || hooks.some((h) => !h.free) || [...ensures.keys()].some((k) => !dormant.has(k))) return true;
  if (sheetOpen("equipment") && sheetBody()?.querySelector("[data-hx-item]")) return true;
  if (sheetOpen("network") && sheetBody()?.querySelector("[data-ge-kill]")) return true;
  if (fakeAppShowing() || crackShowing() || callShowing() || alertShowing() || jumpscareShowing() || emergencyShowing() || fakeDeathShowing() || lowBatteryShowing()) return true;
  if (document.querySelector(ON_SCREEN)) return true;
  return [...document.body.children].some((e) => e.tagName === "CANVAS" && e.style.zIndex === "9850");
}
setProbe(activeNow);
// #23: the dice turn to 1 on the next throw, unless another one is active or has that throw (#76, #25).
function stepOnes() {
  const rolling = !($("diceRollShell")?.hidden ?? true);
  if (armed.onesReady && !roller.showOnes) { armed.onesReady = false; armed.ones = false; armed.onesRolling = true; } // thrown
  if (armed.onesRolling && !rolling) armed.onesRolling = false;
  if (!armed.ones || rolling) return;
  armed.onesReady = roller.showOnes = !slotTaken() && !(me()?.extraDie && !inFight()) && !(armed.pathetic && inFight());
}
function play(h, { forced = false } = {}) {
  if (h.fight === "out" && inFight() && !forced) return false;
  if (h.kind === "change" && !forced) return hide(h);
  const again = Boolean((h.id === "escape" && clock?.escape?.id) || (h.id === "maze-096" && clock?.maze?.id)); // a game, carrying on after it was cut short
  let result;
  try { result = h.run(); } catch (e) { console.warn("hallucination", h.n, e); return false; }
  if (result === false) return false;
  // One that runs on its own time (a Promise): active until it's over.
  if (typeof result?.then === "function") hold(result);
  // (A question mark that came back after being ignored was already reported; so was a game.)
  const told = !forced && clock?.told?.includes(h.id);
  if (told) clock.told = clock.told.filter((id) => id !== h.id);
  if (!forced && !again && !told && !clock?.ignored?.[h.id]) tellGM(h);
  return true;
}
// The GM's quiet Inbox line (a real room only).
function tellGM(h) {
  countSeen(h.id);
  if (h.n === 2 && clock) clock.sawTwo = true;
  const by = clock?.from?.[h.id]; // whose Solar Eclipse sent it
  if (by) delete clock.from[h.id];
  if (ROOM && lobbyClient) lobbyClient.hallucinated(h.gmName, Boolean(h.truth), by);
}

// ------------------------------------------------------------ change ---
// The Change ones (Jason, 2026-12-22: "trigger right away but wont immediately show themselves until the player clicks
// something (like their inbox)"). Out of sight they aren't active: others play, and several can be hidden at once. They're
// kept in clock.hidden, so a reload hides them again. The GM's line comes when one is found.
// - where(): the screen it's on. It shows the next time the player goes there*, unless something else is active (then the
//   time after that). Without one, it hides itself (the Inbox messages, the Network ID, the ??? item, the heads).
const ARRIVE_MS = 700; // (the last tab's own hallucination may still be letting go)
const unseen = new Set();
function hide(h) {
  if (unseen.has(h.id)) return true;
  unseen.add(h.id);
  if (!h.where) { if (h.run() === false) { unseen.delete(h.id); return false; } }
  else lieInWait(h);
  if (clock && !(clock.hidden ||= []).includes(h.id)) clock.hidden.push(h.id);
  return true;
}
function lieInWait(h) {
  const key = `wait-${h.id}`;
  let left = !h.where(), at = 0;
  dormant.add(key);
  ensure(key, () => {
    if (!h.where()) { left = true; at = 0; return; }
    if (!left) return;
    at ||= Date.now();
    if (testing() ? Date.now() - lastPlayAt < TEST_GAP_MS : false) return;
    if (Date.now() - at > ARRIVE_MS && !testing()) { left = false; return; } // only as they get there: nothing pops in later
    if (slotTaken() || mustGo() || !canPlay(h)) return;
    unensure(key);
    let result;
    try { result = h.run(); } catch (e) { console.warn("hallucination", h.n, e); }
    if (result === false) { setTimeout(() => lieInWait(h), 0); return; }
    if (typeof result?.then === "function") hold(result);
    testNow = h.id;
    found(h.id);
  });
}
function found(id) {
  if (!unseen.delete(id)) return; // (a preview)
  testNow = id;
  if (clock?.hidden) { clock.hidden = clock.hidden.filter((x) => x !== id); saveClock(); }
  tellGM(byId(id));
}
// An Inbox message (#1, #57): only while the Inbox is open and nothing else is active, one of them at a time.
function inboxTurn(key, mine, id) {
  if (!$("inboxPanel")?.classList.contains("open")) { dormant.add(key); document.querySelectorAll(mine).forEach((n) => n.remove()); return false; }
  if (!document.querySelector(`#inboxMessages ${mine}`) && dormant.has(key) && slotTaken()) return false;
  dormant.delete(key);
  found(id);
  return true;
}

// Play one by its id right now, ignoring the timer, Null, Ghost Eyes and where it may normally play
// (for previews, e.g. Explore Features' Animations tab). character: whose sheet/data it uses
// (default: the fighter on screen). chapter: the GM's next chapter title for #40 (Explore Features has no Script).
// No GM Inbox line. Resolves { ok, reason }.
export async function playHallucination(id, { character = null, chapter = "" } = {}) {
  const h = H.find((x) => x.id === id || x.n === Number(id));
  if (!h) return { ok: false, reason: "unknown hallucination" };
  previewCharacter = character;
  previewStory = chapter ? { chapters: [{ id: "now", name: "" }, { id: "next", name: chapter }], active: "now" } : null;
  if (!started) startHallucinations();
  lastInput = Date.now(); // a preview counts as being here
  const ok = play(h, { forced: true });
  return ok ? { ok: true } : { ok: false, reason: h.fight === "in" && !inFight() ? "needs a running fight" : "nothing real to show here" };
}
const canPlay = (h) => { try { return !h.ok || Boolean(h.ok()); } catch { return false; } };

// ------------------------------------------------------------ the clock ---
// Jason, 2026-12-15: "its important that all hallucinations have an equal chance to be selected, and after they've
// been picked, they will always activate at some point." Each one that comes due is picked at once from all of them
// (pickLeastSeen: one of those this phone has shown the least, in any campaign) and waits in the queue (clock.queue, no limit) until it can play:
// - out of a fight, page showing, nothing in the way: one at a time, oldest first. A pile-up (from time away) plays
//   the first at once, the 2nd 5 s later, then 10, then 20, then 40 s apart for the rest (Jason, 2026-12-16: "the 2nd
//   shows up after 5 seconds, then 10, then 20, then 40 for the rest"; they were 1.5 s apart);
// - in a fight: one picked during this fight plays at once; ones saved from before play at a random moment
//   (about one a minute each), and any still waiting when it ends carry over to the next fight;
// - by category (KINDS in engine/hallucinations.js; Jason, 2026-12-22): once the player is away (no touch for 3 minutes, out
//   of a fight) the Wake ones can start and the Waits ones can't, until 5 s after the next touch. A Change one hides at once;
// - the scarecrow (#54): picked in practice it plays at once; saved, it plays on the next hit on the Training Dummy;
// - one that needs something real to show (ok()) waits until it's there, however long.
let clock = null, clockKey = "", lastPlayAt = 0;
const RUN_GAPS_MS = [5000, 10000, 20000]; // after the 1st, 2nd and 3rd of a run...
const GAP_MS = 40000;                     // ...then 40 s for the rest
const NEWBIE_GAP_MS = 5000;               // the Newbie Room: always 5 s
let runPlayed = 0; // how many have played since nothing was left to play (a new run starts at once)
const FIGHT_EACH_MS = 60000;  // a saved one in a fight: about once a minute each
// The ones that wait for their own moment now. (#64 too, until its visit to the Network tab.)
const armedNow = () => H.filter((h) => (h.n === 64 ? ensures.has("h64") : ARMED[h.n] && armed[ARMED[h.n]]) && !clock?.queue.includes(h.id)).map((h) => h.id);
const byId = (id) => H.find((h) => h.id === id);
function loadClock(key) {
  try {
    const c = { ...newGhostClock(), ...JSON.parse(localStorage.getItem(key) || "null") };
    if (Array.isArray(c.queue)) c.queue = c.queue.filter(byId); // one that has since been removed doesn't wait forever
    c.hidden = (Array.isArray(c.hidden) ? c.hidden : []).filter(byId);
    return c;
  } catch { return newGhostClock(); }
}
// One that isn't simple, too early in the campaign (tooEarly in engine/hallucinations.js): never picked, and one already waiting or hidden goes on waiting, out of
// sight. (The Newbie Room and the previews play everything.)
const locked = (h) => !lobbyClient?.newbie && tooEarly(h?.n, { session: lobbyClient?.clock?.session, milestone: characterMilestones(me()) });
// What this phone has shown, in every campaign: { id: times } (Jason, 2026-12-22). *The Newbie Room and previews don't count.
const SEEN_KEY = "vector.hallucinationsSeen";
let seenHere = null; // (storage blocked: at least while the page is open)
function seen() {
  try {
    const s = JSON.parse(localStorage.getItem(SEEN_KEY) || "null");
    if (s && typeof s === "object") return (seenHere = s);
    if (seenHere) return seenHere;
    const clocks = Object.keys(localStorage).filter((k) => k.startsWith("vector.ghostClock.")).map((k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } });
    seenHere = seenFromClocks(clocks);
    localStorage.setItem(SEEN_KEY, JSON.stringify(seenHere));
  } catch { /* storage blocked */ }
  return (seenHere ||= {});
}
function countSeen(id) {
  if (!ROOM || lobbyClient?.newbie) return;
  const s = seen(); s[id] = (Number(s[id]) || 0) + 1;
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}
let picking = []; // (several can come due in one go)
const pickNext = () => {
  const id = pickLeastSeen(H.filter((h) => !h.follows && !locked(h)).filter((h) => h.n !== 92 || sawISeeYou()).map((h) => h.id), seen(), [...clock.queue, ...unseen, ...picking]);
  if (id) picking.push(id);
  return id;
};
// Solar Eclipse (engine/eclipse.js). asked: the ones being offered to the others now (id -> key); they don't play until the answer.
// gifts: sent to this phone, joining the queue at the next tick. This player is never told.
const asked = new Map(), gifts = [];
function giveAway(id) {
  if (asked.has(id) || !lobbyClient || lobbyClient.gmOnline === false) return;
  const key = `${lobbyClient.playerId}-${Date.now().toString(36)}-${id}`;
  const stay = () => { if (asked.get(id) === key) asked.delete(id); };
  asked.set(id, key);
  setTimeout(stay, ECLIPSE.waitMs); // no answer: it stays
  lobbyClient.ghostNow({ type: "ghost-send", key, id }).catch(stay);
}
// The ones that need something of the player's own (Ghost Eyes' hidden information, the Stats view, two fingers...). The rest wait for their moment.
const NEEDS_THEIRS = [29, 30, 32, 34, 36, 39, 40, 67, 68, 69, 79, 90, 91, 92, 93];
function couldHave(id) {
  const c = me(), h = byId(id);
  if (!c || c.deceased || !h || locked(h) || unseen.has(id) || clock?.queue.includes(id) || gifts.some((g) => g.id === id)) return false;
  if (h.n === 81 && insightTier(c) < COSMOS_INSIGHTS) return false;
  return !NEEDS_THEIRS.includes(h.n) || canPlay(h);
}
export function ghostSent(msg) {
  if (msg.type === "ghost-offer") lobbyClient?.ghostNow({ type: "ghost-answer", key: msg.key, ok: couldHave(msg.id) }).catch(() => {});
  else if (msg.type === "ghost-take") { if (byId(msg.id)) gifts.push({ id: msg.id, by: msg.by }); }
  else if (msg.type === "ghost-result") { asked.delete(msg.id); if (msg.sent && clock) { take(msg.id); saveClock(); } }
}
let savedAt = 0;
function tickClock() {
  if (!ROOM) return;
  const c = me();
  if (!c || !hallucinates(c) || !lobbyClient) return;
  const key = `vector.ghostClock.${lobbyClient.code}.${c.id}`;
  if (key !== clockKey) { clockKey = key; clock = loadClock(key);
    for (const id of clock.hidden.filter((x) => locked(byId(x)))) { clock.hidden = clock.hidden.filter((x) => x !== id); if (!clock.queue?.includes(id)) (clock.queue ||= []).push(id); }
    for (const id of clock.hidden) hide(byId(id));
    for (const id of (clock.armed || []).filter(byId)) if (!clock.queue.includes(id)) { clock.queue.push(id); (clock.told ||= []).push(id); }
    clock.armed = []; }
  const before = JSON.stringify(clock);
  const waiting = armedNow();
  if (JSON.stringify(waiting) !== JSON.stringify(clock.armed || [])) { clock.armed = waiting; saveClock(); }
  for (const g of gifts.splice(0)) if (!clock.queue.includes(g.id)) { clock.queue.push(g.id); (clock.from ||= {})[g.id] = g.by; }
  const eyes = hasGhostEyes(c), nul = eyes ? attributeRating(c, "NUL") : 1; // (without them: only what is sent)
  const test = testing();
  if (test) fillTest();
  const fresh = test ? [] : tickGhostQueue(clock, { playMs: eyes ? lobbyClient.realPlayMs ?? lobbyClient.clockMs : null, nul, penalty: ghostPenalty(c, nul), pick: () => pickNext() });
  picking = [];
  for (const id of fresh) if (eclipsed(c)) giveAway(id);
  if (clock.queue.includes("cosmos")) {
    const was = JSON.stringify(clock.cosmos);
    clock.cosmos = watchMilestone(clock.cosmos, { pending: (c.pendingMilestones || []).map((m) => m.n), tier: insightTier(c) });
    if (JSON.stringify(clock.cosmos) !== was) saveClock();
  }
  if (clock.queue.includes("escape") && lobbyClient.clock) { // #87: the next Begin Session
    const was = JSON.stringify(clock.escape);
    clock.escape = watchSession(clock.escape, lobbyClient.clock.session);
    if (locked(byId("escape"))) clock.escape.due = false; // too early: the first Begin Session once it's allowed
    if (JSON.stringify(clock.escape) !== was) saveClock();
  }
  if (clock.queue.includes("maze-096") && lobbyClient.clock) { // #89: the same; if both games are waiting, #87 lets it go first and waits for the session after
    const was = JSON.stringify([clock.maze, clock.escape]);
    clock.maze = watchSession(clock.maze, lobbyClient.clock.session);
    if (locked(byId("maze-096"))) clock.maze.due = false;
    if (clock.maze.due && clock.escape?.due && !clock.escape.id) clock.escape = { ...clock.escape, due: false };
    if (JSON.stringify([clock.maze, clock.escape]) !== was) saveClock();
  }
  if (test) { testTick(); return; }
  // The scarecrow, picked while practising: at once.
  if (fresh.includes("scarecrow") && !asked.has("scarecrow") && inPractice() && !slotTaken() && playScarecrow()) { take("scarecrow"); logScarecrow(); }
  drain(fresh);
  listenForDummy();
  if ((fresh.length || Date.now() - savedAt > 5000) && JSON.stringify(clock) !== before) saveClock();
}
// A saved scarecrow: it plays when the player hits the Training Dummy in practice.
function listenForDummy() {
  if (clock.queue.includes("scarecrow") && inPractice()) { try { practiceFrame().contentWindow.vectorOnDummyHit = scarecrowOnHit; } catch { /* not loaded yet */ } }
}
// "Test all Hallucinations" (the Newbie Room; Jason, 2026-12-28): "have a 0.5 second wait period between hallucinations, and have
// the most possible "waiting" as the app allows. Make sure that all of them are capable of playing. After 2 seconds, if zero
// hallucinations are triggered, display a hint on where I should click to trigger the next one."
// The test character's queue starts with every one there is. The ones that hide or wait for a moment are all put in place at
// once; the rest play in order. Timers are short (brief), nobody has to be away, and what the room lacks is a sample. Then:
// "Make sure that the hallucinations follow the rules too. Don't have 096 show up until it's allowed to": what has to come first
// still does (#2 before #92, #47 before #69, #67 before #79, #88 and then Begin Session before #89, Begin Session for #87, a
// Milestone for #81).
const TEST_GAP_MS = 500, HINT_MS = 2000;
const TEST_LAST = [84, 85];  // these two hold the slot until the player does something
const TEST_ARMS = (h) => (ARMED[h.n] && h.n !== 73) || [64, 68, 76].includes(h.n);
let testNow = "", quietAt = 0, activeAt = 0, armedWere = [];
function fillTest() {
  if (clock.test) return; // the first time on this phone
  clock.test = true;
  clock.queue = H.filter((h) => !h.follows).sort((a, b) => TEST_LAST.includes(a.n) - TEST_LAST.includes(b.n) || a.n - b.n).map((h) => h.id);
  saveClock();
}
function testTick() {
  const now = Date.now();
  testLens();
  listenForDummy();
  for (const id of [...clock.queue]) {
    const h = byId(id);
    if ((h.kind !== "change" && !TEST_ARMS(h)) || unseen.has(id) || !fits(h)) continue;
    take(id);
    if (!play(h)) clock.queue.push(id);
    saveClock();
  }
  const armedIds = armedNow(), went = armedWere.find((id) => !armedIds.includes(id) && !clock.queue.includes(id));
  if (went) testNow = went;
  armedWere = armedIds;
  if (busy()) lastPlayAt = now;
  else if (present() && now - lastPlayAt >= TEST_GAP_MS) {
    const id = clock.queue.find((x) => fits(byId(x)));
    if (id) { lastPlayAt = now; take(id); testNow = id; if (!play(byId(id))) clock.queue.push(id); saveClock(); }
  }
  testHint(now);
}
function testHint(now) {
  const c = me(), pending = [...new Set([...clock.queue, ...unseen, ...armedNow(), ...(c.extraDie ? ["extra-die"] : []), ...(c.revGlitch ? ["reverence-glitch"] : [])])];
  if (pending.includes("crying-096") && !pending.includes("maze-096")) pending.push("maze-096"); // it comes after it
  const left = `${H.length - pending.length} of ${H.length} played`;
  if (slotTaken()) {
    if (weeper && !dormant.has("h88") && ensures.has("h88")) testNow = "crying-096"; // (active from the moment its tab is open, found or not)
    quietAt = now; activeAt ||= now;
    showHint(now - activeAt >= HINT_MS && !playerNeeded() ? activeHint(testNow, Boolean(deadTaps) || hooks.some((h) => !h.free)) : null, left);
    return;
  }
  activeAt = 0; testNow = "";
  if (playerNeeded() || app.cardOpen || document.querySelector(".modal-layer, .lore-layer")) quietAt = now;
  if (now - quietAt < HINT_MS) { showHint(null); return; }
  if (!pending.length) { showHint({ text: "All hallucinations have been displayed." }, left); return; }
  const open = $("cabinet")?.classList.contains("open");
  showHint(nextHint(pending, { fight: inFight(), practice: inPractice(), sheet: open ? app.sheetTab || "attributes" : "", stats: onStats(), shop: cartMartOpen(), touch: navigator.maxTouchPoints > 1, head: spiderHeadSpot() }), left);
}
// Two fingers open the lens; on a computer the test character holds the right mouse button instead.
let lensReady = false;
function testLens() {
  if (lensReady) return;
  lensReady = true;
  let on = false;
  const mouse = (e) => e.pointerType === "mouse";
  addEventListener("contextmenu", (e) => { if (testing()) e.preventDefault(); });
  addEventListener("pointerdown", (e) => { if (testing() && mouse(e) && e.button === 2) { on = true; magnifyAt(e.clientX, e.clientY, 190); } }, true);
  addEventListener("pointermove", (e) => { if (on && mouse(e)) magnifyAt(e.clientX, e.clientY, 190); }, true);
  addEventListener("pointerup", (e) => { if (on && mouse(e) && e.button === 2) { on = false; closeMagnifier(); } }, true);
}
function take(id) { const i = clock.queue.indexOf(id); if (i >= 0) clock.queue.splice(i, 1); }
// Can this one play here and now (apart from the moment and pacing)?
function fits(h, away) {
  if (!h || h.practice || locked(h)) return false;
  if (!testing() && !kindPlays(h.kind, { away, sinceWoke: Date.now() - wokeAt })) return false;
  if (h.fight === "in" && !inFight()) return false;
  if (h.fight === "out" && inFight()) return false;
  return canPlay(h);
}
function drain(fresh) {
  if (!clock.queue.length) { runPlayed = 0; return; }
  // The Change ones hide at once: nothing shows yet, so they need no gap and no turn.
  for (const id of clock.queue.filter((x) => byId(x)?.kind === "change" && !asked.has(x) && !unseen.has(x) && fits(byId(x), false))) if (play(byId(id))) { take(id); saveClock(); }
  // (the gaps count from when the last one finished: while one is still on screen the count starts over)
  if (busy()) { lastPlayAt = Date.now(); return; }
  if (!present() || Date.now() - backAt <= 400) return; // back from being away: a moment first
  const away = Date.now() - lastInput >= AFK_MS && !inFight();
  const ready = clock.queue.filter((id) => !asked.has(id) && fits(byId(id), away) && byId(id).kind !== "change");
  if (away) ready.sort((a, b) => (byId(a).kind === "wake") - (byId(b).kind === "wake")); // those that wait for the touch go last
  if (!ready.length) { runPlayed = 0; return; }
  // The Newbie Room: always 5 s (Jason, 2026-12-16: "In the Newbie room only, the timer only waits 5 seconds ever
  // between hallucinations").
  const gap = lobbyClient?.newbie ? NEWBIE_GAP_MS : (RUN_GAPS_MS[runPlayed - 1] ?? GAP_MS);
  const now = ["maze-096", "escape", "cosmos"].find((x) => ready.includes(x)); // right after its Begin Session or its Milestone, ahead of the line
  if (!now && runPlayed && Date.now() - lastPlayAt < gap) return;
  let id = now || ready[0];
  if (inFight() && !away) {
    const now = ready.find((x) => fresh.includes(x)); // picked during this fight: at once
    if (now) id = now;
    else if (Math.random() >= Math.min(1, (ready.length * 250) / FIGHT_EACH_MS)) return; // saved: a random moment
    else id = ready[Math.floor(Math.random() * ready.length)];
  }
  lastPlayAt = Date.now();
  runPlayed += 1;
  take(id);
  if (!play(byId(id))) clock.queue.push(id); // it couldn't show after all: back in line
  saveClock();
}
function saveClock() { if (!clock || !clockKey) return; savedAt = Date.now(); try { localStorage.setItem(clockKey, JSON.stringify(clock)); } catch { /* storage blocked */ } }
function scarecrowOnHit() {
  if (!clock?.queue.includes("scarecrow") || asked.has("scarecrow") || locked(byId("scarecrow"))) return;
  setTimeout(() => { if (clock?.queue.includes("scarecrow") && !slotTaken() && playScarecrow()) { take("scarecrow"); saveClock(); logScarecrow(); } }, 700); // after the hit lands
}
let backAt = 0, wasHere = true;
// The first-run tutorial, a new character's cards or an open popup: a hallucination waits for them. So does practice
// (Jason, 2026-12-15): it covers the home screen, so ones that come due wait and play once the player is back.
const busy = () => Boolean(slotTaken() || document.querySelector(".practice-layer") || app.tut || app.cardOpen || app.cardQueue?.length || installing || netCardShowing() || giftShowing() || document.querySelector(".modal-layer") || playerNeeded());
// Practice (duel.html?practice in a frame over this screen): its own hallucination, the Training Dummy grows and kills
// the player (ui/scarecrowattack.js; the frame runs it, window.vectorScarecrow).
const practiceFrame = () => document.querySelector(".practice-layer iframe");
const inPractice = () => Boolean(practiceFrame());
function playScarecrow() {
  try { return Boolean(practiceFrame()?.contentWindow?.vectorScarecrow?.({ noFlash: noFlashOn() })); } catch { return false; }
}
function logScarecrow() { tellGM(byId("scarecrow")); }

// ------------------------------------------------------------ install moment ---
// When Null is first revealed on this device (installing Ghost Eyes): the sheet glitches and the
// Null card appears, like the preview's install.
let installing = false;
function checkInstall() {
  const c = me();
  if (!ROOM || c?.ghostTest || !c?.attributes?.NUL?.visible || busy() || inFight() || !present()) return;
  const key = `vector.nullSeen.${c.id}`;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
  installMoment();
}
export async function installMoment() {
  installing = true;
  try {
    showTab("attributes");
    ensure("install", () => document.querySelector("#sheetBody .character-attribute.null-attr")?.classList.add("ge-null-hide"));
    const cab = $("cabinet");
    cab.classList.add("ge-glitch-el"); blips(0.8);
    await wait(900);
    cab.classList.remove("ge-glitch-el");
    unensure("install");
    const card = document.querySelector("#sheetBody .character-attribute.null-attr");
    card?.classList.remove("ge-null-hide");
    card?.classList.add("ge-null-new");
    await wait(1500);
    card?.classList.remove("ge-null-new");
  } finally { installing = false; }
}

// ------------------------------------------------------------ Settings ---
function wireNoFlash() {
  const seg = $("noFlash");
  document.body.classList.toggle("noflash", noFlashOn());
  if (!seg) return;
  const show = () => seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (noFlashOn() ? "1" : "0")));
  show();
  seg.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    try { localStorage.setItem(NO_FLASH_KEY, b.dataset.v); } catch { /* storage blocked */ }
    document.body.classList.toggle("noflash", b.dataset.v === "1");
    show();
  }));
}
// Explore Features only: play any one on this screen (a real room never shows this).
function exploreDebug() {
  const panel = $("settingsPanel");
  if (!panel || !explore()) return;
  const row = document.createElement("div");
  row.className = "setting";
  row.innerHTML = `<div>Ghost Eyes hallucinations<small>Explore Features only: play one here, on the fighter whose sheet is showing. Fight ones need a running fight.</small></div>
    <div class="ge-debug" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><select data-ge-pick aria-label="Hallucination" style="max-width:220px">${[...H].sort((x, y) => x.n - y.n).map((h) => `<option value="${h.n}">${h.n}. ${esc(h.name)}${h.truth ? " (true)" : ""}</option>`).join("")}</select>
    <button type="button" class="chip-btn" data-ge-play>Play</button><button type="button" class="chip-btn" data-ge-install>Install moment</button><small data-ge-said></small></div>`;
  panel.append(row);
  const said = row.querySelector("[data-ge-said]");
  row.querySelector("[data-ge-play]").addEventListener("click", () => {
    const h = H.find((x) => String(x.n) === row.querySelector("[data-ge-pick]").value);
    const where = h.fight === "in" && !inFight() ? "needs a running fight" : h.fight === "out" && inFight() ? "out of a fight only" : !canPlay(h) ? "nothing real to show here" : "";
    if (where) { said.textContent = where; return; }
    said.textContent = "";
    $("scrim")?.click(); // close Settings first
    setTimeout(() => { if (!play(h, { forced: true })) said.textContent = "nothing real to show here"; }, 250);
  });
  row.querySelector("[data-ge-install]").addEventListener("click", () => { $("scrim")?.click(); setTimeout(installMoment, 250); });
}

// ------------------------------------------------------------ start ---
let started = false;
// The 26letterpublishing call: anyone's, Null or not (ui/logocall.js).
const logoCaller = makeLogoCaller();
const ringLogo = ({ onAnswer }) => {
  let over = false;
  const call = leavable((signal) => showIncomingCall({ noFlash: noFlashOn(), signal, callSeconds: LOGO_CALL_SECONDS, onAnswer: () => { onAnswer(); helloVoice(() => over, HELLO_FROM); } }), { fight: true }).finally(() => { over = true; });
  hold(call);
  return call;
};
const logoTick = () => logoCaller({ c: me(), client: lobbyClient, now: Date.now(), ring: ringLogo, free: () => present() && !mustGo() && !slotTaken() && !callShowing() });
export function startHallucinations() {
  if (started || (ENCOUNTER && !ROOM)) return; // never on the GM's fight screen
  started = true;
  installInput();
  wireNoFlash();
  exploreDebug();
  combat.on(onCombatEvent);
  let last = Date.now();
  setInterval(() => {
    const now = Date.now(), dt = now - last;
    last = now;
    const here = present();
    if (here && !wasHere) backAt = now;
    wasHere = here;
    logoTick();
    timers.step(dt, showing()); freeTimers.step(dt, showing());
    makeWay({ dice: playerNeeded(), fight: inFight() });
    // Armed ones waiting for their moment.
    // The turn arrives: this player's Command Window opens, or their Decision meter fills (waiting behind someone else's).
    stepOnes();
    if (armed.bsod && inFight() && !slotTaken()) {
      const p = combat.state.pending, u = combat.unit(mySeat());
      if ((p?.type === "decision" && p.unitId === mySeat() && !p.expired) || (u?.phase === "decision" && u.atb >= CONFIG.atbThreshold - 1e-6)) { armed.bsod = false; bsod(); }
    }
    const shell = $("diceRollShell");
    if (armed.crits && shell) { if (!shell.hidden) armed.sawRoll = true; else if (armed.sawRoll) { armed.sawRoll = false; if (!slotTaken() && !document.querySelector(".vector-modal")) { armed.crits = false; hold(critStorm()); } } }
    checkFakeDelete();
    checkBurger();
    if (armed.jelly && showing() && !slotTaken()) armJelly();
    // #72: a fight (or practice) seen, then over.
    if (armed.battery) {
      const fighting = (inFight() && !combat.state.victory) || Boolean(document.querySelector(".practice-layer"));
      if (fighting) { armed.sawFight = true; if (clock && !clock.sawFight) { clock.sawFight = true; saveClock(); } } // (a fight's end reloads the page)
      else if (armed.sawFight && !slotTaken() && !playerNeeded() && !app.cardOpen && !app.cardQueue?.length && showing()) {
        armed.battery = false; armed.sawFight = false; if (clock?.sawFight) { delete clock.sawFight; saveClock(); }
        hold(leavable((signal) => showLowBattery({ noFlash: noFlashOn(), signal })).catch((e) => console.warn("hallucination 72", e)));
      }
    }
    if (ensures.size) runEnsures();
    try { checkInstall(); tickClock(); } catch (e) { console.warn("hallucination clock", e); }
  }, 250);
}
