// Vector - naked combat playtest. Wires the engine to the screen.
// One tester runs both sides: GM view controls OP Johnson (NPC), the
// John Doe view controls John (PC). Both views share one combat.
import { PhysicalDiceRoller } from "./dice-roller.js";
import { CONFIG, ACTIONS, ATTRIBUTES, ATTRIBUTE_NAMES, ALL_SKILLS, WEAPONS, GUN_RULES, ARMOR_RULES, ROCKET_RULES, TACKLE_RULES, PRONE_RULES, MECH_WEAPONS } from "./engine/config.js";
import { SKILL_TEXT, skillFamily } from "./engine/creation.js";
import { insightTier, MAX_TIER, INSIGHT_LEVELS } from "./engine/insight.js";
import { NETWORK_STATS, newNetwork, randomProfile, rng, hashSeed, creditTick, playerNetworkView } from "./engine/network.js";
import { loadClock, saveClock, clockMs, clockView, holdForFight, formatPlayTime, formatCountdown } from "./engine/playclock.js";
import { placeOrder, deliverDue, primeBill, primeAction, catalogItem, wearItem, wornItems, wornArmor, holsteredGuns, HOLSTER_SLOTS, CARRY_SLOTS, slotFits, HOLSTER_NAMES, ammoCount, diceLabel } from "./engine/shop.js";
import { ARMOR_SLOTS, SLOT_NAMES, armorTrack, hitArmor } from "./engine/armor.js";
import { openCartMart, cartMartOrderPlaced, cartMartPrimeDone, cartMartError, cartMartRefresh, showDroneDelivery, cartMartLogoSVG, cartMartWordmark, cartMartArt, armorChipsHTML } from "./ui/cartmart.js";
import { networkProfileHTML, startProfileFx } from "./ui/networkprofile.js";
import { Combat, diceText, fmt, rocketFlightSeconds } from "./engine/combat.js";
import {
  makeDuelFighter, decisionSpeed, commandWindowSeconds, moveSpeed, hpThreshold, actionTiming, attributeRating, coreMarksLost,
  attributeDice, corePenalty, exertionMax, capDamage, canAim, gunTiming, drawSecondsOf, reloadSecondsOf, phaseShareOff, skillLevel, aimSecondsFor,
} from "./engine/rules.js";
import { hasAbility, abilityInfo, fusePartners, poiseMax, STAGGER_SECONDS, drawWithLocks, SPRINT, rerollCost, ownsAbility, QUICK_CHANGE_SECONDS, lottery, clampStrike, savedStrikes, isPlainStrike, strikeEffects, STRIKE_RULES } from "./engine/abilities.js";
import { openVendingMachine } from "./ui/vending.js";
// Move and Sprint pick a hex the same way.
const isMoveId = (id) => id === "move" || id === "sprint" || id === "rocket-feet";
// Mech actions that pick a hex on the map first (Triple Rockets, a Laser Sword dash).
const isHexPickId = (id) => id === "rocket" || id === "mech-rockets" || id === "laser-dash";
import { newEndless, endlessHTML, takeReward, fastForward } from "./ui/endless.js";
import { createBoard, hexCenter, sameHex, hexDistance, clampArena, ARENA_PRESETS, ARENA_LIMITS, arenaPreset } from "./engine/hexgrid.js";
import { HexMap } from "./ui/map.js";
import { ringSVG, rotationFor, markIconSVG, isUrgent } from "./ui/rings.js";
import { ratingForDice } from "./engine/dice.js";
import { stopwatchSVG, miniDialStyle, PHASE_COLORS } from "./ui/stopwatch.js";
import { HistoryCard, Telemetry, clockText, escapeHtml } from "./ui/history.js";
import { openPrintSheet, downloadCharacter, pickCharacterFile } from "./ui/printsheet.js";
import { openPrompt, openPhysicalDice, closePrompt, isPromptOpen, promptKey } from "./ui/rollprompt.js";
import { sound } from "./ui/sound.js";
import { ATTRIBUTE_COLORS, startAttributeTinting } from "./ui/attrcolors.js";
import { HostRoom, GuestRoom, lanInfo, joinOrigins, sameWifiNote } from "./net/room.js";
import { claimPlayerId, tabPlayerName, lastPlayerName, savePlayerName } from "./net/identity.js";
import { SPRITES } from "./ui/sprites.js";
import { DamageShow } from "./ui/damageshow.js";
import { playShowAudio } from "./ui/showaudio.js";
import { diceColorsOn, setDiceColors, colorsForRoll } from "./ui/dicecolors.js";
import { autoRollOn, setAutoRoll, rollWindowHasChoice } from "./ui/autoroll.js";
import { showRollConfirm, REROLL_COST } from "./ui/rollconfirm.js";
import { startingHexes } from "./engine/npcs.js";
import { LobbyGuest } from "./net/lobby.js";
import { createPlayerPopups, showAttributeCard, showNotice, confirmBox, showInsightCard, showExertionCard, showReverenceCard, showAimingCard, showActionUnlockCard, showMilestoneCard, showTutorial, loadNotes, markNotesRead } from "./ui/playerui.js";
import { attributeOptions, skillOption } from "./engine/advancement.js";


// Identity colours (colour / dark tint) from the Visual Design handoff.
const IDENTITY = {
  john: { color: "#14b8a6", colorDark: "#0a3a35" },
  jane: { color: "#a855f7", colorDark: "#2f1845" },
  op: { color: "#fb923c", colorDark: "#4a2a12" },
};

const $ = (id) => document.getElementById(id);
const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

// Encounter mode: the GM started this fight from the room lobby (Encounter
// tab) with the party's characters and NPCs from the library. Otherwise this
// is Explore Features (John, Jane and OP Johnson).
const ENCOUNTER = (() => {
  if (!new URLSearchParams(location.search).has("encounter")) return null;
  try { return JSON.parse(sessionStorage.getItem("vector.encounter") || "null"); } catch { return null; }
})();

// The arena: the size the GM picked for this encounter (Small 8 x 4 otherwise).
// The GM can still change it before Begin Combat; phones follow the GM's size.
const board = createBoard(clampArena(ENCOUNTER?.arena || {}));

// Explore Features fighters: two PCs (John and Jane Doe) and OP Johnson.
const setup = ENCOUNTER
  ? Object.fromEntries(ENCOUNTER.fighters.map((f) => [f.id, { name: f.name, team: f.team, sprite: f.sprite }]))
  : {
    john: { name: "John Doe", team: "pc", rating: 1, sprite: "Commuter", reverence: 0 },
    jane: { name: "Jane Doe", team: "pc", rating: 1, sprite: "Night-Shift-Nurse", reverence: 0 },
    op: { name: "OP Johnson", team: "npc", rating: 1, sprite: "Combat-Specialist" },
  };
if (ENCOUNTER) for (const f of ENCOUNTER.fighters) IDENTITY[f.id] = { color: f.color, colorDark: f.colorDark };
const FIGHTER_IDS = Object.keys(setup);
const PC_IDS = FIGHTER_IDS.filter((id) => setup[id].team === "pc");

function buildFighter(id) {
  if (ENCOUNTER) return JSON.parse(JSON.stringify(ENCOUNTER.fighters.find((f) => f.id === id)));
  const s = setup[id];
  const c = Object.assign(makeDuelFighter({ id, name: s.name, team: s.team, rating: s.rating, sprite: s.sprite }), IDENTITY[id]);
  // Explore Features can hand PCs some Reverence to try rerolls.
  if (s.reverence > 0) Object.assign(c, { reverence: s.reverence, reverenceUnlocked: true });
  giveExploreGun(c, EXPLORE_GUNS[id]);
  return c;
}

// Explore Features only (Jason, 2026-11-28: "I'm sick of buying them every
// playtest"): each sample fighter starts with a different gun, holstered on
// the left hip, and a box of its ammo. Explore's 9,999 Karma comes with it.
// Nothing here reaches a real game: encounters build fighters from the
// party, and charfile.js leaves Explore gear out of saved files.
const EXPLORE_GUNS = {
  john: { id: "m2911", color: "Silver" },
  jane: { id: "ultralight-pistol", color: "Pink" },
  op: { id: "ultraheavy-pistol", color: "Rainbow" },
};
function giveExploreGun(c, gun) {
  if (!gun || !catalogItem(gun.id)) return;
  c.karma = 1e6;
  placeOrder(c, [{ id: gun.id, qty: 1, color: gun.color }, { id: `ammo-${WEAPONS[gun.id].ammo.toLowerCase()}`, qty: 1 }], 0, undefined, { fixedDeliveryMs: 0 });
  deliverDue(c, 0);
  delete c.itemsBought; // a gift, not a purchase (Prime counts purchases)
  const item = c.items.find((i) => i.weapon === gun.id);
  if (item) wearItem(c, "hip-left", item.uid);
  c.karma = 9999; // Explore Features' Karma (EXPLORE_KARMA, defined further down)
  c.exploreFunded = true;
}

// Explore Features: changing a fighter's Rating or Reverence rebuilds them,
// but what they bought stays (bug found 2026-11-28: guns bought in Cart Mart
// vanished when the GM changed a Rating before Begin Combat).
const GEAR_KEYS = ["items", "worn", "orders", "karma", "exploreFunded", "itemsBought", "prime", "primeGoodbye", "primeFeedback", "ammoSpent"];
function rebuildKeepingGear(id) {
  const old = combat.unit(id)?.character;
  const fresh = buildFighter(id);
  for (const key of GEAR_KEYS) if (old?.[key] !== undefined) fresh[key] = old[key];  return fresh;
}

// ATB colour (chosen in the Network tab, like Spaceship Architect's "ATB Color").
// The ring slice's darker tint is derived from it.
function darkTint(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift) => Math.round(((n >> shift) & 255) * 0.28).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
function setAtbColor(id, color) {
  if (guest && id === guest.seat) guest.intent("atbColor", { color });
  IDENTITY[id] = { color, colorDark: darkTint(color) };
  Object.assign(combat.unit(id).character, IDENTITY[id]);
  app.sig = "";
}

// Explore Features is a free-for-all (Jason, 2026-11-28); an encounter uses
// the rules the GM picked (Party vs NPCs, or Free-for-all).
// Encounters carry HP and Exertion over from earlier fights (Jason: only
// resting refills them, coming later); the Explore duel starts fresh.
const combat = new Combat({ board, fighters: FIGHTER_IDS.map(buildFighter), rng: secureRandom, freeForAll: ENCOUNTER ? ENCOUNTER.mode === "ffa" : true, carryOver: Boolean(ENCOUNTER) });
// Testing aid: on this computer only, duel.html?debug exposes the fight to the browser console.
if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("debug")) window.vectorDebug = { combat };

const app = {
  view: "gm",            // "gm", or the id of the PC whose view this is ("john", "jane")
  placing: FIGHTER_IDS[0], // which fighter the GM is placing during setup
  clockScale: 1,
  sel: null,             // { unitId, actionId, dest }
  rolling: false,
  sig: "",
  refs: {},
  frameMs: 16.7,
  answeredKey: null,     // guest: the prompt we already answered (waiting for the GM)
  rolledKey: null,       // guest: the roll we already sent
};

// ---------- multi-device rooms ----------
// The GM's device runs the game ("host"). A phone that opens ?room=CODE is a
// guest: it mirrors the GM's game and sends its choices to the GM.
const roomCode = (new URLSearchParams(location.search).get("room") || "").toUpperCase().replace(/[^A-Z]/g, "");
let guest = null;
const host = roomCode ? null : new HostRoom({
  combat, onIntent: handleIntent, onChange: () => { app.sig = ""; renderRoomPanel(); },
  onOther: (playerId, message) => {
    if (!ENCOUNTER) return;
    if (message.type === "buy") fightBuy(playerId, message.cart);
    if (message.type === "prime") fightPrime(playerId, message);
    // Armor and holsters can change mid-fight (Jason, 2026-11-28).
    if (message.type === "equip") fightEquip(playerId, message);
  },
  // The room was reopened with a new GM key (server restart / Render waking
  // up): the lobby and a reload of this fight need the new key too.
  onReopen: (code, token) => {
    if (!ENCOUNTER) return;
    ENCOUNTER.token = token;
    try {
      sessionStorage.setItem("vector.encounter", JSON.stringify(ENCOUNTER));
      const lobby = JSON.parse(sessionStorage.getItem("vector.host") || "null");
      if (lobby?.code === code) sessionStorage.setItem("vector.host", JSON.stringify({ ...lobby, token }));
      localStorage.setItem("vector.lastHostedRoom", JSON.stringify({ code, token }));
    } catch { /* storage may be blocked */ }
  },
  // An encounter runs in the lobby's room, remembered apart from Explore Features' room.
  storageKey: ENCOUNTER ? "vector.encounterHost" : undefined,
});

// Encounter: end the fight and take everyone back to the room lobby. Reverence
// spent in the fight is written back to the party roster on this computer.
function returnToLobby() {
  if (combat.state.status === "running" && !combat.state.victory && !confirm("Leave this fight and go back to the lobby? Everyone returns with you.")) return;
  try {
    const key = `vector.roster.${ENCOUNTER.code}`;
    const roster = JSON.parse(localStorage.getItem(key) || "{}");
    for (const [unitId, playerId] of Object.entries(ENCOUNTER.seats || {})) {
      const c = combat.unit(unitId)?.character;
      if (!c || !roster[playerId]) continue;
      if (c.reverenceUnlocked) roster[playerId].reverence = c.reverence || 0;
      if (c.practiceRollSpent) roster[playerId].practiceRollSpent = true; // Practice Roll used this session
      // HP and Exertion carry over to the next fight (until resting exists).
      roster[playerId].hp = { ...c.hp };
      if (roster[playerId].exertion) roster[playerId].exertion.current = c.exertion.current;
      // Armor broken in the fight stays broken (until a repair system exists).
      for (const item of c.items || []) {
        const mine = item.uid && (roster[playerId].items || []).find((i) => i.uid === item.uid);
        if (mine && item.points) mine.points = item.points.map((p) => ({ ...p }));
        // Rounds fired stay fired.
        if (mine && item.weapon) mine.mag = item.mag;
      }
      // Ammo loaded in the fight comes out of the roster's boxes.
      for (const [type, n] of Object.entries(c.ammoSpent || {})) {
        const box = (roster[playerId].items || []).find((i) => i.ammo === type && !i.uid);
        if (box) box.amount = Math.max(0, box.amount - n);
        if (box && !box.amount) roster[playerId].items = roster[playerId].items.filter((i) => i !== box);
      }
    }
    localStorage.setItem(key, JSON.stringify(roster));
  } catch { /* keep going: returning matters more */ }
  const go = () => { sessionStorage.removeItem("vector.encounter"); sessionStorage.removeItem("vector.encounterHost"); location.href = "./"; };
  host.toPlayers({ type: "encounter-over" }).finally(go);
}
// ---------- play clock and Cart Mart during an encounter (GM side) ----------
// The play clock keeps running through fights (it's saved per room on this
// computer, shared with the lobby) and holds while the GM pauses the fight.
// Drones keep delivering, and players can still shop: the party roster on
// this computer is the record, and seated fighters get the change too.
const playClock = ENCOUNTER ? loadClock(ENCOUNTER.code) : null;
const rosterKeyOf = () => `vector.roster.${ENCOUNTER.code}`;
function readRoster() { try { return JSON.parse(localStorage.getItem(rosterKeyOf()) || "{}"); } catch { return {}; } }
function writeRoster(roster) { try { localStorage.setItem(rosterKeyOf(), JSON.stringify(roster)); } catch { /* storage may be blocked */ } }
// The fighter a player is seated as, mirrors the roster's shop data.
function mirrorShop(playerId, rosterChar) {
  const unitId = Object.keys(ENCOUNTER.seats || {}).find((u) => ENCOUNTER.seats[u] === playerId);
  const c = unitId && combat.unit(unitId)?.character;
  if (!c) return;
  c.karma = rosterChar.karma;
  // Keep armor damage taken in this fight (the roster catches up at the end).
  const fightPoints = new Map((c.items || []).filter((i) => i.uid && i.points).map((i) => [i.uid, i.points]));
  const fightMags = new Map((c.items || []).filter((i) => i.uid && i.weapon).map((i) => [i.uid, i.mag]));
  c.items = rosterChar.items ? JSON.parse(JSON.stringify(rosterChar.items)) : undefined;
  for (const item of c.items || []) {
    if (fightPoints.has(item.uid)) item.points = fightPoints.get(item.uid);
    if (fightMags.has(item.uid)) item.mag = fightMags.get(item.uid);
    // Ammo already loaded this fight isn't in the box any more.
    if (item.ammo && !item.uid) item.amount = Math.max(0, item.amount - (c.ammoSpent?.[item.ammo] || 0));
  }
  if (c.items) c.items = c.items.filter((i) => !(i.ammo && !i.uid && i.amount <= 0));
  c.orders = rosterChar.orders ? JSON.parse(JSON.stringify(rosterChar.orders)) : undefined;
  // What's worn and holstered (it can change mid-fight).
  c.worn = rosterChar.worn ? { ...rosterChar.worn } : undefined;
  // Cart Mart Prime.
  for (const key of ["itemsBought", "prime", "primeGoodbye", "primeFeedback"]) {
    if (rosterChar[key] === undefined) delete c[key];
    else c[key] = JSON.parse(JSON.stringify(rosterChar[key]));
  }
  app.sig = "";
}
function fightPrime(playerId, message) {
  const roster = readRoster();
  const c = roster[playerId];
  if (!c) return host.toPlayers({ type: "shop-error", text: "No character found for you." }, playerId);
  const result = primeAction(c, message, clockMs(playClock));
  if (!result.ok) return host.toPlayers({ type: "shop-error", text: result.error }, playerId);
  writeRoster(roster);
  mirrorShop(playerId, c);
  host.toPlayers({ type: "prime-done", action: message.action, character: playerViewOf(c), clock: clockView(playClock) }, playerId);
}
const playerViewOf = (c) => ({ ...c, network: playerNetworkView(c.network) });
function fightBuy(playerId, cart) {
  const roster = readRoster();
  const c = roster[playerId];
  if (!c) return host.toPlayers({ type: "shop-error", text: "No character found for you." }, playerId);
  const result = placeOrder(c, cart, clockMs(playClock));
  if (!result.ok) return host.toPlayers({ type: "shop-error", text: result.error }, playerId);
  writeRoster(roster);
  mirrorShop(playerId, c);
  host.toPlayers({ type: "order-placed", order: result.order, orders: result.orders, character: playerViewOf(c), clock: clockView(playClock) }, playerId);
}
if (playClock) {
  let lastHeld = null;
  let lastBeat = 0;
  setInterval(() => {
    const paused = Boolean(combat.state.paused);
    if (paused !== lastHeld) {
      holdForFight(playClock, paused);
      saveClock(ENCOUNTER.code, playClock);
      lastHeld = paused;
      lastBeat = 0; // tell the players now
    }
    const roster = readRoster();
    let changed = false;
    for (const [pid, c] of Object.entries(roster)) {
      const bill = primeBill(c, clockMs(playClock));   // Prime's weekly fee
      const orders = deliverDue(c, clockMs(playClock));
      if (!orders.length && !bill.charged && !bill.lapsed) continue;
      changed = true;
      mirrorShop(pid, c);
      host.toPlayers(orders.length ? { type: "delivered", orders, character: playerViewOf(c) } : { type: "shop-update", character: playerViewOf(c) }, pid);
    }
    if (changed) writeRoster(roster);
    if (Date.now() - lastBeat > 5000) { lastBeat = Date.now(); host.toPlayers({ type: "clock", clock: clockView(playClock) }); }
  }, 1000);
}

const pendingKey = (p) => (p ?`${p.type}:${p.step || ""}:${p.unitId || ""}:${p.attackerId || ""}:${p.targetId || ""}:${p.batchId ?? ""}:${p.rollRound ?? ""}` : "");
// The phone player sitting in this fighter's seat (GM side), if connected.
const remotePlayer = (unitId) => host?.remotePlayer(unitId) || null;

// GM side: a phone asked to do something for its own fighter. Returns an
// error message for the phone, or null.
function handleIntent(seat, { action, args = {} }) {
  const p = combat.state.pending;
  const answer = (result) => (result === false ? "Not available right now." : result?.ok === false ? result.error : null);
  let error = null;
  if (action === "choose") {
    const choice = args.choice || {};
    if (args.unitId !== seat) error = "That is not your fighter.";
    else if (!["punch", "move", "sprint", "fire", "draw", "reload", "armor", "slash", "rocket", "tackle", "stand", "prone", "mech-enter", "mech-exit", "mech-rockets", "minigun", "laser", "rocket-feet"].includes(choice.id)) error = "Unknown action.";
    else {
      const clean = { id: choice.id };
      // Mech actions (the engine re-checks everything).
      const hexArg = (h) => (h && Number.isInteger(h.col) && Number.isInteger(h.row) ? { col: h.col, row: h.row } : null);
      if (choice.id === "mech-enter" && typeof choice.mechId === "string") clean.mechId = choice.mechId;
      if (choice.id === "mech-rockets" && hexArg(choice.targetHex)) clean.targetHex = hexArg(choice.targetHex);
      if (choice.id === "laser" && hexArg(choice.dashHex)) clean.dashHex = hexArg(choice.dashHex);
      if (choice.id === "minigun" && Array.isArray(choice.targets)) clean.targets = choice.targets.filter((t) => typeof t === "string").slice(0, 3);
      if (choice.id === "armor") {
        if (typeof choice.slot === "string") clean.slot = choice.slot;
        if (typeof choice.uid === "string") clean.uid = choice.uid;
      }
      if (typeof choice.targetId === "string") clean.targetId = choice.targetId;
      if (typeof choice.gunUid === "string") clean.gunUid = choice.gunUid;
      if (choice.id === "slash") clean.twoHanded = Boolean(choice.twoHanded);
      // Custom Strikes: the engine re-checks the steps and the Ability.
      if ((choice.id === "punch" || choice.id === "slash") && choice.strike && typeof choice.strike === "object") clean.strike = clampStrike(choice.strike);
      if (choice.id === "rocket") {
        const h = choice.targetHex;
        if (h && Number.isInteger(h.col) && Number.isInteger(h.row)) clean.targetHex = { col: h.col, row: h.row };
        clean.aims = Math.max(0, Math.min(GUN_RULES.maxAims, Math.floor(Number(choice.aims) || 0)));
        clean.reload = Boolean(choice.reload);
      }
      if (choice.id === "fire") {
        clean.burst = Boolean(choice.burst);
        clean.aims = Math.max(0, Math.min(GUN_RULES.maxAims, Math.floor(Number(choice.aims) || 0)));
        clean.twoHanded = Boolean(choice.twoHanded);
        clean.reload = Boolean(choice.reload);
      }
      if (choice.dest && Number.isFinite(choice.dest.x) && Number.isFinite(choice.dest.y)) clean.dest = { x: choice.dest.x, y: choice.dest.y };
      error = answer(combat.choose(seat, clean));
    }
  } else if (action === "hold") error = answer(combat.hold(seat));
  else if (action === "resumeHold") error = answer(combat.resumeHold(seat));
  else if (action === "stopMove") error = answer(combat.stopMove(seat));
  else if (action === "chooseExertion") {
    const who = p?.step === "attack-exertion" ? p.attackerId : p?.step === "defense-exertion" ? p.targetId : null;
    const spend = typeof args.spend === "number" ? Math.max(0, Math.floor(args.spend)) : Boolean(args.spend);
    error = who !== seat ? "That roll isn't yours." : answer(combat.chooseExertion(spend, { negateCore: Boolean(args.negateCore) }));
  } else if (action === "confirmDamageRoll") {
    error = p?.step !== "damage-confirm" || p.attackerId !== seat ? "That roll isn't yours." : answer(combat.confirmDamageRoll(Math.max(0, Math.floor(Number(args.spend) || 0))));
  } else if (action === "submitRoll") {
    const spec = combat.rollSpec();
    const results = args.results;
    const top = spec ? Math.max(...spec.sides) : 0;
    if (!spec || spec.roller !== seat) error = "That roll isn't yours.";
    else if (!Array.isArray(results) || results.length !== spec.sides.length || !results.every((v) => Number.isInteger(v) && v >= 1 && v <= top)) error = "Those dice don't match the roll.";
    else error = answer(combat.submitRoll(results));
  } else if (action === "answerPoise") {
    error = !["poise-dodge", "poise-hit", "poise-tackle"].includes(p?.step) || p.targetId !== seat ? "That choice isn't yours." : answer(combat.answerPoise({ spend: Boolean(args.spend), ignore: Array.isArray(args.ignore) ? args.ignore.filter((w) => w === "interrupt" || w === "stagger") : [] }));
  } else if (action === "answerSidestep") {
    const h = args.hex && Number.isInteger(args.hex.col) && Number.isInteger(args.hex.row) ? { col: args.hex.col, row: args.hex.row } : null;
    error = p?.step !== "sidestep" || p.targetId !== seat ? "That choice isn't yours." : answer(combat.answerSidestep(h));
  } else if (action === "setStrikes") {
    // Custom Strikes: a phone saved or deleted one of its moves.
    if (!ownsAbility(combat.unit(seat)?.character, "custom-strikes")) error = "You don't have Custom Strikes.";
    else setCustomStrikes(seat, Array.isArray(args.list) ? args.list : []);
  } else if (action === "spendReverence") {
    error = answer(combat.spendReverence(seat));
  } else if (action === "atbColor") {
    if (/^#[0-9a-f]{6}$/i.test(args.color || "")) { setAtbColor(seat, args.color); if ($("cabinet").classList.contains("open")) renderSheet(); }
  } else error = "Unknown action.";
  app.sig = "";
  return error;
}

// ---------- dice: the original Vector physical dice roller ----------
const roller = new PhysicalDiceRoller({
  shell: $("diceRollShell"), stage: $("diceRollStage"), title: $("diceRollTitle"), subtitle: $("diceRollSubtitle"),
  result: $("diceRollResult"), actions: $("diceRollActions"), canvasHost: $("diceRollCanvas"),
  // Dice clatter (Spaceship Architect's dice roll sound) on every roll.
  onRollStart: () => sound.diceRoll(),
});

function maybeStartRoll() {
  const p = combat.state.pending;
  if (app.rolling || combat.state.paused || p?.type !== "resolution" || !p.step.endsWith("-roll")) return;
  const spec = combat.rollSpec();
  if (!spec) return;
  // Each player rolls their own fighter's dice on their own device.
  if (remotePlayer(spec.roller)) return;
  if (guest) {
    if (spec.roller !== guest.seat || app.rolledKey === pendingKey(p)) return;
    app.rolledKey = pendingKey(p);
  }
  app.rolling = true;
  const roller_ = combat.unit(spec.roller).character;
  const title = `${roller_.name} · ${spec.purpose}`;
  // A player who can afford a reroll (2+ Reverence) confirms the result
  // (damage too) or spends 2 Reverence to reroll; everyone else's result goes
  // straight in (Jason: the confirmation only appears when a reroll is
  // affordable). The GM's NPCs never have Reverence.
  const isPlayer = roller_.team === "pc";
  const reverence = () => (roller_.reverenceUnlocked ? roller_.reverence || 0 : null);
  // Practice Roll (Ability): the first check reroll each session costs 1.
  const cost = () => rerollCost(roller_, { check: !spec.damage });
  const canReroll = () => isPlayer && (reverence() ?? 0) >= cost();
  let finish = (results) => { app.rolling = false; combat.submitRoll(results); app.sig = ""; };
  // The player chose "Enter Physical Dice": type in real dice instead (and
  // for any dice that explode from them).
  if (app.physicalRoll === rollKey(p)) {
    app.physicalRoll = null;
    const finishPhysical = finish;
    const key = rollKey(p);
    // (Set before submitting: the next throw can start as soon as it's submitted.)
    finish = (results) => {
      app.physicalRoll = key;
      finishPhysical(results);
      const next = combat.state.pending;
      if (!(next?.diceRun?.pending && rollKey(next) === key) && app.physicalRoll === key) app.physicalRoll = null;
    };
    openPhysicalDice({
      key: `physical:${rollKey(p)}`,
      title,
      subtitle: combat.rollDescription(),
      sides: spec.sides,
      colors: diceColorsOn() ? colorsForRoll(spec) : null,
      preview: (results) => `${spec.purpose} ${combat.rollPreview(results)}`,
      describe: (results) => results.map((v, i) => `d${spec.sides[i]} = ${v}`).join(" · "),
      reverence: canReroll() ? reverence() : null,
      cost,
      onReroll: () => combat.spendReverence(spec.roller),
      onSubmit: finish,
      // Changed their mind: throw the 3D dice after all.
      onAuto: () => { app.rolling = false; app.physicalRoll = null; app.rolledKey = null; },
    });
    return;
  }
  // Die Fusion: only that Attribute's dice fuse (Exertion d12s never do).
  // Brutal Dice: every damage die fuses, and a fused pair counts double.
  const fuseGroups = spec.damage
    ? (spec.brutal ? spec.sides.map(() => "DMG") : null)
    : (spec.owners || []).map((attr) => (attr && hasAbility(roller_, "fusion", attr) ? attr : null));
  const runs = !spec.damage || spec.brutal; // built throw by throw
  const throwDice = () => roller.rollPool({
    sides: spec.sides,
    fusion: Boolean(fuseGroups?.some(Boolean)),
    fuseGroups,
    fuseValue: spec.damage && spec.brutal ? (v) => v * 4 : null,
    // Dice Explosions!: fused dice stay on the table while the new dice roll in.
    holdFused: runs ? (results) => Boolean(combat.checkRun(results, true).pending) : null,
    carryFused: Boolean(spec.sprouts),
    fusePartners: spec.sprouts ? fusePartners(p.diceRun, roller_) : [],
    damage: Boolean(spec.damage),
    colors: diceColorsOn() ? colorsForRoll(spec) : null, // Settings > Dice colors
    title,
    subtitle: combat.rollDescription(),
    onResolved: (results) => {
      const total = combat.rollPreview(results);
      $("diceRollTitle").textContent = `${spec.purpose} ${total ?? ""}`;
    },
    onSettled: (results) => {
      if (!canReroll()) { roller.stop(); finish(results); return; }
      showRollConfirm({
        host: $("diceRollActions"),
        total: combat.rollPreview(results),
        label: spec.damage ? "Rolled damage" : spec.purpose,
        reverence: reverence(),
        cost: cost(),
        onConfirm: () => { roller.stop(); finish(results); },
        onReroll: () => {
          const n = cost();
          const spent = combat.spendReverence(spec.roller);
          // A phone's spend goes to the GM; its own count updates with the next sync.
          if (guest && roller_.reverence >= n) { roller_.reverence -= n; if (n === 1) roller_.practiceRollSpent = true; }
          if (spent?.ok !== false) throwDice();
        },
      });
    },
  });
  throwDice();
}

// ---------- map ----------
const map = new HexMap($("map"), board, { onHexTap });

// Fighters start already on the map. The GM can drag them anywhere before
// Begin Combat. Reset Combat puts them back where the last fight started.
// PCs down the left, NPCs down the right; Explore's small duel keeps its
// original spots.
function defaultHexes() {
  const small = board.cols === 8 && board.rows === 4;
  if (!ENCOUNTER && small) return { john: { col: 1, row: 1 }, jane: { col: 3, row: 3 }, op: { col: 6, row: 1 } };
  return startingHexes(ENCOUNTER ? ENCOUNTER.fighters : FIGHTER_IDS.map((id) => ({ id, team: setup[id].team })), board);
}
app.startHexes = defaultHexes();
function placeStartingHexes() {
  for (const [id, hex] of Object.entries(app.startHexes)) combat.place(id, hex);
  app.sig = "";
}
placeStartingHexes();

// GM, before Begin Combat: resize the arena and set everyone back on their
// starting sides.
function setArena(arena) {
  const next = clampArena(arena);
  // Same size (e.g. a typed value past the limit): just redraw so the boxes
  // show the real, clamped size.
  if (next.cols === board.cols && next.rows === board.rows) { app.sig = ""; return; }
  if (!combat.setArena(next)) return;
  map.rebuild();
  app.startHexes = defaultHexes();
  placeStartingHexes();
  app.sig = "";
}

// Phones: take the GM's arena size from the fight state.
function followArena() {
  const a = combat.state.arena;
  if (!a) return;
  const resized = a.cols !== board.cols || a.rows !== board.rows;
  const reshaped = (a.terrainVersion || 0) !== (app.terrainVersion || 0);
  if (!resized && !reshaped) return;
  app.terrainVersion = a.terrainVersion || 0;
  board.cols = a.cols;
  board.rows = a.rows;
  board.heights = { ...(a.heights || {}) };
  board.walls = Array.isArray(a.walls) ? a.walls.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } })) : [];
  if (resized) map.rebuild(); else map.refreshTerrain();
  app.sig = "";
}
map.enableDrag({
  canDrag: () => app.view === "gm" && combat.state.status === "setup",
  onDrop: (unitId, hex) => { combat.place(unitId, hex); app.placing = unitId; app.sig = ""; },
});

