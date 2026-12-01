// The player's backstory questions (engine/backstory.js), one chapter per
// page inside the creation wizard's "Your Story" step, ending with a preview
// of the finished backstory and "So now you've decided to become a
// professional…" (the Class step comes next).
import {
  PAGES, AGE_MIN, AGE_MAX, SEXES, RAISED_BY, KIDS, FRIENDS, lostWhyFor, JOB_END, ROUGH, followUps,
  suggestedSkills, knewParent, pageError, writeBackstory, jobFor, LORE, howIntro,
} from "../engine/backstory.js";
import { ALL_SKILLS } from "../engine/config.js";
import { SKILL_TEXT, skillFamily } from "../engine/creation.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { MONTHS } from "../engine/playclock.js";
import { escapeHtml } from "./history.js";

const TITLES = { who: "Who you are", family: "Childhood", kid: "Childhood", lost: "Losing touch", young: "Young adult", adult: "The rough years", how: "How you got here", preview: "Your story" };
// The pages this player sees: "Losing touch" only if they knew a parent.
export function storyPages(a) {
  return [...PAGES.filter((p) => p !== "lost" || knewParent(a)), "preview"];
}
export function storyPageError(page, w, setup) {
  if (page === "preview") return null;
  if (stepsHidden(page, w, setup)) return "One question at a time.";
  // "Losing touch": an age, or "Never".
  if (page === "lost" && w.answers.lostAge === null && !w.lostNever) return "How old were you?";
  return pageError(page, w.answers, setup);
}

// A choice's lore note shows under the choices once it's picked.
const loreNote = (id) => (LORE[id] ? `<p class="bs-lore">${escapeHtml(LORE[id])}</p>` : "");
const pick = (key, list, value) => {
  const chosen = list.find((o) => o.id === value);
  return `<div class="bs-choices">${list.map((o) => `<button type="button" class="choice ${value === o.id ? "on" : ""}" data-bs-pick="${key}" data-value="${escapeHtml(o.id)}">${escapeHtml(o.label)}</button>`).join("")}</div>${chosen?.lore ? loreNote(chosen.lore) : ""}`;
};
// lore: a note under the question itself (it names a term from the world).
const q = (label, html, note = "", lore = null) => `<div class="bs-q"><div class="bs-label">${label}${note ? ` <small>${note}</small>` : ""}</div>${lore ? loreNote(lore) : ""}${html}</div>`;
const textBox = (key, value, placeholder = "", max = 32) => `<input class="bs-input" data-bs-text="${key}" maxlength="${max}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder)}">`;

function skillPicker(n, a) {
  const key = `skill${n}`;
  const others = new Set([1, 2, 3, 4].filter((i) => i !== n).map((i) => a[`skill${i}`]).filter(Boolean));
  const suggested = suggestedSkills(n, a);
  const btn = (s) => `<button type="button" class="skill-pick ${a[key] === s ? "on" : ""}" style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}" data-bs-skill="${n}" data-value="${escapeHtml(s)}" ${others.has(s) ? "disabled" : ""}>${a[key] === s ? `<span class="order">✓</span>` : ""}<b>${escapeHtml(s)}</b><small>${escapeHtml(others.has(s) ? "Already one of your Skills" : SKILL_TEXT[s] || "")}</small></button>`;
  const job = (n === 2 || n === 3) && a[key] ? `<div class="bs-job">Job: ${escapeHtml(jobFor(a[key]))}</div>` : "";
  return `${suggested.length ? `<div class="bs-sub">Suggested</div><div class="skill-grid">${suggested.map(btn).join("")}</div>` : ""}
    <details class="bs-all" ${a[key] && !suggested.includes(a[key]) ? "open" : ""}><summary><span class="bs-all-text">Every Skill</span></summary><div class="skill-grid">${ALL_SKILLS.filter((s) => !suggested.includes(s)).map(btn).join("")}</div></details>${job}`;
}

