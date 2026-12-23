// Backstory questions (Jason, 2026-11-30: a "Mad Lib" style backstory).
// The GM's room setup (engine/roomsetup.js) picks how the party meets; each
// player answers a short run of questions about their life, and the answers
// are written up as a story in "you" voice. The four starting Skills are
// picked along the way: childhood, first job, the rough years, a hobby.
// Proposal: "02 Complication Phase/Backstory/Backstory Proposal (draft 2026-11-30).md".
//
// answers = {
//   sex, age, birthday: { month, day },
//   mother, father (true/false), raisedBy (when neither), name, kid, skill1, friends,
//   lostAge (number, or null = still in touch), lostWhy,
//   skill2, nickname, jobEnd ("fired" | "quit"), jobWhy,
//   rough, skill3, skill4,
//   f1, f2 (the "how you got here" follow-ups), leased (Debt only),
//   seed (a number: the small random shifts in the story's dates),
// }
import { ALL_SKILLS, SKILLS } from "./config.js";
import { skillFamily } from "./creation.js";

export const AGE_MIN = 18;
export const AGE_MAX = 70;
// Non-Humans live longer (Jason, 2026-12-04): the oldest a new character can be, by Race.
export const AGE_MAX_BY_RACE = { "Nordic Flaxen": 700, Grey: 250, Greys: 250, "Draco Prime": 1000 };
export const ageMax = (race) => AGE_MAX_BY_RACE[race] ?? AGE_MAX;
// An alien over 200 years old: the months read "Earth January", "Earth February"... (Jason, 2026-12-04)
export const earthMonths = (race, age) => Boolean(AGE_MAX_BY_RACE[race]) && Number(age) > 200;
export const monthName = (m, race = null, age = 0) => `${earthMonths(race, age) ? "Earth " : ""}${MONTHS[m - 1]}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Short notes on the world's terms (Jason, 2026-11-30: "add small text ...
// giving a general description ... for players who haven't played Vector
// before"). Shown under an answer once it's picked, or under a question.
export const LORE = {
  // Jason, 2026-12-04
  ghostEyes: "Ghost Eyes: Black Market cybernetic eyes. They let you view reality through a filter that circumvents the quantum observer effect.",
  vectorScore: "Your Vector Score: how often the Network fails to predict what you'll do. Most people are very predictable. Employers, landlords and banks all check it, so a rise can cost you a job, a flat or a loan.",
  network: "The Network: a social networking app that organizes small tasks to cause big impact through AI algorithms. Now almost everyone uses it, and it's how they earn Karma, the currency everyone spends.",
  karma: "Karma: the currency everyone uses. You earn it through the Network and spend it on almost everything.",
  vector: "A Vector: someone the Network can't predict well. To its algorithms, an anomaly.",
  debtPrison: "Debt Prison: owing money is a crime. A negative balance means corporate prison, unless you lease yourself out as unpaid labor.",
  labourLease: "A labor lease: working for a corporation without pay to clear a debt, one month for every 1,000 Karma owed.",
  lifeleace: "LifeLease: the health company that patches you up, and then owns a piece of you until the bill is paid.",
};
const opts = (list) => list.map(([id, label, lore]) => ({ id, label, ...(lore ? { lore } : {}) }));
export const SEXES = ["Male", "Female", "Other"];
export const RAISED_BY = opts([["grandmother", "Grandmother"], ["grandfather", "Grandfather"], ["foster", "Foster homes"], ["facility", "A state care facility"], ["corporation", "A corporation"], ["lab", "A lab"], ["self", "Nobody: you raised yourself"]]);
export const KIDS = opts([["adventuresome", "Adventuresome"], ["oddball", "Oddball / Class Clown"], ["popular", "Popular"], ["quiet", "Quiet"],
  // Jason, 2026-12-04
  ["troublemaker", "Troublemaker"], ["bookworm", "Bookworm"], ["caretaker", "Caretaker"], ["curious", "Curious"]]);
// The newer kid types borrow an older one's "How you got here" questions (Debt Prison, Black Market),
// which already fit them: a Troublemaker gets hurt on a dare, a Caretaker co-signs for friends.
const KID_PATH = { troublemaker: "adventuresome", bookworm: "quiet", caretaker: "popular", curious: "oddball" };
export const kidPath = (kid) => KID_PATH[kid] || kid;
export const FRIENDS = opts([["none", "None"], ["one", "One good friend"], ["crew", "A small crew"], ["everyone", "Everyone knew you"]]);
// Why you lost touch: `from` is the youngest age it's offered at.
export const LOST_WHY = [
  { id: "died", label: "They died", from: 0 },
  { id: "gone", label: "They were simply gone one day", from: 0 },
  { id: "debt", label: "They were sentenced to Debt Prison", from: 0, lore: "debtPrison" },
  { id: "leased", label: "They leased themselves to a corporation and never came back", from: 0, lore: "labourLease" },
  { id: "ran", label: "You ran away", from: 13 },
  { id: "care", label: "You were taken into care", from: 13 },
  { id: "moved", label: "You moved out and the calls stopped", from: 18 },
  { id: "fight", label: "A fight neither of you took back", from: 18 },
];
export const lostWhyFor = (age) => LOST_WHY.filter((w) => age >= w.from);
export const JOB_END = {
  fired: opts([["score", "Your Vector Score jumped", "vectorScore"], ["automation", "Replaced by automation"], ["boss", "You told the boss what you really thought"], ["blame", "Something went missing and you got the blame"]]),
  quit: opts([["burnout", "Burned out"], ["unpaid", "The pay never came"], ["better", "Something better came along"], ["hurt", "Got hurt on the job"]]),
};
// Crime jobs (Jason, 2026-12-15: "When a player chooses a Thief as their job, the rest of the questions feel
// strange"; then "Make the Getaway Driver backstory like the Thief one"): no coworkers, no boss. The same answer keys
// ("fired" = got caught, "quit" = walked away), with each job's own reasons, lead-ins and story lines. Keyed by the
// first job's Skill (SKILL_JOBS: Thievery = a thief, Vehicles = a getaway driver).
const CRIME_JOBS = {
  Thievery: {
    start: "you started stealing for a living",
    end: {
      fired: opts([["cops", "The police knew you by name"], ["camera", "A camera caught your face"], ["partner", "Your partner sold you out"], ["mark", "You robbed the wrong person"]]),
      quit: opts([["close", "A job went too close"], ["cut", "Your fence stopped paying your cut"], ["better", "Something better came along"], ["hurt", "You got hurt on a job"]]),
    },
    story: {
      cops: "Then the police started greeting you by name. A thief everyone recognizes isn't a thief for long.",
      camera: "Then a camera caught your face clean, and the Network matched it before you got home.",
      partner: "Then your partner got picked up and traded your name for a lighter sentence.",
      mark: "Then you robbed the wrong person. They didn't call the police. They did worse.",
      close: "Then one job went too close: someone was home who shouldn't have been. You walked away that night and didn't go back.",
      cut: "Then your fence stopped paying your cut, and there was nobody you could complain to.",
      better: "Then something better came along, or it looked that way at the time. The lead turned out to be a scam.",
      hurt: "Then you got hurt on a job, and there's no insurance for a thief.",
    },
    lead: {
      cops: "With the police watching your every move, you had to lie low.",
      camera: "Once your face was in the system, no honest job would take you.",
      partner: "With your partner talking, you had to disappear for a while.",
      mark: "The person you robbed had friends, and they were looking for you.",
      close: "Going straight was harder than it looked.",
      cut: "Your fence had kept your money, and your savings ran out fast.",
    },
    nick: [
      "Your fence called you that the first time you sold to them",
      "It was the name on your first fake ID",
      "A cop wrote it in your file",
      "Your crew gave it to you after your first job",
      "Somebody shouted it after you as you ran",
      "It was what the neighborhood whispered when things went missing",
    ],
  },
  Vehicles: {
    start: "you started driving getaway cars",
    end: {
      fired: opts([["cops", "The police knew your car"], ["camera", "A traffic camera caught your plates"], ["partner", "Your crew sold you out"], ["mark", "You drove for the wrong people"]]),
      quit: opts([["close", "A chase went too far"], ["cut", "The crew stopped paying your cut"], ["better", "Something better came along"], ["hurt", "You crashed on a job"]]),
    },
    story: {
      cops: "Then the police started spotting your car before they saw your face. A getaway driver everyone recognizes isn't a getaway driver for long.",
      camera: "Then a traffic camera caught your plates mid-chase, and the Network had your name before you ditched the car.",
      partner: "Then your crew got picked up and traded your name for a lighter sentence.",
      mark: "Then you drove for the wrong people. When the job went bad, they decided you knew too much.",
      close: "Then one chase went too far: a red light, a crosswalk, someone who barely got out of the way. You parked the car that night and didn't go back.",
      cut: "Then the crew stopped paying your cut, and there was nobody you could complain to.",
      better: "Then something better came along, or it looked that way at the time. The lead turned out to be a scam.",
      hurt: "Then you crashed on a job, and there's no insurance for a getaway driver.",
    },
    lead: {
      cops: "With every patrol car looking for yours, you had to lie low.",
      camera: "Once your plates were flagged, no honest job would take you.",
      partner: "With your crew talking, you had to disappear for a while.",
      mark: "The people you drove for wanted you quiet, and they were looking for you.",
      close: "Going straight was harder than it looked.",
      cut: "The crew had kept your money, and your savings ran out fast.",
      hurt: "The crash healed slower than the bills piled up.",
    },
    nick: [
      "A crew boss called you that over the radio",
      "It was the name on your first set of fake plates",
      "A cop wrote it in your file",
      "Your crew gave it to you after your first clean getaway",
      "The police scanners started calling you that",
      "The other drivers called you that after you lost your first chase car",
    ],
  },
};
export const crimeJob = (a = {}) => CRIME_JOBS[a.skill2] || null;
export const isThiefJob = (a = {}) => a.skill2 === "Thievery";
export const THIEF_END = CRIME_JOBS.Thievery.end;
export const DRIVER_END = CRIME_JOBS.Vehicles.end;
export const jobEndOptions = (a = {}) => crimeJob(a)?.end || JOB_END;
// The three questions after "Your first real job used…", worded for the job.
export const jobQuestions = (a = {}) => crimeJob(a)
  ? { nickname: "What did people on the street start calling you?", end: "Did that life end because you got caught, or because you walked away?", fired: "Got caught", quit: "Walked away", whyFired: "How did you get caught?", whyQuit: "Why did you walk away?" }
  : { nickname: "What did people at work start calling you?", end: "Did that job end because you were fired, or because you quit?", fired: "Fired", quit: "Quit", whyFired: "Why were you fired?", whyQuit: "Why did you quit?" };
export const ROUGH = opts([["couch", "Couch-surfing"], ["car", "Living in your car"], ["collectors", "Collectors at the door"], ["crowd", "A bad crowd"], ["loss", "Losing someone close"], ["homeless", "Homeless"], ["survive", "I did what I had to do to survive…"]]);

// ---- Skills: suggestions for each question, and a job for the story ----
const KID_SKILLS = {
  adventuresome: ["Athletics", "Dodge", "Brawn", "Navigate"],
  oddball: ["Creativity", "Mechanics", "Deceive", "Animal Ken"],
  popular: ["Persuade", "Gambling", "Teaching", "Intuition"],
  quiet: ["Awareness", "Stealth", "Computers", "Investigate"],
  troublemaker: ["Deceive", "Thievery", "Dodge", "Intimidate"],
  bookworm: ["Mathematics", "Investigate", "Computers", "Teaching"],
  caretaker: ["Medical", "Composure", "Psychology", "Teaching"],
  curious: ["Investigate", "Awareness", "Intuition"],
};
const JOB_SKILLS = {
  STR: ["Brawn", "Athletics", "Mechanics", "Vehicles"],
  DEX: ["Thievery", "Stealth", "Vehicles", "Mechanics"],
  HTH: ["Athletics", "Resist Death", "Brawn", "Medical"],
  WIL: ["Self-Control", "Resilience", "Teaching", "Medical", "Psychology"],
  INT: ["Computers", "Technology", "Mathematics", "Mechanics", "Medical"],
  PER: ["Investigate", "Awareness", "Navigate", "Vehicles"],
  CHA: ["Persuade", "Deceive", "Teaching", "Gambling", "Animal Ken"],
  REA: ["Vehicles", "Dodge", "Initiative", "Navigate"],
};
const ROUGH_SKILLS = {
  couch: ["Persuade", "Deceive", "Self-Control", "Intuition"],
  car: ["Vehicles", "Navigate", "Mechanics", "Resilience"],
  collectors: ["Stealth", "Incognito", "Deceive", "Dodge", "Mathematics"],
  crowd: ["Thievery", "Intimidate", "Melee", "Firearms", "Gambling"],
  loss: ["Medical", "Psychology", "Self-Control", "Resilience"],
  homeless: ["Resilience", "Awareness", "Navigate", "Animal Ken", "Stealth"],
  survive: ["Thievery", "Deceive", "Intimidate", "Melee", "Incognito"],
};
const HOBBY_SKILLS = ["Creativity", "Gambling", "Animal Ken", "Athletics", "Disguise", "Technology"];

// 4 to 6 Skills to show first for question `which` (1-4), leaving out the
// ones already picked for the other questions.
export function suggestedSkills(which, answers = {}) {
  const taken = new Set([1, 2, 3, 4].filter((n) => n !== which).map((n) => answers[`skill${n}`]).filter(Boolean));
  const list = which === 1 ? KID_SKILLS[answers.kid] || []
    : which === 2 ? JOB_SKILLS[answers.skill1 ? skillFamily(answers.skill1) : ""] || []
      : which === 3 ? ROUGH_SKILLS[answers.rough] || []
        : HOBBY_SKILLS;
  return list.filter((s) => !taken.has(s)).slice(0, 6);
}

// A job for each Skill (the first job, and what pays the rent now).
export const SKILL_JOBS = {
  "Animal Ken": "a dog walker for people too busy to love their dogs",
  Athletics: "a bike courier",
  Awareness: "a CCTV camera monitor",
  Brawn: "a warehouse loader",
  "Break Free": "a security auditor",
  Composure: "a hotel concierge",
  Computers: "a help-desk temp",
  Creativity: "a street-mural painter",
  Deceive: "a telemarketer",
  Disarm: "a bomb-disposal-robot operator's assistant",
  Disguise: "a theatre makeup artist",
  Dodge: "a delivery runner",
  Firearms: "a security guard",
  Gambling: "a card dealer",
  Incognito: "a mystery shopper",
  Initiative: "a gig-app dispatcher",
  Intimidate: "a nightclub bouncer",
  Intuition: "a fortune-teller with a booth at the mall",
  Investigate: "an insurance claims checker",
  Mathematics: "a bookkeeper",
  Mechanics: "a mechanic's apprentice",
  Medical: "a clinic orderly",
  Melee: "an underground boxer",
  Navigate: "a Cart Mart air traffic drone controller",
  Ordnance: "a demolition crew hand",
  Persuade: "a salesperson",
  Psychology: "a crisis-line volunteer",
  "Resist Death": "a paid clinical-trial volunteer",
  Resilience: "a roofer",
  "Self-Control": "a complaints-desk clerk",
  Stealth: "a repo agent",
  Teaching: "a tutor",
  Technology: "a phone-repair tech",
  Thievery: "a thief",
  Vehicles: "a getaway driver",
};
export const jobFor = (skill) => SKILL_JOBS[skill] || `someone who got paid for ${skill}`;

// ---- Lead-ins (Jason, 2026-12-02): a question that follows on from the last answer picks up its thread
// ("It turns out your lead on a better job was a scam. Then things got rough..."). Each returns a line
// shown above the question, or "" when there's nothing to carry over.
export function leadIn(step, a = {}) {
  if (step === "firstJob") {
    if (a.lostAge != null && a.lostWhy) return {
      died: "After the funeral, the bills were still there.",
      gone: "With them gone, someone had to keep the lights on.",
      debt: "With them in Debt Prison, someone had to keep the lights on.",
      leased: "With them leased away, someone had to keep the lights on.",
      ran: "Out on your own, you needed money, fast.",
      care: "When you finally aged out of care, you needed work.",
      moved: "Living on your own meant paying for it.",
      fight: "With no one to fall back on, you needed money.",
    }[a.lostWhy] || "";
    if (a.mother === false && a.father === false) return {
      grandmother: "Your grandmother couldn't carry the bills alone forever.",
      grandfather: "Your grandfather couldn't carry the bills alone forever.",
      foster: "When the foster checks stopped, you needed work.",
      facility: "When the facility let you go, you needed work.",
      corporation: "The corporation expected you to start earning your keep.",
      lab: "Once you were out of the lab, you needed work.",
      self: "Raising yourself meant paying your own way.",
    }[a.raisedBy] || "";
    return "";
  }
  if (step === "rough" && crimeJob(a)?.lead[a.jobWhy]) return crimeJob(a).lead[a.jobWhy];
  if (step === "rough") return {
    score: "With a Vector Score like yours, nobody else would hire you either.",
    automation: "The machines took the next job too, and the one after that.",
    boss: "Word got around about what you told the boss. Nobody else would hire you.",
    blame: "The blame followed you, and no one wanted to hire a thief.",
    burnout: "You needed rest, but the rent never does.",
    unpaid: "You'd worked for nothing, and your savings ran out fast.",
    better: "It turns out your lead on a better job was a scam.",
    hurt: "The injury healed slower than the bills piled up.",
  }[a.jobWhy] || "";
  if (step === "through") return {
    couch: "Couches are free. Food isn't.",
    car: "A car still needs fuel, and you still needed to eat.",
    collectors: "The collectors wanted their money, and you had to find it somewhere.",
    crowd: "The bad crowd always had work for you, but you needed something of your own.",
    loss: "Grief doesn't pay the rent.",
    homeless: "With no roof at all, every day was a hustle.",
    survive: "Whatever else you did, one thing kept you going.",
  }[a.rough] || "";
  if (step === "hobby") return "When things finally settled a little, you had time for something just for you.";
  return "";
}
// The rough-years Skill question, worded to fit where you were living (no "rent" in a car or on the street)
export const throughQuestion = (a = {}) => ({ couch: "What got you through, and kept you fed?", car: "What got you through?", homeless: "What got you through?", survive: "What got you through?", loss: "What got you through, and kept it paid?" })[a.rough] || "What got you through, and kept the rent paid?";
// "As a kid, you were a natural at…", picking up what kind of kid you were
export const naturalQuestion = (a = {}) => ({
  adventuresome: "Always the first one over the fence, you were a natural at…",
  oddball: "Strange in a way that made people laugh, you were a natural at…",
  popular: "Everyone knew your name, and you were a natural at…",
  quiet: "Nobody noticed you, which suited you fine. You were a natural at…",
  troublemaker: "Always in detention, always talking your way out, you were a natural at…",
  bookworm: "Nose always in a book, you were a natural at…",
  caretaker: "Always looking after someone, you were a natural at…",
  curious: "Always asking why, you were a natural at…",
})[a.kid] || "As a kid, you were a natural at…";
// A second follow-up question that picks up the first answer
export function followUpLabel(fq, a = {}, meetup = "") {
  if (fq.key !== "f2") return fq.label;
  const kid = kidPath(a.kid);
  if (meetup === "debt" && kid === "adventuresome") return a.f1 === "papercut" ? "How did you get a papercut that bad?" : a.f1 === "ribs" ? "How did you crack them?" : a.f1 ? "How did you break it?" : fq.label;
  const name = String(a.f1 || "").trim();
  if (meetup === "debt" && kid === "popular" && name) return `What was ${name}'s sure thing?`;
  if (meetup === "blackmarket" && kid === "popular" && name) return `How do you know ${name}?`;
  return fq.label;
}