function onHexTap(hex) {
  const s = combat.state;
  if (s.status === "setup") {
    if (app.view !== "gm") return;
    // GM tool: put an empty Mech on a hex (tap it again to take it away).
    if (app.tool === "mech") {
      const here = combat.mechAt(hex);
      if (here) combat.removeMech(here.id); else combat.placeMech(hex, { color: app.mechColor || "Grey" });
      app.sig = "";
      return;
    }
    combat.place(app.placing, hex);
    // Then move on to the next fighter that isn't on the map yet.
    const next = FIGHTER_IDS.find((id) => !combat.unit(id).pos);
    if (next) app.placing = next;
    app.sig = "";
    return;
  }
  const p = s.pending;
  // Fire Rocket: the tapped hex is the target (Jason: it targets hexes).
  if (app.sel?.actionId === "rocket" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const unit = combat.unit(p.unitId);
    const plan = combat.rocketPlan(unit, { targetHex: hex });
    if (!plan.ok) { combat.log(plan.error, { kind: "warn", unitId: unit.id }); app.sig = ""; return; }
    app.sel.destHex = hex;
    app.sig = "";
    openRocketPrompt(p.unitId, hex);
    return;
  }
  // Mech: Triple Rockets. Tap a hex, then tap it again (Confirm) to fire.
  if (app.sel?.actionId === "mech-rockets" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    if (app.sel.destHex && sameHex(app.sel.destHex, hex)) {
      const result = combat.choose(p.unitId, { id: "mech-rockets", targetHex: { col: hex.col, row: hex.row } });
      if (!result.ok) combat.log(result.error, { kind: "warn", unitId: p.unitId });
      else app.sel = null;
    } else app.sel = { ...app.sel, destHex: hex };
    app.sig = "";
    return;
  }
  // Mech: the Laser Sword's dash. Tap where to land, then pick the target.
  if (app.sel?.actionId === "laser-dash" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const why = combat.dashOk(combat.unit(p.unitId), hex);
    if (why) { combat.log(why, { kind: "warn", unitId: p.unitId }); app.sig = ""; return; }
    app.sel = { ...app.sel, destHex: hex };
    app.sig = "";
    openLaserPrompt(p.unitId, hex);
    return;
  }
  if (isMoveId(app.sel?.actionId) && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const unit = combat.unit(p.unitId);
    if (sameHex(combat.hexOf(unit), hex)) return;
    // Tapping the chosen (light green "Confirm") hex again confirms the move.
    if (app.sel.destHex && sameHex(app.sel.destHex, hex)) {
      const result = combat.choose(p.unitId, { id: app.sel.actionId, dest: app.sel.dest });
      if (result.ok) app.sel = null;
      app.sig = "";
      return;
    }
    // Heights: find the route (around walls if needed). A hex that can't be
    // reached is refused.
    const blocked = combat.hexBlockedFor(unit, hex);
    if (blocked) { combat.log(`${unit.character.name} can't stop there: ${blocked}.`, { kind: "warn", unitId: unit.id }); app.sig = ""; return; }
    const plan = combat.planMoveFor(unit, hex, app.sel.actionId === "rocket-feet");
    if (!plan) {
      combat.log(`${unit.character.name} can't get there: it's walled off or too steep${(unit.character.skills?.Athletics || 0) < 3 ? " (a 3-level climb needs Athletics 3)" : ""}.`, { kind: "warn", unitId: unit.id });
      app.sig = "";
      return;
    }
    app.sel.dest = hexCenter(board, hex);
    app.sel.destHex = hex;
    app.sel.plan = plan;
    app.sig = "";
  }
}

// ---------- helpers ----------
const controls = (unit) => {
  if (!unit) return false;
  if (guest) return unit.id === guest.seat;
  if (remotePlayer(unit.id)) return false; // a phone player is answering for this fighter
  // GM view answers for the NPCs; each PC view answers for that one PC.
  return app.view === "gm" ? unit.character.team === "npc" : unit.id === app.view;
};
// The fighter a view is "about" (sheet, ring focus): the GM's is OP Johnson.
// (A phone's state comes from the GM, so fall back to any fighter that exists.)
const viewUnitId = () => {
  const id = app.view === "gm" ? FIGHTER_IDS.find((x) => setup[x].team === "npc") || FIGHTER_IDS[0] : app.view;
  return combat.unit(id) ? id : combat.state.units[0]?.id;
};
// Where the player for this fighter should look, for "waiting for..." text.
function whoAnswers(unit) {
  const remote = remotePlayer(unit.id);
  if (remote) return `<b>${escapeHtml(remote.name)}</b> is answering on their device.`;
  if (guest) return unit.character.team === "pc" ? `Waiting for ${escapeHtml(unit.character.name)}'s player.` : "Waiting for the GM.";
  return `Switch to ${unit.character.team === "pc" ? `<b>${escapeHtml(unit.character.name)}'s view</b>` : "the <b>GM view</b>"}.`;
}
const viewName = () => (app.view === "gm" ? "GM view" : `${combat.unit(app.view).character.name}'s view`);
function focusUnit() {
  const p = combat.state.pending;
  if (p?.type === "decision" && controls(combat.unit(p.unitId))) return combat.unit(p.unitId);
  return combat.unit(viewUnitId());
}
const phaseLabel = { decision: "Decision", preparation: "Preparation", execution: "Execution", recovery: "Recovery", defeated: "Down" };

// ---------- action box ----------
function actionBoxSignature() {
  const s = combat.state;
  const p = s.pending;
  const f = focusUnit();
  return JSON.stringify({
    status: s.status, view: app.view, placing: app.placing, victory: s.victory, paused: s.paused,
    holds: s.units.map((u) => Boolean(u.hold)),
    p: p && { t: p.type, u: p.unitId, s: p.step, e: p.expired, a: p.attackerId },
    f: f && { id: f.id, ph: f.phase, a: f.action?.id, r: f.ready, d: f.defeated, w: f.awaitingResolution },
    sel: app.sel && { a: app.sel.actionId, d: app.sel.destHex },
    holdArmed: Boolean(app.holdArmed),
    acts: p?.type === "decision" ? combat.availableActions(p.unitId).map((a) => a.id + a.enabled) : null,
    pos: s.status === "setup" ? s.units.map((u) => Boolean(u.pos)) : null,
    setup: s.status === "setup" ? setup : null,
    home: atHome() ? app.homeSig : null,
  });
}
// A room-lobby player between fights: this screen is their home.
const atHome = () => Boolean(guest && app.lobbyRoom && !app.fightLive && lobbyClient?.character);

function renderActionBox() {
  const sig = actionBoxSignature();
  if (sig === app.sig) return updateLive();
  app.sig = sig;
  app.refs = {};
  const box = $("actionBox");
  const s = combat.state;
  const p = s.pending;
  let html = "";
  if (atHome()) html = homeHTML();
  else if (s.status === "setup") html = app.view === "gm" ? setupHTML() : `<div class="turn-row"><span class="prompt">waiting for the GM to begin combat</span></div><div class="status-line">${guest ? (guest.seat ? `You are playing <b>${escapeHtml(combat.unit(guest.seat).character.name)}</b>. The GM places the fighters and begins combat.` : "Pick a fighter to play (Settings › Room).") : "Switch to <b>GM view</b> to place the fighters and click Begin Combat."}</div>`;
  else if (s.status === "ended") html = `<div class="turn-row"><span class="prompt">combat ended</span></div><div class="status-line">${app.view === "gm" ? "Reset Combat for a rematch." : "Waiting for the GM."}</div>`;
  else if (p?.type === "decision" && controls(combat.unit(p.unitId))) html = decisionHTML(combat.unit(p.unitId));
  else if (p?.type === "resolution" && (p.step.endsWith("-exertion") || p.step === "damage-confirm")) html = exertionHTML(p);
  else html = watchHTML();
  box.innerHTML = `<div class="fade-in">${html}</div>`;
  bindActionBox(box);
  renderGmBar();
  renderAimCallout();
  updateLive();
}

// Fire Rocket (Jason, 2026-11-28: "it needs to be way more obvious that the
// next step is to click on a hex on the map"): a big callout over the map
// with a bouncing arrow, until a hex is picked or the choice is cancelled.
function renderAimCallout() {
  const zone = document.querySelector(".map-zone");
  if (!zone) return;
  let tip = $("aimCallout");
  const p = combat.state.pending;
  const aiming = isHexPickId(app.sel?.actionId) && p?.type === "decision" && p.unitId === app.sel.unitId && !isPromptOpen();
  zone.classList.toggle("aiming", aiming);
  if (!aiming) { tip?.remove(); return; }
  const text = {
    rocket: "to fire the rocket there (one you can see · the blast reaches 3 hexes)",
    "mech-rockets": app.sel.destHex ? "then tap it again (Confirm) to fire 3 rockets" : "to fire 3 rockets there (each lands up to 3 hexes from it)",
    "laser-dash": "to dash there (up to 5 hexes), then pick who to strike",
  }[app.sel.actionId];
  if (tip && tip.dataset.for !== `${app.sel.actionId}:${Boolean(app.sel.destHex)}`) { tip.remove(); tip = null; }
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "aimCallout";
    tip.className = "aim-callout";
    tip.dataset.for = `${app.sel.actionId}:${Boolean(app.sel.destHex)}`;
    tip.innerHTML = `<div class="aim-bubble"><b>🎯 Now tap a hex on the map</b><span>${text}</span><button type="button" data-aim-cancel>Cancel</button></div><div class="aim-arrow">⬇</div>`;
    tip.querySelector("[data-aim-cancel]").addEventListener("click", () => { app.sel = null; app.sig = ""; });
    zone.appendChild(tip);
  }
}

// GM combat controls live in a bar just above the Decision ring (GM view only).
function renderGmBar() {
  const bar = $("gmBar");
  const s = combat.state;
  if (app.view !== "gm") { bar.innerHTML = ""; bar.classList.add("hidden"); return; }
  bar.classList.remove("hidden");
  let html = "";
  if (s.status === "setup") {
    html = `<button class="chip-btn go big ${combat.canBegin() ? "pulse-attention" : ""}" data-gm="begin" type="button" ${combat.canBegin() ? "" : "disabled"}>▶ Begin Combat</button>`;
  } else if (s.status === "running") {
    html = `${s.paused
      ? `<button class="chip-btn go pulse-attention" data-gm="resume" type="button">▶ Resume Game</button>`
      : `<button class="chip-btn" data-gm="pause" type="button">❚❚ Pause</button>`}
      <button class="chip-btn warn" data-gm="end" type="button">■ End Combat</button>
      <button class="chip-btn" data-gm="reset" type="button">↺ Reset Combat</button>`;
  } else {
    html = `<button class="chip-btn" data-gm="reset" type="button">↺ Reset Combat</button>`;
  }
  // An encounter always offers the way back to the room lobby.
  if (ENCOUNTER) html += `<button class="chip-btn ${s.status === "ended" || s.victory ? "go pulse-attention" : ""}" data-gm="lobby" type="button">↩ Back to lobby</button>`;
  bar.innerHTML = `<span class="gm-label">gm</span>${html}`;
  bar.querySelectorAll("[data-gm]").forEach((n) => n.addEventListener("click", () => {
    const action = n.dataset.gm;
    if (action === "lobby") return returnToLobby();
    if (action === "begin") combat.begin();
    else if (action === "pause") combat.pause();
    else if (action === "resume") combat.resume();
    else if (action === "end") combat.end();
    else combat.reset();
    app.sel = null; app.sig = "";
  }));
}

// GM: arena size presets (Small is the original board) or a custom size.
function arenaPickerHTML() {
  const preset = arenaPreset(board);
  const opt = (p) => `<button type="button" class="arena-opt ${preset?.id === p.id ? "on" : ""}" data-arena="${p.cols}x${p.rows}"><b>${p.label}</b><small>${p.cols} × ${p.rows}</small></button>`;
  return `<div class="arena-picker"><span class="sub">Arena</span>
    <div class="arena-opts">${ARENA_PRESETS.map(opt).join("")}
      <span class="arena-opt custom ${preset ? "" : "on"}"><b>Custom</b><span><input type="number" data-arena-cols min="${ARENA_LIMITS.cols[0]}" max="${ARENA_LIMITS.cols[1]}" value="${board.cols}" aria-label="Arena width in hexes"> × <input type="number" data-arena-rows min="${ARENA_LIMITS.rows[0]}" max="${ARENA_LIMITS.rows[1]}" value="${board.rows}" aria-label="Arena height in hexes"></span></span></div>
    <small class="sub">Bigger arenas zoom the map out; it zooms back in as fighters close in. Changing it puts everyone back on their starting side.</small></div>`;
}

// GM map tools (setup): terrain heights (3D arenas only) and walls, doors,
// doorways and rooms (every arena). One brush at a time; "Off" places fighters.
const TOOL_BRUSH = {
  raise: { kind: "terrain", delta: 1 }, lower: { kind: "terrain", delta: -1 },
  wall: { kind: "line", type: "wall" }, door: { kind: "cut", type: "door" }, doorway: { kind: "cut", type: "open" },
  room: { kind: "room" }, erase: { kind: "erase" },
};
const TOOL_HELP = {
  raise: "Click or drag across hexes: each one you paint goes up a level (up to 4).",
  lower: "Click or drag across hexes: each one you paint goes down a level.",
  wall: "Press, drag and let go to draw a straight wall. The ends snap to nearby wall ends and hex corners, so walls join up.",
  door: "Click on a wall to put a door there (about a hex wide). Doors open when someone walks through: +1.5 s to that move, then they stay open (until Reset Combat).",
  doorway: "Click on a wall to cut an open doorway there: a gap anyone can walk through.",
  room: "Drag from one corner to the opposite corner: four straight walls go all the way round (a house). Then click a wall with Door or Doorway.",
  erase: "Click or drag across walls, doors or doorways to remove them.",
  mech: "Tap a hex to park an empty Titan Frame Mk I there (tap it again to take it away). Anyone next to it can climb in; a fighter placed on it starts the fight inside.",
};
function terrainToolsHTML() {
  const raised = Object.keys(board.heights || {}).length;
  const walls = (Array.isArray(board.walls) ? board.walls : []).map((w) => w.type);
  const count = (t) => walls.filter((w) => w === t).length;
  const tool = app.tool || "";
  const opt = (id, label, note, disabled = false) => `<button type="button" class="arena-opt ${tool === id ? "on" : ""}" data-tool="${id}" ${disabled ? "disabled" : ""}><b>${label}</b><small>${note}</small></button>`;
  const terrain = map.flat
    ? `<small class="sub">Heights need the 3D map: arenas up to 512 hexes (32 × 16).</small>`
    : `<div class="arena-opts">${opt("raise", "▲ Raise", "+1 level")}${opt("lower", "▼ Lower", "−1 level")}
        <button type="button" class="arena-opt" data-flatten ${raised ? "" : "disabled"}><b>Flatten all</b><small>back to ground</small></button></div>`;
  const wallSummary = walls.length ? `${count("wall")} wall · ${count("door")} door · ${count("open")} doorway` : "none";
  return `<div class="terrain-tools">
    <span class="sub">Terrain <small>${raised ? `${raised} raised hex${raised === 1 ? "" : "es"}` : "flat"}</small></span>${terrain}
    <span class="sub">Walls <small>${wallSummary}</small></span>
    <div class="arena-opts">${opt("wall", "▬ Wall", "drag a line")}${opt("room", "⌂ Room", "drag a box")}${opt("door", "▯ Door", "click a wall")}${opt("doorway", "▭ Doorway", "click a wall")}${opt("erase", "✕ Erase", "click / drag")}
      <button type="button" class="arena-opt" data-clear-walls ${walls.length ? "" : "disabled"}><b>Clear walls</b><small>remove all</small></button></div>
    <span class="sub">Set pieces <small>${(combat.state.mechs || []).length} Mech${(combat.state.mechs || []).length === 1 ? "" : "s"}</small></span>
    <div class="arena-opts">${opt("mech", "🤖 Mech", "tap a hex")}</div>
    <div class="arena-opts">${opt("", "Off", "place fighters")}</div>
    <small class="sub">${tool ? TOOL_HELP[tool] + " " : ""}Climbing 1 level is free, 2 levels +4 move, 3 levels +8 move and Athletics 3; 4 is a wall. Walls block moves and punches; moves go around them. Punches reach only within 1 level.</small></div>`;
}

function setupHTML() {
  const card = (id) => {
    const s = setup[id];
    const placed = Boolean(combat.unit(id).pos);
    const options = Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}" ${s.rating === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("");
    const sprites = SPRITES.map((name) => `<option value="${name}" ${s.sprite === name ? "selected" : ""}>${name.replaceAll("-", " ")}</option>`).join("");
    const where = placed ? "placed ✓" : app.placing === id ? "tap a hex to place" : "not placed";
    // An encounter's fighters are ready-made (party characters, library NPCs).
    if (ENCOUNTER) {
      const player = remotePlayer(id) || (host?.seats?.[id] ? { name: "player offline" } : null);
      return `<div class="setup-card ${app.placing === id ? "selected" : ""}" data-place="${id}">
        <div class="sprite-thumb"><img src="assets/sprites/${s.sprite}-256x64.png" alt=""></div>
        <div><div class="who">${escapeHtml(s.name)} <span class="sub">${s.team === "pc" ? "PC" : "NPC"}</span></div>
          <div class="sub">${where}${s.team === "pc" ? ` · ${player ? escapeHtml(player.name) : "GM plays them"}` : ""}</div></div>
      </div>`;
    }
    const reverence = s.team === "pc"
      ? `<label class="sub">Reverence<br><select data-reverence="${id}" aria-label="${s.name} Reverence">${Array.from({ length: 7 }, (_, i) => `<option value="${i}" ${s.reverence === i ? "selected" : ""}>${i || "none"}</option>`).join("")}</select></label>` : "";
    return `<div class="setup-card ${app.placing === id ? "selected" : ""}" data-place="${id}">
      <div class="sprite-thumb"><img src="assets/sprites/${s.sprite}-256x64.png" alt=""></div>
      <div><div class="who">${s.name} <span class="sub">${s.team === "pc" ? "PC" : "NPC"}</span></div>
        <div class="sub">${where}</div>
        <select data-sprite="${id}" aria-label="${s.name} icon">${sprites}</select></div>
      <div class="setup-selects"><label class="sub">Rating<br><select data-rating="${id}" aria-label="${s.name} rating">${options}</select></label>${reverence}</div>
    </div>`;
  };
  const rules = combat.freeForAll ? "Free-for-all: everyone fights everyone. Last one standing wins." : "Party vs NPCs: the PCs win when every NPC is down.";
  return `<div class="turn-row"><span class="prompt">${ENCOUNTER ? "set up the encounter" : "set up the duel"}</span></div>
    ${app.view === "gm" && !guest ? arenaPickerHTML() + terrainToolsHTML() : ""}
    <div class="setup-grid">${FIGHTER_IDS.map(card).join("")}</div>
    <div class="hint">${rules}</div>
    <div class="hint">Drag a fighter on the map to move them (or tap a card, then a hex).${ENCOUNTER ? "" : " Each Rating sets every Attribute (cheapest dice) with every Skill at 1. Reverence lets a PC spend 2 to reroll."}</div>
    <div class="hint">Click <b>Begin Combat</b> above the ring when ready.</div>`;
}

const ACTION_NAMES = { punch: "Punch", move: "Move", sprint: "Sprint", fire: "Fire Gun", reload: "Reload", draw: "Draw", slash: "Slash", rocket: "Fire Rocket", armor: "Armor", tackle: "Tackle", stand: "Stand Up", prone: "Prone", "mech-enter": "Enter Mech", "mech-exit": "Exit Mech", "mech-rockets": "Triple Rockets", minigun: "Minigun", laser: "Laser Sword", "rocket-feet": "Rocket Feet" };
const actionName = (id) => ACTION_NAMES[id] || "Action";

function phaseRows(timing, current = null, elapsedInPhase = 0) {
  const order = ["preparation", "execution", "recovery"];
  const idx = order.indexOf(current);
  return order.map((phase, i) => {
    const t = timing[phase];
    const seconds = typeof t === "number" ? t : t?.seconds ?? 0;
    const reduction = typeof t === "object" ? t.reduction : 0;
    const cls = current ? (i < idx ? "done" : i === idx ? "now" : "") : "";
    const dur = cls === "now" ? Math.max(0, seconds - elapsedInPhase) : seconds;
    return `<div class="row ${cls}"><span class="sq" style="background:${PHASE_COLORS[phase]}"></span>${phaseLabel[phase]}${reduction > 0.0005 ? `<span class="mod">−${fmt(reduction, 2)}</span>` : ""}<span class="dur" data-dur="${phase}">${fmt(dur, dur < 1 ? 3 : 2)}s</span></div>`;
  }).join("");
}

function causesLine(timing) {
  const causes = ["preparation", "execution", "recovery"].map((phase) => timing[phase]?.causes?.join(" ")).filter(Boolean);
  return [...new Set(causes)].join(" · ");
}

// The big stopwatch and its phase list for one action's timing (the top of
// the action box, and the top of the Melee / Fire Gun windows).
function swRowHTML(timing, name, { moveNoDest = false, extra = "" } = {}) {
  const swTiming = { preparation: timing.preparation?.seconds, execution: moveNoDest ? 1 : timing.execution?.seconds, recovery: timing.recovery?.seconds };
  return `<svg viewBox="0 -22 100 122">${stopwatchSVG({ timing: swTiming, label: name })}</svg>
    <div class="phase-list"><div class="act">${escapeHtml(name)}${extra}</div>${phaseRows(timing)}<div class="causes">${causesLine(timing)}</div></div>`;
}

// Which action the top of the action box shows (Jason, 2026-11-28): the one
// under the pointer, else the one being chosen, else the last one picked
// (e.g. Fire Gun after its window was cancelled), else Melee or Move.
function previewActionId(unit, actions) {
  const ok = (id) => id && actions.some((a) => a.id === id && a.enabled);
  if (app.hoverAct?.unitId === unit.id && ok(app.hoverAct.actionId)) return app.hoverAct.actionId;
  if (ok(app.sel?.actionId)) return app.sel.actionId;
  if (app.sel?.actionId === "wrestle" && ok("tackle")) return "tackle"; // the Wrestle moves are showing
  if (app.lastAct?.unitId === unit.id && ok(app.lastAct.actionId)) return app.lastAct.actionId;
  return ok("punch") ? "punch" : ok("slash") ? "slash" : "move";
}
function previewRowHTML(unit, actionId) {
  const timing = combat.previewTiming(unit.id, actionId, isMoveId(actionId) ? app.sel?.dest : null);
  const dest = isMoveId(actionId) && app.sel?.dest;
  const extra = dest ? ` · ${fmt(timing.execution.seconds * combat.moveSpeedOf(unit, actionId === "rocket-feet") / CONFIG.secondsPerMoveSpeed, 1)} hex` : "";
  return swRowHTML(timing, actionName(actionId), { moveNoDest: isMoveId(actionId) && !dest, extra });
}

function decisionHTML(unit) {
  const actions = combat.availableActions(unit.id);
  if (!app.sel || app.sel.unitId !== unit.id) app.sel = { unitId: unit.id, actionId: null, dest: null, destHex: null };
  const previewId = previewActionId(unit, actions);
  const p = combat.state.pending;
  // Wrestle (Jason, 2026-11-29): Tackle, Detain and Disarm hide behind one
  // Wrestle button to keep the menu short. Tapping it shows them (and Back).
  const wrestling = actions.filter((a) => a.group === "wrestle");
  const wrestleOpen = app.sel.actionId === "wrestle" && wrestling.length > 0;
  const shown = wrestleOpen ? wrestling : actions.filter((a) => a.group !== "wrestle");
  const wrestleButton = !wrestleOpen && wrestling.length
    ? actButton({ attrs: `data-act="wrestle" title="${escapeHtml(wrestling.map((a) => a.label).join(" · "))}"`, name: "Wrestle", time: `${wrestling.filter((a) => a.enabled).length} of ${wrestling.length} ready`, dial: wrestling.some((a) => a.enabled) ? "background:#c77dff" : "background:#2a3a30" })
    : "";
  const backButton = wrestleOpen ? actButton({ attrs: `data-act="wrestle-back"`, name: "Back", time: "all actions", dial: "background:#2a3a30" }) : "";
  const buttons = shown.map((a) => {
    if (!a.enabled) return actButton({ name: a.label, time: a.note, dial: "background:#2a3a30", attrs: "disabled", art: ["fire", "rocket", "slash"].includes(a.id) ? fireGunArt(a) : "" });
    const t = combat.previewTiming(unit.id, a.id, isMoveId(a.id) ? app.sel.dest : null);
    const total = isMoveId(a.id) && (!app.sel.dest || app.sel.actionId !== a.id) ? "pick hex" : `${fmt(t.total, t.total < 1 ? 2 : 1)}s${a.id === "draw" ? " · early" : ""}`;
    return actButton({
      cls: app.sel.actionId === a.id ? "selected" : "", attrs: `data-act="${a.id}"`, name: a.label, time: total,
      art: ["fire", "rocket", "slash"].includes(a.id) ? fireGunArt(a) : "",
      dial: miniDialStyle({ preparation: t.preparation?.seconds, execution: isMoveId(a.id) && !app.sel.dest ? 1 : t.execution?.seconds, recovery: t.recovery?.seconds }),
    });
  }).join("") + wrestleButton + backButton;
  let hint = actions.some((a) => a.id === "fire" && a.enabled)
    ? "Melee and Fire Gun open a window. Move: tap it, then pick a hex."
    : "Melee opens the roll window. Move: tap it, then pick a hex.";
  // Line of sight: say who can't be shot, and why.
  const unseen = actions.find((a) => a.id === "fire")?.unseen || [];
  if (unseen.length) hint += ` <span class="los-note">🚫 No line of sight to ${unseen.map((u) => `<b>${escapeHtml(combat.unit(u.id).character.name)}</b> (${u.reason === "height" ? "high ground in the way" : "wall in the way"})`).join(", ")}.</span>`;
  if (["punch", "fire", "slash", "tackle"].includes(app.sel.actionId)) hint = "Choose in the window.";
  if (wrestleOpen) hint = "Wrestle: grapple someone on your hex. New moves appear here as you unlock them. <b>Back</b> returns to all actions.";
  if (unit.prone && !app.sel.actionId) hint = `You're <b>prone</b>: −${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee, harder to shoot from ${PRONE_RULES.gunMinDistance}+ hexes. Stand Up (${TACKLE_RULES.standSeconds}s) before moving.`;
  if (app.sel.actionId === "stand") hint = `<b>Tap Stand Up again</b> to get up (${fmt(TACKLE_RULES.standSeconds, 1)}s, counts as Recovery: hits on you are ×2).`;
  if (app.sel.actionId === "prone") hint = `<b>Tap Prone again</b> to lie down (${fmt(PRONE_RULES.dropSeconds, 1)}s, counts as Recovery). Prone: shots from ${PRONE_RULES.gunMinDistance}+ hexes get ${PRONE_RULES.gunToHit} To-Hit against you, some guns (like sniper rifles) shoot better from the ground, but Melee gets −${-TACKLE_RULES.proneMeleeDefense} Defense and you must Stand Up to move.`;
  if (app.sel.actionId === "rocket") hint = "<b>Tap a hex on the map</b> to fire the rocket at (one you can see). The blast reaches 3 hexes around it.";
  // Inside a Mech (Jason, 2026-11-29).
  const mech = combat.mechOf(unit);
  if (mech && !app.sel.actionId) {
    const rk = actions.find((a) => a.id === "mech-rockets");
    const mg = actions.find((a) => a.id === "minigun");
    hint = `🤖 <b>${escapeHtml(mech.name)}</b> · can't Dodge (attacks need ${combat.mechDefense(unit)}) · Move Speed 1 · Rockets ${rk.rack} in the rack + ${rk.spare} spare${mech.rackReloadAt != null ? " (loading…)" : ""} · Minigun ${mg.mag}/150${mech.magReloadAt != null ? " (reloading…)" : ""}`;
  }
  if (app.sel.actionId === "mech-rockets") hint = app.sel.destHex
    ? "<b>Tap the green Confirm hex</b> (or Triple Rockets again) to fire. Each of the 3 rockets lands up to 3 hexes from it."
    : "<b>Tap a hex on the map</b> to fire 3 rockets at (one you can see). Each lands up to 3 hexes from it: 2d12 × PER ÷ 3, centre 100%, 1 hex 50%.";
  if (app.sel.actionId === "laser-dash") hint = "<b>Tap where to land</b> (up to 5 hexes, a hex you can see). Then pick someone within 2 hexes of it.";
  if (app.sel.actionId === "mech-enter") hint = `<b>Tap Enter Mech again</b> to climb in (${fmt(combat.previewTiming(unit.id, "mech-enter").total, 1)}s).`;
  if (app.sel.actionId === "mech-exit") hint = `<b>Tap Exit Mech again</b> to climb out onto a free hex next to it (${fmt(combat.previewTiming(unit.id, "mech-exit").total, 1)}s).`;
  if (app.sel.actionId === "reload") hint = `<b>Tap Reload again</b> to reload (${fmt(combat.previewTiming(unit.id, "reload").total, 2)}s, counts as Recovery: hits on you are ×2).`;
  if (app.sel.actionId === "draw") hint = `<b>Tap Draw again</b> to draw now (${fmt(combat.previewTiming(unit.id, "draw").total, 2)}s, counts as Recovery). Drawing early means your Fire Gun shots won't add draw time to Preparation.`;
  if (isMoveId(app.sel.actionId)) {
    const plan = app.sel.plan;
    const doorHexes = plan?.doors ? plan.doors * 1.5 * combat.moveSpeedOf(unit, app.sel.actionId === "rocket-feet") / CONFIG.secondsPerMoveSpeed : 0;
    const climbing = plan ? Math.max(0, plan.extra - doorHexes) : 0;
    const climb = (climbing > 0.05 ? ` Includes <b>+${fmt(climbing, 0)} climbing</b> (2 levels up +4, 3 up +8).` : "")
      + (plan?.doors ? ` Opens <b>${plan.doors} door${plan.doors === 1 ? "" : "s"}</b>: +${fmt(plan.doors * 1.5, 1)}s.` : "");
    const around = plan?.routed ? " The route goes around walls or steep ground." : "";
    const spd = combat.moveSpeedOf(unit, app.sel.actionId === "rocket-feet");
    hint = app.sel.dest ? `<b>Tap the green Confirm hex</b> (or ${actionName(app.sel.actionId)} again) to go. Move Speed ${spd} = ${CONFIG.secondsPerMoveSpeed}s per ${spd} hex.${climb}${around}` : `Tap a hex on the map for the destination.${app.sel.actionId === "rocket-feet" ? " Rocket Feet: Move Speed 10, +3 s Preparation, +3 s Recovery." : ""}`;
  }
  return `
    <div class="turn-row"><span class="prompt">${escapeHtml(unit.character.name)} · choose an action</span><span class="secs" data-live="cmd">${p.commandTotal == null ? "no limit" : ""}</span></div>
    <div class="turn-line" data-live="cmdline"><div></div></div>
    <div class="sw-row" data-preview-row data-unit="${escapeHtml(unit.id)}" data-shown="${previewId}">${previewRowHTML(unit, previewId)}</div>
    <div class="action-row">${buttons}${app.holdArmed
      ? actButton({ cls: "hold-armed", attrs: `data-hold title="Tap again to Hold"`, name: "Tap again", time: "to Hold", dial: "background:#f5a742" })
      : actButton({ attrs: `data-hold title="Wait at ${CONFIG.holdDecisionPercent}% and let others act"`, name: "Hold", time: `wait at ${CONFIG.holdDecisionPercent}%`, dial: "background:#2a3a30" })}</div>
    <div class="hint">${hint}</div>`;
}

// One combat option (Jason, 2026-11-28): the action's name sits in the middle
// of its little stopwatch ring, a tiny line (time or note) below it, and a
// glowing green outline. The options wrap onto new rows as more are added.
// art: a tiny picture inside the ring (Fire Gun shows its gun, in its colour).
function actButton({ cls = "", attrs = "", name, time, dial, art = "" }) {
  return `<button class="act-btn ${cls} ${art ? "has-art" : ""}" type="button" ${attrs}><span class="mini" style="${dial}">${art ? `<span class="act-art">${art}</span>` : ""}<span class="name">${escapeHtml(name)}</span></span><span class="time">${escapeHtml(String(time ?? ""))}</span></button>`;
}
// The gun Fire Gun will use: the one in hand, else the first that can fire.
function fireGunArt(action) {
  const g = action?.guns?.find((x) => x.drawn && x.fireable) || action?.guns?.find((x) => x.fireable) || action?.guns?.[0];
  const item = g && catalogItem(g.weapon);
  return item ? cartMartArt(item, g.color || undefined) : "";
}

function exertionHTML(p) {
  const attackerRolls = p.step === "attack-exertion" || p.step === "damage-confirm";
  const unit = combat.unit(attackerRolls ? p.attackerId : p.targetId);
  const tackle = p.profile?.kind === "tackle";
  const what = p.step === "damage-confirm" ? "damage" : p.step === "attack-exertion" ? (tackle ? "Tackle" : "To-Hit") : (tackle ? "DEX + Composure" : "Dodge");
  if (!controls(unit)) {
    return `<div class="turn-row"><span class="prompt" style="color:#ff6b62">${escapeHtml(unit.character.name)} must roll ${what}</span></div>
      <div class="status-line">Game waiting. ${whoAnswers(unit)}</div>`;
  }
  // The controlling view answers in the roll prompt popup.
  return `<div class="turn-row"><span class="prompt">${escapeHtml(unit.character.name)} · ${what} roll</span></div>
    <div class="status-line">Choose in the roll window.</div>`;
}

