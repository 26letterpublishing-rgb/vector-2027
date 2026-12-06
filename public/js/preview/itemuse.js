// Using items, preview (Jason, 2026-12-06). Standalone: nothing in Vector uses it.
// - A Use button on each item; single-use items ask first ("It's gone after this").
// - Targeted items ask who it's for.
// - The GM: roleplay items open the standard popup (OK to close); items that just
//   apply an effect (healing etc.) slide in a small card that goes away on its own.
// - Every use goes in the GM's Inbox, already read, with Undo.
// - A fake shows "This item is counterfeit!" on first use; the GM's popup says so.
import { ITEM_ART } from "../ui/bmart.js";
import { sound } from "../ui/sound.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const $ = (id) => document.getElementById(id);
const fight = () => $("fight").checked;

function pixel(rows, px = 4) {
  const cv = document.createElement("canvas");
  cv.width = 16 * px; cv.height = rows.length * px;
  const g = cv.getContext("2d");
  rows.forEach((row, y) => [...row.padEnd(16, ".").slice(0, 16)].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = ch === "R" ? "#ff3434" : ch === "d" ? "#22963e" : "#3ce15f"; g.fillRect(x * px, y * px, px - 1, px - 1); } }));
  return cv.toDataURL();
}
const iconHTML = (it) => `<span class="iu-icon">${ITEM_ART[it.name] ? `<img src="${pixel(ITEM_ART[it.name])}" alt="">` : it.emoji}</span>`;

// ----------------------------------------------------------- the items ---
// kind: "auto" (the app applies it; the GM gets the small card) or
// "roleplay" (the GM handles it; the GM gets the popup). target: who to pick.
const ITEMS = [
  { id: "fak", name: "First Aid Kit", emoji: "🩹", from: "Cart Mart", kind: "auto", count: 2, timing: "1.5 / 4 / 1.5", target: "selfOrAlly",
    apply: (s, t) => { t.stab = t.stabMax; t.core = t.coreMax; t.down = false; return `${t.name}: Stability and Core back to full.`; } },
  { id: "defib", name: "Defibrillator", emoji: "⚡", from: "Cart Mart", kind: "auto", charges: 3, timing: "2 / 3 / 2", target: "downed",
    apply: (s, t) => { t.core = 1; t.down = false; return `${t.name} is back up with 1 Core.`; } },
  { id: "patch", name: "Patchwork", from: "Black Market", kind: "auto", count: 1, timing: "1 s", target: null,
    apply: (s) => { const j = s.party.jane; j.stab = j.stabMax; j.core = j.coreMax; j.threshold += 6; return "Stability and Core full, +6 threshold for the rest of the fight."; } },
  { id: "wind", name: "Second Wind", from: "Black Market", kind: "auto", count: 1, timing: "1 s", target: null,
    apply: (s) => { const j = s.party.jane; j.ex = j.exMax; return "Exertion full. Each Exertion spent adds +2 for the rest of the fight."; } },
  { id: "stim", name: "Back-Alley Stim", from: "Black Market", kind: "auto", count: 1, timing: "1 s", target: "downed",
    apply: (s, t) => { t.stab = t.stabMax; t.core = t.coreMax; t.down = false; return `${t.name} is back up with full Core and Stability.`; } },
  { id: "inhib", name: "Vector Score Inhibitor", from: "Black Market", kind: "auto", count: 1, target: "updown",
    apply: (s, dir) => { const j = s.party.jane; j.vector = Math.max(0, Math.min(200, j.vector + (dir === "up" ? 10 : -10))); return `Vector Score ${dir === "up" ? "+" : "−"}10% (now ${j.vector}%).`; } },
  { id: "key", name: "Ghost Key", from: "Black Market", kind: "roleplay", count: 1, target: null,
    apply: () => "Opens any electronic lock once, without a trace. Which lock?" },
  { id: "emp", name: "Citywide EMP", from: "Black Market", kind: "roleplay", count: 1, target: null,
    apply: () => "All electricity in a 5-mile radius is out (the party's phones and gear too) for 1 hour of play clock, or until their timer runs out." },
  { id: "dust", name: "Tracking Dust", from: "Black Market", kind: "roleplay", count: 1, target: "anyone",
    apply: (s, t) => `${t} is tagged: Jane sees where they are for 24 hours.` },
  { id: "loop", name: "Camera Loop", from: "Black Market", kind: "roleplay", count: 1, fake: true, target: null,
    apply: () => "Loops every security camera in one building for 1 hour." },
];