// ---- "How you got here": the follow-up questions for each start ----
const choice = (key, label, list, lore = null) => ({ key, label, type: "choice", options: opts(list), ...(lore ? { lore } : {}) });
const typed = (key, label, placeholder = "") => ({ key, label, type: "text", placeholder });
const LEASED = { ...choice("leased", "Where did they send you to work?", [["mine", "A mine"], ["chemical", "A chemical plant"], ["demolition", "A demolition crew"], ["trial", "A drug trial"], ["warehouse", "A warehouse with no windows"]]),
  // Its own lead-in (Jason, 2026-11-30: "I'm a little confused on this question").
  intro: "The debt grew too big to ever pay, and you were sentenced to Debt Prison. The only way out was a labor lease: working for a corporation without pay, one month for every 1,000 Karma you owed." };
// org: the GM's organization name (setup.org), used in the question text.
export function followUps(meetup, rawKid, org = "") {
  const kid = kidPath(rawKid);
  const O = org || { blackmarket: "the group", agency: "the agency", corporate: "the corporation" }[meetup] || "them";
  if (meetup === "debt") {
    const first = {
      adventuresome: [
        choice("f1", "What did you break?", [["finger", "A finger"], ["arm", "An arm"], ["leg", "A leg"], ["ribs", "Two ribs"], ["papercut", "A papercut that got infected"]]),
        choice("f2", "Doing what?", [["roofs", "Rooftop running"], ["dare", "A dare"], ["race", "A street race"], ["climb", "Climbing something you shouldn't have"], ["mundane", "While doing something mundane"]]),
      ],
      oddball: [choice("f1", "What do you think spiked your Vector Score?", [["post", "A joke post"], ["neighbour", "A neighbor's report"], ["name", "Someone with your name"], ["unknown", "No idea at all"]], "vectorScore")],
      popular: [
        typed("f1", "Your friend's name?", "The one with the sure thing"),
        choice("f2", "What was the sure thing?", [["investment", "A Karma investment", "karma"], ["startup", "A startup"], ["bet", "A \"guaranteed\" bet"]]),
      ],
      quiet: [choice("f1", "How did you find out?", [["declined", "Your card was declined at the store"], ["collector", "A collector at your door"], ["score", "Your Vector Score spiked", "vectorScore"], ["spam", "An email in your spam folder"]])],
    }[kid] || [];
    return [...first, LEASED];
  }
  if (meetup === "blackmarket") {
    if (kid === "adventuresome") return [choice("f1", `Where did you find ${O}'s recruiting flier?`, [["bus", "Pinned to a bus stop"], ["door", "Slipped under your door"], ["game", "Posted in a game's chat"], ["graffiti", "Graffiti only you could read"]], "vector")];
    if (kid === "popular") return [typed("f1", `Who was your connection to ${O}?`, "Their name"), choice("f2", "How do you know them?", [["friend", "Old friend"], ["ex", "An ex"], ["cousin", "A cousin"], ["regular", "A regular at work"]])];
    return [choice("f1", `How did ${O} find you?`, [["score", "They knew your Vector Score before you did", "vectorScore"], ["followed", "They'd followed you for weeks"], ["inbox", "A message appeared in your Network inbox", "network"]])];
  }
  if (meetup === "agency") return [choice("f1", `What did ${O} promise you?`, [["pay", "Steady pay"], ["score", "A clean Vector Score", "vectorScore"], ["protection", "Protection"], ["answers", "Answers about what you are", "vector"]])];
  if (meetup === "corporate") return [choice("f1", `Why did you say yes to ${O}'s new Vector division?`, [["money", "The money"], ["debt", "They'd clear your debt"], ["curious", "Curiosity"], ["noask", "They didn't really ask"]])];
  if (meetup === "kizmet") return [choice("f1", "What did you do when the Network's invitation came?", [["went", "Went straight away"], ["ignored", "Ignored it, and it came again"], ["told", "Told no one"], ["asked", "Asked a friend first"]], "network")];
  return [];
}

