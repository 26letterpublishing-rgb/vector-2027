// Ghost Eyes preview (Jason, 2026-12-06). Standalone: nothing in Vector uses it.
// - Installing Ghost Eyes reveals Null (NUL), a 9th card on its own row.
// - Hallucinations, inspired by Eternal Darkness: the app itself messes with the
//   player, on their own device only. Nothing real changes (the blue screen's lost
//   time aside). From Null 1, every 90 min; every 10 min at Null 16.
// - Some are true: real hidden information, shown exactly like the fake ones.
// The draft list: doc-updates/ghost-eyes-draft.md.

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const GLYPHS = "▓▒░█▚▞▙▟#%&@$¤§∆∑ΞЖЯ";
const garble = (n) => Array.from({ length: n }, () => pick([...GLYPHS])).join("");

// ---------------------------------------------------------------- state ----
const ATTRS = [["STR", "Strength", "2d6"], ["INT", "Intellect", "1d8"], ["DEX", "Dexterity", "1d10"], ["PER", "Perception", "2d4"], ["HTH", "Health", "1d8"], ["REA", "Reaction", "1d6"]];
const SKILLS = ["Melee", "Stealth", "Athletics", "Firearms", "Awareness", "Computers", "Medical", "Initiative"];
const ABILITIES = [["Punch", "1.6", "1.7", "0.9"], ["Kick", "1.9", "2.1", "1.2"], ["Tackle", "1.2", "0.8", "2.4"], ["Guard Up", "0.1", "5.0", "—"], ["Fire Gun", "0.9", "0.1", "0.6"]];
const TASKS = [
  { text: "Leave a blue umbrella at the 9th St bus stop.", dies: false },
  { text: "Buy two coffees. Drink neither.", dies: false },
  { text: "Unlock the side door of Pixelgrain Bakery at 2:10 AM.", dies: true },
];
const BANNERS = ["🛒 CART MART · Fresh drops daily!", "🚁 Drone delivery in 5 minutes or it's free*", "🎁 Birthday? 20% off everything today"];
const TAB_NAMES = { stats: "Stats", abilities: "Abilities", network: "Network", gear: "Gear", fight: "Fight" };
const TABS = ["stats", "abilities", "network", "gear", "fight"];

const st = {
  name: "Tess Tutor", joinName: "Sam", party: ["Jane Doe", "Marcus Vance"], tab: "stats", badge: 1, bannerI: 0,
  ghost: false, nulRating: 3, yomi: 40, karma: 120, vectorScore: 62, secret: { F: 3, P: 1, C: 4, O: 2, R: 0 },
  dealer: { name: "xX_GhostHand_Xx", honesty: "Crooked" }, order: { name: "Signal Sniffer", fate: "it's a fake" },
  chapter: "Chapter 4 · The Drowned Arcade", hidden: ["CHA", "Charm", "1d8"],
  clock: { day: 3, min: 14 * 60 + 22 }, messages: [{ from: "GM", text: "Session 3 starts at 7 PM. Bring snacks." }],
  f: { atb: 40, myTurn: false, cw: 0, log: "Street Thug 1 is deciding…" },
  enemies: [{ id: "t1", name: "Street Thug 1", hex: 14, threshold: 9, decision: 87, c: "#f43f5e" }, { id: "t2", name: "Street Thug 2", hex: 22, threshold: 6, decision: 41, c: "#fb923c" }],
};
const fx = {};          // what the hallucinations are changing right now
// AFK players can't miss them (Jason, 2026-12-06): a hallucination starts only
// while the player is present (the screen is showing and they touched it in the
// last 2 minutes*), and every timed one counts down only while they're present.
// An AFK player comes back to it still going.
const IDLE_MS = 2 * 60000;
let lastInput = Date.now();
let simAfk = false; // preview: pretend the player walked away
const present = () => !document.hidden && !simAfk && Date.now() - lastInput < IDLE_MS;
const timers = new Map(); // id -> { fn, left }: present-time timers
let timerId = 0;
const later = (fn, ms) => { const id = ++timerId; timers.set(id, { fn, left: ms }); return id; };
const cancel = (id) => timers.delete(id);
let tickAt = Date.now();
setInterval(() => {
  const now = Date.now(), step = now - tickAt;
  tickAt = now;
  if (!present()) return;
  for (const [id, t] of [...timers]) {
    t.left -= step;
    if (t.left <= 0 && timers.has(id)) { timers.delete(id); t.fn(); }
  }
}, 50);
let fast = true;        // preview: long hallucinations are shortened
const dur = (ms) => (fast ? Math.min(ms, 12000) : ms);
let noFlash = false;

// ---------------------------------------------------------------- audio ----
let ac = null;
const audio = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; };
function tone(freq, at, len, type = "square", vol = 0.12) {
  const a = audio(), o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, a.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + len);
  o.connect(g).connect(a.destination); o.start(a.currentTime + at); o.stop(a.currentTime + at + len + 0.05);
}
function noise(seconds) {
  const a = audio(), buf = a.createBuffer(1, a.sampleRate * seconds, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf; return src;
}
// Whispers: breathy band-passed noise that swells like syllables. Returns stop().
function whisper(seconds = 30) {
  const a = audio(), src = noise(seconds), bp = a.createBiquadFilter(), g = a.createGain();
  bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 2.5;
  g.gain.value = 0;
  const now = a.currentTime;
  for (let t = 0; t < seconds; t += 0.18 + Math.random() * 0.25) {
    g.gain.setValueAtTime(0, now + t);
    g.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.12, now + t + 0.05);
    g.gain.linearRampToValueAtTime(0, now + t + 0.16 + Math.random() * 0.1);
    bp.frequency.setValueAtTime(1500 + Math.random() * 2500, now + t);
  }
  src.connect(bp).connect(g).connect(a.destination); src.start();
  return () => { try { g.gain.cancelScheduledValues(a.currentTime); g.gain.setValueAtTime(0, a.currentTime); src.stop(); } catch { /* already stopped */ } };
}
const doorbell = () => { tone(784, 0, 0.6, "sine", 0.25); tone(622, 0.45, 0.9, "sine", 0.25); };
function blips(seconds = 3) { for (let t = 0; t < seconds; t += 0.07) tone(400 + Math.random() * 1600, t, 0.05, "square", 0.06); }
function gameOverSound() {
  [[220, 0], [196, 0.35], [174, 0.7], [110, 1.05]].forEach(([f, t]) => { tone(f, t, 0.5, "sawtooth", 0.5); tone(f * 1.5, t, 0.5, "square", 0.3); });
}
const thud = () => tone(70, 0, 0.4, "sine", 0.5);

