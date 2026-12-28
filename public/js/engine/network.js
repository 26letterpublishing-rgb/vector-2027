// The Network Profile (The Network Deep Dive r11262026, "NETWORK STATS/
// DESCRIPTION UPDATE 11-26-2026", plus Jason's answers on 2026-11-28).
//
// Vector Score. It COUNTS UP (Jason, 2026-12-01: "literally the only thing changing
// is the direction of the numbers"): every number below is 100 minus the old one.
// PCs start at 35%; civilians sit at 5-15%; above 60% a character is an anomaly
// ("Vector"). The GM raises it 3-5% each session. As it rises the profile glitches,
// and the hidden influence ratings "bleed through":
//   50% and below  ratings hidden
//   50% → 70%      lines of moving gibberish appear one by one (all five by 70%)
//   above 75%      the five meters show; their meaning is glitchy and encoded,
//                  decoding and calming down as the score rises
//   90% and up     meters plus the meaning in plain words, no glitches
// The range is 0% to 200% (it used to run from 100% down to -100%).
// Inside this file the rules still run on the old, counting-down numbers:
// each function turns the score around first (down = 100 - score), so they
// behave exactly as before.
// The ratings (0 = no influence, 10 = one or more Networks actively sabotaging
// that part of your life) are set by the GM in secret. Elimination is a secret
// sixth rating set only by black-market Networks: it bleeds through only if
// it is above 0.
//
// Black-box rule: never show a Network's objective or plan. These ratings are
// what the Network does to *you*, which the player may learn.

// The numbers players and the GM see (counting up)
export const DEFAULT_VECTOR_SCORE = 35;
export const SCORE_MIN = 0;
export const SCORE_MAX = 200;
export const ANOMALY_ABOVE = 60;    // an anomaly, a "Vector"
export const GIBBERISH_FROM = 50;   // unreadable data lines appear one by one above this...
export const GIBBERISH_FULL = 70;   // ...until all five show (Jason, 2026-11-28)
export const SLIDERS_FROM = 75;     // the meters appear above this (Jason: around 75%)
export const CLEAR_AT = 90;         // influence text fully readable, no glitches, from here up (Jason, 2026-11-30)
export const TRUE_VALUES_AT = 82;   // the meters show random levels below here, then the true ratings (Jason, 2026-11-30)
export const SESSION_RISE = [3, 5]; // % gained each session
// The old, counting-down numbers the rules below were written in
const down = (score) => 100 - score;
const OLD = { GIBBERISH_FROM: 50, GIBBERISH_FULL: 30, SLIDERS_BELOW: 25, CLEAR_AT: 10 };

export const NETWORK_STATS = [
  { key: "finance", short: "F", label: "Finance" },
  { key: "punctuality", short: "P", label: "Punctuality" },
  { key: "criminality", short: "C", label: "Criminality" },
  { key: "observation", short: "O", label: "Observation" },
  { key: "reputation", short: "R", label: "Reputation" },
];
export const ELIMINATION = { key: "elimination", short: "E", label: "Elimination" };

