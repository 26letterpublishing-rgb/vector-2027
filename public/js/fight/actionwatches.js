// Stopwatches on the Actions & Abilities tab for everything you can click on in a fight (Jason, 2026-12-22: "Every
// action that you can click on should have them ... after the appropriate Insight unlock"): each weapon and each
// Ability that takes time. The stopwatch from the start and the seconds at INT 3, like Punch and Move. The "Other
// actions" list (Prone, Hold, the Wrestle moves) has none ("you can omit the other actions section").
import { GRENADE_RULES, ACTIONS, CONFIG, GUARD_RULES } from "../engine/config.js";
import { SOCCER_BALL, soccerTiming } from "../engine/soccerball.js";
import { SPRINT } from "../engine/abilities.js";
import { actionTiming, attributeRating, gunTiming, moveSpeed, phaseSeconds, skillLevel } from "../engine/rules.js";
import { massUses, withMassPenalty } from "../engine/chaostricks.js";
import { DRONE_RULES } from "../engine/drones.js";
import { fmt } from "../engine/combat.js";
import { escapeHtml } from "../ui/history.js";
import { stopwatchSVG } from "../ui/stopwatch.js";

const plain = (t) => ({ preparation: t.preparation?.seconds || 0, execution: t.execution?.seconds || 0, recovery: t.recovery?.seconds || 0 });
const setting = () => ({ preparation: DRONE_RULES.settingSeconds, execution: DRONE_RULES.settingSeconds, recovery: DRONE_RULES.settingSeconds });
const drone = (id) => (c) => plain(gunTiming(c, { phases: DRONE_RULES.phases[id] }));
const hexSeconds = (c) => CONFIG.secondsPerMoveSpeed / Math.max(0.1, moveSpeed(c));

// Ability id: { label, time(character, session), note }. Abilities that take no time aren't here.
const TIMED = {
  "guard-up": { label: "GUARD", time: () => ({ preparation: GUARD_RULES.prepSeconds, execution: GUARD_RULES.execSeconds, recovery: GUARD_RULES.recoverySeconds }) },
  sprint: { label: "SPRINT", note: "one hex", time: (c) => ({ preparation: SPRINT.prepSeconds, execution: hexSeconds(c) / SPRINT.speed, recovery: 0 }) },
  "ce:double-or-nothing": { label: "DOUBLE", time: (c) => plain(actionTiming(c, "double-or-nothing")) },
  "ce:critical-mass": { label: "MASS", time: (c, session) => plain(withMassPenalty(actionTiming(c, "critical-mass"), massUses(c, session))) },
  "ds:tiny-guns": { label: "OFFENSE", note: "changing the setting", time: setting },
  "ds:distractions": { label: "DEFENSE", note: "changing the setting", time: setting },
  "ds:kamikaze-drone": { label: "KAMIKAZE", time: drone("ds-kamikaze") },
  "ds:emp-burst": { label: "EMP", time: drone("ds-emp") },
  "ds:smoke-drop": { label: "SMOKE", time: drone("ds-smoke") },
  "ds:swarm-strike": { label: "SWARM", time: drone("ds-swarm") },
  "ds:sky-lift": { label: "LIFT", note: "one hex", time: (c) => { const P = DRONE_RULES.liftPrep; return { preparation: phaseSeconds(P.base, attributeRating(c, P.attribute), skillLevel(c, P.skill)), execution: hexSeconds(c), recovery: 0 }; } },
};
TIMED[SOCCER_BALL] = { label: "THROW", note: "throwing a grenade back", time: (c) => plain(soccerTiming(c, gunTiming(c, { phases: { ...GRENADE_RULES.phases, preparation: { ...GRENADE_RULES.phases.preparation, base: GRENADE_RULES.throwBackPrep } } }))) };
export const TIMED_ABILITIES = Object.keys(TIMED);
export const abilityWatch = (c, id, session = null) => (TIMED[id] ? { label: TIMED[id].label, note: TIMED[id].note || "", timing: TIMED[id].time(c, session) } : null);
export const weaponWatch = (c, w) => ({ label: w.kind === "melee" ? "SLASH" : "FIRE", note: "", timing: plain(gunTiming(c, w)) });

// times: the seconds beside it too (INT 3).
export function watchHTML(watch, times) {
  if (!watch) return "";
  const { preparation: p, execution: e, recovery: r } = watch.timing;
  return `<span class="act-watch"><svg viewBox="0 -22 100 122" aria-hidden="true" data-watch="${escapeHtml(watch.label)}" data-t="${p},${e},${r}"></svg>${times ? `<small>${watch.note ? `${escapeHtml(watch.note)}<br>` : ""}Prep ${fmt(p, 2)}s<br>Exec ${fmt(e, 2)}s<br>Rec ${fmt(r, 2)}s</small>` : ""}</span>`;
}

// Every frame while the tab is open: only the ones on screen are drawn. The hand sweeps once, pauses, repeats.
export function updateWatches(root, t, stretch = null) {
  for (const svg of root.querySelectorAll("[data-watch]")) {
    const box = svg.getBoundingClientRect();
    if (!box.height || box.bottom < 0 || box.top > innerHeight) continue;
    const [preparation, execution, recovery] = svg.dataset.t.split(",").map(Number);
    const real = { preparation, execution, recovery };
    const timing = stretch ? stretch(real) : real;
    const total = timing.preparation + timing.execution + timing.recovery;
    svg.innerHTML = stopwatchSVG({ timing, elapsed: Math.min(total, t % (total + 0.7)), label: svg.dataset.watch, wipe: false });
  }
}
