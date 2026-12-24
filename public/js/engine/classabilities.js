// The real Class Abilities (Jason, 2026-12-05/06; the "Chaos Engineer Abilities and Black Market Weapons" Claude
// Sheet: Drone Shepherd, Chaos Engineer and Black Courier tabs) and the Ghost Eyes Abilities (the "Ghost Eyes
// Abilities" Claude Sheet). Data only: abilities.js puts them in the lottery.
//
// Balls (Jason, 2026-12-05: "a class bonus of +4 balls for all class abilities"): every Class Ability has the
// +4 Class bonus plus balls from one Skill or Attribute that double as it rises (+1, +2, +4, +8, +16 from
// `from.start`). No tiers, no fading.
// Needs: `needs` (Abilities owned first), `rating` (Attribute Ratings), `skills` (Skill levels), `ownClass`
// (that many other Abilities of the same Class).
// kind: "roleplay" (the GM runs it), "between" (in between), "combat", "both".

const sk = (skill, start = 1) => ({ skill, start });
const at = (rating, start) => ({ rating, start });

export const CLASS_BONUS = 4;

export const DRONE_SHEPHERD = [
  { id: "ds:lay-of-the-land", title: "Lay of the Land", kind: "roleplay", attr: "INT", from: sk("Navigate"), text: "Send the flock up for a few minutes and the GM sketches or describes the area around you: streets, rooftops, alleys, entrances, and anyone standing out in the open." },
  { id: "ds:tiny-guns", title: "Tiny Guns", kind: "combat", attr: "INT", from: sk("Firearms"), text: "Unlocks the Offense setting: your Drones fly around the combat map and shoot random enemies on their own. To-Hit 4D8 + 4 + Computers, 2D8 + Computers damage, one shot per Drone every 20 s (1 s less per level of Mechanics and of Technology, 2 s at the least)." },
  { id: "ds:distractions", title: "Distractions", kind: "combat", attr: "INT", from: sk("Dodge"), text: "Unlocks the Defense setting: your Drones hover over you, and each one has a 30% chance to take 1 off the To-Hit of every enemy Firearms shot at you or an ally." },
  { id: "ds:hush-rotors", title: "Hush Rotors", kind: "roleplay", attr: "INT", from: sk("Mechanics"), text: "Your drones make no sound. Nobody notices one by ear, even in a quiet room." },
  { id: "ds:doorstep-delivery", title: "Doorstep Delivery", kind: "roleplay", attr: "REA", from: sk("Vehicles"), text: "A drone carries one small item (up to 2 pounds) to anyone in the city within 30 minutes, or brings one back to you." },
  { id: "ds:eye-in-the-sky", title: "Eye in the Sky", kind: "roleplay", attr: "PER", from: sk("Awareness"), text: "Park a drone over one place for as long as you like. When you check in, the GM tells you who came and went. Once per session, also ask what your flock saw at any outdoor spot in your area at any moment in the last 24 hours." }, // + Flight Recorder (2026-12-07)
  { id: "ds:chameleon-shell", title: "Chameleon Shell", kind: "roleplay", attr: "INT", from: sk("Disguise"), text: "Your drones take on the color of the sky or the wall behind them, and fly and chirp like birds. Spotting one by eye takes a critical success; anyone who glances up sees a pigeon." }, // + Birds Aren't Real (2026-12-07)
  { id: "ds:messenger", title: "Messenger", kind: "roleplay", attr: "CHA", from: sk("Computers"), text: "A drone finds a person you name in your area, plays them a spoken message from you, then wipes it. Nothing about it is logged." },
  { id: "ds:relay-chain", title: "Relay Chain", kind: "roleplay", attr: "INT", from: sk("Technology"), text: "Your drones pass signal along: you and your party have phone and data anywhere in your area, even underground or in a dead zone." },
  { id: "ds:advanced-lift", title: "Advanced Lift", kind: "roleplay", attr: "INT", from: sk("Mechanics"), text: "Your drones can carry up to 10 pounds. With Fetch, each item can be worth 25 Karma more (35 Karma or less)." },
  { id: "ds:flock-plus", title: "Flock+", kind: "roleplay", attr: "PER", from: sk("Technology"), needs: ["ds:eye-in-the-sky"], text: "You can have 25% more Drones (INT × 1.25, rounded down, always at least +1)." },
  { id: "ds:long-leash", title: "Long Leash", kind: "roleplay", attr: "INT", from: at("INT", 4), needs: ["ds:lay-of-the-land"], rating: { INT: 4 }, text: "Triple the distance your Drones can fly away from you (3 miles instead of 1)." },
  { id: "ds:fetch", title: "Fetch", kind: "between", attr: "DEX", from: sk("Thievery"), needs: ["ds:advanced-lift"], text: "Every session, each Drone you have on standby brings you a random valuable item worth 10 Karma or less (35 with Advanced Lift)." },
  { id: "ds:spotter-drone", title: "Spotter Drone", kind: "between", attr: "PER", from: sk("Intuition"), needs: ["ds:eye-in-the-sky"], text: "A drone shadows one person for an hour, and your whole party knows where they are while they're outdoors." },
  // Jason (2026-12-24): engine/flyover.js.
  { id: "ds:flyover", title: "Flyover", kind: "both", attr: "PER", from: sk("Awareness", 3), needs: ["ds:eye-in-the-sky"], skills: { Awareness: 3 }, text: "While your Drones are on Observe, your whole party sees where every enemy they can fly to is, even ones nobody has found. They cover 10 hexes for each Drone in the air; walls, closed doors and smoke stop them. Outside a fight, the GM tells you if anyone is lying in wait nearby." },
  { id: "ds:smoke-drop", title: "Smoke Drop", kind: "between", attr: "INT", from: sk("Ordnance"), needs: ["ds:distractions"], skills: { Ordnance: 1 }, text: "A drone drops smoke on a hex: nobody can see into or through the 2 hexes around it for 10 s. Good for a getaway, in a fight or out of one. Needs at least 1 of your Drones in the air." },
  { id: "ds:heat-count", title: "Heat Count", kind: "between", attr: "PER", from: at("PER", 4), rating: { PER: 4 }, text: "A thermal drone circles a building: the GM tells you how many people are inside and roughly where." },
  { id: "ds:kamikaze-drone", title: "Kamikaze Drone", kind: "combat", attr: "INT", from: at("INT", 4), needs: ["ds:hush-rotors"], rating: { INT: 4 }, text: "Once per fight, crash one of your Drones in the air into a hex up to 10 away. It hits after 5 seconds, and everyone can see where: 6d10 × INT to everyone on that hex, half to everyone 1 hex away. It can't be Dodged. That Drone is gone for good (a rest doesn't repair it)." },
  { id: "ds:gun-drone", title: "Gun Drone", kind: "combat", attr: "INT", from: sk("Mechanics", 2), needs: ["ds:tiny-guns"], skills: { Mechanics: 2 }, text: "Your Drones get heavier guns: Drone damage becomes (2D8 + Computers) × INT." },
  { id: "ds:overwatch", title: "Overwatch", kind: "combat", attr: "PER", from: at("PER", 4), needs: ["ds:spotter-drone"], rating: { PER: 4 }, text: "While at least 1 of your Drones is in the air, they hang over the fight and mark every enemy: all enemies get −2 on their Defense rolls." },
  { id: "ds:emp-burst", title: "EMP Burst", kind: "combat", attr: "INT", from: at("INT", 4), needs: ["ds:relay-chain"], rating: { INT: 4 }, text: "Once per fight, with at least 1 Drone in the air, a Drone bursts over a hex: every enemy within 3 hexes (Mechs too) is Staggered for 3 s, and their guns can't fire for 6 s." },
  { id: "ds:wireless-takeover", title: "Wireless Takeover", kind: "between", attr: "INT", from: sk("Technology", 3), needs: ["ds:relay-chain"], skills: { Technology: 3 }, text: "Once per scene, hack a nearby device's wireless signal and control it for 1 minute (10 s in a fight): streetlights, doors, elevators, cars and other electronics. A mech needs INT + Technology against its pilot's INT + Technology; on a success it stops for 10 s or makes one Move where you say. One device at a time." },
  { id: "ds:drone-shield", title: "Drone Shield", kind: "combat", attr: "REA", from: at("REA", 3), needs: ["ds:chameleon-shell"], rating: { REA: 3 }, text: "Whenever an enemy shoots at you with Firearms (bullets), each of your Drones in the air has a 10% chance to be targeted instead (one Drone at most per attack). It takes the hit with its own Defense roll and HP. Not against explosives or Melee." },
  { id: "ds:swarm-strike", title: "Swarm Strike", kind: "combat", attr: "INT", from: at("INT", 5), rating: { INT: 5 }, text: "Once per fight, a swarm of 10 tiny drones (not your flock) dives one target: 10 separate hits of 1d8 × INT. No To-Hit roll, no Dodge." },
  { id: "ds:hunter-killer", title: "Hunter-Killer", kind: "combat", attr: "PER", from: at("PER", 5), needs: ["ds:overwatch"], text: "Pick one enemy at the start of a fight. A tracking Drone stays on them (it can't be shot down and doesn't count against your flock): your shots at them gain +6 To-Hit. Outside fights, they can't hide from you and you always know where they are." },
  { id: "ds:sky-lift", title: "Sky Lift", kind: "combat", attr: "REA", from: sk("Vehicles", 2), needs: ["ds:doorstep-delivery"], skills: { Vehicles: 2 }, text: "With at least 1 Drone in the air, a cargo drone carries you or one ally up to 10 hexes over anything (walls, gaps, crowds) as a single Move." },
];

