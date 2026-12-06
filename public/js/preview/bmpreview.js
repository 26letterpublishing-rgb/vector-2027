// Black Market preview (2026-12-06): dealers, weapons, gear and Stims, from
// the Claude Sheet's Black Market tabs. Standalone: nothing in Vector uses it.
// Rules (DECISIONS.md, "Black Market dealers"): 10 dealers online a session,
// each item for sale has its own dealer, honesty sets price and odds, reading
// a dealer (difficulty 2D6 + 1D10, shown first) moves their cheat chance,
// clean deals build trust, a scam can be marked Burned, and a fake works until
// first use, then "This item is counterfeit!".
import { glyph } from "../engine/blackmarket.js";
import { ITEM_ART } from "../ui/bmart.js";
import { skullSVG } from "../ui/blackmarket.js";
import { sound } from "../ui/sound.js";
import { PhysicalDiceRoller } from "../dice-roller.js";
import { dicePoolForRating, checkTotal } from "../engine/dice.js";
import { resultKind } from "../ui/resulttext.js";
import { createPlayerPopups, openModal } from "../ui/playerui.js";
import { makeDuelFighter, skillLevel } from "../engine/rules.js";

// ---------------------------------------------------------------- data ---
// [name, honesty, price rate, what they say when the drop info comes]
const DEALERS = [
  ["M0TH", "Solid", 1.25, "drop is set. come alone."],
  ["Saint Static", "Solid", 1.25, "Your parcel waits. Go with grace, child."],
  ["quietcartographer", "Solid", 1.25, "map attached. x marks it."],
  ["Old_Ferryman", "Solid", 1.25, "The river carries it to you. Be on the bank."],
  ["nullsaint", "Solid", 1.25, "its there when you are"],
  ["Paper Lantern", "Solid", 1.25, "Apologies for any delay. It is ready."],
  ["~velvet~", "Solid", 1.25, "it's waiting for you... softly..."],
  ["Brother Ohm", "Solid", 1.25, "Current's good, friend. Go get it."],
  ["0bsidian", "Solid", 1.25, "Ready."],
  ["Mx.Ledger", "Solid", 1.25, "Receipt: 1 item, paid in full, 0 refunds."],
  ["slow_rain", "Solid", 1.25, "rain on the rooftop / a package in the shadows / go before it stops"],
  ["Tidewater", "Solid", 1.25, "Tide's out. On time, as always."],
  ["Archivist_9", "Solid", 1.25, "Catalog no. 0451-B, released to you."],
  ["gentlewire", "Solid", 1.25, "You did great. Go pick it up!"],
  ["Hollow Oak", "Solid", 1.25, "Take your time. It ain't going anywhere."],
  ["xXQuietStormXx", "Solid", 1.25, "Drop confirmed. GG."],
  ["Ladybug_Null", "Sketchy", 1, "omg ok it's out there!! 🐞✨ gotta run"],
  ["Kettle", "Sketchy", 1, "Here you go, friend! Anything for a friend!"],
  ["xXNeonViperXx", "Sketchy", 1, "this drop is INSANE. go go go"],
  ["b4rgainbin", "Sketchy", 1, "its ther. no haggel on pickup lol"],
  ["Mister Jangles", "Sketchy", 1, "Mister Jangles has done it again."],
  ["sk1pjack", "Sketchy", 1, "drop set gtg gtg"],
  ["xX_GhostHand_Xx", "Sketchy", 1, "it's... out there... somewhere..."],
  ["PorchLight", "Sketchy", 1, "Left it out for you, hon. Did you hear about Sal?"],
  ["ratking_ii", "Sketchy", 1, "the rats know the spot. so do you now."],
  ["Dollface", "Sketchy", 1, "All set, hon! Don't be a stranger!"],
  ["Static Sally", "Sketchy", 1, "Package is on site, copy? Over."],
  ["lucky_ledger", "Sketchy", 1, "Checked the date. Not the 13th. Go."],
  ["zer0sum", "Sketchy", 1, "Value delivered. Equation balanced."],
  ["Velcro", "Sketchy", 1, "it's there!! did you get it?? did you?? hello??"],
  ["Mama Glitch", "Sketchy", 1, "Go get it, and don't you dare lose it this time."],
  ["hexbunny", "Sketchy", 1, "(\\_/) drop is ready! (='.'=)"],
  ["Sidewalk Sam", "Sketchy", 1, "Ayy, it's out there, you didn't get it from me."],
  ["Pocket Moon", "Sketchy", 1, "the moon is round tonight. oh, and your thing is ready."],
  ["xXDarkSaviorXx", "Sketchy", 1, "In a world... where one package... waits."],
  ["CHERRYBOMB", "Sketchy", 1, "IT'S READY!!! GO GO GO!!!"],
  ["GR1N", "Crooked", 0.7, "LAST ONE LEFT. GRAB IT NOW."],
  ["Uncle Vellum", "Crooked", 0.8, "There you go, kiddo. Where'd you say you live again?"],
  ["xXSn1perGodXx", "Crooked", 0.7, "ez. best stock in the city. trust."],
  ["TRUSTME_100", "Crooked", 0.7, "100% legit. Totally trustworthy. Trust me."],
  ["Honest_Abacus", "Crooked", 0.8, "Delivered: 1.04 items at 99.7% quality."],
  ["Bargain Prophet", "Crooked", 0.7, "Once in a lifetime, friend. Once. In. A. Lifetime."],
  ["fastfingers", "Crooked", 0.7, "paid? good. go. now."],
  ["~smiley~", "Crooked", 0.8, "it's all set :) have fun :)"],
  ["legit_plug", "Crooked", 0.7, "legit drop, legit spot, legit deal."],
  ["Cousin Ritchie", "Crooked", 0.8, "Your aunt says hi! Package is out."],
  ["xX_DeathDealer_Xx", "Crooked", 0.7, "anyone else sells you this, they're dead."],
  ["freeshipping", "Crooked", 0.7, "Free bonus gift included!! (bonus gift coming soon)"],
  ["DealOfDaCentury", "Crooked", 0.7, "BUT WAIT, THERE'S MORE. The package is ready!"],
  ["Nice_Guy_Nate", "Crooked", 0.8, "No rush at all, buddy! Really. Take care of yourself!"],
  ["golden_handshake", "Crooked", 0.8, "Let's circle back at the drop. Synergy."],
  ["b0nafide", "Crooked", 0.7, "✔ VERIFIED DEALER ✔ drop is ready ✔"],
].map(([name, honesty, rate, says]) => ({ name, honesty, rate, says }));

