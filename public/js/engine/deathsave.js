// Death saves (Jason, 2026-12-11; DECISIONS.md "Death saves (Resist Death)"). Pure rules, no DOM.
//
// A PC who goes down (0 Core) in a fight: the GM picks Death save / Knocked out / Instant death, and the clock
// waits for that choice. Death save: after a wait (20 s, −1 s for every death save this character has ever rolled,
// never below 1 s; 60 s with Long Fade) they roll Willpower (keep the best two) + Resist Death × 2 against
// 10, 11, 13, 16, 20... (+1, +2, +3... for each death save ever rolled; Stubborn Pulse: −5). It never resets.
// Healed before the roll: back up, and no roll. A success: they stay down, alive, until healed. A failure (or
// Instant death): the character dies (DECEASED), and Game Over plays on that player's screen only.
// The clock keeps running after a side wins, so the party can still rush to heal them.
//
// On the character: c.deathSaves (how many death saves they've ever rolled); c.deathSaveHarder (the wheel of
// misfortune's skull, 2026-12-21: added to every difficulty, for good).
// In a fight: combat.state.deathChoices (unit ids the GM still has to decide), unit.deathSave = { at, wait, due }.

// First Aid (Jason, 2026-12-12): an ally on their hex rolls INT (best two) + Medical against that death save's
// difficulty. Success: 1 easier. Critical success (double): 2 easier. Critical failure (half or less): 1 harder.
// Only this death save changes (unit.deathSave.aid), and each ally gets one try per countdown (unit.deathSave.tried).
// An action, 1 / 3 / 1 s; the clock waits for the medic's roll (medic.firstAid = { targetId }).
// Anyone down on your hex (Jason, 2026-12-28), enemies and NPCs too, in every mode; the button is always there. With no
// death save to help, the medic just rolls INT + Medical and the GM decides what it does (state.aidChoices =
// [{ unitId, targetId, total }], the clock waits); one try each until they're back up (target.aidTried).

import { rollingDice, skillLevel, gunTiming, corePenalty } from "./rules.js";
import { checkTotal, checkVerdict } from "./dice.js";
import { fameOn, luckyTotal } from "./poolballs.js";
import { noteTPK, tellLuck, withLuck } from "./poolfight.js";
import { sameHex } from "./hexgrid.js";
import { ownsAbility, replayRun, checkBonus } from "./abilities.js";

export const DEATH_SAVE = { difficulty: 10, waitSeconds: 20, longWaitSeconds: 60, minSeconds: 1, skillTimes: 2, pulse: 5 };
export const FIRST_AID = {
  success: -1, critical: -2, criticalFail: 1,
  phases: { preparation: { base: 1, attribute: "DEX", skill: "Medical" }, execution: { base: 3, attribute: "INT", skill: "Medical" }, recovery: { base: 1, attribute: "REA", skill: "Composure" } },
};
export const DEATH_CHOICES = ["save", "knockout", "kill"];

const rolled = (c) => Math.max(0, Math.floor(c?.deathSaves || 0));
// 10, 11, 13, 16, 20, 25...; Stubborn Pulse takes 5 off.
export function deathSaveDifficulty(c) {
  const n = rolled(c);
  return DEATH_SAVE.difficulty + (n * (n + 1)) / 2 + (Number(c?.deathSaveHarder) || 0) - (ownsAbility(c, "stubborn-pulse") ? DEATH_SAVE.pulse : 0);
}
// 20 s (Long Fade: 60 s), −1 s per death save already rolled, never below 1 s.
export function deathSaveWait(c) {
  const base = ownsAbility(c, "long-fade") ? DEATH_SAVE.longWaitSeconds : DEATH_SAVE.waitSeconds;
  return Math.max(DEATH_SAVE.minSeconds, base - rolled(c));
}
export const deathSaveDice = (c) => rollingDice(c, "WIL");
// modifier: Stims (Overclock); Jason, 2026-12-23.
export function deathSaveTotal(c, results, sevens = undefined, modifier = 0) {
  const { total } = checkTotal({ results, skill: skillLevel(c, "Resist Death") * DEATH_SAVE.skillTimes, modifier: modifier + checkBonus(c, results, { inFight: true, sevens }) });
  return luckyTotal(c, total, `death|${c.id}|${c.deathSaves || 0}|${results.join()}|${total}`); // the 14 Ball
}