// What each rating means, by band (0 | 1-3 | 4-6 | 7-9 | 10). Drafts for Jason
// to review; Punctuality 1-3 is his own example.
export const MEANINGS = {
  finance: [
    "NO NETWORK IS ALTERING THIS INDIVIDUAL'S FINANCES",
    "AT LEAST ONE NETWORK IS NUDGING THIS INDIVIDUAL'S PRICES AND PURCHASES",
    "NETWORKS ARE ACTIVELY DRAINING THIS INDIVIDUAL'S KARMA AND INCOME",
    "MULTIPLE NETWORKS ARE WORKING TO BANKRUPT THIS INDIVIDUAL",
    "NETWORK USERS ARE ACTIVELY HACKING THIS INDIVIDUAL'S KARMA AND DESTROYING THEIR HIGH VALUE ASSETS",
  ],
  punctuality: [
    "NO NETWORK IS ALTERING THIS INDIVIDUAL'S SCHEDULE",
    "AT LEAST ONE NETWORK IS ACTIVELY TRYING TO SLOW DOWN THIS INDIVIDUAL'S PROGRESS IN DAILY LIFE",
    "NETWORKS ARE REROUTING THIS INDIVIDUAL'S TRAVEL AND DISRUPTING THEIR SCHEDULE",
    "MULTIPLE NETWORKS ARE BLOCKING THIS INDIVIDUAL'S ROUTES SO THEY MISS WHAT MATTERS",
    "NETWORKS ARE SABOTAGING EVERY SCHEDULE, ROUTE AND MOVEMENT THIS INDIVIDUAL MAKES",
  ],
  criminality: [
    "NO NETWORK IS ALTERING THIS INDIVIDUAL'S CRIMINAL RECORD",
    "AT LEAST ONE NETWORK HAS FLAGGED THIS INDIVIDUAL FOR MINOR OFFENSES",
    "NETWORKS ARE PLANTING SUSPICION AND REPORTING THIS INDIVIDUAL TO AUTHORITIES",
    "MULTIPLE NETWORKS ARE BUILDING A CRIMINAL RECORD AROUND THIS INDIVIDUAL",
    "NETWORKS ARE ACTIVELY FRAMING THIS INDIVIDUAL FOR SERIOUS CRIMES",
  ],
  observation: [
    "NO NETWORK IS WATCHING THIS INDIVIDUAL MORE THAN USUAL",
    "AT LEAST ONE NETWORK IS LOGGING THIS INDIVIDUAL'S MOVEMENTS",
    "NETWORKS ARE ASSIGNING PEOPLE TO WATCH AND REPORT ON THIS INDIVIDUAL",
    "MULTIPLE NETWORKS ARE TRACKING THIS INDIVIDUAL AROUND THE CLOCK",
    "THIS INDIVIDUAL IS UNDER CONSTANT, COORDINATED NETWORK SURVEILLANCE",
  ],
  reputation: [
    "NO NETWORK IS ALTERING THIS INDIVIDUAL'S REPUTATION",
    "AT LEAST ONE NETWORK IS SPREADING DOUBT ABOUT THIS INDIVIDUAL",
    "NETWORKS ARE DAMAGING THIS INDIVIDUAL'S NAME WITH EMPLOYERS AND CONTACTS",
    "MULTIPLE NETWORKS ARE TURNING THIS INDIVIDUAL'S CIRCLE AGAINST THEM",
    "NETWORKS ARE ACTIVELY DESTROYING THIS INDIVIDUAL'S CREDIBILITY EVERYWHERE",
  ],
  elimination: [
    "NO KARMA AWARD IS OFFERED FOR THIS INDIVIDUAL'S DEATH",
    "A BLACK MARKET NETWORK HAS POSTED A SMALL KARMA AWARD FOR THIS INDIVIDUAL'S DEATH",
    "A GROWING KARMA AWARD IS OFFERED FOR THIS INDIVIDUAL'S DEATH",
    "SEVERAL BLACK MARKET NETWORKS ARE PAYING FOR THIS INDIVIDUAL'S DEATH",
    "A VERY LARGE KARMA AWARD IS OFFERED TO WHOEVER KILLS THIS INDIVIDUAL",
  ],
};

const band = (rating) => (rating <= 0 ? 0 : rating >= 10 ? 4 : rating <= 3 ? 1 : rating <= 6 ? 2 : 3);
export function meaningOf(key, rating) {
  return MEANINGS[key]?.[band(rating)] || "";
}

// ---------------------------------------------------------------- seeds ---
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------- reveal and styling ---
export function revealStage(up) {
  const score = down(up);
  if (score <= OLD.CLEAR_AT) return "plain";
  if (score < OLD.SLIDERS_BELOW) return "sliders";
  if (score < OLD.GIBBERISH_FROM) return "gibberish";
  return "hidden";
}

// How many unreadable-data lines show: the first just above 50%, then one
// more every 5%, all five at 70%.
export function gibberishLines(up) {
  const score = down(up);
  if (score >= OLD.GIBBERISH_FROM) return 0;
  const step = (OLD.GIBBERISH_FROM - OLD.GIBBERISH_FULL) / (NETWORK_STATS.length - 1);
  return Math.min(NETWORK_STATS.length, Math.floor((OLD.GIBBERISH_FROM - score) / step) + 1);
}

