// A character's Record (Jason, 2026-12-23; the Stats view on the home screen): Takedowns, Biggest hit and Critical
// successes over the whole campaign, on character.record = { downs, hit, crits, own }. own: Milestones of this
// character's alone (Superior Reverence, a Keyword's, the GM's); the party's are milestonesSeen, XP is xpSpent.
// A fight counts in combat.state.tally (plain data, by character), and the GM's computer moves it into the roster.
// record.fight remembers what this same fight already put there, so moving it twice, a GM refresh or Reset Combat
// never counts anything double.
const MAX = 1e9;
const whole = (v) => { const n = Math.floor(Number(v)); return n > 0 ? Math.min(n, MAX) : 0; }; // (NaN > 0 is false)

// Whose count: a new character in the same seat starts its own.
export const tallyKey = (c) => String(c?.created || c?.name || "");
const mine = (state, c) => ((state.tally ||= {})[tallyKey(c)] ||= { downs: 0, hit: 0, crits: 0 });
export function tallyDown(state, by) { if (by?.team === "pc") mine(state, by).downs++; }
export function tallyCrit(state, by) { if (by?.team === "pc") mine(state, by).crits++; }
export function tallyHit(state, by, amount) {
  if (by?.team !== "pc" || !(amount > 0)) return;
  const t = mine(state, by);
  t.hit = Math.max(t.hit, whole(amount));
}

export function cleanRecord(raw) {
  const out = {};
  for (const k of ["downs", "hit", "crits", "own"]) if (whole(raw?.[k])) out[k] = whole(raw[k]);
  return Object.keys(out).length ? out : null;
}
export const addRecord = (c, k, n = 1) => { c.record = { ...c.record, [k]: whole((c.record?.[k] || 0) + n) }; };

// This fight's tally into the roster's character (rc), any number of times.
export function recordFight(rc, tally, fight) {
  if (!tally && rc.record?.fight?.id !== fight) return;
  const t = tally || {}, r = { ...rc.record };
  const was = r.fight?.id === fight ? r.fight : { id: fight, downs: 0, crits: 0, hit: r.hit || 0 }; // hit: the best before this fight
  r.downs = whole((r.downs || 0) + (t.downs || 0) - was.downs);
  r.crits = whole((r.crits || 0) + (t.crits || 0) - was.crits);
  r.hit = Math.max(was.hit, t.hit || 0);
  r.fight = { id: fight, downs: t.downs || 0, crits: t.crits || 0, hit: was.hit };
  rc.record = r;
}

// Death saves they lived through (the one that failed is counted in deathSaves too).
export const deathsCheated = (c) => Math.max(0, whole(c?.deathSaves) - (c?.deceased && c.diedHow !== "instant" ? 1 : 0));
export const totalMilestones = (c) => whole(c?.milestonesSeen) + whole(c?.record?.own);