// The lead-in on the "How you got here" page (Jason, 2026-11-30: "Say yes
// to what?"): what's happening, before the questions about it.
export function howIntro(setup, rawKid) {
  const kid = kidPath(rawKid);
  const O = setup?.org, R = setup?.recruiter;
  switch (setup?.meetup) {
    case "debt": return `Your road to this meeting runs through Debt Prison. ${R || "Someone"} from ${O || "a jailbreak crew"} is the one who breaks you out. But how did you end up there? ${{
      adventuresome: "It all started with an injury, and a hospital bill.",
      oddball: "It all started the day your Vector Score jumped, for no reason anyone would explain.",
      popular: "It all started with a friend's sure thing.",
      quiet: "It all started with a loan you never took out.",
    }[kid] || ""}`;
    case "blackmarket": return `${O || "A rogue Vector group"} is quietly recruiting Vectors, off the books and off the Network, and they want you. ${{
      adventuresome: "They left a recruiting flier where only someone like you would notice it.",
      popular: "You heard about them through someone you know.",
    }[kid] || "They came looking for you."}`;
    case "agency": return `${O || "A recruitment agency"} is hiring Vectors, and you're on their list.`;
    case "corporate": return `${O || "A corporation"} is starting a new Vector division, and it wants you in it.`;
    case "kizmet": return `The Network's AI, ${R || "the app"}, is recruiting Vectors for ${O || "a long-term algorithm"}. One day, it sends you an invitation.`;
    default: return "";
  }
}

// ---- Checking a full set of answers (the GM's computer does this) ----
const clean = (s, max) => String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const inList = (list, id) => list.some((o) => o.id === id);
export function cleanAnswers(raw = {}) {
  const a = {};
  a.sex = SEXES.includes(raw.sex) ? raw.sex : null;
  a.age = Math.floor(Number(raw.age));
  const month = Math.floor(Number(raw.birthday?.month)), day = Math.floor(Number(raw.birthday?.day));
  a.birthday = month >= 1 && month <= 12 && day >= 1 && day <= MONTH_DAYS[month - 1] ? { month, day } : null;
  a.mother = raw.mother === true;
  a.father = raw.father === true;
  a.raisedBy = !a.mother && !a.father && inList(RAISED_BY, raw.raisedBy) ? raw.raisedBy : null;
  a.name = clean(raw.name, 32);
  a.kid = inList(KIDS, raw.kid) ? raw.kid : null;
  a.friends = inList(FRIENDS, raw.friends) ? raw.friends : null;
  a.lostAge = raw.lostAge == null || raw.lostAge === "" ? null : Math.floor(Number(raw.lostAge));
  a.lostWhy = raw.lostWhy || null;
  a.jobEnd = raw.jobEnd === "fired" || raw.jobEnd === "quit" ? raw.jobEnd : null;
  a.jobWhy = a.jobEnd && inList(jobEndOptions(raw)[a.jobEnd], raw.jobWhy) ? raw.jobWhy : null;
  a.nickname = clean(raw.nickname, 40);
  a.rough = inList(ROUGH, raw.rough) ? raw.rough : null;
  for (const n of [1, 2, 3, 4]) a[`skill${n}`] = ALL_SKILLS.includes(raw[`skill${n}`]) ? raw[`skill${n}`] : null;
  for (const k of ["f1", "f2", "leased"]) a[k] = raw[k] == null ? null : clean(raw[k], 32);
  a.seed = Math.abs(Math.floor(Number(raw.seed) || 0)) % 1e9;
  return a;
}
export const knewParent = (a) => Boolean(a.mother || a.father);
export const answerSkills = (a) => [a.skill1, a.skill2, a.skill3, a.skill4];

// The first problem with each page of questions, or null. Pages:
// who, family, kid, lost, young, adult, how.
export function pageError(page, a, setup, race = null) {
  switch (page) {
    case "who":
      if (!SEXES.includes(a.sex)) return "Choose a sex.";
      if (!(a.age >= AGE_MIN && a.age <= ageMax(race))) return `Age must be ${AGE_MIN} to ${ageMax(race)}.`;
      if (!a.birthday?.month || !a.birthday?.day) return "Choose a birthday.";
      return null;
    case "family":
      if (typeof a.mother !== "boolean" || typeof a.father !== "boolean") return "Did you know your parents?";
      if (!knewParent(a) && !inList(RAISED_BY, a.raisedBy)) return "Who raised you?";
      if (!String(a.name || "").trim()) return "What name were you given?";
      return null;
    case "kid":
      if (!inList(KIDS, a.kid)) return "What kind of kid were you?";
      if (!ALL_SKILLS.includes(a.skill1)) return "Choose a Skill.";
      if (!inList(FRIENDS, a.friends)) return "How many friends did you have?";
      return null;
    case "lost":
      if (!knewParent(a) || a.lostAge === null) return null;
      if (!(a.lostAge >= 0 && a.lostAge <= a.age)) return "How old were you?";
      if (!lostWhyFor(a.lostAge).some((w) => w.id === a.lostWhy)) return "Why did you lose touch?";
      return null;
    case "young":
      if (!ALL_SKILLS.includes(a.skill2)) return "Choose a Skill.";
      if (!String(a.nickname || "").trim()) return "What did people call you?";
      if (!a.jobEnd || !inList(jobEndOptions(a)[a.jobEnd], a.jobWhy)) return crimeJob(a) ? "How did that life end?" : "How did the job end?";
      return null;
    case "adult":
      if (!inList(ROUGH, a.rough)) return "What was the worst of it?";
      if (!ALL_SKILLS.includes(a.skill3) || !ALL_SKILLS.includes(a.skill4)) return "Choose both Skills.";
      return null;
    case "how":
      for (const q of followUps(setup?.meetup, a.kid, setup?.org)) {
        const v = a[q.key];
        if (q.type === "text" ? !String(v || "").trim() : !inList(q.options, v)) return q.label;
      }
      return null;
    default: return null;
  }
}
export const PAGES = ["who", "family", "kid", "lost", "young", "adult", "how"];
export function answersError(a, setup, race = null) {
  for (const page of PAGES) {
    const e = pageError(page, a, setup, race);
    if (e) return e;
  }
  const skills = answerSkills(a);
  if (new Set(skills).size !== 4) return "Each Skill can only be chosen once.";
  return null;
}