// ---------- roll prompts (old Vector roll dialog style) ----------
const PHASE_NAMES = { decision: "Decision", preparation: "Preparation", execution: "Execution", recovery: "Recovery" };

function openAttackPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const punchAction = combat.availableActions(unitId).find((a) => a.id === "punch");
  if (!punchAction) return;
  const targets = punchAction.targets.map((id) => combat.unit(id));
  const target = targets[0];
  const T = target.character;
  const timing = actionTiming(c, "punch");
  const strMult = 1 + 0.1 * attributeRating(c, "STR") * (attributeRating(c, "STR") - 1);
  const phase = combat.effectivePhase(target);
  const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(target, phase) ? SPRINT.dodge : 0); // Sprint: +2 while running
  const core = corePenalty(c) ? ` − Core ${corePenalty(c)}` : "";
  // High ground: +1 To-Hit per level above the target (Jason, 2026-11-28).
  const high = combat.heightAdvantage(unit, target);
  const strike = { panel: strikePanelHTML(c), pick: {} };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Melee Attack",
    title: `Punch → ${T.name}`,
    timingHTML: swRowHTML(timing, "Punch"),
    target: `Target: ${T.name} · now in ${PHASE_NAMES[phase] || phase} (Dodge ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}${phase === "recovery" ? ", drops high die" : ""})`,
    lines: [
      ["To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))} · keep 2 + Melee ${c.skills.Melee} + Punch +${ACTIONS.punch.toHitAdvantage}${high ? ` + High ground +${high}` : ""}${core}`],
      ["vs Dodge", `REA ${diceText(attributeDice(T, "REA"))} · keep 2 + Dodge ${T.skills.Dodge}`],
      ["Damage", `STR ${diceText(attributeDice(c, "STR"))} × ${fmt(strMult, 1)}`],
      ["Timing", `Prep ${fmt(timing.preparation.seconds, 2)}s · Exec ${fmt(timing.execution.seconds, 2)}s · Rec ${fmt(timing.recovery.seconds, 2)}s`],
    ],
    note: `The punch lands ${fmt(timing.preparation.seconds + timing.execution.seconds, 2)}s after you commit. You'll roll To-Hit then (and can spend Exertion). The target's phase may change by then.`,
    targets: targets.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: target.id,
    option: null,
    // Custom Strikes: sliders and saved moves change this punch.
    extraHTML: strike.panel ? `${strike.panel}<div class="vector-roll-summary" data-strike-summary></div>` : "",
    onMount: strike.panel ? (node) => bindStrikePanel(node, unitId, strike.pick, () => {
      const t = combat.previewTiming(unitId, "punch", null, { strike: strike.pick.strike });
      const top = node.querySelector("[data-prompt-timing]");
      if (top) top.innerHTML = swRowHTML(t, strike.pick.strike?.name || "Punch");
      const s = combat.strikeFor(unit, strike.pick.strike);
      const fx = s ? strikeEffects(s) : null;
      node.querySelector("[data-strike-summary]").innerHTML = fx
        ? `<div class="line"><span>${escapeHtml(s.name || "Custom Strike")}</span><b>${fx.toHit >= 0 ? "+" : ""}${fx.toHit} To-Hit · ×${fmt(fx.damage, 1)} damage · ${fmt(t.total, 1)}s in all</b></div>`
        : `<div class="line"><span>Normal punch</span><b>${fmt(t.total, 1)}s in all</b></div>`;
    }) : undefined,
    confirmLabel: "Punch!",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      const result = combat.choose(unitId, { id: "punch", targetId, ...(strike.pick.strike ? { strike: strike.pick.strike } : {}) });
      app.sel = null;
      app.sig = "";
      if (!result.ok) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// ---------- Custom Strikes (Jason, 2026-11-29) ----------
// In the Punch and Katana windows: pick Normal or a saved move, tweak the
// three sliders (Wind-up / Swing / Follow-through, −50%…+50% in 10% steps),
// and save it as a named move (up to 3).
const STRIKE_SLIDERS = [
  ["prep", "Wind-up", "Preparation", (v) => `${v >= 0 ? "+" : ""}${v * STRIKE_RULES.toHitPerStep} To-Hit`],
  ["exec", "Swing", "Execution", (v) => `×${fmt(1 + v * STRIKE_RULES.damagePerStep, 1)} damage`],
  ["rec", "Follow-through", "Recovery", () => "the price of a big swing"],
];
function strikePanelHTML(c) {
  if (!ownsAbility(c, "custom-strikes")) return "";
  return `<div class="strike-panel" data-strike-panel>
    <div class="fire-row"><span class="fire-label">Move<small>Custom Strikes</small></span><div class="fire-seg" data-strike-moves></div></div>
    ${STRIKE_SLIDERS.map(([k, label, phase]) => `<label class="strike-row"><span class="strike-name">${label}<small>${phase}</small></span>
      <input type="range" min="${STRIKE_RULES.minStep}" max="${STRIKE_RULES.maxStep}" step="1" value="0" data-strike="${k}" aria-label="${label}">
      <b data-strike-out="${k}"></b></label>`).join("")}
    <div class="strike-save"><input type="text" maxlength="${STRIKE_RULES.nameLength}" placeholder="Name this move" data-strike-name aria-label="Move name"><button type="button" class="chip-btn" data-strike-save>Save move</button></div>
    <small class="strike-note" data-strike-note></small>
  </div>`;
}
// pick.strike is kept in the 10% steps; onChange re-reads the plan.
function bindStrikePanel(node, unitId, pick, onChange) {
  const panel = node.querySelector("[data-strike-panel]");
  if (!panel) return;
  const c = () => combat.unit(unitId).character;
  pick.strike ||= { prep: 0, exec: 0, rec: 0 };
  const render = () => {
    const s = clampStrike(pick.strike);
    pick.strike = { ...pick.strike, ...s };
    for (const [k, , , text] of STRIKE_SLIDERS) {
      const input = panel.querySelector(`[data-strike="${k}"]`);
      input.value = s[k];
      panel.querySelector(`[data-strike-out="${k}"]`).textContent = `${s[k] > 0 ? "+" : ""}${s[k] * 10}% · ${text(s[k])}`;
    }
    const saved = savedStrikes(c());
    const current = saved.findIndex((m) => m.name === pick.strike.name && m.prep === s.prep && m.exec === s.exec && m.rec === s.rec);
    panel.querySelector("[data-strike-moves]").innerHTML = `<button type="button" data-move="-1" class="${isPlainStrike(s) ? "on" : ""}">Normal</button>`
      + saved.map((m, i) => `<button type="button" data-move="${i}" class="${i === current ? "on" : ""}">${escapeHtml(m.name || `Move ${i + 1}`)}</button>`).join("");
    const bonus = Math.max(s.prep, s.exec, 0);
    const room = saved.length < STRIKE_RULES.maxSaved || saved.some((m) => m.name && m.name === panel.querySelector("[data-strike-name]").value.trim());
    panel.querySelector("[data-strike-save]").disabled = !room || isPlainStrike(s);
    panel.querySelector("[data-strike-note]").textContent = bonus > 0
      ? `A ${bonus * 10}% bonus needs at least +${bonus * 10}% Follow-through.`
      : `Follow-through can go below normal only while neither Wind-up nor Swing is above it.${room ? "" : ` You have ${STRIKE_RULES.maxSaved} saved moves: use the same name to replace one.`}`;
    onChange();
  };
  panel.addEventListener("input", (e) => {
    const k = e.target.dataset.strike;
    if (k) { pick.strike = { ...pick.strike, [k]: Number(e.target.value) }; delete pick.strike.name; render(); }
    if (e.target.matches("[data-strike-name]")) render();
  });
  panel.addEventListener("click", (e) => {
    const move = e.target.closest("[data-move]");
    if (move) {
      const i = Number(move.dataset.move);
      pick.strike = i < 0 ? { prep: 0, exec: 0, rec: 0 } : { ...savedStrikes(c())[i] };
      panel.querySelector("[data-strike-name]").value = pick.strike.name || "";
      render();
    }
    if (e.target.closest("[data-strike-save]")) {
      const name = panel.querySelector("[data-strike-name]").value.trim() || `Move ${savedStrikes(c()).length + 1}`;
      const move = clampStrike({ ...pick.strike, name });
      const list = savedStrikes(c()).filter((m) => m.name !== name);
      if (list.length >= STRIKE_RULES.maxSaved) return;
      setCustomStrikes(unitId, [...list, move]);
      pick.strike = move;
      sound.blip(880);
      render();
    }
  });
  render();
}
// Save a fighter's moves on their character (and the party roster in an
// encounter). A phone asks the GM's computer to do it.
function setCustomStrikes(unitId, list) {
  const clean = (Array.isArray(list) ? list : []).map(clampStrike).filter((m) => !isPlainStrike(m)).slice(0, STRIKE_RULES.maxSaved);
  const c = combat.unit(unitId)?.character;
  if (!c) return;
  c.customStrikes = clean;
  if (guest) { guest.intent("setStrikes", { list: clean }); return; }
  if (ENCOUNTER) {
    const playerId = ENCOUNTER.seats?.[unitId];
    const roster = readRoster();
    if (playerId && roster[playerId]) { roster[playerId].customStrikes = clean; writeRoster(roster); }
  }
}
// The strike line for a window's summary.
function strikeSummary(profile) {
  const s = profile.strike;
  if (!s) return "";
  return `<div class="line"><span>${escapeHtml(s.name || "Custom Strike")}</span><b>${s.toHit >= 0 ? "+" : ""}${s.toHit} To-Hit · ×${fmt(s.damage, 1)} damage</b></div>`;
}

// Tackle (Jason, 2026-11-29): someone on your hex. STR + Brawn vs their
// DEX + Composure; no damage, it knocks people prone.
function openTacklePrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "tackle");
  if (!option?.enabled) return;
  const targets = option.targets.map((id) => combat.unit(id));
  const target = targets[0];
  const T = target.character;
  const timing = actionTiming(c, "tackle");
  const phase = combat.effectivePhase(target);
  const mod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(target, phase) ? SPRINT.dodge : 0);
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Tackle",
    title: `Tackle → ${T.name}`,
    timingHTML: swRowHTML(timing, "Tackle"),
    target: `Target: ${T.name} · now in ${PHASE_NAMES[phase] || phase} (${mod >= 0 ? "+" : ""}${mod}${phase === "recovery" ? ", drops high die" : ""})`,
    lines: [
      ["Tackle", `STR ${diceText(attributeDice(c, "STR"))} · keep 2 + Brawn ${c.skills.Brawn || 0}`],
      ["vs", `DEX ${diceText(attributeDice(T, "DEX"))} · keep 2 + Composure ${T.skills.Composure || 0}`],
      ["Win", "You both go prone, and both actions are interrupted"],
      ["Critical", "Only they go prone (and are interrupted)"],
      ["Critical fail", "You go prone"],
      ["Prone", `−${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee · Stand Up (${TACKLE_RULES.standSeconds}s) before moving`],
    ],
    note: `They can spend ${TACKLE_RULES.poiseCost} Poise to cancel a Tackle that lands. No damage.`,
    targets: targets.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: target.id,
    option: null,
    confirmLabel: "Tackle!",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      const result = combat.choose(unitId, { id: "tackle", targetId });
      app.sel = null;
      app.sig = "";
      if (!result.ok) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// ---------- Mech windows (Jason, 2026-11-29) ----------
// Minigun: tick 1 to 3 targets in the 60° cone. The order you tick them is
// the burst order (2 targets: 1st, 2nd, 1st).
function openMinigunPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "minigun");
  if (!option?.enabled) { app.sel = null; app.sig = ""; return; }
  const w = MECH_WEAPONS["mech-minigun"];
  const timing = combat.previewTiming(unitId, "minigun");
  const boxes = option.targets.map((id, i) => {
    const u = combat.unit(id);
    const d = hexDistance(combat.hexOf(unit), combat.hexOf(u));
    return `<label class="vector-roll-option mech-pick"><input type="checkbox" data-mg="${escapeHtml(id)}" ${i === 0 ? "checked" : ""}> ${escapeHtml(u.character.name)} <small>${d} hex${d === 1 ? "" : "es"} away${combat.inMech(u) ? " · in a Mech (no Dodge)" : ""}</small></label>`;
  }).join("");
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Mech · Minigun",
    title: "Minigun",
    cls: "see-map", // the cone shows on the map above
    timingHTML: swRowHTML(timing, "Minigun"),
    target: "Tick 1 to 3 targets that fit inside one 60° cone (the Mech turns to aim).",
    lines: [
      ["To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))} · keep 2 + Ordnance ${c.skills.Ordnance || 0} · 3 targets +1 · 2 targets +3 · 1 target +5 · no Aim`],
      ["Bursts", "Three 0.5 s bursts, each its own To-Hit vs Dodge (3 targets: one each · 2: 1st, 2nd, 1st · 1: all three)"],
      ["Damage", "Each burst that hits: 5 separate 1d6 × PER hits (each meets armor on its own)"],
      ["Ammo", `${option.mag}/${w.magazine} · 10 a burst · reloads itself 60 s after it runs dry`],
    ],
    note: `${fmt(timing.total, 1)}s · To-Hit DEX + Ordnance ${c.skills.Ordnance || 0}, +1 / +3 / +5 for 3 / 2 / 1 targets · 3 bursts, each 5 × 1d6 × PER · ${option.mag}/${w.magazine} rounds. The map shows the cone: green fits, pink doesn't.`,
    extraHTML: `<div class="mech-picks">${boxes}</div>`,
    readExtra: (node) => [...node.querySelectorAll("[data-mg]")].filter((n) => n.checked).map((n) => n.dataset.mg),
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onConfirm: ({ extra }) => {
      const targets = (extra || []).slice(0, 3);
      const result = combat.choose(unitId, { id: "minigun", targets });
      app.sel = null;
      app.sig = "";
      if (!result.ok) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
  // No more than 3 ticks. The map shows the 60° cone the Mech would fire
  // into, aimed at the middle of the ticked targets: green when they all
  // fit inside it, magenta when they don't.
  const picks = [...document.querySelectorAll(".vector-modal [data-mg]")];
  const drawCone = () => {
    const ticked = picks.filter((x) => x.checked).map((x) => combat.unit(x.dataset.mg)).filter((u) => u?.pos);
    if (!ticked.length) { app.cone = null; return; }
    const mid = { x: ticked.reduce((s, u) => s + u.pos.x, 0) / ticked.length, y: ticked.reduce((s, u) => s + u.pos.y, 0) / ticked.length };
    const far = Math.max(...ticked.map((u) => Math.hypot(u.pos.x - unit.pos.x, u.pos.y - unit.pos.y)));
    app.cone = { from: { ...unit.pos }, heading: (Math.atan2(mid.y - unit.pos.y, mid.x - unit.pos.x) * 180) / Math.PI, degrees: w.coneDegrees, length: far + board.radius * 1.2, ok: combat.coneFits(unit, ticked) };
  };
  picks.forEach((n) => n.addEventListener("change", () => {
    if (picks.filter((x) => x.checked).length > 3) n.checked = false;
    drawCone();
  }));
  drawCone();
}

// Laser Sword: someone within 2 hexes, or Dash (+3 s Preparation, fly up to
// 5 hexes, +4 To-Hit, double damage dice). dashHex: where the dash lands.
function openLaserPrompt(unitId, dashHex) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const w = MECH_WEAPONS["mech-sword"];
  const from = dashHex || combat.hexOf(unit);
  const reach = combat.swordTargets(unit, from);
  const timing = combat.previewTiming(unitId, "laser", null, { dashHex });
  const dmg = `${dashHex ? 12 : 6}d8 × STR`;
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: dashHex ? "Mech · Laser Sword · Dash" : "Mech · Laser Sword",
    title: reach.length ? `Laser Sword → ${reach[0].character.name}` : "Laser Sword",
    timingHTML: swRowHTML(timing, dashHex ? "Laser Sword · Dash" : "Laser Sword"),
    target: reach.length ? `Reach: 2 hexes${dashHex ? ` from where you land (hex ${dashHex.col + 1},${dashHex.row + 1})` : ""}.` : dashHex ? "No one within 2 hexes of that landing spot. Pick another." : "No one within 2 hexes. Dash to reach farther.",
    lines: [
      ["To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))} · keep 2 + Ordnance ${c.skills.Ordnance || 0} + ${w.toHit}${dashHex ? ` + Dash ${w.dash.toHit}` : ""}`],
      ["Damage", `${dmg} · skips every △ Shield (□ Shells still block)`],
      ["Dash", dashHex ? `+${w.dash.seconds} s Preparation flying there, +${w.dash.toHit} To-Hit, double damage dice` : `+${w.dash.seconds} s Preparation: fly up to ${w.dash.hexes} hexes, then strike: +${w.dash.toHit} To-Hit and double damage dice`],
    ],
    targets: reach.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: reach[0]?.id || null,
    extraHTML: `<button type="button" class="secondary mech-dash-btn" data-dash>${dashHex ? "↺ Pick another landing hex" : "🚀 Dash (pick a hex)"}</button>`,
    confirmLabel: reach.length ? "Strike!" : "OK",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      if (!reach.length) { app.sel = null; app.sig = ""; return; }
      const result = combat.choose(unitId, { id: "laser", targetId, ...(dashHex ? { dashHex: { col: dashHex.col, row: dashHex.row } } : {}) });
      app.sel = null;
      app.sig = "";
      if (!result.ok) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
  document.querySelector(".vector-modal [data-dash]")?.addEventListener("click", () => {
    closePrompt();
    app.sel = { unitId, actionId: "laser-dash", dest: null, destHex: null };
    app.sig = "";
  });
}

// Fire Gun (Jason, 2026-11-28): pick the target, the gun, how many times to
// Aim (0-4, unlocked at PER 4), one or two hands, and whether to Reload after.
// Everything below updates live as the choices change.
function openFirePrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const fire = combat.availableActions(unitId).find((a) => a.id === "fire");
  if (!fire?.enabled) return;
  const pick = { gunUid: (fire.guns.find((g) => g.fireable) || fire.guns[0]).uid, targetId: fire.targets[0], aims: 0, twoHanded: false, reload: false };
  const gunInfo = () => fire.guns.find((g) => g.uid === pick.gunUid);
  const gunsHTML = fire.guns.length > 1
    ? `<div class="fire-row"><span class="fire-label">Gun</span><div class="fire-seg" data-guns>${fire.guns.map((g) => `<button type="button" data-gun="${escapeHtml(g.uid)}" ${g.fireable ? "" : "disabled"}>${escapeHtml(g.color ? `${g.color} ` : "")}${escapeHtml(g.name)} <small>${g.mag}/${g.magazine}${g.drawn ? " · in hand" : ""}</small></button>`).join("")}</div></div>` : "";
  const aimHTML = fire.canAim
    ? `<div class="fire-row"><span class="fire-label">Aim<small>each: +${aimSecondsFor(c)}s Prep, +${gunInfo().aimBonus} To-Hit, +1 PER die</small></span>
        <div class="fire-stepper"><button type="button" data-aim="-1" aria-label="Aim less">−</button><b data-aims>0</b><button type="button" data-aim="1" aria-label="Aim more">+</button></div></div>`
    : `<div class="fire-row locked"><span class="fire-label">Aim</span><span class="fire-lock">🔒 Unlocks at Perception 4</span></div>`;
  // Drawing (Jason, 2026-11-28: "it needs to be clearer"): a holstered gun
  // is drawn as part of the shot, adding the draw time to Preparation.
  const extraHTML = `<div class="fire-controls">
      ${gunsHTML}
      <div class="fire-row"><span class="fire-label">Holster</span><span class="fire-draw" data-draw-note></span></div>
      ${aimHTML}
      <div class="fire-row" data-burst-row hidden><span class="fire-label">3-Round Burst<small>3 rounds · +2 To-Hit · Recovery ×3 · multipliers halved · hits 1-3 times</small></span><div class="fire-seg" data-burst></div></div>
      <div class="fire-row"><span class="fire-label">Hands</span><div class="fire-seg" data-hands></div></div>
      <div class="fire-row"><span class="fire-label">Reload after<small>+${GUN_RULES.reloadSeconds}s Recovery</small></span><div class="fire-seg" data-reload></div></div>
    </div>
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const g = gunInfo();
    const plan = combat.firePlan(unit, pick);
    const hands = node.querySelector("[data-hands]");
    // Combat Rifle: the 3-Round Burst switch (needs 3 rounds in the magazine).
    const burstRow = node.querySelector("[data-burst-row]");
    burstRow.hidden = !g.burst;
    if (g.burst) {
      if (!g.canBurst) pick.burst = false;
      node.querySelector("[data-burst]").innerHTML = `<button type="button" data-bst="0" class="${pick.burst ? "" : "on"}">Single</button><button type="button" data-bst="1" class="${pick.burst ? "on" : ""}" ${g.canBurst ? "" : "disabled"}>Burst${g.canBurst ? "" : " <small>needs 3 rounds</small>"}</button>`;
    } else pick.burst = false;
    const signedMod = (n) => (n ? `${n > 0 ? "+" : ""}${n} To-Hit` : "no change");
    if (g.hands === 2) hands.innerHTML = `<span class="fire-fixed">Two hands only</span>`;
    else hands.innerHTML = `<button type="button" data-two="0" class="${pick.twoHanded ? "" : "on"}">One hand <small>${signedMod(g.oneHandMod)}</small></button><button type="button" data-two="1" class="${pick.twoHanded ? "on" : ""}" ${plan.ok && combat.canTwoHand(unit, plan.gun) ? "" : "disabled"}>Two hands <small>${signedMod(g.twoHandBonus)}</small></button>`;
    // Bearkiller up close: aiming does nothing there.
    const aimRow = node.querySelector("[data-aims]")?.closest(".fire-row");
    if (aimRow) {
      aimRow.classList.toggle("fixed", Boolean(plan.ok && plan.close));
      const small = aimRow.querySelector("small");
      if (small) small.textContent = plan.ok && plan.close ? "no effect up close (To-Hit is fixed)" : `each: +${aimSecondsFor(c)}s Prep, +${g.aimBonus} To-Hit, +1 PER die`;
    }
    // The title and the carry row follow the chosen gun.
    const title = node.querySelector(".vector-roll-head h2");
    if (title) title.textContent = `${g.color ? `${g.color} ` : ""}${g.name}`;
    const onBack = WEAPONS[g.weapon]?.carry === "back";
    const carryLabel = node.querySelector("[data-draw-note]")?.closest(".fire-row")?.querySelector(".fire-label");
    if (carryLabel) carryLabel.textContent = onBack ? "Back strap" : "Holster";
    const drawNote = node.querySelector("[data-draw-note]");
    if (drawNote) drawNote.innerHTML = g.drawn
      ? `<b class="in-hand">✓ In your hand${g.hands === 2 ? "s" : ""}</b><small>No draw time.</small>`
      : `<b class="holstered">+${g.drawSeconds}s to Preparation</b><small>It's ${onBack ? "on your back" : "holstered"}, so this shot draws it first. Use <b>Draw</b> on an earlier turn to skip this.</small>`;
    const relSmall = node.querySelector("[data-reload]")?.closest(".fire-row")?.querySelector("small");
    if (relSmall) relSmall.textContent = `+${g.reloadSeconds}s Recovery`;
    const ammo = ammoCount(c, g.ammo);
    node.querySelector("[data-reload]").innerHTML = `<button type="button" data-rel="0" class="${pick.reload ? "" : "on"}">No</button><button type="button" data-rel="1" class="${pick.reload ? "on" : ""}" ${ammo > 0 ? "" : "disabled"}>Yes <small>${ammo} ${g.ammo} left</small></button>`;
    node.querySelectorAll("[data-gun]").forEach((b) => b.classList.toggle("on", b.dataset.gun === pick.gunUid));
    const aims = node.querySelector("[data-aims]");
    if (aims) aims.textContent = String(plan.ok ? plan.aims : pick.aims);
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    // The stopwatch at the top follows the choices (Aim, Draw, Reload).
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, `Fire Gun${plan.burst ? " · Burst" : ""}${plan.aims ? ` · Aim ×${plan.aims}` : ""}`);
    const pf = plan.profile;
    const T = plan.target.character;
    const phase = combat.effectivePhase(plan.target);
    const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(plan.target, phase) ? SPRINT.dodge : 0); // Sprint: +2 while running
    const mods = pf.close
      ? `Up close (${pf.distance} away): fixed ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}, nothing else counts`
      : [`Gun ${pf.mods.GUN}`, pf.mods.AIM ? `Aim +${pf.mods.AIM}` : "", pf.mods.TWO ? `Two hands +${pf.mods.TWO}` : "", pf.mods.ONE ? `One hand ${pf.mods.ONE}` : "", pf.mods.RNG ? `Range ${pf.mods.RNG} (${pf.between} hex between)` : "", pf.mods.HIGH ? `High ground +${pf.mods.HIGH}` : "", pf.mods.BURST ? `Burst +${pf.mods.BURST}` : "", pf.mods.PRONE ? `Prone target ${pf.mods.PRONE}` : "", pf.mods.BRACE ? `Fired prone +${pf.mods.BRACE}` : "", pf.mods.POINT ? `Point blank +${pf.mods.POINT}` : ""].filter(Boolean).join(" · ");
    const t = plan.timing;
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    sum.innerHTML = line("To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))}${pf.extraDice.length ? ` + PER ${diceText(pf.extraDice)}` : ""} · keep 2 + Firearms ${c.skills.Firearms || 0} · ${mods} = ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}`)
      + line("vs Dodge", `${T.name}: REA ${diceText(attributeDice(T, "REA"))} · keep 2 + Dodge ${T.skills?.Dodge || 0} · ${PHASE_NAMES[phase] || phase} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}`)
      + line("Damage", `${diceText(pf.damageDice)} × ${fmt(1 + 0.1 * attributeRating(c, "PER") * (attributeRating(c, "PER") - 1), 1)} PER`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`)
      + line("Magazine", `${g.mag}/${g.magazine} ${g.ammo}${plan.burst ? " · uses 3" : ""}`)
      + (plan.burst ? line("Burst", "Multipliers keep half their bonus. Misses their Dodge by 6+: 3 hits · 2-5: 2 hits · 0-1: 1 hit") : "")
      + `<div class="note">The shot fires ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s after you commit. You'll roll To-Hit then (and can spend Exertion).</div>`;
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Fire Gun",
    title: `${gunInfo().name}`,
    timingHTML: "", // filled in by update() with the live timing
    // One target: it's chosen for you, but the window still names it
    // (Jason, 2026-11-28). Several: a Target picker shows instead.
    target: fire.targets.length === 1 ? `Target: ${combat.unit(fire.targets[0]).character.name}` : null,
    lines: [],
    targets: fire.targets.map((id) => ({ id, label: combat.unit(id).character.name })),
    selectedTarget: pick.targetId,
    extraHTML,
    option: null,
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector("[data-target]")?.addEventListener("change", (e) => { pick.targetId = e.target.value; update(node); });
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.gun) { pick.gunUid = b.dataset.gun; pick.twoHanded = false; }
        if (b.dataset.aim) pick.aims = Math.max(0, Math.min(GUN_RULES.maxAims, pick.aims + Number(b.dataset.aim)));
        if (b.dataset.two) pick.twoHanded = b.dataset.two === "1";
        if (b.dataset.rel) pick.reload = b.dataset.rel === "1";
        if (b.dataset.bst) pick.burst = b.dataset.bst === "1";
        update(node);
      });
      update(node);
    },
    onConfirm: ({ targetId }) => {
      const result = combat.choose(unitId, { id: "fire", ...pick, targetId: targetId || pick.targetId });
      app.sel = null;
      app.sig = "";
      if (result && result.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Katana (Jason's melee weapon, 2026-11-28): pick the target and one or two
// hands (one hand rolls 1d10 instead of 2d10). Drawn from its sheath as
// part of the swing if it isn't in hand already.
function openSlashPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "slash");
  if (!option?.enabled) return;
  const blade = option.guns.find((g) => g.drawn) || option.guns[0];
  const pick = { gunUid: blade.uid, targetId: option.targets[0], twoHanded: combat.canTwoHand(unit, combat.gun(unit, blade.uid)) };
  const w = WEAPONS[blade.weapon];
  const extraHTML = `<div class="fire-controls">
      <div class="fire-row"><span class="fire-label">Sheath</span><span class="fire-draw" data-draw-note></span></div>
      <div class="fire-row"><span class="fire-label">Hands</span><div class="fire-seg" data-hands></div></div>
    </div>
    ${strikePanelHTML(c)}
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const plan = combat.slashPlan(unit, pick);
    const canTwo = combat.canTwoHand(unit, combat.gun(unit, pick.gunUid));
    if (!canTwo) pick.twoHanded = false;
    node.querySelector("[data-hands]").innerHTML = `<button type="button" data-two="0" class="${pick.twoHanded ? "" : "on"}">One hand <small>${diceText(w.oneHandDice || w.damageDice)}</small></button><button type="button" data-two="1" class="${pick.twoHanded ? "on" : ""}" ${canTwo ? "" : "disabled"}>Two hands <small>${diceText(w.damageDice)}</small></button>`;
    node.querySelector("[data-draw-note]").innerHTML = blade.drawn
      ? `<b class="in-hand">✓ In your hand</b><small>No draw time.</small>`
      : `<b class="holstered">+${blade.drawSeconds}s to Preparation</b><small>It's sheathed, so this swing draws it first. Use <b>Draw</b> on an earlier turn to skip this.</small>`;
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, w.name);
    const T = plan.target.character;
    const phase = combat.effectivePhase(plan.target);
    const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(plan.target, phase) ? SPRINT.dodge : 0); // Sprint: +2 while running
    const str = attributeRating(c, "STR");
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    const t = plan.timing;
    const strikeBit = plan.profile.strike ? ` · ${plan.profile.strike.name || "Strike"} ${plan.profile.strike.toHit >= 0 ? "+" : ""}${plan.profile.strike.toHit}` : "";
    sum.innerHTML = line("To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))} · keep 2 + Melee ${c.skills.Melee || 0} · ${w.name} +${w.toHit}${plan.profile.mods.HIGH ? ` · High ground +${plan.profile.mods.HIGH}` : ""}${strikeBit} = ${plan.profile.modifier >= 0 ? "+" : ""}${plan.profile.modifier}`)
      + line("vs Dodge", `${T.name}: REA ${diceText(attributeDice(T, "REA"))} · keep 2 + Dodge ${T.skills?.Dodge || 0} · ${PHASE_NAMES[phase] || phase} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}`)
      + line("Damage", `${diceText(plan.profile.damageDice)} × ${fmt(1 + 0.1 * str * (str - 1), 1)} STR${plan.profile.strike && plan.profile.strike.damage !== 1 ? ` × ${fmt(plan.profile.strike.damage, 1)} ${plan.profile.strike.name || "strike"}` : ""} · a critical adds ×${w.critExtra}`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`)
      + `<div class="note">The blade lands ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s after you commit. Its long Recovery (${fmt(t.recovery.seconds, 2)}s) is when hits on you count ×2.</div>`;
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: `Melee · ${w.name}`,
    title: `${blade.color ? `${blade.color} ` : ""}${w.name}`,
    timingHTML: "",
    target: option.targets.length === 1 ? `Target: ${combat.unit(option.targets[0]).character.name}` : null,
    lines: [],
    targets: option.targets.map((id) => ({ id, label: combat.unit(id).character.name })),
    selectedTarget: pick.targetId,
    extraHTML,
    option: null,
    confirmLabel: "Strike!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector("[data-target]")?.addEventListener("change", (e) => { pick.targetId = e.target.value; update(node); });
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.two) pick.twoHanded = b.dataset.two === "1";
        update(node);
      });
      bindStrikePanel(node, unitId, pick, () => update(node));
      update(node);
    },
    onConfirm: ({ targetId }) => {
      const result = combat.choose(unitId, { id: "slash", ...pick, targetId: targetId || pick.targetId });
      app.sel = null;
      app.sig = "";
      if (result && result.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Rocket Launcher (2026-11-28): first tap Fire Rocket, then a hex on the map;
// this window then shows who the blast would catch, Aim and Reload after.
function openRocketPrompt(unitId, hex) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "rocket");
  if (!option?.enabled) return;
  const launcher = option.guns.find((g) => g.fireable) || option.guns[0];
  const pick = { gunUid: launcher.uid, targetHex: { col: hex.col, row: hex.row }, aims: 0, reload: false };
  const aimHTML = option.canAim
    ? `<div class="fire-row"><span class="fire-label">Aim<small>each: +${aimSecondsFor(c)}s Prep, +${launcher.aimBonus} To-Hit, +1 PER die</small></span>
        <div class="fire-stepper"><button type="button" data-aim="-1" aria-label="Aim less">−</button><b data-aims>0</b><button type="button" data-aim="1" aria-label="Aim more">+</button></div></div>`
    : `<div class="fire-row locked"><span class="fire-label">Aim</span><span class="fire-lock">🔒 Unlocks at Perception 4</span></div>`;
  const extraHTML = `<div class="fire-controls">
      <div class="fire-row"><span class="fire-label">Back strap</span><span class="fire-draw" data-draw-note></span></div>
      ${aimHTML}
      <div class="fire-row"><span class="fire-label">Reload after<small>+${launcher.reloadSeconds}s Recovery</small></span><div class="fire-seg" data-reload></div></div>
    </div>
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const plan = combat.rocketPlan(unit, pick);
    node.querySelector("[data-draw-note]").innerHTML = launcher.drawn
      ? `<b class="in-hand">✓ In your hands</b><small>No draw time.</small>`
      : `<b class="holstered">+${launcher.drawSeconds}s to Preparation</b><small>It's on your back, so this shot draws it first.</small>`;
    const ammo = ammoCount(c, launcher.ammo);
    node.querySelector("[data-reload]").innerHTML = `<button type="button" data-rel="0" class="${pick.reload ? "" : "on"}">No</button><button type="button" data-rel="1" class="${pick.reload ? "on" : ""}" ${ammo > 0 ? "" : "disabled"}>Yes <small>${ammo} left</small></button>`;
    const aims = node.querySelector("[data-aims]");
    if (aims) aims.textContent = String(plan.ok ? plan.aims : pick.aims);
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, `Fire Rocket${plan.aims ? ` · Aim ×${plan.aims}` : ""}`);
    const pf = plan.profile;
    const per = attributeRating(c, "PER");
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    const t = plan.timing;
    const flight = rocketFlightSeconds(board, unit.pos, hexCenter(board, pick.targetHex));
    const mods = [`Launcher ${pf.mods.GUN}`, pf.mods.AIM ? `Aim +${pf.mods.AIM}` : "", pf.mods.RNG ? `Range ${pf.mods.RNG}` : "", pf.mods.HIGH ? `High ground +${pf.mods.HIGH}` : ""].filter(Boolean).join(" · ");
    const caught = plan.inBlast.length
      ? plan.inBlast.map((v) => `${combat.unit(v.id).character.name}${v.id === unitId ? " (you!)" : ""} ${Math.round(v.share * 100)}%`).join(" · ")
      : "no one right now";
    sum.innerHTML = line("To-Hit", `DEX ${diceText(attributeDice(c, "DEX"))}${pf.extraDice.length ? ` + PER ${diceText(pf.extraDice)}` : ""} · keep 2 + ${pf.skill} ${c.skills[pf.skill] || 0} · ${mods} = ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}`)
      + line("Needs", `${pf.targetNumber}+ to land on the hex (no Dodge). Miss: drifts 1 hex (2 if you miss by ${ROCKET_RULES.driftFarMiss}+). ${pf.targetNumber * 2}+: critical ×2`)
      + line("Damage", `${diceText(pf.damageDice)} × ${fmt(1 + 0.1 * per * (per - 1), 1)} PER, rolled once for the whole blast`)
      + line("Blast now", caught)
      + line("Blast", "same hex 100% · 1 hex 75% · 2 hexes 50% · 3 hexes 25%, pushed back 1 hex per 25% less")
      + line("Flight", `${fmt(flight, 2)}s after the To-Hit roll (people can move in or out meanwhile)`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`);
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Fire Rocket",
    title: `${launcher.color ? `${launcher.color} ` : ""}${launcher.name}`,
    timingHTML: "",
    target: `Target: hex ${hex.col + 1}, ${hex.row + 1}`,
    lines: [],
    extraHTML,
    option: null,
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.aim) pick.aims = Math.max(0, Math.min(GUN_RULES.maxAims, pick.aims + Number(b.dataset.aim)));
        if (b.dataset.rel) pick.reload = b.dataset.rel === "1";
        update(node);
      });
      update(node);
    },
    onConfirm: () => {
      const result = combat.choose(unitId, { id: "rocket", ...pick });
      app.sel = null;
      app.sig = "";
      if (result && result.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

function openDefensePrompt(p) {
  const target = combat.unit(p.targetId);
  const attacker = combat.unit(p.attackerId);
  const T = target.character;
  // Showstopper: the GM judges the attacker's narration here (GM's screen only).
  const show = !guest && combat.hasShowstopper(p) && p.showstopper == null;
  const setShow = (extra) => { if (show) combat.setShowstopper(extra ?? 1); };
  openPrompt({
    kind: "defense",
    urgent: true, // red: the game is waiting for this player
    key: `defense:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "Defend now · game waiting",
    title: `${T.name} defends`,
    target: p.profile?.kind === "tackle" ? `${attacker.character.name} tries to Tackle you: ${p.attack.check.total}` : `${attacker.character.name} rolled To-Hit ${p.attack.check.total}`,
    lines: [
      [combat.defenseOf(p).skill === "Dodge" ? "Dodge" : `${combat.defenseOf(p).attribute} + ${combat.defenseOf(p).skill}`, combat.rollDescription()],
      ["Phase", `${PHASE_NAMES[p.targetPhase] || p.targetPhase}${target.prone ? " · prone (−4 vs Melee)" : ""}`],
    ],
    note: p.profile?.kind === "tackle" ? "Beat the Tackle to stay on your feet. Double it and the tackler falls instead." : "Beat the To-Hit to dodge. Double it and the attacker critically fails.",
    extraHTML: show ? showstopperSliderHTML(attacker.character) : "",
    readExtra: show ? readShowstopper : undefined,
    exertion: T.exertion.max > 0 ? { current: T.exertion.current, max: T.exertion.max } : null,
    core: coreInfo(T, "Dodge roll"),
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onMount: show ? bindShowstopperSlider : undefined,
    onConfirm: ({ option, negateCore, extra }) => { setShow(extra); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    onPhysical: ({ option, negateCore, extra }) => { setShow(extra); usePhysicalDice(p, "defense-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
  });
}

// Showstopper: the GM's slider, ×1.0 to ×1.5 in steps of 0.1.
function showstopperSliderHTML(A) {
  return `<div class="showstopper-block"><div class="skill-control-heading"><div><span>Showstopper</span><small>How well did ${escapeHtml(A.name)} narrate the attack? Bonus damage if it hits.</small></div><strong data-show-readout>×1.0</strong></div>
    <input type="range" min="1" max="1.5" step="0.1" value="1" data-show aria-label="Showstopper multiplier"></div>`;
}
function readShowstopper(node) { return Number(node.querySelector("[data-show]")?.value || 1); }
function bindShowstopperSlider(node) {
  const input = node.querySelector("[data-show]");
  input?.addEventListener("input", () => { node.querySelector("[data-show-readout]").textContent = `×${Number(input.value).toFixed(1)}`; });
}

// Showstopper with no GM Dodge window (a player's character defends, or a
// rocket): the GM gets this popup before the damage.
function openShowstopperPrompt(p) {
  const A = combat.unit(p.attackerId).character;
  openPrompt({
    kind: "showstopper", urgent: true,
    key: `showstopper:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "GM · Showstopper",
    title: `${A.name} hits: how good was the narration?`,
    target: "Pick a bonus for the damage. ×1.0 is no bonus.",
    extraHTML: showstopperSliderHTML(A),
    readExtra: readShowstopper,
    onMount: bindShowstopperSlider,
    confirmLabel: "Set the bonus",
    cancelLabel: null,
    onConfirm: ({ extra }) => { combat.setShowstopper(extra ?? 1); app.sig = ""; },
  });
}

// Lost Core marks for a roll window: the crosses and the penalty they cause.
function coreInfo(c, rollName) {
  return { lost: CONFIG.coreMarks - c.hp.core, total: CONFIG.coreMarks, penalty: corePenalty(c), resilience: c.skills?.Resilience || 0, rollName };
}

// "Enter Physical Dice": remember that the next roll for this attack should
// be typed in rather than thrown on screen (see maybeStartRoll).
const rollKey = (p, step = p.step) => `${p.attackerId}:${p.targetId}:${p.batchId}:${step}`;
function usePhysicalDice(p, rollStep) {
  app.physicalRoll = rollKey(p, rollStep);
}

function openToHitPrompt(p) {
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const A = attacker.character;
  // Rocket: no target to Dodge; the roll decides where it lands.
  if (p.profile?.rocket) {
    const need = p.profile.targetNumber;
    openPrompt({
      kind: "tohit", urgent: true,
      key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: `${p.profile.name} fires · roll To-Hit`,
      title: `${A.name} → hex ${p.targetHex.col + 1}, ${p.targetHex.row + 1}`,
      target: `No Dodge. ${need}+ lands on the hex · ${need * 2}+ is a critical · a miss drifts 1 hex (2 if you miss by ${ROCKET_RULES.driftFarMiss}+)`,
      lines: [["To-Hit", combat.rollDescription()]],
      note: "The rocket then flies to where it lands, and explodes.",
      exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
      core: coreInfo(A, "To-Hit roll"),
      confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
      onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    });
    return;
  }
  const phase = p.targetPhase;
  const dodgeMod = combat.dodgeModifier(p); // phase, Sprint (+2 while running), prone (−4 vs Melee)
  const def = combat.defenseOf(p);
  const tackle = p.profile?.kind === "tackle";
  const defName = def.skill === "Dodge" ? "Dodge" : `${def.attribute} + ${def.skill}`;
  openPrompt({
    kind: "tohit",
    urgent: true, // red: the game is waiting for this player
    key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: tackle ? "Tackle · roll STR + Brawn" : p.profile?.kind === "gun" ? `${p.profile.name} fires${p.profile.burst ? " a burst" : ""} · roll To-Hit` : p.profile?.kind === "melee" ? `${p.profile.name} slashes · roll To-Hit` : "Punch lands · roll To-Hit",
    title: `${A.name} → ${target.character.name}`,
    target: `${target.character.name} is in ${PHASE_NAMES[phase] || phase}${target.prone ? " and prone" : ""} (${defName} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}${phase === "recovery" ? ", drops high die" : ""})`,
    lines: [
      [tackle ? "Tackle" : "To-Hit", combat.rollDescription()],
      [`vs ${defName}`, `${def.attribute} ${diceText(attributeDice(target.character, def.attribute))} · keep 2 + ${def.skill} ${target.character.skills[def.skill] || 0}`],
    ],
    note: tackle ? "Beat them and you both go down (prone). Double them and only they go down. If they double you, you go down." : "Beat their Dodge to hit. Double it for a critical hit.",
    exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
    core: coreInfo(A, "To-Hit roll"),
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
  });
}

function openDamagePrompt(p) {
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const A = attacker.character;
  // The rocket exploded: one damage roll for everyone in the blast.
  if (p.blast) {
    const who = p.blast.victims.map((v) => `${combat.unit(v.id).character.name} ${Math.round(v.share * 100)}%${v.distance ? ` (${v.distance} hex${v.distance === 1 ? "" : "es"} away)` : " (same hex)"}`).join(" · ");
    openPrompt({
      kind: "damage", urgent: true,
      key: `damage:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: p.outcome.critical ? "Critical blast · roll damage" : "Blast · roll damage",
      kickerHTML: p.outcome.critical ? `<span class="crit-rainbow">Critical blast</span> · roll damage` : null,
      title: `💥 ${A.name}'s rocket explodes`,
      target: `Caught: ${who}`,
      lines: [["Damage", combat.rollDescription()]],
      note: "One roll for the whole blast; each person takes their share, and anyone not in the centre is blown back.",
      option: null, confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: () => { combat.confirmDamageRoll(); app.sig = ""; },
      onPhysical: () => { usePhysicalDice(p, "damage-roll"); combat.confirmDamageRoll(); app.sig = ""; },
    });
    return;
  }
  const vs = `To-Hit ${p.attack.check.total} vs Dodge ${p.defense.check.total}`;
  // Broken Vessel Shot / Mega-Power Melee: Exertion powers up the multiplier.
  const power = combat.damagePowerFor(p);
  const powerPicker = power && A.exertion.current > 0 ? {
    current: A.exertion.current, max: A.exertion.max,
    title: power.name, sub: "Its own damage multiplier: 1 point ×1.5, 2 points ×2, 3 points ×2.5…",
    readout: (n) => `×${fmt(1 + n * 0.5, 1)} damage`,
  } : null;
  openPrompt({
    kind: "damage",
    urgent: true, // red: the game is waiting for this player
    key: `damage:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: p.outcome.critical ? "Critical hit · roll damage" : "Hit · roll damage",
    // CRITICAL HIT gets the rainbow treatment.
    kickerHTML: p.outcome.critical ? `<span class="crit-rainbow">Critical hit</span> · roll damage` : null,
    title: `${A.name} → ${target.character.name}`,
    target: vs,
    lines: [
      ["Damage", combat.rollDescription()],
      ["Target", `${target.character.name} · ${PHASE_NAMES[p.targetPhase] || p.targetPhase}`],
    ],
    note: "You confirm the dice; the multipliers slam down in the damage show.",
    option: null,
    exertion: powerPicker,
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onConfirm: ({ option } = {}) => { combat.confirmDamageRoll(option || 0); app.sig = ""; },
    onPhysical: ({ option } = {}) => { usePhysicalDice(p, "damage-roll"); combat.confirmDamageRoll(option || 0); app.sig = ""; },
  });
}

// Sidestep (Ability): after a successful Dodge, hop 1 hex (or stay). Only the
// open hexes are offered: no walls, closed doors or steep climbs.
const COMPASS = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
const ARROWS = { E: "→", SE: "↘", S: "↓", SW: "↙", W: "←", NW: "↖", N: "↑", NE: "↗" };
function openSidestepPrompt(p) {
  const target = combat.unit(p.targetId);
  const hexes = combat.sidestepHexes(target);
  const options = hexes.map((h) => {
    const to = hexCenter(board, h);
    const deg = (Math.atan2(to.y - target.pos.y, to.x - target.pos.x) * 180) / Math.PI;
    const dir = COMPASS[(Math.round(deg / 45) + 8) % 8];
    return { h, dir };
  });
  const CLOCKWISE = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  options.sort((a, b) => CLOCKWISE.indexOf(a.dir) - CLOCKWISE.indexOf(b.dir));
  openPrompt({
    kind: "sidestep", urgent: true,
    key: `sidestep:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "Sidestep",
    title: `${target.character.name} dodges: hop 1 hex?`,
    target: "Pick a direction, or stay where you are. Your stopwatch and action carry on.",
    extraHTML: `<div class="sidestep-dirs">${options.map((o) => `<button type="button" class="chip-btn go" data-side="${o.h.col},${o.h.row}">${ARROWS[o.dir]} ${o.dir}</button>`).join("")}</div>`,
    onMount: (node) => node.querySelectorAll("[data-side]").forEach((b) => b.addEventListener("click", () => {
      const [col, row] = b.dataset.side.split(",").map(Number);
      closePrompt();
      combat.answerSidestep({ col, row });
      app.sig = "";
    })),
    confirmLabel: "Stay",
    cancelLabel: null,
    onConfirm: () => { combat.answerSidestep(null); app.sig = ""; },
  });
}

