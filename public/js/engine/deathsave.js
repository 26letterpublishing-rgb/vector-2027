// Death saves (Jason, 2026-12-11; DECISIONS.md "Death saves (Resist Death)"). Pure rules, no DOM.
//
// A PC who goes down (0 Core) in a fight: the GM picks Death save / Knocked out / Instant death, and the clock
// waits for that choice. Death save: after a wait (20 s, −1 s for every death save this character has ever rolled,
// never below 1 s; 30 s with Long Fade) they roll Willpower (keep the best two) + Resist Death × 2 against
// 10, 11, 13, 16, 20... (+1, +2, +3... for each death save ever rolled; Stubborn Pulse: −5). It never resets.
// Healed before the roll: back up, and no roll. A success: they stay down, alive, until healed. A failure (or
// Instant death): the character dies (DECEASED), and Game Over plays on that player's screen only.
// The clock keeps running after a side wins, so the party can still rush to heal them.
//
// On the character: c.deathSaves (how many death saves they've ever rolled).
// In a fight: combat.state.deathChoices (unit ids the GM still has to decide), unit.deathSave = { at, wait, due }.

import { rollingDice, skillLevel } from "./rules.js";
import { checkTotal } from "./dice.js";
import { ownsAbility } from "./abilities.js";

export const DEATH_SAVE = { difficulty: 10, waitSeconds: 20, longWaitSeconds: 30, minSeconds: 1, skillTimes: 2, pulse: 5 };
export const DEATH_CHOICES = ["save", "knockout", "kill"];

const rolled = (c) => Math.max(0, Math.floor(c?.deathSaves || 0));
// 10, 11, 13, 16, 20, 25...; Stubborn Pulse takes 5 off.
export function deathSaveDifficulty(c) {
  const n = rolled(c);
  return DEATH_SAVE.difficulty + (n * (n + 1)) / 2 - (ownsAbility(c, "stubborn-pulse") ? DEATH_SAVE.pulse : 0);
}
// 20 s (Long Fade: 30 s), −1 s per death save already rolled, never below 1 s.
export function deathSaveWait(c) {
  const base = ownsAbility(c, "long-fade") ? DEATH_SAVE.longWaitSeconds : DEATH_SAVE.waitSeconds;
  return Math.max(DEATH_SAVE.minSeconds, base - rolled(c));
}
export const deathSaveDice = (c) => rollingDice(c, "WIL");
export function deathSaveTotal(c, results) {
  return checkTotal({ results, skill: skillLevel(c, "Resist Death") * DEATH_SAVE.skillTimes }).total;
}

export const deathSaveMethods = {
  // defeat() calls this: a PC who goes down waits for the GM's choice.
  askDeathChoice(unit) {
    const c = unit.character;
    if (c.team !== "pc" || c.deceased || this.state.status !== "running") return;
    const list = (this.state.deathChoices ||= []);
    if (!list.includes(unit.id)) list.push(unit.id);
    this.emit({ type: "death-choice", unitId: unit.id });
  },
  deathWaiting() {
    return Boolean(this.state.deathChoices?.length) || this.state.units.some((u) => u.deathSave?.due);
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
  deathSaveSpec(unitId) {
    const unit = this.unit(unitId);
    if (!unit?.deathSave?.due) return null;
    const c = unit.character;
    return { roller: unit.id, sides: deathSaveDice(c), resistDeath: skillLevel(c, "Resist Death"), difficulty: deathSaveDifficulty(c) };
  },
  rollDeathSave(unitId, results) {
    const spec = this.deathSaveSpec(unitId);
    if (!spec) return false;
    const top = Math.max(...spec.sides);
    if (!Array.isArray(results) || results.length !== spec.sides.length || !results.every((v) => Number.isInteger(v) && v >= 1 && v <= top)) return { ok: false, error: "Those dice don't match the roll." };
    const unit = this.unit(unitId);
    const c = unit.character;
    const total = deathSaveTotal(c, results);
    c.deathSaves = rolled(c) + 1;
    unit.deathSave = null;
    const ok = total >= spec.difficulty;
    this.log(`${c.name}'s death save: WIL ${results.join("+")}${results.length >= 3 ? " (best two)" : ""} + Resist Death ${spec.resistDeath} × 2 = ${total} vs ${spec.difficulty}: ${ok ? "they hang on. Still down, but alive." : "it fails."}`, { kind: ok ? "action" : "defeat", unitId });
    this.emit({ type: "death-save", unitId, total, difficulty: spec.difficulty, ok });
    if (!ok) this.die(unit, "save");
    return { ok: true, total, difficulty: spec.difficulty, success: ok };
  },
  die(unit, how) {
    const c = unit.character;
    unit.deathSave = null;
    c.deceased = true;
    this.log(`${c.name} is dead.`, { kind: "defeat", unitId: unit.id });
    this.emit({ type: "death", unitId: unit.id, how });
  },
  // Healed (revive): no death save.
  clearDeathSave(unit) {
    unit.deathSave = null;
    if (this.state.deathChoices) this.state.deathChoices = this.state.deathChoices.filter((id) => id !== unit.id);
  },
};
