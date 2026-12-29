// Insight cards, tutorials, Milestone and unlock cards (players only).
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { ATTRIBUTE_AWARDS } from "../engine/attrawards.js";
import { somethingNewButtonOn } from "../ui/autoroll.js";
import { showPersonalMilestone } from "../ui/giftcards.js";
import { CONFIG, PRONE_RULES, TACKLE_RULES } from "../engine/config.js";
import { startingRatings } from "../engine/creation.js";
import { INSIGHT_LEVELS, insightTier } from "../engine/insight.js";
import { attributeRating, canAim, coreMarksLost, exertionMax, skillLevel } from "../engine/rules.js";
import { escapeHtml } from "../ui/history.js";
import { loadMessages, markMessagesRead, saveMessage, loadNotes, showActionUnlockCard, showAimingCard, showAttributeAwardCard, showAttributeCard, showExertionCard, showInsightCard, showMilestoneCard, showNotice, showReverenceCard, showTutorial } from "../ui/playerui.js";
import { isPromptOpen } from "../ui/rollprompt.js";
import { sound } from "../ui/sound.js";
import { music } from "../ui/music.js";
import { loreBoxHTML, wireLoreBox, loreUnread } from "../ui/lorevideos.js"; // Lore Videos
import { $, app, combat, damageShow, guest, lobbyClient, loreSeen, loreWho, map, ring } from "../main.js";
import { openBoard, fileChipHTML } from "../ui/whiteboard.js";
import { startTutorial } from "./tutorial.js";
import { hpThreshold, tankyThreshold } from "../engine/rules.js";
import { markIconSVG } from "../ui/rings.js";
import { ratingForDice } from "../engine/dice.js";
import { wornArmor } from "../engine/shop.js";
import { skullSVG } from "../ui/blackmarket.js";
import { BM_RULES } from "../engine/blackmarket.js";
import { maxDrones } from "../engine/drones.js"; // Drone Shepherd
import { CALLED_RULES } from "../engine/calledshot.js"; // Called Shot
import { GIVE_RULES, canGive } from "../engine/give.js"; // Give (Charm 5)
// ---------- Insight cards and tutorials (players only) ----------
// Cards wait their turn: never on top of a roll window, the damage show, a
// dice roll or another card.
// (The Newbie Room's test character starts with everything: no card for each of it, only Milestones and #81's.)
export function queueCard(show, { always = false } = {}) { if (always || app.milestoneQueued || !lobbyClient?.character?.ghostTest) app.cardQueue.push(show); }
// Just after a character is made (Jason, 2026-12-01): "Something new!" must be tapped to go on (the rest
// of the screen waits behind it), and once the award cards are done an arrow points at the Character tab.
const freshCharacter = () => { try { return Boolean(sessionStorage.getItem("vector.newChar")); } catch { return false; } };
// Popups never cover an animation (Jason, 2026-12-04: "Lost Core marks..." covered the Game Over): while the
// Victory / Game Over card, a damage show or a roll's result text plays, and for a second after, they wait.
export function animationBusy() {
  const now = performance.now();
  if (music.ending || damageShow.active || document.querySelector(".ko, .rt, .rr")) { app.animEndAt = now; return true; }
  return Boolean(app.animEndAt) && now - app.animEndAt < 1000;
}
export function runCardQueue() {
  if (document.body.classList.contains("gy")) return; // the graveyard: no cards for the dead
  if (app.loreHold) return; // a Lore Video plays before any awards (Jason, 2026-12-12)
  if (app.tut && !app.tut.cardsFree) return; // the first-run tutorial lets them out at "Something new!"
  if (app.cardQueue.length && animationBusy()) { clearTimeout(app.cardRetry); app.cardRetry = setTimeout(runCardQueue, 300); return; }
  if (!app.cardQueue.length && !app.tut && app.coachCharacterTab && !app.cardOpen && !document.querySelector(".modal-layer")) { app.coachCharacterTab = false; coachCharacterTab(); }
  if (app.cardQueue.length && !app.cardOpen && freshCharacter()) { tapToOpen(); return; } // waits for that tap
  // The "Something New Button" setting: the cards wait for a tap; one tap opens everything waiting
  if (!app.cardQueue.length) app.cardsTapped = false;
  if (app.cardQueue.length && !app.cardOpen && !app.cardsTapped && somethingNewButtonOn()) { tapToOpen(); return; }
  if (!app.cardQueue.length || app.cardOpen || app.holdCards || document.querySelector(".modal-layer, .eight-layer, .lore-layer, .ru-layer, .en-layer, .h9-maze, .hl-layer") || isPromptOpen() || damageShow.active || app.rolling) return;
  // Phones only allow sound after a tap on the page (Jason, 2026-11-29: the
  // Tackle card right after creating a character had no sound). Until then,
  // a "tap to open" banner holds the cards, so the tap starts the sound and
  // the fanfare plays.
  if (sound.enabled && sound.ctx?.state !== "running") { tapToOpen(); return; }
  document.querySelector(".tap-to-open")?.remove();
  sound.wake(); // the card's fanfare needs the sound running (playtest, 2026-12-04: no sound on the tutorial's cards)
  app.cardOpen = true;
  // A card that fails to open must not hold up every card behind it (2026-12-11: the Null card
  // had no text, threw, and nothing after it ever showed).
  let closed = false;
  const done = () => { if (closed) return; closed = true; app.cardOpen = false; renderInbox(); setTimeout(runCardQueue, 0); };
  try { app.cardQueue.shift()(done); } catch (err) { console.error("unlock card failed", err); done(); }
}

