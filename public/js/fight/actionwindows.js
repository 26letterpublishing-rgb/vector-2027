// Action windows: Melee, Tackle, Fire Gun, Slash, Fire Rocket, Custom Strikes and the Mech's Minigun and Laser Sword.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { EYE } from "../engine/eyeball.js"; // The Eye Ball
import { SPRINT, STRIKE_RULES, clampStrike, isPlainStrike, ownsAbility, savedStrikes, strikeEffects } from "../engine/abilities.js";
import { Combat, diceText, fmt, rocketFlightSeconds } from "../engine/combat.js";
import { ACTIONS, CONFIG, DETAIN_RULES, DISARM_RULES, GRENADES, GRENADE_RULES, GUN_RULES, MECH_WEAPONS, ROCKET_RULES, TACKLE_RULES, WEAPONS } from "../engine/config.js";
import { hexCenter, hexDistance } from "../engine/hexgrid.js";
import { BALL_3, ownsBall } from "../engine/poolballs.js";
import { actionTiming, aimSecondsFor, attributeDice, rollingDice, attributeRating, canAim, corePenalty, damageAttrMult, npcMultMod } from "../engine/rules.js";
// "(GM +5)" after a damage multiplier the GM changed on this NPC.
const gmModText = (c, pf) => { const m = npcMultMod(c, pf); return m == null ? "" : ` (GM ${m > 0 ? "+" : "−"}${fmt(Math.abs(m), 1)})`; };
import { ammoCount, colorName } from "../engine/shop.js";
import { bindCalled, calledRowHTML, updateCalled } from "./calledui.js"; // Called Shot
import { weaponAmp } from "../engine/bmweapons.js"; // Black Market weapons: the Amp line
import { escapeHtml } from "../ui/history.js";
import { closePrompt, openPrompt } from "../ui/rollprompt.js";
import { chooseForecast } from "./forecast.js"; // INT 18 and INT 20 Insights
import { sound } from "../ui/sound.js";
import { confirmBox } from "../ui/playerui.js";
import { $, ENCOUNTER, app, board, combat, controls, guest, map, readRoster, swRowHTML, writeRoster } from "../main.js";
import { rosterFor } from "./partysync.js";
// "keep 2" only once a pool has 3 or more dice: players don't learn it until it matters (Jason, 2026-12-04)
const keep2 = (dice) => (dice.length >= 3 ? " · keep 2" : "");
// Sends an aimed attack. A PC aiming at their own side in a party fight is asked first (Jason, 2026-12-24). Rockets and
// grenades aren't here: their windows already show who the blast catches.
function attack(unitId, choice) {
  const send = () => {
    const result = combat.choose(unitId, choice);
    app.sel = null;
    app.sig = "";
    if (result?.ok === false) combat.log(result.error, { kind: "warn" });
  };
  const friends = combat.ownSideTargets(unitId, choice).map((u) => u.character.name);
  if (!friends.length) return send();
  app.sel = null;
  app.sig = "";
  const names = friends.join(" and ");
  confirmBox({
    kicker: "warning", title: `Attack ${names}?`, text: `${names} ${friends.length > 1 ? "are" : "is"} on your side.`,
    yes: "Attack", no: "Cancel", color: "#ffcf42", safe: true, onYes: send,
  });
}
// ---------- roll prompts (old Vector roll dialog style) ----------
export const PHASE_NAMES = { decision: "Decision", preparation: "Preparation", execution: "Execution", recovery: "Recovery" };

