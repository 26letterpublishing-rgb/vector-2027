# Vector (Claude Code build): architecture notes

Read `DECISIONS.md` first: Jason's rulings override the older handoffs in the
parent folder. Jason (2026-11-28): "I'm giving you full access to everything
within The 2027 Vector Folder. Codex is no longer involved." This folder is
the working build; `../Vector 2027/` is Codex's old build.

## Source documents (parent folder, read-only)
- Dated `.txt` files (suffix `rMMDDYYYY`) are the source of truth.
- `01 Naked Character Combat Phaze/Deep Dives/`: Naked Combat, Missing information, ATB Speed (235-point rule).
- `Overall Goal/AI Handoff/*.docx`: goal and visual design (handoffs may be stale).
- `Spaceship Architect - Code Resources/`: reference only; copy behaviour, not code, unless inspected.

## Layout
- `server.js`: zero-dependency static server on 0.0.0.0:3000 (LAN access for phones),
  plus the room relay (`/api/room…`: SSE stream + POST to-players / to-gm / kick, `/api/info`).
- `public/index.html` + `js/menu.js` + `css/menu.css`: main menu (cover art), GM lobby, player
  character-creation wizard. `public/duel.html` + `js/main.js`: the naked-combat duel ("Explore Features").
- `public/js/engine/mapobjects.js` + `ui/mapobjectsview.js` + `ui/objectart.js`: map objects (cars, barrels, furniture, cameras, crates; `combat.state.objects`, heights in `board.objectHeights`; Hit Object attacks in `engine/objectcombat.js`). `objects-preview.html` is the approved preview.
- `public/js/engine/inbox.js`: the GM inbox entries (LobbyHost `h.inbox`, per room; `REQUEST_ACTIONS` in lobby.js for approve/deny requests).
- `public/js/gmtools.js`: GM lobby tabs (Party, Inbox, Script, Encounter, NPCs, Prompt & Give, Network, Settings) and the Rolls strip.
- GM Settings sections fold (2026-12-22): `ui/gmsettings.js` (`SETTINGS_ORDER`, what is closed in localStorage `vector.gmSettingsClosed`). A new section goes in `parts` in gmtools `settingsHTML` and in `SETTINGS_ORDER`; a test checks both.
- `public/js/gmstory.js` + `engine/story.js`: the Story Console (Script tab: chapters, check chips, Keywords, story files) and the Quick Check panel; the story lives on LobbyHost (`h.story`, per room, in campaign files).
- File Keywords (2026-12-14): `gmkeywordfiles.js` (the popup: load a chain/encounter/story file or send a picture/PDF from a script Keyword; `does: "file"` in engine/story.js), `engine/chainfile.js` (Network tab "Save to file").
- Switches (2026-12-14): `engine/switches.js` (names, on/off in `story.switches`; LobbyHost `flipSwitch`), `ui/switchui.js` (the one-line options, the toggle line, the "is off" popup); `::Switch:NAME::` chips in engine/story.js. `switches-preview.html` is the approved preview.
- Keyword effects (2026-12-14): a check Keyword has two ON SUCCESS effects (`effects`, `applyKeywordEffects` in engine/story.js; Toggle Switch, Milestone via LobbyHost `keywordMilestone`); old `reward`/`turns` are read as effects 1 and 2. `keyword-effects-preview.html` is the approved preview.
- `public/js/engine/npcs.js`: NPC library + `buildEncounter`/`startingHexes`. An encounter is handed to
  `duel.html?encounter=1` via sessionStorage `vector.encounter` ({code, token, fighters, seats, mode});
  main.js then runs in ENCOUNTER mode in the lobby's room (HostRoom.useRoom, storageKey vector.encounterHost).