// ---- Dates ----
function parseDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : new Date(Date.UTC(2081, 0, 1));
}
const fmtDate = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
// A date `months` (and `weeks`) before session 1, a few days earlier still
// (from the seed) so two players' stories don't share every date.
function before(sessionDate, { months = 0, weeks = 0 }, seed, slot) {
  const d = new Date(sessionDate.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(d.getUTCDate() - weeks * 7 - ((seed >> slot) % 9));
  return fmtDate(d);
}
// The year you were born: session year − age, a year earlier if your
// birthday is still to come that year.
export function birthYear(sessionIso, age, birthday) {
  const s = parseDate(sessionIso);
  const after = birthday && (birthday.month > s.getUTCMonth() + 1 || (birthday.month === s.getUTCMonth() + 1 && birthday.day > s.getUTCDate()));
  return s.getUTCFullYear() - age - (after ? 1 : 0);
}
export function timeLabel(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ""));
  if (!m) return "8 PM";
  const h = +m[1] % 24, min = +m[2];
  const h12 = h % 12 || 12;
  return `${h12}${min ? `:${String(min).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

// ---- The story ----
function who(a) {
  if (a.mother && a.father) return { the: "your parents", plural: true };
  if (a.mother) return { the: "your mother", plural: false };
  return { the: "your father", plural: false };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function openingText(a, born) {
  if (a.mother && a.father) return `You were born on ${born}. Your parents named you ${a.name}, and for a while, that was enough.`;
  if (a.mother) return `You were born on ${born}. Your mother named you ${a.name}. Your father was a question nobody in the house would answer.`;
  if (a.father) return `You were born on ${born}. Your father named you ${a.name}. When you asked about your mother, he changed the subject, every time.`;
  return {
    grandmother: `You were born on ${born}. You never knew your parents. Your grandmother named you ${a.name} and raised you in a flat that always smelled of something cooking.`,
    grandfather: `You were born on ${born}. You never knew your parents. Your grandfather named you ${a.name} and raised you in a flat that always smelled of something cooking.`,
    foster: `You were born on ${born}. The first foster home named you ${a.name}. By the fifth, you'd stopped unpacking.`,
    facility: `You were born on ${born}. The facility put ${a.name} on your file, beside a number you learned to answer to first.`,
    // Jason, 2026-11-30: "Raised by Corporation, Raised in a Lab".
    corporation: `You were born on ${born}. You never knew your parents. A corporation raised you in its company dormitory, between the cafeteria and the training rooms, and HR picked ${a.name} from a list of approved names. Your first contract was signed before you could read it.`,
    lab: `You were born on ${born}, or at least that's the date on your chart. You never knew your parents. You grew up in a lab, where people in white coats called you Subject ${100 + (a.seed % 900)} until someone finally wrote ${a.name} at the top of your file. Nobody ever told you what the tests were for.`,
    self: `You were born on ${born}. Nobody remembers who named you ${a.name}. You kept it anyway. It was the one thing no one could take.`,
  }[a.raisedBy] || `You were born on ${born}, and they named you ${a.name}.`;
}
function kidText(a) {
  const s = a.skill1;
  return {
    adventuresome: `You were the kid who climbed the fence first and asked what was on the other side later. By ten you were better at ${s} than most adults, and you had the scars to prove it.`,
    oddball: `Teachers sighed about you. Classmates quoted you. You were strange in a way that made people laugh, and ${s} came to you so easily it looked like a trick.`,
    popular: `Everyone knew your name before you knew theirs. You had a gift for ${s}, and you never once had to sit alone at lunch.`,
    quiet: `You were the kid nobody noticed, which suited you fine. While everyone else talked, you got good at ${s}: really good, quietly.`,
    troublemaker: `You spent more time in detention than in class, and you talked your way out of most of it. Somewhere between the warnings, you got good at ${s}.`,
    bookworm: `You read everything you could get your hands on, and the Network flagged you as gifted before you turned eight. Of everything you studied, ${s} came easiest.`,
    caretaker: `You grew up fast. Someone had to look after the younger kids, and it was always you. Along the way you got good at ${s}, because somebody had to be.`,
    curious: `You asked why about everything, and you opened every door marked Do Not Enter. That's how you found ${s}, and you never let it go.`,
  }[a.kid] || "";
}
// Jason, 2026-12-04: a line for your Race, your birthday season, your nickname and your hobby.
function raceText(race) {
  return {
    Human: "You were human, which meant the Network had been watching you since the day you were born.",
    "Nordic Flaxen": "Being Flaxen, you got stared at wherever you went, and you learned to smile until people stopped.",
    "Draco Prime": "You were Draco Prime, and you learned early to keep your true face hidden. Nobody at school ever saw it.",
    Grey: "As a Grey, you stood out everywhere you went, and on quiet nights you wondered whether you had a soul like everyone else.",
  }[race] || "";
}
// ---- Aliens who were alive before the disclosure (Jason, 2026-12-11) ----
// The 2058 leak is the disclosure. An alien who was 1 or older then gets a paragraph about the years of
// hiding, by how old they were: Young (1-20) remembers it but it didn't change much; Middle-aged (21-60)
// lived through it as a major event; Elder (61+) remembers the best and worst of humanity and keeps their
// head down. Draco Prime who aren't Elders believed they were humanity's guardians and expected thanks,
// not a hunt. The Grey's childhood follows age: Elders were held in government custody, younger Grey
// grew up in deep ocean bases.
export const DISCLOSURE_YEAR = 2058;
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
export function numberWords(n) {
  n = Math.max(0, Math.floor(n));
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${numberWords(n % 100)}` : ""}`;
  return `${numberWords(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${numberWords(n % 1000)}` : ""}`;
}
export const disclosureStage = (ageAt) => (ageAt < 1 ? null : ageAt <= 20 ? "young" : ageAt <= 60 ? "middle" : "elder");
const DISCLOSURE_TEXT = {
  "Nordic Flaxen": {
    young: (n) => `You were ${n} when the file leaked in 2058. Before that, you were just the tall, pale kid with eyes a little too bright, and your parents told everyone the family was Scandinavian. You remember the feeds going wild and your teacher stopping class to watch. By the next week the other kids were back to arguing about games, and your life barely changed.`,
    middle: (n) => `You were ${n} when the file leaked in 2058, and you had spent every one of those years pretending. You dyed your hair darker, wore tinted lenses, and laughed off every question about where your family was really from. The day the leak hit the feeds, you sat in your kitchen and cried, then walked outside without the lenses for the first time in your adult life. The stares came, but so did the relief. You never had to pretend again.`,
    elder: (n) => `You were ${n} when the file leaked in 2058, and you had lived through all of it already. You remember the decades of hiding, the friends who went cold when they guessed the truth, and the strangers who risked everything to keep your secret. You've seen humanity at its kindest and its cruelest, sometimes in the same afternoon. Disclosure didn't make you trust them. You keep your head down and smile when you have to, and you never tell anyone more than they need to know.`,
  },
  "Draco Prime": {
    young: (n) => `You grew up believing your family were humanity's guardians. Your parents wore human faces at the dinner table, at school pickup and at the doctor's office, and they told you why: the humans weren't ready to know, and the Draco Prime had been quietly keeping them safe for centuries. You were ${n} when the 2058 leak named your people, and you waited for the humans to say thank you. Instead the feeds called you monsters, and your father stopped answering the door. You never understood why. You kept your human face on, and in time the questions stopped.`,
    middle: (n) => `For ${n} years you wore a human face and believed you were doing something noble. The Draco Prime had guided humanity through wars and plagues and its own worst instincts, and someday, you were told, the world would be ready to know. When the file leaked in 2058, you thought that day had finally come. You imagined people thanking you, and you imagined finally stepping out of the shadows. Instead came the hearings, the hunts, and the neighbors checking each other's eyes. You still don't understand what your people did wrong, and you still wear the human face.`,
    elder: (n) => `You were ${n} when the 2058 leak named the Draco Prime, and by then you had worn a dozen human names. You remember the witch hunts whenever rumors spread, the families who took you in without asking questions, and the neighbors who sold each other out for a reward. You've seen the best and worst of humanity up close, and the leak didn't change your opinion of them. Your true face stays hidden, and you like it that way.`,
  },
  Grey: {
    young: (n) => `You were ${n} when the file leaked in 2058, and you had never seen the sky. Your family lived in a sealed base on the floor of the Pacific, where the only windows looked out at black water. You remember the night the adults crowded around the one working screen, and the long ride to the surface a few months later. The sky was much bigger than you'd imagined, but after a while it was just the sky.`,
    middle: (n) => `Your childhood was spent beneath the Pacific, in a sealed base on the ocean floor, where you learned to stay silent when the hull groaned. When you were old enough, you came up the way Grey adults did back then: hooded, in dark lenses, working jobs that never asked to see your face. You were ${n} when the file leaked in 2058. Your people voted to stop hiding, and you still remember the first time you walked down a street with your hood down and the sun on your skin. You never want to go back to hiding.`,
    elder: (n) => `When you were small, men in plain suits came for you. For the next few years you were a government file: blood draws on Mondays, scans on Thursdays, and men with clipboards who never told you their names. Some of the doctors were secretly kind, and some were not kind at all. They sent you home as suddenly as they had taken you, with a new name and a handler who checked in every month, and your family never spoke about it. You were ${n} when the file leaked in 2058 and the program was dragged into the open. Nobody ever apologized. You've seen the best and worst humanity has to offer, and these days you keep your head down.`,
  },
};
DISCLOSURE_TEXT.Greys = DISCLOSURE_TEXT.Grey;
// How old the character was in 2058 (null: born after it, a Human, or a game set before it).
export function ageAtDisclosure(race, bornYear) {
  if (!DISCLOSURE_TEXT[race] || !Number.isFinite(bornYear)) return null;
  const at = DISCLOSURE_YEAR - bornYear;
  return at >= 1 ? at : null;
}
export function disclosureText(race, bornYear, gameYear = Infinity) {
  if (gameYear <= DISCLOSURE_YEAR) return "";
  const at = ageAtDisclosure(race, bornYear);
  const stage = at == null ? null : disclosureStage(at);
  return stage ? DISCLOSURE_TEXT[race][stage](numberWords(at)) : "";
}

