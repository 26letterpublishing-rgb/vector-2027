// Quick NPC preview (Jason's note, 2026-12-06: "easier npc add for gm · lvl
// default based on milestone · random name/color/icon chosen but can be
// customized"). Standalone: nothing in Vector uses it.
// - One quick card, used in two places: the Encounter tab (before a fight) and
//   the "+ Fighter" panel (mid-fight: then tap a hex).
// - It opens already filled in: a random name, color and icon, and a Level
//   from the Milestones reached. Each has a 🎲 to reroll, and any can be typed
//   or picked by hand.
// - Level = the NPC's Rating (every Attribute). Every Skill follows it.
//   Defaults (Jason, 2026-12-06): Level +1 every 5 Milestones (from Level 2*, up to 16);
//   Skills +1 every 15 Milestones, the first at 10 (from 1, up to 6): 10, 25, 40, 55...
// - "Also save to the NPC list" keeps it for later; off, it's a one-off*.
import { SPRITES } from "../ui/sprites.js";
import { spriteHTML } from "../ui/sheetview.js";
import { DEFAULT_NPCS, buildNpc } from "../engine/npcs.js";
import { actionTiming, decisionFillSeconds, hpThreshold } from "../engine/rules.js";

const SWATCHES = ["#fb923c", "#f43f5e", "#ef4444", "#facc15", "#a3e635", "#38bdf8", "#a855f7", "#ec4899", "#e2e8f0", "#14b8a6"];
const FIRST = ["Marcus", "Dana", "Rook", "Ivy", "Silas", "Nadia", "Theo", "Juno", "Cass", "Dmitri", "Lena", "Omar", "Priya", "Wade", "Kenji", "Sloane", "Reza", "Mara", "Felix", "Tamsin", "Hugo", "Zara", "Bram", "Esme", "Cole", "Yara", "Gideon", "Noor", "Pike", "Vera"];
const LAST = ["Vance", "Okafor", "Reyes", "Kim", "Novak", "Strand", "Mercer", "Achebe", "Lindqvist", "Doyle", "Petrov", "Haddad", "Cross", "Yamada", "Burke", "Salas", "Quint", "Moreau", "Kowalski", "Graves", "Tan", "Osei", "Hale", "Ivers", "Mbeki", "Roth", "Castell", "Webb", "Sato", "Flint"];

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const levelFor = (ms) => Math.min(16, 2 + Math.floor(ms / 5));
const skillFor = (ms) => Math.min(6, ms < 10 ? 1 : 2 + Math.floor((ms - 10) / 15));

let st;
function fresh() {
  st = {
    ms: Number($("[data-ms-val]")?.textContent) || 0,
    library: DEFAULT_NPCS.map((t) => ({ ...t })),
    // The encounter being set up: library picks + quick ones.
    enc: [{ t: DEFAULT_NPCS[1], n: 2 }],
    party: [{ name: "Jane", sprite: "Night-Shift-Nurse", color: "#14b8a6" }, { name: "John", sprite: "Mechanic", color: "#38bdf8" }],
    // The fight: who's on the map (by hex index).
    map: { 9: { name: "Jane", sprite: "Night-Shift-Nurse", color: "#14b8a6" }, 17: { name: "John", sprite: "Mechanic", color: "#38bdf8" }, 14: { name: "Street Thug 1", sprite: DEFAULT_NPCS[1].sprite, color: DEFAULT_NPCS[1].color } },
    cards: { enc: null, fight: null },
    fightOpen: false,
    armed: null,
    msg: { enc: "", fight: "" },
  };
}

// Names and colors already in use where this card is going.
function usedNames(where) {
  if (where === "enc") return [...st.party.map((p) => p.name), ...st.enc.flatMap((e) => (e.n > 1 ? Array.from({ length: e.n }, (_, i) => `${e.t.name} ${i + 1}`) : [e.t.name]))];
  return Object.values(st.map).map((u) => u.name);
}
function usedColors(where) {
  return where === "enc" ? [...st.party.map((p) => p.color), ...st.enc.map((e) => e.t.color)] : Object.values(st.map).map((u) => u.color);
}
function randomName(where) {
  const used = new Set(usedNames(where));
  for (let i = 0; i < 50; i++) { const n = `${pick(FIRST)} ${pick(LAST)}`; if (!used.has(n)) return n; }
  return `${pick(FIRST)} ${pick(LAST)}`;
}
function randomColor(where) {
  const used = new Set(usedColors(where));
  const free = SWATCHES.filter((c) => !used.has(c));
  return pick(free.length ? free : SWATCHES);
}
function newCard(where) {
  return { name: randomName(where), color: randomColor(where), sprite: pick(SPRITES), level: levelFor(st.ms), skill: skillFor(st.ms), levelSet: false, count: 1, save: false, icons: false };
}

