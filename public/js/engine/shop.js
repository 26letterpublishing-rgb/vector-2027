// Cart Mart: the everyday shop (Jason, 2026-11-28). It drone-delivers any
// non-black-market item; black-market goods get their own shop later.
// Prices are in Karma for now (a real currency may replace it later: each
// item carries its own `currency`). Delivery counts down on the play clock.
//
// The GM's computer runs every purchase (players can't fake one): it checks
// the price, takes the Karma and books the order. Orders wait on the
// character as { id, lines: [{ id, name, qty, color }], placedAt, arriveAt }
// (play clock ms) until the GM's computer delivers them into `items`.
//
// Wearables (anything with a `slot`) arrive as one item each, with their own
// colour and their own armor points (each can break separately):
//   { uid, kind: "Item", catalogId, name, color, slot, amount: 1, points: [{ shape, threshold, broken? }] }
// What's worn: character.worn = { chest|arms|legs|head: uid }.
// Guns arrive as one item each too, loaded (a full magazine):
//   { uid, kind: "Item", catalogId, name, color, slot: "holster", weapon, mag, amount: 1 }
// Ammo stacks as rounds: { kind: "Item", catalogId: "ammo-pst", name, ammo: "PST", amount: rounds }.
// Holstered guns: character.worn["hip-left" | "hip-right"] = uid.
import { parseArmor, ARMOR_SLOTS } from "./armor.js";
import { hpThreshold, armorThreshold } from "./rules.js";
import { extraStabilityPoints } from "./extrastability.js";
import { canBuff, rollAftermarket } from "./aftermarket.js"; // Black Courier: Aftermarket
import { whitePhosFor } from "./whitephos.js"; // Black Courier: White Phosphorus
import { skinArmor } from "./ninja.js";
import { sixOver, sixPoints } from "./sixball.js";
import { ammoOfGun } from "./ammofor.js";
import { WEAPONS, AMMO, ammoBoxName, MECHS, GRENADES, ATTACHMENTS, ATTACHMENT_FITS, MAX_ATTACHMENTS, withAttachments } from "./config.js";

// Jason's starter list (early game), 2026-11-28. armor: Chest/Head as listed,
// Arms/Legs combine (see armor.js).
const MIN = 60, HOUR = 3600, DAY = 86400;
const WEAR = [
  ["bicycle-helmet", "Bicycle Helmet", "Basic head protection for cyclists.", ["Red", "Blue", "Orange", "Yellow", "White"], "head", "10S", 8, 52],
  ["knee-pads", "Knee Pads", "Basic knee protection for cyclists.", ["Black", "White", "Orange", "Grey"], "legs", "3S 3S", 4, 37],
  ["elbow-pads", "Elbow Pads", "Basic elbow protection for cyclists.", ["Black", "White", "Orange", "Grey"], "arms", "4S 4S", 6, 40],
  ["leather-jacket", "Leather Jacket", "Not actual leather.", ["Black"], "chest", "10S 8S 5S 5S", 35, 12 * MIN],
  ["construction-helmet", "Construction Helmet", "OSHA approved.", ["Bright Orange", "Yellow", "White"], "head", "12S", 20, 20 * MIN], // was 20T (Jason, 2026-11-30: too good)
  ["kevlar-vest", "Kevlar Vest", "Official Vest of HOT Agents.", ["Black", "Grey", "Camo", "Grey Camo"], "chest", "3T 25S 15S 10S 1T", 53, DAY],
  ["fingerless-gloves", "Fingerless Gloves", "Everyone's wearing them!", ["Black", "Grey", "Red", "Blue", "White", "Camo"], "arms", "2S 2S", 5, 12],
  ["combat-boots", "Combat Boots", "Steel toe for the working man.", ["Black", "Forest Green", "Brown", "Tan"], "feet", "8S 6S", 15, 5 * HOUR], // was 10T 20S (Jason, 2026-11-30: too good). Feet and Move Speed −2 (Jason, 2026-12-08; gearmove.js)
  // "At least 8 colors"
  ["hoodie", "Hoodie", "Great style for hackers and suspicious characters!", ["Black", "Grey", "Navy", "Red", "Forest Green", "Purple", "Pink", "Mustard"], "chest", "5S 5S 2S", 7, 8],
  ["blue-hat", "Blue Hat", "This one is blue!", ["Blue"], "head", "", 3, 12],
  // The first test item; now a head-slot hat with no armor, like the Blue Hat.
  ["red-hat", "Red Hat", "A bright red cap. Bold, breezy, unmistakably you!", ["Red"], "head", "", 2, 45],
  // More armor and clothing (Jason, 2026-12-08: "each slot has at least 8 options ... A couple can be cosmetic like the
  // blue hat, but most should add some sort of small buff to Armor"), and the new Feet slot ("at least 8 legwear and 8
  // footwear"; half the footwear changes Move Speed, gearmove.js). The approved list: ../New Gear Proposal.md.
  ["beanie", "Beanie", "Warm, soft, slightly suspicious.", ["Black", "Grey", "Navy", "Red", "Forest Green", "Mustard"], "head", "3S", 4, MIN],
  ["hockey-mask", "Hockey Mask", "Goalie grade. Terrifying in any other context.", ["White", "Black", "Grey"], "head", "6S", 9, 30 * MIN],
  ["motorcycle-helmet", "Motorcycle Helmet", "Full face, tinted visor.", ["Black", "White", "Red", "Blue", "Grey"], "head", "15S", 28, 4 * HOUR],
  ["graphic-tee", "Graphic Tee", "Says something ironic about the Network.", ["Black", "White", "Grey", "Red", "Blue", "Forest Green", "Purple", "Pink"], "chest", "", 3, 30],
  ["puffer-jacket", "Puffer Jacket", "Like wearing a sleeping bag. Surprisingly padded.", ["Black", "Navy", "Red", "Forest Green", "Mustard", "White"], "chest", "6S 4S 4S", 14, HOUR],
  ["trench-coat", "Trench Coat", "For people who stand in the rain on purpose.", ["Tan", "Black", "Grey", "Brown"], "chest", "8S 6S 6S", 24, 3 * HOUR],
  ["security-vest", "Security Vest", "Mall-cop standard issue.", ["Black", "Navy", "Grey"], "chest", "12S 8S", 32, 6 * HOUR],
  ["wrist-guards", "Wrist Guards", "Skateboard approved.", ["Black", "White", "Red", "Blue"], "arms", "3S 3S", 5, MIN],
  ["tattoo-sleeves", "Tattoo Sleeves", "Instant ink. Washes off. Mostly.", ["Black", "Grey"], "arms", "", 3, 30],
  ["motorcycle-gloves", "Motorcycle Gloves", "Armored knuckles, grippy palms.", ["Black", "Brown", "Red"], "arms", "4S 4S", 12, 30 * MIN],
  ["leather-bracers", "Leather Bracers", "Hand-stitched. Probably.", ["Brown", "Black", "Tan"], "arms", "5S 5S", 14, 30 * MIN],
  ["track-pants", "Track Pants", "Three stripes of pure confidence.", ["Black", "Navy", "Red", "Forest Green", "Grey", "Purple"], "legs", "", 4, MIN],
  ["denim-jeans", "Denim Jeans", "Pre-ripped for your convenience.", ["Blue", "Black", "Grey", "White"], "legs", "2S 2S", 6, 10 * MIN],
  ["cargo-pants", "Cargo Pants", "Pockets for days.", ["Tan", "Black", "Forest Green", "Camo", "Grey Camo"], "legs", "3S 3S", 8, 20 * MIN],
  ["carpenter-pants", "Carpenter Pants", "Double knees, hammer loop, zero carpentry required.", ["Tan", "Brown", "Black", "Navy"], "legs", "4S 4S", 11, HOUR],
  ["shin-guards", "Shin Guards", "Soccer moms swear by them.", ["Black", "White", "Red", "Blue"], "legs", "5S 5S", 10, HOUR],
  ["sandals", "Sandals", "Socks optional. Please, no socks.", ["Black", "Brown", "Tan", "Blue"], "feet", "", 3, 30],
  ["running-shoes", "Running Shoes", "Light, springy and built to go.", ["White", "Black", "Red", "Blue", "Pink", "Mustard"], "feet", "", 12, HOUR],
  ["skate-shoes", "Skate Shoes", "Flat soles, quick feet, scuffed toes.", ["Black", "White", "Red", "Navy"], "feet", "2S", 14, HOUR],
  ["track-spikes", "Track Spikes", "Made for the 100-meter dash, not the sidewalk.", ["White", "Red", "Blue", "Mustard"], "feet", "", 30, HOUR],
  ["motorcycle-boots", "Motorcycle Boots", "Built for asphalt.", ["Black", "Brown"], "feet", "7S 5S", 20, 4 * HOUR],
  ["steel-toe-work-boots", "Steel-Toe Work Boots", "Heavy, safe and in no hurry.", ["Tan", "Brown", "Black"], "feet", "10S 8S", 22, 4 * HOUR],
];

