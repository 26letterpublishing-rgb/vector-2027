// The first-run tutorial (Jason, 2026-12-02). Right after a new character reaches the home screen it walks
// through each sheet tab, the decision puck, Settings and the inbox; then "Something new!" unlocks the
// Attributes, the Character tab shows them, the dice are explained, any starting Abilities are shown, and the
// screen fades to "Welcome to Vector". Taps are forced on the first run (only the pointed-at thing works);
// a replay from the inbox uses Next buttons instead. "Skip tutorial" ends it at any point.
import { CONFIG, ATTRIBUTE_NAMES } from "../engine/config.js";
import { abilityInfo } from "../engine/abilities.js";
import { attributeDice, moveSpeed } from "../engine/rules.js";
import { diceText } from "../engine/combat.js";
import { saveNote } from "../ui/playerui.js";
import { $, app, lobbyClient, openSheet } from "../main.js";
import { readSeen, runCardQueue, showSomethingNew, writeSeenKey } from "./cards.js";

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
  const example = key ? `\nExample: your ${ATTRIBUTE_NAMES[key]} (${key}) rolls ${diceText(attributeDice(c, key))}.` : "";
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
    { id: "to-vitals", target: tab("vitals"), text: "Next, tap Vitals.", go: "tap" },
    { id: "vitals", target: panel, go: "next", text: (c) => `This is your health: ${(c.hp?.stability ?? CONFIG.stabilityMarks) + (c.hp?.core ?? CONFIG.coreMarks)} HP. Blue ○ are your Stability. Pink ✕ are your Core.\nEach ✕ you lose gives −1 to your rolls.\nYour Move Speed is ${moveSpeed(c)}: the higher it is, the faster you cross the map.` },
    { id: "to-abilities", target: tab("actions"), text: "Next, tap Abilities.", go: "tap" },
    { id: "abilities", target: panel, go: "next", text: "Abilities you unlock show up here.\nEvery action has a stopwatch with three parts:\n🟡 Preparation: winding up. Once you start, you're committed.\n🟣 Execution: the action happens. Get hit now and it hurts more (×1.5 damage, −2 to Dodge).\n🟪 Recovery: resetting. Get hit now and your best die is set aside.\nBetter stats make every part shorter." },
    { id: "to-network", target: tab("network"), text: "Next, tap Network.", go: "tap" },
    { id: "network", target: panel, text: "This is your Network profile: everything you told the system when you were made.", go: "next" },
    { id: "to-equipment", target: tab("equipment"), text: "Next, tap Equipment.", go: "tap" },
    { id: "equipment", target: tab("equipment"), text: "Buy new gear here.\nTap the tab you're on to close this panel.", go: "tap", spot: panel },
    { id: "puck", target: () => document.querySelector(".ring-wrap"), text: "This is your decision puck. In a fight, your color fills it. When it reaches the edge, it's your turn.", go: "next" },
    { id: "settings", target: () => $("settingsBtn"), text: "Preferences and settings live here.", go: "next" },
    { id: "inbox", target: () => $("inboxBtn"), text: "Your inbox. Reread any tutorial or send a message here.", go: "next" },
  ];
  if (!replay) {
    list.push(
      { id: "new", target: () => document.querySelector(".tap-to-open"), text: "Something new! Tap to see.", go: "tap", own: true },
      { id: "cards", go: "wait" },
      { id: "char-again", target: tab("attributes"), text: "New unlocks. Take a look.", go: "tap" },
    );
  } else list.push({ id: "char-again", target: tab("attributes"), text: "Your Attributes live on this tab too.", go: "tap" });
  list.push({ id: "dice", target: panel, text: diceLines, go: "next" });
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
  try { fresh = Boolean(sessionStorage.getItem("vector.newChar")); } catch { /* storage blocked */ }
  if (!fresh || readSeen(c, "introTutorial")) return;
  startTutorial({ replay: false });
}

export function startTutorial({ replay = false } = {}) {
  if (app.tut) return;
  const c = me();
  if (!c) return;
  closeAll();
  app.tut = { replay, list: steps(replay), i: -1 };
  // First run: the Attributes stay hidden until "Something new!" unlocks them.
  app.tutHideAttrs = !replay;
  build();
  timer = setInterval(place, 250);
  addEventListener("resize", place);
  hide();
  setTimeout(next, replay ? 200 : 1200); // a moment on the home screen first
}

