// Mentor (Teaching 4+, 1 ball; Jason, 2026-12-11): "Each Milestone a random PC gets +1 to a random skill you have
// higher than them." Pure rules, no DOM. LobbyHost.milestoneComplete calls teachAtMilestone.
//
// On the characters: student.taught = [{ n, skill, by }] and teacher.teaching = [{ n, skill, to }] (the cards on
// their screens, fight/cards.js).
import { ALL_SKILLS } from "./config.js";
import { exertionMax, growExertion, skillLevel } from "./rules.js";
import { skillFamily } from "./creation.js";
import { ownsAbility } from "./abilities.js";

export const MENTOR = "mentor";
// The Skills the teacher has higher than the student.
export const teachable = (teacher, student) => ALL_SKILLS.filter((s) => skillLevel(teacher, s) > skillLevel(student, s));

// characters: { playerId: character }. Returns [{ teacher, student, skill }] (player ids).
export function teachAtMilestone(characters, n, rng = Math.random) {
  const out = [];
  const alive = Object.entries(characters).filter(([, c]) => c && !c.deceased);
  for (const [tid, teacher] of alive) {
    if (!ownsAbility(teacher, MENTOR)) continue;
    const students = alive.filter(([sid, s]) => sid !== tid && teachable(teacher, s).length);
    if (!students.length) continue;
    const [sid, student] = students[Math.floor(rng() * students.length)];
    const skills = teachable(teacher, student);
    const skill = skills[Math.floor(rng() * skills.length)];
    (student.skills ||= {})[skill] = skillLevel(student, skill) + 1;
    // Like buying the Skill: its Attribute is revealed too.
    const family = student.attributes?.[skillFamily(skill)];
    if (family) { const had = exertionMax(student); family.visible = true; growExertion(student, had); }
    (student.taught ||= []).push({ n, skill, by: teacher.name });
    (teacher.teaching ||= []).push({ n, skill, to: student.name });
    out.push({ teacher: tid, student: sid, skill });
  }
  return out;
}