function statsLine(card) {
  const c = buildNpc({ name: card.name || "NPC", sprite: card.sprite, color: card.color, rating: card.level, skill: card.skill }, "preview");
  const p = actionTiming(c, "punch");
  const dice = (() => { const n = {}; for (const d of c.attributes.STR.dice) n[d] = (n[d] || 0) + 1; return Object.entries(n).sort((a, b) => b[0] - a[0]).map(([d, k]) => `${k}d${d}`).join(" + "); })();
  return `Every Attribute ${dice} · Decides in ${decisionFillSeconds(c).toFixed(1)} s · Punch ${p.total.toFixed(1)} s · Threshold ${hpThreshold(c) ?? "—"}`;
}

function cardHTML(where) {
  const k = st.cards[where];
  const taken = new Set(usedColors(where));
  const dflt = levelFor(st.ms);
  const levelNote = k.levelSet ? `<a data-c="level-reset">Back to the Milestone level (${dflt})</a>` : `From ${st.ms} Milestone${st.ms === 1 ? "" : "s"}`;
  return `<div class="qn-card" data-card="${where}" style="--c:${k.color}">
    <div class="qn-who">
      <button type="button" class="qn-face" data-c="icons" title="Change icon" style="--c:${k.color}">${spriteHTML(k.sprite, 52)}</button>
      <div class="qn-name"><input data-c="name" maxlength="32" value="${esc(k.name)}" aria-label="Name"><button type="button" class="qn-dice" data-c="roll-name" title="New random name">🎲</button></div>
      <button type="button" class="qn-dice" data-c="roll-all" title="Reroll name, color and icon">🔀</button>
    </div>
    <div class="qn-grid">
      <span>Level</span>
      <div><span class="qn-step"><button type="button" data-c="level" data-d="-1">−</button><b>${k.level}</b><button type="button" data-c="level" data-d="1">+</button></span> <span class="qn-hint">${levelNote}</span></div>
      <span>Skills</span>
      <div><span class="qn-step"><button type="button" data-c="skill" data-d="-1">−</button><b>${k.skill}</b><button type="button" data-c="skill" data-d="1">+</button></span> <span class="qn-hint">every Skill</span></div>
      <span>Color</span>
      <div class="qn-sw">${SWATCHES.map((c) => `<button type="button" class="${c === k.color ? "on" : ""}${taken.has(c) && c !== k.color ? " taken" : ""}" data-c="color" data-v="${c}" style="--c:${c}" title="${taken.has(c) ? "Already in this fight" : c}"></button>`).join("")}<button type="button" class="qn-dice" data-c="roll-color" title="New random color">🎲</button></div>
      <span>Icon</span>
      <div><button type="button" class="qn-btn" data-c="icons">${k.icons ? "Hide icons" : "Pick an icon"}</button> <button type="button" class="qn-dice" data-c="roll-icon" title="New random icon">🎲</button></div>
      <span>How many</span>
      <div><span class="qn-step"><button type="button" data-c="count" data-d="-1">−</button><b>${k.count}</b><button type="button" data-c="count" data-d="1">+</button></span> <span class="qn-hint">${k.count > 1 ? `${esc(k.name)} 1 … ${k.count}` : ""}</span></div>
    </div>
    ${k.icons ? `<div class="qn-icons">${SPRITES.map((s) => `<button type="button" class="${s === k.sprite ? "on" : ""}" data-c="sprite" data-v="${s}" title="${s.replaceAll("-", " ")}">${spriteHTML(s, 38)}</button>`).join("")}</div>` : ""}
    <div class="qn-stats">${esc(statsLine(k))}</div>
    <div class="qn-actions">
      <label><input type="checkbox" data-c="save" ${k.save ? "checked" : ""}> Also save to the NPC list</label>
      <button type="button" class="qn-btn" data-c="cancel">Cancel</button>
      <button type="button" class="qn-btn go" data-c="add">${where === "enc" ? "Add to this fight" : "Place on the map"}</button>
    </div>
  </div>`;
}