// What can go wrong: chances (%) by honesty.
const ODDS = {
  Solid: { clean: 95, late: 5, fake: 0, ghost: 0, snitch: 0 },
  Sketchy: { clean: 70, late: 15, fake: 10, ghost: 5, snitch: 0 },
  Crooked: { clean: 45, late: 15, fake: 20, ghost: 15, snitch: 5 },
};
const BAD = ["late", "fake", "ghost", "snitch"];

const WEAPONS = [
  ["Leash Smart Pistol", 60, "Pistol · 2d8 × PER · 6 hexes. Aim once to lock on: while you keep sight, your shots can't be Dodged."],
  ["Bloodhound Rifle", 90, "Rifle · 2d10 × PER · 12 hexes. A hit marks the target; your shots at them curve around cover."],
  ["Ray-9 Laser Pistol", 45, "Pistol · 2d8 × PER · 8 hexes. No ammo: 20 shots per fight. A critical hit sets them On Fire."],
  ["Heliostat Laser Rifle", 120, "Rifle · 3d8 × PER · 18 hexes. Piercing. Sweep up to 3 targets in one beam."],
  ["Hydra Pattern Rifle", 160, "Rifle with three modes: pulse, flamethrower and grenade launcher."],
  ["Thunderclap Sonic Shotgun", 90, "Shotgun · 3d8 × PER up close. Staggers and pushes everyone hit; blows doors open."],
  ["Creeper Needler", 110, "Pistol · 1d6 × PER, then the nanites add a die every 5 s, up to 6d6. Silent."],
  ["Wallwalker", 300, "Sniper Rifle · 4d12 × PER · 25 hexes. See and shoot through walls while Aiming."],
  ["Erasure Beam", 350, "Heavy · 6d10 × PER. 15 s charge. Anyone it takes out leaves nothing behind."],
  ["Sunrise Launcher", 500, "Rocket Launcher · 10d12 × PER. A mini-nuke: blast 5 hexes, burns for 30 s."],
  ["Widowmaker Mine", 40, "Mine · 8d10 × INT. Only you can see it. Anyone who steps near it sets it off."],
  ["Hum Blade", 150, "Melee · 3d12 × STR. Cuts through doors and thin walls. Each hit in a row adds 1d12."],
  ["Hornet Swarm", 220, "Heavy · 2d6 × PER per rocket. 3 volleys of 4 mini-rockets in a cone."],
].map(([name, price, text]) => ({ name, price, text, kind: "weapon" }));