let st;
function reset() {
  st = {
    items: ITEMS.map((it) => ({ ...it, left: it.charges ?? it.count })),
    party: {
      jane: { key: "jane", name: "Jane Doe", stab: 3, stabMax: 8, core: 5, coreMax: 8, ex: 0, exMax: 3, threshold: 10, vector: 35, down: false, hex: true },
      john: { key: "john", name: "John Doe", stab: 0, stabMax: 8, core: 0, coreMax: 8, ex: 2, exMax: 3, threshold: 10, vector: 41, down: true, hex: true },
      sam: { key: "sam", name: "Sam Reyes", stab: 6, stabMax: 8, core: 7, coreMax: 8, ex: 1, exMax: 2, threshold: 10, vector: 52, down: false, hex: false },
    },
    inbox: [], status: "",
  };
  // Each pane: its content (redrawn) plus popups and cards (kept while they show).
  for (const id of ["phone", "gm"]) $(id).innerHTML = '<div class="iu-content"></div><div class="iu-cards"></div>';
  render();
}

// ------------------------------------------------------------- render ---
function render() {
  const j = st.party.jane;
  const usable = st.items.filter((i) => i.left > 0);
  $("phone").querySelector(".iu-content").innerHTML = `<div class="iu-head"><h2>Jane Doe</h2><small>Equipment</small></div>
  <div class="iu-body">
    <div class="iu-vitals"><span>Stability <b>${j.stab}/${j.stabMax}</b></span><span>Core <b>${j.core}/${j.coreMax}</b></span>
      <span>Exertion <b>${j.ex}/${j.exMax}</b></span><span>Vector Score <b>${j.vector}%</b></span></div>
    <div class="iu-status" role="status">${esc(st.status)}</div>
    <div class="iu-sec">Items</div>
    ${usable.map((it) => `<div class="iu-item">${iconHTML(it)}<div class="txt"><b>${esc(it.name)}</b><small>${esc(it.from)} · ${it.charges ? `${it.left} charge${it.left > 1 ? "s" : ""}` : `×${it.left}`}${fight() && it.timing ? ` · ${esc(it.timing)}` : ""}</small></div>
      <button type="button" class="iu-use" data-use="${it.id}">Use</button></div>`).join("") || `<p style="color:#9bb0a2">Nothing left to use.</p>`}
  </div>`;
  const party = Object.values(st.party);
  $("gm").querySelector(".iu-content").innerHTML = `<div class="iu-head"><h2>GM · Party</h2><small>${fight() ? "In a fight" : "Between fights"}</small></div>
  <div class="iu-body">
    <table class="iu-party"><tr><th>PC</th><th>Stability</th><th>Core</th><th>Exertion</th><th>Vector</th></tr>
      ${party.map((p) => `<tr><td>${esc(p.name)}${p.down ? ' <span class="iu-down">down</span>' : ""}</td><td>${p.stab}/${p.stabMax}</td><td>${p.core}/${p.coreMax}</td><td>${p.ex}/${p.exMax}</td><td>${p.vector}%</td></tr>`).join("")}</table>
    <div class="iu-sec">Inbox</div>
    <ul class="iu-inbox">${st.inbox.map((e) => `<li class="${e.undone ? "undone" : ""}"><span class="t">${esc(e.text)} <small>${e.time}</small></span>${e.undone ? "<small>undone</small>" : `<button type="button" data-undo="${e.id}">Undo</button>`}</li>`).join("") || '<li><small>Nothing yet.</small></li>'}</ul>
  </div>`;
}

// The standard card (the same markup and classes as playerui.js openModal /
// confirmBox / showNotice), opened inside one pane.
function modal(pane, html) {
  const layer = document.createElement("div");
  layer.className = "modal-layer";
  layer.innerHTML = html;
  pane.append(layer);
  const close = () => { layer.classList.add("closing"); setTimeout(() => layer.remove(), 180); };
  return { layer, close };
}
function ask(pane, { kicker, title, text, color = "#4ade80", buttons }) {
  return new Promise((resolve) => {
    const { layer, close } = modal(pane, `<div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${esc(title)}">
      <div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}
      <div class="${buttons.length > 2 ? "iu-pick" : "confirm-actions"}">${buttons.map((b, i) => `<button class="menu-btn${b.primary ? " primary" : ""}" data-i="${i}" type="button">${esc(b.label)}</button>`).join("")}</div></div>`);
    layer.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { close(); resolve(buttons[Number(b.dataset.i)].value); }));
  });
}

// The GM's small card: slides in, goes away after a few seconds.
function slideCard(it, title, text) {
  const box = $("gm").querySelector(".iu-cards");
  const card = document.createElement("div");
  card.className = "iu-card";
  card.innerHTML = `${iconHTML(it)}<div><b>${esc(title)}</b><small>${esc(text)}</small></div>`;
  box.append(card);
  sound.uiTone?.(1500, 0.05, 0.03, "sine", 1800);
  setTimeout(() => { card.classList.add("out"); setTimeout(() => card.remove(), 360); }, 5000);
}

