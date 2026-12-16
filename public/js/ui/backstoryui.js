// The player's backstory questions (engine/backstory.js) inside the creation
// wizard's "Your Story" step: one question per screen (Jason, 2026-11-30:
// "one question, next, repeat"), ending with a preview of the finished
// backstory and "So now you've decided to become a professional…" (the Class
// step comes next).
import {
  AGE_MIN, AGE_MAX, ageMax, monthName, SEXES, RAISED_BY, KIDS, FRIENDS, lostWhyFor, JOB_END, jobEndOptions, jobQuestions, ROUGH, followUps,
  suggestedSkills, knewParent, writeBackstory, jobFor, LORE, howIntro, leadIn, throughQuestion, naturalQuestion, followUpLabel,
} from "../engine/backstory.js";
import { ALL_SKILLS } from "../engine/config.js";
import { SKILL_TEXT, skillFamily } from "../engine/creation.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { MONTHS } from "../engine/playclock.js";
import { escapeHtml } from "./history.js";
import { sound } from "./sound.js";

const CHAPTER = { who: "Who you are", family: "Childhood", kid: "Childhood", lost: "Losing touch", young: "Young adult", adult: "The rough years", how: "How you got here", preview: "Your story" };

// A choice's lore note shows under the choices once it's picked.
const loreNote = (id) => (LORE[id] ? `<p class="bs-lore">${escapeHtml(LORE[id])}</p>` : "");
const pick = (key, list, value) => {
  const chosen = list.find((o) => o.id === value);
  return `<div class="bs-choices">${list.map((o) => `<button type="button" class="choice ${value === o.id ? "on" : ""}" data-bs-pick="${key}" data-value="${escapeHtml(o.id)}">${escapeHtml(o.label)}</button>`).join("")}</div>${chosen?.lore ? loreNote(chosen.lore) : ""}`;
};
// lore: a note under the question itself (it names a term from the world).
// The note ("Skill 1 of 4"...) sits smaller, on its own line (Jason).
const q = (label, html, note = "", lore = null) => `<div class="bs-q"><div class="bs-label">${label}</div>${note ? `<div class="bs-note">${note}</div>` : ""}${lore ? loreNote(lore) : ""}${html}</div>`;
// A lead-in line above a question, carrying on from the last answer (engine/backstory.js leadIn)
const leadLine = (text) => (text ? `<p class="bs-intro">${escapeHtml(text)}</p>` : "");
const textBox = (key, value, placeholder = "", max = 32) => `<input class="bs-input" data-bs-text="${key}" maxlength="${max}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder)}">`;

function skillPicker(n, a) {
  const key = `skill${n}`;
  const others = new Set([1, 2, 3, 4].filter((i) => i !== n).map((i) => a[`skill${i}`]).filter(Boolean));
  // Skills already chosen on another question aren't listed at all (Jason, 2026-12-04: they used to be greyed out).
  const suggested = suggestedSkills(n, a).filter((s) => !others.has(s));
  const btn = (s) => `<button type="button" class="skill-pick ${a[key] === s ? "on" : ""}" style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}" data-bs-skill="${n}" data-value="${escapeHtml(s)}">${a[key] === s ? `<span class="order">✓</span>` : ""}<b>${escapeHtml(s)}</b><small>${escapeHtml(SKILL_TEXT[s] || "")}</small></button>`;
  const job = (n === 2 || n === 3) && a[key] ? `<div class="bs-job">Job: ${escapeHtml(jobFor(a[key]))}</div>` : "";
  // Jason, 2026-12-04: "Choose One" in yellow; once one is picked, a second Next at the top (the list is long);
  // "Based on your story so far" over the suggestions; "Explore other skills" flashes every 4 seconds.
  const top = `<div class="bs-choose-row"><span class="bs-choose">Choose One</span>${a[key] ? `<button class="menu-btn primary bs-top-next" data-wiz="next" type="button">Next</button>` : ""}</div>`;
  return `${top}${suggested.length ? `<div class="bs-sub">Based on your story so far</div><div class="skill-grid">${suggested.map(btn).join("")}</div>` : ""}
    <details class="bs-all" ${a[key] && !suggested.includes(a[key]) ? "open" : ""}><summary><span class="bs-all-text">Explore other skills</span></summary><div class="skill-grid">${ALL_SKILLS.filter((s) => !suggested.includes(s) && !others.has(s)).map(btn).join("")}</div></details>${job}`;
}


