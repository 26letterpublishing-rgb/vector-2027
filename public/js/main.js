// Vector - naked combat playtest. Wires the engine to the screen.
// One tester runs both sides: GM view controls Jimmy Doe (NPC), the
// John Doe view controls John (PC). Both views share one combat.
import { mountTurnPhone } from "./ui/turnphone.js";
import { fitName } from "./ui/fitname.js";
import { firstArrival, cleanHeldId } from "./net/held.js";
import { PhysicalDiceRoller } from "./dice-roller.js";
import "./ui/magnifier.js";
import { CARRY_RULES, LOOT_RULES, SLEEP_RULES, CONFIG, ACTIONS, ATTRIBUTES, ATTRIBUTE_NAMES, ALL_SKILLS, WEAPONS, GRENADES, GUN_RULES, ARMOR_RULES, ROCKET_RULES, TACKLE_RULES, PRONE_RULES, MECH_WEAPONS } from "./engine/config.js";
import { SKILL_TEXT, skillFamily } from "./engine/creation.js";
import { insightTier, MAX_TIER, INSIGHT_LEVELS } from "./engine/insight.js";
import { NETWORK_STATS, newNetwork, randomProfile, rng, hashSeed, creditTick, playerNetworkView } from "./engine/network.js";
import { moonTick } from "./engine/moon.js";
import { loadClock, saveClock, beatClock, clockMs, clockView, followFight, formatPlayTime, formatCountdown, formatGameDate, gameDate, isBirthday } from "./engine/playclock.js";
import { COUPON_DISCOUNT } from "./engine/itemuse.js"; // the Coupon Exploit
import { aftermarketRolls } from "./engine/aftermarket.js"; // Black Courier: Aftermarket
import { BIRTHDAY_DISCOUNT, placeOrder, deliverDue, primeBill, primeAction, catalogItem, wearItem, wornItems, wornArmor, holsteredGuns, HOLSTER_SLOTS, CARRY_SLOTS, slotFits, HOLSTER_NAMES, ammoCount, diceLabel } from "./engine/shop.js";
import { ARMOR_SLOTS, SLOT_NAMES, armorTrack, hitArmor } from "./engine/armor.js";
import { readStock, shopView } from "./engine/weaponlottery.js";
import { extraLeft } from "./engine/extrastability.js";
import { keepAwake } from "./ui/stayawake.js";
import { openCartMart, cartMartOrderPlaced, cartMartPrimeDone, cartMartError, cartMartRefresh, showDroneDelivery, cartMartLogoSVG, cartMartWordmark, cartMartArt, armorChipsHTML } from "./ui/cartmart.js";
import { blackMarketError, blackMarketRefresh, showCounterfeit, bmArtURL } from "./ui/blackmarket.js";
// Black Market weapons: the roster keeps what a fight changed on a weapon.
import { syncWeaponItem, visibleMines } from "./engine/bmweapons.js";
import { networkProfileHTML, startProfileFx } from "./ui/networkprofile.js";
import { Combat, COMMAND_HOLD_SECONDS, diceText, fmt, rocketFlightSeconds } from "./engine/combat.js";
import {
  makeDuelFighter, decisionSpeed, commandWindowSeconds, moveSpeed, hpThreshold, actionTiming, attributeRating, coreMarksLost,
  attributeDice, corePenalty, exertionMax, capDamage, canAim, gunTiming, drawSecondsOf, reloadSecondsOf, phaseShareOff, skillLevel, aimSecondsFor,
  fightSide,
} from "./engine/rules.js";
import { hasAbility, abilityInfo, fusePartners, tableDice, poiseMax, STAGGER_SECONDS, drawWithLocks, SPRINT, rerollCost, usesPracticeRoll, ownsAbility, QUICK_CHANGE_SECONDS, lottery, clampStrike, savedStrikes, isPlainStrike, strikeEffects, STRIKE_RULES } from "./engine/abilities.js";
import { openVendingMachine } from "./ui/vending.js";
import { showMagic8 } from "./ui/magic8.js";
// Move and Sprint pick a hex the same way.
const isMoveId = (id) => id === "move" || id === "sprint" || id === "rocket-feet";
// Mech actions that pick a hex on the map first (Triple Rockets, a Laser Sword dash).
const isHexPickId = (id) => id === "breach" || id === "hit-object" || id === "throw-object" || id === "rocket" || id === "mech-rockets" || id === "laser-dash" || id === "throw" || id === "throw-back" || isDroneHexPick(id); // + Drone Shepherd
import { newEndless, endlessHTML, takeReward, fastForward } from "./ui/endless.js";
import { createBoard, hexCenter, sameHex, hexDistance, clampArena, ARENA_PRESETS, ARENA_LIMITS, arenaPreset } from "./engine/hexgrid.js";
import { HexMap } from "./ui/map.js";
import { MapObjectsView } from "./ui/mapobjectsview.js";
import { exportEncounter, encounterFileName, mergeStartHexes } from "./engine/encounterfile.js";
import { downloadJSON } from "./ui/printsheet.js";
import { OBJECT_TYPES, OBJECT_TO_HIT, PICKER, breakable as objectBreakable, objectHexes } from "./engine/mapobjects.js";
import { ringSVG, rotationFor, staysOnPuck, markIconSVG, isUrgent } from "./ui/rings.js";
import { ratingForDice, TOP_RATING } from "./engine/dice.js";
import { stopwatchSVG, miniDialStyle, PHASE_COLORS } from "./ui/stopwatch.js";
import { HistoryCard, Telemetry, clockText, escapeHtml } from "./ui/history.js";
import { openPrintSheet, downloadCharacter, pickCharacterFile } from "./ui/printsheet.js";
import { openPrompt, openPhysicalDice, openManualTotal, closePrompt, isPromptOpen, promptKey } from "./ui/rollprompt.js";
import { sound } from "./ui/sound.js";
import * as UN from "./engine/unseen.js"; // Unseen Movement (Ghostwalker)
import * as FOG from "./engine/fog.js"; // Fog of war (large maps)
import { signalDots } from "./engine/ping.js"; // Signal Hunter: Ping
import { updateWatches } from "./fight/actionwatches.js";
import { PRACTICE_RULES, makeTrainingDummy } from "./engine/practice.js";
import { scarecrowAttack, scarecrowShowing } from "./ui/scarecrowattack.js";
import { audioPrefs, setAudioPref, gmAudio, setGmAudio } from "./ui/audioprefs.js";
import { music } from "./ui/music.js";
import { fightMusicEvent, endOfFight, releaseEnd, shareGmAudio, syncMusic } from "./fight/fightmusic.js";
import { ATTRIBUTE_COLORS, startAttributeTinting, COLORBLIND_MODES, colorblindMode, setColorblind } from "./ui/attrcolors.js";
import { HostRoom, GuestRoom, lanInfo, joinOrigins, sameWifiNote } from "./net/room.js";
import { claimPlayerId, tabPlayerName, lastPlayerName, savePlayerName } from "./net/identity.js";
import { SPRITES } from "./ui/sprites.js";
import { DamageShow } from "./ui/damageshow.js";
import { playShowAudio } from "./ui/showaudio.js";
import { diceColorsOn, setDiceColors, colorsForRoll, tintTable } from "./ui/dicecolors.js";
import { autoRollOn, setAutoRoll, rollWindowHasChoice, somethingNewButtonOn, setSomethingNewButton } from "./ui/autoroll.js";
import { showRollConfirm, REROLL_COST } from "./ui/rollconfirm.js";
import { keptThrow, keepThrow, forgetRoll, clearKept } from "./ui/keptroll.js"; // a reload keeps the first roll
import { playRollReveal, revealOn } from "./ui/rollreveal.js";
import { startingHexes, loadNpcs, saveNpcs, buildNpc, buildEncounter, OP_JOHNSON } from "./engine/npcs.js";
import { applyNpcGear } from "./engine/npcgear.js";
import { newQuickCard, mountQuickCard } from "./ui/quicknpc.js";
import { openModal } from "./ui/playerui.js";
import { showEndCredits } from "./ui/endcredits.js";
import { playLoreQueue, closeLoreVideo, setLoreUnread, seenHere, markSeen } from "./ui/lorevideos.js";
import { loreQueue } from "./engine/lorevideos.js";
import { answerAsGm } from "./net/gmpresence.js";
import { LobbyGuest } from "./net/lobby.js";
import { saveNote, takeHeldMessages, clearAutoFiles } from "./ui/playerui.js";
import { fightAbilityOptions, useFightAbility } from "./engine/fightabilities.js";
import { courierLandAll } from "./engine/couriertricks.js"; // Black Courier: Hot Delivery / Care Package
import { courierEvent } from "./fight/courier.js";
import { shapeshiftEvent } from "./fight/shapeshift.js";
import * as DT from "./engine/dicetricks.js"; // Dice tricks: Weighted Dice, Probability Bend, Lucky Glitch, Second Guess, Inverted Outcome
import { cleanTrick, trickIntent, ownTricks, ownTrick } from "./fight/dicetricks.js";
import { checkNow, checkRolling, createPlayerPopups, setNoteOwner, showAttributeCard, showNotice, confirmBox, showInsightCard, showExertionCard, showReverenceCard, showAimingCard, showActionUnlockCard, showMilestoneCard, showTutorial, loadNotes, markNotesRead, saveMessage, markMessagesRead } from "./ui/playerui.js";
import { attributeOptions, skillOption } from "./engine/advancement.js";
// Parts of the fight screen in their own files (public/js/fight/).
import { openWrestlePrompt, openAttackPrompt, openFirePrompt, openLaserPrompt, openMinigunPrompt, openRocketPrompt, openSlashPrompt, openTacklePrompt, openThrowPrompt, setCustomStrikes } from "./fight/actionwindows.js";
import { rollKey, syncPrompts } from "./fight/rollwindows.js";
import { renderSheet, sheetUnit } from "./fight/sheet.js";
import { EXPLORE_KARMA, droneArrived, fightEquip, refreshEquipment, itemUsed, killAgentAlarm } from "./fight/equipment.js";
import { syncAnimTab } from "./fight/animtab.js";
import { openUseItemPrompt, fightUseCard, fightUseToRoster } from "./fight/useitem.js";
import { glowWhy, whyLook } from "./ui/whynot.js"; // tapping a grayed-out action (2026-12-28)
import { copyVitals, fightHp, partyEvent, rosterFor, sameCharacter, syncRecord, syncVitals } from "./fight/partysync.js"; // the party roster during a fight
import { packFight, readFight, restoreFight } from "./engine/fightsave.js"; // a refresh of the GM's page keeps the fight
import { DEMO_HEXES, DEMO_HEX_R } from "./fight/vitals.js";
import { maybeStartTutorial } from "./fight/tutorial.js";
import { startHallucinations, patheticNow, ghostSent } from "./ui/hallucinations.js"; // Ghost Eyes (2026-12-06)
import { showReverenceGlitch } from "./ui/reverenceglitch.js"; // #68 (2026-12-16)
import { skullFlyBy, delayFor, pitchFor } from "./ui/skullflyby.js"; // #69 (2026-12-16)
import { hold, slotTaken } from "./ui/ghostslot.js"; // one hallucination at a time
import { syncRevGlitch, returnRevGlitch, carryAuto } from "./engine/revglitch.js";
import { playPathetic } from "./ui/pathetic.js"; // Ghost Eyes #25 on the damage dice (2026-12-15)
import { setUpDrones, droneActionTap, droneHexTap, droneHint, droneHighlights, droneAimText, isDroneHexPick, DRONE_ACTION_NAMES } from "./fight/drones.js"; // Drone Shepherd (fight/drones.js)
import { isDroneAction, cleanDroneChoice } from "./engine/drones.js"; // Drone Shepherd (fight/drones.js)
import { topDamageKey, withHit } from "./engine/topdamage.js";
import { hasStatsView } from "./engine/statsview.js";
import { drawStats, clearStats, chartLies } from "./ui/statsview.js";
import { syncDeathSaves, deathEvent, scenePlaying } from "./fight/deathsave.js"; // Death saves (engine/deathsave.js)
import { reportPhoneScreen } from "./ui/phonescreen.js";
import { syncGraveyard } from "./fight/graveyard.js"; // A dead character's screen
import { checkAttributeAwards, checkThresholdTutorial, fightReveal, queueStartingCards, checkRevealedAttributes, celebratePurchase, checkActionUnlocks, checkAiming, checkExertion, checkInsight, checkMilestones, checkReverence, checkTutorials, queueCard, readSeen, animationBusy, renderInbox, runCardQueue, teach } from "./fight/cards.js";
keepAwake(); // the screen stays on, everywhere in Vector


// Identity colours (colour / dark tint) from the Visual Design handoff.
const IDENTITY = {
  john: { color: "#14b8a6", colorDark: "#0a3a35" },
  jane: { color: "#a855f7", colorDark: "#2f1845" },
  op: { color: "#fb923c", colorDark: "#4a2a12" },
};

export const $ = (id) => document.getElementById(id);
const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

// Encounter mode: the GM started this fight from the room lobby (Encounter
// tab) with the party's characters and NPCs from the library. Otherwise this
// is Explore Features (John, Jane and Jimmy Doe).
export const ENCOUNTER = (() => {
  if (!new URLSearchParams(location.search).has("encounter")) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem("vector.encounter") || "null");
    if (saved) return saved;
  } catch { /* storage may be blocked */ }
  // The fight isn't in this tab any more: back to the GM's menu, never Explore Features in its place (Jason, 2026-12-12).
  location.replace("./");
  return null;
})();

// Practice (engine/practice.js, Jason 2026-12-15): duel.html?practice. A player's own character (handed over in
// sessionStorage "vector.practice") against the Training Dummy, on this device only. Without one, John Doe practises.
export const PRACTICE = !ENCOUNTER && new URLSearchParams(location.search).has("practice");
const PRACTICE_CHAR = (() => {
  if (!PRACTICE) return null;
  try { return JSON.parse(sessionStorage.getItem("vector.practice") || "null"); } catch { return null; }
})();

// The arena: the size the GM picked for this encounter (Small 8 x 4 otherwise).
// The GM can still change it before Begin Combat; phones follow the GM's size.
export const board = createBoard(clampArena(ENCOUNTER?.arena || {}));

// Explore Features fighters: two PCs (John and Jane Doe) and Jimmy Doe, the one to hit (OP Johnson until 2026-12-20).
const setup = ENCOUNTER
  ? Object.fromEntries(ENCOUNTER.fighters.map((f) => [f.id, { name: f.name, team: f.team, sprite: f.sprite, ally: Boolean(f.ally) }]))
  : PRACTICE
    ? { [PRACTICE_CHAR?.id || "john"]: { name: PRACTICE_CHAR?.name || "John Doe", team: "pc", rating: 1, sprite: PRACTICE_CHAR?.sprite || "Commuter" }, [PRACTICE_RULES.dummyId]: { name: "Training Dummy", team: "npc", sprite: PRACTICE_RULES.dummySprite } }
    : {
    john: { name: "John Doe", team: "pc", rating: 1, sprite: "Commuter", reverence: 0 },
    jane: { name: "Jane Doe", team: "pc", rating: 1, sprite: "Night-Shift-Nurse", reverence: 0 },
    op: { name: "Jimmy Doe", team: "npc", rating: 1, sprite: "Combat-Specialist" },
  };
if (ENCOUNTER) for (const f of ENCOUNTER.fighters) IDENTITY[f.id] = { color: f.color, colorDark: f.colorDark };
const FIGHTER_IDS = Object.keys(setup);
const PC_IDS = FIGHTER_IDS.filter((id) => setup[id].team === "pc");

function buildFighter(id) {
  if (ENCOUNTER) return JSON.parse(JSON.stringify(ENCOUNTER.fighters.find((f) => f.id === id)));
  if (PRACTICE && id === PRACTICE_RULES.dummyId) return makeTrainingDummy();
  if (PRACTICE_CHAR && id === PRACTICE_CHAR.id) return { ...JSON.parse(JSON.stringify(PRACTICE_CHAR)), team: "pc" };
  const s = setup[id];
  const c = Object.assign(makeDuelFighter({ id, name: s.name, team: s.team, rating: s.rating, sprite: s.sprite }), IDENTITY[id]);
  // Explore Features can hand PCs some Reverence to try rerolls.
  if (s.reverence > 0) Object.assign(c, { reverence: s.reverence, reverenceUnlocked: true });
  giveExploreGun(c, EXPLORE_GUNS[id]);
  if (PLAYTEST === "grenades" && s.team === "pc") giveExploreGrenades(c);
  return c;
}

// Grenade playtest (Jason, 2026-12-08: "I still haven't seen how the grenades function in the app"):
// duel.html?playtest=grenades gives each PC two of every grenade, already delivered. Explore Features only.
const PLAYTEST = new URLSearchParams(location.search).get("playtest") || "";
function giveExploreGrenades(c) {
  const ids = Object.keys(GRENADES).filter((id) => catalogItem(id));
  const karma = c.karma;
  c.karma = 1e6;
  placeOrder(c, ids.map((id) => ({ id, qty: 2, color: catalogItem(id).colors?.[0] })), 0, undefined, { fixedDeliveryMs: 0 });
  deliverDue(c, 0);
  delete c.itemsBought;
  c.karma = karma;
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
// The name of another fighter who already has this exact color (Jason, 2026-12-04)
export function atbColorTaken(id, color) {
  const want = String(color || "").toLowerCase();
  const u = combat.state.units.find((x) => x.id !== id && String(x.character?.color || "").toLowerCase() === want);
  return u ? u.character.name : null;
}
export function setAtbColor(id, color) {
  if (atbColorTaken(id, color)) return false;
  if (guest && id === guest.seat) guest.intent("atbColor", { color });
  IDENTITY[id] = { color, colorDark: darkTint(color) };
  Object.assign(combat.unit(id).character, IDENTITY[id]);
  app.sig = "";
  return true;
}

// Explore Features is a free-for-all (Jason, 2026-11-28); an encounter uses
// the rules the GM picked (Party vs NPCs, or Free-for-all).
// Encounters carry HP and Exertion over from earlier fights (Jason: only
// resting refills them, coming later); the Explore duel starts fresh.
export const combat = new Combat({ board, fighters: FIGHTER_IDS.map(buildFighter), rng: secureRandom, freeForAll: ENCOUNTER ? ENCOUNTER.mode === "ffa" : true, carryOver: Boolean(ENCOUNTER || PRACTICE) }); // practice: current HP and Exertion (Jason, 2026-12-15)
if (PRACTICE) combat.state.practice = true;
// The GM's page was refreshed in this fight: pick it up where it was (engine/fightsave.js).
const FIGHT_SAVE = "vector.fightSave";
const savedFight = (() => {
  if (!ENCOUNTER) return null;
  try { const s = readFight(sessionStorage.getItem(FIGHT_SAVE)); return s && s.code === ENCOUNTER.code && s.fight === (ENCOUNTER.fight || null) ? s : null; } catch { return null; }
})();
if (savedFight) {
  restoreFight(combat, savedFight);
  for (const u of combat.state.units) if (u.character.color) IDENTITY[u.id] = { color: u.character.color, colorDark: u.character.colorDark };
  // Away for more than a minute: the GM starts the clock again when everyone's back.
  if (combat.state.status === "running" && Date.now() - (savedFight.at || 0) > 60000) combat.state.paused = true;
}
function saveFight() {
  if (!ENCOUNTER || app.fightDone) return;
  try { sessionStorage.setItem(FIGHT_SAVE, packFight(combat, { code: ENCOUNTER.code, fight: ENCOUNTER.fight || null, startHexes: app.startHexes || {} })); } catch { /* storage full or blocked */ }
}
if (ENCOUNTER) {
  addEventListener("pagehide", saveFight);
  setInterval(saveFight, 4000); // in case the browser itself goes down
}
// Once-per-fight Class Abilities (a phone's copy sends them to the GM instead).
combat.useFightAbility = (unitId, id, opts = {}) => useFightAbility(combat, unitId, id, opts);
// Unseen Movement: everyone but the Ghostwalker sees them "teleport" from their old spot (fade, glitch, sound).
combat.on((event) => { if (event.type === "unseen-reveal" && event.moved && event.unitId !== ownSeenId()) map.unseenReveal(event.unitId, event.from); });
// The campaign's highest damage (engine/topdamage.js): the GM's fight screen keeps the record for the end credits.
combat.on((event) => {
  if (!ENCOUNTER || guest || (event.type !== "damage" && event.type !== "drone-damage") || !(event.amount > 0)) return;
  // Jason (2026-12-17): "I don't like the idea of NPCs holding the highest damage record. Make it PC exclusive."
  const attacker = combat.unit(event.attackerId)?.character;
  if (attacker?.team !== "pc") return;
  const by = attacker.name;
  try {
    const key = topDamageKey(ENCOUNTER.code), now = JSON.parse(localStorage.getItem(key) || "null");
    const next = withHit(now, event.amount, by);
    if (next && next.amount !== now?.amount) {
      localStorage.setItem(key, JSON.stringify(next));
      if (now) event.record = true; // every screen's damage show stamps NEW RECORD! (it travels with the event to the phones)
      if (now) combat.emit({ type: "top-damage", unitId: event.attackerId, amount: next.amount }); // the stream overlay shows a new record
    }
  } catch { /* storage blocked */ }
});
combat.on((event) => partyEvent(event)); // HP, Reverence, grenades and looted weapons go into the party roster (fight/partysync.js)
combat.on((event) => deathEvent(event)); // Death saves: Game Over on the dying player's screen only (fight/deathsave.js)
combat.on((event) => courierEvent(event)); // Hot Delivery / Care Package drops (fight/courier.js)
combat.on((event) => shapeshiftEvent(event)); // Draco Prime's Shapeshift into the party roster (fight/shapeshift.js)
// Dice tricks (engine/dicetricks.js; a phone's copy sends them to the GM instead).
combat.useOwnLuckyGlitch = (unitId) => DT.useOwnLuckyGlitch(combat, unitId);
combat.rerollAgainst = (unitId, id) => DT.rerollAgainst(combat, unitId, id);
combat.answerInvert = (unitId, accept) => DT.answerInvert(combat, unitId, accept);
// Testing aid: on this computer only, duel.html?debug exposes the fight to the browser console.
if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("debug")) window.vectorDebug = { combat };