function seasonText(month) {
  if (!month) return "";
  return month === 12 || month <= 2 ? "You were a winter baby, born in the middle of a blackout."
    : month <= 5 ? "You were a spring baby, born the week the rain finally stopped."
    : month <= 8 ? "You were a summer baby, born in a heatwave that broke three city records."
    : "You were an autumn baby, born the same week the rent went up.";
}
const NICK_ORIGINS = [
  "It started as a joke on your first day",
  "Your supervisor said it once over the radio",
  "A coworker yelled it across the floor in your first week",
  "It was the name on a borrowed uniform",
  "Somebody wrote it on your locker",
  "A regular customer called you that",
];
// What you did for fun (Skill 4)
const HOBBIES = {
  "Animal Ken": "you fed every stray on the block, and they started following you home",
  Athletics: "you ran the city at night, the same loop, until your head was quiet",
  Awareness: "you sat in cafés and people-watched, guessing their stories",
  Brawn: "you lifted at a rusty basement gym that charged by the week",
  "Break Free": "you collected old locks and handcuffs and timed yourself getting out",
  Composure: "you meditated on the roof, ignoring the drones",
  Computers: "you built rigs out of junk and wrote code until sunrise",
  Creativity: "you painted, sketched and wrote, anything to make something that was yours",
  Deceive: "you played poker with strangers and never once showed your hand",
  Disarm: "you took apart old electronics just to see how they worked",
  Disguise: "you went to costume nights and came back as someone else",
  Dodge: "you played street dodgeball and never got hit",
  Firearms: "you spent Sundays at the range, paying by the clip",
  Gambling: "you were at the track, betting money you didn't have",
  Incognito: "you went to places you weren't invited and blended right in",
  Initiative: "you played speed chess in the park against anyone who'd sit down",
  Intimidate: "you won staring contests at the bar for free drinks, and never lost one",
  Intuition: "you read tarot cards for friends, and they stopped laughing when you were right",
  Investigate: "you followed true-crime cases online and solved a few before the police did",
  Mathematics: "you did puzzle books, the harder the better",
  Mechanics: "you rebuilt an old motorbike one part at a time",
  Medical: "you volunteered at a free clinic on weekends",
  Melee: "you trained in a backyard fight club",
  Navigate: "you explored the city's abandoned tunnels with a hand-drawn map",
  Ordnance: "you built fireworks, illegally",
  Persuade: "you argued at open-mic debate nights and won more than you lost",
  Psychology: "you read every self-help book and could see right through them",
  "Resist Death": "you took ice baths and did other things your doctor told you to stop doing",
  Resilience: "you ran ultra-marathons, just to see if you could finish",
  "Self-Control": "you fasted, meditated and kept routines nobody else could stick to",
  Stealth: "you snuck onto rooftops and into closed buildings just for the view",
  Teaching: "you coached kids at the rec center for free",
  Technology: "you fixed old phones and gave them away",
  Thievery: "you practiced pickpocketing on yourself in the mirror",
  Vehicles: "you tuned an old car and raced it out past the city limits",
};
function friendsText(a) {
  return {
    none: "Your early teens were lonely ones. You learned to like your own company, because it was the only company there was.",
    one: "In your early teens you had one real friend, and one was all you needed.",
    crew: "By thirteen you ran with a small crew. You covered for each other, and nobody snitched.",
    everyone: "By thirteen, everyone in the building knew you, and half of them owed you a favour.",
  }[a.friends] || "";
}
function lostText(a) {
  const p = who(a);
  if (a.lostAge === null) return `You still talk to ${p.the}. Not often, and never about money.`;
  const age = a.lostAge;
  const was = p.plural ? "were" : "was";
  return {
    died: `When you were ${age}, ${p.the} died. The funeral cost more than anyone had, and the bill outlived the grief.`,
    gone: `When you were ${age}, you came home and ${p.the} ${was} simply gone. No note. No call. Just an empty hook where the coat used to hang.`,
    debt: `When you were ${age}, ${p.the} ${was} sentenced to Debt Prison. They told you it would be a few months. It wasn't.`,
    leased: `When you were ${age}, ${p.the} signed a labor lease with a corporation to keep the lights on. The calls got shorter, then further apart, then stopped.`,
    ran: "At " + age + " you packed one bag and left. You told yourself you'd call once things settled down. They never did.",
    care: `At ${age}, a caseworker with a tablet and a tired smile took you away. You never went back.`,
    moved: `At ${age} you moved out. At first you called every Sunday. Then every other one. Then you just didn't.`,
    fight: `At ${age} you had a fight with ${p.the}. Neither of you took it back, and neither of you called first.`,
  }[a.lostWhy] || "";
}
// Aliens older than any Human can be (over 70): the first real job comes 20 years before the game, so the
// modern jobs land in modern times (Jason, 2026-12-11: "Very old aliens should adjust it to a later age").
export const firstJobAge = (age) => (age > AGE_MAX ? age - 20 : Math.min(19, age));
function youngText(a) {
  const age = firstJobAge(a.age);
  const start = a.age > AGE_MAX ? `At ${age}, after a long life of odd work under borrowed names, you got your first real job` : `At ${age} you got your first real job`;
  const ended = {
    score: "Then your Vector Score climbed past the company's limit, and HR walked you out before lunch.",
    automation: "Then they brought in a machine that did your job for less than your coffee budget. You trained it yourself.",
    boss: "Then one day you told your boss exactly what you thought of them. It felt great for about four minutes.",
    blame: "Then something went missing, and the blame landed on you. You never found out who really took it.",
    burnout: "Then one morning you couldn't make yourself get out of the car, so you drove home and never went back.",
    unpaid: "Then three paydays came and went without pay. You stopped showing up the same week they stopped paying.",
    better: "Then something better came along, or it looked that way at the time. The lead on that better job turned out to be a scam.",
    hurt: "Then you got hurt on the job, and the company's insurance covered exactly none of it.",
  }[a.jobWhy] || "";
  const crime = crimeJob(a);
  if (crime) {
    const lead = a.age > AGE_MAX ? `At ${age}, after a long life of odd work under borrowed names, ${crime.start}` : `At ${age} ${crime.start}`;
    return `${lead}, which is where you learned ${a.skill2}. That's where people started calling you ${a.nickname}. ${crime.nick[(a.seed || 0) % crime.nick.length]}, and it stuck. ${crime.story[a.jobWhy] || ""}`;
  }
  return `${start}, as ${jobFor(a.skill2)}, which is where you learned ${a.skill2}. That's where people started calling you ${a.nickname}. ${NICK_ORIGINS[(a.seed || 0) % NICK_ORIGINS.length]}, and it stuck. ${ended}`;
}
function adultText(a) {
  const rough = {
    couch: "Then came the rough years. You slept on so many couches you could rate them.",
    car: "Then came the rough years. You spent a long winter living in your car, running the engine ten minutes an hour for heat.",
    collectors: "Then came the rough years. The collectors learned your knock and you learned to stop answering.",
    crowd: "Then came the rough years. You fell in with people who solved problems in ways you didn't ask about.",
    loss: "Then came the rough years. You lost someone close, and for a long time, you lost yourself too.",
    homeless: "Then came the rough years. For a while you had no address at all, just a bag, a coat, and a list of doorways that stayed dry when it rained.",
    survive: "Then came the rough years. You did what you had to do to survive, and some of it you still don't talk about.",
  }[a.rough] || "";
  return `${rough} What got you through was ${a.skill3}. As ${jobFor(a.skill3)}, it still keeps the rent paid, mostly. And when there was time for nothing else, ${HOBBIES[a.skill4] || `there was ${a.skill4}`}. That's how you got good at ${a.skill4}.`;
}

