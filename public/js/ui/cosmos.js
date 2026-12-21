// "You feel the cosmos!" (hallucination preview; Jason, 2026-12-21): a fake INSIGHT UNLOCKED card, then far too much
// information over every screen and every tab for 3 full minutes. Some of it is even true. It ends in a glitch with the
// gremlin's laugh, and everything is as it was.
//   COSMOS_CARD                      what the fake card says (showInsightCard's level)
//   cosmos({ who, calm, seconds, audio, laugh, drop, peek })  resolves "over" or "dropped"; peek(clock): previews may skip ahead
// On the page's own elements it sets only an attribute (data-cz, drawn by ::after); inside the sheet it adds pieces of its
// own (.cz-sec, ui/cosmos-tabs.js) and takes them out again. The rest never catches a tap.
import { tabPieces, extraPiece, wireDigs, TAB_CSS, COLORS, esc, num, live } from "./cosmos-tabs.js";
export const COSMOS_CARD = { tier: 0, int: "∞", name: "You feel the cosmos!", text: "You can now see everything." };
export const COSMOS_SECONDS = 180;
// How many popups are open, second by second (Jason, 2026-12-21: "The first 10 seconds should be none. Then 3 by the end of
// minute1. 8 by the end of minute. 2. Half by 2:30, and the rest by 2:50"), each a moment early so it's there on time.
export function popupsAt(t, full) {
  const at = [[10, 0], [57, 3], [60, 3], [117, 8], [120, 8], [148, Math.ceil(full / 2)], [168, full]];
  if (t <= 10) return 0;
  for (let i = 1; i < at.length; i++) if (t < at[i][0]) { const [t0, n0] = at[i - 1], [t1, n1] = at[i]; return Math.floor(n0 + (n1 - n0) * (t - t0) / (t1 - t0)); }
  return full;
}
// How many of a tab's n new pieces are in it: a few early, all of them by 2:30. From then on the tab never ends.
const ENDLESS_AT = 150;
export function piecesAt(t, n) {
  const at = [[10, 0], [15, 1], [60, Math.min(n, 5)], [120, Math.min(n, 10)], [ENDLESS_AT, n]];
  if (t < 10) return 0;
  for (let i = 1; i < at.length; i++) if (t < at[i][0]) return Math.floor(at[i - 1][1] + (at[i][1] - at[i - 1][1]) * (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]));
  return n;
}
const RUSH_AT = 120;    // the labels, crawling lines and INSIGHT UNLOCKED chips wait for the last minute
const GLITCH_MS = 2600; // the ending

const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], int = (a, b) => a + Math.floor(R() * (b - a + 1));