// An arrow at the Character tab with a line saying what's there; it goes when the tab is tapped (or the note is).
function coachCharacterTab() {
  const tab = [...document.querySelectorAll('#cabinetTabs [data-tab="attributes"]')].find((b) => b.getBoundingClientRect().width > 0);
  if (!tab) return;
  const r = tab.getBoundingClientRect();
  const coach = document.createElement("div");
  coach.className = "tab-coach";
  coach.innerHTML = `<div class="tab-coach-note">Here you can see your stats, and newly unlocked Attributes.</div><span class="tab-coach-arrow" aria-hidden="true"><svg viewBox="0 0 56 40"><path d="M2 20h38M28 6l16 14-16 14" fill="none" stroke="#ef4444" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  coach.style.top = `${Math.max(12, r.top + r.height / 2 - 24)}px`;
  coach.style.right = `${Math.max(8, window.innerWidth - r.left + 6)}px`;
  document.body.appendChild(coach);
  const done = () => coach.remove();
  tab.addEventListener("click", done, { once: true });
  coach.addEventListener("click", () => { done(); tab.click(); });
}

export const showSomethingNew = () => tapToOpen();
function tapToOpen() {
  if (document.querySelector(".tap-to-open")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tap-to-open";
  btn.innerHTML = "🎉 <b>Something new!</b> Tap to open";
  // Just after a character is made (Jason, 2026-11-30): a bouncing red arrow
  // points at it, so nobody misses their first cards.
  let fresh = false;
  try { fresh = Boolean(sessionStorage.getItem("vector.newChar")); } catch { /* storage blocked */ }
  if (fresh) btn.insertAdjacentHTML("beforeend", `<span class="tap-arrow" aria-hidden="true"><svg viewBox="0 0 40 56"><path d="M20 2v38M6 28l14 16 14-16" fill="none" stroke="#ef4444" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`);
  // A new character: nothing else can be tapped until this is (a dim layer covers the screen)
  let scrim = null;
  if (fresh) { scrim = document.createElement("div"); scrim.className = "tap-scrim"; document.body.appendChild(scrim); }
  btn.addEventListener("click", async () => {
    scrim?.remove();
    if (fresh && !app.tut && !(lobbyClient?.character && readSeen(lobbyClient.character, "introTutorial"))) app.coachCharacterTab = true;
    try { sessionStorage.removeItem("vector.newChar"); } catch { /* storage blocked */ }
    sound.unlock();
    try { await sound.ctx?.resume(); } catch { /* keep going without sound */ }
    btn.remove();
    app.cardsTapped = true;
    runCardQueue();
  });
  document.body.appendChild(btn);
}

// An Attribute the GM revealed with a check (or any other way outside an XP
// purchase): its NEW ATTRIBUTE UNLOCKED card, once (Jason, 2026-11-30: "the GM
// sent an int check request, but i didn't see the new attribute unlocked
// card"). Remembered per character on this device; the first time, the
// Attributes their starting Skills revealed count as seen (creation showed
// those), so a reveal that was missed still gets its card.
// "Already shown" memories are per character, not per device: one device
// can play characters in several rooms, and they can share an id (it comes
// from the device's player id). The key adds when the character was made.
// Keys saved before that (vector.NAME.ID) still count, but only for the
// character that first used them on this device.
const madeTag = (c) => String(c?.created || "").replace(/\D/g, "").slice(-14);
export const seenKey = (c, name) => `vector.${name}.${c.id}.${madeTag(c)}`;
function legacyIsMine(c) {
  const k = `vector.charMade.${c.id}`;
  const owner = localStorage.getItem(k);
  if (owner == null) { try { localStorage.setItem(k, madeTag(c)); } catch { /* ignore */ } return true; }
  return owner === madeTag(c);
}
export function readSeen(c, name) {
  const now = localStorage.getItem(seenKey(c, name));
  if (now != null) return now;
  return legacyIsMine(c) ? localStorage.getItem(`vector.${name}.${c.id}`) : null;
}
const writeSeen = (c, name, value) => { try { localStorage.setItem(seenKey(c, name), value); } catch { /* storage blocked */ } };
export const writeSeenKey = writeSeen;

export function checkRevealedAttributes(c) {
  if (!c?.attributes) return;
  const visible = Object.keys(c.attributes).filter((k) => c.attributes[k].visible);
  const start = c.startingSkills?.length ? startingRatings(c.startingSkills).ratings : null;
  const startKeys = start ? Object.keys(start).filter((k) => start[k] && !c.attrVia?.[k]) : null;
  let seen = null;
  try { seen = JSON.parse(readSeen(c, "seenAttrs") || "null"); } catch { seen = null; }
  // A list that's missing this character's own starting Attributes belonged
  // to someone else.
  if (Array.isArray(seen) && startKeys && !startKeys.every((k) => seen.includes(k))) seen = null;
  if (!Array.isArray(seen)) seen = startKeys || visible;
  app.attrQueued ||= new Set();
  const fresh = visible.filter((k) => !seen.includes(k) && !app.attrQueued.has(`${c.id}:${k}`));
  if (!fresh.length) return;
  // Marked seen when the card is actually shown (a reload before then keeps it).
  const markSeen = (k) => {
    let now = [];
    try { now = JSON.parse(localStorage.getItem(seenKey(c, "seenAttrs")) || "null"); } catch { now = null; }
    const list = new Set([...(Array.isArray(now) ? now : seen), k]);
    writeSeen(c, "seenAttrs", JSON.stringify([...list]));
  };
  // An XP purchase shows its own card (celebratePurchase).
  if (app.purchase) { fresh.forEach(markSeen); return; }
  for (const k of fresh) {
    app.attrQueued.add(`${c.id}:${k}`);
    // Null comes with Ghost Eyes (installed, or a Ghostwalker's own), not a check.
    const via = k === "NUL" ? "Ghost Eyes" : c.attrVia?.[k] || "the GM's check"; // (attrVia: a new Session, or Resilience's move to WIL)
    queueCard((done) => { markSeen(k); showAttributeCard(lobbyClient?.character || c, { key: k, unlocked: true, via }, via, done); });
  }
}

// A hidden Attribute unlocked by a roll in a fight (Jason, 2026-12-02): its card pops up straight away,
// before the roll (the roll window waits for it), unless the "Something New Button" setting is on;
// then it waits behind that button like any other card. Counted as seen so the lobby doesn't repeat it.
export function fightReveal(unitCharacter, key, via = "a roll") {
  app.fightRevealed ||= new Set();
  const id = `${unitCharacter.id}:${key}`;
  if (app.fightRevealed.has(id)) return;
  app.fightRevealed.add(id);
  const me = lobbyClient?.character;
  if (me) {
    let seen = null;
    try { seen = JSON.parse(readSeen(me, "seenAttrs") || "null"); } catch { seen = null; }
    const base = Array.isArray(seen) ? seen : Object.keys(me.attributes || {}).filter((k) => me.attributes[k]?.visible);
    writeSeen(me, "seenAttrs", JSON.stringify([...new Set([...base, key])]));
    (app.attrQueued ||= new Set()).add(`${me.id}:${key}`);
  }
  const show = (done) => showAttributeCard(unitCharacter, { key, unlocked: true, via }, via, done);
  if (somethingNewButtonOn()) { queueCard(show); runCardQueue(); return; }
  app.revealHold = true;
  show(() => { app.revealHold = false; app.sig = ""; });
}

// Made with the backstory questions: the starting Attributes' NEW ATTRIBUTE
// UNLOCKED cards wait for the home screen (Jason, 2026-11-30: showing them
// during creation "is jolting"). One card per Attribute, in Skill order.
export function queueStartingCards(c) {
  if (!c?.startingSkills?.length) return;
  const { steps } = startingRatings(c.startingSkills);
  const cards = [];
  for (const s of steps.filter((x) => x.revealed)) {
    app.attrQueued ||= new Set();
    app.attrQueued.add(`${c.id}:${s.attribute}`);
    cards.push((done) => showAttributeCard(lobbyClient?.character || c, { key: s.attribute, unlocked: true, via: s.skill }, s.skill, done));
  }
  // Ahead of anything they unlock (Insight, Exertion...), queued meanwhile.
  app.cardQueue.unshift(...cards);
}

// Each Insight layer a character opens (INT 3 to 16; one per session or Milestone) gets an INSIGHT UNLOCKED
// card (once per character, remembered on this device by its tier; "insightInt" and "insight" are older memories).
export function checkInsight(c) {
  if (!c) return;
  const seenTier = () => {
    if (readSeen(c, "insightTier")) return Number(readSeen(c, "insightTier"));
    const oldInt = Number(readSeen(c, "insightInt") || 0); // the layers sat at INT 2 to 6
    return oldInt ? [2, 3, 4, 5, 6].filter((int) => oldInt >= int).length : [0, 1, 2, 3, 5, 5][Number(readSeen(c, "insight") || 0)] || 0;
  };
  const seen = seenTier();
  const tier = insightTier(c);
  // Every layer reached gets its card, marked seen only once it shows (a reload or a fight starting
  // before then no longer loses it). Queued once per page.
  app.insightQueued ||= new Set();
  for (const level of INSIGHT_LEVELS) {
    const id = `${c.id}:${level.tier}`;
    if (level.tier <= seen || level.tier > tier || app.insightQueued.has(id)) continue;
    app.insightQueued.add(id);
    queueCard((done) => {
      if (seenTier() < level.tier) writeSeen(c, "insightTier", String(level.tier));
      showInsightCard(lobbyClient?.character || c, level, done);
    });
  }
}

// EXERTION UNLOCKED: once per character, the first time it has Exertion
// (Willpower revealed, at creation or later).
export function checkExertion(c) {
  if (!c || !(exertionMax(c) > 0)) return;
  if (readSeen(c, "exertionUnlocked")) return;
  writeSeen(c, "exertionUnlocked", "1");
  const shown = { ...c, exertion: { ...c.exertion, max: exertionMax(c) } };
  // Usually already shown straight after the Willpower card (at creation or
  // on an XP purchase); then it's in the inbox and isn't repeated.
  const alreadySeen = () => loadNotes().some((n) => n.key === "exertion-unlocked");
  if (alreadySeen()) return;
  queueCard((done) => (alreadySeen() ? done() : showExertionCard(shown, { showSource: insightTier(c) >= 1 }, done)));
}

// Short tutorials the first time something matters (kept in the inbox).
// The extra "why" sentences follow the character's Insight tier.
// Threshold (Jason, 2026-12-02): the next time the Vitals tab is opened while Threshold is 4 or higher, a card
// explains it simply, with pictures of the real HP marks. Not during the first-run tour.
export function checkThresholdTutorial(c) {
  const threshold = c ? hpThreshold(c) : null;
  if (app.tut || threshold == null || threshold < 4) return;
  if (loadNotes().some((n) => n.key === "tut-threshold") || app.taught?.has("tut-threshold")) return;
  (app.taught ||= new Set()).add("tut-threshold");
  queueCard((done) => showTutorial({ key: "tut-threshold", title: "Threshold", text: thresholdText(threshold), html: thresholdHTML(c) }, done));
  runCardQueue();
}
const thresholdText = (t) => `Your Threshold is ${t}: one mark soaks up to ${t} damage.
A hit of 1 to ${t} damage breaks 1 mark. ${t + 1} to ${t * 2} breaks 2. ${t * 2 + 1} to ${t * 3} breaks 3.
Even 1 damage breaks a mark.
Blue ○ Stability marks break first, then pink ✕ Core marks. Each lost ✕ is −1 to your rolls.`;
// A row of marks as they'd look after a hit that breaks `lost` of them (Stability first, then Core)
function marksPicture(lost) {
  const S = CONFIG.stabilityMarks, C = CONFIG.coreMarks;
  return `<span class="tut-marks"><span>${Array.from({ length: S }, (_, i) => markIconSVG("S", i < lost, 16)).join("")}</span><span>${Array.from({ length: C }, (_, i) => markIconSVG("C", i < lost - S, 16)).join("")}</span></span>`;
}
export function thresholdHTML(c) {
  const t = hpThreshold(c) ?? 1, hth = c.attributes.HTH;
  const row = (dmg, lost, words) => `<div class="tut-hit"><b>${dmg} damage</b>${marksPicture(lost)}<small>${words}</small></div>`;
  return `<p>Your <b>Threshold is ${t}</b>. That's how much damage one mark can soak up.${insightTier(c) >= 4 ? `<br><small>(Half your biggest Health die, d${Math.max(...hth.dice)}, × HTH Rating ${ratingForDice(hth.dice)}${c.race === "Nordic Flaxen" ? ", ×2 for Nordic Flaxen" : ""}${tankyThreshold(c) ? `, then +${tankyThreshold(c)} for Tanky` : ""})</small>` : ""}${c.race === "Grey" ? `<br><small>Grey: your Core ✕ marks soak only ${Math.max(1, Math.ceil(t / 2))} each.</small>` : ""}</p>
    <div class="tut-hit"><b>Your marks</b>${marksPicture(0)}<small>${markIconSVG("S", false, 16)} Stability · ${markIconSVG("C", false, 16)} Core</small></div>
    ${row(1, 1, "Even 1 damage breaks a mark.")}
    ${row(t, 1, `Up to ${t}: still just 1 mark.`)}
    ${row(t + 1, 2, `Past ${t}, it spills into a 2nd mark.`)}
    ${row(t * 2 + 1, 3, `Past ${t * 2}: 3 marks.`)}
    <p>Stability ${markIconSVG("S", false, 16)} breaks first, then Core ${markIconSVG("C", false, 16)}. A broken mark looks like ${markIconSVG("S", true, 16)} ${markIconSVG("C", true, 16)}. Each lost Core mark is −1 to your rolls.</p>`;
}

export function teach(key, title, text) {
  if (loadNotes().some((n) => n.key === key) || app.taught?.has(key)) return;
  (app.taught ||= new Set()).add(key);
  queueCard((done) => showTutorial({ key, title, text }, done));
}
export function checkTutorials(c, { inFight }) {
  if (!c) return;
  const tier = insightTier(c);
  if (inFight) teach("tut-fight", "Fights run in real time",
    "Your slice of the Turn Puck fills up. When it's full, choose an action before your Command Window runs out.\nEvery action has Preparation, Execution and Recovery. A punch lands at the end of Execution, and the clock waits for every roll.");
  if (coreMarksLost(c) > 0) teach("tut-core", "Lost Core marks hurt your rolls",
    `Each lost ✕ Core mark is −1 on every roll you make, damage included.${tier >= 1 ? " Each level of Resilience cancels 1 point of it." : ""}\nPush through the pain: spending any Exertion on a roll also ignores what's left of it for that roll. Lost marks stay lost until you rest.`);
  if (c.exertion?.max && c.exertion.current < c.exertion.max) teach("tut-exertion", "Exertion",
    `Each point of Exertion adds a d12 to a To-Hit roll, a Dodge or any other check, and ignores the Core penalty for that roll.${tier >= 1 ? " Your maximum comes from Willpower." : ""}\nSpent Exertion stays spent from fight to fight until you rest.`);
  if (!inFight && (c.xp || 0) > 0) teach("tut-xp", "Spending XP",
    `Open the Stats tab of your character sheet. Tap a die to grow it, or + to add a d4. Each purchase is +1 Rating. Growing a die to a d8 or d10 is limited to two per Attribute for each Milestone's XP.${tier >= 1 ? "\nSkills get pricier as their level rises, and cheaper when the Attribute that governs them is higher." : ""}`);
  // (Reverence is explained by its REVERENCE UNLOCKED card instead.)
  // Later tutorials (Jason, 2026-12-02). Keep-two waits while the first-run tour runs (its dice step covers it).
  const ORDER = ["STR", "DEX", "HTH", "WIL", "INT", "PER", "CHA", "REA"];
  if (!app.tut && ORDER.some((k) => c.attributes?.[k]?.visible && (c.attributes[k].dice || []).length >= 3)) teach("tut-keep-two", "Your top two dice",
    "When you roll 3 or more dice for a check, only your top 2 count.\nDamage is different: it still adds them all.");
  // (Threshold: its own card, the next time Vitals is opened once it's 4 or more. checkThresholdTutorial.)
  if (wornArmor(c).length) teach("tut-armor", "Armor",
    "Armor takes hits before your health does. Each piece breaks as it's hit, and stays broken until it's repaired in Equipment.");
  // Caught in Recovery: the first time this player's Dodge is rolled while they're resetting.
  const p = combat.state.pending;
  if (inFight && guest?.seat && p?.type === "resolution" && p.targetId === guest.seat && /^defense-/.test(p.step) && p.targetPhase === "recovery") teach("tut-recovery", "Caught in Recovery",
    "You were hit while resetting after an action. Your best die was set aside before your Dodge was added up.\nThe stopwatch's purple part is when you're open to this.");
}

