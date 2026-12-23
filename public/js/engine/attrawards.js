// 6 and 8 Attributes unlocked: 20 and 30 XP, once each (Jason, 2026-12-22). Null counts. Characters who were already
// past a mark when this was added get it too. The GM's computer gives it (LobbyHost.noteAttributeAwards); the phone
// shows the card once (fight/cards.js checkAttributeAwards).
import { attributeKeys } from "./config.js";

export const ATTRIBUTE_AWARDS = [{ count: 6, xp: 20 }, { count: 8, xp: 30 }];
export const unlockedAttributes = (c) => attributeKeys(c).filter((k) => c?.attributes?.[k]?.visible);

// Gives every award this character has reached and not had. Returns the ones given now.
export function giveAttributeAwards(c) {
  if (!c?.attributes) return [];
  const had = Array.isArray(c.attrAwards) ? c.attrAwards : [];
  const n = unlockedAttributes(c).length;
  const now = ATTRIBUTE_AWARDS.filter((a) => n >= a.count && !had.includes(a.count));
  if (!now.length) return [];
  c.attrAwards = [...had, ...now.map((a) => a.count)];
  for (const a of now) c.xp = (c.xp || 0) + a.xp;
  return now;
}
