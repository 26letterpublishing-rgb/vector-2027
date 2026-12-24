// The INT 18 and INT 20 Insights in a fight's windows (Jason, 2026-12-24). Only for characters who have opened them: the GM's NPCs don't.
import { attackChances, landsIn, phaseWhen } from "../engine/forecast.js";
import { CHANCES_TIER, TIMING_TIER, insightTier } from "../engine/insight.js";
import { oddsHTML, timingHTML } from "../ui/forecast.js";
import { combat } from "../main.js";

const words = (profile) => (profile?.wrestle || profile?.kind === "tackle" ? { good: "Success", bad: "Fail" } : { good: "Hit", bad: "Miss" });

// While choosing a target. INT 20: what they'll be doing when it lands (nothing if they get a turn first). INT 18: the chances, for
// that moment, or for what they're doing now when the first isn't showing. shots: how many To-Hits the attack makes.
export function chooseForecast(attackerId, targetId, profile, timing, shots = 1) {
  const attacker = combat.unit(attackerId), target = combat.unit(targetId);
  const tier = insightTier(attacker?.character);
  if (!target || !profile || tier < CHANCES_TIER) return "";
  const when = tier >= TIMING_TIER ? phaseWhen(combat, target, landsIn(timing, shots) + combat.staggerLeft(attacker)) : null;
  const odds = attackChances(combat, { attackerId, targetId, profile, targetPhase: when?.phase || combat.effectivePhase(target), attack: {}, defense: {} }, { later: when });
  const each = shots > 1 ? ", each shot" : "";
  return `${when ? timingHTML(when) : ""}${oddsHTML(odds, { ...words(profile), foot: when ? `Rough chances when it lands${each}` : `Rough chances right now${each}` })}`;
}

// The To-Hit window, right before the dice. need: a fixed number instead of a Dodge.
export function rollForecast(p, exertion = 0, need = null) {
  if (insightTier(combat.unit(p.attackerId)?.character) < CHANCES_TIER) return "";
  const target = combat.unit(p.targetId);
  const rolled = need == null && !p.droneTarget && !target?.character.trainingDummy && !(target && combat.inMech(target)); // they roll, so they may spend Exertion
  return oddsHTML(attackChances(combat, p, { exertion, need }), { ...words(p.profile), foot: rolled ? "Rough, if they spend no Exertion" : "Rough chances" });
}