// ---------------------------------------------------------------- phone ----
const phone = $("#phone");
phone.innerHTML = `<div class="screen" style="display:flex;flex-direction:column;height:100%"></div>`;
const screen = $(".screen", phone);

const clockText = () => fx.clockText ?? `Day ${st.clock.day} · ${String(Math.floor(st.clock.min / 60)).padStart(2, "0")}:${String(st.clock.min % 60).padStart(2, "0")}`;
const tabOrder = () => fx.tabs || TABS;

function statsHTML() {
  const cards = ATTRS.map(([k, name, dice]) => `<div class="attr"><span>${name}</span><b>${fx.dice1d4 ? "1d4" : dice}</b></div>`).join("");
  const ghost = fx.ghostAttr ? `<div class="attr ghost"><span>${st.hidden[1]}</span><b>${st.hidden[2]}</b></div>` : "";
  const nul = st.ghost ? `<div class="attr null ${fx.nulNew ? "new" : ""}"><span>Null</span><b>${fx.dice1d4 ? "1d4" : `Rating ${st.nulRating}`}</b></div>` : "";
  return `<div class="who"><b>${esc(fx.nameSwap || st.name)}</b><small style="color:var(--dim)">PC · Ghostwalker</small></div>
    <h4>Attributes</h4><div class="attrs">${cards}${ghost}${nul}</div>
    <h4>Skills</h4>${fx.noSkill ? `<p style="color:var(--dim)">you have no skill</p>` : `<div class="skills">${SKILLS.map((s) => `<span>${s} <b>${s === "Stealth" ? 3 : 1}</b></span>`).join("")}</div>`}
    <h4>Skill check</h4><button class="btn go" data-roll type="button">Roll Stealth (DEX)</button><div class="dice-out" data-dice></div><div class="log" data-rolllog></div>
    <div style="height:260px"></div><p style="color:#3d5145;font-size:11px">(end of sheet)</p>`;
}
function abilitiesHTML() {
  return `<h4>Combat actions · Prep / Exe / Rec</h4>${ABILITIES.map(([n, p, e, r]) => `<div class="row"><b>${n}</b><span class="t">${fx.ab20 ? "20:00 / 20:00 / 20:00" : `${p} s / ${e} s / ${r === "—" ? "—" : `${r} s`}`}</span></div>`).join("")}`;
}
function networkHTML() {
  const ratings = Object.entries(st.secret).map(([k, v]) => (fx.revealRating === k ? `<span class="glitchy">${k}: ${v}</span>` : `<span>${k}: ▒</span>`)).join(" &nbsp; ");
  return `<div class="row"><b>Vector Score</b><span class="t">??%</span></div>
    <div class="row"><span style="color:var(--dim)">${ratings}</span></div>
    <h4>Network tasks</h4>${TASKS.map((t, i) => `<div class="row"><div><b>${esc(fx.killTasks ? `Kill ${fx.killTasks}` : t.text)}</b>
      <small>${fx.taskReward === i ? `<span class="glitchy">☠ reward: someone dies</span>` : "reward: ▒▒▒ Karma"}</small></div></div>`).join("")}`;
}
function gearHTML() {
  const m = fx.money || { yomi: st.yomi, karma: st.karma };
  return `<div class="money"><div>Yomi<b data-yomi>${m.yomi}</b></div><div>Karma<b data-karma>${m.karma}</b></div></div>
    <h4>Black Market · on the way</h4>
    <div class="row"><div><b>${esc(st.order.name)}</b><small>from ${esc(st.dealer.name)}</small></div><span class="t">${fx.orderFate ? `<span class="glitchy">${esc(fx.orderFate)}</span>` : "drop: tonight, 11:40 PM"}</span></div>
    <h4>Dealers online</h4>
    <div class="row"><b>${esc(st.dealer.name)}</b><span class="t">${fx.dealerTruth ? `<span class="glitchy">[${esc(st.dealer.honesty)}]</span>` : "honesty: ???"}</span></div>
    <div class="row"><b>NeonNomad</b><span class="t">honesty: ???</span></div>`;
}
function fightHTML() {
  const units = { 9: { e: "🧍", c: "#14b8a6", id: "me" }, 17: { e: "🧍‍♀️", c: "#a855f7", id: "jane" } };
  for (const en of st.enemies) units[en.hex] = { e: "🦹", c: en.c, id: en.id };
  if (fx.phantom != null) units[fx.phantom] = { e: "👤", c: "#ef4444", id: "phantom", phantom: true };
  const hexes = Array.from({ length: 32 }, (_, i) => {
    const u = units[i];
    const style = fx.bob ? `style="--d:${(0.25 + Math.random() * 0.5).toFixed(2)}s;--a:${4 + Math.floor(Math.random() * 12)}px"` : "";
    return `<div class="hex" data-hex="${i}" ${style}>${u ? `<span class="tok ${u.phantom ? "phantom" : ""} ${fx.nextOutline === u.id ? "next" : ""}" data-tok="${u.id}" style="--c:${u.c}">${u.e}</span>` : ""}</div>`;
  }).join("");
  const f = st.f;
  return `<div class="map ${fx.bob ? "bob" : ""}">${hexes}</div>
    <div class="atb" data-atb><i style="width:${Math.min(100, f.atb)}%"></i></div>
    <div><span data-turn>${f.myTurn ? `Your turn · choose within <span class="cw" data-cw>${f.cw.toFixed(1)}</span> s` : "Deciding…"}</span></div>
    <div style="display:flex;gap:6px;margin-top:8px"><button class="btn go" data-attack type="button" ${f.myTurn ? "" : "disabled"}>Punch Street Thug 1</button></div>
    <div class="log" data-log>${esc(f.log)}</div>`;
}
const BODIES = { stats: statsHTML, abilities: abilitiesHTML, network: networkHTML, gear: gearHTML, fight: fightHTML };

