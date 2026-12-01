// Display Animations (a GM tab in Explore Features): sample damage shows.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { drawWithLocks } from "../engine/abilities.js";
import { armorTrack, hitArmor } from "../engine/armor.js";
import { CONFIG } from "../engine/config.js";
import { NETWORK_STATS, creditTick, hashSeed, newNetwork, randomProfile, rng } from "../engine/network.js";
import { capDamage } from "../engine/rules.js";
import { wornArmor } from "../engine/shop.js";
import { endlessHTML, fastForward, newEndless, takeReward } from "../ui/endless.js";
import { escapeHtml } from "../ui/history.js";
import { showMilestoneCard } from "../ui/playerui.js";
import { sound } from "../ui/sound.js";
import { abilitiesHTML } from "./actionstab.js";
import { renderSheet, sheetUnit } from "./sheet.js";
import { $, ENCOUNTER, app, combat, damageShow, guest, map, openSheet, playAttackFx } from "../main.js";
export const DAMAGE_PREVIEWS = [
  // Early game: calm and plain (1-20).
  { label: "Tiny", raw: 1, critical: false, multipliers: [] },
  { label: "Early crit", raw: 3, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "Small", raw: 9, critical: false, multipliers: [{ key: "str", label: "Strength", value: 1.2 }, { key: "phase", label: "Recovery", value: 2 }] },
  { label: "Thousands", raw: 420, critical: true, multipliers: [{ key: "phase", label: "Execution", value: 1.5 }, { key: "str", label: "Strength", value: 1.6 }, { key: "crit", label: "Critical", value: 2 }] },
  { label: "6 figures", raw: 23000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 2.2 }] },
  { label: "Millions", raw: 160000, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  // The safety net: trillions read as words; past a quadrillion the damage stops there.
  { label: "Trillions", raw: 160e9, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
  { label: "Past the cap", raw: 9e14, critical: true, multipliers: [{ key: "phase", label: "Recovery", value: 2 }, { key: "crit", label: "Critical", value: 2 }, { key: "str", label: "Strength", value: 3 }] },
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
export const ANIM_VALUES = [1, 3, 8, 15, 20, 45, 150, 999, 4500, 25000, 480000, 7.5e6, 3.2e9, 1.92e12, 1e15];
export const animState = { crit: false, phase: "decision", attr: "none", target: null };
export const animTarget = () => combat.unit(animState.target) || sheetUnit();
export function animationsHTML(c) {
  const seg = (key, options) => `<div class="seg anim-seg">${options.map(([v, label]) => `<button type="button" data-anim-opt="${key}" data-v="${v}" class="${animState[key] === v ? "on" : ""}">${label}</button>`).join("")}</div>`;
  if (!combat.unit(animState.target)) animState.target = sheetUnit().id;
  c = animTarget().character;
  const others = combat.state.units.filter((u) => u.id !== animTarget().id && u.pos);
  const who = combat.state.units.map((u) => [u.id, escapeHtml(u.character.name)]);
  return `<div class="equip-head">Level Up Endless <small>Abilities playtest</small></div>
    ${endlessHTML(app.endless, abilitiesHTML)}
    <div class="anim-intro">Plays a sample hit on <b>${escapeHtml(c.name)}</b>, wearing their armor. Nobody loses HP or armor.</div>
    <div class="setting"><div>Who gets hit</div>${seg("target", who)}</div>
    <div class="equip-head">Damage</div>
    <div class="anim-values">${ANIM_VALUES.map((v) => `<button type="button" class="chip-btn anim-val" data-anim-dmg="${v}">${v >= 1e6 ? fmtShort(v) : v.toLocaleString()}</button>`).join("")}</div>
    <div class="anim-custom"><label>Any amount <input type="number" min="0" max="1000000000000000" step="1" value="1234" data-anim-custom aria-label="Damage amount"></label><button type="button" class="chip-btn go" data-anim-play>Play</button></div>
    <div class="equip-head">Multipliers that slam down first</div>
    <div class="setting"><div>Critical<small>×2</small></div>${seg("crit", [[false, "no"], [true, "yes"]])}</div>
    <div class="setting"><div>Target's phase<small>Prep/Exec ×1.5 · Recovery ×2</small></div>${seg("phase", [["decision", "Decision"], ["execution", "Exec"], ["recovery", "Recovery"]])}</div>
    <div class="setting"><div>Attribute<small>Strength (punch) or Perception (gun)</small></div>${seg("attr", [["none", "none"], ["STR", "STR ×2.2"], ["PER", "PER ×3"]])}</div>
    <div class="equip-head">Damage presets</div>
    <div class="dmg-preview-btns">${DAMAGE_PREVIEWS.map((p, i) => `<button type="button" class="chip-btn" data-anim-preset="${i}">${p.label}</button>`).join("")}</div>
    <div class="equip-head">Attack animations</div>
    ${others.length ? `<div class="anim-values">
      <button type="button" class="chip-btn" data-anim-fx="punch">👊 Punch hit</button>
      <button type="button" class="chip-btn" data-anim-fx="punch-miss">💨 Punch dodged</button>
      <button type="button" class="chip-btn" data-anim-fx="shot">🔫 Gunshot hit</button>
      <button type="button" class="chip-btn" data-anim-fx="shot-miss">🔫 Gunshot miss</button>
      <button type="button" class="chip-btn" data-anim-fx="reload">Reload sound</button>
      <button type="button" class="chip-btn" data-anim-fx="draw">Draw sound</button>
    </div><small class="fine">${escapeHtml(others[0].character.name)} attacks ${escapeHtml(c.name)} on the map.</small>`
    : `<small class="fine">Place the fighters on the map to see attacks.</small>`}`;
}
export const fmtShort = (v) => (v >= 1e15 ? "1 quadrillion (cap)" : v >= 1e12 ? `${+(v / 1e12).toFixed(2)} trillion` : v >= 1e9 ? `${+(v / 1e9).toFixed(1)} billion` : `${+(v / 1e6).toFixed(1)} million`);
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
  root.querySelectorAll("[data-anim-dmg]").forEach((b) => b.addEventListener("click", () => previewDamage(animTarget(), animPreview(Number(b.dataset.animDmg)))));
  root.querySelector("[data-anim-play]")?.addEventListener("click", () => {
    const v = Number(root.querySelector("[data-anim-custom]").value);
    if (Number.isFinite(v) && v >= 0) previewDamage(animTarget(), animPreview(v));
  });
  root.querySelectorAll("[data-anim-preset]").forEach((b) => b.addEventListener("click", () => previewDamage(animTarget(), DAMAGE_PREVIEWS[Number(b.dataset.animPreset)])));
  root.querySelectorAll("[data-anim-opt]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.animOpt;
    animState[key] = key === "crit" ? b.dataset.v === "true" : b.dataset.v;
    renderSheet();
  }));
  root.querySelectorAll("[data-anim-fx]").forEach((b) => b.addEventListener("click", () => playAnimFx(b.dataset.animFx)));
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
  const amount = Math.floor(capDamage(p.multipliers.reduce((v, m) => v * m.value, p.raw)) + 1e-9);
  const before = { ...unit.character.hp };
  // The fighter's worn armor takes the hit first (on a copy: nothing really breaks).
  const worn = JSON.parse(JSON.stringify(wornArmor(unit.character)));
  const armorBefore = armorTrack(worn).map((pt) => ({ ...pt }));
  const hit = hitArmor(worn, amount);
  // Small hits break a few marks; the big ones knock the fighter down.
  const after = hit.remaining <= 0 ? { ...before }
    : hit.remaining < 100
      ? { stability: Math.max(0, before.stability - 2), core: before.stability >= 2 ? before.core : Math.max(0, before.core - 1) }
      : { stability: 0, core: 0 };
  const armor = armorBefore.length ? { before: armorBefore, broke: hit.broke.map((pt) => ({ slot: pt.slot, index: pt.index, shape: pt.shape, threshold: pt.threshold })), through: hit.remaining } : null;
  damageShow.play({ type: "damage", targetId: unit.id, amount, critical: p.critical, raw: p.raw, multipliers: p.multipliers, before, after, armor, preview: true });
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