export const CHAOS_ENGINEER = [
  { id: "ce:coin-flip", title: "Coin Flip", kind: "roleplay", attr: "CHA", from: sk("Gambling"), text: "Once per session, outside a fight, flip a coin instead of rolling a check. Heads: you succeed as if you rolled exactly the target number, and gain +1 Reverence. Tails: you fail." },
  { id: "ce:planted-glitch", title: "Planted Glitch", kind: "roleplay", attr: "INT", from: sk("Creativity"), text: "Once per session, reveal a small disruption you set up earlier: a fire alarm, a burst pipe, a power flicker, a stuck elevator. If it's small and believable, the GM makes it happen now." },
  { id: "ce:lost-in-a-crowd", title: "Lost in a Crowd", kind: "roleplay", attr: "INT", from: sk("Navigate"), text: "Characters can't track your movement or follow you in the City. They always lose track of you." },
  { id: "ce:hard-to-read", title: "Hard to Read", kind: "roleplay", attr: "WIL", from: sk("Self-Control"), text: "Anyone who tries to read you or guess your next move (Psychology, Intuition, the Network's profiling) rolls at −4." },
  { id: "ce:pointless-errand", title: "Pointless Errand", kind: "roleplay", attr: "CHA", from: sk("Incognito"), text: "Once per session, do something pointless and harmless in public (buy 40 rubber ducks, ride one bus route end to end) and describe it. Your Vector Score rises 1D4%." },
  { id: "ce:second-guess", title: "Second Guess", kind: "combat", attr: "REA", from: sk("Dodge"), text: "Once per fight, after an enemy rolls To-Hit against you, make them roll it again. The second roll stands." },
  { id: "ce:butterfly-effect", title: "Butterfly Effect", kind: "roleplay", attr: "INT", from: sk("Mathematics"), text: "Once per session, make one tiny, odd move (prop a door open, swap two name tags, knock over a cup) and tell the GM. Before the session ends, the GM works in a consequence of it that helps you." },
  // Jason (2026-12-07): "chaos breaks, hunter gathers intel. please swap around abilities to match this logic." Snow Screen
  // (cameras record static: breaking) is back; Weak Point and Outcome Foresight (intel) moved to the Signal Hunter.
  { id: "ce:snow-screen", title: "Snow Screen", kind: "roleplay", attr: "INT", from: sk("Technology"), text: "Once per session, every camera in one building records static for 10 minutes." },
  { id: "ce:signal-jam", title: "Signal Jam", kind: "combat", attr: "INT", from: sk("Technology", 3), skills: { Technology: 3 }, text: "Once per fight, enemy Lock-On, scopes and Aim bonuses stop working for 15 s." },
  { id: "ce:too-weird-to-doubt", title: "Too Weird to Doubt", kind: "roleplay", attr: "CHA", from: sk("Deceive"), text: "When your lie is absurd instead of believable, roll Deceive at +2 instead of taking a penalty. People are too thrown to argue." },
  { id: "ce:lucky-sevens", title: "Lucky 7's", kind: "both", attr: "CHA", from: sk("Gambling"), needs: ["ce:coin-flip"], text: "Each time a die rolls a 7 on a check, add +2 to the final result." },
  { id: "ce:false-trail", title: "False Trail", kind: "roleplay", attr: "INT", from: sk("Computers"), ownClass: 4, text: "Once per session, the Network logs you somewhere you aren't for 1 hour. Anyone who checks where you are sees the fake place." },
  { id: "ce:wildcard", title: "Wildcard", kind: "combat", attr: "REA", from: sk("Initiative"), ownClass: 4, text: "Once per fight, fill your Decision meter to 90% at once." },
  { id: "ce:flash-crowd", title: "Flash Crowd", kind: "roleplay", attr: "CHA", from: sk("Intimidate"), text: "Once per session, start a commotion in a crowd (a scuffle, a stampede, a flash mob). For 10 minutes nobody there can be tracked or followed, you included." },
  { id: "ce:change-of-plans", title: "Change of Plans", kind: "combat", attr: "REA", from: sk("Composure"), ownClass: 4, text: "Once per fight, during Preparation, cancel your action and start a different one. The new action has no Preparation time." },
  { id: "ce:kismet", title: "Kismet", kind: "both", attr: "CHA", from: at("CHA", 6), ownClass: 4, text: "Rerolling costs you 1 Reverence instead of 2." },
  { id: "ce:coin-flip-2", title: "Coin Flip II", kind: "roleplay", attr: "CHA", from: sk("Gambling", 3), needs: ["ce:coin-flip"], text: "Coin Flip works twice per session, and heads counts as a critical success. You can spend 2 Reverence to flip again (1 with Kismet)." },
  { id: "ce:blackout", title: "Blackout", kind: "roleplay", attr: "INT", from: sk("Creativity", 3), needs: ["ce:planted-glitch"], text: "Your Planted Glitch can be big: a whole block loses power, every traffic light turns green, every sprinkler on a floor goes off." },
  { id: "ce:agent-of-chaos", title: "Agent of Chaos", kind: "roleplay", attr: "INT", from: sk("Incognito", 4), ownClass: 6, text: "Outside fights, every 20% of your Vector Score adds +1 to your Skill checks (up to +8, at 160%)." },
  { id: "ce:black-swan", title: "Black Swan", kind: "roleplay", attr: "INT", from: at("INT", 8), rating: { INT: 8 }, text: "Once per session, declare one wildly unlikely event that changes the scene (a sinkhole, a district-wide blackout, a freak storm). The GM makes it happen." },
  { id: "ce:unpredictable", title: "Unpredictable", kind: "combat", attr: "REA", from: at("REA", 8), rating: { REA: 8 }, orScore: 60, text: "Aiming never helps an enemy against you, and Lock-On weapons can't lock on to you." },
  { id: "ce:network-discount", title: "Network Discount", kind: "roleplay", attr: "INT", from: sk("Persuade", 4), ownClass: 5, text: "Network Requests cost you 50% less Karma." },
  { id: "ce:inverted-outcome", title: "Inverted Outcome", kind: "both", attr: "CHA", from: sk("Mathematics", 4), needs: ["ce:butterfly-effect"], text: "Once per session, spend 1 Reverence to turn a Critical Failure into a Critical Success, or the other way round. It works on anyone's roll, not just yours." },
  { id: "ce:luck-snowball", title: "Luck Snowball", kind: "both", attr: "CHA", from: sk("Gambling", 3), ownClass: 3, text: "Every time you roll a Critical Success, gain +1 Reverence, up to 10 per session." },
  // Jason (2026-12-08): two late-game fight actions. Each needs 5 Chaos Engineer Abilities owned; standard balls.
  { id: "ce:double-or-nothing", title: "Double or Nothing", kind: "combat", attr: "CHA", from: sk("Gambling"), ownClass: 5, text: "Once per fight, take an action (0.5 s Preparation, 1 s Execution, 0.5 s Recovery): for the rest of the fight every hit by anyone, allies, enemies and you, deals ×2." },
  { id: "ce:critical-mass", title: "Critical Mass", kind: "combat", attr: "INT", from: sk("Mathematics"), ownClass: 5, text: "Take an action (5 s Preparation, 4 s Execution, 0.5 s Recovery). For those 4 s, you can't take damage, and a d20 sets an Amp for every hit by anyone: ×1, +0.1 per point (a 20 is Amp ×3). If you're interrupted, it ends." },
  { id: "ce:weighted-dice", title: "Weighted Dice", kind: "both", attr: "INT", from: sk("Gambling", 4), ownClass: 6, text: "Once per session, make one of your own rolls come up with every die on its maximum. Any extra dice this adds (Dice Explosions!) roll normally." },
];