// Poise Under Pressure: the target chooses whether to spend a Poise point.
function openPoisePrompt(p) {
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const T = target.character;
  const left = combat.poiseLeft(target);
  const pips = `${"◆".repeat(left)}${"◇".repeat(Math.max(0, poiseMax(T) - left))}`;
  const base = {
    kind: "poise", urgent: true,
    key: `poise:${p.attackerId}:${p.targetId}:${p.batchId}:${p.step}`,
    kicker: "Poise Under Pressure",
    cancelLabel: "Keep my Poise",
  };
  if (p.step === "poise-tackle") {
    const cost = TACKLE_RULES.poiseCost;
    openPrompt({
      ...base,
      title: `${T.name}: spend ${cost} Poise?`,
      target: `${attacker.character.name}'s Tackle lands: ${p.outcome?.critical ? "you go down" : "you both go down"} and your action is interrupted.`,
      lines: [["Poise left", `${pips} ${left}`], ["Cost", `${cost} Poise points`]],
      note: `Spend ${cost} Poise to keep your footing: the Tackle is cancelled.`,
      confirmLabel: `Spend ${cost} Poise`,
      onConfirm: () => { combat.answerPoise({ spend: true }); app.sig = ""; },
      onCancel: () => { combat.answerPoise({ spend: false }); app.sig = ""; },
    });
    return;
  }
  if (p.step === "poise-dodge") {
    const mult = CONFIG.damageMultiplierByPhase[p.targetPhase];
    openPrompt({
      ...base,
      title: `${T.name}: spend 1 Poise point?`,
      target: `${attacker.character.name}'s hit lands while you're in ${PHASES_TEXT(p.targetPhase)}.`,
      lines: [["Phase multiplier", `×${fmt(mult, 1)} damage for being in ${PHASES_TEXT(p.targetPhase)}`], ["Poise left", `${pips} ${left}`]],
      note: "Spend 1 Poise point and this hit's damage has no phase multiplier.",
      confirmLabel: "Spend 1 Poise",
      onConfirm: () => { combat.answerPoise({ spend: true }); app.sig = ""; },
      onCancel: () => { combat.answerPoise({ spend: false }); app.sig = ""; },
    });
    return;
  }
  const offer = p.poiseOffer || [];
  const what = { interrupt: ["Ignore the interrupt", "keep your action going (no Decision → 0%)"], stagger: ["Ignore the Stagger", `your stopwatch keeps running (no ${STAGGER_SECONDS}s stop)`] };
  openPrompt({
    ...base,
    title: `${T.name}: spend Poise?`,
    target: `${attacker.character.name}'s hit would ${offer.map((w) => (w === "interrupt" ? "interrupt your action" : `Stagger you for ${STAGGER_SECONDS}s`)).join(" and ")}.`,
    lines: [["Poise left", `${pips} ${left}`], ["Cost", "1 Poise point each"]],
    extraHTML: `<div class="poise-picks">${offer.map((w, i) => `<label class="vector-roll-option"><input type="checkbox" data-poise="${w}" ${i < left ? "checked" : "disabled"}> <b>${what[w][0]}</b> <small>${what[w][1]}</small></label>`).join("")}</div>`,
    readExtra: (node) => [...node.querySelectorAll("[data-poise]:checked")].map((b) => b.dataset.poise),
    confirmLabel: "Spend Poise",
    onConfirm: ({ extra }) => { combat.answerPoise({ ignore: extra || [] }); app.sig = ""; },
    onCancel: () => { combat.answerPoise({ ignore: [] }); app.sig = ""; },
  });
}
const PHASES_TEXT = (phase) => PHASE_NAMES[phase] || phase;

// Open, keep or close prompts to match what the game is waiting for.
function syncPrompts() {
  const p = combat.state.pending;
  const paused = combat.state.paused;
  // Guest: after answering, keep the prompt shut until the GM's game moves on.
  if (guest && app.answeredKey) {
    if (app.answeredKey === pendingKey(p)) { if (isPromptOpen()) closePrompt(); return; }
    app.answeredKey = null;
  }
  if (isPromptOpen("attack")) {
    const key = promptKey();
    if (p?.type !== "decision" || `attack:${p.unitId}` !== key || !controls(combat.unit(p.unitId)) || paused) closePrompt();
  }
  const keyFor = (kind) => `${kind}:${p.attackerId}:${p.targetId}:${p.batchId}`;
  // Auto-roll (Settings): skip a roll window that has nothing to choose in it.
  const autoSkip = (kind, roller, extra, act) => {
    if (!autoRollOn() || rollWindowHasChoice(kind, roller, extra)) return false;
    const key = `${keyFor(kind)}:${p.step}:${p.rollRound ?? ""}`;
    if (app.autoRolledKey !== key) { app.autoRolledKey = key; if (isPromptOpen()) closePrompt(); act(); app.sig = ""; }
    return true;
  };
  if (p?.type === "resolution" && p.step === "attack-exertion" && controls(combat.unit(p.attackerId)) && !paused) {
    if (!autoSkip("tohit", combat.unit(p.attackerId).character, {}, () => combat.chooseExertion(0)) && promptKey() !== keyFor("tohit")) openToHitPrompt(p);
  } else if (p?.type === "resolution" && p.step === "defense-exertion" && controls(combat.unit(p.targetId)) && !paused) {
    const showstopper = !guest && combat.hasShowstopper(p) && p.showstopper == null;
    if (!autoSkip("defense", combat.unit(p.targetId).character, { showstopper }, () => combat.chooseExertion(0)) && promptKey() !== keyFor("defense")) openDefensePrompt(p);
  } else if (p?.type === "resolution" && p.step === "damage-confirm" && controls(combat.unit(p.attackerId)) && !paused) {
    if (!autoSkip("damage", combat.unit(p.attackerId).character, { power: !p.blast && Boolean(combat.damagePowerFor(p)) }, () => combat.confirmDamageRoll(0)) && promptKey() !== keyFor("damage")) openDamagePrompt(p);
  } else if (p?.type === "resolution" && ["poise-dodge", "poise-hit", "poise-tackle"].includes(p.step) && controls(combat.unit(p.targetId)) && !paused) {
    if (promptKey() !== `poise:${p.attackerId}:${p.targetId}:${p.batchId}:${p.step}`) openPoisePrompt(p);
  } else if (p?.type === "resolution" && p.step === "showstopper" && !guest && !paused) {
    if (promptKey() !== `showstopper:${p.attackerId}:${p.targetId}:${p.batchId}`) openShowstopperPrompt(p);
  } else if (p?.type === "resolution" && p.step === "sidestep" && controls(combat.unit(p.targetId)) && !paused) {
    if (promptKey() !== `sidestep:${p.attackerId}:${p.targetId}:${p.batchId}`) openSidestepPrompt(p);
  } else if (isPromptOpen("tohit") || isPromptOpen("defense") || isPromptOpen("damage") || isPromptOpen("poise") || isPromptOpen("sidestep") || isPromptOpen("showstopper")) closePrompt();
}

function watchHTML() {
  const s = combat.state;
  const p = s.pending;
  const unit = focusUnit();
  let status = "";
  if (p?.type === "decision") {
    const who = combat.unit(p.unitId);
    status = `<b>${escapeHtml(who.character.name)}</b> is choosing an action. ${whoAnswers(who)}`;
  } else if (p?.type === "resolution") status = `Resolving ${escapeHtml(combat.unit(p.attackerId).character.name)}'s ${p.profile?.kind === "gun" ? "shot" : "Punch"}…`;
  if (!unit) return `<div class="status-line">${status}</div>`;
  const c = unit.character;
  if (unit.defeated) return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} is down</span></div><div class="status-line">${status}</div>`;
  if (unit.hold) {
    const resume = controls(unit) ? `<div class="gm-row" style="justify-content:flex-start"><button class="chip-btn go" data-resume-hold type="button">▶ End Hold</button></div>` : "";
    return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} · holding</span><span class="secs">${CONFIG.holdDecisionPercent}%</span></div>
      <div class="turn-line"><div style="background:${c.color};transform:scaleX(${CONFIG.holdDecisionPercent / 100})"></div></div>
      ${resume}<div class="status-line">${status || "Holding: the Decision meter waits at 99% until you End Hold."}</div>`;
  }
  if (unit.phase === "decision") {
    return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} · decision</span><span class="secs" data-live="atb"></span></div>
      <div class="turn-line"><div data-live="atbbar" style="background:${c.color}"></div></div>
      <div class="status-line">${status || `Decision fills in ${fmt(100 / decisionSpeed(c), 1)}s (REA ${attributeRating(c, "REA")} + Initiative ${c.skills.Initiative}).`}</div>`;
  }
  const timing = unit.action.detail;
  const name = actionName(unit.action.sprint ? "sprint" : unit.action.id);
  const stop = unit.action.id === "move" && controls(unit) ? `<div class="gm-row" style="justify-content:flex-start"><button class="chip-btn go" data-stop type="button">Stop here</button></div>` : "";
  return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} · ${name}</span><span class="secs" data-live="phase"></span></div>
    <div class="sw-row" style="margin-top:8px">
      <svg viewBox="0 -22 100 122" data-live="sw"></svg>
      <div class="phase-list" data-live="rows"></div>
    </div>${stop}
    <div class="status-line">${status}</div>`;
}

function bindActionBox(box) {
  box.querySelectorAll("[data-open-sheet]").forEach((n) => n.addEventListener("click", () => openSheet(n.dataset.openSheet)));
  box.querySelector("[data-milestone-open]")?.addEventListener("click", () => {
    app.milestoneShown.clear();
    checkMilestones(lobbyClient?.character);
  });
  box.querySelectorAll("[data-place]").forEach((n) => n.addEventListener("click", (e) => {
    if (e.target.closest("select")) return;
    app.placing = n.dataset.place; app.sig = "";
  }));
  box.querySelectorAll("[data-rating]").forEach((n) => n.addEventListener("change", () => {
    const id = n.dataset.rating;
    setup[id].rating = Number(n.value);
    combat.unit(id).character = rebuildKeepingGear(id);
    app.sig = "";
    renderSheet();
  }));
  box.querySelectorAll("[data-reverence]").forEach((n) => n.addEventListener("change", () => {
    const id = n.dataset.reverence;
    setup[id].reverence = Number(n.value);
    combat.unit(id).character = rebuildKeepingGear(id);
    app.sig = "";
    renderSheet();
  }));
  box.querySelectorAll("[data-sprite]").forEach((n) => n.addEventListener("change", () => {
    const id = n.dataset.sprite;
    setup[id].sprite = n.value;
    combat.unit(id).character.sprite = n.value;
    app.sig = "";
  }));
  box.querySelectorAll("[data-tool]").forEach((n) => n.addEventListener("click", () => { app.tool = n.dataset.tool; app.sig = ""; }));
  box.querySelector("[data-flatten]")?.addEventListener("click", () => {
    if (confirm("Flatten every raised hex back to the ground?")) combat.flattenTerrain();
  });
  box.querySelector("[data-clear-walls]")?.addEventListener("click", () => {
    if (confirm("Remove every wall, door and doorway?")) combat.clearWalls();
  });
  box.querySelectorAll("[data-arena]").forEach((n) => n.addEventListener("click", () => {
    const [cols, rows] = n.dataset.arena.split("x").map(Number);
    setArena({ cols, rows });
  }));
  box.querySelectorAll("[data-arena-cols], [data-arena-rows]").forEach((n) => n.addEventListener("change", () => {
    setArena({ cols: box.querySelector("[data-arena-cols]").value, rows: box.querySelector("[data-arena-rows]").value });
  }));
  box.querySelectorAll("[data-act]").forEach((n) => n.addEventListener("click", () => onActionTap(n.dataset.act)));
  // Hovering an option shows its timing at the top; leaving puts it back.
  const row = box.querySelector("[data-preview-row]");
  const showPreview = () => {
    const unit = row && combat.unit(row.dataset.unit);
    if (!unit) return;
    const id = previewActionId(unit, combat.availableActions(unit.id));
    if (row.dataset.shown === id) return;
    row.dataset.shown = id;
    row.innerHTML = previewRowHTML(unit, id);
  };
  box.querySelectorAll("[data-act]").forEach((n) => {
    n.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return; // phones: a tap chooses
      app.hoverAct = { unitId: row?.dataset.unit, actionId: n.dataset.act };
      showPreview();
    });
    n.addEventListener("pointerleave", () => { app.hoverAct = null; showPreview(); });
  });
  box.querySelector("[data-stop]")?.addEventListener("click", () => { combat.stopMove(focusUnit().id); app.sig = ""; });
  // Hold needs two taps: the first arms it ("Tap again to Hold") for 3 s.
  box.querySelector("[data-hold]")?.addEventListener("click", () => {
    const p = combat.state.pending;
    if (p?.type !== "decision") return;
    if (app.holdArmed?.unitId === p.unitId) {
      disarmHold();
      combat.hold(p.unitId);
      app.sel = null;
    } else {
      disarmHold();
      app.holdArmed = { unitId: p.unitId, timer: setTimeout(() => { app.holdArmed = null; app.sig = ""; }, 3000) };
    }
    app.sig = "";
  });
  // Tapping any other action cancels an armed Hold.
  box.querySelectorAll("[data-act]").forEach((n) => n.addEventListener("click", () => { if (app.holdArmed) { disarmHold(); app.sig = ""; } }, true));
  box.querySelector("[data-resume-hold]")?.addEventListener("click", () => { combat.resumeHold(focusUnit().id); app.sig = ""; });
  app.refs = {
    cmd: box.querySelector('[data-live="cmd"]'),
    cmdline: box.querySelector('[data-live="cmdline"]'),
    atb: box.querySelector('[data-live="atb"]'),
    atbbar: box.querySelector('[data-live="atbbar"]'),
    phase: box.querySelector('[data-live="phase"]'),
    sw: box.querySelector('[data-live="sw"]'),
    rows: box.querySelector('[data-live="rows"]'),
  };
}

function disarmHold() {
  if (app.holdArmed) clearTimeout(app.holdArmed.timer);
  app.holdArmed = null;
}

function onActionTap(actionId) {
  const p = combat.state.pending;
  if (p?.type !== "decision") return;
  const unitId = p.unitId;
  // Remembered, so the top keeps showing it after a cancel (Jason, 2026-11-28).
  app.lastAct = { unitId, actionId };
  app.hoverAct = null;
  // Melee opens the roll prompt straight away (one tap).
  if (actionId === "punch") {
    app.sel = { unitId, actionId: "punch", dest: null, destHex: null };
    app.sig = "";
    openAttackPrompt(unitId);
    return;
  }
  if (actionId === "fire") {
    app.sel = { unitId, actionId: "fire", dest: null, destHex: null };
    app.sig = "";
    openFirePrompt(unitId);
    return;
  }
  // Wrestle: open or close its group of moves.
  if (actionId === "wrestle" || actionId === "wrestle-back") {
    app.sel = { unitId, actionId: actionId === "wrestle" ? "wrestle" : null, dest: null, destHex: null };
    app.sig = "";
    return;
  }
  // Tackle: opens its window straight away, like a punch.
  if (actionId === "tackle") {
    app.sel = { unitId, actionId: "tackle", dest: null, destHex: null };
    app.sig = "";
    openTacklePrompt(unitId);
    return;
  }
  // Slash (Katana): opens its window straight away, like a punch.
  if (actionId === "slash") {
    app.sel = { unitId, actionId: "slash", dest: null, destHex: null };
    app.sig = "";
    openSlashPrompt(unitId);
    return;
  }
  // Mech: the Minigun and the Laser Sword open their windows; Triple
  // Rockets picks a hex on the map.
  if (actionId === "minigun") {
    app.sel = { unitId, actionId: "minigun", dest: null, destHex: null };
    app.sig = "";
    openMinigunPrompt(unitId);
    return;
  }
  if (actionId === "laser") {
    app.sel = { unitId, actionId: "laser", dest: null, destHex: null };
    app.sig = "";
    openLaserPrompt(unitId, null);
    return;
  }
  if (actionId === "mech-rockets" && app.sel?.actionId !== "mech-rockets") {
    app.sel = { unitId, actionId: "mech-rockets", dest: null, destHex: null };
    app.sig = "";
    return;
  }
  if (actionId === "mech-rockets") {
    // Tapping the button again fires at the picked hex.
    if (app.sel.destHex) {
      const result = combat.choose(unitId, { id: "mech-rockets", targetHex: { col: app.sel.destHex.col, row: app.sel.destHex.row } });
      if (result.ok) app.sel = null; else combat.log(result.error, { kind: "warn", unitId });
    }
    app.sig = "";
    return;
  }
  // Fire Rocket: tap it, then tap the hex to fire at.
  if (actionId === "rocket") {
    app.sel = { unitId, actionId: "rocket", dest: null, destHex: null };
    app.sig = "";
    return;
  }
  if (app.sel?.unitId === unitId && app.sel.actionId === actionId) {
    if (isMoveId(actionId) && !app.sel.dest) return;
    const result = combat.choose(unitId, isMoveId(actionId) ? { id: actionId, dest: app.sel.dest } : { id: actionId });
    if (result.ok) app.sel = null;
  } else {
    app.sel = { unitId, actionId, dest: null, destHex: null };
  }
  app.sig = "";
}

// Values that change every frame, without rebuilding the box.
function updateLive() {
  const r = app.refs;
  const p = combat.state.pending;
  if (r.cmd && p?.type === "decision" && p.commandTotal != null) {
    r.cmd.textContent = p.expired ? "window expired · others at 0.2×" : `${p.commandRemaining.toFixed(1)}s`;
    r.cmdline.classList.toggle("expired", p.expired);
    r.cmdline.firstElementChild.style.transform = `scaleX(${p.expired ? 1 : (p.commandRemaining / p.commandTotal).toFixed(4)})`;
  } else if (r.cmdline) {
    r.cmdline.firstElementChild.style.opacity = ".25";
  }
  const unit = focusUnit();
  if (!unit) return;
  if (r.atb) {
    r.atb.textContent = `${Math.floor(unit.atb)}%`;
    r.atbbar.style.transform = `scaleX(${(unit.atb / CONFIG.atbThreshold).toFixed(4)})`;
  }
  if (r.sw && unit.action) {
    const t = unit.action.timing;
    const order = ["preparation", "execution", "recovery"];
    const idx = order.indexOf(unit.phase);
    const before = order.slice(0, Math.max(0, idx)).reduce((sum, ph) => sum + (t[ph] || 0), 0);
    const resolving = unit.awaitingResolution || unit.finishedExecution;
    const elapsed = resolving ? t.preparation + t.execution : before + (unit.elapsed || 0);
    r.sw.innerHTML = stopwatchSVG({ timing: t, elapsed, label: actionName(unit.action.sprint ? "sprint" : unit.action.id) });
    r.rows.innerHTML = `<div class="act">${resolving ? "resolving…" : phaseLabel[unit.phase] || ""}</div>${phaseRows(unit.action.detail, resolving ? "recovery" : unit.phase, resolving ? 0 : unit.elapsed)}<div class="causes">${causesLine(unit.action.detail)}</div>`;
    r.phase.textContent = phaseLabel[unit.phase] || "";
  }
}

