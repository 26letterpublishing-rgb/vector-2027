// The Drone Shepherd's Drones (Jason, 2026-12-06; DECISIONS.md "Drone Shepherd Drones").
// Pure rules, no DOM; randomness only through the Combat's rng.
//
// On the character (saved with it, see charfile.js): c.drones = { have, broken }.
//   have:   Drones owned (the Class gives 1; +1 every Milestone while under the limit;
//           a Kamikaze Drone is gone for good).
//   broken: destroyed in fights; a rest repairs them all.
//   Most at once = INT Rating (Flock+: INT × 1.25 rounded down, at least +1).
// In a fight (combat.state.drones, synced to phones with the rest of the state):
//   drones[shepherdUnitId] = { setting, wave, nextWaveAt, flock: [{ n, status, shield, nextShot }], used, hunter }
//   status: "waiting" (not flown in yet) | "air" | "down" (destroyed) | "gone" (Kamikaze); "diving": a Kamikaze on its way (engine/strikes.js).
//
// Combat.prototype gets `droneMethods` (combat.js, at the bottom); combat.js calls them from
// small hooks marked "Drone Shepherd (engine/drones.js)".
import { fameOn } from "./poolballs.js";
import { autoLuck } from "./poolfight.js";
import { withEightAmp } from "./magic8.js"; // the Magic 8 Ball's ×2 Amp
import { attributeRating, skillLevel, corePenalty, rollingDice, resolveOpposed, computeDamage, phaseSeconds, travelSeconds, gunTiming } from "./rules.js";
import { checkTotal, damageSum } from "./dice.js";
import { ownsAbility } from "./abilities.js";
import { sendStrike, STRIKE_SECONDS } from "./strikes.js";
import * as CT from "./chaostricks.js"; // Chaos Engineer: Double or Nothing, Critical Mass
import { hexAt, hexCenter, hexDistance, inBoard, sameHex, headingDegrees } from "./hexgrid.js";
import { CONFIG } from "./config.js";
import { autoCheck } from "./autocheck.js";
import * as BM from "./bmweapons.js"; // Black Market weapons
import * as AF from "./aftermarket.js"; // Black Courier: Aftermarket
import { realPos, isUnseen } from "./unseen.js";
import { dormant } from "./fog.js";
import { protectedFrom, tipOver } from "./planetfight.js"; // Venus, Uranus
import { pinged } from "./ping.js"; // Ping: smoke hides nobody
import { flightFrom, WALLED_OFF } from "./droneflight.js"; // walls stop Drones

const EPS = 1e-9;
const spec = (base, attribute, skill) => ({ base, attribute, skill });

export const DRONE_RULES = {
  className: "Drone Shepherd",
  awardEvery: 1,            // a +1 Drone card every Milestone (Jason, 2026-12-20: it was every 5th)
  shell: 15,                // 1 Shield, then a 15 Shell: a hit of 15+ destroys it
  checkDice: [8, 8, 8, 8],  // To-Hit and Defense: 4D8 (keep 2) + 4
  checkBonus: 4,
  damageDice: [8, 8],       // 2D8 (Gun Drone: × INT)
  shotSeconds: 20, minShotSeconds: 2, shotSkills: ["Mechanics", "Technology"], // −1 s per level of each
  offset: [1, 5],           // each extra Drone shoots 1-5 s after the one before it
  settingSeconds: 0.1,      // changing the setting: 0.1 / 0.1 / 0.1 s
  distractChance: 0.3,      // Distractions: −1 To-Hit per Drone, 30% each (Jason, 2026-12-23; was 50%)
  shieldChance: 0.1,        // Drone Shield: 10% per Drone, one at most
  overwatch: -2,            // Overwatch: enemies' Defense rolls
  hunterToHit: 6,           // Hunter-Killer: your shots at the marked enemy
  kamikaze: { range: 10, dice: [10, 10, 10, 10, 10, 10], nearShare: 0.5 },
  emp: { radius: 3, staggerSeconds: 3, jamSeconds: 6 },
  swarm: { hits: 10, die: 8 },
  smoke: { radius: 2, seconds: 10 },
  lift: { range: 10 },
  // Claude Code's calls (the 235-point rule, like the guns' phases): Attribute + Skill shorten them.
  phases: {
    "ds-kamikaze": { preparation: spec(1, "INT", "Technology"), execution: spec(1.5, "INT", "Mechanics"), recovery: spec(1, "REA", "Composure") },
    "ds-emp": { preparation: spec(1, "INT", "Technology"), execution: spec(1, "INT", "Technology"), recovery: spec(1, "REA", "Composure") },
    "ds-smoke": { preparation: spec(0.5, "INT", "Ordnance"), execution: spec(1, "INT", "Ordnance"), recovery: spec(0.5, "REA", "Composure") },
    "ds-swarm": { preparation: spec(1.5, "INT", "Technology"), execution: spec(2, "INT", "Mechanics"), recovery: spec(1, "REA", "Composure") },
  },
  liftPrep: spec(1, "REA", "Vehicles"),
};

export const DRONE_ACTION_IDS = ["ds-observe", "ds-offense", "ds-defense", "ds-kamikaze", "ds-emp", "ds-smoke", "ds-swarm", "ds-lift", "ds-hunter", "ds-shoot"];
export const isDroneAction = (id) => typeof id === "string" && DRONE_ACTION_IDS.includes(id);
// Actions aimed at a hex on the map (Swarm Strike and Hunter-Killer: the hex of the enemy).
export const DRONE_HEX_ACTIONS = ["ds-kamikaze", "ds-emp", "ds-smoke", "ds-swarm", "ds-hunter", "ds-lift"];
export const DRONE_ACTION_NAMES = { "ds-observe": "Observe", "ds-offense": "Offense", "ds-defense": "Defense", "ds-kamikaze": "Kamikaze Drone", "ds-emp": "EMP Burst", "ds-smoke": "Smoke Drop", "ds-swarm": "Swarm Strike", "ds-lift": "Sky Lift", "ds-hunter": "Hunter-Killer", "ds-shoot": "Shoot Drone" };
const SETTINGS = { "ds-observe": "observe", "ds-offense": "offense", "ds-defense": "defense" };

// ---------- on the character ----------
export const isShepherd = (c) => c?.className === DRONE_RULES.className;

