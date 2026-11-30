// Approved character icons (03 Other Resources/Image Assets/Approved Character icons).
// Any player may use any icon. Each sheet is 256x64: stand, left arm, right arm, prone.
export const SPRITES = ["Analyst", "Anti-Network-Rebel", "Bike-Messenger", "Black-Courier", "Box-Utility-Robot", "Building-Caretaker", "Businessman", "Chaos-Engineer", "City-Puppetmaster", "Combat-Specialist", "Commuter", "Construction-Worker", "Cyborg-Reinforced-Leg", "Cyborg-Synthetic-Arm", "Data-Auditor", "Digital-Ghosts", "Draco-Prime", "Drone-Shepherd", "Female-Sprites-Transparent", "Future-Broker", "Gadgeteer", "Ghostwalker", "Grey-Female", "Grey-Formal", "Grey-Streetwear", "Grey-Workwear", "Greys-Revised", "Heavy-Service-Robot", "Investigator", "Invisible-Investigator", "Laborer", "Line-Cook", "Mechanic", "Network-Interpreter", "Night-Shift-Nurse", "Nordic-Flaxen", "Overlay-Tactician", "Pattern-Breaker", "Scientist", "Signal-Hunter", "Social-Manipulator", "Statistics-Junkies", "Street-Musician", "Surveillance-Specialist", "Tourist", "Xithx"];
// Icons a player can choose: not the Xithx one (Xithx are NPCs only; Jason,
// 2026-11-30: "also remove the top down xithx inspired icon from pc
// selection"). The GM's NPC editor still offers every icon.
export const PC_SPRITES = SPRITES.filter((s) => s !== "Xithx");