export const BLACK_COURIER = [
  { id: "bc:prime-perks", title: "Prime Perks", kind: "roleplay", attr: "CHA", from: sk("Persuade"), text: "Cart Mart Prime is free for you, from the start: no 10-item wait, no weekly Karma. Deliveries take 75% less time." },
  { id: "bc:back-alleys", title: "Back Alleys", kind: "roleplay", attr: "INT", from: sk("Navigate"), text: "You know the city's hidden routes. On foot or driving, you get anywhere in the city in half the time, and no camera picks you up on the way." },
  { id: "bc:dead-drops", title: "Dead Drops", kind: "roleplay", attr: "DEX", from: sk("Stealth"), text: "You keep hidden stashes around the city. Once per session, leave or pick up an item at any of them; nobody else ever finds them." },
  { id: "bc:package-sense", title: "Package Sense", kind: "roleplay", attr: "PER", from: sk("Investigate"), text: "Hold any parcel, case or crate for a moment and the GM tells you roughly what's inside and whether it's dangerous." },
  { id: "bc:no-questions-asked", title: "No Questions Asked", kind: "roleplay", attr: "INT", from: sk("Computers"), text: "Black Market drop info reaches you at once (no 1d20-minute wait)." },
  { id: "bc:customs-clearance", title: "Customs Clearance", kind: "roleplay", attr: "CHA", from: sk("Deceive"), text: "You carry contraband through any checkpoint, scanner or pat-down. Guards and machines see nothing worth stopping you for." },
  { id: "bc:vouched-for", title: "Vouched For", kind: "roleplay", attr: "CHA", from: sk("Persuade", 2), text: "Word gets around that you're a regular. Every Black Market dealer's cheat chance against you is halved." },
  { id: "bc:off-the-books", title: "Off the Books", kind: "roleplay", attr: "CHA", from: sk("Incognito"), text: "Your Black Market orders leave no trace: no dealer can Snitch on you, and the Network never sees what you bought." },
  { id: "bc:express-lane", title: "Express Lane", kind: "roleplay", attr: "REA", from: sk("Vehicles"), text: "Your Cart Mart orders arrive one delivery step faster (after Prime: a 5 Minute item comes in 2 Minutes)." },
  { id: "bc:loyalty-card", title: "Loyalty Card", kind: "roleplay", attr: "CHA", from: [sk("Gambling"), sk("Persuade")], text: "Everything at Cart Mart costs you 20% less Karma." },
  { id: "bc:second-opinion", title: "Second Opinion", kind: "roleplay", attr: "PER", from: sk("Psychology", 2), needs: ["bc:vouched-for"], text: "When you read a dealer (Insight), roll twice and keep the better result." },
  { id: "bc:wholesale", title: "Wholesale", kind: "roleplay", attr: "INT", from: sk("Mathematics", 3), needs: ["bc:loyalty-card"], text: "Each Milestone, 2 new weapons go on sale at Cart Mart instead of 1." },
  { id: "bc:hot-delivery", title: "Hot Delivery", kind: "between", attr: "REA", from: sk("Vehicles", 2), needs: ["bc:express-lane"], text: "In a fight, order any Cart Mart item with a delivery time of 1 Minute or less. A drone drops it on your hex after that many combat seconds (a 30 Seconds item takes 30 s)." },
  { id: "bc:smugglers-pockets", title: "Smuggler's Pockets", kind: "between", attr: "DEX", from: sk("Thievery"), text: "Hidden compartments hold 2 extra weapons (pistols or blades) that no search finds. In a fight, drawing from them takes half the usual time." },
  { id: "bc:getaway-driver", title: "Getaway Driver", kind: "between", attr: "REA", from: sk("Vehicles", 3), needs: ["bc:back-alleys"], text: "In a chase you always get away if you have a head start. In a fight, your Move actions take 25% less time." },
  { id: "bc:fence", title: "Fence", kind: "between", attr: "CHA", from: sk("Deceive", 3), needs: ["bc:vouched-for"], text: "Sell items on the Black Market for Yomi: half of what the Black Market would charge, or 1 Yomi per 500 Karma of Cart Mart value." },
  { id: "bc:care-package", title: "Care Package", kind: "combat", attr: "INT", from: at("INT", 4), needs: ["bc:hot-delivery"], rating: { INT: 4 }, text: "Once per fight, a Cart Mart drone drops one item straight onto your hex, at once: an order of yours that's on its way, or a Cart Mart item up to 500 Karma with 1-Minute delivery, paid as usual." },
  { id: "bc:repair-kit", title: "Repair Kit", kind: "combat", attr: "REA", from: sk("Mechanics", 4), needs: ["bc:smugglers-pockets"], rating: { REA: 4 }, skills: { Mechanics: 4 }, ownClass: 5, text: "After every fight, your armor repairs itself: Shell and Shield back to full." },
  { id: "bc:special-delivery", title: "Special Delivery", kind: "combat", attr: "INT", from: sk("Ordnance", 3), needs: ["bc:hot-delivery"], skills: { Ordnance: 3 }, ownClass: 7, text: "Once per fight, a drone drops a booby-trapped package on the hex of someone up to 10 hexes away. It lands after 5 seconds, and everyone can see where: 8d10 × INT to everyone on that hex, half to everyone 1 hex away. Can't be Dodged." },
  { id: "bc:black-market-arsenal", title: "Black Market Arsenal", kind: "combat", attr: "PER", from: sk("Firearms", 4), needs: ["bc:fence"], skills: { Firearms: 4 }, text: "Black Market weapons get Amp ×1.5 in your hands (Amp ×1.3 becomes Amp ×1.95)." },
  { id: "bc:return-to-sender", title: "Return to Sender", kind: "combat", attr: "REA", from: sk("Athletics", 3), needs: ["bc:package-sense"], rating: { REA: 4 }, text: "Once per fight, when a grenade or rocket is aimed at you, send it back: it lands on the thrower's hex instead." },
  { id: "bc:express-shipping", title: "Express Shipping", kind: "combat", attr: "REA", from: at("REA", 5), needs: ["bc:getaway-driver"], rating: { REA: 5 }, text: "Your Move actions' Preparation and Recovery take half the time, and nobody can Tackle or Detain you while you move." },
  { id: "bc:untouchable-cargo", title: "Untouchable Cargo", kind: "combat", attr: "STR", from: sk("Brawn", 3), needs: ["bc:repair-kit"], text: "You can't be Disarmed, Detained or Carried, and nobody can Loot your gear, even when you're down." },
  { id: "bc:bulk-order", title: "Bulk Order", kind: "combat", attr: "INT", from: sk("Mathematics", 4), needs: ["bc:care-package"], text: "Once per fight, every ally gets a Cart Mart drone drop of ammo: each weapon in the party is fully reloaded at once." },
  // Jason (2026-12-08): Aftermarket. Needs 5 Black Courier Abilities, Mechanics balls; works for the whole party (engine/aftermarket.js).
  { id: "bc:aftermarket", title: "Aftermarket", kind: "between", attr: "INT", from: sk("Mechanics"), ownClass: 5, text: "Weapons your party buys, at Cart Mart or on the Black Market, sometimes arrive with a buff that stays for good: ×1.5 damage, Amp ×1.2, twice the damage dice, or damage dice one size bigger (up to d20). One weapon can get all four." },
  { id: "bc:exchange-rate", title: "Exchange Rate", kind: "roleplay", attr: "CHA", from: sk("Gambling", 6), needs: ["bc:fence", "bc:vouched-for"], rating: { CHA: 8 }, ownClass: 7, text: "Swap Karma and Yomi on your phone, any time, either way (250 Karma = 1 Yomi)." },
  // Jason (2026-12-24): the endgame one (engine/whitephos.js).
  { id: "bc:white-phosphorus", title: "White Phosphorus", kind: "combat", attr: "INT", from: sk("Ordnance", 5), needs: ["bc:aftermarket", "bc:black-market-arsenal"], skills: { Ordnance: 5 }, ownClass: 10, text: "Fire weapons you buy from now on, at Cart Mart or on the Black Market, have no Fire Intensity cap (normally 5). While Intensity is above 5, it halves after each burn. It stays with the weapon, whoever uses it. Not grenades." },
];