export const app = {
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
// A stream overlay (stream-overlay.html) opens ?watch=CODE: the same mirror of the GM's game, but watch-only.
const WATCH_CODE = (new URLSearchParams(location.search).get("watch") || "").toUpperCase().replace(/[^A-Z]/g, "");
const roomCode = WATCH_CODE || (new URLSearchParams(location.search).get("room") || "").toUpperCase().replace(/[^A-Z]/g, "");
export let guest = null;
export const host = roomCode ? null : new HostRoom({
  combat, onIntent: handleIntent, onChange: () => { app.sig = ""; renderRoomPanel(); if (gmMenuReady) toGmMenu({ type: "players", players: host.players }); },
  onOther: (playerId, message) => {
    if (!ENCOUNTER) return;
    // A held change from a phone (net/held.js): Cart Mart and equipment are handled here, once, then confirmed.
    if (message.heldId && ["buy", "equip"].includes(message.type)) {
      const id = cleanHeldId(message.heldId);
      const { heldId, ...rest } = message;
      if (firstArrival(ENCOUNTER.code, id)) host.onOther(playerId, rest);
      const c = readRoster()[playerId];
      host.toPlayers({ type: "held-ack", id, character: c ? playerViewOf(c) : null }, playerId);
      return;
    }
    if (message.type === "buy") fightBuy(playerId, message.cart);
    if (message.type === "prime") fightPrime(playerId, message);
    // Armor and holsters can change mid-fight (Jason, 2026-11-28).
    if (message.type === "equip") fightEquip(playerId, message);
    // Everything else (checks rolled, Milestone choices, messages to the GM,
    // self-checks, rest requests, XP and Reverence) goes to the GM Menu's
    // lobby, which runs alongside the fight.
    else if (!["buy", "prime"].includes(message.type)) { payCheckExertion(playerId, message); toGmMenu({ type: "from-player", from: playerId, message }); }
  },
  // The room was reopened with a new GM key (server restart / Render waking
  // up): the lobby and a reload of this fight need the new key too.
  onReopen: (code, token) => {
    if (!ENCOUNTER) return;
    ENCOUNTER.token = token;
    toGmMenu({ type: "token", code, token });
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

// The fight tab is the room's GM: other tabs ask before reopening it (net/gmpresence.js).
if (ENCOUNTER && !roomCode) answerAsGm(() => ENCOUNTER.code);

// ---- The GM Menu over the fight (Jason, 2026-11-30). The GM menu page is
// loaded in a frame on top of the fight, from the start, so players'
// lobby messages are handled even while it's hidden. The fight keeps running.
var gmMenuFrame = null; // var: the room callbacks above may ask before this line runs
var gmMenuReady = false;
var gmMenuQueue = [];
// Exertion spent on a check while the fight page is open (before or after the fight): this page's fighter pays too, or its
// next save would give the points back. Once per check (a phone may send its result again).
var paidChecks = new Set();
function payCheckExertion(playerId, message) {
  if (message.type !== "check-result" || !message.exertion || paidChecks.has(message.id)) return;
  paidChecks.add(message.id);
  const unitId = Object.entries(ENCOUNTER.seats || {}).find(([, pid]) => pid === playerId)?.[0];
  const e = combat.unit(unitId)?.character?.exertion;
  if (e) e.current = Math.max(0, e.current - Math.max(0, Math.floor(Number(message.exertion) || 0)));
}
// A phone came back during a fight: the GM Menu's lobby sends it any check it missed.
if (host && ENCOUNTER) host.onHello = (from) => toGmMenu({ type: "hello", from });
function toGmMenu(msg) {
  if (gmMenuReady && gmMenuFrame?.contentWindow) gmMenuFrame.contentWindow.postMessage(msg, location.origin);
  else gmMenuQueue.push(msg);
}
function setUpGmMenu() {
  if (!ENCOUNTER || roomCode || gmMenuFrame) return;
  window.vectorFightHp = fightHp; // the GM Menu's Heal, Restore and Kill reach the fighter
  const layer = document.createElement("div");
  layer.className = "gm-menu-layer hidden";
  layer.innerHTML = `<iframe title="GM Menu" src="./?embedded=1"></iframe>`;
  document.body.append(layer);
  gmMenuFrame = layer.querySelector("iframe");
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== gmMenuFrame.contentWindow) return;
    if (e.data?.type === "gm-menu-ready") {
      gmMenuReady = true;
      toGmMenu({ type: "players", players: host.players });
      while (gmMenuQueue.length) toGmMenu(gmMenuQueue.shift());
    } else if (e.data?.type === "close-gm-menu") closeGmMenu();
  });
  // Gifts from the GM Menu (XP, Karma, Reverence...) reach the seated fighters.
  addEventListener("storage", (e) => {
    if (e.key !== rosterKeyOf()) return;
    const roster = readRoster();
    for (const [unitId, playerId] of Object.entries(ENCOUNTER.seats || {})) {
      const c = combat.unit(unitId)?.character;
      const rc = roster[playerId];
      if (!c || !rc || !sameCharacter(rc, c)) continue;
      // (Reverence given during the fight stays theirs after Reset Combat.)
      const vitals = combat.unit(unitId).startVitals;
      if (vitals && rc.reverence !== undefined) { vitals.reverence = Math.max(0, (vitals.reverence || 0) + (rc.reverence || 0) - (c.reverence || 0)); if (rc.reverenceUnlocked && !c.reverenceUnlocked) vitals.reverenceUnlocked = true; }
      // (Automatic Reverence earned outside the fight meanwhile, on a phone: it still counts after a reset too.)
      if (vitals?.uses && rc.revAuto) { const kept = carryAuto(vitals.uses.revAuto, c, rc); if (kept) vitals.uses.revAuto = kept; }
      for (const key of ["xp", "reverence", "revAuto", "reverenceUnlocked", "abilities", "pendingMilestones", "deathSaveHarder", "eight", "poolParty", "goldenToken", "logoCall", "hadInPool"]) if (rc[key] !== undefined) c[key] = JSON.parse(JSON.stringify(rc[key]));
      // Before the fight starts, or taken out of it: the GM Menu's Heal, Restore and Permanently Kill change the roster, so they come from there.
      if (combat.state.status === "setup" || combat.unit(unitId).left) {
        if (rc.hp) c.hp = { ...rc.hp };
        if (c.exertion && rc.exertion) c.exertion.current = rc.exertion.current;
        if (rc.deceased) { c.deceased = true; if (rc.diedHow) c.diedHow = rc.diedHow; }
      }
      syncRevGlitch(c, rc); // #68 armed in the room reaches the fighter (once)
      mirrorShop(playerId, rc);
    }
    app.sig = "";
  });
}
export function openGmMenu() {
  setUpGmMenu();
  syncVitals();
  toGmMenu({ type: "shown" });
  toGmMenu({ type: "players", players: host.players });
  gmMenuFrame.parentElement.classList.remove("hidden");
  document.body.classList.add("gm-menu-open");
}
function closeGmMenu() {
  gmMenuFrame?.parentElement.classList.add("hidden");
  document.body.classList.remove("gm-menu-open");
  app.sig = "";
}

// Encounter: end the fight and take everyone back to the room lobby. Reverence
// spent in the fight is written back to the party roster on this computer.
// Stop Combat asks first (a warning: Cancel is the green, focused button). Afterwards nobody can act,
// so nobody can loot, give First Aid or carry anyone.
function confirmStop() {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:#ff3fa4" role="dialog" aria-label="Stop the fight?">
      <div class="kicker">stop combat</div>
      <h2>Stop the fight?</h2>
      <p>Nobody can act after this, so nobody can loot a body, give First Aid or carry anyone. Then Back to Lobby saves the fight to every character.</p>
      <div class="confirm-actions">
        <button class="menu-btn primary" data-answer="no" type="button">Cancel</button>
        <button class="menu-btn" data-answer="yes" type="button">Stop Combat</button>
      </div>
    </div>`);
  const no = layer.querySelector('[data-answer="no"]');
  no.addEventListener("click", close);
  layer.querySelector('[data-answer="yes"]').addEventListener("click", () => { close(); combat.end(); app.sel = null; app.sig = ""; });
  no.focus();
}

function returnToLobby() {
  if (app.fightDone) return; // already on its way (a second tap would take the ammo twice)
  if (combat.state.status === "running" && !combat.state.victory && !confirm("Leave this fight and go back to the lobby? Everyone returns with you.")) return;
  try { courierLandAll(combat); } catch { /* Hot Delivery drops still in the air land now (fight/courier.js writes the roster) */ }
  try {
    const key = `vector.roster.${ENCOUNTER.code}`;
    const roster = JSON.parse(localStorage.getItem(key) || "{}");
    for (const [unitId, playerId] of Object.entries(ENCOUNTER.seats || {})) {
      const c = combat.unit(unitId)?.character;
      if (!c || !rosterFor(roster, unitId)) continue; // (a new character made mid-fight keeps its own sheet)
      copyVitals(roster[playerId], c);
      syncRecord(roster[playerId], c); // Takedowns, Biggest hit, Critical successes
      returnRevGlitch(c, roster[playerId]); // #68 used in the fight: not armed in the room any more
      // Attributes unlocked by a roll in the fight stay unlocked (Jason, 2026-12-02).
      for (const [k, a] of Object.entries(c.attributes || {})) {
        const mine = roster[playerId].attributes?.[k];
        if (a?.visible && roster[playerId].attributes && !mine?.visible) roster[playerId].attributes[k] = { ...(mine || {}), dice: mine?.dice?.length ? mine.dice : [...(a.dice || [4])], visible: true };
      }
      // Death saves (engine/deathsave.js): the count never resets; a death in the fight is for good.
      if (c.deathSaves) roster[playerId].deathSaves = c.deathSaves;
      if (c.deceased) { roster[playerId].deceased = true; if (c.diedHow) roster[playerId].diedHow = c.diedHow; }
      if (c.drones) roster[playerId].drones = { ...c.drones }; // Drone Shepherd (fight/drones.js): destroyed (and Kamikaze) Drones carry over
      // Armor broken in the fight stays broken (until a repair system exists).
      for (const item of c.items || []) {
        const mine = item.uid && (roster[playerId].items || []).find((i) => i.uid === item.uid);
        if (mine && item.points) mine.points = item.points.map((p) => ({ ...p }));
        // Rounds fired stay fired.
        if (mine && item.weapon) mine.mag = item.mag;
        if (mine && item.mech) mine.rockets = item.rockets; // Mech Rockets fired stay fired
        if (mine && item.weapon) syncWeaponItem(mine, item); // Black Market weapons: modes, Amp rounds, a fake that broke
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
  app.fightDone = true;
  const go = () => { sessionStorage.removeItem(FIGHT_SAVE); sessionStorage.removeItem("vector.encounter"); sessionStorage.removeItem("vector.encounterHost"); location.href = "./"; };
  host.over = true;
  host.toPlayers({ type: "encounter-over" }).finally(go);
}
// ---------- play clock and Cart Mart during an encounter (GM side) ----------
// The play clock runs at the fight's own speed during a fight (it's saved per room on this
// computer, shared with the lobby): Jason, 2026-12-20.
// Drones keep delivering, and players can still shop: the party roster on
// this computer is the record, and seated fighters get the change too.
export const playClock = ENCOUNTER ? loadClock(ENCOUNTER.code) : null;
// The play session (the GM's New Session count): Lazarus doses are counted per session.
if (ENCOUNTER) { try { combat.session = JSON.parse(localStorage.getItem(`vector.bmroom.${ENCOUNTER.code}`) || "null")?.session ?? null; } catch { /* storage may be blocked */ } }
for (const u of combat.state.units) DT.normalizeTricks(u.character, combat.session); // Dice tricks: this session's uses only
const rosterKeyOf = () => `vector.roster.${ENCOUNTER.code}`;
export function readRoster() { try { return JSON.parse(localStorage.getItem(rosterKeyOf()) || "{}"); } catch { return {}; } }
export function writeRoster(roster) { try { localStorage.setItem(rosterKeyOf(), JSON.stringify(roster)); } catch { /* storage may be blocked */ } }
// The fighter a player is seated as, mirrors the roster's shop data.
export function mirrorShop(playerId, rosterChar) {
  const unitId = Object.keys(ENCOUNTER.seats || {}).find((u) => ENCOUNTER.seats[u] === playerId);
  const c = unitId && combat.unit(unitId)?.character;
  if (!c || !sameCharacter(rosterChar, c)) return;
  c.karma = rosterChar.karma;
  // Keep armor damage taken in this fight (the roster catches up at the end).
  const fightPoints = new Map((c.items || []).filter((i) => i.uid && i.points).map((i) => [i.uid, i.points]));
  const fightMags = new Map((c.items || []).filter((i) => i.uid && i.weapon).map((i) => [i.uid, i.mag]));
  const fightGuns = new Map((c.items || []).filter((i) => i.uid && i.weapon).map((i) => [i.uid, i])); // Black Market weapons
  const fightRockets = new Map((c.items || []).filter((i) => i.uid && i.mech).map((i) => [i.uid, i.rockets]));
  c.items = rosterChar.items ? JSON.parse(JSON.stringify(rosterChar.items)) : undefined;
  for (const item of c.items || []) {
    if (fightPoints.has(item.uid)) item.points = fightPoints.get(item.uid);
    if (fightRockets.has(item.uid)) item.rockets = fightRockets.get(item.uid);
    if (fightMags.has(item.uid)) item.mag = fightMags.get(item.uid);
    if (fightGuns.has(item.uid)) {
      const was = fightGuns.get(item.uid);
      syncWeaponItem(item, was);
      for (const k of ["jammed", "fired", "grape", "thrown"]) if (was[k] !== undefined) item[k] = was[k]; else delete item[k];
    }
    // Ammo already loaded this fight isn't in the box any more.
    if (item.ammo && !item.uid) item.amount = Math.max(0, item.amount - (c.ammoSpent?.[item.ammo] || 0));
  }
  if (c.items) c.items = c.items.filter((i) => !(i.ammo && !i.uid && i.amount <= 0));
  c.orders = rosterChar.orders ? JSON.parse(JSON.stringify(rosterChar.orders)) : undefined;
  // What's worn and holstered (it can change mid-fight).
  c.worn = rosterChar.worn ? { ...rosterChar.worn } : undefined;
  // (a thrown Spear is on the map, not in a holster)
  for (const [slot, uid] of Object.entries(c.worn || {})) if (c.items?.find((i) => i.uid === uid)?.thrown) delete c.worn[slot];
  // Cart Mart Prime.
  for (const key of ["itemsBought", "prime", "primeGoodbye", "primeFeedback", "coupon"]) {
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
// Which gunshot a weapon makes (ui/sound.js GUN_SOUNDS).
const gunSound = (w) => (!w ? "pistol" : w.type === "Shotgun" ? "shotgun" : w.type === "Sniper Rifle" ? "sniper" : w.type === "SMG" ? "smg" : ["Rifle", "Hunting Rifle", "Heavy"].includes(w.type) ? "rifle" : "pistol");
// In an encounter the room's Cart Mart stock (weapon lottery) rides along.
const roomStock = () => (ENCOUNTER?.code ? readStock(localStorage, ENCOUNTER.code) : null);
// Hot Delivery / Care Package (engine/couriertricks.js) sell what this room's Cart Mart sells.
if (roomStock()) combat.shopStock = new Set(shopView(roomStock()).shopStock);
export const playerViewOf = (c) => ({ ...c, network: playerNetworkView(c.network), ...(roomStock() ? shopView(roomStock()) : {}) });
function fightBuy(playerId, cart) {
  const roster = readRoster();
  const c = roster[playerId];
  if (!c) return host.toPlayers({ type: "shop-error", text: "No character found for you." }, playerId);
  const stock = roomStock();
  const discount = playClock && isBirthday(c.birthday, gameDate(playClock.startDate, clockMs(playClock))) ? BIRTHDAY_DISCOUNT : 0;
  const aftermarket = aftermarketRolls(Object.values(roster)); // Black Courier: Aftermarket
  const coupon = c.coupon ? COUPON_DISCOUNT : 0; // Coupon Exploit (Black Market): the same as between fights
  const result = placeOrder(c, cart, clockMs(playClock), undefined, { ...(stock ? { stock: new Set(shopView(stock).shopStock) } : {}), discount, coupon, aftermarket });
  if (!result.ok) return host.toPlayers({ type: "shop-error", text: result.error }, playerId);
  delete c.coupon;
  writeRoster(roster);
  mirrorShop(playerId, c);
  host.toPlayers({ type: "order-placed", order: result.order, orders: result.orders, character: playerViewOf(c), clock: clockView(playClock) }, playerId);
}
if (playClock) {
  let lastFightTime = null;
  let lastBeat = 0;
  setInterval(() => {
    // The clock moves at the fight's speed (playclock.js followFight): still while a Command Window counts down or the
    // fight is paused, slow while a window has run out. The playtest Combat clock speed (2x-10x) doesn't speed it up.
    const fighting = combat.state.status === "running";
    const t = combat.state.time || 0;
    const fightMs = fighting && lastFightTime != null ? (Math.max(0, t - lastFightTime) * 1000) / Math.max(0.1, app.clockScale || 1) : 0;
    lastFightTime = fighting ? t : null;
    beatClock(ENCOUNTER.code, playClock);
    const wasHeld = Boolean(playClock.heldByFight);
    followFight(playClock, fighting, fightMs);
    if (fightMs > 0 || wasHeld !== Boolean(playClock.heldByFight)) {
      saveClock(ENCOUNTER.code, playClock);
      lastBeat = 0; // tell the players now: a held clock doesn't tick on their phones
    }
    const now = clockMs(playClock), roster = readRoster();
    moonTick(combat.state.units.map((u) => u.character), now); // Full Moon
    let changed = moonTick(Object.values(roster), now);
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

export const pendingKey = (p) => (p ?`${p.type}:${p.step || ""}:${p.unitId || ""}:${p.attackerId || ""}:${p.targetId || ""}:${p.batchId ?? ""}:${p.rollRound ?? ""}:${p.profile?.stage ?? ""}` : "");
// Is this the phone's own character? In a fight that's whoever they sit in: a new character made after a death
// joins under an id of its own (joinCandidates).
export const isMine = (c) => Boolean(guest && c && lobbyClient?.character && c.id === (app.fightLive && guest.seat ? guest.seat : lobbyClient.character.id));
// The phone player sitting in this fighter's seat (GM side), if connected.
export const remotePlayer = (unitId) => host?.remotePlayer(unitId) || null;
// A phone that dropped out gets 10 s to come back before this computer rolls for it (Jason, 2026-12-23).
export const PHONE_WAIT_MS = 10000;
export const justDropped = (unitId, ms = PHONE_WAIT_MS) => Boolean(host?.justDropped(unitId, ms));
export const roomCodeNow = () => guest?.code || host?.code || "";
// The one choosing can't answer right now: their phone, or this computer, is reconnecting.
function windowHeld() {
  const p = combat.state.pending;
  if (!host || p?.type !== "decision") return false;
  return justDropped(p.puppet || p.unitId, COMMAND_HOLD_SECONDS * 1000) || Boolean(host.status === "connecting" && remotePlayer(p.unitId));
}
const keepKey = (p) => (guest || host ? `fight:${roomCodeNow()}:${pendingKey(p)}:${p.diceRun?.throws?.length || 0}:${combat.state.time.toFixed(4)}` : null);

// GM side: a phone asked to do something for its own fighter. Returns an
// error message for the phone, or null.
function handleIntent(seat, { action, args = {} }) {
  const p = combat.state.pending;
  const answer = (result) => (result === false ? "Not available right now." : result?.ok === false ? result.error : null);
  let error = null;
  // The 4 Ball: their player chooses this NPC's first action.
  const me = p?.type === "decision" && p.puppet === seat && args.unitId === p.unitId ? p.unitId : seat;
  if (action === "choose") {
    const choice = args.choice || {};
    if (args.unitId !== me) error = "That is not your fighter.";
    else if (isDroneAction(choice.id)) error = answer(combat.choose(me, cleanDroneChoice(choice))); // Drone Shepherd (fight/drones.js)
    else if (!["hit-object", "throw-object", "punch", "move", "sprint", "fire", "draw", "put-away", "reload", "armor", "slash", "rocket", "tackle", "detain", "disarm", "break-free", "keep-hold", "release", "carry", "put-down", "loot", "guard-up", "stand", "prone", "mech-enter", "mech-exit", "mech-rockets", "minigun", "laser", "rocket-feet", "throw", "throw-back", "tripod", "breach", "deploy", "pack-up", "throw-spear", "grab", "use-item", "first-aid", "wake", "purge-nanites", "double-or-nothing", "critical-mass"].includes(choice.id)) error = "Unknown action.";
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
      if (choice.id === "hit-object" && typeof choice.objectId === "string") clean.objectId = choice.objectId; // Hit Object (engine/objectcombat.js)
      if (choice.id === "throw-object" && hexArg(choice.targetHex)) clean.targetHex = hexArg(choice.targetHex); // Throw Object (engine/objectcombat.js)
      if (choice.id === "use-item") { clean.index = Math.floor(Number(choice.index)); clean.name = String(choice.name || "").slice(0, 80); }
      if (typeof choice.gunUid === "string") clean.gunUid = choice.gunUid;
      if (choice.id === "slash") clean.twoHanded = Boolean(choice.twoHanded);
      // Custom Strikes: the engine re-checks the steps and the Ability.
      if ((choice.id === "punch" || choice.id === "slash") && choice.strike && typeof choice.strike === "object") clean.strike = clampStrike(choice.strike);
      // Called Shot: the slot aimed at (the engine re-checks the Skill, the target and the slot).
      if (["punch", "slash", "fire"].includes(choice.id) && typeof choice.called === "string") clean.called = choice.called.slice(0, 12);
      // Grenades: which one, where, and how long to cook it (the engine re-checks).
      if (choice.id === "throw" || choice.id === "throw-back") {
        const h = choice.targetHex;
        if (h && Number.isInteger(h.col) && Number.isInteger(h.row)) clean.targetHex = { col: h.col, row: h.row };
        if (typeof choice.grenade === "string") clean.grenade = choice.grenade;
        if (Number.isInteger(choice.recId)) clean.recId = choice.recId;
        clean.cook = Math.max(0, Math.min(5, Number(choice.cook) || 0));
      }
      if (choice.id === "rocket" || choice.id === "breach") {
        const h = choice.targetHex;
        if (h && Number.isInteger(h.col) && Number.isInteger(h.row)) clean.targetHex = { col: h.col, row: h.row };
        clean.aims = Math.max(0, Math.min(GUN_RULES.maxAims, Math.floor(Number(choice.aims) || 0)));
        clean.breath = Boolean(choice.breath); // Deep Breath
        clean.reload = Boolean(choice.reload);
      }
      if (choice.id === "fire") {
        clean.burst = Boolean(choice.burst);
        clean.auto = Boolean(choice.auto);
        clean.both = Boolean(choice.both);
        clean.fan = Boolean(choice.fan);
        clean.suppress = Boolean(choice.suppress);
        clean.grape = Boolean(choice.grape);
        clean.sweep = Boolean(choice.sweep); // Black Market weapons: Heliostat Sweep
        if (Array.isArray(choice.targetIds)) clean.targetIds = choice.targetIds.filter((id) => typeof id === "string").slice(0, 3);
        clean.aims = Math.max(0, Math.min(GUN_RULES.maxAims, Math.floor(Number(choice.aims) || 0)));
        clean.eye = Boolean(choice.eye); // The Eye Ball
        clean.breath = Boolean(choice.breath); // Deep Breath
        clean.twoHanded = Boolean(choice.twoHanded);
        clean.reload = Boolean(choice.reload);
      }
      if (choice.dest && Number.isFinite(choice.dest.x) && Number.isFinite(choice.dest.y)) clean.dest = { x: choice.dest.x, y: choice.dest.y };
      error = answer(combat.choose(me, clean));
    }
  } else if (action === "hold") error = answer(combat.hold(me));
  else if (action === "resumeHold") error = answer(combat.resumeHold(seat));
  else if (action === "releaseDetain") error = answer(combat.releaseDetain(seat));
  else if (action === "stopMove") error = answer(combat.stopMove(seat));
  else if (action === "fightAbility") error = answer(useFightAbility(combat, me, String(args.id || ""), { targetId: typeof args.targetId === "string" ? args.targetId : null, sprite: typeof args.sprite === "string" ? args.sprite : null }));
  else if (action === "chooseExertion") {
    const who = p?.step === "attack-exertion" ? p.attackerId : p?.step === "defense-exertion" ? p.targetId : null;
    const spend = typeof args.spend === "number" ? Math.max(0, Math.floor(args.spend)) : Boolean(args.spend);
    error = who !== seat ? "That roll isn't yours." : answer(combat.chooseExertion(spend, { negateCore: Boolean(args.negateCore) }));
  } else if (action === "confirmDamageRoll") {
    error = p?.step !== "damage-confirm" || p.attackerId !== seat ? "That roll isn't yours." : answer(combat.confirmDamageRoll(Math.max(0, Math.floor(Number(args.spend) || 0))));
  } else if (action === "submitTotal") {
    const spec = combat.rollSpec();
    if (!spec || spec.roller !== seat) error = "That roll isn't yours.";
    else error = answer(combat.submitTotal(args.total, args.extras && typeof args.extras === "object" ? args.extras : {}));
  } else if (action === "submitRoll") {
    const spec = combat.rollSpec();
    const results = args.results;
    const high = (a) => [...a].sort((x, y) => y - x);
    const fair = () => { const sides = high(spec.sides); return high(results).every((v, i) => v <= sides[i]); }; // no die shows more than it has
    if (!spec || spec.roller !== seat) error = "That roll isn't yours.";
    else if (!Array.isArray(results) || results.length !== spec.sides.length || !results.every((v) => Number.isInteger(v) && v >= 1) || !fair()) error = "Those dice don't match the roll.";
    else error = answer(combat.submitRoll(results, { trick: cleanTrick(args.trick) })); // (a dice trick: engine/dicetricks.js)
  } else if (action === "answerPoise") {
    error = !["poise-dodge", "poise-hit", "poise-tackle"].includes(p?.step) || p.targetId !== seat ? "That choice isn't yours." : answer(combat.answerPoise({ spend: Boolean(args.spend), ignore: Array.isArray(args.ignore) ? args.ignore.filter((w) => w === "knockdown" || w === "interrupt" || w === "stagger") : [] }));
  } else if (action === "rollDeathSave") {
    // Death saves (engine/deathsave.js): only the dying fighter's own seat rolls.
    error = args.unitId !== seat ? "That roll isn't yours." : answer(combat.rollDeathSave(seat, Array.isArray(args.results) ? args.results : []));
  } else if (action === "rollFirstAid") {
    // First Aid (engine/deathsave.js): only the medic's own seat rolls.
    error = args.unitId !== seat ? "That roll isn't yours." : answer(combat.rollFirstAid(seat, Array.isArray(args.results) ? args.results : []));
  } else if (action === "answerCounter") {
    error = p?.step !== "counter" || p.targetId !== seat ? "That choice isn't yours." : answer(combat.answerCounter(Boolean(args.accept)));
  } else if (action === "answerSidestep") {
    const h = args.hex && Number.isInteger(args.hex.col) && Number.isInteger(args.hex.row) ? { col: args.hex.col, row: args.hex.row } : null;
    error = p?.step !== "sidestep" || p.targetId !== seat ? "That choice isn't yours." : answer(combat.answerSidestep(h));
  } else if (action === "setStrikes") {
    // Custom Strikes: a phone saved or deleted one of its moves.
    if (!ownsAbility(combat.unit(seat)?.character, "custom-strikes")) error = "You don't have Custom Strikes.";
    else setCustomStrikes(seat, Array.isArray(args.list) ? args.list : []);
  } else if (action === "useLucky") {
    error = answer(combat.useLucky(seat));
  } else if (action === "dtLucky" || action === "dtAgainst" || action === "dtInvert") {
    error = answer(trickIntent(seat, action, args)); // Dice tricks (fight/dicetricks.js)
  } else if (action === "spendReverence") {
    error = answer(combat.spendReverence(seat));
  } else if (action === "atbColor") {
    if (/^#[0-9a-f]{6}$/i.test(args.color || "")) {
      if (atbColorTaken(seat, args.color)) error = `${atbColorTaken(seat, args.color)} already has that color.`;
      else { setAtbColor(seat, args.color); if ($("cabinet").classList.contains("open")) renderSheet(); }
    }
  } else error = "Unknown action.";
  app.sig = "";
  return error;
}

// ---------- dice: the original Vector physical dice roller ----------
export const roller = new PhysicalDiceRoller({
  shell: $("diceRollShell"), stage: $("diceRollStage"), title: $("diceRollTitle"), subtitle: $("diceRollSubtitle"),
  result: $("diceRollResult"), actions: $("diceRollActions"), canvasHost: $("diceRollCanvas"),
  // Dice clatter (Spaceship Architect's dice roll sound) on every roll.
  onRollStart: () => { if (!app.quietDice) sound.diceRoll(); }, // Mute NPC dice (GM Settings)
});

// NPC roll speed (Jason, 2026-12-08): a switch in the corner of the dice screen while the GM's screen rolls for an
// NPC: 1x, 2x, 4x or 8x, from the next roll, remembered on this computer. Players' rolls are never sped up.
const NPC_SPEEDS = [1, 2, 4, 8];
const NPC_SPEED_KEY = "vector.npcRollSpeed";
function npcRollSpeed() { try { const v = Number(localStorage.getItem(NPC_SPEED_KEY)); return NPC_SPEEDS.includes(v) ? v : 1; } catch { return 1; } }
function showSpeedSwitch(on) {
  $("diceRollShell").querySelector(".npc-speed")?.remove();
  if (!on) return;
  const box = document.createElement("div");
  box.className = "npc-speed";
  const now = npcRollSpeed();
  box.innerHTML = `NPC speed ${NPC_SPEEDS.map((s) => `<button type="button" data-npc-speed="${s}" class="${s === now ? "on" : ""}">${s}×</button>`).join("")}`;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-npc-speed]");
    if (!b) return;
    try { localStorage.setItem(NPC_SPEED_KEY, b.dataset.npcSpeed); } catch { /* storage blocked */ }
    box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  });
  $("diceRollShell").append(box);
}

export function maybeStartRoll() {
  const p = combat.state.pending;
  // The roll they were typing real dice for is gone (Reset Combat, a GM's change): the window closes with it.
  if (app.rolling && app.manualKey && app.manualKey !== (p?.type === "resolution" ? rollKey(p) : "")) {
    if (isPromptOpen()) closePrompt();
    app.rolling = false; app.physicalRoll = null; app.rolledKey = null;
  }
  // The roll these dice were for was settled another way (a phone came back and rolled its own): they count for nothing.
  if (app.rolling && !app.manualKey && app.rollFor && app.rollFor.key !== pendingKey(p)) {
    app.rollFor = null; app.rolling = false;
    roller.stop(); $("diceRollActions").innerHTML = ""; $("diceRollShell").hidden = true;
  }
  if (!app.rolling) app.manualKey = null;
  if (checkRolling()) return; // the GM's check finishes first
  if (app.rolling || app.revealHold || combat.state.paused || p?.type !== "resolution" || !p.step.endsWith("-roll")) return;
  const spec = combat.rollSpec();
  if (!spec) return;
  // Each player rolls their own fighter's dice on their own device.
  if (remotePlayer(spec.roller) || justDropped(spec.roller)) return;
  if (guest) {
    if (spec.roller !== guest.seat || app.rolledKey === pendingKey(p)) return;
    app.rolledKey = pendingKey(p);
    app.rolledAt = 0; // set when the result is sent
  }
  app.rolling = true;
  const rollFor = app.rollFor = { key: pendingKey(p) };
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
  // Second Guess: the second roll stands (no reroll, no dice tricks on it).
  const canReroll = () => isPlayer && p.rerollLocked !== p.step && (reverence() ?? 0) >= cost();
  let finish = (results, opts) => { if (app.rollFor !== rollFor) return; app.rollFor = null; app.rolling = false; forgetRoll(keepKey(p)); combat.submitRoll(results, opts); app.sig = ""; };
  // The player chose "Enter Physical Dice": type in real dice instead (and
  // for any dice that explode from them).
  if (app.physicalRoll === rollKey(p)) {
    app.physicalRoll = null;
    app.manualKey = rollKey(p);
    const finishPhysical = finish;
    const key = rollKey(p);
    // (Set before submitting: the next throw can start as soon as it's submitted.)
    finish = (results, opts) => {
      app.physicalRoll = key;
      finishPhysical(results, opts);
      const next = combat.state.pending;
      if (!(next?.diceRun?.pending && rollKey(next) === key) && app.physicalRoll === key) app.physicalRoll = null;
    };
    // Only ask for each die when the game reads the faces (Jason, 2026-11-30).
    if (!combat.rollNeedsDice(spec)) {
      openManualTotal({
        key: `physical:${rollKey(p)}`, title, subtitle: combat.rollDescription(), guide: combat.manualGuide(spec),
        note: spec.damage ? "Roll your damage dice and add them up (Brutal Fusion and Brutal Explosions included). The game applies the multipliers." : "Roll your real dice and do all the math, Dice Explosions! and Die Fusion included, then type your final result.",
        extras: combat.rollExtras(spec),
        reverence: canReroll() ? reverence() : null, cost, onReroll: () => combat.spendReverence(spec.roller),
        onSubmit: (total, extras) => { app.rolling = false; app.physicalRoll = null; combat.submitTotal(total, extras); app.sig = ""; },
        onAuto: () => { app.rolling = false; app.physicalRoll = null; app.rolledKey = null; },
      });
      return;
    }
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
  // Die Fusion: only that Attribute's dice fuse (its Exertion d12s too).
  // Brutal Fusion: every damage die fuses, and a fused pair counts double.
  const fuseGroups = spec.damage
    ? (spec.brutal?.fuse ? spec.sides.map(() => "DMG") : null)
    : (spec.owners || []).map((attr) => (attr && hasAbility(roller_, "fusion", attr) ? attr : null));
  const runs = !spec.damage || spec.brutal; // built throw by throw
  // The roll reveal (Jason, 2026-12-04): every roll but damage, unless Settings turned it off for fights
  const reveal = !spec.damage && revealOn(true);
  // The GM's screen rolling for an NPC (Jason, 2026-12-08): the speed switch on the dice screen (x2/x4/x8), and
  // Settings > Mute NPC dice.
  const npcRoll = !guest && !isPlayer;
  const speed = npcRoll ? npcRollSpeed() : 1;
  app.quietDice = npcRoll && audioPrefs().npcDiceMute === true;
  showSpeedSwitch(npcRoll);
  // Ghost Eyes #25 Pathetic! plays while the damage dice are still on the table.
  const pathetic = spec.damage && patheticNow(spec.roller, p.targetId, { peek: true });
  // The first roll stands after a reload (ui/keptroll.js); a paid reroll throws new dice.
  const keep = keepKey(p);
  const throwAgain = () => { forgetRoll(keep); throwDice(); };
  const throwDice = () => roller.rollPool({
    showValues: keptThrow(keep, 0, spec.sides),
    speed,
    keepDice: reveal || pathetic,
    sides: spec.sides,
    fusion: Boolean(fuseGroups?.some(Boolean)),
    fuseGroups,
    fuseValue: spec.damage && spec.brutal?.fuse ? (v) => v * 4 : null,
    // Dice Explosions!: fused dice stay on the table while the new dice roll in.
    holdFused: runs ? (results) => Boolean(combat.checkRun(results, true).pending) : null,
    table: spec.sprouts ? (diceColorsOn() ? tintTable(tableDice(p.diceRun), spec.damage) : tableDice(p.diceRun)) : null,
    fusePartners: spec.sprouts ? fusePartners(p.diceRun, roller_) : [],
    damage: Boolean(spec.damage),
    colors: diceColorsOn() ? colorsForRoll(spec) : null, // Settings > Dice colors
    title,
    subtitle: combat.rollDescription(),
    onResolved: (results) => {
      keepThrow(keep, 0, results);
      const total = combat.rollPreview(results);
      $("diceRollTitle").textContent = reveal ? spec.purpose : `${spec.purpose} ${total ?? ""}`;
    },
    onSettled: async (results) => {
      // Ghost Eyes #25 Pathetic!: a fake-out on the dice screen; at its Confirm the roll goes on as normal.
      if (spec.damage && patheticNow(spec.roller, p.targetId)) await playPathetic({ total: combat.rollPreview(results), title: $("diceRollTitle"), actions: $("diceRollActions"), purpose: spec.purpose });
      const readout = reveal ? combat.rollReadout(results) : null;
      if (readout) await playRollReveal({ host: $("diceRollShell"), ...readout, speed, silent: app.quietDice });
      if (app.rollFor !== rollFor) return; // settled another way meanwhile
      // Lucky (Family Heirloom): a free To-Hit reroll once per fight.
      const lucky = p.rerollLocked !== p.step && combat.luckyAvailable(spec.roller);
      const tricks = ownTricks(spec.roller); // Dice tricks (fight/dicetricks.js)
      if (!canReroll() && !lucky && !tricks.length) { roller.stop(); finish(results); return; }
      const confirmRow = () => showRollConfirm({
        host: $("diceRollActions"),
        total: combat.rollPreview(results),
        label: spec.damage ? "Rolled damage" : spec.purpose,
        reverence: canReroll() ? reverence() : null,
        cost: cost(),
        kismet: ownsAbility(roller_, "ce:kismet"),
        practice: usesPracticeRoll(roller_, { check: !spec.damage }),
        lucky,
        onLucky: () => { const r = combat.useLucky(spec.roller); if (r?.ok !== false) throwAgain(); },
        onConfirm: () => { roller.stop(); finish(results); },
        onReroll: () => {
          const n = cost(), practice = usesPracticeRoll(roller_, { check: !spec.damage });
          const spent = combat.spendReverence(spec.roller);
          // A phone's spend goes to the GM; its own count updates with the next sync.
          if (guest && roller_.reverence >= n) { roller_.reverence -= n; if (practice) roller_.practiceRollSpent = true; }
          if (spent?.ok !== false) throwAgain();
        },
        tricks,
        onTrick: (id) => ownTrick(id, { spec, results, throwDice: throwAgain, finish, reshow: confirmRow, stop: () => roller.stop() }),
      });
      confirmRow();
    },
  });
  throwDice();
}

// ---------- map ----------
export const map = new HexMap($("map"), board, { onHexTap });
// Map floor (Jason, 2026-12-08): the GM's pick in Encounter setup; phones follow it in followArena().
if (!guest) { combat.state.arena.floor = ENCOUNTER?.floor || "plain"; map.setFloor(combat.state.arena.floor); }
const objectsView = new MapObjectsView(map); // map objects (engine/mapobjects.js)
setUpDrones(); // Drone Shepherd (fight/drones.js): the Drones on the map

// Fighters start already on the map. The GM can drag them anywhere before
// Begin Combat. Reset Combat puts them back where the last fight started.
// PCs down the left, NPCs down the right; Explore's small duel keeps its
// original spots.
function defaultHexes() {
  const small = board.cols === 8 && board.rows === 4;
  // Practice (Jason, 2026-12-15): the player one hex in from the left side, the Training Dummy one hex in from the right, both mid-height.
  if (PRACTICE) { const row = Math.floor((board.rows - 1) / 2); return { [PC_IDS[0]]: { col: 1, row }, [PRACTICE_RULES.dummyId]: { col: board.cols - 2, row } }; }
  if (!ENCOUNTER && small) return { john: { col: 1, row: 1 }, jane: { col: 3, row: 3 }, op: { col: 6, row: 1 } };
  const hexes = startingHexes(ENCOUNTER ? ENCOUNTER.fighters : FIGHTER_IDS.map((id) => ({ id, team: setup[id].team })), board);
  // A loaded encounter file: its NPCs on their saved hexes, the party around them.
  const layout = ENCOUNTER?.layout;
  if (!layout || board.cols !== ENCOUNTER.arena.cols || board.rows !== ENCOUNTER.arena.rows) return hexes;
  const blocked = [...(combat.state.objects || []).flatMap(objectHexes), ...(combat.state.mechs || []).map((m) => combat.mechHex(m))];
  return mergeStartHexes(hexes, layout, board, FIGHTER_IDS.filter((id) => !layout.hexes[id]), blocked);
}
// A loaded encounter file's map goes down before anyone is placed.
if (ENCOUNTER?.layout && !guest && !savedFight) { combat.applyLayout(ENCOUNTER.layout); map.refreshTerrain(); }
app.startHexes = defaultHexes();
function placeStartingHexes() {
  for (const [id, hex] of Object.entries(app.startHexes)) combat.place(id, hex, { near: true });
  // Someone with no hex of their own (they joined the last fight in the middle of it): the first free one on their side.
  for (const unit of combat.state.units) {
    if (unit.pos) continue;
    const cols = Array.from({ length: board.cols }, (_, i) => (unit.character.team === "pc" ? i : board.cols - 1 - i));
    const taken = (h) => combat.state.units.some((u) => u.pos && combat.hexOf(u).col === h.col && combat.hexOf(u).row === h.row);
    search: for (const col of cols) for (let row = 0; row < board.rows; row += 1) {
      if (taken({ col, row })) continue;
      combat.place(unit.id, { col, row });
      if (unit.pos) break search;
    }
  }
  app.sig = "";
}
if (savedFight) app.startHexes = savedFight.startHexes || app.startHexes;
else placeStartingHexes();

// Explore Features' small arena starts with set pieces (Jason, 2026-12-11: "a Mech right next to John Doe",
// "level hexes and a couple of objects"). The GM can still move, remove or flatten them before Begin Combat.
function exploreSetPieces() {
  if (ENCOUNTER || roomCode || PRACTICE || board.cols !== 8 || board.rows !== 4) return; // (roomCode: `guest` isn't set yet when this first runs)
  combat.placeMech({ col: 2, row: 1 }); // next to John (1,1)
  combat.paintTerrain([{ col: 4, row: 0 }, { col: 5, row: 0 }, { col: 3, row: 0 }, { col: 7, row: 2 }, { col: 7, row: 3 }], 1);
  combat.paintTerrain([{ col: 4, row: 0 }, { col: 7, row: 3 }], 1); // two of them at level 2
  combat.placeMapObject("crate", { col: 4, row: 1 });
  combat.placeMapObject("red-barrel", { col: 5, row: 3 });
  map.refreshTerrain(); // the "terrain" event listener isn't wired up yet on first load
}
exploreSetPieces();
// A player's screen starts flat and empty (Jason, 2026-12-12): no Explore Features fighters while the GM's room answers.
if (roomCode) combat.state.units = [];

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
  exploreSetPieces(); // back to Explore's small arena: its set pieces return
  app.sig = "";
}

// Phones: take the GM's arena size from the fight state.
function followArena() {
  const a = combat.state.arena;
  if (!a) return;
  map.setFloor(a.floor); // the GM's map floor
  const resized = a.cols !== board.cols || a.rows !== board.rows;
  const reshaped = (a.terrainVersion || 0) !== (app.terrainVersion ?? -1); // -1: the first one always draws
  if (!resized && !reshaped) return;
  app.terrainVersion = a.terrainVersion || 0;
  board.cols = a.cols;
  board.rows = a.rows;
  board.heights = { ...(a.heights || {}) };
  board.walls = Array.isArray(a.walls) ? a.walls.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } })) : [];
  board.objectHeights = { ...(a.objectHeights || {}) };
  if (resized) map.rebuild(); else map.refreshTerrain();
  app.sig = "";
}
map.enableDrag({
  canDrag: () => app.view === "gm" && combat.state.status === "setup",
  onDrop: (unitId, hex) => { combat.place(unitId, hex); app.placing = unitId; app.sig = ""; },
});

// A player's character joins the fight: their seat, and the fight remembers who they are (so their results are saved).
function seatPlayer(unitId, playerId) {
  // One seat each: the body of the character they had before isn't theirs any more.
  for (const seats of [host.seats, ENCOUNTER?.seats || {}]) for (const [id, who] of Object.entries(seats)) if (who === playerId && id !== unitId) delete seats[id];
  host.seats[unitId] = playerId;
  if (!ENCOUNTER) return;
  (ENCOUNTER.seats ||= {})[unitId] = playerId;
  try { sessionStorage.setItem("vector.encounter", JSON.stringify(ENCOUNTER)); } catch { /* storage may be blocked */ }
}
function onHexTap(hex) {
  const s = combat.state;
  // GM adding a fighter mid-fight: this hex is where they arrive.
  if (app.adding && app.view === "gm" && s.status !== "setup") {
    const add = app.adding;
    const r = combat.join(add.build(), hex);
    if (!r.ok) { combat.log(r.error, { kind: "warn" }); return; }
    if (add.playerId && host) {
      seatPlayer(r.unitId, add.playerId);
      const roster = ENCOUNTER ? readRoster() : null, rc = roster && rosterFor(roster, r.unitId);
      if (rc) { rc.worn = { ...(combat.unit(r.unitId).character.worn || {}) }; writeRoster(roster); } // what they holstered on the way in
      host.save?.(); host.lastSync = 0; }
    app.adding = add.next?.() || null; app.sig = ""; renderGmBar();
    return;
  }
  if (s.status === "setup") {
    if (app.view !== "gm") return;
    // GM tool: put an empty Mech on a hex (tap it again to take it away).
    if (app.tool === "mech") {
      const here = combat.mechAt(hex);
      if (here) combat.removeMech(here.id); else combat.placeMech(hex, { color: app.mechColor || "Grey" });
      app.sig = "";
      return;
    }
    // GM tools: map objects. A tap places one; tapping it again swaps its look
    // (Red Barrel / Propane Tank, Table / Chair) or turns it.
    if (app.tool?.startsWith("obj:")) {
      const here = combat.mapObjectAt(hex);
      if (here) combat.tapMapObject(here.id);
      else {
        const pick = PICKER.find((x) => x.id === app.tool.slice(4));
        const r = pick && combat.placeMapObject(pick.looks[0], hex);
        if (r?.error) combat.log(r.error, { kind: "warn" });
      }
      app.sig = "";
      return;
    }
    if (app.tool === "obj-remove") {
      const here = combat.mapObjectAt(hex);
      if (here) combat.removeMapObject(here.id);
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
  if (droneHexTap(hex)) return; // Drone Shepherd (fight/drones.js)
  // GM, nothing being aimed: tap a map object to hit it (the GM's Hit buttons in the GM bar).
  if (!app.sel && app.view === "gm" && !guest) {
    const o = combat.mapObjectAt(hex);
    if (o && objectBreakable(o)) { app.objTarget = app.objTarget === o.id ? null : o.id; app.sig = ""; renderGmBar(); return; }
  }
  // Hit Object: the tapped hex's object (engine/objectcombat.js).
  if (app.sel?.actionId === "hit-object" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const o = combat.mapObjectAt(hex);
    const result = o ? combat.choose(p.unitId, { id: "hit-object", objectId: o.id }) : { ok: false, error: "Tap an object." };
    if (!result.ok) combat.log(result.error, { kind: "warn", unitId: p.unitId });
    else app.sel = null;
    app.sig = "";
    return;
  }
  // Throw Object: the tapped hex is where the Chair, Crate or Propane Tank lands.
  if (app.sel?.actionId === "throw-object" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const result = combat.choose(p.unitId, { id: "throw-object", targetHex: { col: hex.col, row: hex.row } });
    if (!result.ok) combat.log(result.error, { kind: "warn", unitId: p.unitId });
    else app.sel = null;
    app.sig = "";
    return;
  }
  // Breach (Door Kicker): the tapped hex's walls and doors are blown open.
  if (app.sel?.actionId === "breach" && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const result = combat.choose(p.unitId, { id: "breach", targetHex: { col: hex.col, row: hex.row } });
    if (!result.ok) combat.log(result.error, { kind: "warn", unitId: p.unitId });
    else app.sel = null;
    app.sig = "";
    return;
  }
  // Throw Grenade / Throw It Back: the tapped hex is where it should land.
  if ((app.sel?.actionId === "throw" || app.sel?.actionId === "throw-back") && p?.type === "decision" && p.unitId === app.sel.unitId) {
    const unit = combat.unit(p.unitId);
    const back = app.sel.actionId === "throw-back";
    const plan = combat.throwPlan(unit, { targetHex: hex, back });
    if (!plan.ok) { combat.log(plan.error, { kind: "warn", unitId: unit.id }); app.sig = ""; return; }
    app.sel.destHex = hex;
    app.sig = "";
    openThrowPrompt(p.unitId, hex, back);
    return;
  }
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
    const why = UN.asSeen(combat, p.unitId, () => combat.dashOk(combat.unit(p.unitId), hex));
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
    const blocked = UN.asSeen(combat, unit.id, () => combat.hexBlockedFor(unit, hex));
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
// Unseen Movement: the one fighter whose real spot this screen may show. A phone: its own fighter. The GM's
// computer: only a PC view the GM is playing here (no phone answers for them); the GM view never.
export const ownSeenId = () => (guest ? guest.seat || null : app.view && app.view !== "gm" && !remotePlayer(app.view) ? app.view : null);
// The 4 Ball: whose player is choosing this NPC's action right now (a unit id), or null.
const puppetBoss = (unitId) => { const p = combat.state.pending; return p?.type === "decision" && p.unitId === unitId ? p.puppet || null : null; };
export const controls = (unit) => {
  if (!unit) return false;
  const boss = puppetBoss(unit.id);
  if (guest) return (boss || unit.id) === guest.seat;
  if (boss && remotePlayer(boss)) return false; // the 4 Ball: that player chooses this NPC's first action
  if (boss) return app.view === "gm" || app.view === boss;
  if (remotePlayer(unit.id)) return false; // a phone player is answering for this fighter
  // GM view answers for the NPCs; each PC view answers for that one PC.
  return app.view === "gm" ? unit.character.team === "npc" : unit.id === app.view;
};
// The fighter a view is "about" (sheet, ring focus): the GM's is Jimmy Doe.
// (A phone's state comes from the GM, so fall back to any fighter that exists.)
export const viewUnitId = () => {
  const id = app.view === "gm" ? FIGHTER_IDS.find((x) => setup[x].team === "npc") || FIGHTER_IDS[0] : app.view;
  return combat.unit(id) ? id : combat.state.units[0]?.id;
};
// Fog of war (engine/fog.js): what a player's screen leaves out. The GM's own view shows everyone.
const playerEyes = () => Boolean(guest) || app.view !== "gm";
const fogHides = (u) => playerEyes() && FOG.hidden(combat, u);   // not on this screen's map
const fogKnows = (u) => !playerEyes() || FOG.known(combat, u);   // on this screen's Turn Puck
const fogLine = (entry) => !(entry.fog && playerEyes());         // a history line this screen reads
map.hides = fogHides;
// Where the player for this fighter should look, for "waiting for..." text.
function whoAnswers(unit) {
  const boss = puppetBoss(unit.id), remote = remotePlayer(boss || unit.id);
  if (guest && boss) return `Waiting for ${escapeHtml(combat.unit(boss).character.name)}'s player.`;
  if (remote) return `<b>${escapeHtml(remote.name)}</b> is answering on their device.`;
  if (guest) return unit.character.team === "pc" ? `Waiting for ${escapeHtml(unit.character.name)}'s player.` : "Waiting for the GM.";
  return `Switch to ${unit.character.team === "pc" ? `<b>${escapeHtml(unit.character.name)}'s view</b>` : "the <b>GM view</b>"}.`;
}
const viewName = () => (app.view === "gm" ? "GM view" : `${combat.unit(app.view).character.name}'s view`);
function focusUnit() {
  const p = combat.state.pending;
  if (p?.type === "decision" && controls(combat.unit(p.unitId))) return combat.unit(p.unitId);
  const u = combat.unit(viewUnitId());
  return u && !fogKnows(u) ? combat.state.units.find(fogKnows) || u : u;
}
const phaseLabel = { decision: "Decision", preparation: "Preparation", execution: "Execution", recovery: "Recovery", defeated: "Down" };

// ---------- action box ----------
// Once-per-fight Class Abilities (engine/fightabilities.js): a row of buttons for the fighter you control.
function fightAbilityUnit() {
  const p = combat.state.pending;
  const u = p?.type === "decision" && controls(combat.unit(p.unitId)) ? combat.unit(p.unitId) : focusUnit();
  return u && controls(u) ? u : null;
}
function fightAbilitiesHTML() {
  const u = fightAbilityUnit();
  const list = u ? fightAbilityOptions(combat, u.id) : [];
  if (!list.length) return "";
  return `<div class="gm-row fa-row" data-fa-unit="${u.id}" style="justify-content:flex-start;flex-wrap:wrap;gap:6px;margin-top:6px">${list.map((a) => a.enabled
    ? `${a.targets ? `<select data-fa-target="${a.id}" style="background:#0c1712;color:#d7f5e3;border:1px solid #2f6b4a;border-radius:6px;padding:3px 6px" aria-label="${escapeHtml(a.label)}: who">${a.targets.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("")}</select>` : ""}<button class="chip-btn go" type="button" data-fa="${a.id}" title="${escapeHtml(a.text)}">${escapeHtml(a.label)}</button>`
    : `<button class="chip-btn" type="button" disabled title="${escapeHtml(a.note)}">${escapeHtml(a.label)} · ${escapeHtml(a.note)}</button>`).join("")}</div>`;
}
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
    fa: fightAbilityUnit() ? fightAbilityOptions(combat, fightAbilityUnit().id).map((a) => a.id + a.enabled + (a.note || "") + (a.targets || []).length) : null,
    pos: s.status === "setup" ? s.units.map((u) => Boolean(u.pos)) : null,
    setup: s.status === "setup" ? setup : null,
    home: atHome() ? app.homeSig : null,
  });
}
// A room-lobby player between fights: this screen is their home.
export const atHome = () => Boolean(guest && app.lobbyRoom && !app.fightLive && lobbyClient?.character);