// MILESTONE COMPLETE!: rewards are chosen in the order they were received (Jason, 2026-12-20: "They can't skip
// ahead"), so only the oldest one waiting ever opens. A new award opens that one again; the next follows once it's
// chosen. Closing it without choosing leaves it waiting; the home panel has a button to reopen it.
const milestoneKey = (e) => (e.rerolled ? `${e.n}:r` : e.n); // One Free Reroll: back once the GM's computer has the new draw
export function checkMilestones(c) {
  const list = c?.pendingMilestones || [];
  if (app.milestonePicked != null) {
    if (list.some((m) => m.n === app.milestonePicked)) return; // on its way to the GM's computer
    app.milestonePicked = null;
  }
  const first = list[0];
  if (!first || app.milestoneQueued || (app.milestoneRerolling === first.n && !first.rerolled)) return;
  if (list.every((m) => app.milestoneShown.has(milestoneKey(m)))) return;
  app.milestoneQueued = true;
  const waiting = () => lobbyClient?.character?.pendingMilestones || [];
  queueCard((done) => {
    const finish = () => { app.milestoneQueued = false; done(); };
    // The oldest one now (one may have been chosen on another device before this card's turn).
    const entry = waiting()[0];
    if (!entry) { finish(); return; }
    const openCard = async () => {
      // The three Abilities are drawn now (Jason, 2026-12-22), by the GM's computer when it can be reached.
      let drawn = null;
      try { drawn = await lobbyClient.openMilestone(entry.n); } catch (err) { console.error("milestone draw failed", err); }
      if (!drawn?.options) { finish(); return; }
      try {
        showMilestoneCard(lobbyClient.character, { ...drawn, more: waiting().length - 1 }, {
          onPick: (pick, marks) => {
            app.milestonePicked = entry.n;
            app.milestoneShown.clear(); // the next one opens as soon as this one is in
            app.milestoneQueued = false;
            lobbyClient.chooseMilestone(entry.n, pick, marks);
            done();
          },
          onLater: () => { for (const m of waiting()) app.milestoneShown.add(milestoneKey(m)); finish(); app.sig = ""; },
          onReroll: (locks) => {
            app.milestoneRerolling = entry.n;
            for (const m of waiting()) app.milestoneShown.add(milestoneKey(m));
            // If it really can't be sent, the card can be opened again (it used to stay shut until a reload).
            lobbyClient.rerollMilestone(entry.n, locks).catch((e) => { app.milestoneRerolling = null; app.milestoneShown.delete(entry.n); showNotice("Not this time", e.message, "#ff3fa4"); });
            finish();
          },
        });
      } catch (err) { console.error("milestone card failed", err); finish(); }
    };
    // One the GM gave this player alone: A PERSONAL MILESTONE first, once (ui/giftcards.js; Jason, 2026-12-16).
    const introKey = `${lobbyClient.character.id || lobbyClient.character.name}:${entry.n}${entry.seed ? `:${entry.seed}` : ""}`; // (two personal ones can share a number)
    if (entry.personal && !entry.rerolled && !personalSeen().includes(introKey)) {
      markPersonalSeen(introKey);
      showPersonalMilestone({ name: lobbyClient.character.name || "" }).then(openCard);
    } else openCard();
  });
}
// Which personal Milestones this device has already opened with A PERSONAL MILESTONE.
const PERSONAL_KEY = "vector.personalMilestones";
function personalSeen() { try { return JSON.parse(localStorage.getItem(PERSONAL_KEY) || "[]"); } catch { return []; } }
function markPersonalSeen(key) { try { localStorage.setItem(PERSONAL_KEY, JSON.stringify([...personalSeen(), key].slice(-200))); } catch { /* storage may be blocked */ } }