// Signal Hunter (Jason, 2026-12-06/07; the Sheet's "Signal Hunter" tab): the intel Class. Watching, investigating,
// reading people and the Network. "Chaos breaks, hunter gathers intel." A Skill level in Needs is enforced
// (`skills`), as the Sheet gives 0 balls below a start of 2 or more.
export const SIGNAL_HUNTER = [
  { id: "sh:cold-read", title: "Cold Read", kind: "roleplay", attr: "PER", from: sk("Psychology"), text: "Talk to someone for a minute, and the GM tells you one thing they're hiding or nervous about. Whenever anyone lies to you, the GM tells you something's off, but not what." },
  { id: "sh:footprints", title: "Footprints", kind: "roleplay", attr: "PER", from: sk("Investigate"), text: "At any place, the GM tells you roughly who's been there in the last day. Once per scene, study an object (barcodes, wear, batch numbers): where it was made, roughly where it's been, and one fact about the last person who held it, never what the Network wanted it for." },
  { id: "sh:paper-trail", title: "Paper Trail", kind: "roleplay", attr: "INT", from: sk("Mathematics"), text: "Follow money: you learn who paid whom and roughly when." },
  { id: "sh:face-in-the-crowd", title: "Face in the Crowd", kind: "roleplay", attr: "PER", from: sk("Awareness"), text: "You always spot someone you've seen before, in any crowd. Anywhere you've been twice, you also notice anything out of place and anyone who doesn't belong." },
  { id: "sh:signal-map", title: "Signal Map", kind: "roleplay", attr: "INT", from: sk("Navigate"), text: "You know where every camera, scanner and dead zone around you is." },
  { id: "sh:hard-questions", title: "Hard Questions", kind: "roleplay", attr: "CHA", from: sk("Intimidate"), text: "Once per session, the GM answers one question truthfully: a yes-or-no question about someone you're questioning, or \"what one thing would wreck this plan?\" about any plan, yours or someone else's." },
  { id: "sh:deep-profile", title: "Deep Profile", kind: "roleplay", attr: "INT", from: sk("Computers"), text: "See anyone's full Network Profile (hidden parts too), their Vector Score and last few Network Tasks. Keep a file on one person and always know their last Network check-in." },
  { id: "sh:triangulate", title: "Triangulate", kind: "between", attr: "INT", from: sk("Technology"), text: "Pinpoint where a call, message or signal came from." },
  { id: "sh:composed", title: "Composed", kind: "combat", attr: "WIL", from: sk("Composure"), text: "Your Poise points are doubled, and you get Poise points (1 per 2 Composure) without Poise Under Pressure." },
  { id: "sh:talk-them-through", title: "Talk Them Through", kind: "combat", attr: "CHA", from: sk("Psychology"), text: "Spend 1 of your Poise points to give an ally 1 Poise point, any time, any distance. Or once per fight, 1 Reverence refills an ally's Poise completely." },
  { id: "sh:plate-reader", title: "Plate Reader", kind: "roleplay", attr: "INT", from: sk("Technology", 2), needs: ["sh:triangulate"], skills: { Technology: 2 }, text: "Name a vehicle or a person (everyone carries a phone): the GM tells you where they've been in the last day and where they're headed. A dead battery, a burner phone, jamming or a Ghostwalker breaks the trail; a manually driven car is harder to follow." },
  { id: "sh:tell-tale", title: "Tell-Tale", kind: "combat", attr: "PER", from: sk("Intuition"), skills: { Intuition: 1 }, text: "You see which action an enemy picked while they're still in Preparation." },
  { id: "sh:habits", title: "Habits", kind: "combat", attr: "PER", from: sk("Investigate", 3), skills: { Investigate: 3 }, text: "Each attack an enemy makes on you gives +1 Dodge against them for the rest of the fight, up to +5." },
  { id: "sh:mark", title: "Mark", kind: "combat", attr: "INT", from: sk("Awareness", 3), needs: ["sh:face-in-the-crowd"], skills: { Awareness: 3 }, text: "Once per fight, roll INT + Psychology vs the target's CHA + Deceive. Success: the party's next hit on them deals ×2 (critical success: ×2.5). Misses don't remove the Mark; a failed roll does nothing." },
  { id: "sh:predictive-model", title: "Predictive Model", kind: "combat", attr: "INT", from: sk("Mathematics", 3), skills: { Mathematics: 3 }, rating: { INT: 5 }, text: "Name one enemy at the start of a fight. Their first attack on you misses." },
  { id: "sh:the-opening", title: "The Opening", kind: "combat", attr: "PER", from: sk("Psychology", 3), needs: ["sh:cold-read"], skills: { Psychology: 3 }, text: "Once per fight, your next hit is a critical." },
  { id: "sh:call-out", title: "Call Out", kind: "combat", attr: "CHA", from: sk("Psychology", 3), needs: ["sh:cold-read"], skills: { Psychology: 3 }, text: "Once per fight, roll CHA + Psychology vs an enemy's WIL + Composure. Success Staggers them 2 s (critical success: 4 s). Poise can ignore it." },
  { id: "sh:nerve-read", title: "Nerve Read", kind: "combat", attr: "PER", from: sk("Intuition", 3), needs: ["sh:call-out"], skills: { Intuition: 3 }, text: "A successful Call Out takes 1 Poise from the enemy before the Stagger; a critical one takes all of it." },
  { id: "sh:counter-read", title: "Counter-Read", kind: "combat", attr: "PER", from: sk("Psychology", 4), skills: { Psychology: 4 }, text: "Enemies who Dodge your attacks set their highest die aside." },
  { id: "sh:kill-window", title: "Kill Window", kind: "combat", attr: "INT", from: at("INT", 8), needs: ["sh:deep-profile"], rating: { INT: 8 }, text: "When you attack a Staggered character or a character in Recovery: Amp ×2 (every multiplier on the hit counts double)." }, // replaced Full Picture (Jason, 2026-12-07)
  { id: "sh:replay", title: "Replay", kind: "roleplay", attr: "PER", from: sk("Technology", 3), needs: ["sh:signal-map"], skills: { Technology: 3 }, text: "Pull footage from a camera you know about, up to 24 hours back: the GM describes what happened in front of it." },
  // Jason (2026-12-24): the party sees everyone for a while (engine/ping.js).
  { id: "sh:ping", title: "Ping", kind: "combat", attr: "INT", from: sk("Technology", 3), needs: ["sh:signal-map"], skills: { Technology: 3 }, text: "Everyone carries a phone. Once per fight, ping them all: for 30 seconds, your whole party sees where every enemy on the map is, even ones nobody has found. Smoke doesn't block your party's sight during that time." },
  // Jason (2026-12-24): engine/dealersignal.js.
  { id: "sh:signal-to-noise", title: "Signal to Noise", kind: "roleplay", attr: "PER", from: sk("Intuition", 2), needs: ["sh:cold-read"], skills: { Intuition: 2 }, text: "Tune in to any Black Market dealer to see and hear their live signal. A smooth wave is someone you can trust. The more static in it, the likelier they are to cheat you. It wavers, so watch for a moment." },
  { id: "sh:background-check", title: "Background Check", kind: "between", attr: "INT", from: sk("Computers", 3), needs: ["sh:deep-profile"], skills: { Computers: 3 }, text: "Once per person, pull their work history: where they've worked, for whom and for how long, plus their exact Attributes and Skills." },
  { id: "sh:outcome-foresight", title: "Outcome Foresight", kind: "roleplay", attr: "INT", from: sk("Computers", 3), ownClass: 5, text: "Network Tasks that are part of a chain show the next two tasks they lead to." },
  { id: "sh:read-receipts", title: "Read Receipts", kind: "between", attr: "INT", from: sk("Computers", 3), needs: ["sh:deep-profile"], skills: { Computers: 3 }, text: "Once per session, hack into every other player's Inbox for 1 hour: read every message between them and the GM, old and new, as it arrives. They aren't told." },
  { id: "sh:leaked-script", title: "Leaked Script", kind: "between", attr: "INT", from: sk("Computers", 4), needs: ["sh:read-receipts"], skills: { Computers: 4 }, text: "Once per session, a glitchy patch of the GM's notes for this chapter appears on your phone: a few lines, most words scrambled into static. Each point of Computers makes 10% of the words readable. Planned checks in the patch leak too if they're readable." },
];