// ---- What it says ---------------------------------------------------------------------------------------------------
// [title, [[label, low, high, unit, decimals], ...]]: the numbers never stop moving.
const TABLES = [
  ["THIS ROOM", [["Corners", 4, 9, ""], ["Corners watching you", 1, 3, ""], ["Air, used", 61, 88, "%"], ["Dust with opinions", 210, 990, ""]]],
  ["YOUR LEFT HAND", [["Fingers", 5, 5, ""], ["Fingers, emotionally", 3, 7, ""], ["Grip on reality", 2, 31, "%"], ["Thumb loyalty", 40, 99, "%"]]],
  ["SPOONS NEARBY", [["Within 10 m", 0, 14, ""], ["Within 100 m", 80, 460, ""], ["Hostile", 1, 2, ""], ["Bent", 3, 9, ""]]],
  ["THE MOON", [["Distance", 384380, 384420, " km"], ["Mood", 12, 60, "%"], ["Facing you", 100, 100, "%"], ["Times it blinked", 0, 2, ""]]],
  ["OXYGEN", [["Yours", 20, 21, "%", 2], ["Somebody else's first", 97, 99, "%", 1], ["Previously inside a dog", 6, 11, "%", 1]]],
  ["YOUR SKELETON", [["Bones", 206, 206, ""], ["Bones that know", 9, 40, ""], ["Wetness", 100, 100, "%"], ["Plans to leave", 1, 4, ""]]],
  ["FOOTSTEPS", [["Yours today", 2100, 9800, ""], ["Behind you", 1, 12, ""], ["In time with yours", 88, 99, "%"]]],
  ["DOORS", [["Opened in your life", 90100, 90900, ""], ["Closed", 90099, 90899, ""], ["Difference", 1, 1, ""]]],
  ["CITY OF VECTOR", [["Lights on", 8120000, 8990000, ""], ["Blinking in code", 4, 90, ""], ["About you", 1, 6, ""]]],
  ["VENDING MACHINES", [["Awake", 41000, 58000, ""], ["Hungry", 1, 900, ""], ["Remember your face", 3, 12, ""]]],
  ["PIGEONS", [["Real", 0, 40, "%", 1], ["Charging", 12, 60, "%", 1], ["Union members", 70, 95, "%"]]],
  ["TODAY'S SUN", [["Temperature", 5490, 5520, "°C"], ["Years left", 4999999980, 5000000020, ""], ["Your fault", 0, 3, "%", 2]]],
  ["YOUR NAME", [["Spoken aloud today", 2, 40, "×"], ["By people you know", 1, 3, "×"], ["Backward", 0, 6, "×"]]],
  ["THOUGHTS PER MINUTE", [["Useful", 0, 2, ""], ["Snacks", 14, 38, ""], ["That noise", 3, 22, ""], ["This number", 1, 99, ""]]],
  ["ELEVATOR DATA", [["Going up", 49, 51, "%", 1], ["Going down", 49, 51, "%", 1], ["Going elsewhere", 0, 1, "%", 2]]],
  ["RAIN", [["Chance", 40, 100, "%"], ["Drops assigned to you", 1200, 8400, ""], ["Drops that miss on purpose", 1, 30, ""]]],
  ["TEETH", [["Total", 28, 32, ""], ["Listening", 1, 4, ""], ["On loan", 0, 2, ""]]],
  ["LUCK, RAW", [["Unfiltered", -40, 60, "", 2], ["Filtered", -4, 6, "", 2], ["With pulp", -90, 90, "", 1]]],
  ["GRAVITY", [["Down", 9.79, 9.82, " m/s²", 3], ["Sideways", 0, 0.04, " m/s²", 3], ["Personal", 1, 3, "×", 2]]],
  ["SOCKS", [["Bought", 212, 212, ""], ["Present", 31, 44, ""], ["Waiting for the others", 7, 13, ""]]],
];
// While a tab of the character sheet is open, much of it is about that tab.
const TAB_TABLES = {
  attributes: [
    ["YOUR STRENGTH IN HORSES", [["Alive", 0, 1, "", 3], ["Merry-go-round", 2, 9, ""], ["Sea", 40, 90, ""]]],
    ["INTELLECT, LOCATION OF", [["Head", 40, 60, "%"], ["Gut", 20, 40, "%"], ["Left in a taxi", 5, 20, "%"]]],
    ["DICE, FEELINGS OF", [["Tired", 60, 99, "%"], ["Proud", 1, 9, "%"], ["Round, inside", 100, 100, "%"]]],
    ["CHARISMA, ON WHOM", [["People", 1, 3, ""], ["Dogs", 11, 40, ""], ["Automatic doors", 0, 2, ""]]],
    ["SKILLS YOU DON'T KNOW ABOUT", [["Whistling, angry", 1, 9, ""], ["Napkin law", 2, 6, ""], ["Standing", 7, 8, ""]]],
  ],
  vitals: [
    ["BLOOD", [["Inside", 4.9, 5.1, " L", 2], ["Outside", 0, 0.1, " L", 2], ["On its way", 1, 3, " L", 2]]],
    ["HEARTBEATS LEFT", [["Yours", 1100000000, 1100009999, ""], ["Borrowed", 3, 40, ""]]],
    ["PAIN, BY FLAVOR", [["Mint", 1, 40, "%"], ["Copper", 30, 70, "%"], ["Monday", 80, 99, "%"]]],
    ["ORGANS, ROLL CALL", [["Present", 77, 79, ""], ["Late", 1, 2, ""], ["Not saying", 1, 1, ""]]],
    ["BREATHS", [["In", 9000, 9999, ""], ["Out", 8999, 9998, ""], ["Still in there", 1, 1, ""]]],
  ],
  actions: [
    ["ABILITIES, OPINION OF YOU", [["Fond", 1, 3, ""], ["Neutral", 2, 5, ""], ["Writing a letter", 1, 1, ""]]],
    ["THINGS YOU CAN ALSO DO", [["Blink", 14, 20, "/min"], ["Fold", 0, 7, "×"], ["Be a hallway", 0, 1, "%", 2]]],
    ["COOLDOWNS", [["Sneeze", 40, 900, " s"], ["Trust", 9000, 9999, " s"], ["Soup", 4, 11, " min"]]],
    ["ICONS", [["Staring", 3, 8, ""], ["Asleep", 1, 2, ""], ["Were you", 0, 1, ""]]],
  ],
  network: [
    ["PEOPLE WHO KNOW YOUR NAME", [["Living", 41, 63, ""], ["Appliances", 9, 17, ""], ["Birds", 2, 5, ""]]],
    ["YOUR SCORE, RATED", [["By you", 9, 10, "/10"], ["By the score", 1, 4, "/10"], ["By a duck", 7, 8, "/10"]]],
    ["SIGNAL", [["Bars", 3, 4, ""], ["Bars, the other kind", 212, 230, ""], ["Whispering", 1, 9, " Hz", 1]]],
    ["CONNECTIONS", [["To the city", 1, 1, ""], ["To the floor", 2, 2, ""], ["To Greg", 0, 6, ""]]],
  ],
  equipment: [
    ["YOUR POCKETS", [["Depth", 11, 14, " cm", 1], ["Depth at night", 40, 90, " m", 1], ["Lint, sentient", 0, 2, ""]]],
    ["YOUR WEAPON'S DIARY", [["Pages", 88, 91, ""], ["About you", 60, 87, ""], ["Kind", 2, 4, ""]]],
    ["ITEMS YOU FORGOT", [["Today", 1, 4, ""], ["Including this", 1, 1, ""], ["Still warm", 1, 2, ""]]],
    ["YOMI", [["Serial numbers read", 400, 990, ""], ["Bills that met before", 2, 9, ""], ["Rhyming", 11, 40, "%"]]],
    ["BOOTS", [["Left", 1, 1, ""], ["Right", 1, 1, ""], ["Correct", 0, 1, ""]]],
  ],
};
const GRAPHS = ["YOUR PULSE", "SOMEONE ELSE'S PULSE", "PRICE OF BREAD, 2082 TO 2491", "HOW TALL YOU FEEL", "VOLUME OF THE COLOR BLUE", "SUSPICION OVER TIME", "TIME OVER SUSPICION", "SIGNAL FROM UNDER THE FLOOR", "YOUR SHADOW'S BATTERY", "NUMBER OF GRAPHS", "TIDE (INDOORS)", "REGRET FORECAST", "WHAT THE FRIDGE IS SAYING"];
const PIES = [["WHERE YOU ARE", ["Here", "Mostly here", "Also here"]], ["CAUSES OF NOISE", ["Pipes", "Not pipes"]], ["YOU, BY WEIGHT", ["Water", "Worry", "Lunch", "Other people's secrets"]], ["THIS PIE", ["Purple", "Green", "Crust"]], ["TIME LEFT", ["Before", "During", "Oh no"]], ["WHO MOVED IT", ["You", "You, later", "The chair"]], ["CONTENTS OF THE DARK", ["Furniture", "Air", "Jeff"]]];
const BARS = [["LEFT VS RIGHT", ["Left", "Right", "Third one"]], ["COLORS YOU CAN HEAR", ["Red", "Teal", "Plaid"]], ["FEAR, BY FLOOR", ["1st", "2nd", "3rd", "Basement"]], ["PEOPLE THINKING OF YOU", ["Now", "Now", "Now", "Not now"]], ["WEEKDAY LENGTH", ["Mon", "Tue", "Wed", "Wed again", "Fri"]], ["WINDOWS, BY HONESTY", ["Kitchen", "Hall", "The new one"]]];
const TEXTS = [
  ["NOTICE", "Every circle on this screen is slightly not a circle."], ["CORRECTION", "The previous notice was about you."], ["DID YOU KNOW", "A d4 rolls 2.5 on average. It has never once rolled 2.5."],
  ["PROPHECY 11,204", "You will scroll down. It will not help."], ["FOOTNOTE 88", "See footnote 87."], ["FOOTNOTE 87", "See footnote 88."], ["LEGEND", "Purple: known. Green: known by plants. Yellow: do not look at the yellow ones."],
  ["ADVICE", "Do not count the windows. One of them counts back."], ["TRANSLATION", "The wall says hello. The other wall is lying."], ["TIMELINE", "14 billion years ago: everything. Today: this."], ["WARNING", "You have 1 unread bone."],
  ["GLOSSARY", "Up: like down, but proud of it."], ["WEATHER INSIDE YOU", "Cloudy, with a chance of soup."], ["REMINDER", "You left something on. It was you."], ["ERRATA", "Page 7 should read “run”."], ["THE ANSWER", "Loading the question…"],
  ["TIP 1 OF 9,000,000", "Breathe."], ["TIP 2 OF 9,000,000", "See tip 1."], ["MAP", "You are here. So is everyone, on a long enough scale."], ["SURVEY SAYS", "9 out of 10 atoms would not choose you again."], ["PATCH NOTES: REALITY", "Fixed a bug where Tuesdays."],
];
const FORMULAS = ["(235 − you) ÷ 235 = a door", "E = mc² + snacks", "π ≈ 3.14159265 and a feeling", "you² − 2(you)(them) + them² = lunch", "∑ regrets, n = 1 → ∞", "√−1 = your friend from the bus", "P(this) = 1", "0.999… = 1 = you = the bus", "∫ hallway dx = longer hallway", "chair × time = floor", "if A then B then why", "7 + 5 = 12 (confirmed)", "13 = unlucky ÷ lucky × 13", "c − your speed = embarrassing", "lim soup → cold"];
const CHIPS = ["Doors", "Spoons", "The smell of 4", "Beige", "Wind (personal)", "Left", "All fish", "Other Tuesdays", "Knees", "Soup", "Back of your head", "Corners", "Social triangles", "Why", "Moist", "Furniture law", "Pigeon grammar", "Behind", "Numbers after 9", "The hum", "Hats", "Tomorrow's lunch", "Gravel", "Echoes (yours)", "Elbows II", "The tall one"];
const CRAWLS = [
  "everything is touching everything · the floor is a slow wall · your phone is warm because it's thinking about you · there are more hallways than houses · a bee has just forgiven you · ",
  "BREAD +2.1 · GRAVITY 0.0 · THURSDAY −4.4 · TRUST −11.9 · TEETH +0.3 · SILENCE +18.0 · NOODLES +6.6 · EYE CONTACT −2.7 · STAIRS UNCHANGED, FOR NOW · ",
  "01101000 01101001 · this means hi · 01101000 01101001 · it keeps saying hi · 01110010 01110101 01101110 · this one doesn't mean hi · ",
  "1 1 2 3 5 8 13 21 34 55 89 144 233 377 610 987 1597 2584 4181 6765 10946 17711 28657 46368 75025 121393 · it's in the sunflowers · it's in you · it owes money · ",
  "north: that way · south: also that way, but later · east: closed for repairs · west: 3 stars · up: full · ",
];
// Pinned to real buttons and pictures on the screen.
const TAGS = ["BUTTON. Wants to be pressed.", "94% rectangle", "Load-bearing pixel", "Do not name it", "Older than it looks", "This one is looking at you", "Source of the hum", "Not the exit", "Pressed 11 times in other lives", "Weighs 3 g", "Made of light and lies", "Was a fish", "Smells purple", "Exit (decorative)", "Someone misses this", "Temporarily itself"];
// After any word on the page.
const NOTES = ["(allegedly)", "±4%", "← this", "[citation needed]", "≈ a horse", "(as foretold)", "†", "see fig. 9", "(warm)", "↑ 0.2 since you looked", "(it knows)", "[3 meanings]", "= fish in Latin", "(in 1 of 6 universes)", "⁂", "(rhymes with it)", "№ 40,213", "(sticky)", "[also a color]", "(do not say aloud)", "→ → →", "(before tax)", "%", "∞", "(your fault)", "[reads backward]", "(audible to dogs)", "(peer reviewed)", "(moist)", "≠"];
const base = (n, b) => n.toString(b).toUpperCase();
const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
// Things that are true about a number (they really are), and two that aren't.
const FACTS = [(n) => `= ${base(n, 2)} in binary`, (n) => `√ = ${Math.sqrt(n).toFixed(3)}`, (n) => `² = ${n * n}`, (n) => (isPrime(n) ? "(prime!)" : "(not prime)"), (n) => `÷ π = ${(n / Math.PI).toFixed(3)}`, (n) => `= ${base(n, 3)} in base 3`, (n) => `³ = ${n ** 3}`, (n) => `(was ${n + int(1, 4)})`, (n) => `= ${n} apples`];
export function noteFor(text) {
  const m = /^\D*(\d{1,5})\D*$/.exec(text.replace(/,/g, ""));
  return m && R() < 0.75 ? pick(FACTS)(Number(m[1])) : pick(NOTES);
}