// 6 / 8 Attributes unlocked: the XP is on the sheet already (the GM's computer gave it); its card, once.
export function checkAttributeAwards(c) {
  for (const a of ATTRIBUTE_AWARDS) {
    if (!c?.attrAwards?.includes(a.count) || readSeen(c, `attrAward${a.count}`)) continue;
    const id = `${c.id}:award${a.count}`;
    if ((app.attrQueued ||= new Set()).has(id)) continue;
    app.attrQueued.add(id);
    queueCard((done) => { writeSeen(c, `attrAward${a.count}`, "1"); showAttributeAwardCard(lobbyClient?.character || c, a, done); });
  }
}

// REVERENCE UNLOCKED: once per character, after the GM's first award.
export function checkReverence(c) {
  if (!c?.reverenceUnlocked) return;
  if (readSeen(c, "reverenceUnlocked")) return;
  writeSeen(c, "reverenceUnlocked", "1");
  const shown = { ...c };
  queueCard((done) => showReverenceCard(shown, done));
}

// AIMING UNLOCKED: once per character, when Perception reaches 4.
export function checkAiming(c) {
  if (!c || !canAim(c)) return;
  if (readSeen(c, "aimingUnlocked")) return;
  writeSeen(c, "aimingUnlocked", "1");
  queueCard((done) => showAimingCard({ ...c }, done));
}