function renderActionBox() {
  const sig = actionBoxSignature();
  if (sig === app.sig) return updateLive();
  app.sig = sig;
  app.refs = {};
  const box = $("actionBox");
  const s = combat.state;
  const p = s.pending;
  let html = "";
  practicePill();
  if (atHome()) html = homeHTML();
  else if (s.status === "setup") html = app.view === "gm" && !WATCH_CODE ? setupHTML() : `<div class="turn-row"><span class="prompt">waiting for the GM to begin combat</span></div><div class="status-line">${WATCH_CODE ? "The GM is placing the fighters." : guest ? (guest.seat ? `You are playing <b>${escapeHtml(combat.unit(guest.seat).character.name)}</b>. The GM places the fighters and begins combat.` : "Pick a fighter to play (Settings › Room).") : "Switch to <b>GM view</b> to place the fighters and click Begin Combat."}</div>`;
  else if (s.status === "ended") html = `<div class="turn-row"><span class="prompt">combat ended</span></div><div class="status-line">${app.view === "gm" ? "Reset Combat for a rematch." : "Waiting for the GM."}</div>`;
  else if (p?.type === "decision" && controls(combat.unit(p.unitId))) html = decisionHTML(combat.unit(p.unitId));
  else if (p?.type === "resolution" && (p.step.endsWith("-exertion") || p.step === "damage-confirm")) html = exertionHTML(p);
  else html = watchHTML();
  if (s.status === "running" && !atHome()) html += heldHTML() + fightAbilitiesHTML();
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
    throw: "to throw the grenade there (in range, one you can see)",
    "throw-object": throwObjectAimText(app.sel.unitId),
    breach: "next to you: the Door Kicker blows open the walls and doors around it",
    "hit-object": hitObjectAimText(app.sel.unitId),
    "throw-back": "to throw it back there (half your range)",
    "mech-rockets": app.sel.destHex ? "then tap it again (Confirm) to fire 3 rockets" : "to fire 3 rockets there (each lands up to 3 hexes from it)",
    "laser-dash": "to dash there (up to 5 hexes), then pick who to strike",
  }[app.sel.actionId] ?? droneAimText(app.sel); // Drone Shepherd (fight/drones.js)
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

