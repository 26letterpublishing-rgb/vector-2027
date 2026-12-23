// The first-run tutorial (Jason, 2026-12-02). Right after a new character reaches the home screen it walks
// through the sheet. Jason's later notes (2026-12-02): right after the Skills, "Something new!" shows the
// Attribute unlock cards with the Stats tab open, the Attributes fade into it one by one, the dice are
// explained, then the other tabs, the decision puck, Settings, the inbox and any starting Abilities; then a
// flash, and "Welcome to Vector" types out on the Network screen while the menu's hum (kept going all through
// the tour) fades out. Only characters made with the backstory questions get it, and it can't be skipped.
// Taps are forced on the first run (only the pointed-at thing works); a replay from the inbox uses Next
// buttons instead (and can be closed). The notes type themselves out, all within about a second and a half.
import { CONFIG, ATTRIBUTE_NAMES } from "../engine/config.js";
import { abilityInfo } from "../engine/abilities.js";
import { attributeDice, moveSpeed, rollingDice } from "../engine/rules.js";
import { diceText } from "../engine/combat.js";
import { saveNote } from "../ui/playerui.js";
import { $, app, guest, lobbyClient, openSheet, tourOver } from "../main.js";
import { readSeen, runCardQueue, showSomethingNew, writeSeenKey } from "./cards.js";
import { renderSheet } from "./sheet.js";
import { startAmbience, startBackground, typeScreen, swell, blip, tink } from "../ui/terminal.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ORDER = ["STR", "DEX", "HTH", "WIL", "INT", "PER", "CHA", "REA"];
const me = () => lobbyClient?.character;
const visibleOn = (els) => [...els].find((b) => b.getBoundingClientRect().width > 0) || null;
const tab = (name) => () => visibleOn(document.querySelectorAll(`#cabinetTabs [data-tab="${name}"]`));
const panel = () => document.querySelector("#cabinet .cabinet-panel");
const skillCount = (c) => Object.values(c?.skills || {}).filter((n) => n > 0).length;
const startAbilities = (c) => (c?.abilities || []).map((a) => abilityInfo(a.id || a.name)?.name || a.name || a.id).filter(Boolean);
const bigPools = (c) => ORDER.filter((k) => c?.attributes?.[k]?.visible && attributeDice(c, k).length >= 3);

function diceLines(c) {
  const shown = ORDER.filter((k) => c?.attributes?.[k]?.visible);
  const key = shown.slice().sort((a, b) => attributeDice(c, b).length - attributeDice(c, a).length)[0];
  const example = key ? `\nExample: your ${ATTRIBUTE_NAMES[key]} (${key}) rolls ${diceText(rollingDice(c, key))}.` : "";
  // Already 3 or more dice somewhere: keep-two is explained now instead of being corrected later.
  if (bigPools(c).length) {
    return `Each Attribute has dice. When you roll a check, add your top 2 dice, plus your Skill, and try to meet or beat the target number.\nDamage is different: it adds every die.${example}`;
  }
  return `Each Attribute has dice. When you roll, add your dice together, plus your Skill, and try to meet or beat the target number.${example}`;
}

