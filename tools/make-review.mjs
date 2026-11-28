// Builds "Drafts for review.html" from the app's own data, so the page shows
// exactly the text players see. Usage: node make-review.mjs <project folder>
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const load = (p) => import(pathToFileURL(path.join(root, "public/js/engine", p)).href);
const { ATTRIBUTE_INFO } = await load("attributeinfo.js");
const { SKILL_TEXT, skillFamily } = await load("creation.js");
const { ATTRIBUTES, ATTRIBUTE_NAMES } = await load("config.js");
const { MEANINGS, NETWORK_STATS, ELIMINATION } = await load("network.js");
const { INSIGHT_LEVELS } = await load("insight.js");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const COLORS = { STR: "#ff6673", DEX: "#48c8ff", HTH: "#4ade80", WIL: "#ffcf42", INT: "#ad86ff", PER: "#2dd4bf", CHA: "#ff7ac8", REA: "#f5a742" };

const attrRows = ATTRIBUTES.map((k) => `<tr><td class="k" style="--c:${COLORS[k] || "#9bb0a2"}">${k}<small>${esc(ATTRIBUTE_NAMES[k])}</small></td><td><b>${esc(ATTRIBUTE_INFO[k]?.tagline || "")}</b><br>${esc(ATTRIBUTE_INFO[k]?.text || "")}</td><td class="note"></td></tr>`).join("");

const skillsByAttr = ATTRIBUTES.map((k) => {
  const skills = Object.keys(SKILL_TEXT).filter((s) => skillFamily(s) === k).sort();
  if (!skills.length) return "";
  return skills.map((s, i) => `<tr>${i === 0 ? `<td class="k" rowspan="${skills.length}" style="--c:${COLORS[k]}">${k}</td>` : ""}<td><b>${esc(s)}</b></td><td>${esc(SKILL_TEXT[s])}</td><td class="note"></td></tr>`).join("");
}).join("");

const bands = ["0", "1–3", "4–6", "7–9", "10"];
const netRows = [...NETWORK_STATS, ELIMINATION].map((st) => MEANINGS[st.key].map((m, i) => `<tr>${i === 0 ? `<td class="k" rowspan="5" style="--c:${st.key === "elimination" ? "#ff3b3b" : "#f7d85b"}">${esc(st.label)}</td>` : ""}<td class="band">${bands[i]}</td><td>${esc(m)}</td><td class="note"></td></tr>`).join("")).join("");

const insightRows = INSIGHT_LEVELS.map((l) => `<tr><td class="k" style="--c:#ad86ff">INT ${l.int}<small>${esc(l.name)}</small></td><td>${esc(l.text)}</td><td class="note"></td></tr>`).join("");

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Drafts for review</title>
<style>
:root { --bg: #0b100e; --panel: #101814; --text: #e4efe6; --muted: #9bb0a2; --line: #22352a; }
body { margin: 0; background: var(--bg); color: var(--text); font: 14px/1.5 ui-monospace, Consolas, monospace; }
main { max-width: 980px; margin: 0 auto; padding: 24px 16px 60px; }
h1 { color: #4ade80; margin: 0 0 4px; font-size: 22px; }
h2 { color: #b6f5cf; margin: 32px 0 8px; font-size: 17px; border-bottom: 1px solid var(--line); padding-bottom: 6px; }
p.lead, p.how { color: var(--muted); margin: 4px 0 0; }
table { width: 100%; border-collapse: collapse; background: var(--panel); border: 1px solid var(--line); }
td { padding: 8px 10px; border-top: 1px solid var(--line); vertical-align: top; }
td.k { color: var(--c); font-weight: 800; white-space: nowrap; border-left: 3px solid var(--c); }
td.k small { display: block; color: var(--muted); font-weight: 400; }
td.band { color: var(--muted); white-space: nowrap; }
td.note { width: 26%; border-left: 1px dashed var(--line); }
td.note::before { content: "your notes"; color: #3c5246; font-size: 11px; }
@media (max-width: 640px) { td.note { display: none; } }
</style></head><body><main>
<h1>Drafts for review</h1>
<p class="lead">Text Claude Code drafted for the app, pulled straight from its files (so this is exactly what players see). Tell Claude what to change; it edits the app, and you can regenerate this page.</p>
<p class="how">Generated ${new Date().toISOString().slice(0, 10)}. Sources: engine/attributeinfo.js, engine/creation.js (SKILL_TEXT), engine/network.js (MEANINGS), engine/insight.js.</p>
<h2>Attribute definitions <small>(NEW ATTRIBUTE UNLOCKED cards)</small></h2>
<table>${attrRows}</table>
<h2>Skill descriptions <small>(${Object.keys(SKILL_TEXT).length} Skills, grouped by governing Attribute)</small></h2>
<table>${skillsByAttr}</table>
<h2>Network Profile: what each rating means <small>(by rating band; Punctuality 1–3 is Jason's own example)</small></h2>
<table>${netRows}</table>
<h2>INSIGHT UNLOCKED cards</h2>
<table>${insightRows}</table>
</main></body></html>`;
writeFileSync(path.join(root, "doc-updates", "Drafts for review.html"), html);
console.log("written", Object.keys(SKILL_TEXT).length, "skills");
