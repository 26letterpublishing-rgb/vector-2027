// Display Animations (a GM tab in Explore Features): sample damage shows.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { drawWithLocks } from "../engine/abilities.js";
import { armorTrack, hitArmor } from "../engine/armor.js";
import { CONFIG } from "../engine/config.js";
import { NETWORK_STATS, creditTick, hashSeed, newNetwork, randomProfile, rng } from "../engine/network.js";
import { MAX_DAMAGE, capDamage, computeDamage, damageMultipliers, damageAmp, fightSide } from "../engine/rules.js";
import { fmtDamage } from "../engine/bignum.js";
import { wornArmor } from "../engine/shop.js";
import { endlessHTML, fastForward, newEndless, takeReward } from "../ui/endless.js";
import { openBallGallery } from "../ui/ballgallery.js";
import { escapeHtml } from "../ui/history.js";
import { showMilestoneCard } from "../ui/playerui.js";
import { sound } from "../ui/sound.js";
import { abilitiesHTML } from "./actionstab.js";
import { renderSheet, sheetUnit } from "./sheet.js";
import { $, ENCOUNTER, app, closePanels, combat, damageShow, guest, map, openPractice, openSheet, playAttackFx, roller } from "../main.js";
// Jason (2026-12-06): a preview button first closes the sheet, then plays, so the animation can be seen.
const SHEET_CLOSE_MS = 350;
const thenPlay = (fn) => () => { closePanels(); setTimeout(fn, SHEET_CLOSE_MS); };
// The rest of the app's animations (Jason, 2026-12-04: "Many newer animations aren't in it yet").
import { lottery } from "../engine/abilities.js";
import { ATTRIBUTES, PRONE_RULES, TACKLE_RULES, WEAPONS } from "../engine/config.js";
import { checkTotal, dicePoolForRating } from "../engine/dice.js";
import { INSIGHT_LEVELS } from "../engine/insight.js";
import { attributeRating, exertionMax } from "../engine/rules.js";
import { showDroneDelivery } from "../ui/cartmart.js";
import { music } from "../ui/music.js";
import { showAimingCard, showAttributeAwardCard, showAttributeCard, showExertionCard, showInsightCard, showReverenceCard, showTutorial } from "../ui/playerui.js";
import { resultKind, showResultText } from "../ui/resulttext.js";
import { playRollReveal } from "../ui/rollreveal.js";
import { openVendingMachine } from "../ui/vending.js";
import { HALLUCINATIONS, playHallucination, installMoment } from "../ui/hallucinations.js";
import { KIND_LABELS } from "../engine/hallucinations.js";
import { checkActionUnlocks, showSomethingNew, thresholdHTML } from "./cards.js";
import { BM_DEALERS } from "../engine/blackmarket.js";
import { exploreSelfCheck } from "./sheet.js";
export const DAMAGE_PREVIEWS = [
  // Early game: calm and plain (1-20).
  { label: "Tiny", raw: 1, critical: false, multipliers: [] },
  { label: "Early crit", raw: 3, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "Small", raw: 9, critical: false, multipliers: [{ key: "str", label: "Strength", value: 1.2 }, { key: "phase", label: "Recovery", value: 2 }] },
  { label: "Thousands", raw: 420, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "str", label: "Strength", value: 1.6 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "6 figures", raw: 23000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 2.2 }] },
  { label: "Millions", raw: 160000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  // Trillions and quadrillions read as words; from a quintillion, "e" numbers (Jason, 2026-12-08).
  { label: "Trillions", raw: 160e9, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  // AMPLIFIED (Black Market weapons): the Amp slams down after the multipliers.
  { label: "Amplified", raw: 40, critical: true, amp: 1.8, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "str", label: "Perception", value: 1.6 }, { key: "crit", label: "Critical", value: 2 }] },
  // Into the "e" tier on the last slam: the digits crunch down into "1.08e18".
  { label: "Into e", raw: 9e16, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  // As high as it goes: "∞ INFINITE".
  { label: "∞ Infinite", raw: 4e305, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2.25 }, { key: "crit", label: "Critical", value: 2 }, { key: "double", label: "Double or Nothing ×2", value: 4 }, { key: "str", label: "Perception", value: 25 }] },
];
// Ability combos (Jason, 2026-12-08: "simulate actual abilities being used ... how it would look irl rather than just
// big numbers"). Each one plays its abilities' callouts on the map, then the attack, then the damage show with the
// real damage math (rules.js computeDamage), so the chips, the Amp and the number are what the game would show.
// at: "target" or "attacker" (who the callout floats over). hit: the attack animation. dmg: computeDamage's input.
export const DAMAGE_COMBOS = [
  { label: "Mark + The Opening", who: "Signal Hunter, pistol, PER 4. Mark (×2) and The Opening (a critical) on a target in Execution.",
    calls: [["target", "MARKED ×2"], ["attacker", "THE OPENING"]], hit: "gun",
    dmg: { raw: 8, strRating: 4, attr: "PER", critical: true, targetPhase: "execution", mark: 2 } },
  { label: "Call Out → Kill Window", who: "Signal Hunter, sniper rifle, PER 6. Call Out Staggers them, a critical Mark (×2.5), then Kill Window (Amp ×2).",
    calls: [["target", "STAGGERED"], ["target", "MARKED ×2.5"], ["attacker", "KILL WINDOW"]], hit: "sniper",
    dmg: { raw: 17, strRating: 6, attr: "PER", critical: false, targetPhase: "decision", mark: 2.5, amp: 2, ampName: "Kill Window" } },
  { label: "Black Market gunner", who: "Black Courier, Erasure Beam (Amp ×2) with Black Market Arsenal (×1.5) and Amp rounds (×1.25), PER 8, Redline, a critical on a target in Recovery.",
    calls: [["attacker", "REDLINE!"]], hit: "beam",
    dmg: { raw: 24, strRating: 8, attr: "PER", critical: true, targetPhase: "recovery", stim: 1.5, stimName: "Redline", amp: 3.75, ampName: "Erasure Beam ×3 · Amp rounds ×1.25" } },
  { label: "Cyborg haymaker", who: "Cyborg Ninja, two Cybernetic Arms at Milestone 20 (Amp ×4), STR 8: a 4-hex Momentum run-up and Mega-Power Melee (3 Exertion) into a target in Recovery.",
    calls: [["attacker", "MEGA-POWER"]], hit: "katana",
    dmg: { raw: 13, strRating: 8, attr: "STR", critical: false, targetPhase: "recovery", momentum: 2, momentumHexes: 4, boost: 1.5, boostName: "Mega-Power Melee", amp: 4, ampName: "Cybernetic Arms" } },
  { label: "Ghostwalker Overwrite", who: "Ghostwalker, revolver, PER 6, Joker. Overwrite (Null rolled 13: Amp ×2.3), a critical on a target in Preparation.",
    calls: [["attacker", "OVERWRITE ×2.3"]], hit: "gun",
    dmg: { raw: 9, strRating: 6, attr: "PER", critical: true, targetPhase: "preparation", amp: 2.3, ampName: "Overwrite", joker: true } },
  { label: "Marked grenade", who: "Frag grenade, STR 5, one Cybernetic Arm at Milestone 10 (Amp ×2), Redline, on a Marked target (×2) in the same hex.",
    calls: [["target", "MARKED ×2"], ["attacker", "REDLINE!"]], hit: "grenade",
    dmg: { raw: 17, strRating: 5, attr: "STR", critical: false, targetPhase: "decision", mark: 2, stim: 1.5, stimName: "Redline", amp: 2, ampName: "Cybernetic Arm" } },
  { label: "The whole table", who: "Late game, everything at once: a Signal Hunter with an Erasure Beam and Amp rounds, Kill Window, a critical Mark, Redline, Showstopper ×1.5, Joker, PER 8, a critical on a target in Recovery.",
    calls: [["target", "MARKED ×2.5"], ["attacker", "REDLINE!"], ["attacker", "KILL WINDOW"]], hit: "beam",
    dmg: { raw: 30, strRating: 8, attr: "PER", critical: true, targetPhase: "recovery", mark: 2.5, stim: 1.5, stimName: "Redline", show: 1.5, amp: 5, ampName: "Erasure Beam ×2 · Amp rounds ×1.25 + Kill Window", joker: true } },
  // Jason (2026-12-08): "in a Disneyland magical perfect world where its milestone 85 and a party of 3 helping one
  // character deal the most damage ... a scripted event that outputs insane damage. ill let you decide details."
  // Claude's script: a Black Courier with a Bloodhound Rifle (Milestone Amp 1 + 0.1 × 85 = ×9.5) that Aftermarket blessed
  // with all four buffs (2d10 → 4d12, all 12s = 48), Black Market Arsenal ×1.5, Amp rounds ×1.25, PER 16 (×25), Joker,
  // Opportunist (Recovery ×2.25), Redline, Broken Vessel Shot (6 Exertion: ×4), Showstopper ×1.5 and a critical.
  // The party: a Signal Hunter (a critical Mark, ×2.5) and two Chaos Engineers (both Double or Nothing: ×4; both in
  // Critical Mass, both roll a 20: Amp ×3 × ×3). Amp ×192.4 on 12 multipliers: 5.26e26.
  { label: "Milestone 85: the dream hit", epic: true,
    who: "A perfect world at Milestone 85. Three allies set up one Black Courier: a Signal Hunter's critical Mark, two Chaos Engineers' Double or Nothing (×4) and Critical Mass (two natural 20s). Then a Bloodhound Rifle with every Aftermarket buff, PER 16, Arsenal, Amp rounds, Joker, Redline, Broken Vessel Shot, Showstopper and a critical, into a target in Recovery. About 5.26e26.",
    calls: [["attacker", "MILESTONE 85"], ["ally1", "MARKED ×2.5"], ["ally2", "DOUBLE OR NOTHING"], ["ally3", "DOUBLE OR NOTHING ×4"],
      ["ally2", "CRITICAL MASS"], ["ally3", "CRITICAL MASS"], ["ally2", "d20 = 20!"], ["ally3", "d20 = 20!"],
      ["attacker", "AFTERMARKET ×4"], ["attacker", "REDLINE!"], ["attacker", "BROKEN VESSEL ×4"], ["target", "OPPORTUNIST"], ["attacker", "SHOWSTOPPER"]],
    step: 520, hit: "bloodhound",
    dmg: { raw: 48, strRating: 16, attr: "PER", critical: true, targetPhase: "recovery", phaseMult: 2.25, mark: 2.5, stim: 1.5, stimName: "Redline", show: 1.5,
      boost: 3, boostName: "Broken Vessel Shot", joker: true,
      mults: [{ key: "aftermarket", label: "Aftermarket", value: 1.5 }, { key: "double", label: "Double or Nothing ×2", value: 4 }],
      amp: 9.5 * 1.5 * 1.25 * 1.2 * 3 * 3, ampName: "Bloodhound ×9.5 · Arsenal · Amp rounds · Aftermarket · Critical Mass ×2" } },
];
// ---------- Display Animations (GM tab, Explore Features) ----------
// Jason, 2026-11-28: "a new tab for the GM called display animations, where
// you can click various damage values to show how the animation looks."
export const animTabAllowed = () => !guest && !ENCOUNTER && app.view === "gm";
export function syncAnimTab() {
  const on = animTabAllowed();
  $("animTab").classList.toggle("hidden", !on);
  $("cabinetTabs").style.setProperty("--tab-count", on ? 6 : 5);
  if (!on && app.sheetTab === "animations") { app.sheetTab = "attributes"; if ($("cabinet").classList.contains("open")) openSheet("attributes"); }
}
export const ANIM_VALUES = [1, 3, 8, 15, 20, 45, 150, 999, 4500, 25000, 480000, 7.5e6, 3.2e9, 1.92e12, 1e15, 2.5e18, 5.26e26, 1e100, MAX_DAMAGE];
export const animState = { crit: false, phase: "decision", attr: "none", target: null };
export const animTarget = () => combat.unit(animState.target) || sheetUnit();
export function animationsHTML(c) {
  const seg = (key, options) => `<div class="seg anim-seg">${options.map(([v, label]) => `<button type="button" data-anim-opt="${key}" data-v="${v}" class="${animState[key] === v ? "on" : ""}">${label}</button>`).join("")}</div>`;
  if (!combat.unit(animState.target)) animState.target = sheetUnit().id;
  c = animTarget().character;
  const others = combat.state.units.filter((u) => u.id !== animTarget().id && u.pos);
  const who = combat.state.units.map((u) => [u.id, escapeHtml(u.character.name)]);
  return `<button type="button" class="bg-open" data-anim-balls>🎱 Examine Balls</button>
    <div class="equip-head">Level Up Endless <small>Abilities playtest</small></div>
    ${endlessHTML(app.endless, abilitiesHTML)}
    <div class="anim-intro">Plays a sample hit on <b>${escapeHtml(c.name)}</b>, wearing their armor. Nobody loses HP or armor.</div>
    <div class="setting"><div>Who gets hit</div>${seg("target", who)}</div>
    <div class="equip-head">Damage</div>
    <div class="anim-values">${ANIM_VALUES.map((v) => `<button type="button" class="chip-btn anim-val" data-anim-dmg="${v}">${v >= 1e6 ? fmtShort(v) : v.toLocaleString()}</button>`).join("")}</div>
    <div class="anim-custom"><label>Any amount <input type="number" min="0" step="1" value="1234" data-anim-custom aria-label="Damage amount"></label><button type="button" class="chip-btn go" data-anim-play>Play</button></div>
    <div class="equip-head">Multipliers that slam down first</div>
    <div class="setting"><div>Critical<small>×2</small></div>${seg("crit", [[false, "no"], [true, "yes"]])}</div>
    <div class="setting"><div>Target's phase<small>Prep/Exec ×1.5 · Recovery ×2</small></div>${seg("phase", [["decision", "Decision"], ["execution", "Exec"], ["recovery", "Recovery"]])}</div>
    <div class="setting"><div>Attribute<small>Strength (punch) or Perception (gun)</small></div>${seg("attr", [["none", "none"], ["STR", "STR ×2.2"], ["PER", "PER ×3"]])}</div>
    <div class="equip-head">Damage presets</div>
    <div class="dmg-preview-btns">${DAMAGE_PREVIEWS.map((p, i) => `<button type="button" class="chip-btn" data-anim-preset="${i}">${p.label}</button>`).join("")}</div>
    <div class="equip-head">Ability combos <small>the real abilities and damage math</small></div>
    ${others.length ? `<div class="combo-list">${DAMAGE_COMBOS.map((p, i) => `<div class="combo-row"><button type="button" class="chip-btn" data-anim-combo="${i}">${escapeHtml(p.label)}</button><small>${escapeHtml(p.who)}</small></div>`).join("")}</div><small class="fine">${escapeHtml(others[0].character.name)} attacks ${escapeHtml(c.name)} on the map.</small>`
      : `<small class="fine">Place the fighters on the map to see the combos.</small>`}
    <div class="equip-head">Attack animations</div>
    ${others.length ? `<div class="anim-values">
      <button type="button" class="chip-btn" data-anim-fx="punch">👊 Punch hit</button>
      <button type="button" class="chip-btn" data-anim-fx="punch-miss">💨 Punch dodged</button>
      <button type="button" class="chip-btn" data-anim-fx="shot">🔫 Gunshot hit</button>
      <button type="button" class="chip-btn" data-anim-fx="shot-miss">🔫 Gunshot miss</button>
      <button type="button" class="chip-btn" data-anim-fx="reload">Reload sound</button>
      <button type="button" class="chip-btn" data-anim-fx="draw">Draw sound</button>
    </div><small class="fine">${escapeHtml(others[0].character.name)} attacks ${escapeHtml(c.name)} on the map.</small>
    ${MAP_GROUPS.map(([head, keys]) => `<div class="equip-head">${head}</div><div class="anim-values">${keys.map((k) => `<button type="button" class="chip-btn" data-anim-fx="${k}">${MORE_FX[k][0]}</button>`).join("")}</div>`).join("")}`
    : `<small class="fine">Place the fighters on the map to see attacks.</small>`}
    ${SHOW_GROUPS.map(([head, keys]) => `<div class="equip-head">${head}</div><div class="anim-values">${keys.map((k) => `<button type="button" class="chip-btn" data-anim-show="${k}">${SHOWS[k][0]}</button>`).join("")}</div>`).join("")}
    ${hallucinationsHTML()}
    <small class="fine">Cards and popups are previews: nothing is unlocked, saved to an inbox or marked as seen.</small>`;
}
// Ghost Eyes hallucinations (Jason, 2026-12-06): every one as it plays in the final build (ui/hallucinations.js).
// Jason (2026-12-07): "Its very important to test all the hallucinations in explore features as they work in a live
// game since they are so rare." So each has an Activate button that first goes to the screen it shows on: a
// player's own view (never the GM's), a running fight or no fight, the right sheet tab, and for the true ones
// (✦) some sample hidden information when this fighter has none. Then it plays exactly as in a campaign.
const GHOST_WHERE = { in: "In a fight", out: "Out of a fight", any: "Anywhere" };
const ghostWhere = (h) => `${KIND_LABELS[h.kind]} · ${h.kind === "wake" ? "Away (3 min untouched)" : GHOST_WHERE[h.fight]}`; // its category (Jason, 2026-12-22)
function hallucinationsHTML() {
  const row = (h) => `<div class="ge-try-row"><span class="ge-try-n">${h.n}</span><span class="ge-try-name" title="${escapeHtml(h.gmName || h.name)}">${h.truth ? "✦ " : ""}${escapeHtml(h.gmName || h.name)}<small>${ghostWhere(h)}</small></span><button type="button" class="chip-btn" data-anim-ghost="${h.id}">Activate</button></div>`;
  return `<div class="equip-head">Ghost Eyes hallucinations (${HALLUCINATIONS.length})</div>
    <small class="fine">Activate takes you to the screen it shows on (a player's own view, in or out of a fight, the right tab) and plays it exactly as in a campaign. ✦ = a true one: it uses sample hidden information if this fighter has none. Long ones (black and white, red tint, tabs, title) keep going: Clear all reloads Explore Features.</small>
    <div class="ge-try-list">${[...HALLUCINATIONS].sort((x, y) => x.n - y.n).map(row).join("")}</div>
    <div class="anim-values"><button type="button" class="chip-btn" data-anim-ghost-install>Install moment (Null appears)</button><button type="button" class="chip-btn warn" data-anim-ghost-clear>Clear all (reload)</button></div>
    <small class="fine" data-anim-ghost-said aria-live="polite"></small>`;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A short magenta line at the bottom of the screen: what to do next to see it (e.g. "Attack Jimmy Doe").
function ghostHint(text) {
  document.querySelector(".ge-explore-hint")?.remove();
  if (!text) return;
  const d = document.createElement("div");
  d.className = "ge-explore-hint"; d.textContent = text;
  d.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2100;max-width:92vw;padding:8px 14px;border-radius:10px;background:rgba(20,0,16,.92);border:1px solid #ff3fa4;color:#ffb3dc;font:13px/1.35 ui-monospace,Consolas,monospace;text-align:center;pointer-events:none";
  document.body.append(d);
  setTimeout(() => d.remove(), 9000);
}
const enemyName = (c) => combat.state.units.find((u) => fightSide(u.character) === "npc" && !u.defeated)?.character.name || "an enemy";
const firstSkill = (c) => (Array.isArray(c.skills) ? c.skills.map((s) => s?.name || s) : Object.keys(c.skills || {})).find(Boolean) || "Awareness";
// Per hallucination: before(c) sets up its screen (may return { character, chapter } to play with, and undo()),
// after(c) the step that makes it show, hint(c) what the player does next.
const GHOST_STAGE = {
  "inbox-death": { after: async () => { await wait(300); $("inboxBtn")?.click(); }, hint: () => "Tap the GM's message to open it." },
  // It lives in practice: open that first, and wait for the Training Dummy to stand there.
  scarecrow: { before: async (c) => {
    openPractice(c);
    const there = () => { const f = document.querySelector(".practice-layer iframe"); return f?.contentWindow?.vectorScarecrow && f.contentDocument.querySelectorAll("#map .token").length > 1; };
    for (let i = 0; i < 50 && !there(); i += 1) await wait(200);
    await wait(900);
  } },
  "badge-99": { hint: () => "Watch the Inbox button." },
  "name-swap": { hint: () => "Another player's sheet: it ends when you scroll, change tabs, or 15 s after a tap." },
  // Explore Features has no play clock (rooms only): show it while the clock races, then hide it again.
  "clock-race": { before: async () => { app.previewPlayClock = true; await wait(300); return { undo: () => setTimeout(function off() { if ($("playClockText")?.classList.contains("ge-masked")) setTimeout(off, 500); else app.previewPlayClock = false; }, 1000) }; },
    hint: () => "When the 9s run off the screen, tap anywhere." },
  "crit-fail-storm": { after: async (c) => { await wait(400); exploreSelfCheck(c, firstSkill(c)); }, hint: (c) => `Rolling ${firstSkill(c)}: Critical Fail comes when the dice close.` },
  "dice-all-ones": { after: async (c) => { await wait(400); exploreSelfCheck(c, firstSkill(c)); }, hint: (c) => `Rolling ${firstSkill(c)}: the dice land on 1 (the real result is used).` },
  "blue-screen": { hint: (c) => `Wait for ${c.name}'s turn.` },
  "pathetic": { hint: (c) => `Attack ${enemyName(c)}: when your damage dice land, it counts down to 1 (a fake-out: the real damage still lands).` },
  "seven-digit-hit": { hint: (c) => `When ${enemyName(c)} hits ${c.name} (or in 45 s), a 7-digit hit shows.` },
  "whispers": { hint: () => "Tap anywhere to stop the whispers." },
  "reversed-text": { hint: () => "Tap anywhere: the text reverses for 10 s." },
  "crying-096": { hint: () => "Listen. Then open the sheet's Network tab." },
  "dead-buttons": { hint: () => "Tap anything 5 times." },
  "upside-down": { hint: () => "Tap twice to turn it back." },
  "kill-tasks": { before: async () => { openSheet("network"); await wait(600); } },
  "task-death": { before: async () => { openSheet("network"); await wait(600); } },
  "hidden-attribute": { before: (c) => {
    const k = ["WIL", "INT", "PER", "CHA", "REA", "HTH", "DEX", "STR"].find((x) => c.attributes?.[x] && !c.attributes[x].visible);
    if (k) return null;
    const hide = ["WIL", "CHA", "PER", "INT"].find((x) => c.attributes?.[x]?.visible);
    if (!hide) return null;
    c.attributes[hide].visible = false; renderSheet();
    return { undo: () => setTimeout(() => { c.attributes[hide].visible = true; renderSheet(); }, 3500) };
  } },
  "dealer-honesty": { before: (c) => (Object.keys(c.bm?.showing || {}).length ? null : { character: { ...c, bm: { ...(c.bm || {}), showing: [{ id: "sample", dealer: BM_DEALERS[0].name }] } } }) },
  "network-rating": { before: (c) => (Object.keys(c.network?.ratings || {}).length ? null : { character: { ...c, network: { ...(c.network || {}), ratings: { [NETWORK_STATS[0].key]: 7 } } } }) },
  "order-fate": { before: (c) => ((c.bmOrders || []).some((o) => o.status !== "done" && o.outcome) ? null : { character: { ...c, bmOrders: [...(c.bmOrders || []), { id: "ge-sample", name: "Sample order", dealer: BM_DEALERS[0].name, status: "shipping", outcome: "fake" }] } }) },
  "vector-score-title": { before: (c) => (c.network?.vectorScore != null ? null : { character: { ...c, network: { ...(c.network || {}), vectorScore: 63 } } }) },
  "chapter-banner": { before: () => ({ chapter: "The Long Night" }) },
};
async function previewHallucination(root, id) {
  const said = root.querySelector("[data-anim-ghost-said]");
  const h = HALLUCINATIONS.find((x) => x.id === id);
  if (!h) return;
  if (said) said.textContent = "";
  ghostHint("");
  // A player's own view: the fighter whose sheet is showing if that's a PC, else the first PC.
  const shown = animTarget();
  const pill = document.querySelector(`.pc-pill[data-view="${CSS.escape(String(shown?.id))}"]`) || document.querySelector(".pc-pill");
  if (app.view === "gm" || !document.querySelector(`.pc-pill.on`)) pill?.click();
  // In a fight, or out of one.
  const s = combat.state;
  if (h.fight === "in") {
    if (s.status === "ended") combat.reset();
    if (combat.state.status === "setup") combat.begin();
    if (combat.state.paused) combat.resume();
  } else if (h.fight === "out" && s.status !== "setup") combat.reset();
  app.sig = "";
  closePanels();
  await wait(SHEET_CLOSE_MS + (h.fight === "in" ? 400 : 0));
  const c = combat.unit(app.view)?.character || shown?.character;
  const stage = GHOST_STAGE[id] || {};
  const prep = (await stage.before?.(c)) || {};
  const result = await playHallucination(id, { character: prep.character || null, chapter: prep.chapter || "" });
  prep.undo?.();
  if (!result.ok) { openSheet("animations"); ghostHint(`Nothing to show: ${result.reason}.`); return; }
  await stage.after?.(c);
  const hint = stage.hint?.(c);
  if (hint) ghostHint(hint);
}
export const fmtShort = (v) => (v >= 1e18 ? fmtDamage(v) : v >= 1e15 ? `${+(v / 1e15).toFixed(2)} quadrillion` : v >= 1e12 ? `${+(v / 1e12).toFixed(2)} trillion` : v >= 1e9 ? `${+(v / 1e9).toFixed(1)} billion` : `${+(v / 1e6).toFixed(1)} million`);
// A hit of about `amount` with the chosen multipliers: the dice total is
// worked backwards so the slams land on (about) that number.
export function animPreview(amount) {
  const mults = [];
  if (animState.attr === "STR") mults.push({ key: "str", label: "Strength", value: 2.2 });
  if (animState.attr === "PER") mults.push({ key: "str", label: "Perception", value: 3 });
  const phaseMult = CONFIG.damageMultiplierByPhase[animState.phase] ?? 1;
  if (phaseMult !== 1) mults.push({ key: "phase", label: animState.phase.replace(/^./, (ch) => ch.toUpperCase()), value: phaseMult });
  if (animState.crit) mults.push({ key: "crit", label: "Critical", value: 2 });
  mults.sort((a, b) => a.value - b.value);
  const product = mults.reduce((p, m) => p * m.value, 1);
  const raw = Math.max(1, Math.ceil(Math.max(0, amount) / product));
  return { label: "custom", raw, critical: animState.crit, multipliers: mults };
}
export function bindAnimations(root) {
  root.querySelectorAll("[data-anim-dmg]").forEach((b) => b.addEventListener("click", thenPlay(() => previewDamage(animTarget(), animPreview(Number(b.dataset.animDmg))))));
  root.querySelector("[data-anim-play]")?.addEventListener("click", () => {
    const v = Number(root.querySelector("[data-anim-custom]").value);
    if (Number.isFinite(v) && v >= 0) thenPlay(() => previewDamage(animTarget(), animPreview(v)))();
  });
  root.querySelectorAll("[data-anim-combo]").forEach((b) => b.addEventListener("click", thenPlay(() => playCombo(DAMAGE_COMBOS[Number(b.dataset.animCombo)]))));
  root.querySelectorAll("[data-anim-preset]").forEach((b) => b.addEventListener("click", thenPlay(() => previewDamage(animTarget(), DAMAGE_PREVIEWS[Number(b.dataset.animPreset)]))));
  root.querySelectorAll("[data-anim-opt]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.animOpt;
    animState[key] = key === "crit" ? b.dataset.v === "true" : b.dataset.v;
    renderSheet();
  }));
  root.querySelectorAll("[data-anim-fx]").forEach((b) => b.addEventListener("click", thenPlay(() => playAnimFx(b.dataset.animFx))));
  root.querySelectorAll("[data-anim-show]").forEach((b) => b.addEventListener("click", () => { sound.unlock?.(); thenPlay(() => SHOWS[b.dataset.animShow]?.[1]())(); }));
  root.querySelectorAll("[data-anim-ghost]").forEach((b) => b.addEventListener("click", () => { sound.unlock?.(); previewHallucination(root, b.dataset.animGhost); }));
  root.querySelector("[data-anim-balls]")?.addEventListener("click", () => { sound.unlock?.(); openBallGallery(animTarget().character); });
  root.querySelector("[data-anim-ghost-install]")?.addEventListener("click", thenPlay(() => installMoment()));
  root.querySelector("[data-anim-ghost-clear]")?.addEventListener("click", () => location.reload());
  // Level Up Endless (Abilities playtest).
  root.querySelectorAll("[data-endless]").forEach((b) => b.addEventListener("click", () => {
    const what = b.dataset.endless;
    if (what === "start") app.endless = newEndless();
    else if (what === "stop") app.endless = null;
    else if (what === "pools" && app.endless) app.endless.c.testPools = app.endless.c.testPools === false;
    else if (what === "ten" && app.endless) fastForward(app.endless, 10);
    else if (what === "milestone" && app.endless) {
      const state = app.endless;
      const n = ++state.n;
      state.c.milestonesSeen = n - 1;
      const drawn = drawWithLocks(state.c);
      showMilestoneCard(state.c, { n, ...drawn }, {
        onPick: (pick, marks) => { takeReward(state, n, pick, { options: drawn.options, ...marks }); renderSheet(); },
        onLater: () => { state.n -= 1; renderSheet(); }, // closed without choosing: try again
      });
    }
    renderSheet();
  }));
}
// Attack animations without touching the fight: the first other fighter on
// the map attacks the sheet's fighter.
export function playAnimFx(kind) {
  const target = animTarget();
  const attacker = combat.state.units.find((u) => u.id !== target.id && u.pos);
  if (!attacker || !target.pos) return;
  sound.unlock?.();
  const ev = { attackerId: attacker.id, targetId: target.id, from: { ...attacker.pos }, to: { ...target.pos } };
  if (kind === "reload") return playAttackFx({ type: "reload" });
  if (kind === "draw") return playAttackFx({ type: "draw" });
  if (MORE_FX[kind]) return MORE_FX[kind][1](ev, attacker, target);
  if (kind.startsWith("punch")) {
    playAttackFx({ type: "swing", ...ev });
    setTimeout(() => {
      if (kind === "punch") { playAttackFx({ type: "damage", ...ev, kind: "punch" }); map.flash(target.id); sound.hit({ critical: false }); }
      else { playAttackFx({ type: "missed", ...ev, kind: "punch" }); sound.miss(); }
    }, 120);
    return;
  }
  playAttackFx({ type: "shot", ...ev });
  setTimeout(() => {
    if (kind === "shot") { playAttackFx({ type: "damage", ...ev, kind: "gun" }); map.flash(target.id); sound.bulletHit({ critical: false }); }
    else playAttackFx({ type: "missed", ...ev, kind: "gun" });
  }, 230);
}