// New combat options (Jason, 2026-11-29): TACKLE UNLOCKED at Brawn 2,
// PRONE UNLOCKED at DEX 3. Once per character each, like Aiming.
export const UNLOCK_ART = {
  hold: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="34" r="20"/><path d="M32 34V22M32 34l8 6"/><path d="M26 8h12M32 8v6"/><rect x="24" y="52" width="6" height="8" rx="1" fill="currentColor" fill-opacity=".35"/><rect x="34" y="52" width="6" height="8" rx="1" fill="currentColor" fill-opacity=".35"/></svg>`,
  tackle: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="14" r="5"/><path d="M20 20l12 8 14 2M32 28l-6 12-10 4M40 30l4 12"/><path d="M8 54h48" stroke-width="2"/><path d="M42 40c4 2 8 6 10 12" stroke-dasharray="3 4"/><circle cx="50" cy="44" r="4" fill="currentColor" fill-opacity=".3"/></svg>`,
  // Called Shot: a crosshair on a helmet (the stand-in drawing under the 16-bit picture).
  // Give: a box changing hands (under the 16-bit picture).
  give: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="18" y="14" width="28" height="22" fill="currentColor" fill-opacity=".2"/><path d="M18 22h28M32 14v22M8 46h14l8 5h16l10-7M8 56h30"/></svg>`,
  called: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 40c0-12 8-22 18-22s18 10 18 22v6H14z" fill="currentColor" fill-opacity=".2"/><path d="M14 40h36"/><circle cx="32" cy="32" r="14" stroke-width="2"/><path d="M32 12v10M32 42v10M12 32h10M42 32h10" stroke-width="2"/><circle cx="32" cy="32" r="2.5" fill="currentColor"/></svg>`,
  prone: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="40" r="5"/><path d="M17 42h22l8 4M26 42l4 -6h10M34 36h20" /><path d="M54 36l4-2" stroke-width="2"/><path d="M6 50h52" stroke-width="2"/><path d="M44 18c4-4 10-4 14 0M48 22c2-2 4-2 6 0" stroke-width="2"/></svg>`,
};
export function checkActionUnlocks(c) {
  if (!c) return;
  const cards = [
    {
      // Hold (Jason, 2026-11-29): new characters earn it at their first Milestone.
      ok: Boolean(c.holdUnlockedAt) && !c.holdLocked, key: "hold-unlocked",
      info: {
        key: "hold-unlocked", title: "HOLD UNLOCKED!", name: "Hold", req: "your first Milestone", attr: "REA", art: UNLOCK_ART.hold, icon: "unlock-hold",
        tagline: "Patience is a weapon.",
        text: `When your Decision meter is full, you can Hold instead of acting: you wait at ${CONFIG.holdDecisionPercent}% and let everyone else go first. End the Hold whenever you're ready to choose.`,
        affects: [["Waits at", `${CONFIG.holdDecisionPercent}% Decision`], ["Ends", "when you choose End Hold"], ["Good for", "letting an ally go first, or watching what the enemy does"]],
        button: "I'll wait.",
      },
    },
    {
      ok: skillLevel(c, TACKLE_RULES.needsSkill) >= TACKLE_RULES.needsLevel, key: "tackle-unlocked",
      info: {
        key: "tackle-unlocked", title: "TACKLE UNLOCKED!", name: "Tackle", req: `Brawn ${TACKLE_RULES.needsLevel}`, attr: "STR", art: UNLOCK_ART.tackle, icon: "unlock-tackle",
        tagline: "Hit the deck. Take them with you.",
        text: `When you share a hex with someone, you can Tackle them: STR + Brawn against their DEX + Composure. Win and you both go prone and both your actions are interrupted. Double them and only they go down. If they double you, you go down. They can spend ${TACKLE_RULES.poiseCost} Poise to cancel it.`,
        affects: [["Timing", "2.5s Prep · 2.5s Exec · 3s Rec (shortened like Punch)"], ["Prone", `−${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee · Stand Up (${TACKLE_RULES.standSeconds}s) to move`], ["Damage", "None"]],
        button: "Bring it!",
      },
    },
    {
      ok: attributeRating(c, "DEX") >= PRONE_RULES.unlockDEX, key: "prone-unlocked",
      info: {
        key: "prone-unlocked", title: "PRONE UNLOCKED!", name: "Prone", req: `DEX ${PRONE_RULES.unlockDEX}`, attr: "DEX", art: UNLOCK_ART.prone, icon: "unlock-prone",
        tagline: "Get low. Stay steady.",
        text: `Lie down on purpose in ${PRONE_RULES.dropSeconds} second. Shots from ${PRONE_RULES.gunMinDistance} or more hexes away get ${PRONE_RULES.gunToHit} To-Hit against you, and some guns (like sniper rifles) get a bonus when fired from the ground. Melee attacks get an easier time (−${-TACKLE_RULES.proneMeleeDefense} to your Defense), you can't use Melee from the ground, and you Stand Up (${TACKLE_RULES.standSeconds}s) before moving.`,
        affects: [["Get down", `${PRONE_RULES.dropSeconds}s (counts as Recovery)`], ["Guns from afar", `${PRONE_RULES.gunToHit} To-Hit on you at ${PRONE_RULES.gunMinDistance}+ hexes`], ["Sniper rifles", "a bonus from the ground (on the gun's stats)"]],
        button: "Hit the dirt!",
      },
    },
    {
      // Give (Jason, 2026-12-23): "Let's have Charm 5 unlock the ability to give items to other PCs. It would need a new card."
      ok: canGive(c), key: "give-unlocked",
      info: {
        key: "give-unlocked", title: "GIVE UNLOCKED!", name: "Give", req: `Charm ${GIVE_RULES.rating}`, attr: "CHA", art: UNLOCK_ART.give, icon: "unlock-give",
        tagline: "What's mine is yours.",
        text: `You can now give your ${c.yomiUnlocked ? "items, Karma, and Yomi" : "items and Karma"} to another player's character, or to an NPC. It happens at once.`,
        affects: [["Give", c.yomiUnlocked ? "items, Karma, and Yomi" : "items and Karma"], ["To", "anyone in your party, or an NPC"], ["When", "outside of combat"]],
        button: "Here, take it.",
        where: "You'll find it on your Equipment tab.",
      },
    },
    {
      // The Black Market (Jason, 2026-12-01): when the party unlocks it; the skull is its icon.
      ok: Boolean(c.blackMarket), key: "blackmarket-unlocked",
      info: {
        key: "blackmarket-unlocked", title: "BLACK MARKET UNLOCKED!", name: "Black Market", req: "your party's Computers", color: "#3ce15f", art: skullSVG(), icon: "unlock-blackmarket",
        tagline: "No names. No refunds. No Karma.",
        text: `A dealer has opened a line to your party. Pay in Yomi, the currency only certain people value, and the dealer tells you where the goods are dropped.`,
        affects: [["Pay with", "Yomi (Karma is worthless here)"], ["Find it", "near the bottom of your Equipment tab"], ["Delivery", "a drop: the time and place come by message"]],
        button: "Connect.",
        where: "You'll find it on your Equipment tab.",
      },
    },
    {
      // Called Shot (Jason, 2026-12-07/08): Melee 3 opens it for your Punches and melee weapons.
      ok: skillLevel(c, "Melee") >= CALLED_RULES.meleeLevel, key: "called-melee-unlocked",
      info: {
        key: "called-melee-unlocked", title: "CALLED SHOT UNLOCKED!", name: "Called Shot", req: `Melee ${CALLED_RULES.meleeLevel}`, attr: "DEX", art: UNLOCK_ART.called, icon: "unlock-called-shot",
        tagline: "Pick the spot. Make it count.",
        text: `Your Punches and melee weapons can now aim at one piece of their target's armor (Chest, Arms, Legs, Feet or Head), or at a gap where they wear none. The price is steep: only a critical To-Hit (double their Dodge) hits, the damage is just the dice with no multipliers at all, and Preparation takes twice as long.`,
        affects: [["Aim at", "one armor piece, or an exposed area"], ["To hit", "a critical only (double their Dodge)"], ["Damage", "the dice alone: no multipliers"], ["Preparation", `×${CALLED_RULES.prepFactor}`]],
        button: "Line it up.",
        where: "You'll find it in the Punch and melee weapon windows.",
      },
    },
    {
      // Called Shot (Jason, 2026-12-07/08): Firearms 3 opens it for your gun shots.
      ok: skillLevel(c, "Firearms") >= CALLED_RULES.firearmsLevel, key: "called-firearms-unlocked",
      info: {
        key: "called-firearms-unlocked", title: "CALLED SHOT UNLOCKED!", name: "Called Shot", req: `Firearms ${CALLED_RULES.firearmsLevel}`, attr: "PER", art: UNLOCK_ART.called, icon: "unlock-called-shot",
        tagline: "Pick the spot. Make it count.",
        text: `Your gun shots can now aim at one piece of their target's armor (Chest, Arms, Legs, Feet or Head), or at a gap where they wear none. The price is steep: only a critical To-Hit (double their Dodge) hits, the damage is just the dice with no multipliers at all, and Preparation takes twice as long.`,
        affects: [["Aim at", "one armor piece, or an exposed area"], ["To hit", "a critical only (double their Dodge)"], ["Damage", "the dice alone: no multipliers"], ["Preparation", `×${CALLED_RULES.prepFactor}`]],
        button: "Steady.",
        where: "You'll find it in the Fire Gun window.",
      },
    },
  ];
  for (const card of cards) {
    if (!card.ok) continue;
    if (readSeen(c, card.key)) continue;
    writeSeen(c, card.key, "1");
    queueCard((done) => showActionUnlockCard({ ...c }, card.info, done));
  }
  // Mentor (Teaching): the student's +1 Skill, and the teacher's note (engine/teaching.js).
  for (const t of c.taught || []) {
    const key = `taught-${t.n}-${t.skill}`;
    if (readSeen(c, key)) continue;
    writeSeen(c, key, "1");
    queueCard((done) => showActionUnlockCard({ ...c }, {
      key, title: `+1 ${t.skill.toUpperCase()}!`, name: "Taught", req: `Milestone ${t.n}`, attr: "CHA", icon: "taught",
      tagline: `${t.by} showed you how.`,
      text: `${t.by} taught you: +1 ${t.skill}, on top of your Milestone choice. Your ${t.skill} is now ${skillLevel(c, t.skill)}.`,
      affects: [[t.skill, String(skillLevel(c, t.skill))]],
      button: "Thanks.",
      where: "It's on your sheet now.",
    }, done));
  }
  for (const t of c.teaching || []) {
    const key = `teaching-${t.n}`;
    if (readSeen(c, key)) continue;
    writeSeen(c, key, "1");
    queueCard((done) => showActionUnlockCard({ ...c }, {
      key, title: "MENTOR", name: "Mentor", req: `Milestone ${t.n}`, attr: "CHA", icon: "mentor",
      tagline: "Pass it on.",
      text: `You taught ${t.to}: +1 ${t.skill}.`,
      affects: [["Taught", `${t.to}: +1 ${t.skill}`]],
      button: "Nice.",
      where: "Every Milestone, someone learns from you.",
    }, done));
  }
  // Drone Shepherd (Jason, 2026-12-06): +1 Drone every Milestone (every 5th until 2026-12-20), free on top of the choice.
  // (The award isn't given when the flock is already at its most, so no card then.)
  for (const n of c.droneAwards || []) {
    const key = `drone-award-${n}`;
    if (readSeen(c, key)) continue;
    writeSeen(c, key, "1");
    const info = {
      key, title: "+1 DRONE!", name: "New Drone", req: `Milestone ${n}`, attr: "INT", icon: "drone-award",
      art: `<img src="assets/drones/scout-drone-isometric-spinning-64.png" alt="" style="width:96px;height:96px;image-rendering:pixelated">`,
      tagline: "The flock grows.",
      text: `A new Drone joins your flock, on top of your Milestone choice. You now have ${c.drones?.have ?? "more"} Drones.${attributeRating(c, "INT") < 20 ? " Raise INT to get more Drones." : ""}`, // Jason, 2026-12-20
      affects: [["Drones", String(c.drones?.have ?? "")], ["Most at once", String(maxDrones(c))]],
      button: "Welcome aboard.",
      where: "Your Drones fly in during fights.",
    };
    queueCard((done) => showActionUnlockCard({ ...c }, info, done));
  }
}

