// The GM's Story Console (Jason, 2026-11-29: Spaceship Architect's Script
// tab, Keywords and Quick Check, without SA's ship content or switches).
// The data and its rules live in engine/story.js; this file draws the Script
// tab and the floating Quick Check panel and wires their buttons. Everything
// goes through ui.host (LobbyHost): its story is saved per room and in
// campaign files.
import { ATTRIBUTES, ATTRIBUTE_NAMES, EVERY_SKILL, SECRET_SKILLS } from "./engine/config.js";
import { pickableSkills } from "./engine/secretballs.js";
import { escapeHtml } from "./ui/history.js";
import { downloadJSON, pickJSONFile } from "./ui/printsheet.js";
import { keywordName, defaultDifficulty, scriptPieces, checkChip, keywordChip, findKeyword, STORY_LIMITS, EFFECT_KINDS, EFFECT_NAMES, EFFECT_SLOTS, AMOUNT_KINDS, NO_EFFECT, cleanEffects, activeEffects, effectText, storyFile, storyFileName, readStoryFile, mergeStory, moveSentMarks, renameKeywordChips, isFileKeyword, FILE_KEYWORD_TYPES, FILE_KEYWORD_NAMES, switchChip } from "./engine/story.js";
import { isSwitchOn, switchName } from "./engine/switches.js";
import { switchDatalist, switchLine, bindSwitchLines, switchBarHTML, switchOffPopup, SWITCH_LIST_ID } from "./ui/switchui.js";
import { openFileKeyword } from "./gmkeywordfiles.js";
import { clearDrafts } from "./ui/drafts.js";
import { doubleTap } from "./ui/doubletap.js";

const attrOptions = (sel) => [...ATTRIBUTES, "NUL"].map((a) => `<option value="${a}" ${a === sel ? "selected" : ""}>${a} · ${ATTRIBUTE_NAMES[a]}</option>`).join("");
const skillOptions = (sel, h) => `<option value="">No Skill</option>${pickableSkills(EVERY_SKILL, Object.values(SECRET_SKILLS), Object.values(h?.characters || {}), sel).map((s) => `<option ${s === sel ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}`;
const checkText = (k) => `${k.attr}${k.skill ? ` + ${escapeHtml(k.skill)}` : ""}${k.dc ? ` vs ${k.dc}` : " (open)"}`;
// What a Keyword's success does: "1 XP · turns on VAN SPOTTED" (both ON SUCCESS effects).
const successText = (k) => activeEffects(k).map(effectText).join(" · ") || EFFECT_NAMES.none;
const party = (ui) => Object.entries(ui.host.characters || {}).map(([pid, c]) => ({ pid, c }));

function chapterOf(story) {
  return story.chapters.find((c) => c.id === story.active) || story.chapters[0];
}

// A Keyword row's switch note (engine/switches.js).
const swTags = (k) => `${k.onIf ? ` · <span class="sw-tag">only if ${escapeHtml(k.onIf)}</span>` : ""}`;
// One ON SUCCESS dropdown (Jason, 2026-12-14: two of them, "No Effect" to start) and the box its choice needs.
function effectBox(e, i) {
  const at = (f) => `data-fx="${i}" data-f="${f}"`;
  let extra = "";
  if (AMOUNT_KINDS.includes(e.kind)) extra = `<label class="field">Amount<input ${at("amount")} type="number" min="1" max="999999" value="${e.amount || 1}"></label>`;
  else if (e.kind === "message") extra = `<label class="field">Message<input ${at("text")} maxlength="400" value="${escapeHtml(e.text || "")}" placeholder="e.g. You notice the crown is a fake."></label>`;
  else if (e.kind === "Item" || e.kind === "Award") extra = `<label class="field">${e.kind}'s name<input ${at("text")} maxlength="80" value="${escapeHtml(e.text || "")}" placeholder="${e.kind === "Item" ? "e.g. Burner phone" : "e.g. Sharp Eyes"}"></label>`;
  else if (e.kind === "switch") extra = `<label class="field">Switch <small>required</small><span class="kw-fx-sw">turn <select ${at("to")} aria-label="On or off"><option value="on" ${e.to !== "off" ? "selected" : ""}>on</option><option value="off" ${e.to === "off" ? "selected" : ""}>off</option></select><input ${at("name")} type="text" list="${SWITCH_LIST_ID}" maxlength="40" value="${escapeHtml(e.name || "")}" placeholder="SWITCH NAME" aria-label="Switch name" required></span></label>`;
  else if (e.kind === "milestone") extra = `<small class="fine">They choose from three Abilities or the XP, like Milestone Complete, just for them.</small>`;
  return `<div class="kw-fx ${e.kind !== "none" ? "on" : ""}"><label class="field">On success ${i + 1}<select ${at("kind")} data-kw-redraw>${EFFECT_KINDS.map((k) => `<option value="${k}" ${e.kind === k ? "selected" : ""}>${EFFECT_NAMES[k]}</option>`).join("")}</select></label>${extra}</div>`;
}