// How much of an encoded meaning reads as plain words: none at 75%, rising
// steadily to all of it at 90%.
export function decodeFraction(up) {
  const score = down(up);
  if (score <= OLD.CLEAR_AT) return 1;
  if (score >= OLD.SLIDERS_BELOW) return 0;
  return (OLD.SLIDERS_BELOW - score) / (OLD.SLIDERS_BELOW - OLD.CLEAR_AT);
}

const mix = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// The profile's ink: green, drifting to pink as it degrades.
export const inkColor = (degrade) => mix("#4ade80", "#ff5fd2", clamp01(degrade));

// How glitchy the main profile is (name, ID fields, score number), 0-1.
// Jason, 2026-11-28: at 41% glitches are rare, about one quick glitch every
// 30 seconds, building slowly to the 65% level; above 65% it keeps growing
// steadily. (Written below in the old numbers: 59% and 35%.) The profile has 12 glitchable pieces, each checked every 0.11 s
// with a chance of level × 0.3, so a level of 0.00102 is ~1 glitch per 30 s.
export const GLITCH_START = 41; // counting up
const OLD_GLITCH_START = 59;
const GLITCH_AT_35 = 10 / 55;
const GLITCH_AT_59 = (1 / 30) * 0.11 / (12 * 0.3);
export function profileGlitch(up) {
  const score = down(up);
  if (score > OLD_GLITCH_START) return 0;
  if (score >= 35) {
    // Grows by the same factor every point, so the build-up feels even.
    return GLITCH_AT_59 * (GLITCH_AT_35 / GLITCH_AT_59) ** ((OLD_GLITCH_START - score) / (OLD_GLITCH_START - 35));
  }
  return clamp01((45 - score) / 55);
}

// Everything changes a little with every point, from 35% to 100% and beyond:
//   colour    yellow (35%) → orange (60%) → red (85% and above)
//   pulse     from 50% a slow red glow, speeding up gradually as it rises;
//             a fast (but soft) flash only above 99%
//   glitch    the profile's letters and numbers: from 41% (about one every
//             30 s), building slowly to 65%, then growing steadily
//   infGlitch the leaked influence data: full when the meters appear (75%),
//             calming to none at 90%
//   degrade   pink tint, 8-bit thumbprint, grid: creeps in from 75%,
//             complete at 110%
// (The code below is in the old numbers.)
export function scoreLook(up) {
  const score = down(up);
  const YELLOW = "#f2c94c", ORANGE = "#fb923c", RED = "#ff3b3b";
  const color = score >= 65 ? YELLOW : score >= 40 ? mix(YELLOW, ORANGE, (65 - score) / 25) : score > 15 ? mix(ORANGE, RED, (40 - score) / 25) : RED;
  let pulse = 0; // seconds per beat; 0 = steady
  if (score < 50) pulse = score < 1 ? 0.5 : 0.9 + ((score - 1) / 49) * 2.3;
  const glitch = profileGlitch(up);
  const infGlitch = score < OLD.SLIDERS_BELOW ? clamp01((score - OLD.CLEAR_AT) / (OLD.SLIDERS_BELOW - OLD.CLEAR_AT)) : 0;
  const degrade = score < OLD.SLIDERS_BELOW ? clamp01((OLD.SLIDERS_BELOW - score) / 35) : 0;
  return { color, pulse, glitch, infGlitch, degrade, flashing: score < 1 };
}

