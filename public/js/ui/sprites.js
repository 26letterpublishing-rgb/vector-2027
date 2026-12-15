// Approved character icons (03 Other Resources/Image Assets/Approved Character icons).
// Any player may use any icon. Each sheet is 256x64: stand, left arm, right arm, prone.
// A sheet may instead be 384x64, with two action frames after those four:
// melee (arm out in a strike) and shoot (arms forward, aiming) (Jason, 2026-12-02).
export const SPRITES = ["Analyst", "Anti-Network-Rebel", "Bike-Messenger", "Black-Courier", "Box-Utility-Robot", "Building-Caretaker", "Businessman", "Chaos-Engineer", "City-Puppetmaster", "Combat-Specialist", "Commuter", "Construction-Worker", "Cyborg-Reinforced-Leg", "Cyborg-Synthetic-Arm", "Data-Auditor", "Digital-Ghosts", "Draco-Prime", "Drone-Shepherd", "Female-Sprites-Transparent", "Future-Broker", "Gadgeteer", "Ghostwalker", "Grey-Female", "Grey-Formal", "Grey-Streetwear", "Grey-Workwear", "Greys-Revised", "Heavy-Service-Robot", "Investigator", "Invisible-Investigator", "Laborer", "Line-Cook", "Mechanic", "Network-Interpreter", "Night-Shift-Nurse", "Nordic-Flaxen", "Overlay-Tactician", "Pattern-Breaker", "Scientist", "Signal-Hunter", "Social-Manipulator", "Statistics-Junkies", "Street-Musician", "Surveillance-Specialist", "Tourist", "Xithx"];
// Icons a player can choose: not the Xithx one (Xithx are NPCs only; Jason,
// 2026-11-30: "also remove the top down xithx inspired icon from pc
// selection"). The GM's NPC editor still offers every icon.
export const PC_SPRITES = SPRITES.filter((s) => s !== "Xithx");
// The name shown for an icon (Jason, 2026-12-14). Only the label changes: saved characters keep the file name.
const SPRITE_LABELS = { "Female-Sprites-Transparent": "Incognito Female", "Grey-Female": "Grey Citizen" };
export const spriteLabel = (s) => SPRITE_LABELS[s] || String(s).replaceAll("-", " ");

// How many 64x64 frames a sheet has (4, or 6 with melee and shoot), read
// from the picture's width (Jason, 2026-12-02). 4 until the picture loads;
// the answer is cached per sheet.
const sheetFrameCounts = new Map();
export function sheetFrames(sheet) {
  const known = sheetFrameCounts.get(sheet);
  if (typeof known === "number") return known;
  if (!known && typeof Image !== "undefined") {
    const img = new Image();
    sheetFrameCounts.set(sheet, img); // still loading
    img.onload = () => sheetFrameCounts.set(sheet, img.naturalWidth >= 384 ? 6 : 4);
    img.onerror = () => sheetFrameCounts.set(sheet, 4);
    img.src = `assets/sprites/${sheet}-256x64.png`;
  }
  return 4;
}