// ---------- rings, clock, map ----------
// One ring holds every participant. Hovering (mouse) or tapping (touch/click)
// a slice spins it to the front and raises it to show every HP mark; tapping
// it again, or tapping another slice, lowers it.
const ring = { hoverId: null, pinnedId: null, rotation: null, raise: {} };

function ringFocusId() {
  const id = ring.pinnedId || ring.hoverId;
  if (id) return id;
  const p = combat.state.pending;
  if (p?.type === "decision" && controls(combat.unit(p.unitId))) return p.unitId;
  return viewUnitId();
}

function renderRings(dt, show = null) {
  // During a damage show the ring turns to whoever was hit, lifts their slice
  // and shows their HP marks breaking one at a time.
  const units = show
    ? combat.state.units.map((u) => (u.id === show.targetId
      ? { ...u, defeated: u.defeated && !show.stillStanding, character: { ...u.character, hp: show.hp, ...(show.armor ? { armorView: show.armor } : {}) } }
      : u))
    : combat.state.units;
  const focusId = show?.turning ? show.targetId : ringFocusId();
  const index = Math.max(0, units.findIndex((u) => u.id === focusId));
  const target = rotationFor(index, units.length);
  if (ring.rotation == null) ring.rotation = target;
  let delta = ((target - ring.rotation + 540) % 360) - 180; // shortest way round
  ring.rotation += Math.abs(delta) < 0.05 ? delta : delta * Math.min(1, dt * 7);
  // Keep the angle within one turn; letting it pile up over many spins made
  // the slice walls disappear in long games.
  ring.rotation = ((ring.rotation + 180) % 360 + 360) % 360 - 180;
  ring.spinning = Math.abs(delta) > 3;
  const raisedId = show?.turning ? show.targetId : ring.pinnedId || ring.hoverId;
  for (const u of units) {
    const goal = u.id === raisedId && Math.abs(delta) < 25 ? 1 : 0;
    const cur = ring.raise[u.id] || 0;
    const next = cur + (goal - cur) * Math.min(1, dt * 9);
    ring.raise[u.id] = Math.abs(goal - next) < 0.002 ? goal : next;
  }
  // About to act (like Spaceship Architect): seconds of real time until each
  // fighter's Decision meter fills, while the clock is actually running.
  const urgent = {};
  const clockRunning = combat.state.status === "running" && !combat.state.paused && !combat.state.pending && !show;
  if (clockRunning) {
    for (const u of units) {
      if (u.defeated || u.phase !== "decision" || u.ready) continue;
      const left = (CONFIG.atbThreshold - u.atb) / Math.max(0.01, decisionSpeed(u.character)) / (app.clockScale || 1);
      if (isUrgent(left, u.atb / CONFIG.atbThreshold)) urgent[u.id] = left;
    }
  }
  // The fighter choosing right now pulses while everyone waits, and their
  // slice eases up a few pixels (and back down when they've chosen).
  const p = combat.state.pending;
  const active = !show && combat.state.status === "running" && p?.type === "decision" ? p.unitId : null;
  ring.lift ||= {};
  for (const u of units) {
    const goal = u.id === active ? 1 : 0;
    const cur = ring.lift[u.id] || 0;
    const next = cur + (goal - cur) * Math.min(1, dt * 8);
    ring.lift[u.id] = Math.abs(goal - next) < 0.01 ? goal : next;
  }
  const svg = ringSVG(units, { rotation: ring.rotation, raise: ring.raise, pops: show?.pops || [], urgent, active, now: performance.now(), lifts: ring.lift });
  if (svg !== app.ringSvg) { $("ring").innerHTML = svg; app.ringSvg = svg; }
  // The ring grows while the show is on, and jolts each time a mark breaks.
  const wrap = $("ring").closest(".ring-wrap");
  wrap.classList.toggle("ring-showing", Boolean(show?.turning));
  wrap.classList.toggle("ring-calm", Boolean(show?.calm)); // early-game hit: a modest lift, no glow
  const jolt = show && show.lastPopAge < 90 ? (1 - show.lastPopAge / 90) * 3 : 0;
  $("ring").style.translate = jolt ? `${((Math.random() - 0.5) * 2 * jolt).toFixed(1)}px ${((Math.random() - 0.5) * 2 * jolt).toFixed(1)}px` : "";
  const u = units.find((x) => x.id === focusId) || combat.unit(focusId);
  const c = u.character;
  const side = combat.freeForAll ? (c.team === "pc" ? "PC" : "NPC") : (c.team === "pc" ? "ally" : "enemy");
  const caption = `<b>${escapeHtml(c.name)}</b> · ${side} · <span class="o">${c.hp.stability}○</span> <span class="x">${c.hp.core}✕</span>${raisedId ? "" : " · tap to expand"}`;
  if (caption !== app.ringCaption) { $("ringCaption").innerHTML = caption; app.ringCaption = caption; }
}

function unitFromEvent(event) {
  return event.target.closest?.("[data-unit]")?.dataset.unit || null;
}
$("ring").addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || ring.spinning) return; // don't chase slices while the ring turns
  const id = unitFromEvent(event);
  if (id) ring.hoverId = id;
});
$("ring").addEventListener("pointerleave", () => { ring.hoverId = null; });
$("ring").addEventListener("click", (event) => {
  const id = unitFromEvent(event);
  if (!id) { ring.pinnedId = null; return; }
  ring.pinnedId = ring.pinnedId === id ? null : id;
  if (!ring.pinnedId) ring.hoverId = null;
});

function renderClock() {
  const t = combat.state.time;
  const label = combat.state.status === "running" ? (combat.state.pending ? "paused" : "combat") : combat.state.status;
  $("clock").innerHTML = `<small>${label}</small>${clockText(t, true)}`;
  $("historyClock").textContent = clockText(t);
  // Total play time (rooms only): the GM's own clock in an encounter, the
  // GM's last reading plus elapsed time on a phone.
  const playMs = playClock ? clockMs(playClock) : lobbyClient?.clockMs ?? null;
  const box = $("playClock");
  box.classList.toggle("hidden", playMs == null);
  if (playMs != null) {
    const text = formatPlayTime(playMs);
    if ($("playClockText").textContent !== text) $("playClockText").textContent = text;
    const running = playClock ? playClock.runningSince != null : Boolean(lobbyClient?.clock?.running);
    box.classList.toggle("stopped", !running);
  }
}

function renderMap(now) {
  const s = combat.state;
  const p = s.pending;
  let targets = [];
  let dest = null;
  let preview = null;
  if (p?.type === "decision" && app.sel?.unitId === p.unitId) {
    const unit = combat.unit(p.unitId);
    if (app.sel.actionId === "punch") {
      const punch = combat.availableActions(unit.id).find((a) => a.id === "punch");
      targets = (punch?.targets || []).map((id) => combat.hexOf(combat.unit(id)));
    }
    if (isMoveId(app.sel.actionId) && app.sel.dest) {
      dest = app.sel.destHex;
      // The preview follows the planned route (around walls, if any).
      preview = { points: app.sel.plan ? [unit.pos, ...app.sel.plan.points.slice(1)] : [unit.pos, app.sel.dest] };
    }
    // Mech: Triple Rockets' picked hex (tap again to fire) and the reach of
    // the Laser Sword / the Minigun's cone targets.
    if (app.sel.actionId === "mech-rockets" && app.sel.destHex) dest = app.sel.destHex;
    if (app.sel.actionId === "minigun" || app.sel.actionId === "laser") {
      const a = combat.availableActions(unit.id).find((x) => x.id === app.sel.actionId);
      targets = (a?.targets || []).map((id) => combat.hexOf(combat.unit(id)));
    }
  }
  map.setHighlights({ targets, dest, placeable: s.status === "setup" && app.view === "gm", picking: isMoveId(app.sel?.actionId) || ["mech-rockets", "laser-dash"].includes(app.sel?.actionId) });
  // Map brushes: only the GM, only before Begin Combat (terrain: 3D arenas only).
  const brush = s.status === "setup" && app.view === "gm" && !guest ? TOOL_BRUSH[app.tool] || null : null;
  map.brush = brush && !(brush.kind === "terrain" && map.flat) ? brush : null;
  $("map").classList.toggle("can-drag", s.status === "setup" && app.view === "gm");
  // The camera shows the whole arena while setting up, while picking where
  // to move (so any hex can be tapped) and when "Whole arena" is on;
  // otherwise it follows the fighters.
  // Picking a move frames the mover (up to 3x out on big arenas, so hexes
  // stay tappable); the mini-map can be tapped to look further away.
  const picking = isMoveId(app.sel?.actionId) && p?.type === "decision" ? combat.unit(p.unitId) : null;
  const frameAll = s.status === "setup" || app.wholeArena;
  map.render(s.units, now, { selectedId: s.status === "setup" && app.view === "gm" ? app.placing : p?.type === "decision" ? p.unitId : null, preview, frameAll, pickAround: picking?.pos || null, openedDoors: s.openedDoors || {}, mechs: s.mechs || [], cone: app.sel?.actionId === "minigun" ? app.cone || null : null });
  const allBtn = $("arenaAll");
  if (allBtn) {
    const show = map.bigArena && s.status !== "setup";
    if (allBtn.classList.contains("hidden") === show) allBtn.classList.toggle("hidden", !show);
    // Looking at a spot picked on the mini-map: offer the way back.
    const label = app.wholeArena || (map.focus && !picking) ? "Follow fighters" : picking ? (map.focus ? "Back to mover" : "Whole arena") : "Whole arena";
    if (allBtn.textContent !== label) { allBtn.textContent = label; allBtn.setAttribute("aria-pressed", String(Boolean(app.wholeArena))); }
  }
}
$("arenaAll")?.addEventListener("click", () => {
  // From a mini-map spot, go back to following; otherwise toggle the whole arena.
  if (map.focus && !app.wholeArena) { map.focus = null; return; }
  app.wholeArena = !app.wholeArena;
});
// Tapping the mini-map always shows that spot (leaving the whole-arena view).
map.onFocus = () => { app.wholeArena = false; };

// GM terrain painting (setup): every painted hex goes up (or down) a level.
map.onPaint = (hexes, delta) => { if (combat.paintTerrain(hexes, delta)) sound.blip?.(delta > 0 ? 660 + 110 * Math.min(4, map.levelOf(hexes[0])) : 440); };
// Walls are straight lines: draw, box into a room, cut doors, erase.
map.onWallLine = (a, b, type) => { if (combat.drawWall(a, b, type)) sound.blip?.(520); };
map.onRoom = (a, b) => { if (combat.drawRoom(a, b)) sound.blip?.(780); };
map.onCut = (id, point, type) => { if (combat.cutWall(id, point, type)) sound.blip?.(type === "door" ? 620 : 700); };
map.onErase = (id) => { if (combat.eraseWall(id)) sound.blip?.(330); };
combat.on((event) => {
  if (event.type === "terrain") { map.refreshTerrain(); app.sig = ""; }
  // Begin Combat holsters owned guns on its own: the party roster records it
  // (so a mid-fight delivery doesn't undo it).
  if (event.type === "begin" && ENCOUNTER && host) {
    const roster = readRoster();
    let changed = false;
    for (const [unitId, pid] of Object.entries(ENCOUNTER.seats || {})) {
      const fighter = combat.unit(unitId)?.character;
      if (!fighter || !roster[pid]) continue;
      roster[pid].worn = fighter.worn ? { ...fighter.worn } : undefined;
      changed = true;
    }
    if (changed) writeRoster(roster);
  }
  // Armor put on / taken off mid-fight: the party roster records it too.
  if (event.type === "armor") {
    sound.blip?.(520);
    if (ENCOUNTER && host) {
      const pid = ENCOUNTER.seats?.[event.unitId];
      const roster = pid ? readRoster() : null;
      const fighter = combat.unit(event.unitId)?.character;
      if (roster?.[pid] && fighter) {
        roster[pid].worn = { ...(roster[pid].worn || {}), ...Object.fromEntries(ARMOR_SLOTS.map((s) => [s, fighter.worn?.[s]])) };
        for (const s of ARMOR_SLOTS) if (!roster[pid].worn[s]) delete roster[pid].worn[s];
        writeRoster(roster);
        host.toPlayers({ type: "shop-update", character: playerViewOf(roster[pid]) }, pid);
      }
    }
    app.sig = "";
    if ($("cabinet").classList.contains("open") && app.sheetTab === "equipment") renderSheet();
  }
  if (event.type === "door") sound.blip?.(300);
});

// GM: Command Window bonus (Spaceship Architect's "Universal Bonus"). Saved on
// the GM's computer, so every fight they run uses it; phones see it in the
// fight state.
const CW_BONUS_KEY = "vector.commandWindowBonus";
function loadCommandWindowBonus() {
  try { return Number(localStorage.getItem(CW_BONUS_KEY)) || 0; } catch { return 0; }
}
combat.setCommandWindowBonus(loadCommandWindowBonus());
const cwInput = $("cwBonus");
if (cwInput) {
  cwInput.value = String(combat.state.commandWindowBonus || 0);
  cwInput.addEventListener("change", () => {
    if (guest) return;
    const seconds = combat.setCommandWindowBonus(cwInput.value);
    cwInput.value = String(seconds);
    try { localStorage.setItem(CW_BONUS_KEY, String(seconds)); } catch { /* storage may be blocked */ }
    combat.log(seconds ? `GM: every PC's Command Window gets +${seconds}s.` : "GM: Command Window bonus removed.", { kind: "system" });
    app.sig = "";
    if ($("cabinet").classList.contains("open")) renderSheet();
  });
}

// ---------- character sheet (filing-cabinet tabs, right edge) ----------
// Attribute colours from the Codex prototype; CHA takes Charisma's pink and
// REA takes Luck's amber (the old sheet had Luck and Charisma instead).
// (Attribute colours now live in ui/attrcolors.js and are shared app-wide.)
const PHYSICAL = ["STR", "DEX", "HTH", "WIL"];
const MENTAL = ["INT", "PER", "CHA", "REA"];

function sheetUnit() {
  return combat.unit(viewUnitId());
}

// Header names: full names up to 6 visible Attributes, "Strength (STR)" at 7,
// abbreviations only at 8 (Character Sheet and Attribute Unlocks r112526).
function attributeHeader(key, visibleCount) {
  if (visibleCount >= 8) return key;
  if (visibleCount === 7) return `${ATTRIBUTE_NAMES[key]} (${key})`;
  return ATTRIBUTE_NAMES[key];
}

// spend: { xp } when this player may spend XP on this sheet right now.
function attributeCard(c, key, visibleCount, spend = null) {
  const pool = attributeDice(c, key);
  const rating = attributeRating(c, key);
  const atMax = rating >= 16;
  const options = spend ? attributeOptions(c, key) : [];
  const buyAttrs = (o) => (spend && o && spend.xp >= o.cost
    ? `data-buy="${o.type}" data-attr="${key}" data-index="${o.index ?? ""}" data-cost="${o.cost}" data-from="${rating}"` : "disabled");
  const dice = pool.map((sides, index) => {
    const canUpgrade = !atMax && sides < 10;
    const o = options.find((x) => x.type === "die-up" && x.index === index);
    const tip = canUpgrade ? `Upgrade d${sides} to d${sides + 2}: ${sides + 2} XP` : "Maximum die";
    return `<button type="button" class="character-die-choice${canUpgrade ? "" : " at-max"}${spend && o && spend.xp >= o.cost ? " can-buy" : ""}" ${buyAttrs(o)} title="${tip}"><svg class="character-die d${sides}" aria-hidden="true"><use href="assets/vector-dice-icons.svg#d${sides}"></use></svg><small>${canUpgrade ? `${sides + 2} XP` : "MAX"}</small></button>`;
  }).join("");
  const addOption = options.find((x) => x.type === "die-add");
  const addDie = pool.length < 4 ? `<button type="button" class="character-die-choice add-die${spend && addOption && spend.xp >= addOption.cost ? " can-buy" : ""}" ${buyAttrs(addOption)} title="Add d4: 4 XP"><strong>+</strong><small>4 XP</small></button>` : "";
  return `<article class="character-attribute" style="--attribute-accent:${ATTRIBUTE_COLORS[key]}">
    <header><h3>${attributeHeader(key, visibleCount)}</h3><div class="character-attribute-rating"><strong>${rating}</strong><span>${key}</span></div></header>
    <div class="character-dice" aria-label="${ATTRIBUTE_NAMES[key]} dice pool">${dice}${addDie}</div>
  </article>`;
}

// Skills on the player's own sheet: raise one they have, or learn a new one.
// Prices follow the Deep Dive (level × a multiplier set by the governing
// Attribute's Rating), so a stronger Attribute makes its Skills cheaper.
function skillsXpHTML(c, spend) {
  const owned = ALL_SKILLS.filter((s) => (c.skills[s] || 0) > 0);
  const row = (s) => {
    const o = skillOption(c, s);
    const ok = spend && spend.xp >= o.cost;
    const d = o.detail;
    // INT 2: which Attribute sets the price. INT 4: how good a deal it is.
    // INT 8: the exact price formula.
    const deal = tier >= 3 ? `<span class="deal ${d.label === "Efficient" ? "good" : d.label === "Expensive" ? "meh" : "bad"}">${d.label}</span>` : "";
    const formula = tier >= 5 && d.C != null ? `<small class="price-math">level ${o.to} × ${d.multiplier} = ${o.cost}: ${o.priceAttr} ${attrNum(o.priceAttr, d.A)} vs C ${d.C} (${d.rule})</small>` : "";
    return `<div class="skill-xp-row"${hue(s)}><span><b>${escapeHtml(s)}</b> <span class="lvl">${o.from}</span>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}${deal}${formula}</span>
      <button type="button" class="chip-btn ${ok ? "go" : ""}" ${ok ? `data-buy="skill" data-skill="${escapeHtml(s)}" data-cost="${o.cost}" data-from="${o.from}"` : "disabled"}>+1 · ${o.cost} XP</button></div>`;
  };
  const tier = viewerTier(c);
  // Jason, 2026-11-28: Skills take their Attribute's colour from INT 3 (tier 2).
  const hue = (s) => tier >= 2 ? ` style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}"` : "";
  const learnable = ALL_SKILLS.filter((s) => !(c.skills[s] > 0)).map((s) => ({ s, o: skillOption(c, s) }));
  // A fold-out list (phones ignore colours in a plain dropdown): each Skill
  // in its governing Attribute's colour, grouped by Attribute.
  const order = (s) => ATTRIBUTES.indexOf(skillFamily(s));
  owned.sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  learnable.sort((a, b) => order(a.s) - order(b.s) || a.s.localeCompare(b.s));
  const learn = spend ? `<details class="skill-learn" ${app.learnOpen ? "open" : ""}><summary>Learn a new Skill…</summary><div class="learn-list">${learnable.map(({ s, o }) => {
    const ok = spend.xp >= o.cost;
    return `<button type="button" class="learn-skill"${hue(s)} ${ok ? `data-learn="${escapeHtml(s)}"` : "disabled"}><b>${escapeHtml(s)}</b>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}<span>${o.cost} XP</span></button>`;
  }).join("")}</div></details>` : "";
  return `<h4 class="sheet-h">Skills</h4><div class="skill-xp-list">${owned.map(row).join("")}</div>${learn}`;
}

// Skill levels for anyone looking at a sheet that isn't their own to spend on
// (the GM, Explore Features, a fight). Jason, 2026-11-29: "I don't see skill
// levels in the side panels. I think these should show below attributes."
// Grouped by governing Attribute, in its colour.
function skillsListHTML(c) {
  const owned = ALL_SKILLS.filter((s) => (c.skills?.[s] || 0) > 0);
  if (!owned.length) return `<h4 class="sheet-h">Skills</h4><div class="sub" style="color:var(--muted)">No Skills yet.</div>`;
  const groups = ATTRIBUTES.map((k) => ({ k, skills: owned.filter((s) => skillFamily(s) === k).sort() })).filter((g) => g.skills.length);
  return `<h4 class="sheet-h">Skills</h4><div class="skill-groups">${groups.map((g) => `<div class="skill-group" style="--attr:${ATTRIBUTE_COLORS[g.k]}">
      <span class="skill-group-attr">${g.k}</span>
      <span class="skill-chips">${g.skills.map((s) => `<span class="skill-chip" title="${escapeHtml(SKILL_TEXT[s] || "")}">${escapeHtml(s)} <b>${c.skills[s]}</b></span>`).join("")}</span>
    </div>`).join("")}</div>`;
}

// Tapping a buyable die/Skill asks to confirm, then the GM's computer applies it.
function bindXpButtons(rootEl) {
  const buy = (purchase, title, text, cost) => confirmBox({
    kicker: `spend ${cost} XP`, title, text, yes: `Spend ${cost} XP`, no: "Not now", color: "#4ade80",
    onYes: () => { app.purchase = purchase; lobbyClient.spendXp(purchase.send); },
  });
  rootEl.querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => {
    const type = b.dataset.buy;
    const cost = Number(b.dataset.cost);
    const from = Number(b.dataset.from);
    if (type === "skill") {
      const skill = b.dataset.skill;
      buy({ skill, from, send: { type, skill } }, `${skill} ${from} → ${from + 1}`, SKILL_TEXT[skill] || "", cost);
    } else {
      const attr = b.dataset.attr;
      const index = b.dataset.index === "" ? undefined : Number(b.dataset.index);
      const what = type === "die-add" ? "add a d4" : `grow a d${attributeDice(sheetUnit().character, attr)[index]} into a d${attributeDice(sheetUnit().character, attr)[index] + 2}`;
      buy({ attr, from, send: { type, attr, index } }, `${ATTRIBUTE_NAMES[attr]} ${from} → ${from + 1}`, `Spend ${cost} XP to ${what}.`, cost);
    }
  }));
  const learnBox = rootEl.querySelector(".skill-learn");
  learnBox?.addEventListener("toggle", () => { app.learnOpen = learnBox.open; });
  rootEl.querySelectorAll("[data-learn]").forEach((b) => b.addEventListener("click", () => {
    const skill = b.dataset.learn;
    const o = skillOption(sheetUnit().character, skill);
    buy({ skill, from: 0, send: { type: "skill", skill } }, `Learn ${skill}`, `${SKILL_TEXT[skill] || ""} Starts at Level 1.`, o.cost);
  }));
}