// ---- The look -------------------------------------------------------------------------------------------------------
const CSS = `
[data-cz]::after { content: attr(data-cz); margin-left: .45em; font: 700 max(8px, .62em)/1.15 ui-monospace, Consolas, monospace; letter-spacing: 0; text-transform: none; color: var(--cz, #ad86ff); white-space: normal; text-shadow: 0 0 6px currentColor; }
.cz-layer { position: fixed; inset: 0; z-index: 2000; overflow: hidden; pointer-events: none; font: 10px/1.25 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #e4efe6; }
.cz-layer canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.cz-win { position: absolute; box-sizing: border-box; padding: 4px 6px 5px; border: 1px solid var(--c); background: rgba(5, 8, 12, .8); box-shadow: 0 0 10px color-mix(in srgb, var(--c) 35%, transparent); animation: czIn .22s steps(4) both; }
.cz-win h6 { margin: 0 0 3px; font-size: 9px; line-height: 1.2; font-weight: 700; letter-spacing: .08em; color: var(--c); border-bottom: 1px dotted color-mix(in srgb, var(--c) 60%, transparent); padding-bottom: 2px; }
.cz-win p { margin: 0; font-size: 11px; } .cz-win.out { animation: czOut .25s steps(3) both; }
.cz-row { display: flex; justify-content: space-between; gap: 8px; } .cz-row b { color: var(--c); font-variant-numeric: tabular-nums; }
.cz-win.big b { display: block; font-size: 30px; line-height: 1; font-weight: 800; color: var(--c); font-variant-numeric: tabular-nums; white-space: nowrap; }
.cz-win.note { border-style: dashed; background: rgba(28, 16, 48, .88); }
.cz-win.formula { border: 0; background: none; box-shadow: none; font: italic 700 17px/1.2 Georgia, serif; color: var(--c); text-shadow: 0 0 8px var(--c), 0 1px 3px #000, 0 0 2px #000; white-space: nowrap; }
.cz-bar { display: grid; grid-template-columns: 62px 1fr; gap: 4px; align-items: center; } .cz-bar i { height: 6px; background: var(--c); transform-origin: left; transition: transform .5s; }
.cz-pie { display: flex; gap: 6px; align-items: center; } .cz-pie i { flex: none; width: 42px; height: 42px; border-radius: 50%; }
.cz-crawl { position: absolute; left: 0; white-space: pre; padding: 2px 0; background: rgba(5, 8, 12, .82); color: var(--c); border: solid color-mix(in srgb, var(--c) 45%, transparent); border-width: 1px 0; font-weight: 700; font-size: 11px; animation: czCrawl var(--t) linear infinite var(--dir); }
.cz-tag { position: absolute; font-size: 9px; font-weight: 700; padding: 1px 4px; color: #06110b; background: var(--c); white-space: nowrap; animation: czIn .2s steps(3) both; }
.cz-tag::before { content: ""; position: absolute; left: 6px; top: 100%; width: 1px; height: 11px; background: var(--c); }
.cz-box { position: absolute; border: 1px dashed var(--c); }
.cz-chip { position: absolute; display: flex; gap: 6px; align-items: center; padding: 5px 9px; border-radius: 9px; border: 1px solid #ad86ff; background: rgba(28, 16, 48, .95); font-size: 12px; font-weight: 700; color: #fff; white-space: nowrap; animation: czChip var(--t) ease-out both; }
.cz-chip small { color: #cdb8ff; font-size: 9px; letter-spacing: .06em; }
.cz-rule { position: absolute; background: rgba(5, 8, 12, .7); color: #7ff5d8; font-size: 8px; overflow: hidden; white-space: pre; }
.cz-slice { position: absolute; left: 0; right: 0; }
.cz-layer.break .cz-win, .cz-layer.break .cz-tag, .cz-layer.break .cz-chip { animation: czBreak .5s steps(5) infinite; }
.cz-layer.break.calm * { animation: none; }
@keyframes czIn { from { opacity: 0; transform: scale(.7); } }
@keyframes czOut { to { opacity: 0; transform: scaleY(.1); } }
@keyframes czCrawl { to { transform: translateX(-50%); } }
@keyframes czChip { 0% { opacity: 0; transform: translateY(26px) scale(.8); } 8%, 80% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-30px); } }
@keyframes czBreak { 25% { transform: translate(-14px, 5px) skewX(18deg); } 50% { transform: translate(18px, -4px) scaleY(.6); } 75% { transform: translate(-7px, -9px) skewX(-24deg); } }
`;
function wearCss() {
  if (document.getElementById("cz-css")) return;
  const s = document.createElement("style"); s.id = "cz-css"; s.textContent = CSS + TAB_CSS; document.head.append(s);
}