export function previewDamage(unit, p) {
  if (!unit || damageShow.active) return;
  // Amp: every multiplier above ×1 becomes ×(value × Amp).
  const mults = p.amp ? p.multipliers.map((m) => (m.value > 1 ? { ...m, amped: m.value * p.amp } : m)) : p.multipliers;
  const plain = Math.floor(capDamage(p.multipliers.reduce((v, m) => v * m.value, p.raw)) + 1e-9);
  const amount = p.amp ? Math.floor(capDamage(mults.reduce((v, m) => v * (m.amped ?? m.value), p.raw)) + 1e-9) : plain;
  showSampleHit(unit, { amount, critical: p.critical, raw: p.raw, multipliers: mults, amp: p.amp ? { value: p.amp, name: "Amp", before: plain } : null });
}

// An ability combo: the callouts, the attack, then the damage show with the real numbers.
const COMBO_HITS = { gun: "officer-9", sniper: "longbow-sniper", beam: "erasure-beam", bloodhound: "bloodhound-rifle" };
export function playCombo(combo) {
  const target = animTarget();
  const attacker = combat.state.units.find((u) => u.id !== target.id && u.pos);
  if (!attacker || !target.pos || damageShow.active) return;
  sound.unlock?.();
  const ev = { attackerId: attacker.id, targetId: target.id, from: { ...attacker.pos }, to: { ...target.pos } };
  const step = combo.step || 750;
  // Allies (the dream hit): the other fighters on the map, or spots around the attacker when there aren't enough.
  const others = combat.state.units.filter((u) => u !== target && u !== attacker && u.pos);
  const r = combat.board?.radius || 32;
  const SPOTS = [[-1.6, -1.2], [1.6, -1.2], [0, 1.8]];
  const allyPos = (n) => others[n - 1]?.pos || { x: attacker.pos.x + SPOTS[(n - 1) % 3][0] * r, y: attacker.pos.y + SPOTS[(n - 1) % 3][1] * r };
  const where = (at) => (at === "target" ? target.pos : /^ally\d$/.test(at) ? allyPos(Number(at.slice(4))) : attacker.pos);
  combo.calls.forEach(([at, text], i) => setTimeout(() => map.callout(where(at), text, combo.epic ? 1700 : 1300), i * step));
  const hitAt = combo.calls.length * step + 200;
  const damage = computeDamage(combo.dmg);
  const show = () => showSampleHit(target, { amount: damage.applied, critical: Boolean(combo.dmg.critical), raw: damage.raw, multipliers: damageMultipliers(damage, combo.dmg.targetPhase), amp: damageAmp(damage), kind: combo.hit === "katana" ? "melee" : "gun" });
  setTimeout(() => {
    if (combo.hit === "katana") { playAttackFx({ type: "swing", ...ev, weapon: "katana" }); setTimeout(() => { landHit(ev, "punch", combo.dmg.critical); show(); }, 120); }
    else if (combo.hit === "grenade") { rocketAt(ev, { thrown: true, reach: 3 }); setTimeout(show, flightMs(0.6) + 150); }
    else { playAttackFx({ type: "shot", ...ev, weapon: COMBO_HITS[combo.hit] || "officer-9" }); setTimeout(() => { landHit(ev, "gun", combo.dmg.critical); show(); }, 230); }
  }, hitAt);
}

