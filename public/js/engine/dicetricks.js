// Dice tricks: Class Abilities that bend a roll (2026-12-07).
//   Second Guess (Chaos Engineer, combat): once per fight, after an enemy rolls To-Hit against you, they roll it
//     again; the second roll stands (no reroll of it, by anyone).
//   Weighted Dice (Chaos Engineer): once per session, one of your own rolls comes up with every die on its maximum.
//     Dice Explosions! from it roll normally.
//   Inverted Outcome (Chaos Engineer): once per session, 1 Reverence turns a Critical Failure into a Critical
//     Success or the other way round, on anyone's roll.
//   Lucky Glitch (Ghost Eyes): once per session, reroll any one roll: yours, or one made against you.
//   Probability Bend (Ghost Eyes): once per session, set one die to the face you choose.
// Where they show up:
//   - Your own roll (fights: To-Hit, Dodge, damage; GM checks): buttons on the roll-confirm row under the settled
//     dice (ui/rollconfirm.js), next to "Spend 2 Reverence to Reroll". Weighted Dice: the first throw of a roll only.
//   - An enemy's To-Hit against you (fights): Second Guess / Lucky Glitch buttons in your Dodge window.
//   - Inverted Outcome in a fight: a pause ("invert" step) after a Dodge that ends in a critical either way; every
//     fighter who owns it with a use left and 1 Reverence is asked. Outside fights: your own check (confirm row,
//     when the result is critical), or another player's critical check (an offer on the owner's phone).
// Uses per session live on the character: c.diceTricks = { session, used: [ids] } (the GM's computer counts them;
// a new session starts them over). Second Guess is per fight (unit.used, like engine/fightabilities.js).
import { ownsAbility, luckSnowball } from "./abilities.js";
import { addRecord } from "./record.js";
import { spendReverence as spendRev, lastAuto } from "./revglitch.js"; // #68 the Reverence glitch
import { checkVerdict } from "./dice.js";
import { fameOn } from "./poolballs.js";
import { applyKeywordEffects } from "./story.js";

export const SECOND_GUESS = "ce:second-guess";
export const WEIGHTED_DICE = "ce:weighted-dice";
export const INVERTED_OUTCOME = "ce:inverted-outcome";
export const LUCKY_GLITCH = "ge:lucky-glitch";
export const PROBABILITY_BEND = "ge:probability-bend";
export const SESSION_TRICKS = [WEIGHTED_DICE, INVERTED_OUTCOME, LUCKY_GLITCH, PROBABILITY_BEND];
export const INVERT_COST = 1;
// How long another player's critical check can still be inverted (ms, the GM's computer's clock)*.
export const INVERT_WINDOW_MS = 3 * 60 * 1000;

export const TRICKS = {
  [WEIGHTED_DICE]: { label: "Weighted Dice", sub: "every die on its max · once a session" },
  [PROBABILITY_BEND]: { label: "Probability Bend", sub: "set one die · once a session" },
  [LUCKY_GLITCH]: { label: "Lucky Glitch", sub: "free reroll · once a session" },
  [INVERTED_OUTCOME]: { label: "Inverted Outcome", sub: "1 Reverence · once a session" },
  [SECOND_GUESS]: { label: "Second Guess", sub: "they roll again · once a fight" },
};
const option = (id, extra = {}) => ({ id, ...TRICKS[id], ...extra });

// ---- Uses per session (session null = unknown here: trust what the character says) ----
export function tricksUsed(c, session = null) {
  const t = c?.diceTricks;
  if (!t || !Array.isArray(t.used)) return [];
  if (session != null && t.session !== session) return [];
  return t.used;
}
export const trickLeft = (c, id, session = null) => ownsAbility(c, id) && !tricksUsed(c, session).includes(id);
export function markTrick(c, id, session = null) {
  if (!trickLeft(c, id, session)) return false;
  const used = tricksUsed(c, session);
  c.diceTricks = { session: session ?? c.diceTricks?.session ?? 0, used: [...used, id] };
  return true;
}
// A fight on the GM's computer: drop uses left over from an older session (so a phone's copy reads right).
export function normalizeTricks(c, session) {
  if (session == null || !c?.diceTricks) return;
  if (c.diceTricks.session !== session) c.diceTricks = { session, used: [] };
}
// Back from a fight: the roster's uses and the fight's, together (same session).
export function mergeTricks(a, b) {
  if (!a) return b ? { session: b.session, used: [...b.used] } : a;
  if (!b) return a;
  if (a.session !== b.session) return (b.session ?? -1) > (a.session ?? -1) ? { session: b.session, used: [...b.used] } : a;
  return { session: a.session, used: [...new Set([...a.used, ...b.used])] };
}
export const canInvert = (c, session = null) => trickLeft(c, INVERTED_OUTCOME, session) && Boolean(c.reverenceUnlocked) && (c.reverence || 0) >= INVERT_COST;

