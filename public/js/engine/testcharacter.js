// The Newbie Room's test character for "Test all Hallucinations" (Jason, 2026-12-28): "a new character that is capable of
// seeing all the hallucinations". c.ghostTest makes that player's phone run them all (ui/hallucinations.js testTick).
import { createCharacter } from "./creation.js";
import { dicePoolForRating } from "./dice.js";
import { exertionMax } from "./rules.js";
import { ATTRIBUTE_AWARDS } from "./attrawards.js";
import { seedExploreTasks } from "./networktasks.js";

export const TEST_RATING = 10; // every Attribute, Null too: opens the Stats view, Insight, Black Market lines...
export function makeTestCharacter(choices, { party = {}, now = 0 } = {}) {
  const c = createCharacter({ ...choices, className: "Ghostwalker" });
  c.ghostTest = true;
  for (const key of Object.keys(c.attributes)) c.attributes[key] = { ...c.attributes[key], dice: dicePoolForRating(TEST_RATING), visible: true };
  c.insightUnlocked = 99;                                 // every Insight their INT allows
  c.holdLocked = false;
  c.attrAwards = ATTRIBUTE_AWARDS.map((a) => a.count);    // (no award cards for the Attributes they start with)
  c.exertion.max = c.exertion.current = exertionMax(c);
  c.reverenceUnlocked = true; c.reverence = 5;            // #68 needs some to spend, and room for more
  c.ghostPenalty = 0;
  c.karma = 100; c.yomi = 20;                             // #16 counts them back up
  seedExploreTasks(c, { ...party, [c.id]: c }, now);      // #32 rewrites the Network's tasks
  return c;
}