// Each step: target (element getter), text (string or fn of the character), and how it moves on:
// "tap" (the target must be tapped), "next" (a Next button), or "wait" (code moves it on).
function steps(replay) {
  const list = [
    { id: "char", target: tab("attributes"), text: "Your character lives here. Tap to open.", go: "tap" },
    { id: "skills", target: panel, text: (c) => `These are your Skills. Right now you have ${skillCount(c)}. Each one makes certain rolls better.`, go: "next" },
  ];
  // The Attributes come in right here, with the Stats tab open (Jason, 2026-12-02)
  if (!replay) {
    list.push(
      { id: "new", target: () => document.querySelector(".tap-to-open"), text: "Something new! Tap to see.", go: "tap", own: true },
      { id: "cards", go: "wait" },
      { id: "attrs-in", go: "wait" },
    );
  }
  list.push(
    { id: "dice", target: panel, text: diceLines, go: "next" },
    { id: "to-vitals", target: tab("vitals"), text: "Next, tap Vitals.", go: "tap" },
    { id: "vitals", target: panel, go: "next", text: (c) => `This is your health: ${(c.hp?.stability ?? CONFIG.stabilityMarks) + (c.hp?.core ?? CONFIG.coreMarks)} HP. Blue ○ are your Stability. Pink ✕ are your Core.\nEach ✕ you lose gives −1 to your rolls.\nYour Move Speed is ${moveSpeed(c)}: the higher it is, the faster you cross the map.` },
    { id: "to-abilities", target: tab("actions"), text: "Next, tap Abilities.", go: "tap" },
    // Kept simple (Jason, 2026-12-02). He said "red"; the stopwatch's Execution colour is magenta (red is kept for pauses).
    { id: "abilities", target: panel, go: "next", text: "Abilities you unlock show up here.\nEvery action has a stopwatch. Yellow is Preparation, pink is Execution. Once those two phases complete you resolve your action, then pass a recovery time." },
    { id: "to-network", target: tab("network"), text: "Next, tap Network.", go: "tap" },
    // The Network's tasks, at the top of the tab (Jason, 2026-12-05: "add an explanation of The Network"; Claude's wording)
    { id: "network-app", target: () => document.querySelector("#cabinet .nw-app") || panel(), go: "next",
      text: "This is The Network. Every so often it sends you tasks here.\nClaim one, do it, then tap Done. Finished tasks pay Karma.\nSome tasks have a timer, and someone else may claim a task before you do.\nYou can also spend Karma to Request Something.\nWarning: every finished task lowers your Vector Score, so The Network gets a little better at tracking you.\nTasks are purely optional." },
    // Jason, 2026-12-02
    { id: "network", target: panel, text: "This tab may look familiar. It's the profile The Network has gathered about you.\nThe longer you survive in Vector, the higher your Vector Score, and the harder it becomes for The Network to keep track of you.", go: "next" },
    { id: "to-equipment", target: tab("equipment"), text: "Next, tap Equipment.", go: "tap" },
    { id: "equipment", target: tab("equipment"), text: "Buy new gear here.\nTap the tab you're on to close this panel.", go: "tap", spot: panel },
    // "the decision puck", with the colour circle the player picked in creation (Jason, 2026-12-02)
    { id: "puck", target: () => { app.showMap?.(); return document.querySelector(".ring-wrap"); }, text: "This is the Turn Puck. In a fight, your color fills it. When it reaches the edge, it's your turn.", go: "next", color: true },
    { id: "settings", target: () => $("settingsBtn"), text: "Preferences and settings live here.", go: "next" },
    { id: "inbox", target: () => $("inboxBtn"), text: "Your inbox. Reread any tutorial or send a message here.", go: "next" },
  );
  const owned = startAbilities(me());
  if (owned.length) {
    list.push(
      { id: "to-start-abilities", target: tab("actions"), text: owned.length > 1 ? "You start with some Abilities. Tap Abilities." : "You start with an Ability. Tap Abilities.", go: "tap" },
      { id: "start-abilities", target: panel, text: `You start with ${owned.join(", ")}. ${owned.length > 1 ? "Their" : "Its"} details are right here.`, go: "next" },
    );
  }
  list.push({ id: "welcome", go: "welcome" });
  return list;
}

let els = null;
let timer = null;

export const tutorialRunning = () => Boolean(app.tut);

// First run: a character made on this device that hasn't had it yet.
export function maybeStartTutorial(c) {
  if (app.tut || !c) return;
  let fresh = false;
  // Only characters made with the backstory questions (Jason, 2026-12-02): not hand-built or loaded from a file.
  // "vector.tutorial" stays until the tour is finished, so a page refresh part-way through starts it again
  // (playtest, 2026-12-04: a refresh used to skip it).
  try { fresh = Boolean(sessionStorage.getItem("vector.tutorial")); } catch { /* storage blocked */ }
  if (!fresh || readSeen(c, "introTutorial")) return;
  startTutorial({ replay: false });
}