function encHTML() {
  const rows = st.enc.map((e, i) => `<div class="qn-row${e.quick ? " new" : ""}">${spriteHTML(e.t.sprite, 34)}<div class="grow"><b style="color:${e.t.color}">${esc(e.t.name)}</b>${e.quick ? `<span class="qn-tag">${e.saved ? "new · saved" : "one-off"}</span>` : ""}<small>Level ${e.t.rating} · every Skill ${e.t.skill}</small></div>
    <span class="qn-step"><button type="button" data-enc="${i}" data-d="-1">−</button><b>${e.n}</b><button type="button" data-enc="${i}" data-d="1">+</button></span></div>`).join("");
  const lib = st.library.filter((t) => !st.enc.some((e) => e.t.id === t.id)).map((t) => `<button type="button" class="qn-chip" data-lib="${t.id}">${spriteHTML(t.sprite, 24)}${esc(t.name)}</button>`).join("");
  return `<div class="qn-head"><h2>GM · Encounter tab</h2><small>before the fight</small></div>
    <div class="qn-body">
      <div class="qn-sec">Party</div>
      ${st.party.map((p) => `<div class="qn-row">${spriteHTML(p.sprite, 34)}<div class="grow"><b style="color:${p.color}">${p.name}</b><small>PC</small></div>✓</div>`).join("")}
      <div class="qn-sec">NPCs in this fight</div>
      ${rows || `<div class="qn-hint">None yet.</div>`}
      ${st.cards.enc ? cardHTML("enc") : `<button type="button" class="qn-btn ghost" data-quick="enc">＋ Quick NPC</button>`}
      <div class="qn-msg">${esc(st.msg.enc)}</div>
      ${lib ? `<div class="qn-sec">From the NPC list</div><div class="qn-chips">${lib}</div>` : ""}
      <div class="qn-sec">NPC list (${st.library.length} saved)</div>
      <div class="qn-chips">${st.library.map((t) => `<span class="qn-chip">${spriteHTML(t.sprite, 24)}${esc(t.name)}</span>`).join("")}</div>
    </div>`;
}

function fightHTML() {
  const chips = st.library.map((t) => `<button type="button" class="qn-chip${st.armed?.from === t.id ? " on" : ""}" data-fight-lib="${t.id}">${spriteHTML(t.sprite, 24)}${esc(t.name)}</button>`).join("");
  const hexes = Array.from({ length: 24 }, (_, i) => { const u = st.map[i]; return `<div class="qn-hex${st.armed && !u ? " armed" : ""}" data-hex="${i}" title="${u ? esc(u.name) : ""}">${u ? `<span style="filter:drop-shadow(0 0 3px ${u.color})">${spriteHTML(u.sprite, 30)}</span>` : ""}</div>`; }).join("");
  return `<div class="qn-head"><h2>GM · in the fight</h2><small>+ Fighter</small></div>
    <div class="qn-body">
      <button type="button" class="qn-btn" data-fight-open>${st.fightOpen ? "Close" : "+ Fighter"}</button>
      ${st.fightOpen ? `<div class="qn-sec">Add someone</div><div class="qn-chips"><button type="button" class="qn-chip new" data-quick="fight">＋ New NPC</button>${chips}</div>
        ${st.cards.fight ? cardHTML("fight") : ""}` : ""}
      ${st.armed ? `<div class="qn-msg">Tap a hex for <b>${esc(st.armed.queue[0].name)}</b>${st.armed.queue.length > 1 ? ` (${st.armed.queue.length} to place)` : ""}.</div>` : `<div class="qn-msg">${esc(st.msg.fight)}</div>`}
      <div class="qn-map">${hexes}</div>
    </div>`;
}