// Throw Object's aim hint.
function throwObjectAimText(unitId) {
  const a = combat.availableActions(unitId).find((x) => x.id === "throw-object");
  return a ? `to throw it there (up to ${a.range} hex${a.range === 1 ? "" : "es"}, one you can see). Everyone on that hex takes ${a.dice} and can't Dodge.` : "to throw it there";
}

// Hit Object's aim hint: what they'd hit with, and what they can reach.
function hitObjectAimText(unitId) {
  const a = combat.availableActions(unitId).find((x) => x.id === "hit-object");
  if (!a) return "an object to hit";
  return a.mode === "gun" ? `on an object you can see: shoot it with the ${a.weapon} (it can't Dodge: To-Hit ${OBJECT_TO_HIT}+)` : `on an object next to you: ${a.mode === "fists" ? "Punch it" : `strike it with the ${a.weapon}`} (it can't Dodge: To-Hit ${OBJECT_TO_HIT}+)`;
}

// Who the GM can bring into a running fight: party characters who aren't in
// it (encounters), anyone who left, and the GM's NPC library.
function joinCandidates() {
  const units = combat.state.units;
  const list = [];
  for (const u of units) if (u.left) list.push({ label: u.character.name, kind: u.character.team === "pc" ? "PC" : "NPC", build: () => u.character, playerId: !ENCOUNTER || rosterFor(readRoster(), u.id) ? host?.seats?.[u.id] || null : null });
  if (ENCOUNTER) {
    for (const [playerId, c] of Object.entries(readRoster())) {
      if (units.some((u) => (u.id === c.id || u.id.startsWith(`${c.id}~`)) && sameCharacter(c, u.character))) continue;
      if (c.touring) { list.push({ label: c.name, kind: "PC", touring: true }); continue; }
      // A new character made after the last one died has the same id: it joins under its own.
      let id = c.id;
      for (let k = 2; units.some((u) => u.id === id); k += 1) id = `${c.id}~${k}`;
      list.push({ label: c.name, kind: "PC", playerId, build: () => ({ ...buildEncounter({ pcs: [{ character: readRoster()[playerId] || c, playerId }], npcs: [] }).fighters[0], id }) });
    }
  }
  // OP Johnson is a joke for Explore Features only (Jason, 2026-12-21), never in an encounter or practice.
  const library = ENCOUNTER || PRACTICE ? loadNpcs() : [...loadNpcs(), OP_JOHNSON];
  for (const t of library) {
    list.push({ label: t.name, kind: "NPC", build: () => {
      let k = 1;
      while (units.some((u) => u.id === `npc-${t.id}-${k}`)) k += 1;
      const taken = units.some((u) => u.character.name === t.name);
      return buildNpc(t, `npc-${t.id}-${k}`, taken || k > 1 ? `${t.name} ${k}` : t.name);
    } });
  }
  return list;
}
// Quick NPC mid-fight (Jason, 2026-12-06): a card filled in from the room's
// Milestones with a random name, color and icon; then tap a hex for each one.
function openQuickNpc() {
  const here = combat.state.units.filter((u) => !u.left);
  let milestones = 0;
  try { if (ENCOUNTER) milestones = Number(localStorage.getItem(`vector.milestones.${ENCOUNTER.code}`)) || 0; } catch { /* storage may be blocked */ }
  const ctx = { milestones, where: "fight", usedNames: here.map((u) => u.character.name), usedColors: here.map((u) => u.character.color) };
  const card = newQuickCard(ctx);
  const { layer, close } = openModal(`<div class="qn-modal pop-in" role="dialog" aria-label="Quick NPC"><div data-qn-host></div></div>`);
  mountQuickCard(layer.querySelector("[data-qn-host]"), card, ctx, {
    onCancel: close,
    onAdd: (template, count, save) => {
      close();
      if (save) { try { saveNpcs([...loadNpcs(), template]); } catch { /* storage may be blocked */ } }
      const units = () => combat.state.units;
      const place = (i) => {
        const name = count > 1 ? `${template.name} ${i}` : template.name;
        return {
          label: count > 1 ? `${name} (${i} of ${count})` : name, kind: "NPC",
          build: () => { let k = i; while (units().some((u) => u.id === `npc-${template.id}-${k}`)) k += 1; return buildNpc(template, `npc-${template.id}-${k}`, name); },
          next: i < count ? () => place(i + 1) : null,
        };
      };
      app.adding = place(1); app.fighterMenu = null; app.sig = ""; renderGmBar();
      if (save) combat.log(`${template.name} saved to the NPC list.`);
    },
  });
}

function fighterMenuHTML() {
  if (app.adding) return `<span class="gm-hint">Tap a hex for <b>${escapeHtml(app.adding.label)}</b></span><button class="chip-btn" data-gm="cancel-add" type="button">Cancel</button>`;
  if (app.fighterMenu === "add") {
    const list = joinCandidates();
    return `<div class="gm-fighter-menu"><button class="chip-btn qn-new" data-gm="quick-npc" type="button">＋ New NPC</button>${list.length ? list.map((c, i) => c.touring ? `<span class="gm-hint"><b>${escapeHtml(c.label)}</b> is still in the tutorial. They can join when it's finished.</span>` : `<button class="chip-btn go" data-gm="pick-add" data-i="${i}" type="button">${escapeHtml(c.label)} <small>${c.kind}</small></button>`).join("") : ""}</div>`;
  }
  if (app.fighterMenu === "remove") {
    const here = combat.state.units.filter((u) => !u.left);
    return `<div class="gm-fighter-menu">${here.map((u) => `<button class="chip-btn warn" data-gm="pick-remove" data-unit="${escapeHtml(u.id)}" type="button">${escapeHtml(u.character.name)}</button>`).join("")}</div>`;
  }
  return "";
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
      <button class="chip-btn warn ${s.victory ? "pulse-attention" : ""}" data-gm="end" type="button">■ Stop Combat</button>
      <button class="chip-btn" data-gm="reset" type="button">↺ Reset Combat</button>
      <button class="chip-btn ${app.fighterMenu === "add" ? "go" : ""}" data-gm="add" type="button">+ Fighter</button>
      <button class="chip-btn ${app.fighterMenu === "remove" ? "warn" : ""}" data-gm="remove" type="button">− Fighter</button>`;
    html += fighterMenuHTML();
    html += objectHitHTML();
  } else {
    // Stopped (Jason, 2026-12-21): Stop Combat's place now holds Back to Lobby, the way out.
    html = `${ENCOUNTER ? `<button class="chip-btn go pulse-attention" data-gm="lobby" type="button">↩ Back to Lobby</button>` : ""}<button class="chip-btn" data-gm="reset" type="button">↺ Reset Combat</button>`;
  }
  // The GM Menu, on top of the fight (it keeps running).
  if (ENCOUNTER && !guest) html = `<button class="chip-btn gm-menu-btn" data-gm="gm-menu" type="button" title="The GM menu: Milestones, checks, gifts, the Inbox. The fight keeps running.">⇦ GM Menu</button>` + html;
  // Jason, 2026-12-21: a running fight has no way out but Stop Combat (looting and First Aid need the clock),
  // which then turns into Back to Lobby. Before Begin Combat the GM can still leave from setup.
  if (ENCOUNTER && s.status === "setup") html += `<button class="chip-btn" data-gm="lobby" type="button">↩ Back to Lobby</button>`;
  bar.innerHTML = `<span class="gm-label">gm</span>${html}`;
  bar.querySelectorAll("[data-gm]").forEach((n) => n.addEventListener("click", () => {
    const action = n.dataset.gm;
    if (action === "lobby") return returnToLobby();
    if (action === "gm-menu") return openGmMenu();
    if (action === "add" || action === "remove") { app.fighterMenu = app.fighterMenu === action ? null : action; app.adding = null; app.sig = ""; renderGmBar(); return; }
    if (action === "quick-npc") return openQuickNpc();
    if (action === "obj-hit" || action === "obj-close") {
      if (action === "obj-hit") {
        const amount = n.dataset.dmg ? Number(n.dataset.dmg) : Number(bar.querySelector("[data-obj-dmg]")?.value);
        if (amount > 0) combat.hitMapObject(app.objTarget, amount);
      }
      const o = combat.mapObject(app.objTarget);
      if (action === "obj-close" || !o || !objectBreakable(o)) app.objTarget = null;
      app.sig = ""; renderGmBar(); return;
    }
    if (action === "cancel-add") { app.adding = null; app.fighterMenu = null; app.sig = ""; renderGmBar(); return; }
    if (action === "pick-add") {
      const cand = joinCandidates()[Number(n.dataset.i)];
      if (cand && !cand.touring) { app.adding = cand; app.fighterMenu = null; }
      app.sig = ""; renderGmBar(); return;
    }
    if (action === "pick-remove") {
      const unit = combat.unit(n.dataset.unit);
      if (unit && confirm(`Take ${unit.character.name} out of the fight? You can add them back later.`)) {
        const r = combat.leave(unit.id);
        if (!r.ok) combat.log(r.error, { kind: "warn" });
      }
      app.fighterMenu = null; app.sig = ""; renderGmBar(); return;
    }
    if (action === "begin") combat.begin();
    else if (action === "pause") combat.pause();
    else if (action === "resume") combat.resume();
    else if (action === "end") return confirmStop();
    else combat.reset();
    app.sel = null; app.sig = "";
  }));
}

// GM: hit the map object they tapped (shots, punches and anything else the GM rules on;
// blasts hit objects by themselves). A single hit at or above a △'s Threshold breaks it.
function objectHitHTML() {
  const o = app.objTarget && combat.mapObject(app.objTarget);
  if (!o || !objectBreakable(o)) return "";
  const def = OBJECT_TYPES[o.type];
  const left = o.triangles.filter((t) => !t.broken);
  const btn = (n) => `<button class="chip-btn" data-gm="obj-hit" data-dmg="${n}" type="button">${n}</button>`;
  return `<span class="obj-hit"><b>Hit the ${escapeHtml(def.name)}</b> <small class="sub">${left.length}△ ${left[0]?.threshold ?? ""}${def.blast ? ` · explodes ${def.blast.dice}d${def.blast.sides}` : ""}</small>
    ${[5, 10, 20, 30, 35, 50].map(btn).join("")}<input type="number" min="1" data-obj-dmg placeholder="dmg" aria-label="Damage to the ${escapeHtml(def.name)}" style="width:4.5em">
    <button class="chip-btn go" data-gm="obj-hit" type="button">Hit</button><button class="chip-btn" data-gm="obj-close" type="button">✕</button></span>`;
}

// GM: arena size presets (Small is the original board) or a custom size.
function arenaPickerHTML() {
  const preset = arenaPreset(board);
  const opt = (p) => `<button type="button" class="arena-opt ${preset?.id === p.id ? "on" : ""}" data-arena="${p.cols}x${p.rows}"><b>${p.label}</b><small>${p.cols} × ${p.rows}</small></button>`;
  return `<div class="arena-picker"><span class="sub">Arena</span>
    <div class="arena-opts">${ARENA_PRESETS.map(opt).join("")}
      <span class="arena-opt custom ${preset ? "" : "on"}"><b>Custom</b><span><input type="number" data-arena-cols min="${ARENA_LIMITS.cols[0]}" max="${ARENA_LIMITS.cols[1]}" value="${board.cols}" aria-label="Arena width in hexes"> × <input type="number" data-arena-rows min="${ARENA_LIMITS.rows[0]}" max="${ARENA_LIMITS.rows[1]}" value="${board.rows}" aria-label="Arena height in hexes"></span></span></div>
    <small class="sub">Bigger arenas zoom the map out; it zooms back in as fighters close in. Changing it puts everyone back on their starting side.</small>
    ${FOG.isLargeArena(board) ? `<div class="arena-opts"><button type="button" class="arena-opt ${combat.state.arena.fog ? "on" : ""}" data-fog aria-pressed="${Boolean(combat.state.arena.fog)}"><b>Fog of war: ${combat.state.arena.fog ? "on" : "off"}</b></button></div>` : ""}</div>`;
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
  "obj:car": "Tap a hex: the hood goes there (height 1), the roof on the hex next to it (height 2). Tap the car again to turn it. 2△ 30: break both and it explodes, 3d12.",
  "obj:explosive": "Tap a hex to place a Red Barrel; tap it again to make it a Propane Tank (and back). 1△ 35: break it and it explodes, 6d12.",
  "obj:furniture": "Tap a hex to place a Table (height 1); tap it again to make it a Chair (and back). Scenery.",
  "obj:camera": "Tap a hex to put a Security Camera there; tap it again to turn it. It sweeps a 60° cone 6 hexes long while the fight runs; the cone turns red when a PC is in view. 1△ 10.",
  "obj:crate": "Tap a hex to place a crate (height 1); tap it again to turn it. 1△ 10.",
  "obj-remove": "Tap an object to take it away.",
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
    <span class="sub">Objects <small>${(combat.state.objects || []).length} on the map</small></span>
    <div class="arena-opts">${PICKER.map((x) => `<button type="button" class="arena-opt obj ${tool === "obj:" + x.id ? "on" : ""}" data-tool="obj:${x.id}">${x.looks.map((l) => `<img src="assets/objects/${l}.svg" alt="">`).join("")}<span><b>${x.label}</b><small>${x.looks.map((l) => OBJECT_TYPES[l].name).join(" / ")}</small></span></button>`).join("")}${opt("obj-remove", "✕ Remove", "tap an object")}
      <button type="button" class="arena-opt" data-clear-objects ${(combat.state.objects || []).length ? "" : "disabled"}><b>Clear objects</b><small>remove all</small></button></div>
    <span class="sub">Set pieces <small>${(combat.state.mechs || []).length} Mech${(combat.state.mechs || []).length === 1 ? "" : "s"}</small></span>
    <div class="arena-opts">${opt("mech", "🤖 Mech", "tap a hex")}</div>
    <div class="arena-opts">${opt("", "Off", "place fighters")}</div>
    <small class="sub">${tool ? TOOL_HELP[tool] + " " : ""}Climbing 1 level is free, 2 levels +4 move, 3 levels +8 move and Athletics 3; 4 is a wall. Walls block moves and punches; moves go around them. Punches reach only within 1 level.</small></div>`;
}