// The dice as thrown: one throw [5, 3], or several when dice exploded [[6, 3], [4]]. Die Fusion and Dice Explosions! of
// that Attribute work here as on any check; null if the throws don't fit the dice.
const replay = (c, attr, sides, results) => replayRun(c, sides, sides.map(() => attr), Array.isArray(results?.[0]) ? results : [results]);

export const deathSaveMethods = {
  // defeat() calls this: a PC who goes down waits for the GM's choice.
  askDeathChoice(unit) {
    const c = unit.character;
    if (c.team !== "pc" || c.deceased || this.state.status !== "running") return;
    if (noteTPK(this)) return; // the 7 Ball: the fight is about to start over
    const list = (this.state.deathChoices ||= []);
    if (!list.includes(unit.id)) list.push(unit.id);
    this.emit({ type: "death-choice", unitId: unit.id });
  },
  deathWaiting() {
    return Boolean(this.state.deathChoices?.length || this.state.aidChoices?.length) || this.state.units.some((u) => u.deathSave?.due || this.firstAidSpec(u.id));
  },
  // The GM: "save" (the countdown starts), "knockout" (down, no roll) or "kill".
  deathChoice(unitId, choice) {
    const list = this.state.deathChoices || [];
    const unit = this.unit(unitId);
    if (!unit || !list.includes(unitId) || !DEATH_CHOICES.includes(choice)) return false;
    this.state.deathChoices = list.filter((id) => id !== unitId);
    const c = unit.character;
    if (!unit.defeated || c.hp.core > 0) return true; // healed while the GM decided
    if (choice === "kill") { this.die(unit, "instant"); return true; }
    if (choice === "knockout") {
      this.log(`${c.name} is knocked out: no death save.`, { kind: "defeat", unitId });
      return true;
    }
    const wait = deathSaveWait(c);
    unit.deathSave = { at: this.state.time + wait, wait, due: false };
    this.log(`${c.name} is dying: a death save in ${wait} s (difficulty ${deathSaveDifficulty(c)}) unless someone heals them first.`, { kind: "warn", unitId });
    this.emit({ type: "death-countdown", unitId, wait });
    return true;
  },
  nextDeathDelay() {
    let best = Infinity;
    for (const u of this.state.units) if (u.deathSave && !u.deathSave.due) best = Math.min(best, Math.max(0, u.deathSave.at - this.state.time));
    return best;
  },
  tickDeathSaves() {
    for (const u of this.state.units) {
      if (!u.deathSave || u.deathSave.due || u.deathSave.at > this.state.time + 1e-9) continue;
      u.deathSave.due = true;
      this.log(`${u.character.name}: roll the death save!`, { kind: "warn", unitId: u.id });
      this.emit({ type: "death-roll", unitId: u.id });
    }
  },
  // This death save's difficulty, First Aid included.
  deathDifficulty(unit) {
    return deathSaveDifficulty(unit.character) + (unit.deathSave?.aid || 0);
  },
  // ---- First Aid (an action) ----
  // Whoever is down on your hex and you haven't tried to help yet. First the ones waiting for a death save (the soonest
  // one first*), then the rest, your own side before enemies*.
  firstAidTargets(unit) {
    if (!unit?.pos || unit.defeated) return [];
    const here = this.hexOf(unit);
    const rank = (u) => (u.deathSave ? u.deathSave.at : this.isEnemy(unit, u) ? Number.MAX_VALUE : Number.MAX_SAFE_INTEGER);
    return this.state.units.filter((u) => u !== unit && u.pos && !u.left && u.defeated && !u.deathSave?.due && !u.character.deceased && !u.bm?.erased
      && !((u.deathSave ? u.deathSave.tried : u.aidTried) || []).includes(unit.id) && sameHex(here, this.hexOf(u))).sort((a, b) => rank(a) - rank(b));
  },
  firstAidTiming(unit) {
    return gunTiming(unit.character, { phases: FIRST_AID.phases });
  },
  chooseFirstAid(unit, choice) {
    const targets = this.firstAidTargets(unit);
    const target = choice.targetId ? targets.find((u) => u.id === choice.targetId) : targets[0];
    if (!target) return { ok: false, error: "No one down on your hex you can still help." };
    const timing = this.firstAidTiming(unit);
    unit.action = { id: "first-aid", targetId: target.id, timing: { preparation: timing.preparation.seconds, execution: timing.execution.seconds, recovery: timing.recovery.seconds }, detail: timing };
    unit.atb = 0;
    this.log(`${unit.character.name} → First Aid → ${target.character.name}`, { kind: "action", unitId: unit.id });
    return { ok: true };
  },
  // The end of Execution: the medic rolls (the clock waits).
  finishFirstAid(unit) {
    const target = this.unit(unit.action?.targetId);
    if (!target || !this.firstAidTargets(unit).includes(target)) {
      this.log(`${unit.character.name} can't help ${target?.character.name || "them"} any more.`, { kind: "warn", unitId: unit.id });
      return;
    }
    ((target.deathSave || target)[target.deathSave ? "tried" : "aidTried"] ||= []).push(unit.id);
    unit.firstAid = { targetId: target.id };
    this.emit({ type: "first-aid-roll", unitId: unit.id, targetId: target.id });
  },
  // What the medic rolls now, or null.
  firstAidSpec(unitId) {
    const unit = this.unit(unitId);
    const target = unit?.firstAid && !unit.defeated ? this.unit(unit.firstAid.targetId) : null;
    if (!target?.defeated || target.character.deceased) return null;
    const c = unit.character;
    return { roller: unit.id, targetId: target.id, sides: rollingDice(c, "INT"), medical: skillLevel(c, "Medical"), modifier: this.stimRollMod(unit), corePenalty: corePenalty(c), difficulty: target.deathSave ? this.deathDifficulty(target) : null }; // null: the GM decides
  },
  rollFirstAid(unitId, results) {
    const spec = this.firstAidSpec(unitId);
    if (!spec) return false;
    const unit = this.unit(unitId);
    const run = replay(unit.character, "INT", spec.sides, results);
    if (!run) return { ok: false, error: "Those dice don't match the roll." };
    const target = this.unit(spec.targetId);
    const { total } = tellLuck(this, unit, withLuck(this, unit, checkTotal({ results: run.values, skill: spec.medical, modifier: spec.modifier + checkBonus(unit.character, run.values, { inFight: true, sevens: run.sevens }), corePenalty: spec.corePenalty }), "aid"));
    if (spec.difficulty == null) {
      unit.firstAid = null;
      (this.state.aidChoices ||= []).push({ unitId, targetId: target.id, total });
      this.log(`${unit.character.name}'s First Aid on ${target.character.name}: INT + Medical ${total}. The GM decides what it does.`, { kind: "action", unitId });
      this.emit({ type: "first-aid", unitId, targetId: target.id, total, open: true, change: 0 });
      return { ok: true, total, open: true };
    }
    const v = checkVerdict(total, spec.difficulty, fameOn(unit.character));
    this.snowball(unit, v.critical === "success");
    const change = v.critical === "success" ? FIRST_AID.critical : v.critical === "fail" ? FIRST_AID.criticalFail : v.success ? FIRST_AID.success : 0;
    target.deathSave.aid = (target.deathSave.aid || 0) + change;
    unit.firstAid = null;
    const now = this.deathDifficulty(target);
    const word = v.critical === "success" ? "critical success" : v.critical === "fail" ? "critical failure" : v.success ? "success" : "failed";
    this.log(`${unit.character.name}'s First Aid on ${target.character.name}: INT + Medical ${total} vs ${spec.difficulty}, ${word}. ${change ? `The death save is now ${now}.` : `The death save stays ${now}.`}`, { kind: change > 0 ? "warn" : "action", unitId });
    this.emit({ type: "first-aid", unitId, targetId: target.id, total, change, difficulty: now, success: v.success, critical: v.critical || null });
    return { ok: true, total, change, difficulty: now, success: v.success, critical: v.critical || null };
  },
  // The GM's answer to a First Aid roll on someone with no death save: "up" (back up with 1 Core*, like a Defibrillator) or "stay".
  aidChoice(targetId, choice) {
    const pick = this.state.aidChoices?.find((x) => x.targetId === targetId);
    if (!pick || !["up", "stay"].includes(choice)) return false;
    this.state.aidChoices = this.state.aidChoices.filter((x) => x !== pick);
    const target = this.unit(targetId), c = target?.character;
    if (!target?.defeated || c.deceased || c.hp.core > 0) return true; // healed while the GM decided
    if (choice === "stay") { this.log(`${c.name} stays down.`, { kind: "system", unitId: targetId }); return true; }
    c.hp = { ...c.hp, stability: Math.max(0, c.hp.stability), core: 1 };
    this.revive(target);
    return true;
  },
  deathSaveSpec(unitId) {
    const unit = this.unit(unitId);
    if (!unit?.deathSave?.due) return null;
    if (this.state.units.some((u) => u.firstAid?.targetId === unitId && this.firstAidSpec(u.id))) return null; // the medic rolls first
    const c = unit.character;
    return { roller: unit.id, sides: deathSaveDice(c), resistDeath: skillLevel(c, "Resist Death"), modifier: this.stimRollMod(unit), difficulty: this.deathDifficulty(unit) };
  },
  rollDeathSave(unitId, results) {
    const spec = this.deathSaveSpec(unitId);
    if (!spec) return false;
    const unit = this.unit(unitId);
    const run = replay(unit.character, "WIL", spec.sides, results);
    if (!run) return { ok: false, error: "Those dice don't match the roll." };
    const c = unit.character;
    const total = deathSaveTotal(c, run.values, run.sevens, spec.modifier);
    c.deathSaves = rolled(c) + 1;
    unit.deathSave = null;
    const ok = total >= spec.difficulty;
    this.snowball(unit, checkVerdict(total, spec.difficulty, fameOn(c)).critical === "success"); // Luck Snowball counts it (Jason, 2026-12-23)
    this.log(`${c.name}'s death save: WIL ${run.values.join("+")}${run.values.length >= 3 ? " (best two)" : ""}${run.fused.length ? ", Die Fusion" : ""}${run.throws.length > 1 ? ", Dice Explosion" : ""} + Resist Death ${spec.resistDeath} × 2${spec.modifier ? ` ${spec.modifier > 0 ? "+" : "−"} Stims ${Math.abs(spec.modifier)}` : ""} = ${total} vs ${spec.difficulty}: ${ok ? "they hang on. Still down, but alive." : "it fails."}`, { kind: ok ? "action" : "defeat", unitId });
    this.emit({ type: "death-save", unitId, total, difficulty: spec.difficulty, ok, throws: run.throws.map((t) => ({ sides: [...t.sides], values: [...t.results] })) }); // the dice: the stream overlay throws them again
    if (!ok) this.die(unit, "save");
    return { ok: true, total, difficulty: spec.difficulty, success: ok };
  },
  die(unit, how) {
    const c = unit.character;
    unit.deathSave = null;
    c.deceased = true;
    if (how !== "save") c.diedHow = how; // (no failed death save to take off "Deaths cheated")
    this.log(`${c.name} is dead.`, { kind: "defeat", unitId: unit.id });
    this.emit({ type: "death", unitId: unit.id, how });
  },
  // Healed (revive): no death save.
  clearDeathSave(unit) {
    unit.deathSave = null;
    delete unit.aidTried;
    if (this.state.aidChoices) this.state.aidChoices = this.state.aidChoices.filter((x) => x.targetId !== unit.id);
    for (const u of this.state.units) if (u.firstAid?.targetId === unit.id) delete u.firstAid; // (it would wait for the next time they go down)
    if (this.state.deathChoices) this.state.deathChoices = this.state.deathChoices.filter((id) => id !== unit.id);
  },
};