// Each page shows one question at a time (Jason, 2026-11-30: "a 'next'
// button for each question, and clicking it will take you to the next
// question below it"). A page is a list of steps: { html, done }.
function pageSteps(page, w, setup) {
  const a = w.answers;
  const step = (html, done) => ({ html, done: Boolean(done) });
  if (page === "who") {
    const b = a.birthday || {};
    const days = b.month ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][b.month - 1] : 31;
    return [
      step(q("Sex", pick("sex", SEXES.map((s) => ({ id: s, label: s })), a.sex)), SEXES.includes(a.sex)),
      step(q("How old are you?", `<input class="bs-input bs-num" type="number" min="${AGE_MIN}" max="${AGE_MAX}" data-bs-num="age" data-keep="bs-age" value="${a.age ?? ""}" placeholder="${AGE_MIN}–${AGE_MAX}">`), a.age >= AGE_MIN && a.age <= AGE_MAX),
      step(q("Your birthday", `<div class="birthday-row"><select data-bs-bday="month" aria-label="Month"><option value="">Month</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${b.month === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select>
        <select data-bs-bday="day" aria-label="Day"><option value="">Day</option>${Array.from({ length: days }, (_, i) => `<option value="${i + 1}" ${b.day === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div>`), b.month && b.day),
    ];
  }
  if (page === "family") {
    const yn = (key) => `<div class="bs-choices">${[[true, "Yes"], [false, "No"]].map(([v, l]) => `<button type="button" class="choice ${a[key] === v ? "on" : ""}" data-bs-yn="${key}" data-value="${v}">${l}</button>`).join("")}</div>`;
    const namer = a.mother && a.father ? "your parents" : a.mother ? "your mother" : a.father ? "your father"
      : { grandmother: "your grandmother", grandfather: "your grandfather", foster: "your first foster home", facility: "the facility", corporation: "the corporation", lab: "the lab", self: "nobody you remember" }[a.raisedBy];
    const nameQ = a.mother || a.father ? `What did ${namer} name you?`
      : a.raisedBy === "facility" ? "What did the facility put on your file?" : a.raisedBy === "corporation" ? "What name did the corporation's HR give you?" : a.raisedBy === "lab" ? "What name did the lab write on your file?" : a.raisedBy === "self" ? "What name do you go by?" : a.raisedBy ? `What did ${namer} name you?` : "What name were you given?";
    const neither = a.mother === false && a.father === false;
    return [
      step(q("Did you know your mother?", yn("mother")), typeof a.mother === "boolean"),
      step(q("Did you know your father?", yn("father")) + (neither ? q("Who raised you?", pick("raisedBy", RAISED_BY, a.raisedBy)) : ""), typeof a.father === "boolean" && (!neither || RAISED_BY.some((r) => r.id === a.raisedBy))),
      step(q(nameQ, textBox("name", a.name, "First and last name"), "your character's name"), String(a.name || "").trim()),
    ];
  }
  if (page === "kid") {
    return [
      step(q("What kind of kid were you?", pick("kid", KIDS, a.kid)), a.kid),
      step(q("As a kid, you were a natural at…", skillPicker(1, a), "Skill 1 of 4"), a.skill1),
      step(q("In your early teens, how many friends did you have?", pick("friends", FRIENDS, a.friends)), a.friends),
    ];
  }
  if (page === "lost") {
    const never = a.lostAge === null && w.lostNever;
    return [step(q("How old were you when you lost touch with your parent" + (a.mother && a.father ? "s" : "") + "?",
      `<div class="bs-row"><input class="bs-input bs-num" type="number" min="0" max="${a.age || AGE_MAX}" data-bs-num="lostAge" data-keep="bs-lostAge" value="${a.lostAge ?? ""}" placeholder="Age">
        <button type="button" class="choice ${never ? "on" : ""}" data-bs-never>Never: we're still in touch</button></div>`)
      + (a.lostAge !== null && a.lostAge >= 0 ? q("Why?", pick("lostWhy", lostWhyFor(a.lostAge), a.lostWhy)) : ""), true)];
  }
  if (page === "young") {
    return [
      step(q("Your first real job used…", skillPicker(2, a), "Skill 2 of 4"), a.skill2),
      step(q("What did people at work start calling you?", textBox("nickname", a.nickname, "Your nickname", 40), "your Alias on the Network"), String(a.nickname || "").trim()),
      step(q("Did that job end because you were fired, or because you quit?", pick("jobEnd", [{ id: "fired", label: "Fired" }, { id: "quit", label: "Quit" }], a.jobEnd))
        + (a.jobEnd ? q(a.jobEnd === "fired" ? "Why were you fired?" : "Why did you quit?", pick("jobWhy", JOB_END[a.jobEnd], a.jobWhy)) : ""), a.jobWhy),
    ];
  }
  if (page === "adult") {
    return [
      step(q("Then things got rough. What was the worst of it?", pick("rough", ROUGH, a.rough)), a.rough),
      step(q("What got you through, and still keeps the rent paid?", skillPicker(3, a), "Skill 3 of 4"), a.skill3),
      step(q("What became your hobby?", skillPicker(4, a), "Skill 4 of 4"), a.skill4),
    ];
  }
  if (page === "how") {
    const list = followUps(setup.meetup, a.kid, setup.org);
    return list.map((f, i) => step((i ? "" : `<p class="bs-intro">${escapeHtml(howIntro(setup, a.kid))}</p>`)
      + q(f.label, f.type === "text" ? textBox(f.key, a[f.key], f.placeholder) : pick(f.key, f.options, a[f.key]), "", f.lore),
    f.type === "text" ? String(a[f.key] || "").trim() : f.options.some((o) => o.id === a[f.key])));
  }
  const text = writeBackstory(a, setup);
  return [step(`<div class="bs-story">${text.split("\n\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
      <p class="fine">You can change or add to your backstory any time on your Network Profile.</p>
      <p class="bs-next-line">So now you've decided to become a professional…</p>`, true)];
}
const currentPage = (w) => { const pages = storyPages(w.answers); return pages[Math.min(w.storyPage || 0, pages.length - 1)]; };
// How many of the page's questions are open.
function shownCount(page, w, total) {
  w.shown ||= {};
  return Math.max(1, Math.min(total, w.shown[page] || 1));
}
// Questions still hidden on this page (the bottom Next waits for them).
export function stepsHidden(page, w, setup) {
  if (page === "preview") return 0;
  const total = pageSteps(page, w, setup).length;
  return total - shownCount(page, w, total);
}

export function storyPageHTML(w, setup) {
  const pages = storyPages(w.answers);
  const page = currentPage(w);
  const steps = pageSteps(page, w, setup);
  const shown = shownCount(page, w, steps.length);
  const more = shown < steps.length
    ? `<button type="button" class="menu-btn primary bs-step-next" data-bs-step-next ${steps[shown - 1].done ? "" : "disabled"}>Next</button>` : "";
  const body = steps.slice(0, shown).map((s) => `<div class="bs-step">${s.html}</div>`).join("") + more;
  const dots = pages.map((p, i) => `<i class="${i === (w.storyPage || 0) ? "on" : i < (w.storyPage || 0) ? "done" : ""}"></i>`).join("");
  return `<div class="bs-head"><h1>${TITLES[page]}</h1><span class="bs-dots">${dots}</span></div><div class="bs-page" data-bs-page="${page}">${body}</div>`;
}

// Wire the page. onChange(redraw): redraw = true to rebuild the page.
// onSkill(n, skill, before): a Skill was just picked (for the celebrations).
export function bindStory(root, w, { onChange, onSkill, setup }) {
  const a = w.answers;
  const page = currentPage(w);
  root.querySelector("[data-bs-step-next]")?.addEventListener("click", () => {
    w.shown ||= {};
    w.shown[page] = (w.shown[page] || 1) + 1;
    w.scrollToStep = true;
    onChange(true);
  });
  // The question just opened scrolls into view.
  if (w.scrollToStep) {
    w.scrollToStep = false;
    const opened = root.querySelectorAll(".bs-step");
    requestAnimationFrame(() => opened[opened.length - 1]?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  // Typing (name, nickname, age): the question's Next follows along.
  const refreshStepNext = () => {
    const b = root.querySelector("[data-bs-step-next]");
    if (!b) return;
    const steps = pageSteps(page, w, setup);
    b.disabled = !steps[shownCount(page, w, steps.length) - 1]?.done;
  };
  root.querySelectorAll("[data-bs-pick]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.bsPick;
    a[key] = b.dataset.value;
    if (key === "jobEnd") a.jobWhy = null;
    if (key === "kid") { a.f1 = null; a.f2 = null; }
    onChange(true);
  }));
  root.querySelectorAll("[data-bs-yn]").forEach((b) => b.addEventListener("click", () => {
    a[b.dataset.bsYn] = b.dataset.value === "true";
    if (a.mother || a.father) a.raisedBy = null;
    else { a.lostAge = null; a.lostWhy = null; }
    onChange(true);
  }));
  root.querySelectorAll("[data-bs-text]").forEach((input) => input.addEventListener("input", () => {
    a[input.dataset.bsText] = input.value.replace(/[<>]/g, "");
    onChange(false);
    refreshStepNext();
  }));
  root.querySelectorAll("[data-bs-num]").forEach((input) => input.addEventListener("change", () => {
    const key = input.dataset.bsNum;
    const n = input.value === "" ? null : Math.floor(Number(input.value));
    a[key] = Number.isFinite(n) ? n : null;
    if (key === "lostAge") { w.lostNever = false; if (a.lostWhy && !lostWhyFor(a.lostAge ?? 0).some((x) => x.id === a.lostWhy)) a.lostWhy = null; }
    onChange(true);
  }));
  root.querySelectorAll("[data-bs-num]").forEach((input) => input.addEventListener("input", () => {
    const n = input.value === "" ? null : Math.floor(Number(input.value));
    a[input.dataset.bsNum] = Number.isFinite(n) ? n : null;
    // Typing an age undoes "Never", and the reasons for that age appear
    // straight away (the box keeps its cursor through the redraw).
    if (input.dataset.bsNum === "lostAge") {
      w.lostNever = false;
      if (a.lostWhy && !lostWhyFor(a.lostAge ?? 0).some((x) => x.id === a.lostWhy)) a.lostWhy = null;
      onChange(true);
      return;
    }
    onChange(false);
    refreshStepNext();
  }));
  root.querySelector("[data-bs-never]")?.addEventListener("click", () => {
    w.lostNever = !w.lostNever;
    a.lostAge = null;
    a.lostWhy = null;
    onChange(true);
  });
  const bday = () => {
    const month = Number(root.querySelector('[data-bs-bday="month"]').value) || null;
    let day = Number(root.querySelector('[data-bs-bday="day"]').value) || null;
    if (month && day) day = Math.min(day, [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]);
    a.birthday = { month, day };
    onChange(true);
  };
  root.querySelectorAll("[data-bs-bday]").forEach((s) => s.addEventListener("change", bday));
  root.querySelectorAll("[data-bs-skill]").forEach((b) => b.addEventListener("click", () => {
    const n = Number(b.dataset.bsSkill);
    const key = `skill${n}`;
    const s = b.dataset.value;
    if (a[key] === s) { a[key] = null; onChange(true); return; }
    const before = [a.skill1, a.skill2, a.skill3, a.skill4].filter(Boolean).filter((x) => x !== a[key]);
    a[key] = s;
    onChange(true);
    onSkill?.(s, before);
  }));
}
