// Once-per-fight Class Abilities you set off yourself (Jason, 2026-12-05/06). None of them costs a turn.
//   Wildcard (Chaos Engineer): the Decision meter jumps to 90% at once (while it's filling).
//   Change of Plans (Chaos Engineer): during Preparation, drop the action and choose another; the new one has no Preparation (2026-12-13).
//   Mandela Teleport (Ghost Eyes): swap places with any character in the fight, any distance.
//   Bulk Order (Black Courier): every ally's guns are fully reloaded (a drone drop of ammo; no ammo is used)*.
//   Nullification (Ghost Eyes): armed ahead of time*; the next attack that would damage them does no damage (every
//     hit of it). Set off in engine/combat.js dealDamage.
//   Special Delivery (Black Courier): a drone drops a booby-trapped package on a hex up to 10 away, 5 s later (strikes.js): 8d10 × INT to
//     everyone on it, half to everyone 1 hex away; it can't be Dodged. The hex is a chosen character's*.
//   Signal Hunter (engine/huntercombat.js): Mark and Call Out (a quick opposed roll on an enemy), The Opening (your
//     next hit is a critical), Predictive Model (name an enemy who hasn't attacked you: their first attack misses),
//     Talk Them Through (1 of your Poise to an ally, any number of times; or once per fight, 1 Reverence refills an
//     ally's Poise). Nerve Read rides on Call Out.
// Each is used once per fight (unit.used[id]) unless it's marked `repeat`; `owner` is the Ability it comes from
// when one Ability has two buttons. combat: an engine/combat.js Combat.
import { protectedFrom, struck } from "./planetfight.js"; // Venus
import { CONFIG } from "./config.js";
import { ownSprite, shapeshift, canShapeshiftTo } from "./creation.js";
import { hexDistance } from "./hexgrid.js";
import { ownsAbility } from "./abilities.js";
import { asSeen } from "./unseen.js";
import { withoutDormant } from "./fog.js";
import { flightFrom } from "./droneflight.js"; // walls stop drones
import { PING_ID, PING_SECONDS, sendPing } from "./ping.js"; // Signal Hunter: Ping
import { PACKAGE, STRIKE_SECONDS, sendStrike } from "./strikes.js";
import { SH_RULES, quickOpposed } from "./huntercombat.js";
import { spendReverence as spendRev } from "./revglitch.js"; // #68 the Reverence glitch
import { trickOptions, useTrick, TRICK_IDS, rollOverwrite } from "./fighttricks.js"; // Return to Sender, Unobserved, Static Touch, Signal Jam, Wireless Takeover
import { courierFightOptions, useCourierAbility, isCourierAbility } from "./couriertricks.js"; // Hot Delivery, Care Package
export const SPECIAL_DELIVERY = PACKAGE; // engine/strikes.js

export const FIGHT_ABILITIES = [
  { id: "ce:wildcard", label: "Wildcard", text: "Decision meter to 90%" },
  { id: "ce:change-of-plans", label: "Change of Plans", text: "pick a new action: it has no Preparation time" },
  { id: "ge:mandela-teleport", label: "Mandela Teleport", text: "swap places with anyone", target: true },
  { id: "ge:overwrite", label: "Overwrite", text: "1 Reverence: roll Null, your next hit gets Amp ×1 +0.1 per point", repeat: true },
  { id: "ge:nullification", label: "Nullification", text: "the next attack that would hurt you does nothing" },
  { id: "bc:bulk-order", label: "Bulk Order", text: "every ally's guns reloaded" },
  { id: "bc:special-delivery", label: "Special Delivery", text: "a package lands on their hex after 5 seconds: 8d10 × INT, half next to it", target: true },
  { id: "sh:mark", label: "Mark", text: "INT + Psychology vs CHA + Deceive: the party's next hit on them ×2", target: true },
  { id: "sh:call-out", label: "Call Out", text: "CHA + Psychology vs WIL + Composure: Stagger them", target: true },
  { id: "sh:the-opening", label: "The Opening", text: "your next hit is a critical" },
  { id: "sh:ping", label: "Ping", text: "the party sees every enemy, and through smoke, for 30 s" },
  { id: "sh:predictive-model", label: "Predictive Model", text: "their first attack on you misses", target: true },
  { id: "sh:talk-them-through", label: "Talk Them Through", text: "give an ally 1 of your Poise", target: true, repeat: true },
  { id: "sh:talk-them-through:refill", owner: "sh:talk-them-through", label: "Talk Them Through: Refill", text: "1 Reverence: refill an ally's Poise", target: true },
  // Draco Prime's Race starting Ability (Jason, 2026-12-07): "change their character icons at any time". In a fight:
  // take the look of anyone in it, or your own back*. Any number of times, no time used.
  { id: "race:shapeshift", race: "Draco Prime", label: "Shapeshift", text: "look like someone in the fight", target: true, repeat: true },
];

