// The GM's campaign setup (Jason, 2026-11-30): answered once, the first time
// a room is created, and locked after that ("The GM cannot change these
// after they are set, because they directly affect character creation").
//
// setup = {
//   backstory: "mandatory" | "optional" | "unused",
//   races: [playable Races players may choose],
//   meetup: "debt" | "blackmarket" | "agency" | "corporate" | "kizmet",
//   org (the organization behind it: Jail Break, Vector Finders, Cart Mart...),
//   recruiter, location, date ("YYYY-MM-DD", session 1), time ("HH:MM"),
//   karma, gear: [Tier 1 Cart Mart ids], xp, reverence,
//   locked: true,
// }
import { PLAYABLE_RACES, raceName } from "./creation.js";
import { CATALOG, catalogItem, deliverDue, hasGameUse } from "./shop.js";
import { tierOf } from "./weaponlottery.js";
import { CREDIT_START, clampCredit, newNetwork } from "./network.js";

// Debt / Debt Jail Extraction campaigns (Jason, 2026-12-15): "debt prison background option should lower starting
// credit score by about 500 points". 720 − 500 stops at the 300 floor (Jason: "300 (the floor)").
export const DEBT_JAIL_CREDIT_DROP = 500;

export const setupKey = (code) => `vector.setup.${code}`;
export const BACKSTORY_MODES = [
  { id: "mandatory", label: "Mandatory", text: "Every player answers the backstory questions." },
  { id: "optional", label: "Optional", text: "Each player can answer them or skip them." },
  { id: "unused", label: "Unused", text: "No backstory questions: players pick 4 Skills." },
];
export const MEETUPS = [
  { id: "debt", label: "Debt / Debt Jail Extraction", text: "Every character has been crushed by the financial system, through an injury bill, a Vector Score that shot up, a scam or a \"bank error\". Each is serving out their debt as unpaid corporate labor. The recruiter organizes a jailbreak and gets them out. A desperate start: the characters owe someone, and they know it." },
  { id: "blackmarket", label: "Black Market / Rogue Vectors", text: "An underground Vector Squad is forming, off the books and off the Network. Each character is recruited quietly, through a strange flier, a stranger who knows too much, or a friend of a friend. A secretive start: nobody official knows this group exists." },
  { id: "agency", label: "Recruitment Agency", text: "A staffing agency is hiring Vectors, and each character signs up, gets flagged or gets referred. The most \"normal\" start: a job, a contract and a first day." },
  { id: "corporate", label: "Corporate Espionage", text: "A corporation is quietly building a new department staffed with Vectors. Each character is headhunted, trialed or trapped by the small print. A corporate start: good pay, and the uneasy sense that someone owns you." },
  { id: "kizmet", label: "Network Kizmet", text: "The Network app itself is recruiting Vectors for a long-term algorithm. Its AI brings each character in through a challenge, a match, a spike in their ranking or an appointment they never booked. An eerie start: nobody's sure what the app wants." },
];
// The organization behind each start, as the GM is asked for it.
export const ORG_QUESTION = {
  debt: "Name the group behind the jailbreak.",
  blackmarket: "Name the rogue Vector group.",
  agency: "Name the recruitment agency.",
  corporate: "Name the corporation starting a Vector division.",
  kizmet: "Name the Network AI's source.",
};
export const ORG_EXAMPLE = { debt: "e.g. Jail Break", blackmarket: "e.g. Underground Hackers", agency: "e.g. Vector Finders", corporate: "e.g. Cart Mart", kizmet: "e.g. Algorithm #49998" };
export const DEFAULT_SESSION_DATE = "2081-01-01";
export const DEFAULT_SESSION_TIME = "20:00";
export const SETUP_LIMITS = { karma: 999999, xp: 9999, reverence: 10, text: 40 };