function howText(a, setup) {
  const S = parseDate(setup.date);
  const seed = a.seed || 1;
  const at = (months, weeks = 0, slot = 0) => before(S, { months, weeks }, seed, slot);
  const R = setup.recruiter || "the recruiter";
  // The organization behind it (Jason, 2026-11-30): the GM names it.
  const O = setup.org || ORG_FALLBACK[setup.meetup] || "them";
  const meet = `${setup.location || "the meeting place"} on ${fmtDate(S)} at ${timeLabel(setup.time)}`;
  const k = kidPath(a.kid), kid = a.kid;
  if (setup.meetup === "debt") {
    let start;
    if (k === "adventuresome") {
      const broke = { finger: "broke a finger", arm: "broke your arm", leg: "broke your leg", ribs: "cracked two ribs" }[a.f1];
      const doing = { roofs: "running rooftops", dare: "a dare", race: "a street race", climb: "climbing something you shouldn't have" }[a.f2] || "something stupid";
      // "While doing something mundane" (Jason, 2026-12-02): an answer that fits a papercut too
      const during = a.f2 === "mundane" ? "while doing something mundane" : `during ${doing}`;
      const first = a.f1 === "papercut"
        ? `On ${at(7, 0, 1)}, you went to a doctor about a nasty papercut you got ${during}. In and out, a bill for 63 Karma, attached to a brand-new credit card you never asked for. No biggie. You'd pay it that night.`
        : `On ${at(7, 0, 1)}, you ${broke || "got hurt"} ${during}. LifeLease patched you up in twenty minutes and sent you home with a bill for 285 Karma, attached to a brand-new credit card you never asked for. No biggie. You'd pay it that night.`;
      const owed = a.f1 === "papercut" ? 74 : 315;
      start = [first,
        `Except the payment app wouldn't let you log in. Their customer line played the same four bars of music for three hours, then hung up. Two weeks later, interest had made it ${owed} Karma. So on ${at(6, 0, 2)} you drove 45 miles to their office and paid every last Karma in person. The receipt said PAID.`,
        `On ${at(3, 0, 3)} you happened to check your spam folder. Thinking it was a scam email, you almost deleted it. That would've been the smart move, if it had been a scam. It wasn't. Your payment had been "rerouted" by a banking error, and the interest had never stopped. You owed 61,953 Karma, due Friday.`];
    } else if (k === "oddball") {
      const why = { post: "Maybe it was that joke you posted.", neighbour: "Maybe it was your neighbor, the one who reports everyone.", name: `Maybe it was the other ${a.name} across town, the one with the warrants.`, unknown: "You never did find out why." }[a.f1] || "";
      start = [`On ${at(9, 0, 1)}, your Vector Score climbed 140 points overnight. Nobody could tell you why. ${why}`,
        `The job offers dried up first. Then your employer "restructured" you out. On ${at(6, 0, 2)} rent came due on an empty account, and the bank charged you 35 Karma for having no money. Then 35 more for being overdrawn. Then 35 more for the letter telling you about it. Every fee pushed your Vector Score higher, and every point made the next job harder to get. Soon you owed more than you'd earned in your life.`];
    } else if (k === "popular") {
      const thing = { investment: "a Karma investment", startup: "a startup", bet: "a \"guaranteed\" bet" }[a.f2] || "a sure thing";
      const friend = a.f1 || "A friend";
      start = [`On ${at(8, 0, 1)}, ${friend} showed up with a sure thing: ${thing} that couldn't lose. You believed in it so much that you got six friends in too, and co-signed the loans to make it happen. That's what friends do.`,
        `On ${at(6, 0, 2)}, the app went dark. So did ${friend}'s number. The loans were in your name, all of them, and the people you'd brought in stopped answering your calls. You'd never been alone before. You were about to find out how expensive it was.`];
    } else {
      const found = { declined: "your card was declined at the store, with a line of people behind you", collector: "a collector knocked on your door and said your name like it was a debt", score: "your Vector Score shot up overnight and your landlord asked if everything was all right", spam: "you found the notice in your spam folder" }[a.f1] || "the notice finally reached you";
      start = [`You never took out a loan. On ${at(7, 0, 1)}, the bank's system decided you had: 30,000 Karma, flagged "unauthorized," with a 100 Karma charge for every day it stayed unpaid. The notices went to an address you'd left years ago.`,
        `You found out on ${at(3, 0, 2)}, when ${found}. By then the balance read −60,762 Karma. The woman at the branch was very sympathetic. She was also paid on commission, and there's no commission on helping someone with negative income.`];
    }
    const place = { mine: "a mine", chemical: "a chemical plant", demolition: "a demolition crew", trial: "a drug trial", warehouse: "a warehouse with no windows" }[a.leased] || "a company job";
    return [...start,
      `You fought it as long as you could. On ${at(2, 0, 4)}, a judge who never looked up from his screen gave you a choice: corporate prison, or lease yourself out as free labor, one month for every 1,000 Karma you owed. You did the math. It came to about 5 years.`,
      `So you worked without pay at ${place} for a company that listed you as a supply cost. The work was hard on your body, and the hospital bills started piling up again.`,
      `Then, on ${at(0, 2, 5)}, the lights went out halfway through your shift. A door that was always locked stood open, the guard on it was looking the other way, and a van was waiting outside with its engine running. ${R} had organized the whole thing for ${O}. They'd been watching for Vectors like you, and now you owed them. All you had to do was be at ${meet}.`];
  }
  if (setup.meetup === "blackmarket") {
    let start;
    if (k === "adventuresome") {
      const where = { bus: "pinned to a bus stop", door: "slipped under your door", game: "posted in a game's chat", graffiti: "sprayed on a wall as graffiti only you could read" }[a.f1] || "on a wall";
      start = `On ${at(0, 3, 1)}, you found a flier ${where}. Most people walked right past it. It only made sense if you looked at it sideways, the way you looked at everything: WANTED: VECTORS. NO QUESTIONS. Underneath was a name, ${R}.`;
    } else if (k === "popular") {
      const rel = { friend: "an old friend", ex: "your ex", cousin: "your cousin", regular: "a regular at work" }[a.f2] || "someone you knew";
      start = `You'd always known people. ${a.f1 || "Someone"}, ${rel}, knew people too. On ${at(0, 3, 1)}, over a drink you didn't pay for, they slid a name across the table: ${R}.`;
    } else {
      const how = { score: `On ${at(0, 3, 1)}, a stranger told you your Vector Score to the decimal, a day before the Network did.`, followed: `On ${at(0, 3, 1)}, the stranger you'd seen on three different trains sat down beside you.`, inbox: `On ${at(0, 3, 1)}, a message appeared in your Network inbox, from someone who knew things about you that you didn't.` }[a.f1] || "";
      start = `You'd felt watched for weeks. You were right. ${how} They called themselves ${R}.`;
    }
    return [start, `${R} didn't do small talk. ${O} was putting together a Vector Squad, off the books and off the Network, and you were on the list. Be at ${meet}. Come alone. Tell no one.`];
  }
  if (setup.meetup === "agency") {
    const start = {
      adventuresome: `On ${at(1, 0, 1)}, a listing from ${O} popped up on a job board: VECTORS WANTED. HAZARD PAY. Nobody else in the queue would touch it. You signed before the page finished loading.`,
      oddball: `On ${at(2, 0, 1)} you took an aptitude test for a job you didn't even want. Your answers were so strange that the system flagged them. On ${at(1, 0, 2)}, ${O} called.`,
      popular: `A friend at ${O} put your name forward. On ${at(1, 0, 1)}, a recruiter with a very good smile asked whether you'd ever wondered why you were different.`,
      quiet: `On ${at(1, 0, 1)}, you applied for a desk job: filing, no customers, nobody bothering you. The screening, run by ${O}, took four hours. When it was over, they told you that you were a Vector.`,
      troublemaker: `On ${at(1, 0, 1)}, ${O} offered you a deal: a sealed record and a clean start, if you'd come in for an interview. Nobody had ever offered you a clean anything.`,
      bookworm: `On ${at(2, 0, 1)} you aced an online exam nobody else could finish. On ${at(1, 0, 2)}, ${O} called to ask how.`,
      caretaker: `On ${at(1, 0, 1)}, you applied to ${O} for a job that would cover everyone's bills at once. The interviewer asked about your family, then asked if you knew you were a Vector.`,
      curious: `On ${at(1, 0, 1)}, you followed a strange job ad through three dead links and a password prompt. On the other side was ${O}, and they'd been waiting for you.`,
    }[kid];
    const promise = { pay: "steady pay, the first in years", score: "a clean Vector Score", protection: "protection", answers: "answers about what you are" }[a.f1] || "a future";
    return [start, `They promised you ${promise}. ${R} would explain everything at ${meet}.`];
  }
  if (setup.meetup === "corporate") {
    const start = {
      adventuresome: `You'd heard rumours about a department at ${O} that didn't officially exist. On ${at(1, 2, 1)}, you talked your way past two receptionists and a security guard and into its trial.`,
      oddball: `On ${at(2, 0, 1)}, your Vector Score did something it wasn't supposed to: it went up, then sideways. ${O} noticed before you did.`,
      popular: `On ${at(1, 2, 1)}, a headhunter from ${O}, who'd been following your career for years, finally made you an offer.`,
      quiet: `Years ago, you signed an employment contract with ${O} without reading page 41. On ${at(1, 2, 1)}, someone else read it and found the clause about "special projects".`,
      troublemaker: `On ${at(1, 2, 1)}, ${O} caught you somewhere you definitely weren't supposed to be. Instead of calling security, they offered you a job.`,
      bookworm: `On ${at(2, 0, 1)}, you found a mistake in one of ${O}'s public reports and sent a polite email about it. On ${at(1, 2, 1)}, they replied with a contract.`,
      caretaker: `On ${at(1, 2, 1)}, ${O} offered to pay for everything: the rent, the bills, the people who depended on you. All you had to do was sign.`,
      curious: `On ${at(1, 2, 1)}, you asked one too many questions about ${O}. They decided it was easier to hire you than to answer them.`,
    }[kid];
    const yes = { money: "The money was obscene.", debt: "They said they'd clear your debt, all of it.", curious: "You had to know what they wanted with you.", noask: "Saying no wasn't really on the form." }[a.f1] || "";
    return [start, `${yes} ${O} was starting a new Vector division, and ${R} would brief you at ${meet}.`];
  }
  if (setup.meetup === "kizmet") {
    const start = {
      adventuresome: `On ${at(1, 0, 1)}, a challenge appeared on the Network: a riddle, then a set of coordinates, then another riddle. You chased it across the city for nine days. At the end of it was a message from ${R}.`,
      oddball: `For months, the Network kept matching you with people like you: odd, restless, slightly out of step. On ${at(1, 0, 1)}, it matched you with a meeting instead.`,
      popular: `On ${at(1, 0, 1)}, your Network ranking spiked overnight: thousands of new followers, and not one of them real. Then came a private invitation from ${R}.`,
      quiet: `You barely used the Network. On ${at(1, 0, 1)}, it booked you an appointment anyway. You hadn't asked. ${R} said you'd be glad you went.`,
      troublemaker: `The Network had a long list of your mistakes. On ${at(1, 0, 1)}, instead of another fine, it sent you a message from ${R}.`,
      bookworm: `On ${at(1, 0, 1)}, the Network recommended you a book that didn't exist. Hidden in its only chapter was a message from ${R}.`,
      caretaker: `On ${at(1, 0, 1)}, the Network paid one of your family's bills without being asked. The receipt came with a note from ${R}.`,
      curious: `You'd spent years poking at the Network to see what it would do. On ${at(1, 0, 1)}, it poked back, with a message from ${R}.`,
    }[kid];
    const did = { went: "You went straight away.", ignored: "You ignored it. It came again, every hour, until you didn't.", told: "You told no one.", asked: "You asked a friend, who said it was a scam. It wasn't." }[a.f1] || "";
    return [start, `${did} ${R} gave you a place and a time: ${meet}. You'd been chosen by ${O}, a long-term algorithm, it said. You'd understand later.`];
  }
  return [];
}