export function maxDrones(c) {
  const int = Math.max(1, attributeRating(c, "INT"));
  return ownsAbility(c, "ds:flock-plus") ? Math.max(int + 1, Math.floor(int * 1.25)) : int;
}
// { have, broken } (a Shepherd who never had a record has the Class's 1 Drone).
export function droneRecord(c) {
  const d = c?.drones;
  if (!d && !isShepherd(c)) return { have: 0, broken: 0 };
  const have = Number.isInteger(d?.have) ? d.have : 1;
  return { have, broken: Math.min(have, Number.isInteger(d?.broken) ? d.broken : 0) };
}
function writeRecord(c, r) {
  const have = Math.max(0, r.have);
  c.drones = { have, broken: Math.max(0, Math.min(have, r.broken)) };
}
// The Drones that can fly in a fight.
export function workingDrones(c) {
  const r = droneRecord(c);
  return Math.max(0, Math.min(maxDrones(c), r.have - r.broken));
}
// Every Milestone: +1 Drone, free on top of the Milestone's choice, unless they have the most allowed.
// The phone shows a card for each number in c.droneAwards.
export function awardDrone(c, milestone) {
  if (!isShepherd(c) || !milestone || milestone % DRONE_RULES.awardEvery) return false;
  const r = droneRecord(c);
  if (r.have >= maxDrones(c)) return false;
  r.have += 1;
  writeRecord(c, r);
  (c.droneAwards ||= []).push(milestone);
  return true;
}
// A rest repairs every destroyed Drone. Returns how many.
export function repairDrones(c) {
  const r = droneRecord(c);
  if (!r.broken) return 0;
  const n = r.broken;
  writeRecord(c, { have: r.have, broken: 0 });
  return n;
}
// One Drone shot's timer: 20 s, −1 s per level of Mechanics and of Technology, 2 s at the least.
// The incoming-Drone timer (Jason, 2026-12-11: "INT + Initiative based and use its own timer, rather than occur
// when the pcs turn comes up"): the Decision meter's formula with INT in place of REA. Each time it fills, the next
// wave flies in (1, then 2 more, then 3 more...) until every Drone is up. Reflex Wiring doesn't speed it up.
export function droneWaveSeconds(c) {
  const { scale, offset, power, minimumSeconds = 0 } = CONFIG.decisionFill;
  const x = attributeRating(c, "INT") + skillLevel(c, "Initiative");
  return Math.max(minimumSeconds, scale * Math.pow(Math.max(0.01, x + offset), -power));
}
export function droneShotSeconds(c) {
  const off = DRONE_RULES.shotSkills.reduce((s, k) => s + skillLevel(c, k), 0);
  return Math.max(DRONE_RULES.minShotSeconds, DRONE_RULES.shotSeconds - off);
}
// Character files: rebuilt from untrusted data.
export function cleanDrones(raw) {
  if (!raw || typeof raw !== "object") return null;
  const n = (v, hi) => { const x = Math.floor(Number(v)); return Number.isFinite(x) ? Math.max(0, Math.min(hi, x)) : 0; };
  const have = n(raw.have, 64);
  return { have, broken: n(raw.broken, have) };
}
export function cleanDroneAwards(raw) {
  const list = (Array.isArray(raw) ? raw : []).map((v) => Math.floor(Number(v))).filter((v) => Number.isFinite(v) && v > 0 && v < 1e5).slice(0, 100);
  return list.length ? list : null;
}
// A phone's choice, cleaned before the GM's engine checks it (main.js handleIntent).
export function cleanDroneChoice(choice) {
  const clean = { id: choice.id };
  const hex = (h) => (h && Number.isInteger(h.col) && Number.isInteger(h.row) ? { col: h.col, row: h.row } : null);
  if (hex(choice.targetHex)) clean.targetHex = hex(choice.targetHex);
  if (typeof choice.targetId === "string") clean.targetId = choice.targetId.slice(0, 60);
  if (typeof choice.liftId === "string") clean.liftId = choice.liftId.slice(0, 60);
  if (typeof choice.ownerId === "string") clean.ownerId = choice.ownerId.slice(0, 60);
  if (Number.isInteger(choice.n)) clean.n = choice.n;
  return clean;
}

const fmt = (v, d = 1) => Number(v).toFixed(d);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fixedTiming = (seconds, cause) => {
  const part = { seconds, base: seconds, reduction: 0, causes: [cause] };
  return { preparation: { ...part }, execution: { ...part }, recovery: { ...part }, total: seconds * 3 };
};
const zeroTiming = () => {
  const z = { seconds: 0, base: 0, reduction: 0, causes: [] };
  return { preparation: { ...z }, execution: { ...z }, recovery: { ...z }, total: 0 };
};
const secondsOf = (t) => ({ preparation: t.preparation?.seconds ?? 0, execution: t.execution?.seconds ?? 0, recovery: t.recovery?.seconds ?? 0 });
const has = (unit, id) => ownsAbility(unit?.character, id);

// The damage rolls the Shepherd makes (no To-Hit, no Dodge).
const KAMIKAZE_PROFILE = { kind: "drone", drone: "kamikaze", name: "Kamikaze Drone", damageDice: DRONE_RULES.kamikaze.dice, damageAttr: "INT", toHitAttr: "INT", noPush: true, modifier: 0, mods: {}, extraDice: [] };
const SWARM_PROFILE = { kind: "drone", drone: "swarm", name: "Swarm Strike", damageDice: Array(DRONE_RULES.swarm.hits).fill(DRONE_RULES.swarm.die), damageAttr: "INT", toHitAttr: "INT", separateHits: true, modifier: 0, mods: {}, extraDice: [] };

