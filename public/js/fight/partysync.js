// The party roster during a fight (GM side, encounters; 2026-12-23). The roster on this computer is the record of every
// character, and the GM Menu over the fight reads and saves it too, so what a fight changes goes into it at once:
// HP, Exertion and Reverence, grenades thrown, weapons looted, disarmed or grabbed. Reset Combat puts it all back.
import { CONFIG } from "../engine/config.js";
import { applyGear, undoGear } from "../engine/fightgear.js";
import { mergeTricks } from "../engine/dicetricks.js";
import { mergeAuto } from "../engine/revglitch.js";
import { recordFight, tallyKey } from "../engine/record.js";
import { mergeMassUses } from "../engine/chaostricks.js";
import { markDeath } from "../engine/graves.js";
import { spendSeven } from "../engine/poolfight.js";
import { ENCOUNTER, combat, guest, host, playClock, playerViewOf, readRoster, writeRoster } from "../main.js";

// Is the roster's character still the one who was seated? (A player whose character died can make a new one mid-fight:
// it must never get the dead one's results.)
export const sameCharacter = (a, b) => Boolean(a && b) && (a.created && b.created ? a.created === b.created : a.name === b.name);
export function rosterFor(roster, unitId) {
  const rc = roster?.[ENCOUNTER?.seats?.[unitId]];
  return rc && sameCharacter(rc, combat.unit(unitId)?.character) ? rc : null;
}
export const seatOfPlayer = (playerId) => Object.keys(ENCOUNTER?.seats || {}).find((u) => ENCOUNTER.seats[u] === playerId) || null;

// What a check, a hit or a reroll changes on a character.
export function copyVitals(rc, c) {
  if (c.reverenceUnlocked) { rc.reverence = c.reverence || 0; rc.reverenceUnlocked = true; }
  if (c.practiceRollSpent) rc.practiceRollSpent = true; // Practice Roll used this session
  if (c.diceTricks) rc.diceTricks = mergeTricks(rc.diceTricks, c.diceTricks); // Dice tricks used this session
  if (c.revAuto) rc.revAuto = mergeAuto(rc.revAuto, c.revAuto); // automatic Reverence this session
  if (c.criticalMassUses) rc.criticalMassUses = mergeMassUses(rc.criticalMassUses, c.criticalMassUses); // Critical Mass: uses this session
  if (c.hp) rc.hp = { ...c.hp }; // HP and Exertion carry over to the next fight
  if (rc.exertion && c.exertion) rc.exertion.current = c.exertion.current;
  // Dead at once, so "Make a new character" works while the fight goes on (Reset Combat undoes it, below).
  if (c.deceased) { rc.deceased = true; if (c.diedHow) rc.diedHow = c.diedHow; markDeath(rc, playClock); }
}
// Takedowns, hits and criticals of this fight (safe to call again and again).
export const syncRecord = (rc, c) => recordFight(rc, combat.state.tally?.[tallyKey(c)], ENCOUNTER.fight || 0);
let timer = null;
export function syncVitals({ reset = false } = {}) {
  clearTimeout(timer);
  timer = null;
  if (!ENCOUNTER || guest || (combat.state.status === "setup" && !reset)) return;
  const roster = readRoster(), before = JSON.stringify(roster);
  for (const unitId of Object.keys(ENCOUNTER.seats || {})) {
    const rc = rosterFor(roster, unitId);
    if (!rc) continue;
    const c = combat.unit(unitId).character;
    copyVitals(rc, c);
    syncRecord(rc, c);
    // Reset Combat: Reverence and once-a-session uses as they were, not added together (Jason, 2026-12-23).
    if (reset) {
      rc.reverence = c.reverence || 0;
      if (!c.reverenceUnlocked) delete rc.reverenceUnlocked;
      for (const k of ["practiceRollSpent", "diceTricks", "criticalMassUses", "revAuto"]) if (c[k]) rc[k] = JSON.parse(JSON.stringify(c[k])); else delete rc[k];
    }
    if (reset) { if (c.deceased) rc.deceased = true; else { delete rc.deceased; delete rc.diedHow; delete rc.diedOn; } } // Reset Combat undoes a death, the GM's too
  }
  if (JSON.stringify(roster) !== before) writeRoster(roster);
}

const VITAL = new Set(["damage", "drone-damage", "fire", "revive", "lazarus", "healed", "item-used", "defeat", "log", "end", "reset", "left"]);
export function partyEvent(event) {
  if (!ENCOUNTER || guest || !host) return;
  if (event.type === "gear" || event.type === "gear-reset") {
    const roster = readRoster(), before = JSON.stringify(roster);
    const charOf = (id) => rosterFor(roster, id);
    if (event.type === "gear") applyGear(charOf, event.entry); else undoGear(charOf, event.log, { vitals: false });
    if (JSON.stringify(roster) === before) return;
    writeRoster(roster);
    const ids = event.type === "gear" ? [event.entry.unitId, event.entry.from, event.entry.to] : Object.keys(ENCOUNTER.seats || {});
    for (const id of new Set(ids)) { const rc = id && charOf(id); if (rc) host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, ENCOUNTER.seats[id]); }
    return;
  }
  // The 7 Ball broke: it leaves their sheet for good.
  if (event.type === "seven-ball") {
    const roster = readRoster(), rc = rosterFor(roster, event.unitId);
    if (rc) { spendSeven(rc); writeRoster(roster); host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, ENCOUNTER.seats[event.unitId]); }
    return;
  }
  // Spent Reverence is written at once (the GM Menu's next save would give it back); the rest a moment later.
  if (event.type === "reverence") { syncVitals(); return; }
  if (event.type === "reset") { syncVitals({ reset: true }); return; } // HP and Exertion are back to how the fight began
  if (VITAL.has(event.type) && !timer) timer = setTimeout(() => syncVitals(), 250);
}

// The GM Menu's Heal, Restore to 1 HP and Permanently Kill during a fight: the fighter on the map changes.
// Returns { amount, bars } (how much, and how full HP and Exertion were and are), or null when they aren't in the fight.
export function fightHp(playerId, op, amount) {
  const unitId = seatOfPlayer(playerId);
  const unit = unitId && combat.unit(unitId);
  if (!unit || unit.left || combat.state.status === "setup" || !rosterFor(readRoster(), unitId)) return null;
  const c = unit.character;
  const bars = () => {
    const max = CONFIG.coreMarks + CONFIG.stabilityMarks;
    return [Math.max(0, Math.min(max, Math.max(0, c.hp.core) + Math.max(0, c.hp.stability))) / max, c.exertion?.max ? Math.max(0, Math.min(1, c.exertion.current / c.exertion.max)) : 1];
  };
  const before = bars();
  const healed = combat.gmHp(unitId, op, amount);
  syncVitals();
  return { amount: healed, bars: [before, bars()] };
}