// Everyday items (Jason, 2026-11-30): "random stuff ... Non-combat stuff like
// toys and gifts. These will cost low Karma but would add a ton of flavor."
// About 4 per category; drones bring them in seconds, heavy things in about
// an hour. Names and blurbs by Claude Code, based on Jason's SCP 2e list.
// [id, name, blurb, picture (emoji), category, Karma, delivery seconds]
const EVERYDAY = [
  ["ev-playing-cards", "Playing Cards", "52 cards, 2 jokers, 0 instructions.", "🃏", "Toys and Games", 2, 15],
  ["ev-squirt-gun", "Super Squirt Gun", "Not a weapon. Please stop asking our drones.", "💦", "Toys and Games", 6, 20],
  ["ev-rc-car", "Remote-Controlled Car", "Drives itself back to the store if you lose interest.", "🏎️", "Toys and Games", 14, 30],
  ["ev-fireworks", "Fireworks", "Celebrate nothing in particular! District permits sold separately.", "🎆", "Toys and Games", 9, 45],
  ["ev-rations", "Rations (one day)", "Nutritionally complete. Emotionally incomplete.", "🥫", "Groceries", 3, 15],
  ["ev-noodles", "Instant Noodles (12-pack)", "Just add water. Water sold separately.", "🍜", "Groceries", 4, 15],
  ["ev-salt", "Bag of Salt", "For cooking, roads, or whatever you're into.", "🧂", "Groceries", 1, 10],
  ["ev-liquor", "Bottle of Liquor", "Age checked by your phone. Your phone says yes.", "🍾", "Groceries", 12, 20],
  ["ev-toolbox", "Toolbox (110 pieces)", "Heavy. Our strongest drone is on it.", "🧰", "Home Improvement", 15, HOUR],
  ["ev-wrench", "Wrench", "Fits most bolts. Fits all hands.", "🔧", "Home Improvement", 5, 20],
  ["ev-spray-paint", "Spray Paint", "Perfect for murals of apartments that haven't been built yet.", "🎨", "Home Improvement", 4, 15],
  ["ev-extinguisher", "Fire Extinguisher", "Not responsible for fires started by other Cart Mart products.", "🧯", "Home Improvement", 18, HOUR],
  ["ev-notebook", "Notebook", "Paper! Nobody can read it but you. Probably.", "📓", "Books", 2, 10],
  ["ev-crime-boss", "Crime Boss: The Novel", "The hit show, now with fewer pictures. Season 4 spoilers inside.", "📕", "Books", 5, 15],
  ["ev-cookbook", "100 Ways to Love Rations", "A cookbook for the realistic chef.", "📗", "Books", 7, 20],
  ["ev-karma-and-you", "Your Karma and You", "The self-help classic. Reading it earns no Karma.", "📘", "Books", 9, 15],
  ["ev-flashlight", "Flashlight", "Bright, light, and only a little smart.", "🔦", "Electronics", 4, 15],
  ["ev-radio", "AM/FM Radio", "Every Paramedia station! Only Paramedia stations.", "📻", "Electronics", 8, 20],
  ["ev-video-camera", "Video Camera", "Records in 8K. Uploads automatically. Can't be turned off.", "📹", "Electronics", 22, 30],
  ["ev-laser-pointer", "Laser Pointer", "Keeps cats busy. Keeps drones curious.", "🔴", "Electronics", 3, 10],
  ["ev-goldfish", "Goldfish", "Delivered in a sealed bag by a very careful drone.", "🐠", "Pets", 6, 30],
  ["ev-chew-toy", "Squeaky Chew Toy", "Squeaks at a pitch only your downstairs neighbor can hear.", "🦴", "Pets", 2, 10],
  ["ev-pet-food", "Pet Food (40 lb bag)", "Heavy. Your pet will wait. Your pet will not wait quietly.", "🐾", "Pets", 9, HOUR],
  ["ev-cat-tree", "Cat Tree", "Your cat will sit in the box it came in.", "🐈", "Pets", 20, HOUR],
  ["ev-nail-polish", "Simpology Nail Polish", "86 Microbots of speed! Removal treatments sold separately.", "💅", "Beauty & Health", 25, 30],
  ["ev-sunglasses", "Sunglasses", "Look mysterious to every camera in the district.", "🕶️", "Beauty & Health", 6, 15],
  ["ev-toothbrush", "Toothbrush", "Bristles approved by your dental insurer, probably.", "🪥", "Beauty & Health", 1, 10],
  ["ev-sunscreen", "Sunscreen", "SPF 2082.", "🧴", "Beauty & Health", 3, 10],
  ["ev-car-battery", "Car Battery", "Heavy. Please be home. Please be strong.", "🔋", "Automotive", 25, HOUR],
  ["ev-tire", "Spare Tire", "Rolls itself to your door. Not really. It's heavy.", "🛞", "Automotive", 30, HOUR],
  ["ev-air-freshener", "Air Freshener", "New Car Scent, for the car you lease.", "🌲", "Automotive", 1, 10],
  ["ev-roadside-kit", "Roadside Emergency Kit", "Cones, a flare, and a number that puts you on hold.", "🚧", "Automotive", 12, 30],
  ["ev-led-fingertips", "LED Fingertips", "Glow in 16 million colors. Installed at your nearest LifeLease clinic, queue not included.", "💡", "Cybernetics", 15, 30],
  ["ev-chrome-tooth", "Chrome Tooth", "One shiny tooth. Bite responsibly.", "🦷", "Cybernetics", 12, 20],
  ["ev-port-caps", "Implant Port Dust Caps", "Keep lint out of your hardware. Pack of 10.", "🔌", "Cybernetics", 4, 10],
  ["ev-forearm-case", "Forearm Phone Holster", "Your required phone, now required in your arm.", "📱", "Cybernetics", 20, 30],
  ["ev-tent", "Tent (2 person)", "Sets up in seconds. Packs away never.", "⛺", "Outdoors", 22, HOUR],
  ["ev-compass", "Compass", "Points north. Your phone already knew that.", "🧭", "Outdoors", 4, 15],
  ["ev-umbrella", "Umbrella", "Keeps the rain off. Keeps drones off, sometimes.", "☂️", "Outdoors", 5, 15],
  ["ev-bug-spray", "Insect Repellent", "Works on bugs. Results on drones may vary.", "🦟", "Outdoors", 3, 10],
];

// Medical (Jason, 2026-12-06; the sheet's "Cart Mart Medical" tab): used from the
// Equipment tab (engine/itemuse.js). [id, name, blurb, emoji, Karma, delivery seconds, charges]
const MEDICAL = [
  ["cm-first-aid", "First Aid Kit", "Restores Stability and Core to full. Yours, or someone else's. Someone who is down gets back up with 5 Core. Single use.", "🩹", 25, MIN, null],
  ["cm-defib", "Defibrillator", "Brings someone who is down back to 1 Core. 3 charges; they recharge when you rest.", "⚡", 60, 20 * MIN, 3],
];