// --------------------------------------------------------------- use ---
async function use(id) {
  const it = st.items.find((i) => i.id === id);
  if (!it || it.left < 1) return;
  const phone = $("phone");
  const timing = fight() && it.timing ? ` Takes ${it.timing}${it.timing.includes("/") ? " s" : ""}.` : "";
  const gone = it.charges ? `Uses 1 of ${it.left} charge${it.left > 1 ? "s" : ""}.` : "It's gone after this.";
  const ok = await ask(phone, { kicker: "Use item", title: `Use ${it.name}?`, text: `${gone}${timing}`, buttons: [{ label: "Not now", value: false }, { label: "Use", value: true, primary: true }] });
  if (!ok) return;
  // Who is it for?
  let target = null;
  const party = Object.values(st.party);
  if (it.target === "selfOrAlly" || it.target === "downed") {
    const list = party.filter((p) => p.hex && (it.target === "downed" ? p.down : true));
    if (!list.length) { st.status = "Nobody on your hex needs that."; render(); return; }
    const pick = await ask(phone, { kicker: it.name, title: "Who is it for?", text: it.target === "downed" ? "Someone down on your hex." : "You or an ally on your hex.",
      buttons: [...list.map((p) => ({ label: p.key === "jane" ? "Yourself" : `${p.name}${p.down ? " (down)" : ""}`, value: p.key, primary: true })), { label: "Not now", value: null }] });
    if (!pick) return;
    target = st.party[pick];
  } else if (it.target === "updown") {
    target = await ask(phone, { kicker: it.name, title: "Up or down?", text: "Moves your Vector Score 10%.", buttons: [{ label: "Down 10%", value: "down", primary: true }, { label: "Up 10%", value: "up", primary: true }] });
  } else if (it.target === "anyone") {
    target = await ask(phone, { kicker: it.name, title: "Who do you tag?", text: "Brush it on a person or vehicle.", buttons: [{ label: "John Doe", value: "John Doe", primary: true }, { label: "Sam Reyes", value: "Sam Reyes", primary: true }, { label: "Someone else (tell the GM)", value: "Someone Jane names", primary: true }] });
  }
  const before = structuredClone(st.party);
  it.left -= 1;
  const entry = { id: `e${Date.now()}`, itemId: it.id, before, time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) };
  // A fake: nothing happens, both sides find out.
  if (it.fake) {
    it.fake = false;
    entry.text = `Jane used ${it.name}: counterfeit, nothing happened.`;
    st.inbox.unshift(entry);
    st.status = "";
    render();
    sound.uiTone?.(440, 0.22, 0.12, "sawtooth", 330); setTimeout(() => sound.uiTone?.(247, 0.6, 0.14, "sawtooth", 98), 230);
    ask(phone, { kicker: it.name, title: "This item is counterfeit!", text: "It doesn't work. The dealer got you.", color: "#ff3fa4", buttons: [{ label: "OK", value: true, primary: true }] });
    ask($("gm"), { kicker: "Jane Doe used an item", title: it.name, text: "It was counterfeit: nothing happened.", color: "#ff3fa4", buttons: [{ label: "OK", value: true, primary: true }] });
    return;
  }
  const effect = it.apply(st, target);
  entry.text = `Jane used ${it.name}${target && typeof target === "object" && target.key !== "jane" ? ` on ${target.name}` : ""}. ${effect}`;
  st.inbox.unshift(entry);
  st.status = `Used ${it.name}. ${effect}`;
  sound.blip?.(880);
  render();
  if (it.kind === "roleplay") {
    sound.uiTone?.(660, 0.12, 0.05, "triangle", 880);
    ask($("gm"), { kicker: "Jane Doe used an item", title: it.name, text: effect, buttons: [{ label: "OK", value: true, primary: true }] });
  } else {
    slideCard(it, `Jane used ${it.name}`, effect);
  }
}

// The GM undoes a use (a misclick): the item and everyone's numbers go back.
function undo(id) {
  const e = st.inbox.find((x) => x.id === id);
  if (!e || e.undone) return;
  const it = st.items.find((i) => i.id === e.itemId);
  it.left += 1;
  st.party = e.before;
  e.undone = true;
  st.status = `The GM undid your ${it.name}. You have it back.`;
  render();
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  sound.unlock?.();
  if (b.dataset.use) use(b.dataset.use);
  else if (b.dataset.undo) undo(b.dataset.undo);
});
$("fight").addEventListener("change", () => { document.body.classList.toggle("fight", fight()); render(); });
$("reset").addEventListener("click", reset);
reset();
window.itemUsePreview = { get state() { return st; } };