const GEAR = [
  ["Profile Scrambler", 5, "Randomizes your Network Profile. Your real name shows in parentheses next to the fake one. Lasts one session."],
  ["Vector Score Inhibitor", 10, "Moves your Vector Score up or down by 10%, your choice. Single use."],
  ["Citywide EMP", 50, "Cuts all electricity in a 5-mile radius, yours included. You can set a timer. Single use."],
  ["QR Code Glasses", 3, "An infrared QR code on your glasses stops drones and cameras from identifying you."],
  ["Algorithm Detector", 6, "Shows how many Network Algorithms are active in the area. Average is 25%."],
  ["Kill Agent Alarm", 5, "Warns you if a Network Task nearby has killing someone as part of its reward."],
  ["Burner Phone", 4, "A second phone with a blank Network Profile. Tasks done on it don't touch your Vector Score."],
  ["Dealer Directory", 5, "Shows one dealer's true honesty. Single use."],
  ["Ghost Key", 4, "Opens any electronic lock once, without a trace."],
  ["Camera Loop", 4, "Loops every security camera in one building for 1 hour."],
  ["Face Paste", 4, "A thin printed mask: facial recognition reads you as a stranger for one day."],
  ["Voice Thief Chip", 5, "Sound exactly like anyone you've heard speak, for 10 minutes."],
  ["Tracking Dust", 4, "Brush it on a person or vehicle. You see where they are for 24 hours."],
  ["Signal Sniffer", 7, "Read every text sent within one block of you for one hour."],
  ["Faraday Pouch", 2, "Anything inside can't be tracked, scanned or hacked."],
  ["Dead Man's Switch", 2, "If you go down, a message, item or file you chose goes to whoever you picked."],
  ["Rumor Mill", 6, "Plant a rumor: their Vector Score drops 1D10% and their Credit Score drops 50."],
  ["Thumbprint Alteration", 6, "Change your thumbprint, or copy one from something another person touched. 1 day."],
  ["Coupon Exploit", 6, "Your next Cart Mart order costs 85% less Karma. Once per session."],
  ["Drone Jammer", 8, "Every enemy drone within 10 hexes loses its signal for 30 s."],
  ["Back-Alley Stim", 12, "Gets a downed ally back up at once, in a fight, with full Core and Stability."],
].map(([name, price, text]) => ({ name, price, text, kind: "gear" }));

const STIMS = [
  ["Second Wind", 8, "Refills all your Exertion. For the rest of the fight, each Exertion you spend also adds +2."],
  ["Patchwork", 6, "Heals all Stability and Core. +6 threshold for the rest of the fight."],
  ["Lazarus", 15, "Take it before a fight. The first time you go down, you get back up with full Stability and Core."],
  ["Overclock", 7, "+5 to every roll for 30 s. Crash: −4 to every roll for 40 s."],
  ["Redline", 7, "Damage ×1.5 for 30 s. Crash: damage ×0.5 for 60 s."],
  ["DNRoid", 12, "Lose 1 random HTH die (never your last), gain 1 random STR die. Permanent."],
  ["Lazarus Fusion", 12, "Every fight, the first time you go down, revive with full Stability and Core. Threshold −1 forever."],
].map(([name, price, text]) => ({ name, price, text, kind: "stim" }));

// Everything the Black Market can list. 8 show at a time (Jason, 2026-12-06).
const ALL = [...WEAPONS, ...GEAR, ...STIMS];
const SHOWN = 8;
const findItem = (name) => ALL.find((x) => x.name === name);

const PLACES = ["behind the noodle stand on 9th", "locker 41, Greyline station", "under the third bench in Halfmoon Park", "the dumpster behind Pixelgrain Bakery", "rooftop vent, Saucer Street Auto", "the broken vending machine on Copper Ave", "a taped box under the overpass", "the drain grate by the laundromat"];
const TIMES = ["tonight, 11:40 PM", "in 20 minutes", "before sunrise", "at the next shift change", "midnight sharp", "in one hour"];