// Where everyone else sees them: a hidden character (Unseen Movement) is on their old spot.
const seenHex = (combat, viewer, u) => asSeen(combat, viewer.id, () => combat.hexOf(u));
const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);

// What this fighter can set off now: [{ id, label, text, enabled, note?, targets? }].
export function fightAbilityOptions(combat, unitId) { return withoutDormant(combat, combat.unit(unitId), () => fightAbilityOptionsSeen(combat, unitId)); }
function fightAbilityOptionsSeen(combat, unitId) {
  const unit = combat.unit(unitId);
  if (!unit || unit.defeated || combat.state.status !== "running") return [];
  const out = [];
  for (const a of FIGHT_ABILITIES) {
    if (a.race ? unit.character.race !== a.race : !owns(unit.character, a.owner || a.id)) continue;
    const used = !a.repeat && Boolean(unit.used?.[a.id]);
    let note = used ? "used this fight" : null;
    let targets;
    if (!used && a.id === "ce:wildcard" && !(unit.phase === "decision" && !unit.ready && !unit.hold && (unit.atb || 0) < CONFIG.atbThreshold * 0.9)) note = "while your Decision meter fills";
    if (!used && a.id === "ce:change-of-plans" && unit.phase !== "preparation") note = "during Preparation";
    if (!used && a.id === "ge:mandela-teleport") {
      targets = combat.state.units.filter((u) => u.id !== unit.id && u.pos && !u.carriedBy).map((u) => ({ id: u.id, name: u.character.name }));
      if (combat.inMech?.(unit) || unit.detainedBy || unit.carriedBy) note = "not while held or in a Mech";
      else if (!targets.length) note = "no one to swap with";
    }
    if (unit.nullArmed && a.id === "ge:nullification") note = "armed";
    if (a.id === "ge:overwrite") {
      const c = unit.character;
      if (unit.overwriteAmp > 1) note = `ready: Amp ×${unit.overwriteAmp} on your next hit`;
      else if (c.team !== "pc" || !c.reverenceUnlocked || (c.reverence || 0) < 1) note = "1 Reverence needed";
    }
    if (!used && a.id === "bc:special-delivery") {
      const here = combat.hexOf(unit);
      const near = combat.state.units.filter((u) => u.id !== unit.id && u.pos && !u.defeated && !protectedFrom(combat, unit, u) && hexDistance(here, seenHex(combat, unit, u)) <= SPECIAL_DELIVERY.range);
      const canFly = flightFrom(combat, here, SPECIAL_DELIVERY.range);
      targets = near.filter((u) => canFly(seenHex(combat, unit, u))).map((u) => ({ id: u.id, name: u.character.name }));
      if (!targets.length) note = near.length ? "walls block the way" : "no one within 10 hexes";
    }
    // Signal Hunter
    const enemies = () => combat.state.units.filter((u) => u.pos && !u.defeated && combat.isEnemy(unit, u)).map((u) => ({ id: u.id, name: u.character.name }));
    const allies = () => combat.state.units.filter((u) => u.id !== unit.id && u.pos && !u.defeated && !combat.isEnemy(unit, u)).map((u) => ({ id: u.id, name: u.character.name }));
    if (!used && (a.id === "sh:mark" || a.id === "sh:call-out")) { targets = enemies(); if (!targets.length) note = "no enemy in the fight"; }
    if (!used && a.id === "sh:predictive-model") {
      targets = enemies().filter((t) => !(unit.attackedBy?.[t.id] > 0));
      if (unit.predicted) note = `set on ${combat.unit(unit.predicted)?.character.name || "an enemy"}`;
      else if (!targets.length) note = "every enemy has attacked you already";
    }
    if (!used && a.id === "sh:the-opening" && unit.openingArmed) note = "ready: your next hit";
    if (a.id === "race:shapeshift") {
      const c = unit.character;
      const looks = combat.state.units.filter((u) => u.id !== unit.id && u.character.sprite && u.character.sprite !== c.sprite);
      targets = [...(c.trueSprite ? [{ id: unit.id, name: "Yourself" }] : []), ...looks.map((u) => ({ id: u.id, name: u.character.name }))];
      if (!targets.length) note = "no one here looks different";
    }
    if (a.id === "sh:talk-them-through") { targets = allies(); if (combat.poiseLeft(unit) < 1) note = "no Poise left"; else if (!targets.length) note = "no ally in the fight"; }
    if (!used && a.id === "sh:talk-them-through:refill") {
      targets = allies();
      const c = unit.character;
      if (c.team !== "pc" || !c.reverenceUnlocked || (c.reverence || 0) < 1) note = "1 Reverence needed";
      else if (!targets.length) note = "no ally in the fight";
    }
    out.push({ ...a, enabled: !note, ...(note ? { note } : {}), ...(targets ? { targets } : {}) });
  }
  out.push(...trickOptions(combat, unit)); // engine/fighttricks.js
  out.push(...courierFightOptions(combat, unit)); // Black Courier (engine/couriertricks.js): Hot Delivery, Care Package
  return out;
}