function render() {
  const keep = $(".vbody", screen)?.scrollTop || 0;
  const badge = fx.badge ?? st.badge + (fx.deathMsg ? 1 : 0);
  screen.innerHTML = `<header class="vh"><span class="title" data-title>${esc(fx.title ?? "VECTOR")}</span><span class="clock" data-clock>${esc(clockText())}</span>
      <button class="inbox" data-inbox type="button" aria-label="Inbox">✉${badge ? `<b data-badge>${badge}</b>` : ""}</button></header>
    <div class="banner ${fx.banner ? "odd" : ""}" data-banner>${fx.banner ? `<span class="glitchy">${esc(fx.banner)}</span>` : esc(BANNERS[st.bannerI])}</div>
    <nav class="tabs">${tabOrder().map((t) => `<button type="button" class="${t === st.tab ? "on" : ""}" data-tab="${t}">${TAB_NAMES[t]}</button>`).join("")}</nav>
    <main class="vbody" data-body>${BODIES[st.tab]()}</main>`;
  const body = $(".vbody", screen);
  body.scrollTop = keep;
  body.addEventListener("scroll", () => runScrollHooks(), { passive: true });
  if (fx.reverse) reverseText(screen);
}
function reverseText(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) if (n.nodeValue.trim()) n.nodeValue = [...n.nodeValue].reverse().join("");
}
const go = (tab) => { if (st.tab !== tab) { st.tab = tab; render(); } };

// Overlays live on the phone, above the screen.
function overlay(cls, html = "") { const d = document.createElement("div"); d.className = `ov ${cls}`; d.innerHTML = html; phone.append(d); return d; }
function flash(soft = false) { const f = overlay(`flash ${soft || noFlash ? "soft" : ""}`); later(() => f.remove(), 1500); }
function popAt(el, text, cls = "") {
  if (!el) return;
  const r = el.getBoundingClientRect(), p = phone.getBoundingClientRect();
  const d = document.createElement("div");
  d.className = `pop ${cls}`; d.textContent = text;
  d.style.left = `${r.left - p.left + r.width / 2}px`; d.style.top = `${r.top - p.top - 10}px`;
  phone.append(d); later(() => d.remove(), 1700);
}
function tagAt(el, text) {
  if (!el) return;
  const r = el.getBoundingClientRect(), p = phone.getBoundingClientRect();
  const d = document.createElement("div");
  d.className = "tag"; d.textContent = text;
  d.style.left = `${r.left - p.left - 10}px`; d.style.top = `${r.top - p.top - 20}px`;
  phone.append(d); later(() => d.remove(), 2700);
}

// ---------------------------------------------------------------- taps -----
// Hallucinations listen for "the next tap". consume: that tap does nothing else.
let hooks = [];
let scrollHooks = [];
const onNextTap = (fn, consume = false) => hooks.push({ fn, consume });
const onScroll = (fn) => scrollHooks.push(fn);
function runScrollHooks() { const list = scrollHooks; scrollHooks = []; list.forEach((f) => f()); }
let deadTaps = null; // #4: buttons stop working
phone.addEventListener("click", (ev) => {
  if (deadTaps) { ev.stopPropagation(); ev.preventDefault(); deadTaps(); return; }
  if (!hooks.length) return;
  const list = hooks; hooks = [];
  let consume = false;
  for (const h of list) { h.fn(ev); consume ||= h.consume; }
  if (consume) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
phone.addEventListener("wheel", () => runScrollHooks(), { passive: true });

phone.addEventListener("click", (ev) => {
  const t = ev.target.closest("[data-tab], [data-inbox], [data-banner], [data-roll], [data-attack]");
  if (!t) return;
  if (t.dataset.tab) { st.tab = t.dataset.tab; render(); }
  else if (t.matches("[data-inbox]")) openInbox();
  else if (t.matches("[data-banner]")) { st.bannerI = (st.bannerI + 1) % BANNERS.length; render(); }
  else if (t.matches("[data-roll]")) rollCheck();
  else if (t.matches("[data-attack]")) attack();
});

function openInbox() {
  const msgs = [...(fx.deathMsg ? [{ from: "GM", text: "Your character just died", death: true }] : []), ...st.messages];
  const ov = overlay("inbox", `<h3 style="color:var(--g)">Inbox</h3>${msgs.map((m, i) => `<div class="row msg" data-m="${i}"><div><b>${esc(m.from)}</b><small>${esc(m.text)}</small></div></div>`).join("")}
    <button class="btn" data-close type="button">Close</button>`);
  ov.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-close]")) { ov.remove(); return; }
    const row = ev.target.closest("[data-m]");
    if (!row || !msgs[row.dataset.m]?.death) return;
    // #1: the text glitches and the message vanishes.
    const small = $("small", row), b = $("b", row);
    for (let k = 0; k < 12; k++) { small.textContent = garble(24); b.textContent = garble(3); small.className = "glitchy"; await wait(70); }
    row.style.transition = "opacity .4s"; row.style.opacity = "0";
    await wait(400);
    row.remove();
    delete fx.deathMsg; render();
  });
}

// A Skill check (the dice overlay, simplified).
async function rollCheck() {
  const out = $("[data-dice]", screen), log = $("[data-rolllog]", screen);
  if (!out) return;
  const real = [1 + Math.floor(Math.random() * 10), 1 + Math.floor(Math.random() * 10)];
  const shown = fx.allOnes ? [1, 1] : real;
  out.innerHTML = shown.map((v) => `<span class="die roll">${v}</span>`).join("");
  const total = real[0] + real[1] + 3;
  log.textContent = "";
  await wait(600);
  log.textContent = `Total ${total} (Stealth +3) · ${total >= 10 ? "Success" : "Fail"}`;
  if (fx.allOnes) { delete fx.allOnes; }
  if (fx.critsAfterRoll) { delete fx.critsAfterRoll; critStorm(); }
}
async function critStorm() {
  const ov = overlay("crits");
  for (let i = 0; i < 5; i++) {
    const d = document.createElement("div");
    d.className = "cf"; d.textContent = "CRITICAL FAIL";
    d.style.left = `${10 + Math.random() * 120}px`; d.style.top = `${180 + Math.random() * 320}px`;
    ov.append(d); thud();
    await wait(170);
  }
  await wait(1200);
  flash(); ov.remove();
}