const spark = () => { let y = 14; return Array.from({ length: 24 }, (_, i) => { y = Math.max(2, Math.min(26, y + (R() - 0.5) * 15)); return `${i * 5},${y.toFixed(1)}`; }).join(" "); };

// A window's insides: [class, html, width (0: as wide as it needs)]. fact: one that's really true.
function windowHtml(fact, tab) {
  const k = tab && R() < 0.4 ? 0 : R(), mine = k === 0 && TAB_TABLES[tab];
  if (k < 0.3) { const [t, rows] = pick(mine || TABLES); return ["", `<h6>${t}</h6>${rows.map(([l, a, b, u, d]) => `<div class="cz-row"><span>${esc(l)}</span>${live(a, b, u, d)}</div>`).join("")}`, int(140, 186)]; }
  if (k < 0.42) return ["", `<h6>${pick(GRAPHS)}</h6><svg viewBox="0 0 115 28" width="100%" height="34" preserveAspectRatio="none"><polyline data-spark points="${spark()}" fill="none" stroke="var(--c)" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg><div class="cz-row"><span>${int(1, 9)} ${pick(["am", "pm", "ish"])}</span>${live(0, 999, "", 1)}</div>`, int(110, 170)];
  if (k < 0.52) {
    const [t, parts] = pick(PIES), cs = parts.map((_, i) => COLORS[(i * 3 + 1) % COLORS.length]); let at = 0;
    const cuts = parts.map((_, i) => { const from = at; at = i === parts.length - 1 ? 100 : at + (100 - at) * (0.3 + R() * 0.4); return [cs[i], from, at]; });
    return ["", `<h6>${t}</h6><div class="cz-pie"><i style="background:conic-gradient(${cuts.map(([c, a, b]) => `${c} ${a}% ${b}%`).join(",")})"></i><span>${parts.map((p, i) => `<span style="color:${cs[i]}">■</span> ${esc(p)} ${Math.round(cuts[i][2] - cuts[i][1])}%`).join("<br>")}</span></div>`, int(136, 176)];
  }
  if (k < 0.62) { const [t, parts] = pick(BARS); return ["", `<h6>${t}</h6>${parts.map((p) => `<div class="cz-bar"><span>${esc(p)}</span><i data-bar style="transform:scaleX(${R().toFixed(2)})"></i></div>`).join("")}`, int(130, 170)]; }
  if (k < 0.78) { const [t, x] = pick(TEXTS); return ["note", `<h6>${t}</h6><p>${esc(x)}</p>`, int(120, 180)]; }
  if (k < 0.88) return ["formula", esc(pick(FORMULAS)), 0];
  const [t, v, key] = fact(); return ["big", `<h6>${esc(t)}</h6><b data-true="${key}">${esc(v)}</b>`, 0];
}