// 16-wide pixel art ("#" green, "R" red) for the three shelves.
const ART = {
  weapon: ["................", "................", "..############..", "..#############.", "..############..", "..#####.........", "..####..........", "..####..........", "..###...........", "................"],
  gear: ["...##########...", "..#..........#..", "..#.##.##.##.#..", "..#..........#..", "..#.###..###.#..", "..#..........#..", "..#.##.##.##.#..", "..#..........#..", "...##########...", ".....#....#....."],
  stim: ["..........##....", ".........####...", "........##.##...", ".......##.##....", "......##.##.....", ".....#RR##......", "....#RR##.......", "...#RR##........", "..####..........", ".##.............", "#..............."],
};
const artCache = {};
function pixelArt(rows, px = 5) {
  const key = rows.join("") + px;
  if (artCache[key]) return artCache[key];
  const cv = document.createElement("canvas");
  cv.width = 16 * px; cv.height = rows.length * px;
  const g = cv.getContext("2d");
  rows.forEach((row, y) => [...row.padEnd(16, ".").slice(0, 16)].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = ch === "R" ? "#ff3434" : ch === "d" ? "#22963e" : "#3ce15f"; g.fillRect(x * px, y * px, px - 1, px - 1); } }));
  return (artCache[key] = cv.toDataURL());
}

// ---------------------------------------------------------------- state ---
const d = (n) => 1 + Math.floor(Math.random() * n);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const START_YOMI = 600;
let st;

function newSession(keepTrust = true) {
  const old = st;
  const shuffled = [...DEALERS].sort(() => Math.random() - 0.5).slice(0, 10);
  st.online = shuffled.map((x) => x.name);
  st.seller = {};
  for (const n of st.showing) st.seller[n] = pick(st.online);
  st.reads = {}; // once per dealer per session; difficulties rolled fresh
  st.difficulty = {};
  for (const n of st.online) { const a = d(6), b = d(6), c = d(10); st.difficulty[n] = { total: a + b + c, dice: [a, b, c] }; }
  if (!keepTrust && old) st.mods = {};
}
function resetAll() {
  const showing = [...ALL].sort(() => Math.random() - 0.5).slice(0, SHOWN).map((x) => x.name);
  st = { yomi: START_YOMI, showing, checks: {}, fresh: new Set(), mods: {}, revealed: {}, trust: {}, burned: new Set(), orders: [], stash: [], log: "", confirm: null, vector: 35 };
  newSession(false);
}
const dealer = (name) => DEALERS.find((x) => x.name === name);
const priceOf = (it) => Math.max(1, Math.round(it.price * dealer(st.seller[it.name]).rate));
// Cheat chance (%): the honesty's odds, less trust (5 per clean deal, down to
// half), plus or minus what reading them did. Never below 0.
function cheatChance(name) {
  const base = 100 - ODDS[dealer(name).honesty].clean;
  const trust = Math.min(base / 2, 5 * (st.trust[name] || 0));
  return Math.max(0, Math.min(100, base - trust + (st.mods[name] || 0)));
}

// Rotation (Jason, 2026-12-06): every 30 s of play clock, each listing has a
// chance to change into something random, starting at 1%. When it doesn't
// change, there's a 50% chance its chance goes up 1% (Jason, 2026-12-06:
// slower). Back to 1% after a change. Nothing changes while the Black
// Market is open. st.checks[name] = that listing's current chance (%).
function rotate(minutes) {
  let changed = 0;
  for (let c = 0; c < minutes * 2; c++) {
    for (let i = 0; i < st.showing.length; i++) {
      const name = st.showing[i];
      const n = changeChance(name);
      if (Math.random() * 100 >= n) { if (Math.random() < 0.5) st.checks[name] = Math.min(100, n + 1); continue; }
      const next = pick(ALL.filter((x) => !st.showing.includes(x.name)));
      delete st.checks[name];
      st.fresh.delete(name);
      st.showing[i] = next.name;
      st.seller[next.name] = pick(st.online);
      st.fresh.add(next.name);
      changed++;
    }
  }
  return changed;
}
function changeChance(name) { return st.checks[name] || 1; }