function renderSheet() {
  const c = sheetUnit().character;
  const tab = app.sheetTab || "attributes";
  const tabNames = { attributes: "stats", vitals: "vitals", actions: "abilities", network: "network", equipment: "equipment", animations: "display animations" };
  $("sheetTitle").textContent = `${c.name} · ${c.team === "pc" ? "PC" : "NPC"} · ${tabNames[tab] || tab}`;
  document.querySelectorAll("#cabinetTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab && $("cabinet").classList.contains("open")));
  let html = "";
  if (tab === "attributes") {
    const visible = PHYSICAL.concat(MENTAL).filter((k) => c.attributes[k]?.visible);
    const rows = PHYSICAL.map((k, i) => [k, MENTAL[i]]).flat().filter((k) => c.attributes[k]?.visible);
    // A player at home spends XP on their own sheet; in a fight it waits.
    const mine = guest && lobbyClient?.character && c.id === lobbyClient.character.id;
    const spend = mine && atHome() ? { xp: lobbyClient.character.xp || 0 } : null;
    const xpLine = spend
      ? `<div class="xp-bar"><b>${spend.xp} XP</b> to spend · tap a die to grow it (+1 Rating) or <b>+</b> to add a d4.</div>`
      : mine ? `<div class="xp-bar locked"><b>${c.xp || 0} XP</b> · spend XP between fights.</div>` : "";
    const footer = mine ? skillsXpHTML(c, spend)
      : guest || ENCOUNTER ? skillsListHTML(c)
        : `${skillsListHTML(c)}<div class="sub" style="color:var(--muted);margin-top:10px;font-family:var(--mono);font-size:11px">Playtest fighter: no XP to spend in the duel.</div>`;
    html = `${xpLine}<div class="character-attribute-grid">${rows.map((k) => attributeCard(c, k, visible.length, spend)).join("")}</div>${footer}`;
  } else if (tab === "vitals") {
    html = vitalsHTML(c);
    if (!guest && !ENCOUNTER) {
      html += `<div class="setting dmg-preview"><div>Preview damage show<small>Explore Features only: plays a sample hit on ${escapeHtml(c.name)} (no HP is lost).</small></div>
        <div class="dmg-preview-btns">${DAMAGE_PREVIEWS.map((p, i) => `<button type="button" class="chip-btn" data-dmg-preview="${i}">${p.label}</button>`).join("")}</div></div>`;
    }
    app.vitalsStart = performance.now();
  } else if (tab === "actions") {
    html = actionsHTML(c);
    app.vitalsStart = performance.now();
  } else if (tab === "network") {
    // Explore Features: the playtest fighters get a made-up ID and demo
    // ratings, and a slider previews the profile at any Vector Score.
    const explore = !guest && !ENCOUNTER;
    if (explore) demoNetwork(c);
    const previewer = explore ? `<div class="setting np-preview"><div>Preview Vector Score<small>Explore Features only: drag to see the profile at any score. In a real game the GM sets it.</small></div>
        <input type="range" min="-10" max="65" step="1" value="${c.network.vectorScore}" data-np-preview aria-label="Preview Vector Score"><b class="np-preview-num">${c.network.vectorScore}%</b></div>` : "";
    html = `${networkProfileHTML(c)}${previewer}
      <div class="setting"><div>ATB Color<small>The ring around ${escapeHtml(c.name)} on the map and their slice of the Decision ring.</small></div>
        <label class="atb-color"><input type="color" data-atb-color value="${c.color}" aria-label="${escapeHtml(c.name)} ATB color"/><span style="background:${c.color}"></span></label></div>`;
  } else if (tab === "animations" && animTabAllowed()) {
    html = animationsHTML(c);
  } else {
    html = equipmentHTML(c);
  }
  $("sheetBody").innerHTML = `<div class="fade-in">${html}</div>`;
  bindAnimations($("sheetBody"));
  $("sheetBody").querySelector("[data-shop]")?.addEventListener("click", openShop);
  $("sheetBody").querySelectorAll("[data-wear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.slot, b.dataset.wear)));
  $("sheetBody").querySelectorAll("[data-unwear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.unwear, null)));
  bindXpButtons($("sheetBody"));
  // Jidōhanbaiki (Ability): tap it to look inside the machine (the Level Up
  // Endless panel shows its own character's machine).
  // Custom Strikes: delete a saved move.
  $("sheetBody").querySelectorAll("[data-strike-del]").forEach((b) => b.addEventListener("click", () => {
    const unit = sheetUnit();
    const list = savedStrikes(unit.character).filter((_, i) => i !== Number(b.dataset.strikeDel));
    setCustomStrikes(unit.id, list);
    renderSheet();
  }));
  $("sheetBody").querySelectorAll("[data-machine]").forEach((b) => b.addEventListener("click", () => {
    const who = b.closest(".endless") ? app.endless?.c : c;
    if (who) openVendingMachine({ character: who, pool: lottery(who) });
  }));
  startProfileFx($("sheetBody"));
  for (const btn of $("sheetBody").querySelectorAll("[data-dmg-preview]")) {
    btn.addEventListener("click", () => previewDamage(sheetUnit(), DAMAGE_PREVIEWS[Number(btn.dataset.dmgPreview)]));
  }
  const preview = $("sheetBody").querySelector("[data-np-preview]");
  preview?.addEventListener("input", () => {
    c.network.vectorScore = Number(preview.value);
    const num = $("sheetBody").querySelector(".np-preview-num");
    if (num) num.textContent = `${preview.value}%`;
    const card = $("sheetBody").querySelector(".np-card");
    card.outerHTML = networkProfileHTML(c);
    startProfileFx($("sheetBody"));
  });
  const picker = $("sheetBody").querySelector("[data-atb-color]");
  picker?.addEventListener("input", () => {
    setAtbColor(sheetUnit().id, picker.value);
    picker.nextElementSibling.style.background = picker.value;
  });
}

// ---------- Equipment tab and Cart Mart ----------
// A player shops for their own character (the GM's computer runs the order).
// Explore Features: each fighter starts with 100 Karma to try Cart Mart, and
// deliveries run on the real clock, so the whole thing can be tried alone.
const exploreShop = () => !guest && !ENCOUNTER;
// Explore Features only (Jason, 2026-11-28: "to test guns"): every fighter
// has 9,999 Karma and every delivery takes 5 seconds. Real games (lobby,
// encounters, players' phones) never come through here.
const EXPLORE_KARMA = 9999;
const EXPLORE_DELIVERY_MS = 5000;
function exploreFund(c) {
  if (!c || !exploreShop() || c.exploreFunded) return;
  c.karma = EXPLORE_KARMA;
  c.exploreFunded = true;
}
function myShopper(c) {
  if (guest) {
    const me = lobbyClient?.character;
    if (!me || (c && c.id !== me.id)) return null;
    // Mid-fight the fighter is the up-to-date copy (armor broken this fight).
    return app.fightLive && c ? c : me;
  }
  return exploreShop() ? c : null;
}
// Armor and holsters can be changed any time, mid-fight too (Jason,
// 2026-11-28, changing the earlier between-fights rule: "If guns are
// delivered mid fight, the character should be able to draw them and use
// them in that fight. It's silly but that's a very Vector feel."). The one
// limit: a gun in a hand, or the one this fighter's action is using, stays put.
const canChangeArmor = () => (guest ? Boolean(lobbyClient) : exploreShop());
function gunBusyError(unit, slot, uid) {
  if (!unit) return null;
  const busy = (u) => u && ((unit.hands || []).includes(u) || unit.action?.gunUid === u);
  return busy(unit.character.worn?.[slot]) || busy(uid) ? "That gun is in use right now (in a hand or mid-shot)." : null;
}
// The fighter whose sheet this is, when they're in a running fight.
function fightingUnit() {
  if (combat.state.status !== "running") return null;
  if (guest) return app.fightLive && guest.seat ? combat.unit(guest.seat) : null;
  return sheetUnit() || null;
}
// Armor mid-fight: 10 s, or 5 s with Quick Change (Ability).
const armorSeconds = (c) => (ownsAbility(c, "quick-change") ? QUICK_CHANGE_SECONDS : ARMOR_RULES.changeSeconds);
function changeArmor(slot, uid) {
  if (!canChangeArmor()) return;
  // A Mech is climbed into (Enter Mech), not put on, during a fight.
  if (slot === "mech" && fightingUnit()) {
    showNotice("Mid-fight", "During a fight, use Enter Mech (next to an empty Mech) and Exit Mech. The Mech you wear here is the one you start the next fight in.", "#ffcf42");
    return;
  }
  // Armor mid-fight: 10 s, all Recovery, on this fighter's turn (Jason,
  // 2026-11-28). Holsters stay instant.
  const fighting = ARMOR_SLOTS.includes(slot) ? fightingUnit() : null;
  if (fighting) {
    const p = combat.state.pending;
    const secs = armorSeconds(fighting.character);
    if (p?.type !== "decision" || p.unitId !== fighting.id) {
      showNotice("Wait for your turn", `Putting on or taking off armor takes ${secs} seconds, so it's an action: do it when ${fighting.character.name}'s Decision is full.`, "#ffcf42", fighting.character.name);
      return;
    }
    const item = uid && (fighting.character.items || []).find((i) => i.uid === uid);
    const worn = fighting.character.worn?.[slot] && (fighting.character.items || []).find((i) => i.uid === fighting.character.worn[slot]);
    confirmBox({
      kicker: `${secs} seconds${secs < ARMOR_RULES.changeSeconds ? " (Quick Change)" : ""}`,
      title: item ? `Put on the ${item.name}?` : `Take off the ${worn?.name || "armor"}?`,
      text: `⚠️ This uses your turn and takes ${secs} seconds. It all counts as Recovery: you can't stop partway, and any hit on you meanwhile counts ×2. The armor ${item ? "protects you" : "comes off"} once the ${secs} seconds are up.`,
      yes: item ? "Put it on" : "Take it off", no: "Not now", color: "#ffcf42",
      onYes: () => {
        const result = combat.choose(fighting.id, { id: "armor", slot, uid: uid || null });
        if (result && result.ok === false) showNotice("Couldn't change armor", result.error, "#ff3fa4");
        app.sel = null; app.sig = "";
        if ($("cabinet").classList.contains("open")) renderSheet();
      },
    });
    return;
  }
  if (guest) { lobbyClient.equip(slot, uid); return; }
  const unit = sheetUnit();
  const c = unit?.character;
  const busy = gunBusyError(unit, slot, uid);
  if (busy) { combat.log(busy, { kind: "warn" }); return; }
  if (c && wearItem(c, slot, uid).ok) { app.sig = ""; renderSheet(); }
}
// Encounter (GM side): a player changes armor or holsters mid-fight. The
// party roster is the record; the seated fighter gets the change at once.
function fightEquip(playerId, message) {
  const roster = readRoster();
  const rc = roster[playerId];
  if (!rc) return host.toPlayers({ type: "shop-error", text: "No character found for you." }, playerId);
  const unitId = Object.keys(ENCOUNTER.seats || {}).find((u) => ENCOUNTER.seats[u] === playerId);
  const unit = unitId && combat.unit(unitId);
  const busy = gunBusyError(unit, message.slot, message.uid || null);
  if (busy) return host.toPlayers({ type: "shop-error", text: busy }, playerId);
  // Seated fighters change armor as a 10 s action, not from here.
  if (unit && ARMOR_SLOTS.includes(message.slot)) return host.toPlayers({ type: "shop-error", text: `Armor takes ${armorSeconds(unit.character)} seconds mid-fight: do it on your turn.` }, playerId);
  const result = wearItem(rc, message.slot, message.uid || null);
  if (!result.ok) return host.toPlayers({ type: "shop-error", text: result.error }, playerId);
  writeRoster(roster);
  mirrorShop(playerId, rc);
  host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, playerId);
}
function shopClockMs() {
  if (guest) return lobbyClient?.clockMs ?? null;
  if (playClock) return clockMs(playClock);
  return Date.now();
}
// A Mech item's line: armor left and rockets loaded.
function mechText(i) {
  const pts = i.points || [];
  const intact = pts.filter((p) => !p.broken).length;
  return `Mech · armor ${intact}/${pts.length} · ${i.rockets ?? 0}/15 rockets (Mech Rockets load at Begin Combat)`;
}

function equipmentHTML(c) {
  const shopper = myShopper(c);
  const view = shopper || c;
  if (shopper && exploreShop()) exploreFund(shopper);
  const items = view.items || [];
  const orders = [...(view.orders || [])].sort((a, b) => a.arriveAt - b.arriveAt);
  const mine = Boolean(shopper);
  const unlocked = mine && canChangeArmor();
  const art = (i) => { const cat = i.catalogId && catalogItem(i.catalogId); return cat ? cartMartArt(cat, i.color) : "<span>📦</span>"; };
  const label = (i) => `${i.color && catalogItem(i.catalogId)?.colors?.length > 1 ? `${escapeHtml(i.color)} ` : ""}${escapeHtml(i.name)}`;
  const worn = wornItems(view);
  const wornUids = new Set(Object.values(worn).map((i) => i.uid));
  // Wearing: the four slots. Bought armor has to be put on here.
  const slotRow = (slot) => {
    const i = worn[slot];
    return `<div class="equip-slot ${i ? "on" : ""}"><span class="equip-slot-name">${SLOT_NAMES[slot]}</span>
      ${i ? `${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><span class="cm-pts">${armorChipsHTML(i.points, { broken: true })}</span></span>
        ${unlocked ? `<button type="button" class="chip-btn" data-unwear="${slot}">Take off</button>` : ""}`
        : `<span class="equip-empty">nothing worn</span>`}</div>`;
  };
  const track = armorTrack(wornArmor(view));
  const orderLine = track.length
    ? `<div class="equip-track" title="The order a hit meets your armor"><span class="equip-track-label">Hits meet:</span>${armorChipsHTML(track, { broken: true })}<span class="equip-track-then">then ○ Stability, ✕ Core</span></div>`
    : "";
  // Owned but not worn: wearables with a Wear button, then other items.
  // Holsters: two hips. Guns go in here to be drawn in a fight.
  const holstered = holsteredGuns(view);
  const holsteredUids = new Set(Object.values(holstered).map((i) => i.uid));
  const magText = (i) => { const w = WEAPONS[i.weapon]; return !w ? "" : w.kind === "melee" ? `Melee · ${w.hands === 2 ? "two hands" : "one or two hands"}` : `${w.ammo} · ${i.mag || 0}/${w.magazine} loaded${w.hands === 2 ? " · two hands" : ""}`; };
  // Mid-fight, a gun in a hand (or being fired) can't be taken out.
  const fighter = combat.state.units.find((u) => u.character === c || (c?.id && u.character?.id === c.id));
  const inUse = (uid) => Boolean(fighter && ((fighter.hands || []).includes(uid) || fighter.action?.gunUid === uid));
  const holsterRow = (slot) => {
    const i = holstered[slot];
    return `<div class="equip-slot ${i ? "on" : ""}"><span class="equip-slot-name">${HOLSTER_NAMES[slot]}</span>
      ${i ? `${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${magText(i)}${inUse(i.uid) ? " · in hand" : ""}</small></span>
        ${unlocked && !inUse(i.uid) ? `<button type="button" class="chip-btn" data-unwear="${slot}">Take out</button>` : ""}`
        : `<span class="equip-empty">${slot === "back" ? "empty strap" : slot === "sheath" ? "empty sheath" : "empty holster"}</span>`}</div>`;
  };
  // Where a weapon would go: a free hip for pistols, the back strap for long
  // guns, the sheath for the katana.
  const freeSlotFor = (i) => CARRY_SLOTS.find((s) => slotFits(s) === i.slot && !holstered[s]);
  const spare = items.filter((i) => i.uid && !wornUids.has(i.uid) && !holsteredUids.has(i.uid) && i.uid !== view.worn?.mech);
  const other = items.filter((i) => !i.uid);
  const CARRY_WORD = { holster: "Holster", back: "Sling on back", sheath: "Sheathe" };
  const spareRow = (i) => CARRY_WORD[i.slot]
    ? `<div class="equip-item">${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${{ holster: "Hip holster", back: "Back strap", sheath: "Sheath" }[i.slot]} · ${magText(i)}</small></span>
      ${unlocked && freeSlotFor(i) ? `<button type="button" class="chip-btn go" data-wear="${escapeHtml(i.uid)}" data-slot="${freeSlotFor(i)}">${CARRY_WORD[i.slot]}</button>` : ""}</div>`
    : `<div class="equip-item">${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${i.mech ? mechText(i) : SLOT_NAMES[i.slot]}</small>${i.mech ? "" : `<span class="cm-pts">${armorChipsHTML(i.points, { broken: true })}</span>`}</span>
    ${unlocked ? `<button type="button" class="chip-btn go" data-wear="${escapeHtml(i.uid)}" data-slot="${i.slot}">${i.mech ? "Pilot" : "Wear"}</button>` : ""}</div>`;
  // Mech (Jason, 2026-11-29): the one you wear is the one you start a fight in.
  const mechItem = items.find((i) => i.uid && i.uid === view.worn?.mech);
  const mechRow = `<div class="equip-slot ${mechItem ? "on" : ""}"><span class="equip-slot-name">Mech</span>
    ${mechItem ? `${art(mechItem)}<span class="equip-slot-item"><b>${label(mechItem)}</b><small>${mechText(mechItem)}</small></span>
      ${unlocked ? `<button type="button" class="chip-btn" data-unwear="mech">Park it</button>` : ""}` : `<span class="equip-empty">no Mech</span>`}</div>`;
  const otherRow = (i) => `<div class="equip-item">${art(i)}<b>${escapeHtml(i.name)}</b><small>${i.ammo ? `${i.amount} round${i.amount === 1 ? "" : "s"}` : i.amount > 1 ? `×${i.amount}` : ""}${i.kind && i.kind !== "Item" ? ` ${escapeHtml(i.kind)}` : ""}</small></div>`;
  // The warning (Jason: "There should be a warning to the players about this").
  const lockNote = mine && fightingUnit()
    ? `<div class="equip-lock">⏱️ Mid-fight, putting armor on or taking it off takes <b>${armorSeconds(fightingUnit().character)} seconds</b> per piece. It uses your turn and counts as Recovery (hits on you are ×2). Holstering a gun is instant.</div>`
    : "";
  return `<div class="setting"><div>Karma${exploreShop() ? "<small>Explore Features only: every fighter has 9,999 Karma and deliveries take 5 seconds.</small>" : ""}</div><div><b>${view.karma || 0}</b></div></div>
    ${shopper ? `<button type="button" class="cm-shop-btn" data-shop>${cartMartLogoSVG(64)}<span>${cartMartWordmark()}<small>Shop Cart Mart · drone delivery to wherever you are!</small></span></button>` : ""}
    ${orders.length ? `<div class="equip-head">On the way</div>${orders.map((o) => `<div class="equip-order"><span><span class="cm-heli">🚁</span> ${o.lines.map((l) => `${l.color ? `${escapeHtml(l.color)} ` : ""}${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span><span data-eta-arrive="${o.arriveAt}">…</span></div>`).join("")}` : ""}
    <div class="equip-head">Wearing</div>
    ${lockNote}
    <div class="equip-slots">${ARMOR_SLOTS.map(slotRow).join("")}</div>
    ${orderLine}
    <div class="equip-head">Holsters</div>
    <div class="equip-slots">${CARRY_SLOTS.map(holsterRow).join("")}</div>
    ${items.some((i) => i.mech) ? `<div class="equip-head">Mech</div><div class="equip-slots">${mechRow}</div>` : ""}
    ${spare.length ? `<div class="equip-head">Owned · not worn</div><div class="equip-list">${spare.map(spareRow).join("")}</div>` : ""}
    ${other.length ? `<div class="equip-head">Other items</div><div class="equip-list">${other.map(otherRow).join("")}</div>` : ""}
    ${!items.length ? `<div class="setting"><div>Gear</div><div style="color:var(--muted)">Unarmed. No equipment yet.</div></div>` : ""}`;
}
// Live delivery countdowns on the Equipment tab.
setInterval(() => {
  const els = document.querySelectorAll("#sheetBody [data-eta-arrive]");
  if (!els.length) return;
  const now = shopClockMs();
  const running = guest ? lobbyClient?.clock?.running : playClock ? playClock.runningSince != null : true;
  for (const el of els) {
    const left = now == null ? null : Number(el.dataset.etaArrive) - now;
    el.textContent = left == null ? "waiting for the GM" : left <= 0 ? "arriving!" : `${formatCountdown(left)}${running ? "" : " · clock paused"}`;
  }
}, 500);
function openShop() {
  const c = sheetUnit()?.character;
  const shopper = myShopper(c);
  if (!shopper) return;
  exploreFund(shopper);
  openCartMart({
    character: () => (guest ? lobbyClient?.character : shopper),
    fixedDeliverySeconds: exploreShop() ? EXPLORE_DELIVERY_MS / 1000 : null,
    clockMs: shopClockMs,
    clockRunning: () => (guest ? Boolean(lobbyClient?.clock?.running) : true),
    checkout: (cart) => {
      if (guest) return lobbyClient.buy(cart);
      const result = placeOrder(shopper, cart, Date.now(), undefined, { fixedDeliveryMs: EXPLORE_DELIVERY_MS });
      if (result.ok) { cartMartOrderPlaced(result.orders); refreshEquipment(); }
      else cartMartError(result.error);
    },
    prime: (action, answers) => {
      if (guest) return lobbyClient.prime(action, answers);
      const result = primeAction(shopper, { action, answers }, Date.now());
      if (result.ok) { cartMartPrimeDone(action); refreshEquipment(); }
      else cartMartError(result.error);
    },
  });
}
function refreshEquipment() {
  app.sig = "";
  if ($("cabinet").classList.contains("open") && app.sheetTab === "equipment") renderSheet();
  cartMartRefresh();
}
// A delivery: the drone card shows right away, even mid-fight (Jason, 2026-11-28).
function droneArrived(orders, name) {
  sound.unlock?.();
  showDroneDelivery(orders, name);
  refreshEquipment();
}
// Explore Features: deliver orders on the real clock.
setInterval(() => {
  if (!exploreShop()) return;
  for (const u of combat.state.units) {
    const bill = primeBill(u.character, Date.now());
    if (bill.charged || bill.lapsed) refreshEquipment();
    const done = deliverDue(u.character, Date.now());
    if (done.length) droneArrived(done, u.character.name);
  }
}, 1000);

// Explore Features: sample hits that show the multiplier slams at every size.
const DAMAGE_PREVIEWS = [
  // Early game: calm and plain (1-20).
  { label: "Tiny", raw: 1, critical: false, multipliers: [] },
  { label: "Early crit", raw: 3, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "Small", raw: 9, critical: false, multipliers: [{ key: "str", label: "Strength", value: 1.2 }, { key: "phase", label: "Recovery", value: 2 }] },
  { label: "Thousands", raw: 420, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "str", label: "Strength", value: 1.6 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "6 figures", raw: 23000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 2.2 }] },
  { label: "Millions", raw: 160000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  // The safety net: trillions read as words; past a quadrillion the damage stops there.
  { label: "Trillions", raw: 160e9, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  { label: "Past the cap", raw: 9e14, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
];
// ---------- Display Animations (GM tab, Explore Features) ----------
// Jason, 2026-11-28: "a new tab for the GM called display animations, where
// you can click various damage values to show how the animation looks."
const animTabAllowed = () => !guest && !ENCOUNTER && app.view === "gm";
function syncAnimTab() {
  const on = animTabAllowed();
  $("animTab").classList.toggle("hidden", !on);
  $("cabinetTabs").style.setProperty("--tab-count", on ? 6 : 5);
  if (!on && app.sheetTab === "animations") { app.sheetTab = "attributes"; if ($("cabinet").classList.contains("open")) openSheet("attributes"); }
}
const ANIM_VALUES = [1, 3, 8, 15, 20, 45, 150, 999, 4500, 25000, 480000, 7.5e6, 3.2e9, 1.92e12, 1e15];
const animState = { crit: false, phase: "decision", attr: "none", target: null };
const animTarget = () => combat.unit(animState.target) || sheetUnit();
function animationsHTML(c) {
  const seg = (key, options) => `<div class="seg anim-seg">${options.map(([v, label]) => `<button type="button" data-anim-opt="${key}" data-v="${v}" class="${animState[key] === v ? "on" : ""}">${label}</button>`).join("")}</div>`;
  if (!combat.unit(animState.target)) animState.target = sheetUnit().id;
  c = animTarget().character;
  const others = combat.state.units.filter((u) => u.id !== animTarget().id && u.pos);
  const who = combat.state.units.map((u) => [u.id, escapeHtml(u.character.name)]);
  return `<div class="equip-head">Level Up Endless <small>Abilities playtest</small></div>
    ${endlessHTML(app.endless, abilitiesHTML)}
    <div class="anim-intro">Plays a sample hit on <b>${escapeHtml(c.name)}</b>, wearing their armor. Nobody loses HP or armor.</div>
    <div class="setting"><div>Who gets hit</div>${seg("target", who)}</div>
    <div class="equip-head">Damage</div>
    <div class="anim-values">${ANIM_VALUES.map((v) => `<button type="button" class="chip-btn anim-val" data-anim-dmg="${v}">${v >= 1e6 ? fmtShort(v) : v.toLocaleString()}</button>`).join("")}</div>
    <div class="anim-custom"><label>Any amount <input type="number" min="0" max="1000000000000000" step="1" value="1234" data-anim-custom aria-label="Damage amount"></label><button type="button" class="chip-btn go" data-anim-play>Play</button></div>
    <div class="equip-head">Multipliers that slam down first</div>
    <div class="setting"><div>Critical<small>×2</small></div>${seg("crit", [[false, "no"], [true, "yes"]])}</div>
    <div class="setting"><div>Target's phase<small>Prep/Exec ×1.5 · Recovery ×2</small></div>${seg("phase", [["decision", "Decision"], ["execution", "Exec"], ["recovery", "Recovery"]])}</div>
    <div class="setting"><div>Attribute<small>Strength (punch) or Perception (gun)</small></div>${seg("attr", [["none", "none"], ["STR", "STR ×2.2"], ["PER", "PER ×3"]])}</div>
    <div class="equip-head">Damage presets</div>
    <div class="dmg-preview-btns">${DAMAGE_PREVIEWS.map((p, i) => `<button type="button" class="chip-btn" data-anim-preset="${i}">${p.label}</button>`).join("")}</div>
    <div class="equip-head">Attack animations</div>
    ${others.length ? `<div class="anim-values">
      <button type="button" class="chip-btn" data-anim-fx="punch">👊 Punch hit</button>
      <button type="button" class="chip-btn" data-anim-fx="punch-miss">💨 Punch dodged</button>
      <button type="button" class="chip-btn" data-anim-fx="shot">🔫 Gunshot hit</button>
      <button type="button" class="chip-btn" data-anim-fx="shot-miss">🔫 Gunshot miss</button>
      <button type="button" class="chip-btn" data-anim-fx="reload">Reload sound</button>
      <button type="button" class="chip-btn" data-anim-fx="draw">Draw sound</button>
    </div><small class="fine">${escapeHtml(others[0].character.name)} attacks ${escapeHtml(c.name)} on the map.</small>`
    : `<small class="fine">Place the fighters on the map to see attacks.</small>`}`;
}
const fmtShort = (v) => (v >= 1e15 ? "1 quadrillion (cap)" : v >= 1e12 ? `${+(v / 1e12).toFixed(2)} trillion` : v >= 1e9 ? `${+(v / 1e9).toFixed(1)} billion` : `${+(v / 1e6).toFixed(1)} million`);
// A hit of about `amount` with the chosen multipliers: the dice total is
// worked backwards so the slams land on (about) that number.
function animPreview(amount) {
  const mults = [];
  if (animState.attr === "STR") mults.push({ key: "str", label: "Strength", value: 2.2 });
  if (animState.attr === "PER") mults.push({ key: "str", label: "Perception", value: 3 });
  const phaseMult = CONFIG.damageMultiplierByPhase[animState.phase] ?? 1;
  if (phaseMult !== 1) mults.push({ key: "phase", label: animState.phase.replace(/^./, (ch) => ch.toUpperCase()), value: phaseMult });
  if (animState.crit) mults.push({ key: "crit", label: "Critical", value: 2 });
  mults.sort((a, b) => a.value - b.value);
  const product = mults.reduce((p, m) => p * m.value, 1);
  const raw = Math.max(1, Math.ceil(Math.max(0, amount) / product));
  return { label: "custom", raw, critical: animState.crit, multipliers: mults };
}
function bindAnimations(root) {
  root.querySelectorAll("[data-anim-dmg]").forEach((b) => b.addEventListener("click", () => previewDamage(animTarget(), animPreview(Number(b.dataset.animDmg)))));
  root.querySelector("[data-anim-play]")?.addEventListener("click", () => {
    const v = Number(root.querySelector("[data-anim-custom]").value);
    if (Number.isFinite(v) && v >= 0) previewDamage(animTarget(), animPreview(v));
  });
  root.querySelectorAll("[data-anim-preset]").forEach((b) => b.addEventListener("click", () => previewDamage(animTarget(), DAMAGE_PREVIEWS[Number(b.dataset.animPreset)])));
  root.querySelectorAll("[data-anim-opt]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.animOpt;
    animState[key] = key === "crit" ? b.dataset.v === "true" : b.dataset.v;
    renderSheet();
  }));
  root.querySelectorAll("[data-anim-fx]").forEach((b) => b.addEventListener("click", () => playAnimFx(b.dataset.animFx)));
  // Level Up Endless (Abilities playtest).
  root.querySelectorAll("[data-endless]").forEach((b) => b.addEventListener("click", () => {
    const what = b.dataset.endless;
    if (what === "start") app.endless = newEndless();
    else if (what === "stop") app.endless = null;
    else if (what === "ten" && app.endless) fastForward(app.endless, 10);
    else if (what === "milestone" && app.endless) {
      const state = app.endless;
      const n = ++state.n;
      const drawn = drawWithLocks(state.c);
      showMilestoneCard(state.c, { n, ...drawn }, {
        onPick: (pick, marks) => { takeReward(state, n, pick, { options: drawn.options, ...marks }); renderSheet(); },
        onLater: () => { state.n -= 1; renderSheet(); }, // closed without choosing: try again
      });
    }
    renderSheet();
  }));
}
// Attack animations without touching the fight: the first other fighter on
// the map attacks the sheet's fighter.
function playAnimFx(kind) {
  const target = animTarget();
  const attacker = combat.state.units.find((u) => u.id !== target.id && u.pos);
  if (!attacker || !target.pos) return;
  sound.unlock?.();
  const ev = { attackerId: attacker.id, targetId: target.id, from: { ...attacker.pos }, to: { ...target.pos } };
  if (kind === "reload") return playAttackFx({ type: "reload" });
  if (kind === "draw") return playAttackFx({ type: "draw" });
  if (kind.startsWith("punch")) {
    playAttackFx({ type: "swing", ...ev });
    setTimeout(() => {
      if (kind === "punch") { playAttackFx({ type: "damage", ...ev, kind: "punch" }); map.flash(target.id); sound.hit({ critical: false }); }
      else { playAttackFx({ type: "missed", ...ev, kind: "punch" }); sound.miss(); }
    }, 120);
    return;
  }
  playAttackFx({ type: "shot", ...ev });
  setTimeout(() => {
    if (kind === "shot") { playAttackFx({ type: "damage", ...ev, kind: "gun" }); map.flash(target.id); sound.bulletHit({ critical: false }); }
    else playAttackFx({ type: "missed", ...ev, kind: "gun" });
  }, 230);
}

function previewDamage(unit, p) {
  if (!unit || damageShow.active) return;
  const amount = Math.floor(capDamage(p.multipliers.reduce((v, m) => v * m.value, p.raw)) + 1e-9);
  const before = { ...unit.character.hp };
  // The fighter's worn armor takes the hit first (on a copy: nothing really breaks).
  const worn = JSON.parse(JSON.stringify(wornArmor(unit.character)));
  const armorBefore = armorTrack(worn).map((pt) => ({ ...pt }));
  const hit = hitArmor(worn, amount);
  // Small hits break a few marks; the big ones knock the fighter down.
  const after = hit.remaining <= 0 ? { ...before }
    : hit.remaining < 100
      ? { stability: Math.max(0, before.stability - 2), core: before.stability >= 2 ? before.core : Math.max(0, before.core - 1) }
      : { stability: 0, core: 0 };
  const armor = armorBefore.length ? { before: armorBefore, broke: hit.broke.map((pt) => ({ slot: pt.slot, index: pt.index, shape: pt.shape, threshold: pt.threshold })), through: hit.remaining } : null;
  damageShow.play({ type: "damage", targetId: unit.id, amount, critical: p.critical, raw: p.raw, multipliers: p.multipliers, before, after, armor, preview: true });
}

// Explore Features fighters: a stable made-up Network ID and demo ratings
// (seeded by the fighter, so they don't change between visits).
function demoNetwork(c) {
  const random = rng(hashSeed(c.id));
  c.profile ||= randomProfile(c.race || "Human", random);
  if (!c.network) {
    c.network = newNetwork();
    for (const s of NETWORK_STATS) c.network.ratings[s.key] = Math.floor(random() * 11);
    c.network.elimination = random() < 0.5 ? 1 + Math.floor(random() * 10) : 0;
    // A few sessions' worth of change so the Credit Score has moved.
    for (let i = 0; i < 4; i += 1) creditTick(c.network, Math.floor(random() * 6), random);
  }
}

// ---------- Vitals tab: live demonstrations at the character's real timings ----------
const DEMO_HEX_R = 17;
const DEMO_HEXES = 10;

// Exertion meter copied from the Spaceship Architect sheet (exertionMeterMarkup):
// at least 5 slots; slots beyond the maximum are dimmed.
function exertionMeterHTML(current, maximum) {
  const slots = Math.max(5, maximum);
  return Array.from({ length: slots }, (_, i) => {
    const capacity = i < maximum;
    const filled = capacity && i < current;
    return `<span class="exertion-unit ${capacity ? "has-capacity" : "inactive"} ${filled ? "filled" : ""}" aria-hidden="true"><span class="exertion-charge"></span><span class="exertion-capacity"></span></span>`;
  }).join("");
}

// What the Health Threshold would become after each Health purchase, so a
// player can see which one helps most (e.g. growing a die beats adding one).
function thresholdChoices(c) {
  const hth = c.attributes.HTH;
  if (!hth?.visible) return [];
  return attributeOptions(c, "HTH").map((o) => {
    const dice = o.type === "die-add" ? [...hth.dice, 4] : hth.dice.map((d, i) => (i === o.index ? d + 2 : d));
    const rating = ratingForDice(dice);
    return { label: o.type === "die-add" ? "add a d4" : `grow a d${o.from} → d${o.to}`, cost: o.cost, rating, largest: Math.max(...dice), threshold: rating * Math.max(...dice) };
  });
}

// Small "how it's worked out" lines under each vital (Jason: the system's
// nuances should be on the sheet for players who look for them).
const calc = (html) => `<small class="calc">${html}</small>`;

function vitalsHTML(c) {
  const lostS = CONFIG.stabilityMarks - c.hp.stability;
  const lostC = CONFIG.coreMarks - c.hp.core;
  const marks = `<span class="mark-row">${Array.from({ length: CONFIG.stabilityMarks }, (_, i) => markIconSVG("S", i >= c.hp.stability)).join("")}</span>
    <span class="mark-row">${Array.from({ length: CONFIG.coreMarks }, (_, i) => markIconSVG("C", i >= c.hp.core)).join("")}</span>`;
  const fillSeconds = CONFIG.atbThreshold / Math.max(0.01, decisionSpeed(c));
  const baseCommand = commandWindowSeconds(c);
  const cwBonus = combat.state.commandWindowBonus || 0;
  const command = baseCommand + cwBonus;
  const speed = moveSpeed(c);
  const hthShown = c.attributes.HTH?.visible;
  const hth = attributeRating(c, "HTH");
  const hthDice = attributeDice(c, "HTH");
  const largest = Math.max(...hthDice);
  const threshold = hpThreshold(c);
  const t = threshold ?? 1;
  const example = t * 2 + 1;
  const resilience = c.skills.Resilience || 0;
  const choices = thresholdChoices(c);
  // Insight: how much of the math this viewer's INT reveals (see engine/insight.js).
  const tier = viewerTier(c);
  const at = (n, html) => (tier >= n ? html : "");
  const thresholdBlock = hthShown
    ? `<div class="vital-head"><strong>Threshold</strong><span>${attrNum("HTH", threshold)} damage per mark</span></div>
      ${calc(`Each mark absorbs up to ${threshold} damage. Stability ○ marks break first, then Core ✕.${at(1, ` ${feeds("HTH")}`)}`)}
      ${at(2, calc(`Threshold = HTH Rating ${attrNum("HTH", hth)} × largest Health die d${attrNum("HTH", largest)} = ${attrNum("HTH", threshold)}. A hit breaks 1 mark for every ${threshold} damage, rounded up: ${example} damage breaks ${Math.ceil(example / t)} marks.`))}
      ${at(3, choices.length ? `<div class="what-if">${choices.map((o) => `<span>${o.label} (${o.cost} XP) → Rating ${attrNum("HTH", o.rating)} × d${attrNum("HTH", o.largest)} = <b>${attrNum("HTH", o.threshold)}</b></span>`).join("")}</div>` : "")}`
    : `<div class="vital-head"><strong>Threshold</strong><span>1 damage per mark</span></div>
      ${calc("Every point of damage breaks one mark. Stability ○ marks break first, then Core ✕.")}`;
  const exertionMath = c.attributes.WIL?.visible
    ? tier >= 2 ? `1 + WIL Rating ${attrNum("WIL", attributeRating(c, "WIL"))} ÷ ${CONFIG.exertion.perWillpower}, rounded down = ${attrNum("WIL", c.exertion.max)}. ` : at(1, `${feeds("WIL")}. `)
    : "You don't have Exertion yet: it comes with Willpower. ";
  const rea = attributeRating(c, "REA");
  const init = c.skills.Initiative || 0;
  const { scale, offset, power, minimumSeconds } = CONFIG.decisionFill;
  const nextFill = Math.max(minimumSeconds, scale * Math.pow(rea + init + 1 + offset, -power));
  const intR = attributeRating(c, "INT");
  const aware = c.skills.Awareness || 0;
  const dex = attributeRating(c, "DEX");
  const ath = c.skills.Athletics || 0;
  // A straight row of pointy-top hexes (flat-top rotated 90°) so they line up horizontally.
  const w = Math.sqrt(3) * DEMO_HEX_R;
  const rowW = w * DEMO_HEXES + 8;
  const hexes = Array.from({ length: DEMO_HEXES }, (_, i) => {
    const cx = 4 + w / 2 + i * w;
    const pts = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${(cx + DEMO_HEX_R * Math.cos(a)).toFixed(1)},${(DEMO_HEX_R + 3 + DEMO_HEX_R * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    return `<polygon class="mh" points="${pts}"/>`;
  }).join("");
  // Worn armor, in the order a hit meets it (before Stability and Core).
  const armor = armorTrack(wornArmor(c));
  const armorIntact = armor.filter((pt) => !pt.broken).length;
  const armorBlock = armor.length
    ? `<div class="vital"><div class="vital-head"><strong>Armor</strong><span>${armorIntact} of ${armor.length} intact</span></div>
      <div class="armor-track">${armorChipsHTML(armor, { broken: true })}</div>
      ${calc("Hits meet your armor first: Chest, then Arms and Legs (Shields △ first, then Shells □), then Head. □ Shell: a hit below its number is absorbed; at or above, it breaks and the rest carries on. △ Shield: at or above, it breaks and stops the rest of the hit. Broken armor stays broken until repaired.")}</div>`
    : "";
  return `${armorBlock}
    <div class="vital"><div class="vital-head"><strong>HP</strong><span>${c.hp.stability} ○ · ${c.hp.core} ✕</span></div>
      <div class="marks">${marks}</div>
      ${calc(`${CONFIG.stabilityMarks} Stability ○ and ${CONFIG.coreMarks} Core ✕. ${lostS || lostC ? `Lost: ${lostS} ○, ${lostC} ✕.` : "None lost."} Lost marks stay lost from fight to fight until you rest.`)}</div>
    <div class="vital">${thresholdBlock}</div>
    <div class="vital"><div class="vital-head"><strong>Core penalty</strong><span>${corePenalty(c) ? `−${corePenalty(c)}` : "none"}</span></div>
      ${calc(`Lost ✕ Core marks make your To-Hit and Dodge rolls worse (damage rolls aren't affected). Spending any Exertion on a roll also ignores it for that roll.${at(1, ` ${feeds("Resilience")} cancels some of it.`)}`)}
      ${at(2, calc(`−1 for each lost ✕, minus 1 for each level of Resilience, never below 0. Now: ${lostC} lost ✕ − Resilience ${attrNum("HTH", resilience)} = <b>−${corePenalty(c)}</b>.`))}</div>
    <div class="vital"><div class="vital-head"><strong>Exertion</strong><span>${c.exertion.current}/${c.exertion.max}</span></div>
      <div class="exertion-meter" aria-label="Exertion ${c.exertion.current} of ${c.exertion.max}">${exertionMeterHTML(c.exertion.current, c.exertion.max)}</div>
      ${calc(`${exertionMath}Each point adds a d12 to a To-Hit or Dodge roll, or ignores the Core penalty. Spent Exertion stays spent until you rest.`)}</div>
    <div class="vital"><div class="vital-head"><strong>Decision speed</strong><span>fills in ${fmt(fillSeconds, 1)}s</span></div>
      <div class="vital-meter fill"><div data-vital="decision"></div><span class="readout" data-vital="decisionText"></span></div>
      ${calc(`How long until you can act again. Shown at real speed.${at(1, ` ${feeds("REA", "Initiative")}`)}${at(3, ` One more point of REA or Initiative → ${fmt(nextFill, 2)}s.`)}`)}
      ${at(5, calc(`fill = ${scale} × (REA ${attrNum("REA", rea)} + Initiative ${attrNum("INT", init)} + ${offset})<sup>−${power}</sup> = ${fmt(fillSeconds, 2)}s, never under ${fmt(minimumSeconds, 1)}s.`))}</div>
    <div class="vital"><div class="vital-head"><strong>Command Window</strong><span>${c.team === "pc" ? `${command}s to choose` : "GM: no limit"}</span></div>
      ${c.team === "pc" ? `<div class="vital-meter drain"><div data-vital="command"></div><span class="readout" data-vital="commandText"></span></div>` : ""}
      ${calc(c.team === "pc"
        ? `Your time to choose on your turn. If it runs out, everyone else starts moving again at 0.2× speed, and at the next event you lose your turn. Shown at real speed.${at(1, ` ${feeds("INT", "Awareness")}`)}`
        : "Only player characters have a Command Window. The GM's NPCs wait as long as the GM needs.")}
      ${c.team === "pc" && cwBonus ? calc(`Includes the GM's bonus: +${cwBonus}s for every PC.`) : ""}
      ${c.team === "pc" ? at(2, calc(`INT ${attrNum("INT", intR)} × ${CONFIG.commandWindow.attributeWeight} + Awareness ${attrNum("PER", aware)} × ${CONFIG.commandWindow.skillWeight}${cwBonus ? ` + GM bonus ${cwBonus}` : ""} = ${command}s.`)) : ""}</div>
    <div class="vital"><div class="vital-head"><strong>Move Speed ${speed}</strong><span>${fmt(CONFIG.secondsPerMoveSpeed / speed, 2)}s per hex</span></div>
      <svg class="move-demo" viewBox="0 0 ${rowW.toFixed(1)} ${DEMO_HEX_R * 2 + 6}">${hexes}
        <g data-vital="walker"><g transform="rotate(0)"><svg x="-14" y="-14" width="28" height="28" viewBox="0 0 64 64" overflow="hidden" data-vital="walkerFrame"><image href="assets/sprites/${c.sprite}-256x64.png" width="256" height="64" preserveAspectRatio="none"/></svg></g></g>
      </svg>
      ${calc(`Walking ten hexes at real speed.${at(1, ` ${feeds("DEX", "Athletics")}`)}`)}
      ${at(2, calc(`ceil(DEX ${attrNum("DEX", dex)} ÷ 2) + Athletics ${attrNum("HTH", ath)} = ${speed}. A hex takes ${CONFIG.secondsPerMoveSpeed} ÷ ${speed} = ${fmt(CONFIG.secondsPerMoveSpeed / speed, 2)}s.`))}</div>`;
}

// How much of the system's math a sheet shows (engine/insight.js). A phone
// player sees what their own character's INT reveals; the GM and Explore
// Features see everything.
function viewerTier(c) {
  return guest && lobbyClient?.character && c.id === lobbyClient.character.id ? insightTier(c) : MAX_TIER;
}

// "← HTH + Resilience": what feeds a value, each in its Attribute's colour
// (a Skill takes its governing Attribute's colour).
function feeds(...names) {
  const tag = (n) => {
    const key = ATTRIBUTES.includes(n) ? n : skillFamily(n);
    return `<span class="attr-num" style="color:${ATTRIBUTE_COLORS[key]}">${n}</span>`;
  };
  return `<span class="feeds">← ${names.map(tag).join(" + ")}</span>`;
}

// ---------- Actions & Abilities tab ----------
// Each phase shows the 235-point math that produces its time.
function phaseMathHTML(c, phase) {
  const spec = ACTIONS.punch.phases[phase];
  const { pointsPerAttributeLevel: pa, pointsPerSkillLevel: ps, benchmarkPoints: bp, minimumSeconds: min } = CONFIG.phaseReduction;
  const a = attributeRating(c, spec.attribute);
  const s = c.skills[spec.skill] ?? 0;
  const points = pa * (a - 1) + ps * Math.max(0, s - 1);
  // A share of the phase (2026-11-28): 235 points = 99.5% off.
  const share = phaseShareOff(points);
  const reduction = spec.base * share;
  const raw = spec.base - reduction;
  const final = Math.max(min, raw);
  const floored = raw < min;
  const label = { preparation: "Preparation", execution: "Execution", recovery: "Recovery" }[phase];
  const tier = viewerTier(c);
  // INT 2 shows what drives each phase; INT 6 the full point math.
  return `<div class="phase-math">
    <div class="pm-head"><i style="background:${PHASE_COLORS[phase]}"></i>${label}<span>${tier >= 1 ? `${spec.attribute} ${attrNum(spec.attribute, a)} · ${spec.skill} ${s}` : ""}</span><b>${fmt(final, 3)}s</b></div>
    ${tier >= 4 ? `<div class="pm-line">points = ${pa}×(${spec.attribute} ${attrNum(spec.attribute, a)} − 1) + ${ps}×(${spec.skill} ${s} − 1) = <b>${points}</b></div>
    <div class="pm-line">share off = 99.5% × ${Math.min(points, bp)} ÷ ${bp} = <b>${fmt(share * 100, 1)}%</b> of ${fmt(spec.base, 2)}s = <b>${fmt(reduction, 3)}s</b></div>
    <div class="pm-line">${fmt(spec.base, 2)}s base − ${fmt(reduction, 3)}s = ${fmt(raw, 3)}s${floored ? ` → <b>minimum ${fmt(min, 2)}s</b>` : ` → <b>${fmt(final, 3)}s</b>`}</div>` : ""}
  </div>`;
}

// A number that comes from an Attribute, shown in that Attribute's colour
// (Jason: "show those numbers in the same color as that attribute").
const attrNum = (key, text) => `<span class="attr-num" style="color:${ATTRIBUTE_COLORS[key]}">${text}</span>`;

// Reverence, as Spaceship Architect shows it: a heading with the count and a
// row of 10 slots. Only once the GM has awarded the first point.
function reverenceCardHTML(c) {
  if (!c.reverenceUnlocked) return "";
  const r = c.reverence || 0;
  const slots = Array.from({ length: 10 }, (_, i) => `<span class="reverence-slot ${i < r ? "filled" : ""}"></span>`).join("");
  return `<div class="reverence-card" aria-label="Reverence ${r}">
    <div class="reverence-heading"><span>Reverence</span><strong>${r}</strong></div>
    <div class="reverence-meter" aria-hidden="true">${slots}</div>
    <small class="reverence-note">Spend ${REROLL_COST} to reroll all the dice of a roll (Exertion dice too). ${r >= REROLL_COST ? "You can reroll." : `You need ${REROLL_COST} to reroll.`} Only the GM awards it.</small>
  </div>`;
}

function actionsHTML(c) {
  const punch = actionTiming(c, "punch");
  const impact = punch.preparation.seconds + punch.execution.seconds;
  const str = attributeRating(c, "STR");
  const dexDice = diceText(attributeDice(c, "DEX"));
  const strDice = diceText(attributeDice(c, "STR"));
  const melee = c.skills.Melee ?? 0;
  const mult = 1 + 0.1 * str * (str - 1);
  const adv = ACTIONS.punch.toHitAdvantage;
  const tier = viewerTier(c);
  // Values always; how they're worked out at INT 3; the multiplier and
  // timing formulas at INT 6.
  return `${reverenceCardHTML(c)}
    <div class="vital"><div class="vital-head"><strong>Punch</strong><span>${fmt(punch.total, 2)}s total · lands at ${fmt(impact, 2)}s</span></div>
      <div class="punch-demo"><svg viewBox="0 -22 100 122" data-vital="punch"></svg>
        <div class="rows">
          <div>To-Hit <b>DEX ${attrNum("DEX", dexDice)} + Melee ${attrNum("DEX", melee)} + ${adv}</b>
            ${tier >= 2 ? `<small class="calc">roll ${attrNum("DEX", dexDice)}, keep the two highest, + Melee ${attrNum("DEX", melee)} + Punch ${adv}</small>` : ""}</div>
          <div>Damage <b>STR ${attrNum("STR", strDice)} × ${attrNum("STR", fmt(mult, 1))}</b>
            ${tier >= 4 ? `<small class="calc">× ${attrNum("STR", fmt(mult, 1))} = 1 + 0.1 × STR ${attrNum("STR", str)} × (STR ${attrNum("STR", str)} − 1) = 1 + ${fmt(0.1 * str * (str - 1), 1)}. Rolled damage is multiplied, then rounded down.</small>`
              : tier >= 1 ? `<small class="calc">${feeds("STR")}: more Strength, bigger multiplier.</small>` : ""}</div>
          <div>Reach <b>same or adjacent hex</b></div>
          <small>Second hand runs at real speed and pauses where the punch lands.</small></div></div>
      ${phaseMathHTML(c, "preparation")}${phaseMathHTML(c, "execution")}${phaseMathHTML(c, "recovery")}
      ${tier >= 4 ? `<small>Each Attribute level above 1 is worth ${CONFIG.phaseReduction.pointsPerAttributeLevel} points and each Skill level above 1 is worth ${CONFIG.phaseReduction.pointsPerSkillLevel}. Every point takes the same share off every phase, Punch and guns alike: ${CONFIG.phaseReduction.benchmarkPoints} points take 99.5% off (1.99s of a 2s phase). No phase goes below ${fmt(CONFIG.phaseReduction.minimumSeconds, 2)}s.</small>` : ""}</div>
    ${weaponCardsHTML(c)}
    ${otherActionsHTML(c)}
    ${customStrikesHTML(c)}
    ${abilitiesHTML(c)}`;
}

// Custom Strikes: the saved moves (built and saved in the Punch or blade window).
function customStrikesHTML(c) {
  if (!ownsAbility(c, "custom-strikes")) return "";
  const moves = savedStrikes(c);
  const pct = (v) => `${v > 0 ? "+" : ""}${v * 10}%`;
  const rows = moves.map((m, i) => {
    const fx = strikeEffects(m);
    const base = actionTiming(c, "punch");
    const total = ["preparation", "execution", "recovery"].reduce((s, ph) => s + base[ph].seconds * fx.factor[ph], 0);
    return `<div class="strike-saved"><span><b>${escapeHtml(m.name || `Move ${i + 1}`)}</b><small>Wind-up ${pct(m.prep)} · Swing ${pct(m.exec)} · Follow-through ${pct(m.rec)}</small></span>
      <span class="strike-fx">${fx.toHit >= 0 ? "+" : ""}${fx.toHit} To-Hit · ×${fmt(fx.damage, 1)} dmg · Punch ${fmt(total, 1)}s</span>
      <button type="button" class="chip-btn" data-strike-del="${i}" aria-label="Delete ${escapeHtml(m.name || "move")}">✕</button></div>`;
  }).join("");
  return `<div class="vital"><div class="vital-head"><strong>Custom Strikes</strong><span>${moves.length} of ${STRIKE_RULES.maxSaved} saved</span></div>
    ${rows || `<small>No saved moves yet.</small>`}
    <small>Build a move in the Melee (Punch) or blade window: Wind-up ±1 To-Hit per 10%, Swing ±×0.1 damage per 10%, and a big bonus needs at least as much Follow-through. Save it there with a name. It works with every melee weapon, stretching that weapon's own times.</small></div>`;
}

// Every gun the character owns gets a card on this tab (Jason, 2026-11-28:
// "When characters have new weapons and combat actions those need to be
// displayed in that tab").
function weaponCardsHTML(c) {
  const guns = (c.items || []).filter((i) => i.uid && i.weapon && WEAPONS[i.weapon]);
  const holsters = holsteredGuns(c);
  const where = (uid) => { const slot = CARRY_SLOTS.find((s) => holsters[s]?.uid === uid); return slot ? `carried · ${HOLSTER_NAMES[slot].toLowerCase()}` : "in your bag (put it on to use it)"; };
  const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;
  const per = attributeRating(c, "PER");
  const perMult = 1 + 0.1 * per * (per - 1);
  const str = attributeRating(c, "STR");
  const strMult = 1 + 0.1 * str * (str - 1);
  return guns.map((item) => {
    const w = WEAPONS[item.weapon];
    const t = gunTiming(c, w);
    const aims = canAim(c) ? [1, 2, 3, 4].map((a) => `×${a} ${fmt(gunTiming(c, w, { aims: a }).total, 1)}s`).join(" · ") : `unlocks at Perception ${GUN_RULES.aimUnlockPER}`;
    const dice = diceLabel(w.damageDice);
    const pic = cartMartArt(catalogItem(item.weapon), item.color || undefined);
    const name = `${escapeHtml(item.color ? `${item.color} ` : "")}${escapeHtml(w.name)}`;
    const timing = `<div>Timing <b>Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s</b><small class="calc">Not in hand yet: +${drawSecondsOf(w)}s Preparation to draw it (or Draw it first) · ${where(item.uid)}.</small></div>`;
    const special = w.special ? `<div>Special <b>${escapeHtml(w.special)}</b></div>` : "";
    // The Katana: Slash takes the place of Punch.
    if (w.kind === "melee") {
      return `<div class="vital weapon-card"><div class="vital-head"><strong>${pic}Slash · ${name}</strong><span>${fmt(t.total, 2)}s · lands at ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s</span></div>
        <div class="rows">${timing}
          <div>To-Hit <b>DEX ${attrNum("DEX", diceText(attributeDice(c, "DEX")))} + Melee ${c.skills?.Melee || 0} ${signed(w.toHit)}</b><small class="calc">Reach: adjacent hexes, within 1 level. Carrying it replaces Punch.</small></div>
          <div>Damage <b>${dice} × ${attrNum("STR", fmt(strMult, 1))} STR (two hands)</b><small class="calc">One hand: ${diceLabel(w.oneHandDice || w.damageDice)}. A critical adds ×${w.critExtra} on top of the ×2.</small></div>
          ${special}</div></div>`;
    }
    const action = w.splash ? "Fire Rocket" : "Fire Gun";
    const hands = w.hands === 2 ? "Two hands only" : `One hand ${w.oneHandMod ? signed(w.oneHandMod) : "no change"} · two hands ${w.twoHandBonus ? signed(w.twoHandBonus) : "no change"}`;
    return `<div class="vital weapon-card"><div class="vital-head"><strong>${pic}${action} · ${name}</strong><span>${fmt(t.total, 2)}s · lands at ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s</span></div>
      <div class="rows">${timing}
        <div>To-Hit <b>DEX ${attrNum("DEX", diceText(attributeDice(c, "DEX")))} + ${w.skill || "Firearms"} ${c.skills?.[w.skill || "Firearms"] || 0} ${signed(w.toHit)} ${w.splash ? `vs ${ROCKET_RULES.targetNumber}` : "gun"}</b><small class="calc">${hands} · −1 per ${w.range} hex${w.range === 1 ? "" : "es"} between you and the target</small></div>
        <div>Damage <b>${dice} × ${attrNum("PER", fmt(perMult, 1))} PER${w.splash ? " · blast" : ""}</b></div>
        ${w.burst ? `<div>3-Round Burst <b>+${w.burst.toHit} To-Hit · Recovery ×${w.burst.recoveryFactor}</b><small class="calc">Uses 3 rounds; multipliers keep half their bonus; hits 3 times if the Dodge misses by 6+, twice by 2-5, once by 0-1.</small></div>` : ""}
        <div>Aim <b>+${w.aimBonus} To-Hit and +1 PER die each, +${aimSecondsFor(c)}s Prep</b><small class="calc">${aims}</small></div>
        <div>Magazine <b>${item.mag ?? 0}/${w.magazine} ${escapeHtml(w.ammo)} · ${ammoCount(c, w.ammo)} spare</b><small class="calc">Reload ${reloadSecondsOf(w)}s (counts as Recovery)</small></div>
        ${special}
      </div></div>`;
  }).join("");
}

// The other combat options and what they cost.
function otherActionsHTML(c) {
  const hasGun = (c.items || []).some((i) => i.weapon && WEAPONS[i.weapon]);
  const rows = [
    `<div>Move <b>Move Speed ${moveSpeed(c)}</b><small class="calc">${CONFIG.secondsPerMoveSpeed}s per ${moveSpeed(c)} hexes, in a straight line or around walls.</small></div>`,
    hasGun ? `<div>Draw <b>${GUN_RULES.drawSeconds}s (UltraLight 0.25s) · counts as Recovery</b><small class="calc">Get a holstered gun into your hand early, so Fire Gun skips the draw time.</small></div>` : "",
    hasGun ? `<div>Reload <b>${GUN_RULES.reloadSeconds}s · counts as Recovery</b><small class="calc">Or tick "Reload after" when you fire to add it to that shot's Recovery.</small></div>` : "",
    `<div>Hold <b>wait at ${CONFIG.holdDecisionPercent}%</b><small class="calc">Let others act first; End Hold to choose.</small></div>`,
    `<div>Armor <b>${armorSeconds(c)}s per piece mid-fight · counts as Recovery</b><small class="calc">Put on or take off armor from the Equipment tab on your turn. Instant between fights.</small></div>`,
    attributeRating(c, "DEX") >= PRONE_RULES.unlockDEX ? `<div>Prone <b>${PRONE_RULES.dropSeconds}s · counts as Recovery</b><small class="calc">Lie down: shots from ${PRONE_RULES.gunMinDistance}+ hexes get ${PRONE_RULES.gunToHit} To-Hit on you; Melee gets −${-TACKLE_RULES.proneMeleeDefense} to your Defense. Stand Up (${TACKLE_RULES.standSeconds}s) before moving.</small></div>` : "",
    skillLevel(c, TACKLE_RULES.needsSkill) >= TACKLE_RULES.needsLevel ? (() => { const t = actionTiming(c, "tackle"); return `<div>Wrestle · Tackle <b>${fmt(t.total, 1)}s · STR + Brawn vs DEX + Composure</b><small class="calc">Same hex. Win: you both go prone, both interrupted. Critical: only they go down. They can spend ${TACKLE_RULES.poiseCost} Poise to cancel it.</small></div>`; })() : "",
  ].filter(Boolean).join("");
  return `<div class="vital"><div class="vital-head"><strong>Other actions</strong><span>${hasGun ? "Move · Draw · Reload · Hold" : "Move · Hold"}</span></div><div class="rows">${rows}</div></div>`;
}

// Abilities chosen at milestones, each as a card in its Attribute's colour.
function abilitiesHTML(c) {
  const list = c.abilities || [];
  const waiting = c.pendingMilestones?.length || 0;
  const card = (a) => {
    const info = abilityInfo(a.id || a.name);
    const color = ATTRIBUTE_COLORS[info.attr] || "#9fb3a8";
    // Jidōhanbaiki: the card is a button that opens the machine.
    const machine = info.kind === "jidohanbaiki";
    return `<${machine ? `button type="button" data-machine` : "div"} class="ability-row ability-card${machine ? " ability-machine" : ""}" style="--ab:${color}"><b>${escapeHtml(info.kind ? info.name : a.name)}${machine ? " · tap to look inside" : ""}</b><small>${escapeHtml(info.text)}</small><small class="ability-meta">Milestone ${a.milestone}${info.pool ? ` · ${info.pool}` : ""}</small></${machine ? "button" : "div"}>`;
  };
  return `<div class="vital"><div class="vital-head"><strong>Abilities</strong><span>${list.length ? `${list.length} earned` : "none yet"}</span></div>
    ${list.length ? `<div class="ability-list">${list.map(card).join("")}</div>` : ""}
    <small>${waiting ? `🏆 ${waiting} milestone reward${waiting === 1 ? "" : "s"} waiting to be chosen. ` : ""}When the GM completes a milestone, you choose a new ability or XP.</small></div>`;
}

// Runs every frame while the Vitals or Actions & Abilities tab is open.
function updateVitals(now) {
  if (!$("cabinet").classList.contains("open") || !["vitals", "actions"].includes(app.sheetTab)) return;
  const c = sheetUnit().character;
  const t = (now - (app.vitalsStart || now)) / 1000;
  const q = (name) => document.querySelector(`[data-vital="${name}"]`);
  // Decision: fill, hold full briefly, repeat.
  const fill = CONFIG.atbThreshold / Math.max(0.01, decisionSpeed(c));
  const dLoop = fill + 0.6;
  const dT = t % dLoop;
  const dP = Math.min(1, dT / fill);
  q("decision")?.style.setProperty("transform", `scaleX(${dP.toFixed(4)})`);
  if (q("decisionText")) q("decisionText").textContent = `${Math.floor(dP * 100)}%`;
  // Command Window: drain, pause empty, repeat.
  const cmd = commandWindowSeconds(c) + (combat.state.commandWindowBonus || 0);
  if (q("command")) {
    const cT = t % (cmd + 0.8);
    const left = Math.max(0, cmd - cT);
    q("command").style.transform = `scaleX(${(left / cmd).toFixed(4)})`;
    q("commandText").textContent = `${left.toFixed(1)}s`;
  }
  // Move: walk across ten hexes, pause, repeat. Walk cycle at 1/4 s per frame.
  const perHex = CONFIG.secondsPerMoveSpeed / Math.max(0.1, moveSpeed(c));
  const walkTime = perHex * DEMO_HEXES;
  const mT = t % (walkTime + 0.8);
  const w = Math.sqrt(3) * DEMO_HEX_R;
  const x = 4 + Math.min(1, mT / walkTime) * w * DEMO_HEXES;
  const walking = mT < walkTime;
  const frame = walking ? [0, 2, 0, 1][Math.floor((mT * 1000) / 250) % 4] : 0;
  q("walker")?.setAttribute("transform", `translate(${x.toFixed(1)} ${DEMO_HEX_R + 3})`);
  q("walkerFrame")?.setAttribute("viewBox", `${64 * frame} 0 64 64`);
  // Punch: second hand sweeps the whole action, pauses, repeats.
  const punch = actionTiming(c, "punch");
  const total = punch.total;
  // The hand pauses for half a second at the end of Execution (the moment
  // the punch lands), then continues through Recovery.
  const impactAt = punch.preparation.seconds + punch.execution.seconds;
  const IMPACT_PAUSE = 0.5;
  const loopT = t % (total + IMPACT_PAUSE + 0.7);
  const pT = loopT < impactAt ? loopT : loopT < impactAt + IMPACT_PAUSE ? impactAt : loopT - IMPACT_PAUSE;
  const sw = q("punch");
  if (sw) sw.innerHTML = stopwatchSVG({
    timing: { preparation: punch.preparation.seconds, execution: punch.execution.seconds, recovery: punch.recovery.seconds },
    elapsed: Math.min(total, pT), label: "PUNCH", wipe: false,
  });
}

function openSheet(tab) {
  const cabinet = $("cabinet");
  if (cabinet.classList.contains("open") && app.sheetTab === tab) { closePanels(); return; }
  closePopovers();
  app.sheetTab = tab;
  cabinet.dataset.tab = tab; // colours the open panel to match its tab
  cabinet.classList.add("open");
  $("scrim").classList.add("on");
  renderSheet();
}
function closePopovers() {
  for (const id of ["settingsPanel", "inboxPanel"]) $(id).classList.remove("open");
}
function closePanels() {
  closePopovers();
  $("cabinet").classList.remove("open");
  document.querySelectorAll("#cabinetTabs button").forEach((b) => b.classList.remove("on"));
  $("scrim").classList.remove("on");
}
function openPanel(id) {
  closePanels();
  $(id).classList.add("open");
  $("scrim").classList.add("on");
}
document.querySelectorAll("#cabinetTabs button").forEach((b) => b.addEventListener("click", () => openSheet(b.dataset.tab)));
syncAnimTab();
$("settingsBtn").addEventListener("click", () => { renderSheetSetting(); openPanel("settingsPanel"); });

// Settings › Character sheet: Print (US Letter, two sides), Export to a
// file, and (players, between fights) Load from a file, which the GM accepts.
// A player works on their own character; the GM and Explore Features on the
// fighter whose sheet is open.
function sheetSettingCharacter() {
  if (guest) return lobbyClient?.character || (guest.seat ? combat.unit(guest.seat)?.character : null) || null;
  return sheetUnit()?.character || null;
}
function renderSheetSetting() {
  const box = $("sheetSetting");
  const c = sheetSettingCharacter();
  const canLoad = Boolean(guest && lobbyClient);
  if (!c && !canLoad) { box.innerHTML = ""; box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  const home = canLoad && atHome();
  const loadNote = !canLoad ? "" : lobbyClient.loadPending
    ? `<small>Waiting for the GM to accept ${escapeHtml(lobbyClient.loadPending)}…</small>`
    : home ? "" : "<small>Loading a character works between fights.</small>";
  box.innerHTML = `<div>Character sheet<small>${c ? `${escapeHtml(c.name)}: print a two-sided 8.5 × 11 sheet, or save to a file on this device.` : "No character yet."}${canLoad ? " Load swaps in a character saved earlier (the GM accepts it first)." : ""}</small>${loadNote}</div>
    <div class="sheet-btns">
      ${c ? `<button class="chip-btn" type="button" data-sheet="print">Print</button><button class="chip-btn" type="button" data-sheet="export">Export</button>` : ""}
      ${canLoad ? `<button class="chip-btn" type="button" data-sheet="load" ${home && !lobbyClient.loadPending ? "" : "disabled"}>Load…</button>` : ""}
    </div>`;
  const meta = () => ({ player: guest ? lobbyClient?.name || "" : "", room: roomCode || ENCOUNTER?.code || "" });
  box.querySelector('[data-sheet="print"]')?.addEventListener("click", () => openPrintSheet(sheetSettingCharacter(), meta()));
  box.querySelector('[data-sheet="export"]')?.addEventListener("click", () => downloadCharacter(sheetSettingCharacter()));
  box.querySelector('[data-sheet="load"]')?.addEventListener("click", async () => {
    const result = await pickCharacterFile();
    if (!result) return;
    if (!result.ok) { showNotice("Couldn't load that file", result.error, "#ff3fa4"); return; }
    const send = () => { lobbyClient.requestLoad(result.character); renderSheetSetting(); };
    const mine = lobbyClient.character;
    if (!mine) return send();
    confirmBox({
      kicker: "Load a character", title: `Load ${result.character.name}?`,
      text: `Once the GM accepts, ${result.character.name} replaces ${mine.name}. Export ${mine.name} first if you want to keep a copy.`,
      yes: "Send to the GM", color: "#45d7ff", onYes: send,
    });
  });
}
$("inboxBtn").addEventListener("click", () => { renderInbox(); openPanel("inboxPanel"); markNotesRead(); $("inboxDot")?.classList.add("hidden"); });
$("scrim").addEventListener("click", closePanels);
document.querySelectorAll("[data-close]").forEach((n) => n.addEventListener("click", closePanels));

function segmented(id, onPick) {
  const seg = $(id);
  seg.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    onPick(b.dataset.v);
  }));
}
segmented("clockSpeed", (v) => { app.clockScale = Number(v); });
// Dice colors: remembered on this device, off by default.
$("diceColors").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (diceColorsOn() ? "1" : "0")));
segmented("diceColors", (v) => setDiceColors(v === "1"));
$("autoRoll").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (autoRollOn() ? "1" : "0")));
segmented("autoRoll", (v) => { setAutoRoll(v === "1"); app.autoRolledKey = null; });
segmented("reducedFx", (v) => { document.body.classList.toggle("reduced", v === "1"); });
segmented("soundToggle", (v) => {
  sound.setEnabled(v === "1");
  if (v === "1") { sound.unlock(); sound.hit(); } // play a sample so you know it's on
});

