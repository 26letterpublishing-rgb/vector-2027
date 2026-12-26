// The Magic 8 Ball (Jason, 2026-12-24): "Once per session you can click on your Magic 8 Ball in your Abilities tab. It will
// start a new animation of the 8 ball being shook, and rotate to it's backside, showing 1 of 8 awards. These awards would
// last the remainder of the session." Pure rules, no DOM; the show is ui/magic8.js, the room's side is net/lobby.js.
//
// A lasting award sits on every living PC as c.eight = { key: true }, so each rule only has to ask its own character:
//   visions 1 · reverence 2 · milestones 3 · amp 5 · rolls 7 · market 8. (4 and 6 are given once.)
// The room (the GM's computer) keeps { on, nextMilestone, due } and Begin Session clears it.
import { withMarsAmp } from "./planets.js"; // Mars
import { withMoonAmp } from "./moon.js"; // Full Moon
export const MAGIC_8 = "magic-8-ball";
export const EIGHT = { nul: 20, score: 100, sides: 8, xp: 10, gold: 25, karma: 100, yomi: 20, amp: 2, rolls: 5, milestoneMs: 30 * 60000, revealMs: 6500 };
// word: on the die in the window; text: the award.
export const EIGHT_AWARDS = [
  { n: 1, key: "visions", word: "VISIONS", text: "For the whole party, every hallucination also gives +10 XP." },
  { n: 2, key: "reverence", word: "REVERENCE", text: "Everyone in the party pays half for anything that costs Reverence, and earns double." },
  { n: 3, key: "milestones", word: "MILESTONES", text: "The party completes a new Milestone every 30 minutes." },
  { n: 4, key: null, word: "+25 XP", text: "Every player gets +25 XP.", gifts: [["XP", EIGHT.gold]] },
  { n: 5, key: "amp", word: "×2 AMP", text: "Every player gets a ×2 Amp." },
  { n: 6, key: null, word: "RICHES", text: "Every player gets +100 Karma and +20 Yomi.", gifts: [["Karma", EIGHT.karma], ["Yomi", EIGHT.yomi]] },
  { n: 7, key: "rolls", word: "+5 ROLLS", text: "Every player gets +5 to every roll except damage." },
  { n: 8, key: "market", word: "HONEST DEALS", text: "The Black Market lists every item it can, and every deal is an honest one." },
];
export const eightAward = (n) => EIGHT_AWARDS.find((a) => a.n === n) || null;
export const eightOn = (c, key) => Boolean(c?.eight?.[key]);
// The lasting awards a character has now, for their Abilities tab.
export const eightActive = (c) => EIGHT_AWARDS.filter((a) => a.key && eightOn(c, a.key));

// Award 2: costs are halved, rounded up (Jason: a cost of 1 stays 1); whatever is awarded is doubled.
export const revCost = (c, cost) => (eightOn(c, "reverence") ? Math.ceil(cost / 2) : cost);
export const revGain = (c, n) => (eightOn(c, "reverence") ? n * 2 : n);
// Award 7: +5 on checks, To-Hit, and Dodge, never damage (Jason).
export const eightRoll = (c) => (eightOn(c, "rolls") ? EIGHT.rolls : 0);
// The 11 Ball: Amp ×1.1 for the whole party (engine/poolballs.js; its owner has it outside a room too).
const withElevenAmp = (c, own) => (c?.poolParty?.amp || (c?.abilities || []).some((a) => (a.id || a.name) === "pool-11")
  ? { ...own, amp: Math.round((own.amp || 1) * 1.1 * 10000) / 10000, ampName: [own.ampName, "11 Ball"].filter(Boolean).join(" · ") } : own);
// Award 5: a ×2 Amp, multiplied with the hit's other Amps. own: { amp, ampName } or {}.
export function withEightAmp(c, own = {}) {
  own = withMoonAmp(c, withMarsAmp(c, withElevenAmp(c, own)));
  if (!eightOn(c, "amp")) return own;
  return { ...own, amp: Math.round((own.amp || 1) * EIGHT.amp * 10000) / 10000, ampName: [own.ampName, "Magic 8 Ball"].filter(Boolean).join(" · ") };
}

// ---- The room's side ----
export function cleanEightRoom(raw) {
  const r = raw && typeof raw === "object" ? raw : {}, on = {};
  for (const a of EIGHT_AWARDS) if (a.key && r.on?.[a.key]) on[a.key] = true;
  const next = Number(r.nextMilestone);
  const due = (Array.isArray(r.due) ? r.due : []).filter((d) => d && eightAward(d.n)).map((d) => ({ n: d.n, by: String(d.by || ""), at: Number(d.at) || 0 }));
  return { on, nextMilestone: on.milestones && Number.isFinite(next) ? next : null, due };
}
// Every living PC carries the room's awards, whoever joins late too. Returns true if anyone changed.
export function spreadEight(characters, on) {
  const want = Object.keys(on).length ? on : null;
  let changed = false;
  for (const c of Object.values(characters)) {
    const to = c.deceased ? null : want;
    if (JSON.stringify(c.eight || null) === JSON.stringify(to)) continue;
    c.eight = to && { ...to };
    changed = true;
  }
  return changed;
}
