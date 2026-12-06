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
// Fights: items are used between fights for now*.
import { CONFIG } from "./config.js";
import { clampScore } from "./network.js";
import { bmDealer } from "./blackmarket.js";

export const DEFIB_CHARGES = 3;
export const COUPON_DISCOUNT = 0.85;

const fullHp = (t) => { t.hp = { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks }; };
const roleplay = (text, extra = {}) => ({ kind: "roleplay", single: true, effect: () => text, ...extra });

// Keyed by Cart Mart catalog id, or "bm:" + Black Market id.
export const ITEM_USES = {
  "cm-first-aid": { kind: "auto", single: true, target: "ally", timing: "1.5 / 4 / 1.5",
    apply: ({ target }) => { fullHp(target); return `${target.name}: Stability and Core back to full.`; } },
  "cm-defib": { kind: "auto", charges: DEFIB_CHARGES, target: "downed", timing: "2 / 3 / 2",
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
    apply: ({ user, session }) => { user.coupon = true; user.couponSession = session; return "The next Cart Mart order costs 85% less Karma."; } },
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
  "bm:drone-jammer": roleplay("Every enemy drone within 10 hexes loses its signal for 30 s."),
};
export const useKey = (item) => (item?.blackMarket ? `bm:${item.blackMarket}` : item?.catalogId || "");
export const useRule = (item) => ITEM_USES[useKey(item)] || null;
export const usable = (item) => Boolean(useRule(item)) && (item.charges == null || item.charges > 0);

// Who can it be used on? party = { pid: character }.
export function useTargets(rule, party, userId) {
  const list = Object.entries(party || {}).filter(([, c]) => c && !c.deceased);
  if (rule.target === "ally") return list.map(([pid, c]) => ({ id: pid, name: pid === userId ? "Yourself" : c.name }));
  if (rule.target === "downed") return list.filter(([, c]) => (c.hp?.core ?? 1) <= 0).map(([pid, c]) => ({ id: pid, name: pid === userId ? "Yourself" : c.name }));
  return [];
}

// The numbers a use can change, for Undo.
const snap = (c) => JSON.parse(JSON.stringify({ hp: c.hp, network: c.network ? { vectorScore: c.network.vectorScore } : null, bm: c.bm ? { known: c.bm.known || {} } : null, coupon: c.coupon || false, couponSession: c.couponSession ?? null }));
function restore(c, s) {
  if (s.hp) c.hp = s.hp;
  if (s.network && c.network) c.network.vectorScore = s.network.vectorScore;
  if (s.bm && c.bm) c.bm.known = s.bm.known;
  if (s.coupon) c.coupon = true; else delete c.coupon;
  if (s.couponSession != null) c.couponSession = s.couponSession; else delete c.couponSession;
}

// A player uses c.items[index]. ctx = { party: { pid: c }, userId, index, name,
// target (a pid), choice (up/down, a name, a dealer), session, online, rng }.
// Returns { ok, error } or { ok, rule, item, text, counterfeit, use } where use
// is what the GM's Inbox keeps for Undo.
export function useItem({ party, userId, index, name, target = null, choice = null, session = 0, online = [], rng = Math.random }) {
  const user = party?.[userId];
  if (!user) return { ok: false, error: "Make a character first." };
  const item = user.items?.[index];
  if (!item || (name && item.name !== name)) return { ok: false, error: "That item isn't there any more." };
  const rule = useRule(item);
  if (!rule) return { ok: false, error: `${item.name} isn't something you use.` };
  if (item.charges != null && item.charges <= 0) return { ok: false, error: `${item.name} has no charges left.` };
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
  const use = { playerId: userId, key: useKey(item), item: taken, before, charge: item.charges != null, single: item.charges == null && rule.single !== false };
  if (item.fake) {
    // A fake does nothing. Even a reusable fake is useless from now on.
    if (rule.single === false && item.charges == null) user.items.splice(user.items.indexOf(item), 1);
    return { ok: true, rule, item: taken, counterfeit: true, text: `${item.name} was counterfeit: nothing happened.`, use: { ...use, single: true } };
  }
  const ctx = { user, target: who, choice, session, rng };
  const text = rule.apply ? rule.apply(ctx) : rule.effect(ctx);
  return { ok: true, rule, item: taken, text, use };
}

// The GM undoes a use: the item comes back and the numbers go back.
export function undoUse(party, use) {
  const user = party?.[use?.playerId];
  if (!user || use.undone) return false;
  for (const [pid, s] of Object.entries(use.before || {})) if (party[pid]) restore(party[pid], s);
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