// ---------------------------------------------------------------- render ---
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
// Glitch text (Jason, 2026-12-06: the all-lookalike letters were too hard to
// read; "more random instead of simply replacing characters"). Each letter
// has about a 1-in-5 chance to become a lookalike, and a few go dim. The
// pick is seeded by the text, where it sits on the screen and a salt that's new
// each time the Black Market opens: every copy of a word (each "ORDER") glitches
// differently, but the screen doesn't jitter on redraws (Jason, 2026-12-06).
let glitchSalt = Math.floor(Math.random() * 1e9), glitchN = 0;
function glitch(s) {
  let seed = [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, (glitchSalt + 7919 * glitchN++) >>> 0);
  for (let i = 0; i < 3; i++) seed = (seed * 1103515245 + 12345) >>> 0; // mix the seed before using it
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  return [...String(s).toUpperCase()].map((ch) => {
    if (!/[A-Z]/.test(ch)) return esc(ch);
    const r = rnd();
    if (r < 0.2) return esc(glyph(ch));
    if (r < 0.26) return `<span class="bm-d">${esc(ch)}</span>`;
    return ch;
  }).join("");
}
const g = (s) => glitch(s);
const out = document.getElementById("out");
const showHonesty = () => document.getElementById("showHonesty").checked;

function dealerTag(name) {
  const dl = dealer(name);
  const burned = st.burned.has(name) ? ` <span class="bp-burned">${g("⚠ burned")}</span>` : "";
  // Jason (2026-12-06): the honesty label shows only after a successful Insight on that dealer,
  // flashing white when it first appears (the Explore switch still shows them all for testing).
  const at = st.revealed[name];
  const since = at ? Date.now() - at : Infinity;
  const flash = since < 1600 ? ` bp-flash" style="animation-delay:-${since}ms` : "";
  // A failed Insight shows "???" instead (Jason, 2026-12-06), with the same flash.
  const known = (at && st.reads[name]?.ok) || showHonesty();
  const hon = known ? ` <span class="bp-honesty${flash}">${esc(dl.honesty)} · cheat ${Math.round(cheatChance(name))}%</span>`
    : at ? ` <span class="bp-honesty${flash}">???</span>` : "";
  return `<span class="bp-dealer">@${esc(name)}</span>${burned}${hon}`;
}


function itemHTML(it) {
  const name = st.seller[it.name];
  const price = priceOf(it);
  const asking = st.confirm === it.name;
  const can = st.yomi >= price;
  const buy = asking
    ? `${g(`pay ¥${price}? `)}<button type="button" class="bm-btn" data-pay="${esc(it.name)}">[ ${g("yes")} ]</button> <button type="button" class="bm-btn" data-no>[ ${g("no")} ]</button>`
    : `<button type="button" class="bm-btn" data-order="${esc(it.name)}" ${can ? "" : "disabled"}>+[ ${g("order")} ]+</button>${can ? "" : ` <span class="bm-d">${g("not enough yomi")}</span>`}`;
  const r = st.reads[name];
  const insight = r ? "" : `<button type="button" class="bp-insight" data-insight="${esc(name)}">Insight</button>`;
  const fresh = st.fresh.has(it.name) ? ` <span class="bp-honesty">${g("new")}</span>` : "";
  const odds = showHonesty() ? ` <span class="bm-d">(next change ${changeChance(it.name)}%)</span>` : "";
  return `<div class="bm-item">${insight}<img class="bm-art" src="${pixelArt(ITEM_ART[it.name] || ART[it.kind])}" alt="">
<div>${g(it.name)}${fresh}${odds}
${g("price")} :: ¥ ${price}${price !== it.price ? ` <span class="bm-d">(${g("list")} ¥${it.price})</span>` : ""}
${g("seller")} :: ${dealerTag(name)}
<span class="bm-d">${esc(it.text)}</span>
${buy}</div></div>`;
}

const STATUS = { waiting: "paid :: waiting for drop info", ready: "drop set :: go get it", done: "" };
function ordersHTML() {
  if (!st.orders.length) return "";
  const rows = st.orders.map((o) => {
    const head = `${g(`[${o.item.name}]`)} ${dealerTag(o.dealer)}`;
    if (o.stage === "waiting") return `${head}\n   ${g(STATUS.waiting)}${o.late ? "" : ""} <span class="bm-d">(${o.minutesLeft()} ${g("min")})</span>`;
    if (o.stage === "ready") return `${head}\n   <span class="bp-say">"${esc(dealer(o.dealer).says)}"</span>\n   ${g(o.time)} :: ${g(o.place)}\n   <button type="button" class="bm-btn" data-pickup="${o.id}">[ ${g("go get it")} ]</button>`;
    const burn = o.scam && !st.burned.has(o.dealer) ? `  <button type="button" class="bm-btn" data-burn="${esc(o.dealer)}">[ ${g("mark burned")} ]</button>` : "";
    return `${head}\n   ${g(o.result)}${burn}`;
  });
  return `\n${g("> orders")}\n${rows.join("\n")}\n`;
}