function setupHTML() {
  const card = (id) => {
    const s = setup[id];
    const placed = Boolean(combat.unit(id).pos);
    const options = Array.from({ length: TOP_RATING }, (_, i) => `<option value="${i + 1}" ${s.rating === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("");
    const sprites = SPRITES.map((name) => `<option value="${name}" ${s.sprite === name ? "selected" : ""}>${name.replaceAll("-", " ")}</option>`).join("");
    const where = placed ? "placed ✓" : app.placing === id ? "tap a hex to place" : "not placed";
    // An encounter's fighters are ready-made (party characters, library NPCs).
    if (ENCOUNTER) {
      const player = remotePlayer(id) || (host?.seats?.[id] ? { name: "player offline" } : null);
      return `<div class="setup-card ${app.placing === id ? "selected" : ""}" data-place="${id}">
        <div class="sprite-thumb"><img src="assets/sprites/${s.sprite}-256x64.png" alt=""></div>
        <div><div class="who">${escapeHtml(s.name)} <span class="sub">${s.team === "pc" ? "PC" : s.ally ? "Ally NPC" : "NPC"}</span></div>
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
    <div class="hint">Click <b>Begin Combat</b> above the Turn Puck when ready.</div>
    ${ENCOUNTER && app.view === "gm" && !guest ? `<div class="export-enc"><button class="chip-btn" data-export-encounter type="button">⇩ Export Encounter</button>
      <small class="sub">Saves the NPCs and where they stand, the arena, floor, rules, raised hexes, walls, objects and Mechs to a file. PCs are left out. Load it later in the lobby's Encounter tab.</small></div>` : ""}`;
}

// The Abilities tab's dropdowns stay open or shut across redraws ("toggle"
// doesn't bubble, so listen while it travels down).
document.addEventListener("toggle", (e) => {
  const key = e.target?.dataset?.abOpen;
  if (key) (app.abOpen ||= {})[key] = e.target.open;
}, true);

const ACTION_NAMES = { "put-away": "Put Away", "hit-object": "Hit Object", "throw-object": "Throw", "guard-up": "Guard Up", carry: "Carry Body", "put-down": "Put Down", loot: "Loot", detain: "Detain", disarm: "Disarm", "break-free": "Break Free", "keep-hold": "Keep Holding", release: "Release", punch: "Punch", move: "Move", sprint: "Sprint", fire: "Fire Gun", reload: "Reload", draw: "Draw", slash: "Slash", rocket: "Fire Rocket", armor: "Armor", tackle: "Tackle", stand: "Stand Up", prone: "Prone", "mech-enter": "Enter Mech", "mech-exit": "Exit Mech", "mech-rockets": "Triple Rockets", minigun: "Minigun", laser: "Laser Sword", "rocket-feet": "Rocket Feet", "first-aid": "First Aid", wake: "Wake", "purge-nanites": "Purge Nanites", "double-or-nothing": "Double or Nothing", "critical-mass": "Critical Mass" };
const actionName = (id) => ACTION_NAMES[id] || DRONE_ACTION_NAMES[id] /* Drone Shepherd */ || "Action";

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
export function swRowHTML(timing, name, { moveNoDest = false, extra = "" } = {}) {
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
  // Held or holding (Detain): their own moves only.
  if (unit.detainedBy || unit.detaining) return actions.find((a) => a.enabled)?.id || "break-free";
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
    const why = a.enabled ? null : whyLook(a.id); // tapped: its reason glows (ui/whynot.js)
    if (!a.enabled) return actButton({ cls: `off ${why.cls}`, name: a.label, time: a.note, dial: "background:#2a3a30", attrs: `data-why="${escapeHtml(a.id)}" style="${why.style}" aria-disabled="true"`, art: ["fire", "rocket", "slash"].includes(a.id) ? fireGunArt(a) : "" });
    const t = combat.previewTiming(unit.id, a.id, isMoveId(a.id) ? app.sel.dest : null);
    const total = isMoveId(a.id) && (!app.sel.dest || app.sel.actionId !== a.id) ? "pick hex" : `${fmt(t.total, t.total < 1 ? 2 : 1)}s${a.id === "draw" ? " · early" : ""}`;
    return actButton({
      cls: app.sel.actionId === a.id ? (needsConfirm(a.id) ? "selected confirm-tap" : "selected") : "", attrs: `data-act="${a.id}"`,
      name: app.sel.actionId === a.id && needsConfirm(a.id) ? "Confirm" : a.label, time: app.sel.actionId === a.id && needsConfirm(a.id) ? a.label : total,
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
  if (wrestleOpen) hint = "Wrestle: grapple someone on your hex. <b>Back</b> returns to all actions.";
  if (unit.prone && !app.sel.actionId) hint = `You're <b>prone</b>: −${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee, harder to shoot from ${PRONE_RULES.gunMinDistance}+ hexes. Stand Up (${TACKLE_RULES.standSeconds}s) before Melee or moving.`;
  if (app.sel.actionId === "carry") hint = `<b>Tap Confirm</b> to pick them up (${fmt(CARRY_RULES.pickUpSeconds, 1)}s, counts as Recovery). While carrying you can only Move, at ${ownsAbility(unit.character, "pack-mule") ? "75%" : "half"} speed, or Put Down.`;
  if (app.sel.actionId === "put-down") hint = `<b>Tap Confirm</b> to set them down here (${fmt(CARRY_RULES.putDownSeconds, 1)}s, counts as Recovery).`;
  if (app.sel.actionId === "loot") hint = `<b>Tap Confirm</b> to take the weapons in their hands, on their shoulders or in a sheath or bag (${fmt(combat.lootSeconds(unit), 1)}s, counts as Recovery). They go into your inventory.`;
  if (app.sel.actionId === "wake") {
    const who = combat.unit(actions.find((a) => a.id === "wake")?.targets?.[0]);
    if (who) hint = `<b>Tap Confirm</b> to shake <b>${escapeHtml(who.character.name)}</b> awake (${fmt(SLEEP_RULES.wakeSeconds, 1)}s, counts as Recovery).`;
  }
  if (app.sel.actionId === "first-aid") {
    const who = combat.unit(actions.find((a) => a.id === "first-aid")?.targets?.[0]);
    if (who && !who.deathSave) hint = `<b>Tap Confirm</b> to help <b>${escapeHtml(who.character.name)}</b>: roll INT + Medical, and the GM decides what it does. One try each.`;
    else if (who) hint = `<b>Tap Confirm</b> to help <b>${escapeHtml(who.character.name)}</b>: roll INT + Medical against ${combat.deathDifficulty(who)}. Success makes their death save 1 easier (a critical success, 2). A critical failure makes it 1 harder. One try each.`;
  }
  if (app.sel.actionId === "double-or-nothing") hint = `<b>Tap Confirm</b> to start it. When its Execution ends, every hit by anyone, allies, enemies and you, deals ×2 for the rest of the fight. Once per fight.`;
  if (app.sel.actionId === "critical-mass") hint = `<b>Tap Confirm</b> to start it. For its 4 s Execution, every hit by anyone gets Amp ×1 +0.1 per point of a fresh d20, and you can't take damage. Interrupted, it ends.`;
  if (app.sel.actionId === "guard-up") hint = `<b>Tap Confirm</b> to raise your guard: 0.1s, then for 5s every defense roll gets +${actions.find((a) => a.id === "guard-up")?.bonus ?? "?"} (full for 1s, then −1 every 0.5s). You can't do anything else meanwhile; no Recovery afterwards.`;
  if (combat.state.freeze?.unitId === unit.id && !app.sel.actionId) hint = "⏱ <b>Time is frozen</b> for everyone else: attack as much as you can. You can't move until it ends.";
  if (app.sel.actionId === "stand") hint = `<b>Tap Confirm</b> to get up (${fmt(TACKLE_RULES.standSeconds, 1)}s, counts as Recovery: hits on you are ×2).`;
  if (app.sel.actionId === "prone") hint = `<b>Tap Confirm</b> to lie down (${fmt(PRONE_RULES.dropSeconds, 1)}s, counts as Recovery). Prone: shots from ${PRONE_RULES.gunMinDistance}+ hexes get ${PRONE_RULES.gunToHit} To-Hit against you, some guns (like sniper rifles) shoot better from the ground, but Melee gets −${-TACKLE_RULES.proneMeleeDefense} Defense and you must Stand Up for Melee or to move.`;
  if (app.sel.actionId === "rocket") hint = "<b>Tap a hex on the map</b> to fire the rocket at (one you can see). The blast reaches 3 hexes around it.";
  if (app.sel.actionId === "tripod") hint = `<b>Tap Confirm</b> to set it up (it stays up while you're prone: +5 To-Hit with that gun).`;
  if (app.sel.actionId === "throw") hint = `<b>Tap a hex on the map</b> to throw a grenade at (up to ${actions.find((a) => a.id === "throw")?.range ?? "?"} hexes, one you can see). It arcs over people.`;
  if (app.sel.actionId === "throw-object") { const a = actions.find((x) => x.id === "throw-object"); hint = `<b>Tap a hex on the map</b> to ${a ? a.label.replace(/^Throw /, "throw the ") : "throw it"} at (up to ${a?.range ?? "?"} hex${a?.range === 1 ? "" : "es"}, one you can see). Everyone on that hex takes ${a?.dice ?? "the damage"}, no Dodge.`; }
  if (app.sel.actionId === "throw-back") hint = `<b>Tap a hex on the map</b> to throw the grenade back to (up to ${actions.find((a) => a.id === "throw-back")?.range ?? "?"} hexes). Hurry: the fuse is still burning.`;
  // Inside a Mech (Jason, 2026-11-29).
  const mech = combat.mechOf(unit);
  if (mech && !app.sel.actionId) {
    const rk = actions.find((a) => a.id === "mech-rockets");
    const mg = actions.find((a) => a.id === "minigun");
    hint = `🤖 <b>${escapeHtml(mech.name)}</b> · can't Dodge (attacks need ${combat.mechDefense(unit)}) · Move Speed 1 · Rockets ${rk.rack} in the rack + ${rk.spare} spare${mech.rackReloadAt != null ? " (loading…)" : ""} · Minigun ${mg.mag}/150${mech.magReloadAt != null ? " (reloading…)" : ""}`;
  }
  if (app.sel.actionId === "mech-rockets") hint = app.sel.destHex
    ? "<b>Tap the green Confirm hex</b> (or Triple Rockets again) to fire. Each of the 3 rockets lands up to 3 hexes from it."
    : "<b>Tap a hex on the map</b> to fire 3 rockets at (one you can see). Each lands up to 3 hexes from it: 2d12 × PER ÷ 3, center 100%, 1 hex 50%.";
  if (app.sel.actionId === "laser-dash") hint = "<b>Tap where to land</b> (up to 5 hexes, a hex you can see). Then pick someone within 2 hexes of it.";
  if (app.sel.actionId === "mech-enter") hint = `<b>Tap Confirm</b> to climb in (${fmt(combat.previewTiming(unit.id, "mech-enter").total, 1)}s).`;
  if (app.sel.actionId === "mech-exit") hint = `<b>Tap Confirm</b> to climb out onto a free hex next to it (${fmt(combat.previewTiming(unit.id, "mech-exit").total, 1)}s).`;
  if (app.sel.actionId === "reload") hint = `<b>Tap Confirm</b> to reload (${fmt(combat.previewTiming(unit.id, "reload").total, 2)}s, counts as Recovery: hits on you are ×2).`;
  if (app.sel.actionId === "put-away") hint = `<b>Tap Confirm</b> to put the <b>${escapeHtml(actions.find((a) => a.id === "put-away")?.guns[0]?.name || "weapon")}</b> away and free your hands (${fmt(combat.previewTiming(unit.id, "put-away").total, 2)}s, counts as Recovery).`;
  if (app.sel.actionId === "draw") hint = `<b>Tap Confirm</b> to draw now (${fmt(combat.previewTiming(unit.id, "draw").total, 2)}s, counts as Recovery). Drawing early means your Fire Gun shots won't add draw time to Preparation.`;
  if (isMoveId(app.sel.actionId)) {
    const plan = app.sel.plan;
    const doorHexes = plan?.doors ? plan.doors * combat.doorSeconds(unit) * combat.moveSpeedOf(unit, app.sel.actionId === "rocket-feet") / CONFIG.secondsPerMoveSpeed : 0;
    const climbing = plan ? Math.max(0, plan.extra - doorHexes) : 0;
    const climb = (climbing > 0.05 ? ` Includes <b>+${fmt(climbing, 0)} climbing</b> (2 levels up +4, 3 up +8).` : "")
      + (plan?.doors ? ` Opens <b>${plan.doors} door${plan.doors === 1 ? "" : "s"}</b>: +${fmt(plan.doors * combat.doorSeconds(unit), 2)}s.` : "");
    const around = plan?.routed ? " The route goes around walls or steep ground." : "";
    const spd = combat.moveSpeedOf(unit, app.sel.actionId === "rocket-feet");
    hint = app.sel.dest ? `<b>Tap the green Confirm hex</b> (or ${actionName(app.sel.actionId)} again) to go. Move Speed ${spd} = ${CONFIG.secondsPerMoveSpeed}s per ${spd} hex.${climb}${around}` : `Tap a hex on the map for the destination.${app.sel.actionId === "rocket-feet" ? " Rocket Feet: Move Speed 10, +3 s Preparation, +3 s Recovery." : ""}`;
  }
  hint = droneHint(unit, actions) || hint; // Drone Shepherd (fight/drones.js)
  // Detain (Jason): "neither character can do anything else".
  if (unit.detainedBy) hint = `You're held by <b>${escapeHtml(combat.unit(unit.detainedBy)?.character.name || "")}</b>. <b>Break Free</b> is your only move: STR + Break Free vs their STR + Brawn.`;
  if (unit.carrying && !app.sel.actionId) hint = `You're carrying <b>${escapeHtml(combat.unit(unit.carrying)?.character.name || "")}</b>: Move at ${ownsAbility(unit.character, "pack-mule") ? "75%" : "half"} speed, or Put Down.`;
  if (unit.detaining) hint = `You're holding <b>${escapeHtml(combat.unit(unit.detaining)?.character.name || "")}</b>. <b>Keep Holding</b>, or <b>Release</b> them and choose another action.`;
  return `
    <div class="turn-row"><span class="prompt">${escapeHtml(unit.character.name)} · choose an action</span><span class="secs" data-live="cmd">${p.commandTotal == null ? (combat.state.practice ? "∞" : "no limit") : ""}</span></div>${p.puppet ? `<div class="status-line">The Fourth Wall: ${guest || app.view === p.puppet ? "you choose" : `${escapeHtml(combat.unit(p.puppet)?.character.name || "")} chooses`} ${escapeHtml(unit.character.name)}'s first action.</div>` : ""}
    <div class="turn-line" data-live="cmdline"><div></div></div>
    <div class="sw-row" data-preview-row data-unit="${escapeHtml(unit.id)}" data-shown="${previewId}">${previewRowHTML(unit, previewId)}</div>
    <div class="action-row">${buttons}${unit.character.holdLocked || unit.detainedBy || unit.detaining ? "" : app.holdArmed
      ? actButton({ cls: "hold-armed confirm-tap", attrs: `data-hold title="Tap again to Hold"`, name: "Confirm", time: "Hold", dial: "background:#f5a742" })
      : actButton({ attrs: `data-hold title="Wait at ${CONFIG.holdDecisionPercent}% and let others act"`, name: "Hold", time: `wait at ${CONFIG.holdDecisionPercent}%`, dial: "background:#2a3a30" })}</div>
    <div class="hint">${hint}</div>`;
}

// One combat option (Jason, 2026-11-28): the action's name sits in the middle
// of its little stopwatch ring, a tiny line (time or note) below it, and a
// glowing green outline. The options wrap onto new rows as more are added.
// art: a tiny picture inside the ring (Fire Gun shows its gun, in its colour).
function actButton({ cls = "", attrs = "", name, time, dial, art = "" }) {
  return `<button class="act-btn ${cls} ${art ? "has-art" : ""}" type="button" ${attrs}><span class="mini" style="${dial}">${art ? `<span class="act-art">${art}</span>` : ""}<span class="name" style="${fitName(name)}">${escapeHtml(name)}</span></span><span class="time">${escapeHtml(String(time ?? ""))}</span></button>`;
}
// The gun Fire Gun will use: the one in hand, else the first that can fire.
function fireGunArt(action) {
  const g = action?.guns?.find((x) => x.drawn && x.fireable) || action?.guns?.find((x) => x.fireable) || action?.guns?.[0];
  if (WEAPONS[g?.weapon]?.blackMarket) return `<img class="bm-equip-art" src="${bmArtURL(WEAPONS[g.weapon].name, 3)}" alt="">`; // Black Market weapons: their pixel picture
  const item = g && catalogItem(g.weapon);
  return item ? cartMartArt(item, g.color || undefined) : "";
}

function exertionHTML(p) {
  const attackerRolls = p.step === "attack-exertion" || p.step === "damage-confirm";
  const unit = combat.unit(attackerRolls ? p.attackerId : p.targetId);
  const tackle = p.profile?.kind === "tackle" || p.profile?.wrestle;
  const def = combat.defenseOf(p);
  const what = p.step === "damage-confirm" ? "damage" : p.step === "attack-exertion" ? (tackle ? p.profile.name : "To-Hit") : (def.skill === "Dodge" ? "Dodge" : `${def.attribute} + ${def.skill}`);
  if (!controls(unit)) {
    return `<div class="turn-row"><span class="prompt" style="color:#ff6b62">${escapeHtml(unit.character.name)} must roll ${what}</span></div>
      <div class="status-line">Game waiting. ${whoAnswers(unit)}</div>`;
  }
  // The controlling view answers in the roll prompt popup.
  return `<div class="turn-row"><span class="prompt">${escapeHtml(unit.character.name)} · ${what} roll</span></div>
    <div class="status-line">Choose in the roll window.</div>`;
}


// End Hold: one button per fighter you control who is holding, so the GM picks which NPC resumes (Jason,
// 2026-12-18). It stays up while someone else is choosing. The GM's buttons carry the NPC's name.
function heldHTML() {
  const held = combat.state.units.filter((u) => u.hold && !u.defeated && !u.left && controls(u));
  if (!held.length) return "";
  return `<div class="gm-row" style="justify-content:flex-start;flex-wrap:wrap;gap:6px;margin-top:6px">${held.map((u) =>
    `<button class="chip-btn go" data-resume-hold="${escapeHtml(u.id)}" type="button">▶ End Hold${app.view === "gm" ? `: ${escapeHtml(u.character.name)}` : ""}</button>`).join("")}</div>`;
}

function watchHTML() {
  const s = combat.state;
  const p = s.pending;
  const unit = focusUnit();
  let status = "";
  if (p?.type === "decision") {
    const who = combat.unit(p.unitId);
    status = `<b>${escapeHtml(who.character.name)}</b> is choosing an action. ${whoAnswers(who)}`;
  } else if (p?.type === "resolution") status = `Resolving ${escapeHtml(combat.unit(p.attackerId).character.name)}'s ${p.profile?.kind === "gun" ? "shot" : p.profile?.kind === "thrown-object" ? "Throw" : "Punch"}…`;
  if (!unit) return `<div class="status-line">${status}</div>`;
  const c = unit.character;
  if (unit.detaining && controls(unit) && !(p?.type === "decision" && p.unitId === unit.id)) {
    status = `<button class="chip-btn go" data-release-hold type="button">Release ${escapeHtml(combat.unit(unit.detaining)?.character.name || "")}</button> ${status || "Holding: they can only try to Break Free."}`;
  }
  if (unit.defeated) return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} is down</span></div><div class="status-line">${status}</div>`;
  if (unit.hold) {
    return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} · holding</span><span class="secs">${CONFIG.holdDecisionPercent}%</span></div>
      <div class="turn-line"><div style="background:${c.color};transform:scaleX(${CONFIG.holdDecisionPercent / 100})"></div></div>
      <div class="status-line">${status || "Holding: the Decision meter waits at 99% until you End Hold."}</div>`;
  }
  if (unit.phase === "decision") {
    return `<div class="turn-row"><span class="prompt">${escapeHtml(c.name)} · decision</span><span class="secs" data-live="atb"></span></div>
      <div class="turn-line"><div data-live="atbbar" style="background:${c.color}"></div></div>
      <div class="status-line">${status || `Decision fills in ${fmt(100 / decisionSpeed(c), 1)}s (REA ${attributeRating(c, "REA")} + Initiative ${c.skills.Initiative || 0}).`}</div>`;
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
    app.milestoneShown.clear(); app.milestonePicked = null;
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
  box.querySelector("[data-export-encounter]")?.addEventListener("click", () => {
    if (!combat.state.units.some((u) => u.character.team !== "pc")) { alert("There are no NPCs in this fight to save."); return; }
    const name = prompt("Name this encounter:", ENCOUNTER?.layout?.name || "");
    if (name === null) return;
    const file = exportEncounter(combat, { name });
    downloadJSON(encounterFileName(file.name), JSON.stringify(file, null, 2), `${file.name} (Vector encounter)`);
  });
  box.querySelector("[data-flatten]")?.addEventListener("click", () => {
    if (confirm("Flatten every raised hex back to the ground?")) combat.flattenTerrain();
  });
  box.querySelector("[data-clear-walls]")?.addEventListener("click", () => {
    if (confirm("Remove every wall, door and doorway?")) combat.clearWalls();
  });
  box.querySelector("[data-clear-objects]")?.addEventListener("click", () => {
    if (confirm("Remove every map object?")) { combat.clearMapObjects(); app.sig = ""; }
  });
  box.querySelector("[data-fog]")?.addEventListener("click", () => { combat.setFog(!combat.state.arena.fog); app.sig = ""; });
  box.querySelectorAll("[data-arena]").forEach((n) => n.addEventListener("click", () => {
    const [cols, rows] = n.dataset.arena.split("x").map(Number);
    setArena({ cols, rows });
  }));
  box.querySelectorAll("[data-arena-cols], [data-arena-rows]").forEach((n) => n.addEventListener("change", () => {
    setArena({ cols: box.querySelector("[data-arena-cols]").value, rows: box.querySelector("[data-arena-rows]").value });
  }));
  box.querySelectorAll("[data-act]").forEach((n) => n.addEventListener("click", () => onActionTap(n.dataset.act)));
  box.querySelectorAll("[data-why]").forEach((n) => n.addEventListener("click", () => glowWhy(n, { noFlash: document.body.classList.contains("reduced") || localStorage.getItem("vector.noFlash") === "1" })));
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
  box.querySelectorAll("[data-fa]").forEach((b) => b.addEventListener("click", () => {
    const unitId = b.closest("[data-fa-unit]")?.dataset.faUnit;
    const targetId = box.querySelector(`[data-fa-target="${b.dataset.fa}"]`)?.value || null;
    const result = combat.useFightAbility(unitId, b.dataset.fa, { targetId });
    if (result?.ok === false) showNotice("Ability", result.error, "#ff3fa4");
    app.sig = "";
  }));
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
  box.querySelectorAll("[data-resume-hold]").forEach((b) => b.addEventListener("click", () => { combat.resumeHold(b.dataset.resumeHold); app.sig = ""; }));
  box.querySelector("[data-release-hold]")?.addEventListener("click", () => { const r = combat.releaseDetain(focusUnit().id); if (r?.ok === false) combat.log(r.error, { kind: "warn" }); app.sig = ""; });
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

// Unseen Movement: picking an action (its targets, ranges and prompts) uses the map as this screen sees it.
// Actions done by tapping the same button twice (Jason, 2026-12-21): once picked, the button says "Confirm" and pulses
// in rainbow colours. Every other action opens a window or waits for a hex on the first tap.
const FIRST_TAP_ACTS = new Set(["punch", "fire", "wrestle", "wrestle-back", "detain", "disarm", "break-free", "keep-hold", "release", "use-item", "tackle", "slash", "minigun", "laser", "mech-rockets", "throw", "throw-back", "breach", "hit-object", "throw-object", "rocket"]);
const needsConfirm = (id) => Boolean(id) && !FIRST_TAP_ACTS.has(id) && !isMoveId(id) && !isDroneAction(id);
function onActionTap(actionId) { return UN.asSeen(combat, ownSeenId(), () => onActionTapSeen(actionId)); }
function onActionTapSeen(actionId) {
  const p = combat.state.pending;
  if (p?.type !== "decision") return;
  const unitId = p.unitId;
  // Remembered, so the top keeps showing it after a cancel (Jason, 2026-11-28).
  app.lastAct = { unitId, actionId };
  app.hoverAct = null;
  if (droneActionTap(unitId, actionId)) return; // Drone Shepherd (fight/drones.js): hex and fighter picks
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
  // Detain and Disarm: their windows, like Tackle.
  if (actionId === "detain" || actionId === "disarm") {
    app.sel = { unitId, actionId, dest: null, destHex: null };
    app.sig = "";
    openWrestlePrompt(unitId, actionId);
    return;
  }
  // Held or holding: one tap.
  if (actionId === "break-free" || actionId === "keep-hold" || actionId === "release") {
    const result = combat.choose(unitId, { id: actionId });
    app.sel = null;
    app.sig = "";
    if (result?.ok === false) combat.log(result.error, { kind: "warn" });
    return;
  }
  // Use Item (Jason, 2026-12-06): pick the item and who it is for.
  if (actionId === "use-item") {
    app.sel = { unitId, actionId: "use-item", dest: null, destHex: null };
    app.sig = "";
    openUseItemPrompt(unitId);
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
  // Throw Grenade / Throw It Back / Breach: tap it, then tap the hex.
  if (actionId === "throw" || actionId === "throw-back" || actionId === "breach" || actionId === "hit-object" || actionId === "throw-object") {
    app.sel = { unitId, actionId, dest: null, destHex: null };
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

// Command Window cues (Jason, 2026-12-08; approved on command-window-preview.html): with 4 seconds left, a warning
// buzz; once it has run out, a quiet stopwatch ticker. Both only on the device of the player who is choosing*
// (their phone; Explore Features when nobody else is connected). The decision puck glows a subtle red on every
// screen that shows that fighter.
function commandCues(p) {
  const waiting = p?.type === "decision" && p.commandTotal != null && combat.state.status === "running" ? p : null;
  const mine = waiting && (guest ? guest.seat === waiting.unitId : !host?.code && !ENCOUNTER);
  if (!waiting || app.cueFor !== waiting.unitId) { app.cueFor = waiting?.unitId || null; app.cueWarned = waiting ? waiting.expired || waiting.commandRemaining <= 4 : false; }
  if (mine && !app.cueWarned && !waiting.expired && waiting.commandRemaining <= 4) { app.cueWarned = true; sound.commandWarning(); app.cueFlashUntil = performance.now() + 1650; }
  // While the buzzes play, the Command Window meter flashes white (Jason, 2026-12-08).
  app.refs?.cmdline?.classList.toggle("cw-flash", Boolean(waiting) && performance.now() < (app.cueFlashUntil || 0));
  sound.stopwatch(Boolean(mine && waiting.expired && !combat.state.paused));
  $("ring")?.classList.toggle("overtime", Boolean(waiting?.expired && focusUnit()?.id === waiting.unitId));
}

// Values that change every frame, without rebuilding the box.
function updateLive() {
  const r = app.refs;
  const p = combat.state.pending;
  commandCues(p);
  if (r.cmd && p?.type === "decision" && p.commandTotal != null) {
    r.cmd.textContent = p.expired ? `window expired · others at ${combat.expiredSpeed(p.unitId)}×` : `${p.commandRemaining.toFixed(1)}s`;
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
export const ring = { hoverId: null, pinnedId: null, rotation: null, raise: {}, size: {} };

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
  let units = show
    ? combat.state.units.map((u) => (u.id === show.targetId
      ? { ...u, defeated: u.defeated && !show.stillStanding, character: { ...u.character, hp: show.hp, armorView: show.armor || [] } }
      : u))
    : combat.state.units;
  units = units.filter(fogKnows);
  // Downed NPCs leave the puck once their hit has been shown: their slice closes and the others fill the gap.
  const stays = new Set(units.filter((u) => staysOnPuck(combat, u) || damageShow.has(u.id)).map((u) => u.id));
  if (!stays.size) units.forEach((u) => stays.add(u.id)); // (never an empty puck)
  const still = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const u of units) {
    const goal = stays.has(u.id) ? 1 : 0, cur = ring.size[u.id] ?? goal;
    const next = still ? goal : cur + (goal - cur) * Math.min(1, dt * 8);
    ring.size[u.id] = Math.abs(goal - next) < 0.02 ? goal : next;
  }
  units = units.filter((u) => ring.size[u.id] > 0);
  for (const key of ["pinnedId", "hoverId"]) if (ring[key] && !stays.has(ring[key])) ring[key] = null;
  let focusId = show?.turning ? show.targetId : ringFocusId();
  if (!stays.has(focusId) && units.length) focusId = units.find((u) => stays.has(u.id))?.id || units[0].id;
  const index = Math.max(0, units.findIndex((u) => u.id === focusId));
  const target = rotationFor(index, units.map((u) => ring.size[u.id]));
  if (ring.rotation == null) ring.rotation = target;
  // ring.held: a hallucination has the puck (#94): it stays turned as it is, nothing raised; ring.extra spins it.
  let delta = ring.held ? 0 : ((target - ring.rotation + 540) % 360) - 180; // shortest way round
  ring.rotation += Math.abs(delta) < 0.05 ? delta : delta * Math.min(1, dt * 7);
  // Keep the angle within one turn; letting it pile up over many spins made
  // the slice walls disappear in long games.
  ring.rotation = ((ring.rotation + 180) % 360 + 360) % 360 - 180;
  ring.spinning = Math.abs(delta) > 3;
  const raisedId = show?.turning ? show.targetId : ring.held ? null : ring.pinnedId || ring.hoverId;
  if (ring.held && !show?.turning) ring.raise = {};
  ring.now = { units, rotation: ring.rotation, sizes: { ...ring.size }, showing: Boolean(show?.turning) };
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
  // The first-run tutorial's puck step (Jason, 2026-12-02): the slice fills as if a fight had started, pulses
  // when it's full (your turn), then empties and fills again.
  let tutActive = null;
  if (app.tutPuck && !show) {
    const t = ((performance.now() - app.tutPuck) / 3000) % 1.6;
    units = units.map((u) => ({ ...u, phase: "decision", ready: false, atb: CONFIG.atbThreshold * Math.min(1, t) }));
    if (t >= 1) tutActive = units[0]?.id;
  }
  const svg = ringSVG(units, { rotation: ring.rotation + (ring.extra || 0), raise: ring.raise, pops: show?.pops || [], urgent, active: tutActive || active, now: performance.now(), lifts: ring.lift, sizes: ring.size });
  if (svg !== app.ringSvg) { $("ring").innerHTML = svg; app.ringSvg = svg; }
  // The ring grows while the show is on, and jolts each time a mark breaks.
  const wrap = $("ring").closest(".ring-wrap");
  wrap.classList.toggle("ring-showing", Boolean(show?.turning));
  wrap.classList.toggle("ring-calm", Boolean(show?.calm)); // early-game hit: a modest lift, no glow
  const jolt = show && show.lastPopAge < 90 ? (1 - show.lastPopAge / 90) * 3 : 0;
  $("ring").style.translate = jolt ? `${((Math.random() - 0.5) * 2 * jolt).toFixed(1)}px ${((Math.random() - 0.5) * 2 * jolt).toFixed(1)}px` : "";
  const u = units.find((x) => x.id === focusId) || combat.unit(focusId);
  const c = u.character;
  const side = combat.freeForAll ? (c.team === "pc" ? "PC" : "NPC") : (fightSide(c) === "pc" ? (c.team === "pc" ? "ally" : "ally NPC") : "enemy");
  const caption = `<b>${escapeHtml(c.name)}</b> · ${side} · <span class="o">${c.hp.stability + extraLeft(c)}○</span> <span class="x">${c.hp.core}✕</span>${raisedId ? "" : " · tap to expand"}`;
  if (caption !== app.ringCaption) { $("ringCaption").innerHTML = caption; app.ringCaption = caption; }
}

function unitFromEvent(event) {
  return event.target.closest?.("[data-unit]")?.dataset.unit || null;
}
$("ring").addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || ring.spinning || ring.held) return; // don't chase slices while the ring turns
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
  // app.previewPlayClock: Explore Features' hallucination preview of #8 (the clock race) shows it for a moment.
  box.classList.toggle("hidden", playMs == null && !app.previewPlayClock);
  if (playMs != null) {
    const text = formatPlayTime(playMs);
    if ($("playClockText").textContent !== text) $("playClockText").textContent = text;
    // The in-game date (Jason, 2026-11-30).
    const start = playClock ? playClock.startDate : lobbyClient?.clock?.startDate;
    const day = formatGameDate(gameDate(start, playMs));
    if ($("gameDateText").textContent !== day) $("gameDateText").textContent = day;
    const running = playClock ? playClock.runningSince != null : Boolean(lobbyClient?.clock?.running);
    box.classList.toggle("stopped", !running);
  }
}

// Unseen Movement: the whole map (and what it highlights) is drawn as this screen sees it.
function renderMap(now) { return UN.asSeen(combat, ownSeenId(), () => renderMapSeen(now)); }
function renderMapSeen(now) {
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
    const dh = droneHighlights(unit.id); // Drone Shepherd (fight/drones.js)
    if (dh) ({ targets, dest } = dh);
    if (app.sel.actionId === "minigun" || app.sel.actionId === "laser") {
      const a = combat.availableActions(unit.id).find((x) => x.id === app.sel.actionId);
      targets = (a?.targets || []).map((id) => combat.hexOf(combat.unit(id)));
    }
    // Hit Object: the objects they can hit.
    if (app.sel.actionId === "hit-object") {
      const a = combat.availableActions(unit.id).find((x) => x.id === "hit-object");
      targets = (a?.targets || []).map((id) => combat.mapObject(id)?.hex).filter(Boolean);
    }
  }
  map.setHighlights({ targets, dest, placeable: s.status === "setup" && app.view === "gm" && !WATCH_CODE, picking: isMoveId(app.sel?.actionId) || ["mech-rockets", "laser-dash"].includes(app.sel?.actionId) || isDroneHexPick(app.sel?.actionId) /* Drone Shepherd */ });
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
  // Black Market weapons: someone Erased leaves nothing on the map; a mine shows only to its owner (and the GM).
  const own = ownSeenId();
  // Fog of war: whoever just went out of sight stays a moment longer, fading.
  const fog = FOG.fogOn(s), fogAt = (app.fogAt ||= new Map()), gone = new Set(), dim = new Set();
  if (fog) for (const u of s.units) {
    if (!fogHides(u)) { fogAt.set(u.id, now); if (FOG.dormant(combat, u)) dim.add(u.id); }
    else gone.add(u.id);
  }
  map.signals = playerEyes() ? signalDots(combat) : []; // Ping (the GM sees everyone anyway)
  map.render(UN.seenUnits(s.units.filter((u) => !u.bm?.erased && !(gone.has(u.id) && now - (fogAt.get(u.id) ?? -1e9) > 420)), own), now, { unseenMarks: s.units.filter((u) => u.id === own && UN.isUnseen(u)).map((u) => ({ pos: u.unseen.pos })), selectedId: s.status === "setup" && app.view === "gm" ? app.placing : p?.type === "decision" ? p.unitId : null, preview, frameAll, pickAround: picking?.pos || null, openedDoors: s.openedDoors || {}, mechs: s.mechs || [], grenades: [...(s.rockets || []).filter((r) => r.grenade && !r.held && !r.follow && r.landAt != null && r.landAt <= s.time), ...visibleMines(s, guest ? guest.seat || "-" : null).map((m) => ({ id: `mine${m.id}${m.armed ? "a" : ""}`, hex: m.hex, mine: true, armed: Boolean(m.armed) }))], burning: s.burning || [], smoke: (s.smoke || []).filter((c) => c.until > s.time), loose: s.loose || [], strikes: s.status === "running" ? (s.strikes || []).map((x) => ({ ...x, left: Math.max(0, x.at - s.time) })) : [], frozenId: s.freeze?.unitId || null, cone: ["minigun", "fire"].includes(app.sel?.actionId) ? app.cone || null : null });
  if (fog || app.fogDrawn) for (const [id, t] of map.tokens) {
    if ((t.fogBorn ??= now) === now) continue; // new on the map: they fade in
    const o = gone.has(id) ? "0" : dim.has(id) ? "0.4" : "1";
    if (t.g.style.opacity !== o) t.g.style.opacity = o;
  }
  app.fogDrawn = fog;
  objectsView.render(s.objects || [], { time: s.time || 0, pcs: s.units.filter((u) => u.character.team === "pc" && u.pos && !u.defeated && !u.bm?.erased), opened: s.openedDoors || {}, selectedId: app.view === "gm" ? app.objTarget : null });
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
      if (!fighter || !rosterFor(roster, unitId)) continue;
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
      if (rosterFor(roster, event.unitId) && fighter) {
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
  // Move: one hex, then a pause, repeating.
  // Ghost Eyes #19 ("Abilities take 20 minutes"): the dials show 20:00 and the hand crawls in real time.
  const ghost = app.ghostMinutes;
  const stretch = (tm) => { const sum = (tm.preparation || 0) + (tm.execution || 0) + (tm.recovery || 0) || 1; const k = (ghost * 60) / sum; return { preparation: (tm.preparation || 0) * k, execution: (tm.execution || 0) * k, recovery: (tm.recovery || 0) * k }; };
  updateWatches($("cabinet"), t, ghost ? stretch : null);
  const mv = q("move");
  if (mv && ghost) mv.innerHTML = stopwatchSVG({ timing: stretch({ preparation: ACTIONS.move.phases.preparation.base, execution: CONFIG.secondsPerMoveSpeed / Math.max(0.1, moveSpeed(c)), recovery: 0 }), elapsed: t % (ghost * 60), label: "MOVE", wipe: false, clock: true });
  else if (mv) {
    const hex = CONFIG.secondsPerMoveSpeed / Math.max(0.1, moveSpeed(c));
    const prep = ACTIONS.move.phases.preparation.base;
    const mLoop = t % (prep + hex + 0.7);
    mv.innerHTML = stopwatchSVG({ timing: { preparation: prep, execution: hex, recovery: 0 }, elapsed: Math.min(prep + hex, mLoop), label: "MOVE", wipe: false });
  }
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
  if (sw && ghost) sw.innerHTML = stopwatchSVG({ timing: stretch({ preparation: punch.preparation.seconds, execution: punch.execution.seconds, recovery: punch.recovery.seconds }), elapsed: t % (ghost * 60), label: "PUNCH", wipe: false, clock: true });
  else if (sw) sw.innerHTML = stopwatchSVG({
    timing: { preparation: punch.preparation.seconds, execution: punch.execution.seconds, recovery: punch.recovery.seconds },
    elapsed: Math.min(total, pT), label: "PUNCH", wipe: false,
  });
}

export function openSheet(tab) {
  const cabinet = $("cabinet");
  if (cabinet.classList.contains("open") && app.sheetTab === tab) { closePanels(); return; }
  closePopovers();
  app.sheetTab = tab;
  cabinet.dataset.tab = tab; // colours the open panel to match its tab
  cabinet.classList.add("open");
  $("scrim").classList.add("on");
  renderSheet();
  if (tab === "vitals" && guest && lobbyClient?.character) checkThresholdTutorial(lobbyClient.character);
}
function closePopovers() {
  for (const id of ["settingsPanel", "inboxPanel"]) $(id).classList.remove("open");
}
export function closePanels() {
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
$("inboxBtn").addEventListener("click", () => { renderInbox(); if (lobbyClient) setLoreUnread(loreWho(), false); openPanel("inboxPanel"); markNotesRead(); if (lobbyClient) markMessagesRead(lobbyClient.code); $("inboxDot")?.classList.add("hidden"); });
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
// Colorblind Options (Jason, 2026-12-21): this device's Attribute and dice colours; the dots show the picked set.
{
  const pick = $("colorblindMode");
  pick.innerHTML = COLORBLIND_MODES.map(([v, label]) => `<option value="${v}">${label}</option>`).join("");
  pick.value = colorblindMode();
  const dots = () => { $("cbDots").innerHTML = ["STR", "DEX", "HTH", "WIL", "INT", "PER", "CHA", "REA"].map((k) => `<i style="--c:${ATTRIBUTE_COLORS[k]}"></i>`).join(""); };
  dots();
  pick.addEventListener("change", () => { setColorblind(pick.value); dots(); statsPill(); if ($("cabinet").classList.contains("open")) renderSheet(); });
}
$("autoRoll").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (autoRollOn() ? "1" : "0")));
segmented("autoRoll", (v) => { setAutoRoll(v === "1"); app.autoRolledKey = null; });
$("somethingNewBtn").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (somethingNewButtonOn() ? "1" : "0")));
segmented("somethingNewBtn", (v) => { setSomethingNewButton(v === "1"); });
segmented("reducedFx", (v) => { document.body.classList.toggle("reduced", v === "1"); });
// Sound and music (Jason, 2026-12-01): saved on this device.
$("soundToggle").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (audioPrefs().sound ? "1" : "0")));
segmented("soundToggle", (v) => {
  setAudioPref("sound", v === "1");
  sound.setEnabled(v === "1");
  if (v === "1") { sound.unlock(); sound.hit(); } // play a sample so you know it's on
});
function prefSeg(id, name, toValue = (v) => v === "1", fromValue = (x) => (x ? "1" : "0"), after = () => {}) {
  $(id).querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === fromValue(audioPrefs()[name])));
  segmented(id, (v) => { setAudioPref(name, toValue(v)); sound.applyVolumes(); after(v); });
}
prefSeg("musicToggle", "musicOn", undefined, undefined, () => syncMusic());
prefSeg("hitRiffs", "riffs", (v) => v, (x) => x);
prefSeg("critSound", "crits");
prefSeg("endCards", "cards");
prefSeg("resultText", "resultText");
prefSeg("resultTextFight", "resultTextFight");
prefSeg("npcDiceMute", "npcDiceMute");
// Skip pointless rolls (Jason, 2026-12-08): the GM's computer runs the fight, so its switch is the one that counts.
prefSeg("skipPointless", "skipPointless", undefined, undefined, () => { combat.skipPointless = !guest && audioPrefs().skipPointless === true; });
combat.skipPointless = !roomCode && audioPrefs().skipPointless === true;
for (const [id, name] of [["volMaster", "master"], ["volMusic", "music"], ["volEffects", "effects"]]) {
  const input = $(id);
  input.value = Math.round(audioPrefs()[name] * 100);
  // A very short blip while it moves, at the new level (Jason, 2026-12-01)
  input.addEventListener("input", () => { setAudioPref(name, Number(input.value) / 100); sound.unlock(); sound.applyVolumes(); sound.volumeBlip(name); });
}
// The GM's switches (also on the GM Menu's Settings tab). They go to every phone with the fight.
const songSelect = $("gmSong");
songSelect.innerHTML = music.songs().map((x) => `<option value="${x.id}">${x.name}</option>`).join("");
songSelect.value = gmAudio().song;
songSelect.addEventListener("change", () => { setGmAudio("song", songSelect.value); shareGmAudio(); syncMusic(); });
// Random Music on: the song picker dims (Jason, 2026-12-02)
const dimSong = () => { const on = gmAudio().randomSong; songSelect.style.opacity = on ? ".45" : ""; songSelect.title = on ? "Random Music is on" : ""; };
dimSong();
for (const [id, name] of [["gmRandomSong", "randomSong"], ["gmMusicPhones", "musicOnPhones"], ["gmHitsPhones", "hitsOnPhones"], ["gmHitsSelf", "hitsOnGm"]]) {
  $(id).querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (gmAudio()[name] ? "1" : "0")));
  segmented(id, (v) => { setGmAudio(name, v === "1"); shareGmAudio(); syncMusic(); dimSong(); });
}