// ---------- Combat methods ----------
export const droneMethods = {
  // This Shepherd's flock in this fight (made the first time it's needed while the fight runs).
  flockOf(unit) {
    const s = this.state;
    if (!unit) return null;
    s.drones ||= {};
    let f = s.drones[unit.id];
    if (!f && isShepherd(unit.character) && s.status === "running") {
      const n = workingDrones(unit.character);
      f = s.drones[unit.id] = { setting: "observe", wave: 0, nextWaveAt: s.time + droneWaveSeconds(unit.character), flock: Array.from({ length: n }, (_, i) => ({ n: i, status: "waiting", shield: true, nextShot: null })), used: {}, hunter: null };
    }
    return f || null;
  },
  // Drones that have flown in and aren't destroyed (none while the Shepherd is down or gone).
  airDrones(unitOrId) {
    const unit = typeof unitOrId === "string" ? this.unit(unitOrId) : unitOrId;
    if (!unit || unit.defeated || unit.left) return [];
    const f = this.state.drones?.[unit.id];
    return f ? f.flock.filter((d) => d.status === "air") : [];
  },
  activeFlocks() {
    return Object.entries(this.state.drones || {}).map(([id, f]) => ({ owner: this.unit(id), f })).filter(({ owner }) => owner && !owner.defeated && !owner.left);
  },

  // Begin Combat (hook): no Drones on the map yet; Observe; what each Shepherd starts with (for Reset Combat).
  dronesBegin() {
    const s = this.state;
    s.drones = {};
    s.dronesStart = {};
    for (const unit of s.units) {
      const c = unit.character;
      if (!isShepherd(c) && !c.drones) continue;
      s.dronesStart[unit.id] = droneRecord(c);
      if (!this.carryOver && c.drones?.broken) c.drones.broken = 0; // Explore Features: every fight starts fresh
      if (!unit.defeated) this.flockOf(unit);
    }
  },
  // Reset Combat (hook): the rematch starts with the Drones the fight began with.
  dronesReset() {
    const s = this.state;
    for (const [id, r] of Object.entries(s.dronesStart || {})) {
      const c = this.unit(id)?.character;
      if (c) writeRecord(c, r);
    }
    s.drones = {};
    s.dronesStart = {};
  },

  // Each time the incoming-Drone timer fills (tickDrones): the next wave flies in, 1, then 2 more, then 3 more…
  droneWave(unit) {
    const f = this.flockOf(unit);
    if (!f || unit.defeated) return;
    const waiting = f.flock.filter((d) => d.status === "waiting");
    if (!waiting.length) return;
    f.wave += 1;
    const wave = waiting.slice(0, f.wave);
    for (const d of wave) {
      d.status = "air";
      d.arrivedAt = this.state.time;
      d.nextShot = null;
      if (f.setting === "offense") d.nextShot = this.nextShotSlot(unit, f);
    }
    const up = f.flock.filter((d) => d.status === "air").length;
    this.log(`${unit.character.name}: ${plural(wave.length, "Drone")} fl${wave.length === 1 ? "ies" : "y"} in (${up} of ${f.flock.length} in the air).`, { kind: "action", unitId: unit.id });
    this.emit({ type: "drones-in", unitId: unit.id, drones: wave.map((d) => d.n) });
  },
  // When a Drone's first shot comes: one full timer from now, and 1-5 s after the Drone before it.
  nextShotSlot(unit, f) {
    const timer = droneShotSeconds(unit.character);
    const others = f.flock.filter((d) => d.status === "air" && d.nextShot != null);
    const last = others.length ? Math.max(...others.map((d) => d.nextShot)) + this.droneOffset() : -Infinity;
    return Math.max(this.state.time + timer, last);
  },
  droneOffset() {
    const [lo, hi] = DRONE_RULES.offset;
    return lo + this.rng() * (hi - lo);
  },
  setDroneSetting(unit, setting) {
    const f = this.flockOf(unit);
    if (!f) return;
    f.setting = setting;
    let t = this.state.time + droneShotSeconds(unit.character);
    for (const d of f.flock) {
      d.nextShot = null;
      if (setting === "offense" && d.status === "air") { d.nextShot = t; t += this.droneOffset(); }
    }
    const what = { observe: "Observe: the Drones watch and can't be targeted.", offense: "Offense: the Drones shoot random enemies.", defense: "Defense: the Drones hover over them and distract enemy gunfire." }[setting];
    this.log(`${unit.character.name}'s Drones → ${what}`, { kind: "action", unitId: unit.id });
    this.emit({ type: "drones-setting", unitId: unit.id, setting });
  },

  // Practice: a Drone it cost is back after the action.
  dronesRefill(unit) {
    const f = this.state.drones?.[unit.id];
    for (const d of f?.flock || []) if (!["waiting", "air", "diving"].includes(d.status)) Object.assign(d, { status: "air", shield: true, nextShot: f.setting === "offense" ? this.nextShotSlot(unit, f) : null });
  },
  // Someone who joins mid-fight: what they came with.
  dronesJoin(unit) {
    const c = unit.character;
    if (isShepherd(c) || c.drones) (this.state.dronesStart ||= {})[unit.id] ??= droneRecord(c);
  },
  // ---- the clock: Offense shots (hooks in advance / nextEventDelay) ----
  nextDroneDelay() {
    let best = Infinity;
    for (const { owner, f } of this.activeFlocks()) {
      if (f.nextWaveAt != null && f.flock.some((d) => d.status === "waiting")) best = Math.min(best, Math.max(0, f.nextWaveAt - this.state.time));
      if (f.setting !== "offense") continue;
      for (const d of f.flock) if (d.status === "air" && d.nextShot != null) best = Math.min(best, Math.max(0, d.nextShot - this.state.time));
    }
    return best;
  },
  tickDrones() {
    if (this.state.status !== "running") return;
    // While the Shepherd is down or gone their Drones' timers stand still (no burst of missed shots when they're back).
    for (const [id, f] of Object.entries(this.state.drones || {})) {
      const owner = this.unit(id), dt = this.state.time - (f.tickAt ?? this.state.time);
      f.tickAt = this.state.time;
      if (!(dt > 0) || !(owner?.defeated || owner?.left)) continue;
      if (f.nextWaveAt != null) f.nextWaveAt += dt;
      for (const d of f.flock) if (d.nextShot != null) d.nextShot += dt;
    }
    // Incoming Drones: their own timer, not the Shepherd's turns.
    // (Time can also pass with no tick at all, e.g. once everyone is down: a timer long overdue starts over.)
    for (const { owner, f } of this.activeFlocks()) {
      if (f.nextWaveAt != null && f.nextWaveAt < this.state.time - 1) f.nextWaveAt = this.state.time + droneWaveSeconds(owner.character);
      for (const d of f.flock) if (d.nextShot != null && d.nextShot < this.state.time - 1) d.nextShot = this.state.time + droneShotSeconds(owner.character);
      f.nextWaveAt ??= this.state.time + droneWaveSeconds(owner.character);
      for (let guard = 0; guard < 20 && f.nextWaveAt <= this.state.time + EPS && f.flock.some((d) => d.status === "waiting"); guard += 1) {
        this.droneWave(owner);
        f.nextWaveAt += droneWaveSeconds(owner.character);
      }
    }
    for (const { owner, f } of this.activeFlocks()) {
      if (f.setting !== "offense") continue;
      const timer = droneShotSeconds(owner.character);
      for (const d of f.flock) {
        for (let guard = 0; guard < 8 && d.status === "air" && d.nextShot != null && d.nextShot <= this.state.time + EPS && !owner.defeated; guard += 1) {
          d.nextShot += timer;
          this.droneShoot(owner, d);
        }
      }
    }
  },
  // Rolled out of sight: no windows, no dice. To-Hit 4D8 + 4 + the Shepherd's Computers vs the enemy's Defense;
  // 2D8 + Computers damage (Gun Drone: × INT). Computers: Jason, 2026-12-13; *it joins the dice, so multipliers scale it.
  droneShoot(owner, d) {
    const canFly = flightFrom(this, owner.pos && this.hexOf(owner));
    const targets = this.state.units.filter((u) => !u.defeated && !u.left && u.pos && this.isEnemy(owner, u) && (!this.inSmoke(u) || pinged(this, owner)) && !isUnseen(u) && !dormant(this, u) && !protectedFrom(this, owner, u) && canFly(this.hexOf(u))); // (nobody they can't see; Jason, 2026-12-23)
    if (!targets.length) return;
    const T = targets[Math.floor(this.rng() * targets.length) % targets.length];
    const roll = (dice) => dice.map((s) => 1 + Math.floor(this.rng() * s));
    const computers = skillLevel(owner.character, "Computers");
    const atk = checkTotal({ results: roll(DRONE_RULES.checkDice), skill: computers, modifier: DRONE_RULES.checkBonus });
    const phase = this.effectivePhase(T);
    let outcome;
    let defText;
    if (this.inMech(T)) {
      const need = this.mechDefense(T);
      outcome = { winner: atk.total >= need ? "attacker" : "defender", critical: this.critAt(owner.character, atk.total, need), criticalFailure: atk.total * 2 <= need };
      defText = `Mech ${need}`;
    } else {
      const fake = { type: "resolution", attackerId: owner.id, targetId: T.id, targetPhase: phase, profile: { kind: "gun" }, defense: {} };
      const def = autoCheck(this.rng, T.character, "REA", "Dodge", { modifier: this.dodgeModifier(fake), discardHighest: this.dropsHighDie(T, phase), luck: autoLuck(this, T) });
      outcome = resolveOpposed(
        { total: atk.total, isPC: owner.character.team === "pc", attributeRating: 0, skillLevel: 0, dice: atk.remaining, cha: 0, fame: fameOn(owner.character) },
        { total: def.total, isPC: T.character.team === "pc", attributeRating: attributeRating(T.character, "REA"), skillLevel: skillLevel(T.character, "Dodge"), dice: def.remaining, cha: attributeRating(T.character, "CHA"), fame: fameOn(T.character) },
        () => this.rng() < 0.5,
      );
      defText = `Dodge ${def.total}`;
      this.snowball(T, outcome.criticalFailure);
    }
    const hit = outcome.winner === "attacker";
    const name = `${owner.character.name}'s Drone`;
    let amount = 0;
    if (hit) {
      const results = [...roll(DRONE_RULES.damageDice), ...(computers ? [computers] : [])];
      const raw = damageSum(results);
      const gun = has(owner, "ds:gun-drone");
      const damage = computeDamage({ raw, strRating: gun ? attributeRating(owner.character, "INT") : 1, attr: "INT", critical: outcome.critical, targetPhase: phase, phaseMult: this.phaseDamage(owner, T, phase), ...withEightAmp(owner.character), joker: has(owner, "joker") });
      this.log(`${name} shoots ${T.character.name}: To-Hit ${atk.total} vs ${defText} → ${outcome.critical ? "CRITICAL HIT" : "hit"}.`, { kind: "action", unitId: owner.id });
      const r = this.dealDamage(owner, T, damage, { results, raw, pf: { kind: "drone", damageAttr: "INT" }, critical: outcome.critical, targetPhase: phase, label: gun ? "Gun Drone" : "Drone", quiet: true });
      amount = r.applied ? damage.applied : 0;
      if (!r.nullified && !r.shielded) tipOver(this, owner, T, outcome.critical); // Uranus
    } else this.log(`${name} shoots at ${T.character.name}: To-Hit ${atk.total} vs ${defText} → miss.`, { kind: "action", unitId: owner.id });
    this.emit({ type: "drone-shot", unitId: owner.id, n: d.n, targetId: T.id, hit, critical: Boolean(outcome.critical), amount });
  },
  // In a Smoke cloud: Drones can't see them.
  inSmoke(unit) {
    const here = this.hexOf(unit);
    return (this.state.smoke || []).some((c) => c.until > this.state.time && c.hexes.some((h) => sameHex(h, here)));
  },

  // ---- modifiers on other people's rolls (hooks) ----
  // Overwatch: all enemies of a Shepherd with Overwatch and at least 1 Drone in the air: −2 on Defense rolls (doesn't stack).
  overwatchMod(target) {
    if (!target) return 0;
    return this.activeFlocks().some(({ owner }) => has(owner, "ds:overwatch") && this.isEnemy(owner, target) && this.airDrones(owner).length) ? DRONE_RULES.overwatch : 0;
  },
  // Hunter-Killer: the Shepherd's shots at the marked enemy, +6 To-Hit.
  hunterBonus(p) {
    const A = this.unit(p?.attackerId);
    const f = this.state.drones?.[A?.id];
    return f?.hunter && f.hunter === p.targetId && has(A, "ds:hunter-killer") && this.isFirearmsShot(this.profileOf(p)) ? DRONE_RULES.hunterToHit : 0;
  },
  isFirearmsShot(pf) { return pf?.kind === "gun" && !pf.rocket && !pf.mech && !pf.splash; },
  // A new attack is ready to roll (hook at the end of beginResolution): Distractions take 1 off its To-Hit
  // for each Drone (30% each) of every Shepherd in Defense whose side it's aimed at.
  droneMarks(p) {
    if (p?.type !== "resolution" || !p.targetId || !this.isFirearmsShot(p.profile)) return;
    const attacker = this.unit(p.attackerId);
    const target = this.unit(p.targetId);
    let minus = 0;
    for (const { owner, f } of this.activeFlocks()) {
      if (f.setting !== "defense" || !has(owner, "ds:distractions") || !this.isEnemy(owner, attacker) || this.isEnemy(owner, target)) continue;
      for (const d of this.airDrones(owner)) if (this.rng() < DRONE_RULES.distractChance) minus += 1;
    }
    if (!minus) return;
    p.distract = -minus;
    this.log(`Distractions! ${plural(minus, "Drone")} buzz${minus === 1 ? "es" : ""} in front of ${attacker.character.name}'s sights: −${minus} To-Hit.`, { kind: "action", unitId: attacker.id });
  },
  // Drone Shield (hook in submitRoll, after the To-Hit): a Firearms shot at the Shepherd; each Drone in
  // the air has a 10% chance to take it instead (one at most).
  droneShieldBlock(attacker, target, p, pf) {
    if (p.droneTarget || !target || !has(target, "ds:drone-shield") || !this.isFirearmsShot(pf) || !this.isEnemy(attacker, target)) return false;
    const d = this.airDrones(target).find(() => this.rng() < DRONE_RULES.shieldChance);
    if (!d) return false;
    p.droneTarget = { ownerId: target.id, n: d.n, shield: true };
    this.log(`Drone Shield! One of ${target.character.name}'s Drones flies in front of the shot.`, { kind: "action", unitId: target.id });
    this.emit({ type: "drone-shield", ownerId: target.id, n: d.n, attackerId: attacker.id });
    return true;
  },
  // A shot at a Drone (Shoot Drone, or Drone Shield): its Defense (4D8 + 4) is rolled automatically.
  // If it hits, the damage is rolled automatically too: the first hit breaks the Shield and stops
  // there; after that, 15+ destroys the Drone and smaller hits bounce off.
  resolveDroneShot(attacker, p, pf, check) {
    const { ownerId, n } = p.droneTarget;
    const owner = this.unit(ownerId);
    const d = this.state.drones?.[ownerId]?.flock.find((x) => x.n === n);
    const A = attacker.character;
    if (!owner || !d || d.status !== "air") {
      this.log(`${A.name}'s shot finds no Drone there any more.`, { kind: "miss", unitId: attacker.id });
      this.afterAttack(attacker);
      return true;
    }
    const roll = (dice) => dice.map((s) => 1 + Math.floor(this.rng() * s));
    const def = checkTotal({ results: roll(DRONE_RULES.checkDice), modifier: DRONE_RULES.checkBonus });
    const outcome = resolveOpposed(
      { total: check.total, isPC: A.team === "pc", attributeRating: attributeRating(A, pf.toHitAttr), skillLevel: skillLevel(A, pf.skill), dice: check.remaining || [], cha: attributeRating(A, "CHA"), fame: fameOn(A) },
      { total: def.total, isPC: owner.character.team === "pc", attributeRating: 0, skillLevel: 0, dice: def.remaining, cha: 0, fame: fameOn(owner.character) },
      () => this.rng() < 0.5,
    );
    p.defense = { exertion: 0, results: def.remaining, check: def, fixed: true };
    p.outcome = outcome;
    this.snowball(attacker, outcome.critical);
    const whose = `${owner.character.name}'s Drone`;
    if (outcome.winner !== "attacker") {
      this.log(`${A.name} To-Hit ${check.total} vs ${whose} Defense ${def.total}: it dodges.`, { kind: "miss", unitId: attacker.id });
      this.emit({ type: "drone-hit", ownerId, n, attackerId: attacker.id, result: "miss", amount: 0, shield: Boolean(p.droneTarget.shield) });
      this.afterAttack(attacker);
      return true;
    }
    // The same damage as against a person: Carnage, Critical Cascade, Killing Edge... and Vector, Double or Nothing, Critical Mass.
    const results = roll(this.damageDicePlan(p).dice);
    const raw = damageSum(results);
    const damage = CT.withChaos(this, this.attackDamage(A, { ...p, targetId: null, targetPhase: null }, raw), attacker);
    const result = this.hitDrone(owner, d, damage.applied);
    const said = { shield: "its Shield breaks", destroyed: "the Drone is destroyed!", bounce: `it bounces off the Shell (${DRONE_RULES.shell}+ needed)` }[result];
    this.log(`${A.name} To-Hit ${check.total} vs ${whose} Defense ${def.total}: ${outcome.critical ? "CRITICAL HIT" : "hit"} for ${damage.applied}: ${said}.`, { kind: result === "destroyed" ? "crit" : "hit", unitId: attacker.id });
    this.emit({ type: "drone-hit", ownerId, n, attackerId: attacker.id, result, amount: damage.applied, critical: Boolean(outcome.critical), shield: Boolean(p.droneTarget.shield) });
    this.afterAttack(attacker);
    return true;
  },
  // Drone HP, like armor: 1 Shield, then a 15 Shell.
  hitDrone(owner, d, amount) {
    if (d.shield) { d.shield = false; return "shield"; }
    if (amount < DRONE_RULES.shell) return "bounce";
    d.status = "down";
    d.nextShot = null;
    const c = owner.character;
    const r = droneRecord(c);
    writeRecord(c, { have: r.have, broken: r.broken + 1 });
    return "destroyed";
  },

  // ---- EMP Burst: guns can't fire ----
  empLeft(unit) { return Math.max(0, (unit?.empUntil || 0) - this.state.time); },
  // Hook at the top of choose: no shots while the EMP lasts.
  empRefuses(unit, choice) {
    const left = this.empLeft(unit);
    return left > 0 && ["fire", "rocket", "breach", "minigun", "mech-rockets", "ds-shoot"].includes(choice?.id) || (left > 0 && choice?.id === "hit-object" && this.objectWeapon(unit).mode === "gun") ? { ok: false, error: `EMP: your guns can't fire for ${fmt(left)}s more.` } : null;
  },
  // Hook in beginResolution: a shot chosen before the EMP doesn't go off.
  empBlocks(unit) {
    return this.empLeft(unit) > 0 && ["fire", "rocket", "minigun", "mech-rockets", "ds-shoot"].includes(unit.action?.id) || (this.empLeft(unit) > 0 && unit.action?.id === "hit-object" && unit.action.mode === "gun") ? "the EMP has knocked out their guns" : null;
  },

  // ---- the actions (hooks in availableActions, previewTiming, choose, beginResolution, progress) ----
  droneActions(unit, list) {
    const left = this.empLeft(unit);
    const out = left > 0 ? list.map((a) => (["fire", "rocket", "breach"].includes(a.id) ? { ...a, enabled: false, note: `EMP ${fmt(left)}s` } : a)) : [...list];
    const c = unit.character;
    const f = this.flockOf(unit);
    const enemies = this.state.units.filter((u) => !u.defeated && !u.left && u.pos && this.isEnemy(unit, u));
    if (f) {
      const air = this.airDrones(unit).length;
      const needAir = (a) => (air ? a : { ...a, enabled: false, note: "no Drones in the air" });
      const settings = [["observe", "Observe", true], ["offense", "Offense", "ds:tiny-guns"], ["defense", "Defense", "ds:distractions"]];
      const canSwitch = settings.some(([, , ab]) => ab !== true && ownsAbility(c, ab));
      for (const [setting, label, ab] of settings) {
        if (setting === f.setting || !canSwitch || (ab !== true && !ownsAbility(c, ab))) continue;
        out.push({ id: `ds-${setting}`, label, group: "drones", enabled: true, setting });
      }
      if (ownsAbility(c, "ds:kamikaze-drone") && !f.used.kamikaze) out.push(needAir({ id: "ds-kamikaze", label: "Kamikaze", group: "drones", enabled: true, range: DRONE_RULES.kamikaze.range }));
      if (ownsAbility(c, "ds:emp-burst") && !f.used.emp) out.push(needAir({ id: "ds-emp", label: "EMP Burst", group: "drones", enabled: true }));
      if (ownsAbility(c, "ds:smoke-drop")) out.push(needAir({ id: "ds-smoke", label: "Smoke Drop", group: "drones", enabled: true }));
      if (ownsAbility(c, "ds:swarm-strike") && !f.used.swarm) {
        const canFly = flightFrom(this, unit.pos && this.hexOf(unit)), open = enemies.filter((u) => canFly(this.hexOf(u)));
        out.push({ id: "ds-swarm", label: "Swarm Strike", group: "drones", enabled: open.length > 0, note: open.length ? undefined : enemies.length ? "walls block the way" : "no enemies", targets: open.map((u) => u.id) });
      }
      if (ownsAbility(c, "ds:sky-lift")) {
        const frozen = this.state.freeze?.unitId === unit.id;
        const who = this.state.units.filter((u) => (u === unit || !this.isEnemy(unit, u)) && this.liftable(u)).map((u) => u.id);
        out.push(frozen ? { id: "ds-lift", label: "Sky Lift", group: "drones", enabled: false, note: "time is frozen" } : needAir({ id: "ds-lift", label: "Sky Lift", group: "drones", enabled: who.length > 0, targets: who, range: DRONE_RULES.lift.range }));
      }
      if (ownsAbility(c, "ds:hunter-killer") && !f.hunter) out.push({ id: "ds-hunter", label: "Hunter-Killer", group: "drones", enabled: enemies.length > 0, note: enemies.length ? "free" : "no enemies", targets: enemies.map((u) => u.id) });
    }
    // Enemies can shoot Drones in Offense or Defense (not with Melee).
    const marks = this.droneMarksFor(unit);
    if (marks.length) {
      const gun = left > 0 ? null : this.droneGun(unit);
      out.push({ id: "ds-shoot", label: "Shoot Drone", enabled: Boolean(gun), note: gun ? undefined : left > 0 ? `EMP ${fmt(left)}s` : "no gun ready", targets: marks });
    }
    return out;
  },
  liftable(u) { return Boolean(u && !u.defeated && !u.left && u.pos && !u.detainedBy && !u.detaining && !u.carriedBy && !this.inMech(u)); },
  // The enemy Drones this fighter can shoot: [{ ownerId, n }].
  droneMarksFor(unit) {
    const out = [];
    for (const { owner, f } of this.activeFlocks()) {
      if (owner === unit || !this.isEnemy(owner, unit) || f.setting === "observe") continue;
      for (const d of this.airDrones(owner)) out.push({ ownerId: owner.id, n: d.n });
    }
    return out;
  },
  droneGun(unit) {
    const guns = this.guns(unit).filter((g) => g.weapon.kind === "gun" && !g.weapon.splash && !g.launcher && this.canFire(unit, g));
    return guns.find((g) => g.drawn) || guns[0] || null;
  },

  droneTiming(unit, actionId, opts = {}) {
    const c = unit.character;
    if (SETTINGS[actionId]) return fixedTiming(DRONE_RULES.settingSeconds, "Drone setting");
    if (DRONE_RULES.phases[actionId]) {
      const t = gunTiming(c, { phases: DRONE_RULES.phases[actionId] });
      for (const ph of ["preparation", "execution", "recovery"]) t[ph].causes = [DRONE_ACTION_NAMES[actionId], ...t[ph].causes];
      return t;
    }
    if (actionId === "ds-hunter") return zeroTiming();
    if (actionId === "ds-shoot") {
      const g = this.droneGun(unit) || this.guns(unit).find((x) => x.weapon.kind === "gun" && !x.weapon.splash);
      return g ? gunTiming(c, g.weapon, { draw: !g.drawn }) : zeroTiming();
    }
    if (actionId === "ds-lift") {
      const who = this.unit(opts.liftId) || unit;
      const hex = opts.targetHex;
      const distance = hex && who.pos ? hexDistance(this.hexOf(who), hex) : 1;
      const P = DRONE_RULES.liftPrep;
      const prep = phaseSeconds(P.base, attributeRating(c, P.attribute), skillLevel(c, P.skill));
      const travel = travelSeconds(who.character, distance);
      const z = { seconds: 0, base: 0, reduction: 0, causes: [] };
      return {
        preparation: { seconds: prep, base: P.base, reduction: P.base - prep, causes: ["Sky Lift", `${P.attribute} ${attributeRating(c, P.attribute)}`, `${P.skill} ${skillLevel(c, P.skill)}`] },
        execution: { seconds: travel, base: travel, reduction: 0, causes: [`flies ${distance} hex${distance === 1 ? "" : "es"} at ${who.character.name}'s Move Speed`] },
        recovery: { ...z }, total: prep + travel,
      };
    }
    return zeroTiming();
  },

  // Hook in choose. Returns { ok:false, error } | { ok:true, free:true } (no time: the turn goes on) | { ok:true, startPhase }.
  chooseDrone(unit, choice) {
    const s = this.state;
    const id = choice.id;
    const option = this.droneActions(unit, []).find((a) => a.id === id);
    if (!option) return { ok: false, error: id === "ds-shoot" ? "There's no Drone you can shoot." : "You can't do that now." };
    if (!option.enabled) return { ok: false, error: option.note ? `${option.label}: ${option.note}.` : "You can't do that now." };
    const name = unit.character.name;
    const f = this.flockOf(unit);
    const take = (action, timing, text) => {
      unit.action = { id, ...action, timing: secondsOf(timing), detail: timing };
      unit.atb = 0;
      const t = timing;
      this.log(`${name} → ${text}`, { kind: "action", unitId: unit.id, detail: [`PREP ${fmt(t.preparation.seconds, 2)}s · EXEC ${fmt(t.execution.seconds, 2)}s · REC ${fmt(t.recovery.seconds, 2)}s = ${fmt(t.total, 2)}s`] });
      return { ok: true };
    };
    const hexOk = (h) => h && Number.isInteger(h.col) && Number.isInteger(h.row) && inBoard(this.board, h);
    if (SETTINGS[id]) return take({ setting: SETTINGS[id] }, this.droneTiming(unit, id), `Drones: ${option.label}`);
    if (id === "ds-hunter") {
      const T = this.unit(choice.targetId);
      if (!T || !option.targets.includes(T.id)) return { ok: false, error: "Pick an enemy to mark." };
      f.hunter = T.id;
      this.log(`${name}: Hunter-Killer! A tracking Drone locks on to ${T.character.name}: +${DRONE_RULES.hunterToHit} To-Hit on ${name}'s shots at them.`, { kind: "action", unitId: unit.id });
      this.emit({ type: "drone-hunter", ownerId: unit.id, targetId: T.id });
      this.emit({ type: "pending", pending: s.pending });
      return { ok: true, free: true };
    }
    if (id === "ds-kamikaze" || id === "ds-emp" || id === "ds-smoke") {
      const h = choice.targetHex;
      if (!hexOk(h)) return { ok: false, error: "Pick a hex on the map." };
      if (id === "ds-kamikaze" && hexDistance(this.hexOf(unit), h) > DRONE_RULES.kamikaze.range) return { ok: false, error: `Kamikaze Drone: a hex up to ${DRONE_RULES.kamikaze.range} away.` };
      if (id === "ds-kamikaze" && !flightFrom(this, unit.pos && this.hexOf(unit), DRONE_RULES.kamikaze.range)(h)) return { ok: false, error: flightFrom(this, unit.pos && this.hexOf(unit))(h) ? `Kamikaze Drone: around the walls, that's more than ${DRONE_RULES.kamikaze.range} hexes to fly.` : `${WALLED_OFF}.` };
      if (!flightFrom(this, unit.pos && this.hexOf(unit))(h)) return { ok: false, error: `${WALLED_OFF}.` };
      const at = hexCenter(this.board, h);
      if (unit.pos) unit.facing = headingDegrees(unit.pos, at);
      return take({ targetHex: { col: h.col, row: h.row } }, this.droneTiming(unit, id), `${DRONE_ACTION_NAMES[id]} → hex ${h.col + 1},${h.row + 1}`);
    }
    if (id === "ds-swarm") {
      const T = this.unit(choice.targetId);
      if (!T || !option.targets.includes(T.id)) return { ok: false, error: "Pick an enemy for the swarm." };
      if (unit.pos && T.pos) unit.facing = headingDegrees(unit.pos, T.pos);
      return take({ targetId: T.id }, this.droneTiming(unit, id), `Swarm Strike → ${T.character.name}`);
    }
    if (id === "ds-lift") {
      const who = this.unit(choice.liftId || unit.id);
      const h = choice.targetHex;
      if (!who || !option.targets.includes(who.id)) return { ok: false, error: "Sky Lift: you or an ally." };
      if (!hexOk(h)) return { ok: false, error: "Pick where to land." };
      const from = this.hexOf(who);
      if (sameHex(from, h)) return { ok: false, error: "They're already there." };
      if (hexDistance(from, h) > DRONE_RULES.lift.range) return { ok: false, error: `Sky Lift: up to ${DRONE_RULES.lift.range} hexes.` };
      const blocked = this.hexBlockedFor(who, h);
      if (blocked) return { ok: false, error: `They can't land there: ${blocked}.` };
      const timing = this.droneTiming(unit, id, { liftId: who.id, targetHex: h });
      return take({ liftId: who.id, from: { ...who.pos }, to: hexCenter(this.board, h), destHex: { col: h.col, row: h.row }, distance: hexDistance(from, h) }, timing, `Sky Lift: ${who === unit ? "themself" : who.character.name} → hex ${h.col + 1},${h.row + 1}`);
    }
    if (id === "ds-shoot") {
      const pick = option.targets.find((m) => m.ownerId === choice.ownerId && m.n === choice.n) || option.targets[Math.floor(this.rng() * option.targets.length) % option.targets.length];
      const g = this.droneGun(unit);
      const owner = this.unit(pick.ownerId);
      if (unit.pos && owner?.pos) unit.facing = headingDegrees(unit.pos, owner.pos);
      return take({ ownerId: pick.ownerId, n: pick.n, gunUid: g.uid, weapon: g.weapon.id, draw: !g.drawn }, gunTiming(unit.character, g.weapon, { draw: !g.drawn }), `Shoot Drone (${owner.character.name}'s) with the ${g.weapon.name}`);
    }
    return { ok: false, error: "You can't do that now." };
  },

  // Sky Lift (hook in progress): the cargo Drone carries them through the Shepherd's Execution.
  updateLift(unit) {
    const a = unit.action;
    const who = this.unit(a.liftId);
    if (!who || who.defeated || !who.pos) return;
    if (!a.started) {
      a.started = true;
      if (who !== unit && who.action?.id === "move" && ["preparation", "execution"].includes(who.phase)) this.stopMove(who.id);
      this.emit({ type: "drone-lift", ownerId: unit.id, liftId: who.id, from: a.from, to: a.to });
    }
    const total = a.timing.execution || 0;
    const k = total > 0 ? Math.min(1, unit.elapsed / total) : 1;
    who.pos = { x: a.from.x + (a.to.x - a.from.x) * k, y: a.from.y + (a.to.y - a.from.y) * k };
  },

  // Hook in beginResolution: the end of a Drone action's Execution.
  // Returns true when a roll is now pending, false when it's done (like a miss).
  beginDroneAction(attacker, batchId, finishMiss) {
    const a = attacker.action;
    const s = this.state;
    const name = attacker.character.name;
    const f = this.flockOf(attacker);
    const done = () => { this.afterAttack(attacker, { advance: false }); return false; };
    if (SETTINGS[a.id]) { this.setDroneSetting(attacker, a.setting); return done(); }
    if (a.id === "ds-shoot") return this.beginShootDrone(attacker, batchId, finishMiss);
    if (a.id === "ds-lift") {
      const who = this.unit(a.liftId);
      if (who && !who.defeated && who.pos) {
        const fromHex = hexAt(this.board, a.from);
        who.pos = { ...a.to };
        this.layoutHex(fromHex);
        this.layoutHex(a.destHex);
        this.stepOff(who);
        this.faceNearestEnemy(who);
        this.log(`${name}'s cargo Drone sets ${who === attacker ? "them" : who.character.name} down on hex ${a.destHex.col + 1},${a.destHex.row + 1}.`, { kind: "move", unitId: attacker.id });
        this.emit({ type: "drone-lift-end", ownerId: attacker.id, liftId: who.id });
      }
      // A Move: no Recovery, and the Shepherd can act at once.
      this.toDecision(attacker, CONFIG.atbThreshold);
      return false;
    }
    const air = this.airDrones(attacker);
    if (a.id === "ds-swarm") {
      const T = this.unit(a.targetId);
      if (!T || T.defeated || T.left) return finishMiss(`${T?.character.name || "the target"} is already down`);
      f.used.swarm = true;
      this.log(`${name}: SWARM STRIKE! 10 tiny drones dive at ${T.character.name}.`, { kind: "crit", unitId: attacker.id });
      this.emit({ type: "drone-swarm", ownerId: attacker.id, targetId: T.id });
      s.pending = { type: "resolution", attackerId: attacker.id, targetId: T.id, batchId, step: "damage-confirm", attack: { exertion: 0 }, defense: null, damage: null, targetPhase: this.effectivePhase(T), profile: { ...SWARM_PROFILE }, outcome: { winner: "attacker", critical: false } };
      s.pending.step = this.afterHitStep(s.pending);
      this.emit({ type: "pending", pending: s.pending });
      return true;
    }
    if (!air.length) return finishMiss("no Drone is in the air");
    const hex = a.targetHex;
    const at = hexCenter(this.board, hex);
    const d = air[Math.floor(this.rng() * air.length) % air.length];
    if (a.id === "ds-smoke") {
      (s.smoke ||= []).push({ hexes: this.hexesWithin(hex, 0, DRONE_RULES.smoke.radius), until: s.time + DRONE_RULES.smoke.seconds });
      this.log(`${name}'s Drone drops smoke on hex ${hex.col + 1},${hex.row + 1}: nobody sees into or through it for ${DRONE_RULES.smoke.seconds}s.`, { kind: "action", unitId: attacker.id });
      this.emit({ type: "drone-smoke", ownerId: attacker.id, n: d.n, hex, at });
      return done();
    }
    if (a.id === "ds-emp") {
      f.used.emp = true;
      const E = DRONE_RULES.emp;
      const hit = s.units.filter((u) => !u.defeated && !u.left && u.pos && this.isEnemy(attacker, u) && hexDistance(hexAt(this.board, realPos(u)), hex) <= E.radius);
      this.emit({ type: "drone-emp", ownerId: attacker.id, n: d.n, hex, at, ids: hit.map((u) => u.id) });
      this.log(`${name}: EMP BURST over hex ${hex.col + 1},${hex.row + 1}!${hit.length ? "" : " No enemies were close enough."}`, { kind: "crit", unitId: attacker.id });
      for (const u of hit) {
        u.staggerUntil = Math.max(s.time, u.staggerUntil ?? 0) + E.staggerSeconds;
        u.empUntil = Math.max(u.empUntil || 0, s.time + E.jamSeconds);
        this.log(`${u.character.name} is Staggered for ${E.staggerSeconds}s, and their guns can't fire for ${E.jamSeconds}s.`, { kind: "warn", unitId: u.id });
        this.emit({ type: "stagger", unitId: u.id, byId: attacker.id, seconds: E.staggerSeconds });
      }
      return done();
    }
    if (a.id === "ds-kamikaze") {
      f.used.kamikaze = true;
      d.status = "diving";
      d.nextShot = null;
      const r = droneRecord(attacker.character);
      writeRecord(attacker.character, { have: r.have - 1, broken: r.broken });
      // Jason, 2026-12-13: it dives for 5 seconds onto a hex everyone sees marked; the Shepherd is free meanwhile.
      const strike = sendStrike(this, attacker, "kamikaze", hex, { n: d.n });
      this.log(`${name}: KAMIKAZE DRONE! It dives at hex ${hex.col + 1},${hex.row + 1} and hits in ${STRIKE_SECONDS} s. That Drone is gone for good.`, { kind: "crit", unitId: attacker.id });
      this.emit({ type: "drone-dive", ownerId: attacker.id, n: d.n, hex, at, id: strike.id });
      return done();
    }
    return done();
  },
  // A Kamikaze Drone reaching its hex (engine/strikes.js): the Shepherd rolls the damage once for everyone.
  landKamikaze(attacker, { hex, n }, batchId) {
    const s = this.state;
    const name = attacker.character.name;
    const at = hexCenter(this.board, hex);
    const d = this.state.drones?.[attacker.id]?.flock.find((x) => x.n === n);
    if (d) d.status = "gone";
    const K = DRONE_RULES.kamikaze;
    const victims = s.units.filter((u) => !u.defeated && !u.left && u.pos && hexDistance(this.hexOf(u), hex) <= 1)
      .map((u) => { const distance = hexDistance(this.hexOf(u), hex); return { id: u.id, distance, share: distance ? K.nearShare : 1 }; });
    this.log(`BOOM! ${name}'s Kamikaze Drone hits hex ${hex.col + 1},${hex.row + 1}${victims.length ? `, catching ${victims.map((v) => this.unit(v.id).character.name).join(", ")}` : " (no one there)"}.`, { kind: "crit", unitId: attacker.id });
    this.emit({ type: "drone-kamikaze", ownerId: attacker.id, n, hex, at });
    this.emit({ type: "explosion", attackerId: attacker.id, at, hex, reach: 1 });
    const objects = this.objectsInBlast(hex, [1, K.nearShare]); // barrels, tanks and cars too (Jason, 2026-12-23)
    if (!victims.length && !objects.length) return false;
    s.pending = {
      type: "resolution", attackerId: attacker.id, targetId: null, batchId, step: "damage-confirm",
      attack: { exertion: 0 }, defense: null, damage: null, targetPhase: null, profile: { ...KAMIKAZE_PROFILE }, attackStats: {},
      outcome: { winner: "attacker", critical: false }, blast: { hex: { ...hex }, victims, objects },
    };
    s.pending.step = this.afterHitStep(s.pending);
    this.emit({ type: "pending", pending: s.pending });
    return true;
  },
  // Shoot Drone: the enemy's own To-Hit, as usual (window and all); the Drone's Defense is automatic.
  beginShootDrone(attacker, batchId, finishMiss) {
    const a = attacker.action;
    const owner = this.unit(a.ownerId);
    const f = this.state.drones?.[a.ownerId];
    const d = f?.flock.find((x) => x.n === a.n);
    if (!owner || !d || !this.airDrones(owner).includes(d)) return finishMiss("that Drone isn't in the air any more");
    if (f.setting === "observe") return finishMiss("the Drones pulled back to Observe");
    const g = this.gun(attacker, a.gunUid);
    if (!g || g.mag <= 0) return finishMiss("the gun is empty");
    if (g.item.jammed || g.item.broken) return finishMiss(`the ${g.weapon.name} won't fire`);
    const fake = BM.bmCounterfeit(this, attacker, g);
    if (fake) return finishMiss(fake);
    if (!g.drawn) this.drawGun(attacker, g.uid);
    g.item.mag = Math.max(0, g.mag - (g.weapon.roundsPerShot || 1));
    const distance = owner.pos && attacker.pos ? hexDistance(this.hexOf(attacker), this.hexOf(owner)) : 1;
    // The same shot as at a person: the weapon's Amp, Amp rounds and Aftermarket buffs.
    let profile = BM.bmPlainShot(attacker, g, this.gunProfile(attacker.character, g.weapon, { distance, shooterProne: Boolean(attacker.prone) }));
    if (g.item.aftermarket) profile = AF.withAftermarket(profile, g.item.aftermarket);
    this.emit({ type: "drone-shot-at", attackerId: attacker.id, ownerId: owner.id, n: d.n, weapon: g.weapon.id, from: { ...attacker.pos } });
    this.state.pending = {
      type: "resolution", attackerId: attacker.id, targetId: null, droneTarget: { ownerId: owner.id, n: d.n }, batchId,
      step: "attack-exertion", attack: { exertion: 0 }, defense: { exertion: 0 }, damage: null, targetPhase: null, profile,
    };
    this.emit({ type: "pending", pending: this.state.pending });
    return true;
  },
};