// How readable the meters' text is (labels and meanings): 0 at 75% (every
// character scrambled), 1 at 90% (Jason, 2026-11-30).
export function textClarity(up) {
  const score = down(up);
  if (score <= OLD.CLEAR_AT) return 1;
  if (score >= OLD.SLIDERS_BELOW) return 0;
  return (OLD.SLIDERS_BELOW - score) / (OLD.SLIDERS_BELOW - OLD.CLEAR_AT);
}
// Characters that look like the real ones ("similar characters").
const LOOKALIKE = {
  a: "@4αà", b: "68ß", c: "(¢ç", d: "ð∂", e: "3€ε", f: "ƒ", g: "96", h: "#ħ", i: "1!|í", j: "ʝ", k: "κ", l: "1|ℓ", m: "ʍ", n: "ηñ", o: "0°ø", p: "ρþ", q: "9", r: "®я", s: "5$§", t: "7+†", u: "µυ", v: "ν", w: "ω", x: "×χ", y: "¥γ", z: "2ž",
};
// Scramble text for a clarity (0-1): each character is junk, then a look-alike,
// then itself as clarity rises. Stable for a seed, so it doesn't flicker.
export function scrambleText(text, clarity, seed = 1) {
  if (clarity >= 1) return text;
  const random = rng(seed);
  const band = Math.min(clarity, 1 - clarity); // look-alikes peak half way
  return [...String(text)].map((ch) => {
    const r = random();
    if (ch === " ") return ch;
    if (r < clarity - band / 2) return ch;
    const look = LOOKALIKE[ch.toLowerCase()];
    if (r < clarity + band / 2 && look) { const k = look[Math.floor(random() * look.length)]; return ch === ch.toUpperCase() ? k.toUpperCase() : k; }
    return JUNK[Math.floor(random() * JUNK.length)];
  }).join("");
}

// ------------------------------------------------------------- gibberish ---
const JUNK = "@#$%&*+=<>/\\|_~^01!?ΔΣΞΨλµ§¤░▒▓";
export function junk(length, random = Math.random) {
  let s = "";
  for (let i = 0; i < length; i += 1) s += JUNK[Math.floor(random() * JUNK.length)];
  return s;
}

// Encode a meaning the way the Network logs it, e.g. Jason's example
// "@t_OWAST_1_netWk_Z_ACVL+TRNG2_SlO_V_TRGT_INDVIV_Progress_=Day".
// `decoded` (0-1) is the share of words shown plainly. Stable per seed, so a
// given rating always encodes the same way.
export function encodeMeaning(text, seed, decoded = 0) {
  const random = rng(seed);
  const words = text.split(/\s+/).filter(Boolean);
  const order = words.map((_, i) => ({ i, r: random() })).sort((a, b) => a.r - b.r).map((o) => o.i);
  const plainCount = Math.round(words.length * clamp01(decoded));
  const plain = new Set(order.slice(0, plainCount));
  const out = words.map((word, i) => {
    if (plain.has(i)) return word;
    const w = word.replace(/[^A-Z0-9]/gi, "");
    const r = random();
    let code;
    if (r < 0.3) code = w[0] + w.slice(1).replace(/[AEIOU]/g, "");          // drop vowels
    else if (r < 0.5) code = w.slice(0, Math.max(2, Math.ceil(w.length * 0.6))); // truncate
    else if (r < 0.65) code = w[0] + w.slice(1).toLowerCase();             // case shift
    else if (r < 0.8) code = w.replace(/O/g, "0").replace(/I/g, "1").replace(/E/g, "3"); // leet
    else code = w.length > 3 ? w.slice(0, 2).toLowerCase() + w.slice(2) : w;
    if (random() < 0.18) code += Math.floor(random() * 10);
    return code;
  });
  return out.reduce((acc, word, i) => {
    if (i === 0) return (random() < 0.5 && !plain.has(0) ? "@" : "") + word;
    const sep = plain.has(i) && plain.has(i - 1) ? " " : ["_", "_", "_", "+", "_=", "_Z_"][Math.floor(random() * 6)];
    return acc + sep + word;
  }, "");
}

// ---------------------------------------------------------- Credit Score ---
// Mostly flavor (Jason, 2026-11-28): starts at 720 and wanders up and down
// each session (when the GM presses New session). Network Finance and
// Reputation drag it down; a big unspent Karma balance pushes it up.
// Real-world range, 300-850.
export const CREDIT_START = 720;
export const CREDIT_RANGE = [300, 850];
export const CREDIT_WOBBLE = 18;          // plain luck: -18 .. +18 a session
export const CREDIT_DRAG_PER_POINT = 2.5; // per point of Finance + Reputation (both 10: -50)
export const CREDIT_KARMA_MAX = 30;       // most unspent Karma can add in a session