// Ghost Eyes (Jason, 2026-12-06; his edited "Ghost Eyes Abilities" sheet). Anyone with Ghost Eyes draws them
// (every Ghostwalker starts with Ghost Eyes). The first five have fixed balls; the rest join once Null is high
// enough, with 4 balls each*. Null is rolled for anything Ghost Eyes related.
export const GHOST_EYES = [
  { id: "ge:blind-spot", title: "Blind Spot", kind: "roleplay", balls: 6, text: "When a camera, drone or scanner would see you, roll Null, difficulty 6. On a success it doesn't see you." },
  { id: "ge:static-touch", title: "Static Touch", kind: "both", balls: 5, text: "Touch an electronic device and it glitches for Null × 30 seconds. In a fight, an enemy's guns can't fire (a Mech stops) for Null × 3 seconds." },
  { id: "ge:lucky-glitch", title: "Lucky Glitch", kind: "both", balls: 7, text: "Once per session, reroll any one roll: yours, or one made against you." },
  { id: "ge:unobserved", title: "Unobserved", kind: "both", balls: 6, text: "While no one has line of sight to you, add +Null to Stealth and Thievery. In a fight, your next Dodge gets +Null." },
  { id: "ge:afterimage", title: "Afterimage", kind: "combat", balls: 8, text: "The first time you would take damage each fight, you take none and appear on a random empty hex next to you." },
  // Jason, 2026-12-23: for roleplay; each brings a Null Skill (NULL_SKILLS in config.js). "far more rare for non-ghostwalkers
  // who have Ghost Eyes": 5 balls for a Ghostwalker, 1 for anyone else.
  { id: "ge:digital-invisibility", title: "Digital Invisibility", kind: "roleplay", balls: 1, ownBalls: 5, text: "Cameras, scanners, and the Network lose track of you. You gain the Skill Digital Invisibility at level 1. It adds to Null rolls." },
  { id: "ge:reality-bending", title: "Reality Bending", kind: "roleplay", balls: 1, ownBalls: 5, text: "What's real gives a little when you push. You gain the Skill Reality Bending at level 1. It adds to Null rolls." },
  { id: "ge:unwritten", title: "Unwritten", kind: "roleplay", nul: 4, text: "Your Vector Score doesn't go down when you do Network Tasks (it can still go up)." },
  { id: "ge:probability-bend", title: "Probability Bend", kind: "both", nul: 5, text: "Once per session, set one die to the face you choose." },
  { id: "ge:door-that-wasnt-there", title: "The Door That Wasn't There", kind: "roleplay", nul: 5, text: "While no one is watching, walk through one wall or locked door." },
  { id: "ge:erase-witness", title: "Erase Witness", kind: "roleplay", nul: 6, text: "Someone forgets the last minute. Roll Null against their Intellect." },
  { id: "ge:collapse", title: "Collapse", kind: "roleplay", nul: 7, text: "While no one is watching, make one small impossible thing true. The GM approves it." },
  { id: "ge:mandela-teleport", title: "Mandela Teleport", kind: "combat", nul: 7, text: "Once per fight, choose any character in the fight, at any distance: you swap places. It doesn't cost your turn." },
  { id: "ge:mandela-catalog", title: "Mandela Catalog", kind: "roleplay", nul: 7, text: "5 times per session, choose an item in your inventory: it becomes a random one of equal or lesser value from wherever it came from (Cart Mart for Cart Mart, Black Market for Black Market). Not Cybernetics." },
  { id: "ge:mandela-effect", title: "Mandela Effect", kind: "roleplay", nul: 8, text: "Once per session, ask the GM to alter reality about someone. Roll Null: the bigger the change, the higher the difficulty (rename someone 3, change their age 10, they've been dead for 3 years 20). The GM can refuse any change, and it never rewrites another player's character without that player agreeing." },
  { id: "ge:retroactive-null", title: "Retroactive Null", kind: "roleplay", nul: 8, text: "Once per session, roll Null + Mathematics, difficulty 15, to reset time by up to 5 minutes, as long as no fight happened in that time. The play clock goes back; the GM may reset the game to an earlier save. A failed roll still uses it." },
  // Overwrite (Jason, 2026-12-08: "Spend 1 Reverence to add 'Null roll' x 0.1 Amp to your damage"; name: Overwrite).
  // Balls (Jason, 2026-12-08): "1 Ball for every 10 milestones that have been awarded"; every 12 since 2026-12-22 (none before 12).
  // "it unlocks only for the ghostwalker class" (Ghost Eyes bought on the Black Market aren't enough); "remove the null 9
  // requirement".
  { id: "ge:overwrite", title: "Overwrite", kind: "combat", ballsPerMilestones: 12, className: "Ghostwalker", text: "In a fight, spend 1 Reverence and roll Null to Amp your next hit: +0.1 for each point rolled (a 3 is Amp ×1.3). It multiplies with your other Amps. A miss doesn't use it up." },
  { id: "ge:nullification", title: "Nullification", kind: "combat", nul: 10, text: "Once per fight, after the damage of one attack against you is rolled and before it's applied, cancel all of it." },
  { id: "ge:superior-reverence", title: "Superior Reverence", kind: "roleplay", nul: 10, text: "Spend 3 Reverence to gain a Milestone. Once per session." },
  // Unseen Movement (Jason, 2026-12-16): Ghostwalker only; balls by Null: "NUL 13 1 ball. 14 2 balls. 15 4, and 16 8."
  // "if you take damage from anything it goes away (on fire would also reveal)"; "not even your allies can see".
  { id: "ge:unseen-movement", title: "Unseen Movement", kind: "combat", nul: 13, ballsByNul: { 13: 1, 14: 2, 15: 4, 16: 8 }, className: "Ghostwalker", text: "When you use the Move action, everyone sees your first hex of movement. Once you leave your second hex, only you can see where you move to, until you take another action that isn't a move or Null × 1.25 seconds pass. Characters that attack where you were last seen and hit deal no damage, but reveal your true location. Taking damage from anything reveals you too. Not even the GM or your allies can see your real location." },
];
export const GHOST_HIGH_BALLS = 4;