// Every question, in order: { chapter, html, done }. Follow-ups only appear
// once the answer they follow is in (who raised you, why you lost touch, why
// the job ended).
export function storyQuestions(w, setup) {
  const a = w.answers;
  const out = [];
  const add = (chapter, html, done) => out.push({ chapter, html, done: Boolean(done) });
  // Who you are
  // Sex: asked first in character creation now (Jason, 2026-12-08), not here.
  const oldest = ageMax(w.race);
  add("who", q("How old are you?", `<input class="bs-input bs-num bs-age" type="number" min="${AGE_MIN}" max="${oldest}" data-bs-num="age" value="${a.age ?? ""}" placeholder="${AGE_MIN}–${oldest}">`), a.age >= AGE_MIN && a.age <= oldest);
  const b = a.birthday || {};
  const days = b.month ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][b.month - 1] : 31;
  add("who", q("Your birthday", `<div class="birthday-row"><select data-bs-bday="month" aria-label="Month"><option value="">Month</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${b.month === i + 1 ? "selected" : ""}>${monthName(i + 1, w.race, a.age)}</option>`).join("")}</select>
    <select data-bs-bday="day" aria-label="Day"><option value="">Day</option>${Array.from({ length: days }, (_, i) => `<option value="${i + 1}" ${b.day === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div>`), b.month && b.day);
  // Childhood
  const yn = (key) => `<div class="bs-choices">${[[true, "Yes"], [false, "No"]].map(([v, l]) => `<button type="button" class="choice ${a[key] === v ? "on" : ""}" data-bs-yn="${key}" data-value="${v}">${l}</button>`).join("")}</div>`;
  // Mother and father on one screen (Jason: "Don't split that up").
  add("family", q("Did you know your mother?", yn("mother")) + q("Did you know your father?", yn("father")), typeof a.mother === "boolean" && typeof a.father === "boolean");
  if (a.mother === false && a.father === false) add("family", q("Who raised you?", pick("raisedBy", RAISED_BY, a.raisedBy)), RAISED_BY.some((r) => r.id === a.raisedBy));
  const namer = a.mother && a.father ? "your parents" : a.mother ? "your mother" : a.father ? "your father"
    : { grandmother: "your grandmother", grandfather: "your grandfather", foster: "your first foster home", facility: "the facility", corporation: "the corporation", lab: "the lab", self: "nobody you remember" }[a.raisedBy];
  const nameQ = a.mother || a.father ? `What did ${namer} name you?`
    : a.raisedBy === "facility" ? "What did the facility put on your file?" : a.raisedBy === "corporation" ? "What name did the corporation's HR give you?" : a.raisedBy === "lab" ? "What name did the lab write on your file?" : a.raisedBy === "self" ? "What name do you go by?" : a.raisedBy ? `What did ${namer} name you?` : "What name were you given?";
  add("family", q(nameQ, textBox("name", a.name, "First and last name"), "your character's name"), String(a.name || "").trim());
  add("kid", q("What kind of kid were you?", pick("kid", KIDS, a.kid)), a.kid);
  add("kid", q(naturalQuestion(a), skillPicker(1, a), "Skill 1 of 4"), a.skill1);
  add("kid", q("In your early teens, how many friends did you have?", pick("friends", FRIENDS, a.friends)), a.friends);
  // Losing touch (only if they knew a parent)
  if (knewParent(a)) {
    const never = a.lostAge === null && w.lostNever;
    add("lost", q("How old were you when you lost touch with your parent" + (a.mother && a.father ? "s" : "") + "?",
      `<div class="bs-row"><input class="bs-input bs-num" type="number" min="0" max="${a.age || AGE_MAX}" data-bs-num="lostAge" value="${a.lostAge ?? ""}" placeholder="Age">
        <button type="button" class="choice ${never ? "on" : ""}" data-bs-never>Never: we're still in touch</button></div>`),
    never || (a.lostAge !== null && a.lostAge >= 0 && a.lostAge <= (a.age || AGE_MAX)));
    if (!never && a.lostAge !== null && a.lostAge >= 0) add("lost", q(`Why did you lose touch at ${a.lostAge}?`, pick("lostWhy", lostWhyFor(a.lostAge), a.lostWhy)), lostWhyFor(a.lostAge).some((x) => x.id === a.lostWhy));
  }
  // Young adult
  add("young", leadLine(leadIn("firstJob", a)) + q("Your first real job used…", skillPicker(2, a), "Skill 2 of 4"), a.skill2);
  const jq = jobQuestions(a), jobEnds = jobEndOptions(a); // a Thief gets its own wording (Jason, 2026-12-15)
  add("young", q(jq.nickname, textBox("nickname", a.nickname, "Your nickname", 40), "your Alias on the Network"), String(a.nickname || "").trim());
  add("young", q(jq.end, pick("jobEnd", [{ id: "fired", label: jq.fired }, { id: "quit", label: jq.quit }], a.jobEnd)), a.jobEnd);
  if (a.jobEnd) add("young", q(a.jobEnd === "fired" ? jq.whyFired : jq.whyQuit, pick("jobWhy", jobEnds[a.jobEnd], a.jobWhy)), jobEnds[a.jobEnd].some((o) => o.id === a.jobWhy));
  // The rough years
  add("adult", leadLine(`${leadIn("rough", a)} Then things got rough.`.trim()) + q("What was the worst of it?", pick("rough", ROUGH, a.rough)), a.rough);
  add("adult", leadLine(leadIn("through", a)) + q(throughQuestion(a), skillPicker(3, a), "Skill 3 of 4"), a.skill3);
  add("adult", leadLine(leadIn("hobby", a)) + q("What became your hobby?", skillPicker(4, a), "Skill 4 of 4"), a.skill4);
  // How you got here: the lead-in stays above each of its questions.
  const intro = `<p class="bs-intro">${escapeHtml(howIntro(setup, a.kid))}</p>`;
  for (const fq of followUps(setup?.meetup, a.kid, setup?.org)) {
    // A lead-in that mentions Vectors explains the word right under it, at once (Jason), not after a pick
    const lead = fq.intro ? `<p class="bs-intro">${escapeHtml(fq.intro)}</p>` : intro;
    const explains = /\bVectors?\b/.test(fq.intro || howIntro(setup, a.kid)) ? loreNote("vector") : "";
    let body = q(escapeHtml(followUpLabel(fq, a, setup?.meetup)), fq.type === "text" ? textBox(fq.key, a[fq.key], fq.placeholder) : pick(fq.key, fq.options, a[fq.key]), "", fq.lore);
    if (explains) body = body.split(explains).join("");
    add("how", lead + explains + body,
      fq.type === "text" ? String(a[fq.key] || "").trim() : fq.options.some((o) => o.id === a[fq.key]));
  }
  // The finished story (written only when it's the screen on show).
  out.push({ chapter: "preview", done: true, get html() {
    const text = writeBackstory(a, setup, w.race);
    return `<div class="bs-story">${text.split("\n\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
      <p class="fine">You can change or add to your backstory any time on your Network Profile.</p>
      <p class="bs-next-line">So now you've decided to become a professional…</p>`;
  } });
  return out;
}
export const storyCount = (w, setup) => storyQuestions(w, setup).length;