export function openAttackPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const punchAction = combat.availableActions(unitId).find((a) => a.id === "punch");
  if (!punchAction) return;
  const targets = punchAction.targets.map((id) => combat.unit(id));
  const target = targets[0];
  const T = target.character;
  const timing = actionTiming(c, "punch");
  const strMult = damageAttrMult(c, "STR", { kind: "punch" }); // the GM's NPC multiplier, if set
  const phase = combat.effectivePhase(target);
  const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(target, phase) ? SPRINT.dodge : 0) + combat.guardShift(target, phase); // Sprint: +2 while running
  const core = corePenalty(c) ? ` ${corePenalty(c) > 0 ? "−" : "+"} Core ${Math.abs(corePenalty(c))}` : "";
  // High ground: +1 To-Hit per level above the target (Jason, 2026-11-28).
  const high = combat.heightAdvantage(unit, target);
  const strike = { panel: strikePanelHTML(c), pick: {} };
  // Called Shot (Melee 3): its row and warning; the stopwatch follows it.
  const called = { called: null };
  const refreshCalled = (node) => {
    const who = combat.unit(node.querySelector("[data-target]")?.value || target.id);
    updateCalled(node, called, { character: c, kind: "punch", target: who, dice: attributeDice(c, "STR"), attr: "STR", extra: (() => { const st = combat.strikeFor(unit, strike.pick.strike); return st ? strikeEffects(st).damage : 1; })() });
    const t = combat.previewTiming(unitId, "punch", null, { strike: strike.pick.strike, called: called.called });
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(t, [called.called ? "Called Shot" : "", strike.pick.strike?.name || "Punch"].filter(Boolean).join(" · "));
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Melee Attack",
    title: `Punch → ${T.name}`,
    forecast: ({ targetId }) => {
      const st = combat.strikeFor(unit, strike.pick.strike);
      const profile = combat.withStrike(combat.punchProfile(c, combat.heightAdvantage(unit, combat.unit(targetId))), st);
      return chooseForecast(unitId, targetId, profile, combat.previewTiming(unitId, "punch", null, { strike: strike.pick.strike, called: called.called }));
    },
    timingHTML: swRowHTML(timing, "Punch"),
    target: `Target: ${T.name} · now in ${PHASE_NAMES[phase] || phase} (Dodge ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}${combat.dropsHighDie(target, phase) ? ", drops high die" : ""})`,
    lines: [
      ["To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Melee ${c.skills.Melee} + Punch +${ACTIONS.punch.toHitAdvantage}${high ? ` + High ground +${high}` : ""}${core}`],
      ["vs Dodge", `REA ${diceText(rollingDice(T, "REA"))}${keep2(rollingDice(T, "REA"))} + Dodge ${T.skills.Dodge}`],
      ["Damage", `STR ${diceText(attributeDice(c, "STR"))} × ${fmt(strMult, 1)}${gmModText(c, { kind: "punch" })}`],
      ["Timing", `Prep ${fmt(timing.preparation.seconds, 2)}s · Exec ${fmt(timing.execution.seconds, 2)}s · Rec ${fmt(timing.recovery.seconds, 2)}s`],
    ],
    note: `The punch lands ${fmt(timing.preparation.seconds + timing.execution.seconds, 2)}s after you commit. You'll roll To-Hit then (and can spend Exertion). The target's phase may change by then.`,
    targets: targets.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: target.id,
    option: null,
    // Custom Strikes: sliders and saved moves change this punch.
    extraHTML: `<div class="fire-controls called-wrap">${calledRowHTML()}</div>` + (strike.panel ? `${strike.panel}<div class="vector-roll-summary" data-strike-summary></div>` : ""),
    onMount: (node) => {
      bindCalled(node, called, () => refreshCalled(node));
      node.querySelector("[data-target]")?.addEventListener("change", () => refreshCalled(node));
      refreshCalled(node);
      if (strike.panel) bindStrikePanel(node, unitId, strike.pick, () => {
      refreshCalled(node);
      const t = combat.previewTiming(unitId, "punch", null, { strike: strike.pick.strike, called: called.called });
      const s = combat.strikeFor(unit, strike.pick.strike);
      const fx = s ? strikeEffects(s) : null;
      node.querySelector("[data-strike-summary]").innerHTML = fx
        ? `<div class="line"><span>${escapeHtml(s.name || "Custom Strike")}</span><b>${fx.toHit >= 0 ? "+" : ""}${fx.toHit} To-Hit · ×${fmt(fx.damage, 1)} damage · ${fmt(t.total, 1)}s in all</b></div>`
        : `<div class="line"><span>Normal punch</span><b>${fmt(t.total, 1)}s in all</b></div>`;
    });
    },
    confirmLabel: "Punch!",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      attack(unitId, { id: "punch", targetId, ...(strike.pick.strike ? { strike: strike.pick.strike } : {}), ...(called.called ? { called: called.called } : {}) });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// ---------- Custom Strikes (Jason, 2026-11-29) ----------
// In the Punch and Katana windows: pick Normal or a saved move, tweak the
// three sliders (Wind-up / Swing / Follow-through, −50%…+50% in 10% steps),
// and save it as a named move (up to 3).
export const STRIKE_SLIDERS = [
  ["prep", "Wind-up", "Preparation", (v) => `${v >= 0 ? "+" : ""}${v * STRIKE_RULES.toHitPerStep} To-Hit`],
  ["exec", "Swing", "Execution", (v) => `×${fmt(1 + v * STRIKE_RULES.damagePerStep, 1)} damage`],
  ["rec", "Follow-through", "Recovery", () => "the price of a big swing"],
];
export function strikePanelHTML(c) {
  if (!ownsAbility(c, "custom-strikes")) return "";
  return `<div class="strike-panel" data-strike-panel>
    <div class="fire-row"><span class="fire-label">Move<small>Custom Strikes</small></span><div class="fire-seg" data-strike-moves></div></div>
    ${STRIKE_SLIDERS.map(([k, label, phase]) => `<label class="strike-row"><span class="strike-name">${label}<small>${phase}</small></span>
      <input type="range" min="${STRIKE_RULES.minStep}" max="${STRIKE_RULES.maxStep}" step="1" value="0" data-strike="${k}" aria-label="${label}">
      <b data-strike-out="${k}"></b></label>`).join("")}
    <div class="strike-save"><input type="text" maxlength="${STRIKE_RULES.nameLength}" placeholder="Name this move" data-strike-name aria-label="Move name"><button type="button" class="chip-btn" data-strike-save>Save move</button></div>
    <small class="strike-note" data-strike-note></small>
  </div>`;
}
// pick.strike is kept in the 10% steps; onChange re-reads the plan.
export function bindStrikePanel(node, unitId, pick, onChange) {
  const panel = node.querySelector("[data-strike-panel]");
  if (!panel) return;
  const c = () => combat.unit(unitId).character;
  pick.strike ||= { prep: 0, exec: 0, rec: 0 };
  const render = () => {
    const s = clampStrike(pick.strike);
    pick.strike = { ...pick.strike, ...s };
    for (const [k, , , text] of STRIKE_SLIDERS) {
      const input = panel.querySelector(`[data-strike="${k}"]`);
      input.value = s[k];
      panel.querySelector(`[data-strike-out="${k}"]`).textContent = `${s[k] > 0 ? "+" : ""}${s[k] * 10}% · ${text(s[k])}`;
    }
    const saved = savedStrikes(c());
    const current = saved.findIndex((m) => m.name === pick.strike.name && m.prep === s.prep && m.exec === s.exec && m.rec === s.rec);
    panel.querySelector("[data-strike-moves]").innerHTML = `<button type="button" data-move="-1" class="${isPlainStrike(s) ? "on" : ""}">Normal</button>`
      + saved.map((m, i) => `<button type="button" data-move="${i}" class="${i === current ? "on" : ""}">${escapeHtml(m.name || `Move ${i + 1}`)}</button>`).join("");
    const bonus = Math.max(s.prep, s.exec, 0);
    const room = saved.length < STRIKE_RULES.maxSaved || saved.some((m) => m.name && m.name === panel.querySelector("[data-strike-name]").value.trim());
    panel.querySelector("[data-strike-save]").disabled = !room || isPlainStrike(s);
    panel.querySelector("[data-strike-note]").textContent = bonus > 0
      ? `A ${bonus * 10}% bonus needs at least +${bonus * 10}% Follow-through.`
      : `Follow-through can go below normal only while neither Wind-up nor Swing is above it.${room ? "" : ` You have ${STRIKE_RULES.maxSaved} saved moves: use the same name to replace one.`}`;
    onChange();
  };
  panel.addEventListener("input", (e) => {
    const k = e.target.dataset.strike;
    if (k) { pick.strike = { ...pick.strike, [k]: Number(e.target.value) }; delete pick.strike.name; render(); }
    if (e.target.matches("[data-strike-name]")) render();
  });
  panel.addEventListener("click", (e) => {
    const move = e.target.closest("[data-move]");
    if (move) {
      const i = Number(move.dataset.move);
      pick.strike = i < 0 ? { prep: 0, exec: 0, rec: 0 } : { ...savedStrikes(c())[i] };
      panel.querySelector("[data-strike-name]").value = pick.strike.name || "";
      render();
    }
    if (e.target.closest("[data-strike-save]")) {
      const name = panel.querySelector("[data-strike-name]").value.trim() || `Move ${savedStrikes(c()).length + 1}`;
      const move = clampStrike({ ...pick.strike, name });
      const list = savedStrikes(c()).filter((m) => m.name !== name);
      if (list.length >= STRIKE_RULES.maxSaved) return;
      setCustomStrikes(unitId, [...list, move]);
      pick.strike = move;
      sound.blip(880);
      render();
    }
  });
  render();
}
// Save a fighter's moves on their character (and the party roster in an
// encounter). A phone asks the GM's computer to do it.
export function setCustomStrikes(unitId, list) {
  const clean = (Array.isArray(list) ? list : []).map(clampStrike).filter((m) => !isPlainStrike(m)).slice(0, STRIKE_RULES.maxSaved);
  const c = combat.unit(unitId)?.character;
  if (!c) return;
  c.customStrikes = clean;
  if (guest) { guest.intent("setStrikes", { list: clean }); return; }
  if (ENCOUNTER) {
    const playerId = ENCOUNTER.seats?.[unitId];
    const roster = readRoster();
    if (playerId && rosterFor(roster, unitId)) { roster[playerId].customStrikes = clean; writeRoster(roster); }
  }
}
// The strike line for a window's summary.
export function strikeSummary(profile) {
  const s = profile.strike;
  if (!s) return "";
  return `<div class="line"><span>${escapeHtml(s.name || "Custom Strike")}</span><b>${s.toHit >= 0 ? "+" : ""}${s.toHit} To-Hit · ×${fmt(s.damage, 1)} damage</b></div>`;
}

// Tackle (Jason, 2026-11-29): someone on your hex. STR + Brawn vs their
// DEX + Composure; no damage, it knocks people prone.
export function openTacklePrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "tackle");
  if (!option?.enabled) return;
  const targets = option.targets.map((id) => combat.unit(id));
  const target = targets[0];
  const T = target.character;
  const timing = actionTiming(c, "tackle");
  const phase = combat.effectivePhase(target);
  const mod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(target, phase) ? SPRINT.dodge : 0) + combat.guardShift(target, phase);
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Tackle",
    title: `Tackle → ${T.name}`,
    forecast: ({ targetId }) => chooseForecast(unitId, targetId, combat.tackleProfile(c), combat.previewTiming(unitId, "tackle")),
    timingHTML: swRowHTML(timing, "Tackle"),
    target: `Target: ${T.name} · now in ${PHASE_NAMES[phase] || phase} (${mod >= 0 ? "+" : ""}${mod}${combat.dropsHighDie(target, phase) ? ", drops high die" : ""})`,
    lines: [
      ["Tackle", `STR ${diceText(rollingDice(c, "STR"))}${keep2(rollingDice(c, "STR"))} + Brawn ${c.skills.Brawn || 0}`],
      ["vs", `DEX ${diceText(rollingDice(T, "DEX"))}${keep2(rollingDice(T, "DEX"))} + Composure ${T.skills.Composure || 0}`],
      ["Win", "You both go prone, and both actions are interrupted"],
      ["Critical", "Only they go prone (and are interrupted)"],
      ["Critical fail", "You go prone"],
      ["Prone", `−${-TACKLE_RULES.proneMeleeDefense} Defense vs Melee · Stand Up (${TACKLE_RULES.standSeconds}s) before moving`],
    ],
    note: `They can spend ${TACKLE_RULES.poiseCost} Poise to cancel a Tackle that lands. No damage.`,
    targets: targets.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: target.id,
    option: null,
    confirmLabel: "Tackle!",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      attack(unitId, { id: "tackle", targetId });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Detain and Disarm (Jason, 2026-11-29): someone on your hex, Tackle's timing.