// View pills: "gm view", then one per PC ("john doe", "jane doe").
function addPcPill(id, name) {
  const pill = document.createElement("button");
  pill.className = "pill pc-pill";
  pill.type = "button";
  pill.setAttribute("role", "tab");
  pill.dataset.view = id;
  pill.textContent = name.toLowerCase();
  pill.addEventListener("click", () => setView(id));
  $("viewGm").parentElement.appendChild(pill);
}
for (const id of PC_IDS) addPcPill(id, setup[id].name);
// Whoever joins mid-fight gets one too (the GM plays them while their phone is away); someone taken out loses theirs.
function syncPcPills() {
  if (guest || PRACTICE) return;
  const pcs = combat.state.units.filter((u) => u.character.team === "pc" && !u.left), sig = pcs.map((u) => u.id).join("|");
  if (app.pillSig === sig) return;
  app.pillSig = sig;
  const have = [...document.querySelectorAll(".pc-pill")];
  for (const pill of have) if (!pcs.some((u) => u.id === pill.dataset.view)) pill.remove();
  for (const u of pcs) if (!have.some((pill) => pill.dataset.view === u.id)) addPcPill(u.id, u.character.name);
  if (app.view && app.view !== "gm" && !pcs.some((u) => u.id === app.view)) setView("gm");
  else document.querySelectorAll(".pc-pill").forEach((pill) => pill.classList.toggle("on", pill.dataset.view === app.view));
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
if (savedFight) {
  for (const entry of combat.state.log.filter(fogLine).slice(-10)) history.push(entry);
  $("pauseBanner").classList.toggle("hidden", !combat.state.paused);
}
const telemetry = new Telemetry($("telemetry"));

// Attack animations on the map (and their sounds).
//   swing   a punch: the attacker lunges at the target
//   shot    a gun fires: recoil, muzzle flash, tracer, crack
//   missed  the defender dodged: a gun's round ricochets past
//   damage  a hit lands: shockwave (punch) or sparks (gun)
export function playAttackFx(event) {
  // Unseen Movement: effects on a hidden fighter show where this screen sees them
  const pos = (id) => { const u = combat.unit(id); return u && UN.isUnseen(u) && u.id !== ownSeenId() ? u.unseen.pos : u && fogHides(u) ? null : u?.pos; };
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
      // Combat Rifle 3-Round Burst: three tracers, three cracks (Full Auto:
      // one per round in the burst).
      const w = WEAPONS[event.weapon];
      const rounds = w?.auto ? w.auto.rounds : 3;
      Array.from({ length: rounds }, (_, i) => i * 85).forEach((d) => setTimeout(() => map.shot(event.from, event.to), d));
      sound.rifleBurst(event.quiet ? "silenced" : gunSound(w), rounds);
    } else {
      map.shot(event.from, event.to);
      // Silencer or a built-in suppressor: the quiet "thwip".
      sound.gunshot(event.quiet ? "silenced" : gunSound(WEAPONS[event.weapon]));
    }
    app.lastShot = { from: event.from, to: event.to };
  }
  // Rocket Launcher: launch, flight (as long as its real flight time), boom.
  if (event.type === "rocket-fire" && event.from) { map.lunge(event.attackerId, event.to, -8, 260); sound.rocketLaunch(); }
  if (event.type === "rocket-flight") {
    const ms = (event.seconds * 1000) / Math.max(0.1, app.clockScale || 1);
    if (event.grenade) map.lob(event.from, event.to, ms, event.grenade); // a thrown grenade arcs, it doesn't fly like a rocket
    else map.rocket(event.from, event.to, ms, { zigzag: Boolean(event.zigzag) });
  }
  if (event.type === "explosion") { map.explosion(event.at, event.reach ?? 3); sound.explosion(); if (event.flash) map.callout(event.at, "FLASH!", 900); if (event.object) map.callout(event.at, "BOOM!", 1100); }
  if (event.type === "object-broken" && event.at) map.callout(event.at, "SMASH!", 900);
  // Grenades: the throw, a dropped grenade, a wall blown open.
  if (event.type === "throw" && event.from) map.lunge(event.attackerId, event.to, 6, 220);
  if (event.type === "flung") { map.lob(event.from, event.to, 420, `body:${event.sprite}`); if (pos(event.targetId)) map.callout(pos(event.targetId), "NINE PINS!", 1200); } // the 9 Ball
  if (event.type === "pool-luck" && pos(event.unitId)) map.callout(pos(event.unitId), event.by > 0 ? "14 BALL! +14" : "13 BALL! −13", 1300);
  if (event.type === "seven-ball") showNotice("The 7 Ball breaks", "The fight starts over.", "#ffd24a", combat.unit(event.unitId)?.character.name || ""); // once the reset has cleared the screen
  if (event.type === "object-thrown") map.lob(event.from, event.to, 420, `object:${event.look}`); // Throw Object
  if (event.type === "grab" && pos(event.unitId)) map.callout(pos(event.unitId), "GOT IT!", 900);
  // Items (Jason, 2026-12-06): a callout for everyone; the GM gets the small
  // card, the roster catches up and the GM Inbox keeps a note.
  // A Widowmaker Mine is only seen by the one who set it (and the GM).
  // #68: the Reverence glitch, on the spender's own screen.
  if (event.type === "reverence" && event.glitch && (guest ? guest.seat === event.unitId : event.unitId === viewUnitId())) showReverenceGlitch({ before: event.before, after: event.left });
  const secretMine = event.type === "item-used" && event.use?.key === "bm:widowmaker-mine" && guest && guest.seat !== event.unitId;
  if (event.type === "item-used" && pos(event.unitId) && !secretMine) map.callout(pos(event.unitId), event.counterfeit ? "FAKE!" : event.name.toUpperCase() + "!", 1100);
  // Black Market weapons: a counterfeit falls apart, Erased, Nanites, a mine going off.
  if (event.type === "bm-fake") {
    if (pos(event.unitId)) map.callout(pos(event.unitId), "FAKE!", 1300);
    if (guest ? guest.seat === event.unitId : app.view === event.unitId || app.view === "gm") showCounterfeit(event.name);
  }
  if (event.type === "erased" && pos(event.unitId)) map.callout(pos(event.unitId), "ERASED", 1500);
  if (event.type === "cant-fail" && pos(event.unitId)) map.callout(pos(event.unitId), event.purpose === "dodge" ? "CAN'T FAIL DODGE" : "CAN'T FAIL", 1600);
  if (event.type === "nanites" && pos(event.unitId)) map.callout(pos(event.unitId), event.on ? "NANITES!" : "PURGED!", 1100);
  if (event.type === "mine" && event.triggered) { const m = event.by && pos(event.by); if (m) map.callout(m, "CLICK!", 900); }
  if (event.type === "first-aid" && pos(event.targetId)) map.callout(pos(event.targetId), event.open ? "FIRST AID" : event.change ? `DEATH SAVE ${event.change > 0 ? "+" : "−"}${Math.abs(event.change)}` : "NO CHANGE", 1500);
  if (event.type === "revive" && pos(event.unitId)) map.callout(pos(event.unitId), "BACK UP!", 1200);
  if (event.type === "lazarus" && pos(event.unitId)) map.callout(pos(event.unitId), "LAZARUS!", 1400);
  if ((event.type === "item-used" || event.type === "lazarus") && !guest) {
    const pid = fightUseToRoster(event);
    const who = combat.unit(event.unitId)?.character;
    if (event.type === "item-used" && who) {
      const item = event.use?.item || { name: event.name };
      const on = event.targetId && event.targetId !== event.unitId ? combat.unit(event.targetId)?.character.name : "";
      const cost = event.cost ? " Too many doses: " + event.cost + " Rating −1 for good." : "";
      fightUseCard({ name: who.name, item, text: event.text + cost, kind: event.counterfeit ? "counterfeit" : event.kind });
      if (pid && ENCOUNTER) toGmMenu({ type: "fight-item-use", from: pid, fromName: who.name, text: who.name + " used " + event.name + (on ? " on " + on : "") + " in the fight. " + (event.counterfeit ? "It was counterfeit: nothing happened." : event.text) + cost });
    }
  }
  if (event.type === "grenade-drop" && pos(event.unitId)) map.callout(pos(event.unitId), "DROPPED IT!", 1100);
  if (event.type === "breach" && event.at) map.callout(event.at, "WALL DOWN!", 1100);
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
  // A Drone's automatic shot has no damage show, so its record is called out on the map.
  if (event.type === "drone-damage" && event.record && pos(event.targetId)) map.callout(pos(event.targetId), "NEW RECORD!", 1400);
  // Stagger lasts 2 s of combat time; on screen it lasts that long at the current clock speed.
  if (event.type === "stagger" && pos(event.unitId)) map.stagger(pos(event.unitId), (event.seconds * 1000) / Math.max(0.1, app.clockScale || 1));
  // Tell-Tale (Signal Hunter): whoever has it sees the action an enemy picked while it's still in Preparation.
  if (event.type === "chosen" && pos(event.unitId) && event.choice?.id) {
    const chooser = combat.unit(event.unitId);
    const reader = chooser && combat.state.units.some((v) => v.id !== chooser.id && !v.defeated && controls(v) && ownsAbility(v.character, "sh:tell-tale") && combat.isEnemy(v, chooser));
    if (reader) map.callout(pos(event.unitId), `👁 ${actionName(event.choice.sprint ? "sprint" : event.choice.id).toUpperCase()}`, Math.max(1200, ((chooser.action?.timing?.preparation || 2) * 1000) / Math.max(0.1, app.clockScale || 1)));
  }
  if (event.type === "reload") sound.reloadClicks();
  // On Fire: a callout when it catches or grows, and when it goes out.
  if (event.type === "fire" && pos(event.unitId)) map.callout(pos(event.unitId), event.intensity ? `🔥 ON FIRE ${event.intensity}` : "FIRE OUT", 1000);
  if (event.type === "jam") { if (pos(event.unitId)) map.callout(pos(event.unitId), "JAMMED!", 1100); sound.jamClick(); }
  if (event.type === "draw" || event.type === "put-away") sound.drawGun();
  // Disarm and Detain (Jason, 2026-11-29).
  if (event.type === "carry" && pos(event.unitId)) map.callout(pos(event.unitId), event.carrying ? "PICKED UP!" : "PUT DOWN", 900);
  if (event.type === "loot" && pos(event.unitId) && event.items?.length) map.callout(pos(event.unitId), "LOOTED!", 1000);
  if (event.type === "disarmed" && pos(event.targetId)) { map.callout(pos(event.targetId), "DISARMED!", 1200); sound.hit({ critical: true }); }
  if (event.type === "detained" && pos(event.heldId)) { map.impact(pos(event.heldId), "punch"); map.callout(pos(event.heldId), "HELD!", 1200); sound.hit({ critical: false }); }
  if (event.type === "detain-end" && pos(event.heldId)) map.callout(pos(event.heldId), "FREE!", 900);
  // Guard Up and Counterattack (Jason, 2026-12-01).
  if (event.type === "guard" && event.on && pos(event.unitId)) map.callout(pos(event.unitId), "GUARD UP!", 900);
  if (event.type === "counter" && pos(event.unitId)) map.callout(pos(event.unitId), "COUNTER!", 1100);
  if (event.type === "freeze") sound.timeFreeze();
  if (event.type === "freeze-end") sound.timeResume();
  // Tackle: a thud and "TACKLED!"; falling or getting up says so too.
  if (event.type === "tackled" && pos(event.targetId)) { map.impact(pos(event.targetId), "punch"); map.callout(pos(event.targetId), "TACKLED!"); sound.hit({ critical: Boolean(event.critical) }); }
  if (event.type === "prone" && pos(event.unitId) && !event.prone) map.callout(pos(event.unitId), "UP!", 900);
}