// ---- Dice ----
export const maxFaces = (sides) => sides.map((s) => s);
export function bendResults(results, sides, die, face) {
  const i = Math.floor(Number(die));
  const f = Math.floor(Number(face));
  if (!Number.isInteger(i) || i < 0 || i >= sides.length || !(f >= 1 && f <= sides[i])) return null;
  const out = [...results];
  out[i] = f;
  return out;
}
// A GM check's total after Inverted Outcome: a critical success becomes a critical failure (half the Difficulty,
// rounded down) and a critical failure a critical success (double it)*. null: not a critical.
export function invertTotal(total, dc, fame = false) {
  const v = checkVerdict(total, dc, fame);
  if (v.critical === "success") return Math.floor(dc / 2);
  if (v.critical === "fail") return dc * 2;
  return null;
}

// ---- GM checks (the phone's confirm row) ----
// What the player may use on this throw of a check: { first, final, kind } (kind: resultKind of the final total).
export function checkTrickOptions(c, { first = false, final = false, kind = null, session = null } = {}) {
  const out = [];
  if (first && trickLeft(c, WEIGHTED_DICE, session)) out.push(option(WEIGHTED_DICE));
  if (trickLeft(c, PROBABILITY_BEND, session)) out.push(option(PROBABILITY_BEND));
  if (trickLeft(c, LUCKY_GLITCH, session)) out.push(option(LUCKY_GLITCH));
  if (final && (kind === "crit-win" || kind === "crit-lose") && canInvert(c, session)) out.push(option(INVERTED_OUTCOME, { sub: `1 Reverence: make it a Critical ${kind === "crit-win" ? "Failure" : "Success"}` }));
  return out;
}
// The GM's computer, a check came back with tricks: count them and work out the total.
// msg: { tricks: [ids], invert, throws }. Returns { total, unchecked, notes: [text] }.
export function hostCheckTricks(c, entry, msg, total, session = null) {
  const notes = [];
  let glitch = null; // #68: { before, after } when the Reverence glitched
  let unchecked = false;
  const list = Array.isArray(msg?.tricks) ? [...new Set(msg.tricks.filter((id) => SESSION_TRICKS.includes(id) && id !== INVERTED_OUTCOME))] : [];
  for (const id of list) {
    if (!markTrick(c, id, session)) { unchecked = true; continue; }
    // Weighted Dice: the first throw must be every die on its maximum.
    if (id === WEIGHTED_DICE) {
      const first = msg.throws?.[0];
      const pool = entry.pool || [];
      if (!Array.isArray(first) || first.length !== pool.length || !first.every((v, i) => v === pool[i])) unchecked = true;
    }
    notes.push(TRICKS[id].label);
  }
  if (msg?.invert && entry.dc) {
    const flipped = invertTotal(total, entry.dc, fameOn(c));
    if (flipped != null && canInvert(c, session)) {
      markTrick(c, INVERTED_OUTCOME, session);
      const spent = spendRev(c, INVERT_COST, session);
      if (spent.glitch) glitch = spent;
      total = flipped;
      notes.push("Inverted Outcome");
    }
  }
  return { total, unchecked, notes, glitch };
}