export function clampCredit(v) {
  const [lo, hi] = CREDIT_RANGE;
  return Math.max(lo, Math.min(hi, Math.round(Number(v) || CREDIT_START)));
}

// Karma's lift: grows quickly at first, then levels off (1 → +6, 3 → +12,
// 7 → +18, 15 → +24, 31+ → +30).
export function creditKarmaLift(karma) {
  return Math.min(CREDIT_KARMA_MAX, Math.round(6 * Math.log2(1 + Math.max(0, Number(karma) || 0))));
}

// One session's change. Returns the change (also kept as network.creditChange).
export function creditTick(network, karma = 0, random = Math.random) {
  const luck = Math.round((random() * 2 - 1) * CREDIT_WOBBLE);
  const drag = ((network.ratings?.finance || 0) + (network.ratings?.reputation || 0)) * CREDIT_DRAG_PER_POINT;
  const before = clampCredit(network.creditScore ?? CREDIT_START);
  network.creditScore = clampCredit(before + luck - drag + creditKarmaLift(karma));
  network.creditChange = network.creditScore - before;
  return network.creditChange;
}

// Band names for the profile (no red: red is for game-wide pauses).
export function creditBand(score) {
  if (score >= 800) return { label: "Exceptional", color: "#4ade80" };
  if (score >= 740) return { label: "Very good", color: "#86efac" };
  if (score >= 670) return { label: "Good", color: "#d9f99d" };
  if (score >= 580) return { label: "Fair", color: "#facc15" };
  return { label: "Poor", color: "#ff3fa4" };
}

// ------------------------------------------------------------- the data ---
export function newNetwork() {
  return {
    vectorScore: DEFAULT_VECTOR_SCORE,
    scoreUp: true, // counting up (see the top of this file)
    ratings: Object.fromEntries(NETWORK_STATS.map((s) => [s.key, 0])),
    elimination: 0,
    creditScore: CREDIT_START,
    creditChange: 0,
  };
}

// Saved characters from before the flip (no scoreUp mark): turn their score around once.
export function upgradeNetwork(network) {
  if (!network || network.scoreUp) return network;
  if (network.vectorScore != null) network.vectorScore = clampScore(100 - Number(network.vectorScore));
  network.scoreUp = true;
  return network;
}

export function clampScore(v) {
  return Math.max(SCORE_MIN, Math.min(SCORE_MAX, Math.round(Number(v) || 0)));
}
export function clampRating(v) {
  return Math.max(0, Math.min(10, Math.round(Number(v) || 0)));
}

// The GM's session tick: every PC's Vector Score rises 3-5%.
export function sessionRise(network, random = Math.random) {
  const [lo, hi] = SESSION_RISE;
  const rise = lo + Math.floor(random() * (hi - lo + 1));
  network.vectorScore = clampScore(network.vectorScore + rise);
  return rise;
}

// Every Milestone after a character's fifth (Jason, 2026-12-27) also rolls 1D4 in secret for them:
// 1 nothing, 2-3 +1%, 4 +2%. Nobody is told; the score just moves. Returns what it added.
// Milestones they earned alone count too ("A Milestone a character earns alone will count"). Call it once the
// Milestone is on the character (milestonesSeen, or record.own through addAward).
export const MILESTONE_RISE = { after: 5, byRoll: [0, 1, 1, 2] };
export const milestonesEarned = (c) => (Number(c?.milestonesSeen) || 0) + (Number(c?.record?.own) || 0);
// Chaotic Nature (Chaos Engineer; Jason, 2026-12-27): "Each Milestone gain" 1D6% as well, from the first Milestone after
// they take it*, and each Network Task takes 2% more (engine/networktasks.js).
export const CHAOTIC_NATURE = { id: "ce:chaotic-nature", die: 6, taskDrop: 2 };
export const hasChaoticNature = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === CHAOTIC_NATURE.id);
export function milestoneRise(c, random = Math.random) {
  const network = c?.network;
  if (!network || c.deceased) return 0;
  const rise = (milestonesEarned(c) > MILESTONE_RISE.after ? MILESTONE_RISE.byRoll[Math.floor(random() * 4)] : 0)
    + (hasChaoticNature(c) ? 1 + Math.floor(random() * CHAOTIC_NATURE.die) : 0);
  network.vectorScore = clampScore(network.vectorScore + rise);
  return rise;
}