export const damageShow = new DamageShow({
  getName: (id) => combat.unit(id)?.character.name || "",
  anchor: () => $("ring").getBoundingClientRect(),
  shakeTarget: $("app"),
  // The whole soundtrack is scheduled on the audio clock when the show starts.
  onStart: (plan, event) => playShowAudio(plan, event),
  onRecord: () => sound.raiseChime(),
});

combat.on((event) => {
  fightMusicEvent(event);
  if (event.type === "begin" && !guest) shareGmAudio(); // the GM's music switches go out with the fight
  if (event.type === "log" && fogLine(event.entry)) history.push(event.entry);
  if (event.type === "log" ? !fogLine(event.entry) : playerEyes() && FOG.secretEvent(combat, event)) { app.sig = ""; return; } // fog of war: they can't see or hear it
  // Sounds: a punch hit plays swoop + bash back to back; a dodge or miss is
  // just the swoop. Guns: a crack when the shot fires, a thwack on a hit, a
  // ricochet whine on a miss.
  playAttackFx(event);
  if (event.type === "damage") {
    if (event.kind === "gun") sound.bulletHit({ critical: event.critical }); else sound.hit({ critical: event.critical });
  }
  if (event.type === "log" && event.entry.kind === "miss" && !/Shot/.test(event.entry.text) && !app.lastMissWasGun) sound.miss();
  // A hidden Attribute unlocked by a roll in the fight (Jason, 2026-12-02): this player's card, before the roll.
  if (event.type === "attribute-revealed") {
    const u = combat.unit(event.unitId);
    if (u && (guest ? guest.seat === event.unitId : false)) fightReveal(u.character, event.key, event.via);
  }
  if (event.type === "damage") {
    map.flash(event.targetId);
    // A calm early-game critical (20 or less) doesn't burst on the map.
    if (event.critical && event.amount > 20) { const T = combat.unit(event.targetId); if (!fogHides(T)) map.burst(T.pos); }
    const ringEl = $("ring");
    ringEl.classList.remove("ring-hit"); void ringEl.getBoundingClientRect(); ringEl.classList.add("ring-hit");
  }
  if (event.type === "damage") damageShow.play(event);
  // The fight is over: the Victory / Game Over finale and card first, then the banner.
  if (event.type === "victory") damageShow.whenClear(() => endOfFight(event.side, () => showBanner(event.side)));
  if (event.type === "paused" || event.type === "reset" || event.type === "end") $("pauseBanner").classList.toggle("hidden", !combat.state.paused);
  if (event.type === "begin") {
    for (const u of combat.state.units) if (u.pos) app.startHexes[u.id] = combat.hexOf(u);
  }
  if (event.type === "reset" || event.type === "begin") damageShow.cancel();
  if (event.type === "reset" || event.type === "begin") clearKept("fight:");
  if (event.type === "reset") { showBanner(null); map.springIn(); app.placing = FIGHTER_IDS[0]; placeStartingHexes(); }
  if (event.type === "poise" && !guest && $("cabinet").classList.contains("open") && app.sheetTab === "vitals") renderSheet(); // an NPC's Poise row
  if (["damage", "begin", "reset", "defeat"].includes(event.type) && $("cabinet").classList.contains("open")) renderSheet();
  app.sig = "";
});

function showBanner(side) {
  const banner = $("banner");
  if (!side) { banner.classList.add("hidden"); return; }
  // Free-for-all: `side` is the winner's id. Teams: "pc" / "npc".
  const winners = combat.unit(side) ? [combat.unit(side)] : combat.state.units.filter((u) => !u.defeated);
  const colorClass = fightSide(winners[0]?.character) === "npc" ? "npc" : "pc";
  banner.className = `banner glitch-in ${side === "draw" ? "draw" : colorClass}`;
  banner.textContent = side === "draw" ? "double knockout" : `${winners.map((u) => u.character.name).join(" & ")} wins`;
}