export function openWrestlePrompt(unitId, kind) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === kind);
  if (!option?.enabled) return;
  const targets = option.targets.map((id) => combat.unit(id));
  const target = targets[0];
  const T = target.character;
  const timing = actionTiming(c, "tackle");
  const phase = combat.effectivePhase(target);
  const mod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(target, phase) ? SPRINT.dodge : 0) + combat.guardShift(target, phase);
  const lv = (who, s) => who.skills?.[s] || 0;
  const name = kind === "detain" ? "Detain" : "Disarm";
  const g = kind === "disarm" ? combat.heldWeapon(target) : null;
  const grip = Math.max(lv(T, "Composure"), lv(T, "Break Free")) + DISARM_RULES.defenseBonus;
  const ease = g ? (g.weapon.disarmEase || 0) - (g.weapon.disarmResist || 0) : 0;
  const lines = kind === "detain" ? [
    ["1. Grab", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Brawn ${lv(c, "Brawn")}`],
    ["vs", `DEX ${diceText(rollingDice(T, "DEX"))}${keep2(rollingDice(T, "DEX"))} + Dodge ${lv(T, "Dodge")}`],
    ["2. Hold", `STR ${diceText(rollingDice(c, "STR"))}${keep2(rollingDice(c, "STR"))} + Brawn ${lv(c, "Brawn")}`],
    ["vs", `STR ${diceText(rollingDice(T, "STR"))}${keep2(rollingDice(T, "STR"))} + Break Free ${lv(T, "Break Free")}`],
    ["Win both", "They're held: their action is interrupted and they can only try to Break Free (rolled each time their Decision meter fills)"],
    ["While holding", "You can only Keep Holding or Release (any time)"],
    ["Other attackers", `Hit you both: no Dodge, ${DETAIN_RULES.holderShare * 100}% to you, ${DETAIN_RULES.heldShare * 100}% to them`],
  ] : [
    ["Disarm", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Disarm ${lv(c, "Disarm")}${ease ? ` ${ease > 0 ? "+" : ""}${ease} (${escapeHtml(g.weapon.name)})` : ""}`],
    ["vs", `REA ${diceText(rollingDice(T, "REA"))}${keep2(rollingDice(T, "REA"))} + Dodge ${lv(T, "Dodge")} + ${grip} (the higher of Composure or Break Free, +${DISARM_RULES.defenseBonus})`],
    ["Critical", `You take their ${escapeHtml(g?.weapon.name || "weapon")} into your hands (double their total)`],
    ["Anything less", "They keep it"],
  ];
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: name,
    title: `${name} → ${T.name}`,
    forecast: ({ targetId }) => chooseForecast(unitId, targetId, kind === "detain" ? combat.detainProfile(1) : combat.disarmProfile(unit, combat.unit(targetId)), combat.previewTiming(unitId, kind)),
    timingHTML: swRowHTML(timing, name),
    target: `Target: ${T.name} · now in ${PHASE_NAMES[phase] || phase} (${mod >= 0 ? "+" : ""}${mod}${combat.dropsHighDie(target, phase) ? ", drops high die" : ""})`,
    lines,
    note: "No damage.",
    targets: targets.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: target.id,
    option: null,
    confirmLabel: `${name}!`,
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      attack(unitId, { id: kind, targetId });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// ---------- Mech windows (Jason, 2026-11-29) ----------
// Minigun: tick 1 to 3 targets in the 60° cone. The order you tick them is
// the burst order (2 targets: 1st, 2nd, 1st).
export function openMinigunPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "minigun");
  if (!option?.enabled) { app.sel = null; app.sig = ""; return; }
  const w = MECH_WEAPONS["mech-minigun"];
  const timing = combat.previewTiming(unitId, "minigun");
  const boxes = option.targets.map((id, i) => {
    const u = combat.unit(id);
    const d = hexDistance(combat.hexOf(unit), combat.hexOf(u));
    return `<label class="vector-roll-option mech-pick"><input type="checkbox" data-mg="${escapeHtml(id)}" ${i === 0 ? "checked" : ""}> ${escapeHtml(u.character.name)} <small>${d} hex${d === 1 ? "" : "es"} away${combat.inMech(u) ? " · in a Mech (no Dodge)" : ""}</small></label>`;
  }).join("");
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Mech · Minigun",
    title: "Minigun",
    cls: "see-map", // the cone shows on the map above
    timingHTML: swRowHTML(timing, "Minigun"),
    target: "Tick 1 to 3 targets that fit inside one 60° cone (the Mech turns to aim).",
    lines: [
      ["To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Ordnance ${c.skills.Ordnance || 0} · 3 targets +1 · 2 targets +3 · 1 target +5 · no Aim`],
      ["Bursts", "Three 0.5 s bursts, each its own To-Hit vs Dodge (3 targets: one each · 2: 1st, 2nd, 1st · 1: all three)"],
      ["Damage", "Each burst that hits: 5 separate 1d6 × PER hits (each meets armor on its own)"],
      ["Ammo", `${option.mag}/${w.magazine} · 10 a burst · reloads itself 60 s after it runs dry`],
    ],
    note: `${fmt(timing.total, 1)}s · To-Hit DEX + Ordnance ${c.skills.Ordnance || 0}, +1 / +3 / +5 for 3 / 2 / 1 targets · 3 bursts, each 5 × 1d6 × PER · ${option.mag}/${w.magazine} rounds. The map shows the cone: green fits, pink doesn't.`,
    extraHTML: `<div class="mech-picks">${boxes}</div>`,
    readExtra: (node) => [...node.querySelectorAll("[data-mg]")].filter((n) => n.checked).map((n) => n.dataset.mg),
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onConfirm: ({ extra }) => {
      const targets = (extra || []).slice(0, 3);
      attack(unitId, { id: "minigun", targets });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
  // No more than 3 ticks. The map shows the 60° cone the Mech would fire
  // into, aimed at the middle of the ticked targets: green when they all
  // fit inside it, magenta when they don't.
  const picks = [...document.querySelectorAll(".vector-modal [data-mg]")];
  const drawCone = () => {
    const ticked = picks.filter((x) => x.checked).map((x) => combat.unit(x.dataset.mg)).filter((u) => u?.pos);
    if (!ticked.length) { app.cone = null; return; }
    const mid = { x: ticked.reduce((s, u) => s + u.pos.x, 0) / ticked.length, y: ticked.reduce((s, u) => s + u.pos.y, 0) / ticked.length };
    const far = Math.max(...ticked.map((u) => Math.hypot(u.pos.x - unit.pos.x, u.pos.y - unit.pos.y)));
    app.cone = { from: { ...unit.pos }, heading: (Math.atan2(mid.y - unit.pos.y, mid.x - unit.pos.x) * 180) / Math.PI, degrees: w.coneDegrees, length: far + board.radius * 1.2, ok: combat.coneFits(unit, ticked) };
  };
  picks.forEach((n) => n.addEventListener("change", () => {
    if (picks.filter((x) => x.checked).length > 3) n.checked = false;
    drawCone();
  }));
  drawCone();
}

// Laser Sword: someone within 2 hexes, or Dash (+3 s Preparation, fly up to
// 5 hexes, +4 To-Hit, double damage dice). dashHex: where the dash lands.
export function openLaserPrompt(unitId, dashHex) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const w = MECH_WEAPONS["mech-sword"];
  const from = dashHex || combat.hexOf(unit);
  const reach = combat.swordTargets(unit, from);
  const timing = combat.previewTiming(unitId, "laser", null, { dashHex });
  const dmg = `${dashHex ? 12 : 6}d8 × STR`;
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: dashHex ? "Mech · Laser Sword · Dash" : "Mech · Laser Sword",
    title: reach.length ? `Laser Sword → ${reach[0].character.name}` : "Laser Sword",
    forecast: ({ targetId }) => (targetId ? chooseForecast(unitId, targetId, combat.swordProfile(c, { dash: Boolean(dashHex), high: combat.heightAdvantage(unit, combat.unit(targetId)) }), timing) : ""),
    timingHTML: swRowHTML(timing, dashHex ? "Laser Sword · Dash" : "Laser Sword"),
    target: reach.length ? `Reach: 2 hexes${dashHex ? ` from where you land (hex ${dashHex.col + 1},${dashHex.row + 1})` : ""}.` : dashHex ? "No one within 2 hexes of that landing spot. Pick another." : "No one within 2 hexes. Dash to reach farther.",
    lines: [
      ["To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Ordnance ${c.skills.Ordnance || 0} + ${w.toHit}${dashHex ? ` + Dash ${w.dash.toHit}` : ""}`],
      ["Damage", `${dmg} · skips every △ Shield (□ Shells still block)`],
      ["Dash", dashHex ? `+${w.dash.seconds} s Preparation flying there, +${w.dash.toHit} To-Hit, double damage dice` : `+${w.dash.seconds} s Preparation: fly up to ${w.dash.hexes} hexes, then strike: +${w.dash.toHit} To-Hit and double damage dice`],
    ],
    targets: reach.map((u) => ({ id: u.id, label: u.character.name })),
    selectedTarget: reach[0]?.id || null,
    extraHTML: `<button type="button" class="secondary mech-dash-btn" data-dash>${dashHex ? "↺ Pick another landing hex" : "🚀 Dash (pick a hex)"}</button>`,
    confirmLabel: reach.length ? "Strike!" : "OK",
    cancelLabel: "Cancel",
    onConfirm: ({ targetId }) => {
      if (!reach.length) { app.sel = null; app.sig = ""; return; }
      attack(unitId, { id: "laser", targetId, ...(dashHex ? { dashHex: { col: dashHex.col, row: dashHex.row } } : {}) });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
  document.querySelector(".vector-modal [data-dash]")?.addEventListener("click", () => {
    closePrompt();
    app.sel = { unitId, actionId: "laser-dash", dest: null, destHex: null };
    app.sig = "";
  });
}

// Deep Breath (Jason, 2026-12-13): 1 Exertion for one Aim that takes no time. Only for characters who have it.
const breathHTML = (c) => (ownsAbility(c, "deep-breath")
  ? `<div class="fire-row" data-breath-row><span class="fire-label">Deep Breath<small>1 Exertion: one Aim that takes no time</small></span><div class="fire-seg" data-breath></div></div>` : "");
function drawBreath(node, c, pick, plan, usable) {
  const row = node.querySelector("[data-breath]");
  if (!row) return;
  const left = c.exertion?.current || 0;
  const can = usable && left >= 1;
  const on = plan.ok ? plan.breath : pick.breath && can;
  row.innerHTML = `<button type="button" data-brt="0" class="${on ? "" : "on"}">No</button><button type="button" data-brt="1" class="${on ? "on" : ""}" ${can ? "" : "disabled"}>Yes <small>${left} left</small></button>`;
}
// The Eye Ball (Jason, 2026-12-25): an eye to tap open once the Tripod is up and every Aim is in.
const eyeIcon = (open) => (open
  ? '<svg viewBox="0 0 64 40" width="42" height="26" aria-hidden="true"><path d="M3 20Q32-10 61 20Q32 50 3 20Z" fill="#fff" stroke="#f7d85b" stroke-width="3"/><circle cx="32" cy="20" r="11" fill="#f7d85b"/><circle cx="32" cy="20" r="5.5"/></svg>'
  : '<svg viewBox="0 0 64 40" width="42" height="26" aria-hidden="true"><path d="M4 16Q32 42 60 16M14 25l-6 8M26 30l-3 9M38 30l3 9M50 25l6 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>');
// Fire Gun (Jason, 2026-11-28): pick the target, the gun, how many times to
// Aim (0-4, unlocked at PER 4), one or two hands, and whether to Reload after.
// Everything below updates live as the choices change.
export function openFirePrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const fire = combat.availableActions(unitId).find((a) => a.id === "fire");
  if (!fire?.enabled) return;
  const pick = { gunUid: (fire.guns.find((g) => g.fireable) || fire.guns[0]).uid, targetId: fire.targets[0], aims: 0, twoHanded: false, reload: false };
  const gunInfo = () => fire.guns.find((g) => g.uid === pick.gunUid);
  const gunsHTML = fire.guns.length > 1
    ? `<div class="fire-row"><span class="fire-label">Gun</span><div class="fire-seg" data-guns>${fire.guns.map((g) => `<button type="button" data-gun="${escapeHtml(g.uid)}" ${g.fireable ? "" : "disabled"}>${escapeHtml(g.color ? `${colorName(g.color)} ` : "")}${escapeHtml(g.name)} <small>${g.jammed ? "JAMMED" : `${g.mag}/${g.magazine}`}${g.drawn ? " · in hand" : ""}</small></button>`).join("")}</div></div>` : "";
  const aimHTML = fire.canAim
    ? `<div class="fire-row"><span class="fire-label">Aim<small>each: +${aimSecondsFor(c)}s Prep, +${gunInfo().aimBonus} To-Hit, +1 PER die</small></span>
        <div class="fire-stepper"><button type="button" data-aim="-1" aria-label="Aim less">−</button><b data-aims>0</b><button type="button" data-aim="1" aria-label="Aim more">+</button></div></div>${breathHTML(c)}
        <div class="fire-row" data-eye-row hidden><span class="fire-label">The Eye Ball<small>Amp ×${EYE.amp}, +${EYE.seconds} s Preparation, +${EYE.seconds} s Recovery</small></span><div class="fire-seg" data-eye></div></div>`
    : ""; // no Aim yet: nothing shown (no hint of what's to come)
  // Drawing (Jason, 2026-11-28: "it needs to be clearer"): a holstered gun
  // is drawn as part of the shot, adding the draw time to Preparation.
  const extraHTML = `<div class="fire-controls">
      ${gunsHTML}
      <div class="fire-row"><span class="fire-label">Holster</span><span class="fire-draw" data-draw-note></span></div>
      ${aimHTML}
      <div class="fire-row" data-burst-row hidden><span class="fire-label">3-Round Burst<small>3 rounds · +2 To-Hit · Recovery ×3${ownsBall(c, BALL_3) ? "" : " · multipliers halved"} · hits 1-3 times</small></span><div class="fire-seg" data-burst></div></div>
      <div class="fire-row" data-supp-row hidden><span class="fire-label">Suppressing Fire<small data-supp-note></small></span><div class="fire-seg" data-supp></div></div>
      <div class="fire-row" data-split-row hidden><span class="fire-label">Split Full Auto<small>a 2nd target in the same 60° cone: bursts go 1st, 2nd, 1st</small></span><div class="fire-seg" data-split></div></div>
      <div class="fire-row" data-sweep-row hidden><span class="fire-label">Sweep<small data-sweep-note></small></span><div class="fire-seg" data-sweep></div></div>
      <div class="fire-row" data-grape-row hidden><span class="fire-label">Grapeshot Barrel<small>once per load: a shotgun blast (3d8 same hex, then less)</small></span><div class="fire-seg" data-grape></div></div>
      <div class="fire-row" data-fan-row hidden><span class="fire-label">Fan the Hammer<small data-fan-note></small></span><div class="fire-seg" data-fan></div></div>
      <div class="fire-row" data-both-row hidden><span class="fire-label">Both Barrels<small data-both-note></small></span><div class="fire-seg" data-both></div></div>
      <div class="fire-row" data-auto-row hidden><span class="fire-label">Full Auto<small data-auto-note></small></span><div class="fire-seg" data-auto></div></div>
      <div class="fire-row"><span class="fire-label">Hands</span><div class="fire-seg" data-hands></div></div>
      <div class="fire-row"><span class="fire-label">Reload after<small>+${GUN_RULES.reloadSeconds}s Recovery</small></span><div class="fire-seg" data-reload></div></div>
      ${calledRowHTML()}
    </div>
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const g = gunInfo();
    // Called Shot (Firearms 3): one aimed shot only.
    const base = combat.firePlan(unit, { ...pick, called: null });
    const bw = WEAPONS[g.weapon];
    updateCalled(node, pick, { character: c, kind: "fire", target: combat.unit(pick.targetId || fire.targets[0]), dice: base.ok ? base.profile.damageDice : bw?.damageDice || [], attr: base.ok ? base.profile.damageAttr || "PER" : "PER", critMult: 2 * (bw?.critExtra || 1),
      multi: Boolean(bw?.volley || bw?.cone || bw?.railLine || (base.ok && (base.auto || base.burst || base.both || base.fan || base.suppress || base.group || base.split || base.sweep?.length > 1))) });
    const plan = combat.firePlan(unit, pick);
    const hands = node.querySelector("[data-hands]");
    // Combat Rifle: the 3-Round Burst switch (needs 3 rounds in the magazine).
    const burstRow = node.querySelector("[data-burst-row]");
    burstRow.hidden = !g.burst;
    if (g.burst) {
      if (!g.canBurst) pick.burst = false;
      node.querySelector("[data-burst]").innerHTML = `<button type="button" data-bst="0" class="${pick.burst ? "" : "on"}">Single</button><button type="button" data-bst="1" class="${pick.burst ? "on" : ""}" ${g.canBurst ? "" : "disabled"}>Burst${g.canBurst ? "" : " <small>needs 3 rounds</small>"}</button>`;
    } else pick.burst = false;
    // Full Auto (Minigun-style bursts, 2026-11-29): each burst its own To-Hit; no Aim.
    const autoRow = node.querySelector("[data-auto-row]");
    autoRow.hidden = !g.auto;
    if (g.auto) {
      if (!g.canAuto) pick.auto = false;
      node.querySelector("[data-auto-note]").textContent = `${g.auto.bursts} bursts of ${g.auto.rounds} · each its own To-Hit · no Aim${g.auto.recoveryFactor > 1 ? ` · Recovery ×${g.auto.recoveryFactor}` : ""}`;
      node.querySelector("[data-auto]").innerHTML = `<button type="button" data-fa="0" class="${pick.auto ? "" : "on"}">Single</button><button type="button" data-fa="1" class="${pick.auto ? "on" : ""}" ${g.canAuto ? "" : "disabled"}>Full Auto${g.canAuto ? "" : ` <small>needs ${g.auto.rounds} rounds</small>`}</button>`;
    } else pick.auto = false;
    // Cones (Punt Gun, Flamethrower): drawn on the map, with who's in it.
    const cw = WEAPONS[g.weapon];
    if (cw?.cone && plan.ok) {
      const len = Math.sqrt(3) * board.radius * (cw.cone.hexes + 0.5);
      app.cone = { from: { ...unit.pos }, heading: (Math.atan2(plan.target.pos.y - unit.pos.y, plan.target.pos.x - unit.pos.x) * 180) / Math.PI, degrees: cw.cone.degrees, length: len, ok: true };
    } else app.cone = null;
    // Suppressing Fire: everyone in the 3-hex line toward the target.
    const suppRow = node.querySelector("[data-supp-row]");
    suppRow.hidden = !g.suppress;
    if (g.suppress) {
      if (g.mag < g.suppress.rounds) pick.suppress = false;
      const line = plan.ok && plan.suppress ? plan.suppress.ids.map((id) => combat.unit(id).character.name).join(", ") : "";
      node.querySelector("[data-supp-note]").textContent = `${g.suppress.rounds} rounds · a ${g.suppress.length}-hex line toward the target · each person Dodges; each miss is one hit${line ? ` · in the line: ${line}` : ""}`;
      node.querySelector("[data-supp]").innerHTML = `<button type="button" data-sp="0" class="${pick.suppress ? "" : "on"}">Aimed</button><button type="button" data-sp="1" class="${pick.suppress ? "on" : ""}" ${g.mag >= g.suppress.rounds ? "" : "disabled"}>Suppress</button>`;
    } else pick.suppress = false;
    // Split Full Auto: a second target (only when Full Auto is on).
    const splitRow = node.querySelector("[data-split-row]");
    const others = fire.targets.filter((id) => id !== pick.targetId);
    splitRow.hidden = !(g.split && pick.auto && others.length);
    if (!splitRow.hidden) {
      if (pick.second && !others.includes(pick.second)) pick.second = null;
      node.querySelector("[data-split]").innerHTML = `<button type="button" data-sec="" class="${pick.second ? "" : "on"}">No</button>${others.map((id) => `<button type="button" data-sec="${escapeHtml(id)}" class="${pick.second === id ? "on" : ""}">${escapeHtml(combat.unit(id).character.name)}</button>`).join("")}`;
    }
    pick.targetIds = pick.auto && pick.second ? [pick.targetId, pick.second] : undefined;
    // Sweep (Heliostat Laser Rifle, Black Market): more targets near the first, each its own To-Hit.
    const sw = WEAPONS[g.weapon]?.sweep;
    const sweepRow = node.querySelector("[data-sweep-row]");
    const near = sw ? others.filter((id) => hexDistance(combat.hexOf(combat.unit(pick.targetId)), combat.hexOf(combat.unit(id))) <= sw.within) : [];
    sweepRow.hidden = !(sw && near.length);
    pick.sweepIds = (pick.sweepIds || []).filter((id) => near.includes(id)).slice(0, sw ? sw.targets - 1 : 0);
    if (!sweepRow.hidden) {
      node.querySelector("[data-sweep-note]").textContent = `one beam, up to ${sw.targets} targets within ${sw.within} hexes of the first · each its own To-Hit at ${sw.toHit}`;
      node.querySelector("[data-sweep]").innerHTML = near.map((id) => `<button type="button" data-swp="${escapeHtml(id)}" class="${pick.sweepIds.includes(id) ? "on" : ""}">${escapeHtml(combat.unit(id).character.name)}</button>`).join("");
    }
    pick.sweep = pick.sweepIds.length > 0;
    if (pick.sweep) pick.targetIds = [pick.targetId, ...pick.sweepIds];
    // LeMat: the grapeshot barrel.
    const grapeRow = node.querySelector("[data-grape-row]");
    grapeRow.hidden = g.grape == null;
    if (g.grape != null) {
      if (!g.grape) pick.grape = false;
      node.querySelector("[data-grape]").innerHTML = `<button type="button" data-gp="0" class="${pick.grape ? "" : "on"}">Revolver</button><button type="button" data-gp="1" class="${pick.grape ? "on" : ""}" ${g.grape ? "" : "disabled"}>Grapeshot${g.grape ? "" : " <small>used: Reload</small>"}</button>`;
    }
    // Fan the Hammer (Peacemaker): empty the cylinder.
    const fanRow = node.querySelector("[data-fan-row]");
    fanRow.hidden = !g.fan;
    if (g.fan) {
      if (g.mag < 2) pick.fan = false;
      node.querySelector("[data-fan-note]").textContent = `every round left (${g.mag}) its own To-Hit at ${g.fan.toHit} · no Aim · Recovery ×${g.fan.recoveryFactor}`;
      node.querySelector("[data-fan]").innerHTML = `<button type="button" data-fn="0" class="${pick.fan ? "" : "on"}">Single</button><button type="button" data-fn="1" class="${pick.fan ? "on" : ""}" ${g.mag >= 2 ? "" : "disabled"}>Fan it</button>`;
    } else pick.fan = false;
    // Both Barrels (Derringer, Coach Gun, Safari Double Rifle).
    const bothRow = node.querySelector("[data-both-row]");
    bothRow.hidden = !g.both;
    if (g.both) {
      const near = g.both.maxDistance == null || !plan.ok || plan.profile.distance <= g.both.maxDistance;
      if (!g.canBoth || !near) pick.both = false;
      node.querySelector("[data-both-note]").textContent = `2 rounds · damage rolled twice${g.both.toHit ? ` · ${g.both.toHit} To-Hit` : ""}${g.both.maxDistance != null ? ` · ${g.both.maxDistance === 0 ? "same hex" : `up to ${g.both.maxDistance} hex`} only` : ""}`;
      node.querySelector("[data-both]").innerHTML = `<button type="button" data-bb="0" class="${pick.both ? "" : "on"}">One</button><button type="button" data-bb="1" class="${pick.both ? "on" : ""}" ${g.canBoth && near ? "" : "disabled"}>Both${!g.canBoth ? " <small>needs 2 rounds</small>" : !near ? " <small>too far</small>" : ""}</button>`;
    } else pick.both = false;
    const signedMod = (n) => (n ? `${n > 0 ? "+" : ""}${n} To-Hit` : "no change");
    if (g.hands === 2) hands.innerHTML = `<span class="fire-fixed">Two hands only</span>`;
    else hands.innerHTML = `<button type="button" data-two="0" class="${pick.twoHanded ? "" : "on"}">One hand <small>${signedMod(g.oneHandMod)}</small></button><button type="button" data-two="1" class="${pick.twoHanded ? "on" : ""}" ${plan.ok && combat.canTwoHand(unit, plan.gun) ? "" : "disabled"}>Two hands <small>${signedMod(g.twoHandBonus)}</small></button>`;
    // Bearkiller up close: aiming does nothing there.
    const aimRow = node.querySelector("[data-aims]")?.closest(".fire-row");
    if (aimRow) {
      aimRow.classList.toggle("fixed", Boolean(plan.ok && plan.close));
      const small = aimRow.querySelector("small");
      if (small) small.textContent = plan.ok && plan.close ? "no effect up close (To-Hit is fixed)" : `each: +${aimSecondsFor(c)}s Prep, +${g.aimBonus} To-Hit, +1 PER die`;
    }
    // The title and the carry row follow the chosen gun.
    const title = node.querySelector(".vector-roll-head h2");
    if (title) title.textContent = `${g.color ? `${colorName(g.color)} ` : ""}${g.name}`;
    const onBack = WEAPONS[g.weapon]?.carry === "back";
    const carryLabel = node.querySelector("[data-draw-note]")?.closest(".fire-row")?.querySelector(".fire-label");
    if (carryLabel) carryLabel.textContent = onBack ? "Back strap" : "Holster";
    const drawNote = node.querySelector("[data-draw-note]");
    if (drawNote) drawNote.innerHTML = g.drawn
      ? `<b class="in-hand">✓ In your hand${g.hands === 2 ? "s" : ""}</b><small>No draw time.</small>`
      : g.highNoon ? `<b class="in-hand">High Noon: +${g.highNoon} To-Hit</b><small>Drawn and fired in one smooth motion: no draw time.</small>`
      : `<b class="holstered">+${g.drawSeconds}s to Preparation</b><small>It's ${onBack ? "on your back" : "holstered"}, so this shot draws it first. Use <b>Draw</b> on an earlier turn to skip this.</small>`;
    const relSmall = node.querySelector("[data-reload]")?.closest(".fire-row")?.querySelector("small");
    if (relSmall) relSmall.textContent = `+${g.reloadSeconds}s Recovery`;
    const ammo = ammoCount(c, g.ammo);
    node.querySelector("[data-reload]").innerHTML = `<button type="button" data-rel="0" class="${pick.reload ? "" : "on"}">No</button><button type="button" data-rel="1" class="${pick.reload ? "on" : ""}" ${ammo > 0 ? "" : "disabled"}>Yes <small>${ammo} ${g.ammo} left</small></button>`;
    node.querySelectorAll("[data-gun]").forEach((b) => b.classList.toggle("on", b.dataset.gun === pick.gunUid));
    const aims = node.querySelector("[data-aims]");
    if (aims) aims.textContent = String(plan.ok ? plan.aims : pick.aims);
    drawBreath(node, c, pick, plan, plan.ok && plan.canAimNow && plan.heldAims < GUN_RULES.maxAims);
    const eyeRow = node.querySelector("[data-eye-row]");
    if (eyeRow) {
      if (!plan.canEye) pick.eye = false;
      eyeRow.hidden = !plan.eyeShown;
      node.querySelector("[data-eye]").innerHTML = `<button type="button" data-eyb="${plan.eye ? 0 : 1}" class="${plan.eye ? "on" : ""}" aria-pressed="${Boolean(plan.eye)}" ${plan.canEye ? "" : "disabled"} style="display:inline-flex;align-items:center;justify-content:center;gap:8px">${eyeIcon(plan.eye)}${plan.eye ? "Open" : plan.canEye ? "Closed" : "Needs all 4 Aims"}</button>`;
    }
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    // The stopwatch at the top follows the choices (Aim, Draw, Reload).
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, `Fire Gun${plan.called ? " · Called Shot" : ""}${plan.burst ? " · Burst" : ""}${plan.auto ? " · Full Auto" : ""}${plan.both ? " · Both Barrels" : ""}${plan.fan ? " · Fan the Hammer" : ""}${plan.suppress ? " · Suppressing Fire" : ""}${plan.aims ? ` · Aim ×${plan.aims}` : ""}${plan.eye ? " · The Eye Ball" : ""}`);
    const pf = plan.profile;
    const T = plan.target.character;
    const phase = combat.effectivePhase(plan.target);
    const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(plan.target, phase) ? SPRINT.dodge : 0) + combat.guardShift(plan.target, phase); // Sprint: +2 while running
    const mods = pf.close
      ? `Up close (${pf.distance} away): fixed ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}, nothing else counts`
      : [`Gun ${pf.mods.GUN}`, pf.mods.AIM ? `Aim +${pf.mods.AIM}` : "", pf.mods.TWO ? `Two hands +${pf.mods.TWO}` : "", pf.mods.ONE ? `One hand ${pf.mods.ONE}` : "", pf.mods.RNG ? `Range ${pf.mods.RNG} (${pf.between} hex between)` : "", pf.mods.HIGH ? `High ground +${pf.mods.HIGH}` : "", pf.mods.BURST ? `Burst +${pf.mods.BURST}` : "", pf.mods.PRONE ? `Prone target ${pf.mods.PRONE}` : "", pf.mods.BRACE ? (pf.mods.BRACE > 0 ? `Fired prone +${pf.mods.BRACE}` : `Not braced ${pf.mods.BRACE} (fire it prone)`) : "", pf.mods.POINT ? `Point blank +${pf.mods.POINT}` : "", pf.mods.SPREAD ? `Spread +${pf.mods.SPREAD}` : "", pf.mods.CLOSE ? `Too close ${pf.mods.CLOSE}` : "", pf.mods.SAME ? `Same hex ${pf.mods.SAME}` : "", pf.mods.BOTH ? `Both barrels ${pf.mods.BOTH}` : "", pf.mods.FAN ? `Fan ${pf.mods.FAN}` : "", pf.mods.NOON ? `High Noon +${pf.mods.NOON}` : "", pf.mods.TRIPOD ? `Tripod +${pf.mods.TRIPOD}` : ""].filter(Boolean).join(" · ");
    const t = plan.timing;
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    sum.innerHTML = line("To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${pf.extraDice.length ? ` + PER ${diceText(pf.extraDice)}` : ""}${keep2([...rollingDice(c, "DEX"), ...pf.extraDice])} + Firearms ${c.skills.Firearms || 0} · ${mods} = ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}`)
      + line("vs Dodge", `${T.name}: REA ${diceText(rollingDice(T, "REA"))}${keep2(rollingDice(T, "REA"))} + Dodge ${T.skills?.Dodge || 0} · ${PHASE_NAMES[phase] || phase} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}`)
      + line("Damage", plan.called ? `${diceText(pf.damageDice)} only (Called Shot: no multipliers)` : `${diceText(pf.damageDice)} × ${fmt(damageAttrMult(c, "PER", pf), 1)} PER${gmModText(c, pf)}`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`)
      + bmLines(c, g, plan, line)
      + line("Magazine", `${g.mag}/${g.magazine} ${g.ammo}${plan.burst ? " · uses 3" : plan.auto ? ` · uses ${g.auto.bursts * g.auto.rounds} (${g.auto.rounds} a burst)` : ""}`)
      + (plan.auto ? line("Full Auto", `${g.auto.bursts} bursts, each its own To-Hit vs Dodge; every burst that hits deals the full damage`) : "")
      + (WEAPONS[g.weapon]?.jam ? line("Jams", WEAPONS[g.weapon].jam === "double1" ? "if both kept To-Hit dice show 1 (Reload clears it)" : "on any 1 among the kept To-Hit dice (Reload clears it)") : "")
      + (WEAPONS[g.weapon]?.leavesProne ? line("Prone", "Firing it leaves you prone") : "")
      + (plan.heldAims ? line("Held Aim", `×${plan.heldAims} kept from your last shot at ${T.name} (no time)`) : "")
      + (g.volley ? line("Akimbo", `${g.volley.bursts} shots, each its own To-Hit; ${g.volley.rounds} round${g.volley.rounds === 1 ? "" : "s"} each`) : "")
      + (plan.bank ? line("Bank Shot", "You can't see them: the shot bounces off a wall (−3). A critical fail hits you.") : "")
      + (plan.group ? line(WEAPONS[g.weapon]?.cone ? "Cone" : "Rail line", `One To-Hit and one damage roll against ${plan.group.map((id) => combat.unit(id).character.name).join(", ")}: each Dodges on their own`) : "")
      + (plan.both ? line("Both Barrels", "Two hits, each rolled on its own and meeting armor on its own") : "")
      + (plan.burst ? line("Burst", "Multipliers keep half their bonus. Misses their Dodge by 6+: 3 hits · 2-5: 2 hits · 0-1: 1 hit") : "")
      + `<div class="note">The shot fires ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s after you commit. You'll roll To-Hit then (and can spend Exertion).</div>`;
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: "Fire Gun",
    title: `${gunInfo().name}`,
    forecast: () => {
      const plan = combat.firePlan(unit, pick);
      if (!plan.ok) return "";
      const w = plan.gun.weapon;
      // Several shots: the first one, on the target chosen here.
      const shots = plan.group ? plan.group.length : plan.suppress ? plan.suppress.ids.length : plan.auto ? w.auto?.bursts : plan.fan ? plan.gun.mag : w.volley?.bursts;
      return chooseForecast(unitId, plan.target.id, plan.profile, plan.timing, shots || 1);
    },
    timingHTML: "", // filled in by update() with the live timing
    // One target: it's chosen for you, but the window still names it
    // (Jason, 2026-11-28). Several: a Target picker shows instead.
    target: fire.targets.length === 1 ? `Target: ${combat.unit(fire.targets[0]).character.name}` : null,
    lines: [],
    targets: fire.targets.map((id) => ({ id, label: combat.unit(id).character.name })),
    selectedTarget: pick.targetId,
    extraHTML,
    option: null,
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector("[data-target]")?.addEventListener("change", (e) => { pick.targetId = e.target.value; update(node); });
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.gun) { pick.gunUid = b.dataset.gun; pick.twoHanded = false; }
        if (b.dataset.aim) pick.aims = Math.max(0, Math.min(GUN_RULES.maxAims - (pick.breath ? 1 : 0), pick.aims + Number(b.dataset.aim)));
        if (b.dataset.brt) { pick.breath = b.dataset.brt === "1"; if (pick.breath) pick.aims = Math.min(pick.aims, GUN_RULES.maxAims - 1); }
        if (b.dataset.eyb) pick.eye = b.dataset.eyb === "1";
        if (b.dataset.two) pick.twoHanded = b.dataset.two === "1";
        if (b.dataset.rel) pick.reload = b.dataset.rel === "1";
        if (b.dataset.bst) pick.burst = b.dataset.bst === "1";
        if (b.dataset.bb) pick.both = b.dataset.bb === "1";
        if (b.dataset.gp) pick.grape = b.dataset.gp === "1";
        if (b.dataset.sp) { pick.suppress = b.dataset.sp === "1"; if (pick.suppress) { pick.auto = false; pick.aims = 0; } }
        if (b.dataset.sec !== undefined) pick.second = b.dataset.sec || null;
        if (b.dataset.swp) { const id = b.dataset.swp; pick.sweepIds = (pick.sweepIds || []).includes(id) ? pick.sweepIds.filter((x) => x !== id) : [...(pick.sweepIds || []), id]; }
        if (b.dataset.fn) { pick.fan = b.dataset.fn === "1"; if (pick.fan) pick.aims = 0; }
        if (b.dataset.fa) { pick.auto = b.dataset.fa === "1"; if (pick.auto) pick.aims = 0; }
        update(node);
      });
      bindCalled(node, pick, () => update(node)); // Called Shot
      update(node);
    },
    onConfirm: ({ targetId }) => {
      attack(unitId, { id: "fire", ...pick, targetId: targetId || pick.targetId });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Black Market weapons: the Amp (and Amp rounds loaded), the weapon's special, a Sweep.
function bmLines(c, g, plan, line) {
  const w = WEAPONS[g.weapon];
  const amp = weaponAmp(c, w);
  const loaded = Math.min(plan.gun?.item?.ampRounds || 0, plan.gun?.mag || 0);
  let out = "";
  if (amp !== 1 || loaded) out += line("Amp", [amp !== 1 ? `×${fmt(amp, 2)} ${w.name}` : "", loaded ? `Amp rounds ×1.25 (${loaded} loaded, fired first)` : ""].filter(Boolean).join(" · "));
  if (plan.eye) out += line("Amp", `×${EYE.amp} The Eye Ball`);
  if (w?.blackMarket && w.special) out += line("Special", w.special);
  if (plan.sweep) out += line("Sweep", `${plan.sweep.map((id) => combat.unit(id).character.name).join(", ")}: each its own To-Hit at ${w.sweep.toHit}, one battery shot`);
  return out;
}

// Katana (Jason's melee weapon, 2026-11-28): pick the target and one or two
// hands (one hand rolls 1d10 instead of 2d10). Drawn from its sheath as
// part of the swing if it isn't in hand already.
export function openSlashPrompt(unitId) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "slash");
  if (!option?.enabled) return;
  const blade = option.guns.find((g) => g.drawn) || option.guns[0];
  const pick = { gunUid: blade.uid, targetId: option.targets[0], twoHanded: combat.canTwoHand(unit, combat.gun(unit, blade.uid)) };
  const w = WEAPONS[blade.weapon];
  const extraHTML = `<div class="fire-controls">
      <div class="fire-row"><span class="fire-label">Sheath</span><span class="fire-draw" data-draw-note></span></div>
      <div class="fire-row"><span class="fire-label">Hands</span><div class="fire-seg" data-hands></div></div>
      ${calledRowHTML()}
    </div>
    ${strikePanelHTML(c)}
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    // Called Shot (Melee 3): not with Ground Pound.
    const base = combat.slashPlan(unit, { ...pick, called: null });
    updateCalled(node, pick, { character: c, kind: "slash", target: combat.unit(pick.targetId || option.targets[0]), dice: base.ok ? base.profile.damageDice : w.damageDice, attr: "STR", extra: base.ok ? base.profile.strike?.damage || 1 : 1, critMult: 2 * (w.critExtra || 1), multi: Boolean(w.groundPound) });
    const plan = combat.slashPlan(unit, pick);
    const canTwo = combat.canTwoHand(unit, combat.gun(unit, pick.gunUid));
    if (!canTwo) pick.twoHanded = false;
    node.querySelector("[data-hands]").innerHTML = `<button type="button" data-two="0" class="${pick.twoHanded ? "" : "on"}">One hand <small>${diceText(w.oneHandDice || w.damageDice)}</small></button><button type="button" data-two="1" class="${pick.twoHanded ? "on" : ""}" ${canTwo ? "" : "disabled"}>Two hands <small>${diceText(w.damageDice)}</small></button>`;
    node.querySelector("[data-draw-note]").innerHTML = blade.drawn
      ? `<b class="in-hand">✓ In your hand</b><small>No draw time.</small>`
      : `<b class="holstered">+${blade.drawSeconds}s to Preparation</b><small>It's sheathed, so this swing draws it first. Use <b>Draw</b> on an earlier turn to skip this.</small>`;
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, plan.called ? `${w.name} · Called Shot` : w.name);
    const T = plan.target.character;
    const phase = combat.effectivePhase(plan.target);
    const dodgeMod = (CONFIG.dodgeModifierByPhase[phase] ?? 0) + (combat.sprinting(plan.target, phase) ? SPRINT.dodge : 0) + combat.guardShift(plan.target, phase); // Sprint: +2 while running
    const str = attributeRating(c, "STR");
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    const t = plan.timing;
    const strikeBit = plan.profile.strike ? ` · ${plan.profile.strike.name || "Strike"} ${plan.profile.strike.toHit >= 0 ? "+" : ""}${plan.profile.strike.toHit}` : "";
    sum.innerHTML = line("To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Melee ${c.skills.Melee || 0} · ${w.name} +${w.toHit}${plan.profile.mods.HIGH ? ` · High ground +${plan.profile.mods.HIGH}` : ""}${strikeBit} = ${plan.profile.modifier >= 0 ? "+" : ""}${plan.profile.modifier}`)
      + line("vs Dodge", `${T.name}: REA ${diceText(rollingDice(T, "REA"))}${keep2(rollingDice(T, "REA"))} + Dodge ${T.skills?.Dodge || 0} · ${PHASE_NAMES[phase] || phase} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}`)
      + line("Damage", plan.called ? `${diceText(plan.profile.damageDice)} only (Called Shot: no multipliers)` : `${diceText(plan.profile.damageDice)} × ${fmt(damageAttrMult(c, "STR", plan.profile), 1)} STR${gmModText(c, plan.profile)}${plan.profile.strike && plan.profile.strike.damage !== 1 ? ` × ${fmt(plan.profile.strike.damage, 1)} ${plan.profile.strike.name || "strike"}` : ""} · a critical adds ×${w.critExtra}`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`)
      + `<div class="note">The blade lands ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s after you commit. Its long Recovery (${fmt(t.recovery.seconds, 2)}s) is when hits on you count ×2.</div>`;
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: `Melee · ${w.name}`,
    forecast: () => {
      const plan = combat.slashPlan(unit, pick);
      return plan.ok ? chooseForecast(unitId, plan.target.id, plan.profile, plan.timing, plan.gun.weapon.flurry?.stabs || 1) : "";
    },
    title: `${blade.color ? `${colorName(blade.color)} ` : ""}${w.name}`,
    timingHTML: "",
    target: option.targets.length === 1 ? `Target: ${combat.unit(option.targets[0]).character.name}` : null,
    lines: [],
    targets: option.targets.map((id) => ({ id, label: combat.unit(id).character.name })),
    selectedTarget: pick.targetId,
    extraHTML,
    option: null,
    confirmLabel: "Strike!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector("[data-target]")?.addEventListener("change", (e) => { pick.targetId = e.target.value; update(node); });
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.two) pick.twoHanded = b.dataset.two === "1";
        update(node);
      });
      bindStrikePanel(node, unitId, pick, () => update(node));
      bindCalled(node, pick, () => update(node)); // Called Shot
      update(node);
    },
    onConfirm: ({ targetId }) => {
      attack(unitId, { id: "slash", ...pick, targetId: targetId || pick.targetId });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Rocket Launcher (2026-11-28): first tap Fire Rocket, then a hex on the map;
// this window then shows who the blast would catch, Aim and Reload after.
export function openRocketPrompt(unitId, hex) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === "rocket");
  if (!option?.enabled) return;
  const launcher = option.guns.find((g) => g.fireable) || option.guns[0];
  const pick = { gunUid: launcher.uid, targetHex: { col: hex.col, row: hex.row }, aims: 0, reload: false };
  const aimHTML = option.canAim
    ? `<div class="fire-row"><span class="fire-label">Aim<small>each: +${aimSecondsFor(c)}s Prep, +${launcher.aimBonus} To-Hit, +1 PER die</small></span>
        <div class="fire-stepper"><button type="button" data-aim="-1" aria-label="Aim less">−</button><b data-aims>0</b><button type="button" data-aim="1" aria-label="Aim more">+</button></div></div>${breathHTML(c)}`
    : ""; // no Aim yet: nothing shown (no hint of what's to come)
  const extraHTML = `<div class="fire-controls">
      <div class="fire-row"><span class="fire-label">Back strap</span><span class="fire-draw" data-draw-note></span></div>
      ${aimHTML}
      <div class="fire-row"><span class="fire-label">Reload after<small>+${launcher.reloadSeconds}s Recovery</small></span><div class="fire-seg" data-reload></div></div>
    </div>
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const plan = combat.rocketPlan(unit, pick);
    node.querySelector("[data-draw-note]").innerHTML = launcher.drawn
      ? `<b class="in-hand">✓ In your hands</b><small>No draw time.</small>`
      : `<b class="holstered">+${launcher.drawSeconds}s to Preparation</b><small>It's on your back, so this shot draws it first.</small>`;
    const ammo = ammoCount(c, launcher.ammo);
    node.querySelector("[data-reload]").innerHTML = `<button type="button" data-rel="0" class="${pick.reload ? "" : "on"}">No</button><button type="button" data-rel="1" class="${pick.reload ? "on" : ""}" ${ammo > 0 ? "" : "disabled"}>Yes <small>${ammo} left</small></button>`;
    const aims = node.querySelector("[data-aims]");
    if (aims) aims.textContent = String(plan.ok ? plan.aims : pick.aims);
    drawBreath(node, c, pick, plan, plan.ok);
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, `Fire Rocket${plan.aims ? ` · Aim ×${plan.aims}` : ""}`);
    const pf = plan.profile;
    const per = attributeRating(c, "PER");
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    const t = plan.timing;
    const flight = rocketFlightSeconds(board, unit.pos, hexCenter(board, pick.targetHex));
    const mods = [`Launcher ${pf.mods.GUN}`, pf.mods.AIM ? `Aim +${pf.mods.AIM}` : "", pf.mods.RNG ? `Range ${pf.mods.RNG}` : "", pf.mods.HIGH ? `High ground +${pf.mods.HIGH}` : ""].filter(Boolean).join(" · ");
    const caught = plan.inBlast.length
      ? plan.inBlast.map((v) => `${combat.unit(v.id).character.name}${v.id === unitId ? " (you!)" : ""} ${Math.round(v.share * 100)}%`).join(" · ")
      : "no one right now";
    sum.innerHTML = line("To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${pf.extraDice.length ? ` + PER ${diceText(pf.extraDice)}` : ""}${keep2([...rollingDice(c, "DEX"), ...pf.extraDice])} + ${pf.skill} ${c.skills[pf.skill] || 0} · ${mods} = ${pf.modifier >= 0 ? "+" : ""}${pf.modifier}`)
      + line("Needs", `${pf.targetNumber}+ to land on the hex (no Dodge). Miss: drifts 1 hex (2 if you miss by ${ROCKET_RULES.driftFarMiss}+). ${pf.targetNumber * 2}+: critical ×2`)
      + line("Damage", `${diceText(pf.damageDice)} × ${fmt(1 + 0.1 * per * (per - 1), 1)} PER, rolled once for the whole blast`)
      + line("Blast now", caught)
      + line("Blast", "same hex 100% · 1 hex 75% · 2 hexes 50% · 3 hexes 25%, pushed back 1 hex per 25% less")
      + line("Flight", `${fmt(flight, 2)}s after the To-Hit roll (people can move in or out meanwhile)`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`);
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: WEAPONS[launcher.weapon]?.hexLabel || "Fire Rocket",
    title: `${launcher.color ? `${colorName(launcher.color)} ` : ""}${launcher.name}`,
    timingHTML: "",
    target: `Target: hex ${hex.col + 1}, ${hex.row + 1}`,
    lines: [],
    extraHTML,
    option: null,
    confirmLabel: "Fire!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.aim) pick.aims = Math.max(0, Math.min(GUN_RULES.maxAims - (pick.breath ? 1 : 0), pick.aims + Number(b.dataset.aim)));
        if (b.dataset.brt) { pick.breath = b.dataset.brt === "1"; if (pick.breath) pick.aims = Math.min(pick.aims, GUN_RULES.maxAims - 1); }
        if (b.dataset.rel) pick.reload = b.dataset.rel === "1";
        update(node);
      });
      update(node);
    },
    onConfirm: () => {
      const result = combat.choose(unitId, { id: "rocket", ...pick });
      app.sel = null;
      app.sig = "";
      if (result && result.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// Throw Grenade (Jason, 2026-11-29): pick which grenade and how long to cook
// it (hold it after pulling the pin, so it explodes sooner after it lands).
// Throw It Back: the grenade on or next to you, half your range, no cooking.
export function openThrowPrompt(unitId, hex, back = false) {
  const unit = combat.unit(unitId);
  const c = unit.character;
  const option = combat.availableActions(unitId).find((a) => a.id === (back ? "throw-back" : "throw"));
  if (!option?.enabled) return;
  const pick = { grenade: option.grenades[0].id, recId: option.grenades[0].recId, targetHex: { col: hex.col, row: hex.row }, cook: 0 };
  const choiceHTML = back
    ? (option.grenades.length > 1 ? `<div class="fire-row"><span class="fire-label">Grenade</span><div class="fire-seg" data-nades>${option.grenades.map((g) => `<button type="button" data-rec="${g.recId}">${escapeHtml(g.name)} <small>${fmt(g.left, 1)}s left</small></button>`).join("")}</div></div>` : "")
    : `<div class="fire-row"><span class="fire-label">Grenade</span><div class="fire-seg" data-nades>${option.grenades.map((g) => `<button type="button" data-nade="${escapeHtml(g.id)}">${escapeHtml(g.name)} <small>×${g.count}</small></button>`).join("")}</div></div>`;
  const extraHTML = `<div class="fire-controls">
      ${choiceHTML}
      ${back ? "" : `<div class="fire-row" data-cook-row><span class="fire-label">Cook it<small>hold it after pulling the pin: it goes off sooner after it lands, harder to throw back. Hold too long and it goes off in your hand.</small></span>
        <div class="fire-stepper"><button type="button" data-cook="-0.5" aria-label="Cook less">−</button><b data-cooks>0s</b><button type="button" data-cook="0.5" aria-label="Cook more">+</button></div></div>`}
    </div>
    <div class="vector-roll-summary" data-fire-summary></div>`;
  const update = (node) => {
    const plan = combat.throwPlan(unit, { ...pick, back });
    node.querySelectorAll("[data-nade]").forEach((b) => b.classList.toggle("on", b.dataset.nade === pick.grenade));
    node.querySelectorAll("[data-rec]").forEach((b) => b.classList.toggle("on", Number(b.dataset.rec) === pick.recId));
    const g = GRENADES[back ? option.grenades.find((x) => x.recId === pick.recId)?.id : pick.grenade];
    const cookRow = node.querySelector("[data-cook-row]");
    if (cookRow) cookRow.hidden = Boolean(g?.impact);
    const cooks = node.querySelector("[data-cooks]");
    if (cooks) cooks.textContent = `${fmt(plan.ok ? plan.cook : pick.cook, 1)}s`;
    const title = node.querySelector(".vector-roll-head h2");
    if (title && g) title.textContent = g.name;
    const sum = node.querySelector("[data-fire-summary]");
    if (!plan.ok) { sum.innerHTML = `<div class="note">${escapeHtml(plan.error)}</div>`; return; }
    const top = node.querySelector("[data-prompt-timing]");
    if (top) top.innerHTML = swRowHTML(plan.timing, `${back ? "Throw It Back" : "Throw Grenade"}${plan.cook ? ` · cook ${fmt(plan.cook, 1)}s` : ""}`);
    const pf = plan.profile;
    const t = plan.timing;
    const line = (a, b) => `<div class="line"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`;
    const str = attributeRating(c, "STR");
    const flight = GRENADE_RULES.flightPerHex * plan.distance;
    const lands = t.preparation.seconds + t.execution.seconds + flight;
    const fuseLeft = back ? option.grenades.find((x) => x.recId === pick.recId)?.left ?? 0 : GRENADE_RULES.fuse;
    const caught = plan.inBlast.length ? plan.inBlast.map((v) => `${combat.unit(v.id).character.name}${v.id === unitId ? " (you!)" : ""} ${Math.round(v.share * 100)}%`).join(" · ") : "no one right now";
    sum.innerHTML = line("To-Hit", `DEX ${diceText(rollingDice(c, "DEX"))}${keep2(rollingDice(c, "DEX"))} + Athletics ${c.skills.Athletics || 0}${pf.mods.PRONE ? ` · prone ${pf.mods.PRONE}` : ""}`)
      + line("Needs", `${pf.targetNumber}+ to land on the hex (6, +1 per 2 hexes: ${plan.distance} away). Miss: it bounces 1 hex (2 if you miss by ${GRENADE_RULES.driftFarMiss}+).`)
      + line("Range", `${plan.range} hex${plan.range === 1 ? "" : "es"}${back ? " (half, throwing it back)" : ""} · it arcs over people`)
      + (g.damageDice.length ? line("Damage", `${diceText(g.damageDice)} × ${fmt(1 + 0.1 * str * (str - 1), 1)} STR, rolled once for the whole blast`) : "")
      + (plan.stickTo ? line("Sticks to", `${combat.unit(plan.stickTo).character.name} (To-Hit vs their Dodge; it goes off 5 s after it sticks)`) : "")
      + line("Blast now", caught)
      + line("Effect", g.text)
      + line("Fuse", g.impact ? "None: it explodes the moment it lands" : `${fmt(fuseLeft, 1)}s from ${back ? "now" : "the pin"} · it lands about ${fmt(lands, 1)}s after you commit${lands >= fuseLeft ? " (it will go off before it lands!)" : `, then ${fmt(fuseLeft - lands, 1)}s until it explodes`}`)
      + line("Timing", `Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 1)}s`);
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`,
    kicker: back ? "Throw It Back" : "Throw Grenade",
    title: back ? option.grenades[0].name : option.grenades[0].name,
    timingHTML: "",
    target: `Target: hex ${hex.col + 1}, ${hex.row + 1}`,
    lines: [],
    extraHTML,
    option: null,
    confirmLabel: back ? "Throw it back!" : "Throw!",
    cancelLabel: "Cancel",
    onMount: (node) => {
      node.querySelector(".fire-controls").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (b.dataset.nade) pick.grenade = b.dataset.nade;
        if (b.dataset.rec) pick.recId = Number(b.dataset.rec);
        if (b.dataset.cook) pick.cook = Math.max(0, Math.min(GRENADE_RULES.maxCook, pick.cook + Number(b.dataset.cook)));
        update(node);
      });
      update(node);
    },
    onConfirm: () => {
      const result = combat.choose(unitId, { id: back ? "throw-back" : "throw", ...pick });
      app.sel = null;
      app.sig = "";
      if (result && result.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}
