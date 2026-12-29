// Using items (Jason, 2026-12-06; the approved item-use preview). Pure rules, no DOM.
// - A Use button on each usable item; the player confirms first.
// - kind "auto": the app applies it; the GM gets a small card that slides in.
//   kind "roleplay": the item is used up and the GM handles the rest; the GM
//   gets the standard popup with OK.
// - target: null (yourself), "ally" (you or anyone in the party), "downed"
//   (someone down), "updown" (a direction), "anyone" (a name), "dealer"
//   (a dealer online this session).
// - Every use goes in the GM's Inbox, already read, with Undo.
// - A counterfeit does nothing: "This item is counterfeit!" on both screens.
// Fights (Jason, 2026-12-06): using an item is an action with its own
// Preparation / Execution / Recovery; it takes effect at the end of Execution.
//   fight: "stim" (1 s), { phases } (Medical items), or false (between fights only).
//   between: false for items that only mean something in a fight.
//   stim: a Stim. A second dose of the same Stim in one fight lowers one random
//   Attribute Rating by 1, for good (Q70: "crash plus a permanent cost").
//   freeDoses: how many doses are safe (default 1). Jason (2026-12-06): Second Wind
//   and Lazarus are safe 4 times; the 5th dose and every one after cost a Rating.
//   sessionDoses: counted per play session instead of per fight (Lazarus is taken
//   between fights)*.
// ctx.fight = { time, unit } while fighting (the fight-only effects live on the unit).
import { CONFIG, ATTRIBUTES } from "./config.js";
import { clampScore } from "./network.js";
import { bmDealer } from "./blackmarket.js";
import { ratingForDice, dicePoolForRating } from "./dice.js";
import { exertionMax } from "./rules.js";
import { refillExtra } from "./extrastability.js";
import { CYBERNETICS, installCyber } from "./cybernetics.js";

export const DEFIB_CHARGES = 3;
// A First Aid Kit on someone who is down: back up with 5 Core (Jason, 2026-12-12).
export const FIRST_AID_DOWN_CORE = 5;
export const isDown = (c) => (c?.hp?.core ?? 1) <= 0;
export const COUPON_DISCOUNT = 0.85;

const fullHp = (t) => { t.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks }; refillExtra(t); };
// Taking a Stim, or the Back-Alley Stim, in a fight: 1 s, all Preparation*.
export const STIM_SECONDS = 1;
// First Aid Kit 1.5 / 4 / 1.5 and Defibrillator 2 / 3 / 2 (Jason); the 235-point
// rule shortens them by DEX, INT and REA with Medical and Composure*.
const medPhases = (p, e, r) => ({ preparation: { base: p, attribute: "DEX", skill: "Medical" }, execution: { base: e, attribute: "INT", skill: "Medical" }, recovery: { base: r, attribute: "REA", skill: "Composure" } });
// Overclock and Redline: the boost, then the crash (combat seconds).
export const OVERCLOCK = { boost: 5, boostSeconds: 30, crash: -4, crashSeconds: 40 };
export const REDLINE = { boost: 1.5, boostSeconds: 30, crash: 0.5, crashSeconds: 60 };
export const PATCHWORK_THRESHOLD = 6;
export const SECOND_WIND_PER_EXERTION = 2;
const fillExertion = (c) => { const max = exertionMax(c); c.exertion = { ...(c.exertion || {}), max, current: max }; };
const roleplay = (text, extra = {}) => ({ kind: "roleplay", single: true, effect: () => text, ...extra });