// A sample hit on a fighter, wearing their armor (on a copy: nobody loses HP or armor).
function showSampleHit(unit, { amount, critical, raw, multipliers, amp, kind }) {
  const before = { ...unit.character.hp };
  // The fighter's worn armor takes the hit first (on a copy: nothing really breaks).
  const worn = JSON.parse(JSON.stringify({ ...wornArmor(unit.character), six: null }));
  const armorBefore = armorTrack(worn).map((pt) => ({ ...pt }));
  const hit = hitArmor(worn, amount);
  // Small hits break a few marks; the big ones knock the fighter down.
  const after = hit.remaining <= 0 ? { ...before }
    : hit.remaining < 100
      ? { stability: Math.max(0, before.stability - 2), core: before.stability >= 2 ? before.core : Math.max(0, before.core - 1) }
      : { stability: 0, core: 0 };
  const armor = armorBefore.length ? { before: armorBefore, broke: hit.broke.map((pt) => ({ slot: pt.slot, index: pt.index, shape: pt.shape, threshold: pt.threshold })), through: hit.remaining } : null;
  damageShow.play({ type: "damage", targetId: unit.id, amount, critical, raw, multipliers, amp, before, after, armor, kind, preview: true });
}

// Explore Features fighters: a stable made-up Network ID and demo ratings
// (seeded by the fighter, so they don't change between visits).
export function demoNetwork(c) {
  const random = rng(hashSeed(c.id));
  c.profile ||= randomProfile(c.race || "Human", random);
  if (!c.network) {
    c.network = newNetwork();
    for (const s of NETWORK_STATS) c.network.ratings[s.key] = Math.floor(random() * 11);
    c.network.elimination = random() < 0.5 ? 1 + Math.floor(random() * 10) : 0;
    // A few sessions' worth of change so the Credit Score has moved.
    for (let i = 0; i < 4; i += 1) creditTick(c.network, Math.floor(random() * 6), random);
  }
}

