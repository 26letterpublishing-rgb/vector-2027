// Dice pools and Attribute Check totals. Pure functions, no randomness here:
// results come from the physical dice animation (or from tests).

// Rating contributed by each die size: d4 = 1, d6 = 2, d8 = 3, d10 = 4.
export function ratingForDice(pool) {
  return pool.reduce((total, sides) => total + (sides - 2) / 2, 0);
}

// The cheapest purchase path for a Rating: add d4s until there are four,
// then upgrade one die at a time (d4 -> d6 -> d8 -> d10 -> d12), lowest die first.
// Rating 1 = 1d4, 2 = 2d4, 5 = d6+3d4, 16 = 4d10, 17 = d12+3d10, 20 = 4d12.
export const TOP_RATING = 20;
export function dicePoolForRating(rating) {
  const target = Math.max(1, Math.min(TOP_RATING, Math.round(rating)));
  const pool = [4];
  while (ratingForDice(pool) < target) {
    if (pool.length < 4) pool.push(4);
    else {
      const lowest = pool.indexOf(Math.min(...pool));
      pool[lowest] += 2;
    }
  }
  return pool.sort((a, b) => b - a);
}

export function largestDie(pool) {
  return Math.max(...pool);
}

// Keep the two highest results. With one die, use that die.
export function keepHighestTwo(results) {
  return [...results].sort((a, b) => b - a).slice(0, 2);
}

// Attribute Check total.
//   results       every die rolled (including an Exertion d12)
//   skill         Skill level added to the kept dice
//   modifier      situational modifiers (advantage, phase modifiers)
//   corePenalty   1 per missing Core mark
//   discardHighest  Recovery rule for Dodge: drop the single highest die first
// A total never goes below 0. If discarding leaves no dice, the total is 0
// regardless of modifiers.
// A check against a target number (Jason, 2026-12-01): success at the number or more; a critical
// success at double it or more; a critical failure at half of it or less. With no target number
// (a self-imposed check) there's no success, failure or critical.
// fame: 15 Minutes of Fame (the 15 Ball), every success is a critical one.
export function checkVerdict(total, dc, fame = false) {
  if (!dc) return { success: null, critical: null };
  return { success: total >= dc, critical: total >= dc * 2 || (fame && total >= dc) ? "success" : total <= dc / 2 ? "fail" : null };
}
// secret: the Difficulty isn't told.
export const verdictText = (total, dc, secret = false, fame = false) => {
  const v = checkVerdict(total, dc, fame);
  if (v.success == null) return null;
  const word = v.critical === "success" ? "Critical success" : v.critical === "fail" ? "Critical failure" : v.success ? "Success" : "Failed";
  return secret ? word : `${word} (needed ${dc})`;
};

export function checkTotal({ results, skill = 0, modifier = 0, corePenalty = 0, discardHighest = false }) {
  const sorted = [...results].sort((a, b) => b - a);
  const discarded = discardHighest ? sorted.slice(0, 1) : [];
  const remaining = discardHighest ? sorted.slice(1) : sorted;
  if (remaining.length === 0) {
    return { total: 0, kept: [], discarded, remaining, keptSum: 0, skill, modifier, corePenalty, emptied: true };
  }
  const kept = keepHighestTwo(remaining);
  const keptSum = kept.reduce((sum, value) => sum + value, 0);
  const total = Math.max(0, keptSum + skill + modifier - corePenalty);
  return { total, kept, discarded, remaining, keptSum, skill, modifier, corePenalty, emptied: false };
}

// Damage rolls add every die.
export function damageSum(results) {
  return results.reduce((sum, value) => sum + value, 0);
}