// Keyed by Cart Mart catalog id, or "bm:" + Black Market id.
export const ITEM_USES = {
  "cm-first-aid": { kind: "auto", single: true, target: "ally", anyone: true, /* in a fight: enemies and rivals too (Jason, 2026-12-28) */ timing: "1.5 / 4 / 1.5", fight: { phases: medPhases(1.5, 4, 1.5) },
    apply: ({ target }) => {
      if (isDown(target)) { target.hp = { stability: Math.max(0, target.hp.stability), core: FIRST_AID_DOWN_CORE }; return `${target.name} is back up with ${FIRST_AID_DOWN_CORE} Core.`; }
      fullHp(target);
      return `${target.name}: Stability and Core back to full.`;
    } },
  "cm-defib": { kind: "auto", charges: DEFIB_CHARGES, target: "downed", anyone: true, timing: "2 / 3 / 2", fight: { phases: medPhases(2, 3, 2) },
    apply: ({ target }) => { target.hp = { stability: Math.max(0, target.hp.stability), core: 1 }; return `${target.name} is back up with 1 Core.`; } },
  "bm:vector-inhibitor": { kind: "auto", single: true, target: "updown",
    apply: ({ user, choice }) => {
      const n = user.network ||= {};
      n.vectorScore = clampScore((n.vectorScore ?? 35) + (choice === "up" ? 10 : -10));
      return `Vector Score ${choice === "up" ? "+" : "−"}10% (now ${n.vectorScore}%).`;
    } },
  "bm:dealer-directory": { kind: "auto", single: true, target: "dealer",
    apply: ({ user, choice }) => {
      user.bm ||= {};
      (user.bm.known ||= {})[choice] = true;
      return `@${choice} is ${bmDealer(choice).honesty}.`;
    } },
  "bm:coupon-exploit": { kind: "auto", single: true,
    check: ({ user, session }) => (user.couponSession === session ? "Once per session: you've already used one." : ""),
    apply: ({ user, session }) => { user.coupon = true; user.couponSession = session; return "The most expensive item in your next Cart Mart order costs 85% less Karma."; } },
  "bm:profile-scrambler": roleplay("Their Network Profile is randomized for the rest of this session. Their real name shows in parentheses next to the fake one."),
  "bm:citywide-emp": roleplay("All electricity in a 5-mile radius goes out, theirs included. Ask if they set a timer."),
  "bm:algorithm-detector": roleplay("Tell them how many Network Algorithms are active in the area (the average is 25%).", { single: false }),
  "bm:ghost-key": roleplay("Opens any electronic lock once, without a trace. Which lock?"),
  "bm:camera-loop": roleplay("Every security camera in one building loops for 1 hour. Which building?"),
  "bm:face-paste": roleplay("Facial recognition reads them as a stranger for one day."),
  "bm:voice-thief": roleplay("They sound exactly like someone they've heard speak, for 10 minutes. Who?"),
  "bm:tracking-dust": roleplay("", { target: "anyone", effect: ({ user, choice }) => `${choice} is tagged: ${user.name} sees where they are for 24 hours.` }),
  "bm:signal-sniffer": roleplay("They read every text sent within one block of them for one hour."),
  "bm:dead-mans-switch": roleplay("Armed: if they go down, a message, item or file they chose goes to whoever they picked. Ask what and to whom."),
  "bm:rumor-mill": roleplay("", { target: "anyone", effect: ({ choice, rng }) => `A rumor about ${choice}: their Vector Score drops ${1 + Math.floor(rng() * 10)}% and their Credit Score drops 50.` }),
  "bm:thumbprint": roleplay("Their thumbprint changes (or copies one from something another person touched) for 1 day."),
  "bm:drone-jammer": roleplay("Every enemy drone within 10 hexes loses its signal for 30 s.", { fight: "stim" }),
  "bm:back-alley-stim": { kind: "auto", single: true, target: "downed", fight: "stim",
    apply: ({ target }) => { fullHp(target); return `${target.name} is back up with full Core and Stability.`; } },
  // ---- Stims (Jason, 2026-12-06)
  "bm:second-wind": { kind: "auto", single: true, stim: true, fight: "stim", freeDoses: 4,
    apply: ({ user, fight }) => {
      fillExertion(user);
      if (!fight) return "Exertion full.";
      fight.unit.secondWind = true;
      return `Exertion full. Each Exertion spent adds +${SECOND_WIND_PER_EXERTION} for the rest of the fight.`;
    } },
  "bm:patchwork": { kind: "auto", single: true, stim: true, fight: "stim",
    apply: ({ user, fight }) => {
      fullHp(user);
      if (!fight) return "Stability and Core back to full.";
      user.stimThreshold = (user.stimThreshold || 0) + PATCHWORK_THRESHOLD;
      return `Stability and Core full, +${PATCHWORK_THRESHOLD} threshold for the rest of the fight.`;
    } },
  // Jason (2026-12-06): "You should be able to take a Lazarus in a fight if your
  // current dose was expended." One at a time, in a fight or between fights (Jason: "you can't
  // stack them").
  "bm:lazarus": { kind: "auto", single: true, stim: true, fight: "stim", freeDoses: 4, sessionDoses: true,
    check: ({ user }) => (user.lazarus ? "Your Lazarus hasn't been used yet: one at a time." : ""),
    apply: ({ user }) => { user.lazarus = true; return "The next time they go down in a fight, they get back up with full Stability and Core."; } },
  "bm:overclock": { kind: "auto", single: true, stim: true, fight: "stim", between: false,
    apply: ({ fight }) => { fight.unit.overclockAt = fight.time; return `+${OVERCLOCK.boost} to every roll for ${OVERCLOCK.boostSeconds} s, then ${OVERCLOCK.crash} for ${OVERCLOCK.crashSeconds} s.`; } },
  "bm:redline": { kind: "auto", single: true, stim: true, fight: "stim", between: false,
    apply: ({ fight }) => { fight.unit.redlineAt = fight.time; return `Damage ×${REDLINE.boost} for ${REDLINE.boostSeconds} s, then ×${REDLINE.crash} for ${REDLINE.crashSeconds} s.`; } },
  "bm:dnroid": { kind: "auto", single: true, stim: true, fight: false,
    apply: ({ user, rng }) => {
      const hth = user.attributes.HTH;
      let lost = null;
      // Jason: "yes you can take it if you have 1 HTH die left": the last die stays.
      if (hth.dice.length > 1) lost = hth.dice.splice(Math.floor(rng() * hth.dice.length), 1)[0];
      const gained = [4, 6, 8, 10][Math.floor(rng() * 4)]; // a random size*
      user.attributes.STR.dice.push(gained);
      user.attributes.STR.dice.sort((a, b) => b - a);
      return `${lost ? `Lost a d${lost} of HTH` : "HTH keeps its last die"}, gained a d${gained} of STR.`;
    } },
  "bm:lazarus-fusion": { kind: "auto", single: true, stim: true, fight: false,
    apply: ({ user }) => {
      user.lazarusFusion = true;
      user.thresholdMod = (user.thresholdMod || 0) - 1;
      return "Every fight, the first time they go down, they get back up with full Stability and Core. Threshold −1 for good.";
    } },
};
// Widowmaker Mine (Black Market weapon): set on your hex with Use Item (3 s,
// all Preparation). combat.js places it (engine/bmweapons.js: armed 5 s later).
ITEM_USES["bm:widowmaker-mine"] = { kind: "auto", single: true, between: false, mine: true,
  fight: { phases: { preparation: { base: 3, attribute: "DEX", skill: "Ordnance" }, execution: { base: 0, attribute: "DEX", skill: "Ordnance" }, recovery: { base: 0, attribute: "REA", skill: "Composure" } } },
  apply: () => "The mine is set on this hex. It arms in 5 s; only you can see it." };
