// The GM's campaign setup screens (engine/roomsetup.js), shown the first
// time a room is created, before anything else. Jason (2026-11-30): locked
// once confirmed; the last screen shows every answer and asks "Is this
// correct?".
import { BACKSTORY_MODES, MEETUPS, newSetup, cleanSetup, setupError, startingGearItems, SETUP_LIMITS, ORG_QUESTION, ORG_EXAMPLE } from "../engine/roomsetup.js";
import { PLAYABLE_RACES } from "../engine/creation.js";
import { nameChoices, timeLabel, ORG_SUGGESTIONS } from "../engine/backstory.js";
import { MONTHS } from "../engine/playclock.js";
import { escapeHtml } from "./history.js";

const PAGES = ["Story", "Races", "Meeting", "Names", "Session 1", "Gear", "Bonuses", "Review"];
const usesStory = (d) => d.backstory !== "unused";
// Pages skipped when there are no backstory questions.
const skipped = (d, i) => !usesStory(d) && (i === 2 || i === 3);

function state(ui) {
  ui.setup ||= { draft: newSetup(), page: 0, names: null };
  return ui.setup;
}
const meetupOf = (id) => MEETUPS.find((m) => m.id === id);
const fmtDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

function pageError(d, page) {
  if (page === 1 && !d.races.length) return "Allow at least one Race.";
  if (page === 2 && !d.meetup) return "Choose how the party meets.";
  if (page === 3 && !d.org) return ORG_QUESTION[d.meetup];
  if (page === 3 && !d.recruiter) return d.meetup === "kizmet" ? "Name the app's AI." : "Name the recruiter.";
  if (page === 4 && usesStory(d) && !d.location) return "Where is the first meeting?";
  return null;
}

function reviewRows(d) {
  const gear = d.gear.map((id) => startingGearItems().find((i) => i.id === id)?.name).filter(Boolean);
  const rows = [
    ["Backstory questions", BACKSTORY_MODES.find((m) => m.id === d.backstory).label, 0],
    ["Races players can choose", d.races.join(", "), 1],
  ];
  if (usesStory(d)) {
    rows.push(["How the party meets", meetupOf(d.meetup)?.label || "", 2]);
    rows.push([{ debt: "The extraction program", blackmarket: "The rogue Vector group", agency: "The recruitment agency", corporate: "The corporation", kizmet: "The AI's source" }[d.meetup], d.org, 3]);
    rows.push([d.meetup === "kizmet" ? "The app's AI" : "The recruiter", d.recruiter, 3]);
  }
  rows.push(["First meeting", `${d.location ? `${d.location}, ` : ""}${fmtDate(d.date)} at ${timeLabel(d.time)}`, 4]);
  rows.push(["Starting Karma", String(d.karma), 5]);
  rows.push(["Starting gear", gear.length ? gear.join(", ") : "None", 5]);
  rows.push(["Bonus XP", String(d.xp), 6]);
  rows.push(["Bonus Reverence", String(d.reverence), 6]);
  return rows;
}