// Cyborg Ninja (Jason, 2026-12-06): "minimal new abilities". Most need a Cybernetic first (`cyber`: any one of
// these installed). Fixed balls where Jason gave them; Blade Deflect's balls come from Melee alone
// (Level 2 = 1, 3 = 2, 4 = 4…: `noBonus`, no +4 Class bonus).
export const CYBORG_NINJA = [
  { id: "cn:hidden-holsters", title: "Hidden Holsters", kind: "both", attr: "DEX", balls: 8, cyber: ["cyber-arm", "hydraulic-legs"], text: "Your holsters are built into your Cybernetic Arm or Hydraulic Legs. Searches, scanners and looting never find the guns in them." },
  { id: "cn:heat-vision", title: "Heat Vision", kind: "both", attr: "PER", balls: 8, cyber: ["targeting-eye"], text: "Your Targeting Eye sees heat. Smoke doesn't block your sight, and you get +2 To-Hit with firearms. Out of a fight, you see body heat through darkness and thin walls." },
  { id: "cn:natural-square-armor", title: "Natural Square Armor", kind: "combat", attr: "HTH", from: sk("Resilience"), rating: { HTH: 1 }, text: "You have 5 Shells under your skin, each with your Stability Threshold. They take hits after any armor you wear, and come back after every fight." },
  { id: "cn:hurt-me-more", title: "Hurt Me More", kind: "combat", attr: "WIL", balls: 8, cyber: ["pain-editor"], text: "Your Pain Editor runs backwards: each lost ✕ Core mark gives +1 to every roll you make instead of −1. On damage, it adds to your dice before the multipliers." },
  { id: "cn:blade-deflect", title: "Blade Deflect", kind: "combat", attr: "DEX", from: { skill: "Melee", start: 2 }, noBonus: true, skills: { Melee: 2 }, text: "While you hold a bladed melee weapon, +8 Dodge against bullets. A successful Dodge against a bullet drops it to +0; it climbs back +1 every time your Decision meter fills (up to +8). Every fight starts at +8." },
];

export const REAL_CLASS_ABILITIES = {
  "Drone Shepherd": DRONE_SHEPHERD,
  "Cyborg Ninja": CYBORG_NINJA,
  "Chaos Engineer": CHAOS_ENGINEER,
  "Black Courier": BLACK_COURIER,
  "Signal Hunter": SIGNAL_HUNTER,
  // Jason (2026-12-06): "Ghostwalkers are a class that simply start with Ghost Eyes." Their Abilities are the
  // Ghost Eyes ones, so the Class pool itself is empty (no placeholders).
  Ghostwalker: [],
};