export const useKey = (item) => (item?.blackMarket ? `bm:${item.blackMarket}` : item?.catalogId || "");
export const useRule = (item) => ITEM_USES[useKey(item)] || null;
// fight: true while fighting (the Use Item action), false between fights.
export function usable(item, { fight = false } = {}) {
  const rule = useRule(item);
  if (!rule || (item.charges != null && item.charges <= 0)) return false;
  return fight ? Boolean(rule.fight) : rule.between !== false;
}
// The in-fight phases of a rule (for gunTiming-style timing), or null for a Stim's 1 s.
export const fightPhases = (rule) => (rule?.fight && rule.fight !== "stim" ? rule.fight.phases : null);

// A second dose of the same Stim in one fight: one random Attribute Rating −1
// (one that is above 1*). Returns the Attribute, or null.
export const freeDoses = (rule) => rule?.freeDoses ?? 1;
// Does dose number n (1, 2, ...) cost a Rating?
export const doseCosts = (rule, n) => Boolean(rule?.stim) && n > freeDoses(rule);
export function loseRating(c, rng = Math.random) {
  const keys = ATTRIBUTES.filter((k) => c.attributes?.[k]?.dice && ratingForDice(c.attributes[k].dice) > 1);
  if (!keys.length) return null;
  const key = keys[Math.floor(rng() * keys.length)];
  // With d12s (Mastery!) one of them shrinks; otherwise the usual dice for the new Rating.
  const dice = c.attributes[key].dice, at = dice.indexOf(12);
  c.attributes[key].dice = at >= 0 ? dice.map((d, i) => (i === at ? 10 : d)).sort((a, b) => b - a) : dicePoolForRating(ratingForDice(dice) - 1);
  return key;
}