- `public/js/ui/rollconfirm.js`: Confirm / "Spend 2 Reverence to Reroll" row (only when a reroll is affordable).
- `public/js/engine/creation.js`: Race/Class/4-Skill creation rules (`startingRatings`, `createCharacter`).
- `public/js/engine/roomsetup.js` + `ui/setupui.js`: the GM's locked campaign setup (first screen of a new room; LobbyHost `h.setup`, sent to players in the lobby).
- `public/js/engine/backstory.js` + `ui/backstoryui.js`: the backstory questions in creation ("Your Story" step) and the story text; the GM's computer writes `character.backstory`, edited on the sheet's Network tab (fight/sheet.js).
- `public/js/net/lobby.js`: `LobbyHost` (GM keeps the roster, builds characters from choices) / `LobbyGuest`.
- `public/js/net/gmpresence.js`: tabs on one computer ask "who is the GM of ABCD?" before offering to reopen a room (BroadcastChannel). The fight page (encounter GM) loads the GM menu (`index.html?embedded=1`, LobbyHost.attachEmbedded: never connects) in a hidden frame: ⇦ GM Menu shows it; unhandled player messages are forwarded to it.
- `public/js/ui/cartmartbanners.js`: Cart Mart's rotating banners. `engine/playclock.js` also holds the in-game date (`startDate`, `gameDate`, `isBirthday`).
- `public/js/engine/weaponlottery.js`: Cart Mart's weapon lottery (tiers, balls, Milestone draws, the room's stock;
  the GM's LobbyHost keeps it, players see it as `shopStock`/`shopNew` on their character view).
- Fight music (2026-12-01): `ui/music.js` (the loop, hit riffs, crits, Victory/Game Over cards; built from the approved
  listening page `../03 Other Resources/Music/`), `engine/musicrules.js` (levels, riff sizes), `fight/fightmusic.js`
  (wires combat events; GM vs phone), `ui/audioprefs.js` (Master/Music/Effects volumes and switches; the GM's switches
  travel in `combat.state.audio`), `css/music.css`. sound.js buses: `out` (Master) ← `fx` (Effects) ← `master`; `music`.
- Network terminal look (2026-12-01): `ui/terminal.js` (typing engine, background, hum/alerts/tinks, VECTOR logo, status lines)
  + `css/terminal.css`. menu.js turns on `body.term` for the menu, Join, Explore, campaign setup and character creation
  (`termScreen()`); changing screens clears then types (`drawTerm`); same-screen redraws show at once except `[data-type-key]`
  elements, which delete and retype. The intro plays once per browser session (`vector.introSeen`).