function render() {
  $("[data-ms-val]").textContent = st.ms;
  $("[data-ms-note]").textContent = `New NPCs start at Level ${levelFor(st.ms)}, Skills ${skillFor(st.ms)}.`;
  const keepName = document.activeElement?.matches?.('[data-c="name"]') ? document.activeElement.closest("[data-card]").dataset.card : null;
  $('[data-pane="enc"]').innerHTML = encHTML();
  $('[data-pane="fight"]').innerHTML = fightHTML();
  if (keepName) { const i = $(`[data-card="${keepName}"] [data-c="name"]`); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

// The card's NPC as a library template.
const asTemplate = (k) => ({ id: `npc${Date.now().toString(36)}${Math.floor(Math.random() * 99)}`, name: k.name.trim() || "NPC", sprite: k.sprite, color: k.color, rating: k.level, skill: k.skill });

function onCard(where, el, ev) {
  const k = st.cards[where];
  const c = el.dataset.c;
  if (ev.type === "input" && c === "name") { k.name = el.value; const s = el.closest("[data-card]").querySelector(".qn-stats"); return; }
  if (c === "save") { k.save = el.checked; return; }
  if (c === "roll-name") k.name = randomName(where);
  else if (c === "roll-color") k.color = randomColor(where);
  else if (c === "roll-icon") k.sprite = pick(SPRITES);
  else if (c === "roll-all") Object.assign(k, { name: randomName(where), color: randomColor(where), sprite: pick(SPRITES) });
  else if (c === "color") k.color = el.dataset.v;
  else if (c === "sprite") { k.sprite = el.dataset.v; k.icons = false; }
  else if (c === "icons") k.icons = !k.icons;
  else if (c === "level") { k.level = Math.max(1, Math.min(16, k.level + Number(el.dataset.d))); k.levelSet = k.level !== levelFor(st.ms); }
  else if (c === "level-reset") { k.level = levelFor(st.ms); k.levelSet = false; }
  else if (c === "skill") k.skill = Math.max(0, Math.min(6, k.skill + Number(el.dataset.d)));
  else if (c === "count") k.count = Math.max(1, Math.min(12, k.count + Number(el.dataset.d)));
  else if (c === "cancel") st.cards[where] = null;
  else if (c === "add") {
    if (!k.name.trim()) k.name = randomName(where);
    const t = asTemplate(k);
    if (k.save) st.library.push(t);
    if (where === "enc") {
      st.enc.push({ t, n: k.count, quick: true, saved: k.save });
      st.msg.enc = `${t.name}${k.count > 1 ? ` ×${k.count}` : ""} added${k.save ? ", and saved to the NPC list" : ""}.`;
    } else {
      const queue = Array.from({ length: k.count }, (_, i) => ({ name: k.count > 1 ? `${t.name} ${i + 1}` : t.name, sprite: t.sprite, color: t.color }));
      st.armed = { from: null, queue };
      st.msg.fight = k.save ? `${t.name} saved to the NPC list.` : "";
    }
    st.cards[where] = null;
  }
  render();
}

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("button, a, [data-hex], input[type=checkbox]");
  if (!el) return;
  if (el.dataset.ms) { st.ms = Math.max(0, Math.min(99, st.ms + Number(el.dataset.ms))); for (const w of ["enc", "fight"]) { const k = st.cards[w]; if (k && !k.levelSet) { k.level = levelFor(st.ms); k.skill = skillFor(st.ms); } } return render(); }
  if (el.matches("[data-reset]")) { fresh(); return render(); }
  const card = el.closest("[data-card]");
  if (card && el.dataset.c) return onCard(card.dataset.card, el, ev);
  if (el.dataset.quick) { st.cards[el.dataset.quick] = newCard(el.dataset.quick); st.armed = null; return render(); }
  if (el.dataset.enc != null && el.dataset.d) { const e = st.enc[Number(el.dataset.enc)]; e.n += Number(el.dataset.d); if (e.n <= 0) st.enc.splice(Number(el.dataset.enc), 1); e.n = Math.min(12, e.n); return render(); }
  if (el.dataset.lib) { st.enc.push({ t: st.library.find((t) => t.id === el.dataset.lib), n: 1 }); return render(); }
  if (el.matches("[data-fight-open]")) { st.fightOpen = !st.fightOpen; st.cards.fight = null; st.armed = null; return render(); }
  if (el.dataset.fightLib) {
    const t = st.library.find((x) => x.id === el.dataset.fightLib);
    const n = Object.values(st.map).filter((u) => u.name.startsWith(t.name)).length + 1;
    st.cards.fight = null;
    st.armed = { from: t.id, queue: [{ name: `${t.name} ${n}`, sprite: t.sprite, color: t.color }] };
    return render();
  }
  if (el.dataset.hex != null && st.armed && !st.map[el.dataset.hex]) {
    const u = st.armed.queue.shift();
    st.map[el.dataset.hex] = u;
    st.msg.fight = `${u.name} joins the fight.`;
    if (!st.armed.queue.length) { st.armed = null; st.fightOpen = false; }
    return render();
  }
});
document.addEventListener("input", (ev) => {
  const card = ev.target.closest("[data-card]");
  if (card && ev.target.dataset.c === "name") st.cards[card.dataset.card].name = ev.target.value;
});
document.addEventListener("change", (ev) => {
  const card = ev.target.closest("[data-card]");
  if (card && ev.target.dataset.c === "save") st.cards[card.dataset.card].save = ev.target.checked;
});

fresh();
render();