// Who can it be used on? party = { pid: character }.
export function useTargets(rule, party, userId) {
  const list = Object.entries(party || {}).filter(([, c]) => c && !c.deceased);
  if (rule.target === "ally") return list.map(([pid, c]) => ({ id: pid, name: pid === userId ? "Yourself" : c.name }));
  if (rule.target === "downed") return list.filter(([, c]) => isDown(c)).map(([pid, c]) => ({ id: pid, name: pid === userId ? "Yourself" : c.name }));
  return [];
}

// The numbers a use can change, for Undo.
const snap = (c) => JSON.parse(JSON.stringify({ hp: c.hp, ghostPenalty: c.ghostPenalty ?? null, network: c.network ? { vectorScore: c.network.vectorScore } : null, bm: c.bm ? { known: c.bm.known || {} } : null, coupon: c.coupon || false, couponSession: c.couponSession ?? null,
  exertion: c.exertion || null, cybernetics: c.cybernetics || {}, attributes: c.attributes || null, thresholdMod: c.thresholdMod || 0, lazarus: Boolean(c.lazarus), lazarusFusion: Boolean(c.lazarusFusion), stimDoses: c.stimDoses || null }));
const flag = (c, key, on) => { if (on) c[key] = true; else delete c[key]; };
function restore(c, s) {
  if (s.hp) c.hp = s.hp;
  if (s.exertion) c.exertion = s.exertion;
  if (s.cybernetics) { if (Object.keys(s.cybernetics).length) c.cybernetics = s.cybernetics; else delete c.cybernetics; }
  if (s.attributes) c.attributes = s.attributes;
  if ("thresholdMod" in s) { if (s.thresholdMod) c.thresholdMod = s.thresholdMod; else delete c.thresholdMod; }
  if ("lazarus" in s) flag(c, "lazarus", s.lazarus);
  if ("lazarusFusion" in s) flag(c, "lazarusFusion", s.lazarusFusion);
  if ("stimDoses" in s) { if (s.stimDoses) c.stimDoses = s.stimDoses; else delete c.stimDoses; }
  if (s.network && c.network) c.network.vectorScore = s.network.vectorScore;
  if (s.bm && c.bm) c.bm.known = s.bm.known;
  if (s.coupon) c.coupon = true; else delete c.coupon;
  if (s.couponSession != null) c.couponSession = s.couponSession; else delete c.couponSession;
}