// "Question X of Y" (Jason, 2026-12-04). The list grows as answers come in (who raised you, why you lost touch,
// why the job ended, the start's follow-ups for your kind of kid), so until those answers are in it's
// "Question X of around Y": the questions still to be decided are counted as they most likely turn out.
export function questionTotal(w, setup, list = storyQuestions(w, setup)) {
  const a = w.answers || {};
  let total = list.filter((x) => x.chapter !== "preview").length, exact = true;
  if (typeof a.mother !== "boolean" || typeof a.father !== "boolean") { total += 2; exact = false; } // most knew a parent: when + why they lost touch
  else if (knewParent(a) && a.lostAge === null && !w.lostNever) { total += 1; exact = false; } // why you lost touch
  if (!a.jobEnd) total += 1; // why the job ended (always asked once it's answered)
  if (!a.kid) {
    const now = followUps(setup?.meetup, null, setup?.org).length;
    const counts = KIDS.map((k) => followUps(setup?.meetup, k.id, setup?.org).length);
    const likely = Math.round(counts.reduce((s, n) => s + n, 0) / counts.length);
    total += likely - now;
    if (new Set(counts).size > 1) exact = false;
  }
  return { total, exact };
}
function questionCount(n, w, setup, list) {
  const { total, exact } = questionTotal(w, setup, list);
  return `Question ${n} of ${exact ? "" : "around "}${Math.max(n, total)}`;
}
// The question on screen isn't answered yet (or null).
export function storyPageError(w, setup) {
  const list = storyQuestions(w, setup);
  const cur = list[Math.min(w.storyPage || 0, list.length - 1)];
  return cur.done ? null : "Answer the question.";
}