// Guns (Jason, 2026-11-28): stats live in config.js WEAPONS. A gun goes in a
// holster (two hip holsters by default; clothing may add more later).
// [id, name, blurb, colors, price, deliverySeconds]
const GUNS = [
  ["ultralight-pistol", "UltraLight Pistol", "Very concealable.", ["Grey", "Black", "Pink"], 50, 48 * HOUR],
  ["my-first-glock", "My First Glock", "Reliable.", ["Grey", "Silver", "Black"], 75, 48 * HOUR],
  ["m2911", "M2911", "Polished metal. American made.", ["Silver", "Gold", "Light Grey"], 175, 48 * HOUR],
  ["ultraheavy-pistol", "UltraHeavy Pistol", "Not concealable.", ["Grey", "Black", "Pink", "Gold", "Rainbow"], 280, 48 * HOUR],
  ["bearkiller", "Bearkiller", "Scoped handcannon.", ["Black", "Brown"], 400, 48 * HOUR],
  // Jason's three "very unique" weapons (2026-11-28). Katana colours are the hilt's.
  ["katana", "Katana Blade", "Made in Japan.", ["Black", "Red", "White"], 350, HOUR],
  ["combat-rifle", "Combat Rifle", "3RB option.", ["Black", "Camo"], 400, 48 * HOUR],
  ["rocket-launcher", "Rocket Launcher", "Obliterate your enemy!", ["Green", "Camo"], 5000, 7 * DAY],
  // Phase 1 of the weapon sheet (2026-11-29): prices from Jason's sheet;
  // blurbs, colours and delivery times are Claude Code's.
  ["standard-knife", "Standard-Issue Knife", "Cheap, quick, always there.", ["Black", "Tan", "Forest Green"], 40, 30 * MIN],
  ["compact-pdw", "Compact PDW", "The all-round SMG.", ["Black", "Tan", "Grey"], 300, 48 * HOUR],
  ["varmint-rifle", "Varmint Rifle", "Reliable long shots.", ["Brown", "Black"], 250, 48 * HOUR],
  ["combat-shotgun", "Combat Shotgun", "Standard issue. Just reliable.", ["Black", "Tan", "Camo"], 250, 48 * HOUR],
  ["officer-9", "Officer 9", "The honest police sidearm.", ["Black", "Grey", "Navy"], 120, 48 * HOUR],
  ["buzzsaw-machine-pistol", "Buzzsaw Machine Pistol", "Point-blank shredder.", ["Black", "Orange", "Grey"], 190, 48 * HOUR],
  ["snub-nose-38", ".38 Snub Nose", "A cheap backup gun.", ["Silver", "Black"], 90, 48 * HOUR],
  ["moonclip-model", "Moonclip Model", "The practical revolver.", ["Silver", "Black", "Gold"], 230, 48 * HOUR],
  ["seven-shot-nagant", "Seven-Shot Nagant", "A sharpshooter's revolver.", ["Grey", "Black"], 200, 48 * HOUR],
  ["sprayer-mini-smg", "Sprayer Mini-SMG", "Hose a doorway.", ["Black", "Grey", "Pink"], 180, 48 * HOUR],
  ["recoil-free-kriss", "Recoil-Free Kriss", "Full Auto without the kick.", ["Black", "Tan", "White"], 450, 48 * HOUR],
  ["stubby-bullpup", "Stubby Bullpup", "A long gun in a pistol's spot.", ["Black", "Grey", "Camo"], 240, 48 * HOUR],
  ["brrrt-2000-knockoff", "Brrrt-2000 Knockoff", "Full Auto for pocket change.", ["Grey", "Yellow", "Black"], 80, 48 * HOUR],
  ["pump-shotgun", "Pump Shotgun", "The classic shotgun.", ["Black", "Brown", "Camo"], 260, 48 * HOUR],
  ["sawed-off", "Sawed-Off", "A shotgun you can hide.", ["Brown", "Black"], 140, 48 * HOUR],
  ["slug-gun", "Slug Gun", "A shotgun that reaches.", ["Black", "Forest Green"], 300, 48 * HOUR],
  ["lever-action-shotgun", "Lever-Action Shotgun", "Spin it, fire again.", ["Brown", "Black"], 330, 48 * HOUR],
  ["service-bolt-action", "Service Bolt-Action", "Long-range starter rifle.", ["Brown", "Forest Green"], 300, 48 * HOUR],
  ["battle-rifle", "Battle Rifle", "Hits harder than the Combat Rifle.", ["Black", "Tan", "Camo"], 600, 48 * HOUR],
  ["carbine", "Carbine", "Moves and shoots.", ["Black", "Tan"], 380, 48 * HOUR],
  ["bullpup-rifle", "Bullpup Rifle", "The indoor rifle.", ["Black", "Grey", "Tan"], 520, 48 * HOUR],
  ["brush-gun-lever-rifle", "Brush Gun Lever Rifle", "Cheap and fast.", ["Brown", "Black"], 180, 48 * HOUR],
  ["rust-bucket", "Rust Bucket", "It (usually) fires.", ["Brown", "Grey"], 120, 48 * HOUR],
  ["hunting-rifle-3006", "Hunting Rifle .30-06", "Big damage at long range.", ["Brown", "Camo"], 400, 48 * HOUR],
  ["lever-action-4570", "Lever-Action .45-70", "Fast follow-up shots.", ["Brown", "Black"], 450, 48 * HOUR],
  ["longbow-sniper", "Longbow Sniper", "The standard sniper rifle.", ["Black", "Tan", "Camo"], 1500, 72 * HOUR],
  ["old-faithful", "Old Faithful", "The cheapest way into sniping.", ["Brown", "Forest Green"], 900, 72 * HOUR],
  ["machete", "Machete", "Fast, cheap, useful.", ["Black", "Forest Green", "Orange"], 120, HOUR],
  // Phase 2 (2026-11-29).
  ["pocket-derringer", "Pocket Derringer", "Fits anywhere.", ["Silver", "Gold", "Black"], 40, 48 * HOUR],
  ["coach-gun", "Coach Gun", "Two barrels of bad news.", ["Brown", "Black"], 180, 48 * HOUR],
  ["safari-double-rifle", "Safari Double Rifle", "The most damage in one turn from a rifle.", ["Brown", "Black"], 1100, 72 * HOUR],
  ["officer-9-akimbo-pair", "Officer 9 Akimbo Pair", "Two chances to hit every turn.", ["Black", "Grey", "Navy"], 260, 48 * HOUR],
  ["micro-uzi-pair", "Micro Uzi Pair", "The loudest option.", ["Black", "Grey"], 360, 48 * HOUR],
  ["flare-pistol", "Flare Pistol", "Keep them burning while you run.", ["Orange", "Red", "Yellow"], 55, 48 * HOUR],
  ["dragons-breath", "Dragon's Breath", "Fire and fear.", ["Black", "Red"], 420, 48 * HOUR],
  ["hushpuppy", "Hushpuppy", "Assassins open fights with it.", ["Black", "Grey"], 160, 48 * HOUR],
  ["whisper-smg", "Whisper SMG", "Quiet room-clearing.", ["Black", "Grey"], 340, 48 * HOUR],
  ["whisper-rifle", "Whisper Rifle", "A silent opener at range.", ["Black", "Forest Green"], 680, 48 * HOUR],
  ["ghillie-stalker", "Ghillie Stalker", "The best hunting rifle.", ["Camo", "Forest Green", "Tan"], 1300, 72 * HOUR],
  ["nightjar-suppressed", "Nightjar Suppressed", "The silent killer.", ["Black", "Grey"], 1700, 72 * HOUR],
  ["marksman-dmr", "Marksman DMR", "Picks people off turn after turn.", ["Black", "Tan", "Camo"], 750, 48 * HOUR],
  ["rattler-semi-auto", "Rattler Semi-Auto", "Fires again and again once set up.", ["Black", "Tan"], 2200, 72 * HOUR],
  ["shortstop-bullpup", "Shortstop Bullpup", "Snipe on the move.", ["Black", "Grey", "Tan"], 1800, 72 * HOUR],
  ["elk-hunter", "Elk Hunter (bipod)", "For patient shooters.", ["Brown", "Camo"], 700, 48 * HOUR],
  ["nitro-express-600", ".600 Nitro Express", "Turns Perception into a wrecking ball.", ["Silver", "Black"], 520, 48 * HOUR],
  ["big-game-458", "Big Game .458", "Stops anything that charges you.", ["Brown", "Black"], 900, 48 * HOUR],
  ["beanbag-riot-gun", "Beanbag Riot Gun", "Arrests, not funerals.", ["Orange", "Yellow", "Black"], 150, 48 * HOUR],
  ["hand-cannon", "Hand Cannon", "Rifle damage from a pistol.", ["Silver", "Black"], 600, 48 * HOUR],
  ["peacemaker-six-shooter", "Peacemaker Six-Shooter", "Steady, and a gamble when you fan it.", ["Silver", "Black", "Gold"], 150, 48 * HOUR],
  ["big-iron", "Big Iron", "Duels at range.", ["Silver", "Black"], 280, 48 * HOUR],
  ["thunderclap-50", "Thunderclap .50", "One of the biggest shots in the game.", ["Black", "Tan"], 4000, 7 * DAY],
  ["lance-rail-sniper", "Lance Rail Sniper", "The best sniper rifle.", ["Black", "White"], 8000, 7 * DAY],
  ["anti-materiel-50", "Anti-Materiel .50", "Shoots through cover.", ["Black", "Tan"], 2500, 7 * DAY],
  ["squad-automatic", "Squad Automatic", "The flexible machine gun.", ["Black", "Camo"], 1500, 72 * HOUR],
  ["heavy-top-sniper", "Heavy Top Sniper", "The extreme sniper.", ["Black", "Grey Camo"], 5000, 7 * DAY],
  ["sovereign-auto-mag", "Sovereign Auto-Mag", "The end of the line for pistol fighters.", ["Silver", "Black", "Gold"], 2800, 7 * DAY],
  ["twin-fang", "Twin Fang", "Two big chances per turn.", ["Black", "Tan"], 3000, 7 * DAY],
  ["tempest-smg", "Tempest SMG", "The best SMG money can buy.", ["Black", "White", "Grey"], 2600, 7 * DAY],
  ["swarm-smart-smg", "Swarm Smart-SMG", "Fights crowds.", ["White", "Black"], 700, 48 * HOUR],
  ["cerberus-triple-barrel", "Cerberus Triple-Barrel", "Deletes whatever stands next to you.", ["Black", "Red"], 2400, 7 * DAY],
  ["the-last-word", "The Last Word", "The best revolver.", ["Silver", "Black", "Gold"], 1500, 72 * HOUR],
  ["gamblers-revolver", "Gambler's Revolver", "Pure chaos for 66 Karma.", ["Gold", "Red", "Black"], 66, 48 * HOUR],
  ["lock-step-smartgun", "Lock-Step Smartgun", "The best aimer for low DEX.", ["White", "Grey"], 400, 48 * HOUR],
  ["featherweight-magnum", "Featherweight Magnum", "The best pistol at its price, until it breaks.", ["Silver", "Black"], 320, 48 * HOUR],
  ["family-heirloom", "Family Heirloom", "Sentimental and cheap.", ["Brown"], 150, 48 * HOUR],
  ["sledgehammer", "Sledgehammer", "Huge damage for strong characters.", ["Grey", "Orange"], 220, 5 * HOUR],
  ["spear", "Spear", "Keeps people away from you.", ["Brown", "Black"], 160, HOUR],
  ["chainsaw", "Chainsaw", "Shreds anyone it catches.", ["Orange", "Yellow", "Red"], 600, 48 * HOUR],
  ["bullwhip", "Bullwhip", "Damage from 3 hexes away.", ["Brown", "Black"], 150, 30 * MIN],
  ["twin-daggers", "Twin Daggers", "Two chances to land a big hit.", ["Black", "Silver"], 180, 30 * MIN],
  ["riot-shield", "Riot Shield & Baton", "The tank's choice.", ["Black", "Navy"], 250, 48 * HOUR],
  ["electro-staff", "Electro-Staff", "Locks people down.", ["Blue", "Black"], 700, 48 * HOUR],
  ["rocket-hammer", "Rocket Hammer", "The most damage of any melee weapon.", ["Red", "Grey"], 1500, 72 * HOUR],
  ["pyroclastic-katana", "Pyroclastic Katana", "The best blade, if you dare.", ["Black", "Red", "Orange"], 2000, 7 * DAY],
  ["thunder-maul", "Thunder Maul", "Flattens crowds and Mechs alike.", ["Navy", "Grey", "Yellow"], 3000, 7 * DAY],
  ["punt-gun", "Punt Gun", "Wipes out a whole squad.", ["Brown", "Black"], 1200, 72 * HOUR],
  ["flamethrower", "Flamethrower", "Burns a room clear.", ["Red", "Black", "Camo"], 1600, 72 * HOUR],
  ["prototype-railgun", "Prototype Railgun", "The most powerful rifle.", ["White", "Black"], 3000, 7 * DAY],
  ["skyshot-flak-gun", "Skyshot Flak Gun", "Clears clustered groups.", ["Camo", "Grey"], 1800, 72 * HOUR],
  ["homing-launcher", "Homing Launcher", "A guaranteed blast on the one you care about.", ["Green", "Black"], 7500, 7 * DAY],
  ["door-kicker", "Door Kicker", "Make your own doors.", ["Black", "Orange"], 200, 48 * HOUR],
  ["mounted-heavy-mg", "Mounted Heavy MG", "A turret you carry.", ["Black", "Camo"], 3000, 7 * DAY],
  ["gatling-crank", "Gatling Crank", "For strong characters with poor reflexes.", ["Brown", "Gold"], 900, 72 * HOUR],
  ["lawnmower-minigun", "Lawnmower Minigun", "The biggest damage over time in the game.", ["Black", "Red", "Camo"], 6000, 7 * DAY],
  ["tranquilizer-rifle", "Tranquilizer Rifle", "Takes people alive.", ["Green", "Black"], 350, 48 * HOUR],
  ["marker-spotter-rifle", "Marker Spotter Rifle", "Support sniper for a team.", ["Orange", "Black"], 550, 48 * HOUR],
  ["phantom", "Phantom", "For the patient ghost.", ["Black", "Grey Camo"], 1900, 72 * HOUR],
  ["gold-plated-showpiece", "Gold-Plated Showpiece", "For the flashy rich character.", ["Gold"], 600, 48 * HOUR],
  ["dueling-pistol-pair", "Dueling Pistol Pair", "Wins the quick-draw standoff.", ["Silver", "Brown"], 180, 48 * HOUR],
  ["ricochet-special", "Ricochet Special", "Shoot around corners.", ["Silver", "Black"], 140, 48 * HOUR],
  ["briefcase-smg", "Briefcase SMG", "The spy's favorite.", ["Black", "Brown"], 260, 48 * HOUR],
  ["takedown-rifle", "Takedown Rifle", "Smuggle a rifle anywhere.", ["Black", "Tan"], 520, 48 * HOUR],
  ["lemat-grapeshot", "LeMat Grapeshot", "A revolver with an emergency shotgun.", ["Silver", "Brown"], 300, 48 * HOUR],
  ["two-way-grenade-rifle", "Two-Way Grenade Rifle", "A rifle with an answer to crowds.", ["Black", "Camo"], 1400, 72 * HOUR],
  ["masterwork-nodachi", "Masterwork Nodachi", "The swordsman's end-game blade.", ["Black", "Red", "White"], 2800, 7 * DAY],
  ["chicago-typewriter", "Chicago Typewriter", "Controls a whole hallway.", ["Black", "Brown"], 380, 48 * HOUR],
  ["light-machine-gun", "Light Machine Gun", "Holds a corridor alone.", ["Black", "Camo", "Tan"], 1200, 72 * HOUR],
  ["drum-auto-shotgun", "Drum Auto-Shotgun", "Ends close fights.", ["Black", "Camo"], 900, 72 * HOUR],
  ["elephant-cannon", "Elephant Cannon", "One shot, one kill.", ["Brown", "Black"], 2000, 72 * HOUR],
];
// A weapon's numbers for its Cart Mart card.
const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;
export const diceLabel = (dice) => Object.entries(dice.reduce((m, d) => ({ ...m, [d]: (m[d] || 0) + 1 }), {})).map(([d, n]) => `${n}d${d}`).join(" + ");
export const reachLabel = (w) => ((w.reach || 1) > 1 ? `up to ${w.reach} hexes away` : "adjacent hexes");
function gunStats(w) {
  const time = ["Time", `${w.phases.preparation.base} / ${w.phases.execution.base} / ${w.phases.recovery.base} s`];
  const special = w.special ? [["Special", w.special]] : [];
  if (w.kind === "melee") {
    return [
      ["To-Hit", signed(w.toHit)], ["Damage", `${diceLabel(w.damageDice)} × ${w.damageAttribute}`], ["Reach", reachLabel(w)],
      ...(w.hands === 2 ? [["Hands", "two hands only"]] : [["One hand", w.oneHandDice ? `${diceLabel(w.oneHandDice)} damage` : "no change"], ["Two hands", "no change"]]), time, ...special,
    ];
  }
  return [
    ["To-Hit", signed(w.toHit)],
    // Shotgun spread: the dice fall off with distance, and there's no range penalty.
    ["Damage", w.spread ? `${diceLabel(w.spread[0].dice)} close → ${diceLabel(w.spread[w.spread.length - 1].dice)} far, × ${w.damageAttribute}` : `${diceLabel(w.damageDice)} × ${w.damageAttribute}`],
    ["Range", w.spread ? "spread (no range penalty)" : w.minRange ? `${w.range} (min ${w.minRange})` : String(w.range)],
    ["Aim", `+${w.aimBonus} each`],
    ...(w.hands === 2 ? [["Hands", "two hands only"]] : [["One hand", w.oneHandMod ? signed(w.oneHandMod) : "no change"], ["Two hands", w.twoHandBonus ? signed(w.twoHandBonus) : "no change"]]),
    time, ...special,
  ];
}