// Undo by difference: only what this item changed goes back, so whatever happened since (dice bought, an implant put
// in, damage taken) stays. b = before, a = right after the use.
const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function putBack(c, b, a) {
  if ("ghostPenalty" in b && b.ghostPenalty !== a.ghostPenalty) { if (b.ghostPenalty == null) delete c.ghostPenalty; else c.ghostPenalty = b.ghostPenalty; }
  if (c.hp && b.hp && a.hp) for (const [k, max] of [["stability", CONFIG.stabilityMarks], ["core", CONFIG.coreMarks]]) c.hp[k] = clamp((c.hp[k] || 0) + (b.hp[k] || 0) - (a.hp[k] || 0), 0, max);
  if (c.exertion && b.exertion && a.exertion) {
    c.exertion.max = Math.max(0, (c.exertion.max || 0) + (b.exertion.max || 0) - (a.exertion.max || 0));
    c.exertion.current = clamp((c.exertion.current || 0) + (b.exertion.current || 0) - (a.exertion.current || 0), 0, c.exertion.max);
  }
  for (const id of new Set([...Object.keys(b.cybernetics || {}), ...Object.keys(a.cybernetics || {})])) {
    const n = ((c.cybernetics ||= {})[id] || 0) + (b.cybernetics[id] || 0) - (a.cybernetics[id] || 0);
    if (n > 0) c.cybernetics[id] = n; else delete c.cybernetics[id];
  }
  if (c.cybernetics && !Object.keys(c.cybernetics).length) delete c.cybernetics;
  for (const key of Object.keys(a.attributes || {})) {
    const was = b.attributes?.[key], now = a.attributes[key], cur = c.attributes?.[key];
    if (!cur || same(was, now)) continue;
    if (!was) { if (same(cur, now)) delete c.attributes[key]; continue; } // an Attribute it revealed (kept if dice were added)
    if (same(cur, now)) { c.attributes[key] = was; continue; }
    const dice = [...cur.dice], back = [...was.dice];
    for (const d of now.dice) {
      if (back.includes(d)) back.splice(back.indexOf(d), 1);            // the use didn't touch this die
      else if (dice.includes(d)) dice.splice(dice.indexOf(d), 1);       // it gave this one
    }
    cur.dice = [...dice, ...back].sort((x, y) => y - x);                // what is left in back, it took
  }
  const mod = (c.thresholdMod || 0) + (b.thresholdMod || 0) - (a.thresholdMod || 0);
  if (mod) c.thresholdMod = mod; else delete c.thresholdMod;
  for (const k of ["lazarus", "lazarusFusion", "coupon"]) if (Boolean(b[k]) !== Boolean(a[k])) flag(c, k, b[k]);
  if (!same(b.couponSession, a.couponSession)) { if (b.couponSession != null) c.couponSession = b.couponSession; else delete c.couponSession; }
  if (!same(b.stimDoses, a.stimDoses) && c.stimDoses?.session === a.stimDoses?.session) {
    if (b.stimDoses?.session !== a.stimDoses?.session) delete c.stimDoses;
    else for (const [k, n] of Object.entries(a.stimDoses)) if (k !== "session") c.stimDoses[k] = Math.max(0, (c.stimDoses[k] || 0) + (b.stimDoses[k] || 0) - n);
  }
  if (c.network && b.network && a.network) c.network.vectorScore = clampScore((c.network.vectorScore || 0) + (b.network.vectorScore || 0) - (a.network.vectorScore || 0));
  if (c.bm && a.bm) for (const [k, v] of Object.entries(a.bm.known)) if (!same(v, b.bm?.known?.[k])) { if (b.bm?.known?.[k] === undefined) delete c.bm.known?.[k]; else c.bm.known[k] = b.bm.known[k]; }
}

// A player uses c.items[index]. ctx = { party: { pid: c }, userId, index, name,
// target (a pid), choice (up/down, a name, a dealer), session, online, rng }.
// Returns { ok, error } or { ok, rule, item, text, counterfeit, use } where use
// is what the GM's Inbox keeps for Undo.
// Cybernetics: using one installs it (between fights). Synthetic Lungs top up the new Exertion.
for (const id of Object.keys(CYBERNETICS)) {
  ITEM_USES[`bm:${id}`] = {
    kind: "auto", single: true, fight: false,
    check: ({ user }) => { const probe = { cybernetics: { ...(user.cybernetics || {}) } }; const r = installCyber(probe, id); return r.ok ? "" : r.error; },
    apply: ({ user }) => {
      installCyber(user, id);
      if (id === "synthetic-lungs" && user.exertion) { const max = exertionMax(user); user.exertion = { ...user.exertion, current: (user.exertion.current || 0) + (max - (user.exertion.max || 0)), max }; }
      return `${CYBERNETICS[id].name} installed. It's part of them now.`;
    },
  };
}