// What a player's device is sent: hidden ratings stay on the GM's computer
// until the meters appear (above 75%), and Elimination only once it's set.
export function playerNetworkView(network) {
  if (!network) return network;
  // The Credit Score is the character's own (it's on file, not secret).
  const view = { vectorScore: network.vectorScore, creditScore: network.creditScore ?? CREDIT_START, creditChange: network.creditChange || 0 };
  if (network.vectorScore > SLIDERS_FROM) {
    view.ratings = { ...network.ratings };
    if (network.elimination > 0) view.elimination = network.elimination;
  }
  return view;
}

// --------------------------------------------------- Network ID (profile) ---
// Entered in character creation and shown on the Network Profile (Deep Dive
// note: name, aliases, height, weight, eye colour, race, sex, age, blood type,
// birthday, SS#, a thumbprint and a silhouette).
export const ID_FIELDS = [
  { key: "aliases", label: "Aliases", max: 40 },
  { key: "sex", label: "Sex", max: 16 },
  { key: "age", label: "Age", max: 8 },
  { key: "height", label: "Height", max: 12 },
  { key: "weight", label: "Weight", max: 12 },
  { key: "eyes", label: "Eye color", max: 16 },
  { key: "bloodType", label: "Blood type", max: 8 },
  { key: "birthday", label: "Birthday", max: 16 },
  { key: "ssn", label: "SS#", max: 16 },
];
// Network ID portraits (Jason, 2026-12-08: Codex's portraits instead of the drawn silhouettes, "at least 3 choices per
// gender (male, female, other)"; Nordic Flaxen tall and blonde; Draco Prime the Human ones with lizard eyes). Files in
// assets/portraits/<key>.png, with a <key>-ghost.png version for Ghost Eyes. The profile keeps the key in `silhouette`.
const nums = (prefix, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${String(from + i).padStart(2, "0")}`);
export const PORTRAITS = {
  Human: { Male: nums("human-", 1, 6), Female: nums("human-", 7, 12), Other: nums("human-other-", 1, 3) },
  "Draco Prime": { Male: nums("draco-", 1, 6), Female: nums("draco-", 7, 12), Other: nums("draco-other-", 1, 3) },
  "Nordic Flaxen": { Male: nums("nordic-male-", 1, 3), Female: nums("nordic-female-", 1, 3), Other: nums("nordic-other-", 1, 3) },
  Grey: { Male: nums("grey-male-", 1, 3), Female: nums("grey-female-", 1, 3), Other: nums("grey-", 1, 5) },
};
export const ALL_PORTRAITS = Object.values(PORTRAITS).flatMap((bySex) => Object.values(bySex).flat());
// Sex as typed on an older ID ("m", "female"...) → Male, Female or Other; null when blank.
export function sexKey(sex) {
  const t = String(sex ?? "").trim().toLowerCase();
  if (!t) return null;
  return t.startsWith("m") ? "Male" : t.startsWith("f") ? "Female" : "Other";
}
// The portraits to choose from (Jason, 2026-12-15: "Can you make two rows of 5? The androgynous images might be used to
// fill the gaps. And if character is androgynous, you could add male/female mixes"): 10 for each Sex. Your own Sex's
// first, then the androgynous ones, then the other Sex's until there are 10. Other: the androgynous ones, then male and
// female in turn. A Race with fewer than 10 in all (Nordic Flaxen, 9) is topped up with a Human androgynous one ("its
// fine if one option has dark hair"). No Sex: every one of the Race's (and its top-up). *A Race with none of its own
// (the Xithx, NPCs only) uses the Human ones.
export const PORTRAIT_CHOICES = 10;
const portraitTopUp = (race) => (race === "Nordic Flaxen" ? PORTRAITS.Human.Other.slice(0, 1) : []);
export function silhouetteChoices(race, sex = null) {
  const bySex = PORTRAITS[race] || PORTRAITS.Human;
  const k = sexKey(sex);
  if (!k) return [...Object.values(bySex).flat(), ...portraitTopUp(race)];
  const out = [];
  const add = (list) => { for (const p of list) if (out.length < PORTRAIT_CHOICES && !out.includes(p)) out.push(p); };
  if (k === "Other") {
    add(bySex.Other);
    const m = [...bySex.Male], f = [...bySex.Female];
    while (out.length < PORTRAIT_CHOICES && (m.length || f.length)) { if (m.length) add([m.shift()]); if (f.length) add([f.shift()]); }
  } else {
    add(bySex[k]);
    add(bySex.Other);
    add(bySex[k === "Male" ? "Female" : "Male"]);
  }
  add(portraitTopUp(race));
  return out;
}
// The portrait shown for a stored one: kept while it's one of the Race's (a Race change picks a sensible one); an
// older ID's number (the drawn silhouettes, 0-16) becomes the portrait in that place.
export function silhouetteFor(race, stored = 0, sex = null) {
  const list = silhouetteChoices(race, sex);
  if (typeof stored === "string" && silhouetteChoices(race).includes(stored)) return sex && !list.includes(stored) ? list[0] : stored;
  const n = Math.max(0, Math.floor(Number(stored) || 0));
  return list[n % list.length];
}

const ALIASES = ["Ghost", "Static", "Patch", "Juniper", "Low Tide", "Wrench", "Sable", "Echo", "Mosaic", "Nine", "Cinder", "Halftone", "Rook", "Velvet", "Switch", "Ledger"];
const EYES = {
  Human: ["Brown", "Hazel", "Blue", "Green", "Gray", "Amber"],
  Xithx: ["Black", "Violet", "Silver"],
  "Nordic Flaxen": ["Ice blue", "Pale gray", "Blue"],
  "Draco Prime": ["Gold", "Amber", "Copper"],
  Grey: ["Black", "Obsidian"],
};
const BLOOD = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A plausible random ID (the Randomize buttons). `only` limits it to one field.
export function randomIdValue(key, race, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  switch (key) {
    case "aliases": return pick(ALIASES);
    case "sex": return pick(["Male", "Female", "Other"]);
    case "age": return String(int(19, 58));
    case "height": { const inches = int(60, 77); return `${Math.floor(inches / 12)}'${inches % 12}"`; }
    case "weight": return `${int(110, 240)} lb`;
    case "eyes": return pick(EYES[race] || EYES.Human);
    case "bloodType": return pick(BLOOD);
    case "birthday": return `${pick(MONTHS)} ${int(1, 28)}`;
    case "ssn": return `${int(100, 899)}-${String(int(1, 99)).padStart(2, "0")}-${String(int(1, 9999)).padStart(4, "0")}`;
    default: return "";
  }
}
export function randomProfile(race, random = Math.random) {
  const profile = Object.fromEntries(ID_FIELDS.map((f) => [f.key, randomIdValue(f.key, race, random)]));
  const sils = silhouetteChoices(race, profile.sex);
  profile.silhouette = sils[Math.floor(random() * sils.length)];
  profile.thumbSeed = Math.floor(random() * 1e9);
  return profile;
}

// Clean a profile sent by a player (lengths, plain text only).
export function cleanProfile(profile = {}) {
  const out = {};
  for (const f of ID_FIELDS) out[f.key] = String(profile[f.key] ?? "").replace(/[<>]/g, "").trim().slice(0, f.max);
  out.silhouette = ALL_PORTRAITS.includes(profile.silhouette) ? profile.silhouette : Math.max(0, Math.min(16, Math.floor(Number(profile.silhouette) || 0)));
  out.thumbSeed = Math.max(0, Math.floor(Number(profile.thumbSeed) || 0)) % 1e9;
  return out;
}