// ---------- The rest of the app's animations (Jason, 2026-12-04) ----------
// "Animation test section in Explore Features is out of date. Many newer animations aren't in it yet."
// Each button plays the real animation with sample data; nothing in the fight changes.
const flightMs = (sec) => (sec * 1000) / Math.max(0.1, app.clockScale || 1); // same timing as main.js
function landHit(ev, kind, critical = false) {
  playAttackFx({ type: "damage", ...ev, kind });
  map.flash(ev.targetId);
  if (kind === "gun") sound.bulletHit({ critical }); else sound.hit({ critical });
}
const meleeHit = (ev, extra) => { playAttackFx({ type: "swing", ...ev, ...extra }); setTimeout(() => landHit(ev, "punch"), 120); };
const gunHit = (ev, extra, delay = 230) => { playAttackFx({ type: "shot", ...ev, ...extra }); setTimeout(() => landHit(ev, "gun"), delay); };
// A rocket (or a thrown grenade): launch, its flight, the boom where it lands.
function rocketAt(ev, { seconds = 0.6, zigzag = false, reach = 3, flash = false, thrown = false, count = 1, grenade = null } = {}) {
  playAttackFx({ type: thrown ? "throw" : "rocket-fire", ...ev });
  for (let i = 0; i < count; i += 1) {
    const s = seconds + i * 0.15;
    playAttackFx({ type: "rocket-flight", ...ev, seconds: s, zigzag, grenade: thrown ? grenade || "frag-grenade" : undefined });
    setTimeout(() => playAttackFx({ type: "explosion", at: { ...ev.to }, reach, flash }), flightMs(s));
  }
}
const autoRounds = (id) => WEAPONS[id]?.auto?.rounds || 3;
// Map animations: [button label, play(ev, attacker, target)].
const MORE_FX = {
  katana: ["🗡️ Katana slash", (ev) => meleeHit(ev, { weapon: "katana" })],
  "laser-sword": ["Mech Laser Sword", (ev) => meleeHit(ev, { weapon: "mech-sword", laser: true })],
  "shot-shotgun": ["Shotgun", (ev) => gunHit(ev, { weapon: "combat-shotgun" })],
  "shot-sniper": ["Sniper rifle", (ev) => gunHit(ev, { weapon: "longbow-sniper" })],
  "shot-rifle": ["Rifle", (ev) => gunHit(ev, { weapon: "hunting-rifle-3006" })],
  "shot-smg": ["SMG", (ev) => gunHit(ev, { weapon: "compact-pdw" })],
  "shot-quiet": ["Silenced shot", (ev) => gunHit(ev, { weapon: "officer-9", quiet: true })],
  burst: ["3-Round Burst", (ev) => gunHit(ev, { weapon: "combat-rifle", burst: true }, 3 * 85 + 150)],
  "full-auto": ["Full Auto", (ev) => gunHit(ev, { weapon: "sprayer-mini-smg", burst: true }, autoRounds("sprayer-mini-smg") * 85 + 150)],
  minigun: ["Mech Minigun", (ev) => gunHit(ev, { weapon: "mech-minigun", minigun: true }, 10 * 45 + 150)],
  rocket: ["🚀 Rocket", (ev) => rocketAt(ev, { weapon: "rocket-launcher" })],
  "mech-rockets": ["Mech Rockets", (ev) => rocketAt(ev, { zigzag: true, count: 3, reach: 2 })],
  grenade: ["💣 Grenade", (ev) => rocketAt(ev, { thrown: true, reach: 2 })],
  flashbang: ["Flashbang", (ev) => rocketAt(ev, { thrown: true, reach: 2, flash: true, grenade: "flashbang" })],
  crit: ["💥 Critical burst", (ev, a, t) => {
    landHit(ev, "punch", true);
    map.burst(t.pos);
    const ringEl = $("ring");
    ringEl.classList.remove("ring-hit"); void ringEl.getBoundingClientRect(); ringEl.classList.add("ring-hit");
  }],
  stagger: ["Stagger", (ev, a, t) => playAttackFx({ type: "stagger", unitId: t.id, seconds: 2 })],
  tackle: ["Tackle", (ev) => { playAttackFx({ type: "swing", ...ev }); setTimeout(() => playAttackFx({ type: "tackled", ...ev, critical: false }), 120); }],
  // Callouts over a fighter
  disarmed: ["DISARMED!", (ev, a, t) => playAttackFx({ type: "disarmed", targetId: t.id })],
  held: ["HELD!", (ev, a, t) => playAttackFx({ type: "detained", holderId: a.id, heldId: t.id })],
  free: ["FREE!", (ev, a, t) => playAttackFx({ type: "detain-end", heldId: t.id })],
  guard: ["GUARD UP!", (ev, a, t) => playAttackFx({ type: "guard", unitId: t.id, on: true })],
  counter: ["COUNTER!", (ev, a, t) => playAttackFx({ type: "counter", unitId: t.id })],
  jam: ["JAMMED!", (ev, a) => playAttackFx({ type: "jam", unitId: a.id })],
  fire: ["🔥 ON FIRE", (ev, a, t) => playAttackFx({ type: "fire", unitId: t.id, intensity: 2 })],
  "fire-out": ["FIRE OUT", (ev, a, t) => playAttackFx({ type: "fire", unitId: t.id, intensity: 0 })],
  "prone-up": ["UP!", (ev, a, t) => playAttackFx({ type: "prone", unitId: t.id, prone: false })],
  grab: ["GOT IT!", (ev, a) => playAttackFx({ type: "grab", unitId: a.id })],
  drop: ["DROPPED IT!", (ev, a) => playAttackFx({ type: "grenade-drop", unitId: a.id })],
  breach: ["WALL DOWN!", (ev, a, t) => playAttackFx({ type: "breach", at: { ...t.pos } })],
  carry: ["PICKED UP!", (ev, a) => playAttackFx({ type: "carry", unitId: a.id, carrying: true })],
  "put-down": ["PUT DOWN", (ev, a) => playAttackFx({ type: "carry", unitId: a.id, carrying: false })],
  loot: ["LOOTED!", (ev, a) => playAttackFx({ type: "loot", unitId: a.id, items: [{}] })],
  "mech-in": ["MECH UP!", (ev, a) => playAttackFx({ type: "mech", unitId: a.id, inside: true })],
  "mech-out": ["OUT!", (ev, a) => playAttackFx({ type: "mech", unitId: a.id, inside: false })],
  freeze: ["Time freeze sound", () => { playAttackFx({ type: "freeze" }); setTimeout(() => playAttackFx({ type: "freeze-end" }), 1500); }],
  spring: ["Map spring-in", () => map.springIn()],
};
const MAP_GROUPS = [
  ["Weapons", ["katana", "laser-sword", "shot-shotgun", "shot-sniper", "shot-rifle", "shot-smg", "shot-quiet", "burst", "full-auto", "minigun"]],
  ["Explosives", ["rocket", "mech-rockets", "grenade", "flashbang"]],
  ["Hits and moves", ["crit", "stagger", "tackle", "freeze", "spring"]],
  ["Map callouts", ["disarmed", "held", "free", "guard", "counter", "jam", "fire", "fire-out", "prone-up", "grab", "drop", "breach", "carry", "put-down", "loot", "mech-in", "mech-out"]],
];