export function useItem({ party, userId, index, name, target = null, choice = null, session = 0, online = [], rng = Math.random, fight = null }) {
  const user = party?.[userId];
  if (!user) return { ok: false, error: "Make a character first." };
  const item = user.items?.[index];
  if (!item || (name && item.name !== name)) return { ok: false, error: "That item isn't there any more." };
  const rule = useRule(item);
  if (!rule) return { ok: false, error: `${item.name} isn't something you use.` };
  if (item.charges != null && item.charges <= 0) return { ok: false, error: `${item.name} has no charges left.` };
  if (!usable(item, { fight: Boolean(fight) })) return { ok: false, error: fight ? `${item.name} can't be used in a fight.` : `${item.name} only works in a fight.` };
  let who = user;
  if (rule.target === "ally" || rule.target === "downed") {
    if (!useTargets(rule, party, userId).some((t) => t.id === target)) return { ok: false, error: rule.target === "downed" ? "Nobody is down." : "Pick who it's for." };
    who = party[target];
  } else if (rule.target === "updown") {
    if (choice !== "up" && choice !== "down") return { ok: false, error: "Up or down?" };
  } else if (rule.target === "dealer") {
    if (!online.includes(choice)) return { ok: false, error: "Pick a dealer who's online." };
  } else if (rule.target === "anyone") {
    choice = String(choice || "").trim().slice(0, 60);
    if (!choice) return { ok: false, error: "Who is it for?" };
  }
  const blocked = rule.check?.({ user, session }) || "";
  if (blocked) return { ok: false, error: blocked };
  const ids = [...new Set([userId, target].filter(Boolean))];
  const before = Object.fromEntries(ids.map((pid) => [pid, snap(party[pid])]));
  // Take one: a charge, or the item (a stack goes down by one).
  const taken = { ...item, amount: 1 };
  if (item.charges != null) item.charges -= 1;
  else if (rule.single !== false) {
    if ((item.amount || 1) > 1) item.amount -= 1;
    else user.items.splice(index, 1);
  }
  const use = { playerId: userId, made: Object.fromEntries(ids.map((pid) => [pid, party[pid].created || null])), key: useKey(item), item: taken, before, charge: item.charges != null, single: item.charges == null && rule.single !== false };
  if (item.fake) {
    // A fake does nothing. Even a reusable fake is useless from now on.
    if (rule.single === false && item.charges == null) user.items.splice(user.items.indexOf(item), 1);
    return { ok: true, rule, item: taken, counterfeit: true, text: `${item.name} was counterfeit: nothing happened.`, use: { ...use, single: true, after: before } }; // (nothing to put back but the item)
  }
  const ctx = { user, target: who, choice, session, rng, fight };
  let text = rule.apply ? rule.apply(ctx) : rule.effect(ctx);
  // Lazarus: doses counted per play session (c.stimDoses = { session, [key]: n }),
  // in a fight too. A fight that doesn't know the session keeps the current count.
  let cost = null;
  if (rule.sessionDoses) {
    const now = session ?? user.stimDoses?.session ?? 0;
    if (user.stimDoses?.session !== now) user.stimDoses = { session: now };
    const key = useKey(item);
    const n = (user.stimDoses[key] = (user.stimDoses[key] || 0) + 1);
    if (doseCosts(rule, n)) cost = loseRating(user, rng);
    if (cost) text += ` Too many doses this session: ${cost} Rating −1, for good.`;
  }
  use.after = Object.fromEntries(ids.map((pid) => [pid, snap(party[pid])]));
  return { ok: true, rule, item: taken, text, use, cost };
}

// The GM undoes a use: the item comes back and the numbers go back.
// Why the GM can't undo this use ("": they can). A Coupon Exploit whose discount is spent (Jason, 2026-12-23).
export function undoBlocked(party, use) {
  const pid = use?.playerId, a = use?.after?.[pid], b = use?.before?.[pid];
  return a?.coupon && !b?.coupon && party?.[pid] && !party[pid].coupon ? "The discount was already used, so it can't be undone." : "";
}
export function undoUse(party, use) {
  if (undoBlocked(party, use)) return false;
  const user = party?.[use?.playerId];
  const other = (pid) => Boolean(use.made?.[pid] && party[pid].created && party[pid].created !== use.made[pid]); // a new character since then
  if (!user || use.undone || other(use.playerId)) return false;
  for (const [pid, s] of Object.entries(use.before || {})) {
    if (!party[pid] || other(pid)) continue;
    if (use.after?.[pid]) putBack(party[pid], s, use.after[pid]); else restore(party[pid], s); // uses from before 2026-12-23 have no "after"
  }
  const items = (user.items ||= []);
  if (use.charge) {
    const have = items.find((i) => useKey(i) === use.key && i.charges != null);
    if (have) have.charges += 1; else items.push({ ...use.item, charges: 1 });
  } else if (use.single) {
    const have = !use.item.fake && !use.item.blackMarket && items.find((i) => useKey(i) === use.key && !i.uid);
    if (have) have.amount = (have.amount || 1) + 1; else items.push({ ...use.item });
  }
  use.undone = true;
  return true;
}

// Rest recharges the Defibrillator (3 charges each).
export function rechargeItems(c) {
  for (const i of c?.items || []) if (i.catalogId === "cm-defib") i.charges = DEFIB_CHARGES * (i.amount || 1);
}
