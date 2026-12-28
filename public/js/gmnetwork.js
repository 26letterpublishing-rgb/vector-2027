// The GM's side of The Network (Jason, 2026-12-04/05), on the GM's Network tab: the campaign's 20 words,
// each player's tasks right now, Request Something answers, and making tasks (now, at a random time, just for
// one player, for anyone, or a chain of events). Rules: engine/networktasks.js. Styles: css/networktasks.css.
import { WORD_KINDS, WORDS_EACH, wordsReady, NET_RULES, DEMO_WORDS, payText } from "./engine/networktasks.js";
import { escapeHtml } from "./ui/history.js";
import { clockText } from "./ui/netsection.js";
import { sound } from "./ui/sound.js";
import { downloadJSON } from "./ui/printsheet.js";
import { exportChain, chainFileName } from "./engine/chainfile.js";
import { switchLine, switchDatalist } from "./ui/switchui.js";
import { clearDrafts } from "./ui/drafts.js";

// A claimed task in full, for the GM (Jason, 2026-12-26).
const taskDetails = (t) => (t.status !== "claimed" && t.status !== "waiting" ? "" : `<div class="gnw-full"><p>${escapeHtml(t.text)}</p>${[
  t.exact ? "It has to happen at the exact moment the timer ends." : "",
  t.given ? `Their answer: ${t.given}` : t.answer ? `They will report ${t.answer === "number" ? "a number" : "what they find"}.` : "",
].filter(Boolean).map((x) => `<small>${escapeHtml(x)}</small>`).join("")}</div>`);
const blankStep = () => ({ teaser: "", info: "", text: "", karma: "", market: false, pay: "Yomi", answer: "", limit: "", liveIn: "", to: "same" });
function form(g) {
  return (g.nf ||= { name: "", teaser: "", info: "", text: "", karma: "", market: false, pay: "Yomi", answer: "", limit: "", target: "any", forYou: false, when: "now", whenMin: "", steps: [] });
}
const STATUS = { open: "open", claimed: "claimed", waiting: "done?", taken: "claimed", expired: "expired" };

function taskFields(s, prefix, { first }) {
  const v = (k) => escapeHtml(s[k] ?? "");
  return `<label class="field">Brief description <small>(all a player sees before claiming it)</small><input type="text" maxlength="120" data-nf="${prefix}teaser" data-keep="${prefix}teaser" value="${v("teaser")}" placeholder="e.g. Pick up an order. Deliver it."></label>
    <label class="field">More Info <small>(the nature of the task, no specific places or people; blank: the brief description)</small><textarea rows="2" maxlength="400" data-nf="${prefix}info" data-keep="${prefix}info" placeholder="e.g. Collect a package from a shop and take it to an address without opening it.">${v("info")}</textarea></label>
    <label class="field">The task <small>(shown once claimed; (street) (public) (private) (NPC) fill in from your words)</small><textarea rows="3" maxlength="1200" data-nf="${prefix}text" data-keep="${prefix}text">${v("text")}</textarea></label>
    <div class="gnw-line">
      <label class="field"><span><input type="checkbox" data-nf="${prefix}market" ${s.market ? "checked" : ""}> Black Market</span></label>
      ${s.market ? `<label class="field">Pays in<select data-nf="${prefix}pay"><option ${s.pay !== "Karma" ? "selected" : ""}>Yomi</option><option ${s.pay === "Karma" ? "selected" : ""}>Karma</option></select></label>` : ""}
      <label class="field">${s.market && s.pay !== "Karma" ? "Yomi" : "Karma"}<input type="number" min="0" max="100000" data-nf="${prefix}karma" value="${v("karma")}"></label>
      <label class="field">Time to finish (minutes, blank: none)<input type="number" min="1" data-nf="${prefix}limit" value="${v("limit")}"></label>
      ${first ? "" : `<label class="field">Goes live (minutes after the last step)<input type="number" min="0" data-nf="${prefix}liveIn" value="${v("liveIn")}"></label>`}
      <label class="field">On Done, ask for<select data-nf="${prefix}answer"><option value="">nothing</option><option value="number" ${s.answer === "number" ? "selected" : ""}>a number</option><option value="text" ${s.answer === "text" ? "selected" : ""}>a report</option></select></label>
    </div>
    ${switchLine({ label: "When done, turn", on: Boolean(s.swOn), name: s.swName, to: s.swTo || "on", check: `data-nf="${prefix}swOn"`, toAttr: `data-nf="${prefix}swTo"`, nameAttr: `data-nf="${prefix}swName" data-keep="${prefix}swName"` })}`;
}