// ------------------------------------------------------------ Script tab ---
export function scriptHTML(ui, g) {
  const h = ui.host;
  const story = h.story;
  const ch = chapterOf(story);
  g.story ||= { mode: "run", to: "all", kwEdit: null };
  const st = g.story;
  const tabs = story.chapters.map((c) => `<button type="button" class="story-ch ${c.id === ch.id ? "on" : ""}" data-ch="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`).join("");
  const to = `<label class="story-to">Send to <select data-story-to><option value="all">All PCs</option>${party(ui).map(({ pid, c }) => `<option value="${pid}" ${st.to === pid ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select></label>`;
  // Run: the chapter as text with clickable check chips.
  const run = () => {
    const pieces = scriptPieces(ch);
    if (!ch.text.trim()) return `<p class="fine">This chapter is empty. Switch to <b>Write</b> to add your notes and checks.</p>`;
    return `<div class="story-run">${pieces.map((p) => {
      if (!p.chip) return `<span class="${p.bad ? "story-bad" : ""}">${escapeHtml(p.text)}</span>`;
      const sent = story.sent[p.key];
      // A switch chip is a toggle: clicking it flips the switch.
      if (p.chip.type === "switch") { const on = isSwitchOn(story, p.chip.name); return `<button type="button" role="switch" aria-checked="${on}" class="story-chip switch ${on ? "on" : ""}" data-chip="${p.key}" title="Click to turn it ${on ? "off" : "on"}"><span class="sw-knob" aria-hidden="true"></span>${escapeHtml(p.chip.name)}</button>`; }
      if (p.chip.type === "keyword") {
        const kw = findKeyword(story, p.chip.keyword);
        const wait = kw?.onIf && !isSwitchOn(story, kw.onIf) ? ` waiting" data-wait="${escapeHtml(kw.onIf)}` : "";
        if (isFileKeyword(kw)) return `<button type="button" class="story-chip keyword file ${sent ? "sent" : ""}${wait}" data-chip="${p.key}" title="${escapeHtml(kw.keyword)}: ${kw.type === "picture" ? "sends" : "loads"} ${escapeHtml(FILE_KEYWORD_NAMES[kw.type])} file">📂 ${escapeHtml(kw.keyword)}${sent ? " ✓" : ""}</button>`;
        return `<button type="button" class="story-chip keyword ${sent ? "sent" : ""} ${kw ? "" : "missing"}${wait}" data-chip="${p.key}" title="${kw ? `${escapeHtml(kw.keyword)}: ${checkText(kw)}, on success: ${escapeHtml(successText(kw))}` : "No Keyword with that name yet"}">🔑 ${escapeHtml(p.chip.keyword)}${kw ? ` · ${checkText(kw)}` : " · missing"}${sent ? " ✓" : ""}</button>`;
      }
      return `<button type="button" class="story-chip ${sent ? "sent" : ""}" data-chip="${p.key}">🎲 ${checkText(p.chip)}${sent ? " ✓" : ""}</button>`;
    }).join("")}</div>`;
  };
  // Write: the editor, plus builders that insert chips where the cursor is.
  const write = `<textarea class="story-text" data-story-text data-keep="story-text" rows="16" maxlength="${STORY_LIMITS.text}" placeholder="Your notes for this chapter. Checks go between double colons, like ::PER + Awareness / 14::">${escapeHtml(ch.text)}</textarea>
    <div class="story-insert">
      <select data-ins="attr" aria-label="Attribute">${attrOptions(st.insAttr || "PER")}</select>
      <select data-ins="skill" aria-label="Skill">${skillOptions(st.insSkill || "", ui.host)}</select>
      <input data-ins="dc" type="number" min="0" max="9999" value="${st.insDc ?? 12}" aria-label="Difficulty" title="Difficulty (0 = open roll)">
      <button type="button" class="mini-btn go" data-insert-check>Insert check</button>
      ${story.keywords.length ? `<select data-ins="kw" aria-label="Keyword">${story.keywords.map((k) => `<option value="${escapeHtml(k.keyword)}">${isFileKeyword(k) ? "📂" : "🔑"} ${escapeHtml(k.keyword)}</option>`).join("")}</select><button type="button" class="mini-btn go" data-insert-keyword>Insert Keyword</button>` : ""}
      <input data-ins="sw" type="text" maxlength="40" list="vector-switch-names" placeholder="SWITCH NAME" aria-label="Switch name" style="width:150px;text-transform:uppercase"><button type="button" class="mini-btn go" data-insert-switch>Insert switch</button>
    </div>
    <small class="fine">Checks look like <code>::PER + Awareness / 14::</code> (Attribute, optional Skill, optional Difficulty). Keywords look like <code>::Keyword:VAULT::</code>. Switches look like <code>::Switch:DOCK BURNED::</code>. Switch to <b>Run</b> to click them during play.</small>`;
  // Keywords: saved checks with up to two effects on success.
  const editing = st.kwEdit ? story.keywords.find((k) => k.id === st.kwEdit) : null;
  const kw = st.kwDraft || editing || { keyword: "", does: "check", attr: "PER", skill: "", dc: 12, effects: [{ ...NO_EFFECT }, { ...NO_EFFECT }], type: "chain", file: "", note: "" };
  const fileKw = kw.does === "file";
  const fx = Array.isArray(kw.effects) && kw.effects.length === EFFECT_SLOTS ? kw.effects : cleanEffects(kw);
  const kwRows = story.keywords.map((k) => isFileKeyword(k) ? `<div class="check-row"><span><b>📂 ${escapeHtml(k.keyword)}</b><small>${k.type === "picture" ? "Sends" : "Loads"}: ${FILE_KEYWORD_NAMES[k.type]}${k.file ? ` · ${escapeHtml(k.file)}` : ""}${k.note ? ` · "${escapeHtml(k.note.slice(0, 60))}"` : ""}${swTags(k)}</small></span>
    <span class="roster-actions"><button type="button" class="mini-btn go" data-kw-file="${k.id}">${k.type === "picture" ? "Send" : "Load"}</button><button type="button" class="mini-btn" data-kw-edit="${k.id}">Edit</button><button type="button" class="mini-btn warn" data-kw-del="${k.id}">Delete</button></span></div>` : `<div class="check-row"><span><b>🔑 ${escapeHtml(k.keyword)}</b> · ${checkText(k)}<small>Success: ${escapeHtml(successText(k))}${swTags(k)}</small></span>
    <span class="roster-actions"><button type="button" class="mini-btn go" data-kw-send="${k.id}">Send</button><button type="button" class="mini-btn" data-kw-edit="${k.id}">Edit</button><button type="button" class="mini-btn warn" data-kw-del="${k.id}">Delete</button></span></div>`).join("");
  return `<div class="gm-panel">
    <section class="tool-card story-console"><h2>Story Console <span class="count">${story.chapters.length} chapter${story.chapters.length === 1 ? "" : "s"}</span></h2>
      <div class="story-bar">${tabs}<button type="button" class="mini-btn" data-ch-add>+ Chapter</button></div>
      <div class="story-tools">
        <div class="seg"><button type="button" class="${st.mode === "write" ? "on" : ""}" data-story-mode="write">Write</button><button type="button" class="${st.mode === "run" ? "on" : ""}" data-story-mode="run">Run</button></div>
        ${to}
        <span class="story-ch-tools"><button type="button" class="mini-btn" data-ch-rename>Rename</button><button type="button" class="mini-btn warn" data-ch-delete ${story.chapters.length < 2 ? "disabled" : ""}>Delete chapter</button></span>
      </div>
      ${st.mode === "write" ? write : run()}
      ${switchBarHTML(story, h.net)}${switchDatalist(story, h.net)}
      <div class="story-files"><button type="button" class="mini-btn" data-story-save>Save story to file</button><button type="button" class="mini-btn" data-story-load>Load story from file…</button>${Object.keys(story.sent).length ? `<button type="button" class="mini-btn" data-story-unsend>Unmark sent checks</button>` : ""}
        <small class="fine">Story files hold your chapters and Keywords, to prep adventures ahead or reuse them. Loading one adds its chapters to this story. Your story is also saved in campaign files.</small></div>
      <label class="story-ghost fine" style="display:block;margin-top:8px"><input type="checkbox" data-ghost-chapter ${h.ghostChapterOn ? "checked" : ""}> Ghost Eyes: a hallucination can show your <b>next chapter's title</b> on a Ghost-Eyed player's Cart Mart banner</label>
    </section>
    <section class="tool-card"><h2>Keywords <span class="count">checks and files</span></h2>
      <p class="fine">A Keyword is a check: whoever beats its Difficulty gets up to two effects (a private message, XP, Karma, Reverence, an Item or Award, a Milestone, or a switch turned on or off). Failing gets nothing. Or it loads a file when you click it: a Network chain, an encounter or story chapters, or sends a picture or PDF. Put it in your script as <code>::Keyword:NAME::</code> or use it from here.</p>
      ${kwRows ? `<div class="check-list">${kwRows}</div>` : ""}
      <div class="form-grid">
        <label class="field">Keyword<input data-kw="keyword" maxlength="${STORY_LIMITS.name}" value="${escapeHtml(kw.keyword)}" placeholder="e.g. SPOT CROWN"></label>
        <label class="field">Clicking it<select data-kw="does" data-kw-redraw><option value="check" ${fileKw ? "" : "selected"}>Sends a check</option><option value="file" ${fileKw ? "selected" : ""}>Opens a file</option></select></label>
      ${fileKw ? `<label class="field">File type<select data-kw="type" data-kw-redraw>${FILE_KEYWORD_TYPES.map((t) => `<option value="${t}" ${kw.type === t ? "selected" : ""}>${FILE_KEYWORD_NAMES[t]}</option>`).join("")}</select></label>
      </div>
      <label class="field">File name <small>a reminder of which file to pick</small><input data-kw="file" maxlength="180" value="${escapeHtml(kw.file || "")}" placeholder="${kw.type === "picture" ? "e.g. floor-plan.png" : kw.type === "encounter" ? "e.g. Loading Dock (Vector encounter).json" : kw.type === "story" ? "e.g. vector-story-act-two.vector-story.json" : "e.g. Courier Job (Vector chain).json"}"></label>
      <label class="field">Note to yourself <small>shown in the popup (optional)</small><input data-kw="note" maxlength="200" value="${escapeHtml(kw.note || "")}" placeholder="e.g. Only if they didn't call the police."></label>
      <div class="form-grid" hidden>` : ""}
        <label class="field" ${fileKw ? "hidden" : ""}>Attribute<select data-kw="attr">${attrOptions(kw.attr)}</select></label>
        <label class="field">Skill<select data-kw="skill">${skillOptions(kw.skill, ui.host)}</select></label>
        <label class="field">Difficulty<input data-kw="dc" type="number" min="1" max="9999" value="${kw.dc || 12}"></label>
      </div>
      ${fileKw ? "" : `<div class="kw-effects">${fx.map(effectBox).join("")}</div>`}
      ${switchLine({ label: "Only if switch", on: kw.onIfOn ?? Boolean(kw.onIf), name: kw.onIf, check: 'data-kw-sw="onIf"', nameAttr: 'data-kw="onIf"' })}
      <div class="roster-actions"><button type="button" class="menu-btn primary small" data-kw-save>${editing ? "Save changes" : "Save Keyword"}</button>${editing ? `<button type="button" class="mini-btn" data-kw-cancel>Cancel</button>` : ""}</div>
    </section>
  </div>`;
}

// loadEncounter(encounter): open the Encounter tab with it loaded (gmtools.js).
export function bindScript(root, ui, g, { render, say, loadEncounter = () => {} }) {
  const h = ui.host;
  const st = g.story;
  const story = () => h.story;
  const save = () => h.saveStory();
  const ch = () => chapterOf(story());
  const val = (sel) => root.querySelector(sel)?.value;
  root.querySelectorAll("[data-ch]").forEach((b) => b.addEventListener("click", () => { story().active = b.dataset.ch; save(); render(); }));
  root.querySelector("[data-ch-add]")?.addEventListener("click", () => {
    const s = story();
    if (s.chapters.length >= STORY_LIMITS.chapters) return say(`${STORY_LIMITS.chapters} chapters at most.`);
    const id = `ch-${Date.now().toString(36)}`;
    s.chapters.push({ id, name: `Chapter ${s.chapters.length + 1}`, text: "" });
    s.active = id;
    st.mode = "write";
    save();
    render();
  });
  root.querySelector("[data-ch-rename]")?.addEventListener("click", () => {
    const name = prompt("Chapter name", ch().name);
    if (name == null || !name.trim()) return;
    ch().name = name.trim().slice(0, STORY_LIMITS.name);
    save();
    render();
  });
  root.querySelector("[data-ch-delete]")?.addEventListener("click", () => {
    const s = story();
    if (s.chapters.length < 2) return;
    if (!confirm(`Delete the chapter "${ch().name}" and everything in it?`)) return;
    s.chapters = s.chapters.filter((c) => c.id !== s.active);
    s.active = s.chapters[0].id;
    save();
    render();
  });
  root.querySelectorAll("[data-story-mode]").forEach((b) => b.addEventListener("click", () => { st.mode = b.dataset.storyMode; render(); }));
  root.querySelector("[data-story-to]")?.addEventListener("change", (e) => { st.to = e.target.value; });
  // Typing saves as you go (without redrawing, so the cursor stays put).
  const area = root.querySelector("[data-story-text]");
  let timer = null;
  const setText = () => { const c = ch(), before = c.text; c.text = area.value; moveSentMarks(story(), c, before); };
  area?.addEventListener("input", () => {
    setText();
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  });
  area?.addEventListener("blur", save);
  const insert = (chip) => {
    if (!area) return;
    const at = area.selectionStart ?? area.value.length;
    const end = area.selectionEnd ?? at;
    const pad = at > 0 && !/\s$/.test(area.value.slice(0, at)) ? " " : "";
    area.value = `${area.value.slice(0, at)}${pad}${chip} ${area.value.slice(end)}`;
    setText();
    save();
    const pos = at + pad.length + chip.length + 1;
    area.focus();
    area.setSelectionRange(pos, pos);
  };
  root.querySelectorAll("[data-ins]").forEach((el) => el.addEventListener("change", () => {
    st.insAttr = val('[data-ins="attr"]');
    st.insSkill = val('[data-ins="skill"]');
    st.insDc = Number(val('[data-ins="dc"]')) || 0;
  }));
  root.querySelector("[data-insert-check]")?.addEventListener("click", () => insert(checkChip({ attr: val('[data-ins="attr"]'), skill: val('[data-ins="skill"]'), dc: Number(val('[data-ins="dc"]')) || 0 })));
  root.querySelector("[data-insert-keyword]")?.addEventListener("click", () => insert(keywordChip(val('[data-ins="kw"]'))));
  root.querySelector("[data-insert-switch]")?.addEventListener("click", () => {
    const name = switchName(val('[data-ins="sw"]'));
    if (!name) return say("Type the switch's name first.");
    clearDrafts("[data-ins='sw']");
    insert(switchChip(name));
  });
  // Switches (engine/switches.js): the toggle line and the editor's one-line options.
  bindSwitchLines(root);
  const flip = (name) => { h.flipSwitch(name, !isSwitchOn(story(), name)); render(); };
  root.querySelectorAll("[data-sw-flip]").forEach((b) => b.addEventListener("click", () => flip(b.dataset.swFlip)));
  // Run: click a chip to send it.
  root.querySelectorAll("[data-chip]").forEach((b) => b.addEventListener("click", () => {
    const piece = scriptPieces(ch()).find((p) => p.key === b.dataset.chip);
    if (!piece) return;
    if (piece.chip.type === "switch") return flip(piece.chip.name);
    const waits = piece.chip.type === "keyword" && findKeyword(story(), piece.chip.keyword);
    if (waits?.onIf && !isSwitchOn(story(), waits.onIf)) return switchOffPopup(waits.onIf, waits.keyword, () => useChip(piece));
    useChip(piece);
  }));
  const useChip = (piece) => {
    const fileKw = piece.chip.type === "keyword" && findKeyword(story(), piece.chip.keyword);
    if (isFileKeyword(fileKw)) return openFile(fileKw, () => { story().sent[piece.key] = true; save(); });
    if (story().sent[piece.key] && !confirm("You already sent this one. Send it again?")) return;
    const to = st.to || "all";
    let n;
    if (piece.chip.type === "keyword") {
      if (!findKeyword(story(), piece.chip.keyword)) return say(`There's no Keyword named "${piece.chip.keyword}" yet. Add it under Keywords.`);
      n = h.sendKeyword(to, piece.chip.keyword);
    } else n = h.sendCheck(to, { attr: piece.chip.attr, skill: piece.chip.skill, dc: piece.chip.dc, text: ch().name });
    if (!n) return say("Nobody to send it to.");
    story().sent[piece.key] = true;
    save();
    say(`Check sent to ${n} character${n === 1 ? "" : "s"}. The results show under Rolls.`);
  };
  // Ghost Eyes (2026-12-06): the GM's switch for hallucination #40 (default on).
  root.querySelector("[data-ghost-chapter]")?.addEventListener("change", (e) => { h.ghostChapterOn = e.target.checked; });
  root.querySelector("[data-story-unsend]")?.addEventListener("click", () => { story().sent = {}; save(); render(); });
  // Story files.
  root.querySelector("[data-story-save]")?.addEventListener("click", async () => {
    const file = storyFile(story());
    const ok = await downloadJSON(storyFileName(ch().name), JSON.stringify(file, null, 2), "Vector story");
    if (ok) say(`Story saved: ${file.chapters.length} chapter${file.chapters.length === 1 ? "" : "s"}, ${file.keywords.length} Keyword${file.keywords.length === 1 ? "" : "s"}.`);
  });
  root.querySelector("[data-story-load]")?.addEventListener("click", async () => {
    const picked = await pickJSONFile(5 * 1024 * 1024, "That file is too big to be a Vector story.");
    if (picked == null) return;
    if (typeof picked === "object") return say(picked.error);
    const read = readStoryFile(picked);
    if (!read.ok) return say(read.error);
    const { story: merged, renamed } = mergeStory(story(), read);
    h.story = merged;
    say(`Story loaded: ${read.chapters.length} chapter${read.chapters.length === 1 ? "" : "s"} and ${read.keywords.length} Keyword${read.keywords.length === 1 ? "" : "s"} added.${renamed ? ` ${renamed} Keyword${renamed === 1 ? " was" : "s were"} renamed so names don't clash.` : ""}`);
  });
  // Keywords.
  // The editor's draft, so switching "Clicking it" or the file type keeps what's typed.
  const draft = () => {
    const d = { ...(st.kwDraft || (st.kwEdit && story().keywords.find((k) => k.id === st.kwEdit)) || {}) };
    for (const f of ["keyword", "does", "attr", "skill", "type", "file", "note"]) { const v = val(`[data-kw="${f}"]`); if (v != null) d[f] = v; }
    if (val('[data-kw="dc"]') != null) d.dc = Number(val('[data-kw="dc"]')) || 0;
    d.effects = readEffects(d.effects || cleanEffects(d));
    d.type ||= "chain";
    // The switch lines: kept as typed (a ticked box with no name yet stays ticked).
    const box = (k) => root.querySelector(`[data-kw-sw="${k}"]`);
    if (box("onIf")) { d.onIfOn = box("onIf").checked; d.onIf = val('[data-kw="onIf"]') || ""; }
    return d;
  };
  // The two ON SUCCESS effects as shown (a box that isn't shown keeps what it had).
  function readEffects(before = []) {
    return Array.from({ length: EFFECT_SLOTS }, (_, i) => {
      const e = { ...NO_EFFECT, ...(before[i] || {}) };
      const get = (f) => val(`[data-fx="${i}"][data-f="${f}"]`);
      if (get("kind") != null) e.kind = get("kind");
      if (get("amount") != null) e.amount = Math.max(1, Math.min(999999, Math.floor(Number(get("amount"))) || 1));
      if (get("text") != null) e.text = get("text");
      if (get("name") != null) e.name = get("name");
      if (get("to") != null) e.to = get("to") === "off" ? "off" : "on";
      return e;
    });
  }
  // What the "Only if switch" line says, for saving: "" when the box isn't ticked or has no name.
  const swPicked = () => {
    const ticked = (k) => root.querySelector(`[data-kw-sw="${k}"]`)?.checked;
    return { onIf: ticked("onIf") ? switchName(val('[data-kw="onIf"]')) : "" };
  };
  root.querySelectorAll("[data-kw-redraw]").forEach((el) => el.addEventListener("change", () => { st.kwDraft = draft(); render(); }));
  const openFile = (k, onDone = () => {}) => openFileKeyword(k, ui, { say, loadEncounter, onDone });
  root.querySelectorAll("[data-kw-file]").forEach((b) => b.addEventListener("click", () => {
    const k = story().keywords.find((x) => x.id === b.dataset.kwFile);
    if (k) openFile(k);
  }));
  const closeKw = () => { st.kwEdit = null; st.kwDraft = null; clearDrafts("[data-kw],[data-kw-sw],[data-fx]"); };
  root.querySelector("[data-kw-save]")?.addEventListener("click", () => {
    const name = keywordName(val('[data-kw="keyword"]') || "");
    if (!name) return say("Give the Keyword a name.");
    if (val('[data-kw="does"]') === "file") {
      const s = story();
      const clash = findKeyword(s, name);
      if (clash && clash.id !== st.kwEdit) return say(`There's already a Keyword named "${clash.keyword}".`);
      const type = FILE_KEYWORD_TYPES.includes(val('[data-kw="type"]')) ? val('[data-kw="type"]') : "chain";
      const { onIf } = swPicked();
      const entry = { id: st.kwEdit || `kw-${Date.now().toString(36)}`, keyword: name.slice(0, STORY_LIMITS.name), does: "file", type, file: String(val('[data-kw="file"]') || "").trim().slice(0, 180), note: String(val('[data-kw="note"]') || "").trim().slice(0, 200), ...(onIf ? { onIf } : {}) };
      const old = st.kwEdit && s.keywords.find((k) => k.id === st.kwEdit);
      if (old) {
        if (old.keyword !== entry.keyword) for (const c of s.chapters) c.text = renameKeywordChips(c.text, { [old.keyword.toLowerCase()]: entry.keyword });
        for (const f of ["attr", "skill", "dc", "reward", "effects", "onIf", "turns"]) delete old[f];
        Object.assign(old, entry);
      } else s.keywords.push(entry);
      closeKw();
      save();
      return say(`Keyword ${entry.keyword} saved.`);
    }
    const dc = Number(val('[data-kw="dc"]')) || 0;
    if (dc < 1) return say("A Keyword needs a Difficulty (its reward is for beating it).");
    const s = story();
    const clash = findKeyword(s, name);
    if (clash && clash.id !== st.kwEdit) return say(`There's already a Keyword named "${clash.keyword}".`);
    // Both ON SUCCESS effects; a Toggle Switch needs its switch's name, a private message its text.
    const effects = readEffects(st.kwDraft?.effects || (st.kwEdit && s.keywords.find((k) => k.id === st.kwEdit)?.effects) || []).map((e) => ({
      kind: EFFECT_KINDS.includes(e.kind) ? e.kind : "none", amount: e.amount || 1, text: String(e.text || "").slice(0, e.kind === "message" ? 400 : 80), name: switchName(e.name), to: e.to === "off" ? "off" : "on" }));
    const missing = effects.findIndex((e) => e.kind === "switch" && !e.name);
    if (missing >= 0) { root.querySelector(`[data-fx="${missing}"][data-f="name"]`)?.focus(); return say(`Type the switch's name for On success ${missing + 1} (Toggle Switch).`); }
    const blank = effects.findIndex((e) => e.kind === "message" && !e.text.trim());
    if (blank >= 0) { root.querySelector(`[data-fx="${blank}"][data-f="text"]`)?.focus(); return say("Write the message they get on a success."); }
    const entry = { id: st.kwEdit || `kw-${Date.now().toString(36)}`, keyword: name.slice(0, STORY_LIMITS.name), attr: val('[data-kw="attr"]'), skill: val('[data-kw="skill"]') || "", dc, effects };
    const sw = swPicked();
    if (sw.onIf) entry.onIf = sw.onIf;
    const old = st.kwEdit && s.keywords.find((k) => k.id === st.kwEdit);
    if (old) {
      // Renaming a Keyword renames the chips in the script that call it.
      if (old.keyword !== entry.keyword) for (const c of s.chapters) c.text = renameKeywordChips(c.text, { [old.keyword.toLowerCase()]: entry.keyword });
      for (const f of ["does", "type", "file", "note", "onIf", "turns", "reward"]) delete old[f];
      Object.assign(old, entry);
    } else s.keywords.push(entry);
    closeKw();
    save();
    say(`Keyword ${entry.keyword} saved.`);
  });
  root.querySelector("[data-kw-cancel]")?.addEventListener("click", () => { closeKw(); render(); });
  root.querySelectorAll("[data-kw-edit]").forEach((b) => b.addEventListener("click", () => { closeKw(); st.kwEdit = b.dataset.kwEdit; render(); }));
  root.querySelectorAll("[data-kw-del]").forEach((b) => b.addEventListener("click", () => {
    const k = story().keywords.find((x) => x.id === b.dataset.kwDel);
    if (!k || !confirm(`Delete the Keyword ${k.keyword}?`)) return;
    story().keywords = story().keywords.filter((x) => x !== k);
    save();
    render();
  }));
  root.querySelectorAll("[data-kw-send]").forEach((b) => b.addEventListener("click", () => {
    if (doubleTap(`kw:${b.dataset.kwSend}`)) return;
    const n = h.sendKeyword(st.to || "all", b.dataset.kwSend);
    say(n ? `Keyword check sent to ${n} character${n === 1 ? "" : "s"}.` : "Nobody to send it to.");
  }));
}

