// File Keywords (Jason, 2026-12-14; Spaceship Architect's file prompts, save-content-ui.js filePrompt):
// clicking one in the GM's script opens a popup that asks for a file, checks it's the right kind, shows
// what's in it, then loads it (a Network chain, an encounter, story chapters) or sends it (a picture or PDF,
// the same as the Inbox's attachment). Approved preview: keyword-files-preview.html.
import { escapeHtml } from "./ui/history.js";
import { sound } from "./ui/sound.js";
import { FILE_KEYWORD_NAMES, fileFingerprint, markLoaded, readStoryFile, mergeStory } from "./engine/story.js";
import { payText } from "./engine/networktasks.js";
import { parseChainFile, CHAIN_FILE_MAX } from "./engine/chainfile.js";
import { parseEncounterFile, encounterSummary, ENCOUNTER_FILE_MAX } from "./engine/encounterfile.js";
import { FILE_MAX, fileKind } from "./engine/inbox.js";

const STORY_FILE_MAX = 5 * 1024 * 1024;
const MAX = { chain: CHAIN_FILE_MAX, encounter: ENCOUNTER_FILE_MAX, story: STORY_FILE_MAX, picture: FILE_MAX };
const PICTURE_TYPES = "image/png,image/jpeg,image/webp,image/gif,application/pdf";
const an = (w) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
// What kind of Vector file this is, from what's inside it.
function kindOf(text) {
  try {
    const raw = JSON.parse(text);
    if (raw?.kind === "vector-chain") return "chain";
    if (raw?.kind === "vector-encounter") return "encounter";
    if (raw?.format === "vector-story") return "story";
  } catch { /* not JSON */ }
  return null;
}
// A file name without its Vector ending, so "Courier Job" matches "Courier Job (Vector chain).json".
const baseName = (n) => String(n || "").trim().toLowerCase().replace(/\.json$/, "").replace(/\.vector-story$/, "").replace(/\s*\(vector [a-z]+\)$/, "").replace(/\.(png|jpe?g|webp|gif|pdf)$/, "").trim();
const when = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "earlier" : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };

let layer = null;
let pictureUrl = null;
function close() {
  layer?.remove();
  layer = null;
  if (pictureUrl) { URL.revokeObjectURL(pictureUrl); pictureUrl = null; }
  removeEventListener("keydown", onKey, true);
}
function onKey(e) { if (e.key === "Escape" && layer) { e.stopPropagation(); close(); } }
function popup(html, bind) {
  const keepUrl = pictureUrl;
  pictureUrl = null;
  close();
  pictureUrl = keepUrl;
  layer = document.createElement("div");
  layer.className = "modal-layer kwf-layer";
  layer.innerHTML = `<div class="kwf-card pop-in" role="dialog" aria-modal="true">${html}</div>`;
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  addEventListener("keydown", onKey, true);
  document.body.append(layer);
  bind(layer);
  // A warning (a different file, or one used before): Cancel is the green, focused choice (Jason, 2026-12-14).
  if (layer.querySelector(".kwf-warn")) {
    layer.querySelector("[data-kwf-x]")?.classList.add("primary");
    layer.querySelector("[data-kwf-go]")?.classList.remove("primary");
    return layer.querySelector("[data-kwf-x]")?.focus();
  }
  layer.querySelector("[data-kwf-go], [data-kwf-pick], button")?.focus();
}

function pick(type) {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: type === "picture" ? PICTURE_TYPES : ".json,application/json", hidden: true });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      if (file.size > MAX[type]) return resolve({ error: type === "picture" ? "That file is over 10 MB." : "That file is too big." });
      resolve(type === "picture" ? { name: file.name, blob: file } : { name: file.name, text: await file.text() });
    });
    input.addEventListener("cancel", () => { input.remove(); resolve(null); });
    document.body.append(input);
    input.click();
  });
}