// ---- Fights (engine/combat.js hooks) ----
// The roll on screen is this fighter's own: { spec, p } or null.
function ownRoll(combat, unitId) {
  const p = combat.state.pending;
  if (p?.type !== "resolution" || !["attack-roll", "defense-roll", "damage-roll"].includes(p.step)) return null;
  const spec = combat.rollSpec();
  if (!spec || spec.roller !== unitId) return null;
  return { p, spec };
}
// Buttons for the roll-confirm row of the fighter rolling now.
export function ownRollTricks(combat, unitId) {
  const own = ownRoll(combat, unitId);
  if (!own || own.p.rerollLocked === own.p.step) return [];
  const c = combat.unit(unitId).character;
  const s = combat.session ?? null;
  const out = [];
  const first = !(own.p.diceRun?.step === own.p.step);
  if (first && trickLeft(c, WEIGHTED_DICE, s)) out.push(option(WEIGHTED_DICE));
  if (trickLeft(c, PROBABILITY_BEND, s)) out.push(option(PROBABILITY_BEND));
  if (trickLeft(c, LUCKY_GLITCH, s)) out.push(option(LUCKY_GLITCH));
  return out;
}
// Lucky Glitch on your own roll: the roller throws again (the UI does that once this says ok).
export function useOwnLuckyGlitch(combat, unitId) {
  if (!ownRollTricks(combat, unitId).some((t) => t.id === LUCKY_GLITCH)) return { ok: false, error: "No Lucky Glitch to use." };
  const c = combat.unit(unitId).character;
  markTrick(c, LUCKY_GLITCH, combat.session ?? null);
  combat.log(`${c.name}: Lucky Glitch! A free reroll.`, { kind: "action", unitId });
  return { ok: true };
}

// Called at the top of Combat.submitRoll. trick: { id, die, face } for Weighted Dice / Probability Bend on the
// roller's own throw. Returns the results to use, or null (refused). Also notes what a To-Hit changes, so a
// Second Guess / Lucky Glitch against it can undo it.
export function beforeSubmit(combat, results, trick = null) {
  const p = combat.state.pending;
  if (p?.type !== "resolution") return results;
  if (trick?.id && !p.typedTotal) {
    const spec = combat.rollSpec();
    if (!spec || !ownRollTricks(combat, spec.roller).some((t) => t.id === trick.id) || ![WEIGHTED_DICE, PROBABILITY_BEND].includes(trick.id)) return null;
    const c = combat.unit(spec.roller).character;
    if (trick.id === WEIGHTED_DICE) results = maxFaces(spec.sides);
    else {
      results = bendResults(results, spec.sides, trick.die, trick.face);
      if (!results) return null;
    }
    markTrick(c, trick.id, combat.session ?? null);
    const what = trick.id === WEIGHTED_DICE ? `every die comes up on its maximum (${results.join(", ")})` : `the d${spec.sides[trick.die]} shows ${trick.face}`;
    combat.log(`${c.name}: ${TRICKS[trick.id].label}! ${spec.purpose}: ${what}.`, { kind: "action", unitId: spec.roller });
  }
  if (p.step === "attack-roll") {
    const a = combat.unit(p.attackerId);
    const g = a?.action?.gunUid ? combat.gun(a, a.action.gunUid) : null;
    p.rollSnap = { eye: a?.eyeShots?.[p.targetId] ?? null, jammed: Boolean(g?.item.jammed), bursts: a?.action?.bursts ?? null };
  }
  return results;
}