- Lore Videos (2026-12-12): `engine/lorevideos.js` (episode list, release rules; room state `h.lore`), `ui/lorevideos.js` (player with Skip, inbox dropdown), `css/lorevideos.css`; main.js `loreCheck()` holds the award cards (`app.loreHold`) until the video is done; GM setting in gmtools `loreHTML`.
- Delayed strikes (2026-12-13): `engine/strikes.js` (Special Delivery, Kamikaze Drone: `state.strikes`, 5 s, marked hexes drawn by map.js `renderStrikes`).
- Stream overlay (2026-12-18): `stream-overlay.html?room=CODE&obs=1` (OBS Browser Source, 1920×1080; no room = samples). G.M. camera left,
  1–6 players right (`engine/streamlayout.js`: window sizes, the GM's count and Camera / ID picture per player, sent as `stream` messages), the fight screen in the middle as `duel.html?watch=CODE` (main.js `startWatch`: watch-only, muted, GM view).
  Server: `stream?watch=ID` watchers get every to-players message, are never players; HostRoom keeps syncing while one watches.
  Rolls: combat.js `announceDice` emits `dice-roll` from `submitRoll`; the overlay replays it with `rollPool({ showValues })`.
  GM Settings › Stream overlay shows the address.
  More on the stream (same day): `STREAM_FEATURES` in streamlayout.js (the GM's switches), `LobbyHost.streamEvent` / `streamCheck` send checks and public
  cards as `stream-event` messages `to: "watch"` (overlays only, never players; nothing private in them). `secretDc` = the Secret Difficulty switch.
  The overlay draws the rest itself (HP, Attributes, glow, hits, death saves, the party between fights); `overlayDemo` in the console plays each.
- Jelly screen (2026-12-21): `ui/jelly.js` (hallucination #73; uses `ui/screenpicture.js`).
- Wheel of misfortune (2026-12-21): hallucination #75, `ui/misfortune.js` + `ui/misfortune-parts.js` (question mark, game show), `engine/misfortune.js` (real prizes, given by the GM's computer).
- Extra die (2026-12-21): hallucination #76, `engine/extradie.js` (armed and counted by the GM computer), rolled in `ui/playerui.js` openCheck.
- Fake delete (2026-12-21): hallucination #31, `ui/fakedelete.js` (popup, bar, fake start-up screens from `ui/terminal.js`).
- Cheeseburger puck (2026-12-21): hallucination #37, `ui/burger.js` (drawn over `.ring-wrap`).
- Helpful bullet (2026-12-21): hallucination #77, `ui/helper.js` (layer `.hp-layer`; tips in `TIPS`).
- Drone swarm (2026-12-21): hallucination #78, `ui/droneraid.js` (layer `.dr-layer`), buzz shared with the Drones in `ui/dronebuzz.js`.
- The head in the lens: `ui/spiderhead.js` (#67, and #79 where it climbs out: `hideSpiderHead({ escape })`, `holdLens` in `ui/magnifier.js`; `c.lensHeadSeen` unlocks #79).
- Claw machine (2026-12-21): hallucination #80, `ui/clawmachine.js` (3D game, layer `.claw-layer`), `engine/clawmachine.js` (odds), `engine/clawprize.js` (`gainAbility`, also used by Milestones; the GM computer gives the ball).
- You feel the cosmos! (2026-12-21): hallucination #81, `ui/cosmos.js` (layer `.cz-layer`), `ui/cosmos-tabs.js` (pieces inside `#sheetBody`, `.cz-sec`), `ui/cosmos-card.js` (the fake Insight card); waits in the ghost clock for a Milestone (`watchMilestone`).
- Player 2 (2026-12-21): hallucination #82, `ui/rollup.js` (layer `.ru-layer`, one canvas over the page; cuts up `screenPicture`), `playGary` in ui/hallucinations.js opens and closes the real sheet.
- Black cat (2026-12-21): hallucination #83, `ui/blackcat.js` (layer `.ct-layer`, a canvas over the page; only the cat catches touches; `.ct-gone` hides the real Turn Puck; `elementPicture` in ui/screenpicture.js).
- Police scanner (2026-12-21): hallucination #84, `ui/scanner.js` (nine 90-second pieces in `assets/hallucinations/scanner/`, played back to back from a random point until a fight or a tap on Settings).
- The stressful turn (2026-12-21): hallucination #85, `ui/hurryup.js` (layer `.hu-layer`, sounds made in code); `playHurry` in ui/hallucinations.js follows the player's own decisions (`myDecision`, a new turn = the Command Window jumping back up).
- Ants (2026-12-22): hallucination #86, `ui/ants.js` (a canvas over the page like the other bugs; its own `pointerdown` listener squashes the nearest ant).
- Escape the Network (2026-12-22): hallucination #87, a small platform game: `engine/escape.js` (physics, level, prizes, `watchSession`; tests replay a winning run, so changing the level or physics needs a new one) and `ui/escape.js` (layer `.en-layer`). Waits in the ghost clock for Begin Session (`clock.escape`, also holds a game cut short); prizes go to the GM computer as `escape-prize`.
- 096 (2026-12-22): hallucinations #88 (crying in the profile picture) and #89 (a first-person maze, layer `.h9-maze`): `engine/maze096.js` (maze, chase, leaderboard, Karma) and `ui/maze096.js` (all pictures and sounds made in code). #89 has `follows: 88`, so it is never drawn from the pool; it waits in `clock.maze` for Begin Session; Karma goes to the GM computer as `maze-prize`.
- Colorblind Options (2026-12-21): Settings dropdown (duel.html `#colorblindMode`, dots `#cbDots`); `COLORBLIND_SETS` / `setColorblind` in `ui/attrcolors.js` swap `ATTRIBUTE_COLORS` and `DIE_COLORS` in place, so always read them at draw time, never copy them at load.
- Milestone offers (2026-12-22): `engine/milestoneoffers.js`. An award is `addAward` (a seed, no `options`); `rollOffer` draws when the player opens it (`openMilestone` on both sides). Never read `m.options` without checking it exists.
- Connections (2026-12-22): `net/watchdog.js` (the server sends a `beat` every 15 s; a silent stream reconnects). A character field only the GM's computer decides goes in `GM_DECIDES` in net/lobby.js, or a phone with held changes won't see it.
- Stopwatches on Abilities and weapons (2026-12-22): `fight/actionwatches.js`; a new Ability that takes time in a fight goes in `TIMED`.
- 6 / 8 Attribute awards (2026-12-22): `engine/attrawards.js` (given in LobbyHost `broadcast`, kept in `c.attrAwards`), card and sound in `ui/attraward.js`.
- D8/D10 limit (2026-12-22): `character.bigDice` in `engine/advancement.js`; every place that gives a Milestone's XP calls `addBigDice`.
- Mastery! (2026-12-22) only unlocks buying d12s (`attributeOptions`, Rating up to 20; `bigDice.used12`). Lists of an Attribute's Abilities use `attributeKeys(c)`: Null has them too.
- Fresh start (2026-12-22): `js/freshstart.js` clears old characters once per browser. A new per-room or per-character save key goes in its `PER_ROOM` list.
- Ban Hammer balls for passes (2026-12-22): `character.passed`, counted by `applyMilestoneMarks` and `rerollMilestone` (`notePassed` in engine/abilities.js).
- Vector Score balls (2026-12-22): `SCORE_ABILITIES` in engine/abilities.js, added at the end of `fullLottery`; `orScore` on a Class Ability = the score opens it too.
- Jidōhanbaiki's ball designs (2026-12-22): `ui/ballskins.js`; a new Ability needs a line in `DESIGNS` (a test fails without it). The rare ones (2026-12-23): `ui/ballfx.js` `RARE`, a moving skin (one shader, `LOOK`; work the noise out once at its top or the first frame gets slow) and what flies off it (`off`); used by the machine and the flying balls.
- Jidōhanbaiki's balls (2026-12-22): `ui/ballflight.js` (one canvas over the page; `openVendingMachine` hands it to `onDone(flight)`, the Milestone card calls `flight.land` and stops it when it closes).
- One hallucination at a time (2026-12-21): `ui/ghostslot.js` (`hold(promise)`, `slotTaken()`). A new one returns a promise from `run()` that lasts until all of it, waits included, is over; armed ones check `slotTaken()` at their trigger and `hold()` what they play. Only #9 may overlap.
- Five categories (2026-12-22): every hallucination's number goes in one list of `KINDS` (engine/hallucinations.js): free, triggered, waits, wake, change; a test fails if one is missing. A change one gets `where: () => ...` (the screen it's on) and never opens it itself; one that hides by itself calls `found(id)` when seen. `ui/stayawake.js` keeps the screen on for everyone: every page calls `keepAwake()` (a new page must too). `ELABORATE` (same file) are held back until session 4 or Milestone 20, `MIDDLE` until session 2 or Milestone 10; a new hallucination in neither list is simple and plays from the start (`locked()` in ui/hallucinations.js).
- How often (2026-12-22): Null sets the wait (`waitMinutes`) and the chance that anything happens when it runs out (`happenChance`, less the character's `ghostPenalty`: -30% at first, fading by Null every Milestone). The pick is one this phone has shown the least in any campaign (`pickLeastSeen`; localStorage `vector.hallucinationsSeen`, counted when it shows).
- Dice come first (2026-12-21): `playerNeeded()` in ui/hallucinations.js (dice window, dice rolling, a GM's check on its way) keeps new ones from starting. One that covers the screen must leave for it: `drop: mustGo`, `leavable((signal) => show({ signal }))` or `clearable(overlay)`, all through `onMakeWay` / `makeWay` in ui/ghostslot.js.
- Effects aimed at a token use `ui/tokenbox.js` (`tokenBox`), never `getBoundingClientRect` (it counts the hidden pictures of the sheet); turn or squash `tokenBody(el)`, never the token itself.
- Death saves: `engine/deathsave.js` (rules), `fight/deathsave.js` (`playScene`/`syncScene` run the scene on the dying player's screen), `ui/deathscene.js` (glitch, melt, slow grey dice, tone, heartbeat), `ui/screenpicture.js` (the melt's one canvas picture; page copies crashed iPhones), `ui/dicerun.js` (Die Fusion / Dice Explosions! for these rolls).
- `public/js/ui/sheetview.js`: read-only sheet used by the menu. `ui/sprites.js`: icon list (`spriteLabel` = shown names). `ui/iconstrip.js`: the creation icon strip (preview `icon-carousel-preview.html`).
- The fight and the party's record (2026-12-23): `fight/partysync.js` writes HP, Exertion, Reverence and moved gear into the roster during a fight, and `fightHp` lets the GM Menu heal or kill a fighter. Every write-back goes through `rosterFor` (a new character made mid-fight never gets the old one's results). `engine/fightgear.js`: any new way for an item to leave or change hands in a fight calls `noteGear`.
- A GM refresh keeps the fight (2026-12-23): `engine/fightsave.js` (sessionStorage `vector.fightSave`). Anything a fight needs must live in `combat.state` as plain data, not on the Combat object.
- Checks the game rolls by itself in a fight use `engine/autocheck.js`. Every roll that isn't damage is a check (Lucky 7's, Luck Snowball).
- `net/outbox.js` resends messages and cards a phone missed; the GM's open checks are saved per room (`vector.checks.CODE`).
- Script chips: change a chapter's text through `setText` in gmstory.js (it calls `moveSentMarks`, so each ✓ stays with its chip).
- Stats view (2026-12-23): `engine/statsview.js` (numbers), `ui/statsview.js` (chart), `statsPill` in main.js (`body.stats-view` hides the puck and the map between fights). Anything that needs the puck or the map at home calls `app.showMap?.()` first.
- The spider on the Stats web (2026-12-23): hallucination #90, `ui/webspider.js` (a canvas over the page). `holdChart` in ui/statsview.js lends it the chart: what it lowers stays in `lie` until `clearStats`. Explore Features shows the view through `app.statsPreview` / `app.showStats`.
- The fly in the Stats web (2026-12-23): hallucination #91, `ui/webfly.js`; the web, its shaking and sounds are shared with #90 in `ui/silkweb.js`, the fly's drawing is `drawHousefly` in ui/housefly.js.
- `app.showMap()` returns what puts the Stats view back; a hallucination that borrows the map calls it when it ends, and ends if the player switches to the Stats view (`onStats`).
- A character's Record (2026-12-23): `engine/record.js`. Fights count in `combat.state.tally`; `syncRecord` (fight/partysync.js) moves it into the roster, safely any number of times. New damage calls `tallyHit`, and `defeat(unit, by)` needs `by` for a Takedown.
- The Eye Ball (2026-12-25): `engine/eyeball.js` (rules), the eye row in `openFirePrompt`, `a.eye` on the action and `pf.eye` on the profile. A rare ball with its own shader sets `eye: true` in `RARE` (ui/ballfx.js).
- Base Ball (2026-12-25): `engine/baseball.js` (`throwFar`, `throwMults`). A new kind of throw multiplies its range by `throwFar(c)` and adds `...throwMults(c, pf)` to its `mults`. `spin: true` in `RARE` (ui/ballfx.js) turns a ball by itself.
- The Marble (2026-12-25): `engine/marble.js` (`marbleSpeed`, added in `moveSpeed`; anything new in `moveSpeed` also goes in its formula in fight/formulas.js). Its glass is `MARBLE_LOOK` in ui/ballfx.js.
- The Bowling Ball (2026-12-25): `engine/bowlingball.js` (`momentumPerHex(c)`, never the bare 0.25; `driftFar(c)` in combat.js `coast`). Its polish is `BOWLING_LOOK` in ui/ballfx.js.
- Earth (2026-12-25): `engine/earth.js` (healing every second: `earthTick(cb)` in combat.js `advance`, LobbyHost `earthTick` between fights by the play clock). Its map painter and shader are in `ui/earthball.js`.
- The planets (2026-12-25): `engine/planets.js` (numbers, Mercury, Mars's Amp), `engine/planetfight.js` (the rest; a new kind of attack on people goes in its `ATTACKS`, or Venus won't stop it), `ui/planetballs.js` (one shader; Saturn and Uranus are bigger, clear balls with the planet inside).
- The Golden Token (2026-12-25): `engine/goldentoken.js` (numbers; a new Ability that does nothing by itself goes in `TOKEN_LEAVES_OUT`), `engine/tokenpool.js` (`poolOf(c, entry)` = what an award draws from, `nextPool(c)` = what the next one will; use these, not `lottery`, for Milestone cards), `c.hadInPool`, `ui/goldentokenball.js` (shader and the token's tumbling).
- Full Moon (2026-12-25): `engine/moon.js` (`c.moon` = the phase, 0 to 1, kept by `moonTick` in LobbyHost and in main.js's clock loop during a fight; `withMoonAmp` inside `withEightAmp`), ball in `ui/moonball.js`.
- The Soccer Ball (2026-12-25): `engine/soccerball.js` (`soccerTiming`, in combat.js `grenadeTiming` for throw-backs only), ball in `ui/soccerball.js`.
- Solar Eclipse (2026-12-26): `engine/eclipse.js` (rules and the order of messages), LobbyHost `ghostSend`, `giveAway` / `couldHave` / `ghostSent` in ui/hallucinations.js, ball in `ui/eclipseball.js`. A hallucination that needs something of the player's own goes in `NEEDS_THEIRS` there. Whether someone can hallucinate is `hallucinates(c)`; `hasGhostEyes(c)` only means the implant.
- The secret balls (2026-12-26): `engine/secretballs.js` (rules; `entry.secret` on an award, added by `withSecret` in tokenpool.js, never in `lottery`), `ui/logocall.js` (when the phone rings; `c.logoCall` = calls left), balls in `ui/brainball.js` and `ui/logoball.js`. `SECRET_SKILLS` in config.js: a new list of Skills for the GM uses `pickableSkills`. Mention them nowhere.
- Edit files with the Edit tool or Node, not PowerShell `Get-Content`/`Set-Content`
  (Windows PowerShell 5.1 misreads UTF-8 and garbles symbols like "·").
- `public/js/net/room.js`: `HostRoom` (GM: authoritative, sends ~30 Hz `sync` snapshots + events)
  and `GuestRoom` (phone: applies snapshots, sends intents). In `main.js`, guest mode replaces the
  Combat action methods with intents; `handleIntent` on the GM validates seat and turn.
- `public/js/engine/`: pure, DOM-free rules. State is plain data so it can move to a server later.
  - `config.js`: every tunable number and the data-driven action table.
  - `dice.js`: pools (cheapest purchase path), keep-two totals.
  - `rules.js`: derived stats, 235-point phase timing, opposed rolls with the tie order, damage and thresholds.
  - `combat.js`: event-driven ATB and stopwatch simulation, resolution steps, Command Window expiry.
  - `hexgrid.js`: flat-top hex geometry. Movement is in straight lines; the hex is the one under the token's centre.
- `public/js/dice-roller.js` + `vendor/`: the original Codex Vector dice. Jason (2026-11-28): "It's okay
  to adjust that code, just keep the functionality." Only small additive changes so far (optional
  per-die `colors` in `rollPool` → `tintVisual`). Don't change how rolls look or behave by default.
- `public/js/ui/`: map, rings, stopwatch, history. `public/js/main.js` wires everything.
- `public/js/fight/` (split out of main.js on 2026-11-29, code unchanged): `actionwindows.js`
  (Melee/Fire Gun/Slash/Rocket/Tackle/Mech windows, Custom Strikes), `rollwindows.js` (To-Hit,
  Dodge, damage, Poise, Sidestep, Showstopper, `syncPrompts`, Auto-roll), `sheet.js`,
  `equipment.js`, `vitals.js`, `actionstab.js`, `animtab.js`, `cards.js`. They import the shared
  fight-screen objects (`combat`, `app`, `board`, `map`, `guest`, `$`...) from `../main.js`
  (exported there). Only functions may use those at load time; code that runs when a module
  loads must stay in main.js (e.g. `app.cardQueue = []`).
- `tests/`: `node --test`. Worked examples from the docs plus a fuzz test of 300 random duels.

## Rules of thumb
- Commit after each small win and check diffs; never silently drop features.
- New actions, HP layers and Aspects are data entries in `config.js`.
- Show only real game data in decorative readouts.
- Red is reserved for game-wide pauses; use magenta elsewhere.
- From the second bug hunt (2026-12-23): group shots pay once (`a.paid`, `groupAmp`). `realPos` / `seenHex` for hidden characters: never show or log the real spot. The mode travels as `combat.state.freeForAll`. Phones get `sendAgain` / `cameBack` after a dropout. A form with its own button goes in `FORMS` (`ui/drafts.js`), calls `clearDrafts`, and is kept per GM tab (`ui.awayDrafts` in menu.js). `character.diedHow` is set only for a death without a failed save. `end()` clears everything about dying.
- Moving tokens (2026-12-23): `layoutHex` leaves out whoever is still moving, so change the phase first, then lay out. Anything that cuts an action short calls `settleAfter(unit, oldAction)`. `stepOff` / `roomNear` find a hex they may stand on. `objectsInBlast` takes one hex or a list. `mechJoins` brings in a late joiner's Mech.
- Two characters per hex (2026-12-23): `HEX_LIMIT`, `standingOn`, `hexFull` in combat.js, asked through `hexBlockedFor` (`real: true` = where hidden characters really are; choices go by what the player sees, inside `UN.asSeen`). Anything new that puts someone on a hex checks `hexBlockedFor` first or calls `stepOff` after; pushes go through `pushBack` (`slideHex`).
- Two fingers and double taps (2026-12-23): a screen that uses two fingers itself goes in `TWO_FINGERS` (ui/magnifier.js), or the lens takes its touches. `openModal` answers once by itself; a button outside it that spends, gives or sends calls `doubleTap(key)` (ui/doubletap.js).
- Rulings of 2026-12-23 (DECISIONS.md "The open rules questions, answered"; tests/rulings1223.test.js): `ui/keptroll.js` keeps a roll's faces through a reload (a paid reroll calls `forgetRoll`, submitting too; a new kind of roll needs its own key). `justDropped(unitId)` in main.js: a phone that may be coming back; check it next to `remotePlayer` before rolling for someone. `combat.windowHeld` freezes the Command Window. `isBlast(pf)` = any explosion; `dealDamage` returns `shielded` when a Riot Shield stopped it. Drifting shots use `driftFrom`. Once-a-session uses that Reset Combat restores go in `SESSION_USES`. `character.touring` keeps someone out of fights until the phone sends `tour-done`. `couponAmt` = how many in a stack can't be resold. Every GM page calls `beatClock`; `loadClock` pauses a clock nobody was watching.
- One icon per PC (2026-12-23): `spriteOwner` / `freeSprite` in engine/creation.js (by `ownSprite`, so Shapeshift still copies anyone). Armor that uses the character's own Threshold takes `armorThreshold`, never `hpThreshold` (Nordic Flaxen double only health).
- Null Skills (2026-12-23): `NULL_SKILLS` / `EVERY_SKILL` in config.js. `ALL_SKILLS` stays without them (creation, NPCs, learning); lists of what someone HAS use `EVERY_SKILL`. `gainAbility` (engine/clawprize.js) gives the Skill.
- Give (2026-12-23): `engine/give.js` (rules), LobbyHost `playerGive`, popup `giveAway` in fight/equipment.js. Refused while a fight page is open (`embedded`). A message from another player is `{ type: "message", from: "player", who }`.
- Graveyard (2026-12-23): `fight/graveyard.js` (the flow on a dead player's phone, `syncGraveyard` every frame, `body.gy`), `ui/graveyard.js` (drawing), `engine/graves.js` (LobbyHost `h.graves`, per room). A death marks `diedOn` through `markDeath`.
- Attributes that unlock without a roll go through `unlockAttribute(c, key, via)` in `engine/attrunlock.js` (`c.attrVia` = what the card says); odd Sessions do (`unlockForSession`).
- A ball up close (2026-12-26): `ui/ballclose.js`, used by ui/ballflight.js. A new rare ball whose look always faces the viewer uses `uTurn` (its hand-turned matrix); one that turns by the clock goes in `turnsItself`; one wider than the rest goes in `ballRoom`; one drawn all by its shader is left out of `paintedBall` (ui/ballfx.js). Never explain it on screen.
- Examine Balls (2026-12-26): `ui/ballgallery.js` (the list), `engine/ballneeds.js` (`ballNeeds` / `needsLines` / `firstBalls`: requirements as data and words). A new Ability whose `needs` is a function needs a line in `NEEDS`; tests/ballneeds.test.js checks every line against the real lottery.
- Renamed Attributes and the kill task (2026-12-28): hallucination #33, `ui/renamed.js` (cards, `.attr-tint` and "Null"; a new narrow place for an Attribute's short name needs room under `body.ge-renamed` in css/hallucinations.css); #36, `ui/killtask.js` (drawn by `fakeMarketTaskHTML` in ui/netsection.js). #35, `ui/predictable.js` (starts when the profile's score scrolls into view: `armPredictable`).
- Black Market tasks (2026-12-27): `t.market` on a GM's Network task; `t.yomi` only when it pays Yomi (`karma` is 0 then). Read a task's pay through `taskPay` / `payText` (engine/networktasks.js), never `t.karma` alone. Look and glitches: `.nwbm` in css/networktasks.css, `marketGlitch` in ui/netsection.js.
- Removed dealers (2026-12-28): `room.removed` in engine/blackmarket.js (`removeDealer`, `bringBackDealer`); GM Settings › Black Market dealers (`dealersHTML` in gmtools.js). Anything new that picks a dealer picks from `room.online`, never `BM_DEALERS`.
- "hello, [player name]" (2026-12-28): hallucination #92, id `hello-talk` (`hello` is #74): `engine/hello.js` (the talk, `TALK`; what an ending does, `applyHello`) and `ui/hello.js` (layer `.hl-layer`, the symbol takeover, its sound). Only after #2 was seen on this phone (`sawISeeYou`); it stays in `clock.queue` until it's over; endings go to the GM computer as `hello-end`.
- H*xbert (2026-12-28): hallucination #93, `ui/hexbert.js`: `makeGame` is the whole game without a page (`step`, `tap`, `draw`; the tests play it), `hexbert()` puts it over the real map (layer `.hx-layer`, z-index 30, under the sheet; `.hx-gone` hides the map). Its map is 390 wide, measured on a phone; if the real map's hexes change, change `PX`, `PY`, `RX`, `RY`, `CAM0`, and `MAP_TOP`.
- The Mimic (2026-12-28): hallucination #94, `ui/mimic.js` (canvas `.mm-layer` over the page; `pose(t)` = one moment, `draw` = a small 3D model of the puck). Armed (`armed.mimic`), played by the next tap on `#ring` when `mimicCan()`. While it has the puck, `ring.held` in main.js keeps it still and `ring.extra` spins it; `ring.now` = what the puck shows. If the puck's look changes in ui/rings.js, change it there too.
- The whiteboard impostor (2026-12-28): hallucination #95, `ui/impostor.js` (what it draws and when; its handwriting is `LETTERS`). ui/whiteboard.js tells it a player's picture is up (`onBoardShown`) and hands it a small set of tools; its lines have `guest: true`, live only on that phone, and are never sent. `openBoard({ sample })` = a board with no room (Explore Features).
- Overlapping screens (2026-12-28): hallucination #96, `ui/overlap.js` (`overlapGlitch` = which pieces stay and how they scroll; `overlap()` = the whole thing; `MENUS` = the buttons that count, so a new button that changes the screen in a big way goes there and in `screenNow`) and `ui/codesound.js` (its sound, made from the code on screen). Leftovers are `screenPicture`s on `.ov-layer`; `pageCode` must never name a feature.
- Quick NPC gear and higher NPC numbers (2026-12-28): `QUICK_WEAPONS` / `QUICK_CHEST` in engine/npcgear.js. `TOP_RATING` (20, engine/dice.js) is the highest Rating `dicePoolForRating` makes; NPC Skills have no cap (`NPC_SKILL_SUGGESTED` is only a hint).
- Test all Hallucinations (2026-12-28): `makeTestCharacter` (engine/testcharacter.js, `c.ghostTest`), `testing()` / `testTick` in ui/hallucinations.js, hints in `ui/ghosttest.js`. A new hallucination that waits for a tap, a tab, or the GM needs a line in `HINTS` (a test fails without it); long timers go through `brief`.
- Grayed-out actions (2026-12-28): never `disabled`; they get class `off` and `data-why`, and a tap makes the reason glow (`ui/whynot.js`). Put Away = action `put-away` (`inHand`, `putAwayGun` in combat.js), the opposite of `draw`; they share their timing.
- Tinted pictures (2026-12-28): always through `tintPicture` / `tintedImageHTML` in ui/itemart.js (made once, shared, retried). Never give an `<img>` a raw `src` while its tint is on the way: a lost request shows a broken picture.
- First Aid on anyone (2026-12-28): engine/deathsave.js. `firstAidSpec().difficulty` is null for someone with no death save; that roll goes to `state.aidChoices`, and the GM answers with `aidChoice` (card in fight/deathsave.js). Whatever clears `deathChoices` clears `aidChoices` too. Items: `anyone: true` on a rule in `ITEM_USES` lets it reach enemies in a fight (`fightItems`).
- The claw machine's balls (2026-12-28): `looks` in `clawMachine` (`skin`, `big`, `kind`, `color`, all from ui/vending.js). The skins belong to the vending machine's cache: never dispose of them there.
- Start `server.js` with `--no-open` in tests, or it opens a tab in Jason's browser.