// View pills: "gm view", then one per PC ("john doe", "jane doe").
for (const id of PC_IDS) {
  const pill = document.createElement("button");
  pill.className = "pill pc-pill";
  pill.type = "button";
  pill.setAttribute("role", "tab");
  pill.dataset.view = id;
  pill.textContent = setup[id].name.toLowerCase();
  pill.addEventListener("click", () => setView(id));
  $("viewGm").parentElement.appendChild(pill);
}
function setView(view) {
  app.view = view;
  app.sel = null;
  app.sig = "";
  $("viewGm").classList.toggle("on", view === "gm");
  syncAnimTab();
  document.querySelectorAll(".pc-pill").forEach((p) => p.classList.toggle("on", p.dataset.view === view));
  if ($("cabinet").classList.contains("open")) renderSheet();
}
$("viewGm").addEventListener("click", () => setView("gm"));

// ---------- history, banner, effects ----------
const history = new HistoryCard($("historyLines"));
const telemetry = new Telemetry($("telemetry"));

// Attack animations on the map (and their sounds).
//   swing   a punch: the attacker lunges at the target
//   shot    a gun fires: recoil, muzzle flash, tracer, crack
//   missed  the defender dodged: a gun's round ricochets past
//   damage  a hit lands: shockwave (punch) or sparks (gun)
function playAttackFx(event) {
  const pos = (id) => combat.unit(id)?.pos;
  if (event.type === "swing" && event.from && event.to) {
    map.lunge(event.attackerId, event.to, 10);
    // Katana (and the Mech's Laser Sword): a bright slash and a "schwing".
    if (event.weapon && (WEAPONS[event.weapon]?.kind === "melee" || event.laser)) { map.slash(event.from, event.to, { laser: Boolean(event.laser) }); sound.katanaSlash(); }
  }
  if (event.type === "shot" && event.from && event.to) {
    map.lunge(event.attackerId, event.to, -5, 180); // recoil
    if (event.minigun) {
      // Mech Minigun: a stream of 10 tracers.
      Array.from({ length: 10 }, (_, i) => i * 45).forEach((d) => setTimeout(() => map.shot(event.from, event.to), d));
      sound.rifleBurst();
      setTimeout(() => sound.rifleBurst(), 220);
    } else if (event.burst) {
      // Combat Rifle 3-Round Burst: three tracers, three cracks.
      [0, 85, 170].forEach((d) => setTimeout(() => map.shot(event.from, event.to), d));
      sound.rifleBurst();
    } else {
      map.shot(event.from, event.to);
      sound.gunshot();
    }
    app.lastShot = { from: event.from, to: event.to };
  }
  // Rocket Launcher: launch, flight (as long as its real flight time), boom.
  if (event.type === "rocket-fire" && event.from) { map.lunge(event.attackerId, event.to, -8, 260); sound.rocketLaunch(); }
  if (event.type === "rocket-flight") map.rocket(event.from, event.to, (event.seconds * 1000) / Math.max(0.1, app.clockScale || 1), { zigzag: Boolean(event.zigzag) });
  if (event.type === "explosion") { map.explosion(event.at, event.reach ?? 3); sound.explosion(); }
  // Mech: climbing in or out.
  if (event.type === "mech" && pos(event.unitId)) map.callout(pos(event.unitId), event.inside ? "MECH UP!" : "OUT!", 1100);
  if (event.type === "missed") {
    app.lastMissWasGun = event.kind === "gun";
    if (event.kind === "gun") {
      const to = pos(event.targetId) || app.lastShot?.to;
      const from = pos(event.attackerId) || app.lastShot?.from;
      if (from && to) map.ricochet(from, to);
      sound.ricochet();
    }
  }
  if (event.type === "damage" && pos(event.targetId)) map.impact(pos(event.targetId), event.kind === "gun" ? "gun" : "punch");
  // Stagger lasts 2 s of combat time; on screen it lasts that long at the current clock speed.
  if (event.type === "stagger" && pos(event.unitId)) map.stagger(pos(event.unitId), (event.seconds * 1000) / Math.max(0.1, app.clockScale || 1));
  if (event.type === "reload") sound.reloadClicks();
  if (event.type === "draw") sound.drawGun();
  // Tackle: a thud and "TACKLED!"; falling or getting up says so too.
  if (event.type === "tackled" && pos(event.targetId)) { map.impact(pos(event.targetId), "punch"); map.callout(pos(event.targetId), "TACKLED!"); sound.hit({ critical: Boolean(event.critical) }); }
  if (event.type === "prone" && pos(event.unitId) && !event.prone) map.callout(pos(event.unitId), "UP!", 900);
}

const damageShow = new DamageShow({
  getName: (id) => combat.unit(id)?.character.name || "",
  anchor: () => $("ring").getBoundingClientRect(),
  shakeTarget: $("app"),
  // The whole soundtrack is scheduled on the audio clock when the show starts.
  onStart: (plan, event) => playShowAudio(plan, event),
});

combat.on((event) => {
  if (event.type === "log") history.push(event.entry);
  // Sounds: a punch hit plays swoop + bash back to back; a dodge or miss is
  // just the swoop. Guns: a crack when the shot fires, a thwack on a hit, a
  // ricochet whine on a miss.
  playAttackFx(event);
  if (event.type === "damage") {
    if (event.kind === "gun") sound.bulletHit({ critical: event.critical }); else sound.hit({ critical: event.critical });
  }
  if (event.type === "log" && event.entry.kind === "miss" && !/Shot/.test(event.entry.text) && !app.lastMissWasGun) sound.miss();
  if (event.type === "damage") {
    map.flash(event.targetId);
    // A calm early-game critical (20 or less) doesn't burst on the map.
    if (event.critical && event.amount > 20) map.burst(combat.unit(event.targetId).pos);
    const ringEl = $("ring");
    ringEl.classList.remove("ring-hit"); void ringEl.getBoundingClientRect(); ringEl.classList.add("ring-hit");
  }
  if (event.type === "damage") damageShow.play(event);
  if (event.type === "victory") damageShow.whenClear(() => showBanner(event.side));
  if (event.type === "paused" || event.type === "reset" || event.type === "end") $("pauseBanner").classList.toggle("hidden", !combat.state.paused);
  if (event.type === "begin") {
    for (const u of combat.state.units) if (u.pos) app.startHexes[u.id] = combat.hexOf(u);
  }
  if (event.type === "reset" || event.type === "begin") damageShow.cancel();
  if (event.type === "reset") { showBanner(null); map.springIn(); app.placing = FIGHTER_IDS[0]; placeStartingHexes(); }
  if (["damage", "begin", "reset", "defeat"].includes(event.type) && $("cabinet").classList.contains("open")) renderSheet();
  app.sig = "";
});

function showBanner(side) {
  const banner = $("banner");
  if (!side) { banner.classList.add("hidden"); return; }
  // Free-for-all: `side` is the winner's id. Teams: "pc" / "npc".
  const winners = combat.unit(side) ? [combat.unit(side)] : combat.state.units.filter((u) => !u.defeated);
  const colorClass = winners[0]?.character.team === "npc" ? "npc" : "pc";
  banner.className = `banner glitch-in ${side === "draw" ? "draw" : colorClass}`;
  banner.textContent = side === "draw" ? "double knockout" : `${winners.map((u) => u.character.name).join(" & ")} wins`;
}