export function setupHTML(ui) {
  const s = state(ui);
  const d = s.draft;
  const p = s.page;
  const dots = PAGES.map((name, i) => (skipped(d, i) ? "" : `<span class="${i === p ? "on" : i < p ? "done" : ""}">${name}</span>`)).join("");
  let body = "";
  if (p === 0) {
    body = `<h1>Set up your campaign</h1>
      <p class="fine">A few questions before anyone joins. <b>These can't be changed later</b>, because they shape how players make their characters.</p>
      <h2>How are backstory questions handled?</h2>
      <div class="choice-grid">${BACKSTORY_MODES.map((m) => `<button type="button" class="choice ${d.backstory === m.id ? "on" : ""}" data-su-mode="${m.id}">${m.label}${m.id === "mandatory" ? " <small>(suggested)</small>" : ""}<small class="choice-sub">${escapeHtml(m.text)}</small></button>`).join("")}</div>`;
  } else if (p === 1) {
    body = `<h1>Which Races can players choose?</h1>
      <div class="choice-grid">${PLAYABLE_RACES.map((r) => `<button type="button" class="choice ${d.races.includes(r) ? "on" : ""}" data-su-race="${escapeHtml(r)}">${d.races.includes(r) ? "✓ " : ""}${escapeHtml(r)}</button>`).join("")}</div>`;
  } else if (p === 2) {
    body = `<h1>How does the party meet?</h1>
      <p class="fine">Tap one to choose it and read about it.</p>
      <div class="su-meetups">${MEETUPS.map((m) => {
        const open = d.meetup === m.id;
        return `<button type="button" class="choice su-meetup ${open ? "on open" : ""}" data-su-meetup="${m.id}"><b>${open ? "✓ " : ""}${escapeHtml(m.label)}</b>${open ? `<small class="choice-sub">${escapeHtml(m.text)}</small>` : ""}</button>`;
      }).join("")}</div>`;
  } else if (p === 3) {
    const ai = d.meetup === "kizmet";
    s.names ||= nameChoices(d.meetup);
    body = `<h1>${escapeHtml(ORG_QUESTION[d.meetup].replace(/\.$/, ""))}</h1>
      <div class="su-names">${(ORG_SUGGESTIONS[d.meetup] || []).map((n) => `<button type="button" class="choice ${d.org === n ? "on" : ""}" data-su-org="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join("")}</div>
      <label class="field">Or type a name<input data-su-text="org" maxlength="${SETUP_LIMITS.text}" value="${escapeHtml(d.org)}" placeholder="${escapeHtml(ORG_EXAMPLE[d.meetup] || "")}"></label>
      <h1 style="margin-top:22px">${ai ? "Name the app's AI" : "Name the recruiter"}</h1>
      <p class="fine">${ai ? "The Network's AI that brings everyone in." : "The NPC who brings everyone together."} Pick one, roll for more, or type your own.</p>
      <div class="su-names">${s.names.map((n) => `<button type="button" class="choice ${d.recruiter === n ? "on" : ""}" data-su-name="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join("")}
        <button type="button" class="mini-btn" data-su-reroll>🎲 6 more</button></div>
      <label class="field">Or type a name<input data-su-text="recruiter" maxlength="${SETUP_LIMITS.text}" value="${escapeHtml(d.recruiter)}" placeholder="${ai ? "e.g. ORACLE-7" : "e.g. Vash Okoro"}"></label>`;
  } else if (p === 4) {
    const [y, m, day] = d.date.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const hours = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
    body = `<h1>Session 1</h1>
      ${usesStory(d) ? `<label class="field">Where is the first meeting?<input data-su-text="location" maxlength="${SETUP_LIMITS.text}" value="${escapeHtml(d.location)}" placeholder="e.g. Pier 9, or The Lamplight Diner"></label>` : `<label class="field">Where does session 1 start? <small>optional</small><input data-su-text="location" maxlength="${SETUP_LIMITS.text}" value="${escapeHtml(d.location)}" placeholder="e.g. Pier 9"></label>`}
      <div class="field-label">The date of session 1 <small>also the play clock's start date</small></div>
      <div class="birthday-row su-date">
        <select data-su-date="d" aria-label="Day">${Array.from({ length: days }, (_, i) => `<option value="${i + 1}" ${day === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select>
        <select data-su-date="m" aria-label="Month">${MONTHS.map((name, i) => `<option value="${i + 1}" ${m === i + 1 ? "selected" : ""}>${name}</option>`).join("")}</select>
        <input data-su-date="y" type="number" min="1900" max="9999" value="${y}" aria-label="Year">
      </div>
      <div class="field-label">Time</div>
      <div class="birthday-row"><select data-su-time aria-label="Time">${hours.map((t) => `<option value="${t}" ${d.time === t ? "selected" : ""}>${timeLabel(t)}</option>`).join("")}</select></div>`;
  } else if (p === 5) {
    const items = startingGearItems();
    const cats = [...new Set(items.map((i) => i.category))];
    body = `<h1>Starting Karma and gear</h1>
      <label class="field">Starting Karma<input data-su-num="karma" type="number" min="0" max="${SETUP_LIMITS.karma}" value="${d.karma}"></label>
      <div class="field-label">Starting gear <small>Tier 1 Cart Mart items. Every new character gets one of each ticked item.</small></div>
      <div class="su-gear">${cats.map((cat) => {
        const list = items.filter((i) => i.category === cat);
        const n = list.filter((i) => d.gear.includes(i.id)).length;
        return `<details ${n ? "open" : ""}><summary>${escapeHtml(cat)}${n ? ` <b>${n} ticked</b>` : ""}</summary>${list.map((i) => `<label class="su-item"><input type="checkbox" data-su-gear="${i.id}" ${d.gear.includes(i.id) ? "checked" : ""}><span>${escapeHtml(i.name)}</span><small>${i.price} Karma</small></label>`).join("")}</details>`;
      }).join("")}</div>`;
  } else if (p === 6) {
    body = `<h1>Bonus XP and Reverence</h1>
      <p class="fine">Extra at the start, for every character. None is suggested.</p>
      <label class="field">Bonus XP<input data-su-num="xp" type="number" min="0" max="${SETUP_LIMITS.xp}" value="${d.xp}"></label>
      <label class="field">Bonus Reverence <small>up to ${SETUP_LIMITS.reverence}</small><input data-su-num="reverence" type="number" min="0" max="${SETUP_LIMITS.reverence}" value="${d.reverence}"></label>`;
  } else {
    body = `<h1>Is this correct?</h1>
      <p class="fine">Once you confirm, <b>these can't be changed</b> for this campaign. Tap a line to change it now.</p>
      <div class="su-review">${reviewRows(d).map(([label, value, page]) => `<button type="button" class="su-row" data-su-goto="${page}"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></button>`).join("")}</div>`;
  }
  const err = p < 7 ? pageError(d, p) : setupError(cleanSetup(d));
  const next = p < 7
    ? `<button class="menu-btn primary" type="button" data-su-next ${err ? "disabled" : ""}>Next</button>`
    : `<button class="menu-btn primary" type="button" data-su-confirm ${err ? "disabled" : ""}>Yes, this is correct</button>`;
  return `<section class="panel-screen narrow fade-in su-screen">
    <div class="screen-top"><button class="back-link" data-go="title" type="button">‹ Menu</button><span class="status-pill">room ${escapeHtml(ui.host.code)}</span></div>
    <div class="steps">${dots}</div>
    <div class="wizard-body">${body}</div>
    <div class="menu-msg">${escapeHtml(s.message || "")}</div>
    <div class="wizard-nav">${p ? `<button class="menu-btn" type="button" data-su-back>${p === 7 ? "No, go back" : "Back"}</button>` : ""}${next}</div>
  </section>`;
}

export function bindSetup(root, ui, { render }) {
  const s = state(ui);
  const d = s.draft;
  const redraw = (keepScroll = true) => { const y = window.scrollY; render(); if (keepScroll) window.scrollTo({ top: y }); };
  const step = (dir) => {
    let p = s.page + dir;
    while (skipped(d, p)) p += dir;
    s.page = Math.max(0, Math.min(7, p));
    s.message = "";
    render();
    window.scrollTo({ top: 0 });
  };
  const refreshNext = () => { const b = root.querySelector("[data-su-next]"); if (b) b.disabled = Boolean(pageError(d, s.page)); };
  root.querySelectorAll("[data-su-mode]").forEach((b) => b.addEventListener("click", () => { d.backstory = b.dataset.suMode; redraw(); }));
  root.querySelectorAll("[data-su-race]").forEach((b) => b.addEventListener("click", () => {
    const r = b.dataset.suRace;
    d.races = d.races.includes(r) ? d.races.filter((x) => x !== r) : PLAYABLE_RACES.filter((x) => x === r || d.races.includes(x));
    redraw();
  }));
  root.querySelectorAll("[data-su-meetup]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.suMeetup;
    // A different start needs a name from its own list (people vs AIs).
    if (d.meetup !== id && (d.meetup === "kizmet") !== (id === "kizmet")) { d.recruiter = ""; s.names = null; }
    if (d.meetup !== id) d.org = "";
    d.meetup = id;
    redraw();
  }));
  root.querySelectorAll("[data-su-name]").forEach((b) => b.addEventListener("click", () => { d.recruiter = b.dataset.suName; redraw(); }));
  root.querySelectorAll("[data-su-org]").forEach((b) => b.addEventListener("click", () => { d.org = b.dataset.suOrg; redraw(); }));
  root.querySelector("[data-su-reroll]")?.addEventListener("click", () => { s.names = nameChoices(d.meetup); redraw(); });
  root.querySelectorAll("[data-su-text]").forEach((input) => input.addEventListener("input", () => {
    d[input.dataset.suText] = input.value.replace(/[<>]/g, "").slice(0, SETUP_LIMITS.text).trimStart();
    root.querySelectorAll("[data-su-name]").forEach((b) => b.classList.toggle("on", b.dataset.suName === d.recruiter));
    root.querySelectorAll("[data-su-org]").forEach((b) => b.classList.toggle("on", b.dataset.suOrg === d.org));
    refreshNext();
  }));
  const setDate = () => {
    const y = Math.max(1900, Math.min(9999, Math.floor(Number(root.querySelector('[data-su-date="y"]').value) || 2081)));
    const m = Number(root.querySelector('[data-su-date="m"]').value);
    const max = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Math.min(Number(root.querySelector('[data-su-date="d"]').value), max);
    d.date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (root.querySelector('[data-su-date="d"]').options.length !== max) redraw();
  };
  root.querySelectorAll("[data-su-date]").forEach((el) => el.addEventListener("change", setDate));
  root.querySelector("[data-su-time]")?.addEventListener("change", (e) => { d.time = e.target.value; });
  root.querySelectorAll("[data-su-num]").forEach((input) => input.addEventListener("input", () => {
    const key = input.dataset.suNum;
    d[key] = Math.max(0, Math.min(SETUP_LIMITS[key], Math.floor(Number(input.value) || 0)));
  }));
  root.querySelectorAll("[data-su-num]").forEach((input) => input.addEventListener("change", () => { input.value = d[input.dataset.suNum]; }));
  root.querySelectorAll("[data-su-gear]").forEach((box) => box.addEventListener("change", () => {
    const id = box.dataset.suGear;
    d.gear = box.checked ? [...new Set([...d.gear, id])] : d.gear.filter((x) => x !== id);
    const sum = box.closest("details")?.querySelector("summary");
    if (sum) {
      const n = [...box.closest("details").querySelectorAll("[data-su-gear]")].filter((x) => x.checked).length;
      sum.innerHTML = `${escapeHtml(sum.firstChild.textContent.trim())}${n ? ` <b>${n} ticked</b>` : ""}`;
    }
  }));
  root.querySelectorAll("[data-su-goto]").forEach((b) => b.addEventListener("click", () => { s.page = Number(b.dataset.suGoto); render(); window.scrollTo({ top: 0 }); }));
  root.querySelector("[data-su-next]")?.addEventListener("click", () => { if (!pageError(d, s.page)) step(1); });
  root.querySelector("[data-su-back]")?.addEventListener("click", () => step(-1));
  root.querySelector("[data-su-confirm]")?.addEventListener("click", () => {
    const error = ui.host.confirmSetup(d);
    if (error) { s.message = error; render(); return; }
    ui.setup = null;
    render();
  });
}