function closeAll() {
  document.querySelector("#scrim")?.click();
}

function build() {
  els = {
    block: Object.assign(document.createElement("div"), { className: "tut-block" }),
    spot: Object.assign(document.createElement("div"), { className: "tut-spot" }),
    note: Object.assign(document.createElement("div"), { className: "tut-note" }),
    arrow: Object.assign(document.createElement("div"), { className: "tut-arrow" }),
  };
  els.arrow.innerHTML = `<svg viewBox="0 0 56 40" aria-hidden="true"><path d="M2 20h38M28 6l16 14-16 14" fill="none" stroke="#ef4444" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // Forced taps: only a tap on the pointed-at thing gets through.
  els.block.addEventListener("click", (e) => {
    const s = cur();
    if (s?.go !== "tap") return;
    const t = s.target?.();
    if (!t) return;
    const r = t.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) tapped(t);
  });
  document.body.append(els.block, els.spot, els.arrow, els.note);
}

const cur = () => app.tut?.list[app.tut.i];

function tapped(t) {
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
    app.tutHideAttrs = false;
    t.cardsFree = true;
    if (!app.cardQueue.length) { t.i += 1; return next(); } // nothing waiting: straight on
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
  els.note.innerHTML = `${String(text).split("\n").map((p) => `<p>${escape(p)}</p>`).join("")}
    <div class="tut-btns"><button type="button" class="tut-skip">${replay ? "Close" : "Skip tutorial"}</button>${nextBtn ? `<button type="button" class="tut-next">Next ›</button>` : ""}</div>`;
  els.note.querySelector(".tut-skip").addEventListener("click", finish);
  els.note.querySelector(".tut-next")?.addEventListener("click", () => {
    if (tapStep) { const t = s.target?.(); if (t) return tapped(t); }
    next();
  });
  // "Something new!" has its own dimmed screen and arrow; the note just sits by it.
  els.block.style.display = s.own ? "none" : "";
  els.spot.style.display = s.own ? "none" : "";
  els.arrow.style.display = tapStep && !s.own ? "" : "none";
  els.note.style.display = "";
  place();
}

function hide() {
  if (!els) return;
  for (const el of Object.values(els)) el.style.display = "none";
}

// Spotlight, arrow and note follow the target (panels slide, phones rotate).
function place() {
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
  // The arrow points at a tapped target from whichever side has room.
  const fromLeft = tr.left > 70;
  els.arrow.classList.toggle("flip", !fromLeft);
  Object.assign(els.arrow.style, { top: `${tr.top + tr.height / 2 - 20}px`, left: fromLeft ? `${tr.left - 52}px` : `${tr.right + 8}px` });
}

function welcome() {
  hide();
  closeAll();
  const layer = document.createElement("div");
  layer.className = "tut-welcome";
  layer.innerHTML = `<div class="tut-welcome-text" aria-live="polite"></div>`;
  document.body.append(layer);
  const box = layer.querySelector(".tut-welcome-text");
  const words = "Welcome to Vector";
  requestAnimationFrame(() => layer.classList.add("on"));
  let n = 0;
  setTimeout(function type() {
    box.textContent = words.slice(0, ++n);
    if (n < words.length) setTimeout(type, 90);
    else setTimeout(() => { layer.classList.remove("on"); setTimeout(() => { layer.remove(); finish(); }, 900); }, 2200);
  }, 1100);
}

function finish() {
  const t = app.tut;
  if (!t) return;
  clearInterval(timer);
  removeEventListener("resize", place);
  for (const el of Object.values(els || {})) el.remove();
  els = null;
  document.querySelector(".tut-welcome")?.remove();
  app.tut = null;
  app.tutHideAttrs = false;
  const c = me();
  if (c && !t.replay) writeSeenKey(c, "introTutorial", "1");
  // Kept in the inbox, where it can be replayed.
  saveNote({ key: "tut-intro", title: "Getting started", text: "The tour of your screen: the sheet's tabs, the decision puck, Settings, this inbox, and how dice work.\nTap Replay to take it again." });
  app.sig = "";
  runCardQueue(); // anything still waiting (a skip leaves the cards behind "Something new!")
}

const escape = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
