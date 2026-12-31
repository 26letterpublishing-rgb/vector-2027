// Game room lobby (main menu). Like the duel room, the GM's device is in
// charge: it keeps the roster of characters (saved in the GM browser's
// localStorage) and builds each character from the player's choices with
// the rules engine, so a player can't send a made-up sheet.
//
// Player -> GM   { type: "create", choices: { name, race, className, skills, sprite, color, profile } }
//                { type: "check-result", id, results }
// GM -> players  { type: "lobby", players, characters }
//                { type: "created" } | { type: "error", text }
//                { type: "encounter-start" }         go to the fight screen
//                { type: "check", check }            the GM asks for a roll
//                { type: "gift", kind, amount, text } the GM gave you something
//                { type: "message", text }           a message from the GM
import { SECRET, logoStep } from "../engine/secretballs.js";
import { moonTick } from "../engine/moon.js";
import { notePool, poolOf, returnLocks, useGoldenToken } from "../engine/tokenpool.js";
import { addAward, ballsFor, recentOffers, rememberReroll, rollOffer } from "../engine/milestoneoffers.js";
import { giveAttributeAwards } from "../engine/attrawards.js";
import { timeoutSignal, watchStream } from "./watchdog.js";
import { keepForPlayer, playerGot, unconfirmed, firstTime, dropFiles, outboxKey } from "./outbox.js"; // messages and cards a phone missed
import { passInsightGate } from "../engine/insight.js";
import { raceName, applyRaceStart, shapeshift, SHAPESHIFT_RACE, createCharacter, validateChoices, upgradeClassName, upgradeSkills, upgradeSkillName, colorOwner, spriteOwner, freeSprite, ownSprite } from "../engine/creation.js";
import { useCoinFlip, coinTotal, coinReverence, SUPERIOR_COST, REVERED_COST, superiorMilestoneN, luckSnowball, checkBonus, drawWithLocks, applyMilestoneMarks, notePassed, abilityInfo, replayRun, newDiceRun, checkOwners, addThrow, ownsAbility, rerollOptions, wellRoundedXp, milestoneXp, drawAbilities, lottery } from "../engine/abilities.js";
import { ATTRIBUTES, EVERY_SKILL, CONFIG } from "../engine/config.js";
import { checkVerdict, checkTotal } from "../engine/dice.js";
import { unlockForSession, resilienceIsWil } from "../engine/attrunlock.js";
import { attributeRating, attributeDice, skillLevel, skillForRolls, corePenalty, restoreFighter, rollingDice, exertionMax, growExertion } from "../engine/rules.js";
import { buy, addBigDice, growRandomDie } from "../engine/advancement.js";
import { firstArrival, cleanHeldId, newHeldId } from "./held.js"; // held changes (a phone that couldn't reach the GM)
const HELD_WAIT_MS = 4000; // no answer from the GM's computer in this long: the phone does it itself*
import { cleanCharacter } from "../engine/charfile.js";
import { countPoolWait } from "../engine/poolballs.js";
import { gameDate, isBirthday, cleanStartDate, CLOCK_KEY, newClock, loadClock, saveClock, clockMs, clockView, viewMs, realViewMs, isRunning, beatClock, beginSession, pauseClock, resumeClock, passTime } from "../engine/playclock.js";
import { cleanLore, releaseLore, sessionsOver } from "../engine/lorevideos.js";
import { streamSettings, saveStreamPlayers, setStreamId, streamShow, setStreamShow } from "../engine/streamlayout.js";
import { refreshArmorStats, sellItem, discardItem, BIRTHDAY_DISCOUNT, placeOrder, deliverDue, wearItem, primeBill, primeAction, attachTo, detachFrom, repairItem } from "../engine/shop.js";
import { drawWeapons, stockKey, readStock, shopView } from "../engine/weaponlottery.js";
import { cleanStory, findKeyword, applyKeywordEffects, effectSwitches } from "../engine/story.js";
import { setSwitch, switchName, cleanSwitchAction } from "../engine/switches.js";
import { setupKey, cleanSetup, classicSetup, setupError, applyStart } from "../engine/roomsetup.js";
import { cleanAnswers, answersError, answerSkills, writeBackstory, classLine, cleanBackstory } from "../engine/backstory.js";
const storyKey = (code) => `vector.story.${code}`;
const inboxKey = (code) => `vector.inbox.${code}`;
const bdayKey = (code) => `vector.bdays.${code}`; // birthday notes already sent: "year:birthdayPid:toPid"
export const birthdayNote = (name, daysAgo = 0) => (daysAgo ? `You missed ${name}'s birthday, ${daysAgo} day${daysAgo === 1 ? "" : "s"} ago.` : `Today is ${name}'s birthday.`);
export const BIRTHDAY_LATE_DAYS = 14;
const netKey = (code) => `vector.netroom.${code}`;
const checksKey = (code) => `vector.checks.${code}`; // checks sent out, and the last results
const loadsKey = (code) => `vector.loads.${code}`; // saved characters waiting for the GM's yes
const RETRY_MS = [3000, 8000, 20000, 45000]; // *a check or message that couldn't be sent
const CHECKS_KEPT = 30, CHECK_WAITS = 12 * 3600e3; // *a check nobody rolled is forgotten after 12 hours
const loreRoomKey = (code) => `vector.lore.${code}`; // Lore Videos
import { NET_RULES, cleanNetRoom, cleanWords, networkTick, playerTasksView, claimTask, dismissTask, abandonTask, finishTask, approveTask, payText, rejectTask, makeRequest, gmRequest, answerPrice, gmTaskError, queueTask, chainNext, endChain, giveRandomTask, wordsReady, APOLOGY } from "../engine/networktasks.js";
import { inboxEntry, cleanInbox, addToInbox, stillWaiting, unreadCount, FILE_MAX, fileKind } from "../engine/inbox.js";
import { aftermarketRolls } from "../engine/aftermarket.js"; // Black Courier: Aftermarket (the whole party's purchases)
import { dealerSignals } from "../engine/dealersignal.js"; // Signal Hunter: Signal to Noise
import { BM_RULES, bmItem, bmPool, bmReached, giveYomi, placeBmOrder, bmOrder, scheduleDrop, dueDrops, receiveBmOrder, glyph, cleanBmRoom, bmNewSession, bmState, bmRotate, bmLeave, bmDealer, bmInsight, burnDealer, removeDealer, bringBackDealer, cheatChance, setOutcome, exposeFake, bmPlayerOrders, bmPlayerRoom, BM_OUTCOMES } from "../engine/blackmarket.js";
import { useItem, undoUse, undoBlocked, rechargeItems, COUPON_DISCOUNT } from "../engine/itemuse.js";
import { mandelaSwap } from "../engine/mandela.js";
import { fenceItem, exchange } from "../engine/courier.js";
import { skillFamily } from "../engine/creation.js";
import { REST_RULES, canRest, restText, applyRest, restSummary } from "../engine/rest.js";
import { ghostIntel, hallucinates, hasGhostEyes, fadePenalty } from "../engine/hallucinations.js"; // Ghost Eyes hallucinations (2026-12-06)
import { ECLIPSE, SOLAR_ECLIPSE, eclipseTargets } from "../engine/eclipse.js";
import { READ_RECEIPTS, LEAKED_SCRIPT, shUses, startReadReceipts, readReceiptsActive, hackedThreads, canLeakScript, useLeakScript, scriptPatch, leakReadable } from "../engine/signalhunter.js"; // Signal Hunter hacks (2026-12-07)
import { hostCheckTricks, offerInverts, invertCheck } from "../engine/dicetricks.js"; // Dice tricks (2026-12-07)
import { armExtraDie, replayExtra } from "../engine/extradie.js"; // #76 the extra die (2026-12-21)
import { EIGHT, MAGIC_8, cleanEightRoom, eightAward, eightOn, revCost, revGain, spreadEight } from "../engine/magic8.js"; // the Magic 8 Ball
import { earthHeal } from "../engine/earth.js"; // Earth: heals between fights too
import { BALL_12, BALL_15, POOL, cleanPoolRoom, fameOn, lockNetwork, ownsBall, spreadPool, checkLuck } from "../engine/poolballs.js"; // the other pool balls
import { spendReverence as spendRev, armRevGlitch, lastAuto } from "../engine/revglitch.js"; // #68 the Reverence glitch (2026-12-16)
import { applyWheelPrize } from "../engine/misfortune.js"; // #75 the wheel of misfortune (2026-12-21)
import { applyMazePrize } from "../engine/maze096.js"; // #89 the 096 maze (2026-12-22)
import { applyHello } from "../engine/hello.js";
import { applyEscapePrize } from "../engine/escape.js"; // #87 Escape the Network (2026-12-22)
import { giveThing, NPC } from "../engine/give.js"; // Give (Charm 5)
import { applyClawPrize, gainAbility } from "../engine/clawprize.js"; // #80 the claw machine (2026-12-21)
const poolKey = (code) => `vector.pool.${code}`; // 15 Minutes of Fame and the 12 Ball's next die
const eightKey = (code) => `vector.eight.${code}`; // the Magic 8 Ball's awards this session
const SKULL_BITE = "The flaming skull bites you"; // the start of #47's GM Inbox line (ui/hallucinations.js)
import { awardDrone, repairDrones } from "../engine/drones.js"; // Drone Shepherd
import { teachAtMilestone } from "../engine/teaching.js"; // Mentor (Teaching)

// Requests a player can send to the GM's inbox (approve / deny). Each action:
// { label, approve(host, playerId, request) → text sent back to the player }.
// Empty until resting exists (Jason, 2026-11-29: "players will be able to
// request a rest ... Approving it will auto-pass time").
// What the player's full-screen Network card needs (ui/netachievement.js): the task's full text and its Karma.
// How full a character's HP and Exertion are (0–1), for the GM award cards (ui/giftcards.js). shift: HP marks to add.
const hpBars = (c, shift = 0) => {
  const max = CONFIG.coreMarks + CONFIG.stabilityMarks;
  const hp = Math.max(0, Math.min(max, (c.hp?.core || 0) + Math.max(0, c.hp?.stability || 0) + shift));
  const ex = c.exertion?.max ? Math.max(0, Math.min(1, (c.exertion.current || 0) / c.exertion.max)) : 1;
  return [hp / max, ex];
};
export const netResult = (result, t, reason = "") => ({ result, task: t.text || t.teaser || "", karma: Number(t.karma) || 0, ...(t.yomi != null ? { yomi: Number(t.yomi) || 0 } : {}), ...(reason ? { reason } : {}) });
export const REQUEST_ACTIONS = {
  // Rest (Jason, 2026-11-29): approving it passes the time and rests EVERY
  // player character (engine/rest.js).
  // The Network (Jason, 2026-12-05): a player finished a task; approving pays it (engine/networktasks.js).
  "net-task": {
    approve: (host, playerId, request) => host.netApprove(playerId, request.taskId),
    deny: (host, playerId, request) => host.netReject(playerId, request.taskId),
    reply: (approve, request, extra) => (approve ? extra : `Not verified: ${request.label.replace(/^(Network|Black Market) task: /, "")}`),
  },
  rest: {
    check: (host, playerId, message) => (REST_RULES.hours.includes(Number(message.hours)) && canRest(host.characters[playerId]) ? { hours: Number(message.hours) } : null),
    label: ({ hours }) => `Rest for ${hours} hour${hours === 1 ? "" : "s"} (everyone: ${restText(hours)})`,
    approve: (host, playerId, request) => host.rest(request.hours, request),
  },
};
import { runFetch, listNames } from "../engine/couriertricks.js"; // Drone Shepherd: Fetch
import { addRecord } from "../engine/record.js";
import { topDamageKey, cleanTopDamage } from "../engine/topdamage.js";
import { gravesKey, cleanGraves, addGrave, graveOf, markDeath } from "../engine/graves.js"; // the party's dead (the graveyard)
import { growRating } from "../engine/networkgrowth.js";
import { NETWORK_STATS, newNetwork, cleanProfile, hashSeed, clampScore, clampRating, sessionRise, milestoneRise, upgradeNetwork, playerNetworkView, CREDIT_START, clampCredit, creditTick } from "../engine/network.js";

// Reverence (from Spaceship Architect): a player meta-currency. Spend 2 to
// reroll a roll. It stays off a player's sheet until the GM awards the first
// point. NPCs/the GM never get it.
// "Restore" (HP and Exertion to full) is the GM's stand-in until resting
// exists (Jason, 2026-11-28: resting will refill them; they carry over
// between fights).
// Milestone (Jason, 2026-12-15: "Add Milestone as its own option in the list"): a Milestone of the player's own, like a
// Keyword's (three Abilities or the XP); Amount = how many (up to GIFT_MILESTONE_MAX).
export const GIFT_KINDS = ["XP", "Karma", "Yomi", "Reverence", "Milestone", "Restore", "Item", "Award"];
export const GIFT_MILESTONE_MAX = 10;
export const REVERENCE_MAX = 10;

// The server didn't answer at all (Jason, 2026-12-04: "Couldn't create a room: Failed to fetch" after the server's
// window was closed): say so plainly. Played on this computer or the local network, the server is the GM's window.
export function serverDownText() {
  const local = typeof location !== "undefined" && /^(localhost|127.|10.|192.168.|172.(1[6-9]|2d|3[01]).|[::1])/.test(location.hostname);
  return local
    ? "The game's server isn't running. On the GM's computer, start it again (its window may have been closed), then try once more."
    : "The server isn't answering. It may be restarting; try again in a minute.";
}
async function post(url, body) {
  let response;
  try { response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...timeoutSignal() }); }
  catch { throw Object.assign(new Error(serverDownText()), { offline: true }); }
  const data = await response.json().catch(() => ({}));
  // The status goes with the error (409: the GM's computer isn't connected): a held change is then kept, not dropped
  // (Jason, 2026-12-15: "There are a ton of things the players get stuck at while the GM connection is lost").
  if (!response.ok) throw Object.assign(new Error(data.error || `HTTP ${response.status}`), { status: response.status });
  return data;
}

const HOST_KEY = "vector.host";
const LAST_HOSTED_KEY = "vector.lastHostedRoom";
const rosterKey = (code) => `vector.roster.${code}`;