// Attachment listings (the sheet's Accessories tab).
const ATTACHMENT_BLURB = { silencer: "Shhh.", scope: "See them before they see you.", "extended-mag": "More rounds, same gun.", tripod: "Rock steady on the ground." };
const ATTACHMENT_EFFECT = {
  silencer: "Quiet shots: no Dodge for someone who hasn't filled their Decision meter yet this fight. −1 range.",
  scope: "+3 range, +2 To-Hit, +1 s Preparation on every shot.",
  "extended-mag": "+50% magazine (rounded down), no penalty.",
  tripod: "Set Up Tripod (0.5 / 1 / 0.5 s) while prone: +5 To-Hit with that gun until you stand up.",
};
const ATTACHMENT_WHERE = {
  silencer: "Most pistols, SMGs, rifles, hunting and sniper rifles (not shotguns, most revolvers, heavy guns, or guns already suppressed)",
  scope: "Rifles, hunting rifles, the Slug Gun and the heavy-hitting pistols and revolvers (not guns already scoped)",
  "extended-mag": "Guns with a box magazine whose size isn't part of their balance",
  tripod: "Sniper rifles and some heavy guns",
};
// Third-Eye Knuckles (Jason's sheet, Melee tab; first "Brass Knuckles", renamed
// 2026-12-01 when its picture came out with an eye in it): carried in a pocket.
const POCKET_WEAPONS = [
  { id: "brass-knuckles", name: "Third-Eye Knuckles", price: 58, blurb: "A cheap upgrade for brawlers. The eye never blinks.", knuckles: true, lottery: { type: "Melee", strange: false } },
];
// Grenades: [id, price, deliverySeconds, colours] (prices from Jason's sheet).
const GRENADE_ITEMS = [
  ["frag-grenade", 120, HOUR, ["Forest Green"]],
  ["impact-grenade", 200, HOUR, ["Red"]],
  ["incendiary", 160, HOUR, ["Orange"]],
  ["flashbang", 90, HOUR, ["White"]],
  ["cluster-grenade", 400, HOUR, ["Black"]],
  ["concussion-grenade", 140, HOUR, ["Navy"]],
  ["smoke-grenade", 60, HOUR, ["Grey"]],
  ["sticky-bomb", 250, HOUR, ["Green"]],
];
// Ammo boxes: [id, ammo type, rounds per box, price, deliverySeconds]
const AMMO_BOXES = [
  ["ammo-pst", "PST", 20, 5, 30 * MIN],
  ["ammo-rfl", "RFL", 30, 10, HOUR],
  // New ammo (Jason's sheet, Ammo tab).
  ["ammo-rev", "REV", 12, 6, 30 * MIN],
  ["ammo-smg", "SMG", 50, 10, 30 * MIN],
  ["ammo-shl", "SHL", 12, 8, HOUR],
  ["ammo-hnt", "HNT", 10, 12, HOUR],
  ["ammo-snp", "SNP", 5, 20, HOUR],
  ["ammo-hvy", "HVY", 30, 25, 2 * HOUR],
  ["ammo-ful", "FUL", 20, 15, HOUR],
  // 40 mm grenades for the Two-Way Grenade Rifle (Claude Code's price: 50 each).
  ["ammo-gl", "GL", 3, 150, HOUR],
  ["ammo-rkt", "RKT", 1, 250, DAY],
  // Mech rockets (Claude Code's suggestion, 2026-11-29): 80 Karma each.
  ["ammo-mrk", "MRK", 1, 80, DAY],
];

// Mechs (Jason, 2026-11-29; name, price and delivery are Claude Code's
// suggestions): worn in their own "mech" slot. A worn Mech is the pilot's
// at Begin Combat. [id, name, blurb, colors, price, deliverySeconds]
const MECH_ITEMS = [
  ["titan-mk1", "Titan Frame Mk I", "Walk softly. Carry a laser sword.", ["Grey", "Camo", "Orange", "Navy"], 25000, 14 * DAY],
];
function mechStats(m) {
  const pts = parseArmor(m.armor);
  return [
    ["Armor", `${pts.filter((p) => p.shape === "shield").length} △ Shields · ${pts.filter((p) => p.shape === "shell").length} □ Shells (in front of yours)`],
    ["Defense", "Can't Dodge: attacks need 10 + your Ordnance"],
    ["Move", "Move Speed 1 · Rocket Feet: Speed 10 (+3 s Prep, +3 s Recovery)"],
    ["Weapons", "Triple Rockets · Minigun · Laser Sword (all Ordnance)"],
    ["Rockets", `Carries ${m.rockets} (Mech Rockets, loaded before a fight)`],
    ["Weakness", "Electric damage ×2 and Staggers · actions only ¼ faster from your stats"],
  ];
}

// Delivery times come in set steps (Jason, 2026-11-28). Every item's listed
// time snaps to the nearest step (a tie goes to the longer one).
const WEEK = 7 * DAY;
export const DELIVERY_STEPS = [
  [30, "30 Seconds"], [MIN, "1 Minute"], [2 * MIN, "2 Minutes"], [5 * MIN, "5 Minutes"], [20 * MIN, "20 Minutes"],
  [30 * MIN, "30 Minutes"], [45 * MIN, "45 Minutes"], [HOUR, "1 Hour"], [2 * HOUR, "2 Hours"], [5 * HOUR, "5 Hours"],
  [12 * HOUR, "12 Hours"], [DAY, "1 Day"], [2 * DAY, "2 Days"], [3 * DAY, "3 Days"], [WEEK, "1 Week"],
  [2 * WEEK, "2 Weeks"], [30 * DAY, "1 Month"],
];
export function snapDelivery(seconds) {
  let best = DELIVERY_STEPS[0][0];
  for (const [s] of DELIVERY_STEPS) if (Math.abs(s - seconds) <= Math.abs(best - seconds)) best = s;
  return best;
}
export const deliveryLabel = (seconds) => (DELIVERY_STEPS.find(([s]) => s === seconds) || [0, seconds < 60 ? `${seconds} Seconds` : `${seconds}s`])[1];

export const HOLSTER_SLOTS = ["hip-left", "hip-right"];
// Where weapons are carried (Jason, 2026-11-28): two hip holsters (pistols),
// a shoulder strap on the back (one long gun: Combat Rifle, Rocket Launcher)
// and the katana's own sheath on the hip (a free carry: no holster used).
// item.slot says which kind of place it fits: "holster", "back" or "sheath".
// Smuggler's Pockets (Black Courier, engine/couriertricks.js): two hidden carry slots, only for its owner. Each
// holds one weapon that would go in a hip holster or a sheath (not an Akimbo pair)*. Loot never finds them.
export const POCKET_SLOTS = ["pocket-1", "pocket-2"];
export const POCKET_FITS = ["holster", "sheath"];
export const CARRY_SLOTS = ["hip-left", "hip-right", "back", "sheath", "bag", ...POCKET_SLOTS];
export const HOLSTER_NAMES = { "hip-left": "Left hip", "hip-right": "Right hip", back: "Back strap", sheath: "Sheath", bag: "Bag", "pocket-1": "Hidden pocket 1", "pocket-2": "Hidden pocket 2" };
export const slotFits = (slot) => (HOLSTER_SLOTS.includes(slot) ? "holster" : POCKET_SLOTS.includes(slot) ? "pocket" : slot);
export const pocketFits = (item) => Boolean(item?.weapon && POCKET_FITS.includes(item.slot) && !WEAPONS[item.weapon]?.bothHips);
// Can this item go in this carry slot (ownership of the pockets is checked in wearItem)?
export const carryFits = (slot, item) => (POCKET_SLOTS.includes(slot) ? pocketFits(item) : slotFits(slot) === item?.slot);
const CARRY_KIND = { hip: "holster", back: "back", sheath: "sheath", bag: "bag" };

// Every gun comes in the same colours (Jason, 2026-11-30: "8 colors for all
// guns, plus two camo versions, a shiney gold and shiney silver option, and a
// rainbow option"). One picture per gun; the colour is a tint worked out in
// the browser (itemart.js), so this adds no image files. The gun's own first
// colour stays its default.
export const GUN_COLORS = ["Black", "Grey", "White", "Red", "Blue", "Forest Green", "Tan", "Pink", "Camo", "Grey Camo", "Gold", "Silver", "Rainbow"];
const gunColors = (own) => [...new Set([own?.[0], ...GUN_COLORS].filter((c) => GUN_COLORS.includes(c)))];