// ---------------------------------------------------------------- fight ----
function attack() {
  const f = st.f;
  if (!f.myTurn) return;
  f.myTurn = false; f.atb = 0;
  const real = 9 + Math.floor(Math.random() * 8);
  const target = $(`[data-tok="t1"]`, screen);
  if (fx.pathetic) {
    delete fx.pathetic;
    popAt(target, "1");
    later(() => popAt(target, "Pathetic!", "huge"), 350);
    f.log = `Tess hits Street Thug 1 for ${real}.`; // the real damage is applied
  } else { popAt(target, String(real)); f.log = `Tess hits Street Thug 1 for ${real}.`; }
  render();
  if (fx.bsodOnTurn) st.f.atb = 70;
}
function enemyAttack(huge = false) {
  if (st.tab !== "fight") return;
  const me = $(`[data-tok="me"]`, screen);
  const real = 2 + Math.floor(Math.random() * 3);
  if (huge) { popAt(me, "-4,829,113", "huge"); thud(); flash(true); }
  else popAt(me, `-${real}`);
  st.f.log = `Street Thug 2 hits Tess for ${real}.`;
  const log = $("[data-log]", screen); if (log) log.textContent = st.f.log;
}
let enemyClock = 0;
setInterval(() => {
  const f = st.f;
  // play clock: a minute every 5 s
  if (!fx.clockText && Math.random() < 0.02) { st.clock.min = (st.clock.min + 1) % 1440; const c = $("[data-clock]", screen); if (c) c.textContent = clockText(); }
  if (!f.myTurn) {
    f.atb += 100 / 60; // 6 s to decide
    if (f.atb >= 100) { f.atb = 100; f.myTurn = true; f.cw = 10; f.log = "Your turn!"; if (st.tab === "fight") render(); turnArrived(); }
  } else {
    f.cw = Math.max(0, f.cw - 0.1);
    if (f.cw <= 0) { f.myTurn = false; f.atb = 0; f.log = "Too slow: your turn passed."; if (st.tab === "fight") render(); }
  }
  if (st.tab === "fight") {
    const bar = $("[data-atb] i", screen); if (bar) bar.style.width = `${f.atb}%`;
    const cw = $("[data-cw]", screen); if (cw) cw.textContent = f.cw.toFixed(1);
    if (++enemyClock % 140 === 0) enemyAttack(false);
  }
}, 100);
function turnArrived() { if (fx.bsodOnTurn) { delete fx.bsodOnTurn; bsod(); } }
function bsod() {
  let taps = 0;
  const ov = overlay("bsod", `<h1>FATAL ERROR</h1><p>A fatal exception 0E has occurred at 0028:C0011E36.</p><p>The current application will be terminated.</p><p>* Press any key to continue _</p><p style="opacity:.6;margin-top:40px" data-left>5</p>`);
  ov.addEventListener("click", () => { taps += 1; $("[data-left]", ov).textContent = String(5 - taps); if (taps >= 5) { ov.remove(); render(); } });
}

