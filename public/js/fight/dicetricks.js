// Dice tricks on the fight screen (rules: engine/dicetricks.js).
//   - Your own roll: buttons on the roll-confirm row (main.js maybeStartRoll → ownTrickRow).
//   - An enemy's To-Hit against you: Second Guess / Lucky Glitch in your Dodge window (rollwindows.js openDefensePrompt).
//   - Inverted Outcome: the "invert" pause after a critical Dodge result; a window for each fighter asked that this
//     device plays (rollwindows.js syncPrompts → syncInvertPrompt).
// A phone sends each of these to the GM's computer as an intent (main.js guest mode; handleIntent → trickIntent).
import * as DT from "../engine/dicetricks.js";
import { closePrompt, isPromptOpen, openPrompt, promptKey } from "../ui/rollprompt.js";
import { escapeHtml } from "../ui/history.js";
import { pickDieFace, styleTricks, MAGENTA } from "../ui/dicetricks.js";
import { $, app, combat, controls } from "../main.js";

// A phone's trick, as the GM's computer accepts it.
export function cleanTrick(t) {
  if (!t || typeof t !== "object" || ![DT.WEIGHTED_DICE, DT.PROBABILITY_BEND].includes(t.id)) return null;
  return { id: t.id, die: Math.floor(Number(t.die) || 0), face: Math.floor(Number(t.face) || 0) };
}
// GM side: a phone's dice-trick intent. Returns the engine's answer.
export function trickIntent(seat, action, args = {}) {
  if (action === "dtLucky") return DT.useOwnLuckyGlitch(combat, seat);
  if (action === "dtAgainst") return DT.rerollAgainst(combat, seat, String(args.id || ""));
  if (action === "dtInvert") return DT.answerInvert(combat, seat, Boolean(args.accept));
  return { ok: false, error: "Unknown action." };
}

// The roll-confirm row's trick options and what each does. ctx: { spec, results, throwDice, finish, reshow }.
export function ownTricks(unitId) {
  const list = DT.ownRollTricks(combat, unitId);
  if (list.length) styleTricks();
  return list;
}
export async function ownTrick(id, { spec, results, throwDice, finish, reshow, stop }) {
  if (id === DT.LUCKY_GLITCH) {
    const r = combat.useOwnLuckyGlitch(spec.roller);
    if (r?.ok !== false) throwDice();
    return;
  }
  if (id === DT.WEIGHTED_DICE) { stop(); finish(results, { trick: { id } }); return; }
  if (id === DT.PROBABILITY_BEND) {
    const pick = await pickDieFace({ host: $("diceRollActions"), sides: spec.sides, results });
    if (!pick) { reshow(); return; }
    stop();
    finish(results, { trick: { id, ...pick } });
  }
}

// The Dodge window: Second Guess / Lucky Glitch against the To-Hit just rolled at you.
export function defenderTricksHTML(p) {
  const list = DT.defenderTricks(combat, p.targetId);
  if (!list.length) return "";
  styleTricks();
  return `<div class="vector-roll-actions dt-defend" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${list.map((t) =>
    `<button type="button" class="secondary" data-dt-against="${escapeHtml(t.id)}" style="border-color:${MAGENTA};color:#ffe0f0">${escapeHtml(t.label)}: roll it again<small style="display:block;font-weight:400;opacity:.8">${escapeHtml(t.sub)}</small></button>`).join("")}</div>`;
}
export function bindDefenderTricks(node, p) {
  node.querySelectorAll("[data-dt-against]").forEach((b) => b.addEventListener("click", (e) => {
    e.preventDefault();
    closePrompt();
    const r = combat.rerollAgainst(p.targetId, b.dataset.dtAgainst);
    if (r?.ok === false) combat.log(r.error, { kind: "warn" });
    app.sig = "";
  }));
}
export const hasDefenderTrick = (p) => DT.defenderTricks(combat, p.targetId).length > 0;

// Inverted Outcome: ask each fighter this device plays, one at a time.
export function syncInvertPrompt(p, paused) {
  const me = paused ? null : (p.invert?.ask || []).map((id) => combat.unit(id)).find((u) => u && controls(u));
  if (!me) { if (isPromptOpen("invert")) closePrompt(); return; }
  const key = `invert:${p.attackerId}:${p.targetId}:${p.batchId}:${me.id}`;
  if (promptKey() === key) return;
  const A = combat.unit(p.attackerId).character;
  const T = combat.unit(p.targetId).character;
  const hit = p.outcome?.critical;
  openPrompt({
    kind: "invert", urgent: true, key,
    kicker: "Inverted Outcome",
    title: hit ? `${A.name} critically hits ${T.name}` : `${A.name} critically fails against ${T.name}`,
    target: hit ? "Turn it round: the critical hit becomes a critical failure (a miss)." : "Turn it round: the critical failure becomes a critical hit.",
    lines: [["Roll", p.invert.vs], ["Reverence", `${me.character.reverence || 0} (costs 1)`], ["Uses", "once a session"]],
    note: `${me.character.name} decides.`,
    confirmLabel: "Spend 1 Reverence",
    cancelLabel: "Let it stand",
    onConfirm: () => { combat.answerInvert(me.id, true); app.sig = ""; },
    onCancel: () => { combat.answerInvert(me.id, false); app.sig = ""; },
  });
}