// Starting gear: Tier 1 Cart Mart items only (Jason: "Limit Starting Gear
// ticks to Tier 1 Cart Mart items only"): up to 200 Karma, no Mechs, and
// only things with a use in the game (Jason: "eliminate all items that don't
// have game mechanics, like books and stuff").
export const startingGearItems = () => CATALOG.filter((i) => !i.blackMarket && !i.mech && !i.medical && hasGameUse(i) && tierOf(i.price) === 1);

export function newSetup() {
  return {
    backstory: "mandatory", races: [...PLAYABLE_RACES], meetup: null, org: "", recruiter: "", location: "",
    date: DEFAULT_SESSION_DATE, time: DEFAULT_SESSION_TIME, karma: 0, gear: [], xp: 0, reverence: 0, locked: false,
  };
}
// Rooms made before the setup existed, and the Newbie Room: creation as before.
export const classicSetup = () => ({ ...newSetup(), backstory: "unused", locked: true, classic: true });

const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
const text = (v) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, SETUP_LIMITS.text);
function cleanDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return DEFAULT_SESSION_DATE;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && +m[1] >= 1900 && +m[1] <= 9999 ? iso : DEFAULT_SESSION_DATE;
}
export function cleanSetup(raw) {
  if (!raw || typeof raw !== "object") return null;
  const s = newSetup();
  if (BACKSTORY_MODES.some((m) => m.id === raw.backstory)) s.backstory = raw.backstory;
  if (Array.isArray(raw.races)) { const saved = raw.races.map(raceName); s.races = PLAYABLE_RACES.filter((r) => saved.includes(r)); }
  if (MEETUPS.some((m) => m.id === raw.meetup)) s.meetup = raw.meetup;
  s.recruiter = text(raw.recruiter);
  s.org = text(raw.org);
  s.location = text(raw.location);
  s.date = cleanDate(raw.date);
  s.time = /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? raw.time : DEFAULT_SESSION_TIME;
  s.karma = int(raw.karma, SETUP_LIMITS.karma);
  s.xp = int(raw.xp, SETUP_LIMITS.xp);
  s.reverence = int(raw.reverence, SETUP_LIMITS.reverence);
  const allowed = new Set(startingGearItems().map((i) => i.id));
  s.gear = Array.isArray(raw.gear) ? [...new Set(raw.gear)].filter((id) => allowed.has(id)).slice(0, 40) : [];
  s.locked = raw.locked === true;
  if (raw.classic) s.classic = true;
  return s;
}
// What's missing before the GM can confirm, or null.
export function setupError(s) {
  if (!s) return "Nothing set up yet.";
  if (!s.races.length) return "Allow at least one Race.";
  if (s.backstory !== "unused") {
    if (!s.meetup) return "Choose how the party meets.";
    if (!s.org) return ORG_QUESTION[s.meetup];
    if (!s.recruiter) return s.meetup === "kizmet" ? "Name the app's AI." : "Name the recruiter.";
    if (!s.location) return "Where is the first meeting?";
  }
  return null;
}

// A new character's starting Karma, XP, Reverence, gear and (Debt Jail) Credit Score.
export function applyStart(character, setup) {
  if (!setup) return character;
  if (setup.meetup === "debt") {
    character.network ||= newNetwork();
    character.network.creditScore = clampCredit(CREDIT_START - DEBT_JAIL_CREDIT_DROP);
  }
  if (setup.karma) character.karma = (character.karma || 0) + setup.karma;
  if (setup.xp) character.xp = (character.xp || 0) + setup.xp;
  if (setup.reverence) { character.reverence = Math.min(10, setup.reverence); character.reverenceUnlocked = true; }
  const lines = (setup.gear || []).map((id) => catalogItem(id)).filter(Boolean)
    .map((item) => ({ id: item.id, name: item.name, qty: 1, color: item.colors?.[0] || null }));
  if (lines.length) {
    (character.orders ||= []).push({ id: "starting-gear", lines, placedAt: 0, arriveAt: 0 });
    deliverDue(character, 0);
  }
  return character;
}