// ---- Variety (Jason, 2026-12-02): the stock sentences each have one or two alternatives, picked by the
// character's seed, so two players comparing backstories don't find the same lines word for word. The
// first entry is the original; the seed picks one per phrase (the same pick every time for that character).
const VARIANTS = [
  ["and for a while, that was enough.", "and for a while, that was all you needed.", "and for a few years, that was enough."],
  ["Your father was a question nobody in the house would answer.", "Your father was a subject nobody in the house would touch.", "Nobody in the house would say a word about your father."],
  ["When you asked about your mother, he changed the subject, every time.", "When you asked about your mother, he always found something else to talk about.", "Your mother was the one thing he never talked about."],
  ["raised you in a flat that always smelled of something cooking.", "raised you in a small flat with a radio that was never turned off.", "raised you in a flat with thin walls and a full fridge."],
  ["By the fifth, you'd stopped unpacking.", "By the fourth, you'd stopped unpacking.", "By the fifth, you kept your bag packed."],
  ["beside a number you learned to answer to first.", "beside a number everyone used instead.", "next to a number that mattered more to them."],
  ["Your first contract was signed before you could read it.", "You were on the payroll before you could read.", "Your first contract was signed before you could write your name."],
  ["Nobody ever told you what the tests were for.", "Nobody ever explained the tests.", "The tests never stopped, and nobody ever said why."],
  ["You kept it anyway. It was the one thing no one could take.", "You kept it anyway. It was the only thing that was yours.", "You kept it. Nobody was taking that too."],
  ["and you had the scars to prove it.", "and you had the scraped knees to prove it.", "and a collection of scars to show for it."],
  ["Teachers sighed about you. Classmates quoted you.", "Teachers rolled their eyes at you. Classmates repeated your jokes.", "Teachers gave up on you. Classmates quoted you for years."],
  ["so easily it looked like a trick.", "so easily it looked like cheating.", "so naturally it seemed like a party trick."],
  ["and you never once had to sit alone at lunch.", "and there was always a seat saved for you.", "and you never once ate lunch alone."],
  [": really good, quietly.", ": really good, and nobody knew.", ": better than anyone guessed."],
  ["You learned to like your own company, because it was the only company there was.", "You learned to like your own company. There wasn't any other.", "You got used to your own company, since nobody else was offering."],
  ["and one was all you needed.", "and one was plenty.", "and that one friend was enough."],
  ["You covered for each other, and nobody snitched.", "You had each other's backs, and nobody talked.", "You covered for each other, and nobody ever told."],
  ["and half of them owed you a favour.", "and half of them owed you something.", "and most of them owed you a favour."],
  ["Not often, and never about money.", "Not often, and never about anything that matters.", "Once in a while, and never about money."],
  ["The funeral cost more than anyone had, and the bill outlived the grief.", "The funeral cost more than anyone had, and the payments lasted longer than the mourning.", "The funeral bill arrived before the flowers wilted, and stayed long after."],
  ["No note. No call. Just an empty hook where the coat used to hang.", "No note. No call. Just a half-made bed and a cold cup of coffee.", "No note, no call, just the empty space by the door where their shoes used to be."],
  ["They told you it would be a few months. It wasn't.", "They said it would only be a few months. It wasn't.", "Everyone said it would be a few months. Nobody said it again."],
  ["The calls got shorter, then further apart, then stopped.", "The calls got shorter, then rarer, then stopped.", "The messages came less and less, then not at all."],
  ["You told yourself you'd call once things settled down. They never did.", "You meant to call once things settled down. They never did.", "You told yourself you'd call soon. You never did."],
  ["a caseworker with a tablet and a tired smile took you away. You never went back.", "a caseworker with a clipboard and a tired voice took you away. You never went back.", "a tired caseworker drove you away. You never saw that place again."],
  ["At first you called every Sunday. Then every other one. Then you just didn't.", "At first you called every week. Then every month. Then you just didn't.", "At first you called on Sundays. Then on birthdays. Then not at all."],
  ["Neither of you took it back, and neither of you called first.", "Neither of you apologized, and neither of you called first.", "Neither of you took it back, and the silence stuck."],
  ["and it stuck.", "and it never wore off.", "and it followed you everywhere."],
  ["HR walked you out before lunch.", "security walked you out before lunch.", "HR had your desk cleared by noon."],
  ["You trained it yourself.", "You had to train it yourself.", "They made you teach it everything first."],
  ["It felt great for about four minutes.", "It felt great for about five minutes.", "It was worth it, for about four minutes."],
  ["You never found out who really took it.", "You never found out who really did it.", "The real thief was never found."],
  ["so you drove home and never went back.", "so you turned around and never went back.", "so you drove home and stayed there."],
  ["You stopped showing up the same week they stopped paying.", "You stopped showing up the week after.", "So you stopped showing up too."],
  ["and the company's insurance covered exactly none of it.", "and the company's insurance covered nothing.", "and the company's insurance found a reason not to pay."],
  ["You slept on so many couches you could rate them.", "You slept on so many couches you could review them.", "You knew every lumpy couch in town by name."],
  ["running the engine ten minutes an hour for heat.", "running the engine just long enough to stay warm.", "wrapped in every coat you owned."],
  ["The collectors learned your knock and you learned to stop answering.", "The collectors learned your address and you learned to stop answering.", "The collectors knew your schedule better than you did."],
  ["You fell in with people who solved problems in ways you didn't ask about.", "You fell in with people who solved problems in ways nobody asked about.", "You ran with people whose answers to problems you learned not to question."],
  ["and for a long time, you lost yourself too.", "and for a long time, you weren't sure who you were.", "and for a while, part of you went with them."],
  ["just a bag, a coat, and a list of doorways that stayed dry when it rained.", "just a bag, a coat, and the dry doorways you knew by heart.", "just a backpack and a map in your head of where it stayed dry."],
  ["and some of it you still don't talk about.", "and some of it you'll never talk about.", "and you don't talk about most of it."],
  ["it still keeps the rent paid, mostly.", "it still pays the bills, mostly.", "it still keeps you afloat, most months."],
  ["And when there was time for nothing else,", "And when there was nothing else,", "And on the bad nights,"],
  ["No biggie. You'd pay it that night.", "No problem. You'd pay it that night.", "Easy. You'd pay it after dinner."],
  ["The receipt said PAID.", "The receipt said PAID in big letters.", "You kept the receipt. It said PAID."],
  ["Nobody could tell you why.", "Nobody would tell you why.", "Nobody had an answer."],
  ["That's what friends do.", "That's what friends are for.", "Friends help friends."],
  ["You were about to find out how expensive it was.", "You were about to learn what it cost.", "It turned out to be expensive."],
  ["You fought it as long as you could.", "You fought it as long as you could afford to.", "You fought it until there was nothing left to fight with."],
  ["a judge who never looked up from his screen gave you a choice", "a judge who never once looked up gave you a choice", "a judge who seemed half asleep gave you a choice"],
  ["You did the math.", "You ran the numbers.", "You worked it out on a napkin."],
  ["for a company that listed you as a supply cost.", "for a company that listed you under equipment.", "for a company that counted you as inventory."],
  ["The work was hard on your body, and the hospital bills started piling up again.", "The work wore your body down, and the hospital bills started piling up again.", "The work was brutal, and the medical bills came back."],
  ["the lights went out halfway through your shift.", "the power cut out halfway through your shift.", "every light in the building died at once."],
  ["A door that was always locked stood open, the guard on it was looking the other way, and a van was waiting outside with its engine running.", "A door that was always locked stood open, its guard was busy with his phone, and a van idled outside.", "The locked door was open, the guard was nowhere to be seen, and a van was waiting outside with its lights off."],
  ["They'd been watching for Vectors like you, and now you owed them.", "They'd been looking for Vectors like you, and now you owed them.", "They collected Vectors like you, and now you owed them."],
  ["All you had to do was be at", "All they asked was that you be at", "The price was simple: be at"],
  ["Most people walked right past it.", "Everyone else walked right past it.", "Nobody else gave it a second look."],
  ["You'd felt watched for weeks. You were right.", "You'd felt watched for weeks. You weren't imagining it.", "For weeks you'd had the feeling someone was watching. Someone was."],
  ["didn't do small talk.", "didn't waste words.", "got straight to the point."],
  ["Come alone. Tell no one.", "Come alone. Tell nobody.", "Come alone, and keep it to yourself."],
  ["would explain everything at", "would tell you the rest at", "would fill you in at"],
  ["would brief you at", "would explain the rest at", "would meet you at"],
  ["You'd understand later.", "The rest would make sense later.", "You'd understand soon enough."],
  // Jason, 2026-12-04: the new lines (kid types, Race, season, nickname, hobby)
  ["You spent more time in detention than in class, and you talked your way out of most of it.", "Detention knew you by name, and you talked your way out of most of it anyway.", "You were in trouble more often than you were in class, and you usually talked your way out."],
  ["Somewhere between the warnings, you got good at", "Between the warnings and the detentions, you got good at", "Somewhere along the way, you got good at"],
  ["You read everything you could get your hands on, and the Network flagged you as gifted before you turned eight.", "You read everything you could find, and the Network marked you as gifted before you turned eight.", "You lived in books, and the Network had you flagged as gifted by the age of seven."],
  ["You grew up fast. Someone had to look after the younger kids, and it was always you.", "You grew up fast. The younger kids needed someone, and that someone was always you.", "You were never really a kid. Someone had to look after the little ones, and it was always you."],
  ["You asked why about everything, and you opened every door marked Do Not Enter.", "You asked why about everything, and no door marked Do Not Enter stayed closed for long.", "You never stopped asking why, and every sign that said Do Not Enter felt like an invitation."],
  ["You were human, which meant the Network had been watching you since the day you were born.", "You were human, so the Network had been taking notes on you since your first breath.", "Being human meant the Network had a file on you before you could walk."],
  ["Being Flaxen, you got stared at wherever you went, and you learned to smile until people stopped.", "As a Flaxen kid, you got stared at everywhere, and you learned to smile until people looked away.", "Being Flaxen meant people stared. You learned to smile back until they stopped."],
  ["You were Draco Prime, and you learned early to keep your true face hidden. Nobody at school ever saw it.", "You were Draco Prime, and you learned young to wear a face that wasn't yours. Nobody at school ever knew.", "Being Draco Prime meant hiding your real face. Not one person at school ever saw it."],
  ["As a Grey, you stood out everywhere you went, and on quiet nights you wondered whether you had a soul like everyone else.", "As a Grey, you never blended in anywhere, and some nights you wondered if you had a soul like the others.", "Being a Grey, you stood out in every room, and on the quiet nights you wondered what you really were."],
  ["You were a winter baby, born in the middle of a blackout.", "You were a winter baby, born during the worst cold snap in years.", "You were a winter baby, born the night the heating failed."],
  ["You were a spring baby, born the week the rain finally stopped.", "You were a spring baby, born on the first warm day of the year.", "You were a spring baby, born in the middle of a thunderstorm."],
  ["You were a summer baby, born in a heatwave that broke three city records.", "You were a summer baby, born the day the city's air conditioning gave out.", "You were a summer baby, born in a heatwave nobody could sleep through."],
  ["You were an autumn baby, born the same week the rent went up.", "You were an autumn baby, born while the leaves were coming down.", "You were an autumn baby, born on a gray, rainy morning."],
  ["It started as a joke on your first day", "It began as a joke on your very first shift", "Someone called you that as a joke on day one"],
  ["Your supervisor said it once over the radio", "Your supervisor called you that once over the radio", "Your boss used it once on the intercom"],
  ["A coworker yelled it across the floor in your first week", "A coworker shouted it across the room in your first week", "Someone yelled it across the floor during your first week"],
  ["It was the name on a borrowed uniform", "It was the name stitched on a uniform you borrowed", "It was printed on the badge of a uniform that wasn't yours"],
  ["Somebody wrote it on your locker", "Somebody scrawled it on your locker", "It appeared one morning, written on your locker"],
  ["A regular customer called you that", "One of the regulars started calling you that", "A customer who came in every day called you that"],
  ["you fed every stray on the block, and they started following you home", "you fed every stray in the neighborhood, and they followed you home", "you looked after every stray on the street, and they never forgot it"],
  ["you ran the city at night, the same loop, until your head was quiet", "you ran through the city at night until your head went quiet", "you ran the same loop every night until the noise in your head stopped"],
  ["you sat in cafés and people-watched, guessing their stories", "you people-watched from café windows, guessing everyone's stories", "you sat on benches watching strangers, working out their lives"],
  ["you lifted at a rusty basement gym that charged by the week", "you lifted weights in a basement gym that smelled of rust", "you lifted at a cheap basement gym with half the lights out"],
  ["you collected old locks and handcuffs and timed yourself getting out", "you collected old locks and cuffs, and timed your escapes", "you practiced getting out of cuffs and locks against a stopwatch"],
  ["you meditated on the roof, ignoring the drones", "you meditated on the rooftop while the drones buzzed past", "you sat on the roof and breathed, ignoring the drones"],
  ["you built rigs out of junk and wrote code until sunrise", "you built computers from scrap and coded until dawn", "you wrote code on junk machines until the sun came up"],
  ["you painted, sketched and wrote, anything to make something that was yours", "you painted and wrote, anything to make something of your own", "you drew and wrote and painted, anything that was just yours"],
  ["you played poker with strangers and never once showed your hand", "you played cards with strangers and never let them read you", "you played poker in back rooms and never gave anything away"],
  ["you took apart old electronics just to see how they worked", "you pulled old electronics apart to see what made them tick", "you opened up broken devices just to see inside"],
  ["you went to costume nights and came back as someone else", "you went to costume parties and left as someone new", "you dressed up as other people just to see if anyone noticed"],
  ["you played street dodgeball and never got hit", "you played dodgeball in the street and nobody could tag you", "you played street dodgeball, and nobody ever hit you"],
  ["you spent Sundays at the range, paying by the clip", "you spent your Sundays at the shooting range", "you went to the range every weekend, paying by the clip"],
  ["you were at the track, betting money you didn't have", "you were at the races, betting money you didn't have", "you were at the card tables, betting money you didn't have"],
  ["you went to places you weren't invited and blended right in", "you crashed places you weren't invited to and nobody noticed", "you slipped into parties you weren't invited to and fit right in"],
  ["you played speed chess in the park against anyone who'd sit down", "you played lightning chess in the park against all comers", "you played speed chess in the park and rarely lost"],
  ["you won staring contests at the bar for free drinks, and never lost one", "you won free drinks at the bar in staring contests", "you stared down strangers at the bar for free drinks, and never blinked first"],
  ["you read tarot cards for friends, and they stopped laughing when you were right", "you read tarot for your friends, and they stopped laughing once you kept being right", "you read cards for friends until they stopped treating it as a joke"],
  ["you followed true-crime cases online and solved a few before the police did", "you followed true-crime cases and cracked a few before the police", "you worked cold cases online and solved more than one"],
  ["you did puzzle books, the harder the better", "you worked through puzzle books, the harder the better", "you did logic puzzles, the tougher the better"],
  ["you rebuilt an old motorbike one part at a time", "you rebuilt a dead motorbike piece by piece", "you brought an old motorbike back to life one part at a time"],
  ["you volunteered at a free clinic on weekends", "you helped out at a free clinic on weekends", "you spent your weekends volunteering at a clinic"],
  ["you trained in a backyard fight club", "you fought in a backyard fight club", "you trained with a fight club that met behind a garage"],
  ["you explored the city's abandoned tunnels with a hand-drawn map", "you mapped the city's abandoned tunnels by hand", "you explored old tunnels under the city with a map you drew yourself"],
  ["you built fireworks, illegally", "you made your own fireworks, which was illegal", "you built fireworks in your kitchen, very illegally"],
  ["you argued at open-mic debate nights and won more than you lost", "you went to debate nights and won more than you lost", "you argued at open-mic nights and usually won"],
  ["you read every self-help book and could see right through them", "you read every self-help book going, and saw through all of them", "you read self-help books and spotted every trick in them"],
  ["you took ice baths and did other things your doctor told you to stop doing", "you took ice baths and tried things your doctor begged you to stop", "you did ice baths and other things no doctor would approve of"],
  ["you ran ultra-marathons, just to see if you could finish", "you ran ultra-marathons just to prove you could finish", "you ran races far longer than anyone should, just to finish"],
  ["you fasted, meditated and kept routines nobody else could stick to", "you fasted and meditated, and kept routines nobody else could manage", "you kept strict routines of fasting and meditation that nobody else could last a week on"],
  ["you snuck onto rooftops and into closed buildings just for the view", "you snuck into closed buildings and up onto rooftops for the view", "you climbed onto rooftops you had no business being on, just for the view"],
  ["you coached kids at the rec center for free", "you coached kids at the rec center without pay", "you taught kids at the community center for free"],
  ["you fixed old phones and gave them away", "you repaired broken phones and handed them out", "you fixed up old phones and gave them to people who needed them"],
  ["you practiced pickpocketing on yourself in the mirror", "you practiced picking pockets on yourself in the mirror", "you practiced lifting wallets in front of a mirror"],
  ["you tuned an old car and raced it out past the city limits", "you tuned up an old car and raced it beyond the city limits", "you souped up an old car and raced it on the empty roads outside town"],
];
// Pick for phrase i: 0 (the original), 1 or 2, from the seed
const variantPick = (seed, i, n) => {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) % n;
};
export function varyStory(text, seed = 0) {
  let out = text;
  VARIANTS.forEach((list, i) => { if (out.includes(list[0])) out = out.split(list[0]).join(list[variantPick(seed, i, list.length)]); });
  return out;
}