// kw: the file Keyword. ui.host: LobbyHost. say: the GM screen's status line. loadEncounter(encounter): opens the
// Encounter tab with it loaded. onDone(): it loaded (the script marks the chip ✓).
export function openFileKeyword(kw, ui, { say, loadEncounter, onDone = () => {} }, problem = "") {
  const h = ui.host;
  const label = FILE_KEYWORD_NAMES[kw.type];
  const head = `<div class="kicker">📂 Keyword · ${escapeHtml(kw.keyword)}</div>`;
  popup(`${head}<h2>${kw.type === "picture" ? "Send a picture or PDF" : `Load ${an(label)}`}</h2>
    ${kw.note ? `<p class="kwf-note">${escapeHtml(kw.note)}</p>` : ""}
    <div class="kwf-file">File: <b>${escapeHtml(kw.file || `any ${label} file`)}</b></div>
    ${problem ? `<div class="kwf-err" role="alert">${escapeHtml(problem)}</div>` : ""}
    <div class="kwf-actions"><button type="button" class="menu-btn" data-kwf-x>Cancel</button><button type="button" class="menu-btn primary" data-kwf-pick>Choose file…</button></div>`, (l) => {
    l.querySelector("[data-kwf-x]").onclick = close;
    l.querySelector("[data-kwf-pick]").onclick = async () => {
      const got = await pick(kw.type);
      if (!got) return;
      if (got.error) return openFileKeyword(kw, ui, { say, loadEncounter, onDone }, got.error);
      if (kw.type === "picture") return picture(kw, ui, got, { say, loadEncounter, onDone });
      const kind = kindOf(got.text);
      if (!kind) return openFileKeyword(kw, ui, { say, loadEncounter, onDone }, "That file isn't a Vector save file. Pick another one.");
      if (kind !== kw.type) return openFileKeyword(kw, ui, { say, loadEncounter, onDone }, `That's ${an(FILE_KEYWORD_NAMES[kind])} file. This Keyword loads ${an(label)}.`);
      loaded(kw, ui, got, { say, loadEncounter, onDone });
    };
  });
}

// The warnings before loading: a different file from the one the script names, or one loaded before.
function warnings(kw, h, name, key) {
  const out = [];
  if (kw.file && baseName(name) !== baseName(kw.file)) out.push(`The script expected <b>${escapeHtml(kw.file)}</b>. You picked <b>${escapeHtml(name)}</b>.`);
  const before = h.story.loads?.[key];
  if (before) out.push(`You ${kw.type === "picture" ? "sent" : "loaded"} this file before (${escapeHtml(when(before))}).${{ chain: " Loading it again starts a second copy of the chain.", story: " Loading it again adds its chapters again.", encounter: " Loading it again replaces the encounter you're setting up.", picture: "" }[kw.type]}`);
  return out.map((w) => `<div class="kwf-warn">${w}</div>`).join("");
}
function finish(h, key, onDone) {
  markLoaded(h.story, key);
  h.saveStory();
  onDone();
  close();
}
const partyOf = (h) => Object.entries(h.characters || {}).filter(([, c]) => !c.deceased).map(([pid, c]) => ({ pid, name: c.name }));