function stashHTML() {
  if (!st.stash.length) return "";
  return `\n${g("> your stash")}\n${st.stash.map((s) => `${g(`[${s.name}]`)} ${s.dead ? `<span class="bm-d">${g("counterfeit :: useless")}</span>` : s.used ? `<span class="bm-d">${g("used")}</span>` : `<button type="button" class="bm-btn" data-use="${s.id}">[ ${g(s.kind === "weapon" ? "equip" : "use")} ]</button>`}`).join("\n")}\n`;
}

function render() {
  if (!st.booted) return;
  glitchN = 0;
  out.innerHTML = `${g("> listing available transactions...")}
¥${g("omi")} :: ${st.yomi}    <span class="bm-d">${g("vector score")} :: ${st.vector}%</span>
${st.log ? `${g(st.log)}\n` : ""}${ordersHTML()}${stashHTML()}
${st.showing.map((n) => itemHTML(findItem(n))).join("")}`;
}

// ---------------------------------------------------------------- actions ---
let nextId = 1;
const TELL_MS = 250; // one play-clock minute in this preview

function rollOutcome(name) {
  const forced = document.getElementById("force").value;
  if (forced) return forced;
  if (Math.random() * 100 >= cheatChance(name)) return "clean";
  const odds = ODDS[dealer(name).honesty];
  const weights = BAD.map((k) => odds[k]);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < BAD.length; i++) { if ((r -= weights[i]) < 0) return BAD[i]; }
  return "late";
}

function order(itName) {
  const it = findItem(itName);
  const name = st.seller[it.name];
  const price = priceOf(it);
  if (st.yomi < price) return;
  st.yomi -= price;
  const outcome = rollOutcome(name);
  const minutes = d(20) + (outcome === "late" ? d(20) + d(20) : 0);
  const o = { id: nextId++, item: it, dealer: name, outcome, stage: "waiting", tellAt: Date.now() + minutes * TELL_MS, time: pick(TIMES), place: pick(PLACES) };
  o.minutesLeft = () => Math.max(0, Math.ceil((o.tellAt - Date.now()) / TELL_MS));
  st.orders.unshift(o);
  st.confirm = null;
  st.log = `paid ¥${price} to @${name}.`;
  sound.blip?.(520);
}

function pickup(id) {
  const o = st.orders.find((x) => x.id === id);
  if (!o || o.stage !== "ready") return;
  o.stage = "done";
  if (o.outcome === "ghost") { o.result = "nobody shows. the drop spot is empty. the yomi is gone."; o.scam = true; sound.skullDone?.(); return; }
  st.stash.unshift({ id: nextId++, name: o.item.name, kind: o.item.kind, fake: o.outcome === "fake" });
  if (o.outcome === "snitch") {
    const drop = d(4);
    st.vector = Math.max(0, st.vector - drop);
    o.result = `you got it. then someone talked: vector score −${drop}%.`;
    o.scam = true;
    sound.skullDone?.();
    return;
  }
  // A fake looks like a clean deal until it's used. Trust only grows from deals that really were clean.
  if (o.outcome === "clean" || o.outcome === "late") st.trust[o.dealer] = (st.trust[o.dealer] || 0) + 1;
  o.result = o.outcome === "late" ? "it came late, but it's yours." : "picked up. it's yours.";
  if (o.outcome === "fake") o.scamLater = true;
  sound.blip?.(880);
}

function use(id) {
  const s = st.stash.find((x) => x.id === id);
  if (!s || s.used || s.dead) return;
  if (s.fake) {
    s.dead = true;
    const o = st.orders.find((x) => x.item.name === s.name && x.scamLater);
    if (o) { o.scam = true; o.scamLater = false; o.result = "it was a fake."; }
    counterfeitCard(s.name);
    return;
  }
  if (s.kind !== "weapon") s.used = true;
  st.log = s.kind === "weapon" ? `${s.name} equipped. it works.` : `${s.name} works as promised.`;
  sound.blip?.(990);
}