// ------------------------------------------------------- hallucinations ----
// where: anywhere | sheet | shop | rolls | combat. truth: shows real hidden information.
const H = [
  { n: 1, name: "\"Your character just died\" in the Inbox", where: "anywhere", run() { fx.deathMsg = true; render(); hint("Open the Inbox (✉) and tap the message."); } },
  { n: 2, name: "Black screen: \"i see you\"", where: "anywhere", out: true, run() {
    const ov = overlay("black", "<p>i see you</p>");
    ov.addEventListener("click", () => { flash(); ov.remove(); });
  } },
  { n: 3, name: "Upside-down screen", where: "anywhere", run() {
    phone.classList.add("upside"); let taps = 0;
    const again = () => onNextTap(() => { taps += 1; if (taps >= 2) phone.classList.remove("upside"); else again(); });
    again(); hint("Tap two things to spin it back.");
  } },
  { n: 4, name: "Buttons stop working → GAME OVER", where: "anywhere", out: true, run() {
    let taps = 0;
    deadTaps = () => {
      taps += 1;
      if (taps < 5) return;
      deadTaps = null;
      const ov = overlay("over", "<h1>GAME OVER</h1>"); gameOverSound(); flash();
      later(() => ov.remove(), 2200);
    };
    hint("Tap anything 5 times.");
  } },
  { n: 5, name: "Whispers until you tap", where: "anywhere", run() { const stop = whisper(60); onNextTap(() => stop()); } },
  { n: 6, name: "Text reversed for 10 s (after a tap)", where: "anywhere", out: true, run() {
    onNextTap(() => later(() => { fx.reverse = true; render(); later(() => { delete fx.reverse; render(); }, 10000); }, 30));
    hint("Tap anything.");
  } },
  { n: 7, name: "Cart Mart delivery: \"Your ▓▒░ has arrived\"", where: "anywhere", run() {
    doorbell();
    const ov = overlay("modal", `<div class="card" style="text-align:center"><div style="font-size:44px">🚁</div><h3>Cart Mart delivery</h3><p>Your <span class="glitchy" data-g>${garble(9)}</span> has arrived.</p><button class="btn go" type="button">Open</button></div>`);
    const t = setInterval(() => { const g = $("[data-g]", ov); if (g) g.textContent = garble(9); }, 90);
    ov.addEventListener("click", () => { clearInterval(t); ov.remove(); });
  } },
  { n: 8, name: "The clock races to 999,999,999 years", where: "anywhere", async run() {
    let y = 1;
    for (let i = 0; i < 60; i++) { y = Math.min(999999999, Math.ceil(y * 1.45 + i)); fx.clockText = `Year ${y.toLocaleString()}`; const c = $("[data-clock]", screen); if (c) c.textContent = fx.clockText; await wait(60); }
    fx.clockText = "Year 999,999,999"; render(); await wait(1500); delete fx.clockText; render();
  } },
  { n: 9, name: "Black and white for 8 minutes", where: "anywhere", run() { phone.classList.add("gray"); later(() => phone.classList.remove("gray"), dur(8 * 60000)); } },
  { n: 10, name: "A fake GM menu until you tap", where: "anywhere", run() {
    const ov = overlay("gm", `<div style="color:var(--g);letter-spacing:.3em;font-weight:700">GM · ROOM 7QX</div>
      <div class="gtabs"><span class="on">Party</span><span>Inbox</span><span>Script</span><span>Encounter</span><span>NPCs</span></div>
      <div class="row"><div><b>${esc(st.name)}</b><small>Vector Score 12% · ⚠ marked for removal</small></div></div>
      <div class="row"><div><b>${esc(st.party[0])}</b><small>knows. don't tell Tess.</small></div></div>
      <div class="row"><div><b>${esc(st.party[1])}</b><small>Vector Score 99%</small></div></div>
      <p style="color:var(--dim)">Script · next: "Tess wakes up"</p>`);
    ov.addEventListener("click", () => ov.remove());
  } },
  { n: 11, name: "Tabs out of order for 15 minutes", where: "anywhere", run() {
    const t = [...TABS]; do { t.sort(() => Math.random() - 0.5); } while (t.join() === TABS.join());
    fx.tabs = t; render(); later(() => { delete fx.tabs; render(); }, dur(15 * 60000));
  } },
  { n: 12, name: "The game title becomes your name for 1 hour", where: "anywhere", run() { fx.title = st.joinName.toUpperCase(); render(); later(() => { delete fx.title; render(); }, dur(60 * 60000)); } },
  { n: 13, name: "A red tint creeps in over 5 minutes", where: "anywhere", run() {
    const ov = overlay("tint"); const ms = dur(5 * 60000), steps = 100;
    ov.style.transitionDuration = `${ms / steps}ms`;
    const step = (i) => { ov.style.opacity = String((0.45 * i) / steps); if (i < steps) later(() => step(i + 1), ms / steps); else later(() => { ov.style.transitionDuration = "1.5s"; ov.style.opacity = "0"; later(() => ov.remove(), 1600); }, 4000); };
    step(1);
  } },
  { n: 14, name: "The intro's blips and bleeps, 3 s", where: "anywhere", run() { blips(3); } },
  { n: 15, name: "Someone else's name on your sheet until you scroll", where: "sheet", run() {
    go("stats"); fx.nameSwap = pick(st.party); render(); onScroll(() => { delete fx.nameSwap; render(); }); hint("Scroll the sheet.");
  } },
  { n: 16, name: "Yomi and Karma read 0, then count back up", where: "anywhere", async run() {
    go("gear"); fx.money = { yomi: 0, karma: 0 }; render(); await wait(1800);
    for (let i = 1; i <= 20; i++) { fx.money = { yomi: Math.round(st.yomi * i / 20), karma: Math.round(st.karma * i / 20) }; const y = $("[data-yomi]", screen), k = $("[data-karma]", screen); if (y) { y.textContent = fx.money.yomi; k.textContent = fx.money.karma; } await wait(60); }
    delete fx.money; render();
  } },
  { n: 17, name: "The Inbox badge counts up to 99, then clears", where: "anywhere", async run() {
    for (let b = st.badge; b <= 99; b += Math.ceil((100 - b) / 12)) { fx.badge = b; render(); await wait(90); }
    fx.badge = 99; render(); await wait(700); fx.badge = 0; render(); await wait(2500); delete fx.badge; render();
  } },
  { n: 18, name: "Every die shows 1d4 until you tap", where: "sheet", run() { go("stats"); fx.dice1d4 = true; render(); onNextTap(() => { delete fx.dice1d4; later(render, 0); }); } },
  { n: 19, name: "Abilities take 20 minutes until you tap away", where: "sheet", run() { go("abilities"); fx.ab20 = true; render(); onNextTap(() => { delete fx.ab20; later(render, 0); }); } },
  { n: 20, name: "\"you have no skill\" for 60 s", where: "sheet", run() { go("stats"); fx.noSkill = true; render(); later(() => { delete fx.noSkill; render(); }, 60000); } },
  { n: 21, name: "Banner: \"Hello, [name]! It's time to wake up!\"", where: "shop", run() {
    fx.banner = `Hello, ${st.joinName}! It's time to wake up!`; render();
    // Tapping the banner turns it into a normal one at once (and does nothing else).
    const banner = (ev) => { if (ev.target.closest("[data-banner]")) { ev.stopPropagation(); delete fx.banner; later(render, 0); } else onNextTap(banner); };
    onNextTap(banner);
  } },
  { n: 22, name: "After a roll: Critical Fail ×5, overlapping", where: "rolls", run() { go("stats"); fx.critsAfterRoll = true; hint("Roll the Skill check."); } },
  { n: 23, name: "Skill check dice all land on 1 (real result used)", where: "rolls", run() { go("stats"); fx.allOnes = true; hint("Roll the Skill check."); } },
  { n: 24, name: "Blue screen when your turn arrives (timer keeps going)", where: "combat", run() {
    go("fight"); if (st.f.myTurn) bsod(); else { fx.bsodOnTurn = true; st.f.atb = Math.max(st.f.atb, 75); }
  } },
  { n: 25, name: "1 damage and \"Pathetic!\" (real damage applied)", where: "combat", run() {
    go("fight"); fx.pathetic = true; if (!st.f.myTurn) st.f.atb = 92; hint("Punch Street Thug 1 on your turn.");
  } },
  { n: 26, name: "A 7-digit hit on an enemy's turn", where: "combat", run() { go("fight"); render(); later(() => enemyAttack(true), 600); } },
  { n: 27, name: "A phantom enemy on the map", where: "combat", run() { go("fight"); fx.phantom = 12; render(); later(() => { delete fx.phantom; render(); }, 4200); } },
  { n: 28, name: "A whisper through the fight music", where: "combat", run() { go("fight"); render(); const stop = whisper(6); later(stop, 6000); } },
  { n: 29, name: "A dealer's real honesty", where: "shop", truth: true, run() { go("gear"); fx.dealerTruth = true; render(); later(() => { delete fx.dealerTruth; render(); }, 3000); } },
  { n: 30, name: "One of your secret Network ratings", where: "anywhere", truth: true, run() { go("network"); fx.revealRating = pick(Object.keys(st.secret)); render(); later(() => { delete fx.revealRating; render(); }, 3000); } },
  { n: 31, name: "An enemy's real Threshold over their head", where: "combat", truth: true, run() { go("fight"); render(); const en = pick(st.enemies); tagAt($(`[data-tok="${en.id}"]`, screen), `Threshold ${en.threshold}`); } },
  { n: 32, name: "Every Network task: \"Kill [character]\"", where: "anywhere", run() { go("network"); fx.killTasks = pick(st.party); render(); onNextTap(() => { delete fx.killTasks; later(render, 0); }); } },
  { n: 33, name: "A hidden Attribute flashes with its real dice", where: "sheet", truth: true, run() { go("stats"); fx.ghostAttr = true; render(); later(() => { delete fx.ghostAttr; render(); }, 2500); } },
  { n: 34, name: "A Black Market order's real fate", where: "shop", truth: true, run() { go("gear"); fx.orderFate = st.order.fate; render(); later(() => { delete fx.orderFate; render(); }, 3000); } },
  { n: 35, name: "Your exact Vector Score as the title", where: "anywhere", truth: true, run() { fx.title = `VECTOR SCORE ${st.vectorScore}%`; render(); later(() => { delete fx.title; render(); }, 4000); } },
  { n: 36, name: "A task's hidden reward: someone dies", where: "anywhere", truth: true, run() { go("network"); fx.taskReward = TASKS.findIndex((t) => t.dies); render(); later(() => { delete fx.taskReward; render(); }, 3000); } },
  { n: 37, name: "Who acts next, and their real Decision %", where: "combat", truth: true, run() {
    go("fight"); const en = [...st.enemies].sort((a, b) => b.decision - a.decision)[0];
    fx.nextOutline = en.id; render(); tagAt($(`[data-tok="${en.id}"]`, screen), `Decision ${en.decision}%`);
    later(() => { delete fx.nextOutline; render(); }, 2800);
  } },
  { n: 40, name: "Banner: the GM's next chapter title", where: "shop", truth: true, run() { fx.banner = `COMING UP · ${st.chapter}`; render(); later(() => { delete fx.banner; render(); }, 6000); } },
  { n: 42, name: "Wobble Toast (a different game)", where: "anywhere", out: true, run() { wobbleToast(); } },
  { n: 43, name: "The map's hexes bob wildly", where: "combat", run() { go("fight"); fx.bob = true; render(); later(() => { delete fx.bob; render(); }, 6000); } },
  { n: 44, name: "\"Reformatting phone memory\"", where: "anywhere", out: true, async run() {
    const ov = overlay("format", `<div style="font-size:40px">⟳</div><div style="font-weight:600">Reformatting phone memory…</div><div class="bar"><i></i></div><div data-p>0%</div><small style="color:#666">Do not turn off your device.</small>`);
    for (let p = 0; p <= 100; p += 1 + Math.floor(Math.random() * 4)) { $(".bar i", ov).style.width = `${p}%`; $("[data-p]", ov).textContent = `${p}%`; await wait(90); }
    $(".bar i", ov).style.width = "100%"; $("[data-p]", ov).textContent = "100%"; await wait(700); ov.remove();
  } },
  { n: 45, name: "Fake ads along the bottom", where: "anywhere", async run() {
    const ADS = [
      ["toast", "🍞 WOBBLE TOAST", "99% of players can't pass fork 10! Can YOU? PLAY FREE"],
      ["mush", "🍄 Mushroom Merge Kingdom", "Merge mushrooms, build an empire! Install now"],
      ["virus", "⚠ 847 VIRUSES FOUND on your phone!", "Tap to clean"],
    ];
    for (const [cls, title, text] of ADS) {
      const ad = document.createElement("div");
      ad.className = `ad ${cls}`; ad.innerHTML = `${title}<small>${text}</small><button class="x" type="button" aria-label="Close">×</button>`;
      phone.append(ad);
      await new Promise((r) => { const t = later(r, 5000); $(".x", ad).addEventListener("click", () => { cancel(t); r(); }); });
      ad.remove();
    }
  } },
  { n: 46, name: "\"Your Vector Trial has ended\" ($86.99)", where: "anywhere", run() {
    const ov = overlay("modal trial", `<div class="card"><h3>Your Vector Trial has ended.</h3><p>Please purchase the full experience at the app store.</p><div class="price">Price: $86.99</div>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-x>Not now</button><button type="button" class="buy" data-x>Purchase</button></div></div>`);
    ov.addEventListener("click", (ev) => { if (ev.target.closest("[data-x]")) ov.remove(); });
  } },
];