export const CATALOG = [
  ...WEAR.map(([id, name, blurb, colors, slot, armor, price, deliverySeconds]) => ({
    id, name, blurb, colors, slot, armor: parseArmor(armor), price, deliverySeconds,
    category: armor ? "Armor" : "Apparel", currency: "Karma", art: id, blackMarket: false,
  })),
  ...GUNS.map(([id, name, blurb, colors, price, deliverySeconds]) => {
    const w = WEAPONS[id];
    const where = { hip: "Hip holster", back: "Back strap", sheath: "Own sheath", bag: "Carried as a bag" }[w.carry || "hip"];
    return {
      id, name, blurb, colors: w.ammo ? gunColors(colors) : colors, slot: CARRY_KIND[w.carry || "hip"], armor: [], price, deliverySeconds, weapon: id,
      tag: `${w.hands === 2 ? "Two hands only" : "One or two hands"} · ${w.ammo ? `${w.ammo} · Mag ${w.magazine}` : "Melee"} · ${where}`,
      stats: gunStats(w),
      category: "Weapons", currency: "Karma", art: id, blackMarket: false,
    };
  }),
  ...MECH_ITEMS.map(([id, name, blurb, colors, price, deliverySeconds]) => ({
    id, name, blurb, colors, slot: "mech", armor: parseArmor(MECHS[id].armor), price, deliverySeconds, mech: id,
    tag: "Mech · fills its hex · you climb in", stats: mechStats(MECHS[id]),
    category: "Mechs", currency: "Karma", art: id, blackMarket: false,
  })),
  // Grenades (2026-11-29): bought one at a time, carried in any number.
  ...GRENADE_ITEMS.map(([id, price, deliverySeconds, colors]) => ({
    id, name: GRENADES[id].name, blurb: GRENADES[id].text, colors, armor: [], price, deliverySeconds, grenade: id, tag: "Thrown · carry any number",
    stats: [["Damage", GRENADES[id].damageDice.length ? `${diceLabel(GRENADES[id].damageDice)} × STR (the thrower's)` : "none"], ["Blast", `${GRENADES[id].splash.shares.length - 1} hex${GRENADES[id].splash.shares.length === 2 ? "" : "es"}`], ["Throw", "STR + Athletics hexes · To-Hit DEX + Athletics vs 6, +1 per 2 hexes"], ["Special", GRENADES[id].text]],
    category: "Grenades", currency: "Karma", art: id, blackMarket: false,
  })),
  ...POCKET_WEAPONS.map((w) => ({
    id: w.id, name: w.name, blurb: w.blurb, colors: ["Gold", "Silver", "Black"], armor: [], price: w.price, deliverySeconds: 30 * MIN, knuckles: true, lottery: w.lottery,
    tag: "Melee · in your pocket · you still punch unarmed",
    stats: [["Damage", "Your Punch dice, each one size bigger (d4 → d6 …)"], ["Hands", "no hand used: Custom Strikes and Momentum still work"], ["Awareness", "+1 to Awareness rolls while you carry them"]],
    category: "Weapons", currency: "Karma", art: w.id, blackMarket: false,
  })),
  // Gun attachments (2026-11-29): always on sale (not part of the weapon lottery).
  ...Object.values(ATTACHMENTS).map((a) => ({
    id: `att-${a.id}`, name: a.name, blurb: ATTACHMENT_BLURB[a.id], colors: ["Black"], armor: [], price: a.price, deliverySeconds: 48 * HOUR, attachment: a.id,
    tag: `Gun attachment · fits ${Object.values(ATTACHMENT_FITS).filter((l) => l.includes(a.id)).length} guns`,
    stats: [["Effect", ATTACHMENT_EFFECT[a.id]], ["Fits", ATTACHMENT_WHERE[a.id]], ["Attach", "Equipment tab, between fights · 4 per gun at most"]],
    category: "Attachments", currency: "Karma", art: `att-${a.id}`, blackMarket: false,
  })),
  ...MEDICAL.map(([id, name, blurb, emoji, price, deliverySeconds, charges]) => ({
    id, name, blurb, colors: [], armor: [], price, deliverySeconds, emoji, medical: true, tag: "Medical", ...(charges ? { charges } : {}),
    category: "Medical", currency: "Karma", art: id, blackMarket: false,
  })),
  // Everyday items (2026-11-30): no game effect, just flavor.
  ...EVERYDAY.map(([id, name, blurb, emoji, category, price, deliverySeconds]) => ({
    id, name, blurb, colors: [], armor: [], price, deliverySeconds, emoji, flavor: true, tag: category,
    category, currency: "Karma", art: id, blackMarket: false,
  })),
  ...AMMO_BOXES.map(([id, type, rounds, price, deliverySeconds]) => ({
    id, name: ammoBoxName(type), blurb: rounds === 1 ? `One ${AMMO[type].replace(/s$/, "").toLowerCase()}.` : `A box of ${rounds} rounds.`, colors: [], armor: [], price, deliverySeconds,
    ammo: type, rounds, tag: rounds === 1 ? "Single" : `Box of ${rounds}`,
    category: "Ammo", currency: "Karma", art: id, blackMarket: false,
  })),
];
for (const item of CATALOG) if (!item.flavor) item.deliverySeconds = snapDelivery(item.deliverySeconds);

// Items with a use in the game (armor, weapons, grenades, attachments, ammo,
// Mechs). Everything else (hats, toys, groceries...) is flavor; Cart Mart's
// "Personalized" toggle hides it (Jason, 2026-11-30).
export const hasGameUse = (i) => Boolean(i && (i.armor?.length || i.weapon || i.grenade || i.knuckles || i.attachment || i.ammo || i.mech || i.medical));

// Colour names → paint for the item pictures.
export const COLOR_HEX = {
  Red: "#e11d48", Blue: "#2563eb", Orange: "#f97316", "Bright Orange": "#ff7a00", Yellow: "#facc15", White: "#f1f5f9",
  Black: "#27272a", Grey: "#9ca3af", Camo: "#5b6b3a", "Grey Camo": "#7c8279", "Forest Green": "#2f6b3a", Brown: "#7c4a26",
  Tan: "#c8a26b", Navy: "#1e3a8a", Purple: "#7c3aed", Pink: "#ec4899", Mustard: "#d4a017",
  Silver: "#c0c6cf", Gold: "#d4af37", "Light Grey": "#d1d5db",
  Green: "#3f8f3a",
  Rainbow: "#a855f7", // the picture paints real rainbow stripes (itemart.js)
};
export const colorHex = (name) => COLOR_HEX[name] || "#9ca3af";
// Colour swatches: Rainbow is a rainbow.
export const swatchPaint = (name) => (name === "Rainbow" ? "conic-gradient(#ef4444, #f59e0b, #facc15, #22c55e, #3b82f6, #a855f7, #ef4444)" : colorHex(name));

export const CART_MAX_LINES = 20;
export const CART_MAX_QTY = 99;

// Weapons, grenades and pocket weapons are sold through the weapon lottery.
export const isLotteryItem = (i) => Boolean(i && (i.weapon || i.grenade || i.lottery));
// What Cart Mart sells in a campaign (Jason, 2026-11-29: "There's too many
// things in Cart Mart for the start"). stock: the weapon ids the lottery has
// put on sale (null = Explore Features, which sells everything).
// - Weapons, grenades, pocket weapons: only once the lottery adds them.
// - Ammo and gun attachments: only for a gun you own (or have on order).
// - Mechs: never in Cart Mart, Explore Features included (Jason, 2026-12-14); the
//   Black Market sells them (blackmarket.js BM_MECHS). The catalog entry stays:
//   Black Market deliveries and Cart Mart repairs use it.
export function cartMartSells(item, stock, character = null) {
  if (!item || item.blackMarket) return false;
  if (item.mech) return false;
  if (!stock) return true;
  if (isLotteryItem(item)) return stock.has(item.id);
  if (item.ammo || item.attachment) {
    // Guns the character owns or has on the way (a drone is bringing it).
    const ordered = (character?.orders || []).flatMap((o) => o.lines || []).map((l) => catalogItem(l.id)).filter(Boolean);
    const guns = new Set([...(character?.items || []).filter((i) => i.weapon).map((i) => i.weapon), ...ordered.filter((i) => i.weapon).map((i) => i.weapon)]);
    if (item.ammo === "MRK") return (character?.items || []).some((i) => i.mech) || ordered.some((i) => i.mech);
    if (item.ammo) return [...guns].some((g) => ammoOfGun(g).includes(item.ammo)); // underbarrels and the Rocket Hammer too (2026-12-13)
    return [...guns].some((g) => (ATTACHMENT_FITS[g] || []).includes(item.attachment));
  }
  return true;
}
export const catalogItem = (id) => CATALOG.find((i) => i.id === id && !i.blackMarket) || null;
// Colors are saved as "Grey" (old characters have them); on screen it's "Gray", and Grey is the Race (Jason, 2026-12-23).
export const colorName = (color) => String(color || "").replace(/\bGrey\b/g, "Gray");
const colorOf = (item, color) => (item.colors?.includes(color) ? color : item.colors?.[0] || null);

// Clean a cart from a player: [{ id, qty, color }] of real Cart Mart items.
export function cleanCart(cart) {
  const out = new Map();
  for (const line of Array.isArray(cart) ? cart.slice(0, CART_MAX_LINES) : []) {
    const item = catalogItem(line?.id);
    const qty = Math.floor(Number(line?.qty));
    if (!item || !(qty > 0)) continue;
    const color = colorOf(item, line.color);
    const key = `${item.id}|${color}`;
    out.set(key, { id: item.id, color, qty: Math.min(CART_MAX_QTY, (out.get(key)?.qty || 0) + qty) });
  }
  return [...out.values()];
}

// On a character's birthday (in-game date), everything is cheaper (Jason,
// 2026-11-30; 10% is Claude Code's suggestion). The discount is rounded up, so even a cheap item gets something off.
export const BIRTHDAY_DISCOUNT = 0.1;
// ---- Black Courier's Cart Mart Abilities (Jason, 2026-12-05) ----
const ownsPerk = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
// Loyalty Card: 20% off everything. It stacks with other discounts by multiplying*.
export const LOYALTY_DISCOUNT = 0.2;
export const hasLoyalty = (c) => ownsPerk(c, "bc:loyalty-card");
export const withLoyalty = (c, discount = 0) => (hasLoyalty(c) ? 1 - (1 - (discount || 0)) * (1 - LOYALTY_DISCOUNT) : discount || 0);
// Express Lane: one delivery step faster (5 Minutes counts as 2 Minutes), then Prime's 75% off*.
export function expressSeconds(c, seconds) {
  if (!ownsPerk(c, "bc:express-lane")) return seconds;
  const i = DELIVERY_STEPS.findIndex(([s]) => s === snapDelivery(seconds));
  return i > 0 ? DELIVERY_STEPS[i - 1][0] : Math.min(seconds, DELIVERY_STEPS[0][0]);
}
// Prime Perks: Prime is free from the start (no 10-item wait, no weekly Karma). Returns true when it applies.
export function primePerks(c, nowMs = 0) {
  if (!ownsPerk(c, "bc:prime-perks")) return false;
  if (!c.prime?.free) c.prime = { since: c.prime?.since ?? nowMs, paidThrough: 0, free: true };
  delete c.primeGoodbye;
  return true;
}
export const discountedTotal = (total, discount = 0) => Math.max(0, total - Math.ceil(total * Math.max(0, Math.min(1, discount || 0))));