// Second Guess / Lucky Glitch against an enemy's To-Hit, from your Dodge window.
export function defenderTricks(combat, unitId) {
  const p = combat.state.pending;
  if (p?.type !== "resolution" || p.step !== "defense-exertion" || p.targetId !== unitId || p.rerollLocked) return [];
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(unitId);
  // Only a To-Hit rolled for this attack (not one shared by several targets, or typed from physical dice)*.
  if (!attacker || !target || attacker.id === target.id || attacker.action?.shared || !p.attack?.check || p.attack.check.typed || !p.rollSnap) return [];
  const out = [];
  if (ownsAbility(target.character, SECOND_GUESS) && !target.used?.[SECOND_GUESS]) out.push(option(SECOND_GUESS));
  if (trickLeft(target.character, LUCKY_GLITCH, combat.session ?? null)) out.push(option(LUCKY_GLITCH, { sub: "they roll again · once a session" }));
  return out;
}
export function rerollAgainst(combat, unitId, id) {
  if (!defenderTricks(combat, unitId).some((t) => t.id === id)) return { ok: false, error: "Not available right now." };
  const p = combat.state.pending;
  const unit = combat.unit(unitId);
  const attacker = combat.unit(p.attackerId);
  if (id === SECOND_GUESS) { (unit.used ||= {})[id] = true; p.rerollLocked = "attack-roll"; } // (that To-Hit only)
  else markTrick(unit.character, id, combat.session ?? null);
  // Undo what the first To-Hit did: Targeting Eye's count, a jam.
  const snap = p.rollSnap;
  if (attacker.eyeShots && snap.eye != null) attacker.eyeShots[p.targetId] = snap.eye;
  else if (attacker.eyeShots && snap.eye == null) delete attacker.eyeShots[p.targetId];
  const g = attacker.action?.gunUid ? combat.gun(attacker, attacker.action.gunUid) : null;
  if (g && !snap.jammed && g.item.jammed) g.item.jammed = false;
  if (attacker.action && snap.bursts != null) attacker.action.bursts = snap.bursts;
  const before = p.attack.check.total;
  p.attack = { exertion: p.attack.exertion || 0, ...(p.attack.negateCore ? { negateCore: true } : {}) };
  delete p.diceRun;
  delete p.attackStats;
  delete p.rollSnap;
  p.step = "attack-roll";
  p.rollRound = (p.rollRound || 0) + 1;
  const name = unit.character.name;
  combat.log(id === SECOND_GUESS
    ? `${name}: Second Guess! ${attacker.character.name} rolls that To-Hit (${before}) again, and the second roll stands.`
    : `${name}: Lucky Glitch! ${attacker.character.name}'s To-Hit (${before}) glitches: they roll it again.`, { kind: "action", unitId });
  combat.emit({ type: "dice-trick", unitId, id });
  combat.emit({ type: "pending", pending: p });
  return { ok: true };
}

// Inverted Outcome in a fight: after a Dodge that ends in a critical (a critical hit, or the attacker's critical
// failure), wait for everyone who can turn it round. Called from Combat.submitRoll. true = paused.
export function invertPause(combat, p, outcome, vs) {
  if (!(outcome?.critical || outcome?.criticalFailure)) return false;
  const s = combat.session ?? null;
  const ask = combat.state.units.filter((u) => !u.defeated && u.character?.team === "pc" && canInvert(u.character, s)).map((u) => u.id);
  if (!ask.length) return false;
  p.step = "invert";
  p.invert = { ask, vs };
  combat.emit({ type: "pending", pending: p });
  return true;
}
export function answerInvert(combat, unitId, accept) {
  const p = combat.state.pending;
  if (p?.type !== "resolution" || p.step !== "invert" || !p.invert?.ask.includes(unitId)) return { ok: false, error: "That choice isn't yours." };
  const unit = combat.unit(unitId);
  const c = unit.character;
  const s = combat.session ?? null;
  if (accept) {
    if (!canInvert(c, s)) return { ok: false, error: "1 Reverence needed." };
    markTrick(c, INVERTED_OUTCOME, s);
    const spent = spendRev(c, INVERT_COST, s);
    combat.emit({ type: "reverence", unitId, left: c.reverence, ...(spent.glitch ? { glitch: true, before: spent.before } : {}) });
    const wasHit = p.outcome.critical;
    p.outcome = wasHit
      ? { ...p.outcome, winner: "defender", tieStep: null, critical: false, criticalFailure: true }
      : { ...p.outcome, winner: "attacker", tieStep: null, critical: true, criticalFailure: false };
    p.invert.vs += " · Inverted Outcome";
    combat.log(`${c.name}: Inverted Outcome! 1 Reverence: ${combat.unit(p.attackerId).character.name}'s critical ${wasHit ? "hit becomes a critical failure" : "failure becomes a critical hit"}.`, { kind: "crit", unitId });
    combat.emit({ type: "dice-trick", unitId, id: INVERTED_OUTCOME });
    p.invert.ask = [];
  } else p.invert.ask = p.invert.ask.filter((id) => id !== unitId);
  if (p.invert.ask.length) { combat.emit({ type: "pending", pending: p }); return { ok: true }; }
  // Everyone answered: on with the attack, the same way Combat.submitRoll goes on after a Dodge.
  const { vs } = p.invert;
  delete p.invert;
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const pf = combat.profileOf(p);
  if (pf.kind === "tackle") combat.tackleOutcome(attacker, target, p.outcome, vs);
  else if (pf.kind === "disarm") combat.disarmOutcome(attacker, target, p.outcome, vs);
  else if (pf.kind === "detain") combat.detainOutcome(attacker, target, p.outcome, vs);
  else if (pf.kind === "break-free") combat.breakFreeOutcome(attacker, target, p.outcome, vs);
  else combat.afterOutcome(attacker, target, p, pf, p.outcome, vs);
  return { ok: true };
}