// Reading a dealer (Jason, 2026-12-06): fail +5% (critical +20%), success
// −10% (critical −55%), percentage points, never below 0. The preview rolls
// for a sample character (see the side panel).
const reader = makeDuelFighter({ id: "reader", name: "Sample PC", team: "pc", rating: 3 });
reader.attributes.INT.dice = dicePoolForRating(6);
reader.attributes.PER.dice = dicePoolForRating(5);
reader.skills = { ...(reader.skills || {}), Psychology: 2, Intuition: 3 };
let roller = null;
let pending = null; // { name, attr } while a read is being rolled
const $ = (id) => document.getElementById(id);
const diceRoller = () => (roller ||= new PhysicalDiceRoller({
  shell: $("diceRollShell"), stage: $("diceRollStage"), title: $("diceRollTitle"), subtitle: $("diceRollSubtitle"),
  result: $("diceRollResult"), actions: $("diceRollActions"), canvasHost: $("diceRollCanvas"),
  onRollStart: () => sound.diceRoll?.(),
}));
const popups = createPlayerPopups({
  getCharacter: () => reader,
  getRoller: diceRoller,
  lobby: { sendCheckResult: (id, values, throws, manual) => readDone(values, manual), spendReverence: () => {} },
});

// Insight (Jason, 2026-12-06): a small button in the app's own look. Pressing it
// asks which read to use (the app's standard card), then opens the standard
// check popup players get when the GM asks for a roll: the Roll and the
// Difficulty (revealed only now), Roll for Me / Roll Manually, the 3D dice,
// the roll reveal and the Reverence reroll, all from playerui.js.
function insightPopup(name) {
  if (st.reads[name] || document.querySelector(".modal-layer, .vector-modal")) return;
  const pickRead = (attr) => () => {
    pending = { name, attr };
    // The standard popup says "The GM asks for a check"; here it's the player's own Insight.
    const relabel = () => { const k = document.querySelector(".vector-modal .eyebrow"); if (k) k.textContent = "Insight"; else setTimeout(relabel, 50); };
    setTimeout(relabel, 350);
    popups.onCheck({ id: `read-${name}-${Date.now()}`, attr, skill: attr === "INT" ? "Psychology" : "Intuition", dc: st.difficulty[name].total, text: `Insight: read @${name} before you buy.` });
  };
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:#4ade80" role="dialog" aria-label="Insight">
      <div class="kicker">Insight</div>
      <h2>Read @${esc(name)}</h2>
      <p>Which do you use? Once per dealer per session.</p>
      <div class="confirm-actions">
        <button class="menu-btn primary" data-attr="INT" type="button">INT + Psychology</button>
        <button class="menu-btn primary" data-attr="PER" type="button">PER + Intuition</button>
      </div>
      <div class="confirm-actions"><button class="menu-btn" data-cancel type="button">Not now</button></div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector("[data-cancel]").addEventListener("click", close);
  layer.querySelectorAll("[data-attr]").forEach((b) => b.addEventListener("click", () => { sound.blip(1046); close(); pickRead(b.dataset.attr)(); }));
}

// The check came back (3D dice or a typed total from physical dice).
function readDone(values, manualTotal) {
  if (!pending) return;
  const { name, attr } = pending;
  pending = null;
  const skill = attr === "INT" ? "Psychology" : "Intuition";
  const diff = st.difficulty[name].total;
  const total = manualTotal ?? checkTotal({ results: values, skill: skillLevel(reader, skill) }).total;
  const kind = resultKind(total, diff);
  const change = { "crit-win": -55, win: -10, lose: 5, "crit-lose": 20 }[kind];
  const what = { "crit-win": "Critical success", win: "Success", lose: "Failure", "crit-lose": "Critical failure" }[kind];
  st.mods[name] = (st.mods[name] || 0) + change;
  const feel = change < 0 ? "You get a better feel for them." : "They read you instead.";
  // Jason (2026-12-06): no OK card after an Insight. The standard check shows its
  // result card right after this; close it at once (the dice reveal already said SUCCESS!/FAILURE).
  setTimeout(() => document.querySelector(".modal-layer .confirm-card [data-ok]")?.click(), 0);
  // Flash once nothing dims the screen, so the player sees it.
  const reveal = () => { if (document.querySelector(".modal-layer, .vector-modal")) { setTimeout(reveal, 150); return; } st.revealed[name] = Date.now(); render(); };
  setTimeout(reveal, 300);
  st.reads[name] = { ok: change < 0, text: `${attr} + ${skill}: ${total} vs ${diff}. ${what}. ${feel}` };
  // Jason (2026-12-06): "After an insight, the GM gets an inbox notification of the result."
  const li = document.createElement("li");
  li.textContent = `${reader.name} used Insight on @${name}: ${attr} + ${skill} ${total} vs ${diff}, ${what.toLowerCase()} (cheat chance ${change > 0 ? "+" : ""}${change}%).`;
  document.getElementById("gmInbox").prepend(li);
  render();
}