export function useFightAbility(combat, unitId, id, { targetId = null, sprite = null } = {}) {
  const option = fightAbilityOptions(combat, unitId).find((a) => a.id === id);
  if (!option) return { ok: false, error: "You don't have that Ability." };
  if (!option.enabled && !(id === "race:shapeshift" && sprite)) return { ok: false, error: `${option.label}: ${option.note}.` };
  const unit = combat.unit(unitId);
  const name = unit.character.name;
  if (TRICK_IDS.includes(id)) return useTrick(combat, unit, option, targetId); // engine/fighttricks.js
  if (isCourierAbility(id)) return useCourierAbility(combat, unit, id, targetId); // Black Courier (engine/couriertricks.js)
  if (id === "race:shapeshift") {
    // A fighter in the fight (the button), or any icon (the sheet's picker).
    const other = option.targets.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (!other && !(sprite && canShapeshiftTo(sprite))) return { ok: false, error: "Pick who to look like." };
    const look = other ? (other.id === unit.id ? ownSprite(unit.character) : other.character.sprite) : sprite;
    shapeshift(unit.character, look);
    // *The log (which phones see too) doesn't say whose look; the fighter's name doesn't change.
    combat.log(`${name} shapeshifts.`, { kind: "action", unitId });
    combat.emit({ type: "shapeshift", unitId, sprite: look });
    return { ok: true };
  }
  if (id === "ce:wildcard") {
    unit.atb = CONFIG.atbThreshold * 0.9;
    combat.log(`${name}: Wildcard! The Decision meter jumps to 90%.`, { kind: "action", unitId });
  } else if (id === "ce:change-of-plans") {
    combat.dropGrenade(unit); // a live grenade in hand lands at their feet, as when they're interrupted*
    const cut = unit.action;
    combat.toDecision(unit, CONFIG.atbThreshold);
    combat.settleAfter(unit, cut);
    unit.planSwitch = true; // the next action has no Preparation (combat.js choose)
    combat.log(`${name}: Change of Plans! The new action has no Preparation time.`, { kind: "action", unitId });
  } else if (id === "ge:overwrite") {
    const spent = spendRev(unit.character, 1, combat.session ?? null);
    combat.emit({ type: "reverence", unitId, left: unit.character.reverence, ...(spent.glitch ? { glitch: true, before: spent.before } : {}) });
    const r = rollOverwrite(combat, unit);
    combat.log(`${name}: Overwrite. 1 Reverence, Null rolled ${r.total}: the next hit gets Amp ×${r.amp}.`, { kind: "action", unitId, detail: [r.results.join(" + ")] });
  } else if (id === "ge:mandela-teleport") {
    const other = option.targets.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (!other) return { ok: false, error: "Pick who to swap with." };
    const mine = unit.pos, theirs = other.pos;
    if (unit.action?.id === "move") combat.stopMove(unit.id);
    if (other.action?.id === "move") combat.stopMove(other.id);
    for (const u of combat.state.units) if (u.action?.id === "ds-lift" && [unit.id, other.id].includes(u.action.liftId)) u.action.liftId = null; // the Drone lifts nobody
    for (const u of [unit, other]) if (u.detaining || u.detainedBy) combat.endDetain(u, `${u.character.name} was never there`);
    unit.pos = { ...theirs };
    other.pos = { ...mine };
    if (other.action?.dash) Object.assign(other.action.dash, { from: { ...other.pos }, to: { ...other.pos }, landed: true });
    combat.layoutHex(combat.hexOf(unit));
    combat.layoutHex(combat.hexOf(other));
    combat.stepOff(unit);
    combat.stepOff(other); // a Mech that landed on someone else
    combat.log(`${name}: Mandela Teleport! ${name} and ${other.character.name} have always been standing where the other was.`, { kind: "action", unitId });
  } else if (id === "bc:bulk-order") {
    let n = 0;
    for (const u of combat.state.units) {
      if (u.defeated || combat.isEnemy(unit, u)) continue;
      for (const g of combat.guns(u)) {
        if (g.weapon.magazine && g.item.mag !== g.weapon.magazine) { g.item.mag = g.weapon.magazine; n += 1; }
        else if (!g.item.jammed) continue;
        // Like any reload: no jam, the Last Word counts from here, the LeMat's grapeshot is back.
        delete g.item.jammed; g.item.fired = 0; if (g.weapon.grape) delete g.item.grape;
      }
    }
    combat.log(`${name}: Bulk Order! A Cart Mart drone drops ammo: ${n} gun${n === 1 ? "" : "s"} reloaded.`, { kind: "action", unitId });
  }
  else if (id === "ge:nullification") {
    unit.nullArmed = true;
    combat.log(`${name}: Nullification is ready. The next attack that would hurt ${name} won't.`, { kind: "action", unitId });
  } else if (id === "bc:special-delivery") {
    const target = option.targets.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (!target) return { ok: false, error: "Pick where the package lands." };
    struck(combat, unit); // Venus
    (unit.used ||= {})[id] = true;
    const hex = seenHex(combat, unit, target);
    const strike = sendStrike(combat, unit, "package", hex); // engine/strikes.js: it lands there after 5 s
    combat.log(`${name}: Special Delivery! A drone is bringing a package to hex ${hex.col + 1},${hex.row + 1}. It lands in ${STRIKE_SECONDS} s.`, { kind: "action", unitId });
    combat.emit({ type: "strike-sent", unitId, id: strike.id, hex, what: "package" });
  }
  else if (id.startsWith("sh:")) {
    const picked = option.targets?.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (option.target && !picked) return { ok: false, error: "Pick who." };
    const them = picked?.character;
    if (id === "sh:mark") {
      const r = quickOpposed(combat.rng, unit.character, ["INT", "Psychology"], them, ["CHA", "Deceive"], combat);
      combat.snowball(unit, r.critical); combat.snowball(picked, r.criticalDefense);
      if (r.success) picked.mark = { by: unit.id, mult: r.critical ? SH_RULES.markCritical : SH_RULES.mark };
      combat.log(`${name}: Mark on ${them.name}! INT + Psychology ${r.mine} vs CHA + Deceive ${r.theirs}: ${r.success ? `the party's next hit on them deals ×${picked.mark.mult}${r.critical ? " (critical)" : ""}` : "nothing"}.`, { kind: "action", unitId });
    } else if (id === "sh:call-out") {
      const r = quickOpposed(combat.rng, unit.character, ["CHA", "Psychology"], them, ["WIL", "Composure"], combat);
      combat.snowball(unit, r.critical); combat.snowball(picked, r.criticalDefense);
      let text = r.success ? "" : "they keep their nerve";
      if (r.success) {
        // Nerve Read: 1 Poise first (a critical: all of it).
        if (ownsAbility(unit.character, "sh:nerve-read") && combat.poiseLeft(picked) > 0) {
          const take = r.critical ? combat.poiseLeft(picked) : 1;
          picked.poiseUsed = (picked.poiseUsed || 0) + take;
          text += `Nerve Read takes ${take} Poise. `;
          combat.emit({ type: "poise", unitId: picked.id, left: combat.poiseLeft(picked), what: "nerve-read" });
        }
        if (combat.poiseLeft(picked) > 0 && !them.poiseManual) { // ("Turn off Poise": nothing is spent by itself)
          picked.poiseUsed = (picked.poiseUsed || 0) + 1;
          text += `${them.name} spends 1 Poise and shrugs it off`;
          combat.emit({ type: "poise", unitId: picked.id, left: combat.poiseLeft(picked), what: "stagger" });
        } else text += "Staggered";
      }
      combat.log(`${name}: Call Out on ${them.name}! CHA + Psychology ${r.mine} vs WIL + Composure ${r.theirs}${r.critical ? " (critical)" : ""}: ${text}.`, { kind: "action", unitId });
      if (r.success && text.endsWith("Staggered")) combat.stagger(picked, unit, r.critical ? SH_RULES.callOutCritical : SH_RULES.callOut);
    } else if (id === "sh:the-opening") {
      unit.openingArmed = true;
      combat.log(`${name}: The Opening. Their next hit is a critical.`, { kind: "action", unitId });
    } else if (id === PING_ID) {
      sendPing(combat, unit);
      combat.log(`${name}: Ping! For ${PING_SECONDS} s, every enemy's phone gives them away, and smoke doesn't block the party's sight.`, { kind: "action", unitId });
    } else if (id === "sh:predictive-model") {
      unit.predicted = picked.id;
      combat.log(`${name}: Predictive Model on ${them.name}. Their first attack on ${name} will miss.`, { kind: "action", unitId });
    } else if (id === "sh:talk-them-through") {
      unit.poiseUsed = (unit.poiseUsed || 0) + 1;
      picked.poiseUsed = (picked.poiseUsed || 0) - 1;
      combat.log(`${name}: Talk Them Through. 1 Poise to ${them.name}.`, { kind: "action", unitId });
      combat.emit({ type: "poise", unitId: picked.id, left: combat.poiseLeft(picked), what: "gift" });
      combat.emit({ type: "fight-ability", unitId, id });
      return { ok: true };
    } else if (id === "sh:talk-them-through:refill") {
      const spent = spendRev(unit.character, 1, combat.session ?? null);
      combat.emit({ type: "reverence", unitId, left: unit.character.reverence, ...(spent.glitch ? { glitch: true, before: spent.before } : {}) });
      picked.poiseUsed = Math.min(picked.poiseUsed || 0, 0);
      combat.log(`${name}: Talk Them Through. 1 Reverence: ${them.name}'s Poise is full (${combat.poiseLeft(picked)}).`, { kind: "action", unitId });
      combat.emit({ type: "poise", unitId: picked.id, left: combat.poiseLeft(picked), what: "refill" });
    }
  }
  (unit.used ||= {})[id] = true;
  combat.emit({ type: "fight-ability", unitId, id });
  return { ok: true };
}