function renderTelemetry() {
  const s = combat.state;
  const ph = (u) => (u.defeated ? "DN" : (u.ready ? "RDY" : u.phase.slice(0, 3).toUpperCase()));
  const tag = (u) => u.id[0].toUpperCase() + u.id[1];
  const atb = s.units.map((u) => `${tag(u)}=${u.atb.toFixed(1)}`).join(" ");
  const phases = s.units.map(ph).join("/");
  const hp = s.units.map((u) => `${u.character.hp.stability}o${u.character.hp.core}x`).join("/");
  telemetry.update(`ATB ${atb} · PH ${phases} · Q[${s.queue.join(",")}] · HP ${hp} · FRM ${app.frameMs.toFixed(1)}ms · T ${s.time.toFixed(3)}`);
}

// ---------- logo + frame loop ----------
function typeLogo() {
  const logo = $("logo");
  const word = "VECTOR";
  let i = 0;
  logo.innerHTML = `<span></span><span class="cursor"></span>`;
  const step = () => {
    logo.firstChild.textContent = word.slice(0, i);
    if (i++ < word.length) setTimeout(step, 70 + Math.random() * 60);
    else app.logoReady = true;
  };
  step();
}

// While combat is frozen waiting on someone, the title shows who and what
// it is waiting for (in red: the game is stopped and needs attention).
// When the clock is running, or outside combat, it shows VECTOR.
function waitingText() {
  const s = combat.state;
  if (s.status !== "running") return null;
  if (s.paused) return { main: "PAUSED BY GM", sub: "" };
  if (app.rolling) return { main: "ROLLING DICE…", sub: "" };
  const p = s.pending;
  if (!p) return null;
  const name = (id) => combat.unit(id).character.name.toUpperCase();
  if (p.type === "decision") {
    if (p.expired) return null; // the clock is running again (others at 0.2×)
    const secs = p.commandRemaining != null ? ` · ${Math.ceil(p.commandRemaining)}s` : "";
    return { main: `WAITING · ${name(p.unitId)}`, sub: `CHOOSE ACTION${secs}` };
  }
  const steps = {
    "attack-exertion": [p.attackerId, "ROLL TO-HIT"],
    "defense-exertion": [p.targetId, "ROLL DODGE"],
    "damage-confirm": [p.attackerId, "ROLL DAMAGE"],
    "poise-dodge": [p.targetId, "SPEND POISE?"],
    "poise-hit": [p.targetId, "SPEND POISE?"],
    "poise-tackle": [p.targetId, "SPEND 2 POISE?"],
    sidestep: [p.targetId, "SIDESTEP?"],
  };
  if (p.step === "showstopper") return { main: "WAITING · GM", sub: "SHOWSTOPPER" };
  const step = steps[p.step];
  if (step) return { main: `WAITING · ${name(step[0])}`, sub: step[1] };
  // Dice being rolled on another device.
  const spec = p.step?.endsWith("-roll") ? combat.rollSpec() : null;
  if (spec) return { main: `${name(spec.roller)} · ROLLING DICE…`, sub: "" };
  return { main: "RESOLVING…", sub: "" };
}

function renderLogo() {
  if (!app.logoReady) return;
  const w = waitingText();
  const key = w ? `${w.main}|${w.sub}` : "VECTOR";
  if (key === app.logoKey) return;
  const logo = $("logo");
  const stateChanged = (app.logoKey || "").split("|")[0] !== key.split("|")[0];
  app.logoKey = key;
  if (!w) {
    logo.className = "logo";
    logo.innerHTML = `<span>VECTOR</span><span class="cursor"></span>`;
  } else {
    logo.className = "logo waiting";
    logo.innerHTML = `<span class="w-main">${escapeHtml(w.main)}</span>${w.sub ? `<span class="w-sub">${escapeHtml(w.sub)}</span>` : ""}`;
  }
  // New information glitches in; a ticking countdown just updates.
  if (stateChanged) { logo.classList.remove("glitch-in"); void logo.offsetWidth; logo.classList.add("glitch-in"); }
}

let last = performance.now();
function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  app.frameMs = app.frameMs * 0.9 + dtMs * 0.1;
  const dt = dtMs / 1000;
  // Only the GM's device runs the clock; guests mirror it.
  // The damage show holds the clock (and new roll prompts) until it ends.
  const show = damageShow.frame(now);
  if (!app.rolling && !guest && !damageShow.active) combat.advance(dt, app.clockScale);
  host?.tick(now);
  if (!damageShow.active) {
    maybeStartRoll();
    syncPrompts();
  }
  renderRings(dt, show);
  map.forcedTilt = Boolean(show); // the map goes isometric for the damage show
  renderMap(now);
  renderClock();
  renderLogo();
  renderActionBox();
  history.tick(dt);
  renderTelemetry();
  runCardQueue();
  telemetry.tick(dt);
  updateVitals(now);
  requestAnimationFrame(frame);
}

// ---------- room UI (Settings › Room, the room chip, the phone join screen) ----------
let lan = null;
lanInfo().then((info) => { lan = info; renderRoomPanel(); });

function joinLinks(code) {
  return joinOrigins(lan).map((o) => `${o}/duel.html?room=${code}`);
}

function renderRoomChip() {
  const chip = $("roomChip");
  if (guest) {
    const live = guest.status === "live" && guest.gmOnline;
    chip.className = `room-chip ${live ? "live" : "warn"}`;
    chip.textContent = `room ${guest.code}${live ? "" : guest.status === "kicked" ? " · removed" : guest.gmOnline ? " · reconnecting" : " · gm offline"}`;
  } else if (host?.code) {
    const online = host.players.filter((p) => p.online).length;
    chip.className = `room-chip ${host.status === "live" ? "live" : "warn"}`;
    chip.textContent = host.status === "closed" ? "room closed" : host.status === "replaced" ? "room open elsewhere" : `room ${host.code} · ${online} phone${online === 1 ? "" : "s"}`;
  } else chip.className = "room-chip hidden";
}

function renderRoomPanel() {
  renderRoomChip();
  const box = $("roomSetting");
  if (!box) return;
  if (!guest && !host) { box.innerHTML = `<div>Room <b class="room-code">${roomCode}</b><small>Enter your name to join.</small></div>`; return; }
  if (guest) {
    const seatName = guest.seat ? combat.unit(guest.seat)?.character.name : null;
    box.innerHTML = `<div>Room <b class="room-code">${guest.code}</b><small>You are ${escapeHtml(guest.name)}${seatName ? `, playing <b>${escapeHtml(seatName)}</b>` : ", watching"}.</small></div>
      <div class="room-actions"><button class="chip-btn" data-room="seat" type="button">Change seat</button><button class="chip-btn warn" data-room="leave" type="button">Leave room</button></div>`;
  } else if (host.status === "replaced") {
    box.innerHTML = `<div>Room <b class="room-code">${host.code}</b><small>This room's GM screen was opened in another tab or device, so this one stepped aside.</small></div>
      <div class="room-actions"><button class="chip-btn go" data-room="takeover" type="button">Use this tab</button><button class="chip-btn" data-room="close" type="button">Leave it there</button></div>`;
  } else if (!host.code || host.status === "closed") {
    box.innerHTML = `<div>Play on several devices<small>${host.status === "closed" ? "The room closed (the server restarted). Host a new one." : `Host a room on this device (the GM). Phones${sameWifiNote(" on the same Wi-Fi")} join with the code.`}</small></div>
      <div class="room-actions"><button class="chip-btn go" data-room="host" type="button">Host room</button></div>
      <div class="room-join"><input id="joinCodeInput" maxlength="4" placeholder="CODE" autocomplete="off" aria-label="Room code"><button class="chip-btn" data-room="join" type="button">Join room</button></div>`;
  } else {
    const seatOf = (id) => {
      const unitId = host.seatOf(id);
      return unitId ? combat.unit(unitId).character.name : "watching";
    };
    const players = host.players.length
      ? host.players.map((p) => `<div class="room-player ${p.online ? "" : "off"}"><span class="dot"></span><b>${escapeHtml(p.name)}</b><span class="seat">${escapeHtml(seatOf(p.id))}${p.online ? "" : " · offline"}</span><button class="chip-btn" data-kick="${p.id}" type="button">Remove</button></div>`).join("")
      : `<small>No one has joined yet.</small>`;
    box.innerHTML = `<div>Room <b class="room-code">${host.code}</b><small>On each phone${sameWifiNote(" (same Wi-Fi)")}, open:</small>
        ${joinLinks(host.code).map((l) => `<code class="room-link">${escapeHtml(l)}</code>`).join("")}
        <small>Or open the Vector address on the phone and type the code in Settings › Join room.</small></div>
      <div class="room-players">${players}</div>
      <div class="room-actions"><button class="chip-btn warn" data-room="close" type="button">Close room</button></div>`;
  }
  box.querySelectorAll("[data-room]").forEach((b) => b.addEventListener("click", () => {
    const what = b.dataset.room;
    if (what === "host") { host.stop(); host.host().catch((e) => combat.log(`Couldn't host a room: ${e.message}`, { kind: "warn" })); }
    else if (what === "close") host.stop();
    else if (what === "takeover") host.connect();
    else if (what === "join") {
      const code = $("joinCodeInput").value.toUpperCase().replace(/[^A-Z]/g, "");
      if (code.length === 4) location.href = `duel.html?room=${code}`;
    } else if (what === "leave") { guest.join(null); location.href = "duel.html"; }
    else if (what === "seat") { closePanels(); showJoinOverlay(); }
  }));
  box.querySelectorAll("[data-kick]").forEach((b) => b.addEventListener("click", () => host.kick(b.dataset.kick)));
}

// Phone side: name, then seat.
function showJoinOverlay(message = "") {
  const overlay = $("joinOverlay");
  overlay.classList.remove("hidden");
  const savedName = lastPlayerName();
  if (!guest) {
    overlay.innerHTML = `<div class="join-card fade-in"><div class="kicker">join room ${roomCode}</div><h2>Who's playing?</h2>
      <input id="joinName" maxlength="24" placeholder="Your name" value="${escapeHtml(savedName)}" autocomplete="nickname">
      <button class="chip-btn go big" id="joinGo" type="button">Join</button><div class="join-msg">${escapeHtml(message)}</div></div>`;
    const go = async () => {
      const name = $("joinName").value.trim() || "Player";
      savePlayerName(name);
      sound.unlock();
      await startGuest(name);
      showJoinOverlay();
    };
    $("joinGo").addEventListener("click", go);
    $("joinName").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    return;
  }
  if (guest.status === "kicked") {
    overlay.innerHTML = `<div class="join-card"><h2>Removed from the room</h2><p>The GM removed you from room ${guest.code}.</p><a class="chip-btn" href="/">Back to Vector</a></div>`;
    return;
  }
  const seats = combat.state.units.filter((u) => u.character.team === "pc").map((u) => {
    const taken = guest.seats[u.id];
    const mine = guest.seat === u.id;
    const busy = taken && !mine;
    return `<button class="seat-btn ${mine ? "mine" : ""}" data-seat="${u.id}" type="button" ${busy ? "disabled" : ""}>
      <img src="assets/sprites/${u.character.sprite}-256x64.png" alt=""><span><b>${escapeHtml(u.character.name)}</b><small>${mine ? "your seat" : busy ? `taken by ${escapeHtml(taken.name)}` : "open"}</small></span></button>`;
  }).join("");
  const waiting = !guest.gmOnline ? `<div class="join-msg">Waiting for the GM's device…</div>` : "";
  overlay.innerHTML = `<div class="join-card fade-in"><div class="kicker">room ${guest.code} · ${escapeHtml(guest.name)}</div><h2>Pick your fighter</h2>
    <div class="seat-list">${seats}</div>
    <button class="chip-btn" data-seat="" type="button">Just watch</button>${waiting}<div class="join-msg">${escapeHtml(message)}</div></div>`;
  overlay.querySelectorAll("[data-seat]").forEach((b) => b.addEventListener("click", () => {
    const seat = b.dataset.seat || null;
    guest.join(seat);
    if (!seat) hideJoinOverlay();
  }));
}
function hideJoinOverlay() { $("joinOverlay").classList.add("hidden"); }

// Replace the GM-only game actions with messages to the GM.
async function startGuest(name) {
  const playerId = await claimPlayerId(); // this tab's own identity
  // Between fights this screen is the player's home in the room lobby: their
  // party on the map, GM checks/gifts/messages, and spending XP. The lobby
  // messages arrive on the same connection as the fight's.
  const popups = createPlayerPopups({ getCharacter: () => lobbyClient?.character, lobby: { sendCheckResult: (...a) => lobbyClient.sendCheckResult(...a), spendReverence: (...a) => lobbyClient.spendReverence(...a) }, getRoller: () => roller });
  lobbyClient = new LobbyGuest({
    code: roomCode, name, playerId,
    onLobby: () => {
      app.lobbyRoom = true;
      if (!lobbyClient.character) { location.href = `./?join=${roomCode}`; return; } // no character yet: go make one
      if (!app.fightLive) showPartyAtHome();
      celebratePurchase();
      cartMartRefresh();
    },
    onEncounter: () => { app.lobbyRoom = true; if (!app.fightLive) combat.log("The GM is starting a fight…", { kind: "system" }); },
    onPurchased: (msg) => { if (app.purchase) app.purchase.result = msg; celebratePurchase(); },
    onMilestoneDone: (msg) => queueCard((done) => {
      showNotice(`Milestone ${msg.n} reward`, msg.text === `+${msg.n} XP` ? `You took ${msg.text}. Spend it on the Stats tab of your character sheet.` : `You gained ${msg.text}. It's on your Abilities tab and works from your next roll.`, "#ffcf42", lobbyClient?.character?.name || "");
      done();
    }),
    // A character loaded from a file: the GM accepted (it arrives with the
    // next lobby update) or declined.
    // Cart Mart: the GM's computer booked the order / said no / a drone landed.
    onOrderPlaced: (msg) => { cartMartOrderPlaced(msg.orders || msg.order); refreshEquipment(); },
    onShopError: (text) => cartMartError(text),
    onPrimeDone: (msg) => { cartMartPrimeDone(msg.action); refreshEquipment(); },
    onShopUpdate: () => refreshEquipment(),
    onDelivered: (msg) => droneArrived(msg.orders, msg.character?.name || lobbyClient?.character?.name || ""),
    onLoadDone: (msg) => {
      showNotice(msg.ok ? "Character loaded" : "Not loaded", msg.text, msg.ok ? "#4ade80" : "#ff3fa4", "Settings");
      if ($("settingsPanel").classList.contains("open")) renderSheetSetting();
    },
    ...popups,
  });
  guest = new GuestRoom({
    code: roomCode, name, playerId,
    onOther: (msg) => lobbyClient.receive(msg),
    onFull: (msg) => {
      app.fightLive = true;
      combat.state = { ...msg.state, log: msg.log || [] };
      followArena();
      history.clear();
      for (const entry of combat.state.log.slice(-10)) history.push(entry);
      afterRemoteState();
      app.sig = "";
      // Reconnecting with a seat we already hold: straight back into the game.
      // In a room-lobby fight a player without a seat just watches.
      if (guest.seat || app.lobbyRoom) hideJoinOverlay();
      else showJoinOverlay();
    },
    onSync: (msg) => {
      app.fightLive = true;
      const log = combat.state.log;
      combat.state = { ...msg.state, log };
      followArena();
      for (const event of msg.events || []) {
        if (event.type === "log") { log.push(event.entry); if (log.length > 400) log.shift(); }
        combat.emit(event);
      }
      if (msg.events?.length) app.sig = "";
      afterRemoteState();
      // Seated by the GM (an encounter seats each player as their character).
      if (guest.seat && !$("joinOverlay").classList.contains("hidden")) hideJoinOverlay();
    },
    onSeat: (msg) => {
      if (msg.error) showJoinOverlay(msg.error);
      else if (msg.seat) hideJoinOverlay();
      app.sig = "";
      renderRoomPanel();
    },
    onError: (text) => {
      app.answeredKey = null;
      app.rolledKey = null;
      app.purchase = null;
      if (app.lobbyRoom && !app.fightLive) showNotice("Not this time", text, "#ff3fa4");
      else combat.log(text, { kind: "warn" });
    },
    onStatus: () => { renderRoomPanel(); if (!$("joinOverlay").classList.contains("hidden") && !app.lobbyRoom) showJoinOverlay(); },
    onKicked: () => { renderRoomPanel(); showJoinOverlay(); },
    // The fight is over: back to the party at home (a fresh start of this screen).
    onEncounterOver: () => { if (!app.leaving) { app.leaving = true; location.reload(); } },
  });
  const send = (action, args) => { guest.intent(action, args); app.sig = ""; return { ok: true }; };
  const answered = (action, args) => { app.answeredKey = pendingKey(combat.state.pending); return send(action, args); };
  combat.choose = (unitId, choice) => answered("choose", { unitId, choice });
  combat.hold = (unitId) => answered("hold", { unitId });
  combat.resumeHold = (unitId) => send("resumeHold", { unitId });
  combat.stopMove = (unitId) => send("stopMove", { unitId });
  combat.chooseExertion = (spend, opts = {}) => answered("chooseExertion", { spend, negateCore: Boolean(opts.negateCore) });
  combat.confirmDamageRoll = (spend = 0) => answered("confirmDamageRoll", { spend });
  combat.answerPoise = (choice = {}) => answered("answerPoise", choice);
  combat.answerSidestep = (hex = null) => answered("answerSidestep", { hex });
  combat.submitRoll = (results) => send("submitRoll", { results });
  combat.spendReverence = (unitId) => send("spendReverence", { unitId });
  combat.place = () => false;
  guest.connect();
  setView(PC_IDS[0]);
  renderRoomPanel();
}

// ---------- the player's home (room lobby, between fights) ----------
let lobbyClient = null;

// The party stands in the middle of the map; this player's own character is
// "their seat" (its sheet is in the side tabs, its slice on the ring).
function showPartyAtHome() {
  const me = lobbyClient.character;
  const party = Object.values(lobbyClient.characters).map((c) => ({ ...JSON.parse(JSON.stringify(c)), team: "pc" }));
  const home = new Combat({ board, fighters: party, rng: secureRandom });
  party.forEach((c, i) => home.place(c.id, { col: 3 + Math.floor(i / board.rows), row: i % board.rows }));
  combat.state = { ...home.state, log: combat.state.log };
  guest.seat = me.id;
  afterRemoteState();
  app.homeSig = JSON.stringify(party.map((c) => [c.id, c.xp, c.reverence, c.karma, c.items, c.orders, c.worn, c.skills, Object.values(c.attributes).map((a) => [a.visible, a.dice]), (c.pendingMilestones || []).map((m) => m.n), (c.abilities || []).length]));
  app.sig = "";
  if ($("cabinet").classList.contains("open")) renderSheet();
  hideJoinOverlay();
  checkInsight(me);
  checkExertion(me);
  checkReverence(me);
  checkAiming(me);
  checkActionUnlocks(me);
  checkMilestones(me);
  checkTutorials(me, { inFight: false });
}

// The action box at home: waiting for the GM, the party, unspent XP.
function homeHTML() {
  const me = lobbyClient.character;
  const others = Object.values(lobbyClient.characters).filter((c) => c.id !== me.id);
  const xp = me.xp || 0;
  return `<div class="turn-row"><span class="prompt"><span class="pulse-dot-inline"></span>waiting for the GM to start a fight</span></div>
    <div class="status-line">You are <b>${escapeHtml(me.name)}</b>. When the GM starts a fight, it begins right here.</div>
    ${me.pendingMilestones?.length ? `<div class="home-xp milestone"><span>🏆 <b>Milestone ${me.pendingMilestones[0].n}</b> reward waiting</span><button class="chip-btn go" type="button" data-milestone-open>Choose ›</button></div>` : ""}
    ${xp ? `<div class="home-xp"><span><b>${xp} XP</b> to spend</span><button class="chip-btn go" type="button" data-open-sheet="attributes">Spend XP ›</button></div>` : ""}
    ${others.length ? `<div class="hint">Party: ${others.map((c) => `<b>${escapeHtml(c.name)}</b>`).join(", ")}</div>` : ""}`;
}

// ---------- Insight cards and tutorials (players only) ----------
// Cards wait their turn: never on top of a roll window, the damage show, a
// dice roll or another card.
app.cardQueue = [];
function queueCard(show) { app.cardQueue.push(show); }
function runCardQueue() {
  if (!app.cardQueue.length || app.cardOpen || document.querySelector(".modal-layer") || isPromptOpen() || damageShow.active || app.rolling) return;
  app.cardOpen = true;
  app.cardQueue.shift()(() => { app.cardOpen = false; renderInbox(); });
}

// A character whose INT reaches 2, 3, 4, 6 or 8 gets an INSIGHT UNLOCKED card
// for each new layer (once per character, remembered on this device).
function checkInsight(c) {
  if (!c) return;
  const key = `vector.insight.${c.id}`;
  const seen = Number(localStorage.getItem(key) || 0);
  const tier = insightTier(c);
  for (const level of INSIGHT_LEVELS) if (level.tier > seen && level.tier <= tier) queueCard((done) => showInsightCard(c, level, done));
  if (tier > seen) localStorage.setItem(key, String(tier));
}

// EXERTION UNLOCKED: once per character, the first time it has Exertion
// (Willpower revealed, at creation or later).
function checkExertion(c) {
  if (!c || !(exertionMax(c) > 0)) return;
  const key = `vector.exertionUnlocked.${c.id}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  const shown = { ...c, exertion: { ...c.exertion, max: exertionMax(c) } };
  // Usually already shown straight after the Willpower card (at creation or
  // on an XP purchase); then it's in the inbox and isn't repeated.
  const alreadySeen = () => loadNotes().some((n) => n.key === "exertion-unlocked");
  if (alreadySeen()) return;
  queueCard((done) => (alreadySeen() ? done() : showExertionCard(shown, { showSource: insightTier(c) >= 1 }, done)));
}

// Short tutorials the first time something matters (kept in the inbox).
// The extra "why" sentences follow the character's Insight tier.
function teach(key, title, text) {
  if (loadNotes().some((n) => n.key === key) || app.taught?.has(key)) return;
  (app.taught ||= new Set()).add(key);
  queueCard((done) => showTutorial({ key, title, text }, done));
}
function checkTutorials(c, { inFight }) {
  if (!c) return;
  const tier = insightTier(c);
  if (inFight) teach("tut-fight", "Fights run in real time",
    "Your slice of the ring fills up. When it's full, choose an action before your Command Window runs out.\nEvery action has Preparation, Execution and Recovery. A punch lands at the end of Execution, and the clock waits for every roll.");
  if (coreMarksLost(c) > 0) teach("tut-core", "Lost Core marks hurt your rolls",
    `Each lost ✕ Core mark is −1 on your To-Hit and Dodge rolls (not damage).${tier >= 1 ? " Each level of Resilience cancels 1 point of it." : ""}\nPush through the pain: spending any Exertion on a roll also ignores what's left of it for that roll. Lost marks stay lost until you rest.`);
  if (c.exertion?.max && c.exertion.current < c.exertion.max) teach("tut-exertion", "Exertion",
    `Each point of Exertion adds a d12 to a To-Hit or Dodge roll, or ignores the Core penalty.${tier >= 1 ? " Your maximum comes from Willpower." : ""}\nSpent Exertion stays spent from fight to fight until you rest.`);
  if (!inFight && (c.xp || 0) > 0) teach("tut-xp", "Spending XP",
    `Open the Stats tab of your character sheet. Tap a die to grow it, or + to add a d4. Each purchase is +1 Rating.${tier >= 1 ? "\nSkills get pricier as their level rises, and cheaper when the Attribute that governs them is higher." : ""}`);
  // (Reverence is explained by its REVERENCE UNLOCKED card instead.)
}

// MILESTONE COMPLETE!: each reward waiting on this character gets its card
// (one at a time). Closing it without choosing leaves it waiting; the home
// panel has a button to reopen it.
app.milestoneShown = new Set();
function checkMilestones(c) {
  for (const entry of c?.pendingMilestones || []) {
    if (app.milestoneShown.has(entry.n)) continue;
    app.milestoneShown.add(entry.n);
    queueCard((done) => {
      // Already chosen (e.g. on another device) by the time it's this card's turn?
      if (!lobbyClient.character?.pendingMilestones?.some((m) => m.n === entry.n)) { done(); return; }
      showMilestoneCard(lobbyClient.character, entry, {
        onPick: (pick, marks) => { lobbyClient.chooseMilestone(entry.n, pick, marks); done(); },
        onLater: () => { app.milestoneLater = true; done(); app.sig = ""; },
      });
    });
  }
}

// REVERENCE UNLOCKED: once per character, after the GM's first award.
function checkReverence(c) {
  if (!c?.reverenceUnlocked) return;
  const key = `vector.reverenceUnlocked.${c.id}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  const shown = { ...c };
  queueCard((done) => showReverenceCard(shown, done));
}

// AIMING UNLOCKED: once per character, when Perception reaches 4.
function checkAiming(c) {
  if (!c || !canAim(c)) return;
  const key = `vector.aimingUnlocked.${c.id}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  queueCard((done) => showAimingCard({ ...c }, done));
}

// New combat options (Jason, 2026-11-29): TACKLE UNLOCKED at Brawn 2,
// PRONE UNLOCKED at DEX 3. Once per character each, like Aiming.
const UNLOCK_ART = {
  tackle: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="14" r="5"/><path d="M20 20l12 8 14 2M32 28l-6 12-10 4M40 30l4 12"/><path d="M8 54h48" stroke-width="2"/><path d="M42 40c4 2 8 6 10 12" stroke-dasharray="3 4"/><circle cx="50" cy="44" r="4" fill="currentColor" fill-opacity=".3"/></svg>`,
  prone: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="40" r="5"/><path d="M17 42h22l8 4M26 42l4 -6h10M34 36h20" /><path d="M54 36l4-2" stroke-width="2"/><path d="M6 50h52" stroke-width="2"/><path d="M44 18c4-4 10-4 14 0M48 22c2-2 4-2 6 0" stroke-width="2"/></svg>`,
};
function checkActionUnlocks(c) {
  if (!c) return;
  const cards = [
    {
      ok: skillLevel(c, TACKLE_RULES.needsSkill) >= TACKLE_RULES.needsLevel, key: "tackle-unlocked",
      info: {
        key: "tackle-unlocked", title: "TACKLE UNLOCKED!", name: "Tackle", req: `Brawn ${TACKLE_RULES.needsLevel}`, attr: "STR", art: UNLOCK_ART.tackle,
        tagline: "Hit the deck. Take them with you.",
        text: `When you share a hex with someone, you can Tackle them: STR + Brawn against their DEX + Composure. Win and you both go prone and both your actions are interrupted. Double them and only they go down. If they double you, you go down. They can spend ${TACKLE_RULES.poiseCost} Poise to cancel it.`,
        affects: [["Timing", "2.5s Prep · 2.5s Exec · 3s Rec (shortened like Punch)"], ["Prone", `−${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee · Stand Up (${TACKLE_RULES.standSeconds}s) to move`], ["Damage", "None"]],
        button: "Bring it!",
      },
    },
    {
      ok: attributeRating(c, "DEX") >= PRONE_RULES.unlockDEX, key: "prone-unlocked",
      info: {
        key: "prone-unlocked", title: "PRONE UNLOCKED!", name: "Prone", req: `DEX ${PRONE_RULES.unlockDEX}`, attr: "DEX", art: UNLOCK_ART.prone,
        tagline: "Get low. Stay steady.",
        text: `Lie down on purpose in ${PRONE_RULES.dropSeconds} second. Shots from ${PRONE_RULES.gunMinDistance} or more hexes away get ${PRONE_RULES.gunToHit} To-Hit against you, and some guns (like sniper rifles) get a bonus when fired from the ground. Melee attacks get an easier time (−${-TACKLE_RULES.proneMeleeDefense} to your Defense), and you Stand Up (${TACKLE_RULES.standSeconds}s) before moving.`,
        affects: [["Get down", `${PRONE_RULES.dropSeconds}s (counts as Recovery)`], ["Guns from afar", `${PRONE_RULES.gunToHit} To-Hit on you at ${PRONE_RULES.gunMinDistance}+ hexes`], ["Sniper rifles", "a bonus from the ground (on the gun's stats)"]],
        button: "Hit the dirt!",
      },
    },
  ];
  for (const card of cards) {
    if (!card.ok) continue;
    const key = `vector.${card.key}.${c.id}`;
    if (localStorage.getItem(key)) continue;
    localStorage.setItem(key, "1");
    queueCard((done) => showActionUnlockCard({ ...c }, card.info, done));
  }
}

// The inbox (top-left): Tutorial Notifications, newest first. They never delete.
function renderInbox() {
  const notes = loadNotes();
  $("inboxDot")?.classList.toggle("hidden", !notes.some((n) => n.unread));
  const body = $("inboxBody");
  if (!body) return;
  body.innerHTML = notes.length
    ? notes.slice().reverse().map((n) => `<details class="inbox-note ${n.unread ? "unread" : ""}"><summary>${escapeHtml(n.title)}</summary>${n.tagline ? `<p class="tagline">${escapeHtml(n.tagline)}</p>` : ""}${String(n.text).split("\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</details>`).join("")
    : `<small>Nothing yet. Rule explanations will collect here as you unlock them.</small>`;
}

// After the GM confirms an XP purchase, celebrate it once the new sheet arrives.
function celebratePurchase() {
  const p = app.purchase;
  const me = lobbyClient?.character;
  if (!p?.result || !me) return;
  if (p.attr) {
    if (attributeRating(me, p.attr) <= p.from) return; // the new sheet isn't here yet
    app.purchase = null;
    showAttributeCard(me, { key: p.attr, unlocked: false, from: p.from, via: `${p.result.cost} XP` }, `${p.result.cost} XP`);
  } else {
    if ((me.skills[p.skill] || 0) <= p.from) return;
    app.purchase = null;
    if (p.result.revealed) showAttributeCard(me, { key: p.result.revealed, unlocked: true, via: p.skill }, p.skill);
    else showNotice(`${p.skill} ${p.from} → ${p.from + 1}`, `Spent ${p.result.cost} XP. ${me.xp || 0} XP left.`, "#4ade80", me.name);
  }
}

// Keep the guest's own colours and seat-dependent UI in step with the GM.
function afterRemoteState() {
  for (const u of combat.state.units) IDENTITY[u.id] = { color: u.character.color, colorDark: u.character.colorDark };
  // In a room-lobby fight, teach this player things as they first come up.
  if (app.fightLive && app.lobbyRoom && guest.seat) checkTutorials(combat.unit(guest.seat)?.character, { inFight: true });
  const key = `${guest.seat}|${guest.gmOnline}|${guest.status}`;
  if (key !== app.guestKey) {
    app.guestKey = key;
    // A phone shows the view of the fighter it plays (John or Jane).
    if (guest.seat && app.view !== guest.seat) setView(guest.seat);
    app.sig = "";
    renderRoomPanel();
  }
}

if (roomCode) {
  document.body.classList.add("guest");
  setView(PC_IDS[0]);
  // A tab that already joined (reload) rejoins by itself; a new tab asks for a name.
  const tabName = tabPlayerName();
  // The seat picker only appears for a fight that isn't a room-lobby fight
  // (see onFull); a room-lobby player is seated by the GM or watches.
  if (tabName) startGuest(tabName); else showJoinOverlay();
} else {
  // An encounter uses the lobby's room, with each player already seated as
  // their own character. Explore Features resumes its own room, if any.
  if (ENCOUNTER) host.useRoom({ code: ENCOUNTER.code, token: ENCOUNTER.token, seats: ENCOUNTER.seats });
  else host.resumeIfHosting();
  // Keep phones updated even while the GM's tab is in the background
  // (browsers stop animation frames there, but phone answers still arrive).
  setInterval(() => { if (document.hidden) host.tick(performance.now()); }, 100);
}
renderRoomPanel();
renderInbox();

// Settings › Return to main menu (Explore Features), or back to the room
// lobby (an encounter: GM ends it for everyone; a phone just heads back).
if (ENCOUNTER) {
  $("exitLabel").innerHTML = "Return to lobby<small>End this encounter. Everyone goes back to the room lobby.</small>";
  $("exitLink").textContent = "↩ Lobby";
  $("exitLink").addEventListener("click", (e) => { e.preventDefault(); returnToLobby(); });
} else if (roomCode) {
  $("exitLabel").innerHTML = "Return to lobby<small>Leave this fight and go back to the room.</small>";
  $("exitLink").textContent = "↩ Lobby";
  $("exitLink").href = `./?join=${roomCode}`;
}

typeLogo();
startAttributeTinting(); // colour every Attribute mention (STR, DEX, ...) in its card colour
combat.log(roomCode
  ? "Connected. Waiting for the GM."
  : ENCOUNTER
    ? `Encounter: ${combat.state.units.length} fighters. GM: drag fighters to any hex, then Begin Combat.`
    : "VECTOR naked combat playtest. GM: drag fighters to any hex, then Begin Combat.", { kind: "system" });
requestAnimationFrame(frame);

// Exposed for debugging in the browser console.
window.vector = { combat, app, map, roller, CONFIG, ATTRIBUTES, host, get guest() { return guest; } };