export function startTutorial({ replay = false } = {}) {
  if (app.tut) return;
  const c = me();
  if (!c) return;
  closeAll();
  app.tut = { replay, list: steps(replay), i: -1, inFight: inFight() };
  // First run: the Attributes stay hidden until "Something new!" unlocks them.
  app.tutHideAttrs = !replay;
  // The menu's hum carries on through the first run (it starts on the first tap if sound wasn't on yet)
  if (!replay) { document.body.classList.add("hum"); startAmbience(); }
  build();
  timer = setInterval(place, 250);
  addEventListener("resize", place);
  hide();
  setTimeout(next, replay ? 200 : 1200); // a moment on the home screen first
}

const inFight = () => Boolean(app.fightLive && guest?.seat);
function closeAll() {
  document.querySelector("#scrim")?.click();
}

function build() {
  els = {
    block: Object.assign(document.createElement("div"), { className: "tut-block" }),
    spot: Object.assign(document.createElement("div"), { className: "tut-spot" }),
    note: Object.assign(document.createElement("div"), { className: "tut-note" }),
    arrow: Object.assign(document.createElement("div"), { className: "tut-arrow" }),
    // The colour the player picked in creation, the picker's size, up and to the right of the note (the puck step)
    color: Object.assign(document.createElement("div"), { className: "tut-color" }),
  };
  els.color.innerHTML = `<span class="tut-color-dot"></span><span class="tut-color-label">your color</span>`;
  els.arrow.innerHTML = `<svg viewBox="0 0 56 40" aria-hidden="true"><path d="M2 20h38M28 6l16 14-16 14" fill="none" stroke="#ef4444" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // Forced taps: only a tap on the pointed-at thing gets through.
  els.block.addEventListener("click", (e) => {
    const s = cur();
    if (s?.go !== "tap") return;
    const t = s.target?.();
    if (!t) return;
    // A generous hit zone around the pointed-at thing (playtest, 2026-12-04: the thin tabs on the screen's edge
    // took several taps): 28 px of slack on every side, and anywhere inside the highlight.
    const r = t.getBoundingClientRect(), pad = 28;
    const near = e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad;
    const s2 = els.spot.style.display !== "none" ? els.spot.getBoundingClientRect() : null;
    const inSpot = s2 && s2.width && e.clientX >= s2.left && e.clientX <= s2.right && e.clientY >= s2.top && e.clientY <= s2.bottom;
    if (near || inSpot) tapped(t);
  });
  document.body.append(els.block, els.spot, els.arrow, els.note, els.color);
}

const cur = () => app.tut?.list[app.tut.i];

function tapped(t) {
  if (!app.tut?.replay) startAmbience();
  t.click();
  next();
}

function next() {
  const t = app.tut;
  if (!t) return;
  t.i += 1;
  const s = cur();
  if (!s) return finish();
  if (s.go === "welcome") return welcome();
  if (s.id === "new") {
    // The Attributes unlock now: the waiting cards come out behind "Something new!"
    t.cardsFree = true;
    if (!app.cardQueue.length) { t.i += 1; return next(); } // nothing waiting: straight on to the Attributes
    showSomethingNew();
    setTimeout(() => {
      const btn = document.querySelector(".tap-to-open");
      btn?.addEventListener("click", () => setTimeout(next, 50), { once: true });
      show(s);
    }, 60);
    return;
  }
  if (s.id === "cards") {
    hide();
    const wait = setInterval(() => {
      if (app.cardQueue.length || app.cardOpen || document.querySelector(".modal-layer, .tap-to-open")) return;
      clearInterval(wait);
      next();
    }, 300);
    return;
  }
  if (s.id === "attrs-in") return attributesIn();
  // A tab step whose tab already shows (replay or a phone layout): still fine, the tap opens/keeps it.
  setTimeout(() => show(s), s.target === panel ? 380 : 60); // the panel slides in first
}

function show(s) {
  if (!els) return;
  const c = me();
  const text = typeof s.text === "function" ? s.text(c) : s.text;
  const replay = app.tut.replay;
  const tapStep = s.go === "tap";
  const nextBtn = !tapStep || replay;
  // No "Skip tutorial" on the first run (Jason, 2026-12-02); a replay can still be closed.
  const btns = [replay ? `<button type="button" class="tut-skip">Close</button>` : "", nextBtn ? `<button type="button" class="tut-next">Next ›</button>` : ""].join("");
  els.note.innerHTML = `${String(text).split("\n").map((p) => `<p>${escape(p)}</p>`).join("")}${btns ? `<div class="tut-btns">${btns}</div>` : ""}`;
  els.note.querySelector(".tut-skip")?.addEventListener("click", finish);
  els.note.querySelector(".tut-next")?.addEventListener("click", () => {
    if (tapStep) { const t = s.target?.(); if (t) return tapped(t); }
    next();
  });
  // "Something new!" has its own dimmed screen and arrow; the note just sits by it.
  els.block.style.display = s.own ? "none" : "";
  els.spot.style.display = s.own ? "none" : "";
  els.arrow.style.display = tapStep && !s.own ? "" : "none";
  els.note.style.display = "";
  els.color.style.display = s.color ? "" : "none";
  els.color.style.setProperty("--c", c?.color || "#4ade80");
  app.tutPuck = s.id === "puck" ? performance.now() : null;
  typeNote(els.note);
  place();
}

// The note's text types itself out like the menu's screens, but quickly: every line at once, all done within
// about 1.5 s (Jason, 2026-12-02). The letters hold their space from the start, so the box never changes size.
let noteRun = 0;
function typeNote(box) {
  const myRun = ++noteRun;
  const lines = [...box.querySelectorAll("p")].map((p) => {
    const nodes = [], chars = [];
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const wrap = document.createElement("span");
      for (const ch of node.nodeValue) { const sp = document.createElement("span"); sp.className = "tch"; sp.textContent = ch; wrap.append(sp); chars.push(sp); }
      node.replaceWith(wrap);
    }
    return chars;
  });
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { lines.flat().forEach((sp) => sp.classList.add("on")); return; }
  // Every line types at the same time, each at its own pace, so they all end together
  lines.forEach((chars, n) => {
    const per = Math.min(32, 1400 / Math.max(1, chars.length));
    chars.forEach((sp, i) => setTimeout(() => {
      sp.classList.add("on");
      if (myRun === noteRun && n === 0 && sp.textContent.trim()) tink();
    }, n * 60 + i * per));
  });
}

// After the unlock cards: the Stats tab shows again and each Attribute fades in, one at a time, with a blip.
function attributesIn() {
  hide();
  app.tutHideAttrs = false;
  if (app.sheetTab !== "attributes" || !$("cabinet").classList.contains("open")) openSheet("attributes");
  else renderSheet();
  const cards = [...document.querySelectorAll("#cabinet .character-attribute-grid > *")];
  for (const el of cards) Object.assign(el.style, { opacity: "0", transform: "translateY(6px) scale(.96)", transition: "opacity .55s ease, transform .55s ease" });
  cards.forEach((el, i) => setTimeout(() => { Object.assign(el.style, { opacity: "1", transform: "" }); blip(i); }, 450 + i * 600));
  setTimeout(next, 450 + cards.length * 600 + 600);
}

function hide() {
  if (!els) return;
  for (const el of Object.values(els)) el.style.display = "none";
}

// Spotlight, arrow and note follow the target (panels slide, phones rotate).
function place() {
  // A replay from the inbox closes when they're put in a fight (Jason, 2026-12-23).
  if (app.tut?.replay && !app.tut.inFight && inFight()) { closeAll(); finish(); return; }
  const s = cur();
  if (!els || !s?.target || els.note.style.display === "none") return;
  const t = s.target();
  const lit = (s.spot || s.target)();
  if (!t) return;
  const r = (lit || t).getBoundingClientRect();
  Object.assign(els.spot.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
  const tr = t.getBoundingClientRect();
  const W = innerWidth;
  const H = innerHeight;
  const phone = W < 700;
  const note = els.note;
  note.classList.toggle("phone", phone);
  if (phone || r.width > W * 0.6) {
    // Bottom of the screen (or the top, when the target sits low).
    const low = tr.top > H * 0.55;
    Object.assign(note.style, { left: "16px", right: "16px", top: low ? "16px" : "", bottom: low ? "" : "16px" });
  } else {
    const leftSide = tr.left + tr.width / 2 > W / 2;
    const nr = note.getBoundingClientRect();
    const top = Math.min(Math.max(12, tr.top + tr.height / 2 - nr.height / 2), H - nr.height - 12);
    const x = leftSide ? Math.max(12, (s.target === panel ? r.left : tr.left) - nr.width - 64) : Math.min(W - nr.width - 12, (s.target === panel ? r.right : tr.right) + 64);
    Object.assign(note.style, { left: `${x}px`, right: "", top: `${top}px`, bottom: "" });
  }
  if (els.color.style.display !== "none") {
    const nb = note.getBoundingClientRect();
    Object.assign(els.color.style, { left: `${Math.min(W - 70, nb.right - 30)}px`, top: `${Math.max(8, nb.top - 66)}px` });
  }
  // The arrow points at a tapped target from whichever side has room.
  const fromLeft = tr.left > 70;
  els.arrow.classList.toggle("flip", !fromLeft);
  Object.assign(els.arrow.style, { top: `${tr.top + tr.height / 2 - 20}px`, left: fromLeft ? `${tr.left - 52}px` : `${tr.right + 8}px` });
}

// The end (Jason, 2026-12-02): a flash like the intro's, then the black Network screen, where "Welcome to
// Vector" types out like "Loading Network..." (the background, the typing tinks); then it all fades to the home
// screen as the hum finally fades out.
async function welcome() {
  hide();
  closeAll();
  startAmbience();
  const flash = document.createElement("div");
  flash.className = "term-flash go tut-flash";
  document.body.append(flash);
  swell();
  await sleep(800); // the white peak
  // Black: every sound stops (body.hush), and only the typing is heard (Jason, 2026-12-02)
  const layer = document.createElement("div");
  layer.className = "tut-welcome";
  layer.dataset.termQuiet = "";
  layer.innerHTML = `<div class="term-loading" aria-live="polite"><span>Welcome to Vector.</span><span class="term-cursor"></span></div>`;
  document.body.append(layer);
  document.body.classList.add("hush", "term", "tut-welcoming");
  // typeScreen hides the letters straight away (no text glimpsed through the fading flash), then types them
  const typing = typeScreen(layer);
  startBackground();
  setTimeout(() => flash.remove(), 700);
  await typing;
  await sleep(2400);
  // Back to the normal look underneath, then the fade
  document.body.classList.remove("term", "tut-welcoming", "hum");
  layer.classList.add("out");
  await sleep(2600);
  layer.remove();
  finish();
}

function finish() {
  const t = app.tut;
  if (!t) return;
  clearInterval(timer);
  removeEventListener("resize", place);
  for (const el of Object.values(els || {})) el.remove();
  els = null;
  document.querySelectorAll(".tut-welcome, .tut-flash").forEach((el) => el.remove());
  if (document.body.classList.contains("tut-welcoming")) document.body.classList.remove("term");
  document.body.classList.remove("hum", "hush", "tut-welcoming");
  try { sessionStorage.removeItem("vector.tutorial"); } catch { /* storage blocked */ }
  app.tut = null;
  app.tutPuck = null;
  app.tutHideAttrs = false;
  const c = me();
  if (c && !t.replay) writeSeenKey(c, "introTutorial", "1");
  if (!t.replay) tourOver();
  // Kept in the inbox, where it can be replayed.
  // The dice step already explained "top two" when there were 3+ dice: filed in the inbox, no popup later
  if (c && !t.replay && bigPools(c).length) saveNote({ key: "tut-keep-two", title: "Your top two dice", text: "When you roll 3 or more dice for a check, only your top 2 count.\nDamage is different: it still adds them all." });
  saveNote({ key: "tut-intro", title: "Replay tutorial", text: "The tour of your screen: the sheet's tabs, the Turn Puck, Settings, this inbox, and how dice work." });
  app.sig = "";
  runCardQueue(); // anything still waiting (a skip leaves the cards behind "Something new!")
}

const escape = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