export function cosmos({ who = "", calm = false, seconds = COSMOS_SECONDS, audio = null, laugh = () => {}, drop = () => false, peek = () => 0 } = {}) {
  wearCss();
  return new Promise((resolve) => {
    const layer = document.createElement("div"); layer.className = `cz-layer${calm ? " calm" : ""}`; layer.setAttribute("aria-hidden", "true");
    const sky = document.createElement("canvas"), front = document.createElement("div"); layer.append(sky, front); document.body.append(layer);
    let W = 0, H = 0, taps = 0, over = false, clock = 0, last = performance.now(), tickN = 0;
    const wins = [], total = () => (typeof seconds === "function" ? seconds() : seconds);
    const onTap = () => { taps += 1; }; addEventListener("pointerdown", onTap, true);

    // True ones: the clock, the taps, the dots of this very screen. trueNow keeps the moving ones right.
    const trueNow = { secs: () => Math.floor(clock), taps: () => taps, time: () => new Date().toLocaleTimeString("en-US"), wins: () => wins.length };
    const fact = () => pick([
      () => ["SECONDS OF THIS", trueNow.secs(), "secs"], () => ["TIMES YOU TOUCHED THE GLASS", taps, "taps"], () => ["IT IS", trueNow.time(), "time"], () => ["WINDOWS OPEN", wins.length, "wins"],
      () => ["DOTS YOU ARE LOOKING AT", Math.round(W * H * (devicePixelRatio || 1) ** 2).toLocaleString("en-US"), ""],
      () => (who ? [`LETTERS IN “${who.toUpperCase()}”`, who.replace(/\s/g, "").length, ""] : ["PEOPLE YOU ARE", 1, ""]),
    ])();

    // Sound: a soft tick as things appear, thick at first, then now and then.
    let ticked = -1;
    const tick = () => {
      if (!audio || clock - ticked < 0.2) return;
      ticked = clock;
      try {
        const { ctx, out } = audio, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
        o.frequency.value = pick([880, 1047, 1319, 1568, 1760, 2093]);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
      } catch { /* no sound */ }
    };

    // ---- the sky: stars joined up, waves, falling digits
    const g = sky.getContext("2d"); let stars = [], rain = [];
    const size = () => {
      W = innerWidth; H = innerHeight; const d = Math.min(1.5, devicePixelRatio || 1); sky.width = W * d; sky.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      stars = Array.from({ length: Math.min(70, Math.round(W * H / 6000)) }, () => ({ x: R() * W, y: R() * H, vx: (R() - 0.5) * 9, vy: (R() - 0.5) * 9, c: pick(COLORS) }));
      rain = Array.from({ length: Math.round(W / 34) }, (_, i) => ({ x: i * 34 + 6, y: R() * H, v: 30 + R() * 80 }));
    };
    size(); addEventListener("resize", size);
    const full = () => Math.round(Math.min(120, W * H / 7000));
    const ramp = () => Math.min(1, popupsAt(clock, full()) / full()); // how full the screen is, 0 to 1
    function drawSky(dt) {
      const k = ramp(), n = Math.round(stars.length * k);
      g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.fillStyle = `rgba(4,6,12,${(0.3 * k).toFixed(2)})`; g.fillRect(0, 0, W, H); g.lineWidth = 0.7;
      for (let i = 0; i < n; i++) {
        const s = stars[i]; s.x = (s.x + s.vx * dt + W) % W; s.y = (s.y + s.vy * dt + H) % H;
        for (let j = i + 1; j < n; j++) { const o = stars[j], dx = s.x - o.x, dy = s.y - o.y, q = dx * dx + dy * dy; if (q < 6400) { g.globalAlpha = 0.6 * (1 - q / 6400); g.strokeStyle = s.c; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(o.x, o.y); g.stroke(); } }
        g.globalAlpha = 0.9; g.fillStyle = s.c; g.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
        if (i % 5 === 0) { g.font = "8px monospace"; g.fillText(`${s.x.toFixed(1)}, ${s.y.toFixed(1)}`, s.x + 5, s.y + 3); }
      }
      g.globalAlpha = 0.55 * k;
      for (let w = 0; w < 4; w++) {
        g.strokeStyle = COLORS[w * 2]; g.beginPath();
        for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, H * (0.17 + w * 0.22) + Math.sin(x / (19 + w * 13) + clock * (1.6 - w * 0.7)) * (14 + w * 7) + Math.sin(x / 7 + clock * 3) * 3);
        g.stroke();
      }
      g.globalAlpha = 0.4 * k; g.fillStyle = "#4ade80"; g.font = "10px monospace";
      for (const r of rain) { r.y += r.v * dt; if (r.y > H + 90) r.y = -10; for (let i = 0; i < 7; i++) g.fillText(String((Math.floor(r.y / 12) * 7 + i * 3 + Math.floor(r.x)) % 10 | 0), r.x, r.y - i * 12); }
    }

    // ---- windows
    function addWindow() {
      // Not the same one twice at once (a formula may).
      let made; for (let i = 0; i < 12; i++) { made = windowHtml(fact, openTab()); if (!wins.some((o) => o.title === titleOf(made[1]))) break; }
      const [cls, html, w] = made, el = document.createElement("div");
      el.className = `cz-win ${cls}`; el.innerHTML = html; el.style.cssText = `--c:${pick(COLORS)};${w ? `width:${w}px` : ""}`;
      front.append(el); const bw = el.offsetWidth, bh = el.offsetHeight;
      // The emptiest of a few spots, so they cover everything instead of piling up.
      let best = null;
      for (let i = 0; i < 9; i++) {
        const x = -18 + R() * (W - bw + 36), y = -6 + R() * (H - bh + 12); let near = 0;
        for (const o of wins) near += Math.max(0, Math.min(x + bw, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + bh, o.y + o.h) - Math.max(y, o.y));
        if (!best || near < best.near) best = { x, y, near };
      }
      el.style.left = `${best.x}px`; el.style.top = `${best.y}px`;
      wins.push({ el, title: titleOf(html), x: best.x, y: best.y, w: bw, h: bh, until: clock + 5 + R() * 11 }); tick();
    }
    const titleOf = (h) => /<h6>(.*?)<\/h6>/.exec(h)?.[1] || h;
    const openTab = () => { const c = document.querySelector(".cabinet.open"); return c?.dataset.tab || c?.querySelector("[role=tab][aria-selected=true]")?.dataset.tab || ""; };
    function dropWindow(i) { const [o] = wins.splice(i, 1); o.el.classList.add("out"); setTimeout(() => o.el.remove(), 260); }

    // ---- crawling lines, rulers, INSIGHT UNLOCKED chips
    function addCrawl(i) {
      const el = document.createElement("div"); el.className = "cz-crawl"; el.textContent = CRAWLS[i].repeat(8);
      el.style.cssText = `--c:${COLORS[(i * 2 + 1) % COLORS.length]};--t:${90 + i * 23}s;--dir:${i % 2 ? "reverse" : "normal"};top:${[3, 95, 34, 66, 50][i]}%`; front.append(el);
    }
    function addRulers() {
      for (const css of ["left:0;right:0;top:0;height:11px", "left:0;top:0;bottom:0;width:13px;writing-mode:vertical-rl"]) { const el = document.createElement("div"); el.className = "cz-rule"; el.style.cssText = css; el.textContent = Array.from({ length: 90 }, (_, i) => `|${i * 10}''''`).join(""); front.append(el); }
    }
    function addChip() {
      const el = document.createElement("div"); el.className = "cz-chip"; el.style.cssText = `--t:${(2.6 + R() * 1.6).toFixed(1)}s;left:${int(2, Math.max(4, W - 250))}px;top:${int(8, 86)}%`;
      el.innerHTML = `<small>INSIGHT UNLOCKED!</small>${esc(pick(CHIPS))}`; front.append(el); setTimeout(() => el.remove(), 4300); tick();
    }

    // ---- the page itself: words and numbers grow remarks, buttons get labels. Looked at again and again, so a tab that
    // was just opened fills up too.
    const tags = [];
    const onScreen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
    const clean = (e) => { delete e.dataset.cz; e.style.removeProperty("--cz"); if (!e.getAttribute("style")) e.removeAttribute("style"); };
    function remark() {
      const words = [...document.querySelectorAll("b,strong,span,small,h1,h2,h3,h4,p,button,summary,td,th,label,em,a,li,div")].filter((e) => !e.dataset.cz && !e.firstElementChild && !e.closest(".cz-layer,.cz-sec,[data-no-cz]") && e.textContent.length < 160 && e.textContent.trim());
      const seen = words.filter((e) => onScreen(e.getBoundingClientRect())).sort(() => R() - 0.5).slice(0, Math.round(1 + 34 * ramp()));
      for (const e of seen) { e.dataset.cz = noteFor(e.textContent.trim()); e.style.setProperty("--cz", pick(COLORS)); }
      for (const e of document.querySelectorAll("[data-cz]")) if (R() < 0.06) e.dataset.cz = noteFor(e.textContent.trim()); // some change their mind
    }
    function label() {
      for (const t of tags.splice(0)) t.remove();
      const things = [...document.querySelectorAll("button,summary,img,svg,input,select,h2,h3")].filter((e) => !e.closest(".cz-layer,.cz-sec,[data-no-cz]") && !e.parentElement?.closest("button,svg")).map((e) => e.getBoundingClientRect())
        .filter((r) => onScreen(r) && r.width > 14 && r.width < W * 0.98 && r.height < H * 0.6).sort(() => R() - 0.5).slice(0, Math.round(9 * ramp()));
      for (const r of things) {
        const c = pick(COLORS), box = document.createElement("div"), tag = document.createElement("div");
        box.className = "cz-box"; box.style.cssText = `--c:${c};left:${r.left - 2}px;top:${r.top - 2}px;width:${r.width}px;height:${r.height}px`;
        tag.className = "cz-tag"; tag.textContent = pick(TAGS); tag.style.cssText = `--c:${c};left:${Math.max(0, Math.min(W - 170, r.left))}px;top:${Math.max(0, r.top - 24)}px`;
        front.append(box, tag); tags.push(box, tag);
      }
    }

    // ---- inside the sheet: each tab's own pieces. The sheet redraws itself now and then; they go back in as they were.
    const grown = {}; // tab: [{ el, into }]
    function grow() {
      const tab = openTab(), body = tab && document.getElementById("sheetBody"), home = body?.firstElementChild;
      if (!home) return;
      const g2 = grown[tab] ||= { all: tabPieces(tab), els: [] };
      const add = (p) => { const el = document.createElement("div"); el.className = `cz-sec${p.bare ? " cz-bare" : ""}`; el.style.setProperty("--c", pick(COLORS)); el.innerHTML = p.html; g2.els.push({ el, into: p.into }); };
      while (g2.els.length < Math.min(g2.all.length, piecesAt(clock, g2.all.length))) add(g2.all[g2.els.length]);
      if (clock > ENDLESS_AT && g2.els.length < g2.all.length + 80) { const last = home.lastElementChild?.getBoundingClientRect(); if (last && last.bottom < H + 500) for (let i = 0; i < 3; i++) add(extraPiece()); }
      const own = [...home.children].filter((e) => !e.classList.contains("cz-sec"));
      g2.els.forEach(({ el, into }, i) => {
        if (home.contains(el)) return;
        const list = into && home.querySelector(into);
        if (list) return list.append(el);
        // Spread between the tab's own parts, the later ones further down; the endless ones at the bottom.
        let after = i >= g2.all.length ? home.lastElementChild : own[Math.min(own.length - 1, Math.floor(i * own.length / g2.all.length))];
        while (after?.nextElementSibling?.classList.contains("cz-sec")) after = after.nextElementSibling;
        after ? after.after(el) : home.append(el);
      });
    }
    const wither = () => { for (const k in grown) { for (const { el } of grown[k].els) el.remove(); delete grown[k]; } };
    document.addEventListener("toggle", wireDigs, true);

    // ---- time. It stands still while nobody is looking: 3 FULL minutes.
    let tabWas = openTab(), nextRemark = 0, nextTag = 0, nextChip = 0, crawls = 0, raf = 0, skyAt = 0;
    const iv = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
      if (over || document.hidden) return;
      clock += dt + peek(clock); tickN += 1;
      if (drop()) return end("dropped");
      if (clock >= total()) return finish();
      const want = popupsAt(clock, full()); // they stay: it only ever fills up. Once it's full, old ones make room for new ones
      for (let i = 0; i < 3 && wins.length < want; i++) addWindow();
      // Another tab: a third of it makes room for what there is to know about that one.
      const tab = openTab(); if (tab !== tabWas) { tabWas = tab; for (let i = wins.length - 1; i >= 0; i--) if (R() < 0.35) dropWindow(i); nextRemark = nextTag = 0; }
      const old = wins.length < full() ? -1 : wins.findIndex((o) => o.until < clock); if (old >= 0) dropWindow(old);
      if (crawls < CRAWLS.length && clock > RUSH_AT + 6 + crawls * 9) { if (!crawls) addRulers(); addCrawl(crawls++); }
      if (clock > 10) grow();
      if (clock > 10 && clock > nextRemark) { nextRemark = clock + 6 - 5.3 * ramp(); remark(); }
      if (clock > RUSH_AT && clock > nextTag) { nextTag = clock + 2.4; label(); }
      if (clock > RUSH_AT + 10 && clock > nextChip) { nextChip = clock + 0.7 + R() * 1.6 + 5 * (1 - ramp()); addChip(); }
      const nums = document.querySelectorAll(".cz-layer [data-live], .cz-sec [data-live]");
      for (let i = 0; i < 32 && nums.length; i++) { const e = pick(nums), [a, b, d, u] = e.dataset.live.split("|"); e.textContent = num(Number(a), Number(b), Number(d)) + u; }
      for (const e of front.querySelectorAll("[data-true]")) { const f = trueNow[e.dataset.true]; if (f) e.textContent = f(); }
      if (tickN % 6 === 0) { for (const e of front.querySelectorAll("[data-spark]")) e.setAttribute("points", spark()); for (const e of document.querySelectorAll("[data-bar]")) if (R() < 0.5) e.style.transform = `scaleX(${R().toFixed(2)})`; }
    }, 100);
    const paint = (t) => { if (over === "gone") return; raf = requestAnimationFrame(paint); if (t - skyAt < 48) return; const dt = Math.min(0.2, (t - skyAt) / 1000); skyAt = t; drawSky(dt); };
    raf = requestAnimationFrame(paint);

    // ---- the ending: it tears, the gremlin laughs, it's gone
    function finish() {
      over = true; layer.classList.add("break"); laugh();
      const t0 = performance.now(), slices = [], many = front.children.length;
      const jt = setInterval(() => {
        const k = (performance.now() - t0) / GLITCH_MS;
        if (k >= 1) { clearInterval(jt); return end("over"); }
        for (const s of slices.splice(0)) s.remove();
        if (!calm) for (let i = 0; i < 6; i++) {
          const s = document.createElement("div"), f = pick(["hue-rotate(90deg) saturate(3)", "invert(1)", "hue-rotate(-90deg) contrast(2)", "blur(3px) saturate(4)"]); s.className = "cz-slice";
          s.style.cssText = `top:${R() * 100}%;height:${int(5, 60)}px;background:${pick(["rgba(255,60,200,.22)", "rgba(60,220,255,.22)", "rgba(0,0,0,.6)", "transparent"])};-webkit-backdrop-filter:${f};backdrop-filter:${f};transform:translateX(${int(-30, 30)}px)`; layer.append(s); slices.push(s);
        }
        // It falls apart: more is gone each time.
        while (front.children.length > many * (1 - k)) pick(front.children).remove();
        for (const e of document.querySelectorAll("[data-cz]")) if (R() < 0.12 + k * 0.4) clean(e);
        for (const e of document.querySelectorAll(".cz-sec")) { if (R() < 0.05 + k * 0.4) e.remove(); else if (!calm) e.style.transform = `translateX(${int(-14, 14)}px) skewX(${int(-10, 10)}deg)`; }
        sky.style.opacity = String(1 - k); if (!calm) sky.style.transform = `translateX(${int(-20, 20)}px) skewX(${int(-8, 8)}deg)`;
      }, 90);
    }
    function end(how) {
      over = "gone"; clearInterval(iv); cancelAnimationFrame(raf); removeEventListener("pointerdown", onTap, true); removeEventListener("resize", size);
      document.removeEventListener("toggle", wireDigs, true); wither();
      layer.remove(); document.querySelectorAll("[data-cz]").forEach(clean); resolve(how);
    }
  });
}