// "This item is counterfeit!" (Jason, 2026-12-06), with its own sound.
function counterfeitCard(name) {
  counterfeitSound();
  const wrap = document.createElement("div");
  wrap.className = "bp-card-wrap";
  wrap.innerHTML = `<div class="bp-card" role="alertdialog" aria-label="This item is counterfeit!">${skullSVG()}<h3>${g("this item is counterfeit!")}</h3><p>${esc(name)} ${g("is a fake. it doesn't work.")}</p><button type="button">${g("ok")}</button></div>`;
  wrap.querySelector("button").addEventListener("click", () => { wrap.remove(); render(); });
  document.body.append(wrap);
}
function counterfeitSound() {
  // A falling, buzzing "wah-wah" with a crunch: nothing like the other Black Market sounds.
  sound.uiTone?.(440, 0.22, 0.12, "sawtooth", 330);
  setTimeout(() => sound.uiTone?.(330, 0.22, 0.12, "sawtooth", 247), 230);
  setTimeout(() => sound.uiTone?.(247, 0.6, 0.14, "sawtooth", 98), 460);
  setTimeout(() => sound.uiTone?.(80, 0.5, 0.1, "square", 40), 470);
}

// ---------------------------------------------------------------- boot ---
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot() {
  const lines = [];
  const show = (extra = "") => { out.innerHTML = lines.join("\n") + extra; };
  // The boot lines stay fully scrambled: nobody needs to read them.
  for (const text of [glyph("░▒▓ secure link :: established ▓▒░"), glyph("routing through 9 relays"), glyph("decrypting ledger [========] ok")]) {
    let shown = "";
    for (const ch of text) { shown += ch; show(`${lines.length ? "\n" : ""}${esc(shown)}<span class="bm-cur"></span>`); if (ch.trim()) sound.terminalTink?.(); await sleep(12); }
    lines.push(esc(text));
  }
  lines.push(`<span class="bm-skullrow">${skullSVG().replace("<svg", '<svg width="120"')}</span>`);
  lines.push(g("no names. no refunds. no karma."), "", `${g("access available transactions y/n?")}  <button class="bm-yes" type="button" data-yes aria-label="Yes, show the transactions">Υ</button>`);
  show();
  sound.skullDone?.();
}

out.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  sound.unlock?.();
  if (t.matches("[data-yes]")) { glitchSalt = Math.floor(Math.random() * 1e9); st.booted = true; sound.blip?.(660); }
  else if (t.dataset.order) { st.confirm = t.dataset.order; st.log = ""; }
  else if (t.matches("[data-no]")) st.confirm = null;
  else if (t.dataset.pay) order(t.dataset.pay);
  else if (t.dataset.insight) { insightPopup(t.dataset.insight); return; }
  else if (t.dataset.pickup) pickup(Number(t.dataset.pickup));
  else if (t.dataset.use) { use(Number(t.dataset.use)); }
  else if (t.dataset.burn) { st.burned.add(t.dataset.burn); st.log = `@${t.dataset.burn} marked burned. the party sees a warning by that name.`; }
  render();
});
document.getElementById("showHonesty").addEventListener("change", render);
document.getElementById("newSession").addEventListener("click", () => { newSession(); st.log = "new session. 10 dealers online."; st.confirm = null; render(); });
// Time away from the Black Market (it never changes while it's open).
for (const b of document.querySelectorAll("[data-away]")) b.addEventListener("click", () => {
  const m = Number(b.dataset.away);
  const n = rotate(m);
  st.log = `you were away ${m} min. ${n ? `${n} listing${n > 1 ? "s" : ""} changed.` : "nothing changed."}`;
  st.confirm = null;
  sound.blip?.(440);
  render();
});
document.getElementById("moreYomi").addEventListener("click", () => { st.yomi += 200; render(); });
document.getElementById("reset").addEventListener("click", () => { resetAll(); boot(); });
document.addEventListener("pointerdown", () => sound.unlock?.(), { once: true });

// Drop info arrives when its play-clock minutes run out.
setInterval(() => {
  let changed = false;
  for (const o of st.orders) if (o.stage === "waiting" && Date.now() >= o.tellAt) { o.stage = "ready"; changed = true; sound.terminalTink?.(); }
  if (changed || st.orders.some((o) => o.stage === "waiting")) render();
}, 250);

resetAll();
boot();
window.bmPreview = { get state() { return st; }, cheatChance };