// A new character from a player's choices and the room's setup. The GM's computer does this (the
// real one); a phone that can't reach it does the same to its own copy so creation never waits
// (Jason, 2026-12-11), and the GM's computer builds it again when the held Create arrives.
// Returns { character } or { error }.
// built: the phone already went home with this character, so a color someone took meanwhile is changed a little*
// instead of refusing it (the character was lost).
export function buildRoomCharacter(playerId, rawChoices, setup, others = [], { built = false } = {}) {
  if (!setup) return { error: "The GM is still setting up the campaign. Try again in a moment." };
  let choices = { ...(rawChoices || {}) };
  if (!setup.races.includes(choices.race)) return { error: "That Race isn't allowed in this campaign." };
  // Backstory questions (engine/backstory.js): the answers decide the name,
  // birthday, four Skills and part of the Network ID; the story itself is
  // written from the answers, never taken as text from the player's device.
  let backstory = null;
  if (setup.backstory !== "unused" && choices.answers) {
    const answers = cleanAnswers(choices.answers);
    const problem = answersError(answers, setup, raceName(choices.race));
    if (problem) return { error: `Backstory: ${problem}` };
    const profile = { ...(choices.profile || {}), aliases: answers.nickname, sex: answers.sex, age: String(answers.age) };
    choices = { ...choices, name: answers.name, birthday: answers.birthday, skills: answerSkills(answers), profile };
    backstory = cleanBackstory(`${writeBackstory(answers, setup, raceName(choices.race))}\n\n${classLine(answers.name, choices.className)}`);
  } else if (setup.backstory === "mandatory") return { error: "This campaign needs the backstory questions answered." };
  const error = validateChoices(choices);
  if (error) return { error };
  let owner = colorOwner(others, choices.color);
  for (let i = 1; built && owner && i <= 40; i += 1) {
    const n = parseInt(String(choices.color).slice(1), 16), near = (shift, by) => { const v = (n >> shift) & 255; return (v > 127 ? v - by : v + by).toString(16).padStart(2, "0"); };
    const color = `#${near(16, i * 3)}${near(8, i * 3)}${near(0, i * 3)}`;
    if (!colorOwner(others, color)) { choices = { ...choices, color }; owner = null; }
  }
  if (owner) return { error: `${owner} already has that Color ID. Go back and pick another.` };
  // The same for the character icon (Jason, 2026-12-23). Already home with it: another icon instead of a refusal.
  if (built) choices = { ...choices, sprite: freeSprite(others, choices.sprite) };
  const wearer = spriteOwner(others, choices.sprite);
  if (wearer && !built) return { error: `${wearer} already has that icon. Pick another.` };
  const character = createCharacter({ ...choices, id: `pc-${String(playerId).slice(0, 8)}` });
  // Made on the phone first (held): keep that moment, so the unlock cards it already showed stay shown.
  const made = Date.parse(choices.created || "");
  if (Number.isFinite(made) && Math.abs(Date.now() - made) < 30 * 864e5) character.created = new Date(made).toISOString();
  character.playerId = playerId;
  if (backstory) character.backstory = backstory;
  applyStart(character, setup);
  return { character };
}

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
      if (!this.code) return;
      this.forgetCopies(event.key);
      if (event.key !== rosterKey(this.code) && event.key !== CLOCK_KEY(this.code)) return;
      this.loadRoster();
      if (this.status === "live") this.broadcast();
      this.onChange();
    });
    // Cart Mart deliveries arrive on the play clock: check every second.
    this.clock = newClock();
    setInterval(() => { if (this.code && this.clockOf === this.code) beatClock(this.code, this.clock); }, 1000);
    setInterval(() => { if (this.code && this.status === "live") { this.deliverAll(); this.netTick(); this.eightTick(); this.poolTick(); this.earthTick(); this.moonTick(); this.noteBirthdays(); } }, 1000);
  }

  // ---- Play clock (Begin Session, Pause / Resume, Pass time) ----
  get clockNow() { return clockMs(this.clock); }

  saveClock() {
    saveClock(this.code, this.clock);
    this.clockOf = this.code;
    this.deliverAll();
    this.broadcast();
    this.onChange();
  }

  // ---- Lore Videos (engine/lorevideos.js): the setting, what's released, and what each player has been shown ----
  // Read fresh each time: the GM Menu inside a fight is another page with the same room.
  get lore() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(loreRoomKey(this.code)) || "null"); } catch { /* start over */ }
    return cleanLore(raw, this.clock);
  }
  set lore(value) { try { localStorage.setItem(loreRoomKey(this.code), JSON.stringify(cleanLore(value, this.clock))); } catch { /* storage full or blocked */ } }
  // Stream overlay: how many players' cameras it shows (1-6). An open overlay changes at once.
  sendStream(to) { if (this.code) this.send({ type: "stream", stream: streamSettings() }, to); }
  setStreamPlayers(n) { saveStreamPlayers(n); this.sendStream(); this.onChange(); }
  setStreamId(playerId, on) { setStreamId(playerId, on); this.sendStream(); this.onChange(); } // their ID picture instead of a camera
  setStreamShow(id, on) { setStreamShow(id, on); this.sendStream(); this.onChange(); }
  // Something to play over that player's camera. Only stream overlays get it ("watch"), never players. Nothing private may go
  // in: no GM notes, task words, gift notes or a secret Difficulty.
  streamEvent(feature, playerId, event) {
    if (this.code && streamShow()[feature]) this.send({ type: "stream-event", playerId, ...event }, "watch");
  }
  // Secret Difficulty (2026-12-18): while on, checks the GM sends show neither the players nor the stream the number.
  get secretDc() { try { return localStorage.getItem(`vector.secretDc.${this.code}`) === "1"; } catch { return false; } }
  set secretDc(on) { try { localStorage.setItem(`vector.secretDc.${this.code}`, on ? "1" : "0"); } catch { /* storage blocked */ } this.onChange(); }
  setLore(change) { this.lore = { ...this.lore, ...change }; this.broadcast(); this.onChange(); }
  releaseLore(what) { this.lore = releaseLore(this.lore, what, { clock: this.clock, milestones: this.milestones }); }

  // Begin Session N: the clock runs, and every PC's Vector Score drops and
  // Credit Score moves (what "New session" did). Returns { session, drops }.
  beginSession() {
    const session = beginSession(this.clock);
    this.releaseLore("begin");
    // Every odd Session but the first unlocks a hidden Attribute for everyone (Jason, 2026-12-23; engine/attrunlock.js).
    const unlocked = {};
    for (const c of Object.values(this.characters)) { const key = unlockForSession(c, session); if (key) unlocked[c.name] = key; }
    const drops = this.newSession();
    // A session passed: Insight layers the characters' INT has reached open up (Jason, 2026-12-11).
    for (const c of Object.values(this.characters)) passInsightGate(c);
    this.saveClock();
    return { session, drops, unlocked };
  }

  // Set the session number back (Jason, 2026-12-14: for a session begun by mistake). Only the number changes;
  // what Begin Session did (scores, Insight, lore) stays. Session 0 = before the first session (clock paused).
  setSession(n) {
    const now = this.clock.session || 0;
    const to = Math.max(0, Math.min(now, Math.floor(Number(n) || 0)));
    if (to === now) return now;
    this.clock.session = to;
    this.clock.ended = Math.min(this.clock.ended || 0, to);
    delete this.clock.over;
    if (!to && isRunning(this.clock)) pauseClock(this.clock);
    this.saveClock();
    return to;
  }

  // The in-game date the campaign starts on (Settings).
  setStartDate(iso) {
    this.clock.startDate = cleanStartDate(iso);
    this.saveClock();
    return this.clock.startDate;
  }

  toggleClock() {
    if (isRunning(this.clock)) pauseClock(this.clock); else resumeClock(this.clock);
    this.saveClock();
  }

  // End Session (Jason, 2026-12-04): the clock pauses, and pictures and PDFs sent as "auto-delete" leave
  // every inbox (the GM's, the players', and the server's copy). Returns how many were cleared.
  endSession() {
    if (isRunning(this.clock)) pauseClock(this.clock);
    this.clock.ended = this.clock.session || 0;
    this.clock.over = true;
    this.releaseLore("end");
    const auto = this.inbox.filter((e) => e.file?.keep === "auto");
    if (auto.length) {
      this.inbox = this.inbox.filter((e) => e.file?.keep !== "auto");
      dropFiles(this.code, auto.map((e) => e.file.id)); // and never send them again
      post(`/api/room/${this.code}/file-delete`, { token: this.token, ids: auto.map((e) => e.file.id) }).catch(() => {});
    }
    this.send({ type: "clear-auto" });
    this.saveClock();
    return auto.length;
  }

  passTime(ms, label = "") {
    passTime(this.clock, ms);
    this.saveClock();
    this.netTick(); // The Network catches up at once (new tasks, timers run out)
    if (label) for (const p of this.players) this.send({ type: "message", text: `Time passes: ${label}.` }, p.id);
  }

  // ---- Campaign setup (engine/roomsetup.js): asked once, then locked ----
  // null until the GM confirms it. A room that already has characters (made
  // before the setup existed) keeps the classic creation.
  get setup() {
    try {
      const saved = cleanSetup(JSON.parse(localStorage.getItem(setupKey(this.code)) || "null"));
      if (saved?.locked) return saved;
    } catch { /* fall through */ }
    if (Object.keys(this.characters || {}).length) { const s = classicSetup(); this.setup = s; return s; }
    return null;
  }
  set setup(value) { const s = cleanSetup(value); if (s) this.keep(setupKey(this.code), JSON.stringify(s)); }
  // The GM confirms the setup: it's locked, and session 1's date becomes the
  // play clock's start date.
  confirmSetup(draft) {
    if (this.setup) return "The setup is already locked.";
    const s = cleanSetup(draft);
    const error = setupError(s);
    if (error) return error;
    this.setup = { ...s, locked: true };
    this.clock.startDate = s.date;
    this.saveClock(); // also tells the players
    return null;
  }

  // A player's edited backstory (Network Profile).
  setBackstory(playerId, text) {
    const c = this.characters[playerId];
    if (!c) return;
    c.backstory = cleanBackstory(text);
    this.save();
    this.broadcast();
    this.onChange();
  }

  // ---- Cart Mart ----
  // The view of a character a player's device gets.
  // shopStock / shopNew: the weapons this campaign's Cart Mart sells, and
  // the ones the latest Milestone added (the "NEW" sticker).
  // The Network's tasks: what isn't live yet, and an unclaimed task's details, stay on the GM's computer.
  // Black Market: no outcomes, no fakes, and a dealer's honesty only once the player knows it.
  playerView(c) { return { ...c, network: playerNetworkView(c.network), ...shopView(this.weaponStock), blackMarket: this.bmUnlocked, netTasks: undefined, netSeen: undefined, netRequest: undefined, shUses: undefined, net: playerTasksView(c, this.clockNow, this.net?.chains), ...this.bmView(c), ghost: this.ghostView(c), superiorUsed: c.superiorSession != null && c.superiorSession === this.bmRoom?.session, eightUsed: c.eightSession != null && c.eightSession === this.bmRoom?.session, fameUsed: c.fameSession != null && c.fameSession === this.bmRoom?.session }; }
  // Ghost Eyes (2026-12-06): real hidden information for the true hallucinations, only on a Ghost-Eyed player's device.
  ghostView(c) { return ghostIntel(c, { honesty: (n) => bmDealer(n)?.honesty || "", story: this.story }); }
  // The Newbie Room (Jason, 2026-12-16): marked on the GM's computer, told to the players (hallucination testing).
  get newbie() { try { return localStorage.getItem(`vector.newbieRoom.${this.code}`) === "1"; } catch { return false; } }
  set newbie(on) { try { localStorage.setItem(`vector.newbieRoom.${this.code}`, on ? "1" : "0"); } catch { /* storage blocked */ } }
  bmView(c) {
    const room = this.bmRoom;
    const known = {};
    for (const name of new Set([...Object.keys(c.bm?.reads || {}).filter((n) => c.bm.reads[n].ok), ...Object.keys(c.bm?.known || {})])) {
      const d = bmDealer(name);
      if (d) known[name] = { honesty: d.honesty, cheat: Math.round(cheatChance(c, name)) };
    }
    return { items: (c.items || []).map(({ fake, ...i }) => i), bmOrders: bmPlayerOrders(c.bmOrders), bmRoom: bmPlayerRoom(room), bmKnown: known, bmSignals: dealerSignals(c, room) };
  }

  // ---- The Black Market (Jason, 2026-12-01; engine/blackmarket.js) ----
  get bmKey() { return `vector.blackmarket.${this.code}`; }
  get bmUnlocked() { return localStorage.getItem(this.bmKey) === "1"; }
  set bmUnlocked(on) { if (on) this.keep(this.bmKey, "1"); else localStorage.removeItem(this.bmKey); }
  get bmPool() { return bmPool(this.characters, this.milestones); }
  // Dealers online this session, their Insight difficulties, burned names (per room).
  get bmRoom() {
    if (!this._bmRoom || this._bmRoomCode !== this.code) {
      try { this._bmRoom = cleanBmRoom(JSON.parse(localStorage.getItem(`vector.bmroom.${this.code}`) || "null")); } catch { this._bmRoom = cleanBmRoom(null); }
      this._bmRoomCode = this.code;
      this.saveBmRoom();
    }
    this._bmRoom.milestones = this.milestones; // Mechs are listed from Milestone 9
    return this._bmRoom;
  }
  saveBmRoom() { this.keep(`vector.bmroom.${this.code}`, JSON.stringify(this._bmRoom)); }
  bmShopUpdate(playerId) {
    const c = this.characters[playerId];
    if (c) this.send({ type: "shop-update", character: this.playerView(c) }, playerId);
  }
  // The player opened the Black Market: time away changes listings; closing starts the clock again.
  bmOpen(playerId) {
    const c = this.characters[playerId];
    if (!c || !this.bmUnlocked) return;
    bmRotate(c, this.bmRoom, this.clockNow);
    this.save();
    this.bmShopUpdate(playerId);
  }
  bmClose(playerId) {
    const c = this.characters[playerId];
    if (!c?.bm) return;
    bmLeave(c, this.clockNow);
    this.save();
  }
  // Insight on a dealer (Jason, 2026-12-06): the standard check, once per dealer per session.
  bmInsightAsk(playerId, dealer, attr) {
    const c = this.characters[playerId];
    const room = this.bmRoom;
    if (!c || !this.bmUnlocked || !room.online.includes(dealer) || !["INT", "PER"].includes(attr)) return;
    bmState(c, room, this.clockNow);
    if (c.bm.reads[dealer]) return this.send({ type: "shop-error", text: "You've already read that dealer this session." }, playerId);
    if ((this.checks || []).some((k) => k.playerId === playerId && k.insight === dealer && k.status === "waiting")) return;
    this.sendCheck(playerId, { attr, skill: attr === "INT" ? "Psychology" : "Intuition", dc: room.difficulty[dealer].total, text: `Insight: read @${dealer} before you buy.`, self: true, insight: dealer });
  }
  bmBurn(playerId, dealer) {
    const c = this.characters[playerId];
    if (!c || !(c.bmOrders || []).some((o) => o.dealer === dealer && o.scam)) return;
    if (!burnDealer(this.bmRoom, dealer)) return;
    this.saveBmRoom();
    this.toInbox({ from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text: `Marked @${dealer} burned on the Black Market. Everyone sees a warning by that name.` });
    for (const pid of Object.keys(this.characters)) this.bmShopUpdate(pid);
    this.save();
    this.onChange();
  }
  // GM Settings, Black Market dealers (Jason, 2026-12-28): gone for the rest of the campaign, or back in the draw.
  bmRemoveDealer(name) {
    if (!removeDealer(this.bmRoom, name)) return false;
    // Their listings move to someone who is online, so the price on a player's screen is the price they pay.
    for (const c of Object.values(this.characters)) if (c.bm) bmState(c, this.bmRoom, this.clockNow);
    this.saveBmRoom();
    this.save();
    for (const pid of Object.keys(this.characters)) this.bmShopUpdate(pid);
    this.onChange();
    return true;
  }
  bmBringBackDealer(name) {
    if (!bringBackDealer(this.bmRoom, name)) return false;
    this.saveBmRoom();
    this.onChange();
    return true;
  }
  // ---- Using items (Jason, 2026-12-06; engine/itemuse.js) ----
  // The GM's computer applies it, keeps it in the Inbox (already read, with
  // Undo) and shows the GM a small card (automatic items) or the standard
  // popup (roleplay items, and every counterfeit).
  useItem(playerId, { index, name, target, choice }) {
    const c = this.characters[playerId];
    if (!c) return;
    const result = useItem({ party: this.characters, userId: playerId, index: Math.floor(Number(index)), name: String(name || ""), target: target ? String(target) : null, choice: choice == null ? null : String(choice), session: this.bmRoom.session, online: this.bmRoom.online });
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    if (result.counterfeit) exposeFake(c, result.item);
    const who = result.use.before && target && target !== playerId ? this.characters[target]?.name : "";
    const text = `${c.name} used ${result.item.name}${who ? ` on ${who}` : ""}. ${result.text}`;
    this.toInbox({ kind: "item-use", from: playerId, fromName: c.name, to: "gm", toName: "GM", text, unread: false, use: result.use });
    this.save();
    const touched = new Set([playerId, ...Object.keys(result.use.before || {})]);
    for (const pid of touched) if (this.characters[pid]) this.send({ type: "shop-update", character: this.playerView(this.characters[pid]) }, pid);
    this.send({ type: "item-used", name: result.item.name, text: result.text, counterfeit: Boolean(result.counterfeit) }, playerId);
    // Healed by someone else: they hear about it.
    if (target && target !== playerId && this.characters[target] && !result.counterfeit) this.send({ type: "message", from: "gm", text: `${c.name} used a ${result.item.name} on you. ${result.text}` }, target);
    this.broadcast();
    this.onItemUse?.({ name: c.name, item: result.item, text: result.text, kind: result.counterfeit ? "counterfeit" : result.rule.kind });
    this.onChange();
  }
  // Give (Charm 5; Jason, 2026-12-23; engine/give.js): an item, Karma or Yomi to another PC or an NPC, at once. Never while a
  // fight runs (the fight page keeps its own copy of everyone's gear). The other PC and the GM hear about it in their inboxes.
  playerGive(playerId, { what, index, name, amount, to }) {
    if (!this.characters[playerId]) return;
    const target = String(to || "");
    const result = this.embedded ? { ok: false, error: "You can give things away once the fight is over." }
      : giveThing({ party: this.characters, from: playerId, to: target, what: String(what || ""), index, name: String(name || ""), amount });
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    this.save();
    const npc = target === NPC;
    this.toInbox({ from: playerId, fromName: result.from, to: "gm", toName: "GM", text: `${result.from} gave ${result.thing} to ${npc ? "an NPC" : result.to}.` });
    for (const pid of npc ? [playerId] : [playerId, target]) this.send({ type: "shop-update", character: this.playerView(this.characters[pid]) }, pid);
    this.send({ type: "item-used", name: "Give", title: "Given", text: `You gave ${result.thing} to ${npc ? "an NPC" : result.to}.`, counterfeit: false }, playerId);
    if (!npc) this.send({ type: "message", from: "player", who: result.from, text: `${result.from} gave you ${result.thing}.` }, target);
    this.broadcast();
    this.onChange();
  }
  // Fence and Exchange Rate (Black Courier; engine/courier.js).
  courier(playerId, { op, index, name, dir }) {
    const c = this.characters[playerId];
    if (!c) return;
    const result = op === "fence" ? fenceItem(c, Math.floor(Number(index)), name == null ? null : String(name)) : op === "exchange" ? exchange(c, String(dir || ""), 1) : { ok: false, error: "Unknown." };
    if (!result.ok) { if (result.fake) this.save(); return this.send({ type: "shop-error", text: result.error }, playerId); }
    const text = op === "fence" ? `Sold the ${result.name} for ${result.yomi} Yomi.` : result.text;
    this.toInbox({ from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name}: ${op === "fence" ? "Fence" : "Exchange Rate"}. ${text}`, unread: false });
    this.save();
    this.send({ type: "shop-update", character: this.playerView(c) }, playerId);
    this.send({ type: "item-used", name: op === "fence" ? "Fence" : "Exchange Rate", text, counterfeit: false }, playerId);
    this.broadcast();
    this.onChange();
  }
  // Shapeshift (Draco Prime's Race starting Ability, Jason 2026-12-07): a new character icon, any time.
  shapeshift(playerId, sprite) {
    const c = this.characters[playerId];
    if (!c) return;
    if (c.race !== SHAPESHIFT_RACE) return this.send({ type: "shop-error", text: "Only a Draco Prime can shapeshift." }, playerId);
    if (!shapeshift(c, sprite)) return this.send({ type: "shop-error", text: "That look isn't available." }, playerId);
    this.save();
    this.send({ type: "shop-update", character: this.playerView(c) }, playerId);
    this.broadcast();
    this.onChange();
  }
  // Mandela Catalog (Ghost Eyes): an item changes into another (engine/mandela.js).
  mandela(playerId, { index, name }) {
    const c = this.characters[playerId];
    const i = Math.floor(Number(index));
    if (!c || c.items?.[i]?.name !== String(name || "")) return this.send({ type: "shop-error", text: "That item isn't there any more." }, playerId);
    const result = mandelaSwap(c, i, { session: this.bmRoom.session, stock: new Set(shopView(this.weaponStock).shopStock) });
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    this.toInbox({ from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} used Mandela Catalog: their ${result.from} was always a ${result.to}.`, unread: false });
    this.save();
    this.send({ type: "shop-update", character: this.playerView(c) }, playerId);
    this.send({ type: "item-used", name: "Mandela Catalog", text: `Your ${result.from} was always a ${result.to}.`, counterfeit: false }, playerId);
    this.broadcast();
    this.onChange();
  }
  // The GM undoes a use (a misclick): the item and the numbers go back.
  undoBlocked(entryId) { return undoBlocked(this.characters, this.inbox.find((e) => e.id === entryId)?.use); }
  undoItemUse(entryId) {
    const entry = this.inbox.find((e) => e.id === entryId && e.kind === "item-use" && e.use && !e.use.undone);
    if (!entry || !undoUse(this.characters, entry.use)) return false;
    this.inbox = [...this.inbox];
    this.save();
    const pid = entry.use.playerId;
    for (const p of new Set([pid, ...Object.keys(entry.use.before || {})])) this.bmShopUpdate(p);
    this.send({ type: "message", from: "gm", text: `The GM undid your ${entry.use.item.name}. You have it back.` }, pid);
    this.broadcast();
    this.onChange();
    return true;
  }
  // Kill Agent Alarm (Jason, 2026-12-06): the GM sets it off on a player's phone.
  killAgentAlarm(playerId) {
    const c = this.characters[playerId];
    if (!c || !(c.items || []).some((i) => i.blackMarket === "kill-agent-alarm")) return false;
    this.send({ type: "alarm", fake: (c.items || []).filter((i) => i.blackMarket === "kill-agent-alarm").every((i) => i.fake) }, playerId);
    return true;
  }

  // The GM changes what happens with an order (before it's received).
  bmSetOutcome(entryId, outcome) {
    const entry = this.inbox.find((e) => e.id === entryId && e.drop);
    const order = entry && bmOrder(this.characters[entry.drop.playerId], entry.drop.orderId);
    if (!order || !setOutcome(order, outcome, this.characters[entry.drop.playerId])) return false;
    for (const e of this.inbox) if (e.drop?.orderId === order.id) e.drop.outcome = outcome;
    this.inbox = [...this.inbox];
    this.save();
    this.onChange();
    return true;
  }
  // Opens for good once the party's points reach the target.
  checkBlackMarket() {
    if (this.bmUnlocked || !bmReached(this.bmPool)) return false;
    this.bmUnlocked = true;
    for (const pid of Object.keys(this.characters)) this.send({ type: "message", from: "gm", text: `${glyph("a new link has opened.")} ßĿΛСҜ МΛЯҜΣΓ :: ${glyph("online")}. (The Black Market is on your Equipment tab.)` }, pid);
    this.toInbox({ from: "gm", fromName: "GM", to: "all", toName: "Everyone", text: "The Black Market is now open for every player." });
    return true;
  }
  bmBuy(playerId, itemId) {
    const c = this.characters[playerId];
    if (!c) return this.send({ type: "shop-error", text: "Make a character first." }, playerId);
    if (!this.bmUnlocked) return this.send({ type: "shop-error", text: "No connection." }, playerId);
    const result = placeBmOrder(c, this.bmRoom, itemId, this.clockNow, Math.random, aftermarketRolls(Object.values(this.characters)));
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    const o = result.order;
    const d = bmDealer(o.dealer);
    this.toInbox(this.dropLine({ from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM" }, o, "schedule"));
    this.save();
    this.send({ type: "shop-update", character: this.playerView(c) }, playerId);
    this.broadcast();
    this.onChange();
  }
  // The GM sets the drop's time and place, and in how many minutes (1d20) the player hears.
  bmSchedule(entryId, fields) {
    const entry = this.inbox.find((e) => e.id === entryId && e.drop?.stage === "schedule");
    const c = entry && this.characters[entry.drop.playerId];
    const order = bmOrder(c, entry?.drop.orderId);
    if (!order) return "That order is gone.";
    if (fields.outcome && BM_OUTCOMES.includes(fields.outcome) && setOutcome(order, fields.outcome, c)) entry.drop.outcome = fields.outcome;
    const result = scheduleDrop(order, fields, this.clockNow);
    if (!result.ok) return result.error;
    Object.assign(entry.drop, { stage: "done", time: order.drop.time, place: order.drop.place, minutes: order.minutes });
    entry.unread = false;
    this.inbox = [...this.inbox];
    this.save();
    this.onChange();
    return "";
  }
  // The GM marks a told drop received: the item goes into the inventory.
  bmReceive(entryId) {
    const entry = this.inbox.find((e) => e.id === entryId && e.drop?.stage === "receive");
    const c = entry && this.characters[entry.drop.playerId];
    const order = bmOrder(c, entry?.drop.orderId);
    if (!order) return false;
    const got = receiveBmOrder(c, order);
    if (!got.ok) return false;
    Object.assign(entry.drop, { stage: "done", outcome: got.outcome });
    entry.unread = false;
    this.inbox = [...this.inbox];
    this.save();
    const pid = entry.drop.playerId;
    if (got.outcome === "ghost") this.send({ type: "message", from: "gm", text: `ßĿΛСҜ МΛЯҜΣΓ :: ${order.name}: Nobody shows. The drop spot is empty. The Yomi is gone.` }, pid);
    else {
      this.send({ type: "gift", kind: "Item", amount: 1, text: order.name }, pid);
      if (got.outcome === "snitch") this.send({ type: "message", from: "gm", text: `ßĿΛСҜ МΛЯҜΣΓ :: You got the ${order.name}. Then someone talked: your Vector Score drops ${got.vectorDrop}%.` }, pid);
    }
    this.send({ type: "shop-update", character: this.playerView(c) }, entry.drop.playerId);
    this.broadcast();
    this.onChange();
    return true;
  }
  // Drops whose 1d20 minutes are up: tell the player, then ask the GM to mark it received.
  tellDrops(now) {
    let any = false;
    for (const [pid, c] of Object.entries(this.characters)) {
      for (const o of dueDrops(c, now)) {
        any = true;
        const says = bmDealer(o.dealer)?.says;
        this.send({ type: "message", from: "gm", text: `ßĿΛСҜ МΛЯҜΣΓ :: ${glyph("drop")} :: ${o.name}: ${o.drop.time}, ${o.drop.place}.${says ? ` @${o.dealer}: "${says}"` : ""}` }, pid);
        this.send({ type: "shop-update", character: this.playerView(c) }, pid);
        this.toInbox(this.dropLine({ from: pid, fromName: this.nameOf(pid), to: "gm", toName: "GM" }, o, "receive"));
      }
    }
    return any;
  }

  // The Story Console (engine/story.js): chapters, Keywords, Quick Checks. One per room.
  get story() {
    if (!this._story || this._storyCode !== this.code) {
      try { this._story = cleanStory(JSON.parse(localStorage.getItem(storyKey(this.code)) || "null")); } catch { this._story = cleanStory(null); }
      this._storyCode = this.code;
    }
    return this._story;
  }
  set story(s) {
    this._story = cleanStory(s);
    this._storyCode = this.code;
    try { localStorage.setItem(storyKey(this.code), JSON.stringify(this._story)); } catch { /* storage full or blocked */ }
  }
  saveStory() { this.story = this._story || this.story; }
  // Switches (engine/switches.js): turn one on or off and note why in the inbox (read, so it doesn't nag).
  flipSwitch(name, on, why = "") {
    const s = this._story || this.story;
    if (!setSwitch(s, name, on)) return false;
    this.story = s;
    const n = switchName(name);
    if (why) this.toInbox({ from: "gm", fromName: "Switch", to: "gm", toName: "GM", text: `Switch ${n} is ${on ? "on" : "off"}: ${why}.`, unread: false });
    this.onChange();
    return true;
  }

  // ---- The GM's inbox (engine/inbox.js): messages both ways, players'
  // self-checks, and requests to approve or deny. One per room.
  get inbox() {
    if (!this._inbox || this._inboxCode !== this.code) {
      try { this._inbox = cleanInbox(JSON.parse(localStorage.getItem(inboxKey(this.code)) || "[]")); } catch { this._inbox = []; }
      this._inboxCode = this.code;
    }
    return this._inbox;
  }
  set inbox(list) {
    this._inbox = list;
    this._inboxCode = this.code;
    try { localStorage.setItem(inboxKey(this.code), JSON.stringify(list)); } catch { /* storage full or blocked */ }
  }
  get inboxUnread() { return unreadCount(this.inbox); }

  // A rest for the whole party: the time passes, then every player character
  // rests (engine/rest.js). Waiting requests for as long a rest or a shorter one leave the inbox; longer ones still wait
  // (Jason, 2026-12-24). asked: the request being approved, which stays and shows "Approved".
  rest(hours, asked = null) {
    const lines = [];
    for (const [pid, c] of Object.entries(this.characters)) {
      if (c.deceased) continue; // the dead don't rest (Jason, 2026-12-23: "Skip dead characters")
      const got = applyRest(c, hours);
      rechargeItems(c);
      const fixed = repairDrones(c); // Drone Shepherd: destroyed Drones are repaired at the next rest
      const said = `${restSummary(got)}${fixed ? `; ${fixed} Drone${fixed === 1 ? "" : "s"} repaired` : ""}`;
      lines.push(`${c.name}: ${said}`);
      this.send({ type: "message", from: "gm", text: `You rested ${hours} hour${hours === 1 ? "" : "s"}: ${said}.` }, pid);
    }
    this.inbox = this.inbox.filter((e) => !(e.request?.action === "rest" && e.request.status === "pending" && e.request !== asked && !(e.request.hours > hours)));
    this.save();
    this.passTime(hours * 3600000, `the party rests for ${hours} hour${hours === 1 ? "" : "s"}`);
    this.toInbox({ from: "gm", fromName: "GM", to: "all", toName: "Everyone", text: `Rest, ${hours} h. ${lines.join(" · ")}` });
    return "";
  }
  // Null unlocked (Jason, 2026-12-11): the GM's inbox says what it can do, once per character.
  noteNullUnlocks() {
    for (const [pid, c] of Object.entries(this.characters || {})) {
      if (!c?.attributes?.NUL?.visible || c.nullNoted) continue;
      c.nullNoted = true;
      this.save();
      this.toInbox({ kind: "unlock", from: pid, fromName: c.name, to: "gm", toName: "GM",
        text: `${c.name} unlocked Null. Null can be used to become unseen, take back actions, and even slightly alter reality itself. Each request is up to you: you decide whether to offer a difficulty.` });
    }
  }
  // 6 and 8 Attributes unlocked: XP, once each (engine/attrawards.js), however the Attributes were revealed.
  noteAttributeAwards() {
    let given = false;
    for (const c of Object.values(this.characters || {})) if (giveAttributeAwards(c).length) given = true;
    if (given) this.save();
  }
  toInbox(fields) {
    const entry = inboxEntry(fields);
    this.inbox = addToInbox(this.inbox, entry);
    // Read Receipts: a hacking Signal Hunter sees the new message as it arrives.
    if (entry.kind === "message") for (const pid of Object.keys(this.characters || {})) if (readReceiptsActive(this.characters[pid], this.bmRoom.session, this.clockNow)) this.sendSignal(pid);
    this.onChange();
    return entry;
  }

  // ---- Signal Hunter hacks (2026-12-07; engine/signalhunter.js) ----
  // What a Signal Hunter's phone gets: this session's uses and, while Read Receipts runs, the other
  // players' threads with the GM (only to this player: the others get no sign).
  sendSignal(playerId) {
    const c = this.characters[playerId];
    if (!c || !(ownsAbility(c, READ_RECEIPTS) || ownsAbility(c, LEAKED_SCRIPT))) return;
    const session = this.bmRoom.session;
    const u = shUses(c, session);
    const on = readReceiptsActive(c, session, this.clockNow);
    this.send({ type: "sh-state", clock: clockView(this.clock), session, rrUntil: u.rrUntil, rrUsed: u.rrUntil != null, leakUsed: Boolean(u.leak), threads: on ? hackedThreads(this.inbox, this.characters, playerId) : [] }, playerId);
  }
  readReceipts(playerId) {
    const c = this.characters[playerId];
    if (!c || !ownsAbility(c, READ_RECEIPTS)) return;
    if (startReadReceipts(c, this.bmRoom.session, this.clockNow) == null) return this.send({ type: "sh-error", text: "Read Receipts is used up this session." }, playerId);
    this.save();
    this.toInbox({ kind: "hack", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} used Read Receipts: for 1 hour of play time they read every other player's messages with you.`, unread: false });
    this.sendSignal(playerId);
  }
  leakScript(playerId, rng = Math.random) {
    const c = this.characters[playerId];
    if (!c || !ownsAbility(c, LEAKED_SCRIPT)) return;
    const session = this.bmRoom.session;
    if (!canLeakScript(c, session)) return this.send({ type: "sh-error", text: "Leaked Script is used up this session." }, playerId);
    const story = this.story;
    const chapter = story.chapters.find((ch) => ch.id === story.active);
    const keywordCheck = (name) => {
      const k = story.keywords.find((kw) => kw.keyword.toLowerCase() === String(name).toLowerCase());
      if (!k) return null;
      const turns = k.does !== "file" ? effectSwitches(k) : [];
      const sw = { ...(k.onIf ? { onIf: k.onIf } : {}), ...(turns.length ? { turns } : {}) };
      return k.does !== "file" ? { attr: k.attr, skill: k.skill, dc: k.dc, ...sw } : sw;
    };
    const switchOn = (name) => Boolean(story.switches?.[name]?.on);
    const patch = chapter ? scriptPatch(chapter.text, { seed: Math.floor(rng() * 2 ** 31), computers: Math.round(leakReadable(c) * 10), keywordCheck, switchOn }) : null;
    // No notes for this chapter: nothing leaks, and the use isn't spent.
    if (!patch) return this.send({ type: "sh-error", text: "Nothing leaks: there are no notes to pull." }, playerId);
    useLeakScript(c, session);
    this.save();
    // The GM learns who, never what (no chapter, no word count), and the Inbox lights up (Jason, 2026-12-20).
    this.toInbox({ kind: "hack", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `Alert! ${c.name} has hacked into your script! They were able to see portions of it, but you can't tell what they saw!` });
    this.send({ type: "sh-leak", lines: patch.lines, words: patch.words, readable: patch.readable }, playerId);
    this.sendSignal(playerId);
  }
  markInboxRead() {
    if (!this.inboxUnread) return;
    this.inbox = this.inbox.map((e) => ({ ...e, unread: false }));
    this.onChange();
  }
  clearInbox() { this.inbox = this.inbox.filter((e) => stillWaiting(e) && (!e.drop || bmOrder(this.characters[e.drop.playerId], e.drop.orderId))); this.onChange(); }
  // Orders and Network tasks still waiting for the GM whose inbox line is gone (a campaign file moved to a new room
  // brings the characters, not the inbox): ask again, or nobody could ever answer them.
  rescueInbox() {
    const has = (test) => this.inbox.some((e) => stillWaiting(e) && test(e));
    for (const [pid, c] of Object.entries(this.characters)) {
      const who = { from: pid, fromName: this.nameOf(pid), to: "gm", toName: "GM" };
      for (const o of c?.bmOrders || []) {
        const stage = o.status === "placed" ? "schedule" : o.status === "told" ? "receive" : "";
        if (stage && !has((e) => e.drop?.orderId === o.id)) this.toInbox(this.dropLine(who, o, stage));
      }
      for (const t of c?.netTasks || []) if (t.status === "waiting" && !has((e) => e.request?.taskId === t.id)) this.toInbox(this.taskLine(who, t));
    }
  }
  // The inbox line for a Black Market order: set the drop, or mark it received.
  dropLine(who, o, stage) {
    if (stage === "receive") return { kind: "drop", ...who, text: `${who.fromName} now knows the drop for ${o.name}: ${o.drop.time}, ${o.drop.place}. Mark it received when they pick it up.`, drop: { playerId: who.from, orderId: o.id, item: o.name, stage } };
    return { kind: "drop", ...who, text: `Black Market order: ${o.name} (¥${o.price} Yomi) from @${o.dealer}. Set the drop.`, drop: { playerId: who.from, orderId: o.id, item: o.name, stage, dealer: o.dealer, honesty: bmDealer(o.dealer)?.honesty, outcome: o.outcome, suggest: o.suggest, ...(o.instant ? { instant: true } : {}) } };
  }
  taskLine(who, t) { return { kind: "request", ...who, text: `${t.given ? `Their answer: ${t.given}\n` : ""}${t.text}`, request: { action: "net-task", label: `${t.market ? "Black Market" : "Network"} task: ${t.teaser} (${payText(t)})`, taskId: t.id } }; }
  nameOf(pid) { return this.characters[pid]?.name || this.players.find((p) => p.id === pid)?.name || "Player"; }

  // Approve or deny a player's request.
  resolveRequest(id, approve) {
    const entry = this.inbox.find((e) => e.id === id && e.request?.status === "pending");
    if (!entry) return false;
    const action = REQUEST_ACTIONS[entry.request.action];
    // A Network task: the player's screen shows NEW ACHIEVEMENT or OBJECTIVE FAILED with the task (Jason, 2026-12-16).
    const netTask = entry.request.action === "net-task" ? (this.characters[entry.from]?.netTasks || []).find((t) => t.id === entry.request.taskId) : null;
    const extra = approve && action ? action.approve(this, entry.from, entry.request) : !approve && action?.deny ? action.deny(this, entry.from, entry.request) : "";
    entry.request.status = approve ? "approved" : "denied";
    entry.unread = false;
    this.inbox = [...this.inbox];
    if (action?.reply) this.send({ type: "message", from: "network", text: action.reply(approve, entry.request, extra), ...(netTask ? { net: netResult(approve ? "done" : "fail", netTask, approve ? "" : "Task not verified") } : {}) }, entry.from);
    else this.send({ type: "message", from: "gm", text: `The GM ${approve ? "approved" : "denied"} your request: ${entry.request.label}.${extra ? ` ${extra}` : ""}` }, entry.from);
    this.onChange();
    return true;
  }

  // ---- The Network (engine/networktasks.js; Jason, 2026-12-04/05) ----
  // The room's part: the GM's campaign words, tasks waiting to go out, chains, who finished what.
  get net() {
    if (!this._net || this._netCode !== this.code) {
      try { this._net = cleanNetRoom(JSON.parse(localStorage.getItem(netKey(this.code)) || "null")); } catch { this._net = cleanNetRoom(null); }
      this._netCode = this.code;
    }
    return this._net;
  }
  set net(value) { this._net = cleanNetRoom(value); this._netCode = this.code; this.saveNet(); }
  saveNet() { try { localStorage.setItem(netKey(this.code), JSON.stringify(this._net)); } catch { /* storage full or blocked */ } }
  get onlineIds() { return this.players.filter((p) => p.online).map((p) => p.id); }

  // Every second (play clock): new tasks, CLAIMED by others, timers, chains, requests.
  netTick(rng = Math.random) {
    const now = this.clockNow;
    const before = this.netSignature(now);
    const events = networkTick(this.net, this.characters, now, { online: this.onlineIds, rng });
    for (const e of events) this.netEvent(e);
    // Compared with what the players were last sent, so a task that goes live by itself shows up then.
    const after = this.netSignature(now), stale = this._netSig != null && this._netSig !== after;
    this._netSig = after;
    if (events.length || after !== before || stale) { this.saveNet(); this.save(); this.broadcast(); this.onChange(); }
  }
  netSignature(now) {
    return JSON.stringify([Object.values(this.characters).map((c) => [playerTasksView(c, now, this.net.chains), c.netRequest?.status, (c.netTasks || []).length]), this.net.queue.length]);
  }
  netEvent(e) {
    const name = this.nameOf(e.pid);
    if (e.type === "chain-broken") {
      this.toInbox({ kind: "network", from: "network", fromName: "The Network", to: "gm", toName: "GM", text: `A chain of events broke: "${e.task.teaser}" (${name}) was ${e.task.status === "taken" ? "claimed by someone else" : e.task.status === "expired" ? "not finished in time" : e.task.status === "dismissed" ? "dismissed" : e.task.status === "gone" ? "lost with their old character" : "abandoned"}.`, net: { kind: "chain", chainId: e.task.chain.id, step: e.task.chain.step, pid: e.pid } });
    } else if (e.type === "timeout") {
      // Time ran out on a claimed task: OBJECTIVE FAILED (ui/netachievement.js; Jason, 2026-12-16).
      this.send({ type: "message", from: "network", text: `Objective failed: "${e.task.teaser}". Time ran out.`, net: netResult("fail", e.task, "Time ran out") }, e.pid);
    } else if (e.type === "fulfilled") {
      this.send({ type: "message", from: "network", text: "Request fulfilled." }, e.pid);
      this.toInbox({ kind: "network", from: "network", fromName: "The Network", to: "gm", toName: "GM", text: `${name}'s request is fulfilled: "${e.request.text}". Make it happen in the story.` });
    } else if (e.type === "failed") {
      this.send({ type: "message", from: "network", text: APOLOGY }, e.pid);
      this.toInbox({ kind: "network", from: "network", fromName: "The Network", to: "gm", toName: "GM", text: `${name}'s request failed as planned: "${e.request.text}". ${e.refund} Karma went back to them.` });
    }
  }
  // A chain's step that nobody can do any more: the GM is asked what happens next.
  chainLost(pid, t, status) {
    if (!t?.chain || !["open", "claimed", "waiting"].includes(t.status)) return;
    if (!this.net.chains?.[t.chain.id]?.open) return;
    const step = (x) => x.chain?.id === t.chain.id && x.chain.step === t.chain.step && ["open", "claimed", "waiting"].includes(x.status);
    if (Object.values(this.characters).some((c) => (c?.netTasks || []).some((x) => x !== t && step(x)))) return; // someone else still has it
    this.netEvent({ type: "chain-broken", pid, task: { ...t, status } });
  }
  netSaved() { this.saveNet(); this.save(); this.broadcast(); this.onChange(); }

  // A player's tap: claim, dismiss, abandon, done (answer), request (text, karma), price (pay true/false).
  netFromPlayer(playerId, m) {
    const c = this.characters[playerId];
    if (!c) return;
    const now = this.clockNow;
    let error = "";
    if (m.op === "claim") {
      error = claimTask(c, String(m.id), this.characters, now);
      const t = !error && c.netTasks.find((x) => x.id === String(m.id));
      if (t) this.toInbox({ kind: "network", from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text: `${this.nameOf(playerId)} has accepted "${t.teaser}"` }); // the full task is on the Network tab
    }
    else if (m.op === "dismiss") {
      const t = (c.netTasks || []).find((x) => x.id === String(m.id));
      error = dismissTask(c, String(m.id));
      if (!error) this.chainLost(playerId, t, "dismissed");
    }
    else if (m.op === "abandon") {
      const t = abandonTask(c, String(m.id));
      if (!t) error = "That task isn't yours.";
      else if (t.chain) this.netEvent({ type: "chain-broken", pid: playerId, task: { ...t, status: "abandoned" } });
    } else if (m.op === "done") {
      error = finishTask(c, String(m.id), m.answer, now);
      const t = !error && c.netTasks.find((x) => x.id === String(m.id));
      if (t) this.toInbox(this.taskLine({ from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM" }, t));
    } else if (m.op === "request") {
      error = makeRequest(c, m.text, Number(m.karma), now);
      if (!error) this.toInbox({ kind: "network", from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text: `Network request (${c.netRequest.paid} Karma): "${c.netRequest.text}". Answer it on the Network tab.` });
    } else if (m.op === "price") {
      const paid = c.netRequest?.ask;
      error = answerPrice(c, Boolean(m.pay));
      if (!error) this.toInbox({ kind: "network", from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text: m.pay ? `${this.nameOf(playerId)} paid the new price (${paid} Karma). Answer the request on the Network tab.` : `${this.nameOf(playerId)} took a refund instead of paying more.` });
    } else return;
    if (error) return this.send({ type: "shop-error", text: error }, playerId);
    this.netSaved();
  }
  netApprove(pid, taskId) {
    const done = approveTask(this.net, this.characters, pid, taskId, this.clockNow);
    if (!done) return "That task is gone.";
    if (done.task.sw) this.flipSwitch(done.task.sw.name, done.task.sw.to !== "off", `${this.nameOf(pid)} finished "${done.task.teaser}"`);
    this.netSaved();
    // Never the task's words; Yomi stays off the stream, like the GM's gifts of it.
    if (done.task.yomi == null) this.streamEvent("cards", pid, { what: "achievement", karma: done.task.karma });
    return `+${payText(done.task)}.`;
  }
  netReject(pid, taskId) { rejectTask(this.characters[pid], taskId, this.clockNow); this.netSaved(); return ""; }

  // ---- the GM's side ----
  setNetWords(words) { this.net.words = cleanWords(words); this.saveNet(); this.onChange(); return wordsReady(this.net.words); }
  // spec: { teaser, text, karma, answer, limit, liveIn } · target: "any" | "random" | pid · delay: minutes before it
  // goes out (a random time already picked by the GM screen) · forYou: red, only with a pid.
  // steps (a chain): more specs, each with `to` ("same" | "any" | "random" | pid).
  netSendTask({ spec, target = "any", delay = 0, forYou = false, steps = [] }) {
    for (const s of [spec, ...steps]) { const error = gmTaskError(s); if (error) return error; }
    // A step's switch (engine/switches.js): a clean name, or none.
    for (const s of [spec, ...steps]) { const sw = cleanSwitchAction(s.sw); if (sw) s.sw = sw; else delete s.sw; }
    if (forYou && !this.characters[target]) return "Pick the player it's just for.";
    const now = this.clockNow;
    const id = `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    let chain = null;
    if (steps.length) {
      this.net.chains[id] = { id, steps: [spec, ...steps], idx: 0, open: true };
      chain = { id, step: 0 };
    }
    queueTask(this.net, { id, at: now + Math.max(0, Number(delay) || 0) * 60000, target, task: spec, forYou: Boolean(forYou && this.characters[target]), chain });
    this.netTick();
    this.netSaved();
    return "";
  }
  // "Drop a task now": a random task for one player with room (or pid).
  netDropTask(pid = null) {
    const ids = pid ? [pid] : Object.keys(this.characters).filter((p) => (this.characters[p].netTasks || []).filter((t) => t.status !== "taken" && t.status !== "expired").length < 5);
    if (!ids.length) return "Every player's Network is full.";
    const p = ids[Math.floor(Math.random() * ids.length)];
    const t = giveRandomTask(this.characters[p], this.characters, { now: this.clockNow, words: this.net.words });
    if (!t) return `${this.nameOf(p)}'s Network is full.`;
    this.netSaved();
    return `${this.nameOf(p)} got "${t.teaser}".`;
  }
  netRequestAnswer(pid, op, value) {
    const c = this.characters[pid];
    const r = c?.netRequest;
    const error = gmRequest(c, op, value, this.clockNow);
    if (error) return error;
    if (op === "deny") this.send({ type: "message", from: "network", text: `Request denied. ${r.paid} Karma returned.` }, pid);
    else if (op === "increase") this.send({ type: "message", from: "network", text: `Your Algorithm requires ${r.ask - r.paid} more Karma.` }, pid);
    else if (op === "fulfilled") this.send({ type: "message", from: "network", text: "Request fulfilled." }, pid);
    this.netSaved();
    return "";
  }
  // A broken chain: "NPC completed this" sends the next step; "End Chain of Events" stops it.
  netChainDecision(entryId, keepGoing) {
    const entry = this.inbox.find((e) => e.id === entryId && e.net?.kind === "chain" && !e.net.done);
    if (!entry) return false;
    // "NPC completed this" counts as done: the step's switch flips too.
    const missed = keepGoing && this.net.chains?.[entry.net.chainId]?.steps?.[entry.net.step];
    if (missed?.sw) this.flipSwitch(missed.sw.name, missed.sw.to !== "off", `an NPC completed "${missed.teaser}"`);
    if (keepGoing) chainNext(this.net, entry.net.chainId, null, this.clockNow); else endChain(this.net, entry.net.chainId);
    entry.net.done = keepGoing ? "continued" : "ended";
    entry.unread = false;
    this.inbox = [...this.inbox];
    this.netTick();
    this.netSaved();
    return true;
  }

  // Cart Mart's weapon lottery (engine/weaponlottery.js): one stock per room.
  get weaponStock() { return readStock(localStorage, this.code); }
  set weaponStock(stock) { this.keep(stockKey(this.code), JSON.stringify(stock)); }

  deliverAll() {
    const now = this.clockNow;
    let any = this.tellDrops(now);
    for (const [pid, c] of Object.entries(this.characters)) {
      // Cart Mart Prime's weekly fee comes out automatically.
      const bill = primeBill(c, now);
      const orders = deliverDue(c, now);
      if (!orders.length && !bill.charged && !bill.lapsed) continue;
      any = true;
      if (orders.length) this.send({ type: "delivered", orders, character: this.playerView(c) }, pid);
      else this.send({ type: "shop-update", character: this.playerView(c) }, pid);
    }
    if (any) { this.save(); this.broadcast(); this.onChange(); }
  }

  // Cart Mart Prime: join, cancel, or the exit form.
  prime(playerId, message) {
    const c = this.characters[playerId];
    if (!c) return this.send({ type: "shop-error", text: "Make a character first." }, playerId);
    const result = primeAction(c, message, this.clockNow);
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    this.save();
    this.send({ type: "prime-done", action: message.action, character: this.playerView(c), clock: clockView(this.clock) }, playerId);
    this.broadcast();
    this.onChange();
  }

  buy(playerId, cart) {
    const c = this.characters[playerId];
    if (!c) return this.send({ type: "shop-error", text: "Make a character first." }, playerId);
    // Their birthday (the in-game date): the birthday discount.
    // A Coupon Exploit (Black Market): 85% off the most expensive item in the next order.
    const discount = isBirthday(c.birthday, gameDate(this.clock.startDate, this.clockNow)) ? BIRTHDAY_DISCOUNT : 0;
    const result = placeOrder(c, cart, this.clockNow, undefined, { stock: new Set(shopView(this.weaponStock).shopStock), discount, coupon: c.coupon ? COUPON_DISCOUNT : 0, aftermarket: aftermarketRolls(Object.values(this.characters)) });
    if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
    delete c.coupon;
    this.save();
    this.send({ type: "order-placed", order: result.order, orders: result.orders, character: this.playerView(c), clock: clockView(this.clock) }, playerId);
    this.broadcast();
    this.onChange();
  }

  static forget() { sessionStorage.removeItem(HOST_KEY); }

  // Does this browser still hold a game for this room (its party, or its campaign setup)?
  static hasSaved(code) {
    try { return Object.keys(JSON.parse(localStorage.getItem(rosterKey(code)) || "{}")).length > 0 || localStorage.getItem(setupKey(code)) != null; } catch { return false; }
  }

  static saved() {
    try { return JSON.parse(sessionStorage.getItem(HOST_KEY) || "null"); } catch { return null; }
  }

  // The last room this browser hosted, kept even after the browser closes, so
  // the GM can reopen it (same code, same party) after a restart.
  static lastHosted() {
    try {
      const raw = localStorage.getItem(LAST_HOSTED_KEY);
      if (!raw) return null;
      const last = raw.startsWith("{") ? JSON.parse(raw) : { code: raw };
      const party = Object.values(JSON.parse(localStorage.getItem(rosterKey(last.code)) || "{}"));
      return { code: last.code, token: last.token || null, party: party.map((c) => c.name) };
    } catch { return null; }
  }

  remember() {
    sessionStorage.setItem(HOST_KEY, JSON.stringify({ code: this.code, token: this.token }));
    localStorage.setItem(LAST_HOSTED_KEY, JSON.stringify({ code: this.code, token: this.token }));
  }

  // Inside the fight screen's GM Menu: the fight page holds the room's
  // connection (a second GM connection would push it out), so this copy only
  // sends; players' messages reach it from the fight page.
  attachEmbedded() {
    const saved = LobbyHost.saved();
    if (!saved) return false;
    Object.assign(this, { code: saved.code, token: saved.token, embedded: true, status: "embedded" });
    this.loadRoster();
    return true;
  }

  // reopenCode: this browser's last room. If it's still open on the server,
  // step back in with the saved GM key; if the server forgot it, the stream
  // fails and reopen() claims the same code back.
  async open({ reopenCode = null } = {}) {
    const last = reopenCode ? LobbyHost.lastHosted() : null;
    const saved = reopenCode ? (last?.code === reopenCode && last.token ? { code: last.code, token: last.token } : null) : LobbyHost.saved();
    if (saved) { Object.assign(this, { code: saved.code, token: saved.token }); this.remember(); }
    else await this.claimRoom(reopenCode);
    this.connect();
  }

  // Get a room from the server, asking for `wanted` back. If that code went
  // to someone else, the party (and play clock) move to the new code.
  async claimRoom(wanted) {
    const { code, gmToken } = await post("/api/room", wanted ? { code: wanted, token: this.code === wanted ? this.token : undefined } : {}); // (the old key: asked twice, it's still our room)
    // Closed while the server was answering: this room is no longer the tab's, so it mustn't replace the saved one.
    if (this.closed) throw new Error("This room was closed.");
    if (wanted && code !== wanted) {
      for (const key of [rosterKey, CLOCK_KEY, (c) => `vector.milestones.${c}`, (c) => `vector.secretDc.${c}`, (c) => `vector.newbieRoom.${c}`, stockKey, storyKey, inboxKey, bdayKey, setupKey, netKey, checksKey, loadsKey, outboxKey, loreRoomKey, (c) => `vector.blackmarket.${c}`, (c) => `vector.bmroom.${c}`, eightKey, poolKey, topDamageKey, gravesKey]) {
        const value = localStorage.getItem(key(wanted));
        if (value != null) localStorage.setItem(key(code), value);
      }
    }
    Object.assign(this, { code, token: gmToken });
    this.remember();
    return code;
  }

  // The server forgot the room (restart, or Render waking from sleep): get
  // the same code back and carry on. Retries while the server is waking up.
  async reopen(attempt = 0) {
    if (this.unloading || this.reopening || this.closed) return;
    this.reopening = true;
    this.status = "reconnecting";
    this.onChange();
    try {
      await this.claimRoom(this.code); // same code back, or a new one with the party moved over
      this.reopening = false;
      this.connect();
    } catch {
      this.reopening = false;
      if (this.closed) return;
      if (attempt < 40) setTimeout(() => this.reopen(attempt + 1), Math.min(5000, 1000 + attempt * 500));
      else { this.status = "closed"; this.onChange(); }
    }
  }

  // The saved party is the source of truth: read it fresh whenever this GM
  // screen (re)connects, so a screen that was set aside never brings back
  // an out-of-date party.
  // The script, inbox, Network and so on are kept in memory: another tab saved a newer one (key), or this tab takes the
  // room back after stepping aside (no key: all of them). Read them fresh, or this tab's next save undoes the other's.
  forgetCopies(key = null) {
    const copies = { [storyKey(this.code)]: "_story", [inboxKey(this.code)]: "_inbox", [netKey(this.code)]: "_net", [checksKey(this.code)]: "_checks", [loadsKey(this.code)]: "_loads", [bdayKey(this.code)]: "_bdays", [`vector.bmroom.${this.code}`]: "_bmRoom" };
    for (const [k, field] of Object.entries(copies)) if (key == null || k === key) this[field] = null;
  }
  loadRoster() {
    this.clock = loadClock(this.code);
    this.clockOf = this.code; // (whose clock this is: beatClock)
    try { this.characters = JSON.parse(localStorage.getItem(rosterKey(this.code)) || "{}"); } catch { this.characters = {}; }
    for (const c of Object.values(this.characters)) { if (c?.network) upgradeNetwork(c.network); if (c?.race) c.race = raceName(c.race); applyRaceStart(c); } // Vector Score counts up; "Greys" is "Grey"; Race starting Abilities
    // Characters made before the Network Profile existed get the defaults.
    for (const c of Object.values(this.characters)) {
      c.network ||= newNetwork();
      c.network.creditScore ??= CREDIT_START; // characters made before the Credit Score
      c.profile ||= cleanProfile({ thumbSeed: hashSeed(c.id) });
      if (c.className) c.className = upgradeClassName(c.className); // "Class 3" → "Trace Eraser"
      refreshArmorStats(c); // rebalanced armor: owned pieces get the new numbers
      if (c.skills?.Poise != null) c.skills = upgradeSkills(c.skills); // Poise levels → Composure
      resilienceIsWil(c); // Resilience is a Willpower Skill now
      if (c.startingSkills?.includes("Poise")) c.startingSkills = c.startingSkills.map(upgradeSkillName);
    }
  }

  // ---- Milestones (Jason, 2026-11-28; Workflow r11262026) ----
  // The GM presses "Milestone Complete!": every PC chooses between three
  // abilities or XP (milestoneXp: 4, then 1 more each Milestone). The
  // three are drawn from the character's hidden lottery (engine/abilities.js)
  // when the GM presses the button; there may be fewer (or none) while few
  // Abilities exist. A choice waits on the character until the player makes
  // it (even if offline).
  get milestoneKey() { return `vector.milestones.${this.code}`; }
  // The campaign's highest damage and who dealt it (engine/topdamage.js; the GM's fight screen writes it).
  get topDamage() { try { return cleanTopDamage(JSON.parse(localStorage.getItem(topDamageKey(this.code)) || "null")); } catch { return null; } }
  set topDamage(v) { try { const t = cleanTopDamage(v); if (t) localStorage.setItem(topDamageKey(this.code), JSON.stringify(t)); else localStorage.removeItem(topDamageKey(this.code)); } catch { /* storage blocked */ } }
  // The graveyard (engine/graves.js): dead characters whose players have moved on. Everyone dead = these + the dead still here.
  get graves() { try { return cleanGraves(JSON.parse(localStorage.getItem(gravesKey(this.code)) || "[]")); } catch { return []; } }
  set graves(list) { try { const l = cleanGraves(list); if (l.length) localStorage.setItem(gravesKey(this.code), JSON.stringify(l)); else localStorage.removeItem(gravesKey(this.code)); } catch { /* storage full or blocked */ } }
  buryIfDead(c) { if (!c?.deceased) return; markDeath(c, this.clock); this.graves = addGrave(this.graves, graveOf(c, this.clock?.startDate)); }
  allGraves() {
    let list = this.graves;
    for (const c of Object.values(this.characters)) if (c?.deceased) list = addGrave(list, graveOf(c, this.clock?.startDate));
    return list;
  }
  get milestones() { return Number(localStorage.getItem(this.milestoneKey)) || 0; }

  milestoneComplete(rng = Math.random) {
    const n = this.milestones + 1;
    this.keep(this.milestoneKey, String(n));
    this.releaseLore("milestone"); // sent with the awards; the phone plays it first
    // Cart Mart's weapon lottery: new weapons join the shop.
    // Wholesale (Black Courier): 2 new weapons instead of 1 when anyone in the party has it.
    const wholesale = Object.values(this.characters).some((c) => ownsAbility(c, "bc:wholesale"));
    const draw = drawWeapons(this.weaponStock, n, { rng, draws: wholesale ? 2 : 1 });
    this.weaponStock = draw.stock;
    this.newWeapons = draw.picks;
    // Players aren't told (Jason, 2026-11-30): they find the NEW! sticker in Cart Mart.
    for (const c of Object.values(this.characters)) {
      if (c.deceased) continue; // (Jason, 2026-12-23)
      // The first Milestone unlocks Hold (its unlock card shows on the phone).
      if (c.holdLocked) { delete c.holdLocked; c.holdUnlockedAt = n; }
      if (hasGhostEyes(c)) fadePenalty(c, attributeRating(c, "NUL")); // hallucinations' -30% fades by their Null
      awardDrone(c, n); // Drone Shepherd: +1 Drone every Milestone up to INT, on top of the choice (engine/drones.js)
      // The three Abilities are drawn when the player opens it (engine/milestoneoffers.js).
      // Guard Up's balls go down Milestone by Milestone (seen).
      addAward(c, { n }, rng, n - 1);
      c.milestonesSeen = n;
      passInsightGate(c); // a Milestone passed: Insight layers their INT has reached open up (Jason, 2026-12-11)
    }
    // Mentor (Teaching): a random PC learns +1 in a Skill the teacher has higher (engine/teaching.js).
    for (const t of teachAtMilestone(this.characters, n, rng)) {
      const teacher = this.characters[t.teacher], student = this.characters[t.student];
      this.toInbox({ from: t.teacher, fromName: teacher.name, to: "gm", toName: "GM", unread: false, text: `Mentor: ${teacher.name} taught ${student.name} +1 ${t.skill} (now ${student.skills[t.skill]}).` });
    }
    // After their fifth Milestone: a secret 1D4 each for the Vector Score (engine/network.js). No message to anyone, the GM included.
    for (const c of Object.values(this.characters)) milestoneRise(c, rng);
    for (const pid of Object.keys(this.characters)) this.streamEvent("cards", pid, { what: "milestone", n });
    this.save();
    this.broadcast();
    this.onChange();
    this.onMilestone?.(n); // menu.js takes a snapshot (ui/snapshots.js)
    return n;
  }

  // ---- The Magic 8 Ball (Jason, 2026-12-24; engine/magic8.js) ----
  get eightRoom() { let raw = null; try { raw = JSON.parse(localStorage.getItem(eightKey(this.code)) || "null"); } catch { /* start over */ } return cleanEightRoom(raw); }
  set eightRoom(room) { this.keep(eightKey(this.code), JSON.stringify(cleanEightRoom(room))); }
  // 26letterpublishing: the logo was tapped, or its call answered or declined.
  logoCall(playerId, { step, left }) {
    const r = logoStep(this.characters[playerId], step, left);
    if (!r.ok) return;
    if (r.reward) { this.give(playerId, "Karma", SECRET.karma, "", "Unknown Caller"); this.give(playerId, "Yomi", SECRET.yomi, "", "Unknown Caller"); return; }
    this.save(); this.broadcast(); this.onChange();
  }

  // A player shook theirs: 1 of 8, once per session. Only their phone hears which one now; the award itself comes once
  // their ball has shown it (eightTick), so nobody else's screen gives it away.
  shakeEight(playerId, rng = Math.random, now = Date.now()) {
    const c = this.characters[playerId];
    if (!c || c.deceased || !ownsAbility(c, MAGIC_8)) return;
    if (c.eightSession === this.bmRoom.session) return this.send({ type: "shop-error", text: "The Magic 8 Ball is used up this session." }, playerId);
    c.eightSession = this.bmRoom.session;
    const n = 1 + Math.floor(rng() * EIGHT.sides), room = this.eightRoom;
    room.due.push({ n, by: playerId, at: now + EIGHT.revealMs });
    this.eightRoom = room;
    this.send({ type: "eight-award", n }, playerId);
    this.save();
    this.broadcast();
    this.onChange();
    return n;
  }
  // Every second: awards whose reveal is over, the next Milestone (award 3, on the play clock), and anyone who joined late.
  eightTick(now = Date.now(), rng = Math.random) {
    const room = this.eightRoom, due = room.due.filter((d) => d.at <= now), clock = this.clockNow;
    if (due.length) {
      room.due = room.due.filter((d) => d.at > now);
      for (const d of due) {
        const award = eightAward(d.n);
        if (award.key) room.on[award.key] = true;
        if (award.key === "milestones" && room.nextMilestone == null) room.nextMilestone = clock + EIGHT.milestoneMs;
      }
      this.eightRoom = room; // before anything is given, so nothing is given twice
    }
    if (spreadEight(this.characters, room.on)) { this.save(); this.broadcast(); this.onChange(); }
    for (const d of due) {
      const award = eightAward(d.n), name = this.nameOf(d.by);
      this.toInbox({ from: d.by, fromName: name, to: "gm", toName: "GM", text: `${name} shook the Magic 8 Ball: ${award.n}. ${award.text}` });
      for (const pid of this.targets("all")) {
        for (const [kind, amount] of award.gifts || []) this.give(pid, kind, amount, "", "the Magic 8 Ball");
        if (pid !== d.by) this.send({ type: "item-used", name: "Magic 8 Ball", title: "Magic 8 Ball", text: `${name} shook it. ${award.text}`, counterfeit: false }, pid);
      }
    }
    if (room.nextMilestone != null && clock >= room.nextMilestone) {
      room.nextMilestone = clock + EIGHT.milestoneMs;
      this.eightRoom = room;
      const n = this.milestoneComplete(rng);
      this.toInbox({ from: "network", fromName: "Vector", to: "gm", toName: "GM", text: `The Magic 8 Ball completed Milestone ${n}. The next one is 30 minutes away.` });
    }
  }

  // ---- The other pool balls (Jason, 2026-12-24; engine/poolballs.js) ----
  get poolRoom() { let raw = null; try { raw = JSON.parse(localStorage.getItem(poolKey(this.code)) || "null"); } catch { /* start over */ } return cleanPoolRoom(raw); }
  set poolRoom(room) { this.keep(poolKey(this.code), JSON.stringify(cleanPoolRoom(room))); }
  // 15 Minutes of Fame: 15 real minutes, once per session.
  startFame(playerId, now = Date.now()) {
    const c = this.characters[playerId];
    if (!c || c.deceased || !ownsBall(c, BALL_15)) return;
    if (c.fameSession === this.bmRoom.session) return this.send({ type: "shop-error", text: "15 Minutes of Fame is used up this session." }, playerId);
    c.fameSession = this.bmRoom.session;
    this.poolRoom = { ...this.poolRoom, fameUntil: now + POOL.fameMs };
    this.save();
    this.poolTick(now);
    const name = this.nameOf(playerId), text = "For 15 minutes, every success your party rolls is a Critical Success.";
    this.toInbox({ from: playerId, fromName: name, to: "gm", toName: "GM", text: `${name} started 15 Minutes of Fame. For 15 minutes, every success the party rolls is a Critical Success.` });
    for (const pid of this.targets("all")) this.send({ type: "item-used", name: "15 Minutes of Fame", title: "15 Minutes of Fame", text: pid === playerId ? text : `${name} started it. ${text}`, counterfeit: false }, pid);
  }
  // Every second: what the party's balls give, the Cue Ball's lock, and the 12 Ball's free die every 12 in-game hours.
  poolTick(now = Date.now(), rng = Math.random) {
    const clock = this.clockNow, room = this.poolRoom;
    let changed = spreadPool(this.characters, room, { sessions: sessionsOver(this.clock), days: clock / POOL.dayMs }, now);
    const living = () => Object.entries(this.characters).filter(([, c]) => !c.deceased);
    const grown = [];
    if (!living().some(([, c]) => ownsBall(c, BALL_12))) { if (room.nextDie) this.poolRoom = { ...room, nextDie: null }; }
    else if (!room.nextDie) this.poolRoom = { ...room, nextDie: clock + POOL.growMs };
    else if (clock >= room.nextDie) {
      const times = Math.floor((clock - room.nextDie) / POOL.growMs) + 1;
      this.poolRoom = { ...room, nextDie: room.nextDie + times * POOL.growMs }; // before anything grows, so nothing grows twice
      // However far the clock jumped, 1 die (Jason, 2026-12-24).
      const order = living().map(([pid, c]) => [rng(), pid, c]).sort((a, b) => a[0] - b[0]); // a random player who has a die that can grow
      for (const [, pid, c] of order) { const die = growRandomDie(c, rng); if (die) { grown.push([pid, die]); changed = true; break; } }
    }
    if (changed) { this.save(); this.broadcast(); this.onChange(); }
    for (const pid of new Set(grown.map(([p]) => p))) {
      const text = grown.filter(([p]) => p === pid).map(([, d]) => `One of your ${d.key} dice grew from a d${d.from} to a d${d.to}.`).join(" ");
      this.send({ type: "item-used", name: "The Twelfth Hour", title: "The Twelfth Hour", text, counterfeit: false }, pid);
      this.toInbox({ from: "network", fromName: "Vector", to: "gm", toName: "GM", text: `The Twelfth Hour (${this.nameOf(pid)}): ${text.replace(/your /g, "their ")}` });
    }
  }

  // Every second: the moon, for whoever has the Full Moon (a fight's own page does it during a fight).
  moonTick() { if (moonTick(Object.values(this.characters), this.clockNow)) { this.save(); this.broadcast(); this.onChange(); } }

  // Every second between fights: Earth heals its owner, by the play clock (a fight's own page does it during a fight).
  earthTick() {
    const now = this.clockNow, seconds = Math.floor((now - (this.earthAt ?? now)) / 1000);
    if (this.earthAt == null || seconds < 0 || this.earthOf !== this.code) { this.earthAt = now; this.earthOf = this.code; return; }
    if (!seconds) return;
    this.earthAt += seconds * 1000;
    let healed = 0;
    for (const c of Object.values(this.characters)) healed += earthHeal(c, seconds);
    if (healed) { this.save(); this.broadcast(); this.onChange(); }
  }

  // Superior Reverence: 3 Reverence buy a Milestone of their own (the usual three Abilities or XP).
  // Once per session (Jason, 2026-12-07: it was unlimited, and Luck Snowball fed it).
  superiorReverence(playerId, rng = Math.random) {
    const c = this.characters[playerId];
    if (!c || !ownsAbility(c, "ge:superior-reverence") || (c.reverence || 0) < revCost(c, SUPERIOR_COST)) return;
    if (c.superiorSession === this.bmRoom.session) return this.send({ type: "shop-error", text: "Superior Reverence is used up this session." }, playerId);
    c.superiorSession = this.bmRoom.session;
    LobbyHost.prototype.buyMilestone.call(this, playerId, c, revCost(c, SUPERIOR_COST), "Superior Reverence", rng);
  }
  // Revered Advancement (Jason, 2026-12-24): 8 Reverence buy one, as often as they can pay*.
  reveredAdvancement(playerId, rng = Math.random) {
    const c = this.characters[playerId];
    if (!c || !ownsAbility(c, "revered-advancement") || (c.reverence || 0) < revCost(c, REVERED_COST)) return;
    LobbyHost.prototype.buyMilestone.call(this, playerId, c, revCost(c, REVERED_COST), "Revered Advancement", rng);
  }
  buyMilestone(playerId, c, cost, name, rng) {
    const spent = spendRev(c, cost, this.bmRoom.session); // #68: a glitch gives +1 and the Milestone still comes
    if (spent.glitch) this.send({ type: "rev-glitch", before: spent.before, after: spent.after }, playerId);
    const party = this.milestones;
    const n = superiorMilestoneN(c, party);
    addAward(c, { n, xp: Math.max(1, party), superior: true }, rng);
    milestoneRise(c, rng); // their own Milestone rolls the secret 1D4 too
    this.toInbox({ from: playerId, fromName: c.name, to: "gm", toName: "GM", text: spent.glitch ? `${c.name} used ${name} for a Milestone. A glitch: +1 Reverence instead of spending ${cost}.` : `${c.name} spent ${cost} Reverence on a Milestone (${name}).` });
    this.save();
    this.broadcast();
    this.onChange();
  }

  // A Keyword's Milestone effect (Jason, 2026-12-14): a Milestone of the player's own, like Superior
  // Reverence (three Abilities or the XP). The party's Milestone count, Cart Mart and Lore Videos don't move.
  keywordMilestone(playerId, keyword = "", rng = Math.random) {
    const c = this.characters[playerId];
    if (!c) return;
    this.ownMilestone(c, rng);
    this.toInbox({ from: playerId, fromName: c.name, to: "gm", toName: "GM", unread: false, text: `${c.name} earned a Milestone: passed ${keyword}.` });
    this.save();
    this.broadcast();
    this.onChange();
  }
  // One Milestone of this character's own (a Keyword's, or the GM's Give): its cards wait on their screen.
  ownMilestone(c, rng = Math.random) {
    const party = this.milestones;
    const n = superiorMilestoneN(c, party);
    // personal: the GM gave it to this player alone; their screen opens with A PERSONAL MILESTONE (Jason, 2026-12-16).
    addAward(c, { n, xp: Math.max(1, party), personal: true }, rng);
    milestoneRise(c, rng); // their own Milestone rolls the secret 1D4 too
  }

  // The player opened their oldest waiting Milestone: its three Abilities are drawn now.
  openMilestone(playerId, n) {
    const c = this.characters[playerId];
    if (!c || !rollOffer(c, c.pendingMilestones?.find((m) => m.n === n))) return;
    this.save();
    this.broadcast();
    this.onChange();
  }

  // One Free Reroll (Jason, 2026-12-02): new offers for a waiting Milestone, once per award.
  // locks: the slots the player has locked on the card (Lock-On); those cards stay.
  rerollMilestone(playerId, { n, locks }) {
    const c = this.characters[playerId];
    const entry = c?.pendingMilestones?.find((m) => m.n === n);
    if (!entry || !rollOffer(c, entry)) return; // only the one they can choose now
    // Not its own cards, nor the last Milestones' (unless too few are left).
    const recent = recentOffers(c).slice(0, -1).flat(), keep = Array.isArray(locks) ? locks : [];
    const pool = poolOf(c, entry);
    let out = rerollOptions(c, entry, keep, Math.random, recent, pool);
    if (out && out.options.length < entry.options.length) out = rerollOptions(c, entry, keep, Math.random, [], pool);
    if (!out) return;
    notePassed(c, entry.options.filter((id) => !out.options.includes(id))); // swapped away: passed on
    entry.options = out.options;
    if (out.locked.length) entry.locked = out.locked; else delete entry.locked;
    entry.balls = { ...ballsFor(pool, out.options), ...Object.fromEntries(out.kept.map((id) => [id, entry.balls?.[id] || 1])) };
    rememberReroll(c, out.options);
    entry.rerolled = true;
    this.save();
    this.broadcast();
    this.onChange();
  }

  chooseMilestone(playerId, { n, pick, locks, bans }) {
    const c = this.characters[playerId];
    const r = applyMilestoneChoice(c, { n, pick, locks, bans });
    // Say no out loud: the phone was left waiting for an answer that never came.
    if (!r.ok) { this.send({ type: "milestone-refused", n, text: r.error }, playerId); this.broadcast(); return; }
    const text = r.text;
    this.save();
    this.send({ type: "milestone-done", n, text }, playerId);
    if (pick === "xp" || (abilityInfo(pick).pool !== "null" && abilityInfo(pick).attr !== "NUL")) this.streamEvent("cards", playerId, pick === "xp" ? { what: "gift", kind: "XP", amount: Number(text.replace(/\D/g, "")) || 0 } : { what: "ability", id: pick });
    this.broadcast();
    this.onChange();
  }

  // ---- GM Network tab ----
  setNetwork(playerId, { vectorScore, ratings = {}, elimination, creditScore }) {
    const c = this.characters[playerId];
    if (!c) return;
    c.network ||= newNetwork();
    if (vectorScore != null) c.network.vectorScore = clampScore(vectorScore);
    if (creditScore != null) {
      const before = c.network.creditScore ?? CREDIT_START;
      c.network.creditScore = clampCredit(creditScore);
      c.network.creditChange = c.network.creditScore - before;
    }
    for (const s of NETWORK_STATS) if (ratings[s.key] != null) c.network.ratings[s.key] = clampRating(ratings[s.key]);
    if (elimination != null) c.network.elimination = clampRating(elimination);
    lockNetwork(c); // the Cue Ball: they all stay at 0
    this.save();
    this.broadcast();
    this.onChange();
  }

  // A new session: every PC's Vector Score drops 3-5% and their Credit Score
  // moves (Finance and Reputation drag it down, unspent Karma lifts it).
  // Returns { name: { drop, credit } }.
  newSession() {
    const drops = {};
    for (const c of Object.values(this.characters)) {
      c.network ||= newNetwork();
      drops[c.name] = { drop: sessionRise(c.network), credit: creditTick(c.network, c.karma) };
      growRating(c); // from a Vector Score of 50%, one of the five ratings may rise (engine/networkgrowth.js)
      delete c.practiceRollSpent; // Practice Roll: a new session, a new cheap reroll
    }
    // The Magic 8 Ball's awards end with the session.
    this.eightRoom = null;
    spreadEight(this.characters, {});
    // The Black Market: 10 new dealers online.
    bmNewSession(this.bmRoom);
    this.saveBmRoom();
    // Listings move to dealers who are online now, so the price on a player's screen is the price they pay.
    for (const c of Object.values(this.characters)) if (c.bm) bmState(c, this.bmRoom, this.clockNow);
    for (const pid of Object.keys(this.characters)) this.sendSignal(pid); // Signal Hunter: this session's uses start over
    this.fetchItems();
    this.save();
    this.broadcast();
    this.onChange();
    return drops;
  }

  // Fetch (Drone Shepherd, engine/couriertricks.js): each Drone on standby brings a random item. The player gets
  // the items and a notice; the GM's Inbox a quiet line (already read).
  fetchItems() {
    for (const [pid, c] of Object.entries(this.characters)) {
      const got = runFetch(c, { session: this.clock?.session ?? null });
      if (!got.length) continue;
      const what = listNames(got);
      this.toInbox({ from: pid, fromName: c.name, to: "gm", toName: "GM", text: `Fetch: ${c.name}'s Drones brought back ${what}.`, unread: false });
      this.send({ type: "shop-update", character: this.playerView(c) }, pid);
      this.send({ type: "item-used", name: "Fetch", title: "Fetch", text: `Your Drones flew home with ${what}. It's in your Equipment now.`, counterfeit: false }, pid);
    }
  }

  connect() {
    if (this.status === "replaced") this.forgetCopies();
    this.loadRoster();
    this.source?.close();
    this.status = "connecting";
    this.onChange();
    const source = new EventSource(`/api/room/${this.code}/stream?token=${encodeURIComponent(this.token)}`);
    this.source = source;
    this.dog ||= watchStream(() => { if (this.token && !this.closed && this.status !== "replaced" && this.source) this.connect(); });
    this.dog.fresh();
    source.onopen = () => { this.status = "live"; this.cameBack = true; this.onChange(); };
    source.onerror = () => {
      if (source.readyState !== EventSource.CLOSED || this.unloading) return;
      // A reload also closes the stream; if this page is still here a second
      // later, the server forgot the room: reopen it with the same code.
      setTimeout(() => {
        if (this.source !== source || this.unloading) return;
        this.reopen();
      }, 1000);
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  // keep: this tab goes on with the same room (Return to room), so the room stays remembered.
  close({ keep = false } = {}) {
    this.closed = true;
    this.source?.close();
    this.source = null;
    if (!keep) sessionStorage.removeItem(HOST_KEY);
    this.status = "off";
  }

  save() { this.keep(rosterKey(this.code), JSON.stringify(this.characters)); }
  keep(key, value) {
    try { localStorage.setItem(key, value); } catch {
      // This browser's storage is full: go on (players still get everything), and tell the GM once.
      if (this.fullTold) return;
      this.fullTold = true;
      this.toInbox({ from: "network", fromName: "Vector", to: "gm", toName: "GM", text: "This browser's storage is full, so changes are NOT being saved. Save a campaign file now (Settings), then clear some space in this browser." });
    }
  }

  // ---- Campaign files (Jason, 2026-11-29) ----
  // Everything this room keeps on the GM's computer, for engine/campaignfile.js.
  campaignData({ npcs = [], commandWindowBonus = 0 } = {}) {
    return { room: this.code, characters: this.characters, clock: this.clock, milestones: this.milestones, npcs, commandWindowBonus, weaponStock: this.weaponStock, story: this.story, setup: this.setup, blackMarket: this.bmUnlocked, networkRoom: this.net, lore: this.lore, topDamage: this.topDamage, graves: this.graves, bmRoom: this.bmRoom };
  }

  // Replace this room's campaign with one read from a file (readCampaignFile).
  // The party, play clock (paused) and Milestone count move into this room;
  // players get their characters back as they (re)join with the same device.
  loadCampaign(campaign) {
    this.characters = campaign.party;
    for (const c of Object.values(this.characters || {})) { if (c?.network) upgradeNetwork(c.network); if (c?.race) c.race = raceName(c.race); applyRaceStart(c); }
    for (const pid of Object.keys(this.loadRequests)) this.send({ type: "load-done", ok: false, text: "The GM opened another campaign. Ask again if you still want to load it." }, pid);
    this.loadRequests = {};
    this.checks = []; // checks still waiting belong to the campaign that was here
    this.save();
    this.keep(this.milestoneKey, String(campaign.milestones));
    this.weaponStock = campaign.weaponStock;
    this.bmUnlocked = Boolean(campaign.blackMarket);
    if (campaign.story) this.story = campaign.story;
    if (campaign.setup) this.setup = { ...campaign.setup, locked: true };
    if (campaign.networkRoom) this.net = campaign.networkRoom;
    this.clock = { ...campaign.clock, runningSince: null };
    this.lore = campaign.lore;
    this.topDamage = campaign.topDamage;
    this.graves = campaign.graves || [];
    if (campaign.bmRoom) { this._bmRoom = campaign.bmRoom; this._bmRoomCode = this.code; this.saveBmRoom(); } // once-per-session limits count by its session
    this.rescueInbox();
    this.saveClock(); // also delivers anything due, tells the players and redraws
  }

  receive(msg) {
    this.dog?.heard(msg);
    if (msg.type === "beat") return;
    if (msg.type === "replaced") {
      // This room was opened as GM somewhere else; step aside quietly.
      this.source?.close();
      this.status = "replaced";
      this.onChange();
      return;
    }
    if (msg.type === "players") {
      this.players = msg.players; this.broadcast(); this.onChange();
      // This computer was the one that dropped out: what it sent meanwhile never left it.
      if (this.cameBack) { this.cameBack = false; for (const p of this.players || []) if (p.online !== false) this.resendChecks(p.id); }
    }
    else if (msg.type === "hello") { if (msg.watch) { this.sendStream(msg.from); this.broadcast(msg.from); } else { this.broadcast(msg.from); this.sendSignal(msg.from); this.resendChecks(msg.from); } } // a stream overlay shows the party between fights
    else if (msg.type === "from-player") this.fromPlayer(msg.from, msg.message || {});
  }

  fromPlayer(playerId, message) {
    if (this.embedded) this.loadRoster(); // the fight page writes the party too: never save an older copy over it
    // A change the phone made while it couldn't reach this computer (or one it's sending again): applied once,
    // then confirmed with the character as it is now (net/held.js).
    if (message.heldId) {
      const id = cleanHeldId(message.heldId);
      const { heldId, ...rest } = message;
      if (firstArrival(this.code, id)) this.fromPlayer(playerId, rest);
      const c = this.characters[playerId];
      this.send({ type: "held-ack", id, character: c ? this.playerView(c) : null, gone: !c }, playerId);
      return;
    }
    if (message.type === "got") return playerGot(this.code, playerId, String(message.mid || ""));
    if (message.type === "check-result") return this.checkResult(playerId, message);
    if (message.type === "lore-seen") {
      const lore = this.lore, n = Math.min(lore.due, Math.floor(Number(message.n) || 0));
      if (this.characters[playerId] && n > (lore.seen[playerId] || 0)) { lore.seen[playerId] = n; this.lore = lore; }
      return;
    }
    if (message.type === "gm-message") {
      const text = String(message.text || "").trim();
      if (text) this.toInbox({ from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text });
      return;
    }
    if (message.type === "self-check") {
      // A player's own check on one of their Skills (Jason, 2026-11-29):
      // the GM's computer sends it back like any check, so the dice are
      // checked here, and the result lands in the GM's inbox.
      const c = this.characters[playerId];
      const skill = String(message.skill || "");
      if (!c || !EVERY_SKILL.includes(skill) || !(c.skills?.[skill] > 0)) return;
      const attr = skillFamily(skill);
      if (!c.attributes[attr]?.visible) return this.send({ type: "error", text: `You can't roll ${skill} on your own. Ask the GM for this check.` }, playerId);
      // A new self-check replaces one still waiting (its window may have been closed).
      this.checks = (this.checks || []).filter((k) => !(k.self && k.playerId === playerId && k.status === "waiting"));
      return this.sendCheck(playerId, { attr, skill, text: String(message.text || "Self-check").slice(0, 120), self: true });
    }
    if (message.type === "request") {
      const action = REQUEST_ACTIONS[message.action];
      if (!action || !this.characters[playerId]) return;
      // The action checks what was asked (e.g. which rest); null = refused.
      const extra = action.check ? action.check(this, playerId, message) : {};
      if (!extra) return;
      // One waiting request of a kind per player: a new one replaces it.
      this.inbox = this.inbox.filter((e) => !(e.from === playerId && e.request?.action === message.action && e.request.status === "pending"));
      const label = typeof action.label === "function" ? action.label(extra) : action.label;
      this.toInbox({ kind: "request", from: playerId, fromName: this.nameOf(playerId), to: "gm", toName: "GM", text: String(message.text || ""), request: { action: message.action, label, ...extra } });
      return;
    }
    if (message.type === "net") return this.netFromPlayer(playerId, message);
    if (message.type === "superior-reverence") return this.superiorReverence(playerId);
    if (message.type === "revered-advancement") return this.reveredAdvancement(playerId);
    if (message.type === "shake-eight") return this.shakeEight(playerId);
    if (message.type === "golden-token") { if (useGoldenToken(this.characters[playerId]).ok) { this.save(); this.broadcast(); this.onChange(); } return; }
    if (message.type === "logo-call") return this.logoCall(playerId, message);
    if (message.type === "start-fame") return this.startFame(playerId); // the 15 Ball
    if (message.type === "dt-invert") return invertCheck(this, playerId, { checkId: String(message.checkId || "") }); // Inverted Outcome on another player's check
    if (message.type === "sh-read-receipts") return this.readReceipts(playerId);
    if (message.type === "sh-leak") return this.leakScript(playerId);
    // Ghost Eyes (2026-12-06): a quiet line after each hallucination, already read.
    if (message.type === "ghost-send") return this.ghostSend(playerId, message);
    if (message.type === "ghost-answer") return this.ghostOffers?.[String(message.key || "")]?.(playerId, Boolean(message.ok));
    if (message.type === "hallucination") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      // #47 bit them: remembered for #69 (2026-12-16).
      if (String(message.name || "").startsWith(SKULL_BITE) && !c.skullBitten) { c.skullBitten = true; this.save(); this.broadcast(); }
      const xp = eightOn(c, "visions") ? EIGHT.xp : 0; // the Magic 8 Ball's award 1
      if (xp) { c.xp = (c.xp || 0) + xp; this.save(); this.broadcast(); }
      return this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} just hallucinated: ${String(message.name || "").slice(0, 120)}${message.truth ? " (true)" : ""}${this.characters[message.by] && message.by !== playerId ? ` (sent by ${this.characters[message.by].name}'s Solar Eclipse)` : ""}${xp ? ` (+${xp} XP)` : ""}`, unread: false });
    }
    // #68 (2026-12-16): arm the Reverence glitch for this player's next spend (engine/revglitch.js).
    if (message.type === "rev-glitch-arm") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      armRevGlitch(c);
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #67 was found and ran off: remembered for #79 (2026-12-21), where it climbs out of the lens.
    if (message.type === "lens-head-seen") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c) || c.lensHeadSeen) return;
      c.lensHeadSeen = true;
      this.save(); this.broadcast();
      return;
    }
    // #76 (2026-12-21): an extra die for this player's next check outside a fight (engine/extradie.js).
    if (message.type === "extra-die-arm") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c) || !armExtraDie(c)) return;
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #75 (2026-12-21): the wheel of misfortune stopped; its prize is real.
    if (message.type === "wheel-prize") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      const what = applyWheelPrize(c, message.prize, this.bmRoom.session);
      if (!what) return;
      this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name}'s wheel landed on ${what}.`, unread: false });
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #87 (2026-12-22): Vector: Escape the Network: the Karma, Yomi and personal Milestone won in the game are real.
    if (message.type === "escape-prize") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      const got = applyEscapePrize(c, message);
      if (!got) return;
      if (got.milestone) this.ownMilestone(c);
      this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} played Escape the Network and won ${got.text}.`, unread: false });
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #89 (2026-12-22): the 096 maze: the Karma found in it is real. One Inbox line, once it's over.
    if (message.type === "maze-prize") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      const got = applyMazePrize(c, message);
      if (!got) return;
      if (got.text) this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} ${got.text}.`, unread: false });
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #92 (2026-12-28): the black screen that says hello: what its ending gives or takes is real (engine/hello.js).
    if (message.type === "hello-end") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      const what = applyHello(c, message.end);
      if (!what) return;
      this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} talked to the black screen and ${what}.`, unread: false });
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #80 (2026-12-21): the claw machine: the ball that fell down the chute is a real Ability. Offers of it are swapped.
    if (message.type === "claw-prize") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c)) return;
      const info = applyClawPrize(c, message.id);
      if (!info) return;
      refreshOffers(c);
      this.toInbox({ kind: "hallucination", from: playerId, fromName: c.name, to: "gm", toName: "GM", text: `${c.name} won a new Ability from the claw machine: ${info.name}.`, unread: false });
      if (info.pool !== "null" && info.attr !== "NUL") this.streamEvent("cards", playerId, { what: "ability", id: info.id });
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    // #69 (2026-12-16): the skull flew past this Ghostwalker; it flies past every other active PC in turn.
    if (message.type === "skull-flyby") {
      const c = this.characters[playerId];
      if (!c || !hallucinates(c) || !c.skullBitten) return;
      const others = this.players.filter((p) => p.online && p.id !== playerId && this.characters[p.id] && !this.characters[p.id].deceased);
      others.forEach((p, i) => this.send({ type: "skull-flyby", order: i + 1 }, p.id));
      return;
    }
    if (message.type === "milestone-open") return this.openMilestone(playerId, Number(message.n));
    if (message.type === "milestone-reroll") return this.rerollMilestone(playerId, { n: Number(message.n), locks: message.locks });
    if (message.type === "milestone-choice") return this.chooseMilestone(playerId, { n: Number(message.n), pick: message.pick, locks: message.locks, bans: message.bans });
    if (message.type === "buy") return this.buy(playerId, message.cart);
    // A dead character's player starts over (only once the GM has made the death permanent)
    if (message.type === "new-after-death") { if (this.characters[playerId]?.deceased) this.deleteCharacter(playerId); return; }
    if (message.type === "bm-buy") return this.bmBuy(playerId, String(message.itemId || ""));
    if (message.type === "bm-open") return this.bmOpen(playerId);
    if (message.type === "bm-close") return this.bmClose(playerId);
    if (message.type === "bm-insight") return this.bmInsightAsk(playerId, String(message.dealer || ""), String(message.attr || ""));
    if (message.type === "bm-burn") return this.bmBurn(playerId, String(message.dealer || ""));
    if (message.type === "use-item") return this.useItem(playerId, message);
    if (message.type === "give") return this.playerGive(playerId, message);
    if (message.type === "mandela") return this.mandela(playerId, message);
    if (message.type === "courier") return this.courier(playerId, message);
    if (message.type === "shapeshift") return this.shapeshift(playerId, String(message.sprite || ""));
    if (message.type === "prime") return this.prime(playerId, message);
    if (message.type === "equip") {
      // Wearing armor or holstering a gun (mid-fight, the fight screen handles it).
      const c = this.characters[playerId];
      if (!c) return;
      // Gun attachments (between fights).
      const a = message.attach;
      const result = message.sell ? sellItem(c, message.sell) : message.discard ? discardItem(c, message.discard)
        : message.repair ? repairItem(c, message.repair, this.clockNow) : a ? (a.remove ? detachFrom(c, a.uid, a.id) : attachTo(c, a.uid, a.id)) : wearItem(c, message.slot, message.uid || null);
      if (!result.ok) return this.send({ type: "shop-error", text: result.error }, playerId);
      this.save();
      this.broadcast();
      this.onChange();
      return;
    }
    if (message.type === "spend-xp") {
      // The GM's computer checks the price and applies it (players can't fake a sheet).
      const c = this.characters[playerId];
      if (!c) return;
      const result = buy(c, message.purchase || {});
      if (result.stale) return; // a repeat of a purchase already made
      if (!result.ok) return this.send({ type: "error", text: result.error }, playerId);
      this.save();
      this.send({ type: "purchased", text: result.text, cost: result.cost, revealed: result.revealed || null }, playerId);
      this.broadcast();
      this.onChange();
      return;
    }
    if (message.type === "spend-reverence") {
      const c = this.characters[playerId];
      let n = Math.floor(Number(message.amount) || 0);
      // Practice Roll: a 1-point reroll only once a session, and only with the Ability.
      if (n === 1 && message.practice) {
        if (!ownsAbility(c, "practice-roll") || c.practiceRollSpent) n = 0;
      }
      if (c?.reverenceUnlocked && n > 0 && (c.reverence || 0) >= n) {
        const spent = spendRev(c, n, this.bmRoom.session); // #68: a glitch gives +1 (the reroll already happened on the phone)
        if (spent.glitch) this.send({ type: "rev-glitch", before: spent.before, after: spent.after }, playerId);
        else if (message.practice && n === 1) c.practiceRollSpent = true;
        this.save();
        this.broadcast();
        this.onChange();
      }
      return;
    }
    if (message.type === "load-character") {
      // A player wants to use a character from a saved file. Cleaned here
      // (never trusted), then it waits for the GM to accept or decline.
      const character = cleanCharacter(message.character);
      if (!character) return this.send({ type: "load-done", ok: false, text: "That file isn't a Vector character." }, playerId);
      this.loadRequests = { ...this.loadRequests, [playerId]: { character, at: Date.now() } };
      this.onChange();
      return;
    }
    if (message.type === "tour-done") {
      const c = this.characters[playerId];
      if (!c?.touring) return;
      delete c.touring;
      this.save(); this.broadcast(); this.onChange();
      return;
    }
    if (message.type === "set-backstory") return this.setBackstory(playerId, message.text);
    if (message.type !== "create") return;
    if (this.characters[playerId]) return this.send({ type: "error", text: "You already have a character in this room. Ask the GM if you need a new one." }, playerId);
    const others = Object.entries(this.characters).filter(([pid]) => pid !== playerId).map(([, c]) => c);
    const { character, error } = buildRoomCharacter(playerId, message.choices, this.setup, others, { built: Boolean(message.built) });
    if (error) return this.send({ type: "error", text: error }, playerId);
    if (message.choices?.answers) character.touring = true; // their first tour comes next: no fights until it's done
    this.characters[playerId] = character;
    this.save();
    this.send({ type: "created" }, playerId);
    this.broadcast();
    this.onChange();
  }

  // ---- Character files (Settings: Export / Print / Load) ----
  // Give a player a character from a file (the GM's own load, or a player's
  // request the GM accepted). It replaces their current character. The GM's
  // own Network record wins over a player's file (a player's copy only has
  // what they could see).
  setCharacter(playerId, loaded, { keepNetwork = false } = {}) {
    const character = cleanCharacter(loaded);
    if (!character) return null;
    const before = this.characters[playerId];
    character.id = `pc-${playerId.slice(0, 8)}`;
    character.playerId = playerId;
    if (keepNetwork && before?.network) character.network = before.network;
    if (before?.pendingMilestones) character.pendingMilestones = before.pendingMilestones;
    // Someone else has their icon: they get a free one (Jason, 2026-12-23: two PCs never share one).
    const others = Object.entries(this.characters).filter(([pid]) => pid !== playerId).map(([, c]) => c);
    const own = ownSprite(character), free = freeSprite(others, own);
    if (free !== own) { character.sprite = free; delete character.trueSprite; }
    refreshOffers(character); // (an open card may offer something this one already has)
    this.characters[playerId] = character;
    this.forgetBusiness(playerId, before);
    this.save();
    this.broadcast();
    this.onChange();
    return character;
  }

  // A character left (deleted, or another took its place): its chain steps, waiting checks and Black Market lines go too.
  forgetBusiness(playerId, before) {
    if (!before) return;
    for (const t of before.netTasks || []) this.chainLost(playerId, t, "gone");
    if ((this.checks || []).some((k) => k.playerId === playerId && k.status === "waiting")) this.checks = this.checks.filter((k) => !(k.playerId === playerId && k.status === "waiting"));
    const old = (e) => (e.drop?.playerId === playerId && e.drop.stage !== "done" && !bmOrder(this.characters[playerId], e.drop.orderId)) || (e.request?.action === "net-task" && e.request.status === "pending" && e.from === playerId);
    if (this.inbox.some(old)) this.inbox = this.inbox.filter((e) => !old(e));
  }

  // Kept with the room: a reload of the GM's page used to lose them while the phone went on waiting.
  get loadRequests() {
    if (!this.code) return {};
    if (!this._loads || this._loadsCode !== this.code) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(loadsKey(this.code)) || "{}") || {}; } catch { /* damaged: none */ }
      this._loads = Object.fromEntries(Object.entries(saved).filter(([, r]) => r?.character && Date.now() - (r.at || 0) < CHECK_WAITS));
      this._loadsCode = this.code;
    }
    return this._loads;
  }
  set loadRequests(requests) {
    this._loads = requests;
    this._loadsCode = this.code;
    try { if (Object.keys(requests).length) localStorage.setItem(loadsKey(this.code), JSON.stringify(requests)); else localStorage.removeItem(loadsKey(this.code)); } catch { /* storage full or blocked */ }
  }
  forgetLoad(playerId) { const { [playerId]: gone, ...rest } = this.loadRequests; this.loadRequests = rest; }

  acceptLoad(playerId) {
    const request = this.loadRequests[playerId];
    if (!request) return;
    this.forgetLoad(playerId);
    this.buryIfDead(this.characters[playerId]);
    const c = this.setCharacter(playerId, request.character, { keepNetwork: true });
    this.send({ type: "load-done", ok: Boolean(c), text: c ? `The GM accepted ${c.name}.` : "That file couldn't be loaded." }, playerId);
  }

  declineLoad(playerId) {
    const request = this.loadRequests[playerId];
    if (!request) return;
    this.forgetLoad(playerId);
    this.send({ type: "load-done", ok: false, text: `The GM declined loading ${request.character.name}.` }, playerId);
    this.onChange();
  }

  // GM tool: let this player make a new character (deletes the current one).
  deleteCharacter(playerId) {
    const before = this.characters[playerId];
    this.buryIfDead(before);
    delete this.characters[playerId];
    this.forgetBusiness(playerId, before);
    this.save();
    this.broadcast();
    this.onChange();
  }

  // ---- The GM's HP tools on the Party tab (playtest, 2026-12-04) ----
  // Heal: Core ✕ first, then Stability ○ (like a rest); amount Infinity = full.
  // During a fight (the GM Menu over it) the fighter on the map is the one that changes: the fight page does it and
  // answers with { amount, bars }, or null when they aren't in the fight.
  inTheFight(playerId, op, amount) { return (this.embedded && this.fightHp?.(playerId, op, amount)) || null; }
  heal(playerId, amount) {
    const c = this.characters[playerId];
    if (!c || c.deceased) return;
    const fought = this.inTheFight(playerId, "heal", amount);
    if (fought) {
      const card = { kind: "Heal", amount: fought.amount, text: amount === Infinity ? "full" : "", bars: fought.bars };
      this.send({ type: "gift", ...card }, playerId);
      this.streamEvent("cards", playerId, { what: "gift", ...card });
      return;
    }
    let left = amount === Infinity ? Infinity : Math.max(0, Math.floor(Number(amount) || 0));
    if (!left) return;
    const core = Math.min(left, CONFIG.coreMarks - c.hp.core);
    c.hp.core += core; left -= core;
    const stability = Math.min(left, CONFIG.stabilityMarks - c.hp.stability);
    c.hp.stability += stability;
    const before = hpBars(c, -(core + stability));
    if (amount === Infinity) { c.exertion.max = exertionMax(c); c.exertion.current = c.exertion.max; }
    this.send({ type: "gift", kind: "Heal", amount: core + stability, text: amount === Infinity ? "full" : "", bars: [before[0], hpBars(c)[0]] }, playerId);
    this.streamEvent("cards", playerId, { what: "gift", kind: "Heal", amount: core + stability, text: amount === Infinity ? "full" : "", bars: [before[0], hpBars(c)[0]] });
    this.save(); this.broadcast(); this.onChange();
  }

  // -1 Exertion (Jason, 2026-12-23: "give the GM an option to reduce a players current Exertion by 1"). In a fight the
  // fight history says so; between fights the player gets a short message.
  takeExertion(playerId) {
    const c = this.characters[playerId];
    if (!c || c.deceased) return false;
    const fought = this.inTheFight(playerId, "exert");
    if (fought) return fought.amount > 0;
    if (!((c.exertion?.current || 0) > 0)) return false;
    c.exertion.current -= 1;
    this.send({ type: "message", text: `You lose 1 Exertion (${c.exertion.current} of ${c.exertion.max} left).`, from: "gm" }, playerId);
    this.save(); this.broadcast(); this.onChange();
    return true;
  }

  // A character at 0 HP or less: back on their feet at 1 HP (one Core ✕).
  reviveOne(playerId) {
    const c = this.characters[playerId];
    if (!c || c.deceased) return;
    if (!this.inTheFight(playerId, "revive")) {
      if (c.hp.core > 0) return;
      c.hp = { stability: Math.max(0, c.hp.stability), core: 1 };
    }
    this.send({ type: "gift", kind: "Revive", amount: 1, text: "" }, playerId);
    this.streamEvent("cards", playerId, { what: "gift", kind: "Revive", amount: 1 });
    this.save(); this.broadcast(); this.onChange();
  }

  // Permanently Kill: the sheet stays (stamped DECEASED) until the player makes a new character.
  killForever(playerId) {
    const c = this.characters[playerId];
    if (!c || c.deceased) return;
    this.inTheFight(playerId, "kill");
    c.deceased = true;
    c.diedHow = "instant";
    for (const t of c.netTasks || []) if (["open", "claimed", "waiting"].includes(t.status)) { this.chainLost(playerId, t, "gone"); t.status = "expired"; t.goneAt = this.clockNow + NET_RULES.fadeMs; } // (reported once: not again when they make a new character)
    // Its finished task isn't waiting for a yes any more.
    const done = (e) => e.request?.action === "net-task" && e.request.status === "pending" && e.from === playerId;
    if (this.inbox.some(done)) this.inbox = this.inbox.filter((e) => !done(e));
    this.save(); this.broadcast(); this.onChange();
  }

  kick(playerId) {
    return post(`/api/room/${this.code}/kick`, { token: this.token, player: playerId }).catch(() => {});
  }

  // ---- GM tools: Prompt / Give / Message ----
  // `to` is a player id, a list of them, or "all" (every player with a character).
  targets(to) {
    if (Array.isArray(to)) return [...new Set(to)].filter((pid) => this.characters[pid]);
    // The dead are left out of "All" (Jason, 2026-12-23); picked by name they still get it.
    return to === "all" ? Object.keys(this.characters).filter((pid) => !this.characters[pid].deceased) : this.characters[to] ? [to] : [];
  }

  // Ask for an Attribute (+ Skill) check. A hidden Attribute is revealed at
  // Rating 1 first ("reveal a hidden Attribute when the GM calls for a roll
  // using it"). dc 0 = an open roll.
  // keywordId: a Keyword check; beating the Difficulty earns its reward.
  // A check sent while the phone was away was lost, and the GM saw "rolling…" for good: send it again when it's back.
  // (The phone shows each check once.)
  resendChecks(playerId) {
    for (const message of unconfirmed(this.code, playerId)) post(`/api/room/${this.code}/to-players`, { token: this.token, to: playerId, message }).catch(() => {});
    for (const k of [...(this.checks || [])].reverse()) if (k.playerId === playerId && k.status === "waiting" && k.sentCheck) this.send({ type: "check", check: k.sentCheck }, playerId);
  }
  // The checks out and the last results, kept with the room (a reload of the GM's page, or a fight starting or ending,
  // used to lose the ones still waiting, and the player's roll with them).
  get checks() {
    if (!this._checks || this._checksCode !== this.code) {
      let list = [];
      try { list = JSON.parse(localStorage.getItem(checksKey(this.code)) || "[]"); } catch { /* damaged: none */ }
      this._checks = (Array.isArray(list) ? list : []).filter((k) => k?.id && (k.status !== "waiting" || Date.now() - (k.sentAt || 0) < CHECK_WAITS));
      this._checksCode = this.code;
    }
    return this._checks;
  }
  set checks(list) { this._checks = list; this._checksCode = this.code; this.saveChecks(); }
  saveChecks() {
    // Every one still waiting stays, however many; of the finished ones, the newest.
    const all = this.checks;
    const done = all.filter((k) => k.status !== "waiting").slice(0, CHECKS_KEPT);
    this._checks = all.filter((k) => k.status === "waiting" || done.includes(k));
    try { localStorage.setItem(checksKey(this.code), JSON.stringify(this._checks)); } catch { /* storage full or blocked */ }
  }
  sendCheck(to, { attr, skill = "", dc = 0, text = "", keywordId = null, self = false, insight = null, secondOf = null }) {
    if (![...ATTRIBUTES, "NUL"].includes(attr) || (skill && !EVERY_SKILL.includes(skill))) return 0;
    // Null (Ghost Eyes): only characters with Ghost Eyes have it; nobody else is asked.
    const list = this.targets(to).filter((pid) => attr !== "NUL" || this.characters[pid]?.attributes?.NUL);
    const outgoing = [];
    for (const pid of list) {
      const c = this.characters[pid];
      if (!c.attributes[attr].visible) {
        const had = exertionMax(c);
        c.attributes[attr].visible = true;
        growExertion(c, had); // Willpower gives Exertion as soon as it's known
      }
      // The exact dice go with the check (Jason, 2026-11-29: a check on a
      // hidden Attribute could reach the phone before the reveal did, so it
      // rolled other dice and the GM threw the result away).
      const pool = rollingDice(c, attr);
      const check = { id: `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, attr, skill, dc: Math.max(0, Math.floor(dc) || 0), text: String(text).slice(0, 200), pool, ...(dc && !self && !insight && this.secretDc ? { secret: true } : {}), ...(self ? { self: true } : {}), ...(insight ? { kicker: "Insight", quiet: true } : {}) };
      this.checks.unshift({ ...check, playerId: pid, name: c.name, status: "waiting", sentAt: Date.now(), sentCheck: check, ...(keywordId ? { keywordId } : {}), ...(insight ? { insight } : {}), ...(secondOf ? { secondOf } : {}) });
      outgoing.push([check, pid]);
    }
    this.saveChecks();
    this.save();
    // The updated sheet (a revealed Attribute) goes first, then the check.
    this.broadcast();
    for (const [check, pid] of outgoing) this.send({ type: "check", check }, pid);
    this.onChange();
    return list.length;
  }

  checkResult(playerId, { id, results, throws, total, coin, tricks, invert, extra, exertion, inFight }) {
    const entry = this.checks?.find((c) => c.id === id && c.playerId === playerId && c.status === "waiting");
    const character = this.characters[playerId];
    if (!entry || !character) return;
    // Physical dice: the player did all the math and sent one number (Jason,
    // 2026-11-30); it can't be checked against dice, so it's marked "typed".
    // Coin Flip (Chaos Engineer): the GM's computer counts the flip and sets the total itself.
    if (coin === "heads" || coin === "tails") {
      if (!entry.dc || !useCoinFlip(character, this.bmRoom.session)) return;
      const t = coinTotal(character, entry.dc, coin === "heads");
      Object.assign(entry, { status: "done", results: [], coin, total: t, ...checkVerdict(t, entry.dc, fameOn(character)), doneAt: Date.now() });
      entry.text = `${entry.text ? `${entry.text} ` : ""}(Coin Flip: ${coin})`;
      // Winning the toss: +1 Reverence (Jason, 2026-12-13)
      if (coin === "heads" && coinReverence(character, this.bmRoom.session)) this.send({ type: "message", text: `🪙 Heads: +1 Reverence.${lastAuto(character, this.bmRoom.session)}` }, playerId);
      this.save();
      this.streamCheck(playerId, entry);
      this.afterCheck(playerId, entry, character);
      this.broadcast();
      return;
    }
    // Exertion spent on the check (Jason, 2026-12-23): only points they have, a d12 each; any spend ignores the Core penalty.
    const spent = Math.min(Math.max(0, Math.floor(Number(exertion) || 0)), character.exertion?.current || 0);
    const pay = () => {
      if (!spent) return;
      character.exertion.current -= spent;
      entry.text = `${entry.text ? `${entry.text} ` : ""}(${spent} Exertion)`;
      this.save();
      this.broadcast();
    };
    if (total != null) {
      let t = Math.floor(Number(total));
      if (!Number.isFinite(t) || t < 0 || t > 9999) return;
      pay();
      const ball = checkLuck(character, entry.id, [], t); // the 14 Ball
      if (ball) { t += ball; entry.text = `${entry.text ? `${entry.text} ` : ""}(14 Ball: +${ball})`; }
      Object.assign(entry, { status: "done", results: [], typed: true, total: t, ...checkVerdict(t, entry.dc, fameOn(character)), doneAt: Date.now() });
      this.streamCheck(playerId, entry);
      this.afterCheck(playerId, entry, character);
      return;
    }
    // The phone sends every throw; replaying them here checks the dice and
    // applies Die Fusion / Dice Explosions! the same way.
    const own = Array.isArray(entry.pool) && entry.pool.length ? entry.pool : rollingDice(character, entry.attr);
    const pool = [...own, ...Array(spent).fill(CONFIG.exertion.dieSides)];
    const owners = checkOwners({ attribute: entry.attr, count: own.length, exertion: spent });
    // The extra die (hallucination #76) is the last throw.
    const joined = extra && Array.isArray(throws) && throws.length > 1 && throws.every(Array.isArray) ? replayExtra(character, pool, owners, throws) : null;
    const run = joined ? joined.run : replayRun(character, pool, owners, Array.isArray(throws) ? throws : [results]);
    // Dice that don't match the pool: keep the result anyway (marked), rather
    // than leaving the GM waiting forever.
    if (run) results = run.values;
    else if (Array.isArray(results) && results.length && results.every((v) => Number.isInteger(v) && v >= 1 && v <= 100)) entry.unchecked = true;
    else return;
    const check = checkTotal({ results, skill: entry.skill ? skillForRolls(character, entry.skill) : 0, corePenalty: spent ? Math.min(0, corePenalty(character)) : corePenalty(character), modifier: entry.unchecked ? 0 : checkBonus(character, results, { sevens: run?.sevens, inFight: Boolean(inFight) }) });
    const ball = checkLuck(character, entry.id, results, check.total); // the 14 Ball
    if (ball) { check.total += ball; entry.text = `${entry.text ? `${entry.text} ` : ""}(14 Ball: +${ball})`; }
    // Dice tricks (engine/dicetricks.js): count Weighted Dice / Probability Bend / Lucky Glitch; Inverted Outcome flips a critical.
    const dt = tricks?.length || invert ? hostCheckTricks(character, { ...entry, pool }, { tricks, invert, throws }, check.total, this.bmRoom.session) : null;
    if (dt?.unchecked) entry.unchecked = true;
    if (dt?.glitch) this.send({ type: "rev-glitch", before: dt.glitch.before, after: dt.glitch.after }, playerId);
    if (dt?.notes.length) entry.text = `${entry.text ? `${entry.text} ` : ""}(${dt.notes.join(", ")})`;
    const final = dt ? dt.total : check.total;
    Object.assign(entry, { status: "done", results, total: final, ...checkVerdict(final, entry.dc, fameOn(character)), doneAt: Date.now() });
    pay();
    if (joined?.sides) entry.text = `${entry.text ? `${entry.text} ` : ""}(Extra die: d${joined.sides} rolled ${joined.value})`;
    if (dt || joined?.sides) { this.save(); this.broadcast(); } // the player's uses (and Reverence) on their sheet
    // *The stream never shows the extra die (a hallucination is private): what it added counts as "Other".
    if (joined) this.streamCheck(playerId, entry, { pool, owners, spent, throws: joined.mine, check: checkTotal({ results: joined.own.values }), character });
    else this.streamCheck(playerId, entry, { pool, owners, spent, throws: run ? (Array.isArray(throws) ? throws : [results]) : null, check, character, inverted: Boolean(invert) && final !== check.total });
    this.afterCheck(playerId, entry, character);
  }

  // The finished check for the stream overlay: the dice as thrown, the parts of the total and the result. Never the GM's
  // words, and no Difficulty when it's secret. Insight on a dealer stays private; self-checks have their own switch.
  streamCheck(playerId, entry, { pool = [], owners = pool.map(() => entry.attr), spent = 0, throws = null, check = null, character = null, inverted = false } = {}) {
    if (entry.insight || entry.attr === "NUL") return; // Null is a secret Attribute: it never goes on the stream
    const rolls = [];
    if (throws) { // each throw with its dice (Dice Explosions! add more)
      const run = newDiceRun(pool, owners);
      for (const values of throws) { if (!run.pending) break; rolls.push({ sides: [...run.pending.sides], values: [...values] }); addThrow(run, character, values); }
    }
    const core = character ? (spent ? Math.min(0, corePenalty(character)) : corePenalty(character)) : 0, skill = entry.skill && character ? skillForRolls(character, entry.skill) : 0;
    const other = check ? entry.total - (check.kept || []).reduce((a, b) => a + b, 0) - skill + core : 0; // Lucky 7's, dice tricks…
    const kind = entry.critical === "success" ? "crit-win" : entry.critical === "fail" ? "crit-lose" : entry.success == null ? null : entry.success ? "win" : "lose";
    // Inverted, the total is exactly double or half the Difficulty: with a secret one, only how it went.
    if (inverted && entry.secret) return this.streamEvent(entry.self ? "self" : "checks", playerId, { what: "check", attr: entry.attr, skill: entry.skill || "", rolls: [], coin: null, total: null, kind, difficulty: null, kept: [], skillValue: 0, mods: [] });
    this.streamEvent(entry.self ? "self" : "checks", playerId, {
      what: "check", attr: entry.attr, skill: entry.skill || "", rolls, coin: entry.coin || null, total: entry.coin ? null : entry.total, kind,
      difficulty: entry.dc && !entry.secret ? entry.dc : null, kept: check?.kept || [], skillValue: skill, mods: [["Core", -core], ["Other", other]].filter(([, v]) => v),
    });
  }

  // A check is in: the self-check's inbox note, a Keyword's reward.
  afterCheck(playerId, entry, character) {
    this.saveChecks();
    offerInverts(this, playerId, entry); // Inverted Outcome (Chaos Engineer): other players may turn a critical round
    // Insight on a Black Market dealer: it moves their cheat chance; the GM's inbox notes it (Jason, 2026-12-06).
    if (entry.insight) {
      const v = checkVerdict(entry.total, entry.dc, entry.critical === "success");
      let kind = v.critical === "success" ? "crit-win" : v.critical === "fail" ? "crit-lose" : v.success ? "win" : "lose";
      // Second Opinion (Black Courier): roll twice, keep the better.
      const RANK = ["crit-lose", "lose", "win", "crit-win"];
      if (entry.secondOf) { if (RANK.indexOf(entry.secondOf) > RANK.indexOf(kind)) kind = entry.secondOf; }
      else if (kind !== "crit-win" && ownsAbility(character, "bc:second-opinion")) {
        this.sendCheck(playerId, { attr: entry.attr, skill: entry.skill, dc: entry.dc, text: `Second Opinion: read @${entry.insight} again. The better roll counts.`, self: true, insight: entry.insight, secondOf: kind });
        this.save();
        this.onChange();
        return;
      }
      bmState(character, this.bmRoom, this.clockNow);
      const change = bmInsight(character, entry.insight, kind);
      const what = { "crit-win": "critical success", win: "success", lose: "failure", "crit-lose": "critical failure" }[kind];
      this.toInbox({ from: playerId, fromName: character.name, to: "gm", toName: "GM", text: `${character.name} used Insight on @${entry.insight}: ${entry.attr} + ${entry.skill} ${entry.total} vs ${entry.dc}, ${what} (cheat chance ${change > 0 ? "+" : ""}${change}%).` });
      this.save();
      this.bmShopUpdate(playerId);
      this.onChange();
      return;
    }
    if (entry.self) this.toInbox({ kind: "self-check", from: playerId, fromName: character.name, to: "gm", toName: "GM", text: entry.text, check: entry });
    if (entry.critical === "success") { addRecord(character, "crits"); this.save(); this.broadcast(); }
    // Luck Snowball (Chaos Engineer): a Critical Success gives +1 Reverence.
    if (entry.critical === "success" && luckSnowball(character, this.bmRoom.session)) { this.send({ type: "message", text: `🍀 Luck Snowball: +1 Reverence.${lastAuto(character, this.bmRoom.session)}` }, playerId); this.save(); this.broadcast(); }
    // A Keyword check that succeeded: its reward goes to that player only.
    // Both ON SUCCESS effects (Jason, 2026-12-14). A Keyword since changed to a file Keyword has none.
    const kw = entry.keywordId && this.story.keywords.find((k) => k.id === entry.keywordId && k.does !== "file");
    if (kw && entry.success) {
      entry.rewarded = true;
      applyKeywordEffects(this, kw, playerId, `${character.name} passed ${kw.keyword}`);
    }
    this.onChange();
  }

  // Send a Keyword's check (by name or id) to someone (or "all").
  sendKeyword(to, nameOrId, text = "") {
    const kw = this.story.keywords.find((k) => k.id === nameOrId) || findKeyword(this.story, nameOrId);
    if (!kw || kw.does === "file") return 0; // a file Keyword opens a popup on the GM's screen instead
    return this.sendCheck(to, { attr: kw.attr, skill: kw.skill, dc: kw.dc, text: text || kw.keyword, keywordId: kw.id });
  }

  // Give a reward: XP and Karma add up; an Item or Award is noted on the sheet.
  // from: who the card says it's from, when it isn't the GM (the Magic 8 Ball; Jason, 2026-12-24).
  give(to, kind, amount, text = "", from = "") {
    if (!GIFT_KINDS.includes(kind)) return 0;
    const n = Math.max(1, Math.min(999999, Math.floor(Number(amount) || 1)));
    const note = String(text).slice(0, 80);
    const list = this.targets(to);
    let given = 0;
    for (const pid of list) {
      const c = this.characters[pid];
      let amount = n, text = note, extra = {};
      if (kind !== "Reverence") given += 1;
      if (kind === "XP") c.xp = (c.xp || 0) + n;
      else if (kind === "Karma") { c.karma = (c.karma || 0) + n; extra = { total: c.karma }; }
      else if (kind === "Yomi") giveYomi(c, n);
      else if (kind === "Reverence") {
        // Capped at 10, like Spaceship Architect (Jason, 2026-11-28).
        const before = Math.min(REVERENCE_MAX, c.reverence || 0);
        const worth = revGain(c, n); // (doubled by the Magic 8 Ball's award 2)
        c.reverence = Math.min(REVERENCE_MAX, before + worth);
        c.reverenceUnlocked = true;
        amount = c.reverence - before;
        if (amount < worth) text = `Reverence is capped at ${REVERENCE_MAX}; you now have ${c.reverence}.`;
        extra = { total: c.reverence, capped: amount < worth };
        if (!amount) continue; // already full: nothing to celebrate
        given += 1;
      } else if (kind === "Milestone") {
        for (let i = 0; i < Math.min(n, GIFT_MILESTONE_MAX); i += 1) this.ownMilestone(c);
        this.streamEvent("cards", pid, { what: "gift", kind });
        continue; // the Milestone card itself pops up on their screen
      } else if (kind === "Restore") {
        extra = { bars: hpBars(c) }; // how full HP and Exertion were, for the card
        restoreFighter(c);
        amount = 1;
      } else (c.items ||= []).push({ kind, name: note || kind, amount: n });
      this.send({ type: "gift", kind, amount, text, ...(from ? { from } : {}), ...extra }, pid);
      // The stream: no notes and no totals; Items and Yomi could be secrets, so they never go*. An Award's note is its name.
      if (!["Item", "Yomi"].includes(kind)) this.streamEvent("cards", pid, { what: "gift", kind, amount, ...(from ? { from } : {}), ...(kind === "Award" ? { text: note } : {}), ...(kind === "Reverence" ? { total: c.reverence } : {}), ...(extra.bars ? { bars: extra.bars } : {}) });
    }
    this.save();
    this.broadcast();
    this.onChange();
    return given;
  }

  // file (optional, Jason 2026-12-04): a picture or PDF already uploaded (uploadFile): { id, name, kind, keep }.
  message(to, text, file = null) {
    const clean = String(text || "").trim().slice(0, 400);
    if (!clean && !file) return 0;
    const ids = to === "all" ? this.players.map((p) => p.id) : [].concat(to);
    if (!ids.length) return 0;
    for (const pid of ids) this.send({ type: "message", text: clean, from: "gm", ...(file ? { file } : {}) }, pid);
    const names = ids.map((pid) => this.nameOf(pid)).join(", ");
    this.toInbox({ from: "gm", fromName: "GM", to: to === "all" ? "all" : ids.length > 1 ? "several" : ids[0], toName: to === "all" ? "Everyone" : names.length > 60 ? `${ids.length} players` : names, text: clean, file });
    return ids.length;
  }

  // A picture or PDF for the inbox, kept by the server while it runs. Returns { id, name, kind }.
  async uploadFile(blob, name = "") {
    const kind = fileKind(blob.type);
    if (!kind) throw new Error("Only pictures (PNG, JPG, WEBP, GIF) and PDFs can be sent.");
    if (blob.size > FILE_MAX) throw new Error("That file is over 10 MB.");
    let res;
    try {
      res = await fetch(`/api/room/${this.code}/file?token=${encodeURIComponent(this.token)}&name=${encodeURIComponent(String(name).slice(0, 80))}`, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
    } catch { throw Object.assign(new Error(serverDownText()), { offline: true }); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "The file didn't upload.");
    return { id: data.id, name: String(name).slice(0, 80), kind };
  }

  // Everyone heads to the fight screen (the GM's tab goes there next).
  announceEncounter() {
    return this.send({ type: "encounter-start" });
  }

  // Birthdays (Jason, 2026-12-16): "When a character has a birthday, I want all the other PCs to get an inbox
  // notification if they're playing the same day that that character is active that tells them it's that character's
  // birthday." On the in-game date of a character's birthday, while that character's player is online, every other
  // online player with a living character gets a note from the Network, once per birthday (*the in-game date, *the
  // Network as the sender, *the wording). Someone who comes online later that in-game day gets it then.
  get birthdaysTold() {
    if (!this._bdays || this._bdaysCode !== this.code) {
      try { this._bdays = JSON.parse(localStorage.getItem(bdayKey(this.code)) || "[]"); } catch { this._bdays = []; }
      if (!Array.isArray(this._bdays)) this._bdays = [];
      this._bdaysCode = this.code;
    }
    return this._bdays;
  }
  noteBirthdays() {
    // Not until session 2 is over: "The characters wouldn't even know each other session one." Time skipped past one: a
    // late note, up to 2 weeks after (both Jason, 2026-12-23).
    if (!this.clock?.startDate || !((this.clock.session || 0) >= 3 || (this.clock.ended || 0) >= 2)) return;
    const date = gameDate(this.clock.startDate, this.clockNow), start = gameDate(this.clock.startDate, 0);
    const here = this.onlineIds.filter((id) => this.characters[id] && !this.characters[id].deceased);
    for (const pid of here) {
      const c = this.characters[pid];
      let ago = 0;
      const dayOf = (n) => new Date(date.getTime() - n * 86400000);
      while (ago <= BIRTHDAY_LATE_DAYS && !isBirthday(c.birthday, dayOf(ago))) ago += 1;
      if (ago > BIRTHDAY_LATE_DAYS || (ago && dayOf(ago) < start)) continue;
      const year = dayOf(ago).getUTCFullYear();
      for (const to of here) {
        const key = `${year}:${pid}:${to}`;
        if (to === pid || this.birthdaysTold.includes(key)) continue;
        this._bdays = [...this.birthdaysTold, key].slice(-500);
        try { localStorage.setItem(bdayKey(this.code), JSON.stringify(this._bdays)); } catch { /* storage full or blocked */ }
        this.send({ type: "message", from: "network", text: birthdayNote(c.name, ago) }, to);
      }
    }
  }

  // #69 (2026-12-16): a Ghostwalker the skull (#47) bit before this was added: their GM Inbox still has the line.
  noteSkullBites() {
    for (const e of this.inbox || []) {
      const c = e.kind === "hallucination" && this.characters[e.from];
      if (c && !c.skullBitten && String(e.text || "").includes(`just hallucinated: ${SKULL_BITE}`)) c.skullBitten = true;
    }
  }

  send(message, to) {
    message = keepForPlayer(this.code, to, message);
    return post(`/api/room/${this.code}/to-players`, { token: this.token, to, message }).catch(() => this.sendAgain(message, to));
  }
  // Solar Eclipse (engine/eclipse.js): a player's phone gives a hallucination away; the first of the others, at random, who can have it does.
  async ghostSend(playerId, { key, id }) {
    const c = this.characters[playerId], started = Date.now();
    key = String(key || "").slice(0, 60); id = String(id || "").slice(0, 60);
    if (!c || !key || !id || !ownsAbility(c, SOLAR_ECLIPSE)) return;
    this.ghostOffers ||= {};
    let to = null;
    for (const p of eclipseTargets(playerId, this.players, this.characters)) {
      if (Date.now() - started > ECLIPSE.allMs - ECLIPSE.offerMs) break;
      const ok = await new Promise((done) => {
        const t = setTimeout(() => done(false), ECLIPSE.offerMs); t.unref?.();
        this.ghostOffers[key] = (who, yes) => { if (who === p) { clearTimeout(t); done(yes); } };
        this.send({ type: "ghost-offer", key, id }, p);
      });
      if (ok && this.characters[p]) { to = p; break; }
    }
    delete this.ghostOffers[key];
    this.send({ type: "ghost-result", key, id, sent: Boolean(to) }, playerId);
    if (!to) return;
    const other = this.characters[to];
    if (!hasGhostEyes(other) && !other.ghostSent) { other.ghostSent = true; this.save(); this.broadcast(); } // without Ghost Eyes: what they hallucinate counts now
    this.send({ type: "ghost-take", id, by: playerId }, to);
  }

  // It couldn't be sent: a check, message or card tries again (the phone shows each one once). Never a character: an old
  // copy could arrive after a newer one.
  sendAgain(message, to, n = 0) {
    if (!(message.mid || message.type === "check") || n >= RETRY_MS.length) return;
    const code = this.code;
    const t = setTimeout(() => {
      if (this.code !== code || (message.type === "check" && !this.checks.some((k) => k.id === message.check?.id && k.status === "waiting"))) return;
      post(`/api/room/${code}/to-players`, { token: this.token, to, message }).catch(() => this.sendAgain(message, to, n + 1));
    }, RETRY_MS[n]);
    t.unref?.();
  }

  broadcast(to) {
    if (!this.code) return;
    this.noteSkullBites();
    this.noteNullUnlocks();
    this.noteAttributeAwards();
    this.checkBlackMarket();
    for (const c of Object.values(this.characters)) if (c?.deceased && !c.diedOn) { markDeath(c, this.clock); this.save(); }
    // Players' devices never receive Network ratings that haven't bled through yet.
    const characters = Object.fromEntries(Object.entries(this.characters).map(([pid, c]) => [pid, this.playerView(c)]));
    // Numbered, so an older one that arrives late is ignored (LobbyGuest).
    this.boot ||= `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    this.send({ type: "lobby", boot: this.boot, seq: (this.seq = (this.seq || 0) + 1), fight: Boolean(this.embedded), players: this.players, characters, clock: clockView(this.clock), setup: this.setup, lore: this.lore, graves: this.allGraves(), newbie: this.newbie || undefined }, to);
  }
}

// Other waiting Milestone cards offering an Ability the character now owns get a fresh one in its place (the same
// Ability can show on two waiting cards, since every award draws from all the balls; Jason, 2026-12-15). The GM's
// computer does this after each pick.
export function refreshOffers(c, rng = Math.random) {
  for (const m of c?.pendingMilestones || []) {
    if (!Array.isArray(m.options)) continue; // not opened: drawn later
    m.options.forEach((id, i) => {
      if (id === "xp" || !ownsAbility(c, id)) return;
      const [fresh] = drawAbilities(c, rng, 1, m.options, poolOf(c, m));
      if (fresh) { m.options[i] = fresh; if (m.balls) m.balls[fresh] = ballsFor(poolOf(c, m), [fresh])[fresh]; }
      if (m.locked) { m.locked = m.locked.filter((k) => k !== i); if (!m.locked.length) delete m.locked; }
    });
    // Nothing left to swap in: the owned one goes.
    const keep = m.options.map((id, i) => [id, i]).filter(([id]) => id === "xp" || !ownsAbility(c, id));
    if (keep.length !== m.options.length) {
      const map = new Map(keep.map(([, i], j) => [i, j]));
      m.options = keep.map(([id]) => id);
      if (m.locked) { m.locked = m.locked.filter((k) => map.has(k)).map((k) => map.get(k)); if (!m.locked.length) delete m.locked; }
    }
  }
}

// Picking a Milestone reward: the GM's computer does it, and a phone that can't reach it does the same to its own copy.
export function applyMilestoneChoice(c, { n, pick, locks, bans }) {
  const entry = c?.pendingMilestones?.find((m) => m.n === n);
  if (!entry) return { ok: false, error: "That reward is already chosen." };
  // In the order they were received, never skipping ahead (Jason, 2026-12-20).
  if (entry !== c.pendingMilestones[0]) return { ok: false, error: "Choose your earlier Milestone reward first." };
  rollOffer(c, entry); // (the phone opened it, but that message never arrived: the same draw)
  if (pick !== "xp" && !entry.options.includes(pick)) return { ok: false, error: "That isn't one of the offers." };
  if (pick !== "xp" && ownsAbility(c, pick)) return { ok: false, error: "You already have that Ability." };
  // Well Rounded Master: at every 5th Milestone the XP can't be taken on its own; it comes with the Ability.
  const bonusXp = wellRoundedXp(c, n, entry.options, Array.isArray(bans) ? bans : []);
  if (pick === "xp" && bonusXp) return { ok: false, error: "This XP comes with the Ability you choose." };
  const oldLocks = entry.token ? { ...c.lockedAbilities } : null; // the Golden Token's cards showed instead of them
  applyMilestoneMarks(c, entry.options, pick, { locks, bans });
  if (oldLocks) returnLocks(c, oldLocks, pick);
  let text;
  const worth = entry.xp ?? n; // Superior Reverence: its own n, worth the party's Milestone
  const xp = milestoneXp(worth);
  if (pick === "xp") {
    c.xp = (c.xp || 0) + xp;
    addBigDice(c); // two more D8/D10 upgrades per Attribute
    text = `+${xp} XP`;
  } else {
    text = gainAbility(c, pick, worth).name;
    if (bonusXp) { c.xp = (c.xp || 0) + xp; addBigDice(c); text += ` and +${xp} XP`; }
  }
  c.pendingMilestones = c.pendingMilestones.filter((m) => m !== entry);
  notePool(c); // (what the reward added)
  countPoolWait(c, pick); // pool balls stay out of the machine for 10 awards after one is chosen
  refreshOffers(c); // here, so a phone on its own does it too (it offered Lock-On twice; Jason, 2026-12-22)
  if (!c.pendingMilestones.length) delete c.pendingMilestones;
  return { ok: true, text };
}

// The parts of a character only the GM's computer ever changes (playerView).
const GM_DECIDES = ["blackMarket", "shopStock", "shopNew", "bmRoom", "bmKnown", "bmSignals", "net", "network", "ghost", "superiorUsed", "eight", "eightUsed", "fameUsed", "poolParty", "poolSeen", "record", "moon", "ghostSent"];
// What a player sees when something has to wait for the GM's computer (Jason, 2026-12-15).
const WAITS = (what) => `${what} goes through as soon as the GM's computer is back.`;

export class LobbyGuest {
  // playerId: this tab's identity (see identity.js claimPlayerId).
  constructor({ code, name, playerId, gmLive, onHeld, onLobby, onCreated, onError, onStatus, onKicked, onEncounter, onCheck, onGift, onMessage, onPurchased, onMilestoneDone, onMilestoneRefused, onLoadDone, onDelivered, onOrderPlaced, onShopError, onClock, onPrimeDone, onShopUpdate, onClearAuto, onItemUsed, onAlarm, onQueued, onCredits, onRevGlitch, onEightAward, onSkullFlyBy, onGhostSent }) {
    this.code = code.toUpperCase();
    this.name = name;
    this.handlers = { onLobby, onCreated, onError, onStatus, onKicked, onEncounter, onCheck, onGift, onMessage, onPurchased, onMilestoneDone, onMilestoneRefused, onLoadDone, onDelivered, onOrderPlaced, onShopError, onClock, onPrimeDone, onShopUpdate, onClearAuto, onItemUsed, onAlarm, onQueued, onCredits, onRevGlitch, onEightAward, onSkullFlyBy, onGhostSent };
    this.clock = null;        // play clock view from the GM, and when it arrived
    this.clockAt = 0;
    this.playerId = playerId;
    this.players = [];
    this.characters = {};
    this.gmOnline = false;
    this.status = "connecting"; // connecting | live | closed | kicked
    this.gmLiveCheck = gmLive || null; // the fight page knows the GM's connection better (its own stream)
    this.onHeld = onHeld || null;
    this.inflight = new Map(); // id -> timer: sent, waiting for the GM's computer to confirm
    this.held = this.loadHeld();
    this.pumpAt = 0;
    if (this.held.length) this.startPump();
  }

  // ---- Held changes (Jason, 2026-12-08; net/held.js) ----
  get heldKey() { return `vector.held.${this.code}.${this.playerId}`; }
  loadHeld() { try { const a = JSON.parse(localStorage.getItem(this.heldKey) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
  saveHeld() { try { if (this.held.length) localStorage.setItem(this.heldKey, JSON.stringify(this.held)); else localStorage.removeItem(this.heldKey); } catch { /* storage blocked */ } }
  gmLive() { return this.gmLiveCheck ? this.gmLiveCheck() : this.status === "live" && this.gmOnline; }
  // The small yellow caution: the GM's computer can't be reached, or changes are still waiting for it.
  get cautious() { return this.held.length > 0 || !this.gmLive(); }
  // Send a change that the phone can make on its own if the GM's computer doesn't answer.
  // apply(c) changes this phone's copy and returns { ok, error, after }.
  sendHeld(message, apply, fail) {
    const m = { ...message, heldId: newHeldId() };
    if (this.held.length || !this.gmLive()) return this.holdLocal(m, apply, fail);
    const giveUp = () => { if (!this.inflight.has(m.heldId)) return false; clearTimeout(this.inflight.get(m.heldId)); this.inflight.delete(m.heldId); return true; };
    // No answer in a few seconds (the GM's tab asleep in the background): do it here and keep it.
    this.inflight.set(m.heldId, setTimeout(() => { if (giveUp()) this.holdLocal(m, apply, fail); }, HELD_WAIT_MS));
    return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: m })
      .catch((error) => { if (!giveUp()) return; if (error.offline || error.status === 409) this.holdLocal(m, apply, fail); else fail?.(error.message); });
  }
  // Send something that can wait for the GM's computer (Jason, 2026-12-15: "Can those things be smoothed over
  // somehow?"). apply(c) (optional) makes the change on this phone's copy at once, the same way the GM's computer
  // will; waiting: what to tell the player when it has to wait. Resolves once sent or kept; rejects (or calls
  // fail) only when it really can't happen.
  sendLater(message, { apply = null, waiting = "", fail = null } = {}) {
    return new Promise((resolve, reject) => {
      let failed = false;
      const bad = (text) => { failed = true; if (fail) { fail(text); resolve(null); } else reject(new Error(text)); };
      const result = this.sendHeld(message, (c) => {
        const r = apply ? apply(c) : { ok: true };
        if (!r?.ok) return r;
        return { ...r, after: () => { r.after?.(); if (waiting) this.handlers.onQueued?.(WAITS(waiting)); resolve({ held: true }); } };
      }, bad);
      Promise.resolve(result).then((v) => { if (!failed) resolve(v || {}); }, () => {});
    });
  }
  holdLocal(m, apply, fail) {
    const c = this.character;
    const result = c ? apply(c) : { ok: false, error: "No character yet." };
    if (!result?.ok) return fail?.(result?.error || "That didn't go through.");
    this.held.push(m);
    this.saveHeld();
    this.saveCache();
    this.onHeld?.();
    result.after?.();
    this.handlers.onLobby?.();
    this.startPump();
  }
  startPump() { if (!this.pumpTimer) this.pumpTimer = setInterval(() => this.pump(), 1500); }
  // Send the oldest held change again (every few seconds until it's confirmed; the GM applies it once).
  pump() {
    if (!this.held.length) { clearInterval(this.pumpTimer); this.pumpTimer = null; return; }
    if (!this.gmLive() || Date.now() - this.pumpAt < HELD_WAIT_MS) return;
    this.pumpAt = Date.now();
    post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: this.held[0] }).catch(() => {});
  }
  heldAck(msg) {
    if (this.inflight.has(msg.id)) { clearTimeout(this.inflight.get(msg.id)); this.inflight.delete(msg.id); }
    const i = this.held.findIndex((h) => h.heldId === msg.id);
    if (i < 0) return;
    this.held.splice(i, 1);
    this.saveHeld();
    this.pumpAt = 0;
    if (!this.held.length && msg.character) {
      // From the fight page it lacks what only the GM's lobby works out: keep what we have.
      const had = this.character;
      if (had) for (const k of GM_DECIDES) if (!(k in msg.character) && k in had) msg.character[k] = had[k];
      this.characters[this.playerId] = msg.character;
      this.saveCache();
      this.handlers.onLobby?.();
    } else if (!this.held.length && msg.gone && this.character) {
      // "Start over" done while the GM was away: the old character goes from this phone too.
      delete this.characters[this.playerId];
      this.saveCache();
      this.handlers.onLobby?.();
    }
    this.onHeld?.();
    this.pump();
  }

  get character() { return this.characters[this.playerId] || null; }

  // The room as this phone last saw it (Jason, 2026-12-11: creation must work while the GM's computer
  // can't be reached). Kept per room and player; shown until the GM's computer sends the real one.
  get cacheKey() { return `vector.guestLobby.${this.code}.${this.playerId}`; }
  saveCache() {
    try { localStorage.setItem(this.cacheKey, JSON.stringify({ players: this.players, characters: this.characters, setup: this.setup || null, graves: this.graves || [], at: Date.now() })); } catch { /* storage full or blocked */ }
  }
  // Call once the page is ready: true if a saved copy was used (it then fires onLobby).
  restoreCache() {
    if (this.gotLobby) return false;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(this.cacheKey) || "null"); } catch { saved = null; }
    if (!saved || typeof saved !== "object") return false;
    this.players = Array.isArray(saved.players) ? saved.players : [];
    this.characters = saved.characters && typeof saved.characters === "object" ? saved.characters : {};
    this.setup = saved.setup || null;
    this.graves = cleanGraves(saved.graves);
    this.handlers.onLobby?.();
    return true;
  }

  connect() {
    this.source?.close();
    const source = new EventSource(`/api/room/${this.code}/stream?player=${this.playerId}&name=${encodeURIComponent(this.name)}`);
    this.source = source;
    this.dog ||= watchStream(() => { if (this.status !== "kicked" && this.source) this.connect(); });
    this.dog.fresh();
    source.onopen = () => { this.status = "live"; this.handlers.onStatus?.(); };
    source.onerror = () => {
      if (this.status === "kicked") return;
      this.status = source.readyState === EventSource.CLOSED ? "closed" : "connecting";
      this.handlers.onStatus?.();
      // The room is gone for now (server restart / waking up): keep trying,
      // the GM's screen reopens it with the same code.
      if (source.readyState === EventSource.CLOSED) setTimeout(() => { if (this.source === source && this.status !== "kicked") this.connect(); }, 3000);
    };
    source.onmessage = (event) => this.receive(JSON.parse(event.data));
  }

  close() { this.source?.close(); this.source = null; }

  // The play clock as this device reads it now (ms), or null before the GM sent it.
  get clockMs() { return this.clock ? viewMs(this.clock, this.clockAt) : null; }
  get realPlayMs() { return this.clock ? realViewMs(this.clock, this.clockAt) : null; } // without skips and rests

  receive(msg) {
    this.dog?.heard(msg);
    if (msg.type === "beat") return;
    // Anything the GM's computer sends proves it's there, whatever the last "gm" notice said (Jason, 2026-12-22:
    // "I was able to send messages to the player but their screen still said it was disconnected").
    if (!this.gmOnline && msg.type !== "gm" && msg.type !== "kicked") { this.gmOnline = true; this.handlers.onStatus?.(); this.onHeld?.(); }
    if (msg.clock) { this.clock = msg.clock; this.clockAt = Date.now(); this.handlers.onClock?.(); }
    // The GM's computer sends our character with shop news (also mid-fight,
    // when the lobby itself is quiet).
    if (msg.type === "held-ack") return this.heldAck(msg);
    // A message or card: tell the GM's computer it's here, and show it once (net/outbox.js).
    if (msg.mid) {
      post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: { type: "got", mid: msg.mid } }).catch(() => {});
      if (!firstTime(this.code, this.playerId, msg.mid)) return;
    }
    // (While changes are held, this phone's copy of the character is the newest: it waits for the confirmations.)
    if (msg.character && !this.held.length && ["delivered", "order-placed", "prime-done", "shop-update"].includes(msg.type)) {
      // Sent by the fight page, it lacks what only the GM's lobby works out (the Black Market...): keep what we have.
      const had = this.character;
      if (had) for (const k of GM_DECIDES) if (!(k in msg.character) && k in had) msg.character[k] = had[k];
      this.characters[this.playerId] = msg.character;
    }
    if (msg.type === "clock") return;
    if (msg.type === "prime-done") return this.handlers.onPrimeDone?.(msg);
    if (msg.type === "shop-update") return this.handlers.onShopUpdate?.(msg);
    if (msg.type === "item-used") return this.handlers.onItemUsed?.(msg);
    if (msg.type === "rev-glitch") return this.handlers.onRevGlitch?.(msg); // #68
    if (msg.type === "eight-award") return this.handlers.onEightAward?.(msg); // the Magic 8 Ball
    if (msg.type === "skull-flyby") return this.handlers.onSkullFlyBy?.(msg); // #69
    if (msg.type === "alarm") return this.handlers.onAlarm?.(msg);
    // Campaign Ends (Jason, 2026-12-16): the GM rolls the end credits on every player's screen too.
    if (msg.type === "credits") return this.handlers.onCredits?.(msg);
    if (["ghost-offer", "ghost-result", "ghost-take"].includes(msg.type)) return this.handlers.onGhostSent?.(msg); // Solar Eclipse
    if (msg.type === "delivered") return this.handlers.onDelivered?.(msg);
    if (msg.type === "order-placed") { this.buying = false; return this.handlers.onOrderPlaced?.(msg); }
    if (msg.type === "shop-error") { this.buying = false; return this.handlers.onShopError?.(msg.text); }
    if (msg.type === "gm") { this.gmOnline = msg.online; this.handlers.onStatus?.(); this.onHeld?.(); this.pump(); }
    else if (msg.type === "lobby") {
      if (msg.boot) {
        this.lastSeq ||= {};
        if (msg.seq < (this.lastSeq[msg.boot] || 0)) return; // an older one, overtaken on the way
        this.lastSeq[msg.boot] = msg.seq;
      }
      this.gmOnline = true;
      this.gotLobby = true;
      this.players = msg.players || [];
      const mine = this.character;
      this.characters = msg.characters || {};
      if (this.held.length && mine) {
        // This phone's copy is the newest while its changes wait, but new Milestone awards still come through
        // (Jason, 2026-12-15: "it took a very long time before the player received them").
        const theirs = this.characters[this.playerId];
        this.characters[this.playerId] = mine;
        // What only the GM's computer decides comes through anyway (the Black Market opened, but the phone never saw it).
        for (const k of GM_DECIDES) if (theirs && k in theirs) mine[k] = theirs[k];
        const have = new Set([...(mine.pendingMilestones || []).map((m) => m.n), ...this.held.filter((h) => h.type === "milestone-choice").map((h) => h.n)]);
        const fresh = (theirs?.pendingMilestones || []).filter((m) => !have.has(m.n));
        if (fresh.length) (mine.pendingMilestones ||= []).push(...fresh.map((m) => JSON.parse(JSON.stringify(m))));
      }
      this.onHeld?.();
      this.pump();
      this.setup = msg.setup || null;
      this.graves = cleanGraves(msg.graves); // the graveyard's stones
      this.lore = msg.lore || null; // Lore Videos: the setting and what has played
      this.newbie = Boolean(msg.newbie); // the Newbie Room (hallucination testing)
      this.saveCache();
      this.handlers.onLobby?.();
    } else if (msg.type === "created") this.handlers.onCreated?.();
    else if (msg.type === "error") this.handlers.onError?.(msg.text);
    // An encounter is running: either the GM just started it, or the fight
    // screen (which talks in "full"/"sync" messages) is already live.
    else if (msg.type === "encounter-start" || msg.type === "full" || msg.type === "sync") this.handlers.onEncounter?.();
    else if (msg.type === "check") {
      this.checksSeen ||= new Set(this.held.filter((h) => h.type === "check-result").map((h) => h.id));
      if (this.checksSeen.has(msg.check?.id)) return; // sent again after a reconnect
      this.checksSeen.add(msg.check?.id);
      this.handlers.onCheck?.(msg.check);
    } else if (msg.type === "milestone-refused") this.handlers.onMilestoneRefused?.(msg);
    else if (msg.type === "gift") this.handlers.onGift?.(msg);
    else if (msg.type === "message") this.handlers.onMessage?.(msg.text, msg);
    // Signal Hunter hacks (2026-12-07): ui/signalhunter.js listens for "vector:signal".
    else if (msg.type === "sh-state" || msg.type === "sh-leak" || msg.type === "sh-error") {
      if (msg.type === "sh-state") this.signal = msg;
      if (typeof dispatchEvent === "function" && typeof CustomEvent === "function") dispatchEvent(new CustomEvent("vector:signal", { detail: msg }));
    }
    // Dice tricks (2026-12-07): ui/dicetricks.js listens for "vector:dicetricks" (Inverted Outcome offers and notes).
    else if (msg.type === "dt-offer" || msg.type === "dt-note") { if (typeof dispatchEvent === "function" && typeof CustomEvent === "function") dispatchEvent(new CustomEvent("vector:dicetricks", { detail: msg })); }
    else if (msg.type === "clear-auto") this.handlers.onClearAuto?.();
    else if (msg.type === "purchased") this.handlers.onPurchased?.(msg);
    else if (msg.type === "milestone-done") this.handlers.onMilestoneDone?.(msg);
    else if (msg.type === "load-done") { this.loadPending = null; this.handlers.onLoadDone?.(msg); }
    else if (msg.type === "kicked") {
      this.status = "kicked";
      this.source?.close();
      this.handlers.onKicked?.();
    }
  }

  // The first tour is over: the GM can put this character in a fight.
  tourDone() { return this.sendLater({ type: "tour-done" }, { apply: (c) => { delete c.touring; return { ok: true }; }, fail: () => {} }); }

  // Save an edited backstory (Network Profile).
  setBackstory(text) {
    return this.sendLater({ type: "set-backstory", text }, { apply: (c) => { c.backstory = cleanBackstory(text); return { ok: true }; } });
  }

  // Create a character. If the GM's computer is offline (or doesn't answer within a few seconds: its
  // tab asleep), the phone builds it here, goes home with it, and keeps sending the Create until the
  // GM's computer confirms; its own build then replaces this copy (Jason, 2026-12-11).
  create(choices) {
    const m = { type: "create", choices: { ...choices, created: new Date().toISOString() }, heldId: newHeldId() };
    const buildHere = () => {
      const others = Object.entries(this.characters).filter(([pid]) => pid !== this.playerId).map(([, c]) => c);
      const { character, error } = buildRoomCharacter(this.playerId, m.choices, this.setup, others);
      if (error) return this.handlers.onError?.(error);
      this.characters[this.playerId] = character;
      this.held.push({ ...m, built: true });
      this.saveHeld();
      this.saveCache();
      this.onHeld?.();
      this.startPump();
      this.handlers.onCreated?.();
    };
    if (this.held.length || !this.gmLive()) return buildHere();
    const giveUp = () => { if (!this.inflight.has(m.heldId)) return false; clearTimeout(this.inflight.get(m.heldId)); this.inflight.delete(m.heldId); return true; };
    this.inflight.set(m.heldId, setTimeout(() => { if (giveUp()) buildHere(); }, HELD_WAIT_MS));
    return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: m })
      .catch((error) => { if (!giveUp()) return; if (error.offline || error.status === 409) buildHere(); else this.handlers.onError?.(error.message); });
  }

  // Spend XP on an Attribute die or a Skill level (the GM's computer applies it).
  spendXp(purchase) {
    return this.sendHeld({ type: "spend-xp", purchase }, (c) => {
      const r = buy(c, purchase || {});
      if (r.stale) return { ok: false, error: "That's already bought." };
      if (!r.ok) return r;
      return { ok: true, after: () => this.handlers.onPurchased?.({ type: "purchased", text: r.text, cost: r.cost, revealed: r.revealed || null }) };
    }, (text) => this.handlers.onError?.(text));
  }

  // Spend Reverence (a reroll). Shown at once here; the GM keeps the real count.
  // practice: Practice Roll's cheaper first reroll of the session.
  spendReverence(amount, reason, practice = false) {
    const c = this.character;
    if (c && (c.reverence || 0) >= amount) { c.reverence -= amount; if (practice) c.practiceRollSpent = true; }
    // Kept and sent again until the GM's computer has it (it used to be lost, and the Reverence came back).
    return this.sendLater({ type: "spend-reverence", amount, reason, practice }, { fail: (text) => this.handlers.onError?.(text) });
  }

  // Revered Advancement: spend 8 Reverence for a Milestone.
  reveredAdvancement() {
    return this.sendLater({ type: "revered-advancement" }, { waiting: "Revered Advancement", fail: (text) => this.handlers.onError?.(text) });
  }
  // The Magic 8 Ball: the GM's computer rolls the award ("eight-award" comes back and starts the show).
  shakeEight() {
    return this.sendLater({ type: "shake-eight" }, { waiting: "The Magic 8 Ball", fail: (text) => this.handlers.onError?.(text) });
  }
  // 15 Minutes of Fame (the 15 Ball).
  startFame() {
    return this.sendLater({ type: "start-fame" }, { waiting: "15 Minutes of Fame", fail: (text) => this.handlers.onError?.(text) });
  }
  // The Golden Token: their next Milestone draws from its own pool.
  useToken() {
    return this.sendLater({ type: "golden-token" }, { apply: useGoldenToken, fail: (text) => this.handlers.onError?.(text) });
  }
  // The 26letterpublishing logo and its call.
  logoCall(step, left = 0) {
    return this.sendLater({ type: "logo-call", step, left }, { apply: (c) => logoStep(c, step, left), fail: () => {} });
  }
  // Superior Reverence: spend 3 Reverence for a Milestone.
  superiorReverence() {
    return this.sendLater({ type: "superior-reverence" }, { waiting: "Superior Reverence", fail: (text) => this.handlers.onError?.(text) });
  }

  // Open the oldest waiting Milestone: resolves with it once its Abilities are drawn. The GM's computer draws them;
  // if it can't be reached (or doesn't answer), this phone draws the same ones from the award's seed.
  async openMilestone(n) {
    const entry = () => this.character?.pendingMilestones?.find((m) => m.n === n);
    if (!entry() || Array.isArray(entry().options)) return entry();
    const mine = () => { const e = entry(); if (e) rollOffer(this.character, e); return { ok: Boolean(e?.options), error: "That reward is already chosen." }; };
    this.sendHeld({ type: "milestone-open", n }, mine);
    const until = Date.now() + HELD_WAIT_MS + 1000;
    while (entry() && !Array.isArray(entry().options) && Date.now() < until) await new Promise((r) => setTimeout(r, 60));
    if (entry() && !Array.isArray(entry().options)) mine();
    return entry();
  }

  // One Free Reroll: ask the GM's computer for new offers (locks: slots to keep).
  rerollMilestone(n, locks = []) {
    return this.sendLater({ type: "milestone-reroll", n, locks }, { waiting: "Your Free Reroll" });
  }

  // Pick a milestone reward: "xp" or one of the offered abilities.
  chooseMilestone(n, pick, { locks = [], bans = [] } = {}) {
    return this.sendLater({ type: "milestone-choice", n, pick, locks, bans }, {
      apply: (c) => { const r = applyMilestoneChoice(c, { n, pick, locks, bans }); return r.ok ? { ok: true, after: () => this.handlers.onMilestoneDone?.({ type: "milestone-done", n, text: r.text }) } : r; },
      fail: (text) => this.handlers.onError?.(text),
    });
  }

  // Put on (uid) or take off (null) a wearable. Between fights only.
  equip(slot, uid, extra = {}) {
    return this.sendHeld({ type: "equip", slot, uid, ...extra }, (c) => {
      // The same as the GM's computer does (fromPlayer "equip").
      const a = extra.attach;
      return extra.sell ? sellItem(c, extra.sell) : extra.discard ? discardItem(c, extra.discard)
        : extra.repair ? repairItem(c, extra.repair, this.clockMs ?? Date.now()) : a ? (a.remove ? detachFrom(c, a.uid, a.id) : attachTo(c, a.uid, a.id)) : wearItem(c, slot, uid || null);
    }, (text) => this.handlers.onShopError?.(text));
  }

  // Cart Mart checkout: the GM's computer checks it, takes the Karma and books the drone.
  buy(cart) {
    this.buying = true;
    return this.sendHeld({ type: "buy", cart }, (c) => {
      // The same checks as the GM's computer (LobbyHost.buy), with what this phone knows.
      const now = this.clockMs;
      if (now == null) return { ok: false, error: "Cart Mart needs the GM's clock first. Try again once the GM is connected." };
      const discount = this.clock?.startDate && isBirthday(c.birthday, gameDate(this.clock.startDate, now)) ? BIRTHDAY_DISCOUNT : 0;
      const r = placeOrder(c, cart, now, undefined, { ...(Array.isArray(c.shopStock) ? { stock: new Set(c.shopStock) } : {}), discount, coupon: c.coupon ? COUPON_DISCOUNT : 0, aftermarket: aftermarketRolls(Object.values(this.characters)) });
      if (!r.ok) return r;
      delete c.coupon;
      return { ok: true, after: () => { this.buying = false; this.handlers.onOrderPlaced?.({ type: "order-placed", order: r.order, orders: r.orders }); } };
    }, (text) => { this.buying = false; this.handlers.onShopError?.(text); });
  }

  // Black Market: order one item (the GM's computer takes the Yomi).
  bmBuy(itemId) { return this.bmTell({ type: "bm-buy", itemId }); }

  // Black Market: opening and closing (listings only change while it's closed), Insight, Burned.
  bmTell(message) {
    const fail = (text) => this.handlers.onShopError?.(text);
    if (message.type === "shapeshift") {
      return this.sendLater(message, { fail, apply: (c) => (c.race !== SHAPESHIFT_RACE ? { ok: false, error: "Only a Draco Prime can shapeshift." }
        : shapeshift(c, message.sprite) ? { ok: true, after: () => this.handlers.onShopUpdate?.({ type: "shop-update", character: c }) } : { ok: false, error: "That look isn't available." }) });
    }
    if (message.type === "courier" && message.op === "exchange") {
      return this.sendLater(message, { fail, apply: (c) => { const r = exchange(c, String(message.dir || ""), 1); return r.ok ? { ok: true, after: () => { this.handlers.onShopUpdate?.({ type: "shop-update", character: c }); this.handlers.onItemUsed?.({ type: "item-used", name: "Exchange Rate", text: r.text, counterfeit: false }); } } : r; } });
    }
    // The rest needs the GM's computer (listings, dealers, counterfeits, other players): it waits for it.
    const what = { "bm-buy": "Your Black Market order", "bm-open": "The Black Market", "bm-close": "Closing the Black Market", "bm-insight": "Your Insight check", "bm-burn": "Burning that dealer", "use-item": "Using that item", mandela: "The Mandela Catalog", courier: "Fencing that item", give: "Giving that away" }[message.type] || "That";
    return this.sendLater(message, { fail, waiting: what });
  }
  bmOpen() { return this.bmTell({ type: "bm-open" }); }
  bmClose() { return this.bmTell({ type: "bm-close" }); }
  bmInsight(dealer, attr) { return this.bmTell({ type: "bm-insight", dealer, attr }); }
  bmBurn(dealer) { return this.bmTell({ type: "bm-burn", dealer }); }
  // Use an item (engine/itemuse.js): the GM's computer applies it.
  useItem(index, name, target, choice) { return this.bmTell({ type: "use-item", index, name, target, choice }); }

  // Cart Mart Prime: action "join" | "cancel" | "survey" (with answers).
  prime(action, answers) {
    return this.sendLater({ type: "prime", action, answers }, {
      apply: (c) => {
        const now = this.clockMs;
        if (now == null) return { ok: false, error: "Cart Mart needs the GM's clock first. Try again once the GM is connected." };
        const r = primeAction(c, { type: "prime", action, answers }, now);
        return r.ok ? { ok: true, after: () => this.handlers.onPrimeDone?.({ type: "prime-done", action, character: c, clock: this.clock }) } : r;
      },
      fail: (text) => this.handlers.onShopError?.(text),
    });
  }

  // Ask the GM to use a character from a saved file (the GM accepts or declines).
  requestLoad(character) {
    this.loadPending = character.name;
    return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message: { type: "load-character", character } })
      .catch((error) => { this.loadPending = null; this.handlers.onError?.(error.message); });
  }

  // The inbox: a message to the GM, a self-check on a Skill, a request.
  // After a permanent death: make a new character.
  startOver() {
    return this.sendLater({ type: "new-after-death" }, { waiting: "Starting over", fail: (text) => this.handlers.onError?.(text) });
  }

  // Ghost Eyes (2026-12-06): tell the GM's inbox which hallucination just played here.
  // by: whose Solar Eclipse sent it.
  hallucinated(name, truth = false, by = null) {
    return this.sendLater({ type: "hallucination", name: String(name).slice(0, 120), truth: Boolean(truth), ...(by ? { by } : {}) }, { fail: () => {} });
  }
  // Solar Eclipse: asked and answered at once or not at all (never kept for later: the hallucination would be long gone).
  ghostNow(message) { return post(`/api/room/${this.code}/to-gm`, { player: this.playerId, message }); }
  // #68 / #69 (2026-12-16): arm the Reverence glitch; the skull flew past me (the other PCs next).
  lensHeadSeen() { return this.sendLater({ type: "lens-head-seen" }, { fail: () => {} }); }
  armExtraDie() { return this.sendLater({ type: "extra-die-arm" }, { fail: () => {} }); }
  armRevGlitch() { return this.sendLater({ type: "rev-glitch-arm" }, { fail: () => {} }); }
  // #75: the wheel stopped here. With the GM away it shows on this phone now and counts once they're back.
  wheelPrize(prize) { return this.sendLater({ type: "wheel-prize", prize }, { apply: (c) => { applyWheelPrize(c, prize, c.bmRoom?.session ?? null); return { ok: true }; }, fail: () => {} }); }
  // #87: a prize from Escape the Network. (A Milestone's choices are drawn by the GM's computer, once it's there.)
  escapePrize(prize) { return this.sendLater({ type: "escape-prize", ...prize }, { apply: (c) => { applyEscapePrize(c, prize); return { ok: true }; }, fail: () => {} }); }
  // #89: a coin from the 096 maze, or how it ended.
  mazePrize(prize) { return this.sendLater({ type: "maze-prize", ...prize }, { apply: (c) => { applyMazePrize(c, prize); return { ok: true }; }, fail: () => {} }); }
  // #92: how the talk ended.
  helloEnd(end) { return this.sendLater({ type: "hello-end", end }, { apply: (c) => { applyHello(c, end); return { ok: true }; }, fail: () => {} }); }
  // #80: a ball fell down the claw machine's chute.
  clawPrize(id) { return this.sendLater({ type: "claw-prize", id }, { apply: (c) => { if (applyClawPrize(c, id)) refreshOffers(c); return { ok: true }; }, fail: () => {} }); }
  skullFlyBy() { return this.sendLater({ type: "skull-flyby" }, { fail: () => {} }); }

  // Signal Hunter (2026-12-07): Read Receipts / Leaked Script; the GM's computer checks the session's use.
  readReceipts() { return this.sendLater({ type: "sh-read-receipts" }, { waiting: "Read Receipts" }); }
  // Inverted Outcome (Chaos Engineer) on another player's critical check.
  invertCheck(checkId) { return this.sendLater({ type: "dt-invert", checkId }, { waiting: "Inverted Outcome", fail: (text) => this.handlers.onError?.(text) }); }
  leakScript() { return this.sendLater({ type: "sh-leak" }, { waiting: "Leaked Script" }); }

  // A Lore Video started here: the GM's computer remembers it for this player (it's also kept on this device).
  loreSeen(n) {
    return this.sendLater({ type: "lore-seen", n }, { fail: () => {} });
  }

  messageGm(text) {
    return this.sendLater({ type: "gm-message", text: String(text).slice(0, 400) }, { waiting: "Your message" });
  }

  selfCheck(skill, text = "") {
    return this.sendLater({ type: "self-check", skill, text }, { waiting: `Your ${skill} check`, fail: (t) => this.handlers.onError?.(t) });
  }

  // The Network: { op: "claim" | "dismiss" | "abandon" | "done" | "request" | "price", ... }
  net(op, fields = {}) {
    const what = { claim: "Claiming that task", dismiss: "Dismissing that task", abandon: "Abandoning that task", done: "Handing in that task", request: "Your request", price: "Your price" }[op] || "That";
    return this.sendLater({ ...fields, type: "net", op }, { waiting: what });
  }

  request(action, fields = {}) {
    return this.sendLater({ ...fields, type: "request", action }, { waiting: action === "rest" ? "Your request to rest" : "Your request" });
  }

  // total: a result the player worked out by hand (physical dice).
  sendCheckResult(id, results, throws = null, total = null, extra = {}) {
    // Kept and sent again until the GM's computer has it (it used to be lost: the GM saw "rolling…" for good).
    return this.sendLater( { type: "check-result", id, results, throws, ...(total != null ? { total } : {}), ...(extra?.coin ? { coin: extra.coin } : {}), ...(extra?.tricks?.length ? { tricks: extra.tricks } : {}), ...(extra?.inFight ? { inFight: true } : {}), ...(extra?.invert ? { invert: true } : {}), ...(extra?.extra ? { extra: true } : {}), ...(extra?.exertion ? { exertion: extra.exertion } : {}) }, { fail: (text) => this.handlers.onError?.(text) });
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