// ------------------------------------------------------------ Wobble Toast --
// #42 (Jason: "not related to Vector at all"): its own bright cartoon game.
function wobbleToast() {
  const ov = overlay("toastgame", `<canvas width="390" height="760"></canvas>`);
  const cv = $("canvas", ov), g = cv.getContext("2d");
  let state = "title", y = 330, vy = 0, x0 = 0, score = 0, started = 0, raf = 0, ended = false;
  const forks = [];
  const W = 390, H = 760, GAP = 210;
  const flap = () => { vy = -7.2; tone(880, 0, 0.08, "triangle", 0.08); };
  ov.addEventListener("click", () => {
    if (state === "title") { state = "play"; started = performance.now(); for (let i = 0; i < 4; i++) forks.push({ x: 460 + i * 200, gap: 180 + Math.random() * 330 }); }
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
    g.fillStyle = "#c9d3dc"; g.strokeStyle = "#7d8a96"; g.lineWidth = 3;
    // from the top: handle then tines pointing down
    g.fillRect(x + 22, 0, 16, gapY - GAP / 2 - 60);
    for (let t = 0; t < 4; t++) { g.fillRect(x + 4 + t * 14, gapY - GAP / 2 - 70, 8, 70); }
    g.fillRect(x, gapY - GAP / 2 - 80, 60, 16);
    // from the bottom: tines pointing up, then handle
    const by = gapY + GAP / 2;
    for (let t = 0; t < 4; t++) { g.fillRect(x + 4 + t * 14, by, 8, 70); }
    g.fillRect(x, by + 64, 60, 16);
    g.fillRect(x + 22, by + 78, 16, H - by);
  }
  function frame(now) {
    // sky, clouds, hills
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#7fd3ff"); sky.addColorStop(1, "#d6f3ff"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    x0 = (x0 + (state === "play" ? 2.2 : 0.6)) % W;
    g.fillStyle = "#ffffffd0";
    for (let i = 0; i < 4; i++) { const cx = ((i * 140 - x0 * 0.4) % (W + 120) + W + 120) % (W + 120) - 60; g.beginPath(); g.arc(cx, 90 + i * 37 % 80, 26, 0, 7); g.arc(cx + 24, 84 + i * 37 % 80, 20, 0, 7); g.arc(cx - 22, 92 + i * 37 % 80, 18, 0, 7); g.fill(); }
    g.fillStyle = "#7ed957"; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, H - 60 - 14 * Math.sin((x + x0) / 40)); g.lineTo(W, H); g.fill();
    if (state === "title") {
      drawToast(W / 2, 330 + Math.sin(now / 250) * 10, Math.sin(now / 400) * 0.2);
      g.textAlign = "center"; g.fillStyle = "#ff7a1a"; g.strokeStyle = "#5a2a00"; g.lineWidth = 6;
      g.font = "900 54px 'Trebuchet MS', 'Comic Sans MS', system-ui"; g.strokeText("WOBBLE", W / 2, 170); g.fillText("WOBBLE", W / 2, 170);
      g.fillStyle = "#ffd23f"; g.strokeText("TOAST", W / 2, 228); g.fillText("TOAST", W / 2, 228);
      g.fillStyle = "#1d3b6b"; g.font = "700 20px 'Trebuchet MS', system-ui"; g.fillText("tap to flap!", W / 2, 440);
    } else {
      vy += 0.42; y += vy;
      for (const f of forks) { f.x -= 3; if (f.x < -70) { f.x += 800; f.gap = 180 + Math.random() * 330; score += 1; tone(1320, 0, 0.06, "sine", 0.06); } drawFork(f.x, f.gap); }
      drawToast(110, y, Math.max(-0.5, Math.min(1, vy / 10)));
      const hit = forks.some((f) => f.x < 136 && f.x + 60 > 84 && (y - 24 < f.gap - GAP / 2 || y + 26 > f.gap + GAP / 2)) || y > H - 70 || y < -40;
      g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#1d3b6b"; g.lineWidth = 6; g.font = "900 48px 'Trebuchet MS', system-ui";
      g.strokeText(String(score), W / 2, 90); g.fillText(String(score), W / 2, 90);
      if (hit && state === "play") { state = "dead"; tone(160, 0, 0.4, "sawtooth", 0.15); }
      if (state === "dead") { g.fillStyle = "#c0392b"; g.strokeText("TOASTED!", W / 2, 380); g.fillText("TOASTED!", W / 2, 380); }
      if ((state === "dead" || now - started > 8000) && !ended) { ended = true; later(() => { cancelAnimationFrame(raf); ov.style.transition = "opacity .5s"; ov.style.opacity = "0"; later(() => ov.remove(), 500); }, 1200); }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  // Nobody taps: it goes away by itself.
  later(() => { if (state === "title" && !ended) { ended = true; cancelAnimationFrame(raf); ov.remove(); } }, 15000);
}

// ---------------------------------------------------------------- panel ----
const ABILITY_DRAFT = [
  ["Blind Spot", "6 balls", "Roll Null when a camera, drone or scanner would see you: on a success, it doesn't."],
  ["Static Touch", "5 balls", "Touch an electronic device: it glitches for Null × 10 s (doors unlock, screens freeze, alarms skip)."],
  ["Lucky Glitch", "7 balls", "Once per session, reroll any one roll: yours, or one against you."],
  ["Unobserved", "6 balls", "When no one has line of sight to you: +Null to Stealth and Thievery; in a fight, your next Dodge +Null."],
  ["Afterimage", "8 balls", "Once per fight, the first hit on you lands on an afterimage (the attacker rolls against your Null to see through it)."],
  ["Unwritten", "Null 4+", "For one session the Networks lose you: your Vector Score doesn't move and Requests can't reach you."],
  ["Probability Bend", "Null 5+", "Once per session, set one die at the table to the face you choose."],
  ["The Door That Wasn't There", "Null 5+", "Unobserved, walk through one wall or locked door."],
  ["Erase Witness", "Null 6+", "Someone who saw you forgets the last minute (your Null against their Intellect)."],
  ["Collapse", "Null 7+", "Unobserved, make one small impossible thing true. The GM approves it."],
];
const WHERE = { anywhere: "Anywhere", sheet: "Sheet", shop: "Cart Mart & Black Market", rolls: "Rolls", combat: "Combat" };
// Jason (2026-12-06): Null 1 = every 90 min, Null 16 = every 10 min.
const waitMinutes = (n) => 90 - (80 * (Math.max(1, n) - 1)) / 15;
const freqText = (n) => {
  const m = waitMinutes(n);
  return `About every <b class="freq">${Math.round(m)} min</b> of play clock (${Math.round(m * 0.75)}–${Math.round(m * 1.25)}, at random).`;
};
const gmLog = [];
function logGm(h) { gmLog.unshift(`${st.name} just hallucinated: ${h.name}${h.truth ? " (true)" : ""}`); drawLog(); }
function drawLog() { $("[data-gmlog]").innerHTML = gmLog.length ? gmLog.map((l) => `<div>${esc(l)}</div>`).join("") : `<div>Nothing yet.</div>`; }
let hintTimer = null;
function hint(text) { const h = $("[data-hint]"); h.textContent = text; clearTimeout(hintTimer); hintTimer = setTimeout(() => { h.textContent = ""; }, 6000); }

function panel() {
  const groups = Object.keys(WHERE).map((w) => `<div class="sec">${WHERE[w]}</div><div class="hgrid">${H.filter((h) => h.where === w).map((h) => `<button type="button" class="hbtn ${h.truth ? "true" : ""}" data-h="${h.n}"><span class="n">${h.n}</span>${esc(h.name)}${h.truth ? `<span class="true-tag">TRUE</span>` : ""}</button>`).join("")}</div>`).join("");
  $("#panel").innerHTML = `
    <section class="box"><h2>Ghost Eyes · preview</h2>
      <p>Installing Ghost Eyes reveals <b>Null</b>: the sheet glitches and a ninth card appears on its own row. Null is rolled for anything Ghost Eyes related.</p>
      <div class="ctl"><button class="btn go" type="button" data-install>${st.ghost ? "Installed ✓ (again)" : "Install Ghost Eyes"}</button>
        <label>Null <input type="range" min="1" max="16" value="${st.nulRating}" data-nul> <b data-nulv>${st.nulRating}</b></label></div>
      <p data-freq>${freqText(st.nulRating)}</p></section>
    <section class="box"><h2>Hallucinations (${H.length})</h2>
      <p>On the player's own device only. Nothing real changes, except the time a blue screen costs. They can't be missed: one starts only while the player is looking (screen on, touched in the last 2 minutes), and the timed ones pause while the player is away. The ones marked <span style="color:#c4b5fd">TRUE</span> show real hidden information and look exactly like the others.</p>
      <div class="ctl"><button class="btn go" type="button" data-random>Random one</button><button class="btn" type="button" data-stop>End everything</button>
        <label><input type="checkbox" data-fast ${fast ? "checked" : ""}> Shorten the long ones (preview)</label>
        <label><input type="checkbox" data-noflash ${noFlash ? "checked" : ""}> No flashing (player setting)</label>
        <label><input type="checkbox" data-afk ${simAfk ? "checked" : ""}> Pretend the player is AFK (tap the phone to come back)</label></div>
      <p data-presence></p>
      <p data-hclock></p>
      <p style="color:var(--g)" data-hint></p>
      ${groups}</section>
    <section class="box"><h2>GM Inbox</h2><p>A quiet line after each one, so the GM can play along.</p><div class="gmlog" data-gmlog></div></section>
    <section class="box"><h2>Null Abilities (draft: Jason will adjust)</h2><div class="ab">${ABILITY_DRAFT.map(([n, b, t]) => `<b>${n}</b><small><i>${b}</i> · ${t}</small>`).join("")}</div></section>`;
  drawLog();
}
function endEverything() {
  timers.clear();
  pending = null;
  for (const k of Object.keys(fx)) delete fx[k];
  hooks = []; scrollHooks = []; deadTaps = null;
  phone.querySelectorAll(".ov, .ad, .pop, .tag").forEach((n) => n.remove());
  phone.classList.remove("upside", "gray", "glitch");
  render();
}
let pending = null;
function fire(h) {
  if (!present()) { pending = h; drawPresence(); return; } // held until the player is back
  pending = null;
  resetClock(); // the wait for the next one starts only once this one has played
  if (h.out && st.tab === "fight") st.tab = "stats"; // out-of-combat ones
  render();
  logGm(h);
  h.run();
  drawPresence();
}
// The player touched the phone (or the screen came back): they're here.
const touched = () => { lastInput = Date.now(); if (simAfk) { simAfk = false; const c = $("[data-afk]"); if (c) c.checked = false; } if (pending) later(() => pending && fire(pending), 400); drawPresence(); };
["pointerdown", "keydown", "wheel", "touchstart"].forEach((e) => phone.addEventListener(e, touched, { passive: true, capture: true }));
phone.addEventListener("pointermove", () => { lastInput = Date.now(); }, { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden && pending && present()) later(() => pending && fire(pending), 400); drawPresence(); });
function drawPresence() {
  const el = $("[data-presence]");
  if (!el) return;
  el.innerHTML = present()
    ? `Player: <b style="color:var(--g)">here</b>${timers.size ? " · timed hallucinations counting down" : ""}`
    : `Player: <b style="color:var(--mag)">AFK</b> · ${pending ? `#${pending.n} is waiting for them to come back` : "anything timed is paused"}`;
}
setInterval(drawPresence, 500);

// The hallucination clock. It runs whether or not the player is there, but
// they never stack up (Jason, 2026-12-06): when it runs out while the player is
// AFK, one hallucination waits and the clock stops. The next wait starts only
// after that one has played. "Shorten the long ones" makes a minute a second.
let clockLeft = null;
function resetClock() { clockLeft = waitMinutes(st.nulRating) * 60000 * (0.75 + Math.random() * 0.5); }
let clockAt = Date.now();
setInterval(() => {
  const now = Date.now(), step = now - clockAt;
  clockAt = now;
  const el = $("[data-hclock]");
  if (!st.ghost) { clockLeft = null; if (el) el.textContent = "Clock: starts when Ghost Eyes are installed."; return; }
  if (clockLeft === null) resetClock();
  if (!pending) {
    clockLeft -= step * (fast ? 60 : 1);
    if (clockLeft <= 0) { clockLeft = 0; fire(pick(H)); }
  }
  if (!el) return;
  const sec = Math.ceil(clockLeft / 1000), mm = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, "0");
  el.innerHTML = pending
    ? `Clock: <b style="color:var(--mag)">stopped</b> · one hallucination is waiting; the next wait starts after it plays.`
    : `Clock: next random hallucination in <b>${mm}:${ss}</b>${fast ? " (sped up: a minute is a second)" : ""}.`;
}, 250);
$("#panel").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  audio();
  if (!simAfk) lastInput = Date.now(); // preview: using the panel counts as being here
  if (b.dataset.h) fire(H.find((h) => String(h.n) === b.dataset.h));
  else if (b.matches("[data-random]")) fire(pick(H));
  else if (b.matches("[data-stop]")) endEverything();
  else if (b.matches("[data-install]")) installGhostEyes();
});
$("#panel").addEventListener("input", (ev) => {
  if (ev.target.matches("[data-nul]")) {
    st.nulRating = Number(ev.target.value);
    resetClock();
    $("[data-nulv]").textContent = st.nulRating; $("[data-freq]").innerHTML = freqText(st.nulRating);
    render();
  }
});
$("#panel").addEventListener("change", (ev) => {
  if (ev.target.matches("[data-fast]")) fast = ev.target.checked;
  if (ev.target.matches("[data-afk]")) { simAfk = ev.target.checked; if (!simAfk) touched(); drawPresence(); }
  if (ev.target.matches("[data-noflash]")) { noFlash = ev.target.checked; document.body.classList.toggle("noflash", noFlash); }
});
async function installGhostEyes() {
  go("stats");
  phone.classList.add("glitch"); blips(0.8);
  await wait(900);
  phone.classList.remove("glitch");
  st.ghost = true; fx.nulNew = true; render();
  await wait(1500); delete fx.nulNew;
  panel();
}

render();
panel();