export function storyPageHTML(w, setup) {
  const list = storyQuestions(w, setup);
  const i = Math.min(w.storyPage || 0, list.length - 1);
  const cur = list[i];
  const chapters = [...new Set(list.map((x) => x.chapter === "kid" ? "family" : x.chapter))];
  const here = cur.chapter === "kid" ? "family" : cur.chapter;
  const at = chapters.indexOf(here);
  const dots = chapters.map((c, n) => `<i class="${n === at ? "on" : n < at ? "done" : ""}"></i>`).join("");
  const topic = (x) => (x?.chapter === "kid" ? "family" : x?.chapter);
  const firstOfTopic = i === 0 || topic(list[i - 1]) !== here;
  return `<div class="bs-head">${firstOfTopic ? `<h1>${CHAPTER[cur.chapter]}</h1>` : "<span></span>"}<span class="bs-dots">${dots}</span></div>
    <div class="bs-count">${cur.chapter === "preview" ? "Your finished story" : questionCount(i + 1, w, setup, list)}</div>
    <div class="bs-page" data-bs-page="${cur.chapter}" ${cur.chapter === "preview" ? "data-term-quiet" : ""}>${cur.html}</div>`;
}

// Wire the question. onChange(redraw): redraw = true to rebuild it.
// onSkill(skill, before): a Skill was just picked.
export function bindStory(root, w, { onChange, onSkill }) {
  const a = w.answers;
  root.querySelectorAll("[data-bs-pick]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.bsPick;
    sound.answerPick();
    a[key] = b.dataset.value;
    if (key === "jobEnd") a.jobWhy = null;
    if (key === "kid") { a.f1 = null; a.f2 = null; }
    onChange(true);
  }));
  root.querySelectorAll("[data-bs-yn]").forEach((b) => b.addEventListener("click", () => {
    sound.answerPick();
    a[b.dataset.bsYn] = b.dataset.value === "true";
    if (a.mother || a.father) a.raisedBy = null;
    else { a.lostAge = null; a.lostWhy = null; }
    onChange(true);
  }));
  root.querySelectorAll("[data-bs-text]").forEach((input) => input.addEventListener("input", () => {
    a[input.dataset.bsText] = input.value.replace(/[<>]/g, "");
    onChange(false);
  }));
  root.querySelectorAll("[data-bs-num]").forEach((input) => input.addEventListener("input", () => {
    const n = input.value === "" ? null : Math.floor(Number(input.value));
    a[input.dataset.bsNum] = Number.isFinite(n) ? n : null;
    // Typing an age undoes "Never".
    if (input.dataset.bsNum === "lostAge") {
      if (w.lostNever) { w.lostNever = false; root.querySelector("[data-bs-never]")?.classList.remove("on"); }
      if (a.lostWhy && !lostWhyFor(a.lostAge ?? 0).some((x) => x.id === a.lostWhy)) a.lostWhy = null;
    }
    onChange(false);
  }));
  root.querySelector("[data-bs-never]")?.addEventListener("click", () => {
    w.lostNever = !w.lostNever;
    if (w.lostNever) sound.answerPick(); else sound.answerUndo();
    a.lostAge = null;
    a.lostWhy = null;
    onChange(true);
  });
  const bday = () => {
    const month = Number(root.querySelector('[data-bs-bday="month"]').value) || null;
    let day = Number(root.querySelector('[data-bs-bday="day"]').value) || null;
    if (month && day) day = Math.min(day, [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]);
    a.birthday = { month, day };
    sound.answerPick();
    onChange(true);
  };
  root.querySelectorAll("[data-bs-bday]").forEach((s) => s.addEventListener("change", bday));
  root.querySelectorAll("[data-bs-skill]").forEach((b) => b.addEventListener("click", () => {
    const n = Number(b.dataset.bsSkill);
    const key = `skill${n}`;
    const s = b.dataset.value;
    if (a[key] === s) { sound.answerUndo(); a[key] = null; onChange(true); return; }
    sound.skillPick();
    const before = [a.skill1, a.skill2, a.skill3, a.skill4].filter(Boolean).filter((x) => x !== a[key]);
    a[key] = s;
    onChange(true);
    onSkill?.(s, before);
  }));
}