function renderTelemetry() {
  const s = combat.state;
  const ph = (u) => (u.defeated ? "DN" : (u.ready ? "RDY" : u.phase.slice(0, 3).toUpperCase()));
  const tag = (u) => u.id[0].toUpperCase() + u.id[1];
  const units = s.units.filter(fogKnows); // fog of war
  const atb = units.map((u) => `${tag(u)}=${u.atb.toFixed(1)}`).join(" ");
  const phases = units.map(ph).join("/");
  const hp = units.map((u) => `${u.character.hp.stability}o${u.character.hp.core}x`).join("/");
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
    return { main: `WAITING · ${name(p.unitId)}`, sub: p.held ? `RECONNECTING${secs}` : `CHOOSE ACTION${secs}` };
  }
  const steps = {
    "attack-exertion": [p.attackerId, "ROLL TO-HIT"],
    "defense-exertion": [p.targetId, "ROLL DODGE"],
    "damage-confirm": [p.attackerId, "ROLL DAMAGE"],
    "poise-dodge": [p.targetId, "SPEND POISE?"],
    "poise-hit": [p.targetId, "SPEND POISE?"],
    "poise-tackle": [p.targetId, "SPEND 2 POISE?"],
    sidestep: [p.targetId, "SIDESTEP?"],
    counter: [p.targetId, "COUNTERATTACK?"],
    invert: [p.invert?.ask?.[0] || p.targetId, "INVERTED OUTCOME?"], // Dice tricks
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
  const w = document.body.classList.contains("gy") ? null : waitingText(); // (the graveyard: just VECTOR)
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
  if (WATCH_CODE) requestAnimationFrame(frame); // a stream keeps drawing even if one frame fails
  const dtMs = Math.min(100, now - last);
  last = now;
  app.frameMs = app.frameMs * 0.9 + dtMs * 0.1;
  const dt = dtMs / 1000;
  // A player's screen before the GM's room has answered: an empty board and nothing to play yet.
  if (roomCode && !combat.state.units.length) {
    renderMap(now);
    renderClock();
    const waiting = `<div class="turn-row"><span class="prompt"><span class="pulse-dot-inline"></span>connecting to room ${roomCode}</span></div><div class="status-line">Waiting for the GM's room to answer.</div>`;
    if (app.sig !== "connecting") { app.sig = "connecting"; app.refs = {}; $("actionBox").innerHTML = waiting; }
    if (!WATCH_CODE) requestAnimationFrame(frame);
    return;
  }
  // Only the GM's device runs the clock; guests mirror it.
  // The damage show holds the clock (and new roll prompts) until it ends.
  const show = damageShow.frame(now);
  if (!app.rolling && !guest && !damageShow.active) { combat.windowHeld = windowHeld(); combat.advance(dt, app.clockScale); }
  host?.tick(now);
  if (!damageShow.active) {
    syncPcPills();
    maybeStartRoll();
    syncPrompts();
  }
  syncDeathSaves(); // Death saves (fight/deathsave.js)
  if (guest && !WATCH_CODE) syncGraveyard(scenePlaying()); // the tombstone and the graveyard
  releaseEnd(); // the fight's Game Over waits for them (fight/fightmusic.js)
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
  if (!WATCH_CODE) requestAnimationFrame(frame);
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
    // The caution line (Jason, 2026-12-08): the GM's room can't be reached, or changes made here still wait for it.
    // (Not while first connecting: only once the GM's room has been reached, or a change is held.)
    if (live) app.gmReached = true;
    $("gmCaution")?.classList.toggle("hidden", !(lobbyClient && (lobbyClient.held.length || (app.gmReached && !live))));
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
  if (PRACTICE) { box.hidden = true; return; } // practice stays on this device: no hosting or joining from here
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

// Nobody joins a fight during their first tour (Jason, 2026-12-23): the GM's computer hears when it's over. Also when
// this phone has no tour to give (the page was closed part-way), so nobody is kept out for good.
let tourTold = null;
export function tourOver() {
  const c = lobbyClient?.character;
  if (!c?.touring || app.tut || tourTold === c.created) return;
  try { if (sessionStorage.getItem("vector.tutorial") && !readSeen(c, "introTutorial")) return; } catch { /* storage blocked */ }
  tourTold = c.created;
  lobbyClient.tourDone();
}

// A GM message waits while the first-run tutorial is on (or about to start), and while cards or a popup show.
function messagesWait() {
  let tour = false;
  try { tour = Boolean(sessionStorage.getItem("vector.tutorial")) && !(lobbyClient?.character && readSeen(lobbyClient.character, "introTutorial")); } catch { /* storage blocked */ }
  return Boolean(app.tut) || tour || app.cardOpen || app.cardQueue.length > 0 || animationBusy() || Boolean(document.querySelector(".modal-layer, .tap-to-open, .lore-layer, .tb-layer"));
}

// ---- Lore Videos (Jason, 2026-12-12; engine/lorevideos.js) ----
// Everything this player hasn't been shown plays on joining the room, at Begin Session, and at a Milestone (before its
// award cards), whichever the GM's setting asks for. Never in a fight: it waits for the screen to come home.
export const loreWho = () => (lobbyClient ? `${lobbyClient.code}.${lobbyClient.playerId}` : "");
export const loreSeen = () => Math.max(seenHere(loreWho()), lobbyClient?.lore?.seen?.[lobbyClient.playerId] || 0);
let loreCue = null;
let loreTimer = 0;
// A new character: the tutorial and the first cards come before the videos.
let loreAfterCards = false;
const firstRun = () => {
  try { if (sessionStorage.getItem("vector.newChar") || (sessionStorage.getItem("vector.tutorial") && !readSeen(lobbyClient.character, "introTutorial"))) return true; } catch { /* storage blocked */ }
  return Boolean(app.tut) || Boolean(app.holdCards);
};
function loreCheck() {
  const lore = lobbyClient?.gotLobby ? lobbyClient.lore : null;
  if (!lore || !lobbyClient.character || lobbyClient.character.deceased || lore.cue === loreCue) return;
  loreCue = lore.cue;
  if (loreTimer || !loreQueue(lore, loreSeen()).length) return;
  if (firstRun()) loreAfterCards = true; else app.loreHold = true;
  const stop = () => { clearInterval(loreTimer); loreTimer = 0; app.loreHold = false; };
  const began = Date.now();
  loreTimer = setInterval(() => {
    if (app.fightLive) { stop(); return; } // the page comes home with a reload, and checks again
    if (Date.now() - began < 800) return;
    if (loreAfterCards ? firstRun() || messagesWait() : app.cardOpen || animationBusy() || document.querySelector(".modal-layer, .lore-layer, .en-layer, .h9-maze, .hl-layer")) return;
    if (isPromptOpen() || app.rolling) return;
    clearInterval(loreTimer);
    const who = loreWho();
    playLoreQueue(loreQueue(lobbyClient.lore, loreSeen()), {
      onShown: (n) => { markSeen(who, n); setLoreUnread(who, true); lobbyClient.loreSeen(n); },
      onDone: () => { stop(); loreAfterCards = false; renderInbox(); runCardQueue(); },
    });
  }, 250);
}

// Replace the GM-only game actions with messages to the GM.
async function startGuest(name) {
  const playerId = await claimPlayerId(); // this tab's own identity
  // Between fights this screen is the player's home in the room lobby: their
  // party on the map, GM checks/gifts/messages, and spending XP. The lobby
  // messages arrive on the same connection as the fight's.
  const popups = createPlayerPopups({ getCharacter: () => lobbyClient?.character, lobby: { sendCheckResult: (...a) => lobbyClient.sendCheckResult(...a), spendReverence: (...a) => lobbyClient.spendReverence(...a), invertCheck: (id) => lobbyClient.invertCheck(id) }, getRoller: () => roller, inFight: () => combat.state.status === "running" });
  lobbyClient = new LobbyGuest({
    code: roomCode, name, playerId,
    gmLive: () => guest?.status === "live" && guest?.gmOnline,
    onHeld: renderRoomChip,
    onLobby: () => {
      app.lobbyRoom = true;
      // No character yet: go make one. (The dead one was just left behind: the main menu first, Jason 2026-12-23.)
      if (!lobbyClient.character) { location.href = app.leavingDead ? "./?left=1" : `./?join=${roomCode}`; return; }
      if (lobbyClient.character.deceased) document.body.classList.add("deceased"); // (the graveyard: fight/graveyard.js)
      // Just made with the backstory questions: a second on the home screen,
      // then the starting Attributes' cards, then where the backstory lives.
      if (sessionStorage.getItem("vector.backstoryNote") || sessionStorage.getItem("vector.startCards")) {
        const cards = sessionStorage.getItem("vector.startCards");
        sessionStorage.removeItem("vector.backstoryNote");
        sessionStorage.removeItem("vector.startCards");
        const c0 = lobbyClient.character;
        app.holdCards = true; // the other cards wait for these
        setTimeout(() => {
          app.holdCards = false;
          if (cards) queueStartingCards(c0);
          // (The "Your backstory" popup is gone: Jason, 2026-12-02.)
          runCardQueue();
        }, 1000);
      }
      setNoteOwner(lobbyClient.character);
      // The tour can always be replayed from the inbox, from the start (Jason, 2026-12-04)
      saveNote({ key: "tut-intro", title: "Replay tutorial", text: "The tour of your screen: the sheet's tabs, the Turn Puck, Settings, this inbox, and how dice work." });
      // GM messages sent while this character was being made
      for (const m of takeHeldMessages()) {
        if (typeof m === "string") { saveMessage(roomCode, { from: "gm", text: m }); app.heldMessages.push(m); } else saveMessage(roomCode, { from: "gm", text: m.text, file: m.file });
        renderInbox();
      }
      if (!app.heldTimer) app.heldTimer = setInterval(() => { if (app.heldMessages.length && !messagesWait()) { const m = app.heldMessages.shift(); if (typeof m === "string") popups.onMessage(m); else popups.onMessage(m.text, m.msg); } }, 1000);
      // A new character's first visit: the tutorial (Jason, 2026-12-02); the cards wait for it.
      maybeStartTutorial(lobbyClient.character);
      tourOver();
      // An Attribute the GM revealed (a check): its unlock card, even mid-fight.
      checkRevealedAttributes(lobbyClient.character);
      loreCheck(); // before the home screen queues any award cards
      if (!app.fightLive) showPartyAtHome();
      celebratePurchase();
      if (!app.fightLive) checkAttributeAwards(lobbyClient.character);
      cartMartRefresh();
      renderInbox(); // the Lore Videos line, now that the GM has answered
    },
    onEncounter: () => { closeLoreVideo();  app.lobbyRoom = true; if (!app.fightLive) combat.log("The GM is starting a fight…", { kind: "system" }); },
    onPurchased: (msg) => { if (app.purchase) app.purchase.result = msg; celebratePurchase(); },
    // No "Milestone N reward" notice after picking (Jason, 2026-11-30: "we don't
    // need these"): the player just chose it on the Milestone card.
    // A character loaded from a file: the GM accepted (it arrives with the
    // next lobby update) or declined.
    // Cart Mart: the GM's computer booked the order / said no / a drone landed.
    onOrderPlaced: (msg) => { cartMartOrderPlaced(msg.orders || msg.order); refreshEquipment(); },
    // From the sheet (no shop open), a toast instead of nothing (Jason, 2026-12-15).
    onShopError: (text) => { const a = cartMartError(text), b = blackMarketError(text); if (!a && !b) showNotice("Not this time", text, "#ff3fa4"); },
    // Something that has to wait for the GM's computer (Jason, 2026-12-15: "Can those things be smoothed over somehow?").
    onQueued: (text) => showNotice("Waiting for the GM", text, "#ffcf42"),
    onPrimeDone: (msg) => { cartMartPrimeDone(msg.action); refreshEquipment(); },
    onShopUpdate: () => { refreshEquipment(); blackMarketRefresh(); },
    // Using items (Jason, 2026-12-06): the GM's computer applied it; a counterfeit shows its card.
    onItemUsed: (msg) => itemUsed(msg),
    onAlarm: (msg) => killAgentAlarm(msg),
    // Campaign Ends (2026-12-16): the GM rolled the end credits
    onCredits: (msg) => { app.gmCallAt = Date.now(); showEndCredits(msg.data || {}); },
    onGhostSent: (msg) => ghostSent(msg), // Solar Eclipse
    // Ghost Eyes (2026-12-16): #68 the Reverence glitch (out of a fight); #69 the skull flying past, after the Ghostwalker's.
    onRevGlitch: (msg) => showReverenceGlitch(msg),
    onEightAward: (msg) => showMagic8(msg.n, { onClose: () => { app.sig = ""; runCardQueue(); } }), // the Magic 8 Ball
    onSkullFlyBy: (msg) => { const order = Math.max(1, Math.min(20, Math.floor(Number(msg.order) || 1))); setTimeout(() => { if (!slotTaken()) hold(skullFlyBy({ fromLeft: true, pitch: pitchFor(order) })); }, delayFor(order)); // (not over this player's own hallucination)
     },
    onDelivered: (msg) => droneArrived(msg.orders, msg.character?.name || lobbyClient?.character?.name || ""),
    onLoadDone: (msg) => {
      showNotice(msg.ok ? "Character loaded" : "Not loaded", msg.text, msg.ok ? "#4ade80" : "#ff3fa4", "Settings");
      if ($("settingsPanel").classList.contains("open")) renderSheetSetting();
    },
    ...popups,
    // Messages from the GM are kept in the inbox too.
    onMessage: (text, msg) => {
      saveMessage(roomCode, { from: ["network", "player"].includes(msg?.from) ? msg.from : "gm", who: msg?.who || "", text, file: msg?.file || null });
      if ($("inboxPanel").classList.contains("open")) { renderInbox(); markMessagesRead(roomCode); } else renderInbox();
      // A picture or PDF: no popup, it waits in the inbox (Jason, 2026-12-04).
      if (msg?.file) return;
      // Not on top of the tutorial or the new character's cards (Jason, 2026-12-04): it waits its turn
      if (messagesWait()) { app.heldMessages.push(["network", "player"].includes(msg?.from) ? { text, msg } : text); return; }
      popups.onMessage(text, msg);
    },
    onError: (text) => { app.purchase = null; app.milestonePicked = null; showNotice("Not this time", text, "#ff3fa4"); },
    // The GM's computer said no to a Milestone choice: the card can be opened again (it waited for good).
    onMilestoneRefused: () => { app.milestonePicked = null; app.milestoneShown.clear(); app.sig = ""; if (!app.fightLive && lobbyClient.character) checkMilestones(lobbyClient.character); },
    onClearAuto: () => { clearAutoFiles(roomCode); renderInbox(); },
    // A check on a hidden Attribute reveals it: its unlock card comes first,
    // then the check (Jason, 2026-11-30).
    onCheck: (check) => {
      closeLoreVideo(); // the GM is waiting on the roll; the video stays in the inbox
      app.gmCallAt = Date.now(); // ends hallucination #82, which covers the whole screen
      const wait = () => (app.cardQueue.length || app.cardOpen ? setTimeout(wait, 300) : popups.onCheck(check));
      setTimeout(wait, 700);
    },
  });
  guest = new GuestRoom({
    code: roomCode, name, playerId,
    onOther: (msg) => {
      // The GM's lobby says no fight is running: this phone was away when it ended.
      if (msg.type === "lobby" && msg.fight === false && app.fightLive && !app.leaving) { app.leaving = true; location.reload(); return; }
      lobbyClient.receive(msg);
    },
    onFull: (msg) => {
      app.fightLive = true;
      closeLoreVideo();
      combat.state = { ...msg.state, log: msg.log || [] };
      followArena();
      history.clear();
      for (const entry of combat.state.log.filter(fogLine).slice(-10)) history.push(entry);
      afterRemoteState();
      app.sig = "";
      // Reconnecting with a seat we already hold: straight back into the game.
      // In a room-lobby fight a player without a seat just watches.
      if (guest.seat || app.lobbyRoom) hideJoinOverlay();
      else showJoinOverlay();
    },
    onSync: (msg) => {
      app.fightLive = true;
      app.lastSyncAt = Date.now();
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
      if (!app.rolling) app.rolledKey = null; // (dice still on the table: no second throw)
      setTimeout(() => { app.autoRolledKey = null; app.sig = ""; }, 1500); // Auto-roll tries again too (not at once: the GM may refuse it every time)
      app.purchase = null;
      if (app.lobbyRoom && !app.fightLive) showNotice("Not this time", text, "#ff3fa4");
      else combat.log(text, { kind: "warn" });
    },
    onStatus: () => { renderRoomPanel(); if (!$("joinOverlay").classList.contains("hidden") && !app.lobbyRoom) showJoinOverlay(); },
    onKicked: () => { renderRoomPanel(); showJoinOverlay(); },
    // The fight is over: back to the party at home (a fresh start of this screen).
    onEncounterOver: () => { if (!app.leaving) { app.leaving = true; location.reload(); } },
  });
  watchGmUpdates();
  const send = (action, args) => { guest.intent(action, args); app.sig = ""; return { ok: true }; };
  const answered = (action, args) => { app.answeredKey = pendingKey(combat.state.pending); app.answeredAt = Date.now(); return send(action, args); };
  combat.choose = (unitId, choice) => answered("choose", { unitId, choice });
  combat.hold = (unitId) => answered("hold", { unitId });
  combat.resumeHold = (unitId) => send("resumeHold", { unitId });
  combat.releaseDetain = (unitId) => send("releaseDetain", { unitId });
  combat.stopMove = (unitId) => send("stopMove", { unitId });
  combat.useFightAbility = (unitId, id, opts = {}) => send("fightAbility", { unitId, id, targetId: opts.targetId || null, sprite: opts.sprite || null });
  combat.chooseExertion = (spend, opts = {}) => answered("chooseExertion", { spend, negateCore: Boolean(opts.negateCore) });
  combat.confirmDamageRoll = (spend = 0) => answered("confirmDamageRoll", { spend });
  combat.answerPoise = (choice = {}) => answered("answerPoise", choice);
  combat.answerSidestep = (hex = null) => answered("answerSidestep", { hex });
  combat.answerCounter = (accept) => answered("answerCounter", { accept: Boolean(accept) });
  combat.rollDeathSave = (unitId, results) => send("rollDeathSave", { unitId, results });
  combat.rollFirstAid = (unitId, results) => send("rollFirstAid", { unitId, results });
  combat.submitRoll = (results, opts = {}) => { app.rolledAt = Date.now(); return send("submitRoll", { results, ...(opts.trick ? { trick: opts.trick } : {}) }); };
  // Dice tricks (fight/dicetricks.js): marked here at once; the GM's computer counts them.
  combat.useOwnLuckyGlitch = (unitId) => { DT.markTrick(combat.unit(unitId)?.character, DT.LUCKY_GLITCH); return send("dtLucky", { unitId }); };
  combat.rerollAgainst = (unitId, id) => answered("dtAgainst", { unitId, id });
  combat.answerInvert = (unitId, accept) => answered("dtInvert", { unitId, accept: Boolean(accept) });
  combat.submitTotal = (total, extras = {}) => { app.rolledAt = Date.now(); return send("submitTotal", { total, extras }); };
  combat.spendReverence = (unitId) => send("spendReverence", { unitId });
  combat.useLucky = (unitId) => { const u = combat.unit(unitId); if (u) u.luckyUsed = true; return send("useLucky", { unitId }); };
  combat.place = () => false;
  guest.connect();
  reportPhoneScreen({ code: roomCode, playerId, about: () => ({ fight: Boolean(app.fightLive), check: checkNow(), live: guest?.status === "live" }) });
  // The GM's computer can't be reached yet: the room as this phone last saw it (a character just made
  // here, held until the GM's computer confirms it, included). The real lobby replaces it (2026-12-11).
  if (lobbyClient) setTimeout(() => { if (!lobbyClient.gotLobby) lobbyClient.restoreCache(); }, 1500);
  setView(PC_IDS[0]);
  renderRoomPanel();
}

// ---------- the player's home (room lobby, between fights) ----------
export let lobbyClient = null;

// The party stands in the middle of the map; this player's own character is
// "their seat" (its sheet is in the side tabs, its slice on the ring).
// Practice from the home screen (Jason, 2026-12-15): duel.html?practice in a frame over this screen, so the room stays
// connected. It closes by itself when the GM starts a fight. The frame shares this tab's sessionStorage.
let practiceLayer = null;
export function openPractice(who = null) { // who: Explore Features (hallucination #54)
  const character = who || lobbyClient?.character;
  if (practiceLayer || !character) return;
  try { sessionStorage.setItem("vector.practice", JSON.stringify(character)); } catch { return; }
  practiceLayer = document.createElement("div");
  practiceLayer.className = "gm-menu-layer practice-layer";
  practiceLayer.innerHTML = `<iframe title="Practice" src="./duel.html?practice"></iframe>`;
  document.body.append(practiceLayer);
  if (chartLies()) { clearStats($("statsZone")); statsPill(); } // (they left the Stats view: #90 is over)
}
export function closePractice() {
  practiceLayer?.remove();
  practiceLayer = null;
}
addEventListener("message", (e) => {
  if (e.origin === location.origin && e.data?.type === "close-practice" && e.source === practiceLayer?.querySelector("iframe")?.contentWindow) closePractice();
});

function showPartyAtHome() {
  const me = lobbyClient.character;
  setNoteOwner(me); // the inbox's notes are this character's
  const party = Object.values(lobbyClient.characters).map((c) => ({ ...JSON.parse(JSON.stringify(c)), team: "pc" }));
  const home = new Combat({ board, fighters: party, rng: secureRandom });
  party.forEach((c, i) => home.place(c.id, { col: 3 + Math.floor(i / board.rows), row: i % board.rows }));
  combat.state = { ...home.state, log: combat.state.log };
  guest.seat = me.id;
  afterRemoteState();
  app.homeSig = JSON.stringify(party.map((c) => [c.id, c.xp, c.reverence, c.karma, c.items, c.orders, c.worn, c.skills, Object.values(c.attributes).map((a) => [a.visible, a.dice]), (c.pendingMilestones || []).map((m) => m.n), (c.abilities || []).length, c.insightUnlocked, c.record, c.hp, c.exertion, c.deathSaves, c.milestonesSeen, c.xpSpent]));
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
// Practice from the top bar, beside the character's name (Jason, 2026-12-15: "instead of having the practice mode
// button be near the bottom just have the toggle be my screenshot"): the same pill practice shows as "↩ leave practice".
function practicePill() {
  let pill = document.getElementById("practiceOpen");
  let name = document.getElementById("homeName");
  if (roomCode) $("exitSetting").classList.toggle("hidden", atHome()); // between fights there is none to leave
  statsPill();
  if (!atHome()) { pill?.remove(); name?.remove(); return; }
  if (!name) {
    name = document.createElement("span");
    name.className = "pill on";
    name.id = "homeName";
    $("viewGm").parentElement.appendChild(name);
  }
  name.textContent = lobbyClient.character.name;
  if (pill) return;
  pill = document.createElement("button");
  pill.className = "pill practice-leave";
  pill.id = "practiceOpen";
  pill.type = "button";
  pill.textContent = "🎯 practice";
  pill.addEventListener("click", () => openPractice());
  $("viewGm").parentElement.appendChild(pill);
  statsPill();
}
// The Stats view (Jason, 2026-12-23): INT 4's Insight gives the home screen a chart of their Attributes and Skills instead of
// the Turn Puck and the map. The pill beside Practice switches between them; a fight always has the map.
function statsPill() {
  const me = app.statsPreview || (atHome() ? lobbyClient.character : null), open = Boolean(app.statsPreview) || hasStatsView(me);
  let pill = document.getElementById("statsOpen");
  if (!open) pill?.remove();
  else if (!pill && document.getElementById("practiceOpen")) {
    pill = document.createElement("button");
    pill.className = "pill practice-leave";
    pill.id = "statsOpen";
    pill.type = "button";
    pill.textContent = "📊 stats";
    pill.addEventListener("click", () => { app.statsOff = !app.statsOff; statsPill(); });
    $("viewGm").parentElement.appendChild(pill);
  }
  const on = open && !app.statsOff, zone = $("statsZone");
  pill?.classList.toggle("on", on);
  pill?.setAttribute("aria-pressed", String(on));
  document.body.classList.toggle("stats-view", on);
  zone.classList.toggle("hidden", !on);
  if (on) drawStats(zone, me, { calm: document.body.classList.contains("reduced") }); else clearStats(zone);
}
// For what needs the puck or the map on screen: the tour, some hallucinations.
app.showStats = () => statsPill();
// Returns what puts the Stats view back, unless the player has switched views since.
app.showMap = () => {
  if (!document.body.classList.contains("stats-view")) return () => {};
  const mine = app.statsOff = {};
  statsPill();
  return () => { if (app.statsOff === mine) { app.statsOff = false; statsPill(); } };
};
function homeHTML() {
  const me = lobbyClient.character;
  const others = Object.values(lobbyClient.characters).filter((c) => c.id !== me.id);
  const xp = me.xp || 0;
  return `<div class="turn-row"><span class="prompt"><span class="pulse-dot-inline"></span>waiting for the GM to start a fight</span></div>
    <div class="status-line">You are <b>${escapeHtml(me.name)}</b>. When the GM starts a fight, it begins right here.</div>
    ${me.pendingMilestones?.length ? `<div class="home-xp milestone"><span>🏆 <b>Milestone ${me.pendingMilestones[0].xp ?? me.pendingMilestones[0].n}</b> reward waiting${me.pendingMilestones.length > 1 ? ` (+${me.pendingMilestones.length - 1} more)` : ""}</span><button class="chip-btn go" type="button" data-milestone-open>Choose ›</button></div>` : ""}
    ${xp ? `<div class="home-xp"><span><b>${xp} XP</b> to spend</span><button class="chip-btn go" type="button" data-open-sheet="attributes">Spend XP ›</button></div>` : ""}
    ${others.length ? `<div class="hint">Party: ${others.map((c) => `<b>${escapeHtml(c.name)}</b>`).join(", ")}</div>` : ""}`;
}

app.cardQueue = [];
app.heldMessages = []; // GM messages waiting for the tutorial / new-character cards to finish
app.milestoneShown = new Set();

// Keep the guest's own colours and seat-dependent UI in step with the GM.
function afterRemoteState() {
  if (practiceLayer && !atHome()) closePractice(); // the GM started a fight: practice is over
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
  if (WATCH_CODE) startWatch();
  else if (tabName) startGuest(tabName); else showJoinOverlay();
} else {
  // An encounter uses the lobby's room, with each player already seated as
  // their own character. Explore Features resumes its own room, if any.
  if (ENCOUNTER) { host.useRoom({ code: ENCOUNTER.code, token: ENCOUNTER.token, seats: ENCOUNTER.seats }); setUpGmMenu(); }
  else if (PRACTICE) startPractice();
  else host.resumeIfHosting();
  // Keep phones updated even while the GM's tab is in the background
  // (browsers stop animation frames there, but phone answers still arrive).
  setInterval(() => { if (document.hidden) host.tick(performance.now()); }, 100);
}
renderRoomPanel();
renderInbox();

// Stream overlay (stream-overlay.html, Jason 2026-12-18: "the display should mimic the actual phone display, just
// showing all players"). A watch-only mirror of the GM's fight: no name, no seat, no lobby, no sounds (the stream has the
// GM's), no hallucinations; the GM view, so every fighter shows. It never sends anything to the GM.
function startWatch() {
  document.body.classList.add("watch");
  sound.mute(true);
  let id = sessionStorage.getItem("vector.watchId");
  if (!/^watch-[a-z0-9]{10}$/.test(id || "")) { id = `watch-${Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("")}`; sessionStorage.setItem("vector.watchId", id); }
  guest = new GuestRoom({
    code: roomCode, name: "Stream", playerId: id, watch: true,
    onFull: (msg) => {
      if (msg.stream) app.stream = msg.stream; // { players, ids, show }: the overlay reads it
      app.fightLive = true;
      combat.state = { ...msg.state, log: msg.log || [] };
      followArena();
      history.clear();
      for (const entry of combat.state.log.filter(fogLine).slice(-10)) history.push(entry);
      afterRemoteState();
      app.sig = "";
    },
    onSync: (msg) => {
      app.fightLive = true;
      app.lastSyncAt = Date.now();
      const log = combat.state.log;
      combat.state = { ...msg.state, log };
      followArena();
      for (const event of msg.events || []) {
        if (event.type === "log") { log.push(event.entry); if (log.length > 400) log.shift(); }
        combat.emit(event);
      }
      if (msg.events?.length) app.sig = "";
      afterRemoteState();
    },
    onStatus: () => { app.sig = ""; },
    onError: () => {},
    onOther: (msg) => {
      if (msg.type === "stream") app.stream = msg.stream;
      else if (msg.type === "stream-screens") app.streamScreens = { ...app.streamScreens, ...msg.screens }; // the phone icons
      else if (msg.type === "stream-event") (app.streamEvents ||= []).push(msg); // checks and cards: the overlay plays them
      else if (msg.type === "lobby" && msg.fight === false && app.fightLive) { app.fightLive = false; app.streamParty = { players: msg.players || [], characters: msg.characters || {} }; }
      else if (msg.type === "lobby") app.streamParty = { players: msg.players || [], characters: msg.characters || {} };
    },
    onEncounterOver: () => { app.fightLive = false; combat.log("The fight is over.", { kind: "system" }); },
  });
  combat.place = () => false;
  guest.connect();
  setView("gm");
}

// No updates from the GM's screen (Jason, 2026-12-17: the fight froze on a phone with the GM tab in the background;
// "add a very tiny red network icon with a slash through it at the top of the screen"). The GM's screen runs the fight
// and sends it about 30 times a second; after *2.5 s with none (while this page shows) the icon comes up, and it goes
// as soon as one arrives.
// An answer or a roll that never reached the GM's computer (Jason, 2026-12-22: softlocks from bad connections): the
// fight still shows the same question and fresh updates keep coming, so ask again instead of waiting for good.
const ANSWER_LOST_MS = 6000;
function retryLostAnswer() {
  const key = pendingKey(combat.state.pending), now = Date.now();
  const lost = (at) => at && now - at > ANSWER_LOST_MS && (app.lastSyncAt || 0) > at + ANSWER_LOST_MS - 500 && !combat.state.paused;
  if (app.answeredKey && app.answeredKey === key && lost(app.answeredAt)) { app.answeredKey = null; app.autoRolledKey = null; app.sig = ""; }
  if (app.rolledKey && app.rolledKey === key && !app.rolling && lost(app.rolledAt)) { app.rolledKey = null; app.rolledAt = 0; app.sig = ""; }
}
function watchGmUpdates() {
  const icon = document.createElement("div");
  icon.className = "gm-lost";
  icon.hidden = true;
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", "No updates from the GM's screen");
  icon.title = "No updates from the GM's screen";
  icon.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0"/><path d="M5.5 12.2a10 10 0 0 1 13 0"/><path d="M9 15.8a5 5 0 0 1 6 0"/><circle cx="12" cy="19.3" r="1.2" fill="#ef4444" stroke="none"/><path d="M3 3l18 18"/></svg>`;
  icon.style.cssText = "position:fixed;top:calc(4px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2350;pointer-events:none;line-height:0;filter:drop-shadow(0 0 3px rgba(0,0,0,.9))";
  document.body.append(icon);
  setInterval(() => {
    const lost = Boolean(app.fightLive && app.lastSyncAt && !document.hidden && Date.now() - app.lastSyncAt > 2500);
    if (icon.hidden === lost) icon.hidden = !lost;
    retryLostAnswer();
  }, 500);
}

// Practice: straight in, as the player's own view, the dummy a few hexes away, the clock running, every sound off.
function startPractice() {
  const me = PC_IDS[0];
  document.body.classList.add("practice");
  combat.begin();
  setView(me);
  $("viewGm").hidden = true;
  sound.mute(true);
  $("exitLabel").innerHTML = "Leave practice<small>Back to where you were.</small>";
  $("exitLink").textContent = "↩ Back";
  const leave = (e) => { e?.preventDefault(); if (window.parent !== window) window.parent.postMessage({ type: "close-practice" }, location.origin); else location.replace("./"); };
  $("exitLink").addEventListener("click", leave);
  const pill = document.createElement("button");
  pill.className = "pill practice-leave";
  pill.type = "button";
  pill.textContent = "↩ leave practice";
  pill.addEventListener("click", leave);
  $("viewGm").parentElement.appendChild(pill);
  // The practice-only hallucination (Jason, 2026-12-15: "Add the scarecrow hallucination to practice mode"; approved
  // on scarecrow-preview.html). The home screen behind this frame keeps the hallucination clock: when one comes due
  // while practising, it calls this. true: it started.
  // A hit on the Training Dummy: the home screen plays a scarecrow that was picked away from practice.
  combat.on((event) => { if (event.type === "damage" && event.targetId === PRACTICE_RULES.dummyId && event.amount > 0) window.vectorOnDummyHit?.(); });
  window.vectorScarecrow = ({ noFlash = false } = {}) => {
    const tok = (id) => document.querySelector(`#map .token[data-unit="${CSS.escape(String(id))}"]`);
    const dummy = tok(PRACTICE_RULES.dummyId), mine = tok(me);
    if (!dummy || !mine || scarecrowShowing()) return false;
    scarecrowAttack(dummy, mine, { noFlash, stage: document.body }).catch((e) => console.warn("scarecrow", e));
    return true;
  };
}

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

// NPC gear and Threshold (Jason, 2026-12-08: "If that character is in the middle of combat, it's updated (no additional
// option in the combat menu, only the GMs NPC tab.)"). Saving an NPC in the NPCs tab (the GM Menu frame here, or another
// tab) writes the library; every copy of that NPC in this fight takes the new gear and Threshold. Damage stays*. If they
// held the old weapon, they hold the new one when their hands allow*. Quietly: nothing in the fight log*.
if (ENCOUNTER) addEventListener("storage", (e) => {
  if (e.key !== "vector.npcs" || guest) return;
  let list;
  try { list = JSON.parse(e.newValue || "[]"); } catch { return; }
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const unit of combat.state.units) {
    const t = unit.character.npcTemplate && list.find((x) => x?.id === unit.character.npcTemplate);
    if (!t) continue;
    const { weaponFrom, weaponTo } = applyNpcGear(unit.character, t);
    if (weaponFrom && (unit.hands || []).includes(weaponFrom)) {
      unit.hands = unit.hands.filter((u) => u !== weaponFrom);
      const g = weaponTo && combat.gun(unit, weaponTo);
      if (g && combat.freeHands(unit) >= (g.weapon.hands || 1)) unit.hands.push(weaponTo);
    }
    changed = true;
  }
  if (changed) app.sig = "";
});

typeLogo();
if (!WATCH_CODE) startHallucinations(); // Ghost Eyes hallucinations: this player's own device only (ui/hallucinations.js)
startAttributeTinting(); // colour every Attribute mention (STR, DEX, ...) in its card colour
if (!savedFight) combat.log(WATCH_CODE // (a fight carried on after a refresh already has its first line)
  ? "Watching. Waiting for the GM's fight."
  : roomCode
  ? "Connected. Waiting for the GM."
  : PRACTICE
    ? "Practice: hit the Training Dummy as much as you like. Nothing is used up."
    : ENCOUNTER
    ? `Encounter: ${combat.state.units.length} fighters. GM: drag fighters to any hex, then Begin Combat.`
    : "VECTOR naked combat playtest. GM: drag fighters to any hex, then Begin Combat.", { kind: "system" });
requestAnimationFrame(frame);

// Exposed for debugging in the browser console.
window.vector = { combat, app, map, roller, CONFIG, ATTRIBUTES, host, get guest() { return guest; } };

mountTurnPhone();