// ------------------------------------------------------- Quick Check ---
// A floating panel on every GM tab: a column for Everyone and one per PC, each
// with up to 10 one-click checks (their own Difficulty box).
export function quickCheckHTML(ui, g) {
  const h = ui.host;
  // dc null = the default Difficulty for the Milestone count, until the GM types one.
  g.qc ||= { open: false, attr: "PER", skill: "Awareness", dc: null, name: "", col: "all" };
  const qc = g.qc;
  const toggle = `<button type="button" class="qc-toggle ${qc.open ? "on" : ""}" data-qc-toggle>🎲 Quick Check</button>`;
  if (!qc.open) return toggle;
  const story = h.story;
  const cols = [{ id: "all", name: "Everyone" }, ...party(ui).map(({ pid, c }) => ({ id: pid, name: c.name }))];
  const column = (col) => `<div class="qc-col"><b>${escapeHtml(col.name)}</b>${(story.quick[col.id] || []).map((q) => `<div class="qc-row"><button type="button" class="qc-send" data-qc-send="${escapeHtml(col.id)}|${q.id}" title="${checkText(q)}">${escapeHtml(q.name)}</button><input type="number" min="0" max="9999" value="${q.dc}" data-qc-dc="${escapeHtml(col.id)}|${q.id}" aria-label="Difficulty for ${escapeHtml(q.name)}" title="Difficulty (0 = open roll)"><button type="button" class="qc-del" data-qc-del="${escapeHtml(col.id)}|${q.id}" aria-label="Remove ${escapeHtml(q.name)}">×</button></div>`).join("") || `<small class="fine">No checks yet.</small>`}</div>`;
  return `${toggle}<section class="qc-panel" aria-label="Quick Check">
    <div class="qc-cols">${cols.map(column).join("")}</div>
    <div class="qc-compose">
      <select data-qc="attr" aria-label="Attribute">${attrOptions(qc.attr)}</select>
      <select data-qc="skill" aria-label="Skill">${skillOptions(qc.skill, ui.host)}</select>
      <input data-qc="dc" type="number" min="0" max="9999" value="${qc.dc ?? defaultDifficulty(h.milestones)}" aria-label="Difficulty" title="Difficulty (0 = open roll; default ${defaultDifficulty(h.milestones)} at ${h.milestones} Milestone${h.milestones === 1 ? "" : "s"})">
      <input data-qc="name" maxlength="24" value="${escapeHtml(qc.name)}" placeholder="Button name" aria-label="Button name">
      <select data-qc="col" aria-label="Column">${cols.map((c) => `<option value="${escapeHtml(c.id)}" ${qc.col === c.id ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select>
      <button type="button" class="mini-btn go" data-qc-add>Add button</button>
      <button type="button" class="mini-btn" data-qc-now>Send now</button>
      <button type="button" class="mini-btn ${h.secretDc ? "go" : ""}" data-secret-dc aria-pressed="${h.secretDc}" title="Players and the stream see the roll and SUCCESS! or FAILURE, never the number">Secret Difficulty: ${h.secretDc ? "on" : "off"}</button>
    </div>
    <small class="fine">Click a button to send that check (Everyone's column goes to every PC). Results show under Rolls.</small>
  </section>`;
}

export function bindQuickCheck(root, ui, g, { render, say }) {
  const h = ui.host;
  const qc = g.qc;
  const story = () => h.story;
  const find = (key) => { const [col, id] = key.split("|"); return { col, q: (story().quick[col] || []).find((x) => x.id === id) }; };
  root.querySelector("[data-qc-toggle]")?.addEventListener("click", () => { qc.open = !qc.open; render(); });
  // The panel (it moves to the page body below, so read from it directly).
  const panel = root.querySelector(".qc-dock") || root;
  const read = () => {
    qc.attr = panel.querySelector('[data-qc="attr"]')?.value || qc.attr;
    qc.skill = panel.querySelector('[data-qc="skill"]')?.value ?? qc.skill;
    qc.name = panel.querySelector('[data-qc="name"]')?.value || "";
    qc.col = panel.querySelector('[data-qc="col"]')?.value || "all";
  };
  root.querySelectorAll("[data-qc]").forEach((el) => el.addEventListener("change", read));
  panel.querySelector('[data-qc="dc"]')?.addEventListener("change", (e) => { qc.dc = Math.max(0, Math.min(9999, Math.floor(Number(e.target.value)) || 0)); });
  const dc = () => qc.dc ?? defaultDifficulty(h.milestones);
  root.querySelectorAll("[data-qc-send]").forEach((b) => b.addEventListener("click", () => {
    const { col, q } = find(b.dataset.qcSend);
    if (!q || doubleTap(`qc:${b.dataset.qcSend}`)) return;
    const n = h.sendCheck(col, { attr: q.attr, skill: q.skill, dc: q.dc, text: q.name });
    say(n ? `${q.name} check sent to ${n} character${n === 1 ? "" : "s"}.` : "Nobody to send it to.");
  }));
  root.querySelectorAll("[data-qc-dc]").forEach((el) => el.addEventListener("change", () => {
    const { q } = find(el.dataset.qcDc);
    if (!q) return;
    q.dc = Math.max(0, Math.min(9999, Math.floor(Number(el.value)) || 0));
    h.saveStory();
  }));
  root.querySelectorAll("[data-qc-del]").forEach((b) => b.addEventListener("click", () => {
    const { col, q } = find(b.dataset.qcDel);
    if (!q) return;
    story().quick[col] = story().quick[col].filter((x) => x !== q);
    h.saveStory();
    render();
  }));
  root.querySelector("[data-qc-add]")?.addEventListener("click", () => {
    read();
    const list = (story().quick[qc.col] ||= []);
    if (list.length >= STORY_LIMITS.quickPerColumn) return say(`${STORY_LIMITS.quickPerColumn} buttons per column at most.`);
    list.push({ id: `q-${Date.now().toString(36)}`, name: (qc.name || qc.skill || qc.attr).slice(0, 24), attr: qc.attr, skill: qc.skill || "", dc: dc() });
    qc.name = "";
    h.saveStory();
    render();
  });
  root.querySelectorAll("[data-secret-dc]").forEach((b) => b.addEventListener("click", () => { h.secretDc = !h.secretDc; render(); })); // also on Prompt & Give
  root.querySelector("[data-qc-now]")?.addEventListener("click", () => {
    if (doubleTap("qc-now")) return;
    read();
    const n = h.sendCheck(qc.col, { attr: qc.attr, skill: qc.skill || "", dc: dc(), text: qc.name });
    say(n ? `Check sent to ${n} character${n === 1 ? "" : "s"}.` : "Nobody to send it to.");
  });
  // The panel floats over the page: once its buttons are wired, lift it out
  // of the GM screen (whose fade-in leaves a transform that would pin it to
  // the page instead). menu.js removes it on the next redraw.
  const dock = root.querySelector(".qc-dock");
  if (dock) document.body.append(dock);
}