// ---- Another player's critical GM check (the GM's computer; h: a LobbyHost) ----
// Offer Inverted Outcome to everyone else who could use it now.
export function offerInverts(h, playerId, entry) {
  if (!entry?.dc || entry.insight || entry.inverted || !(entry.critical === "success" || entry.critical === "fail")) return;
  const session = h.bmRoom?.session ?? null;
  const title = `${entry.attr}${entry.skill ? ` + ${entry.skill}` : ""}`;
  for (const [pid, c] of Object.entries(h.characters || {})) {
    if (pid === playerId || c?.deceased || !canInvert(c, session)) continue;
    h.send({ type: "dt-offer", checkId: entry.id, name: entry.name, title, total: entry.total, ...(entry.secret ? {} : { dc: entry.dc }), critical: entry.critical }, pid);
  }
}
export function invertCheck(h, pid, { checkId } = {}, now = Date.now()) {
  const c = h.characters?.[pid];
  const entry = (h.checks || []).find((k) => k.id === checkId && k.status === "done");
  const session = h.bmRoom?.session ?? null;
  const error = (text) => { h.send({ type: "dt-note", title: "Inverted Outcome", text }, pid); return false; };
  if (!c || !entry || entry.playerId === pid) return error("That roll can't be changed now.");
  if (entry.inverted || now - (entry.doneAt || 0) > INVERT_WINDOW_MS) return error("Too late: that roll has already settled.");
  if (!canInvert(c, session)) return error(trickLeft(c, INVERTED_OUTCOME, session) ? "1 Reverence needed." : "Inverted Outcome is used up this session.");
  const flipped = invertTotal(entry.total, entry.dc, entry.critical === "success");
  if (flipped == null) return error("That roll isn't a critical.");
  markTrick(c, INVERTED_OUTCOME, session);
  const spent = spendRev(c, INVERT_COST, session);
  if (spent.glitch) h.send({ type: "rev-glitch", before: spent.before, after: spent.after }, pid);
  Object.assign(entry, { total: flipped, ...checkVerdict(flipped, entry.dc), inverted: c.name });
  entry.text = `${entry.text ? `${entry.text} ` : ""}(Inverted Outcome: ${c.name})`;
  // Luck Snowball counts a critical success someone else turned your check into (Jason, 2026-12-23).
  const owner = h.characters?.[entry.playerId];
  if (entry.critical === "success" && owner) { addRecord(owner, "crits"); if (luckSnowball(owner, session)) h.send({ type: "message", text: `🍀 Luck Snowball: +1 Reverence.${lastAuto(owner, session)}` }, entry.playerId); }
  const word = entry.critical === "success" ? "Critical Success" : "Critical Failure";
  const title = `${entry.attr}${entry.skill ? ` + ${entry.skill}` : ""}`;
  // A Keyword check that now succeeds earns its reward (one already given stays given)*.
  const kw = entry.keywordId && h.story?.keywords?.find((k) => k.id === entry.keywordId && k.does !== "file");
  if (kw && entry.success && !entry.rewarded) {
    entry.rewarded = true;
    applyKeywordEffects(h, kw, entry.playerId, `${entry.name} passed ${kw.keyword} (Inverted Outcome)`);
  }
  h.send({ type: "dt-note", title: "Inverted Outcome", text: `${c.name} turned your ${title} into a ${word}${entry.secret ? "" : ` (${flipped}, needed ${entry.dc})`}.` }, entry.playerId);
  h.send({ type: "dt-note", title: "Inverted Outcome", text: `${entry.name}'s ${title} is now a ${word}. 1 Reverence spent.` }, pid);
  h.save?.();
  h.saveChecks?.();
  h.broadcast?.();
  h.onChange?.();
  return true;
}