// Coupon Exploit (Jason, 2026-12-07, fixing the resale loop*): its 85% covers one item, the most expensive one in
// the order; the rest pays the usual price (birthday, Loyalty Card). That item can't be sold back or Fenced.
export function couponPick(lines) {
  let best = null;
  for (const l of cleanCart(lines)) { const p = catalogItem(l.id).price; if (!best || p > best.price) best = { id: l.id, color: l.color || null, price: p }; }
  return best;
}
// What these lines cost: discount (birthday) on everything, coupon (0.85) on the coupon item, Loyalty Card on top.
export function linesPrice(character, lines, discount = 0, coupon = 0, pick = coupon ? couponPick(lines) : null) {
  const subtotal = cartTotal(lines);
  const has = pick && cleanCart(lines).some((l) => l.id === pick.id && (l.color || null) === pick.color);
  if (!has) return discountedTotal(subtotal, withLoyalty(character, discount));
  return discountedTotal(subtotal - pick.price, withLoyalty(character, discount)) + discountedTotal(pick.price, withLoyalty(character, Math.max(discount, coupon)));
}

export function cartTotal(cart) {
  return cleanCart(cart).reduce((sum, l) => sum + catalogItem(l.id).price * l.qty, 0);
}

// A checkout splits into packages, one per delivery time (Jason,
// 2026-11-28): [{ seconds, lines }], soonest first.
export function cartPackages(cart) {
  const groups = new Map();
  for (const l of cleanCart(cart)) {
    const s = catalogItem(l.id).deliverySeconds;
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s).push(l);
  }
  return [...groups].sort((a, b) => a[0] - b[0]).map(([seconds, lines]) => ({ seconds, lines }));
}

// When the last package lands.
export function cartDeliveryMs(cart) {
  return Math.max(0, ...cartPackages(cart).map((p) => p.seconds * 1000));
}

// Place an order (mutates the character). One order per package.
// Returns { ok, orders, order (the first) } or { ok: false, error }.
// opts.fixedDeliveryMs: every package takes exactly this long (Explore
// Features only: 5 seconds, so guns can be tried right away).
// opts.stock: in a campaign, the weapon ids Cart Mart sells right now
// (engine/weaponlottery.js stockIds); other weapons can't be bought yet.
export function placeOrder(character, cart, nowMs, makeId = () => `ord-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, opts = {}) {
  // Playtest, 2026-12-04: a cart past 20 lines used to be cut down silently, so the price stopped rising
  // (capped at 174 Karma) while the cart kept growing. Now an oversized cart is refused outright.
  if (Array.isArray(cart) && (cart.length > CART_MAX_LINES || cart.some((l) => Math.floor(Number(l?.qty)) > CART_MAX_QTY))) {
    return { ok: false, error: `Your cart holds up to ${CART_MAX_LINES} different items (${CART_MAX_QTY} of each). Check out, then shop some more.` };
  }
  const lines = cleanCart(cart);
  if (!lines.length) return { ok: false, error: "Your cart is empty." };
  // (A gun in this same cart counts too: its ammo can ride along.)
  const withCart = { ...character, orders: [...(character.orders || []), { lines }] };
  const missing = opts.stock ? lines.find((l) => !cartMartSells(catalogItem(l.id), opts.stock, withCart)) : null;
  if (missing) return { ok: false, error: `Cart Mart doesn't sell the ${catalogItem(missing.id).name}.` };
  primePerks(character, nowMs);
  const pick = opts.coupon ? couponPick(lines) : null;
  const packages = cartPackages(lines);
  const total = packages.reduce((sum, p) => sum + linesPrice(character, p.lines, opts.discount, opts.coupon, pick), 0);
  const karma = character.karma || 0;
  if (karma < total) return { ok: false, error: `That costs ${total} Karma; you have ${karma}.` };
  character.karma = karma - total;
  let marked = false;
  const prime = Boolean(character.prime);
  const orders = packages.map((p, i) => ({
    id: packages.length > 1 ? `${makeId()}-${i + 1}` : makeId(),
    lines: p.lines.map((l) => {
      const line = { id: l.id, name: catalogItem(l.id).name, qty: l.qty, color: l.color };
      // Aftermarket (Black Courier): how many couriers in the party have it now; the buffs are rolled on delivery.
      const cw = catalogItem(l.id)?.weapon;
      if (opts.aftermarket && cw && canBuff(WEAPONS[cw])) line.am = opts.aftermarket;
      if (cw && whitePhosFor(character, WEAPONS[cw], WEAPONS)) line.wp = true; // White Phosphorus: the buyer's own
      if (pick && !marked && l.id === pick.id && (l.color || null) === pick.color) { marked = true; line.coupon = 1; }
      return line;
    }),
    total: linesPrice(character, p.lines, opts.discount, opts.coupon, pick), placedAt: nowMs, arriveAt: nowMs + (opts.fixedDeliveryMs ?? deliveryMs(expressSeconds(character, p.seconds), prime)),
    ...(prime ? { prime: true } : {}),
  }));
  (character.orders ||= []).push(...orders);
  character.itemsBought = (character.itemsBought || 0) + lines.reduce((n, l) => n + l.qty, 0);
  // Ammo bought once isn't "NEW" any more.
  const ammoTypes = lines.map((l) => catalogItem(l.id)?.ammo).filter(Boolean);
  if (ammoTypes.length) character.boughtAmmo = [...new Set([...(character.boughtAmmo || []), ...ammoTypes])];
  return { ok: true, orders, order: orders[0] };
}

// ---------------------------------------------------------- Cart Mart Prime ---
// Jason, 2026-11-28: after a player has bought 10 items, Prime shows up in the
// app. 10 Karma per in-game week, taken automatically; every delivery takes
// 75% less time. Not enough Karma when a week is due → removed from Prime, and
// the next time they open the app a heartbroken corporate goodbye plus a
// 3-question exit form. They can also cancel (a tiny grey button, then an
// "are you sure?" with a huge "NO WAY!!!"); that shows the same goodbye.
// character.prime = { since, paidThrough } (play clock ms) while a member.
// character.primeGoodbye = { reason: "cancelled" | "karma", at } until the
// exit form is sent; answers are kept in character.primeFeedback.
export const PRIME = { unlockItems: 10, fee: 10, periodMs: WEEK * 1000, timeFactor: 0.25 };
export const deliveryMs = (seconds, prime = false) => Math.round(seconds * 1000 * (prime ? PRIME.timeFactor : 1));
export const primeUnlocked = (c) => Boolean(c?.prime) || (c?.itemsBought || 0) >= PRIME.unlockItems;

export function primeJoin(character, nowMs) {
  if (character.prime) return { ok: false, error: "You're already a Prime member! 💛" };
  if (character.primeGoodbye) return { ok: false, error: "Please finish the exit form first." };
  if (!primeUnlocked(character)) return { ok: false, error: "Cart Mart Prime isn't available." };
  const karma = character.karma || 0;
  if (karma < PRIME.fee) return { ok: false, error: `Prime costs ${PRIME.fee} Karma a week; you have ${karma}.` };
  character.karma = karma - PRIME.fee;
  character.prime = { since: nowMs, paidThrough: nowMs + PRIME.periodMs };
  return { ok: true };
}

export function primeCancel(character, nowMs) {
  if (!character.prime) return { ok: false, error: "You aren't a Prime member." };
  if (character.prime.free) return { ok: false, error: "Your Prime is free. Nothing to cancel! 💛" };
  delete character.prime;
  character.primeGoodbye = { reason: "cancelled", at: nowMs };
  return { ok: true };
}

// Take the weekly fee for every week that has come due by nowMs. Returns
// { charged: weeks paid, lapsed: true if they were removed }.
export function primeBill(character, nowMs) {
  if (primePerks(character, nowMs)) return { charged: 0, lapsed: false };
  let charged = 0;
  while (character.prime && nowMs >= character.prime.paidThrough) {
    if ((character.karma || 0) >= PRIME.fee) {
      character.karma -= PRIME.fee;
      character.prime.paidThrough += PRIME.periodMs;
      charged += 1;
    } else {
      const at = character.prime.paidThrough;
      delete character.prime;
      character.primeGoodbye = { reason: "karma", at };
      return { charged, lapsed: true };
    }
  }
  return { charged, lapsed: false };
}

export const PRIME_QUESTIONS = [
  { id: "why", text: "What is the primary reason you are leaving Cart Mart Prime?",
    options: ["It costs too much Karma", "I don't need my things that fast", "I ran out of Karma", "The drones make me nervous", "I prefer a slower, sadder life", "Other"] },
  { id: "score", text: "On a scale of 1 to 10, how likely are you to recommend Cart Mart Prime to a friend, family member or drone?", scale: 10 },
  { id: "stay", text: "Is there anything at all we could have done to make you stay? (Our drones read every word.)", free: true },
];

// The exit form. answers: { why, score, stay }. All three are required.
export function primeSurvey(character, answers, nowMs) {
  if (!character.primeGoodbye) return { ok: false, error: "There's no form to send." };
  const why = PRIME_QUESTIONS[0].options.includes(answers?.why) ? answers.why : null;
  const score = Math.round(Number(answers?.score));
  const stay = String(answers?.stay ?? "").trim().slice(0, 500);
  if (!why || !(score >= 1 && score <= 10) || !stay) return { ok: false, error: "Please answer all 3 questions. It's mandatory. We're sorry. 😢" };
  character.primeFeedback = [...(character.primeFeedback || []).slice(-9), { at: nowMs, reason: character.primeGoodbye.reason, why, score, stay }];
  delete character.primeGoodbye;
  return { ok: true };
}

// One entry point for the GM's computer: { action: "join" | "cancel" | "survey", answers }.
export function primeAction(character, message, nowMs) {
  if (message?.action === "join") return primeJoin(character, nowMs);
  if (message?.action === "cancel") return primeCancel(character, nowMs);
  if (message?.action === "survey") return primeSurvey(character, message.answers, nowMs);
  return { ok: false, error: "Unknown Prime action." };
}