// The inbox (top-left): Tutorial Notifications, newest first. They never delete.
export function renderInbox() {
  const notes = loadNotes();
  const room = lobbyClient?.code;
  const messages = room ? loadMessages(room) : [];
  $("inboxDot")?.classList.toggle("hidden", !notes.some((n) => n.unread && n.key !== "tut-intro") && !messages.some((m) => m.unread) && !(room && loreUnread(loreWho())));
  // The Lore Videos: one line with an arrow, every video that has played so far (Jason, 2026-12-12).
  const lore = $("loreBox");
  if (lore) {
    const seen = room ? loreSeen() : 0;
    const html = loreBoxHTML(seen, { opened: Boolean(lore.querySelector("details[open]")) });
    if (lore.innerHTML !== html) { lore.innerHTML = html; wireLoreBox(lore, seen); }
  }
  // Messages with the GM (only in a game room).
  const box = $("inboxMessages");
  if (box) {
    // What they're writing stays through a redraw, keyboard and all.
    const before = box.querySelector(".inbox-thread"), up = before && before.scrollHeight - before.scrollTop - before.clientHeight > 24 ? before.scrollTop : null; // reading older ones: stay there
    const was = box.querySelector("textarea"), typed = was && { value: was.value, disabled: was.disabled, focus: document.activeElement === was, from: was.selectionStart, to: was.selectionEnd };
    box.innerHTML = room ? `<div class="inbox-head">Messages with the GM</div>
      <div class="inbox-thread">${messages.length ? messages.slice(-30).map((m) => `<div class="inbox-msg ${m.from === "me" ? "mine" : "theirs"} ${m.unread ? "unread" : ""}"><small>${m.from === "me" ? "You" : m.from === "network" ? "The Network" : m.from === "player" ? escapeHtml(m.who || "Your party") : "GM"}</small>${escapeHtml(m.text)}${m.file ? `<div>${fileChipHTML(room, m.file)}</div>` : ""}</div>`).join("") : `<small>No messages yet.</small>`}</div>
      <form class="inbox-compose" data-inbox-send><textarea rows="2" maxlength="400" placeholder="Write to the GM…" aria-label="Message to the GM"></textarea><button type="submit" class="chip-btn go">Send</button></form>` : "";
    const form = box.querySelector("[data-inbox-send]"), draft = form?.querySelector("textarea");
    if (draft && typed) {
      draft.value = typed.value; draft.disabled = typed.disabled;
      if (typed.focus) { draft.focus({ preventScroll: true }); draft.setSelectionRange(typed.from, typed.to); }
    }
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const area = form.querySelector("textarea");
      const text = area.value.trim();
      if (!text) return;
      area.disabled = true;
      lobbyClient.messageGm(text).then(() => { saveMessage(room, { from: "me", text }); const now = $("inboxMessages")?.querySelector("textarea"); if (now) { now.value = ""; now.disabled = false; } renderInbox(); })
        .catch(() => { const now = $("inboxMessages")?.querySelector("textarea"); if (now) now.disabled = false; showNotice("Not sent", "The GM's computer isn't reachable right now. Try again in a moment.", "#ff3fa4"); });
    });
    // A picture opens the shared whiteboard, drawn on in this character's ATB color.
    box.querySelectorAll("[data-open-board]").forEach((b) => b.addEventListener("click", () => {
      openBoard({ code: room, file: { id: b.dataset.openBoard, name: b.dataset.boardName }, color: lobbyClient?.character?.color || "#4ade80", auth: { player: lobbyClient.playerId } });
    }));
    const thread = box.querySelector(".inbox-thread");
    if (thread) thread.scrollTop = up ?? thread.scrollHeight;
  }
  const body = $("inboxBody");
  if (!body) return;
  // "Replay tutorial" is pinned at the top (Jason, 2026-12-04); the other notes follow, newest first.
  const pinned = (n) => n.key === "tut-intro";
  const ordered = [...notes.filter(pinned), ...notes.filter((n) => !pinned(n)).reverse()];
  const open = new Set([...body.querySelectorAll("details[open]")].map((d) => d.dataset.note)); // an open note stays open
  body.innerHTML = ordered.length
    ? ordered.map((n) => `<details data-note="${escapeHtml(n.key || n.title)}" ${open.has(String(n.key || n.title)) ? "open" : ""} class="inbox-note ${n.unread && !pinned(n) ? "unread" : ""} ${pinned(n) ? "pinned" : ""}"><summary>${pinned(n) ? "📌 Replay tutorial" : escapeHtml(n.title)}</summary>${n.tagline ? `<p class="tagline">${escapeHtml(n.tagline)}</p>` : ""}${String(n.text).split("\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}${n.key?.startsWith("tut-") ? `<button type="button" class="chip-btn" data-replay="${escapeHtml(n.key)}">${pinned(n) ? "Replay tutorial" : "Replay"}</button>` : ""}</details>`).join("")
    : `<small>No notes.</small>`;
  // Every tutorial can be shown again from here (Jason, 2026-12-02); the tour replays with Next buttons.
  body.querySelectorAll("[data-replay]").forEach((b) => b.addEventListener("click", () => {
    const n = loadNotes().find((x) => x.key === b.dataset.replay);
    if (!n) return;
    $("scrim")?.click();
    if (n.key === "tut-intro") startTutorial({ replay: true });
    else showTutorial({ key: n.key, title: n.title, text: n.text, html: n.key === "tut-threshold" && lobbyClient?.character && hpThreshold(lobbyClient.character) != null ? thresholdHTML(lobbyClient.character) : "" });
  }));
}

// After the GM confirms an XP purchase, celebrate it once the new sheet arrives.
export function celebratePurchase() {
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