// The cards save inbox notes and "already seen" marks on this device; a preview leaves none behind.
function noTrace(fn) {
  let before = null;
  try { before = new Map(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])); } catch { /* storage blocked */ }
  try { return fn(); } finally {
    if (before) try {
      for (const k of Object.keys(localStorage)) if (!before.has(k)) localStorage.removeItem(k);
      for (const [k, v] of before) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v);
    } catch { /* storage blocked */ }
  }
}
const previewChar = () => animTarget().character;
// The 6 / 8 Attribute award, with Attributes lit up on a copy.
function awardPreview(count, xp) {
  const real = previewChar(), attributes = Object.fromEntries(Object.entries(real.attributes).map(([k, a]) => [k, { ...a, visible: k !== "NUL" }]));
  showAttributeAwardCard({ ...real, attributes }, { count, xp });
}
// Hold / Tackle / Prone / Black Market: the real cards (cards.js), from a made-up character that just met
// that one condition; the queued card is taken here instead of waiting in the player's queue.
function unlockPreview(which) {
  const fake = { id: "anim-preview", created: "0", name: previewChar().name, skills: {}, attributes: {} };
  if (which === "hold") fake.holdUnlockedAt = 1;
  if (which === "tackle") fake.skills[TACKLE_RULES.needsSkill] = TACKLE_RULES.needsLevel;
  if (which === "prone") fake.attributes.DEX = { dice: dicePoolForRating(PRONE_RULES.unlockDEX), visible: true };
  if (which === "blackmarket") fake.blackMarket = true;
  const queue = app.cardQueue;
  app.cardQueue = [];
  let shows = [];
  try { noTrace(() => checkActionUnlocks(fake)); } finally { shows = app.cardQueue; app.cardQueue = queue; }
  if (shows[0]) noTrace(() => shows[0](() => {}));
}
// The fighter's best Attribute (for the "UP!" card).
const bestAttribute = (c) => ATTRIBUTES.filter((k) => c.attributes?.[k]).sort((a, b) => attributeRating(c, b) - attributeRating(c, a))[0] || "STR";
// The sample dice wait while the fight is running (its own rolls use the same dice table).
const diceBusy = () => app.rolling || roller.isActive() || damageShow.active || (combat.state.status === "running" && !combat.state.paused);
// A sample check: the 3D dice, then the roll reveal (and its SUCCESS! / FAILURE when there's a difficulty).
function rollPreview(difficulty) {
  if (diceBusy()) return;
  const skill = { name: "Awareness", value: 2 };
  roller.rollPool({
    sides: [8, 6, 6], title: `${previewChar().name} · sample check`, subtitle: "Animation preview", keepDice: true,
    onSettled: async (results) => {
      const r = checkTotal({ results, skill: skill.value });
      try { await playRollReveal({ host: $("diceRollShell"), difficulty, kept: r.kept, skill, mods: [], total: r.total, kind: difficulty ? resultKind(r.total, difficulty) : null }); } finally { roller.stop(); }
    },
  });
}
function damageDicePreview() {
  if (diceBusy()) return;
  roller.rollPool({ sides: [6, 6, 6, 6, 6], damage: true, title: `${previewChar().name} · sample damage`, subtitle: "Animation preview", onSettled: () => setTimeout(() => roller.stop(), 1500) });
}
// A banner (winner / paused) for a few seconds, then back to how it was.
function bannerPreview(id, setUp) {
  const el = $(id);
  const was = { cls: el.className, text: el.textContent };
  setUp(el);
  clearTimeout(el.animPreview);
  el.animPreview = setTimeout(() => { el.className = was.cls; el.textContent = was.text; }, 3000);
}
// Not over another animation (the same rule the player's cards follow)
const endCard = (kind) => { if (!music.ending) music.end(kind, { sound: !music.playing }); };
// Popups and screens: [button label, play()].
const SHOWS = {
  "reveal-dc": ["Roll reveal (Difficulty 12)", () => rollPreview(12)],
  "reveal-none": ["Roll reveal (no difficulty)", () => rollPreview(null)],
  "damage-dice": ["Damage dice", damageDicePreview],
  "rt-win": ["SUCCESS!", () => showResultText("win")],
  "rt-lose": ["FAILURE", () => showResultText("lose")],
  "rt-crit-win": ["CRITICAL SUCCESS", () => showResultText("crit-win")],
  "rt-crit-lose": ["CRITICAL FAILURE", () => showResultText("crit-lose")],
  victory: ["Victory!", () => endCard("win")],
  "game-over": ["Game Over", () => endCard("lose")],
  "win-banner": ["Winner banner", () => bannerPreview("banner", (el) => {
    const u = animTarget();
    el.className = `banner glitch-in ${u.character.team === "npc" ? "npc" : "pc"}`;
    el.textContent = `${u.character.name} wins`;
  })],
  "pause-banner": ["Paused banner", () => bannerPreview("pauseBanner", (el) => el.classList.remove("hidden"))],
  "riff-small": ["Hit riff (50)", () => music.hit(50)],
  "riff-big": ["Hit riff (50,000)", () => music.hit(50000)],
  "riff-huge": ["Hit riff (5 billion)", () => music.hit(5e9)],
  "crit-sting": ["Crit sting", () => music.crit()],
  "attr-new": ["New Attribute", () => noTrace(() => showAttributeCard(previewChar(), { key: "PER", unlocked: true, via: "the GM's check" }, "the GM's check"))],
  "attr-6": ["6 Attributes", () => awardPreview(6, 20)],
  "attr-8": ["8 Attributes", () => awardPreview(8, 30)],
  "attr-up": ["Attribute UP!", () => {
    const c = previewChar(), key = bestAttribute(c);
    noTrace(() => showAttributeCard(c, { key, unlocked: false, from: Math.max(1, attributeRating(c, key) - 1), via: "12 XP" }, "12 XP"));
  }],
  insight: ["Insight", () => noTrace(() => showInsightCard(previewChar(), INSIGHT_LEVELS[1]))],
  exertion: ["Exertion", () => {
    const c = previewChar();
    noTrace(() => showExertionCard({ ...c, exertion: { ...c.exertion, max: exertionMax(c) || 3 } }, { showSource: true }));
  }],
  reverence: ["Reverence", () => noTrace(() => showReverenceCard({ ...previewChar(), reverence: 4 }))],
  aiming: ["Aiming", () => noTrace(() => showAimingCard({ ...previewChar() }))],
  hold: ["Hold", () => unlockPreview("hold")],
  tackle: ["Tackle", () => unlockPreview("tackle")],
  prone: ["Prone", () => unlockPreview("prone")],
  blackmarket: ["Black Market", () => unlockPreview("blackmarket")],
  tutorial: ["Tutorial card", () => {
    const c = previewChar();
    noTrace(() => showTutorial(c.attributes?.HTH ? { key: "tut-threshold", title: "Threshold", text: "", html: thresholdHTML(c) }
      : { key: "tut-fight", title: "Fights run in real time", text: "Your slice of the Turn Puck fills up. When it's full, choose an action before your Command Window runs out." }));
  }],
  "something-new": ["Something new!", () => showSomethingNew()],
  "something-new-fresh": ["Something new! (new character)", () => {
    // The bouncing arrow, the dim layer and (after the tap) the arrow at the Character tab
    try { sessionStorage.setItem("vector.newChar", "1"); } catch { /* storage blocked */ }
    showSomethingNew();
    try { sessionStorage.removeItem("vector.newChar"); } catch { /* storage blocked */ }
  }],
  vending: ["Jidōhanbaiki draw", () => {
    const c = previewChar();
    const drawn = drawWithLocks(c).options || [];
    if (!drawn.length) return;
    openVendingMachine({ character: c, pool: lottery(c), drawn });
  }],
  drone: ["Cart Mart drone delivery", () => showDroneDelivery([{ lines: [{ id: "katana", name: WEAPONS.katana.name, qty: 1 }] }], previewChar().name)],
};
const SHOW_GROUPS = [
  ["Rolls", ["reveal-dc", "reveal-none", "damage-dice", "rt-win", "rt-lose", "rt-crit-win", "rt-crit-lose"]],
  ["End of fight", ["victory", "game-over", "win-banner", "pause-banner"]],
  ["Fight music", ["riff-small", "riff-big", "riff-huge", "crit-sting"]],
  ["Unlock cards", ["attr-new", "attr-6", "attr-8", "attr-up", "insight", "exertion", "reverence", "aiming", "hold", "tackle", "prone", "blackmarket", "tutorial"]],
  ["Player screens", ["something-new", "something-new-fresh", "vending", "drone"]],
];