let uidCounter = 0;
const newUid = () => `it-${Date.now().toString(36)}${(uidCounter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// Deliver every order that has arrived by `nowMs` (mutates the character).
// Returns the delivered orders (oldest first).
export function deliverDue(character, nowMs, makeUid = newUid, rng = Math.random) {
  const due = (character.orders || []).filter((o) => o.arriveAt <= nowMs).sort((a, b) => a.arriveAt - b.arriveAt);
  if (!due.length) return [];
  character.orders = character.orders.filter((o) => !due.includes(o));
  if (!character.orders.length) delete character.orders;
  for (const order of due) for (const line of order.lines) addCatalogLine(character, line, makeUid, rng);
  return due;
}
// A stack (ammo, grenades...) bought partly with a Coupon Exploit: how many in it can't be resold (Jason, 2026-12-23).
// *The others are used, thrown and sold first.
export const couponLeft = (item) => (item?.couponAmt ? Math.min(item.couponAmt, item.amount ?? 1) : 0);
// One order line into the character's items (also Mandela Catalog's new item).
export function addCatalogLine(character, line, makeUid = newUid, rng = Math.random) {
  const items = (character.items ||= []);
  {
    {
      const cat = catalogItem(line.id);
      if (cat?.slot) {
        // Wearables: one each, with their own colour and armor.
        for (let i = 0; i < line.qty; i += 1) {
          const item = { uid: makeUid(), kind: "Item", catalogId: line.id, name: line.name, color: line.color || cat.colors?.[0] || null, slot: cat.slot, amount: 1, points: cat.armor.map((p) => ({ ...p })) };
          if (line.blackMarket) item.blackMarket = line.blackMarket; // a Black Market Mech back from repair
          if (line.coupon && i === 0) item.couponed = true; // bought with a Coupon Exploit: no resale
          if (cat.weapon) { item.weapon = cat.weapon; if (WEAPONS[cat.weapon].magazine) item.mag = WEAPONS[cat.weapon].magazine; delete item.points; }
          // Aftermarket: a lucky weapon arrives with buffs (line.aftermarket: what each copy got, for the delivery card).
          const am = cat.weapon && line.am ? rollAftermarket(WEAPONS[cat.weapon], line.am, rng) : null;
          if (am) { item.aftermarket = am; (line.aftermarket ||= []).push(am); }
          if (line.wp) item.whitePhos = true;
          if (line.kept) item.aftermarket = { ...line.kept }; // back from repair with the buffs it had
          if (cat.mech) { item.mech = cat.mech; item.rockets = MECHS[cat.mech].rockets; } // arrives loaded
          items.push(item);
        }
      } else if (cat?.ammo) {
        // Ammo stacks as loose rounds of its type.
        const have = items.find((i) => i.ammo === cat.ammo && !i.uid);
        if (have?.couponAmt) have.couponAmt = couponLeft(have);
        const box = have || { kind: "Item", catalogId: line.id, name: cat.name, ammo: cat.ammo, amount: 0 };
        if (!have) items.push(box);
        box.amount = (box.amount || 0) + line.qty * cat.rounds;
        if (line.coupon) box.couponAmt = (box.couponAmt || 0) + cat.rounds;
      } else {
        const have = items.find((i) => i.catalogId === line.id && !i.uid);
        // A Defibrillator brings its charges (they add up in one stack).
        if (have && cat?.charges) have.charges = (have.charges || 0) + cat.charges * line.qty;
        if (have) {
          const held = couponLeft(have);
          have.amount = (have.amount || 1) + line.qty;
          if (held || line.coupon) have.couponAmt = held + (line.coupon ? 1 : 0); else delete have.couponAmt;
        } else items.push({ kind: "Item", catalogId: line.id, name: line.name, amount: line.qty, ...(line.coupon ? { couponAmt: 1 } : {}), ...(cat?.charges ? { charges: cat.charges * line.qty } : {}), ...(cat?.grenade ? { grenade: cat.grenade } : {}), ...(cat?.attachment ? { attachment: cat.attachment } : {}), ...(cat?.knuckles ? { knuckles: true } : {}) });
      }
    }
  }
}

// ------------------------------------------------------------- wearing ---
// Put a wearable on (uid) or take a slot off (uid null). Between fights only:
// the caller checks that. Returns { ok } or { ok: false, error }.
// Carry slots take weapons: hips take "holster" items (pistols), the back
// strap "back" items (long guns), the sheath "sheath" items (the katana).
const FITS_NAME = { holster: "a hip holster", back: "the back strap", sheath: "a sheath" };
export function wearItem(character, slot, uid) {
  const carry = CARRY_SLOTS.includes(slot);
  if (!ARMOR_SLOTS.includes(slot) && !carry && slot !== "mech") return { ok: false, error: "No such slot." };
  character.worn ||= {};
  if (!uid) { delete character.worn[slot]; return { ok: true }; }
  const item = (character.items || []).find((i) => i.uid === uid);
  if (!item) return { ok: false, error: "You don't have that." };
  if (POCKET_SLOTS.includes(slot)) {
    if (!ownsPerk(character, "bc:smugglers-pockets")) return { ok: false, error: "No such slot." };
    if (!pocketFits(item)) return { ok: false, error: "A hidden pocket holds one pistol or blade." };
  }
  const wants = carry ? slotFits(slot) : slot;
  if (!POCKET_SLOTS.includes(slot) && item.slot !== wants) return { ok: false, error: FITS_NAME[item.slot] ? `That goes in ${FITS_NAME[item.slot]}.` : `That goes on your ${item.slot}.` };
  // Akimbo pairs (Jason's sheet): one gun per hand, so both hip holsters.
  const pair = Boolean(item.weapon && WEAPONS[item.weapon]?.bothHips) && HOLSTER_SLOTS.includes(slot);
  if (pair && HOLSTER_SLOTS.some((s) => character.worn[s] && character.worn[s] !== uid)) return { ok: false, error: "The pair needs both hip holsters free." };
  // Putting something in a hip that holds a pair takes the whole pair out.
  const there = character.worn[slot] && (character.items || []).find((i) => i.uid === character.worn[slot]);
  if (there && there.uid !== uid && there.weapon && WEAPONS[there.weapon]?.bothHips) for (const s of HOLSTER_SLOTS) delete character.worn[s];
  for (const s of [...ARMOR_SLOTS, ...CARRY_SLOTS, "mech"]) if (character.worn[s] === uid) delete character.worn[s];
  if (pair) for (const s of HOLSTER_SLOTS) character.worn[s] = uid;
  else character.worn[slot] = uid;
  return { ok: true };
}

// At the start of a fight, weapons the character owns go into free carry
// slots on their own (Jason, 2026-11-28: holstering by hand is only for
// weapons that arrive mid-fight). Returns the uids carried.
export function autoHolster(character) {
  const done = [];
  const worn = Object.values(character.worn || {});
  for (const item of character.items || []) {
    if (!item.uid || !item.weapon || !WEAPONS[item.weapon] || worn.includes(item.uid)) continue;
    const free = CARRY_SLOTS.find((s) => slotFits(s) === item.slot && !character.worn?.[s] && (!WEAPONS[item.weapon].bothHips || HOLSTER_SLOTS.every((h) => !character.worn?.[h])));
    if (!free) continue;
    if (wearItem(character, free, item.uid).ok) { done.push(item.uid); worn.push(item.uid); }
  }
  return done;
}

// Carried weapons (holsters, back strap, sheath), by slot.
export function holsteredGuns(character) {
  const out = {};
  for (const slot of CARRY_SLOTS) {
    const uid = character.worn?.[slot];
    const item = uid && (character.items || []).find((i) => i.uid === uid && i.weapon && WEAPONS[i.weapon] && !i.thrown);
    // An Akimbo pair sits in both hips but is one weapon.
    if (item && !Object.values(out).includes(item)) out[slot] = item;
  }
  return out;
}

// The Mech this character wears (their "mech" slot), if any.
export function wornMech(character) {
  const uid = character?.worn?.mech;
  return (uid && (character.items || []).find((i) => i.uid === uid && i.mech && MECHS[i.mech])) || null;
}

// Load Mech Rockets (MRK) into a Mech item, up to what it carries. Done
// outside combat (Begin Combat tops it up). Returns how many went in.
export function loadMechRockets(character, item) {
  const m = item && MECHS[item.mech];
  const box = ammoItem(character, "MRK");
  if (!m || !box) return 0;
  const n = Math.min(m.rockets - (item.rockets || 0), box.amount || 0);
  if (n <= 0) return 0;
  item.rockets = (item.rockets || 0) + n;
  box.amount -= n;
  if (box.amount <= 0) character.items = character.items.filter((i) => i !== box);
  return n;
}

// Loose rounds of an ammo type the character carries.
export function ammoItem(character, type) {
  return (character.items || []).find((i) => i.ammo === type && !i.uid) || null;
}
// Ammo is NEW in Cart Mart once the character has bought a gun that uses it,
// until they buy some of that ammo (Jason, 2026-11-29).
export function ammoIsNew(item, character) {
  if (!item?.ammo || !character) return false;
  if ((character.boughtAmmo || []).includes(item.ammo) || ammoItem(character, item.ammo)) return false;
  const ordered = (character.orders || []).flatMap((o) => o.lines || []).map((l) => catalogItem(l.id)).filter(Boolean);
  if (ordered.some((i) => i.ammo === item.ammo)) return false;
  const guns = [...(character.items || []).filter((i) => i.weapon).map((i) => i.weapon), ...ordered.filter((i) => i.weapon).map((i) => i.weapon)];
  return item.ammo === "MRK" ? (character.items || []).some((i) => i.mech) || ordered.some((i) => i.mech) : guns.some((g) => ammoOfGun(g).includes(item.ammo));
}
export const ammoCount = (character, type) => ammoItem(character, type)?.amount || 0;
// ---- Gun attachments ----
// A gun item's stats with its attachments on.
export const gunStatsOf = (item) => withAttachments(WEAPONS[item?.weapon], item?.attachments);
// Loose attachments owned: { id: count }.
export function attachmentsOf(character) {
  const out = {};
  for (const i of character?.items || []) if (i.attachment && ATTACHMENTS[i.attachment] && !i.uid && i.amount > 0) out[i.attachment] = (out[i.attachment] || 0) + i.amount;
  return out;
}
// Put an attachment you own on a gun (between fights). Returns { ok } or { ok: false, error }.
export function attachTo(character, gunUid, id) {
  const gun = (character?.items || []).find((i) => i.uid === gunUid && i.weapon);
  if (!gun) return { ok: false, error: "That gun isn't yours." };
  if (!ATTACHMENTS[id]) return { ok: false, error: "No such attachment." };
  if (!(ATTACHMENT_FITS[gun.weapon] || []).includes(id)) return { ok: false, error: `The ${WEAPONS[gun.weapon].name} can't take a ${ATTACHMENTS[id].name}.` };
  const on = gun.attachments || [];
  if (on.includes(id)) return { ok: false, error: `It already has a ${ATTACHMENTS[id].name}.` };
  if (on.length >= MAX_ATTACHMENTS) return { ok: false, error: `${MAX_ATTACHMENTS} attachments at most.` };
  const stack = character.items.find((i) => i.attachment === id && !i.uid && i.amount > 0);
  if (!stack) return { ok: false, error: `You don't have a ${ATTACHMENTS[id].name}.` };
  stack.amount -= 1;
  if (stack.amount <= 0) character.items = character.items.filter((i) => i !== stack);
  gun.attachments = [...on, id];
  return { ok: true };
}
// Take it off: it goes back with your items (an Extended Mag's extra rounds go back to your spare ammo).
export function detachFrom(character, gunUid, id) {
  const gun = (character?.items || []).find((i) => i.uid === gunUid && i.weapon);
  if (!gun?.attachments?.includes(id)) return { ok: false, error: "That isn't attached." };
  gun.attachments = gun.attachments.filter((a) => a !== id);
  if (!gun.attachments.length) delete gun.attachments;
  const cap = gunStatsOf(gun).magazine;
  if (cap != null && (gun.mag || 0) > cap) {
    const extra = gun.mag - cap;
    gun.mag = cap;
    const box = ammoItem(character, WEAPONS[gun.weapon].ammo);
    if (box) box.amount += extra;
    else character.items.push({ kind: "Item", catalogId: `ammo-${WEAPONS[gun.weapon].ammo.toLowerCase()}`, name: ammoBoxName(WEAPONS[gun.weapon].ammo), ammo: WEAPONS[gun.weapon].ammo, amount: extra });
  }
  const stack = character.items.find((i) => i.attachment === id && !i.uid);
  if (stack) stack.amount += 1;
  else character.items.push({ kind: "Item", catalogId: `att-${id}`, name: ATTACHMENTS[id].name, amount: 1, attachment: id });
  return { ok: true };
}

