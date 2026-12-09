// Footwear that changes Move Speed (Jason, 2026-12-08): "make 50% of footwear adjust your move speed by anywhere from -3
// to +4. Make the modifiers a bit conservative, and have their armor bonuses compensate for the move speed adjustments."
// "Adjust Combat Boots so they give -2 Move speed." Keyed by Cart Mart catalog id or Black Market item id. Applies while
// worn. Move Speed never goes below 1, for any reason (Jason, 2026-12-08). A counterfeit Black Market piece does nothing*.
// Kept apart from shop.js so rules.js can read it (shop.js imports rules.js).
import { ARMOR_SLOTS } from "./armor.js";

export const GEAR_MOVE = {
  "combat-boots": -2,
  "running-shoes": 1,
  "skate-shoes": 1,
  "track-spikes": 2,
  "steel-toe-work-boots": -1,
  "ghoststep-sneakers": 2,
  "iron-tread-boots": -2,
};
export const gearMoveOf = (item) => (item && !item.fake ? GEAR_MOVE[item.catalogId || item.blackMarket] || 0 : 0);

// The Move Speed change from everything worn.
export function wornMoveMod(character) {
  let n = 0;
  for (const slot of ARMOR_SLOTS) {
    const uid = character?.worn?.[slot];
    if (uid) n += gearMoveOf((character.items || []).find((i) => i.uid === uid));
  }
  return n;
}
