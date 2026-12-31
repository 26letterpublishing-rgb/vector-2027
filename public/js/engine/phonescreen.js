// The little phone on the stream overlay (Jason, 2026-12-30: "a tiny phone icon next to each player that shows what they
// are looking at"): which of seven icons a player's screen gets. Plain data; the page side is ui/phonescreen.js.
// Only the screens named here are ever told apart. Anything else, and everything secret (the Black Market, messages,
// hallucinations, self-checks, Insight and Null rolls), is the same "phone"*. The player's own phone decides, before
// anything is sent.
export const PHONE_SCREENS = ["map", "sheet", "gear", "net", "dice", "phone", "off"];
export const cleanScreen = (s) => (PHONE_SCREENS.includes(s) ? s : "phone");
const TABS = { attributes: "sheet", vitals: "sheet", actions: "sheet", network: "net", equipment: "gear" };

// zones: what is on top at a few spots down the middle of the screen: "app" (the fight or home page), "sheet" (the open
//   sheet or the shade behind it), "dice" (a roll's window or its dice), "shop" (Cart Mart); anything else is not known.
// tab: the sheet's open tab, or "". fight: a fight is on. check: null, or the GM's check they are answering now.
export function phoneScreen({ hidden = false, zones = [], tab = "", fight = false, check = null }) {
  if (hidden) return "off";
  if (!zones.length || zones.some((z) => !["app", "sheet", "dice", "shop"].includes(z))) return "phone";
  if (zones.includes("dice")) return check ? (privateCheck(check) ? "phone" : "dice") : fight ? "dice" : "phone";
  if (zones.includes("shop")) return "gear";
  if (tab) return TABS[tab] || "phone";
  return fight && zones.every((z) => z === "app") ? "map" : "phone";
}
export const privateCheck = (c) => Boolean(c.self || c.quiet || c.kicker || c.attr === "NUL");