export function netToolsHTML(ui, g, party) {
  const h = ui.host;
  const net = h.net;
  const now = h.clockNow;
  const ready = wordsReady(net.words);
  const words = `<section class="tool-card"><h2>Campaign words <span class="count">${ready ? "all yours" : "blank boxes use the gray examples"}</span></h2>
      <p class="fine">Random tasks use these in place of (street), (public), (private) and (NPC). Any box left blank uses its gray example.</p>
      <div class="gnw-words">${WORD_KINDS.map(({ key, label }) => `<fieldset><legend>${label}</legend>${Array.from({ length: WORDS_EACH }, (_, i) => `<input type="text" maxlength="60" data-nw-word="${key}" data-i="${i}" data-keep="nw-${key}-${i}" placeholder="${escapeHtml(DEMO_WORDS[key][i])}" value="${escapeHtml(g.nwWords?.[key]?.[i] ?? net.words[key][i] ?? "")}">`).join("")}</fieldset>`).join("")}</div>
      <div class="roster-actions"><button type="button" class="menu-btn primary small" data-nw-words-save>Save words</button></div>
    </section>`;
  const live = party.map(({ pid, c }) => {
    const list = c.netTasks || [];
    const rows = list.map((t) => `<div class="gnw-task ${t.forYou ? "for-you" : ""}"><span class="st ${t.status}">${t.liveAt > now ? "not live yet" : STATUS[t.status]}</span><span>${t.market ? `<b class="gnw-bm">BLACK MARKET</b> ` : ""}${escapeHtml(t.teaser)}</span><span class="k">${t.yomi != null ? payText(t) : `${t.karma} K`}${t.endsAt != null && !["taken", "expired", "waiting"].includes(t.status) ? ` · ${clockText(t.endsAt - now)}` : ""}</span></div>${taskDetails(t)}`).join("");
    return `<div class="gnw-pc"><h3>${escapeHtml(c.name)} <small>${list.filter((t) => t.status !== "taken" && t.status !== "expired").length} of ${NET_RULES.maxTasks}</small></h3>${rows || `<div class="empty">No tasks.</div>`}</div>`;
  }).join("");
  const waiting = net.queue.length ? `<p class="fine">${net.queue.length} task${net.queue.length === 1 ? "" : "s"} waiting to go out.</p>` : "";
  const tasks = `<section class="tool-card"><h2>Tasks right now</h2>${live}${waiting}
      <div class="roster-actions"><button type="button" class="menu-btn small" data-nw-drop>Drop a task now</button></div>
      <small class="fine">Gives a random task to a player with room. Otherwise they arrive on their own: every 5 minutes of play time, each player has a 50% chance of one.</small>
    </section>`;
  const reqs = party.filter(({ c }) => c.netRequest).map(({ pid, c }) => {
    const r = c.netRequest;
    let body;
    if (r.status === "new") body = `<div class="roster-actions">
        <label class="field">Takes (minutes, blank: you decide)<input type="number" min="1" data-nw-r-min="${pid}"></label>
        <button type="button" class="mini-btn go" data-nw-r="accept" data-pid="${pid}">Accept</button>
        <button type="button" class="mini-btn" data-nw-r="deny" data-pid="${pid}">Request Denied</button>
        <label class="field">Fails in (minutes)<input type="number" min="1" data-nw-r-fail="${pid}"></label>
        <button type="button" class="mini-btn" data-nw-r="fail" data-pid="${pid}">Failed Later</button>
        <label class="field">New cost<input type="number" min="${r.paid + NET_RULES.requestStep}" step="${NET_RULES.requestStep}" data-nw-r-more="${pid}"></label>
        <button type="button" class="mini-btn" data-nw-r="increase" data-pid="${pid}">Increase Karma</button></div>`;
    else if (r.status === "price") body = `<p class="fine">Waiting for ${escapeHtml(c.name)} to pay ${r.ask - r.paid} more Karma (or take a refund).</p>`;
    else if (r.status === "underway") body = r.endsAt != null ? `<p class="fine">Underway: fulfilled in ${clockText(r.endsAt - now)} of play time.</p>`
      : `<div class="roster-actions"><span class="fine">Underway until you say so.</span><button type="button" class="mini-btn go" data-nw-r="fulfilled" data-pid="${pid}">Fulfilled</button></div>`;
    else body = `<p class="fine">Fails in ${clockText(r.failAt - now)} of play time (they see it underway). Then half their Karma goes back with the apology.</p>`;
    return `<div class="gnw-req"><b>${escapeHtml(c.name)}</b> · ${r.paid} Karma paid<p>"${escapeHtml(r.text)}"</p>${body}</div>`;
  }).join("");
  const requests = `<section class="tool-card"><h2>Requests <span class="count">${party.filter(({ c }) => c.netRequest).length || "none"}</span></h2>${reqs || `<div class="empty">When a player uses Request Something, it shows up here.</div>`}</section>`;
  const f = form(g);
  const done = (net.log || []).slice(-30).reverse();
  const targetOpts = `<option value="any" ${f.target === "any" ? "selected" : ""}>Anyone (first to claim)</option><option value="random" ${f.target === "random" ? "selected" : ""}>A random player</option>
    ${party.map(({ pid, c }) => `<option value="${pid}" ${f.target === pid ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}
    ${done.length ? `<optgroup label="The player who completed…">${done.map((d, i) => `<option value="${escapeHtml(d.pid)}" data-done="${i}">${escapeHtml(d.teaser)} (${escapeHtml(d.name)})</option>`).join("")}</optgroup>` : ""}`;
  const stepTo = (s, i) => `<label class="field">Send to<select data-nf="s${i}.to"><option value="same" ${s.to === "same" ? "selected" : ""}>The player who finished the last step</option><option value="any" ${s.to === "any" ? "selected" : ""}>Anyone (first to claim)</option><option value="random" ${s.to === "random" ? "selected" : ""}>A random player</option>${party.map(({ pid, c }) => `<option value="${pid}" ${s.to === pid ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select></label>`;
  const pcTarget = party.some(({ pid }) => pid === f.target);
  const make = `<section class="tool-card gnw-form"><h2>Make a task</h2>${switchDatalist(h.story, net)}
      ${taskFields(f, "", { first: true })}
      <div class="gnw-line">
        <label class="field">Send to<select data-nf="target">${targetOpts}</select></label>
        <label class="field"><span><input type="checkbox" data-nf="forYou" ${f.forYou && pcTarget ? "checked" : ""} ${pcTarget ? "" : "disabled"}> Just for you <small>(shows red; only for one player)</small></span></label>
      </div>
      <div class="gnw-line">
        <label class="field">When<select data-nf="when"><option value="now" ${f.when === "now" ? "selected" : ""}>Right away</option><option value="random" ${f.when === "random" ? "selected" : ""}>At a random time within…</option><option value="in" ${f.when === "in" ? "selected" : ""}>In…</option></select></label>
        ${f.when === "now" ? "" : `<label class="field">Minutes of play time<input type="number" min="1" data-nf="whenMin" value="${escapeHtml(f.whenMin)}"></label>`}
      </div>
      ${f.steps.map((s, i) => `<div class="gnw-step"><h3>Then, step ${i + 2} <button type="button" class="mini-btn" data-nf-del="${i}">Remove</button></h3>${taskFields(s, `s${i}.`, { first: false })}${stepTo(s, i)}</div>`).join("")}
      <div class="gnw-line gnw-save">
        <label class="field">Name, for saving it to a file<input type="text" maxlength="60" data-nf="name" data-keep="nf-name" value="${escapeHtml(f.name || "")}" placeholder="e.g. Courier Job"></label>
        <button type="button" class="mini-btn" data-nf-file>💾 Save to file</button>
      </div>
      <div class="roster-actions"><button type="button" class="mini-btn" data-nf-step>+ Add a next step (chain of events)</button><button type="button" class="menu-btn primary small" data-nf-send ${party.length ? "" : "disabled"}>Send task</button>${g.nwSent ? `<span class="gnw-sent fade-in" role="status">Task created</span>` : ""}</div>
      <small class="fine">A chain's next step goes out when the last one is finished (you approve its Done). Players are never told it's a chain. If a step is missed, your inbox asks whether an NPC completed it. Save to file keeps the task (and its steps) without sending it, for a file Keyword in your script to load later.</small>
    </section>`;
  const log = done.length ? `<section class="tool-card"><h2>Completed</h2>${done.slice(0, 12).map((d) => `<div class="gnw-task"><span class="st">${escapeHtml(d.name)}</span><span>${escapeHtml(d.teaser)}</span><span class="k">${d.yomi != null ? payText(d) : `${d.karma} K`}</span></div>`).join("")}</section>` : "";
  return `${ready ? "" : words}${requests}${tasks}${make}${log}${ready ? words : ""}`;
}

export function bindNetTools(root, ui, g, { render, say }) {
  const h = ui.host;
  if (!root.querySelector("[data-nf-send], [data-nw-words-save]")) return;
  const f = form(g);
  // Typing is kept in g (the tab redraws often).
  root.querySelectorAll("[data-nw-word]").forEach((el) => el.addEventListener("input", () => {
    g.nwWords ||= JSON.parse(JSON.stringify(h.net.words));
    g.nwWords[el.dataset.nwWord][Number(el.dataset.i)] = el.value;
  }));
  root.querySelector("[data-nw-words-save]")?.addEventListener("click", () => {
    const ready = h.setNetWords(g.nwWords || h.net.words);
    g.nwWords = null;
    say(ready ? "Words saved." : "Words saved. Blank boxes use the gray examples.");
  });
  root.querySelectorAll("[data-nf]").forEach((el) => el.addEventListener(el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input", () => {
    const [where, key] = el.dataset.nf.includes(".") ? el.dataset.nf.split(".") : [null, el.dataset.nf];
    const obj = where ? f.steps[Number(where.slice(1))] : f;
    obj[key] = el.type === "checkbox" ? el.checked : el.value;
    if (el.tagName === "SELECT" || el.type === "checkbox") render();
  }));
  root.querySelector("[data-nf-step]")?.addEventListener("click", () => { f.steps.push(blankStep()); render(); });
  root.querySelectorAll("[data-nf-del]").forEach((b) => b.addEventListener("click", () => { f.steps.splice(Number(b.dataset.nfDel), 1); render(); }));
  const spec = (s) => ({ teaser: s.teaser, ...(s.info?.trim() ? { info: s.info } : {}), text: s.text, karma: s.market && s.pay !== "Karma" ? 0 : Number(s.karma) || 0, ...(s.market ? { market: true, ...(s.pay !== "Karma" ? { yomi: Number(s.karma) || 0 } : {}) } : {}), ...(s.answer ? { answer: s.answer } : {}), ...(Number(s.limit) > 0 ? { limit: Number(s.limit) } : {}), ...(Number(s.liveIn) > 0 ? { liveIn: Number(s.liveIn) } : {}), ...(s.to ? { to: s.to } : {}), ...(s.swOn && String(s.swName || "").trim() ? { sw: { name: s.swName, to: s.swTo === "off" ? "off" : "on" } } : {}) });
  // Save to file (Jason, 2026-12-14): the task and its steps, for a file Keyword (engine/chainfile.js).
  root.querySelector("[data-nf-file]")?.addEventListener("click", async () => {
    const r = exportChain(f.name || f.teaser, [spec(f), ...f.steps.map(spec)]);
    if (!r.ok) return say(r.error);
    const ok = await downloadJSON(chainFileName(r.file.name), JSON.stringify(r.file, null, 2), `${r.file.name} (Vector chain)`);
    if (ok) say(`Saved "${r.file.name}" (${r.file.steps.length} step${r.file.steps.length === 1 ? "" : "s"}).${r.changed ? ` ${r.changed} step${r.changed === 1 ? " sent to a named player is" : "s sent to named players are"} saved as "anyone".` : ""}`);
  });
  root.querySelector("[data-nf-send]")?.addEventListener("click", () => {
    const m = Number(f.whenMin);
    if (f.when !== "now" && !(m > 0)) return say("Set the minutes.");
    const delay = f.when === "now" ? 0 : f.when === "in" ? m : Math.random() * m;
    const error = h.netSendTask({ spec: spec(f), target: f.target, delay, forYou: f.forYou && Boolean(h.characters[f.target]), steps: f.steps.map(spec) });
    if (error) return say(error);
    g.nf = null;
    // Jason (2026-12-05): a sound and "Task created", next to the button.
    sound.taskCreated();
    const sent = g.nwSent = Date.now();
    render();
    setTimeout(() => { if (g.nwSent === sent) { g.nwSent = null; render(); } }, 3200);
  });
  root.querySelector("[data-nw-drop]")?.addEventListener("click", () => say(h.netDropTask()));
  root.querySelectorAll("[data-nw-r]").forEach((b) => b.addEventListener("click", () => {
    const pid = b.dataset.pid, op = b.dataset.nwR;
    const val = (attr) => root.querySelector(`[${attr}="${pid}"]`)?.value ?? "";
    const value = op === "accept" ? val("data-nw-r-min") : op === "fail" ? val("data-nw-r-fail") : op === "increase" ? Number(val("data-nw-r-more")) : null;
    const error = h.netRequestAnswer(pid, op, value);
    if (!error) clearDrafts(`[data-nw-r-min="${pid}"],[data-nw-r-fail="${pid}"],[data-nw-r-more="${pid}"]`);
    say(error || { accept: "Accepted.", deny: "Denied: their Karma went back.", fail: "It will fail later (they see it underway).", increase: "Sent: they can pay more or take a refund.", fulfilled: "Fulfilled." }[op]);
  }));
}