function loaded(kw, ui, got, opts) {
  const h = ui.host;
  const { say, loadEncounter, onDone } = opts;
  const key = fileFingerprint(kw.type, got.name, got.text);
  const head = `<div class="kicker">📂 Keyword · ${escapeHtml(kw.keyword)}</div>`;
  const warn = warnings(kw, h, got.name, key);
  const retry = (error) => openFileKeyword(kw, ui, opts, error);
  const party = partyOf(h);

  if (kw.type === "chain") {
    const r = parseChainFile(got.text);
    if (!r.ok) return retry(r.error);
    const toText = { same: "the player who finished the last step", any: "anyone (first to claim)", random: "a random player" };
    return popup(`${head}<h2>Start "${escapeHtml(r.chain.name)}"?</h2>${warn}
      <div class="kwf-steps">${r.chain.steps.map((s, i) => `<div class="kwf-step"><b>Step ${i + 1}:</b> ${escapeHtml(s.teaser)}<small>${s.market ? "Black Market · " : ""}${payText(s)}${s.limit ? ` · ${s.limit} min to finish` : ""}${i ? ` · goes to ${toText[s.to] || toText.any}${s.liveIn ? `, ${s.liveIn} min after the last step` : ""}` : ""}</small></div>`).join("")}</div>
      <div class="kwf-line">
        <label class="field">Step 1 goes to<select data-kwf-to><option value="any">Anyone (first to claim)</option><option value="random">A random player</option>${party.map((p) => `<option value="${escapeHtml(p.pid)}">${escapeHtml(p.name)}</option>`).join("")}</select></label>
        <label class="field">When<select data-kwf-when><option value="now">Right away</option><option value="random">At a random time within…</option><option value="in">In…</option></select></label>
        <label class="field" data-kwf-min-box hidden>Minutes of play time<input type="number" min="1" data-kwf-min></label>
      </div>
      <p class="fine">Players never see that it's a chain. If a step is missed, your inbox asks whether an NPC completed it.</p>
      ${party.length ? "" : `<div class="kwf-err">Nobody has joined yet, so there's no one to send it to.</div>`}
      <div class="kwf-actions"><button type="button" class="menu-btn" data-kwf-x>Cancel</button><button type="button" class="menu-btn primary" data-kwf-go ${party.length ? "" : "disabled"}>Start chain</button></div>`, (l) => {
      const whenSel = l.querySelector("[data-kwf-when]");
      whenSel.onchange = () => { l.querySelector("[data-kwf-min-box]").hidden = whenSel.value === "now"; };
      l.querySelector("[data-kwf-x]").onclick = close;
      l.querySelector("[data-kwf-go]").onclick = () => {
        const m = Number(l.querySelector("[data-kwf-min]").value);
        if (whenSel.value !== "now" && !(m > 0)) return say("Set the minutes.");
        const delay = whenSel.value === "now" ? 0 : whenSel.value === "in" ? m : Math.random() * m;
        const toSel = l.querySelector("[data-kwf-to]");
        const [first, ...rest] = r.chain.steps;
        const error = h.netSendTask({ spec: first, target: toSel.value, delay, steps: rest });
        if (error) return say(error);
        sound.taskCreated?.();
        finish(h, key, onDone);
        const who = toSel.value === "any" ? "anyone" : toSel.value === "random" ? "a random player" : toSel.options[toSel.selectedIndex].text;
        say(`"${r.chain.name}" started: step 1 goes to ${who}${delay ? " later" : ""}.`);
      };
    });
  }

  if (kw.type === "encounter") {
    const r = parseEncounterFile(got.text);
    if (!r.ok) return retry(r.error);
    const names = [...new Set(r.encounter.npcs.map((n) => n.character.name))];
    return popup(`${head}<h2>Set up "${escapeHtml(r.encounter.name)}"?</h2>${warn}
      <div class="kwf-file">${escapeHtml(encounterSummary(r.encounter))}<br><small>${escapeHtml(names.slice(0, 12).join(", "))}${names.length > 12 ? "…" : ""}</small></div>
      <p class="fine">This opens the Encounter tab with the file loaded, the same as "Load encounter file" there. You pick which PCs fight, then start it.</p>
      <div class="kwf-actions"><button type="button" class="menu-btn" data-kwf-x>Cancel</button><button type="button" class="menu-btn primary" data-kwf-go>Open in Encounter tab</button></div>`, (l) => {
      l.querySelector("[data-kwf-x]").onclick = close;
      l.querySelector("[data-kwf-go]").onclick = () => {
        finish(h, key, onDone);
        loadEncounter(r.encounter);
        say(`Loaded "${r.encounter.name}": ${encounterSummary(r.encounter)}.`);
      };
    });
  }

  // Story chapters.
  const r = readStoryFile(got.text);
  if (!r.ok) return retry(r.error);
  return popup(`${head}<h2>Add these chapters?</h2>${warn}
    <div class="kwf-steps">${r.chapters.map((c) => `<div class="kwf-step"><b>${escapeHtml(c.name)}</b></div>`).join("")}</div>
    ${r.keywords.length ? `<p class="fine">It also has ${r.keywords.length} Keyword${r.keywords.length === 1 ? "" : "s"}.</p>` : ""}
    <p class="fine">They're added after your chapters, the same as "Load story from file". The first one opens.</p>
    <div class="kwf-actions"><button type="button" class="menu-btn" data-kwf-x>Cancel</button><button type="button" class="menu-btn primary" data-kwf-go>Add chapters</button></div>`, (l) => {
    l.querySelector("[data-kwf-x]").onclick = close;
    l.querySelector("[data-kwf-go]").onclick = () => {
      const before = h.story.chapters.length;
      // Mark the chip first: the merged story is a fresh copy of this one.
      markLoaded(h.story, key);
      onDone();
      const { story: merged, renamed } = mergeStory(h.story, r);
      if (merged.chapters[before]) merged.active = merged.chapters[before].id;
      h.story = merged;
      close();
      say(`Added ${merged.chapters.length - before} chapter${merged.chapters.length - before === 1 ? "" : "s"}.${renamed ? ` ${renamed} Keyword${renamed === 1 ? " was" : "s were"} renamed so names don't clash.` : ""}`);
    };
  });
}

// A picture or PDF: sent like the Inbox's attachment (uploaded, then a message with the file).
function picture(kw, ui, got, opts) {
  const h = ui.host;
  const { say, onDone } = opts;
  const kind = fileKind(got.blob.type);
  if (!kind) return openFileKeyword(kw, ui, opts, "That isn't a picture or a PDF. Pick a PNG, JPEG, WebP, GIF or PDF.");
  const key = fileFingerprint("picture", got.name, `${got.blob.size}`);
  const party = partyOf(h);
  pictureUrl = kind === "pdf" ? null : URL.createObjectURL(got.blob);
  popup(`<div class="kicker">📂 Keyword · ${escapeHtml(kw.keyword)}</div><h2>Send this ${kind === "pdf" ? "PDF" : "picture"}?</h2>${warnings(kw, h, got.name, key)}
    ${kind === "pdf" ? `<div class="kwf-file">📄 <b>${escapeHtml(got.name)}</b></div>` : `<img class="kwf-pic" src="${pictureUrl}" alt="${escapeHtml(got.name)}">`}
    <label class="field">Send to<select data-kwf-to><option value="all">All PCs</option>${party.map((p) => `<option value="${escapeHtml(p.pid)}">${escapeHtml(p.name)}</option>`).join("")}</select></label>
    <label class="field">Message with it (optional)<input type="text" maxlength="400" data-kwf-msg></label>
    <div class="kwf-keep" role="radiogroup" aria-label="Keep the file?"><label><input type="radio" name="kwf-keep" value="auto" checked> Auto-delete at End Session</label><label><input type="radio" name="kwf-keep" value="pin"> 📌 Pin</label></div>
    ${kind === "pdf" ? "" : `<p class="fine">It opens on their phones as a shared whiteboard everyone can draw on, the same as pictures sent from your Inbox.</p>`}
    ${party.length ? "" : `<div class="kwf-err">Nobody has joined yet, so there's no one to send it to.</div>`}
    <div class="kwf-err" data-kwf-err hidden role="alert"></div>
    <div class="kwf-actions"><button type="button" class="menu-btn" data-kwf-x>Cancel</button><button type="button" class="menu-btn primary" data-kwf-go ${party.length ? "" : "disabled"}>Send</button></div>`, (l) => {
    l.querySelector("[data-kwf-x]").onclick = close;
    const go = l.querySelector("[data-kwf-go]");
    go.onclick = async () => {
      const to = l.querySelector("[data-kwf-to]").value;
      const keep = l.querySelector('[name="kwf-keep"]:checked')?.value === "pin" ? "pin" : "auto";
      go.disabled = true;
      go.textContent = "Uploading…";
      let file;
      try { file = { ...(await h.uploadFile(got.blob, got.name)), keep }; }
      catch (error) {
        const err = l.querySelector("[data-kwf-err]");
        err.textContent = error.message;
        err.hidden = false;
        go.disabled = false;
        go.textContent = "Send";
        return;
      }
      const n = h.message(to, l.querySelector("[data-kwf-msg]").value, file);
      if (!n) {
        const err = l.querySelector("[data-kwf-err]");
        err.textContent = "Nobody is connected right now, so it didn't go to anyone. Pick one player, or try again when they're in.";
        err.hidden = false;
        go.disabled = false;
        go.textContent = "Send";
        return;
      }
      finish(h, key, onDone);
      say(`${kind === "pdf" ? "PDF" : "Picture"} sent. It's in their inbox.`);
    };
  });
}
