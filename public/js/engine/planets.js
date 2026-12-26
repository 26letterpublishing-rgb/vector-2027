// The seven other planets (Jason, 2026-12-25), after Earth (engine/earth.js): extremely rare Abilities, 1 ball each, at one
// Attribute of 10, three Skills at 3 and a Vector Score of 60 or more.
// This file: the numbers, and what needs no fight (Mercury, Mars's Amp). The rest is in engine/planetfight.js.
export const PLANET_NEEDS = { rating: 10, skill: 3, score: 60 };
export const PLANETS = {
  mercury: { title: "Mercury", attr: "REA", skills: ["Dodge", "Initiative", "Vehicles"], tagText: "Decision meter", section: "Speed", decision: 2,
    text: "Your Decision meter fills twice as fast.", rules: ["Your Decision meter fills twice as fast"] },
  venus: { title: "Venus", attr: "CHA", skills: ["Persuade", "Deceive", "Psychology"], tagText: "Protection", section: "Defense",
    text: "Enemies can't attack you until you attack someone. An explosion aimed at someone else can still hurt you, and if you're the last one standing, enemies can attack you.", rules: ["Enemies can't attack you until you attack someone"] },
  mars: { title: "Mars", attr: "STR", skills: ["Melee", "Firearms", "Intimidate"], tagText: "Amp", section: "Offense", amp: 0.25,
    text: "Every enemy you defeat adds +0.25 to your Amp until the fight ends.", rules: ["Every enemy you defeat adds +0.25 to your Amp", "It lasts until the fight ends"] },
  jupiter: { title: "Jupiter", attr: "WIL", skills: ["Self-Control", "Brawn", "Intimidate"], tagText: "Gravity", section: "Defense", hexes: 5, speed: 0.5,
    text: "Enemies within 5 hexes of you move at half speed, unless they're moving toward you.", rules: ["Enemies within 5 hexes move at half speed", "Not while they move toward you"] },
  saturn: { title: "Saturn", attr: "DEX", skills: ["Composure", "Dodge", "Athletics"], tagText: "Protection", section: "Defense", seconds: 60,
    text: "You start each fight with a ring. It stops the next hit that would damage you, completely. It comes back 60 seconds later.", rules: ["A ring stops one hit completely", "It comes back 60 seconds later"] },
  uranus: { title: "Uranus", attr: "PER", skills: ["Awareness", "Investigate", "Technology"], tagText: "Critical hits", section: "Offense",
    text: "Your critical hits knock people prone.", rules: ["Your critical hits knock people prone"] },
  neptune: { title: "Neptune", attr: "INT", skills: ["Mathematics", "Investigate", "Intuition"], tagText: "Pressure", section: "Offense", step: 0.25,
    text: "Each hit in a row on the same enemy adds +0.25 to your damage multiplier: ×1.25 on the second hit, ×1.5 on the third, and so on. It starts over when you attack someone else.", rules: ["Each hit in a row on the same enemy adds +0.25 to your damage multiplier", "It starts over when you attack someone else"] },
};
export const hasPlanet = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);

// Mercury: what the Decision meter's time is divided by (rules.js decisionFillSeconds).
export const mercuryFactor = (c) => (hasPlanet(c, "mercury") ? PLANETS.mercury.decision : 1);

// Mars: c.marsDowns = enemies defeated this fight. Its Amp starts at ×1: ×1.25, ×1.5, ×1.75... times any other Amp.
export const marsAmp = (c) => (c?.marsDowns && hasPlanet(c, "mars") ? 1 + PLANETS.mars.amp * c.marsDowns : 1);
export function withMarsAmp(c, own = {}) {
  const amp = marsAmp(c);
  return amp === 1 ? own : { ...own, amp: Math.round((own.amp || 1) * amp * 10000) / 10000, ampName: [own.ampName, "Mars"].filter(Boolean).join(" · ") };
}