// The whole backstory as paragraphs (plain text, blank line between them).
export function writeBackstory(raw, setup, race = null) {
  const a = cleanAnswers(raw);
  const bornYear = birthYear(setup.date, a.age, a.birthday);
  const born = `${monthName(a.birthday?.month || 1, race, a.age)} ${a.birthday?.day || 1}, ${bornYear}`;
  // Alive before the 2058 leak: the hiding years get their own paragraph, in place of the race line.
  const hidden = disclosureText(race, bornYear, parseDate(setup.date).getUTCFullYear());
  const lost = knewParent(a) ? lostText(a) : "";
  const early = a.lostAge !== null && a.lostAge < 6;
  const late = a.lostAge !== null && a.lostAge >= 19;
  let opening = openingText(a, born);
  const season = seasonText(a.birthday?.month);
  const cut = opening.indexOf(". ");
  opening = cut < 0 ? `${opening} ${season}` : `${opening.slice(0, cut + 1)} ${season} ${opening.slice(cut + 2)}`;
  const childhood = [opening, early ? lost : "", kidText(a), hidden ? "" : raceText(race), friendsText(a), !early && !late ? lost : ""].filter(Boolean).join(" ");
  const young = [youngText(a), late ? lost : ""].filter(Boolean).join(" ");
  const story = [childhood, hidden, young, adultText(a), ...howText(a, setup)].filter(Boolean).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n\n");
  return varyStory(story, a.seed || 0);
}
// The line added once the character is made.
export const classLine = (name, className) => `${name} then became a professional ${className}.`;
export const BACKSTORY_MAX = 8000;
export const cleanBackstory = (text) => String(text ?? "").replace(/\r\n?/g, "\n").replace(/[<>]/g, "").slice(0, BACKSTORY_MAX);

// ---- The recruiter's name (the GM picks one of 6, or types their own) ----
export const RECRUITER_NAMES = [
  "Vash Okoro", "Delphine Marsh", "Teo Valdané", "Iris Kaplan-Reyes", "Marcus Thorne", "Sunny Adeyemi", "Coral Whitlock", "Dmitri Saar",
  "Nadia Fenwick", "Ezra Kincaid", "Priya Halvorsen", "Jonah Blackwood", "Lucia Ferro", "Bram Okafor", "Wren Castellanos", "Hollis Pike",
  "Mei Lindqvist", "Desmond Achterberg", "Rosalind Tate", "Kofi Brandt", "Ingrid Moreau", "Silas Ortega", "Juno Nakashima", "Abel Crane",
  "Tamsin Rourke", "Rafael Iqbal", "Odette Vance", "Cyrus Holloway", "Greta Szabo", "Felix Amari",
];
export const AI_NAMES = ["ORACLE-7", "Kiz", "Lumen", "HALCYON", "Mother Algorithm", "Nudge", "Serendip", "VECTRA", "Tally", "Echo Prime", "Concierge", "Wisp", "Destiny.exe", "ATLAS-9", "Hearth"];
// The organization (Jason's examples first). Shown as suggestions; the GM can type their own.
export const ORG_SUGGESTIONS = {
  debt: ["Jail Break", "Corporate Transfer", "Clean Slate Initiative", "Second Chance Program", "Parole Vector"],
  blackmarket: ["Underground Hackers", "The Static", "Null Set", "Ghost Protocol", "The Off-Grid"],
  agency: ["Vector Finders", "Anomaly Staffing", "OutlierWorks", "Talent Unbound", "PrimeHire"],
  corporate: ["Cart Mart", "LifeLease", "Paramedia", "Simpology"],
  kizmet: ["Algorithm #49998", "Project Kismet", "Subroutine 7", "The Long Count"],
};
const ORG_FALLBACK = { debt: "a jailbreak crew", blackmarket: "someone", agency: "the agency", corporate: "a corporation", kizmet: "the algorithm" };
export function nameChoices(meetup, count = 6, random = Math.random) {
  const pool = [...(meetup === "kizmet" ? AI_NAMES : RECRUITER_NAMES)];
  for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, count);
}
// For tests and the Newbie Room: every Skill's governing family.
export const SKILL_FAMILIES = SKILLS;