// ---- Repairs ----
export const REPAIR_SHARE = 0.25;
export const needsRepair = (item) => Boolean(item?.uid && (item.broken || (item.points || []).some((p) => p.broken)));
export const repairCost = (item) => { const cat = item && catalogItem(item.catalogId); return cat ? Math.ceil(cat.price * REPAIR_SHARE) : null; };
// ---- Sell and Discard (Jason, 2026-11-30): "Selling an item sells it for
// half value, but it also costs 25 Karma ... If you discard it just removes
// it from your inventory." Only items you aren't wearing or carrying, between
// fights. ref: an item's uid, or the catalog id of a stack (one from the
// stack; ammo goes as the whole stack of loose rounds).
export const SELL_FEE = 25;
function ownedItem(character, ref) {
  const items = character?.items || [];
  return items.find((i) => i.uid && i.uid === ref) || items.find((i) => !i.uid && i.catalogId === ref) || null;
}
// Half the Cart Mart price (ammo: half the price of the rounds you have);
// null for things Cart Mart never sold (the GM's gifts). Broken: a quarter, as a repair costs the other one (Jason,
// 2026-12-23).
export function sellValue(item) {
  const cat = item && catalogItem(item.catalogId);
  if (!cat || item.couponed || item.blackMarket) return null; // Cart Mart doesn't buy a Black Market Mech*
  if (couponLeft(item) && couponLeft(item) >= (item.amount ?? 1)) return null;
  if (item.ammo) return Math.floor((cat.price * ((item.amount || 0) - couponLeft(item))) / (cat.rounds || 1) / 2);
  return Math.floor(cat.price * (needsRepair(item) ? 0.25 : 0.5));
}
// What selling pays after the fee (0 or less: no profit, so no sale).
export const sellProfit = (item) => (sellValue(item) == null ? null : sellValue(item) - SELL_FEE);
const isInUse = (character, item) => Boolean(item.uid && Object.values(character.worn || {}).includes(item.uid));
export function takeOne(character, item) {
  // A gun's attachments go back with your items.
  for (const a of item.attachments || []) {
    const stack = character.items.find((i) => i.attachment === a && !i.uid);
    if (stack) stack.amount += 1;
    else character.items.push({ kind: "Item", catalogId: `att-${a}`, name: ATTACHMENTS[a].name, amount: 1, attachment: a });
  }
  if (!item.uid && !item.ammo && (item.amount || 1) > 1) {
    // A Defibrillator takes its share of the charges with it.
    const each = catalogItem(item.catalogId)?.charges;
    item.amount -= 1;
    if (each && item.charges != null) item.charges = Math.min(item.charges, each * item.amount);
  } else character.items = character.items.filter((i) => i !== item);
  if (!character.items.length) delete character.items;
}
export function sellItem(character, ref) {
  const item = ownedItem(character, ref);
  if (!item) return { ok: false, error: "You don't have that." };
  if (isInUse(character, item)) return { ok: false, error: `Take the ${item.name} off first.` };
  if (item.couponed || (couponLeft(item) && sellValue(item) == null && catalogItem(item.catalogId))) return { ok: false, error: `Cart Mart won't buy back the ${item.name}: it was bought with a Coupon Exploit.` };
  const profit = sellProfit(item);
  if (profit == null) return { ok: false, error: `Cart Mart doesn't buy the ${item.name}.` };
  if (profit <= 0) return { ok: false, error: `Selling the ${item.name} wouldn't make a profit (the fee is ${SELL_FEE} Karma).` };
  if (item.ammo && couponLeft(item)) item.amount = item.couponAmt = couponLeft(item); // the Coupon Exploit rounds stay
  else takeOne(character, item);
  character.karma = (character.karma || 0) + profit;
  return { ok: true, name: item.name, karma: profit };
}
export function discardItem(character, ref) {
  const item = ownedItem(character, ref);
  if (!item) return { ok: false, error: "You don't have that." };
  if (isInUse(character, item)) return { ok: false, error: `Take the ${item.name} off first.` };
  takeOne(character, item);
  return { ok: true, name: item.name };
}

// When Cart Mart armor is rebalanced (2026-11-30: Construction Helmet and
// Combat Boots nerfed), pieces characters already own get the new numbers
// too, as new. Returns how many changed.
// Items renamed after they went on sale: pieces already owned take the new name.
export const RENAMED_ITEMS = { "brass-knuckles": "Third-Eye Knuckles" };
// Repair Kit (Black Courier, Jason 2026-12-05): after every fight the armor they wear is whole again
// (every Shell and Shield). Applied when the next fight starts*. Returns how many points were mended.
export function repairKit(character) {
  if (!(character?.abilities || []).some((a) => (a.id || a.name) === "bc:repair-kit")) return 0;
  const worn = new Set(Object.values(character.worn || {}));
  let n = 0;
  for (const item of character.items || []) {
    if (!worn.has(item.uid) || item.weapon || item.mech || !Array.isArray(item.points)) continue;
    for (const p of item.points) if (p.broken) { delete p.broken; n += 1; }
  }
  return n;
}
export function refreshArmorStats(character) {
  let changed = 0;
  const sig = (points) => (points || []).map((p) => `${p.threshold}${p.shape}`).join(" ");
  for (const item of character?.items || []) {
    if (RENAMED_ITEMS[item.catalogId] && item.name !== RENAMED_ITEMS[item.catalogId]) { item.name = RENAMED_ITEMS[item.catalogId]; changed += 1; }
    const cat = item.points && !item.weapon && !item.mech && catalogItem(item.catalogId);
    if (!cat?.armor?.length || sig(item.points) === sig(cat.armor)) continue;
    item.points = cat.armor.map((p) => ({ ...p }));
    changed += 1;
  }
  return changed;
}

export function repairItem(character, uid, nowMs, opts = {}) {
  const item = (character?.items || []).find((i) => i.uid === uid);
  const cat = item && catalogItem(item.catalogId);
  if (!item || !cat) return { ok: false, error: "That can't be repaired." };
  if (!needsRepair(item)) return { ok: false, error: `The ${item.name} isn't broken.` };
  const cost = repairCost(item);
  if ((character.karma || 0) < cost) return { ok: false, error: `A repair costs ${cost} Karma; you have ${character.karma || 0}.` };
  character.karma -= cost;
  for (const s of Object.keys(character.worn || {})) if (character.worn[s] === uid) delete character.worn[s];
  // Attachments come off and go back with your items.
  for (const a of item.attachments || []) {
    const stack = character.items.find((i) => i.attachment === a && !i.uid);
    if (stack) stack.amount += 1;
    else character.items.push({ kind: "Item", catalogId: `att-${a}`, name: ATTACHMENTS[a].name, amount: 1, attachment: a });
  }
  character.items = character.items.filter((i) => i !== item);
  const prime = Boolean(character.prime);
  const order = {
    id: `rep-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    lines: [{ id: cat.id, name: cat.name, qty: 1, color: item.color || null, ...(item.blackMarket ? { blackMarket: item.blackMarket } : {}), ...(item.couponed ? { coupon: true } : {}), ...(item.aftermarket ? { kept: item.aftermarket } : {}), ...(item.whitePhos ? { wp: true } : {}) }],
    total: cost, placedAt: nowMs, arriveAt: nowMs + (opts.fixedDeliveryMs ?? deliveryMs(expressSeconds(character, cat.deliverySeconds), prime)), repair: true,
    ...(prime ? { prime: true } : {}),
  };
  (character.orders ||= []).push(order);
  return { ok: true, order, cost };
}

// Grenades carried: { id: count }.
export function grenadesOf(character) {
  const out = {};
  for (const i of character?.items || []) if (i.grenade && GRENADES[i.grenade] && !i.uid && i.amount > 0) out[i.grenade] = (out[i.grenade] || 0) + i.amount;
  return out;
}
// Take one grenade from the stack (false if there's none).
export function useGrenade(character, id) {
  const stack = (character?.items || []).find((i) => i.grenade === id && !i.uid && i.amount > 0);
  if (!stack) return false;
  stack.amount -= 1;
  if (stack.amount <= 0) character.items = character.items.filter((i) => i !== stack);
  return true;
}

// A piece whose slot changed (Combat Boots: Legs → Feet, 2026-12-08) moves on characters made before: its item and,
// if worn, into the new slot (unless something is already there*).
export function fixMovedSlots(character) {
  for (const item of character?.items || []) {
    const now = item.uid && item.catalogId && !item.weapon && catalogItem(item.catalogId)?.slot;
    if (!now || now === item.slot || !ARMOR_SLOTS.includes(now) || !ARMOR_SLOTS.includes(item.slot)) continue;
    if (character.worn?.[item.slot] === item.uid) {
      delete character.worn[item.slot];
      if (!character.worn[now]) character.worn[now] = item.uid;
    }
    item.slot = now;
  }
}

// The worn items, by slot.
export function wornItems(character) {
  fixMovedSlots(character);
  const out = {};
  for (const slot of ARMOR_SLOTS) {
    const uid = character.worn?.[slot];
    const item = uid && (character.items || []).find((i) => i.uid === uid);
    if (item) out[slot] = item;
  }
  return out;
}

// The worn armor as armor.js wants it: { slot: points } (the item's own
// points, so a hit marks them broken on the item itself).
// A pilot inside a Mech (combat.js sets character.mechArmor to the Mech's
// own points) meets the Mech's armor first.
export function wornArmor(character) {
  const out = {};
  if (character?.mechArmor?.length) out.mech = character.mechArmor;
  for (const [slot, item] of Object.entries(wornItems(character))) if (item.points?.length) out[slot] = item.points;
  // Natural Square Armor (Cyborg Ninja): 5 Shells at the Stability Threshold (not doubled by Race), after any worn armor.
  const skin = character?.attributes ? skinArmor(character, armorThreshold(character) ?? 1) : null;
  if (skin) out.skin = skin;
  // A boss's extra Stability (extrastability.js), under all of it.
  const extra = character?.extraStability ? extraStabilityPoints(character, hpThreshold(character) ?? 1) : null;
  // The Existential 6 Ball sits on the next HP icon (it stands in for one of the extra ones, if any are left).
  const six = sixPoints(character);
  if (six) out.six = six;
  if (extra) { if (six && sixOver(character) === "extra") extra.splice(extra.findIndex((p) => !p.broken), 1); out.extra = extra; }
  return out;
}
