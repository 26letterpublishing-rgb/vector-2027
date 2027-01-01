# Vector — Rulings log (Claude Code)

## Claude Code assumptions in build 0.1 (2026-11-28) — APPROVED by Jason 2026-11-28
These choices were needed to make the first build playable. Jason reviewed them and
approved all of them ("the rule calls were great"). He's also fine with the current
sounds for now, and confirmed red/black for CRITICAL FAIL.
1. **Core penalty** (−1 per missing ✕) applies to Attribute Check totals (To-Hit, Dodge), not to damage rolls.
2. **Totals never go below 0.**
3. **Movement counts as Execution.** A moving character hit by a Punch takes ×1.5, gets −2 on Dodge,
   stops where they are and resets Decision to 0%. Move Preparation is a fixed 0.1 s; Recovery is 0.
4. **Move travel time** = 3 s × distance ÷ Move Speed (Spaceship Architect's 3N/M rule), measured in
   straight-line hexes. A move ends centred on the tapped hex (or on the left/right side if it is shared).
5. **Simultaneous Punches:** both fighters count as in Execution for the other's punch (×1.5, Dodge −2),
   neither is interrupted, and both enter Recovery after both punches resolve. A double knockout is
   shown as a draw.
6. **Exertion prompt** appears before a roll only if that fighter has Exertion left. Otherwise the dice roll at once.
7. **Damage roll** adds every STR die (not keep-two).
8. **Tie-break dice** compare the dice left after a Recovery discard (the Exertion d12 included).
9. **Decision while moving:** the meter stays full during a Move (Spaceship Architect), so arriving lets the
   character act immediately, as the rules say.
10. **Board** is 8 × 4 hexes for the duel.
11. **Playtest clock speed** (1×/2×/5×/10× in Settings) speeds up combat time only. The Command Window
    still counts real seconds.

Jason's answers to questions raised by Claude Code. These override older
handoffs where they disagree. Newest rulings at the top of each date.

## 2026-11-28 — Milestone Complete! (end-of-session award)
Jason: the GM needs a "Milestone Complete!" button. It prompts every player to choose between
three abilities and an XP award equal to the number of times the GM has pressed it. (Workflow
r11262026: the abilities are placeholders "Ability 1, 2, 3" with no effect for now.)
- **GM:** a gold **🏆 Milestone Complete!** button at the top of **Prompt & Give** (asks first).
  - It shows how many milestones are done and lists who is still choosing.
  - The count is kept per room on the GM's computer.
- **Players:** a **MILESTONE COMPLETE!** card with Ability 1, Ability 2, Ability 3, or **+N XP**,
  where N is the milestone's number (milestone 3 offers 3 XP).
  - The choice waits on the character, so a player who is offline (or closes the card) gets it
    later. A "Milestone N reward waiting · Choose" button sits on their home screen.
  - Several waiting milestones are offered one after another.
- **Applying:** the GM's computer applies the pick. XP goes to Spend XP. An ability is listed on
  the **Abilities** tab with its milestone ("no effect yet").
- Separate from the Network tab's "New session" button (Vector Score drop).

## 2026-11-28 — Attribute definitions: Jason's review
- **Willpower** says what it's rolled for (holding your nerve: fear, pressure, temptation,
  pushing on), then literally "It also unlocks...." (Jason), a teaser. Its rows are the
  Willpower roll and "Unlocks: …". Pressing **Awesome!** on the Willpower unlock opens **EXERTION UNLOCKED!** straight
  away, with the Exertion rules. This happens at creation and on an XP purchase. It isn't shown
  again later on the home screen.
- **Perception** no longer says "once weapons arrive". It says Perception raises the Firearms
  damage multiplier.
- **Charm**: tagline "Charisma and Luck." Text: "Charm is your Charisma and Luck in one…".

## 2026-11-28 — Deferred questions answered
- **Rooms: Option A.** Players enter the room code each session, and the room must be open.
  This is how it works today, so nothing changes. (No accounts. XP is spent while the GM hosts.)
- **Punch +2 To-Hit Advantage is a flat +2** on the total. This is how it works today.
- **Creation: the Melee/Firearms rule wins.** Medical, Mechanics, Awareness, Firearms gives
  INT 2, PER 1, DEX 1 (the doc's INT 2, PER 2 example is out of date). This is how it works today.
- **HP and Exertion carry over between fights** (replaces "Exertion starts full every combat").
  Jason: they are refilled when characters **rest**, a mechanic he'll add later.
  - Fights started from the lobby keep each PC's current HP marks and Exertion.
  - When the fight ends they are saved back to the party.
  - A PC already at 0 Core starts the fight defeated.
  - **Reset Combat** (a rematch) puts back what everyone had when that fight began.
  - The Explore Features duel still starts everyone fresh.
  - Until resting exists, the GM has **Restore HP & Exertion** in Prompt & Give (for one PC or
    everyone).
  - Sheet texts now say lost marks and spent Exertion stay that way until you rest.
- Out-of-date source docs: Claude Code writes corrected copies to `doc-updates/` for Jason to
  review and copy over (Claude Code may not edit files outside its folder).
- Drafted texts (Attribute definitions, Skill descriptions, Network rating wording) are collected
  on one review page: `doc-updates/Drafts for review.html`.

## 2026-11-28 — Walls, doors and doorways (straight lines)
Jason: the GM draws lines on the grid as walls that can't be passed. Doors open when someone
walks through them, slowing that move by 1.5 s, and stay open. "Open" doors are holes in the wall.
Easy to add and adjust matters more than perfect behaviour. The GM must be able to build a "house":
four connected walls in the middle that don't reach the edge. **Walls are straight lines** (not
hex borders), and the app estimates what they block.
His answers to Claude Code's questions:
- **Walls block punches.** An opened door or a doorway doesn't.
- **Setup only:** walls are edited before Begin Combat.
- **Reset Combat closes doors again.** The GM's doors and doorways stay where they are.
- **Doors open by walking through them** (no separate Open Door action).
How it works:
- **Tools** (GM, setup, every arena size including the big flat ones):
  - ▬ **Wall:** press, drag and let go for a straight line. The ends snap to nearby wall ends,
    then hex corners and centres, so walls join up.
  - ⌂ **Room:** drag a box to get four straight walls that meet (a house).
  - ▯ **Door** and ▭ **Doorway:** click a wall to cut an opening about 1.3 hexes wide.
    Clicking an existing opening switches its type.
  - ✕ **Erase:** click or drag across walls.
  - **Clear walls** (asks first). Resizing the arena clears walls.
- **What blocks (the estimate):**
  - A move's straight line, or each centre-to-centre step of a route, is blocked if it
    crosses a wall line. Moves take the quickest way around, through doors or doorways.
  - A closed door adds its 1.5 s (in hexes at that mover's Move Speed) and opens when the mover
    crosses it. The history says e.g. "Move 5.0 hex (4.0 walked + 1 door (+1.5s), going around)".
  - A punch is blocked if the line between the two fighters crosses a wall or closed door.
- **Look:** light walls, amber doors, a swung-open door once opened, and posts either side of a
  doorway. Walls sit on raised terrain.
- Phones get the walls and opened doors with the fight state.

## 2026-11-28 — Terrain heights (GM paints raised hexes)
Jason: on arenas that allow the 3D view, the GM can raise hexes up to four levels by
painting (click/drag), each painted hex going up one level. Climbing 1 level is free; 2 levels
costs 4 extra move; 3 levels costs 8 extra move and needs Athletics 3; going down is free. A high
ground modifier to rolls may come later. His answers to Claude Code's questions:
- **"Extra move" counts as extra hexes:** a 2-level climb costs like walking 4 more hexes, so the
  move takes longer.
- **4 levels (or 3 without Athletics 3) is a wall.**
- **Blocked or costly straight lines find the quickest way around** (the route steps from hex to
  hex). Open ground stays a straight line; the route is used only when it's needed or clearly
  quicker.
- **Punches reach only within 1 level** (adjacent or same hex, as before). This is checked when
  choosing the punch and again when it lands.
Claude Code's build:
- **Brush** in the GM's setup panel: ▲ Raise, ▼ Lower, Off (place fighters), and Flatten all
  (asks first).
  - Each hex changes once per stroke, between levels 0 and 4, with a rising blip.
  - Only before Begin Combat, and only on 3D arenas (512 hexes or fewer); big flat arenas say
    heights need the 3D map.
  - Resizing the arena starts it flat. Reset Combat keeps the terrain.
- **Look:**
  - Each level lifts a hex's top and gives it a taller side, visible without tilting.
  - Tops get clearly brighter green with height (Jason: brighter the taller).
  - Characters stand on top of raised hexes and step up and down smoothly.
  - Move and attack lines sit on the raised tops. Taps hit the raised top you see.
- **Moves:**
  - The travel time includes the climbing, and a climb slows the mover on that leg.
  - The history says e.g. "Move 9.2 hex (5.2 walked + 4 climbing, going around)".
  - The move hint shows the extra climbing before confirming, and the preview line follows the
    route.
  - An unreachable hex is refused: "Too steep… (a 3-level climb needs Athletics 3)".
- Phones get the terrain with the fight state (versioned, so they redraw only when it changes).

## 2026-11-28 — GM Command Window bonus; colour-coded GM tabs
- **Command Window bonus** (Jason, copying Spaceship Architect's "Universal Bonus (seconds)"):
  the GM adds 0–3600 extra seconds to every PC's Command Window, for tables that don't want to
  rush players. NPCs still have no window.
  - Set it in the lobby's **Encounter** tab or in the fight's **Settings** (GM only; changeable
    mid-fight).
  - It is saved on the GM's computer, so every fight they run uses it.
  - As in SA, a PC who is choosing when it changes gets the difference at once.
  - Phones get it through the fight state. The history notes each change.
  - The Vitals tab shows the total and says it includes the GM's bonus. From INT 3 the formula
    adds "+ GM bonus N".
- **GM tabs are colour-coded:** Party green, Encounter magenta (red stays reserved for urgent
  alerts), NPCs orange, Prompt & Give cyan, and Network yellow (the same yellow as the player's
  Network tab). Each tab has a coloured top bar and tinted text. The open tab and its panel's
  border and headings take its colour.
- **Picking a move on a big arena** (Jason approved; replaces "whole arena while picking where to
  move"): the camera centres on the mover and zooms out to at most **3×** the Small board, so hexes
  stay big enough to tap. On arenas that fit within that, you see the whole arena as before.
- **The mini-map is tappable:** tap it to look at that part of the arena at the same zoom, e.g.
  to pick a move destination far away.
  - The top-left button then reads **Back to mover** (while picking) or **Follow fighters**.
  - Choosing, confirming or cancelling the move goes back to following automatically.
  - The mini-map is a little larger (120 px wide) so it is easier to tap.
- **Big arenas use a fast flat map** (Jason suggested it and left the cut-off to Claude Code):
  any arena with **more than 512 hexes** (bigger than 32 × 16) is drawn flat.
  - No 3D blocks and no tilt; the damage show stays flat on these arenas, and the rest of it
    plays as usual.
  - The grid is drawn as one shape and fades in instead of sprouting.
  - A single outline follows the pointer while placing or picking a hex.
  - Only highlighted hexes (punch targets, the green Confirm hex) get their own shapes.
  - The cut-off counts hexes because the hex count is what costs speed; a long thin 64 × 8
    (512) stays 3D.
  - Measured on 64 × 32: hovering into a tilt went from **4–6 fps** (frames up to 0.4 s) to
    **60 fps**.
  - Arenas up to 512 hexes look and animate exactly as before.
- **Custom arenas go up to 64 × 32 hexes** (Jason raised the cap from 32 × 16). A size typed past
  the limit is set to the limit (e.g. 100 × 50 → 64 × 32), and the boxes show the clamped value.
  A 64 × 32 arena (2,048 hexes) ran at about 55 frames a second on Jason's PC; phones are untested.

## 2026-11-28 — Arena sizes and the auto-zoom camera
Jason: the GM needs tools to expand the combat area for larger arenas; the map zooms out, and
the view zooms in and out automatically as characters get closer.
- **Arena size** (GM, before a fight). Presets: **Small 8 × 4** (the original board),
  **Medium 12 × 6**, **Large 16 × 8**, **Huge 24 × 12**, or **Custom** (8–32 wide, 4–16 tall).
  The GM picks it in the lobby's **Encounter** tab and can change it on the fight's setup screen
  until Begin Combat. Explore Features has the same picker. Changing it puts everyone back on
  their starting side: PCs down the left edge, NPCs down the right, centred top to bottom.
- **Camera:** the map keeps its usual on-screen size and shape (the Small board's), and a bigger
  arena is seen through it.
  - It frames every fighter who is still standing (and a moving fighter's destination), with 2
    hexes of room around them.
  - It zooms out when fighters spread apart and in as they close, gliding there over about a
    second.
  - It never zooms in closer than the Small board, never zooms out past the whole arena, and
    stays inside the arena's edges.
  - A Small arena looks exactly as before.
- **Whole arena view** during setup and **while picking where to move** (so any hex can be
  tapped).
- **Whole arena / Follow fighters** button at the top left of the map, on bigger arenas, for
  anyone.
- **Mini-map** at the bottom right whenever part of the arena is out of view. It shows each
  fighter as a dot in their colour, with the part in view outlined. Real positions only.
- Phones take the arena size from the GM's fight state, including changes made during setup.
- The arena can't change during a fight. The 3D tilt pivots on the middle of the view.
- Checked: 6 PCs and 6 NPCs all start on the board on every preset (automated test).

## 2026-11-28 — Reverence cap, REVERENCE UNLOCKED card, unlock-card scrollbar fix
- **Reverence is capped at 10** (Jason, like Spaceship Architect). A GM award past the cap tops
  the character up to 10. The player's popup shows what they actually gained and says it is
  capped. A character already at 10 gets no popup.
- **REVERENCE UNLOCKED!** (Jason): a celebration card the first time the GM awards Reverence. It
  uses SA's cyan, and its 10 silver slots fill one by one up to the amount awarded. It explains the
  2-point reroll, the cap of 10 and that only the GM gives it, and points to the Abilities tab.
  It shows once per character, is saved to the inbox, and replaces the old Reverence tutorial
  popup.
- **Scrollbar jolt on computers fixed:** the blurred backdrop of popups made the spinning rays and
  falling confetti count as page content, so a scrollbar flickered on and off and shifted the
  card. The blur now sits on its own background layer, the rays are pinned to the screen, and the
  scroll area no longer changes. Phones were not affected.

## 2026-11-28 — EXERTION UNLOCKED card; Reverence on the Abilities tab
- **EXERTION UNLOCKED!** (Jason): a celebration card the first time a character has Exertion,
  meaning Willpower is revealed, at creation or later through XP. It has a spinning gold d12 (the
  Exertion die colour), the maximum, what a point does (+1d12 to To-Hit or Dodge, or ignore the
  lost-✕ penalty), and that it refills every fight. "(from Willpower)" shows from INT 2. It shows
  once per character on that device, appears on the player's home screen after the Willpower
  unlock card, and is saved to the inbox.
- **Reverence on the Abilities tab** (Jason: same display as Spaceship Architect): moved from the
  Vitals tab to the top of Abilities. It copies SA's Reverence card: green "REVERENCE" heading, the
  count in cyan, and 10 silver slots that fill in (SA's colours and sizes). Under it is one line
  on rerolls. SA's Gift, −1, Drama Card and Max HP buttons are not in Vector's rules, so they are
  left out. It still shows only after the GM awards the first point. (Capped at 10, see above.)

## 2026-11-28 — Four more silhouettes
- Jason asked for four more placeholder silhouettes for character creation. Added a mohawk, a cap
  with a visor, a hair bun, and a big-headed alien with almond eyes (suits the Greys). That makes 7
  in all (short hair, long hair, hood + these four). They are still placeholders until the AI art
  (3 per race, 6 more for Humans) exists.

## 2026-11-28 — Profile glitches build slowly from 59%
- Jason: between 59% and 35% the glitchy text in the main profile (name, ID details, score
  number) should slowly build up to the 35% level, starting rare: about one quick glitch every
  30 seconds at 59%.
- It grows by the same factor every point, so the build-up feels even. Approximate rates:
  59% ≈ 1 every 30 s, 55% ≈ 1 every 13 s, 50% ≈ 1 every 4 s, 45% ≈ 0.7 a second,
  40% ≈ 2 a second, 35% ≈ 6 a second (the old 35% level). Below 35% it keeps growing as before.
  Each glitch lasts about a tenth of a second. Nothing glitches at 60% and above.

## 2026-11-28 — Unreadable data lines appear one by one (50% → 30%)
- Jason: the "UNREADABLE DATA" gibberish lines should show one after another between 50% and 30%.
  The first line appears just below 50%, then one more at 45%, 40% and 35%, and all five by
  30%. They stay until the meters take over below 25%. The "anomaly / Vector" caption still
  switches at 40%.

## 2026-11-28 — Network Profile retuned (more gradual)
Jason: the meters should show around 25% with glitchy text; the display stayed the same for too
long; the flashing was too much; the leaked data should calm down and be glitch-free by about 6%;
and the change from 65% to 0% should be much more gradual. This replaces the stage numbers below.
- **Above 40%:** ratings hidden. **40–25%:** moving gibberish. **Below 25%:** the five meters (and
  Elimination, if set) show, with encoded text that glitches. **25% → 6%:** the text decodes and
  the glitches fade steadily. **6% and below:** plain words, no glitches on the influence data.
- **Gradual changes, a little every point:**
  - Colour: yellow (65%) → orange (40%) → red (15%).
  - Pulse: a soft glow from 50% that slowly speeds up.
  - Profile glitches (name, ID fields, score number): start rare at 45% and grow steadily.
  - Degrading: from 25% to −10% the ink drifts green → pink, the thumbprint fades into its 8-bit
    version, and the grid fades in. The image flicker starts only when the profile is mostly gone.
- **Flashing:** the fast flash happens only below 1%, as a soft fade (about 2 a second), never a
  hard on/off strobe.
- Players' devices now receive the ratings below 25% (when the meters appear).
- The Explore Features preview slider runs from 65% to −10% and shows the number.

## 2026-11-28 — Network Profile (Network tab)
Source: the "NETWORK STATS/DESCRIPTION UPDATE 11-26-2026" section of
`01 Naked Character Combat Phaze/The Network/VECTOR - The Network Deep Dive r11262026.md`.
Jason's answers to Claude Code's questions:
- **Network ID step in creation** (after Skills, before Icon, so Icon stays last). Fields: aliases,
  sex, age, height, weight, eye color, blood type, birthday and SS#, all pre-filled with random values
  that the player can keep, retype or re-roll (🎲). A thumbprint is generated per character. There
  are 3 placeholder silhouettes until the AI art exists. Race comes from the Race step.
- **Gibberish starts below 40%** (anomaly / "Vector"), sliders below 10%, and plain words below 0%.
  Between 10% and 0% the encoded meaning gradually decodes.
- **GM Network tab** shows each PC's name, F: P: C: O: R:, E: (Elimination) and Vector Score, all
  editable, plus a **New session** button that drops every PC by a random 3–5%.
- **Elimination** bleeds through like the others, but only if it is above 0.
Claude Code choices (for review):
- Score colour runs from yellow (65%) through orange to red (50%). Below 50% the red pulses faster as
  the score falls; below 15% it flashes. Below 10% letters swap, shift and flip, and the number
  flickers. Below 0% the profile degrades: the name scrambles, the thumbprint turns 8-bit, the
  silhouette turns pink, and a grid overlay appears. "Reduced effects" stops the motion.
- Score range: −100% to 100%. Ratings: 0–10.
- The wording of each rating (bands 0 | 1–3 | 4–6 | 7–9 | 10) is drafted in `engine/network.js`
  for Jason to review. Punctuality 1–3 is his own example.
- Privacy: players' devices receive the ratings only once the sliders show (below 10%), and
  Elimination only when it is above 0. This also applies to fight snapshots.
- Characters made before this have blank ID fields and a 65% score.
- Explore Features gives each fighter a made-up ID and demo ratings, plus a "Preview Vector Score"
  slider for trying out every stage.
- The ATB Color setting stays on the Network tab, under the profile.

## 2026-11-28 — Colour-coded Skills on the Attributes tab (INT 3)
- On the player's Attributes tab, owned Skills and the **Learn a new Skill** list show
  their governing Attribute's colour: an outline and a tinted name. Both lists are grouped
  by Attribute. The Learn list is now a fold-out list of buttons instead of a dropdown,
  because phones ignore colours inside a plain dropdown.
- Jason: the colours switch on at **INT 3** (Insight level 2, "Formulas"). Below that, the
  Skills look neutral. The Formulas INSIGHT card says so. Character creation keeps its
  colour outlines for everyone, and so do the GM and Explore Features.

## 2026-11-28 (x) — Tab rename and phone tab
- The "Actions & Abilities" tab is now labelled just **Abilities** (the two-line
  label had spacing problems). Its contents are unchanged.
- **Phones (screens 700 px wide or less):** while the sheet is closed, only one thin
  violet **Character** tab shows on the right edge (the five tabs reached too far
  into the play area). Tapping it opens the Attributes tab, and all five tabs then
  appear along the panel as usual. Computers keep the five tabs at all times.

## 2026-11-28 (w) — Title shows what the game is waiting for
- During combat, whenever the clock is frozen waiting on someone, the big
  VECTOR title is replaced by a red, pulsing line: "WAITING · <NAME>" over
  "CHOOSE ACTION · <Command Window seconds>", "ROLL TO-HIT", "ROLL DODGE" or
  "ROLL DAMAGE". It shows "ROLLING DICE…" while the dice animate and "PAUSED BY GM"
  when paused. It glitches in when the state changes.
- When the clock is running (including after a Command Window expires and others
  move at 0.2×), during setup and after combat ends, it shows VECTOR.

## 2026-11-28 (v) — ATB colour and the ring stopwatch (replaces the hex stopwatch)
- **ATB Color** picker in the character sheet's **Network** tab (like Spaceship
  Architect's character "ATB Color"). It paints the ring around that character on
  the map and their slice of the Decision pie (the darker slice tint is derived
  automatically). Choices stick when the Rating changes.
- **The ring around each character is now their stopwatch** while they act
  (Preparation/Execution/Recovery arcs clockwise from 12 o'clock, sized by real
  time, wiping as time passes, with cream impact and white "now" ticks).
  **The hex stopwatch is retired.** Hexes are plain again.
- Not while moving: the ring just shows the ATB colour then.
- In Decision the ring is the ATB colour (dimmer while filling). When Decision is
  full it glows and pulses in that colour (this replaces the old white ring).

## 2026-11-28 (u) — Colour-coded Attributes everywhere
- Every mention of an Attribute (STR, DEX, HTH, WIL, INT, PER, CHA, REA, and the
  full names Strength … Reaction) shows in that Attribute's card colour, in bold
  with a soft glow: STR `#ff6673`, DEX `#45d7ff`, HTH `#6de293`, WIL `#e09aff`,
  INT `#ad86ff`, PER `#f7d85b`, CHA `#ff82bd`, REA `#f3b75c`.
- It applies automatically (`public/js/ui/attrcolors.js`) to the action box, the
  character sheet tabs, the roll popups, the dice overlay text, the history card,
  the ring caption and the GM bar. New text gets coloured with no extra work.
  It leaves out the map, the ring graphics, dropdowns and the Attribute cards
  (already coloured).

## 2026-11-28 (t) — Exertion picker in roll popups
- The To-Hit and Dodge popups use **Spaceship Architect's "Exertion Boost" picker**
  (character.html `#skillExertionBlock` and character.js `exertionMeterMarkup`
  with `selectable`) instead of a checkbox. Tapping a lit capsule stages that many
  points, counted from the right, shown in gold. Tapping it again unstages them.
  The readout shows "Stage N: +ND12".
- **More than one Exertion can be spent on a roll** (each adds 1d12), as in
  Spaceship Architect. **Confirmed by Jason (2026-11-28): several Exertion may
  be spent on one roll.** Spaceship Architect's extra
  "+1 per point" is not used (Vector's Exertion is d12 only).

## 2026-11-28 (s) — Decision fill curve
- Jason wanted a steady curve where Rating 8 takes about twice as long as
  Rating 16, while keeping Rating 1 near 17 s. Replaces "(REA + Initiative) × 3 %/s".
- `fillSeconds = 59.3734 × (x + 0.945) ^ −1.174345`, with x = REA Rating +
  Initiative level (`CONFIG.decisionFill`). Speed in %/s = 100 ÷ fillSeconds.
- Duel fighters (Initiative 1): 1 = 16.7 s, 2 = 11.8, 3 = 9.1, 4 = 7.3, 5 = 6.1,
  6 = 5.2, 7 = 4.5, **8 = 4.0**, 9 = 3.6, 10 = 3.2, 11 = 2.9, 12 = 2.7, 13 = 2.5,
  14 = 2.3, 15 = 2.1, **16 = 2.0 s**.
- Beyond the duel range it keeps speeding up: about 1.7 s at x = 20.
- **Expected range (Jason, 2026-11-28):** Skills rarely go past Level 6, so
  x = REA + Initiative realistically tops out around 16 + 6 = 22 (about 1.5 s).
  Very high values are not a design concern.
- **Hard minimum: 1.0 s** (Jason, 2026-11-28). This matches "the minimum target for
  Decision is about 1 second" in Character Sheet and Attribute Unlocks r112526.
  No 2 s minimum exists in the documents. The floor is reached around x ≈ 31.
  Faster play will come from Decision overlap (future INT abilities), not from
  shrinking Decision further.

## 2026-11-28 (r) — Attention effects
- **Begin Combat** is a large button (16 px, wide) and pulses. **Resume Game**
  pulses while the game is paused.
- **CRITICAL HIT** text shimmers in Spaceship Architect's critical rainbow
  (`#ff355e → #ffcf42 → #44f4a2 → #48c8ff → #c15dff`, 1.25 s loop): in the
  history and in the damage popup's heading.
- **CRITICAL FAIL** text flows between red and black. This is Claude Code's
  reading of "when a Critical Hit happens, flow red and black" as meaning the
  critical *fail*. **Confirmed by Jason.**

## 2026-11-28 (q) — Actions & Abilities tab
- New character-sheet tab **Actions & Abilities** (amber `#f5a742`, between Vitals
  and Network). There are five tabs now, each about a fifth of the screen height.
- The **Punch** stopwatch moved here from Vitals, along with To-Hit, Damage and
  Reach. Each phase shows its math: points = 13×(Attribute − 1) + 10×(Skill − 1),
  reduction = 1.99 × points ÷ 235, base − reduction, and the 0.1 s minimum when it
  applies.
- An **Abilities** section ("none yet") is a placeholder for end-of-session abilities.

## 2026-11-28 (p) — Dice only roll on "Roll for Me"
- **Every dice roll now waits for Roll for Me:** To-Hit, Dodge and Damage each
  get a red popup when the game needs that roll, and the dice animate only after
  the click. (Before this, To-Hit rolled automatically when the punch landed.)
- The Melee popup's confirm button is now **Punch!** (no dice roll when declaring).
  The Exertion choice for To-Hit moved to the To-Hit popup when the punch lands.
- Code audit: `rollPool` is called only from `maybeStartRoll`, which runs only on
  `attack-roll`, `defense-roll` or `damage-roll` steps. Those are reached only via
  `chooseExertion` (the To-Hit and Dodge popups) and `confirmDamageRoll` (the Damage popup).

## 2026-11-28 (o) — Punch base times: Prep 2 / Exec 2 / Recovery 1
- **Punch bases are now Preparation 2.0 s (DEX/Melee), Execution 2.0 s (STR/Melee),
  Recovery 1.0 s (REA/Poise).** This replaces the earlier 0.9 / 1.5 / 1.0. The
  235-point reduction and the 0.1 s minimum are unchanged.
- Duel fighters (all Skills at 1): Rating 1 = 5.00 s (2.00/2.00/1.00),
  4 = 4.01 s, 8 = 2.69 s, 12 = 1.68 s, 16 = 0.80 s (0.35/0.35/0.10).
  The punch lands after Prep + Exec: 4.0 s at Rating 1 and 0.7 s at Rating 16.

## 2026-11-28 (n) — Hex stopwatch on the map
- While a character is in Preparation, Execution or Recovery, **the hex under
  them becomes their stopwatch**. The hex border turns into the tan bezel, and a
  band along the inside of the hex shows Prep (yellow), Execution (magenta) and
  Recovery (purple) clockwise from 12 o'clock, sized by real durations. It wipes
  away as time passes, with a white hand at "now" and a cream marker at impact
  (the end of Execution).
- The band runs from the hex edge in to 80% of its size, so it stays outside the
  character's icon and phase ring. It freezes while paused. Nothing is drawn
  during Decision, and **nothing is drawn while moving** (removed: too distracting).
- **Shared hex:** the character who was on the hex first gets the outer band
  (hex edge to 80%). The second arrival's stopwatch sits just inside it (77% to
  62%, with a thinner bezel), so the two never overlap.

## 2026-11-28 (m) — Phase minimum raised to 0.1 s
- The fastest any Preparation, Execution or Recovery phase can be is now
  **0.1 s** (was 0.01 s in the approved 235-point document). The reduction formula
  is unchanged: `phaseSeconds = max(0.1, base − 1.99 × points / 235)`.
- (Punch timings at that point were superseded by entry (o).)

## 2026-11-28 (l) — Damage confirm and GM control bar
- **Damage waits for Roll for Me:** after a hit, the attacker gets a **red**
  popup ("Hit · roll damage" or "Critical hit · roll damage") showing To-Hit vs
  Dodge, the damage dice and multipliers. Damage dice roll only after the click.
  The other view's action box says who must respond.
- **GM controls sit in a row just above the Decision ring** (GM view only):
  ▶ Begin Combat during setup; ❚❚ Pause / ▶ Resume Game, ■ End Combat and
  ↺ Reset Combat during combat; ↺ Reset Combat after it ends. They are no longer
  in the action box.

## 2026-11-28 (k) — Pre-placed fighters, GM drag, dice sound, stopwatch pause
- **Fighters start on the map** (John at col 1 row 1, OP at col 6 row 2).
  In GM view during setup the GM can **drag** either one to any hex (tapping a
  card and then a hex still works). **Reset Combat** returns them to wherever the
  last fight began, ready to start again. (Replaces "ask the GM to choose starting
  hexes again" from Missing information §7.) Dragging during combat isn't allowed yet.
- **Dice roll sound:** no audio *files* exist in the old Vector or Spaceship
  Architect code. The dice sound was synthesized in Spaceship Architect
  `character.js` `playDiceRollSound()` (a band-passed clatter plus 8 falling square
  "bounce" ticks) through `audio-mix.js`'s "character" bus. It is copied exactly
  and plays at the start of every dice roll via the roller's `onRollStart` hook.
  **Made louder at Jason's request:** the input level is ×4 (`DICE_VOLUME` in
  sound.js). The peak is about 0.29 (was 0.08), near the swoop's level and below
  the bash.
- **Vitals Punch stopwatch:** the second hand pauses 0.5 s at the end of
  Execution (when the punch lands), then runs through Recovery.

## 2026-11-28 (j) — Attack sounds
- Sounds are synthesized in the browser (`public/js/ui/sound.js`) in a 16-bit
  console style: coarse "sample-and-hold" noise, square and triangle tones, and
  a 16-step amplitude crusher.
- **Hit:** a swoop (rising filtered whoosh plus a square chirp), then a bash
  0.17 s later (a square thud dropping in pitch, a triangle sub and a noise crack).
  Critical hits add a bright second crack. The sounds play when damage is applied.
- **Dodge or miss** (including critical fail and out of reach): the swoop alone.
- **Custom files:** `public/assets/sounds/swoop.(wav|mp3|ogg)` and
  `bash.(wav|mp3|ogg)` replace the built-in sounds automatically (see the README
  in that folder).
- Settings has a **Sound** on/off switch. Turning it on plays a sample. Browsers
  only allow sound after the first tap or click on the page.

## 2026-11-28 (i) — Roll prompt popups (old Vector roll dialog style)
- **Melee is one tap:** it opens a popup copied from the Codex prototype's roll
  dialog (`vectorRollDialog` styling: kicker, title, green-edged summary, glossy
  Cancel / Roll for Me buttons). It shows the target and their current phase, the
  To-Hit pool vs their Dodge pool, damage, and timing. Roll for Me commits the
  Punch, and Cancel goes back.
- **Exertion is chosen in that popup** (a checkbox). It is spent when the dice
  actually roll at impact, which is still "before the dice for that roll are rolled".
- **Dice still roll at impact,** after Preparation + Execution, as the rules require.
- **Every Dodge prompts the defender** with a **red** popup ("Defend now · game
  waiting"), whether or not they have Exertion. Red is used because the game is
  waiting on that player. The other view's action box says who must respond.
- Move is unchanged: tap Move, pick a hex, then tap the green Confirm hex.

## 2026-11-28 (h) — Vitals tab shows timings, not just numbers
- **Exertion** uses the capsule meter from the **Spaceship Architect** character
  sheet (`exertionMeterMarkup` and the `.exertion-*` CSS). The Codex Vector code
  never displayed Exertion. Lit green capsules are current Exertion, outlined ones
  are spent, and dimmed slots are past the maximum (at least 5 slots shown).
- **Decision speed:** a bar fills at the character's real Decision speed, holds
  full briefly, and repeats.
- **Command Window:** a bar drains over the real Command Window and repeats
  (NPCs show "GM: no limit").
- **Move Speed:** a straight row of 10 hexes (rotated to point up so they line
  up horizontally) with the character's sprite walking across at real speed,
  using the normal walk cycle.
- **Punch:** the action stopwatch with a second hand sweeping the full
  Prep → Execution → Recovery time at real speed, and the running time in the middle.

## 2026-11-28 (g) — 3D hex map
- Each hex is a short block: a top face plus a shaded lower edge. Blocks are
  drawn slightly smaller than their cells so thin gaps show each block's edge.
- **Intro:** blocks sprout up from below at random moments. Each overshoots by
  its own height (4–20 px), bobs and settles level. The map stays tilted while
  they rise, then eases flat. This replays on Reset Combat.
- **Tilt (revised 2026-11-28, it was distracting):** the map tilts only after
  **5 s** of continuous hovering (mouse), or 5 s of press-and-hold on phones. It
  then tilts in slowly over **3 s** (height squashes to 84%, edges show 8 px thick).
  Leaving or lifting the finger flattens it quickly (well under a second). The
  long-press menu is suppressed on the map.
- Characters stay upright (not squashed) while tilted, and taps still land on the
  correct hex.

## 2026-11-28 (f) — Speed tuning, Pause, Hold, Move confirm, facing
- **Decision fill is 3× faster:** speed = (REA + Initiative) × 3 % per second.
  Rating 16 fills in about 2 s and Rating 1 in about 16.7 s. **Jason confirmed
  both ends feel right (2026-11-28).**
  (Replaces "copy Spaceship Architect as-is" for fill speed.)
- **Punch Preparation and Execution bases tripled:** Preparation 0.9 s (DEX/Melee),
  Execution 1.5 s (STR/Melee). Recovery stays 1.0 s (REA/Poise). The 235-point
  reduction formula is unchanged. Move is unchanged (Prep 0.1 s, travel 3 s per
  Move Speed hexes); say so if Move should be slower too.
- **GM Pause / Resume Game:** freezes the combat clock, Command Windows, new
  dice rolls and action choices. A red "game paused by GM" banner shows (red is
  reserved for this kind of game-wide pause).
- **Hold needs a confirming second tap** (added 2026-11-28 after an accidental
  tap): the first tap turns the button into a pulsing amber "Tap again to Hold"
  for 3 s. Tapping another action or waiting cancels it.
- **Hold (copied from Spaceship Architect):** on their turn a character can Hold.
  Their meter waits at 99%, the turn passes to others, and the rest of their
  Command Window is saved. (2026-12-18: the GM gets one End Hold button per
  holding NPC, with its name, also while someone else is choosing.) **End Hold** lets the meter fill the last 1%, and the
  saved Command Window time carries over.
- **Move confirm on the map:** after a destination is chosen, that hex turns
  light green and reads "Confirm". Tapping it again confirms the move
  (tapping Move again still works).
- **Facing:** the approved sprites face east (right) in their sheets, so heading
  0° = east. Sprite frame 2 is the left arm forward and frame 3 the right arm
  forward. Characters face their walking direction, turn smoothly, and after
  moving (arriving, stopping or being interrupted) turn to the nearest standing
  enemy. Ties go to the one needing the least rotation. Fighters also face each
  other at Begin Combat.

## 2026-11-28 (e) — One shared Decision ring
- **All participants share one ring** for now (one slice per character). A
  separate enemy ring may come back later when there are more characters.
- The rim over each slice shows its side: green for allies (PCs), magenta for
  enemies (NPCs).
- **Hover (mouse) or tap a slice:** the ring spins it to the front and it lifts
  like a pulled-out pie piece. Its wall grows to show every HP mark, one type per
  row (Stability circles, then Core crosses), with lost marks shown as dark holes.
  Tap again, or tap elsewhere on the ring, to lower it. While resting, the front
  wall shows the next 10 marks to be hit.
- **Bug fixed (walls vanishing in long games):** the ring's spin angle kept adding
  up over many spins until the front-wall check no longer found the slice. The
  angle now wraps to one turn, and the wall check works at any angle. A test in
  `tests/rings.test.js` covers it. Slice walls are always at least one row
  (26 units) thick, with or without HP icons.
- **Defeated slices** keep their depth: the wall and top are the character's
  identity colour drained toward slate grey (not near-black, which vanished into
  the background and made the ring look flat). Raised, they show their empty HP rows.
- At rest the ring turns to the viewer's character (John in his view, OP in GM
  view), or to whoever is choosing an action. A caption under the ring names the
  front character and their marks.

## 2026-11-28 (d) — Character sheet layout and history
- **Character sheet pulls out from the right** as filing-cabinet tabs:
  Attributes, Vitals, Network, Equipment (Visual Design handoff idea, now settled).
  All tab names stay visible on the right edge. Opening one slides its panel out
  and the tabs ride along on the panel's left edge.
- **Tabs are tall and colour-coded** (2026-11-28): each is about a quarter of the
  screen height (84–160 px). Attributes violet `#ad86ff`, Vitals rose `#fb7185`,
  Network yellow `#f7d85b`, Equipment cyan `#45d7ff`. The open tab glows, and its
  panel's left edge and title take the same colour.
- **No History pull-out.** History is only the green card on the main screen.
  It scrolls back through older lines.
- **Attribute cards copy the old Codex sheet look** (`character-sheet.css`
  revision-2 rules, glossy die buttons, `vector-dice-icons.svg`, Bahnschrift font,
  per-attribute colours). CHA uses the old Charisma pink and REA the old Luck amber.
  Cards sit in two columns: physical (STR, DEX, HTH, WIL) on the left and mental
  (INT, PER, CHA, REA) on the right.
- Header names follow the r112526 rule: full names up to 6 visible Attributes,
  "Strength (STR)" at 7, abbreviations only at 8. The duel fighters have all 8 visible.

## 2026-11-28 (c) — Move speed, creation menus, Exertion, Detain/Tackle

### Move speed (replaces the "base 2" rule and SA's formula)
- **Move Speed = ceil(DEX Rating / 2) + Athletics level.** No base 2, and no
  count of d10 dice. (A hidden DEX counts as its baseline Rating 1.)

### Character creation menus
- **Race:** Human, Xithx, Nordic Flaxen, Draco Prime, Greys.
- **Class:** placeholders "Class 1" through "Class 12".
- Neither has any mechanical effect yet.

### Exertion (supersedes the earlier "not refreshed at combat start")
- For now, **Exertion starts full at the beginning of every combat**, including
  after Reset Combat. This will change once naked combat is solid.

### Detain and Tackle
- Show them when two fighters share a hex, **greyed out with "coming soon"**.
  They do nothing until their rules arrive.

## 2026-11-28 (b) — Copy Spaceship Architect timers; dice and sprites

### Command Window and Decision ATB: copy SA exactly
Source: SA backup `character.js` `derivedValues()` (~line 3142), `server.js`
tick loop (~2156–2213), `interruptActiveTurn()` (~1554), `addProgress` (~1895).
- **ATB fill:** each unit's ATB rises by `speed × seconds` until it reaches the
  threshold of **100**. Vector speed = **REA Rating + Initiative level**
  (SA used INT boxes + Initiative).
- **Command Window seconds:** SA = `PER boxes × 8 + Awareness × 12`.
  Vector = **INT Rating × 8 + Awareness × 12**. Only PCs get a Command Window.
  NPCs (GM-controlled) have no timer.
- **When it expires** (SA behavior): the clock resumes, and every other unit
  advances at **0.2× speed** while the expired PC can still act. When the next
  event resolves or the next unit becomes ready, the expired PC is
  **interrupted**: `atb = max(0, atb − 100)` (the meter drops back to ~0%), the
  log reads "<name>'s action was interrupted!", and their turn is lost.
- **Ruling (2026-11-28):** keep SA's formulas as-is for now and tune later.
  Build both as data-driven constants (ATB threshold, the 8 and 12 Command
  Window multipliers, and the speed formula) so tuning is a one-line change.
- **Scale note:** SA "boxes" are not Vector
  Ratings. Using Ratings directly, REA 1 + Initiative 1 gives speed 2, which
  means **50 s** to fill Decision. REA 16 + Initiative 5 gives 21, about
  **4.8 s**. The Command Window would be 20 s at INT 1/Awareness 1 and 188 s at
  INT 16/Awareness 5. Keep these numbers tunable.

### Stopping a move early
- Still applies: stopping early commits the last completed step and sets
  Decision to **99%**, so the character can act right away.

### Dice: reuse the old Vector code exactly
- Use the old Vector dice **as-is**. Do not write new dice animations or
  restyle the existing ones. Only wire them up to Vector's roll engine.
- **2026-11-28 update:** Jason's reference screenshot shows the neon-green
  see-through dice. Those come from
  `C:\Users\zombi\Documents\Vector\Vector - Escape the Network\vector-rebuild\vector\dice-roller.js`
  (`VECTOR_DICE = true` mode: transparent bodies, green numbers, glowing green
  edges, the kept top two dice pulse). That file is now copied verbatim to
  `public/js/dice-roller.js`. It uses the same three.js and cannon-es files.
  The copy in the project folder's Codex prototype is an older version without that mode.

### Character sprites and walk cycle
- Sprites: `03 Other Resources/Image Assets/Approved Character icons/*-256x64.png`.
  Each sheet is four 64×64 top-down frames (order fixed 2026-12-02 to match the code): **standing**, **walk A**, **walk B**
  (mirror of A), **prone**. Any icon may be chosen by any character.
- **Walk cycle:** standing → right arm forward → standing → left arm forward →
  repeat, at **0.25 s per frame** (1 s per full cycle). Don't blend, tween or
  add extra frames. Confirm which frame is "right arm forward" by eye before
  wiring it up.
- Icons rotate freely and face the direction they're walking. They keep the
  last heading when they stop, and face their target when attacking. An icon is
  about half a hex in size. Two characters on one hex sit on its left and right
  sides.

### UI animation is in scope from day one
- UI animation is part of Milestone 1, not polish for later.
- The **hex map animates in** as it comes into view: tiles spring up
  independently at random delays until they align, per the startup spec.
- **At least three things are always in motion**, all driven by real game data
  (ATB pies filling, typed-out history/roll lines, the combat clock, stopwatch
  wipes, background readouts of actual rolls and timers). Never fake data.
- Nothing appears instantly. New info fades, types, or glitches in.

## 2026-11-28 — Naked Combat clarifications

### Timers
- **Command Window** (formerly "Decision window"): real-time limit for a player
  to choose an action before their turn is skipped. Governed by **INT + Awareness**.
  Reference: Spaceship Architect's Command Window / expiration system.
- **Decision ATB meter** (the pie): fills until the character may start their next
  action. Fill speed governed by **REA + Initiative**. When full, the character decides.

### Actions available in Naked Combat
- Only **Move** and **Melee** (Punch). Melee appears only when a target is in the
  same or an adjacent hex.
- Same-hex extras: **Detain** and **Tackle** (rules TBD). **Disarm does not appear**
  (no hand-held weapons yet).
- Defend, Counterattack, "Something else" etc. come later.
- Prone target in same hex: **Carry Body** and **Loot** shown (placeholders).

### Colors
- Replace red with **magenta** for Execution phase, the enemy ring, and attack lines.
- **Red is reserved** for things that pause the game for all players and need
  immediate attention.

### Skill families
- **Poise → REA**
- **Navigate → INT**

### Map and movement
- Flat-top hex grid is the board, but **movement is in straight lines**, not
  snapped hex-to-hex.
- A character is "on" whichever hex the majority of its icon covers.
- Do not force movement along hex vectors.

### Missing Information follow-ups
- "REC" is a typo for **REA** (Reaction).
- A Punch that misses because the target moved out of reach still owes its
  **full Recovery** time.
- ~~Characters enter combat with their current Exertion; no refresh.~~
  **Superseded by (c):** Exertion starts full every combat for now.

### Character creation
- No starting XP. Player picks Race, Class, then four Skills.
- Skills are applied **in the order clicked**; each click resolves immediately
  (revealing an Attribute at Rating 1 or adding +1 per the existing rules).

### Hosting
- Current phase: **run locally**, repeatedly, while complications are added.
- Long-term: downloadable phone app. Room model (codes vs accounts) deferred.

### Multi-device rooms (2026-11-28, Jason chose "Multi-device rooms")
- **The GM's device runs the game.** Its browser holds the one Combat engine,
  clock and rulings. Phones mirror it and send their choices to the GM, who
  checks each one is for the player's own fighter and on their turn.
- **Room codes, no accounts:** Settings › Host room makes a 4-letter code and a
  join link (`http://<PC address>:3000/?room=CODE`). Phones on the same Wi-Fi
  open the link (or type the code in Settings › Join room), enter a name and
  pick an open PC seat (John Doe), or just watch.
- **Each player rolls their own dice** on their own device. While a phone
  player rolls, every screen's title shows "<NAME> · ROLLING DICE…".
- While a phone player is connected in a seat, the GM's screen does not answer
  for that fighter. If the phone drops offline, the GM can answer again.
  The GM can remove a player (Settings › Room › Remove).
- First version: anyone with the code can join (no GM approval step yet).
  Rooms live in the server's memory: restarting the server closes them.
- No new dependencies: the existing local server relays messages
  (Server-Sent Events + small POSTs). The same setup works on Render later;
  GitHub Pages can't host rooms because it has no server.
- Next (Jason, 2026-11-28): a **main menu** where the GM creates a room and
  players join it; each player creates **one** character. The naked-combat
  playtest moves behind an **"Explore Features"** button that will be removed
  before going public. Character creation and GM tools to follow.

### Main menu, game rooms and character creation (2026-11-28)
- **Main menu** (`index.html`) uses the Vector cover art (Jason: "utilize the
  vector cover art in the asset library"). Buttons: **Host a Game** (GM),
  **Join a Game** (player), **Explore Features** (the naked-combat duel, now
  `duel.html`; dashed amber "dev preview · removed before launch").
- **Host a Game** opens a room with a 4-letter code and a join link
  (`http://<PC address>:3000/?join=CODE`). The GM's lobby shows the party.
- **One character per player per room.** The GM's computer builds each
  character from the player's choices with the rules engine and keeps the
  roster (saved in that browser, so it survives a GM refresh). The GM's
  **New character** tool deletes a character so that player can make another.
- **Character creation** follows "Character Sheet and Attribute Unlocks
  r112526": Race → Class → 4 Skills (each at Level 2), no XP. Skill families
  come from `config.js` (Poise → REA, Navigate → INT per earlier rulings).
  Melee and Firearms first try to reveal STR / PER; if already showing, they
  add to DEX. **Claude Code call:** they are resolved *after* the other three
  Skills, because that's the only order that reproduces all three worked
  examples in that document (e.g. Melee, Brawn, Firearms, Awareness →
  STR 1, PER 1, DEX 2). This replaces "each click resolves immediately" from
  (Missing Information follow-ups) for these two Skills only.
  - Conflict to confirm: the doc's earlier example (Medical, Mechanics,
    Awareness, Firearms → INT 2, PER 2) predates the parenthesis rule. Under
    the rule it gives INT 2, PER 1, DEX 1. The build follows the rule.
- **Icons:** any player may pick any approved icon, regardless of Race.
- **Creation steps (2026-11-28, Jason):** Name & ATB Color → Race → Class →
  Skills → Icon. The ATB colour (10 swatches or any custom colour; red
  avoided) becomes the character's ring and Decision-pie colour. The Icon
  step also shows the finished sheet and the Create button.
- **Skill buttons are outlined in their governing Attribute's colour.**
  Melee and Firearms use DEX's colour (their governing Attribute), even
  though they first try to reveal STR / PER.
- **Picking a Skill asks to confirm** ("Learn this skill?"). Un-picking needs
  no confirmation. After confirming:
  - each Attribute it reveals gets a big **NEW ATTRIBUTE UNLOCKED!** card:
    name, a 3D spinning die in the Attribute's colour (1d4), a plain-English
    definition, the live stats it affects, confetti, light rays and a 16-bit
    fanfare;
  - if it raises an Attribute instead, a smaller **"<ATTRIBUTE> UP!"** card
    (e.g. Perception 1 → 2 with 2d4) and a chime;
  - if it shifts Melee/Firearms over to DEX, the card says so.
  - Unlock definitions are saved for the inbox's future "Tutorial
    Notifications" (they never delete).
  - Attribute definitions are Claude Code drafts for Jason to review
    (`engine/attributeinfo.js`). The stat numbers come from the live rules.
    Per Jason's rulings, Decision speed is under REA (REA + Initiative) and
    INT drives the Command Window, not the older doc's "INT = Decision speed".
- **Skill descriptions** are one-line drafts by Claude Code for Jason to review
  (`SKILL_TEXT` in `engine/creation.js`).
- Hidden Attributes stay hidden on the sheet (baseline 1d4 internally); HP
  shows as "HP 20" until HTH is revealed.
- **One GM screen per room.** Bug fix (2026-11-28, Jason saw the
  character-creation screen "reloading every second"): when a room was open
  as GM in two tabs (e.g. a duplicated tab), the two kept taking the room
  from each other, and every handover redrew the players' screens. Now the
  newest GM screen wins and the older one shows "open somewhere else" with a
  **Use this tab** button. Players' screens also no longer redraw the form on
  connection blips (only the status pill and Create button update).
- **Each browser tab is its own player** (2026-11-28, Jason wants to playtest
  a GM tab plus player tabs on one computer). A tab keeps its identity across
  reloads; a new tab gets a new identity unless no other open tab is using
  this browser's last one (so a phone that closed its browser still comes
  back as the same player). A new tab shows the join form (name prefilled)
  instead of auto-joining as the last name. (`net/identity.js`)
- The GM screen re-reads the saved party whenever it (re)connects and follows
  changes saved by another tab, so a set-aside GM tab can't restore an
  out-of-date party (that was the "character reset" Jason saw).
- GM tools so far: room code and links, party roster, view sheets, New
  character, remove player, close room. Sessions, scenes, NPCs and combat with
  the party are next (Jason to choose the order).

### Damage show (2026-11-28, Jason: "fun, wildly animated display when damage is applied")
- After damage is rolled, **every screen** (GM and phones) plays the show:
  the number slams in with a flash, sparks and screen shake, counting up
  fast to the final value; the Decision ring spins to the character hit,
  lifts their slice and grows; then the HP marks shatter one at a time
  (Stability first, then Core) with a blip each. A knockout stamps **DOWN**.
- **Bigger damage, bigger show.** Size and intensity scale with the order of
  magnitude (log10), so 5 and 500,000 both read well: ~70 px for single
  digits up to ~240 px for six figures, always capped to fit the screen.
  Colour tiers: 1–99 pink/white, 1,000+ gold, 100,000+ animated rainbow;
  a critical hit is always rainbow. 0 damage shows grey "no damage".
- **The game clock and new roll prompts wait** for the show (about 2–4 s,
  longer for bigger numbers and knockouts). The victory banner waits too.
- Damage itself is still applied by the engine at once; the show only
  delays what you see and when the clock moves on.
- Reduced effects (Settings) shortens it and drops the shake.
- The hex map snaps into its **isometric view** (~0.3 s) for the whole show,
  then flattens when it ends (Jason, 2026-11-28). Same tilt as the 5 s hover
  tilt, just immediate.
- **Soundtrack** (Jason: "add audio that matches the visuals"), synthesized
  in the same 16-bit style and scheduled on the audio clock so each sound
  lands on its beat (`ui/showaudio.js`): a riser as the number flies in, a
  SLAM boom when it lands, slot-machine ticks while it counts up and a lock
  chime, a whoosh as the ring spins, glass for each Stability mark and a
  crunch for each Core mark (stepping down in pitch), a stamp and low minor
  chord on DOWN, and an exit whoosh. 1,000+ adds a sub-bass rumble, 100,000+
  a roaring power chord, a critical a sparkle arpeggio; 0 damage is a dull
  bonk. A safety limiter on all game audio stops stacked sounds clipping.

### Walk cycle follows speed (2026-11-28)
- Jason: "take two steps per hex". The walk frames (stand, right arm, stand,
  left arm) now advance by **distance walked**, a quarter hex per frame, so
  one full cycle = two steps = one hex. Replaces the fixed 1/4 s per frame.
  Rating 1 (Move Speed 2) walks at 1.5 s per hex; Rating 16 (Move Speed 9) at
  0.33 s per hex, with the same two steps per hex. Feet never slide.

### Dice colours setting (2026-11-28)
- Settings › **Dice colors** (off by default, remembered per device). On:
  dice take their Attribute's colour (To-Hit = DEX blue, Dodge = REA amber,
  same colours as the Attribute cards), **damage dice are always red**, and
  **Exertion d12s are gold**. Off: the classic neon-green dice, unchanged.
- Red damage dice are Jason's explicit choice, an exception to "red is
  reserved for game-wide pauses".
- Jason allowed adjusting the dice roller code as long as it keeps its
  functionality: it now takes an optional colour per die.
- Fix (2026-11-28): the Dice colors switch's "on" half was squeezed out of
  view by the description; settings switches no longer shrink.

### Physical dice (2026-11-28, Jason: "like how Codex has it")
- Every roll window (To-Hit, Dodge, Damage) has **Enter Physical Dice** next
  to Roll for Me. Exertion chosen in the window still applies.
- It opens one box per die ("Die 1 · d4", Exertion d12s included, tinted
  when Dice colors is on). Each face must be 1 to that die's size; the live
  total uses the same rules as rolled dice (keep two, Skill, modifiers,
  multipliers). **Use These Dice** submits; **Roll for Me Instead** throws
  the 3D dice after all.
- Each face is entered (not just a total), like Codex, because To-Hit and
  Dodge keep the two highest dice and Recovery drops the highest.
- Works for phone players too: their typed dice go to the GM like rolled ones.

### Explore Features: Jane Doe, free-for-all (2026-11-28)
- **Jane Doe** (PC, purple, Night-Shift-Nurse icon) joins John Doe and OP
  Johnson. View pills: gm view · john doe · jane doe (each PC view controls
  only that PC). Phones in a room can take John's or Jane's seat.
- **Free-for-all** (Jason: "I'd prefer if it was treated as a free-for-all"):
  everyone can punch everyone; characters face the nearest *anyone* after
  moving; the fight ends when one fighter is left standing. John and Jane
  are still PCs for the rules (Command Window, PC wins ties).
- The engine also supports team fights (`freeForAll: false`): there, enemies
  are listed first as Punch targets so an ally is never the default target,
  but allies can still be chosen on purpose. Claude Code call: friendly fire
  allowed unless Jason rules otherwise.

### Lost Core marks in roll windows + "Push through the pain" (2026-11-28)
- When a character with lost ✕ Core marks makes a To-Hit or Dodge roll, the
  roll window shows their 10 ✕ marks (lost ones struck out) and explains the
  penalty: "−3 to this To-Hit roll. You've lost 3 Core marks ✕. Each one is
  −1 on To-Hit and Dodge rolls (damage isn't affected)."
- (Replaced 2026-11-28, see "Exertion cancels the Core penalty".) **NEW RULE (Jason): spend 1 Exertion to negate the lost-Core penalty** for
  that one roll ("Push through the pain"). It shares the Exertion pool with
  Exertion Boost (the negating point is paid first; the Boost can use what
  is left). No penalty or no Exertion: nothing is spent. Logged in the
  history, and the roll math shows `CORE=0(EXR)`.
- Damage rolls never had the Core penalty, so they don't show this block.

### GM tools, encounters, NPCs and Reverence (2026-11-28)
- **GM lobby is tabbed:** Party · Encounter · NPCs · Prompt & Give
  (Jason: "There should be tabs showing the GMs tools, such as prompt/give,
  and starting a combat encounter").
- **Encounter tab:** tick which party characters fight (one is enough), add
  NPCs from the library with +/− (repeats are numbered "Street Thug 1, 2"),
  pick **Party vs NPCs** or **Free-for-all**, then **Start Combat** (needs at
  least 2 fighters). The fight runs on the fight screen in the **same room**:
  every player's screen moves to it, already seated as their own character
  (an offline player's character is played by the GM). PCs start down the
  left, NPCs down the right. **↩ Back to lobby** (GM bar, and Settings)
  ends it and brings everyone back; Reverence spent in the fight is saved.
- **NPCs tab:** an NPC library saved on the GM's computer (starts with OP
  Johnson, Street Thug, Network Enforcer). Each NPC: name, icon, ATB colour,
  a Rating (every Attribute, cheapest dice) and one Skill level for every
  Skill, with a live summary (decision time, Punch time, HP Threshold,
  Exertion). New / Edit / Duplicate / Delete.
- **Prompt & Give** (after Codex's): *Prompt a check* (who, Attribute,
  Skill, Difficulty, what they're trying); a hidden Attribute is revealed
  first and the player gets the NEW ATTRIBUTE UNLOCKED card; the player
  rolls 3D or physical dice; the GM sees each result and success/failure.
  *Give* XP, Karma, Reverence, an Item or an Award. *Message* pops up on
  players' screens.
- **Reverence** (Spaceship Architect's meta-currency): players spend **2 to
  reroll** a roll (the whole pool, Exertion dice included). The GM/NPCs never
  have it. It's **hidden on a sheet until the GM awards the first point**.
  A player is asked to **confirm a result only when they can afford a
  reroll** (2+ Reverence); otherwise results go straight in (Jason's later
  refinement). Damage rolls included. Physical dice get a "Spend 2 Reverence
  to Reroll" button the same way. Explore Features PCs have a Reverence
  picker for testing.
- Character creation: the chosen icon walks in place on the Icon step.
- Explore Features › Settings: **Return to main menu** (in a fight:
  **Return to lobby**).

### The player's home is the fight screen; spending XP (2026-11-28)
- **After creating their character, a player's main screen is the combat
  UI** (Jason). Between fights it shows their party on the map and ring,
  their own sheet in the side tabs, and "waiting for the GM to start a
  fight". GM checks, gifts and messages appear there. When the GM starts an
  encounter it begins on the same screen; when it ends, the screen returns
  to the party. The menu is only for joining and character creation.
- **Spending XP** (Attributes tab of the side sheet, only between fights;
  "spend XP between fights" during one). Rules from the Character Sheet Deep
  Dive: add a d4 for 4 XP, or grow a die d4→d6 6, d6→d8 8, d8→d10 10 (each
  +1 Rating; max 4 dice, d10, Rating 16; only revealed Attributes). Skills:
  level 0→1 costs 1; then level L × a multiplier from the governing
  Attribute's Rating A vs C (C = L−1 for L 2–3, ceil(1.5(L−1)) for L ≥ 4):
  ×1 A≥4C, ×2 A≥3C, ×3 A≥2C, ×4 A≥C, ×7 4A≤C, ×6 2A≤C, else ×5. Matches
  the Deep Dive's price table (tested). Learning a Skill whose family is
  hidden reveals that Attribute (NEW ATTRIBUTE UNLOCKED). Each purchase asks
  to confirm; the GM's computer checks and applies it; an Attribute purchase
  shows the "<ATTRIBUTE> UP!" card.
- Skills are priced by their governing Attribute: **Melee and Firearms are
  both DEX** (Jason; the older Deep Dive priced Firearms by PER).
- **Abilities tab:** numbers that come from an Attribute are shown in that
  Attribute's colour, with the exact calculation in small text under each
  line (e.g. ×1.2 = 1 + 0.1 × STR 2 × (STR 2 − 1)).

### Vitals tab shows the system's math (2026-11-28)
- Jason: the system's nuances should be on the sheet for players who look,
  so they can spend points wisely. Vitals now shows:
  - **HP** with the pie's icons (flat): blue ○ Stability, pink ✕ Core, lost
    marks as holes.
  - **Threshold** = HTH Rating × largest Health die, with the real numbers,
    what it means per hit (1 mark per Threshold of damage, rounded up), and
    **what each Health purchase would make it** (e.g. grow d4→d6 (6 XP) → 12
    vs add a d4 (4 XP) → 8). Hidden HTH: every damage point breaks a mark.
  - Core penalty, Exertion, Reverence, Decision speed (curve with numbers and
    "one more point → …"), Command Window, Move Speed: each with its exact
    calculation in Attribute colours.
- Threshold stays HTH Rating × largest Health die (Jason: "I was wrong
  about Resilience").
- **NEW RULE (Jason, 2026-11-28): each level of Resilience cancels 1 point
  of the lost-Core penalty**, never below 0. Penalty = max(0, lost ✕ −
  Resilience). Explained in the roll window ("Resilience 1 cancels 1 of
  that: −3 + 1 = −2") and on Vitals. "Push through the pain" (1 Exertion)
  ignores what's left. Explore Features fighters have every Skill at 1, so
  they have Resilience 1.

### Insight: Intellect reveals the system's math (2026-11-28)
- Jason: "INT levels 2 through 4 should reveal most information, and then 6
  and 8 would reveal the most technical of calculations." No "INT X
  reveals…" teasers: hidden detail is simply absent.
  - INT hidden or 1: values, prices, plain effects (always enough to choose).
  - INT 2 **Connections**: what feeds each value ("← HTH", "← REA +
    Initiative"), each Skill's governing Attribute.
  - INT 3 **Formulas**: each value worked out with the character's numbers.
  - INT 4 **Foresight**: purchase previews (e.g. Threshold if you grow a
    Health die), Skill price deal labels (Efficient / Expensive / Poor
    value), "one more point →".
  - INT 6 **The timing engine**: 235-point phase math, damage-multiplier formula.
  - INT 8 **The deepest layer**: the Decision curve, the exact Skill-price
    formula (level × multiplier, A vs C).
  - Applies to Vitals, Abilities and Skill prices. A player sees their own
    character's tier; the GM and Explore Features see everything. Roll
    windows always show what's needed to decide.
- **INSIGHT UNLOCKED!** card (with a purple brain, side view) each time a
  character's INT reaches a new layer; saved to the inbox.
- **Tutorials when things first matter** (first fight, first lost ✕, first
  Exertion spent, first XP, first Reverence), with extra "why" at INT 2+.
  Saved to the inbox (Tutorial Notifications, top-left on the fight
  screen), which never deletes. Cards wait their turn: never over a roll
  window, the damage show or another card.

## Damage multiplier slams (Balatro-style)
Jason (2026-11-28): "the damage number to show like it does currently for
the rolled dice damage, then after a very short pause, the lowest multiplier
slaps down and the number gets bigger, then the next highest multiplier
slaps down... The last multiplier will be the largest, and then the damage
is applied." And: "similar to Balatro. The bigger the number, the more
animation and 'earthquake' effects. Reserve the biggest animations for
damages at 6 figures, but have a crazy over the top animation for damage
that exceeds 6 figures."
- The show opens on the dice total (counted up as before). After a short
  pause each multiplier that isn't ×1 slams down as a chip above the number
  (Strength, the target's phase, Critical), **smallest first**; the number
  pumps up to the new value each time. On a tie the Critical goes last.
  Then the ring turns and the HP marks break, as before.
- Intermediate numbers are rounded down; the last one is always the applied
  damage. A hit with no multipliers plays exactly as before.
- Strength's multiplier counts as one of the slams (it's a multiplier in the
  damage formula). Jason (2026-11-28): "Keep Strength".
- The Critical's rainbow and sparkle now arrive with its slam, not at the start.
- Each slam has its own sound (deeper boom + a "ka-ching" that rises step
  by step) and an earthquake that grows with the number.
- Tiers: small < 100 · big 100+ · huge 1,000+ · **mythic 100,000+** (6
  figures: the biggest normal effects, gold shockwaves, glow, the overlay
  itself shakes) · **cosmic 1,000,000+** (over the top: spinning rays
  from the number, a slow colour cycle (no strobing), the number wobbles,
  longest earthquake, a power chord and sub drop).
- Explore Features → a fighter's Vitals tab → **Preview damage show**:
  Small, Thousands, 6 figures, Millions (sample hits, no HP lost).

## Character files: Export, Load, Print
Jason (2026-11-28): "there are options to export the character as local data
(and load from local data) for character sheets, as well as a 'print'
format. Can you add these to the Settings for both GMs and PCs? ... an
8.5x11 sheet. If there's too much data to fit on one sheet, you can add a
second side."
- **Export** saves a character as `name.vector.json` (format
  `vector-character`, version 1) on this device; phones get the share sheet
  ("Save to Files"), like Spaceship Architect. Room-only bits (which player,
  milestone rewards still waiting in this room) stay behind.
- **Load** never trusts a file: every field is rebuilt and clamped
  (`engine/charfile.js`). Players can't hand the GM a made-up sheet, so
  **a player's load waits for the GM to Accept or Decline** (shown on the
  player's Party card and in the GM's Settings tab). On accept the GM's own
  Network record is kept (a player's file only has what they could see).
  Loading is between fights (the GM's lobby is where characters live).
  A new player can also load on step 1 of character creation instead of
  making one.
- **Print** opens a two-sided US Letter sheet (new tab, prints itself; if
  the browser blocks new tabs, the sheet opens over the app with a Print
  button). Side 1: name, player, room, Attributes (dice + Rating; only the
  revealed ones: Jason, 2026-11-28, "I don't want the character sheets to
  show 'Unrevealed Attribute'". The box is 3 × 3 so it always has room for
  nine: "keep room for the 9th hidden attribute 'Null' which will come
  later"; it prints as Null once a character has it), HP marks (lost ones filled), Exertion,
  Threshold, Core penalty, Decision fill, Command Window (without the GM's
  bonus), Move Speed, melee multiplier, Skills (with blank lines to pencil in
  new ones; long lists go to 3 tighter columns), XP, Karma, Reverence track,
  Abilities, Items. Side 2: Network ID with silhouette, Vector Score and only
  the Network ratings the player can see, plus lined Notes.
- **Print style** (Jason, 2026-11-28, for all printed sheets): "I don't like
  100% black bars to be used often, and I don't like data boxes to have 100%
  white. I also prefer slight gradients." So: soft gray gradient title bars
  with dark text, a dark-gray (not black) gradient logo block, light-gray
  gradient page, panels and data boxes, gray lines, gray silhouette.
- Where: GM lobby → new **Settings** tab (Print / Export each character,
  Load from file → give to a player, player requests). Fight screen
  Settings → **Character sheet** (players: their own character, Load
  between fights; GM and Explore Features: the fighter whose sheet is open).

## Credit Score (Network Profile)
Jason (2026-11-28): "another Network Profile rating: Credit Score. This will
be a rating that starts at 720 but will go up and down randomly. It will go
down more with Network Finance and Reputation values, and up more with a
large Karma balance unspent. I don't know the math behind it, but it's
mostly for flavor." And: "Each session the Credit Score changes, add a green
up arrow or red down arrow next to the value (small) to show what its
latest change was."
- My math (flavor, easy to retune in `engine/network.js`): each time the GM
  presses **New session** (with the Vector Score drop), change =
  luck (−18 … +18) − 2.5 × (Finance + Reputation) + Karma lift. Karma lift
  = 6 × log2(1 + unspent Karma), at most +30 (1 → +6, 3 → +12, 7 → +18,
  31+ → +30). Kept in the real-world range 300–850.
- Not secret: players always see it on their Network Profile (with its band:
  Exceptional / Very good / Good / Fair / Poor), a small green ▲ or red ▼
  with the latest change, and on the printed sheet. Red here is Jason's
  explicit choice (red is otherwise kept for game-wide pauses).
- GM Network tab: a Credit column (type a value to set it; that counts as
  its latest change), with the same arrow.

## Play clock (total play time)
Jason (2026-11-28): "we will need a universal timer. Spaceship Architect has
an in-game timer with a pause and resume button ... This time must
represent total play time, not just that combat encounter." Answers: the GM
starts and pauses it; deliveries count down on it.
- GM lobby: a play clock bar above the tabs: **Begin Session N** (starts the
  clock, and does what "New session" did: Vector Score −3–5%, Credit Score
  moves; the Network tab's button now does the same) and **⏸ Pause /
  ▶ Resume**. Nothing runs before Session 1.
- It runs in real time while running, fights included; a fight paused by
  the GM holds it (un-pausing the fight lets it go again, but never undoes
  the GM's own Pause). Saved per room on the GM's computer
  (`vector.clock.<code>`), shared by the lobby and fight screens.
- Shown as "6h 22m 18s" (days once there are any) on the GM's bar and,
  for everyone in a room, as "play time" beside the combat clock.
- **Pass time** (Prompt & Give): any number of minutes / hours / days, or
  +15 min / +1 hour / +8 hours / +1 day. Adds to the play clock (drones
  arrive sooner) and every player gets "Time passes: …".

## Cart Mart (items, shop 1)
Jason (2026-11-28): Cart Mart "can deliver any non-black-market item (a
separate shop will be added later for black market goods) ... a library of
all purchasable goods in their equipment tab ... a 'Shop Cart Mart' button
with a fun logo and Amazon-inspired imagery ... open up the shop in full
screen on the phone, as if they opened a new app ... after checkout, it
will take some time ... a notification will appear that the item has
arrived by drone (make a cute little cartoon drone dropping off a
package. It's okay to go overboard with corporate happiness). For testing
purposes, let's add a 'Red Hat' ... 2 Karma, and take 45 seconds to
deliver." Answers: prices in **Karma for now** (each item carries its
currency, so a real one can replace it); the drone card shows **right away,
even mid-fight**.
- Catalog in `engine/shop.js` (Red Hat only for now). One delivery per
  checkout, arriving when the slowest item would. The GM's computer runs
  every checkout (players can't fake one): checks price, takes Karma,
  books the drone. Works between fights (lobby) and during fights (the
  fight screen handles it and keeps the seated fighter in step).
- Equipment tab: Karma, the **Shop Cart Mart** button (own character only),
  "On the way" with live countdowns, and Items (same items stack: ×2).
- The app: splash (grinning cart logo, swoosh smile, "Everything.
  Delivered. Joyfully!™"), navy/orange/yellow store, search, categories,
  ★★★★★ reviews, ⚡ DronePrime badge, cart with quantity, free drone
  delivery, "Order placed!" with a drone taking off, Orders with a drone
  riding a progress bar. Warns if the play clock is paused.
- Delivery card: a smiling quadcopter flies in, lowers the package on a
  tether, sets it down (bounce + sparkles + "DING DONG!"), flies off;
  "Delivered with love by Cart Mart Drone #NNNN".
- Explore Features: each fighter starts with 100 Karma and deliveries run
  on the real clock, so it can be tried alone. (Jason: never call it
  "pretend" Karma.)
- **Parody, not a rip-off** (Jason, 2026-11-28: "I also don't want to get
  sued ... The 'Smile' stroke is a bit too on the nose"): no smile swoosh;
  the logo is a grinning coral cart with mint speed streaks and a gold
  twinkle. Palette moved off navy/orange/yellow to deep teal, coral and
  mint buttons.
- The package lost its swoosh too (Jason caught it): it's now a 3D box
  (shaded top, front and side), coral tape along the top seam, and the
  little Cart Mart cart printed on the front ("i like that").
- The 🚁 emoji faces left, so it's mirrored everywhere to fly forward.
- **Tracking meter** (Jason): it jumps Ordered → Packed with a white dot
  (first 10% of the delivery time ordered, next 15% packed); only "In the
  air" does the helicopter appear and glide gradually to Delivered.
- **DING DONG** (Jason: "a loud DING DONG sound to play when that text
  appears"): a loud two-note doorbell (E5 then C5, bell overtones, long
  ring) timed to the words popping up 2 s into the delivery (at once with
  Reduced effects). Follows the Sound setting; phones only play sound after
  the player has tapped something on the page.
- Exported character files keep items (with their Cart Mart link) but not
  orders still in the air.

## Ammo types (2026-11-28)
Jason wanted GTA6-style ammo types without copying them entirely; he
approved this list ("Perfect"). 8 types (Assault + Tactical Rifle merged;
Small Game Rifle and Machine Gun renamed). Abbreviations for weapon stats:

| Code | Ammo type          | Notes |
|------|--------------------|-------|
| PST  | Pistol Ammo        | |
| REV  | Revolver Ammo      | |
| SMG  | SMG Ammo           | |
| SHL  | Shotgun Shells     | |
| RFL  | Rifle Ammo         | assault/tactical rifles, carbines |
| HNT  | Hunting Rifle Ammo | (was "Small Game Rifle") |
| HVY  | Heavy Ammo         | machine guns; later anti-materiel, rail cannon |
| SNP  | Sniper Rifle Ammo  | |

Possible later (not approved yet): an energy type for laser weapons (e.g.
"Power Cells"), and Cart Mart pack names ("Value Pack · Pistol Ammo ×50").

## About-to-act flash (2026-11-28)
Jason: "In Spaceship Architect, when there's just a few seconds left before a
player acts, their ring starts to flash faster and faster. Can you add
that?" Then: "Just have the inner colors flash, not the whole thing."
- In the last **3 seconds** (real time, so it respects the clock-speed
  setting) before a fighter's Decision meter fills, the **inner colours** of
  their slice flash white: about 1 flash a second at 3 s left, rising
  smoothly to about 7 a second at the end. Rim, outline and wall stay put.
- Every fighter (PCs and NPCs). Only while the combat clock is running (not
  paused, nobody choosing, no damage show); stops once they're up.
- **Choosing now** (Jason: "During an active players turn, while others are
  waiting for them to make decisions and the timer is paused, can you have
  their slice of the pie pulsate?"): the choosing fighter's inner colours
  breathe, brighter and back once every 1.4 s, with a soft glow in their own
  colour at the inner edge. Calmer than the about-to-act flash; stops when
  they choose (or a damage show starts).
- It also **rises 4 px** (Jason: "raise up just a few pixels. Nothing too
  dramatic"), easing up when their turn starts and back down after; drawn
  over its neighbours. (Not the full pull-out that shows every mark.)

## Decision ring lighting (2026-11-28)
Jason: "Can you add subtle lighting to the ring? I'd like it to look more 3
dimensional, and currently all the colors are very solid throughout." Then:
"Keep it." Transparent layers over each slice's own colour: a soft highlight
from the upper left on the top face, walls lighter at the top and darker at
the bottom, darker where they curve away at the sides, and a thin highlight
on the top front edge. Marks, armor and hover are unaffected.
- Ring marks on side slices: every slice lays its row out from its own
  centre; a side slice shows only what turns into view (squeezed as the wall
  turns away), so it looks rotated out of view (Jason).

## Calm early-game damage (2026-11-28)
Jason: "damage from 1 to around 20 should have a much calmer, almost boring
animation. Still slowly getting more exciting with higher numbers, but
remove the rainbow effect and make these numbers very 'boring' in
comparison."
- **1-20 is the calm tier:** plain off-white number with a thin outline, no
  rainbow (critical hits too: plain "Critical hit" text), no glow, no
  colour-split, no jitter; it fades in instead of slamming. Flash is a light
  dimming; sparks 0-6; shake 0 px at 1 up to 2 px at 20; multiplier chips
  flat grey and slide in; the ring lifts a little with no glow; no map
  burst on a critical; sound at about 45% volume with no critical sparkle.
- **Warms up toward 20:** the outline goes from grey toward pink and a faint
  glow creeps in.
- **15 and under: no animation, sized by value.** Jason: "have the numbers
  appear without animation, and have them a little bit smaller equal to
  their value. 1 damage should look pathetically small." The number, label
  and chips just appear (no count-up, fade or pump); size grows evenly from
  12 px at 1 to the normal calm size at 15 (about 86 px on a wide screen).
  Explore's **Tiny** preview is exactly 1 damage.
- **21 and up** is the usual show. A hit that starts calm and is multiplied
  past 20 switches over mid-show.
- Explore → Vitals → Preview damage show: new **Tiny** (2) and **Early crit**
  (3 → 9) buttons.

## Damage safety net (2026-11-28)
Jason: "If I know my players well enough, they will find a way to break this
game. Do we have a safety net in place for when numbers reach into the
trillions?"
- **Cap:** damage stops at one quadrillion (1,000,000,000,000,000). Anything
  bigger, Infinity or "not a number" becomes the cap (or 0), so nothing
  downstream breaks. `MAX_DAMAGE` / `capDamage` in `engine/rules.js`.
- **Reads as words from a trillion:** "999,999,999,999" in full, then
  "1.92 TRILLION", "1.00 QUADRILLION" (count-ups switch over on the way).
- **Fury stops growing at 10 million:** shake, sparks, glow and sound are as
  big as they get; the shake never passes the effects layer's off-screen
  margin. Sound pitches never fall to zero or below (before, about 10
  trillion would have stopped the damage show).
- Number size is fitted by real letter widths, so words fit a phone.
- Explore → Vitals → Preview damage show has **Trillions** (1.92 TRILLION)
  and **Past the cap** (10.8 quadrillion → 1.00 QUADRILLION).

## Armor (Complication Phase, started 2026-11-28)
Rules: `02 Complication Phase/Core Rules Advanced/Armor and HP Icons - Final
Rules.txt` (□ Shell passes the excess on when it breaks; △ Shield stops the
rest of that hit; each hit resolved on its own; then Stability, then Core).
Jason's answers:
- **Items:** Jason will give the stats (names, points, Thresholds, prices,
  delivery). Notation per item: "5S 1T 3T 7S" (S = Shell, T = Shield).
- **Slots:** Chest, Arms, Legs, Head. "Later on characters will be able to
  target specific areas of the body ... or bypass armor completely. If
  nothing is targeted, the order will go Chest, Arms/Legs, Head."
- **Arms + Legs combine:** "Triangles (Shields) are pushed forward (left)
  and Squares (Shell) are pushed back (right). So arms that give 12T, and
  3S 3S 3S and Legs that give 4T 4T and 5S 5S would compile into 12T 4T 4T
  5S 5S 3S 3S 3S." Within each shape: **highest Threshold first**.
- **Chest and Head** keep the item's listed order ("5S 1T 3T 7S").
- **Broken armor stays broken until repaired** (a repair system comes later;
  the GM's Restore doesn't fix it).
- ~~Equip between fights only~~ → replaced 2026-11-28: see "Armor and
  holsters mid-fight".
- Engine: `engine/armor.js` (parse, order, resolve a hit), tested.
- **Starter items** (Jason's list, early game, all cover every attack):
  Bicycle Helmet (head 10S, 8 Karma, 52 s), Knee Pads (legs 3S 3S, 4, 37 s),
  Elbow Pads (arms 4S 4S, 6, 40 s), Leather Jacket (chest 10S 8S 5S 5S, 18,
  12 min), Construction Helmet (head 20T, 20, 10 min), Kevlar Vest (chest
  3T 25S 15S 10S 1T, 53, 1 day), Fingerless Gloves (arms 2S 2S, 5, 12 s),
  Combat Boots (legs 10T 20S, 37, 5 h), Hoodie (chest 5S 5S 2S, 7, 8 s),
  Blue Hat (head, style only, 3, 12 s). The Red Hat became a head-slot
  hat with no armor, like the Blue Hat. Hoodie's "at least 8 colors":
  Black, Grey, Navy, Red, Forest Green, Purple, Pink, Mustard.
- **Colours:** picked on the product card; each bought piece keeps its
  colour; every item has its own drawing painted in that colour (camo gets
  camo spots) (Jason: "create the graphics for each of these").
- **Equip section** (Jason: players "have to equip it after they buy it"):
  Equipment tab → Wearing (Chest, Arms, Legs, Head) with Take off, and
  Owned · not worn with Wear; "Hits meet: …" shows the order. Locked
  during a fight (the GM's computer refuses changes mid-fight).
- **On the ring** (Jason: armor breaking "should be the same as the Pie
  damage look"; his late-game reference shows rows of orange triangles and
  white squares above the blue circles and pink crosses): armor rows of 10
  above ○ and ✕ (hit order), white □ Shells, orange △ Shields, broken ones
  as holes; the resting ring's "next 10" start with intact armor.
- **Breaking** (Jason: "When triangles break ... shatter and have a new
  sound ... A different sound ... for Shell"): in the damage show armor
  breaks on the ring first, one piece every 0.3 s, then the HP marks. A
  Shield bursts into spinning triangle shards with a glassy shatter (crack,
  ringing shards tinkling down); a Shell cracks and its chips fall, with a
  heavy metallic crunch (clank, grinding, low thud).
- Also on Vitals (Armor row), the printed sheet (Armor panel, side 2), saved
  files (pieces, colours, broken points, what's worn) and Explore's damage
  preview (uses the fighter's worn armor on a copy).
- **Cart Mart categories** (Jason: "a categories section that will grow as
  more items are added"): "Shop by category" picture tiles built from the
  items themselves (Everything, each item category, and By body part), plus
  a chip row; new categories appear automatically.
- **Interrupts:** only damage that reaches HP interrupts a target in
  Preparation/Execution. Jason: "No, only HP damage" (a hit the armor fully
  absorbs doesn't stop their action).
- Explore Features fighters start with 100 Karma (never "pretend").

## Online: GitHub + Render (2026-11-28)
Jason: "I'd like help replacing the current Vector code on GitHub and making
sure it links to Render." Answers: overwrite `main`, no backup (the old
Codex code is still in `../Vector 2027/`); keep `doc-updates/` (rules
drafts) off GitHub, so it was also removed from this folder's git history
(the files stay on this computer, ignored by git).
- GitHub: https://github.com/26letterpublishing-rgb/vector-2027 (`main`).
  This folder's `origin` points there; `git push origin main` publishes.
- **Don't push unless Jason asks** (2026-11-28: "don't push to Render
  unless I specifically request it. There's a limit to the free plan").
  Every push to `main` redeploys Render, so commit locally and push only
  on request.
- Render: the existing web service `vector-atb`
  (https://vector-atb.onrender.com) runs `node server.js` from the repo
  root on `main` and redeploys on each push. Health check: `/ping` (also
  `/healthz`).
- Online, invite links use the site's own address and the "same Wi-Fi"
  wording is hidden; at home both work as before.
- Rooms live in the server's memory: a redeploy or Render's sleep (free
  plan, after idle) forgets them. Jason: "Yes, fix it" (a reopened room
  must keep its party), so:
  - The GM's screen (lobby or mid-fight) notices and **reopens the same
    room code** by itself, retrying while Render wakes up. The fight lives
    in the GM's browser, so it carries on; the new GM key is saved for the
    lobby too.
  - Players' phones keep retrying and slide back in (same seat, same
    character): phones keep their player id even after closing the browser.
  - The title screen offers **Reopen room ABCD** (with the party's names)
    even after the GM's browser was closed; it steps back into the room with
    the saved GM key if it's still open, or claims the code back.
  - Players' phones remember the last room too ("Rejoin room ABCD").
  - If the code went to someone else meanwhile, the GM gets a new code and
    the party, play clock and milestones move with it.

## Guns: the UltraLight Pistol (2026-11-28)
Jason's stats: "UltraLight Pistol · Very concealable · Grey, black, pink ·
To-Hit −3 · Range 2 · Damage 1D4 · Preparation 5 · Execution 3 · Recovery 2
· PST · 65 Karma · 48 hours". Data lives in `config.js` `WEAPONS`.
- Phases use DEX / PER / REA (Jason). Skills: Firearms (Prep), Firearms
  (Exec), Poise (Recovery), on the 235-point rule.
- Damage: 1D4 × the **PER** multiplier (same curve as Strength,
  1 + 0.1·r·(r−1)) × critical × target phase. Armor applies as for a punch.
- **Range** (Jason): "For every hex in between two characters, divide by
  range and apply a -1 to hit for each. Round up." Hexes between =
  distance − 1, so adjacent shots have no penalty.
- **Aiming** (Jason): unlocks at PER 4 (an AIMING UNLOCKED! card). Up to 4
  Aims. Each adds the gun's Preparation again ("the first aim click would
  double it"), gives the gun's Aim bonus +1 (UltraLight Aim bonus: +1, so
  +2 per Aim), and adds one PER die to the To-Hit pool, largest first.
- **Hands** (Jason): many weapons need two hands; a one-handed gun can be
  held two-handed for its listed bonus (UltraLight: +1 To-Hit). Only when
  the other hand is free. A punch needs a free hand (Jason).
- **Magazine + Reload**: magazine 7 (Jason). Reload is 6 s, either its own
  action or tacked onto Fire Gun's Recovery; on its own it counts as
  Recovery ("if you are hit during that period", ×2). A reload takes rounds
  from the character's PST boxes.
- **Holsters**: two hip holsters by default ("more can be added later with
  clothing options"). Guns start every fight holstered (Jason). **Draw** is
  1 s (my starting number; Jason didn't give one), either its own action
  (Recovery, like Reload) or added to Fire Gun's Preparation.
- One round leaves the magazine when the shot fires (end of Execution). An
  empty gun can't Fire. Walls and closed doors block a shot; there's no
  maximum distance.
- Cart Mart: the pistol arrives loaded (7/7). PST ammo: "Box of 20 · 5
  Karma · 1 hr". Ammo stacks as loose rounds. Holsters change between
  fights only (like armor). Rounds fired and ammo loaded in an encounter
  are written back to the party.
- Animations: punch lunge + shockwave; gunshot recoil, muzzle flash, tracer,
  smoke, sparks on a hit, a ricochet puff on a miss; new sounds for the
  shot, bullet hit, ricochet, reload and draw. A thin gold sight line shows
  while a shot is being prepared.

## Display Animations tab (2026-11-28)
Jason: "in Explore Features there's a new tab for the GM called display
animations, where you can click various damage values to show how the
animation looks." GM view in Explore Features only: pick who gets hit,
tap a damage value (1 to the 1-quadrillion cap) or type any amount, choose
which multipliers slam first (critical, phase, STR/PER), plus the old
presets and the punch/gun attack animations. Nothing is really lost.

## Phone sheet tabs (2026-11-28)
Jason: "on phones the tabs are too low... you can't click on the equipment
tab." On phones and short screens the open sheet's tabs start at the top
and share the visible height, so every tab fits.

## Damage show polish (2026-11-28)
- Jason: "the damage number will need to be moved/reduced as the damage is
  applied because it covers up the circles/crosses." Just before armor and
  HP marks break, the number shrinks and moves above the ring (below it if
  there's no room).
- Jason: "At insane levels the numbers should get so big it doesn't fit all
  the way on the screen." Up to 100,000 the number fits; past it each order
  of magnitude spills 20% further past the screen edges (a million 1.2× the
  width, the 1-quadrillion cap 3×).
- Jason: "damage that exceeds 1 million removes HP icons much faster."
  Over 1,000,000, armor and HP marks break about three times faster.

## Pistol sound (2026-11-28)
Jason: "It should be much louder and sound more like a pistol." Rebuilt on
its own loud channel (not the retro sound-chip filter): a sharp crack, the
muzzle blast, a low thump, two slide clicks and a short room echo.

## Cart Mart delivery steps and packages (2026-11-28)
Jason set the only delivery times: 30 Seconds, 1/2/5/20/30/45 Minutes,
1/2/5/12 Hours, 1/2/3 Days, 1/2 Weeks, 1 Month. Every item's time snaps to
the nearest step; a tie (the Red Hat's 45 s) goes to the longer step (my
choice). Current items: Red Hat and Bicycle Helmet 1 Minute; Hoodie, Blue
Hat, Fingerless Gloves, Knee Pads, Elbow Pads 30 Seconds;
Leather Jacket and Construction Helmet 5 Minutes; Combat Boots 5 Hours;
Kevlar Vest 1 Day; PST ammo 1 Hour; UltraLight Pistol 2 Days.
"When multiple items are purchased, after checkout, the deliveries will be
split into their respective times." One package (order) per delivery time,
each with its own drone and countdown.

## Cart Mart item art fixes (2026-11-28)
Jason listed flaws; all 13 pictures were reviewed. Fixed: caps (crown now
sits flat on a sweatband, no gap above the brim), Construction Helmet
(brim only a little wider than the dome), Fingerless Gloves (shown empty
with open finger tubes, a left and a right glove), pistol (round trigger
guard with the trigger inside, grip rakes back from it), Combat Boots (a
mirrored left/right pair), Bicycle Helmet (vents inside the shell, a
visor), Leather Jacket (zipper stops at the hem), knee/elbow pads (grey
sleeve so Black pads show), ammo box (rounds stand inside the box). Guns
and ammo no longer say "Style only · no armor".

## Cart Mart Prime (2026-11-28)
Jason: "After a player purchases 10 items, Cart Mart Prime shows up as an
option in the app. It costs 10 Karma per in-game week (taken out
automatically) and it reduces the time for all deliveries by 75%."
- Counts items, not checkouts (10 hats in one order unlock it). The count
  (`itemsBought`) travels in character files; the membership doesn't (it
  runs on one room's play clock).
- Joining pays the first week up front. Each week after that is billed on
  the play clock (Explore Features: the real clock).
- Only orders placed while a member are faster; packages already flying
  keep their time.
- Not enough Karma when a week is due: removed, nothing taken. The next
  time the app opens, a heartbroken corporate goodbye (rain, a sad drone, a
  letter from "The Cart Mart Family") and a mandatory 3-question Exit
  Experience Survey™ (reason, 1-10 recommend, what would make you stay).
  The shop stays locked until it's sent. Answers are kept on the character.
- A tiny grey "cancel prime membership" link at the bottom of the store →
  "are you sure?" with a huge pulsing rainbow NO WAY!!! and a barely
  visible "cancel" to its right → the same goodbye and form.
- The old "DronePrime" tag on every card is now "Drone" (members: "prime").

## Starter pistols (2026-11-28)
Jason's five (all PST ammo, 2 Days delivery, damage × Perception):

| Gun | To-Hit | Aim | Range | Damage | Prep/Exec/Rec | Mag | 1 hand | 2 hands | Karma |
|---|---|---|---|---|---|---|---|---|---|
| UltraLight Pistol | −3 | +1 | 2 | 1d4 | 2.5/1.5/1 | 7 | ±0 | +1 | 65 |
| My First Glock | −2 | +1 | 3 | 1d6 | 2.5/1.5/1 | 10 | ±0 | +2 | 75 |
| M2911 | 0 | +2 | 5 | 1d8 | 3/1/2 | 12 | −1 | +3 | 175 |
| UltraHeavy Pistol | −2 | +2 | 7 | 2d8 | 3.5/2/2.5 | 6 | −3 | +1 | 225 |
| Bearkiller | −4 | +3 | 10 | 2d10 | 4/2.5/2.5 | 3 | −4 | ±0 | 255 |

- **Times halved and Aim made a flat 1.5 s (2026-11-28).** Jason: "Firing
  a gun feels painfully slow. In my test OP johnson was able to run around
  and kill both John and Jane with melee attacks before they got off two
  shots." An unaimed M2911 took 12 s against a 5 s punch, and each Aim
  repeated the whole Preparation (Aim ×4 = 36 s). Jason picked both fixes:
  every pistol's times halved (the table above), and each Aim now adds
  1.5 s of Preparation. M2911: 6 / 7.5 / 9 / 10.5 / 12 s for Aim 0-4.
  Unaimed: UltraLight 5 s, Glock 5 s, UltraHeavy 8 s, Bearkiller 9 s.

- After the balance review: M2911 is the best all-rounder, so it now costs
  175 (was 125) with Recovery 4 (was 3). Bearkiller mag 3 (was 1), 255
  Karma (was 225).
- UltraLight: Quickdraw, draws 75% faster (0.25 s instead of 1 s).
- Glock: reloads 10% faster (5.4 s instead of 6 s).
- Bearkiller up close: same hex +1, 1 away 0, 2 away −1, 3 away −3. That
  number is fixed, so nothing else counts, Aim included: no Aim bonus, no
  aimed PER dice, and no time is spent aiming. From 4 hexes the normal
  modifiers apply.
- Aim: each Aim now gives just the gun's Aim bonus. Jason: "Drop the
  standard +1 rule universally."
- The gun's own To-Hit always applies, aimed or not (except the
  Bearkiller's close-range rule).
- Pistols can be held in one hand or two, with the gun's modifier for each.
  Rifles and sniper rifles will be two-handed only.
- New colours: Silver, Gold, Light Grey and Rainbow (a real rainbow pattern).
  Cart Mart gun cards list the gun's stats.

## Explore Features: 9,999 Karma, 5-second deliveries (2026-11-28)
Jason: "As an exclusive feature to Explore Features, I want all characters
to have 9,999 Karma, and deliveries only take 5 seconds. This is ONLY for
Explore Features and should not in any way affect real games."
- Each Explore fighter is given 9,999 Karma once (it goes down as they
  shop) and every package arrives 5 seconds after checkout. Cart Mart shows
  the normal time struck through next to "5 sec · explore".
- Real games (room lobby, encounters, players' phones) never use this.
- Saving an Explore character to a file leaves out the free Karma and
  everything bought with it, so none of it can reach a real game.

## Armor and holsters mid-fight (2026-11-28)
Jason changed the "locked during a fight" rule: "If guns are delivered mid
fight, the character should be able to draw them and use them in that
fight. It's silly but that's a very Vector feel." Then: "putting on or
taking off armor should take 10 seconds each. There should be a warning to
the players about this too."
- **Holsters:** instant, any time, mid-fight too. A gun holstered mid-fight
  can be drawn and fired in that fight. The one exception: a gun that's in
  a hand, or being used for the current action, can't be taken out.
- **Armor mid-fight:** putting on or taking off one piece is an action on
  that fighter's turn: 10 seconds, all Recovery (like Reload: it can't be
  interrupted, and hits meanwhile count ×2). The piece changes when the 10
  seconds end. Between fights it's still instant.
- **Warnings:** the Equipment tab shows the 10-second rule during a fight,
  tapping Wear or Take off asks for confirmation with the details, and
  trying it outside your turn says to wait for your Decision.
- In encounters the party roster records the change, so it lasts after the
  fight.

## Ring flash waits for 75% (2026-11-28)
Jason: "sometimes the character is so fast it just flashes from the get
go. Prevent these flashes while the ring is 75% or less full." The
about-to-act flash needs both: 3 seconds or less left, and the Decision
meter more than 75% full.

## Fix: Explore fighters keep what they bought (2026-11-28)
Changing a fighter's Rating or Reverence in Explore Features' setup rebuilt
the fighter from scratch and lost their Cart Mart items, Karma and
holsters. They now keep them.

## Guns start fights holstered; new combat option buttons (2026-11-28)
- Jason: holstering before drawing should "only occur when weapons are
  obtained mid-combat." At Begin Combat, guns a fighter owns go into their
  free hip holsters on their own (a third gun stays in the bag). Only a gun
  that arrives mid-fight needs holstering by hand. In encounters the party
  roster records it.
- Combat options wrap onto new rows as the game adds more, and are never cut
  off at the sides. Each button is the action's little stopwatch ring with
  its name in the middle, a tiny line below (time or note), and a green
  outline that pulses (the chosen one glows steady; Hold's "tap again" stays
  amber).

## Damage stays a surprise until the show (2026-11-28)
Jason: the damage "confirm result" "should only confirm the rolled damage,
so that the cool animation reveals the multipliers to the player. It kind
of spoils the excitement when the player knows the damage before it's
animated." The confirmation, the dice screen's title and Enter Physical Dice
now show only the dice total ("Rolled damage"). Before the roll, the damage
window lists just the dice ("multipliers revealed after the roll"); it no
longer spells out ×PER, ×2 critical, ×phase or "double damage".

## Exertion cancels the Core penalty (2026-11-28)
Jason: "I spent a point of exertion while I had -7 to a roll but it still
applied the penalty." (He'd used the Boost; the penalty needed the separate
"Push through the pain" button.) His pick: **any Exertion spent on a roll
also cancels the lost-Core penalty for that roll, at no extra cost.** Each
point still adds 1d12. The separate button is gone; the penalty box turns
gold and shows ±0 as soon as a point is picked.

## Action preview follows the player (2026-11-28)
Jason: "hovering over other actions [should] change that to the hovered
action, and if you click on an action and then cancel it it would show you
that action instead. Also, when any action is clicked, at the confirmation
screen, that data should be displayed at the top."
- The big stopwatch at the top of the action box shows the hovered option
  (mouse only; on phones a tap chooses), else the one being chosen, else
  the last one picked (it stays after Cancel), else Melee or Move.
- The Melee and Fire Gun windows open with that stopwatch and phase list at
  the top; Fire Gun's updates live as Aim, hands and Reload change.

## Drawing made clear; gun picture on Fire Gun (2026-11-28)
Jason asked whether a holstered gun's draw time is added to Preparation and
whether Draw gets it out of the way early. Yes, both. To make it clearer:
- The Fire Gun window has a Holster row: "+1s to Preparation · It's
  holstered, so this shot draws it first. Use Draw on an earlier turn to
  skip this." or "✓ In your hand · No draw time."
- The Draw button reads "1.0s · early", and its hint says drawing early
  means Fire Gun shots won't add draw time.
- Jason: "the Fire Gun action should have a tiny image of the gun it's
  referring to inside the circle." It shows the gun in hand, else the first
  that can fire, in its own colour, above the name.

## Explore fighters start armed (2026-11-28)
Jason: "Can you give all three characters in Explore Features different
guns? I don't care which ones. I'm sick of buying them every playtest."
Explore Features only: John Doe has a Silver M2911, Jane Doe a Pink
UltraLight Pistol and OP Johnson a Rainbow UltraHeavy Pistol, each loaded
and holstered on the left hip, plus a box of 20 PST rounds. They don't count
as Cart Mart purchases (Prime), and saved files leave them out like other
Explore gear. Real games are untouched.

## 235-point rule is now a percentage (2026-11-28)
Jason: "The gun times still feel quite slow for when I set OP Johnson to
level 16 ... maybe instead of tweeking the numbers for the guns, we could
tweek the time reduction for higher level attributes." The old rule took
the same seconds off every phase (1.99 s per 235 points), so short Punch
phases hit the floor while longer gun phases kept their extra time (at
Rating 16 an UltraHeavy shot took 3.8× a punch; at Rating 1, 1.6×).
Jason: "Yes, use percentages." Now every point takes the same **share** off
every phase: 235 points = 99.5% off (1.99 s of a 2 s phase, so the approved
Punch examples with 2 s phases are unchanged), still never below 0.1 s.
Rating 16 (Skills 1): Punch 0.80 → 0.87 s, M2911 1.80 → 1.05 s, UltraHeavy
3.05 → 1.39 s, Bearkiller 4.05 → 1.57 s. Every action keeps the same speed
relative to Punch at every level.

## Abilities tab shows weapons and actions (2026-11-28)
Jason: "When characters have new weapons and combat actions those need to
be displayed in that tab." Each owned gun gets a card (timing, draw time,
To-Hit with hands and range, damage, Aim per level, magazine, reload,
holster, special rule), plus an "Other actions" card (Move, Draw, Reload,
Hold, mid-fight armor).

## Line of sight and high ground (2026-11-28)
- Jason: "Hexes that are 2 or more higher than the shooter act as walls.
  Walls also block line of sight." A shot needs a straight line from the
  shooter to the target with no wall or closed door, and no hex along it
  (not the shooter's or target's own) 2+ levels above the shooter's hex.
  Unseen targets can't be picked; the hint under the options says who and
  why ("high ground in the way" / "wall in the way"). If the target moves
  out of sight before the shot, it doesn't fire.
- Jason: "a standard To-Hit bonus of +1 per level of height the attacker is
  against targets lower than them. This would include Melee attacks that
  can reach the distance." Guns and Punch (a punch reaches 1 level, so +1
  at most). No penalty for attacking upward. The Bearkiller's fixed
  close-range To-Hit ignores it, as it ignores every other modifier.

## Damage flare goes behind the ring while damage is applied (2026-11-28)
Jason: "while damage is being applied ... the 'flare' effect can show
'behind' it so that the ring is showing it's standard colors", then: "This
is only for when damage is applied." The damage show now has two layers:
the flash, glow, rays and cosmic tint in a back layer, the number,
multipliers and sparks in front. While the multipliers slam down the back
layer covers everything as before; once the ring turns to the target and the
marks start breaking, it drops behind the ring, so the ring keeps its own
colours.

## Three unique weapons: Katana, Combat Rifle, Rocket Launcher (2026-11-28)
Jason's challenge ("three very unique weapons to see how well you do"). He
agreed with every default I proposed, plus his changes noted below.

| Weapon | To-Hit | Aim | Range | Damage | Prep/Exec/Rec | Ammo · Mag | Hands | Karma | Delivery |
|---|---|---|---|---|---|---|---|---|---|
| Katana Blade | +2 | — | adjacent | 2d10 × STR | 1.5/0.5/3.5 | — | 1 or 2 | 300 | 1 Hour |
| Combat Rifle | +1 | +2 | 8 | 1d6 × PER | 4/1/1.5 | RFL · 15 | two only | 450 | 2 Days |
| Rocket Launcher | −5 | +1 | 5 | 5d12 × PER | 15/3/5 | RKT · 1 | two only | 5000 | 1 Week |

- **Carry** (Jason): the Rifle and Launcher sling on a back strap (one long
  gun); the Katana has its own sheath on the hip that doesn't use a holster.
  Begin Combat fills free carry slots on its own.
- **Katana:** phases DEX/STR/REA with Melee/Poise (like Punch); one hand
  rolls 1d10, two hands 2d10; a critical deals an extra ×1.25 on top of
  the ×2. Jason: carrying a Katana "takes the place of Melee (punch)": no
  Punch, the Melee button says **Slash**.
- **Combat Rifle 3-Round Burst** (a switch in Fire Gun, needs 3 rounds):
  uses 3 rounds, **+2 To-Hit** (Jason changed it from +3), triple Recovery,
  every multiplier keeps half its bonus (×2 → ×1.5), damage rolled once and
  landing as separate hits: Dodge missed by 6+ → 3, by 2-5 → 2, by 0-1 → 1.
- **Rocket Launcher** (Jason: "You can't dodge it, and it targets hexes
  instead of characters. Height does not matter for pushback."): tap Fire
  Rocket, then a hex you can see. To-Hit vs 6: make it and it lands there;
  miss and it drifts 1 hex (2 if missed by 5+); 12+ is a critical. It flies
  at the Move Speed of a fighter with every Attribute at 30 (Jason, instead
  of a flat 0.25 s), and combat time runs meanwhile. The blast hits everyone
  (the shooter too): same hex 100%, 1 hex 75%, 2 hexes 50%, 3 hexes 25%, one
  damage roll, each person's own phase multiplier; anyone not in the centre
  is pushed straight back 1 hex per 25% (walls and the edge stop them; a
  push stops a move).
- Ammo: Rifle Ammo 30 for 10 Karma (1 Hour), Rockets 1 for 250 Karma (1 Day).

## Reset Combat restores ammo; Fire Rocket callout (2026-11-28)
- Jason: "When you click reset combat, reset all the ammo as well." Begin
  Combat remembers every magazine and every spare round; Reset Combat puts
  them back (with HP and Exertion, as before).
- Jason: Fire Rocket "needs to be way more obvious that the next step is to
  click on a hex on the map." A pink callout ("🎯 Now tap a hex on the map")
  sits just above the map with a bouncing arrow pointing into it, the map
  glows, and there's a Cancel button. It goes away once a hex is picked.

## The 12 Classes (2026-11-28)
- Jason: "I'd like the Classes to be changed to the ones mentioned in the txt
  files." The 12 names are from "02 Complication Phase/Races and Classes/AI
  Handoff/VECTOR - Races and Classes Handoff.md" (the concepts Jason singled
  out or brought back): Drone Shepherd, Surveillance Specialist, Trace Eraser,
  Statistics Junkies, Ghostwalker, Data Auditor, Signal Hunter, Future Broker,
  Overlay Tactician, Pattern Breaker, Chaos Engineer, Black Courier.
- Jason: "Ghostwalker and Digital Ghost sound too similar. One should
  represent a character with Ghost Eyes … [the other] shouldn't have the word
  ghost in it." Ghostwalker is the class with Ghost Eyes; Digital Ghosts
  became **Trace Eraser** (wipes away their own digital footprint).
  Open question: Ghost Eyes reveal the secret NUL Attribute. Does a
  Ghostwalker start with NUL revealed, or get it later?
- Each Class shows a one-line theme under its name when you choose it.
- Characters saved with the old "Class 1"–"Class 12" get the name in the same
  position (Class 3 → Trace Eraser), in loaded files and the GM's saved party.
- No rules effect yet. Each Class will add its own Abilities to the pool offered
  at Milestones.

## Abilities: the Milestone lottery and the universal dice Abilities (2026-11-28)
- **Lottery.** At Milestone Complete! each character draws up to 3 different
  Abilities from their own lottery ("balls", from "Character Sheet and
  Attribute Unlocks r112526"). Each Ability puts in balls by Attribute Rating,
  and more balls mean a better chance. An Ability you own leaves the lottery
  (Jason). So does one still waiting in an unanswered Milestone. The pick or
  the XP works as before.
- Jason: the pool "is going to be pretty lopsided until we get a decent
  quantity of abilities." A character with no Attribute at 6+ has no balls
  yet: the card says no Abilities came up and offers the XP.
- Jason: the lottery "starts off as a background mechanic." A later Ability
  will show a gumball machine of the whole pool: balls colour-coded or with
  icons, but no rules shown until one is picked. Until then players only see
  the three drawn. The ball counts are kept as data (`lottery()` in
  `engine/abilities.js`) for that view.
- **Universal Abilities**, one of each per Attribute (24 in all):

  | Ability | Balls by Rating | Effect |
  |---|---|---|
  | (Attribute) Die Fusion | 6: 1 · 7: 2 · 8: 4 · 9: 8 · 10+: 16 | Matching dice fuse in pairs into one die worth both (two 5s → 10). Like Spaceship Architect: once; a fused die never fuses again. |
  | (Attribute) Dice Explosions! | 13: 1 · 14: 2 · 15: 4 · 16: 8 | A die showing its max sprouts a die one size bigger (d4→d6 … d12→d20, max d20). The new die is thrown and joins the pool (keep the top two). It can explode again. |
  | (Attribute) Mastery! | 15: 1 · 16: 2 | Every die rolled for that Attribute is one size bigger (d10→d12, d12→d20). |

- Jason's answers: Fusion and Explosions work on **Attribute checks only**,
  not damage. Each die belongs to its Attribute: Aim's PER dice follow PER's
  Abilities. Exertion d12s fuse and explode with the Attribute being rolled
  (Jason, 2026-12-23; until then they never did).
- Claude Code's calls (open for Jason):
  - Jason: "If 2D6 both roll a 6, the two dice would fuse and use the same
    Spaceship Architect animation. Then while that is still on screen, 2D8
    would be added to the pool." So fusing and exploding both happen: the
    pair fuses into a 12 *and* each 6 sprouts a d8. The fused die stays lit
    on the table while the new dice roll in, and stays for any later
    explosions too.
  - Jason: "sprouted dice can fuse with other dice in the pool that are not
    fused to other dice." A 3 left over from the first throw and a 3 on a
    sprouted d8 fuse into a 6. The dice waiting in the pool pair first, then
    the new dice in order. On screen, the new die turns into the fused die
    where it landed. The history says "(with a die already in the pool)".

## Skill Abilities: Broken Vessel Shot, Mega-Power Melee (2026-11-28)
| Ability | Requires | Balls by Skill | Effect |
|---|---|---|---|
| Broken Vessel Shot | PER 3+ and DEX 3+ | Firearms 3: 1 · 4: 4 · 5+: 16 | Spend Exertion just before rolling a gun's damage: +0.5 to its Firearms multiplier per point (stacks). Not for rocket launchers. |
| Mega-Power Melee | STR 3+ and DEX 3+ | Melee 3: 1 · 4: 4 · 5+: 16 | Same for Punch and melee weapons (Katana): +0.5 to the Melee multiplier per point. |
- The Exertion picker sits in the damage prompt ("Roll for Me" on the
  damage), titled with the Ability, and only shows for the right kind of
  attack. "Level 3" for Attributes means Rating 3.
- Jason: the multiplier is "separate from the other multipliers that slap
  down … it doesn't actually add to the 'STR multiplier'". It is its own
  multiplier, ×(1 + 0.5 per point): 1 point ×1.5, 2 points ×2, 3 points ×2.5.
  It gets its own purple slam in the damage show ("Mega-Power Melee ×2"),
  and the history writes "×2.00 MEGA" / "×2.00 VESSEL".
- Jason: yes, the Combat Rifle's 3-Round Burst halves it like every other
  multiplier (1 point: ×1.25).
- Claude Code's call: spending Exertion on damage doesn't cancel the Core
  penalty. That penalty only affects To-Hit and Dodge.

## Milestone XP reward made eye-catching (2026-11-28)
- Jason: "Center the experience bonus in the green bar, have it animate with
  big numbers. Instead of a tiny 'OR' have the 'OR' on the [left] side,
  animated, with a curled red arrow pointing to the exp reward. I want the
  exp to feel as satisfying as the ability unlocks."
- The XP bar rises in after the cards. "+N XP" is big and centred, counts up
  from 0, then pops, and a shine sweeps across the bar. A wiggling red "OR"
  sits on the left, and a curled red arrow draws itself down into the bar.
- Red is used here because Jason asked for it (the general rule keeps red
  for game-wide pauses).
- Jason (with a stock arrow image as the idea): the curled arrow is now a
  tapered, filled **magenta swoosh with a white outline**, drawn by Claude
  Code in that style (not copied). It pops in from its tail, then nudges
  toward the XP bar. **"OR" is red with a white outline**, bigger.
- Jason: "Tint the arrow more redish … The bottom tip of the arrow should be
  almost touching the word OR … [OR] looks muddy … crisp solid colors."
  The swoosh is now red-magenta (#f01446) with no glow. Its tail starts
  beside "OR", then it arcs over and points down into the XP bar. "OR" is
  drawn as crisp vector text: a heavy rounded font, solid red (#ff2414), a
  solid white outline behind the letters, no glow or shadow.
- Jason: "'warp' the arrow a bit … the tip [should] slightly overhang the
  green section but still point to the exp reward." The swoosh now arcs
  higher, and its tip points steeply down and dips just into the XP bar.
- Jason: make "+31 XP" "look a bit more like the numbers that display for
  damage". It uses the damage numbers' style in green: heavy italic Arial
  Black, a coloured outline and glow, and colour ghosts (cyan and lime) that
  split apart as it slams in. It counts up, then pops into a white-to-green
  gradient fill when it lands.

## Level Up Endless: Abilities playtest (2026-11-28)
- Jason: "a 'level up endless' button that starts off with a random fresh
  character, and there's a button that says 'Milestone' … so I can keep
  looking at how the pool of abilities look over time." It's at the top of
  Explore Features' Display Animations tab (GM only).
- 🏆 Level Up Endless makes a random fresh character (random name, Race,
  Class and 4 starting Skills). **🏆 Milestone N** shows the real MILESTONE
  COMPLETE! cards drawn from their lottery. Picking the XP spends it all at
  once on random upgrades at real prices, so the character keeps growing.
  **×10** runs ten Milestones in a row, each picking at random. There are
  also New character and Close buttons.
- The panel shows the Ratings and Skills, **the whole lottery** (every
  Ability with its balls and chance), the Abilities earned (the same cards
  as the Abilities tab), and a history. It never touches the fight or a
  saved character.
- Jason: "each new ability … will need to be displayed in the Abilities tab
  for all characters." It is: every Ability a character takes is a card on
  their Abilities tab, in the Attribute's colour.
- With fewer than three Abilities drawn, the cards are centred.
- Jason: "focus around 75% of XP on attributes." XP is now spent like a
  focused player. About 75% goes to Attributes, mostly two focus Attributes
  picked at the start from those the character shows. The rest goes to
  Skills, mostly in those two Attributes' families. Other options are bought
  now and then, or when nothing focused is affordable. The panel shows the
  focus and the split. Test run: 30 Milestones, 74% on Attributes, DEX and
  REA at 16, 7 Abilities earned (before this change: 3).

## Everyday ("meh") Abilities (2026-11-29)
- Jason: "it's important to have lots of 'meh' abilities in the roster.
  Maybe not with tons of balls, but little abilities that players see often
  at early levels." Their balls come from **several sources that add up**
  (an Attribute and one or two Skills, each with its own table, each capped
  at its last level). The card's tag lists the sources.

| Ability | Balls | Effect |
|---|---|---|
| Quick Change | CHA 3: 1 · 4: 2 + Disguise 1: 1 · 2: 2 · 3: 4 + Incognito 1: 1 · 2: 2 · 3: 4 | Armor on or off mid-fight takes 5 s instead of 10 (still Recovery). The warnings and the Abilities tab say 5 for that character. |
| Adrenaline | WIL 3: 1 · 4: 2 + Self-Control 1: 1 · 2: 2 · 3: 4 | +2 Exertion at the start of each fight, never past the maximum. (Exertion carries over between real fights, so it matters there; Explore starts everyone full.) |
| Practice Roll | CHA 4: 1 · 5: 2 + Gambling 1: 1 · 2: 2 · 3: 4 + Mathematics 1: 1 · 2: 2 · 3: 4 | The first Reverence reroll of a **check** each session costs 1 instead of 2 (Jason: all checks: To-Hit, Dodge and the GM's checks; not damage). The GM's Begin Session makes it available again; a fight writes "used" back to the party. The reroll buttons say "Spend 1 Reverence to Reroll (Practice Roll)". |
| Sidestep | REA 4: 1 · 5: 2 · 6: 3 + Composure 1: 1 · 2: 2 · 3: 4 | After a successful Dodge, a prompt offers a button per open neighboring hex (↑ N, ↗ NE …) or Stay. An instant hop (Jason); the stopwatch and current action carry on. Never through a wall or closed door (Jason), never more than 1 level up or down, and not offered while the dodger is walking. |

## Jidōhanbaiki, the vending machine (2026-11-29)
- Balls: INT 6: 1 · 8: 2 · 10: 4 · 12: 8 + Gambling 3: 1 · 4: 2 · 5: 4.
- Jason: "In your ability tab, you can click this Ability to see a preview of
  your pool of ability options. When you reach a Milestone, a new animation
  shows three balls coming out of the machine (machine has three holes balls
  come from at once)."
- The machine is a Japanese street vending machine: a glowing red
  自動販売機 / JIDŌHANBAIKI sign, a glass window, a coin slot, three chutes
  over a tray (`ui/vending.js`, `css/vending.css`).
- **Preview:** its card on the Abilities tab is a button ("tap to look
  inside"). The window holds every ball in the current lottery, packed from
  the bottom, each in its Attribute's colour with the Ability's icon,
  bobbing gently. No names or rules (Jason, earlier: "no rules are revealed
  until they are picked"). Tapping a ball only jiggles it. A count shows
  "125 balls · 23 Abilities". Very big lotteries are shown in proportion
  (up to 160 balls on the glass). It works in Level Up Endless too.
- **Milestone:** an owner first sees the machine rattle, then the three drawn
  balls leave the glass and drop out of the three chutes at once (their
  flaps light up), bounce in the tray, flash and pop, and the MILESTONE
  COMPLETE! cards appear. Tap to skip. Fewer than three draws drop fewer
  balls.
- Jason: "could you make the machine look 3 dimensional? Could the balls look
  more like a gumball machine rather than a 2D layer of balls?" The machine
  is now a 3D scene (three.js, with cannon-es physics: the same libraries
  the dice use, no server needed). It's a real body with depth, a lit
  自動販売機 sign, a metal frame and glass, a lit case where the balls fall in
  and settle into a gumball pile, a coin slot, three chutes with flaps, and
  a tray. Each ball is a glossy sphere in its Attribute's colour with the
  Ability's icon printed on two sides. The machine sways gently, and you can
  drag to turn it. At a Milestone it shakes, the balls bounce, the drawn
  balls leave the pile, the flaps swing open, and the balls roll out into
  the tray, then glow and pop. It opens in about half a second (the pile
  settles first).
- Jason: "When the balls 'explode' can you have confetti come out?" Each
  popping ball bursts about 46 bits of confetti (bright colours plus its own
  colour) that fly out and flutter down. The draw lasts about 4.3 s now.
- Jason: "add 'obnoxious' Japanese inspired text that appears after
  milestones? Like in most japanese commercials?" As the balls land, seven
  starburst captions slam in around the machine, one after another, tilted
  and wiggling, in yellow, pink and cyan with thick outlines: 大当たり！
  (Jackpot!), 今だけ！ (Only now!), 激アツ！ (Super hot!), 新発売！ (New!),
  おめでとう！ (Congrats!), 限定！ (Limited!), 最高！ (The best!), each with
  its romaji and English underneath, and a blip each. The draw lasts about
  3.7 s now so they can land. For now it's part of the Jidōhanbaiki draw.

## Lock-On (2026-11-29)
- Balls: INT 4: 1 · 5: 2 · 6: 4 · 7: 8 + Mechanics 2: 1 · 3: 2 · 4: 4.
- Jason: "You can now lock an ability after a Milestone. That ability will
  remain locked at that slot until unlocked or chosen at a milestone."
- Jason: the name stays "Lock-On". Up to three locks, one per slot.
- With Lock-On, each Milestone card has a padlock (🔓/🔒) in its corner.
  Tapping the padlock locks or unlocks that card without choosing it. A
  locked card gets a gold frame. Then you choose your reward as usual (an
  Ability or the XP).
- At the next Milestone, each locked Ability is back in the same slot (it
  starts locked). The other slots are drawn as usual, and a locked Ability is
  never drawn twice. A lock ends when you take that Ability or unlock it;
  otherwise it carries on, Milestone after Milestone.
- The GM's computer keeps the locks (`lockedAbilities` on the character) and
  checks them against the cards it offered. Level Up Endless keeps locks too:
  ×10 leaves them in place until their Ability is picked.

## Ban Hammer (2026-11-29)
- Balls: INT 3: 1 · 4: 2 · 5: 4 + Self-Control 2: 1 · 3: 2 · 4: 4 +
  Disarm 2: 1 · 3: 2 · 4: 4.
- Jason: "You can now ban an ability you don't want that comes up during a
  Milestone. That ability will remain banned until all other abilities have
  been chosen."
- Jason's answers: a banned card's slot stays empty this time (no new card is
  drawn), and you can ban any number of the offered cards.
- Jason: "Lets limit it to 10 bans max. Just to prevent any future
  shenanigans." At most 10 Abilities are banned at once. The card shows
  "🔨 Bans left: N of 10", and the hammer greys out at 0. If a banned
  Ability comes back and you take it, its ban is freed.
- With Ban Hammer, each Milestone card has a 🔨 in its corner. Tapping it
  smashes the card: it shakes, goes grey and is stamped BANNED, and it can't
  be taken. Tap the hammer again to undo before you choose. Bans are saved
  when you choose your reward (an Ability or the XP).
- "Until all other abilities have been chosen": banned Abilities stay out of
  the lottery while anything else is in it. Once every other Ability in your
  lottery has been taken, the banned ones come back. They also leave the
  vending machine's window.
- With Lock-On too: a banned card can't stay locked (its lock goes away).

## Custom Strikes (2026-11-29)
- Jason's note: "Melee at 4 or higher: Custom melee attacks; tweek the
  prep/exe/recovery times with little sliders that affect to-hit and damage
  outputs."
- Jason's answers: a Milestone Ability; saved moves *and* sliders in the
  Melee window; "one job per phase"; Punch and Katana; Melee + DEX tables;
  3 saved moves; the Recovery rule as suggested; named "Custom Strikes".
- **Balls:** Melee 4: 1 · 5: 2 · 6: 4 · 7: 8 + DEX 6: 1 · 8: 2 · 10: 4. It
  needs Melee 4 to enter the draw.
- **The sliders** move each phase from −50% to +50% of its normal time, in
  10% steps:
  - **Wind-up (Preparation):** each step is ±1 To-Hit.
  - **Swing (Execution):** each step is ±×0.1 damage (×0.5 to ×1.5), its
    own slam in the damage show, named after the move.
  - **Follow-through (Recovery):** at least as long (in %) as the bigger
    bonus you bought. Swing +50% needs Follow-through +50% or more. It can
    go below normal only while neither Wind-up nor Swing is above normal.
    The slider moves itself up to the minimum.
- **Examples:**
  - Jab (−40/−20/−20): −4 To-Hit, ×0.8 damage, fast.
  - Haymaker (+20/+50/+50): +2 To-Hit, ×1.5 damage, slow.
- **Where:** the Punch window and every melee weapon's window (Katana now;
  Jason: "I'll be adding way more Melee weapons"). Each strike stretches
  that weapon's own phase times, so new melee weapons work with no extra
  work.
  - In the window: pick Normal or a saved move, tweak it just this once, or
    name it and Save it.
  - At most 3 saved moves; saving with an existing name replaces it.
  - The Abilities tab lists the saved moves (with their effect and Punch
    time) and has a ✕ to delete one.
- Saved on the character (`customStrikes`). In an encounter the move goes
  into the GM's party roster at once (a phone asks the GM's computer).
- The Abilities tab's "Other actions" card now also lists Prone and
  Wrestle · Tackle once they're unlocked.

## Quick Aim I–V (2026-11-29)
| Ability | Needs | Balls |
|---|---|---|
| Quick Aim I | (none) | PER 4: 1 · 5: 2 · 6: 4 · 7: 8 + Firearms 1: 1 · 3: 2 · 5: 4 |
| Quick Aim II | Quick Aim I | PER 8: 1 · 9: 2 · 10: 4 · 11: 8 + Firearms 2: 1 · 4: 2 · 6: 4 |
| Quick Aim III | Quick Aim II | PER 12: 1 · 13: 2 · 14: 4 · 15: 8 + Firearms 7: 1 · 8: 2 · 9: 4 |
| Quick Aim IV | Quick Aim III | same as III (Jason: "Keep as pasted") |
| Quick Aim V | Quick Aim IV | same as III (Jason: "Keep as pasted") |
- Jason: "Reduces the time it takes to AIM by 0.25 seconds", and each next
  level takes "another 0.25 seconds". Each Aim adds 1.5 s of Preparation, so
  with all five levels an Aim adds 0.25 s.
- Between listed levels the lower table entry counts. For example,
  Firearms 2 still gives Quick Aim I 1 ball, until Firearms 3.
- The Fire Gun and Fire Rocket windows and the weapon cards show the
  shorter Aim time. The stopwatch's cause line says "(Quick Aim)".
- Shown as Roman numerals, like Anticipation II.
- Jason: "it's impossible to see two Quick Aim Abilities in one Milestone,
  right?" True for a normal draw. Two cases broke it, and both are fixed.
  - **Lock-On:** a locked Quick Aim I let Quick Aim II into the same
    Milestone.
  - **Two Milestones waiting at once:** Quick Aim I waiting in the first let
    the second offer Quick Aim II.
  - Locked and waiting cards are still kept out of the fresh draws so
    they're not offered twice. They no longer count as owned, so a "needs"
    Ability (Quick Aim II–V, Anticipation II) appears only once you really
    own the level before it.

## Wrestle groups Tackle, Detain and Disarm (2026-11-29)
- Jason: "I'd like these three actions to be bundled into a 'Wrestle'
  action in the combat menu. When you click Wrestle, the three actions will
  appear as they are unlocked. This will help reduce too many options
  appearing in combat."
- One **Wrestle** button appears when someone is on your hex and you've
  unlocked at least one of the three. It shows "N of M ready" (purple when
  any is ready). Tap it and the menu shows only the Wrestle moves, plus a
  **Back** button (and Hold).
- **Each move appears once it's unlocked:**
  - Tackle: Brawn 2.
  - Detain: Break Free 2. It's "coming soon" until it's built.
  - Disarm: Thievery 2, and only when someone on your hex carries a weapon.
    Also "coming soon" until it's built.
- The old "Detain · coming soon" button that everyone saw on a shared hex
  is gone.
- Prone and Stand Up stay in the main menu (they aren't Wrestle moves).

## Tackle and Prone are built (2026-11-29)
- **Tackle** works as written below: a "Tackle" button when you have
  Brawn 2 and someone is standing on your hex. It opens a window like
  Punch, then the rolls are STR + Brawn vs DEX + Composure.
  - The 2-Poise question comes up after a Tackle lands, if the target has 2
    Poise left.
  - On the map, "TACKLED!" pops up with a thud. Prone fighters show their
    lying-down picture with a dashed ring.
- **Stand Up**: replaces Move while you're prone (Move and Sprint are greyed
  out, "stand up first"). It takes 1 s and counts as Recovery, like Draw (a
  hit meanwhile is ×2). Claude Code's call.
- Jason: "at Dex level 3, add a new ability you can unlock simply called
  'Prone'. Some characters would want to go prone in combat, because being
  prone helps with sniper rifles. Also ... a simple rule that makes it
  slightly harder to hit prone characters with firearms as long as the
  distance is not too close."
  - **Prone** button from DEX Rating 3: lie down in 1 s (counts as
    Recovery).
  - Shooting a prone target from **3+ hexes**: **−2 To-Hit**. At 1–2 hexes
    there's no change.
  - A prone shooter gets the gun's own **`proneToHit`** stat. Jason: "don't
    hard code a sniper bonus. The sniper bonuses will be listed with the
    sniper rifles when i make stats for them." No gun has one yet.
  - Jason: "Your numbers are right" (1 s to drop, 3+ hexes, −2).
  - 2026-12-18: the lying-down picture shows as soon as Prone is chosen. The
    1 s rule is unchanged; it used to look as if nothing had happened while
    someone else was choosing.
- **Unlocked cards** (Jason: "these new combat options would get their own
  'New ability unlocked' cards when their conditions are met"): TACKLE
  UNLOCKED! at Brawn 2 and PRONE UNLOCKED! at DEX 3. Each comes once per
  character, like AIMING UNLOCKED!, and is saved to the inbox.
- Fixed along the way: the vending machine's stylesheet reused the
  animation name `vmPop` from the roll windows. Since then, every roll window
  on the duel page opened invisible. The vending machine's copy is now
  `vendPop`.

## Disarm, Tackle and Detain: Jason's rules (2026-11-29, not built yet)
Spaceship Architect had no rules for these (only a "Grapple" button the GM
resolved by hand), so Jason gave them from memory and answered questions.
- **All three:** only when both characters are on the **same hex**. Phases
  2.5 s Preparation / 2.5 s Execution / 3 s Recovery, shortened by the
  235-point rule with the same stats as Punch. Vector has no Wrestle skill:
  **Brawn** stands in for it.
- **Disarm** (needs **Thievery 2**): DEX + Disarm vs the target's REA + Dodge
  + the higher of Composure or Break Free, **+2**. Only a **critical**
  (double their total) works. Then you take their weapon **into your hands**.
- **Tackle** (needs **Brawn 2**): STR + Brawn vs the target's DEX + Composure
  (the usual stopwatch modifiers on Dodge apply).
  - Success: both characters are interrupted and both go **prone**.
  - Critical: only the target is interrupted and goes prone.
  - Critical fail: only the tackler goes prone.
  - After the Tackle lands, the target may spend **2 Poise** to cancel it.
  - **Prone:** −4 Defense against Melee attacks. You can still shoot
    from the ground (no Melee since 2026-12-22), but you can't move until you Stand Up (1 s).
- **Detain** (needs **Break Free 2**): DEX + Brawn vs the target's DEX +
  Dodge. If that succeeds, STR + Brawn vs the target's STR + Break Free.
  - If that also succeeds, neither character can do anything else.
  - Each time the target's Decision meter fills, the second contest is rolled
    again. The hold breaks the first time the holder loses.
  - The holder can **let go at any time** (a Release button).
  - Anyone else attacking the pair attacks both: neither can dodge, and the
    damage is split **25% to the holder, 75% to the held** character.
- Claude Code's calls (open for Jason):
  - Disarm only appears when the target is holding a weapon, so not in Naked
    Combat.
  - Starting a Detain interrupts the target's action.
  - Detain's rolls use the usual stopwatch modifiers on Dodge.
  - Ties follow the usual tie order.
  - Prone characters still dodge everything else normally.
  - A successful Disarm doesn't interrupt the target.

## Anticipation and Anticipation II (2026-11-29; first called "Fast thinker")
| Ability | Balls | Effect |
|---|---|---|
| Anticipation | REA 8: 1 · 9: 2 · 10: 4 + Awareness 3: 1 · 4: 2 · 5: 4 | The Decision meter starts filling as soon as you're in Recovery. |
| Anticipation II (needs Anticipation) | REA 12: 1 · 13: 2 · 14: 4 + Composure 4: 1 · 5: 2 · 6: 4 | It starts filling already in Execution (and keeps filling through Recovery). |
- Jason: "Your turn begins as soon as Recovery has ended and Decision has
  completed." The meter fills at its normal speed during those phases;
  when Recovery ends, Decision starts from there ("Anticipation! Decision
  already at 36%"), and a meter that's already full means the turn starts at
  once. Their slice of the Decision ring fills early so you can see it.
- Claude Code's calls: a Move doesn't fill it early (a Move already arrives
  with a full meter); an interrupt loses the early fill (Decision → 0% as
  usual); a Stagger pauses it like the rest of their stopwatch; waiting for
  an attack to resolve doesn't fill it.
- Name: Jason chose "Anticipation / II".

## Showstopper (2026-11-29; first called "Narrative Advantage")
- Balls: CHA 4: 1 · 5: 2 + Persuade 1: 2 · 2: 4.
- The GM judges how well the attacker narrated the attack and picks **×1.0
  to ×1.5** (Jason: steps of 0.1). It's its own damage multiplier with its
  own slam ("Showstopper ×1.4", history "×1.40 SHOWSTOPPER"). A burst halves
  it like the other multipliers.
- Jason asked whether defense is rolled second: yes (To-Hit, then the Dodge
  window, then damage). So when the GM rolls an NPC's Dodge, the slider is
  in that Dodge window (GM's screen only). When there's no GM Dodge window
  (a player's character defends on their own device, or a rocket), the GM
  gets a small "Showstopper" popup right before the damage roll.
- Name: Jason chose "Showstopper".

## Skill levels under the Attributes (2026-11-29)
- Jason: "I don't see skill levels in the side panels. I think these should
  show below attributes." The Attributes tab now lists every Skill a
  character has, with its level, below the Attribute cards: grouped by the
  governing Attribute and in its colour (hover for the Skill's description).
  This is for the GM's view, Explore Features and fights. A player on their
  own sheet still gets the XP list (buy a level, learn a new Skill).
- Jason: "Yes, Stats." The tab is now **Stats** (sheet title "… · stats"),
  and the help texts say "the Stats tab". The phones' single closed-sheet
  tab still reads "Character"; the printed sheet's Attributes panel keeps
  its name.

## Huge dice pools stay crowded on purpose (2026-11-29)
- Jason, after a 22-die Combat Rifle burst spilled dice over the title and off
  the tray: "leave it. I love how the dice get so crowded that it's hard to
  tell what's even happening." Don't cap, shrink or summarise big pools in
  the 3D roller. The 3-Round Burst also keeps one full damage show per hit
  (armor-blocked hits included).

## Rocket Launcher uses Ordnance (2026-11-28)
- Jason: "Ordnance should be used for the Rocket Launcher, not Firearms."
  Its To-Hit adds Ordnance (history: "ORD"), and Ordnance speeds up its
  Preparation and Execution in the 235-point rule, where Firearms did. Every
  window and the Abilities tab name the weapon's own Skill. Ordnance's text
  now says it fires the Rocket Launcher. Pistols and the Combat Rifle still
  use Firearms.
- Broken Vessel Shot already left rockets out.

## Damage dice Abilities (2026-11-28, approved and built)
Approved in the "Damage Dice Abilities" sheet. Balls cap at 8 (Jason).
| Ability | Balls | Needs | Effect |
|---|---|---|---|
| Carnage | DEX 6: 1 · 8: 2 · 10: 4 · 12+: 8 | | +1 weapon damage die per 5 points the To-Hit beats the Dodge (Jason: "5 points"). Size of the weapon's biggest die. A rocket counts how far it beat the number it needed. |
| Shrapnel | Ordnance 4: 1 · 5: 2 · 6: 4 · 7+: 8 | any Dice Explosions! | Each die that exploded on the To-Hit adds 1 weapon damage die. |
| Shatterpoint | Mathematics 4: 1 · 5: 2 · 6: 4 · 7+: 8 | any Die Fusion | Each fused pair on the To-Hit adds 1d20 (Jason: "D20 is good"). |
| Melee Weapon Mastery | Melee 4: 1 · 5: 2 · 6: 4 · 7+: 8 | | Melee damage dice (blades, Punch's STR dice) one size bigger, never past d12 (Jason: "Avoid having D20's the max. Rank 1 only."). |
| Firearms Weapon Mastery | Firearms 4: 1 · 5: 2 · 6: 4 · 7+: 8 | | The same for guns, not the Rocket Launcher. No Ordnance version (Jason: the Rocket Launcher "is not supposed to scale as hard"). |
| Brutal Dice | STR 8: 1 · 10: 2 · 12: 4 · 14+: 8 | STR Die Fusion or STR Dice Explosions! | Damage dice explode (into the damage) and fuse; a fused pair counts double, 5 + 5 → 20 (Jason: "Double is good"). |
| Critical Cascade | CHA 6: 1 · 8: 2 · 10: 4 · 12+: 8 | | A critical rolls twice as many damage dice, added ones included (Jason: "Rolling double damage dice is good"). |
- Order: the weapon's dice → Weapon Mastery → + Carnage, Shrapnel (the
  weapon's biggest die after Mastery), Shatterpoint d20s → Critical Cascade
  doubles → the roll (Brutal Dice explodes and fuses) → the multipliers.
  The dice are set when the attacker presses Roll for Me on the damage, and
  the history lists where each came from.
- Claude Code's calls (open for Jason):
  - Brutal Dice explosions follow the normal chain, so a d12 on 12 sprouts a
    d20 (Weapon Mastery's d12 cap is about Mastery only).
  - Carnage works for rockets as written in the sheet.
- Live test: OP Johnson maxed, with Sprint, Momentum, Mega-Power (9 Exertion)
  and these Abilities, slashed John: 18d12 (Mastery 2d12, Carnage +6d12,
  Shrapnel +1d12, all doubled), with 7 Brutal fusions and an explosion, came
  to 200 on the dice → **309,375 damage**.

## Sprint (2026-11-28)
| Balls | Effect |
|---|---|
| Athletics 3: 1 · 4: 2 · 5: 4 · 6+: 8 | A **Sprint** button next to Move: a 2 s Preparation (run-up), then travel at ×1.8 Move Speed, no Recovery. |
- Jason's answers:
  - **Dodge +2 only while actually running**, during the sprint's Execution.
    It shows in the Dodge roll ("SPRINT +2"/"SPR") and in the attack
    windows' "vs Dodge" lines.
  - **The coast:** during the Recovery of the very next action after a Sprint
    (e.g. a Punch), the character keeps going the way they were running at
    their **normal Move Speed**. Walls, closed doors and the arena edge stop
    them. On the map they keep walking, and the history says "keeps running
    (Sprint)" and "stops at a wall/door/the edge".
- Claude Code's calls (open for Jason):
  - A Move or Sprint as the next action uses the coast up (a Move has no
    Recovery). A stopped or interrupted Sprint still leaves the coast for
    the next action, in the direction they were heading.
  - Other characters and high ground don't stop the coast (Jason picked
    walls and the edge only), so a coast can carry someone up a level.
  - A Sprint counts as a Move for Momentum Attack.
  - A Stagger also pauses the coast (it stops their stopwatch).
- Tested live: Sprint 3.5 hexes (2 s run-up + 2.89 s at Move Speed 2), then
  a Punch; during its 1 s Recovery John kept going 2/3 of a hex.

## Momentum Attack (2026-11-28)
| Requires | Balls | Effect |
|---|---|---|
| Athletics 3+ | DEX 6: 1 · 8: 2 · 10: 4 · 12: 8 · 14+: 16 | ×1.25 damage for each hex of run-up before a Melee attack (Punch or Slash); capped at Move Speed hexes. |
- Jason's answers: it **adds up**: ×(1 + 0.25 per hex), so 4 hexes = ×2 and
  13 hexes = ×4.25. It counts only when the **very last action was a Move**:
  Move, then Punch or Slash next. Any other action in between loses it.
- The hexes counted are the hexes the Move actually entered (step by step,
  so going diagonally or around walls counts real hexes). A Move that's
  stopped or interrupted counts the hexes covered so far.
- Its own slam in the damage show: yellow, "Momentum (3 hexes) ×1.75". The
  history notes it when the attack is chosen and in the damage maths
  ("×1.75 MOMENTUM (3 hex)").
- Claude Code's call: being blown back by a rocket isn't a run-up (no
  momentum).

## Stagger and Poise Under Pressure (2026-11-28)
| Ability | Balls | Effect |
|---|---|---|
| Stagger | DEX 4: 1 · 6: 2 · 8: 4 · 10: 8 · 12: 16 | Your critical Melee hits (Punch or Katana) stop the target's stopwatch, or Decision meter, for 2 s of combat time. |
| Poise Under Pressure | Composure 2: 1 · 3: 4 · 4: 8 · 5: 16 | 1 Poise point per 2 levels of Composure. Spend one to ignore a Stagger or an interrupt, or after a failed Dodge to cancel the damage multiplier of your stopwatch phase (×1.5 Preparation/Execution, ×2 Recovery). |
- Jason's answers: Poise points are full again every fight (Begin Combat and
  Reset Combat). The game asks each time with a small prompt that waits for
  the target: "Spend 1 Poise" / "Keep my Poise". The name has "Poise" in it
  because Composure is the Skill.
- Claude Code's calls (open for Jason):
  - A second Stagger while one is still running adds 2 s more (it stacks).
  - Interrupted *and* Staggered: the interrupt happens first (Decision → 0%),
    then the Decision meter stands still for 2 s. Each costs 1 Poise point
    to ignore; the prompt has a tick box for each.
  - "Actions that interrupt your action" = a hit that reaches HP while
    you're in Preparation or Execution. Rocket blasts don't offer Poise yet
    (one roll hits several people); a Command Window that runs out isn't
    something Poise stops.
- On the map: spinning stars and "STAGGERED" over the target for the 2 s.

## The Poise Skill is gone; Composure takes its place (2026-11-28)
- Jason: "Composure is the skill name. Poise is the points name." … "If there
  is a Poise skill, remove it."
- Recovery's 235-point rule now uses **REA + Composure** (was REA + Poise),
  for Punch, guns and every action that had Poise. Composure stays in the
  DEX family, so as a starting Skill it reveals DEX (Poise revealed REA).
  The REA family is now Dodge and Vehicles. There are 35 Skills.
- Saved characters (files and the GM's saved party): Poise levels are
  **added** to Composure (Jason's choice), and a starting Skill of Poise
  becomes Composure.
- Composure's text: "Steady hands and balance under pressure. Shortens
  Recovery."

## Ability choice as cards (2026-11-28)
- Jason: "I'd like it to look a bit more like Mega-Bonk, or Vampire Hunters,
  with three 'Cards' that show an icon and explain the basic rules of the
  ability." The Milestone screen now deals three cards side by side (stacked
  on phones). Each card has a tag (e.g. "STR Attribute", "Firearms Skill"),
  an icon, the name, and three short rule lines, in the Attribute's colour.
  The XP choice sits below. Icons are simple line drawings, one per kind of
  Ability (`ui/abilityicons.js`).

## Dice fade without the milky flash (2026-11-28)
- Jason: "as the die settles, the background lines fade out, but then they
  fade in". At the end of each roll the dice faded from fully solid, not
  from their own see-through glass (0.22). So the glass turned milky for a
  moment and hid the lines behind it. Each part of a die now fades from its
  own opacity. (dice-roller.js: small change, same look otherwise.)
- Jason: "The intent is that it looks like 'glass' as it's being rolled, but
  as it settles, the lines you normally wouldn't be able to see if it were
  solid would vanish." The milky flash had been doing that by accident.
  Now, once a die settles, an invisible solid copy of its body hides the
  lines on its far side. They stay hidden while it turns face-up and fades.
  While rolling it's still see-through glass. This works for every die shape.
  - Mastery! also makes Punch damage bigger (it rolls the STR dice) and
    the PER dice Aim adds. Weapon damage dice aren't Attribute dice, so they
    don't change.
  - Mastery! doesn't change the Rating (the Rating still comes from the
    bought dice).
- Works in fights (To-Hit and Dodge, including "Enter Physical Dice", which
  asks for the exploded dice too) and in GM-prompted checks. The GM's computer
  replays a phone's throws to check them. Each explosion and fusion is
  written in the history.
- Ability cards on the Abilities tab use their Attribute's colour. Old
  placeholder "Ability 1" picks stay as they are (no effect).

## Mech (2026-11-29, built)
Jason's notes plus his answers. Something you "wear" that replaces your
combat options.
- **Getting one:** Mechs have their own character icons. Equip one before a
  fight, or the GM places one as a set piece in the arena. Bought from Cart
  Mart or placed by the GM. **Anyone** can climb into an empty Mech.
- **Enter Mech / Exit Mech:** 3/3/3 s each.
- **Board:** 1 hex, but it fills the whole hex (drawn a bit bigger than the
  hex). No one else can stand on its hex.
- **Pilot at 0 HP:** stays inside; the Mech just stops.
- **Armor:** in front of the pilot's own armor, in the listed order:
  T25 ×10, S100 ×1, T100 ×1, S50 ×10, S25 ×30 (T = △ Shield, S = □ Shell).
  When it's all broken, hits go to the pilot's worn armor, then HP.
- **Can't Dodge.** Attacks on it roll To-Hit vs **10 + the pilot's
  Ordnance**.
- **Move Speed 1** while inside.
- **Only Mech actions** (plus Move, Hold, Exit Mech). Every Mech weapon uses
  **Ordnance** (To-Hit and phase speed). Damage is still ×PER (guns, rockets)
  or ×STR (sword).
- **Speed:** on Mech actions only (not Enter/Exit), the pilot keeps only ¼
  of their 235-point phase reduction.
- **Electric damage** (no sources yet; build the rule): against a Mech ×2
  damage and a 2 s Stagger (Poise can ignore it as normal).
- **Triple Rockets:** 3/2/1 s, range 7, one To-Hit (adds Ordnance) vs 6. Each of
  3 rockets lands on a random hex 0–3 from the target hex; a failed To-Hit
  first moves the target hex to a random one 2–4 away. Each rocket deals
  2d12 × PER ÷ 3: centre 100%, 1 hex 50% (pushed back 1 hex), nothing
  further. Blasts are separate, so overlaps stack. Rack of 3 volleys (9
  rockets); after a volley, 7 s later the next volley loads in the
  background (other actions allowed). The Mech carries 15 rockets, bought
  and loaded outside combat; it starts each fight with them.
- **Minigun:** 1–3 targets in a 60° cone in front, range 7, line of sight.
  2.5 s Prep, three 0.5 s Execution bursts, 3 s Recovery. To-Hit +1 for 3
  targets, +3 for 2, +5 for 1. No Aim. Each burst rolls its own To-Hit vs
  that target's Dodge; a hit lands 5 separate 1d6 × PER hits (each meets
  armor on its own). Bursts: 3 targets → one each; 2 targets → 1st, 2nd,
  1st; 1 target → all three. 10 rounds per burst, magazine 150. At 0, it
  reloads in the background for 60 s (no spare ammo needed).
- **Laser Sword:** 1.5/0.5/3.5 s (the Katana's), +5 To-Hit, reach 2 hexes,
  6d8 × STR, skips every △ Shield (□ Shells still block). Dash option: +3 s
  Prep, pick a hex up to 5 away and fly there, then pick a target within 2
  hexes of the landing; +4 To-Hit and double damage dice.
- **Rocket Feet:** a Move to a hex you pick: 3 s Prep, Move Speed 10, 3 s
  Recovery. Walls block it as normal.
- Name, Karma price and delivery: Claude Code to suggest.
- **Built** (Jason: "Yes, build it"). Engine `engine/combat.js` "Mechs"
  section, data in `config.js` (MECHS, MECH_WEAPONS, MECH_RULES), tests in
  `tests/mech.test.js`.
  - Cart Mart: **Titan Frame Mk I**, 25,000 Karma, 2 Weeks, colours Grey,
    Camo, Orange, Navy (category "Mechs"). **Mech Rockets (MRK)** 80 Karma
    each, 1 Day. Both are Claude Code's suggestions.
  - Equipment tab: a "Mech" slot ("Pilot" / "Park it"). The worn Mech is
    the one you start the next fight in. Mid-fight, use Enter/Exit Mech.
  - GM setup: a "🤖 Mech" tool parks an empty Mech on a hex (tap again to
    remove it). A fighter placed on it starts the fight inside it. Reset
    Combat puts GM Mechs back home, repaired and reloaded.
  - On the map: the Mech's sprite sheet replaces the pilot's (a bit bigger
    than the hex) and walks with the same frames. Jason: "Character icons
    must be ai generated art using a similar pixel ratio as those made for
    character icons. The mech icon you created sticks out too much." And:
    "mechs can't go prone so ignore that graphic in the sprite sheet."
    Then: "Don't copy the positioning of the humanoid characters, create a
    top-down mech graphic. Have the mech looks inspired by Armored Core."
    Claude Code has no AI image tool, so it painted an original top-down
    walker in code (`public/js/tools/mechsprite.js`): angular core, wedge
    head with a single visor slit, shoulder plates, the rocket pod on the
    left shoulder, a laser emitter on the left arm, the minigun on the
    right arm, back boosters, and reverse-joint legs whose toes step out
    front and back. It's rendered at the characters' 64 px a frame, one
    sheet per Cart Mart colour (`Titan-Frame-Mk-I-<Colour>-256x64.png`:
    standing, left step, right step, empty 4th cell). The Hugging Face or
    Adobe connectors would let Claude Code make AI art later.
  - The Minigun window sits low with no dark backdrop, so the map shows the
    60° cone at the ticked targets: green if they fit, pink if they don't.
  - Its armor shows on the ring like other armor.
  - "MECH UP!" / "OUT!" callouts. The Minigun fires 10 tracers a burst, the
    Laser Sword makes a cyan slash, and Triple Rockets weave on the way.
- Claude Code's calls (open for Jason):
  - **Minigun cone:** the Mech turns to aim, so it can shoot anyone in
    sight, as long as all its targets fit inside one 60° cone (no two more
    than 60° apart). The other reading, "only what's already in front of
    it", would leave the Minigun unable to fire at anyone behind.
  - **Range 7** (Minigun, Triple Rockets) works like every other gun:
    −1 To-Hit per 7 hexes between. It is not a maximum range.
  - Enter/Exit phases are shortened by DEX + Vehicles (Preparation,
    Execution) and REA + Composure (Recovery). The pilot climbs in or out
    when Execution ends.
  - Mech weapon phases: DEX/PER (STR for the sword) + Ordnance, Recovery
    REA + Composure, at ¼ strength.
  - Rocket Feet: like a Move, the Decision meter is full once its 3 s
    Recovery ends.
  - A Mech is too heavy to be blown back by blasts. A blast's push, a
    Sprint coast and a Sidestep stop at a Mech's hex.
  - Moves can pass through a Mech's hex; they just can't stop there.
  - Empty Mechs can't be targeted, and blasts don't hurt them.
  - Weapon Mastery doesn't apply to Mech weapons (they use Ordnance).
    Carnage, Critical Cascade etc. do.
  - Attacks on a Mech: To-Hit ≥ 10 + Ordnance hits; double that is a
    critical; half or less is a critical fail. The pilot's phase still
    multiplies damage, and Poise works as usual.
  - Triple Rockets: each rocket explodes on its own and gets its own
    damage roll (three damage windows per volley).
  - Mech Rockets load from the pilot's MRK ammo at Begin Combat. A Mech
    bought from Cart Mart arrives with 15. Its broken armor stays broken,
    like other armor.

## Weapon proposals: Jason's first notes (2026-11-29, sheet only, not built)
Sheet: https://claude.ai/artifact/9KRbHFhCnUoHFcdeUi61St (revision 16).
- **Sniper rifles** (Jason): To-Hit "almost always in the low negatives,
  at least -2 but sometimes as low as -20", made up by big Aim bonuses and
  a per-gun flat bonus for firing prone. His example, the **Heavy Top
  Sniper**: SNP, To-Hit −20, Range 30 (minimum 5), Aim +4, 4d10, Mag 6,
  6/0.5/5 s, two hands (back strap), reload ×1, firing prone +5, and a
  **Tripod** (only while prone, 0.5/1/0.5 s; void once you leave prone;
  afterwards +5 To-Hit on every shot). Karma TBD (5,000 suggested).
  The other nine rifles were redone to match (−2 to −12, Aim +3 to +5,
  minimum ranges, prone +1 to +5; the Thunderclap and Lance have a
  Tripod). The earlier "no Aim = always misses / left prone / −3 within 3"
  rule was dropped from the sheet.
- **On Fire** (Jason, from Spaceship Architect): a Fire Element weapon sets
  Intensity 1–5 = damage ÷ 10. Every 5 s, 1d10 per Intensity goes straight
  to Stability/Core, then Intensity −1 (−3 if prone), until 0. More fire
  keeps it going. Mech suits and some armor stop it going straight to
  Stability/Core. (Spaceship Architect's code keeps the higher Intensity on
  a new hit.) Fire weapons: Flare Pistol, Dragon's Breath, Incendiary
  grenade, new Flamethrower (new FUL fuel ammo).
- Jason: reuse the Mech mechanics in the new weapons where they make
  sense. Full Auto is now Minigun-style bursts; multi-target guns and cone
  weapons use the 60° cone; the Electro-Staff is Electric.
- Jason's answers (sheet revision 17):
  1. Minimum range is a To-Hit penalty "that gets worse as the target is
     closer"; for sniper rifles "a -5 modifier to characters too close".
     Jason then chose "Flat −5": −5 To-Hit against anyone closer than
     the rifle's minimum range, however close.
  2. The Tripod is a separate item (Accessories tab, 300 Karma
     suggested), attached to or taken off a sniper rifle out of combat.
  3. Fire Intensity adds together (max 5); the 5 s timer doesn't restart.
  4. Intensity = damage ÷ 10, rounded down.
  5. Sniper rifles leave you prone after firing (the Shortstop Bullpup is
     the exception, as its own special rule).
- **Point blank, built** (Jason: "a universal bonus for firearms. If a
  target is exactly 1 hex away, add a +2 to hit bonus"): +2 To-Hit for any
  gun that uses Firearms against a target exactly 1 hex away
  (`GUN_RULES.pointBlankToHit`, "POINT" in the roll maths and windows).
  Claude Code's calls: not the Rocket Launcher or Mech weapons (they use
  Ordnance), not the same hex, and the Bearkiller's fixed close-range
  To-Hit still replaces every modifier.

## Campaign files (2026-11-29, built)
Jason: "Spaceship Architect has a system where the GM can export campaign
data locally and load later on. We should add this asap."
- GM lobby → Settings → **Campaign**: "Save campaign to file" and "Load
  campaign from file…". One JSON file (`vector-campaign-<room>-<date>.vector-campaign.json`,
  engine `engine/campaignfile.js`) holds the party (every character with its
  room-only extras: waiting Milestone choices, Cart Mart orders, Prime,
  Custom Strikes...), the play clock (saved paused), the Milestone count,
  the NPC library and the Command Window bonus.
- Loading asks first (it shows the file's party, session and Milestones),
  then replaces this room's party, clock and Milestones. Players get their
  characters back when they join from the same device (characters are kept
  by each device's player id).
- Characters are rebuilt by the same safety check as character files.
- Found and fixed while building it: character files dropped Mechs. They now
  keep the Mech item (armor with broken points, rockets) and which Mech is
  worn.

## Auto-roll (2026-11-29, built)
Jason: "An auto-roll / skip unless I have a choice is a great idea. It's
okay for combat to feel slow if the fights end fast." ... "The auto-roll
should be tucked away in Player Settings as a toggle."
- Fight screen ⚙ Settings → **Auto-roll** (off by default, saved per
  device; `ui/autoroll.js`). With it on, the To-Hit, Dodge and damage
  windows of the fighters this device plays are skipped and the dice roll
  on their own, spending no Exertion.
- A window still opens when there's a real choice: Exertion left to spend
  (To-Hit, Dodge), a damage power-up with Exertion to feed it, the GM's
  Showstopper slider, Poise, Sidestep, and a Reverence reroll.
- Claude Code's call (open for Jason): having Exertion counts as a choice,
  so characters with Exertion still see their To-Hit and Dodge windows.

## main.js split into smaller files (2026-11-29)
Jason: "Go ahead and do all that in your suggested order" (campaign file,
auto-roll, then tidying the code). main.js went from ~4,100 lines to
~2,150; eight sections moved word for word into `public/js/fight/` (see
CLAUDE.md). The game works the same: 235 tests pass, and every sheet tab,
action window, roll window, Mech window and Cart Mart were checked in the
browser.

## Starting weapons re-priced (2026-11-29)
Jason: "Can you adjust the Karma costs for the weapons already made as you
suggested?" To sit with the new weapon proposals: UltraLight Pistol 65 → 50,
UltraHeavy Pistol 225 → 280, Bearkiller 255 → 400, Katana Blade 300 → 350,
Combat Rifle 450 → 400. Unchanged: My First Glock 75, M2911 175, Rocket
Launcher 5,000. (Older prices above in this file are history.)

## End-game direction (2026-11-29, Jason; plans, nothing built)
- About 8 end-game "famous/infamous" weapons with Balatro-style multipliers
  on multipliers, insane prices, black market only (the Gambler's Revolver
  is the one exception, sold normally). Final bosses with insane Thresholds
  and dozens of △ Shields; inspiration Brotato and Expedition 33 ("every
  attack kills in one hit, and it all comes down to how many Shields").
- Gambler's Revolver (Jason's reading): each shot rolls 1d6; on a 6 that
  shot's PER multiplier is ×1.1. It doesn't stack. Then (Jason): "let's
  split the difference. A 6 gives x1.25" (it was weaker than a plain gun).
- Damage past the 1-quadrillion cap: Jason agrees to "e" numbers (1.2e45,
  Balatro-style): "Adding an e in the damage would be a memorable moment
  for players." To build with the first famous weapon.
- Black market: like Cart Mart but unlocked through roleplay; it should
  feel like the dark web, talking in code to a dealer who might be shady and
  cheat you out of your money. "Maybe the Black Market only uses Yomi (the
  normal currency)". Yomi is the game's normal currency; Cart Mart uses
  Karma for now.

## Explosions destroy walls (2026-11-29, Jason; sheet only, not built)
Jason: "If we are adding rules for the Door Kicker to destroy walls, let's
apply those rules to explosions as well." In the weapon sheet: wherever
something explodes, doors and wall sections on the edges of that hex are
destroyed (about one hex wide), until Reset Combat. Every blast counts
(Rocket Launcher, Homing Launcher, Triple Rockets, the Two-Way Grenade
Rifle's grenade, Frag, Impact, Sticky, Cluster, Concussion); not Flashbang,
Smoke or Incendiary. Jason: "Big blasts reach 1 out": blasts that reach 3
hexes (Rocket Launcher, Homing Launcher, Frag Grenade; Claude Code's
definition of "big") also break walls and doors around every hex 1 away.

## On Fire: Intensity and armor (2026-11-29, Jason)
- Intensity comes from the total damage rolled, before armor: "So if 41
  damage hit a triangle, the target would still take 4D10 5 seconds later
  (applied to the triangle again if it wasn't shattered)".
- So each 5 s burn is a normal hit that meets armor first (a Shield that
  survived takes it again), then Stability/Core. This replaces "straight to
  Stability/Core"; Mech armor now takes the burn simply by being armor.
- Also agreed: the Tranquilizer dart deals 1d4 (not × PER) and only
  sedates if that damage gets through armor; Mechs are immune.

## For later: attachments (Jason, 2026-11-29)
"Note for later: Create tripod, and designate what weapons can attach it.
Same for a silencer, which will need new audio for the gun sound."
- Tripod: an attachment item (Accessories tab in the weapon sheet); each
  weapon needs a list of which attachments it takes.
- Silencer: a new attachment; a silenced shot needs its own sound.

## Gun attachments (2026-11-29, Jason; sheet only, not built)
- "I don't want to go crazy with gun attachments. Maybe 4 max."
- The four: Tripod, Silencer, Scope and Extended Mag. Jason: Scope = "+3
  range, +1s prep time, +2 To-Hit"; Extended Mag "simply adds +50% mag no
  penalty". Guns that already have a scope can't take another, and guns
  whose magazine size balances their strengths can't take Extended Mags.
- The weapon sheet's Guns tab has an Attachments column for every gun;
  the Accessories tab has the four items (prices suggested: Tripod 300,
  Silencer 250, Scope 200, Extended Mag 150) and the six guns already in
  the game. Claude Code's call: sniper rifles count as already scoped.
- Jason: "The hushpuppy and whisper can remain, just don't allow a silencer
  to be attached. Silencers should reduce range by 1." So the attachment
  costs −1 range; built-in silencers don't.

## Throwing grenades (2026-11-29, Jason's answers; sheet only, not built)
- Range: STR Rating + Athletics hexes. Prone: half range and −2 To-Hit.
- To-Hit: DEX + Athletics vs 6, +1 for every 2 hexes thrown. Make it and
  it lands on the hex; a miss drifts 1 hex (2 if missed by 4+). Jason:
  "Doubling the number lands exactly but does not count as a critical."
- It arcs over characters and up to 1 level of high ground, but walls and
  closed doors block it (it needs a line of sight).
- Any number of grenades can be carried and thrown (no belt slots).
- Throw Back: anyone on the grenade's hex or next to it, with a full
  Decision meter; half range, same To-Hit and drift. The fuse keeps running.
- Kept from the earlier proposal: 5 s fuse from pulling the pin, cooking
  0–4.5 s, a drop at your feet if held too long or interrupted, 1.5/0.5/1.5 s.
- Claude Code's suggestions to confirm when built: the phases shorten with
  DEX + Athletics, STR + Athletics and REA + Composure; ~0.25 s flight per
  hex; Throw Back takes 1 s Preparation.

## Jason's weapon review, final pass (2026-11-29; sheet only, not built)
Jason's own edits (sheet revision 74), then his answers:
- Monomolecular Wire → **Pyroclastic Katana** (4d12, Fire Element). It
  ignores only □ Shell armor ("Revise this so it only ignores Shell
  armor"); "The fire damage does not ignore shields". Anyone hit: −2
  To-Hit for the rest of the fight, once (no stacking). +2 to your defense
  rolls only while you hold it.
- Rocket Hammer 4d20. Machete: criticals ×1.5 extra, Disarm against you −5.
- Bullwhip: 3d6, double at exactly 3 hexes, +10 per 6 rolled, half damage
  to Shields (halved before the Threshold check). Price 150 ("On paper it
  looks good but in practice it will be sloppy").
- Riot Shield: a front-only △ Shield (Threshold 35); when it breaks the
  weapon is broken until repaired.
- **Repairs** (Jason: "as simple as possible"): pay 25% of the item's price
  and click Repair; a Cart Mart drone takes it instantly and a new one
  arrives from Cart Mart as if just bought.
- Spear: can be thrown at a person (grenade throw rules, To-Hit vs Dodge,
  normal 2d8 × STR). It lands on their hex with its own graphic on the
  map; anyone on that hex (enemies too) can "Grab Spear" (1 s).
- Flashbang: interrupts like a normal interrupt (Preparation/Execution).
- Sticky Bomb: throwing it back needs REA + Awareness vs 16 and costs 0.5 s.
- Prototype Railgun: blows a hole in every wall along its line ("Lets go
  crazy and all in the line").

## Armor piercing = Shells only (2026-11-29, Jason)
"Yes, let's have these ignore shell armor only": the Prototype Railgun,
Anti-Materiel .50, Thunderclap .50 and Lance Rail Sniper now ignore □ Shell
armor only; △ Shields still stop them (like the Pyroclastic Katana). The
Mech's Laser Sword (built) still works the other way round: it skips
Shields and Shells block it.

## Armor piercing, final rule (2026-11-29, Jason)
Replaces "ignores Shells only". Jason: "The first hit goes against 1 shell,
and the remaining damage goes to Stability/Core." Answers: a piercing hit
meets only the FIRST intact armor piece. A □ Shell absorbs it below its
Threshold; at or above it breaks and everything left goes straight to
Stability/Core, skipping the rest of the armor. A △ Shield works as usual
(Shields still protect). Applies to all five: Prototype Railgun,
Anti-Materiel .50, Thunderclap .50, Lance Rail Sniper, Pyroclastic Katana.

## Armor-Piercing Rounds (2026-11-29, Jason; sheet only)
"Let's also have armor piercing rounds on the black market. Can be used
for non-shotgun/rocket ammo. Applies this rule to any weapon. Rounds are
very expensive." In the weapon sheet's Ammo tab: one AP kind per ammo
type (PST, REV, SMG, RFL, HNT, HVY, SNP), black market only (Yomi).
Jason: "Ammo should cost 10x, and you get half (or less) rounds. These
should be very expensive." So a box is 10× the normal box's price with
half its rounds (rounded down): 20× the price per round. Claude Code's calls: a magazine holds
one kind at a time (chosen when you Reload); not Fuel, Mech Rockets or
grenades either.

## Cart Mart weapon lottery (2026-11-29, Jason; design only, not built)
- Every weapon has a Tier (by Karma: up to 200 / 600 / 2,000 / more), a
  Strange flag (oddball weapons are rarer) and lottery balls, like Abilities.
- **Cart Mart standard weapons** (Jason): 7 starters on sale from session 1,
  "very basic (no crazy rules at all)": M2911, UltraLight Pistol,
  UltraHeavy Pistol, Katana Blade, Combat Rifle (all in the game already),
  plus Compact PDW (SMG; its 3-Round Burst already exists) and Varmint Rifle
  (a weak hunting rifle, no special rule), and a new **Combat Shotgun**
  (Jason: "We will need a shotgun ... lets make one"): 250 Karma, SHL, To-Hit
  +1, spread table only, 8-shell box magazine, 2.5/1/2 s, two hands, reload
  ×1. Jason also added **My First Glock** ("should be a starter weapon too. I'm okay if there's more than 5"). That makes 9 standard weapons. Not the Rust Bucket: "This is a
  future-sci-fi game ... it would give a bad first impression." Bearkiller
  and Rocket Launcher move into the lottery.
- Each Milestone: one random weapon joins Cart Mart with a little "NEW"
  sticker. Every other Milestone, one extra "forced" weapon fills a gap:
  a type with nothing in the shop yet (not grenades/rockets), otherwise the
  type with the fewest weapons. Jason plans an Ability that draws 2
  weapons per Milestone instead of 1.
- Balls: Tier 1 starts at 25 (strange 16), −1 per Milestone, −2 after
  Milestone 4, minimum 1 ("I'm okay with tier 1 weapons slowly getting
  weird with time"). Tier 2 opens at Milestone 3, Tier 3 at 6, Tier 4 at
  9: a normal weapon gets 1 ball then +1 per Milestone (max 16); a strange
  one gets its first ball one Milestone later, then +1 every other
  Milestone (max 8). Rejected: −3 balls per same-type weapon in the shop.
- The weapon sheet's Shop Ranking tab lists all weapons with tier (worked
  out from Karma), Strange flag and starters, plus a type × tier grid.
- To even out the types (Jason): re-priced Phantom 1,900, Nightjar 1,700,
  Marker Spotter 550, Hand Cannon 600, Sprayer Mini-SMG 180, Brush Gun 180;
  added Tier 4 Sovereign Auto-Mag, Tempest SMG, Cerberus Triple-Barrel,
  Thunder Maul and Masterwork Nodachi. The black market's end-game weapons
  fill the remaining Tier 4 gaps. **Remind Jason of the gaps (revolver,
  hunting rifle, grenade at Tier 4, and the rest) when we design black
  market weapons.**

## Working rules for Claude Code
- Store all work in `Claude Code Vector 2027/`. Do not modify files elsewhere.
- `Vector 2027/` is Codex's workspace: reading it to compare is allowed
  (Jason, 2026-11-28); never modify it.

## Adding the weapons to Cart Mart: the three phases (2026-11-29)

Jason suggested: Phase 1 simple Tier 1, Phase 2 simple Tier 2+, Phase 3 the
strange weapons, then "I'll let you decide the best way to go about all this.
I would like the Explore Features Cart Mart to show all the weapons."

Claude's plan (split by how much new code a weapon needs, not by price: a
simple weapon is just numbers, so a Tier 4 simple gun costs the same work as a
Tier 1 one):

- **Phase 1: the shop machinery, the 9 standard weapons and every simple
  ("Boring") weapon at any tier.** Weapon type, tier from Karma and the Strange
  flag on every weapon; the weapon lottery in a campaign's Cart Mart (balls,
  forced gap-filler, "NEW" sticker); the shared basics those guns need (the
  shotgun spread table, the sniper pattern with prone and the −5 too-close,
  one-round reloads, jams; Full Auto and 3-Round Burst already exist); item art
  and gun sounds for each.
- **Phase 2: the shared rules ("Other").** Each rule is built once, then every
  weapon that uses it comes along: Akimbo, Both Barrels, Ambush shot, On Fire,
  Held Aim, knockdown and recoil, line attacks, armor piercing and AP rounds,
  grenades and throwing, walls broken by explosions, attachments (Tripod,
  Silencer with its new audio, Scope, Extended Mag).
- **Phase 3: the one-off Strange rules and the Really powerful headliners**
  (Gambler's Revolver, Ricochet Special, Tranquilizer, Takedown, Marker Spotter,
  Homing Launcher, the deployable turret, the strange melee weapons...). The
  Exo Autocannon waits until an exo-suit exists.

The lottery only draws from weapons that are built, so a campaign can start
after Phase 1 and later weapons join the pool as they're finished. **Explore
Features' Cart Mart shows every built weapon** (no lottery there).

## Standard-Issue Knife replaces the Katana as a standard weapon (2026-11-29)

Jason: "I changed my mind on the Katana. Let's have a basic knife instead. The
Katana is too good for session 1." New **Standard-Issue Knife** (Jason picked the name): 40 Karma, To-Hit +1,
reach 1, 1d6 × STR, one hand, 1 / 0.5 / 1.5 s, its own sheath, no special rule
(Boring). The Katana Blade moves into the lottery (Tier 2). The standard
weapons are still 9: UltraLight Pistol, My First Glock, M2911, UltraHeavy
Pistol, Standard-Issue Knife, Combat Rifle, Compact PDW, Varmint Rifle, Combat Shotgun.

## Phase 1 built: the weapon lottery and the simple weapons (2026-11-29)

Jason: "Yes, start Phase 1."
- **Weapon lottery** (`engine/weaponlottery.js`), exactly the rules in
  "Cart Mart weapon lottery" above: tiers by price, balls, one random weapon
  per Milestone plus a forced gap-filler every other Milestone (a tie between
  equally empty types is settled at random). Only built weapons are in the
  draw. The GM's computer keeps one stock per room
  (`vector.weaponStock.<room>`), saved in campaign files (`weaponStock`; older
  files start with the standard weapons). "Milestone Complete!" draws, tells
  the GM which weapons joined, and messages the players "🛒 New at Cart Mart:
  …". Players' Cart Mart only lists weapons in stock; the ones the latest
  Milestone added wear a yellow **NEW!** sticker; checkout refuses anything
  not in stock. **Explore Features' Cart Mart shows every weapon.**
- **New weapons (28):** the standard weapons Standard-Issue Knife, Compact
  PDW, Varmint Rifle, Combat Shotgun, and every simple ("Boring") weapon:
  Officer 9, Buzzsaw Machine Pistol, .38 Snub Nose, Moonclip Model,
  Seven-Shot Nagant, Sprayer Mini-SMG, Recoil-Free Kriss, Stubby Bullpup,
  Brrrt-2000 Knockoff, Pump Shotgun, Sawed-Off, Slug Gun, Lever-Action
  Shotgun, Service Bolt-Action, Battle Rifle, Carbine, Bullpup Rifle, Brush
  Gun Lever Rifle, Rust Bucket, Hunting Rifle .30-06, Lever-Action .45-70,
  Longbow Sniper, Old Faithful, Machete. Numbers are the sheet's. New ammo
  boxes from the Ammo tab: REV 12 for 6, SMG 50 for 10, SHL 12 for 8, HNT 10
  for 12, SNP 5 for 20.
- **Shared rules built:** shotgun spread (dice and To-Hit by distance, no
  range penalty); sniper rifles' flat −5 inside the minimum range, their
  prone bonus, and being left prone after firing; **Full Auto for people**
  (the Minigun's bursts: each burst its own To-Hit, no Aim, rounds per burst,
  Recovery ×3 except the Kriss); **jams** (Brrrt: any 1 among the kept To-Hit
  dice; Rust Bucket: both kept dice 1; the shot still goes off, the gun is
  stuck, any Full Auto bursts left are lost, and a Reload clears it, with a
  "JAMMED!" callout).
- Claude Code's calls: the Pump Shotgun's "+1 s Recovery per shot" is baked
  into its Recovery (3.5 s). Revolvers and lever guns that load one round at
  a time just take their full reload time (×5, ×7); stopping part-way isn't
  built. Gunshots now sound different for pistols, SMGs, rifles, shotguns
  and sniper rifles. The Cart Mart pictures are drawn in code (one long-gun
  drawing with options, a revolver, a blade).
- **Left for later:** Brass Knuckles (they change the Punch itself, so they
  need an "unarmed weapon" slot: Phase 2). The Machete's −5 against Disarm
  waits for Disarm. The Moonclip's "reloading needs your other hand free" isn't
  enforced. The Bullpup Rifle's "no penalty on your own hex" does nothing
  yet: guns have no same-hex penalty (question for Jason).

## Same hex: −1 To-Hit for firearms (2026-11-29, Jason)
Jason: "Let's have a minor -1 to hit with firearms on same hex." Every gun
that uses Firearms gets −1 against someone on your own hex
(`GUN_RULES.sameHexToHit`), shown as "same hex". Not the Rocket Launcher or
Mech weapons (Ordnance). The Bullpup Rifle's Compact rule skips it.

## Phase 2 so far: shared weapon rules (2026-11-29, built)

Jason: "Begin Phase 2." Built, each rule once, with every weapon that uses it:
- **On Fire** (`FIRE_RULES`, Design Notes): Intensity = the hit's damage
  before armor ÷ 10 (at least 1, max 5); every 5 s 1d10 per Intensity meets
  armor then Stability/Core; then −1 (−3 prone); more fire adds without
  restarting the count. Flare Pistol, Dragon's Breath (a critical fail sets you
  On Fire at 2), Incendiary. Claude Code's call: a burn doesn't interrupt.
- **Suppressed (Ambush)**: no Dodge for someone whose Decision meter hasn't
  filled yet this fight. Hushpuppy, Whisper SMG (Full Auto; two in a row add
  3 s Recovery), Whisper Rifle (range penalty doubles past 8), Ghillie
  Stalker, Nightjar, and any gun with a Silencer.
- **Held Aim**: Aims carry to the next shot at the same target if you haven't
  moved. Marksman DMR, Rattler.
- **Both Barrels**: both rounds, the damage rolled twice (two hits). Pocket
  Derringer (−2), Coach Gun (same hex or 1 away), Safari Double Rifle.
- **Akimbo pairs**: both hip holsters, both hands, no Aim; every shot is a
  volley, each gun its own To-Hit. Officer 9 Akimbo Pair (2 shots), Micro Uzi
  Pair (6 bursts of 3, Claude Code's number of rounds per burst).
- **Knockback / knockdown / recoil / non-lethal**: .600 Nitro (push 1, a
  critical knocks prone, +2 s Preparation next action), Big Game .458 (a
  critical knocks prone, −2 Dodge until your next action), Beanbag Riot Gun
  (knocks prone, 1 Poise to stay up; can't take anyone below 1 Core), Hand
  Cannon (below STR 5 it knocks you prone). Elk Hunter's bipod (+3 prone or on
  high ground, −2 otherwise). Shortstop Bullpup (no minimum range, not left prone).
- **Grenades and throwing** (Design Notes rules): Throw Grenade (tap a hex;
  STR + Athletics range, DEX + Athletics vs 6 +1 per 2 hexes, prone half range
  and −2; a miss bounces 1-2 hexes), a 5 s fuse from the pin, cooking up to
  4.5 s, dropped at your feet if interrupted while holding it, Throw It Back
  (on or next to it, Decision full, 1 s Preparation, half range). Frag (blast
  3), Impact (no fuse; a critical fail lands it on your hex), Incendiary (On
  Fire; its hexes burn 10 s: anyone standing in one catches fire), Flashbang
  (Decision meters to 0, interrupts, −4 To-Hit 5 s), Cluster (4 bomblets within
  2 hexes), Concussion (push 2, prone). Grenades are in the weapon lottery
  (type Grenade). Smoke Grenade and Sticky Bomb (strange rules) wait for
  Phase 3. Claude Code's call: the Incendiary's "spreads to the next hex"
  isn't built; standing in a burning hex sets you on fire instead.
- **Explosions blow holes in walls** (Jason): every blast with force (rockets,
  Triple Rockets, Frag, Impact, Cluster bomblets, Concussion) opens the walls
  and doors around its hex; big blasts (Rocket Launcher, Frag) one hex
  further. Kept with the opened doors, so Reset Combat closes them again.
- **Gun attachments** (Accessories tab): Silencer 250 (−1 range, Suppressed,
  a new quiet "thwip" sound), Scope 200 (+3 range, +2 To-Hit, +1 s
  Preparation), Extended Mag 150 (+50% magazine), Tripod 300 (Set Up Tripod
  0.5/1/0.5 s while prone, +5 To-Hit until you stand). Bought at Cart Mart
  (always on sale), put on or taken off a gun from the Equipment tab between
  fights, 4 per gun, only where the Guns tab's Attachments column allows.
- 20 more weapons, an HVY ammo box (30 for 25), and pictures for everything.

**Still to do in Phase 2:** line attacks (Chicago Typewriter, Light Machine
Gun), cone weapons (Punt Gun, Flamethrower, the machine guns that split bursts),
armor piercing and AP rounds (the rounds wait for the black market), Brass
Knuckles, and the one-weapon rules that are close to shared (Fan the Hammer,
High Noon, revolvers stopping a reload part-way, Spin-Up, Deploy, Lucky).

## Phase 2, finished: the rest of the shared rules (2026-11-29, built)

Jason: "Keep going."
- **Armor piercing** (Design Notes, final rule): a piercing hit meets only
  the first intact armor piece; a Shell it breaks lets the rest go straight
  to Stability/Core; a Shield works as usual. Thunderclap .50, Lance Rail
  Sniper, Anti-Materiel .50. (Armor-Piercing Rounds wait for the black market.)
- **Shooting through walls**: Lance Rail Sniper and Anti-Materiel .50 see and
  shoot through walls. The Lance uses 2 rounds a shot. The Anti-Materiel fired
  standing throws you 1 hex back and prone.
- **Revolvers load one round at a time** (Design Notes): a Reload's time is
  only the share for the rounds that go in (two rounds of six: a third of the
  full ×5). The Moonclip Model reloads normally. Claude Code's call: "stop
  part-way" happens by itself, since you only pay for what's missing; there's
  no separate "load just 2" button.
- **Fan the Hammer** (Peacemaker): empty the cylinder, every round its own
  To-Hit at −4, no Aim, Recovery ×2. **High Noon** (Big Iron): drawing as part
  of the shot costs no time and gives +2 To-Hit.
- **Brass Knuckles** (50, in the lottery as Melee): carried in a pocket; every
  Punch die one size bigger (d4 → d6 → d8 → d10 → d12 → d20); still unarmed.
- **Suppressing Fire** (Chicago Typewriter 10 rounds, Light Machine Gun 12;
  the round counts are Claude Code's): everyone in the 3-hex line toward the
  target is shot at, each with their own To-Hit vs Dodge.
- **Split Full Auto** (Light Machine Gun): the 3 bursts go 1st, 2nd, 1st
  between two targets in one 60° cone (the Minigun's rule).
- **Bracing**: the Light Machine Gun is −4 To-Hit unless you're prone.
  **Heavy guns slow you** while carried: LMG −2, Drum Auto-Shotgun −1.
- More weapons: Peacemaker, Big Iron, Thunderclap .50, Lance Rail Sniper,
  Anti-Materiel .50, Squad Automatic (3-Round Burst and Full Auto), Elephant
  Cannon (always leaves you prone, 15 s reload), Chicago Typewriter, Light
  Machine Gun, Drum Auto-Shotgun. Tripods fit the LMG, Squad Automatic,
  Anti-Materiel, Thunderclap and Lance.
- Fixed: players on phones couldn't send Full Auto or Both Barrels.

**Left for Phase 3** (one-of-a-kind or "really powerful" rules): the cone
weapons (Punt Gun, Flamethrower: one roll against everyone in the cone),
Spin-Up (Lawnmower Minigun), Deploy (Mounted Heavy MG, Gatling Crank), Lucky
(Family Heirloom), Skyshot Flak (airburst at a hex), and every Strange weapon.

## Phase 3: the strange and really powerful weapons (2026-11-29, built)

Jason: "Start Phase 3." Every weapon on the sheet is now in the game except
two (below). New rules, with Claude Code's calls marked:
- **Batch A:** Heavy Top Sniper (Jason's: 5,000), Sovereign Auto-Mag (Double
  Tap: two shots a Fire Gun; −3 below DEX 6), Twin Fang (two shots), Tempest
  SMG (Walking Fire: each burst that hits gives the next +1; split 3; no Full
  Auto on your next action), Swarm Smart-SMG (split 3; −4 without Computers 2),
  Cerberus (three barrels at once, up close; prone below STR 6), The Last Word
  (the 6th round of a full cylinder +3d10), Gambler's Revolver (d6: 1 misfire,
  6 ×1.25), Lock-Step Smartgun (first 2 Aims free; double 1s lock it up),
  Featherweight Magnum (a critical fail breaks it), Family Heirloom (Lucky: a
  free "🍀 Lucky reroll" button once per fight), Masterwork Nodachi (reach 2,
  Iaido +3 and no draw time, −2 Dodge in its Recovery).
- **Repairs** (Design Notes): a 🔧 Repair button on anything broken (armor
  with broken points, a broken gun, a broken Riot Shield), between fights:
  25% of the price; the drone swaps it for a new one (normal delivery).
- **Batch B, melee:** Sledgehammer (Ground Pound: everyone on the target's
  hex, one roll; a critical knocks them prone), Spear (reach 2, −2 on your own
  hex), Chainsaw (Grinding 1-3 hits by the Dodge margin; 10 uses of fuel a
  fight; 5 s draw), Bullwhip (reach 3, ×2 at exactly 3 hexes, +10 per 6, half
  vs Shields), Twin Daggers (two stabs at −1, Backstab ×2 from behind),
  Riot Shield & Baton (+3 Dodge vs guns from the front, a front △ Shield 35
  that breaks the item until repaired), Electro-Staff (Stun 1 s / 3 s crit,
  Poise can ignore it; 8 charges then a 1d6 stick), Rocket Hammer (a 2-hex
  Momentum on every swing; burns a Rocket), Pyroclastic Katana (piercing,
  fire, −2 To-Hit on whoever it hits for the fight, +2 Dodge while held, a
  critical fail cuts you), Thunder Maul (Shockwave: half to everyone next to
  the target and a push; Electric; needs STR 8 to wield; −2 Move Speed).
  "One roll" attacks (Ground Pound, cones, the rail) roll To-Hit and damage
  once; each person rolls their own Dodge.
- **Batch C:** Punt Gun (cone 4 hexes) and Flamethrower (cone 3, fire; a
  critical hit on you hits the tank: On Fire 5), with the cone drawn on the
  map; new FUL fuel ammo (20 for 15); Prototype Railgun (everyone in its line,
  holes in every wall it crosses, 3 rounds a shot); Skyshot Flak Gun (Airburst
  at a hex, nothing within 2 hexes); Homing Launcher (tap a hex with a person:
  they Dodge at −4; a hit follows them at half speed); Door Kicker (Breach: a
  hex next to you, its walls and doors blown open).
- **Batch D:** Deploy / Pack Up (Mounted Heavy MG 10 s, Gatling Crank 5 s:
  fires only set up, no moving meanwhile; the Gatling's Recovery uses STR +
  Brawn), Lawnmower Minigun (Spin-Up: 0.5 s Preparation while you keep
  firing it; needs STR 6; Move Speed halved).
- **Batch E:** Tranquilizer (a dart through the armor: half-speed Decision
  meter 30 s; a second: asleep, out of the fight), Marker Spotter (tagged:
  the shooter's allies +2 for 10 s), Phantom (Claude Code's reading of
  "hasn't seen you": your first shot at someone more than 10 hexes away can't
  be Dodged), Gold-Plated Showpiece (everyone who sees you draw it: −1 Dodge
  against it), Dueling Pistol Pair (+3 against someone aiming or firing at
  you; both hips), Ricochet Special (Bank Shot at someone you can't see if a
  wall is within 2 hexes of both, −3; a critical fail hits you), Briefcase SMG
  and Takedown Rifle carried in a new **Bag** slot (Briefcase: its first shot
  of a fight can't be Dodged; Takedown: 6 s to assemble, done as its draw
  every time, Claude Code's simplification), LeMat (Grapeshot barrel once per
  load; Claude Code's call: it uses no Shotgun Shells), Smoke Grenade (no line
  of sight through its hexes for 20 s), Sticky Bomb (thrown at a person: To-Hit
  vs Dodge; stuck, it goes off 5 s later; to throw it back they first pass
  REA + Awareness vs 16, which the game rolls for them; a failed try costs
  0.5 s), throwing the Spear (it lands on their hex, marked 🔱; Grab Spear 1 s
  for anyone there; back with its owner at the next fight).

**Not built:** the Two-Way Grenade Rifle (question for Jason: what ammo and
price for its 40 mm grenades?) and the Exo Autocannon (needs an exo-suit).

## Two-Way Grenade Rifle (2026-11-29, built)
Jason asked Claude Code to pick the 40 mm grenades' price: **40 mm Grenades
(GL), a box of 3 for 150 Karma** (50 each: between a Frag Grenade's 120 for a
bigger blast and a Rocket's 250). The rifle fires normally (RFL); its
underbarrel launcher shows as **Fire Grenade**: tap a hex, To-Hit vs 6 like a
rocket, 2d10 × PER, blast 1 hex, and it blows holes in walls. One grenade
loaded; its reload is 10 s. The only weapon left unbuilt is the Exo
Autocannon (it needs an exo-suit).

## Story Console, Keywords, Quick Check, and checks reaching the GM (2026-11-29, built)

Jason: "I don't see the Script tab for the GM. Did we not add the Story Console
or Keywords yet? I'm also not seeing the quick prompt." The Workflow doc
(r11262026) asked for Spaceship Architect's Story Console "almost moved over
directly", the Campaign Timer, and Prompt/Give with quick check. These were
never built. Jason: SA's "switch" keywords are **not** coming to Vector.
- **Script tab** (GM lobby, after Party): the **Story Console**. Chapters
  (+ Chapter, Rename, Delete), **Write** (a text editor that saves as you type;
  Insert check / Insert Keyword builders) and **Run** (your notes with
  clickable chips). Checks are written `::PER + Awareness / 14::` (short or
  full Attribute name, optional Skill, optional Difficulty); Keywords
  `::Keyword:NAME::`. A chip sends to "All PCs" or one PC (Send to); sent chips
  get a ✓ and ask before sending twice. The story is saved per room and in
  campaign files.
- **Keywords**: a check with a reward. Whoever beats its Difficulty gets a
  private message (🔑) or a Give (XP, Karma, Reverence, Item, Award); failing
  gets nothing. Renaming a Keyword renames its chips.
- **Story files** (`.vector-story.json`): save a story's chapters and Keywords;
  loading one adds them to the current story (clashing Keyword names get " 2"
  and their chips follow).
- **Quick Check**: a floating 🎲 button on every GM tab opens a panel with an
  Everyone column and one per PC, up to 10 one-click checks each (their own
  Difficulty box, × to remove), plus Add button / Send now. Defaults:
  Awareness, Athletics, Self-Control, Persuade, Computers (SA's set in
  Vector's Skills). It lives in the GM lobby, where checks are run.
- **Checks reach the GM** (Jason: "it doesn't give the GM feedback on how the
  requested roll went"): a **Rolls** strip on every GM tab lists each requested
  check, rolling… or the total with ✓ success / ✗ failed (and "reward sent"),
  flashing when it arrives. Fixed a bug: a check on a hidden Attribute could
  reach the phone before the reveal, the phone rolled different dice, and the
  GM's screen silently threw the result away. The dice now travel with the
  check, and a roll that still doesn't match is kept (marked "unverified").
- Also fixed: the character wizard could take the same Skill twice (a double
  "Yes"), leaving Create greyed out with no explanation.
- Left out (Spaceship Architect only): ship credits, Minerals, Libraries,
  Reputation, Drama Cards, recharging items, and loading galaxies or shops
  from the script.

## Sheet info grows with INT (2026-11-29, Jason; built 2026-11-29)
Jason (made a new INT 1 character): "the vitals tab shows too much information
for a character of INT1 ... deal with this later."
- **Vitals tab at low INT:** no small grey explanation text, no Threshold or
  Core penalty boxes, no green summary text in each box's top right.
  - Threshold and Core text move into the HP section, shown only after it's
    clicked (the text fades out after 2 lines, hinting there's more).
  - Unlocks by INT: Move Speed text and Exertion at INT 3; Decision speed
    and Command Window at INT 4; all the HP text at INT 5.
- **Abilities tab** (its "Other actions" box; inside the code the tab is
  called "actions", fight/actionstab.js):
  - Only Move shows for a starting character, with its own stopwatch graphic.
  - Hold unlocks after the first Milestone, with its own unlock card.
  - The Abilities box doesn't show until the character has an Ability.
  - The Armor line doesn't show until they own armor.
  - Jason: "I don't think starting characters can wrestle/tackle." Tackle
    unlocks at Brawn 2, which a starting Skill gives; Jason had picked Brawn 2
    ("Oh you're right i picked Brawn 2"), so Tackle stays as it is.
- **Equipment tab:** a weapon slot doesn't show until something could go in it.
- **Skills:** hovering or clicking a Skill shows its definition and which owned
  Abilities it affects. Clicking it again offers a self-imposed check whose
  result goes to the GM automatically as an inbox notification.

How it was built (Jason's answers, 2026-11-29):
- The INT levels are `SHEET_REVEAL` in config.js. Below INT 5 the HP box
  shows the marks only; at INT 5 it shows "tap for more" and opens to the
  HP text, Threshold and Core penalty. The GM and Explore Features see
  everything ("GM sees all").
- Hold: "New PCs only." Characters made from now on start without Hold; the
  first Milestone unlocks it with a "HOLD UNLOCKED!" card. Older characters
  (and NPCs) keep it.
- Move: "Keep Punch, add Move." The Abilities tab starts with a Move card
  and its own stopwatch (one hex), next to Punch.
- Equipment: a holster slot shows only when it holds something or the
  character owns a weapon that fits it.
- Skills: tap a Skill (or hover on a computer) to see what it does and which
  of the character's Abilities use it. Tap it again for a self-check: the
  GM's computer sends the check back (so the dice are checked like any
  other), and the result goes to the GM's inbox and Rolls strip. A self-check
  on a Skill whose Attribute is still hidden is refused (it never reveals an
  Attribute). In Explore Features it's rolled on the spot.

## GM inbox (2026-11-29, Jason)
"I didn't see the GM had no inbox. That needs to be added. The GM can also
send and receive messages through it. Later on when we add rest, players
will be able to request a rest. That will add an inbox notification with
'approve/deny'. Approving it will auto-pass time."
- The GM lobby has an **Inbox** tab with a count of new items. It holds
  messages from players, the GM's own messages (also the ones sent from
  Prompt & Give), players' self-checks, and requests. Reply picks the
  sender. Saved per room on the GM's computer (not in campaign files).
- Players write to the GM from the inbox on their phone (top left), above
  Tutorial Notifications. GM messages are kept there too.
- Requests (approve / deny): the first one is Rest (below).

## Rest (2026-11-29, Jason)
- A small **Rest** button sits under the Exertion meter on the player's own
  Vitals tab. It opens "Rest for X hours?" with 1, 4, 6 or 8 hours, and the
  small text "Request will be sent to the GM for approval." The request goes
  to the GM's Inbox with Approve / Deny. Not during a fight.
- Unlocks at **Willpower 4** (Jason: "Willpower 4 unlocks.").
- When the GM approves, the time passes on the play clock and **every**
  player character rests (not only the one who asked). Other players'
  waiting rest requests count as answered (since 2026-12-24: only those for as long or shorter).
  - 1 hour: Exertion restored.
  - 4 hours: Exertion restored, +5 HP.
  - 6 hours: Exertion restored, + HP equal to the HTH Rating.
  - 8 hours: Exertion restored, HP full.
  - HP means Stability ○ and Core ✕ marks only (not armor). Core heals
    first, then Stability. Lost marks never heal on their own after a fight.
- Exertion box (Jason's correction): it shows as soon as the character has
  Exertion (it comes with Willpower), at any INT. INT 3 only adds its
  numbers and small text ("INT unlocks the metadata (small text)").
- **Max Exertion is now WIL ÷ 2, rounded down** (Jason: "Change to WIL ÷ 2").
  It was 1 + WIL ÷ 2 (Naked Combat.txt says "1, plus every 2 levels of
  Willpower"; that doc needs the same update). So WIL 1 = 0 (no Exertion
  yet), WIL 2 = 1, WIL 4 = 2, WIL 16 = 8 at most. Exertion and its
  EXERTION UNLOCKED card now arrive at WIL 2; the Willpower card says
  "Unlocks … at Willpower 2" until then. The Explore Features fighters start
  at Rating 1, so they have no Exertion unless their Rating is raised.
  Rules in engine/rest.js (REST_RULES).

## Energy and Energy II (2026-11-29, Jason)
Two universal Abilities; Jason renamed "Energy 1" to "Energy".
| Ability | Balls | Effect |
|---|---|---|
| Energy | WIL 4: 1 · 5: 2 · 6: 4 · 7: 8 + Self-Control 1: 1 + Athletics 1: 1 + Brawn 1: 1 | +1 Max Exertion |
| Energy II (needs Energy) | WIL 5: 1 · 6: 2 · 7: 4 · 8: 8 + Self-Control 2: 1 + Athletics 2: 1 + Brawn 2: 1 | +1 Max Exertion |
- The ball tables keep their top value above the last level listed (WIL 9
  still gives Energy II its 8 balls), like every other Ability.
- The new point can be used at once (it doesn't wait for a rest).
- Neither is in the draw until the character has found Willpower (Jason:
  "Wait for Willpower"), even with the Skills that give it balls.
- Abilities with levels use Roman numerals (Jason, 2026-11-29): Energy II,
  like Quick Aim I–V and Anticipation II. The first level of Energy and
  Anticipation has no numeral.

## A fresh character's sheet (2026-11-29, Jason)
- **Stats tab:** nothing about spending shows until the character has XP:
  no "XP to spend" bar, no "Learn a new Skill…", no "+" next to the dice,
  no XP prices under the dice, no "+1 · XP" button on Skills.
- **Equipment tab:** the Wearing slots wait until the character owns armor.
  Karma sits centered at the top in big glowing green letters.
- **Abilities tab grows with INT** (`ABILITIES_REVEAL` in config.js; Jason:
  "INT1 would only show the stopwatch, with the words Punch and Move ... by
  INT4 all the data would be shown"):
  - INT 1: each card's name and stopwatch (Punch, Move; a weapon's name;
    Other actions by name).
  - INT 2: the times (total, when it lands, each phase, per hex).
  - INT 3: To-Hit, Damage, Reach, Move Speed and each weapon's rows.
  - INT 4: every explanation and formula, including the 235-point math
    (which the rest of the sheet still keeps for INT 6 Insight).
  - The Abilities box (earned Abilities) always shows what each one does.

## Phone and iPad sound (2026-11-29)
Jason: "I never hear the audio play even when it's not muted. My wife uses an
ipad and it played audio like once." Causes (Spaceship Architect has the same
code, so the same problems):
1. The iPhone's Ring/Silent switch mutes web sound. Fix: ask for "playback"
   sound like a video (navigator.audioSession, Safari 17+); on older iOS a
   silent looping sound does the same. Side effect: like a video, the game
   pauses music playing in another app.
2. After a call, a locked screen or switching apps, iOS marks the sound
   "interrupted", and the old code only restarted it from "suspended", so it
   stayed off for good. Fix: restart from either, on the next tap or when the
   page comes back.
3. Sound is now started on every kind of tap (touchend and click too, which
   is what Safari counts).

## Unlock cards on phones (2026-11-29, Jason)
- The Tackle card was cut off on the right: its long Timing line was set
  never to wrap. Card rows now wrap, and nothing on a card can push it past
  the screen edge.
- It also had no sound: it opened as the page loaded, before any tap, and
  phones only play sound after one. Unlock and tutorial cards now wait behind
  a glowing "🎉 Something new! Tap to open" button until the first tap (only
  while sound is on and not yet started), so their fanfare plays.
- Equipment: the "Gear: Unarmed. No equipment yet." line is gone; the tab
  shows items once there are some.
- Character creation: "Choose 4 Skills" is followed by a big magenta 0/4 …
  3/4, which becomes a Next button once all four are picked.

## What Cart Mart sells at the start (2026-11-29, Jason)
"There's too many things in Cart Mart for the start. The mech, ammo,
silencer, Scope, Extended mag, tripod, and rockets should not be available
that early." In a campaign (`cartMartSells` in engine/shop.js; the GM's
computer checks orders with the same rule):
- Weapons, grenades and pocket weapons: once the weapon lottery adds them
  (unchanged).
- Ammo (rockets included) and gun attachments (Silencer, Scope, Extended
  Mag, Tripod…): only for a gun the character owns or has on its way. Ammo
  can also go in the same cart as its gun. Mech rockets: only with a Mech.
- Mechs: not in Cart Mart. Jason: "Mechs will be on the Black Market" (not
  built yet).
- Explore Features still sells everything, for trying things out.
- Ammo gets Cart Mart's **NEW!** sticker once the character buys a gun that
  uses it, until they buy some of that ammo (Jason, 2026-11-29). Kept on the
  character as `boughtAmmo`.

## Cart Mart banners, the in-game date, birthdays (2026-11-30, Jason)
- **Banners:** the banner at the top of Cart Mart changes every time the shop
  opens, never the same one twice in a row (ui/cartmartbanners.js, 36
  banners). Claude Code wrote 30 after reading the lore; Jason cut 4 ("Leave
  It in the Retrieval Safe!", "Free Returns!*", "Every Package Has a
  Witness.", "Is It Covered by Insurance?") and added 10 of his own
  ("404 error" gets fresh gibberish each time and a grey glitchy look).
- **In-game date:** campaigns start on **Jan 1, 2082**; the GM can change the
  start in Settings → Calendar. The play clock counts from it, so Pass time
  and resting move the date. It shows next to the play clock on the GM's
  screen and on phones, and is kept in campaign files.
- **Birthdays:** players pick a month and day when they create a character
  (filled in at random to start; no year). It shows on the Network tab.
  Characters made before this have none. The Cart Mart treat is a surprise:
  nothing on the sheet or in character creation hints at it (Jason).
- **Birthday discount:** on the character's birthday (in-game date), Cart
  Mart opens with a birthday banner and everything is **10% off**, rounded up
  so even a cheap item gets something off (Claude Code suggested 10%; Jason:
  "Keep 10%"). The GM's computer applies it to the order.

## Cart Mart everyday items (2026-11-30, Jason)
"I want to start adding random stuff to Cart Mart as well. Non-combat stuff
like toys and gifts. These will cost low Karma but would add a ton of flavor
to the game. Delivery times should be very short, in the seconds, unless the
item is very heavy, then like an hour or so. I want around 4 items per
category."
- 40 items, 4 in each of: Toys and Games, Groceries, Home Improvement,
  Books, Electronics, Pets, Beauty & Health, Automotive, Cybernetics,
  Outdoors (`EVERYDAY` in engine/shop.js). Names and blurbs by Claude Code,
  based on Jason's SCP 2e item list; 1–30 Karma; 10–45 seconds, heavy ones
  (toolbox, fire extinguisher, pet food, cat tree, car battery, tire, tent)
  1 hour. On sale from the start. Pictures are emoji for now.
- They have no game effect; once delivered they sit under "Other items" on
  the Equipment tab.
- **Everything / Personalized** toggle at the top of Cart Mart (remembered on
  the device): Personalized hides every item with no use in the game (these,
  the Red and Blue Hats, armorless apparel) and shows armor, weapons,
  grenades, attachments, ammo and Mechs.
- Left out on purpose (Jason, 2026-11-30): Gun Cleaning Kit, First Aid Kit and
  Defibrillator (they would look like they repair guns or heal people).

## Sell and Discard (2026-11-30, Jason)
On the Equipment tab (not in Cart Mart), every owned item that isn't worn or
carried has **Sell** and **Discard** buttons (between fights; the GM's
computer checks it, engine/shop.js `sellItem` / `discardItem`).
- Sell pays half the Cart Mart price minus a **25 Karma** fee. If that's 0 or
  less, Sell is greyed out with "(no profit)" under it. Things Cart Mart never
  sold (the GM's gifts) can only be discarded.
- Discard just removes it.
- Both ask twice (Jason: "so you don't accidently discard your rocket
  launcher").
- A stack (cards, attachments) goes one at a time; ammo goes as the whole
  stack of loose rounds (sold at half the price of those rounds). A gun's
  attachments come off and stay with you.

## Character creation and joining (2026-11-30, Jason)
- "Choose a Race" and "Choose a Class" get the same extra **Next** button by
  the heading as Skills, once a choice is made.
- The steps at the top can be tapped to go back and change an earlier
  choice, or forward again to a step already reached (as long as every step
  before it is still complete).
- **Join as new player:** on Join a Game, when this device already plays a
  character in that room, a second button starts a new player there (a new
  identity for this tab; it asks first). The old character stays in the
  party.

## GM interface sounds (2026-11-30, Jason)
"Can we add non-intrusive sounds for when the GM clicks things? Add an
option to turn it off in the settings. Clicking a different tab should be a
quiet brief tick sound."
- On the GM screen: a quiet brief tick when changing tabs, a soft click on
  any other button (ui/sound.js `uiTick` / `uiClick`; clean tones, no grit).
- Settings → Interface sounds: On / Off, remembered on that computer (on by
  default).
- Also fixed: the character icon in Settings → Character sheets was
  stretched into a tall smear.

## GM Menu mid-fight, adding/removing fighters, Newbie Room (2026-11-30, Jason)
- **GM Menu over a running fight:** "a small 'Exit to GM Menu' ... when the GM
  clicks the Encounter tab it returns them to the combat interface." The GM's
  fight bar has **⇦ GM Menu**: the whole GM menu opens on top and the fight
  keeps running underneath. Its Encounter tab (or "Back to the fight") goes
  back. The GM menu is loaded with the fight, so players' lobby messages are
  handled even while it's hidden; before this, checks rolled, Milestone
  choices, messages to the GM, self-checks, rest requests and XP/Reverence
  spending were silently lost during fights.
  - Mid-fight the GM can give XP, Karma, Reverence, Items and Awards (seated
    fighters get them at once), send checks and messages, use the Inbox, and
    press Milestone Complete.
  - Milestones mid-fight: "unlock after combat is over only. You can't get
    new abilities mid combat." Players choose their reward once they're back
    home after the fight.
  - Waiting for the fight's end (the GM is told why): the play clock (Begin
    Session, Pause, Pass time), the calendar, Restore gifts, approving rests,
    loading a campaign, starting another fight, leaving the room.
- **Add or remove fighters mid-fight** ("+ Fighter" / "− Fighter" on the GM
  bar): party characters not in the fight, anyone who left, or an NPC from
  the library; the GM taps the hex they arrive on (empty Decision meter). A
  removed fighter is taken off the map and counts as out; if one side is
  gone, the other wins. They can be brought back.
- **Newbie Room** (Explore Features → Newbie Room): a real new room, so it
  acts exactly like a fresh campaign (Jason: "I don't want the Cart mart full
  or the data showing prematurely"). This tab is the GM; its banner's link
  opens the player tab, which plays one fresh random character: random name,
  Race, Class, icon and birthday, 0 XP, 0 Karma, and 4 starting Skills
  chosen to reveal as little as possible and unlock nothing (no Tackle,
  Prone, Aim, Exertion or Insight). The only such sets are 4 Charm Skills
  (Charm 4, every other Attribute hidden); one is picked at random.
- **Tabs no longer fight over the GM role** (the "restore" problem): a tab
  only offers to reopen a room as GM, or rejoin as a player, when no other
  open tab is already doing it; it says why instead. A new tab no longer
  turns itself into a player another tab is playing. The Newbie Room's
  player tab is never remembered as this browser's player.

## Armor nerf (2026-11-30, Jason)
"I don't want every pc to be running around with a construction helmet. The
combat boots are a bit too good too." Jason picked option A (weaker, still
cheap):
- Construction Helmet: △20 → □12 (still 20 Karma, 10 minutes).
- Combat Boots: △10 □20 → □8 □6 (still 37 Karma, 5 hours).
- Pieces characters already own get the new numbers too (as new) the next
  time the GM's lobby loads the party (`refreshArmorStats`).

## Cart Mart remembers the cart (2026-11-30, Jason)
Items added to the cart stay there when Cart Mart closes (and through a page
reload), on that device, one cart per character. Anything Cart Mart no longer
sells is dropped when it reopens. Placing the order empties it as before.

## Attribute revealed by a GM check (2026-11-30, Jason)
"The GM sent an int check request, but i didn't see the new attribute
unlocked card." The card only existed on the menu page, not on a player's
home screen. Now the home screen (and a fight) shows NEW ATTRIBUTE UNLOCKED!
for any Attribute that appears outside an XP purchase, once per character on
that device, before the check opens (the GM's computer now sends the updated
sheet before the check). An Attribute counts as seen only once its card has
been shown, so a reveal that was missed still gets its card.
- New items in Cart Mart (Milestone weapon draws): players get no message
  any more (Jason, 2026-11-30: "do not notify the players"). They find the
  NEW! sticker in Cart Mart; the GM's screen still notes what was added.
- No "Milestone N reward · You gained …" notice after a player picks their
  Milestone reward (Jason, 2026-11-30: "we don't need these").
- Vitals at low INT (Jason, 2026-11-30): once Health is unlocked, the HP box
  shows "Threshold N" under the marks at any INT (the full HP text still
  waits for INT 5).
- Fixed: right after a player reloaded mid-fight, their own sheet showed
  everything (as if the GM were looking) until the lobby data arrived; the
  fighter they're seated as now counts as their own.

## Network Profile meters reveal (2026-11-30, Jason)
"At Vector level 25% the text for finance and all that is still very
readable ... I'd like the meters to show random levels and by 18% show true
values. I'd like the glitchy text to be unreadable at 25%, and slowly bring
in similar characters so you can read what it's saying by 10%."
- The meters still appear just below 25%. Their labels and meanings start
  fully scrambled, then look-alike characters (Fin@nc3) come in, and they read
  plainly at **10%** (was 6%; CLEAR_AT).
- Until **18%** the meters and numbers jump to random levels; from 18% they
  show the true ratings (TRUE_VALUES_AT).

## Reveal only what's relevant (2026-11-30, Jason)
"The line 'none of your abilities use it yet' goes against my intent on
revealing information only when it's relevant." Player-facing text no longer
hints at future Abilities, says "yet", or tells a player what they can't do
yet. Removed or reworded:
- Skill info: "None of your Abilities use it yet." (the line only shows when
  an owned Ability uses the Skill).
- Fire Gun / blade windows: "🔒 Aim · Unlocks at Perception 4" (no Aim row until
  Aim is unlocked); the weapon card's "unlocks at Perception 4".
- Willpower card: "It also unlocks…." and "Unlocks … at Willpower 2" only when
  the Exertion card follows. Exception kept on purpose (Jason: "this is the only one i wanted to keep"): the Intellect card still says "over time, lets you see more
  of how the rules work" and "Rule details shown: more as INT grows".
- In-fight action list: no greyed-out "coming soon" Detain, Disarm, Carry
  Body or Loot (they appear once built).
- Abilities box: no "none yet"; empty Milestone draw: no "Raising your
  Attributes and Skills brings Abilities into the draw."
- Inbox: "No notes." (was "Rule explanations will collect here as you unlock
  them."); Tripod: no "(and some machine guns later)"; errors "Hold unlocks
  after your first Milestone" / "Prone unlocks at Dexterity 3" / "Prime
  unlocks after 10 items" now just say it isn't possible.
Keep this rule for all new text.

## Physical dice: one number (2026-11-30, Jason)
"When a player enters a manual result, they are doing ALL the calculations
manually. So they would only enter one number." For checks (GM checks,
Keyword checks, self-checks), Enter Physical Dice now shows one box, "Your
result", under the roll's description (e.g. "CHA 4d4 · keep 2 · Deceive +2").
The GM's computer takes that number as the total (it can't be checked against
dice) and marks it "(typed)" in the Rolls strip and the Inbox. Reverence
rerolls still work.
- Fights too (Jason: "The game should only ever require more than one die
  result if it actually needs it"): To-Hit, Dodge and damage with physical
  dice ask for one number. To-Hit and Dodge: the roll's final total (keep the
  two highest, add the Skill and modifiers, drop the high die in Recovery).
  Damage: the damage dice added up (the game applies the multipliers it
  shows). Each die is asked for only when the game reads the faces: Dice
  Explosions! or Die Fusion on those dice, a gun that jams on 1s, Brutal
  Dice, or a weapon's bonus for sixes (`rollNeedsDice` in combat.js). A typed
  To-Hit/Dodge has no dice for the rare "highest die" tie-break, so a tie
  that gets that far goes to Charm, then a coin flip.
- Players also work out Dice Explosions!, Die Fusion and Brutal Dice
  themselves (Jason, 2026-11-30: "only abilities that need that information
  will ask for those extra numbers"). Physical dice in a fight are always one
  "Your result" box, plus a small box only when a rule uses a count:
  Shrapnel → "Dice that exploded", Shatterpoint → "Pairs that fused", a gun
  that jams on 1s → "1s among your two kept dice", a weapon's bonus for sixes
  → "6s rolled" (`rollExtras` in combat.js). The per-die window is no longer
  used.
- "Enter Physical Dice" is now **Roll Manually** (Jason, 2026-11-30). Its screen
  says what to roll (e.g. "1d4 DEX + 1d12 Exertion"), the rules that apply
  (keep your two highest; caught in Recovery: set the highest aside first;
  the character's own Dice Explosions! / Die Fusion / Brutal Dice), every
  modifier by name (Skill, Punch, Aim, range, phase, Core penalty…) and their
  sum ("Add to your two dice: +3"). For damage: add up every die; the game
  applies the multipliers. The sum always matches what the game itself adds
  (anything unnamed shows as "Other"). Checks show the same (dice, keep two,
  Skill, Core penalty).

## Class and Race Abilities in the Milestone lottery (2026-11-30)
- Jason: "75% of the new abilities to show are class and 25% are race. These
  abilities will take up the bulk of early session abilities." They should
  "drop off slightly around milestone 8, but not artificially, just via the
  number of balls in the pool," sticking to the 1 2 4 8 16 32 system.
- Jason's guesstimate: about 20 Class and 15 Race Abilities each, "about 25%
  will show up later". Later ones: "some of each": a chain (owning an earlier
  Ability, like Quick Aim II) or an Attribute Rating.
- **Balls are flat:** every Class Ability has 2 balls, every Race Ability 1
  (`HERITAGE_BALLS`). With 16 early Class (32 balls) and 11 early Race (11
  balls) that is 74% Class. Later ones join with the same balls once their
  gate (`needs` and/or `rating`) is met. An owned one leaves the lottery.
- **The drop-off** comes from the general Abilities, whose balls double
  (1, 2, 4, 8, 16) as Attributes and Skills rise, so they catch up with the
  flat Class and Race balls. A simulation (400 characters) showed that with
  35 Abilities the pool can't run out by Milestone 8 (one pick per
  Milestone), and today's general pool is only about 3 balls by then: more
  general Abilities that start at lower Ratings are needed for the drop-off.
- Data: `CLASS_ABILITIES["Drone Shepherd"] = [{ id, title, attr, text, needs?, rating? }]`
  and `RACE_ABILITIES` in `engine/abilities.js`, empty until Jason writes
  them, so campaigns are unchanged.
- **Level Up Endless** gets placeholder pools (20 Class, 15 Race per
  character: 16/11 early, 2 chained, 2 at an Attribute Rating of 8) with an
  On/Off button, and a Class / Race / Other split by balls above the lottery.
  Class balls are white, Race balls bronze (also in the gumball machine).
  Placeholders never reach a campaign (`character.testPools`).
- **Four tiers** (Jason, same day: "5 class abilities with the most weight, 5
  that are a bit more rare, 5 that wouldn't show up until around milestone
  10, and 5 that are powerful but unlocked through chains or attribute
  ratings"). This replaces the flat 2 / 1 balls above:

  | Tier | Class: n × balls | Race: n × balls | Joins the lottery |
  |---|---|---|---|
  | Common | 5 × 4 | 4 × 2 | from the start |
  | Rare | 5 × 2 | 3 × 1 | from the start |
  | Mid-game | 5 × 2 | 4 × 1 | once you own 4 Class (2 Race) Abilities |
  | Powerful | 5 × 1 | 4 × 1 | a chain (`needs`) and/or an Attribute Rating |

  From the start: 30 Class balls to 11 Race (73% Class). Owning 4 Class
  Abilities typically happens around Milestone 9 (7 to 11 in a 500-character
  test), so the mid tier refills the pool as the Commons run out, with no
  Milestone counter. Jason: "these numbers should work, because if we add a
  bunch more abilities, we could add more balls" (`TIER_BALLS`, `MID_OPENS`,
  or `balls` on one Ability).
- Data: `{ id, tier, title, attr, text, needs?, rating?, balls? }`.
  Placeholders in Level Up Endless are named by tier ("Drone Shepherd Class ·
  Mid-game 3"); Powerful ones are chained to a Common (3 Class, 2 Race) or
  need an Attribute Rating of 8.
- **Commons fade** (Jason, same day: weaker ones should "loose balls after 8
  so that they become more rare later on"; answers: timed by the Mid-game
  unlock, not Milestone 8; only the Common tier). When a pool's Mid-game opens
  (4 Class / 2 Race Abilities owned), its Commons halve: Class 4 → 2 balls,
  Race 2 → 1. Rares keep theirs. Each pool counts its own (Race Abilities
  don't fade Class Commons). Never below 1 ball (`heritageBalls`).
- Jason: the Black Courier Abilities drafted as an example (Light Feet,
  Shortcut, Afterburner…) are "just placeholders. actual class abilities
  will be heavily roleplay based." They are not in the game. Shorthand
  chart: `../Class and Race Ability Chart.jpg`.

## Cart Mart pictures from Marketplace Art (2026-11-30)
- Codex drew the shop pictures from "Sprite List for Codex.md" into
  `../Marketplace Art/` (512 × 512, with `Marketplace Art Status.csv`).
  174 of 184 were made. 10 were blocked by its image generator and keep
  their drawn picture: Rocket Launcher, Lever-Action Shotgun, Coach Gun,
  Hushpuppy, Hand Cannon, Featherweight Magnum, Takedown Rifle, Light
  Machine Gun, Drum Auto-Shotgun, Brass Knuckles.
- Jason: "yes" (connect them). The game uses 256 × 256 copies in
  `public/assets/items/<art id>.png` (7.6 MB); `ui/itempictures.js` lists
  them. Adding a picture = drop the file in and add its id to the list.
- Colour choices tint only the picture's grey and black parts, so wood
  stocks, coloured trim and the dark outline stay as drawn. The picture's
  average grey becomes exactly the chosen colour; Camo gets spots, Rainbow
  stripes. Worked out once per item and colour in the browser and cached.
  Items with no colour choice (ammo, everyday items) show the picture as is.
- Earlier Codex said 47 guns would be blank cases; the final set has real
  guns (checked by eye: My First Glock, Chicago Typewriter, M2911...).
- **Same colours for every gun** (Jason: "apply color tints as a separate
  layer, so that we dont bloat the app with billions of png files ... allow
  8 colors for all guns, plus two camo versions, a shiney gold and shiney
  silver option, and a rainbow option"). The tint was already a layer worked
  out in the browser: one picture per gun, no extra files. `GUN_COLORS`:
  Black, Grey, White, Red, Blue, Forest Green, Tan, Pink (the 8, Claude's
  pick), Camo, Grey Camo, Gold, Silver, Rainbow. Every gun (anything that
  takes ammo) offers all 13; its old first colour stays the default when it's
  in the list, otherwise Black. Old one-off gun colours (Brown, Navy, Orange,
  Yellow, Green, Light Grey) are gone from the shop; guns already owned in
  them keep them. Blades, the Brass Knuckles and armour are unchanged.
- Gold and Silver are shiny: stronger light and shade and a diagonal gloss.
- Codex redrew 8 of the 10 blocked items (Rocket Launcher, Lever-Action
  Shotgun, Coach Gun, Hand Cannon, Featherweight Magnum, Takedown Rifle,
  Light Machine Gun, Drum Auto-Shotgun): 182 of 184 now have pictures.
  Hushpuppy and Brass Knuckles were blocked again and keep their drawn
  pictures. Jason asked to try Hugging Face for them; its image tools are
  switched off for this connection ("gradio=none"), so nothing was made.
- **Placeholders in the app** (Jason, 2026-11-30: "create placeholder
  abilities for races and classes and add them to the app"). Every Class (20)
  and Race (15) now has placeholder Abilities in real campaigns too, using
  the four tiers: "Black Courier Ability 7", "Xithx Ability 3", text
  "Placeholder Ability: no effect.", card tag "Black Courier Class" /
  "Xithx Race". Names leave the tier out (players don't see tiers); Level Up
  Endless shows it next to the name and can still switch them off. A Class or
  Race that gets real Abilities (`CLASS_ABILITIES` / `RACE_ABILITIES`) drops
  its placeholders. Placeholders taken by players stay on their sheets (ids
  `ph:class:<class>:<n>`) until swapped for real ones.
- Jason: "i need them to be blank like 'ability 2 common'". Placeholders are
  now named "Ability <n> <Tier>" (numbered within the tier: Ability 1–5
  Common, Ability 1–5 Rare, …) with no text. The card tag still says where
  it comes from ("Ghostwalker Class"). Cards skip the empty text line. Ids
  are unchanged, so any already taken are renamed too.

## 16-bit Ability icons (2026-11-30)
- Codex redrew the Ability icons from "Ability Icons/Ability Icon List for
  Codex.md": 34 greyscale 128 × 128 PNGs in `../Ability Icons/16-bit PNG/`,
  including new `sprint` and `energy` (Energy II uses it). The game uses them
  from `public/assets/icons/`; the old line drawings stay as a fallback.
- Jason: "recolor them based off of any related attributes when possible".
  Each icon takes its Ability's Attribute colour (Die Fusion STR is red, Quick
  Aim is PER yellow...): the icon's shape filled with the colour, the
  greyscale art multiplied on top, so outlines stay dark. Milestone cards,
  Level Up Endless and the gumball machine balls all use it.
- Jason: "create a new type of 'rainbow sheen' that animates every 3 seconds
  or so". An Ability with no Attribute (today: the Class and Race
  placeholders) gets it: a full rainbow drifting across the icon on a
  3-second loop, with a white glint sweeping over it once per loop. Real
  Class/Race Abilities given an Attribute will take that colour instead.
  Phones set to reduce motion see it still. The gumball balls show a still
  rainbow (they're painted once).
- Jason: "by recolor i mean tint like you did for the weapons" and "the
  rainbow sheen effect is only for the ability card btw. not the abilities
  tab". Icons now use Cart Mart's gun tint (`tintPicture` in itemart.js: the
  icon's average grey becomes the Attribute colour, lighter and darker
  shades kept), cached per icon and colour; the gumball balls use the same
  tint. No-Attribute icons are tinted Rainbow everywhere, but only Milestone
  cards animate them (the rainbow cycles round every 3 s plus the glint).
  Level Up Endless and the gumball machine show them still.

## Unlock cards use 16-bit pictures too (2026-11-30)
Jason: "i meant i wanted all 'cards' icons to use the 16 bit graphics format". The HOLD, TACKLE, PRONE, AIMING and INSIGHT UNLOCKED! cards show a greyscale PNG from `assets/icons/` (`unlock-hold`, `unlock-tackle`, `unlock-prone`, `unlock-aiming`, `unlock-insight`), tinted in the card's colour like the Ability icons (`cardIcon` in abilityicons.js). Until a picture exists the card keeps its drawing. The Attribute and Exertion cards (spinning 3D dice) and the Reverence card (its meter) have no icon to replace. The list for Codex is in `Ability Icons/Ability Icon List for Codex.md`.

## Rainbow sheen = one colour, rainbow sweep every 3 seconds (2026-11-30)
Jason: "Graphics should look like one primary color, and every 3 seconds animate with the rainbow effect." Every Ability icon is tinted one colour (its Attribute's, or the Class/Race colour for Abilities with no Attribute), in the Abilities tab, Level Up Endless and the gumball balls too. On Milestone cards, an Ability with no Attribute gets the sheen: every 3 seconds a rainbow band sweeps across the icon, then it rests in its colour.

## XP purchase with no answer from the GM (bug, 2026-11-30)
Jason: "I try to purchase brawn with 1 xp and nothing happens" (Newbie Room on a phone). The GM's computer applies every XP purchase. When the GM tab is in the background on a phone, the phone pauses it, so the purchase never got an answer and the player saw nothing. Now, if no answer comes within 8 seconds, the player gets "No answer from the GM: nothing was spent yet", with a hint to bring the GM's tab back up. A late answer still goes through. The purchase rules themselves were fine (Brawn for 1 XP, revealing Strength, works).
Follow-up (same day): "i went to a different tab and came back and it suddenly raised it twice". The taps had waited at the paused GM tab and were all applied when it woke. Each purchase now carries the level/Rating the player saw; a repeat finds the sheet already moved on and is ignored, so one purchase only ever applies once.

## Xithx are NPCs only (2026-11-30)
Jason: "im thinking maybe they should simply be an unplayable race", then "yes, and yes" (remove it from character creation; the GM can make Xithx NPCs). The lore says fewer than ten Xithx are on Earth, so players choose from Human, Nordic Flaxen, Draco Prime and Greys (`PLAYABLE_RACES`; the Newbie Room and Level Up Endless draw from these too). NPCs get an optional Race in the NPC editor, any of the five, with Xithx marked "(NPC only)". A character saved as Xithx before this still loads and plays.
Follow-up: "also remove the top down xithx inspired icon from pc selection". The Xithx character icon is left out of the player's icon choices (`PC_SPRITES`) and the Newbie Room's random pick. The GM's NPC editor and Explore Features' fighter setup still offer it.

## 2026-11-30 — Default Difficulty rises with Milestones
Jason: the GM's default Difficulty in Prompt a check and Quick Check goes up with Milestones. Final
ruling (after a first try of 3 + Milestones ÷ 4.2): "Minimum difficulty 4, max 13. Milestones /4
rounded up is the formula."
- **Formula:** Default Difficulty = **Milestones ÷ 4, rounded up, never below 4 or above 13**.
  Milestones 0–16 → 4, 17–20 → 5, … 30 → 8, … 49 and up → 13.
- Background: a player who only takes XP maxes every Attribute (4d10) around Milestone 42
  (859–868 XP; Milestone N gives N XP). Jason chose the simpler ÷ 4, which reaches 13 at Milestone 49.
- Prompt a check fills in the default every time. Quick Check's Difficulty box shows the default until
  the GM types their own. Saved Quick Check buttons keep their own Difficulty. 0 is still an open roll.
- Code: `defaultDifficulty()` in `engine/story.js`.

## 2026-11-30 — "Statistics Junkies" is now "Statistics Junkie"
Jason: yes, rename it, so the backstory's "a professional Statistics Junkie" reads right. Characters
saved with the old name are renamed when they load (`upgradeClassName` in `engine/creation.js`).

## 2026-11-30 — Campaign setup and the backstory questions ("Mad Lib" backstory)
Jason's notes, worked into `../02 Complication Phase/Backstory/Backstory Proposal (draft 2026-11-30).md`
(draft 2, approved: "Start building").
- **GM setup** (`engine/roomsetup.js`, `ui/setupui.js`): asked the first time a room is created, before
  anything else, and **locked** once confirmed ("The GM cannot change these after they are set").
  - The questions: backstory questions Mandatory (suggested) / Optional / Unused; which Races players can
    choose; how the party meets (Debt / Debt Jail Extraction, Black Market / Rogue Vectors, Recruitment
    Agency, Corporate Espionage, Network Kizmet; tap once for its paragraph, again to choose); the
    recruiter (6 random names from 30, or 6 AI names from 15 for Kizmet, 🎲 for more, or typed); the
    first meeting's place, the date of session 1 (default January 1, 2081, which also becomes the
    play clock's start date) and time; starting Karma; starting gear (Tier 1 Cart Mart items only);
    bonus XP and Reverence (0 suggested).
  - The last screen lists every answer and asks **"Is this correct?"** (Jason). Tap a line to change it.
  - Saved per room (`vector.setup.CODE`) and in campaign files. Rooms that already had characters, and
    the Newbie Room, use the classic creation (Unused, all Races).
- **Player questions** (`engine/backstory.js`, `ui/backstoryui.js`): Race → Your Story → Class →
  Network ID → Look (ATB colour and icon). The story pages: who you are (sex, age 18–70, birthday);
  childhood (parents, who raised you, your name, kind of kid, Skill 1, friends); losing touch (age or
  "Never", then a reason that fits the age; "They were simply gone one day"); young adult (Skill 2 =
  first job, the Nickname = Alias, fired or quit and why); the rough years (worst of it, Skill 3, Skill 4
  = hobby); how you got here (1–2 follow-ups for the GM's start and the kind of kid); then a preview
  ending "So now you've decided to become a professional…" and the Class choice.
  - The four Skills must differ. Each Skill question shows 4–6 suggestions, then every Skill.
  - Optional mode: the player can skip the questions and make a character as before (blank backstory).
- **The story** is told as a story, dated back from session 1 ("On May 25, 2080…"). The GM's computer
  writes it from the answers. The last line is added after creation: "[Name] then became a
  professional [Class]."
- **Network Profile:** Alias, Sex, Age and Birthday come from the answers; Height, Weight, Eye colour,
  Blood type and SS# are random (re-rollable). The backstory is at the bottom of the sheet's Network tab:
  the player edits it freely (Edit backstory → Save); the GM reads it there. After creation a note says
  where it lives.
- New characters get the setup's starting Karma, XP, Reverence and gear.

## 2026-11-30 — Unlock cards remember the character, not the device
Bug found while testing the backstory: a device that plays characters in two rooms gives them the same
character id, so the "already shown" memory for unlock cards (new Attribute, Insight, Exertion,
Reverence, Aiming, Hold/Tackle/Prone) was shared. The second character could get a wrong "NEW
ATTRIBUTE UNLOCKED!" card, or miss a real one. Jason: "Yes, fix it." The memory now also uses when the
character was made (`seenKey` in `fight/cards.js`). Older memories still count for the character that
first used them on that device.

### Backstory follow-ups (2026-11-30, after Jason's first try)
- **How the party meets:** one tap chooses it and shows its paragraph (was: tap to read, tap again).
- **Starting gear:** only items with a game use (armor, weapons, grenades, attachments, ammo); no books,
  toys, hats or other flavor items.
- **Attribute cards:** with the backstory questions, the NEW ATTRIBUTE UNLOCKED cards no longer pop up
  while picking Skills ("jolting"). A second after the home screen appears, each starting Attribute
  gets its card, ahead of anything they unlock (like Insight), then the backstory note. The normal
  4-Skill creation is unchanged.
- **Changing answers:** "Never: we're still in touch" no longer locks the age box; typing an age undoes
  it. Answers can be changed until Next (and Back still returns to earlier pages).
- **Lore notes:** answers that name a part of the world get a short note under them once picked (or
  under the question): Vector Score, the Network, Karma, a Vector, Debt Prison, a labour lease. Option
  text says "Vector Score" in full ("They knew your Vector Score before you did", "Your Vector Score
  crashed", "A clean Vector Score"). The Vector Score note doesn't mention the starting 65%.
- **The organization behind the start** (Jason: "the GM could enter the name of the Jail Extraction
  Entity (Jail Break, Corporate Transfer), the Rogue Vector name (Underground Hackers), the Recruitment
  Agency (Vector Finders), the Corporation that gets a new Vector division (Cart Mart, Lifelease) or the
  Network AI source (Algorithm #49998)"): asked on the setup's Names page above the recruiter, with 4–5
  suggestions (Jason's examples first) or typed; required when the backstory questions are used; shown
  on the review screen. Each story names it, e.g. "a way out through Jail Break, a Debt Prison Freedom
  Program for Vectors", "Underground Hackers was putting together a Vector Squad", "Vector Finders
  called", "Cart Mart was starting a new Vector division", "You'd been chosen by Algorithm #49998".
- The health company is spelled **LifeLease** in the story, as Cart Mart already spells it.
- **Who raised you?** gains **A corporation** and **A lab** (Jason, 2026-11-30: "Raised by Corporation,
  Raised in a Lab"). The corporation's HR picks the name from an approved list; the lab calls you
  "Subject ###" until someone writes your name on your file.
- **Then things got rough** gains **Homeless** and **I did what I had to do to survive…** (Jason,
  2026-11-30), each with its own story line and Skill suggestions.
- **"How you got here" explains itself** (Jason, 2026-11-30: "Say yes to what?"): the page opens with a
  short lead-in for the GM's start and the kind of kid (e.g. "Cart Mart is starting a new Vector
  division, and it wants you in it."), and the questions name the organization ("Why did you say yes
  to Cart Mart's new Vector division?", "What did Vector Finders promise you?", "How did Underground
  Hackers find you?").

## 2026-11-30 — Race descriptions in character creation
Jason: "small text after you click ALL races that explain what they are. Even humans. Try to give a
little bit longer of explanations." Picking a Race shows a few sentences about it (`RACE_TEXT` in
`engine/creation.js`), in both creation styles, written from the Master Lore Handoff's "Four named
populations" and disclosure history (GM-only details, like hybrids moved off-world, left out). The old
line "It has no rules effect yet; later it adds to the Aspects you can earn" was removed (it hinted at
future features).
- **"Every Skill" sheen** (Jason, 2026-11-30: "after 5 seconds, have it animate with a rainbow sheen
  effect. Then repeat that every 10 seconds"): the closed "Every Skill" drop-downs in the backstory
  questions get a rainbow sweep across their words (1.4 s), first at 5 s, then every 10 s. Nothing
  else about them changed; it stops while a drop-down is open.
- **One question at a time** (Jason, 2026-11-30): each backstory page opens with its first question;
  once answered, a Next under it opens the next question below (and scrolls to it). Earlier answers
  stay visible and changeable; the page's own Next waits for the last question.
- **Red arrow at "Something new!"** (Jason, 2026-11-30): right after a character is made (either
  creation style), a bouncing red arrow points at the "Something new! Tap to open" button on the home
  screen until it's tapped. Red is Jason's explicit choice here (red is otherwise kept for game-wide
  pauses).
- **No double Next** (Jason, 2026-11-30: "Found a redundant 'next' here ... Several, actually"): while a
  backstory page still has questions to open, only the Next under the open question shows; the bottom
  Next appears once the last question is open. (The Next by the Race, Class and Skills headings, from
  Jason's earlier request, is unchanged.)

## 2026-11-30 — One question, Next, repeat
Jason: "I want lot's of 'Next's but I don't want multiple buttons ... for 95% of the questions, I want
...one question, next, repeat." (Replaces the "one question at a time, Next under it" pages above.)
- **Backstory questions:** one question per screen, one Next at the bottom. Follow-ups (who raised you,
  why you lost touch, why the job ended, each "How you got here" question) get their own screens.
  Kept together: **"Did you know your mother? / your father?"** (Jason: "Don't split that up"), and the
  birthday's month and day. The screen shows the chapter title and "Question N" (no total, since
  follow-ups add questions as you go).
- **GM setup:** one question per screen: backstory questions, Races, how the party meets, the
  organization, the recruiter, the meeting place, the session 1 date and time (one screen), starting
  Karma, starting gear, bonus XP, bonus Reverence, then "Is this correct?".
- **No Next by the headings** any more (Race, Class, Skills): one Next per screen, at the bottom.
- **With the backstory:** the ATB colour and the icon are separate screens. The Network ID form stays
  one screen (nine filled-in fields). The normal 4-Skill creation is otherwise unchanged.
- **Fix (Jason: "This next button doesn't work"):** in rooms that start with Recruitment Agency,
  Corporate Espionage or Network Kizmet, Next on the Race screen did nothing: writing the story preview
  before the "kind of kid" was answered crashed. The story now skips parts that aren't answered yet,
  and the preview is only written when it's on screen. Also: a half-made character is tied to its
  room, so joining a different room starts creation fresh.
- **No flash on answers** (Jason, 2026-11-30: "each time you click an answer, the screen does this
  quick flash like it's reloading"): the menu's fade-in only plays when you arrive on a new screen, not
  when the same screen redraws after an answer.
- **Answer sounds** (Jason: "add sounds when answers are clicked"), in character creation and the GM
  setup: two quick rising notes for an answer, three for a Skill, one low note for taking an answer
  back (or unticking), and the usual click for Next and Back (`answerPick`, `skillPick`, `answerUndo`,
  `nextClick` in `ui/sound.js`).
- **Clearer Debt questions** (Jason, 2026-11-30: "I'm a little confused on this question. Also is there
  any way we can reword"): "Where were you leased?" is now "Where did they send you to work?", with its
  own lead-in explaining the Debt Prison sentence and the labour lease. The Debt lead-in now reads
  "Your road to this meeting runs through Debt Prison. [Recruiter] from [Org] is the one who finally
  gets you out. But how did you end up there? It all started …".
- **The Debt start is a jailbreak** (Jason, 2026-11-30: "Marcus Thorne would have organized a way to
  break you out of Jail"): the lead-in says the recruiter "is the one who breaks you out"; the story
  ends with the lights going out mid-shift, a door left open, a guard looking away and a van waiting,
  organized by the recruiter for the GM's group ("…and now you owed them"). The GM is asked to "Name
  the group behind the jailbreak", and the "Debt Prison Freedom Program" wording is gone.
- **Race asked once** (Jason, 2026-11-30: "For the 'old' method of character creation, it asks you for
  your race twice"): in an Optional room, a player who picks Race and then "Skip them" goes on to Name &
  Color, Class, Skills, Network ID and Icon, without a second Race step. Back on the first of those
  returns to the "Answer the questions / Skip them" choice.
- **Skills keeps its Next by the 4/4** (Jason, 2026-11-30: "I asked earlier to have a redundant 'Next'
  button to the right of the 4/4. It's gone now"): the normal creation's Skills step shows a Next right
  of the count once all four are picked (the list is long). This is the one exception to "one Next per
  screen"; Race and Class keep a single Next.

## 2026-12-01 — The UNLOCKED! cards have their 16-bit pictures
Codex made the five card pictures (`unlock-hold`, `unlock-tackle`, `unlock-prone`, `unlock-aiming`,
`unlock-insight`; brief: `../Ability Icons/Unlock Card Pictures - Handoff for Codex.md`). They're in
`public/assets/icons/` and listed in `ICON_PNGS`, so the HOLD / TACKLE / PRONE / AIMING / INSIGHT
UNLOCKED! cards show them, tinted in the card's colour. The line drawings stay only as a fallback.
Every Ability and unlock card now has its 16-bit picture.

## 2026-12-01 — Hushpuppy picture
Jason supplied a picture for the Hushpuppy (a silenced pistol with cyan lights), as a 1536-wide WebP
on white. It was cut out (white made transparent, including inside the trigger guard), cropped and
fitted with the usual margin: 512 × 512 in `../Marketplace Art/hushpuppy.png` (the original kept as
`hushpuppy-source.webp`) and 256 × 256 in `public/assets/items/`. Cart Mart tints its grey parts for
each colour; the cyan and orange lights keep their colour. Brass Knuckles is now the only shop item
without a picture.

## 2026-12-01 — No bomb or spear emoji on the combat map
Jason: "I'd like to get rid of any emoji on the combat field ... the only one that really needs to be
fixed is the bomb and the spear. The rest can stay for now." A live grenade on the ground now shows
that grenade's own 16-bit Cart Mart picture (frag, flashbang, sticky bomb…), tinted in its Cart Mart
colour, still with the ticking orange glow; a thrown spear shows the Spear's picture with its white
glow (`renderGrenades` in `ui/map.js`). Left as they are for now: the "🔥 ON FIRE" pop-up, 🎯 in the
aim bubble, 🤖 in the Mech hint, 💥 in the explosion roll title.

## 2026-12-01 — Brass Knuckles: picture, +1 to Awareness rolls, 58 Karma
- **Picture:** Jason supplied it (gold knuckles with a purple eye set in the middle, which the image
  generator added). Cut out and fitted like the Hushpuppy: `../Marketplace Art/brass-knuckles.png`
  (original kept as `brass-knuckles-source.webp`) and `public/assets/items/`. Every Cart Mart item now
  has a picture. The picture is mostly gold, so the Silver and Black colours change it very little.
- **+1 to Awareness rolls** while carried (Jason: "Maybe the brass knuckles could also add +1 to
  awareness" … "Can't the knuckles just add +1 to awareness rolls? That would stop all the background
  nonsense"): GM checks, the player's own checks and pulling off a Sticky Bomb. Nothing else changes
  (Command Window, XP prices, the sheet). The roll's breakdown says "(+1 Brass Knuckles)". Cart Mart
  lists it, and the blurb adds "The eye never blinks." (`GEAR_SKILL_BONUSES` / `skillForRolls` in
  `engine/rules.js`.)
- **Price:** 50 → 58 Karma (Jason: "about 15%"). Still Tier 1.
- **Renamed: Third-Eye Knuckles** (Jason: "rename them to something else too" … "Third-Eye Knuckles
  sounds good"). The Cart Mart name and the roll breakdown ("+1 Third-Eye Knuckles") use it, and pairs
  already owned take the new name when a room or a character file loads (`RENAMED_ITEMS` in
  `engine/shop.js`). The id stays `brass-knuckles` (picture, saved characters, the lottery).
- **Thrown spear picture** (Jason, 2026-12-01: "Here's the spear image"): a spear stuck point-first in
  cracked ground. Cut out like the others (`../Marketplace Art/spear-thrown.png`, source kept as
  `spear-thrown-source.png`; `public/assets/items/spear-thrown.png`). On the combat map a thrown spear
  now shows it, with the tip on the middle of its hex, in place of the Cart Mart Spear picture. Cart
  Mart keeps its own Spear picture.
- **Frag Grenade picture** (Jason, 2026-12-01: "And here's a grenade" … "Frag Grenade only"): a green
  frag grenade with a cyan light, supplied as a 64 × 64 PNG (`../Marketplace Art/frag-grenade-source.png`).
  Enlarged with every pixel kept sharp to 512 (`../Marketplace Art/frag-grenade.png`; Codex's old one
  kept as `frag-grenade-old.png`) and 256 (`public/assets/items/`). It's the Frag Grenade's picture in
  Cart Mart and on the combat map; the other grenade types keep their own.
- **All grenades share the frag's look** (Jason, 2026-12-01: "Can you recolor the grenade for the other
  'grenades'? The image gen flagged a flashbang"): the other seven are Jason's frag grenade with the
  olive body repainted in their Cart Mart colour, shading and dark outline kept (the grey top, the pin
  and the cyan light unchanged): Impact red, Incendiary orange, Flashbang white, Cluster black,
  Concussion navy, Smoke grey, Sticky Bomb green. Codex's pictures are kept as `<id>-old.png` in
  `../Marketplace Art/`. Flashbang (white) and Smoke (grey) are the closest pair.

## 2026-12-01 — Jason's plan for what's left (direction, nothing built yet)
- **Ghost Eyes and the Ghostwalker:** Jason is thinking of "nerfing" the Class Abilities and having
  the Ghostwalker start with a **Ghost Eye**, a new item sold only on the Black Market. Ghost Eyes
  reveal the secret NUL Attribute, and **Awakened abilities go hand in hand with Ghost Eyes**. This
  answers the open "does a Ghostwalker start with NUL?" question once Ghost Eyes exist.
- **Defend and Counterattack:** new Abilities, early ones. "We can make those soon."
- **Disarm and Detain:** Jason's 2026-11-29 rules above; Tackle was built, these two are still hidden
  until built.
- **Big systems, each "its own monster":** the Network / Algorithm Chains (Requests); the Black Market
  with Yomi (the normal currency).
- **Making it an app** is the final step, just before Vector goes public.
- Dropped: the old `doc-updates/Drafts for review.html` review (the game has moved on since).

## 2026-12-01 — Disarm and Detain are built
Jason: "Go ahead and create these actions now." Built from his 2026-11-29 rules (above), under the
Wrestle button with Tackle, with these answers:
- **Unlocks:** Detain at Break Free 2, Disarm at Thievery 2 (some starting characters will have them;
  Jason: "I just wanted to make sure that not 'Every' character starts with them").
- **Timing:** both use Tackle's phases (2.5 s / 2.5 s / 3 s, shortened like Punch).
- **Disarm** (only shows when someone on your hex is holding a weapon): DEX + Disarm vs REA + Dodge +
  the higher of Composure or Break Free, +2 (usual Dodge modifiers apply). Only a critical (double their
  total) works: their weapon goes into your hands (onto your belt if your hands are full) and is yours
  now, like a grabbed spear. A successful Disarm doesn't interrupt. The Gold-Plated Showpiece is +4 to
  Disarm and the Machete −5 (their "once Disarm is built" notes are gone).
- **Detain:** 1) DEX + Brawn vs DEX + Dodge, then 2) STR + Brawn vs STR + Break Free. Only a Detain
  that lands interrupts the target (Jason). Then:
  - The **held** character's only action is **Break Free** (a near-instant roll each time their
    Decision meter fills): their STR + Break Free vs the holder's STR + Brawn; winning ends the hold.
    They can't move (Jason confirmed).
  - The **holder** can **Keep Holding** or **Release** on their turn, or Release any time with the
    "Release …" button under their action. Releasing on their turn costs nothing: the turn carries on.
  - Neither can Hold (wait at 99%) while in a Detain.
  - **Anyone else's attacks** on either of them can't be Dodged and split **25% holder / 75% held**.
  - It ends when someone lets go or breaks free, either is down, or either is knocked loose (pushed).
  - **Map (Jason):** both on the same hex, the holder just behind facing the held character, who faces
    out, away from the holder. "HELD!", "FREE!" and "DISARMED!" pop up on the map.

## 2026-12-01 — Carry Body and Loot are built
Jason: "Carry body will allow you to move at half speed with a body. It's coded in spaceship architect
if that helps at all. Loot should allow players to only loot guns that the character is holding, and it
will simply put those items into their inventory. You can't loot armor, karma, or other items. Just
things in hands and shoulders, or special non-holstered weapons like the Katana." (He went to bed:
"don't ask me any questions, just use your best judgement".) Claude Code's calls are marked *.
- Both show when someone is **down** on your hex (Spaceship Architect also carried only people at 0 HP).
- **Carry Body:** pick them up (*1 s, counts as Recovery). While carrying, your only actions are
  **Move, at half Move Speed**, and **Put Down** (*1 s, counts as Recovery), plus Hold. The body moves
  with you. *You drop it if you're knocked prone, pushed, go down, or get caught in a Detain (either
  side). *Someone already being carried can't be picked up by a second person.
- **Loot:** *2 s, counts as Recovery, takes everything lootable at once: weapons in their **hands**,
  on the **back strap** (shoulders), in a **sheath** (Katana) or a **bag** (Briefcase SMG). Not a
  pistol left in its hip holster, not armor, Karma, ammo or any other item. The weapons go into the
  looter's **inventory** (not equipped), as Jason said; they keep them after the fight, like a grabbed
  spear.
- Map: "PICKED UP!", "PUT DOWN" and "LOOTED!" pop up.

## 2026-12-01 — Guard Up (Defend), rules agreed, not built yet
Jason's idea, then his answers to Claude Code's questions. Jason: don't code it until he says.
- **Guard Up** is an Ability (a new combat action) in the **Milestone lottery**, with no
  requirement (Jason dropped the Dodge 3 unlock): **32 balls** at the first Milestone, **−2 balls
  per Milestone after that**, never below **6** (32, 30, 28 … reaching 6 at Milestone 14).
- **Preparation 0.1 s, Execution 5 s, Recovery 0.** These are fixed: Attribute/Skill speed
  (the 235-point rule) doesn't shorten them.
- During Execution you add **(Dodge × 2) + 3** to your defense score. It stays full for 1 s, then
  drops by 1 every 0.5 s, and it ends when the 5 s Execution ends.
- You can't do anything else during those 5 s (no moving, no attacking).
- It boosts **every** defense roll.
- Being knocked down, pushed back or Detained ends it early.

## 2026-12-01 — Counterattack, rules agreed, not built yet
Jason's design. Jason confirmed Claude Code's assumptions (marked *): "your assumptions are correct".
- **Lottery:** needs **Guard Up**. Balls add up from two sources: Dodge 1: 1 · 2: 2 · 3: 4 · 4: 8 ·
  5: 16 · 6+: 32, plus DEX 10: 1 · 11: 2 · 12: 4 · 13: 8 · 14+: 16 (Jason: "i meant 16 balls").
- It **isn't an action. It's a buff to Guard Up** (Jason).
- **Trigger:** while Guard Up is running, a **melee** attack against you comes out as a critical
  failure. Jason: the attacker's critical failure and the defender's critical success "are one and
  the same, so its treated as one or the other (not a mega crit or mega fail)". That matches
  `resolveOpposed`: defense at least double the attack is one critical failure.
- **Counterattack cancels Guard Up** and you get your turn. You can pick **any action**, but the
  timer only freezes if you **start with a melee attack**. Then everyone else's ATB freezes for
  **3 s**. During the freeze you can make **more than one melee attack**, but you **can't move**.
- **No chains:** a Counterattack can't be countered.
- *Inside the freeze, attacks take their normal phases; one that doesn't fit in the 3 s just
  finishes after the others start moving again.
- *Your attacks can go at anyone in reach, not only the attacker who missed.
- *During the freeze you can do anything except move (for example swap weapons, then attack again).
- *You always get the choice: "Keep Guarding" turns the Counterattack down and Guard Up carries on.
- **Freeze effect (Jason, inspired by Bayonetta's perfect-dodge slow-down):** when the 3 s freeze
  starts, two slow, deep clock ticks play with a descending boom, and the battle map loses about 70%
  of its colour, except the counterattacker, who stays in full colour. *Colour comes back when the
  freeze ends, with a subtle sound of time speeding up again (Jason). *The sounds are made in code by `ui/sound.js` (our own, not copied from the game).

## 2026-12-01 — Guard Up and Counterattack are built
Jason: "go ahead and add it all now". Built as agreed above. Claude Code's calls are marked *.
- **Guard Up** is a button among the actions. Tap it twice, like Prone. A "GUARD UP!" callout
  shows on the map. The bonus shows in the Dodge roll as "Guard Up +N".
- *While guarding, Execution's −2 Dodge doesn't apply. Guarding is all you're doing, and with the
  −2 a low-Dodge guard would defend worse than someone just waiting (+2 in Decision).
- *"Melee" means Punch (and its Custom Strikes) and blade Slashes. Tackle, Detain and Disarm
  neither trigger a Counterattack nor start the freeze.
- *The Counterattack prompt comes before Sidestep. If you still have Sidestep you can hop after it.
- *During the freeze, only fighters' ATB stops (Decision meters and stopwatches). Fire, rockets
  already in the air and Mech reloads carry on.
- *Anyone else who is ready waits in line until the freeze ends.
- *Holding gives up the freeze.
- Note: a starting character's Punch takes 2 s + 2 s to land, so it lands after the 3 s freeze.
  Faster characters (or Custom Strikes) get more out of it.
  Jason: "keep it at 3. its just supposed to be a time bonus, not an automatic counter."
- **Freeze effect:** the map greys about 70% and the counterattacker glows in full colour. Two slow
  clock ticks play over a falling boom (`sound.timeFreeze`), then a soft rising whoosh as time flows
  again (`sound.timeResume`).
- Lottery: `milestonesSeen` on the character counts the Milestones drawn, so Guard Up's balls go
  down. Characters made before this start at 32 and are corrected at their next Milestone.
- Jason confirmed leaving out Execution's −2 while guarding ("yeah leave it out").
- Jason: "while time is frozen, character gets +4 to-hit with actions". Every action the
  counterattacker chooses during the freeze, including the first melee attack that starts it, gets
  +4 To-Hit ("Time frozen" in the dice guide). *An attack chosen during the freeze keeps the +4 even
  if it lands after the freeze ends.

## 2026-12-01 — Mini Abilities (built)
Jason: "a bunch of 'mini' abilities that are rare (2 balls) and have tiny effects ... These would
all have 2 balls in the pool, and that never changes." Claude Code suggested 22 and Jason edited
the list ("all i didn't mention directly i approve"). They are in every character's lottery from
the start, tagged "Rare". The numbers are in config.js `MINI_RULES`.

| Ability | Attr | Effect | Balls |
|---|---|---|---|
| Committed | REA | No −2 Defense during Execution | 2 |
| Quick Recovery | REA | In Recovery your highest defense die isn't set aside (the −2 stays) | **1** (Jason) |
| Coiled | DEX | +1 Defense during Preparation | 2 |
| Thick Hide | HTH | Hits on you during Preparation ×1.25 instead of ×1.5 | 2 |
| Opportunist (Jason's name) | STR | Your hits on someone in Recovery ×2.25 instead of ×2 | 2 |
| Cool Head | INT | +8 s Command Window (Jason: 8) | 2 |
| Slow Panic | WIL | Your Command Window ran out: others at 0.1× instead of 0.2× | 2 |
| First Off the Line | REA | Decision meter starts each fight at 30% (Jason: 30%) | 2 |
| Kip-Up | DEX | Stand Up works like a Move: act right after (Jason) | 2 |
| Hit the Deck | DEX | Going Prone works like a Move: act right after (Jason) | 2 |
| Low Guard | DEX | Prone: −2 Defense vs melee instead of −4 | 2 |
| Door Knocker | STR | Closed doors cost half the extra time | 2 |
| Pack Mule | STR | Carry a body at ¾ speed instead of ½ | 2 |
| Quick Hands | DEX | Draw 0.25 s faster (never below 0.1 s) | 2 |
| Pickpocket | DEX | Loot in 1 s instead of 2 | 2 |
| Steady Aim | PER | Each Aim 0.25 s faster, under Quick Aim's 0.25 s floor: never 0 (Jason asked) | 2 |
| Clear Eyes | PER | Flashbangs don't interrupt your actions; the Decision drop and −4 To-Hit still apply (Jason: "just interrupt") | 2 |
| Shrug It Off | WIL | A Stagger stops you 1.5 s instead of 2 | 2 |
| Deep Breath | WIL | +1 Exertion at the start of each fight, never past the maximum | 2 |

- Jason removed Patient (Hold at 100%), Tiebreaker (win coin flips) and Spear Catcher.
- *Following "reveal only what's relevant", three are kept out of the lottery until you can use
  them: Hit the Deck until DEX 3 (Prone unlocks), Steady Aim until you can Aim, Deep Breath until
  Willpower is found.
- *They use the standard 16-bit card icon for now.

## 2026-12-01 — Abilities tab sections
Jason: "add dropdown sections after 10 abilities unlock. Within each section abilities will be
sorted by color and only list their names. clicking on them will drop down their rules". He
approved Claude Code's section names ("Perfect! you read my mind").
- From **10 Abilities** on, the tab shows closed sections: **Dice, Offense, Defense, Speed,
  Stamina, Milestones, Class, Race**, each with its count. Empty sections aren't shown. Under 10,
  the tab shows the full cards as before.
- Inside a section: names only, in the Attribute colour, ordered STR, DEX, HTH, WIL, INT, PER,
  CHA, REA, then A–Z. Tap a name to show its rules and the Milestone it came from. Jidōhanbaiki's
  shows a "Look inside" button.
- Sections and names stay open or shut while the screen redraws. The section list is in
  abilities.js `ABILITY_SECTIONS` / `abilitySection`. *Anything that fits nowhere goes in "Other".

## 2026-12-01 — Black Market: design so far (not built)
Jason: "before you code anything wait for my approval."
- **Look:** a bare-minimum old IBM-style terminal. A very dark green screen with animated
  imperfections, green-only 8-bit graphics and green text, lots of /-()[]+ and odd symbols, and
  most letters swapped for lookalike characters that are still readable. An item is a few green
  pixels plus its price and stats in text.
- **Works like Cart Mart**, but you pay in **Yomi**. After an order:
  1. The GM gets an inbox message and enters a drop **time and location**.
  2. The PC gets that info **1d20 minutes later**. The GM rolls manually or the app rolls.
  3. When the player gets the message, the GM gets an inbox message with **Received**.
  4. When the GM taps it, the item goes into the player's inventory.
- **Yomi** can only be given by the GM. Getting some for the first time shows a **Yomi count**, in
  IBM green text, near the bottom of the Equipment tab.
- **For sale for now:** Ghost Eyes only, as a placeholder with no game mechanics yet.
- **Unlock (Jason, replacing "Computers 6"):** the party needs **(number of PCs × 25) points**.
  Each player is worth **their Computers × the Milestones completed**, counted fresh every time
  (Jason chose this over banking points at each Milestone, so raising Computers counts back to
  the first Milestone). The GM side of the app keeps the pool. Once it reaches the target, the
  Black Market is unlocked for every player from then on, even if the pool later drops.
  Example: 4 PCs need 100; Computers 3 after 5 Milestones is worth 15.
- **Yomi vs Karma (Jason):** 1 Yomi is worth about 250 Karma, for pricing, but the two can never
  be exchanged. "Yomi is like the secret currency in john wick. only certain people value it."
- To decide later: whether the 1d20 is game-clock or real minutes; whether the dealer can scam
  you; Ghost Eye price.
- **Art (Jason loved the first drafts):** 16×16 green pixel pictures for the logo (a skull, with crossbones under it in place of the
  two bumps, per Jason), Ghost
  Eye, Yomi coin, dead drop (a crate on a parachute) and drop point (a map pin). The drafts are in
  `03 Other Resources/Black Market Art/`.
- **Red (Jason):** "Its the year 2081 ... it can display 'red' as well as green." Rare icons and
  text on the Black Market can be red. Then (Jason: "too much red"): the skull is green except its **eyes, which are pure red and
  angry** (slanting down toward the nose, 10 pixels; Jason: "thats the only red for that graphic"),
  Every Black Market picture gets red the same way, one deliberate accent and not too much
  (Jason): the Ghost Eye's iris, the Y on the Yomi coin, a strap round the dead-drop crate, and the
  target ring in the drop-point pin. and 0–2 random characters per line of text
  were red. Then (Jason: "changed my mind on text red"): those **0–2 characters per line are a
  slightly darker green** instead. Text is never red. This is a Black Market-only exception to "red is reserved for game-wide pauses".
- **Start screen (Jason):** nonsense text types out line by line, with the red-eyed skull drawn
  among ASCII noise. The last line reads "access available transactions Y/N?" with a bold **Y**.
  Tapping the Y opens the list of items for sale. The skull is drawn as true square pixels, exactly
  like the pixel art, centred between two columns of ASCII noise (Jason: "Lock it in"). Mockup:
  `03 Other Resources/Black Market Art/black-market-boot.html`.

## 2026-12-01 — Black Market built
Jason's last details: the 1d20 minutes are play-clock minutes, like Cart Mart; Ghost Eyes cost
**25 Yomi**; no scams yet. Built as designed above (engine/blackmarket.js, ui/blackmarket.js,
css/blackmarket.css). Claude Code's calls are marked *.
- **GM:** "Yomi" is a reward in Prompt & Give. A **Black Market** card there shows the unlock points
  (each PC's Computers × Milestones), and says "open for every player" once unlocked. When the
  points are reached, every player gets a message and the GM's inbox notes it.
- **Player:** after the first Yomi, "¥ΘΜΙ :: n" shows in IBM green near the bottom of the
  Equipment tab. Once unlocked, a "ßĿΛСҜ МΛЯҜΣΓ" button below it opens the terminal: the
  typed boot screen, the skull, then "Y/N?". **Y** lists the Ghost Eye. *An order asks "pay ¥25?"
  before it pays, and open orders show their status on the terminal.
- **Order:** the Yomi is paid at once and the GM's inbox shows it with **Drop time**, **Drop place**
  and "Player hears in" (1–20, or **Roll d20**). After that many play-clock minutes the player gets
  the time and place as a message. The GM's inbox then shows **Received**; tapping it puts the item
  in the player's inventory (under Other items).
- *Explore Features: everyone has 99 Yomi and the Black Market is open; with no GM, an order drops
  5 seconds later "in the dumpster behind you" and goes straight into the inventory.
- *Yomi stays in saved character files; orders still in progress stay with the room, like Cart
  Mart deliveries. The unlock is saved with the campaign.
- *The Ghost Eye reads "An eye that sees what isn't there." (no hint at future rules).
- **Unlock card (Jason):** when the party unlocks the Black Market, every player gets a
  **BLACK MARKET UNLOCKED!** card (like Hold, Tackle and Prone) with the red-eyed skull as its icon,
  in Black Market green: "No names. No refunds. No Karma." It points them to the Equipment tab.
  Confirmed: the Black Market lives on the same tab as Cart Mart (the Equipment tab); Cart Mart's
  button is near the top, the Yomi count and Black Market near the bottom.
- **Sound and typing (Jason):** the intro "was too quiet": a high **tink** plays per typed character.
  Then: every Black Market screen types itself out like the intro (the item list, the pay prompt,
  order updates), with a tink on every other character; pictures and boxes appear as the typing
  reaches them.
- **Skull sound (Jason: "you decide"):** while the skull draws in, a low buzzy pulse per row that
  climbs in pitch (blank rows stay quiet), then a short low growl when it's whole.

## 2026-12-01 — Adaptive battle music, hits and settings
Designed and approved on a listening page first (`03 Other Resources/Music/vector-club-groove.html`;
full notes in `03 Other Resources/Music/music-rules.md`). Claude Code's calls are marked *.
- **Songs (Jason):** Boss Fight, Neon Siege, Steel Groove, Cathedral, Undertow. **The GM picks the
  song in Settings**; the GM can change it mid-fight by backing out to Settings (it switches on the
  next bar). **Music only plays during a fight.**
- **Levels (Jason):** Lounge until the first damage → Tension. Any one character damaged twice →
  Combat. In Combat, Stability (or Core) damage → Critical. In Critical, Core damage they survive →
  Last Stand. A death drops one level, never below Tension. Healing doesn't change it. Every
  character counts (no Boss switch). *One hit moves it up one level at most; Armor damage counts.
- **Endings (Jason):** Victory: a triumphant finale and an animated "VICTORY!" card. Every player
  down: a downer and "GAME OVER" (G, A, M, E drop one at a time, then OVER at once).
- **Hits (Jason):** a damage riff whose size is the number of digits − 1; 1–99 is quick stabs
  (1 under 10, 2 for 10–29, then one per 10 damage). A crit plays one of two crit sounds at random.
- **Who hears what (Jason):** the GM's speaker plays the music; players' phones play the riffs.
  GM master switches: music on players' phones, hits/crits on players' phones, hits/crits on the
  GM's own screen. Everyone (players and GM) gets **Master, Music and Effects** volume sliders.
  **Defaults (Jason):** song **Neon Siege**; volumes Master 100% / Music 70% / Effects 100%; music on players' phones
  off; hits on phones on; hits on the GM's screen off; hit riffs: all; crit sound on; Victory/Game Over cards on;
  check results on; check results in a fight off.
- **Check result cards (Jason):** SUCCESS! / FAILURE (+ critical versions), 1.5 s, chimes, success
  springs up and floats away, failure drops in and falls. Players can turn them on/off separately
  for checks and combat checks. To be previewed for approval before it goes in.
- **Critical checks (Jason):** a skill check with a target number crits on **double the target
  number or more**, and crit-fails on **half the target number or less**. A self-imposed check has
  no target number, so it can't succeed, fail or crit; checks from a GM prompt or Quick Check can.
- **Result text (Jason, approved on `03 Other Resources/Result Text/result-text-v2.html`):** after a check the GM
  sends with a target number, the player's screen flashes the result. It's text only (not a card): a pixel font with a
  solid outline over an 85% see-through fill, and 4 fading echoes. SUCCESS! pops up tilted, keeps turning and floats to
  the top right, with three rising echoing notes. FAILURE is red: it catches on its left edge and sags, then falls
  turning about 95°. CRITICAL SUCCESS is rainbow, grows twice and plays "Level Up" (a fast arpeggio and a ding).
  CRITICAL FAILURE catches the same way, then spins wildly as it falls. Settings: "Check results" and "Check results
  in a fight" (*temporary defaults: on / off).

## 2026-12-01 — Jason's final list of objectives
"Provided I don't get any more crazy ideas":
1. Intro screen animation
2. Better main menu look
3. Black Market items:
   - Ghost Eyes (new Ability balls added to the pool)
   - Weapons (×1.01 Mult Mult per Milestone)
   - Cybernetics
   - Drugs, called something else (like Stims or DNA Enhancers): huge temporary bonuses, but permanent stat downgrades
   - Black Market Tools: hacking devices, EMPs, things that cause citywide chaos
   - Black Market Data: "Where is [name] right now?"
   - Direct Network Profile slider manipulation
   - Direct Vector Score alterations
   - Database name alterations (change your name, age, sex, blood type, etc.)
4. Race Abilities
5. Class Abilities
6. Final touches

## 2026-12-01 — Two notes from Jason
- **No "Escape the Network" tagline** ("the players aren't actually trying to escape anything"). It's gone
  from the new menu preview. The cover image (assets/cover.jpg) still has it painted in.
- **The Vector Score counts up instead of down** (Jason: "literally the only thing changing are the
  direction of the numbers"). A pure flip, every number is 100 minus the old one: start **35%** (Jason chose
  the pure flip over 45%); gibberish from 50% (all five lines by 70%); meters above 75%; true ratings from 82%;
  plain words at 90%+; red and glitchy toward 100%; anomaly ("Vector") above 60%; each session +3–5%. *The range
  is 0% to 200% (it was −100% to 100%). *Saved characters and campaign files are turned around once on load.
  *Wording that described the direction was flipped to match: the profile says "The Network fails to predict
  your outcomes 35% of the time. Most civilians sit at 5–15%", and backstory options say the score "jumped" or
  "spiked" instead of "dropped", "tanked" or "crashed".

## 2026-12-01 — New intro and main menu (preview, not built yet)
Preview: `03 Other Resources/Main Menu/network-menu.html` (https://claude.ai/artifact/E5vrAwoF36mWptZkyN1TTY).
Jason's design: a near-black, slightly green screen with very faint static and big stray glyphs (about one a
second, gone in a third of a second); "Loading Network..." types out for 6 s; it brightens, flashes green to
white, and the menu types itself out, each line at its own random time and speed. VECTOR builds from gibberish
→ angles → solid chunky pixel letters (like the result text), and its last ~10% takes a long time, glitching.
A barely-there pulsing hum, quiet 8-bit computer alerts now and then, the Black Market's typing tink. Choosing
an option ticks, everything deletes at random, and the next screen types in (no flash, no loading). Characters
never move while typing. Typing is slow, with occasional stalls. No tagline. Font: **Press Start 2P** (free, chunky
8-bit arcade letters; Jason: "I love it"), replacing Pixelify Sans. Later fixes from Jason: no letter ever
moves once it's on screen (the font loads first, the layout is anchored, every line's size is locked);
smaller stray characters; darker static; a soft double tick on choosing; no punchy burst in the flash.
- **Join:** the room code box sits on the Join screen (no separate screen); same font, tink per key; after 4
  characters a slightly larger ENTER types itself out, fading from dim to bright green.
- **The whole first questionnaire animates like this** (Jason: "first impressions are a big deal"): every
  screen of the GM's campaign setup and the player's character creation types out with the same reveal,
  tinks and screen changes. The dim status lines are random picks from lists (Jason is adding to them).
- **Round of fixes (Jason):** TAP TO CONNECT and Loading Network are centered on screen. Paragraphs delete
  by random characters vanishing throughout (about half a second). The race step shows "CHOOSE RACE"
  centered in a fixed area; picking a race deletes it and that race's description types into the space
  After three questions are answered, every page finishes typing 2 seconds sooner.
- **Buttons (Jason):** every "< BACK" is in the darker green. On the race step there's no NEXT: once a race is
  picked, a larger, brighter "CHOOSE [RACE]" types out in that slot, and tapping it confirms.
- **Long text always types out** (no tap to skip). A paragraph's sentences type at the same time, each
  starting at a random moment and speed, so a later sentence may finish first.
- **Clickable right away (Jason):** menu buttons can be tapped before their text finishes typing.

## 2026-12-01 — The race "Greys" is now "Grey"
Jason: rename it throughout the app. The race list, its description key, the eye colours for random IDs and
the tests use "Grey". Saved characters, character files, campaign files and saved room setups that say
"Greys" are renamed when they load. *Plural words inside descriptions ("Some Greys seem to have souls",
"Tall Greys") and the sprite file "Greys-Revised" were left as they are.
- **Flavor lines (Jason added his own):** Main, Host, Join, Campaign setup and Character creation each got
  Jason's lines (e.g. "NEURAL NETWORK.......SELF-AWARE", "GM....PROCRASTINATING", "I ATTACK THE DARKNESS!",
  "MURDERHOBO WARNING"). "VECTOR SCORE.... 35%" on Join rises 1% every 6 seconds; one Character creation line
  is fresh gibberish each time. *Spelling fixed: NEURAL, ALGORITHM, ALIEN. The lists live in the preview's STATUS.

## 2026-12-01 — Phone-test tweaks to character creation
Jason tested creation on a phone. Changes:
- **Color ID:** the color step is "Choose your Color ID" ("your ring on the map"); no "ATB" in player text.
- **Award wording:** Class text says Abilities may be offered "after you receive an award" (not "Milestone").
- **Questions type in within 6 seconds:** on campaign setup and character creation, every line finishes typing
  within 6 s of the screen appearing (typing speeds up to fit).
- **Topic headings** ("Who you are"...) show only on the first page of each topic.
- **Notes** ("Skill 1 of 4"...) sit smaller, on their own line. "...and kept the rent paid?"
- **Vectors explained at once:** a lead-in that mentions Vectors has the definition right under it.
- **Finished-story preview:** the hum stays, no alert blips.
- **Last creation screen:** no preview of the sheet or what the Skills reveal.
- **First visit after creation:** the screen is dimmed and only "Something new!" can be tapped; after the
  award cards, a red arrow points at the Character tab: "Here you can see your stats, and newly unlocked
  Attributes." Tapping the tab (or the note) opens it.
- **Join on phones:** ENTER closes the keyboard first, then reads the code, so a code typed and then ENTER
  works with one tap; what was typed is kept.

## 2026-12-01 — "Something New Button" setting
Jason: a player setting, off by default. On: unlock and award cards wait behind the "Something new!" button
and open only when it's tapped (one tap opens everything waiting). Off: cards open on their own as before.
Saved on the device (`vector.somethingNewButton`).

## 2026-12-01 — The hum stays on the terminal screens
Jason still heard the opening screens' hum later on. The hum now fades out on screens without the terminal
look (the GM lobby, the player's waiting screen) and fades back in on return.

## 2026-12-02 — Milestone pacing (advice for the GM guide)
Jason: 4–6 Milestones in session 1, one fewer each session after that, then one Milestone per session plus
one after each battle. With 5 → 4 → 3 → 2 that's 14 Milestones by the end of session 4 (when Guard Up's
odds bottom out), then about 2–3 a session (1 or 2 battles). Simulated finish lines for one character
(current pool: 76 shared + 35 Race/Class placeholders): about 125 Milestones to own every Ability and max
every Attribute when taking an Ability whenever one comes up; about 221 when strictly alternating XP and
Abilities; a 4-player party at 45 Milestones owns about 29% of the shared pool between them.

## 2026-12-02 — Jason's morning ideas (built at "#commit")
Jason: "don't code until i say #commit". Also: **"if i ignore your questions assume im fine with your
decisions"**, so Claude Code's suggestions that Jason skipped count as agreed (marked *).
- **Common-sense actions need no card.** Carry Body and Loot stay basic actions for everyone: they only
  show when someone is down on your hex. Jason: "Some rare common sense abilities like that dont need cards
  when they aren't constantly available in combat."
- **Random Music (GM setting).** Off by default*. On: each fight plays a random one of the 5 songs*, never
  the same song twice in a row*. The GM's computer rolls it when the fight begins and shares it, so every
  phone hears the same song. Switch in GM Menu → Settings → Fight music and on the fight page's Settings;
  the Song picker dims while it's on.
- **First-run tutorial.** Plays once for a new character, right on the home screen, *before* the award
  cards (they wait). Forced taps (only the pointed-at thing works), a "Skip tutorial" link*. Order: Stats
  tab → Skills only ("Right now you have 4") → Vitals (HP, Stability ○ / Core ✕, −1 per lost ✕, Move
  Speed) → Abilities (the stopwatch: Preparation = winding up, committed; Execution = ×1.5 damage and −2
  Dodge if hit; Recovery = best die set aside if hit) → Network → Equipment (tap the tab again to close) →
  the decision puck → Settings → inbox → an arrow at **"Something new!"** (the Attributes unlock) → the
  Stats tab again ("New unlocks") → the dice ("add your dice together, plus your Skill"; with 3+ dice
  already it says top two, and that damage adds them all*) → starting Abilities, if any → black screen,
  green typed "Welcome to Vector". Jason corrected "You can still change your mind" in Preparation: you
  can't change your action. The Attributes stay hidden on the Stats tab until "Something new!".
- **Every tutorial can be replayed from the inbox** (a Replay button). The tour replays with Next buttons
  and no forced taps.
- **Later tutorials:** *Your top two dice* (the first time an Attribute has 3 dice; damage still adds them
  all), *Threshold* (when HTH is revealed, with the character's real numbers: any damage breaks at least 1
  mark, damage past the Threshold spills into the next; Jason moved it from HTH 2 to the reveal because
  hidden HTH is 1 point per mark and the reveal is the big jump), *Armor* (the first time armor is worn),
  *Caught in Recovery** (the first Dodge rolled while in Recovery).
- **A fight can unlock a hidden Attribute.** A hidden Attribute counts as Rating 1 (1d4). The first time a
  PC rolls it in a fight (To-Hit, Dodge/Defense, or a Punch's STR damage), it unlocks at Rating 1 and the
  NEW ATTRIBUTE UNLOCKED card pops up *before* the roll (the roll window waits; the clock already waits for
  rolls). With the "Something New Button" setting on, the card waits behind that button instead. NPCs never
  unlock*. It stays unlocked after the fight (saved back to the party). Note: **Dodge rolls REA** (the
  default Defense), not DEX, so a Dodge unlocks REA.
- **26 Letter Publishing signature** on the main menu, bottom-left, small and dimmer green*: starts ~5 s
  after the menu appears, forms from glyphs like the VECTOR logo, then "LETTER PUBLISHING" types in the
  menu font. Main menu only, once per page load*; smaller on phones and never blocks a button*. Source:
  `public/img/26-letter-publishing.jpg` (the mark is a 24×24 grid in `ui/terminal.js`).
- **Hit flash and action frames.** A character hit on the map flashes red briefly (code, every sprite and
  Mech; gentler with Reduced effects). Sprite sheets may grow to 6 frames (384×64): standing, walk A, walk
  B, prone, **melee**, **shoot**. Melee shows during the Execution of Punch, Slash, Tackle, Detain, Disarm;
  shoot during Fire Gun, Fire Rocket, Throw. 4-frame sheets keep working (standing instead). The Prompt
  Guide asks for the two new poses. Before the first 6-frame sheet goes in, the other places that assume
  4 frames (the Vitals walker, the menu's sheet view, the print sheet, the thumbnails in main.js) need the
  same fix. **Icon count:** Jason will revisit later (trim to ~24 or keep all).

## 2026-12-02 — Evasion Abilities follow REA (Dodge's Attribute)
Jason "forgot REA is used to dodge" and asked to move the two evasion Abilities that leaned on DEX:
- **Counterattack**'s second ball source is now **REA** Rating 10: 1 · 11: 2 · 12: 4 · 13: 8 · 14+: 16
  (was DEX). The Dodge source is unchanged.
- **Coiled** (+1 Defense in Preparation) is now a **REA** Ability (its tint; its balls are unchanged).
- Kept on DEX: Low Guard, Hit the Deck, Kip-Up (they're about going prone); Composure (a DEX Skill) still
  feeds Poise and Sidestep.

## 2026-12-02 — Rarity Detector and One Free Reroll (Milestone lottery Abilities)
Jason's two new Abilities, built at "#commit". Balls add up across sources.
- **Rarity Detector** (INT): at a Milestone, each offered Ability shows a **rarity word only**, from its
  balls in that character's lottery: 1 = **Rare**, 2–3 = Uncommon, 4–9 = Common, 10+ = Frequent
  (Claude Code's tiers, Jason agreed). "Rare" waves letter by letter with a moving rainbow gleam (Jason);
  still with Reduced effects. Balls: INT 5: 1 · 6: 2 · 7: 4 · 8: 8; Gambling 1: 1 · 2: 2 · 3: 4;
  Intuition 1: 2 · 2: 4 · 3: 8.
- **One Free Reroll** (CHA; Jason renamed it from "Reroll"): once per Milestone award, a 🎲 Reroll button
  redraws the offered Abilities. Cards locked with Lock-On stay; the new draw never repeats the cards just
  offered; the GM's computer does the draw. Balls: CHA 4: 1 · 5: 2 · 6: 4 · 7: 8 (Jason raised the
  start from CHA 3); Persuade 1: 1 · 2: 2 · 3: 4; Gambling 1: 1 · 2: 2 · 3: 4.
- Gambling now feeds Practice Roll, Jidōhanbaiki, Rarity Detector and One Free Reroll.

## 2026-12-02 — Signature: bigger, centred, later
Jason: the 26 Letter Publishing logo was "too small to read. enlarge it, bring it up a bit center it,
and delay it appearing by 8 more seconds." Now 170 px wide (130 px on phones), centred along the bottom,
raised to 9% of the screen height (7% on phones), and it starts forming 13 s after the menu appears.
- Jason added a byline: **"A GAME BY ZOMBIEMOUSE"** above the mark (capitals, like "LETTER PUBLISHING"*).
  It types first; then "LETTER PUBLISHING" types, and halfway through that line the mark starts forming.
- Jason: "There isn't supposed to be a space between letter and publishing" (one word: LETTERPUBLISHING; Claude Code first misread it and widened the space), more room between the byline and the mark,
  and ZOMBIEMOUSE on its own line. The byline is
  "A GAME BY" / "ZOMBIEMOUSE", with a gap of about a ninth of the mark's width above the mark.
- Jason: "ZOMBIEMOUSE" letters "randomly glitch on occasion". Once the signature has formed, every
  2.5–7 s* one to three of its letters flicker through random glyphs for about a quarter second, then
  settle back. "A GAME BY" and LETTERPUBLISHING stay still; none of it with reduced motion*.
- Jason: "wait 3 seconds after the main menu loads and all text is typed out before the Zombiemouse + logo
  animate. if the main menu is returned to (via back button) keep this rule." The signature now starts 3 s
  after the menu's text finishes typing (replacing the fixed 13 s), on every visit. Leaving the menu removes
  it at once*, and each return builds it fresh from nothing.

## 2026-12-02 (night) — Intro and tutorial notes
Jason's notes on the intro ("If you have no questions about any of these, #commit and push"):
- **GM setup:** starting Karma, gear, bonus XP and bonus Reverence are one page, "What do characters start
  with?", with one Next (was four pages). Setup is now 8 questions with mandatory/optional backstory.
- **Papercut:** "Doing what?" has a new answer, "While doing something mundane", which suits a papercut
  ("...a nasty papercut you got while doing something mundane") and any of the broken bones.
- **Tutorial (first run):**
  - Only characters made with the backstory questions get it. Hand-built characters and ones loaded from
    a file don't. There is no "Skip tutorial" button. A replay from the inbox can still be closed.
  - The menu's hum keeps going through the whole tour. It starts on the first tap if sound wasn't on yet.
  - Right after "These are your Skills", "Something new!" shows with the Stats tab still open. Once the
    unlock cards are done, the Attributes fade into the Stats tab one at a time, each with a soft rising
    blip*. Then the dice note, then Vitals, Abilities, Network, Equipment, the puck, Settings, the inbox and
    any starting Abilities.
  - Stopwatch note: "Every action has a stopwatch. Yellow is Preparation, pink is Execution. Once those two
    phases complete you resolve your action, then pass a recovery time." Jason wrote "red", but the
    stopwatch's Execution colour is magenta, since red is kept for game-wide pauses. So it says "pink"*.
  - "the decision puck", not "your", and the note shows the colour circle the player picked in creation.
  - The "Your backstory" popup is gone.
  - The end: a flash like the intro's, then the black Network screen (static, stray glyphs) where "Welcome
    to Vector" types out like "Loading Network..." with the typing tinks. After about 2.5 s it fades to the
    home screen over 2.5 s while the hum fades out over 3.5 s*.
  - The tutorial notes type themselves out, every line at once, all done within about 1.5 s*.
  - When the dice note already explained "top two" (3+ dice), the "Your top two dice" tutorial goes
    quietly into the inbox instead of popping up after the tour*.
- **Threshold tutorial:** shows the next time the Vitals tab is opened while Threshold is 4 or more (not
  during the tour). Simple words, with pictures of the real HP marks: your marks, then the marks after 1
  damage, after Threshold damage (1 mark), after Threshold + 1 (2 marks) and after 2 × Threshold + 1
  (3 marks), plus what a broken mark looks like. The inbox replay shows the pictures too.
- **Status lines:** "007•313•5963 • 270•558•1710" is now two lines: "> 007•373•5963.......CHEAT CODE
  ACCEPTED" (Jason's digits: 373, where the old line had 313) and "> 270•558•1710....BEVERLY LOVES YOU."
  Both are in capitals like the other status lines*.
- **26 Letter Publishing mark:** while it forms, the gibberish in its empty cells is patchy. Most cells
  next to the shape flicker, plus a few stray patches and specks. So the square outline doesn't show until
  it's finished*.
- **Phone zoom:** phones zoomed in when a text box was tapped, because its text was under 16 px. On touch
  screens every text box, number box, dropdown and message box is now at least 16 px. Jason saw the
  before/after pictures and likes the larger fields. The name box grows wider with its text.

## 2026-12-02 (late) — More intro tweaks
- **Human description** no longer mentions other races: "Most of Earth, and the people every system was
  built around. Humans run the shops, fill the offices and keep the lights on, and most never question
  the system they live in. They have no special gifts, just grit, luck and a knack for adapting to
  anything. The Network watches humans closer than anyone, which is exactly why the clever ones have
  learned to slip through its cracks."*
- **Story lead-ins:** a question that follows on from the last answer picks up its thread, shown as a line
  above the question (engine/backstory.js `leadIn`)*. Jason's example: after "Something better came
  along", "It turns out your lead on a better job was a scam. Then things got rough." Covered:
  - The kid type → "…you were a natural at…" (e.g. "Always the first one over the fence…").
  - Why you lost touch, or who raised you → the first job.
  - Why the job ended (all 8 reasons) → "Then things got rough."
  - The worst of it → what got you through. The question drops "kept the rent paid" when you were in a
    car, homeless or surviving.
  - → the hobby.
  - The Debt follow-ups: "How did you break it?" / "How did you crack them?" / "How did you get a papercut
    that bad?"; "What was [friend]'s sure thing?"; Black Market "How do you know [name]?".
  - The finished story agrees: "The lead on that better job turned out to be a scam."
- **Tutorial, Network tab:** "This tab may look familiar. It's the profile The Network has gathered about
  you. The longer you survive in Vector, the higher your Vector Score, and the harder it becomes for The
  Network to keep track of you."
- **Tutorial, the puck:** it animates as if a fight had started: the slice fills over 3 s, pulses when
  full, then starts again*. The player's colour is a full-size circle (the creation picker's chosen swatch,
  38 px) up and to the right of the note, labelled "your color".
- **Tutorial, the end:** the text glimpsed in the middle of the screen during the flash was "Welcome to
  Vector" showing untyped for half a second; now it's hidden until it types. When the screen goes black
  every sound stops (the hum and alerts are cut). Only the typing is heard as "Welcome to Vector." (with a
  period) types out.
- **Dice colors on checks:** Jason, as a player with Dice colors on, saw self-checks roll all green. Checks
  (GM-asked checks and self-checks, 3D or type-in-your-dice, and the Explore self-check) now use the
  setting too: each die takes its Attribute's colour, and an exploded die takes its own Attribute's colour.
- **Inbox notes are per character:** Jason's new INT 2 character showed "Insight: Formulas (INT 3)" in the
  inbox. Its Skills were white, which is right for INT 2 (Skill colours come with Formulas, INT 3). The
  note was left by an earlier character on the same phone: unlock notes and tutorials were kept per
  device. Now each character has its own list. A new character on a phone that had others gets its own
  tutorials and unlock notes. Characters from before this change start with an empty inbox, and may see
  a tutorial card once more*.

## Backstory wording varies per character (2026-12-02)
- Jason: stock lines like "never talk about money" repeat between players; give them 1 or 2 alternatives so compared backstories don't match.
- \* 65 stock sentences (childhood, friends, family, job endings, rough years, every campaign hook) each have the original plus two alternatives (`VARIANTS` in `engine/backstory.js`). The character's creation seed picks one per sentence, so a character's story never changes, but two characters rarely share more than a third of those lines.

## No glitch characters on "Welcome to Vector." (2026-12-02)
- Jason: get rid of the background glitch characters that pop up on the "Welcome to Vector." screen. The stray characters are hidden there; the faint static stays.

## Black Market weapons plan; mechs their own category (2026-12-02)
- Jason: no crossbows, throwables or stun guns in the Black Market; one proximity mine. Mechs are still sold on the Black Market, but as their own category (not counted with the weapons), and every mech uses the same weapons.
- Draft list (not built, waiting on Jason's numbers or approval of a preview): lock-on smart gun (shots can't be Dodged while line of sight holds), laser rifle, laser pistol, proximity mine, a new rocket launcher.
- Jason: almost all Black Market weapons have a "mult mult": every multiplier on the hit is scaled by it. Example: ×4 and ×2 with a ×1.25 mult mult become ×5 and ×2.5 (so ×8 becomes ×12.5). The mini nuke launcher has none.
- Jason's Black Market list: 5 mechs (own category, same weapons); homing rifle; an Aliens-style pulse rifle with flamethrower and grenade launcher; a sonic shotgun; a nano-poison gun whose damage grows over time on its own; two overpowered energy weapons (Perfect Dark Farsight style); a mini-nuke rocket launcher; a deadly proximity mine; a Metal Gear Rising-style katana; a gatling mini-rocket launcher. *Names will be our own, not the games'.
- Jason: the mult mult only scales multipliers of ×1 and up (a ×0.5 burst halving stays ×0.5).
- Jason: most Black Market weapons get "+ mult mult equal to Milestones × 0.1", so it grows with the campaign. *Read as: mult mult = its base (×1 if none is given) + 0.1 per Milestone completed, e.g. 3 Milestones → ×1.3.
- Jason: the "mult mult" is called **Amp**. Most Black Market weapons use the Milestone Amp; some have a fixed Amp that ignores Milestones. Jason: whichever gives ×2 at Milestone 10, so Amp = 1 + 0.1 per Milestone (not 1.1 compounded).
- Jason: **Amp rounds** on the Black Market: bullets that Amp any weapon. *Open questions (my suggestions apply if Jason skips them): a box for every ammo type; fixed Amp ×1.25; on a weapon that already has Amp the two multiply (×1.3 × ×1.25 = ×1.625); loaded like any other ammo.
- Jason: **Cybernetics** are how melee gets Amp (Amp rounds are for guns). Details to come.
- Jason (2026-12-03), the Amp moment in the damage show: everything animates as normal, then as the last step "AMPLIFIED ×(value)" slaps down in big text over the damage number. As it rises and fades, each multiplier still on screen (only the ×1-and-up ones) counts up to its Amped value one at a time, then the damage number updates. *Suggested: magenta (red is for game pauses), a rising blip per multiplier and a heavier hit sound for the slam; Amp rounds and a weapon's Amp show as one combined value.

## 2026-12-04 — Batch: intro tap, logo sound, silhouettes, Color IDs, drone buzz
- **Tap to connect:** the whole first screen is the button, not just the words.
- **Logo sound:** the VECTOR title and the 26 Letter Publishing mark make a deep version of the typing tick as each cell locks into place*.
- **"Loading Network..." flash fixed:** the line was shown fully written for half a second before typing; the letters are now hidden the moment it appears.
- **Silhouettes:** 10 human ones (4 new: curly hair, which replaces the alien head, buzz cut, glasses, ponytail). Greys get 5 of their own (almond eyes, tall dome, wide head, hooded, round eyes with a collar)*. Draco Prime use the human set with reptile eyes (slit pupils). Nordic Flaxen use the human set. Numbering: 0-9 human, 10-14 Grey; a race change keeps a matching one.
- **Color IDs:** no two characters in a room share an exact color (a close shade is fine). Taken swatches are dimmed and crossed out with the owner's name; a custom color that matches exactly can't go forward; the GM's computer rejects it too (whoever finishes first keeps it). The fight sheet's color picker refuses another fighter's exact color.
- **Drone buzz:** Cart Mart's delivery drone buzzes in before the doorbell, getting louder as it arrives, panning right to left, its pitch dropping as it leaves. Off with Reduced effects*.

## 2026-12-04 (second batch): backstory jobs, kid types, more unique stories
- Lead-in lines above backstory questions: same size, font and colour as the question, no box, reading as one section (approved on a preview).
- Skill jobs: Thievery a thief; Firearms a security guard; Melee an underground boxer; Break Free a security auditor; Dodge a delivery runner; Navigate a Cart Mart air traffic drone controller; Awareness a CCTV camera monitor*; Vehicles a getaway driver*. (* = my suggested answer; Jason didn't pick.)
- New kid types: Troublemaker, Bookworm (button says just "Bookworm"), Caretaker, Curious (suggests Investigate, Awareness, Intuition).
  - * Their "How you got here" questions borrow an older type's: Troublemaker → Adventuresome, Bookworm → Quiet, Caretaker → Popular, Curious → Oddball. Agency, Corporate and Kizmet starts get their own lines.
- More unique backstories*: a Race line (childhood), a birthday-season line (after "You were born on…"), where the nickname came from (6 origins, picked by seed), and a hobby line for every Skill 4 ("That's how you got good at X."). Every new line has 2 alternate wordings. Class stays out of the story.

## 2026-12-04 (third batch): the roll reveal
- **Roll reveal (Jason):** after the 3D dice land, while they're still on screen: the Difficulty slaps down, then
  "RESULT" (top two dice), "SKILL" and every other modifier (Core, gun mods, Phase, Guard Up...) slap down one by one;
  they go away and the total counts up quickly; then SUCCESS!/FAILURE/the criticals play; then the Reverence reroll
  screen if it's affordable, otherwise the result goes straight through. A reroll plays the whole thing again.
- Every roll but damage (damage has its own show): GM checks, sheet self-checks, To-Hit and Dodge/Defense.
- No difficulty → "UNKNOWN DIFFICULTY", the total, and no SUCCESS!/FAILURE. *A To-Hit against someone who can Dodge
  is "unknown" (the Dodge hasn't been rolled); against a Mech, a rocket or a grenade it's their fixed number. A Dodge's
  difficulty is the To-Hit; *a tie that would go to the coin flip shows no verdict.
- Always plays in full. Settings "Roll results" / "Roll results in a fight" turn the whole reveal off (Jason: 7-B).
  *The fight switch now starts on.
- Built straight into the app (no preview, Jason: 8-b). *Only the device that rolls shows it; the GM's screen
  doesn't replay a phone's roll yet. *Physical dice entry has no reveal (no dice on screen).

## 2026-12-04 (fourth batch): sound stops when the app is closed
- Jason: "There were a couple of times that I close the app and the background sounds still play" → "fix and #commit".
- All of the game's sound (music loop, terminal hum, effects) pauses whenever the page is hidden: another app, the home
  screen, a locked phone, a minimized window or another browser tab. It resumes when the page comes back.
  The iPhone Silent-switch workaround ("playback" audio) stays on while the game is showing.
- *On the GM's computer the music also pauses while the GM is on another tab or has the window minimized.

## 2026-12-04 (fifth batch): playtest feedback (making a character with Jason's wife)
Character creation
- Typing finishes about 15% faster in creation (every wait × 0.85; the 6 s cap is now 5.1 s).
- Oldest age by Race: Human 70, Nordic Flaxen 700, Grey 250, Draco Prime 1000. An alien over 200 sees
  "Earth January"… in the birthday picker, and the story reads "born on Earth March 4, 1780". *Dates centuries
  back are fine (Jason: default).
- Aliases, Birthday and SS# take a whole row on the Network ID, so long values fit.
- Skill questions: "Choose One" in yellow at the top; once a Skill is picked a second Next sits beside it;
  "Based on your story so far" over the suggestions; "Explore other skills" (was "Every Skill") flashes every
  4 s; Skills already chosen aren't listed at all.
- "Question X of Y"; "Question X of around Y" until the branching answers are in (parents, losing touch, why the
  job ended, the kind of kid). *Unknown branches are counted as they most often go (knew a parent, lost touch).
- American spelling: labor (and *neighbor, math, color, which were also British).
- Karma (Jason): underlined wherever it's mentioned in creation; tapping it opens its note under that line, tapping
  again closes it. Inside a tappable answer it isn't underlined; the note shows once that answer is picked.
  *Also underlined inside other notes (the labor lease note), not inside its own.
- Ghost Eyes (Jason): "Black Market cybernetic eyes. They let you view reality through a filter that circumvents
  the quantum observer effect." Shown under the Classes once Ghostwalker is picked (same tap-to-read word elsewhere).
- The Class step lists "Your Skills so far".
- Silhouettes: two more human ones (headphones, a beanie: numbers 15 and 16), 12 in all, in rows of 6
  (4 on a narrow phone), so every row is full.
After creation
- The tutorial's forced taps accept a tap within 28 px of the target or anywhere in its highlight.
- GM messages sent during creation wait; they show after creation and the first-run tutorial, and after any
  cards or popups (they're saved in the inbox at once). *Same wait for messages during the tutorial.
- A page refresh part-way through the first-run tutorial starts it again (it used to skip it).
- "📌 Replay tutorial" is pinned at the top of the inbox from the start (no unread dot of its own).
- *Sound is woken before each card. The missing unlock sounds weren't reproduced; the held GM message
  (a popup during the cards) is the likely cause.
- CRITICAL fix: a cart over 20 different items was silently cut to 20 lines, so the price stopped rising
  (174 Karma). Now a 21st item can't be added ("Your cart holds up to 20 different items…") and the GM's computer
  refuses an oversized cart instead of trimming it.
- Cart Mart shows the cart's total (🛒 N Karma) to the left of the Karma; it turns red when it's more than you have.
- Healing (Jason: GM Heal button; *Rest stays at Willpower 4*, Jason's later update): the GM's Party tab shows each
  character's HP with Heal (an amount, Core first then Stability) and Heal full (HP and Exertion).
- Death: at 0 Core or below the Party tab shows DOWN, "Restore to 1 HP" and "Permanently Kill" (with a confirm).
  *Permanently Kill stamps the character DECEASED: the player gets a notice with "Make a new character" or
  "View my sheet"; making a new one removes the old character from the room.
- Popups (cards, tutorials, GM messages) wait while a Victory / Game Over card, a damage show or a roll's result
  text plays, and for 1 second after.
- "keep 2" / "keep the two highest" is only written once a roll has 3 or more dice (check prompts, fight roll
  windows, the sheet's roll notice, the Abilities tab). The "Your top two dice" popup the first time an Attribute
  has 3 dice was already there and files itself in the inbox; the tour still explains it if you start with 3.
- Calmer animations also hides the green telemetry line ("ATB … FRM 16.7ms …").

## 2026-12-04 (sixth batch): saving, End Session, files and the shared whiteboard
(#ready questions went unanswered, so the suggested answers were used. Calls marked * are mine.)
- Load a saved campaign: the first campaign setup screen has "Load a saved campaign…". If the file contains a
  setup, the questions are skipped; otherwise they're asked.
- Setup with backstory "Unused" skips the "where does the campaign start" page and leaves it out of the review.
- Server not answering: Host a game quietly retries for about 30 s ("Connecting to the server…"). After that the
  message says what to do: on the GM's own computer, "start it again (its window may have been closed)";
  online, "It may be restarting; try again in a minute."
- Snapshots (Jason: "Do both"): this browser keeps a copy of the campaign every 15 minutes and after each Milestone
  (*and at End Session*). The last 24 timed ones are kept; Milestone ones are kept for the session. Settings has
  "Restore a snapshot" (*restoring takes a snapshot of right now first, so it can be undone*). *Kept in IndexedDB,
  not localStorage (room for 24 copies).
- Backup reminder (Jason: "only do backup reminders every 4 hours"): "Save a backup file?" with a one-click save
  every 4 hours of hosting (counted from the last file saved). *Not shown over the GM Menu during a fight.
- End Session (Jason: "Just do A"): a button beside Begin Session. It pauses the play clock, clears auto-delete
  files from everyone's inbox, then offers "Save backup file". *Locked during a fight, like the clock's other buttons.
- GM files (call notes): pictures (PNG, JPG, WEBP, GIF) and PDFs only, up to 10 MB, sent from the Inbox tab to
  everyone or one player. Each send is "Auto-delete at End Session" (selected by default) or "📌 Pin". Text
  messages are never auto-deleted. Files live on the server only while it runs. On a phone a PDF opens in the
  phone's own viewer. *No popup for a file: it waits in the inbox (unread dot). *Sending files is locked during a fight.
- Shared whiteboard (call notes): tapping a picture in the inbox opens it as a board. Everyone looking at it draws
  freehand, live, in their ATB color; the GM draws in white. One pen size. Drawings fade after 25 s; the GM can
  turn fading off (and back on). Only the GM has "Clear drawings". Each picture is its own board; reopening it
  shows the drawings that haven't faded. Basic pinch-zoom (*mouse wheel on a computer, plus "Reset zoom"*).
- Explore Features → Animations: 72 more preview buttons (weapons, explosives, map callouts, roll reveals, result
  text, Victory / Game Over, unlock cards, Something new!, the vending machine, the drone delivery). Previews
  leave nothing behind (no inbox notes or "seen" marks). *Left out: the first-run tour (needs a player's
  character), animations that only exist inside Cart Mart / Black Market, and ones tied to live fight state.

## 2026-12-05: The Network (tasks and Request Something)
(Full notes: doc-updates/batch-2026-12-04-network.txt; the 100 tasks: doc-updates/network-tasks-100.txt and
public/js/engine/networktasklist.js. Calls marked * are mine; silence means yes.)
- "The Network" sits at the top of the player's Network tab: up to 5 algorithm tasks, each with its Karma, Claim,
  More Info and (when timed) a countdown. Modern, Geocaching-inspired, slightly glitchy; nothing like the Black Market.
- Black box (Jason): before Claim a task shows only a vague teaser, the Karma and the timer. No specifics, no
  requirements, no explanations ("Details unlock…" was rejected). The full task shows once claimed. *An unclaimed task's
  details never reach the player's device at all.
- More Info: Claim and Dismiss (Dismiss frees the space). *A claimed task's More Info has Abandon (no penalty).
- No tasks at first. Every 5 minutes of play time: 50% chance one random PC with room gets one (*only players in
  the room*). Every 7 minutes each unclaimed task has a 25% chance of being taken by someone else: big orange CLAIMED,
  it counts as a blank space, and it fades out over 10 minutes. No notification when a task arrives.
- Timers and rolls run on the play clock. A timer that runs out: EXPIRED, treated like CLAIMED. Nothing can take a
  task a player has claimed, or a "Just for you" one.
- The GM's 20 campaign words (5 streets, 5 public, 5 private locations, 5 NPC descriptions) are entered on the GM's
  Network tab after the campaign is made; random tasks wait until all 20 are in. *Two of the same tag in a task get
  two different words. "Username: XXX" is literal.
- Done: tasks that ask for something (a number, or a report) open a box for it. The GM approves it in the inbox
  (the answer shows first). Approval pays the Karma and drops the Vector Score 1% (25% chance: 2%). *Denying puts the
  task back to "claimed". *No task is offered to the same player again until they've seen every other one, and no
  task shows to two players at once.
- Karma is one set value that already covers anything used up.
- GM tasks: brief description required; send to anyone (every PC with room sees it, first to claim takes it), a
  random player, one player (optionally "Just for you": RED, an exception to "red is for pauses"), or the player who
  completed an earlier task. Right away, at a random time within N minutes, or in N minutes. *A task for someone
  whose list is full waits for a space.
- Chains: each finished step sends the next ("same player", anyone, random, or a named player), with "goes live N
  minutes after" and a time limit ("in 1 to 3 hours" = live in 1 hour, 2 hours to finish). Players are never told.
  A missed step puts "NPC completed this" / "End Chain of Events" in the GM's inbox. *After an NPC "completed" a step,
  a "same player" next step goes to anyone.
- Request Something: the player describes an outcome and pays 100+ Karma (in hundreds; *no maximum but their
  Karma*), one request at a time. They see "Your Algorithm is underway.  Thanks for using The Network!  Please check
  back later." with a timer counting up (*once the GM accepts*). The GM: Accept (minutes, or blank and tap Fulfilled
  later), Request Denied (full refund), Failed Later + minutes (then half back with the one apology letter), or
  Increase Karma (the player pays the extra or takes a full refund). Players never choose a timer.
- *Fulfilled: the player gets "Request fulfilled."; the GM gets an inbox note to make it happen in the story.
- *GM extras: "Tasks right now" (every player's list) and "Drop a task now".
- Explore Features: every PC starts with 5 live tasks (Jason); Done pays at once there (no GM), on a real-time clock.
- *The Network's room state (words, waiting tasks, chains, who finished what) is saved with campaign files.
- More Info (Jason: "The more info should explain the nature of the task without using specific places or people"):
  each task has its own More Info text, a sentence or two on what the task involves, still with no names of places or
  people. The 100 are in `doc-updates/network-tasks-100.txt` (`Info:` lines, Claude's drafts for Jason to edit).
- *GM tasks: a More Info box under the brief description (and on each chain step); left blank, More Info shows the
  brief description.
- Done too soon (Jason): pressing Done within the first 60 seconds after Claim says "Complete the task first!" and the
  press is refused (the task stays claimed). *Measured on the play clock, like the task timers; *the message shows on
  the task card for 3 seconds; the GM's computer checks too.
- *Fix: on a player's phone, taps in the Network section (More Info, the answer box, Request Something) now show at
  once instead of waiting for the GM's next update.
- Glitches (Jason: "Make sure the text glitches here and there. On rare occasions mimic the black market font"):
  *every 1-4 seconds one bit of The Network's text (a task line, More Info, a Karma pill, the name) tears, scrambles
  or flickers for a moment; *about 1 glitch in 10 turns it into the Black Market's green VT323 type, and *about 1 in
  25 turns the whole app green for under a second. Off with reduced motion.
- Timers (Jason: "I'd like 75% of default Vector tasks to use a timer"): 75 of the 100 now have one. *Jason's 12 are
  unchanged; *53 of Claude's got timers suited to each task: 30 minutes for quick ones, 1 to 4 hours for most,
  until midnight for open-ended ones, and "Wait in a lobby" goes live in 1 hour with 1 hour to do it.
- Placeholder words (Jason: "Add placeholder text to the network tab so gms who are lazy still have proper nouns for
  tasks"): each of the 20 word boxes shows a grey example (the same words Explore Features uses), and *any box left
  blank uses its example. *So random tasks no longer wait for all 20 words: they start on the usual 5-minute rolls
  from the first session (players still start with no tasks), and "Drop a task now" always works.
- Task created (Jason: "when the gm sends a task have an audio cue play and a message appears saying 'task created'"):
  *the cue is three quick rising notes and a digital chirp (Effects volume); *"Task created" shows next to the Send
  task button for about 3 seconds (the usual GM notice is at the top of the page, off screen there). Also for a
  task sent for later.
- Passing time brings tasks (Jason: "I passed 16 days as the GM but players didn't get new tasks. Make it so as time
  passes players get more tasks"). Three changes, all *Claude's:
  - Every 5 minutes *each* PC with room has its own 50% chance of a new task (it was one roll for the whole party,
    so more players meant fewer tasks each). With the 7-minute claims, a player usually has 2-3 open tasks.
  - Every PC gets tasks, in the room or not (it was only players in the room).
  - A long Pass time settles everything before its last 2 hours at once (timers run out; each unclaimed task is
    claimed by someone else at the usual odds), then rolls the last 2 hours step by step, so players end up with a
    fresh batch. (Before, a 16-day pass hit a safety limit around day 10 and the last days gave nothing.) Pass time
    updates The Network straight away.
- Tutorial (Jason: "in the character creation tutorial add an explanation of The Network"): a new step right after
  "Next, tap Network", lighting up The Network app at the top of the tab. *Wording: "This is The Network. Every so
  often it sends you tasks here. / Claim one, do it, then tap Done. Finished tasks pay Karma. / Some tasks have a
  timer, and someone else may claim a task before you do. / You can also spend Karma to Request Something." Jason's
  profile step follows it unchanged.
  - Jason: "I'd like there to be a warning that Vector score goes up, and that it's purely optional". Two lines
    added at the end: "Warning: every finished task lowers your Vector Score, so The Network gets a little better at
    tracking you. / Tasks are purely optional." *It says "lowers" because an approved task drops the Vector Score
    1% (25% chance: 2%); a lower score means The Network tracks you better.

## 2026-12-05: Class Abilities, new shape (design only, nothing coded)
- Jason: Class Abilities should show up early about 40% of the time; early on it should be uncommon to see no Class
  option and somewhat uncommon to see two.
- Jason: each Class gets **24 Abilities: 12 roleplay, 8 really powerful combat ones that show up late, 4 in between**.
- Jason: "dont artificialy force balls or add rules about balls. instead make it so theres a class bonus of +4 balls for
  all class abilities. at least 5 class abilities should not have any prerequisites at all."
- *Draft: each Class Ability = +4 Class bonus + balls from one Skill or Attribute that double as it rises (+1, +2, +4,
  +8, +16); late ones are held back by prerequisites (another Class Ability and/or a Rating or Skill). Drone Shepherd
  drafted this way (10 with no prerequisites); a 2,000-character simulation gave about 38% Class cards at Milestone 1 and
  about 42% from Milestone 3 on, combat ones from about Milestone 9. Draft and open questions:
  https://claude.ai/artifact/FUVatGpi9skuV3f3gVNdib
- The earlier tier system (Common / Rare / Mid-game / Powerful, Commons halving) is still in the code; whether the bonus
  replaces it is an open question.
- Jason (same day): "I think this formula works great" (the +4 Class bonus plus Skill/Attribute balls). Jason also said
  "No extra rules" (no bad-luck protection for Class cards) and liked the Drone Shepherd draft.
- **Well Rounded Master** (Jason's new late-game Ability, not built yet; in doc-updates/batch-2026-12-05-abilities.txt):
  at every Milestone that is a multiple of 5 the XP choice is greyed out, and after you pick an Ability you get the XP
  anyway; if no Abilities show up, the XP isn't greyed out. Balls by the total of all 8 Attribute Ratings: 56-75: 2,
  76-95: 4, 96+: 6.
- **Well Rounded Master is built** (Jason: "Don't add any class stuff yet but go ahead and add the new Well Rounded
  ability"). In every lottery (no Attribute: gold card, rainbow sheen; Abilities tab: Milestones section). At Milestone
  5, 10, 15 … the XP button on the Milestone card is greyed out ("Well Rounded Master: comes with the Ability you
  choose"); the Ability you pick pays that Milestone's XP too ("Sprint and +5 XP"). The GM's computer refuses the XP on
  its own. *If every offered card is banned (Ban Hammer), the XP opens again. *Lock-On and One Free Reroll work as
  usual. Engine: abilities.js `WELL_ROUNDED`, `ratingTotal`, `wellRoundedXp`.
- Level Up Endless bug fixed: it stopped spending XP after the first Attribute die upgrade (the option's `from`, a die
  size, was read as a stale Rating). Players' sheets were never affected.

## 2026-12-06: Drone Shepherd Drones (design only, nothing coded)

Jason: "I'd like to focus on the Drone Sheppard class right now."
- Choosing the Class gives 1 Drone. Every 5 Milestones the Class gets a +1 Drone award card.
- Most Drones at once = INT Rating.
- Drone HP: 1T, 15S.
- Drones act automatically in combat. The Shepherd picks Defense, Offense or Observe.
  Offense and Defense come from the Abilities Tiny Guns and Distractions.
  - Defense: a bonus to defense per Drone (see Distractions), for allies too.
  - Offense: automated attacks vs random enemies; Drones show on the combat map, flying around, and can be targeted.
  - Observe: enemies can't target them; on by default at the start of battle.
- Drone Defense rolls 4D8 +4; they can't be attacked with Melee. To-Hit 4D8 +4, damage 2D8.
- Destroyed Drones are repaired automatically when a rest is activated.
- Jason also edited the Drone Shepherd tab themself (Tiny Guns, Distractions, Advanced Lift, Flock+, Long Leash, Fetch,
  Hunter-Killer +6 To-Hit, Doorstep Delivery lift 2 lb). Rules are on the sheet's new Drones tab.
- Open (sheet Questions 15-24, suggestions there; silence means yes)*: award card free on top; Offense shot every 3 s;
  Defense Drones targetable; free setting change, one setting for all; Distractions per shot at anyone in the party;
  Gun Drone becomes 2D8 x INT upgrade; Kamikaze/Drone Shield spend real Drones; Flight Recorder needs Eye in the Sky;
  Flock+ raises the INT limit (x1.25, at least +1); Fetch counts every working Drone.
- Jason's answers (2026-12-06), others take the defaults:
  - Q16: each Drone attacks every 20 s, reduced by both Mechanics and Technology, minimum 2 s. Drones are offset:
    each extra Drone acts 1-5 s after the previous one. (How much per Skill level: sheet Q25, suggested 1.8 s per level*.)
  - Q17: any Drone not on Observe can be targeted in battle.
  - Q18: changing the setting costs a 0.1 / 0.1 / 0.1 action. (One setting for all: default.)
  - Q21: Drones used for Kamikaze don't come back. (Drone Shield ones do: default.)
  - Defaults applied on the sheet: Drone card free on top, hidden at the limit; Distractions per Firearms shot at
    anyone in the party; Gun Drone = Drone damage 2D8 x INT; Flight Recorder needs Eye in the Sky, PER 5;
    Flock+ raises the limit (INT x 1.25, at least +1); Fetch counts every working Drone.
- Drone art (Jason, 2026-12-06): `03 Other Resources/Image Assets/Drone Isometric.png` for Ability cards,
  `Drone Top View.png` for combat (map token). 1254x1254 pixel art; the top view's nose (cyan light) points up.
- Q25 (Jason, 2026-12-06): each level of Mechanics and each level of Technology takes 1 s off the Drone's 20 s timer
  (minimum 2 s). Example: Mechanics 3 + Technology 2 = 15 s; the 2 s floor is reached at 18 levels combined.
- Drone shots (Jason, 2026-12-06): when Drones fire at enemies, To-Hit and Defense are rolled automatically with no
  popups, no dice-roll animations and no buttons for players to click. The Drone's firing is animated on the map and
  the damage is applied.
- Shots at Drones (Jason, 2026-12-06: "Yes, automatic"): when an enemy shoots a Drone, the Drone's Defense roll is
  automatic, with nothing for the Shepherd's player to click. The enemy's own attack works as usual.
- Big-picture review (2026-12-06, Jason asked: make the combat options clear, no questions left). Sheet edits:
  - Tiny Guns / Distractions now say they unlock the Offense / Defense settings.
  - Kamikaze Drone uses one of your working Drones.
  - EMP Burst: Staggered 3 s (Mechs too), guns can't fire for 6 s.
  - Swarm Strike: its own 10 tiny drones, not your flock.
  - Drone HP explained in armor terms: the first hit breaks the 1T and stops there; then a hit of 15+ destroys the Drone.
  - My calls*:
    - Gun Drone needs Tiny Guns (it upgrades it), not Eye in the Sky.
    - Drones don't take up a hex or block movement or shots; Defense Drones hover over the Shepherd.
    - The first shot comes one full timer after switching to Offense.
  - Found in the code: no cover bonus, no surprise rule, no hiding in fights (every unit is visible; line of sight
    only blocks shots), so Overwatch, Hunter-Killer, Spotter Drone and Heat Count need new combat parts.
  - Open: sheet Questions 26-34 (suggestions there; silence means yes).
- Jason (2026-12-06), answers to sheet Q26-34:
  - "Drones will also need a standard range of 1 mile" (Long Leash triples it to 3 miles).
  - Overwatch "will instead give a -2 to enemy defense": all enemies -2 on Defense rolls (no +3 To-Hit, no cover bonus).
  - Hunter-Killer, Spotter Drone and Heat Count: "The rest are roleplay based." Spotter's surprise line and
    Heat Count's wall line are dropped. Hunter-Killer keeps Jason's +6 To-Hit with the default tracking Drone;
    its can't-hide part only matters outside fights*.
  - Q26, 27, 28, 33, 34: defaults (silence means yes). Q29 (Drone Shield): Jason asked for an explanation; open.
- Jason (2026-12-06):
  - "Advanced lift also increases the Karma value by 25 karma for the ability Fetch" (10 -> 35 Karma).
  - Drone Shield (Q29): "Each drone has a 10% chance to be targeted instead of the Sheppard." When a Drone blocks like
    this, animate it flying in front of the Shepherd, getting hit, and sparks flying.
    My calls*:
    - At most one Drone per attack.
    - The Drone uses its own Defense roll and HP (it isn't destroyed automatically).
    - It works in any setting.
    - The old "up to 4 Drones" limit is gone: every Drone gets its 10%.
  - Entering a fight: Drones aren't on the map at first. When the Shepherd's first turn starts, they all fly down at
    once to random spots above the action, buzzing as they come in; the buzz fades after 10 s.
- Drone Shield (Jason, 2026-12-06): only works vs Firearms (bullets) attacks; not vs explosives or Melee.
- Airborne Drone art (Jason, 2026-12-06): "use those for when drones are airborne": `Image Assets/scout-drone-top-down-spinning-64.png`
  (combat map) and `scout-drone-isometric-spinning-64.png` (isometric views), both animated PNGs (APNG), 64x64, spinning
  propellers. The stills (Drone Top View / Drone Isometric) stay for anything not flying, e.g. Ability cards.
- Drones on the combat map (Jason, 2026-12-06):
  - Size them to show an accurate representation in combat. My call*: about 16 px across vs the 40 px character
    sprite (map.js SPRITE).
  - Drones randomly move around above the characters on their "turns", about every 8 s, just for flavor.
  - While not moving or acting, they're drawn at half opacity.
  - They look like they fly above the action, not on specific hexes.
  - Jason: "I don't want their presence to be a major distraction for the other combat activity going on."
  - My calls*: smooth, unsnapped flight; no sound after the entry buzz; drawn under rolls/popups/rings.
- Drone preview (2026-12-06, for Jason's sign-off; not in the game): `public/drone-preview.html` + `js/preview/drones.js`
  (the Explore Features sandbox with John Doe as the Shepherd; a panel for setting, Drone count, size, shot timer,
  Fly in now and a Drone Shield hit). Jason, mid-build: "utilize the two different angles of the drones. Rotate their
  directions and have the angles change as they rotate and take actions so they don't look like flat images":
  the top-down picture while hovering, blending to the isometric one as a Drone moves, turns or acts, with a slight
  squash and roll. My calls*: a ground shadow under each Drone; Drone shots run on combat time (they wait while the fight
  waits); flavor drifting stops while the GM pauses.
- Drone preview, Jason's feedback (2026-12-06): "I like the 28 px size" (now the size; the slider goes to 40).
  "They should move only as the ATB is active, like they are performing their own move actions alongside the others":
  flavor moves now run on the combat clock, about every 8 s of combat time each, and stop mid-air (hovering, half
  see-through) whenever the clock stops.
- Drone preview, more feedback (Jason, 2026-12-06):
  - "Drones still move too often": flavor moves are now about every 20 s of combat time per Drone. The panel has a
    "Move every" slider (8-40 s) to tune it.
  - Waves: "Round 1- 1 drone when sheppard acts, second sheppard action 2 more drones, then 3, etc up to total drones."
    Each time the Shepherd starts an action, the next wave flies in (1, +2, +3 ...). Shots start one timer after a
    Drone arrives.
  - "when the drones fly in they fly in from above (drones are much bigger and then shrink)": each Drone starts
    4.5x size, close to the camera, and shrinks to normal over 1.8 s while fading in; its shadow grows under it.
  - Preview defaults are now 6 Drones; the "Fly in now" button is now "Next wave".
- Drone preview (Jason, 2026-12-06): fly-ins also come "from random directions instead of straight above": each Drone
  starts 90-160 px away in a random direction (and big), gliding in as it shrinks. The panel has "Reset combat (and start
  again)": the GM's Reset Combat plus Begin Combat, with all Drones back down so the waves play again. A reset by the
  GM's own button also clears the Drones.
- Drone preview (Jason, 2026-12-06): the two pictures overlapping during the fly-in "look like drones have 8 propellers".
  Now only one picture shows at a time: it swaps to the isometric one past half bank and back below a third (no blending).
- Drone preview approved (Jason, 2026-12-06): "Change size to 26px. I think we are good now." Drones are 26 px on the
  combat map. The preview (drone-preview.html + js/preview/drones.js) is the approved look for when the Drone Shepherd
  is built into Vector; Class Abilities themselves are still not coded.
- Jason (2026-12-06): "The abilities are now contingent on how many drones are active on the battlefield."
  - Only Drones that have flown in and aren't destroyed count.
  - Per Drone: Tiny Guns, Distractions, Drone Shield.
  - Need at least 1 in the air: Kamikaze Drone, EMP Burst, Smoke Drop, Sky Lift.
  - Not from the flock: Swarm Strike, Hunter-Killer.
  - Overwatch: suggested at least 1 in the air* (asked).
- Overwatch (Jason, 2026-12-06: "Yes, at least 1"): works only while at least 1 of the Shepherd's Drones is in the air.

## 2026-12-06: Chaos Engineer review (design only, nothing coded)

Jason rewrote the Chaos Engineer tab (26 Abilities: Coin Flip, Planted Glitch, Lost in a crowd, Hard to Read, Pointless
Errand (now 1D4%), Second Guess, Butterfly Effect, Snow Screen, Too Weird to Doubt, Lucky 7's, Weak Point, False Trail,
Wildcard, Flash Crowd, Change of Plans, Kizmet (1 Reverence rerolls), Coin Flip II (Reverence re-flips), Blackout, Pure
Noise, Black Swan, Unpredictable, Network Discount (Network Requests 50% off), Inverted Outcome, Luck Snowball, Outcome
Foresight, Weighted Dice) and asked for a review.
- Jason's note on Coin Flip: "Add new Coin flip animation".
- Checked against the game:
  - Fine as written: Aim, Lock-On weapons (Lock-Step Smartgun), the Decision meter, Preparation, Network task chains,
    "Request Something" (100+ Karma), all the named Skills.
  - Doesn't match the game: Reverence max is 10; criticals need a target number; no extra dice on a max roll;
    "Network profiling" isn't a roll.
- Open: sheet Questions 35-45 (suggestions there; silence means yes).
- Jason's answers (2026-12-06):
  - Flash Crowd "now shows early on, and can be used as a distraction for roleplay so it should be fine"; Lost in a
    Crowd stays as written.
  - "Pure Noise replaced with Agent of Chaos": every 20% of Vector Score = +1 on Skill checks. Open as sheet Q46:
    cap it, and fights or not? Suggested +5 cap, outside fights only*.
  - Q41, Weighted Dice: "Exploding dice could result from this, causing an infinite loop if that rule wasn't in place."
    All the roll's dice come up max; dice added by Dice Explosions! roll normally. Own rolls only (default).
  - Q43: "Adjust rarity as you see fit." The tab now uses the +4 Class bonus plus doubling Skill/Attribute balls, with
    a "Shows up" guide instead of tiers*. Gated ones start at a higher Skill (3 or 4) or the Rating they need.
  - Defaults for the rest: Lucky 7's every die, Skill rolls, fights too; re-flip 2 Reverence (1 with Kismet);
    Inverted Outcome any critical, fights too, 5 s button; Reverence max 10; "Kismet", Kind Both;
    Hard to Read's Network part is GM roleplay.
- Agent of Chaos (Jason, 2026-12-06): "+8 cap, works outside of fights." +1 on Skill checks per 20% Vector Score,
  at most +8 (160%), outside fights only.

## 2026-12-06: Black Market dealers (design draft, nothing coded)
Jason: the next Class is the Black Courier, focused on the Black Market and Cart Mart more than other Classes
("Create stuff like 'Cart Mart Prime is free' as an early common ability"). "We haven't created a black market
system with bad dealers yet, so let's do that first."
- My draft is on the Claude Sheet's "Black Market Dealers" tab:
  - 6 dealers with hidden honesty (Solid / Sketchy / Crooked); crooks are cheaper.
  - Scams: Late, Fake, Ghost, Setup, Snitch, rolled when you pay. The GM sees and can override.
  - 3 dealers online per session; "Read them" check (Psychology or Intuition vs 12).
  - Trust builds with clean deals; dealers can be marked Burned.
- Open: sheet Questions 47-54. Wait for approval before coding (the dealers come before the Black Courier Abilities).
- Jason's answers on the dealers (2026-12-06):
  - "The dealer names on the Black Market should be more plentiful": 52 usernames on the sheet (6 in the xX...Xx
    style), each with a hidden honesty and a "talks like".
  - "Remove the Setup way of getting cheated. I don't want to include forced random encounters." Crooked odds are
    now 45% clean.
  - "Each item for sale should have it's own dealer. The same dealer can show up multiple times."
  - Q52: 10 dealers online each session.
  - Q50, reading a dealer: the difficulty is 2D6+1D10, shown before trying.
    - Fail: +5% cheat chance (critical failure +20%).
    - Success: -10% (critical success -55%).
    - Read as percentage points, never below 0%* (Q56).
  - Q53, counterfeits: after the player first interacts with the item, a card "This item is counterfeit!" pops up
    with a different sound. (The Investigate check is dropped*.)
  - Defaults for 47, 49, 51, 54.
- Black Courier (Jason, 2026-12-06): "One of the rarest abilities the Black Market Dealer should get is the ability to
  convert Karma to Yomi and vice versa." Planned for the Black Courier tab, the only exception to "never exchangeable".

## 2026-12-06: Network task requesters (for the next pass, not coded)
Jason: More Info shows who requested the task.
- About half the time "Anonymous User"; otherwise a specific corporation or small business.
- Corporate jobs give +15% bonus Karma.
- Corporations come from the lore (Cart Mart, Simpology, CyberLyfe, Paramedia, LifeLease, EverRent).
- 10 new small businesses are on the sheet's "Network Requesters" tab.
- Open (Q55): corporations vs small businesses split. Suggested a quarter each, +15% for corporations only*.
- Q55 and Q56 (Jason, 2026-12-06: "Use suggestions"):
  - Requesters: Anonymous half the time, corporations a quarter, small businesses a quarter. Only corporations get the
    +15% Karma.
  - Dealer reads change the cheat chance in percentage points, never below 0%.

## 2026-12-06: Black Courier draft (design only, nothing coded)
Jason: "This one should focus on the Black Market and Cart Mart more than other classes. Create stuff like
"Cart Mart Prime is free" as an early common ability." Karma <-> Yomi conversion is one of the rarest.
- 25 Class Abilities*: 12 roleplay, 4 in between, 8 late combat, plus Exchange Rate (the rarest). 7 need nothing.
  Same ball formula as the other Classes: +4 Class bonus plus one Skill or Attribute doubling.
- Highlights*: Prime Perks (Cart Mart Prime free from the start), No Questions Asked (Black Market drop info at once),
  Vouched For (dealers' cheat chance halved), Loyalty Card (-20% Karma at Cart Mart), Wholesale (2 lottery weapons
  per Milestone), Fence (sell for Yomi), Hot Delivery / Care Package (Cart Mart items with 1 Minute or less delivery
  in fights), Exchange Rate (250 Karma = 1 Yomi either way; needs Fence, Vouched For, CHA 8).
- Open: Q57-61 (draft fits? Exchange Rate rate/fee; Prime Perks skips the 10-item wait; Wholesale is the planned
  2-weapon Ability; Cart Mart in fights). Full table: the sheet's "Black Courier" tab.
- Jason's edits (2026-12-06):
  - Armored Case is replaced by Repair Kit: after combat, your armor repairs itself to full. Needs Smuggler's Pockets,
    REA 4, Mechanics 4 and at least 5 other Class Abilities.
  - Special Delivery and Exchange Rate also need at least 7 other Class Abilities.
  - Wholesale: don't say "weapon lottery" to players. Now: "2 new weapons go on sale at Cart Mart instead of 1."
  - Untouchable Cargo needed Armored Case; it now needs Repair Kit* (Q62). Repair Kit balls from Mechanics, and
    "armor" = Shell and Shield* (Q63).
- Q57-63 (Jason, 2026-12-06: "Use suggestions"):
  - The draft fits. Exchange Rate is 250 Karma = 1 Yomi both ways, no fee.
  - Prime Perks skips the 10-item wait. Wholesale is the planned 2-weapon Ability.
  - Hot Delivery / Care Package only bring Cart Mart items with 1 Minute or less delivery into fights.
  - Untouchable Cargo needs Repair Kit. Repair Kit's balls come from Mechanics; after every fight it brings Shell and
    Shield back to full.

## 2026-12-06: Black Market items (design only, nothing coded)
Jason listed 6 non-weapon items (Profile Scrambler 5 Yomi, Vector Score Inhibitor 10, Citywide EMP 50, QR Code
Glasses 3, Algorithm Detector 6, Kill Agent Alarm 5) and asked for more on a separate tab.
- Moved to the sheet's "Black Market Items" tab, plus 16 new ones*: Burner Phone, Dealer Directory, Fake Detector,
  Ghost Key, Camera Loop, Face Paste, Voice Thief Chip, Tracking Dust, Signal Sniffer, Faraday Pouch, Dead Man's
  Switch, Rumor Mill, Clean Slate, Coupon Exploit, Drone Jammer, Back-Alley Stim (2-15 Yomi).
- Open: Q64-68 (new items fit? Profile Scrambler length; Inhibitor direction and points; EMP hits the party too?;
  items sold by dealers so they can be fakes).
- Jason's edits (2026-12-06): Fake Detector and Clean Slate cut; Thumbprint Alteration added (6 Yomi, 1 day); Camera
  Loop 1 hour, 4 Yomi; Coupon Exploit 85% off, once per session; Rumor Mill also drops their Credit Score by 50;
  Dead Man's Switch can send an item too; Back-Alley Stim revives with full Core and Stability.
  Kill Agent Alarm needs a new GM button: the player hears 3 pulsing beeps and sees a red flashing light.
- Q64-68: Jason edited the list without answering, so my suggestions stand (silence means yes).
- Stims (Jason, 2026-12-06; from the 12-01 note "Drugs, called something else (like Stims or DNA Enhancers)"):
  Exertion refill, instant heal, auto-revive, roll bonus then penalty, damage boost then penalty. Drafted*: Second
  Wind 8, Patchwork 6, Lazarus 15, Overclock 7 (+4 all rolls 30 s, then -4 for 60 s), Redline 7 (damage x1.5 30 s,
  then x0.5 60 s). Open: Q69-72 (name, permanent cost, heal size, alarm colour).
- Jason's Stims edits (2026-12-06): Second Wind also gives +2 per Exertion spent; Patchwork heals all Stability and
  Core and +6 threshold for the rest of the fight (replaces Q71); Lazarus revives with full Stability and Core;
  Overclock +5 for 30 s, then -4 for 40 s. New: DNRoid (12 Yomi: lose 1 random Health die, gain 1 random STR die)
  and Lazarus Fusion (12 Yomi: revive the first time you die in combat; Stability/Core threshold -1 forever).
- Q69-72: unanswered, so suggestions stand: Stims; crash plus a permanent cost for a second dose; red alarm.
  Open: Q73-75 (Second Wind duration, DNRoid dice, Lazarus Fusion every fight?).

## 2026-12-06: Cart Mart First Aid Kit and Defibrillator (design only, nothing coded)
Jason: "The First Aid Kit is an item that is 1.5/4/1.5 and it restores you to full Stability/Core. The defibrillator
can be used on a character the same hex as you that is down, and brings them to 1 Core."
- On the sheet's "Cart Mart Medical" tab. My suggestions*: First Aid Kit 25 Karma, 1 Minute delivery, single use,
  Bag; Defibrillator 120 Karma, 20 Minutes, 2 / 3 / 2 s, 3 charges that recharge on rest, Bag.
- Open: Q76-77 (First Aid Kit on allies too? prices and Defibrillator timing).
- Q73-77 (Jason, 2026-12-06: "All other i agree with defaults"):
  - Second Wind's +2 per Exertion lasts the rest of that fight. Lazarus Fusion works every fight, the first time you
    go down. The First Aid Kit works on yourself or an ally on your hex. Medical prices, delivery, Defibrillator
    2 / 3 / 2 s and 3 charges approved.
  - DNRoid (Jason: "yes you can take it if you have 1 HTH die left"): HTH never drops below 1 die ("if you can"),
    but you still gain the STR die*.

## 2026-12-06: Black Market preview (standalone, not in Vector)
Jason: "Build a preview". `public/blackmarket-preview.html` + `js/preview/bmpreview.js`: the green terminal with
Weapons / Gear / Stims shelves (from the sheet), 10 of the 52 dealers online per session, one dealer per item, prices
by honesty, Read Them (difficulty 2D6 + 1D10 shown first; the preview rolls 3d10 keep two for the player*), trust
from clean deals, Burned warnings, drop info after 1d20 play-clock minutes (a quarter second each here*), Ghost /
Snitch / Late / Fake outcomes, and the "This item is counterfeit!" card with its own falling buzz* on first use.
Explore-style controls: show honesty, force the next outcome, new session, +200 Yomi, reset.
Item effects show in plain letters* (the lookalike letters made long text hard to read); names stay in glyphs.
- Jason (2026-12-06): "The per + intuition is in glitchy text but that doesn't make sense narratively. Also there
  should be a popup to roll the dice and see the standard animation." Read Them buttons and results are now plain
  text (the glitchy letters are only the dealer's terminal talking*). Tapping one opens a popup (what you roll,
  the difficulty, Roll / Cancel), then the standard 3D dice and the roll reveal with SUCCESS! / FAILURE. The preview
  rolls for a sample character*: INT 6 + Psychology 2, or PER 5 + Intuition 3.
- Listings (Jason, 2026-12-06): no item-type tabs. 8 items show at once. Every 30 s (play clock) each has a 1% chance
  to change into something random, +1% each check; nothing changes while the Black Market is open. Taken as each
  listing having its own chance, back to 1% after it changes*. Math (exact): the first listing changes after about
  2 play-clock minutes; one listing lasts about 6 minutes on average; all 8 have changed after about 11 minutes on
  average (half the time by 10.5, 90% by 14, 99% by 17). Preview: "Away 1 / 5 / 15 minutes" buttons, a NEW tag.
- Insight (Jason, 2026-12-06): "show a small button on the top right that says Insight. This button will not have
  the same look or feel as the rest of the black market. Only after that button is pressed is the difficulty
  revealed." The popup (app look) shows the difficulty and the two rolls (INT + Psychology / PER + Intuition).
- Insight popup (Jason, 2026-12-06): "Use the standard popup that players get when the Gm requests a dice roll."
  Insight now asks which read in the app's standard card (INT + Psychology / PER + Intuition), then opens the
  real GM-check popup from playerui.js (Roll, Difficulty, Roll Manually / Roll for Me, 3D dice, roll reveal, the
  result notice). Only its header is changed, to "Insight"*.
- Slower rotation (Jason, 2026-12-06): "there is a 50% chance that the item will go up by 1%". Each listing starts at
  1%; when it doesn't change, its chance goes up 1% only half the time. Simulated (20,000 runs): one listing lasts
  about 8 play-clock minutes; all 8 have changed after about 15.5 minutes on average (half the time by 15, 90% by
  20, 99% by 25); the first change comes after about 3 minutes.
- Jason (2026-12-06): "After an insight, the GM gets an inbox notification of the result." For when it's coded; the
  preview shows a stand-in GM inbox list in its side panel.
- Honesty labels (Jason, 2026-12-06): "after a successful insight, have the label show the "sketchy cheat 30%" flash
  white. Those labels should not appear at all if the insight check is not performed." And: "make the label only
  flash after the "ok" box is checked." A failed Insight reveals nothing*. The label then stays for that dealer and
  keeps showing their current cheat chance. The preview's Explore switch (off by default) still shows every label.
- Jason (2026-12-06): "actually I changed my mind. Just get rid of that OK box." After an Insight there's no result
  card: the dice reveal (SUCCESS! / FAILURE) closes and the label flashes right away on a success.
- Glitch text (Jason, 2026-12-06): "the glitchy text is just a bit too hard to read. Fix this so that text is more
  random instead of simply replacing characters." In the preview each letter has about a 1-in-5 chance to become a
  lookalike and a few go dim; the pick is seeded by the text so it doesn't jitter on redraws*. The boot lines stay
  fully scrambled*. The live Black Market terminal (ui/blackmarket.js) still uses the old style until this is built in.
- Jason (2026-12-06): "the "order" text still shows the same characters each time. Make it so that all letters have
  a small chance to change to an alternate." Every copy of a word now glitches on its own (seeded by its place on
  the screen and a new salt each visit), so the 8 ORDER buttons all differ. Idle redraws keep the same letters*.
- Jason (2026-12-06): "all items got their own ascii art. When they are all the same it's too difficult to comprehend
  easily." All 41 items now have their own 16-wide pixel picture in the terminal style (green, dim green and red),
  in `js/preview/bmart.js`*. Drawn by me as placeholders in the same style; replace any Jason doesn't like.
- Jason (2026-12-06): "Instead of this showing on a result, have the "label" just be 3 question marks." The
  "PER + Intuition: 10 vs 11. Failure..." line is gone. A failed Insight shows "???" where the honesty label goes
  (with the same white flash); a success shows the honesty label. Either way the Insight button goes away.

## 2026-12-06: Using single-use items (plan, not coded)
Jason: "I think the GM should get a non-intrusive popup that says when a player uses an item." Nothing in Vector
uses items yet (they only sit in Equipment). Proposed* (waiting on Jason):
- A Use button on each usable item in the Equipment tab, with a quick "Use X? It's gone after this." confirm.
- Three kinds: automatic (the app applies it: Patchwork, Second Wind, Inhibitor up/down, Coupon Exploit, Overclock /
  Redline timers), roleplay (the item is used up and the GM handles the rest: Ghost Key, Camera Loop, Citywide EMP),
  and targeted (pick who: Back-Alley Stim, Defibrillator, Tracking Dust, Rumor Mill).
- In a fight it's an action with its own Prep / Exec / Recovery (Stims 1 s, First Aid Kit 1.5 / 4 / 1.5).
- Items that last (Profile Scrambler, Burner Phone) show "active" with the time left.
- A fake shows "This item is counterfeit!" on first use, and the GM's notice says so.
- The GM's notice: a small card in a corner that slides in for a few seconds, no dimming, no blocking, nothing to
  click away; also kept in the Inbox as already read.
- Jason (2026-12-06): "For roleplay based items, (items where the effects matter more for how the GM handles the
  game) the GM should get a standard popup and be required to click OK. For items like first aid kits that just
  heal, those should get the small card slides." So:
  - Roleplay items (Ghost Key, Camera Loop, Citywide EMP and the like): the GM's standard popup, with OK to close.
  - Automatic items (First Aid Kit, Patchwork, Second Wind...): the small corner card that slides in and goes away.
  - Targeted items: the small card for healing ones (Back-Alley Stim, Defibrillator)*, the popup for roleplay ones
    (Tracking Dust, Rumor Mill)*.
- Defaults approved (Jason: "I agree with your defaults"): the GM's notices show in fights too (the small card
  smaller there); players confirm before using a single-use item; the GM can undo a use from its Inbox entry.
- Preview (Jason, 2026-12-06: "Build a preview"): `public/itemuse-preview.html` + `js/preview/itemuse.js`. Jane's
  phone on the left (Equipment with Use buttons, the confirm, who-is-it-for, up/down for the Inhibitor), the GM's
  screen on the right (party numbers, Inbox with Undo, the slide-in card for automatic items, the standard popup with
  OK for roleplay items). A fake Camera Loop shows the counterfeit card on both sides. "In a fight" shows each item's
  timing and makes the GM's card smaller. Standalone; nothing in Vector uses it.
- Approved (Jason, 2026-12-06: "Looks good"): the item-use preview and the Black Market preview are the designs to
  build into Vector when Jason says.

## 2026-12-06: Black Market dealers and item use, built into Vector
Jason: "Build them in" (the approved Black Market and item-use previews). Claude Code's calls are marked *.
- **Black Market** (engine/blackmarket.js, ui/blackmarket.js): 52 dealers, 10 online a session (new ones at New
  Session), each listing with its own dealer; 8 listings that change only while the Black Market is closed (30 s
  play-clock steps, 1% chance, +1% half the time it doesn't change); prices and odds by honesty; trust; Burned
  warnings for the whole party; glitch text; every item's own picture.
- *Listings are gear only (the 20 items on the sheet's "Black Market Items" tab). The 13 weapons and 7 Stims stay
  off until their fight rules are built, so nothing for sale does nothing. The Ghost Eye placeholder isn't listed
  any more (ones already owned keep their name).
- *Each player has their own 8 listings and their own trust and Insight reads; Burned is party-wide.
- *"NEW" marks a listing that changed since that player's last visit.
- **Insight**: the GM's computer sends the standard check (labelled "Insight", no result card). The difficulty
  shows only in that check popup. The result moves that dealer's cheat chance for that player and goes to the GM's
  Inbox. Success shows the honesty label, failure "???", both with the white flash once nothing covers the screen.
- **Orders**: the GM's Inbox shows the dealer, their honesty and the rolled outcome (only the GM sees it), with a
  "What happens" menu to change it, and the drop time, place and minutes already filled in* (1d20, Late adds 2d20;
  the GM can type over any of it). The player's drop message carries the dealer's own line. On Received: Ghost
  sends nothing, Snitch drops the Vector Score 1D4%, Fake looks normal until used.
- *The first list types itself out (fast); later redraws are instant so updates don't retype the whole screen.
- **Using items** (engine/itemuse.js): Use buttons on the Equipment tab, between fights*; confirm first; pick who,
  up/down, or which dealer. The GM gets the small slide-in card (First Aid Kit, Defibrillator, Inhibitor, Dealer
  Directory, Coupon Exploit) or the standard popup with OK (roleplay items and every counterfeit). Every use is in
  the GM's Inbox, already read, with **Undo** (item and numbers back).
  - *Passive items have no Use button: QR Code Glasses, Burner Phone, Faraday Pouch, Kill Agent Alarm. The
    Algorithm Detector can be used again and again.
  - *Dealer Directory: pick an online dealer; their honesty shows like a successful Insight.
  - *Coupon Exploit: 85% off the next Cart Mart order (rounded in the buyer's favour, like the birthday discount;
    the bigger of the two applies); one per session.
  - *Rumor Mill and Tracking Dust: pick a party member or "someone else (tell the GM)"; the GM's popup has the
    rolled 1D10.
  - **Kill Agent Alarm**: a "🚨 Kill Agent Alarm" button on the GM's Party tab for any player who owns one: three
    pulsing beeps and a red flashing light on their phone (a counterfeit one stays silent*).
- **Cart Mart Medical** (new category): First Aid Kit (25 Karma, 1 Minute; full Stability and Core, yourself or
  anyone in the party*) and Defibrillator (120 Karma, 20 Minutes; someone who is down back to 1 Core; 3 charges,
  refilled when the party rests). Emoji pictures until real art exists.
- **Not built yet***: using items mid-fight (the Prep / Exec / Recovery timings, the smaller in-fight card). The
  Stims need that first, so they wait with it.

## 2026-12-06: Items in fights and the Stims, built into Vector
Jason: "Yes, fights next" (mid-fight item use and the Stims). Claude Code's calls are marked *.
- **Use Item** is a fight action (engine/combat.js `fightItems`, `finishItemUse`; window in fight/useitem.js):
  pick the item and who it's for; it works at the end of Execution. If the target has left your hex or is already
  back up by then, nothing is used*.
  - First Aid Kit 1.5 / 4 / 1.5 and Defibrillator 2 / 3 / 2, shortened by the 235-point rule (DEX + Medical,
    INT + Medical, REA + Composure*). Yourself or an ally on your hex; the Defibrillator, someone down on your hex.
  - Stims and the Back-Alley Stim: 1 s, all Preparation*. The Drone Jammer can be used in a fight too (1 s*).
  - Someone brought back up starts again at Decision 0%*.
- **Stims** are on the Black Market now (the Back-Alley Stim too), with the approved prices and pictures:
  - Second Wind: Exertion full; for the rest of the fight each Exertion spent on a roll adds +2.
  - Patchwork: Stability and Core full; +6 threshold until the fight ends (also clears at Begin/Reset Combat).
  - Lazarus: taken between fights; the first time you go down in a fight, back up with full Stability and Core.
  - Lazarus Fusion: taken between fights; every fight, the first time you go down, the same. Threshold −1 for
    good. With both, Lazarus is used first and Fusion last (Jason, 2026-12-06).
  - Overclock (+5 to every roll for 30 s, then −4 for 40 s) and Redline (damage ×1.5 for 30 s, then ×0.5 for 60 s):
    fight only, so no Use button between fights*. Shown in the roll window as "Stims" and in the damage show.
  - DNRoid: taken between fights; a random HTH die goes (never the last), a random STR die (d4-d10*) comes.
  - A second dose of the same Stim in one fight: one random Attribute Rating −1 for good, picked from those above 1*
    (a counterfeit dose doesn't count). Between fights there is no dose limit*.
  - Patchwork, Second Wind and the Back-Alley Stim also work between fights (heal / refill only)*.
- **GM**: on the fight page the small card slides in at the bottom left (smaller than the lobby's). Roleplay items
  and counterfeits keep an OK button instead of a blocking popup, so the fight isn't stopped*. Everyone sees a map
  callout (the item's name, BACK UP!, LAZARUS!). The use goes in the GM Inbox, already read, without Undo (the fight
  has moved on)*.
- The party roster catches up at once (used up, charges, Lazarus spent, a Rating lost), so a Cart Mart update
  mid-fight can't bring a used item back.
- Still needed: pictures for the First Aid Kit and Defibrillator (emoji for now).
- Second-dose warning (Jason, 2026-12-06: "just the fight window"): the Use Item window shows a magenta box when the
  picked Stim was already taken this fight: "You've already taken X this fight. A second dose lowers one random
  Attribute Rating by 1, for good." The Black Market listings don't mention it.
- Safe doses (Jason, 2026-12-06: "Lazarus and Second Wind won't trigger the attribute penalty until after 5 uses";
  asked which dose, Jason: "The 5th"): Second Wind and Lazarus are safe 4 times; the 5th dose and every one after
  lower one random Attribute Rating by 1, for good. Other Stims still cost from the 2nd dose in a fight.
  - *Lazarus is taken between fights, so its doses count per play session (reset at New Session); Jason skipped
    that question, so my suggestion stands. The 5th Lazarus in a session says so in its result; Undo gives the
    Rating and the count back. Second Wind counts per fight.
  - The fight window's warning shows once the next dose would cost ("You've already taken Second Wind 4 times this
    fight..."). Lazarus is never used in the fight window, so it has no warning before the 5th*.
- Lazarus in fights (Jason, 2026-12-06: "You should be able to take a Lazarus in a fight if your current dose was
  expended"): Lazarus is on the fight's Use Item list (1 s, like the other Stims) once the last one has saved you.
  - One at a time everywhere (Jason: "you can't stack them. not possible to take two doses"): while one is still
    waiting, another can't be taken, in a fight or between fights. The fight window lists it greyed out: "Lazarus (still waiting: one at a time)".
  - *Doses taken in a fight count toward the same per-session total (the fight reads the room's session).
  - Black Market text now: "The next time you go down in a fight, you get back up with full Stability and Core.
    One at a time."
- DNRoid and Mastery (Jason, 2026-12-06: "be sure this compensates for it"): the new STR die is stored at its own
  size (d4-d10, random) and (STR) Mastery! makes it one size bigger when rolled, like every other STR die (Mastery
  is applied at roll time, never saved into the dice). Tested.
- Mastery on the sheet (Jason, 2026-12-06: "Mastery should change your dice icons on your sheet to look like the
  upgraded types"): the fight sheet and the menu's sheet draw each Attribute die at the size it's rolled (a d10 with
  Mastery shows as a d12). XP upgrades still work on the die underneath; with XP to spend, the button's tip says
  "Upgrade d8 to d10: 10 XP (Mastery: rolls as a d10)". The Rating doesn't change (Mastery never did).

## 2026-12-06: Quick NPC (built into Vector on 2026-12-06)
Jason's old note: "easier npc add for gm · lvl default based on milestone · random name/color/icon chosen but can
be customized". Preview: `public/npcadd-preview.html` + `js/preview/npcadd.js` (standalone). Claude Code's calls *.
- One quick card in two places: "＋ Quick NPC" on the Encounter tab, and "＋ New NPC" in the fight's + Fighter
  panel (then tap a hex for each one).
- It opens filled in: a random name (first + last, not one already in the fight*), a random color (one nobody in
  the fight has, if possible*), a random icon (any, Xithx included). A 🎲 rerolls each; 🔀 rerolls all three; the
  name can be typed and the color and icon picked by hand.
- Level = the NPC's Rating (every Attribute). Either Level or Skills can be changed; "Back to the Milestone level"
  undoes a change.
- Defaults (Jason, 2026-12-06: "every 5 milestones the lvl should go up 1. skills go up to +1 every 15 milestones,
  but the first happens at 10"; my first draft, +1 Level per Milestone, was "way too strong"): Level 1 at 0-4
  Milestones (Jason: "level 1"), +1 every 5 (Level 11 at 50, 16 at 75); every Skill 1 at 0-9, 2 at 10, then +1 every 15 (25, 40, 55;
  6 at 70).
- How many (1-12, numbered "Name 1, Name 2..."), and "Also save to the NPC list" (off by default: a one-off*).
- Shows the same stats line as the NPC editor (dice, decision time, Punch, Threshold).
- Q79-81 (Jason, 2026-12-06: "use defaults"): "Also save to the NPC list" starts unticked (quick NPCs are
  one-offs); no Race on the quick card (the full editor has it); random names are first + last.
- Items Q1-4, Q7-9 (unanswered, so the suggestions stand): Lazarus doses per play session; a second-dose cost skips
  Ratings already at 1; Stims between fights heal/refill only and count no doses (Lazarus aside); Overclock and
  Redline fight only; revived fighters start at Decision 0%; in-fight item notices are the small card (OK for
  roleplay/counterfeit), Inbox without Undo; I draw the First Aid Kit and Defibrillator pictures.
- Built (Jason, 2026-12-06: "yes to defaults. #commit"): `ui/quicknpc.js` (the card) + `css/quicknpc.css`, helpers in
  `engine/npcs.js` (npcLevelFor, npcSkillFor, randomNpcName, randomNpcColor, quickNpcTemplate). Encounter tab: one-offs
  sit in the NPC list with a "one-off" tag and their own stepper (not saved anywhere*); saved ones go in the library.
  Mid-fight the card opens over the map, then "Tap a hex for Name 1 (1 of 2)" for each one. The Milestones are the
  room's (`vector.milestones.<code>`; Explore uses 0*). A Quick NPC saved mid-fight shows in the GM Menu's NPC list
  the next time it opens*.
- First Aid Kit and Defibrillator pictures: 32×32 pixel art (a white case with a red cross; a yellow defibrillator
  with paddles, a heartbeat screen and a bolt), `assets/items/cm-first-aid.png` and `cm-defib.png`. They replace
  the 🩹 / ⚡ on the fight notice cards too.
- Mastery dice sizes: the action and roll windows now show the Mastery size as well (their dice text uses rollingDice).

## 2026-12-06: Cybernetics (Black Market) — built 2026-12-06
Jason: "We need to treat Ghost Eyes differently. They are Cybernetics you can get from the black market. We forgot
to add Cybernetics to the black market." Amp works as already ruled: 1 + 0.1 per Milestone (×2 at 10), here using the
character's own total Milestones. "The black market is supposed to be OP and yomi is hard to obtain": no caps.
- **Ghost Eyes** (25 Yomi): reveal the secret NUL Attribute. Not compatible with the Targeting Eye.
- **Cybernetic Arm** (60 Yomi each; the only Cybernetic you can buy twice): Amp on any attack that uses the STR
  multiplier and doesn't shoot a bullet. One arm: 1 + 0.1 per Milestone; two arms: ×1.15 per Milestone*
  (read as 1 + 0.15 per Milestone, ×2.5 at 10; to confirm at #ready).
- **Subdermal Plating** (50 Yomi*): +1 Threshold for every 2 Milestones (rounded down; +0 below 2).
- **Reflex Wiring** (45 Yomi*): Decision fills twice as fast. No cap.
- **Hydraulic Legs** (50 Yomi*): movement twice as fast (works well with Momentum Attack). No cap.
- **Synthetic Lungs** (35 Yomi*): +2 Exertion max.
- **Pain Editor** (25 Yomi): no Core penalty.
- **Targeting Eye** (40 Yomi*): each enemy you shoot at gets a cumulative +1 To-Hit bonus (max +8); counted per
  enemy, every shot (hit or miss), resets each fight. Not compatible with Ghost Eyes (either way round).
- Each Cybernetic can be bought once (arms twice). They can't be removed.
- Jason: "your assumptions are correct": two arms = 1 + 0.15 per Milestone; the suggested prices stand (Plating 50,
  Reflex Wiring 45, Hydraulic Legs 50, Synthetic Lungs 35, Targeting Eye 40 Yomi). Looks: pixel pictures, like the
  other Black Market items.
- Built (Jason: "#commit"): `engine/cybernetics.js` (rules), listed in BM_ITEMS as kind "cyber", effects in rules.js
  (Threshold, Exertion, Decision, Move Speed, Core penalty) and combat.js (arm Amp, Targeting Eye). My calls *:
  - Bought like other Black Market items (dealers can cheat), then **Install** from the Equipment tab between fights
    ("It's permanent: once installed, it can't be removed."). A fake installs nothing and can be bought again.
  - A Cybernetic you have, have ordered or have in your bag isn't listed and can't be ordered; nor the one it rules out.
  - Arm Amp covers Punch, Kick, Slash/melee weapons, Tackle, Thunder Maul's Shockwave and thrown grenades (they use
    Strength and fire no bullet, as ruled); not guns, rockets or grenade launchers (Perception), not a Mech's weapons.
    It shows in the damage show as its own slam ("Cybernetic Arm" / "Arms").
  - Targeting Eye: the first shot at an enemy is +0, then +1 per earlier shot (hit or miss), up to +8; any gun counts,
    rockets and grenade launchers included. Listed as "Targeting Eye" in the To-Hit breakdown.
  - Milestones = the character's own (milestonesSeen). Synthetic Lungs also add 2 to current Exertion when installed.
  - The Equipment tab has a Cybernetics section (pixel picture and what it does); the lobby sheet lists them.
  - Ghost Eyes: listed (25 Yomi) with Jason's description; their rule comes next.

## 2026-12-06: Ghostwalker = starts with Ghost Eyes (design only, nothing coded)
- Jason: "Ghostwalkers are a class that simply start with Ghost Eyes. Add blue eyes to their profile images for the
  Network. That class should be done now." The Ghostwalker's Abilities are the 16 Ghost Eyes Abilities (Claude Sheet
  "Ghost Eyes Abilities", https://claude.ai/artifact/GFXfdymxuKvCFURzEoZVvZ); no separate 24-Ability Class tab.
- Network profile: pale blue glowing eyes (grey iris) on the silhouette, for anyone with Ghost Eyes*. Preview:
  public/ghosteyes-profile-preview.html (every silhouette, every race; dark sockets so they read on the green ink).
- Classes with a finished design: Drone Shepherd, Chaos Engineer, Ghostwalker. None is in the app yet (Vector still
  shows placeholder Class Abilities; Ghost Eyes itself is waiting on preview approval).

## 2026-12-06: Class Ability effects built in (Jason: "Everything designed")
- Jason chose to build every finished design without previews, then commit and push.
- Cart Mart (Black Courier): Prime Perks makes Prime free from the start (never billed, nothing to cancel). Express
  Lane takes the listed delivery one step down (5 Minutes → 2 Minutes), then Prime's 75% off applies*. Loyalty Card
  takes 20% off and stacks with a birthday or Coupon discount by multiplying*. Wholesale: if anyone in the party has
  it, 2 weapons join the shop per Milestone* (the shop is shared).
- Black Market (Black Courier): Vouched For halves the cheat chance (after trust and Insight)*. Off the Books removes
  Snitch from the rolled outcomes, and the GM can't pick it either. No Questions Asked: the GM's drop form starts at 0
  minutes, so the player hears at once. Second Opinion: a non-critical Insight sends a second check; the better counts.
- Network: Network Discount (Chaos Engineer): the request keeps its value for the GM; the player pays half, and
  refunds are half too*. Outcome Foresight: a chain step's More Info shows "Leads to:" with the next two teasers.
  Unwritten (Ghost Eyes): approved tasks don't lower the Vector Score.
- Reverence (Chaos Engineer): Kismet makes every reroll cost 1 (not counted as the Practice Roll). Luck Snowball: +1
  Reverence (cap 10) for a critical success on a GM check, a critical To-Hit, or a Dodge that critically beats an
  attack*.
- Checks: Lucky 7's adds +2 per die showing 7 on a GM check with a Skill; Agent of Chaos adds +1 per 20% Vector Score
  on GM checks outside fights (max +8). Repair Kit mends the armor they wear when the next fight starts*.
- Superior Reverence: a button under the Reverence meter ("spend 3 for a Milestone"). The GM's computer takes 3
  Reverence and sends a Milestone card of their own (three Abilities or XP), worth the party's current Milestone
  count (at least 1)*; the GM's Inbox notes it.
- Mandela Catalog: a "Mandela" button on items between fights (engine/mandela.js). My calls*: worn items come off
  first; ammo can't change; a counterfeit stays counterfeit; never the same item; Cart Mart gives only what it sells
  now; Black Market gear only (no Cybernetics, no weapons). The GM's Inbox notes each change.
- Coin Flip: a "🪙 Coin Flip" button on a GM check with a Difficulty, outside fights; a coin spins and lands.
  Heads = exactly the Difficulty (Coin Flip II: double, a critical success); tails = one under it*. Coin Flip II
  offers a flip again after tails for 2 Reverence (1 with Kismet). The GM's computer counts the uses per session.
- Combat passives: Getaway Driver (Move, Sprint, Rocket Feet take 25% less time) and Express Shipping (their
  Preparation and Recovery take half; no Tackle or Detain on them while moving)*. Untouchable Cargo: not offered as a
  Disarm, Detain, Carry Body or Loot target. Unpredictable: aims don't count against them; Lock-On refuses them.
- Afterimage: the first hit that would do damage each fight does nothing, and they appear on a random empty hex
  next to where they stood (a move in progress stops; held, carried or in a Mech: they stay put)*. Burning (On Fire)
  doesn't trigger it*.
- Once-per-fight buttons (engine/fightabilities.js), under the action box for the fighter you control; none costs a
  turn: Wildcard (Decision meter to 90% while it fills), Change of Plans (during Preparation: back to a full Decision
  meter, choose again), Mandela Teleport (pick anyone; you swap hexes; moves in progress stop), Bulk Order (every
  ally's guns fully reloaded; no ammo used)*.
- Special Delivery: a once-per-fight button; you pick a character within 10 hexes and the package lands on their
  hex*. 8d10 × INT there, half 1 hex away (you too, if you're close), no Dodge, no push.
- Nullification: a once-per-fight button that arms it ahead of time*; the next attack that would damage them does
  nothing (every hit of that attack). The design said "after the damage is rolled"; there's no defender prompt at
  that moment yet, so arming it is my stand-in.
- Fence: a "Fence · +N ¥" button on items between fights. Black Market items pay half their base price; Cart Mart
  items pay 1 Yomi per 500 Karma of price (under 500: no button)*. A counterfeit is spotted and stays*.
- Exchange Rate: two buttons by the Yomi count, 250 Karma → 1 Yomi and 1 Yomi → 250 Karma, one at a time*.

## 2026-12-06: Ghost Eyes hallucinations in the player app (built from the approved preview)
Jason's rules (all confirmed): only for Ghost Eyes; wait 90 − 80 × (Null − 1) / 15 play-clock minutes ±25%; only while
the player is present (page showing, touched/typed/scrolled in the last 2 minutes), timed ones count down only while
present; never stack; nothing real changes except the blue screen's lost time; dead buttons and reversed text out of
combat only; a quiet GM Inbox line after each one ("(true)" for true ones); a "No flashing" player setting; a GM switch
for #40; all 43 kept. Files: `engine/hallucinations.js` (timing rules + the GM's hidden-info view, tested in
`tests/hallucinations.test.js`), `ui/hallucinations.js` + `css/hallucinations.css` (the screens). Claude Code's calls *:
- *The timer runs on the play clock the phone already gets (`lobbyClient.clockMs`): a paused or not-yet-begun session
  holds it. It is saved per room and character on the phone, so a reload doesn't restart the wait. A hallucination also
  waits while the first-run tutorial, new-character cards or a popup are up.
- *Where they play: in a fight only the fight ones and the quiet "anywhere" ones (death message, upside down, whispers,
  clock race, black and white, tabs, title, red tint, blips, badge, Vector Score title, the two roll ones). Out of
  combat only, as well as dead buttons and reversed text: anything that covers the whole screen and needs a tap (black
  screen, delivery, fake GM menu, Wobble Toast, reformatting, ads, trial popup) and anything that opens the sheet or
  Cart Mart, so only the blue screen ever costs fight time.
- *Sheet/shop ones open the screen they need (like the preview's tab switch): the sheet tab, or Cart Mart for the
  banners. The Black Market is never opened for them (opening it can rotate its listings: a real change), so the
  dealer's honesty (#29) and an order's fate (#34) glitch in on the Equipment tab next to the Black Market button.
- *True ones whose information only the GM's computer has: the GM's computer adds `ghost` to a Ghost-Eyed player's
  character view only (secret Network ratings, the honesty of the dealers they're seeing or ordering from, their
  orders' fates, which Network tasks involve someone dying, the next Script chapter's title). It is left out of
  character files. A true one with nothing real to show here isn't picked.
- *#36: "involves someone dying" = the task's full text mentions killing/death/a body etc. It shows the real answer
  either way ("☠ reward: someone dies" or "reward: nobody dies").
- *#40 shows the chapter after the active one (none after the last chapter). The GM's switch is in the Script tab,
  saved per room on the GM's computer (`vector.ghostChapter.<code>`), default on. A chapter change reaches the phone
  with the next lobby update.
- *#24 (blue screen) fires when the player's Command Window opens or their Decision meter fills while waiting behind
  someone else. #25 / #26 change only the number in the damage show (the real damage is applied and logged); if no
  enemy hits the player within 45 s, #26 pops over their token by itself, like the preview.
- *#23: the dice roller turns each die to its 1 on screen for that throw; the real faces are used and reported.
- *#27: a copy of a real enemy's token stands on an empty hex for 4 s.
- *#12 / #35 never cover the title while it shows "waiting on…" or "PAUSED" (red, game-wide). #8 needs the play
  clock on screen.
- *#15 needs another party member (alone, it isn't picked). #32 uses a random party member, yourself if alone.
- *GM Inbox: a new kind "hallucination", already read, no Reply. Encounter fights reach it through the GM Menu.
- *Install moment: the first time this phone sees the character's Null (installing Ghost Eyes, or a new
  Ghostwalker), out of a fight: the sheet opens on Stats, glitches, and the Null card appears.
- *"No flashing" (Settings, saved on the device): hallucination flashes become fades, the install glitch shakes
  instead, and the Black Market's honesty flash and the Kill Agent Alarm calm down too.
- *Explore Features: Settings has "Ghost Eyes hallucinations" (pick one, Play, Install moment) on the fighter on
  screen; real rooms never show it. `playHallucination(id)` (ui/hallucinations.js) plays any one on demand for
  previews; every entry has a stable `id` and a short `name` (`gmName` is the Inbox line).
- Jason (2026-12-06): "in the animations tab of explore features, create a new hallucinations preview that shows how
  they all look in the final build." The Animations tab has a "Ghost Eyes hallucinations" section: one button per
  hallucination (all 43, the real code), grouped Out of a fight / In a fight / Anywhere, ✦ on true ones, plus
  "Install moment". A fight one asks you to Begin Combat first; nothing goes to an Inbox.
## 2026-12-06: Drone Shepherd Drones, built into Vector
- Built from Jason's rules in "Drone Shepherd Drones" above and the approved preview (drone-preview.html).
  Rules: engine/drones.js (mixed into Combat, small commented hooks in combat.js). Map: ui/dronesmap.js (a port of
  the preview). Fight screen: fight/drones.js (taps, hex picks, hints, roll windows). Tests: tests/drones.test.js.
- Saved on the character: `drones: { have, broken }` and `droneAwards: [milestone, ...]` (charfile keeps both).
  The +1 Drone award is given in LobbyHost.milestoneComplete; a party rest repairs broken Drones (the rest message says so).
- Claude Code's calls (*):
  - A Drone's damage on a hit is rolled for it too (no window); its hits don't interrupt and open no Poise window.*
  - Drones of a downed or departed Shepherd stop acting (and can't be targeted).*
  - Most Drones at once is at least 1 (a very low INT still flies the Class's Drone).*
  - A setting change takes effect at the end of its Execution.*
  - Timings (235-point rule, like the guns): Kamikaze 1 / 1.5 / 1 s (INT+Technology, INT+Mechanics, REA+Composure);
    EMP 1 / 1 / 1 s (INT+Technology x2, REA+Composure); Smoke Drop 0.5 / 1 / 0.5 s (INT+Ordnance x2, REA+Composure);
    Swarm Strike 1.5 / 2 / 1 s (INT+Technology, INT+Mechanics, REA+Composure).*
  - Sky Lift: 1 s Preparation (REA + Vehicles), then the flight at the carried person's Move Speed; it ends like a
    Move (no Recovery, Decision full). It stops an ally's Move in progress. Nobody inside a Mech, held or carried.*
  - Hunter-Killer: picked on any of the Shepherd's turns until used, no time; +6 only on the Shepherd's own gun shots.*
  - Smoke Drop and EMP: any hex on the map. Kamikaze: no line of sight needed, and it hits everyone there, allies too.*
  - Shoot Drone: picks one of the enemy's Drones at random and uses the first gun that can fire.*
  - Overwatch doesn't stack between Shepherds. Drones don't see (or shoot) enemies inside smoke.*
  - Drone actions can't be used from inside a Mech.*
  - Explore Features: broken Drones are repaired at Begin Combat. Reset Combat restores the Drones the fight began with
    (a Kamikaze'd Drone comes back for the rematch).*
  - Encounters: destroyed and Kamikaze'd Drones go back to the party roster when the GM returns to the lobby.*
  - The +1 DRONE! card is an unlock-style card on the player's screen ("New Drone", Milestone N, Drones / Most at once).*
  - On the map: a tracking Drone with a magenta reticle sits over the Hunter-Killer's mark; a bigger cargo Drone
    carries the Sky Lift; Swarm Strike shows 10 small Drones diving in; the EMP pulse is cyan (red stays for pauses).*

## 2026-12-06: Black Market weapons, built
- What Jason set: the 13 weapons and their Yomi (Leash Smart Pistol 60, Bloodhound Rifle 90, Ray-9 Laser Pistol 45,
  Heliostat Laser Rifle 120, Hydra Pattern Rifle 160, Thunderclap Sonic Shotgun 90, Creeper Needler 110, Wallwalker 300,
  Erasure Beam 350, Sunrise Launcher 500, Widowmaker Mine 40, Hum Blade 150, Hornet Swarm 220); Warheads 50 Yomi each.
  Milestone Amp = ×1 + 0.1 per Milestone the owner has seen; Wallwalker ×1.5 and Erasure Beam ×2 fixed; Sunrise
  and Hum Blade have no Amp of their own (melee gets Amp from Cybernetic Arms). Amp scales only multipliers of ×1 and
  up. Amp rounds: ×1.25, multiplied with the weapon's Amp. Black Market Arsenal (Black Courier): +0.5 Amp on Black
  Market weapons in that character's hands. Mechs are not part of this.
- Files: `engine/bmweapondefs.js` (stats as data, the listings), `engine/bmweapons.js` (the rules); combat.js only
  calls them from small hooks marked "Black Market weapons". The AMPLIFIED moment is in ui/damageshow.js + showaudio.js.
- My calls *:
  - **Amp** scales the Attribute multiplier always and every other multiplier of ×1 or more (×0.5 Recovery etc. stay).
    The Cybernetic Arm now works the same way (it was its own ×slam): weapon Amp × Amp rounds × Arm show as **one**
    combined AMPLIFIED value. Black Market Arsenal's +0.5 also lands on the weapons with no Amp of their own (Sunrise,
    Hum Blade: ×1.5).
  - **Amp rounds**: their own ammo per type (AMP-PST, AMP-RFL, AMP-FUL, AMP-GL, AMP-DRT, AMP-CEL, AMP-WHD, AMP-MRS):
    "every ammo type sold on the Black Market" read as every ammo type a Black Market weapon uses (batteries never).
    A Reload loads Amp rounds first, then plain ones fill the rest; the Amp rounds sit on top and are fired first.
    They work in any gun of that ammo type. Prices (Yomi): Pistol ×12 8, Rifle ×20 10, Fuel ×5 8, 40 mm ×4 10,
    Darts ×12 10, Cells ×3 25, Warhead ×1 75, Mini-Rockets ×36 30.
  - **Ammo on the Black Market** (Cart Mart doesn't sell these): Needler Darts ×12 6, Power Cells ×3 15, Warhead 50
    (Jason), Mini-Rockets ×36 20. Hydra uses Rifle Ammo / Fuel / 40 mm Grenades from Cart Mart.
  - **Delivery**: an order arrives as a real weapon (own uid, carry slot, full magazine), ammo as a box (joins a box
    you already have), the mine as a Bag item. A **counterfeit weapon** looks real until its first use: then it falls
    apart (broken for good, the attack misses, FAKE! callout and the counterfeit card). A counterfeit box can't be loaded.
  - **Batteries** (Ray-9, Heliostat, Thunderclap): full at every Begin Combat, never reloaded, never sold.
  - **Leash**: a shot with at least 1 Aim locks on (that shot included); while the lock holds, Leash shots at them
    can't be Dodged. The lock drops the moment the shooter loses line of sight (checked at every event and every 0.25 s
    while someone moves).
  - **Bloodhound Tag**: a hit marks the target for that shooter for the fight. Shots at a marked target can follow a
    hex-to-hex path around walls and corners (up to 2× range steps), never through a wall or closed door.
  - **Lasers**: a critical sets the target On Fire (damage ÷ 10, at least 1). **Sweep**: up to 3 targets, each within
    2 hexes of the first; each its own To-Hit at −2; one battery shot for the whole sweep; same timing as one shot.
  - **Hydra**: the three modes are the rifle plus two underbarrel guns (Flame 2d6 cone 2 hexes 60°, sets On Fire,
    Fuel ×5; Grenade 3d6 blast full/half, 40 mm ×4). Mode stats (and Pulse 1d10 ×40 rounds, 3 bursts of 4) are mine.
  - **Thunderclap**: 3d8 / 2d8 / 1d8 at 0 / 1 / 2 hexes, nothing farther. Shockwave: every hit Staggers and
    pushes 1 hex per 10 damage (at least 1). It blows open closed doors within 2 hexes in front (90° wide). The engine
    has no glass, so only doors.
  - **Creeper Needler**: any hit infects (one infection at a time, no stacking); every 5 s of combat time the nanites
    deal 1d6, then 2d6 … up to 6d6, ×the shooter's PER (and Amp), no phase multiplier. Cure: a new action, **Purge
    Nanites** (someone on your hex, you too; 1 / 2 / 1 s, DEX / INT / REA): INT + Medical against 12, the engine rolls
    it. "Silent" = Suppressed (Ambush) like the other silenced guns.
  - **Wallwalker**: through walls and doors (no hole) only within 25 hexes, and only with at least 1 Aim.
  - **Erasure Beam**: the line from shooter to target is set when it's chosen; if the target leaves those hexes at any
    point in the 15 s charge (checked at every event, every 0.25 s while someone moves) they may Dodge, otherwise not.
    Someone it takes out is Erased: no body on the map, nothing to Carry or Loot.
  - **Sunrise Launcher**: blast shares 100/80/60/40/20% reach 4 hexes; it pushes people back 1 hex for every hex they were from the centre and every blast
    hex burns 30 s (like Incendiary hexes). A miss drifts like any rocket.
  - **Widowmaker Mine**: set with **Use Item** (3 s, all Preparation, Ordnance), on your hex. Arms 5 s later. Anyone
    on it or next to it sets it off, the owner too; whoever is already there when it arms must step away and come back
    first. 8d10 × the owner's INT (and Amp), blast full/half/quarter, no push, no Dodge; the owner rolls the damage.
    Only its owner (and the GM) sees it on the map, but the fight log still says the mine was used. A fake does nothing.
  - **Hum Blade**: 3d12 × STR, Piercing, two hands. Flow: +1d12 per hit in a row (max +3d12), a miss resets it.
    Deflect: +3 Dodge against Melee and Punches while it's in hand. It cuts through a door or wall between you and a
    target next to you (and leaves a hole); wall thickness isn't modelled, so any wall.
  - **Hornet Swarm**: Deploy 5 s; 12 mini-rockets a shot (36 a load, 10 s reload). One To-Hit against 6: a hit drops
    every rocket within 1 hex of the aimed hex; a miss scatters them over the 60° cone out to it. Each rocket is its own
    blast (2d6, full/half, no wall holes) and its own damage roll.
- The damage show: after the usual slams (they show the numbers before the Amp), "AMPLIFIED ×1.8" slaps down big
  (magenta) over the number with a heavier slam sound; as it rises and fades each ×1-and-up multiplier counts up to its
  Amped value one at a time (a rising blip each); then the number jumps to the final damage. GM Animations tab: an
  "Amplified" preset.

## 2026-12-06: Hallucination fixes (Jason's notes after trying the preview)
- #19 "Abilities take 20 minutes": the Punch and Move stopwatches on the Abilities tab show 20:00 too, with the hand
  crawling in real time (minute ticks); they go back to normal with the rest of the tab on the next tap.
- Explore Features → Animations: every preview button (damage shows, attack effects, shows, hallucinations, the install
  moment) first closes the sheet, then plays, so the animation can be seen. A hallucination that can't play here reopens
  the tab with the reason.
- #21 wake-up banner: looks exactly like a real Cart Mart banner (that banner's colours and type), with a normal
  sub-line, "Today's deals are waiting for you."*
- Stacking (replaces "never stack"): while one waits for the player to come back and touch the screen, the clock keeps
  going and more pile up behind it; when the player is back they all play, a different one each, 1.5 s apart*. At most
  3 can wait at once*.
- #24 blue screen: every sound and the music go silent while it shows (the player's volume settings aren't changed);
  sound comes back when it closes.
- #14 intro blips: made from the title screen's own sounds (ui/terminal.js): the VECTOR logo's deep "thunk" as cells lock
  in, then the typing "tinks".
- #9 black and white stayed on because its 8 minutes (like every timed one) counted down only while the player had
  touched the screen in the last 2 minutes, so watching without touching froze it. Now something already on screen
  counts down whenever the page is showing*; starting a new one still needs the player to be present.

## 2026-12-06: Ghost Eyes hallucination #47, the skull (approved preview: public/skull-preview.html)
- Jason: "mid combat this skull flys in and attacks the player... a loud Sinister roar as it flys at the players icon and
  bites down, exploding them into a burst of pixels." Jason's art: assets/hallucinations/skull-sheet.png (three frames:
  jaw shut, half open, wide open), cut out of its black background in the browser (ui/skullattack.js).
- In a fight only. The room darkens; the skull comes in from off-screen on a random side, on a curving lunge, growing,
  flames flickering, the jaw opening as it closes in; it bites the player's own token (shake, a white flash, or a soft
  one with "No flashing"); the token bursts into its own pixels; then it glitches back in. Nothing real changes.
- Speed: the preview's slow motion (Jason: "the slow motion version works best"), about 9 s in all.
- Sound (Effects volume): a loud 2-second T-Rex roar as it shows up and the growl under it, together (Jason: "muddy the
  sounds together"); the bite (thud, crack, crunch); an 8-bit pixel burst (Jason: "Add a pixel burst sound").
- *The Explore Animations button plays it on the fighter the tab is set to (the GM view has no seat of its own).

## 2026-12-06: Ghost Eyes hallucination #48, away from the screen (approved preview: public/afk-preview.html)
- Jason: "after a player goes afk for a bit their screen turns into the screenshot. after they click, Vector returns with
  a strange transition." Jason's picture: assets/hallucinations/fake-app.png (a local search app, "food near me").
- While they're away the picture covers the screen, perfectly still (a phone-shaped screen is filled; a wide one shows it
  centred on matching white). Their tap only brings Vector back: the app tears (bands slide, colours split, digital
  crackle), drains to green phosphor, collapses like an old TV switching off (line, dot, black: falling whine, pop), then
  Vector switches back on (a bright line opens into the screen, a green scanline rolls down, a rising hum). Nothing real
  changes. ui/afkapp.js.
- When (my suggested rules, approved): only a Ghost-Eyed player who hasn't touched the screen for 3 minutes, out of a
  fight; when a hallucination comes due while they're away, this is the one; it uses up that one (any others that
  stacked play after they're back); the GM's Inbox gets the usual quiet line. It never comes up at random otherwise.
- There are now 45 hallucinations (the 43, the skull, and this one).

## 2026-12-06: 6 Classes (Jason: "Some of these feel a bit too similar... I'd like fewer classes. Let's do 6 classes.")
- The Classes are now: Drone Shepherd (drones), Ghostwalker (the hidden; leaves no trace), Signal Hunter (watching and
  investigating), Overlay Tactician (fighting smart), Chaos Engineer (chaos, luck and odds), Black Courier (smuggling,
  favours and deals).
- Merged: Surveillance Specialist, Pattern Breaker, Data Auditor and Statistics Junkie → Signal Hunter (the odds half of
  Statistics Junkie already belongs to the Chaos Engineer); Trace Eraser → Ghostwalker (Jason: it "feels similar to
  ghostwalker"; record changes stay planned as Black Market items); Future Broker → Black Courier.
- *Name: Signal Hunter (Jason didn't pick between Signal Hunter and Pattern Breaker).
- *Old names move to the Class they joined (creation.js RENAMED_CLASSES; "Class N" uses OLD_CLASSES); old placeholder
  Abilities still read. Nobody is playing yet, so nothing else needed moving.
- Left to design: Signal Hunter and Overlay Tactician.

## 2026-12-06: Overlay Tactician folded into the Drone Shepherd; new Class: Cyborg Ninja
- Jason: "Is the overlay tactician too similar to the drone shepherd? I think so... Let's fold overlay into shepherd,
  and add a new class: cyborg ninja."
- The Drone Shepherd now also covers battlefield control (reading the field and directing the fight).
- New Class: Cyborg Ninja. *Theme line: "Part machine, all blade: speed, steel and strikes nobody sees coming."
  *Lane: close-range blades, speed and cybernetic body upgrades; hiding and leaving no trace stay the Ghostwalker's.
- The 6 Classes: Drone Shepherd, Ghostwalker, Signal Hunter, Cyborg Ninja, Chaos Engineer, Black Courier.
- *Old Overlay Tactician characters become Drone Shepherds (RENAMED_CLASSES).
- Left to design: Signal Hunter and Cyborg Ninja.

## 2026-12-06: Cyborg Ninja design (Jason)
- Jason: "the Cyborg Ninja starts with 3 Cybernetic implants they get to choose immediately after confirmation of
  their class. They can choose any except for Ghost Eyes. They get minimal new abilities, such as hidden compartments
  for guns, heat vision, and natural Square armor."
- Square armor = Shell (□) armor.
- The 3 picks: any of the other 7 (Arm, Plating, Reflex Wiring, Hydraulic Legs, Synthetic Lungs, Pain Editor,
  Targeting Eye). *Both arms are allowed (Jason skipped the question); they use 2 of the 3 picks.
- Jason: "when Cybernetics are picked from the player cannot see the price in Yomi."
- Hidden Holsters (Class Ability). Jason: "holsters are in legs or arms. This ability would get 8 balls immediately
  if the player had cyborg legs or arms." *So: 8 balls as soon as the Ninja has a Cybernetic Arm or Hydraulic Legs;
  the holsters sit in that limb, and searches and looting can't find the guns in them.
- Heat Vision (Class Ability). Jason: "requires targeting eyes. 8 balls. smoke doesn't affect them, and a +2 to hit
  with firearms." *Also sees body heat through darkness and thin walls (roleplay).
- Natural Square Armor (Class Ability). Jason: "5 shell armor that matches Stability threshold." *So: 5 Shells,
  each with the character's Stability Threshold (so it grows with them), after any worn armor; they mend after
  each fight; no prerequisite.
- Hurt Me More (Class Ability). Jason: "if pain editor is chosen, new ability: 8 balls 'Hurt Me More' that inverts
  Core to give bonuses to rolls instead of penalties." So: 8 balls once the Pain Editor is installed; each lost Core
  ✕ gives +1 on every roll instead of −1 (Core now hits every roll); *Resilience doesn't shrink the bonus.
  Damage, Jason: "their hurt me more ability changes that core rule. Their damage is increased before multipliers."
  The bonus joins the damage dice total, so every multiplier scales it (8 rolled +3 = 11, ×2 = 22); the damage show
  slams a "+3 Hurt Me More" chip first. (The normal Core penalty still comes off last.)
- Blade Deflect* (Class Ability; *name is mine). Jason: "Melee 2 - 1 ball, 2, 2 balls, 3, 4 balls, etc. While you are
  holding a bladed melee weapon, you get +8 to defense vs bullets. Reduce this bonus to 0 after you succeed in
  defense. increase it by 1 every time your decision meter fills (max 8). reset to zero after successful defense vs
  bullets." So: balls by Melee Level (Level 2 = 1 ball, 3 = 2, 4 = 4, doubling); with a bladed melee weapon in hand,
  +8 on Dodge against bullets; a successful Dodge against a bullet drops it to +0; each time the Decision meter fills
  it climbs +1, up to +8. It starts each fight at +8 (Jason confirmed).
- Built (Jason: "#ready? if so add the core x rules and cyborg ninjas"; the pick screen as on
  public/cyborg-preview.html):
  - Creation: a "Cybernetics" step right after Class, only for a Cyborg Ninja (classic and story creation). The GM's
    computer checks the 3 picks and installs them (engine/cybernetics.js ninjaPickError / installStartingCybernetics).
    *The Newbie Room and Level Up Endless give a random Cyborg Ninja 3 random picks. *Cards hide "Not compatible
    with Ghost Eyes" (not relevant to a Ninja).
  - Abilities: CYBORG_NINJA in engine/classabilities.js; fight effects in engine/ninja.js. `cyber` (a Cybernetic
    needed first) and `noBonus` (no +4 Class bonus) are new Ability fields. *Fixed-ball Abilities never fade.
  - *Natural Square Armor takes the usual Class balls (+4, doubling with Resilience); Jason gave none.
  - *Heat Vision's +2 and Blade Deflect count "bullets" as gun shots (not rockets, grenades or a Mech's guns).
  - *Bladed melee weapons: Katana, Knife, Nodachi, Spear, Chainsaw, Twin Daggers, Pyroclastic Katana, Machete, Hum
    Blade (not the hammers, maul, staff, whip or riot shield).
  - *Natural Square Armor shows on the ring after worn armor and is whole again at the start of every fight.
  - *Hidden Holsters: looting a downed Ninja finds only what's in their hands.
  - The Pain Editor's card now reads "Lost Core no longer lowers your rolls" (Core hits every roll now).

## 2026-12-06: Core affects every dice roll, damage included
- Jason: "Right now Core only affects to-hit and dodge? that's not right. its supposed to affect all dice rolls.
  (except things like coin flips). it should even affect damage."
- Each lost ✕ (after Resilience) is −1 on every roll a character makes: To-Hit, Dodge, Skill checks (they already
  had it), damage, the Sticky Bomb pull-off check, the nanite Purge check and the Black Market insight check.
- Damage, Jason: "It's applied last." The penalty comes off the final damage, after every multiplier and the Amp
  (8 rolled ×2 STR = 16, Core −3 = 13), *never below 0. The damage show slams the multipliers, then a "−3 Core"
  chip lands and the number drops.
- Bursts and split barrels, Jason: "Every bullet." Each hit loses it.
- *Spending Exertion on the attack's To-Hit also clears it from that attack's damage (one push through the pain
  covers the attack).
- *Not affected: things that aren't the character's own roll (fire ticks, nanites ticking, a Drone's own shots) and
  coin flips.
- The sheet, the Core card and the roll windows now say "every roll you make, damage included".

## 2026-12-06: Signal Hunter design (draft, nothing built)
- Claude suggested 24; Jason: "remove 3, 7, combine 11, 4, and 13, remove 14, 16. For 18 change it to a cumulative +1
  with a max of 5. Mark - Double the damage rolled. Requires Int + Psychology vs Cha + Deceive roll. Critical
  success = x2.5 damage. Useable once per combat."
- Removed: Pattern Wall, Wiretap, Stakeout, Read the Room.
- *Deep Profile (Profile Pull + Score Check + Case File; name is mine, Computers): see anyone's full Network Profile
  (hidden parts too), their Vector Score and last few Network Tasks; keep a file on one person and always know
  their last Network check-in.
- Habits: each attack an enemy makes on you gives +1 Dodge against them for the rest of the fight, up to +5.
- Mark (once per fight): roll INT + Psychology against the target's CHA + Deceive. Success: ×2 on the damage dice;
  critical success: ×2.5. Jason: "next hit only. misses do not remove the mark"; the whole party's next hit counts;
  "fail = no effect"; a ×2 multiplier (shown in the damage show). Name Deep Profile confirmed.
- Still on the list: Cold Read, Tells, Footprints, Regulars, Paper Trail, Face in the Crowd, Signal Map, Hard
  Questions, Deep Profile, Triangulate, Tell-Tale, Habits, Mark, Signal Jam, Predictive Model, The Opening,
  Counter-Read, Full Picture (18).
- Jason: "add a new ability that uses the Stagger mechanic." *Suggested: Call Out (Psychology 3, needs Cold Read):
  once per fight, shout what an enemy is hiding: roll CHA + Psychology vs their WIL + Composure; success Staggers
  them 2 s (critical: 4 s); Poise can ignore it as usual. Jason: "I like the first one."
- Poise for the Signal Hunter (Jason: "Id like this class to somehow manipulate these poise points in their favor
  ... add all three of your suggested abilities"):
  - Composed (Composure): your Poise points are doubled. *Silence means yes: it also gives Poise points (1 per 2
    Composure) without Poise Under Pressure, then doubles them.
  - Talk Them Through (Psychology 2): spend 1 of your Poise to give an ally 1, any time, any distance; or once per
    fight, 1 Reverence refills an ally's Poise completely (it can go past their maximum for that fight).
  - Nerve Read (Intuition 3, needs Call Out): a successful Call Out takes 1 Poise from the enemy before the Stagger;
    a critical one takes all of it.
- The list is now 22.

## 2026-12-06: NPCs have Poise (built)
- Jason: "Can npcs have poise?" ... "lets give npcs poise to prevent stun locks." (He didn't pick an option; my
  suggestion, both, stands.)
- *Every NPC built from the NPC library or Quick NPC has 1 + 1 per 2 levels of Composure (Street Thug 1, Network
  Enforcer 2), without needing the Ability. The NPC editor has a Poise setting: Auto, or 0 to 10.
- *NPCs answer their own Poise prompts, so the GM isn't stopped: they spend on Staggers, interrupts, knockdowns and
  Tackles (no stun locks) and keep their Poise on the stopwatch-phase damage multiplier.
- *The bare test fighters (Explore's John Doe vs OP Johnson) keep the old rule (no Poise without the Ability).

## 2026-12-07: Ghost Eyes hallucination #49, the cracked screen (approved preview: public/crack-preview.html; built)
- Jason: "after a player goes afk have it overlay their app. it fades after 20 seconds if something is clicked."
  Jason's picture: assets/hallucinations/cracked-screen.png (see-through; the crack starts at the right edge).
- The cracks cover the whole screen on top of Vector; Vector still works under them (taps go through). The first tap
  or key starts a 20-second count, then they fade over 2.5 s. Nothing real changes. ui/crackscreen.js.
- *A glass-crack sound (a sharp crack and a few tinkles, Effects volume) plays as they appear.
- Jason: "prevent the crack from scrolling at all it ruins the illusion." It's pinned to the glass: it never moves
  when the page scrolls, a phone's address bar showing or hiding doesn't resize it, the page can't bounce past its
  ends while it's up, and pinch-zoom doesn't move it.
- Jason: "it still scrolls slightly" (the phone's browser twitches fixed things while the page and address bar
  slide). *So while the cracks are up the page itself doesn't scroll: it's held where it was (panels inside it still
  scroll, everything can still be tapped) and put back exactly there when they fade.
- *On a wide screen the picture is cropped, not stretched, keeping the crack's starting point on the right.
- Jason: "that worked" (approved). *When: like #48, only while a Ghost-Eyed player is away 3 minutes, out of a
  fight; when one comes due then, it's #48 or #49 at random. Other hallucinations wait until the cracks are gone.
  It's in the Animations tab's "Out of a fight" list. There are now 46 hallucinations.

## 2026-12-07: Ghost Eyes hallucination #50, the incoming call (approved preview: public/call-preview.html; built)
- Jason: "Incoming call screen appears randomly. Phone rings loudly until answer is clicked. After its clicked a
  different screen pops up saying "unknown caller" with a timer counting up for 6 seconds. then the screen
  transitions to Vector in a loud confusing way. If decline is clicked instead, the phone flashes white and makes a
  sharp snap sound then goes black and fades to Vector." Jason's picture: assets/hallucinations/incoming-call.png.
  Nothing real changes. ui/phonecall.js.
- *Ringing: a loud old-phone trill in "brrring ... brrring" bursts (Effects volume); Accept pulses green, and a
  phone that can vibrate does. Taps anywhere but Decline or Accept do nothing.
- Jason: "remove the shaking. pressing the buttons didn't work". Nothing shakes now (ringing or the return), and
  Decline and Accept are real buttons over the picture's circles and words, answering to touch, pointer or click.
- Jason: "no the buttons don't work at all". *The buttons are now measured from the call screen itself (not the
  window, which a phone's address bar can make differ) and are big: each takes its half of the screen from a little
  above its circle to the bottom edge. Nothing on the page can restyle them. The preview shows a small pink line of
  the taps and errors the phone reports (preview only).
- Jason (iPhone): "at first it did not work, but then it did. theres also this white area at the bottom, and the
  image looks skewed". The screen settled to its size a moment after the call appeared, and the phone didn't say so.
  Now every frame checks the call screen's size and redraws the picture for it (no stretching) and moves the buttons
  with it. While the call is up, the page behind it is black, so nothing white shows under Safari's bottom bar.
- *The call: "Unknown Caller", the picture's avatar, 00:00 to 00:06, and a red end-call button that does nothing;
  a quiet line hiss under it.
- *The confusing return: 1.8 s of torn slices of the call screen with Vector showing between them, colour
  inversions, and loud overdriven noise (scraps of the ring, howling sweeps, crushed static, a
  boom). "No flashing" drops the inversions and makes Decline's flash soft.
- Jason: "its perfect" (approved). *When: in the regular random pool, in or out of a fight (the fight clock keeps
  going, like the blue screen); other hallucinations wait until the call is over. It's in the Animations tab's
  "Anywhere" list. There are now 47 hallucinations.

## 2026-12-07: Joker, a special rare Ability (built)
- Jason: "Add a special rare ability that unlocks at Gambling 7, 1 ball, and Null 12, 1 ball. Joker: Your biggest
  damage multiplier is applied twice."
- The two add up: 1 ball at Gambling 7, 1 at Null 12, 2 with both (Jason, 2026-12-07: "Yes, 2 balls"). Its card says "Rare · Gambling 7 · Null 12" and
  sits with the Offense Abilities (CHA colour, like Gambling).
- *"Biggest" is the hit's biggest multiplier as it counts (after the Amp); the Amp itself isn't one of them. Only one
  above ×1 counts, so a hit with nothing above ×1 is unchanged.
- *Every hit the player makes: guns, melee, blasts, shockwaves, nanites, shots at drones and Special Delivery.
- The damage show slams the biggest multiplier down a second time, last, as a cream playing card labelled
  "Joker (Strength)" (or whichever it is); the fight log adds "×N JOKER". tests/joker.test.js.

## 2026-12-07: Hacking Abilities idea (open, nothing designed or built)
- Jason: "I want a GhostDogs inspired ability to hack traffick lights and security cameras, maybe even mechs and
  vehicles." Then: "make a note. im not sure how to handle it yet."
- Already in the game: Chaos Engineer Snow Screen (a building's cameras record static) and Blackout (a block loses
  power, every traffic light turns green); Ghostwalker Ghost Eyes Blind Spot (cameras, drones and scanners may miss
  you). Mechs already exist in fights.
- *Suggested split (not decided): traffic lights and breaking city systems → Chaos Engineer (a precise Blackout);
  watching through cameras → Signal Hunter (watching and investigating); taking over mechs and vehicles → Drone
  Shepherd (a hijacked car or mech is a very big drone); Ghostwalker stays hiding, no hacking. One shared look for
  all of them (the phone hack, the screen glitching as it connects).
- *The other option: one Class owns all hacking (most likely the Chaos Engineer), which reaches into the other lanes.
- Waiting on Jason.

## 2026-12-07: Explore Features: every hallucination with an Activate button (built)
- Jason: "Its very important to test all the hallucinations in explore features as they work in a live game since
  they are so rare. Can you update explore features so that it includes all hallucinations and when you click the
  activate button it takes you directly to the screen that would display it?"
- Animations tab › Ghost Eyes hallucinations: all 47 in number order, each with where it shows (In a fight / Out of
  a fight / Anywhere / Away) and an Activate button (fight/animtab.js GHOST_STAGE).
- Activate first goes to the screen: *a player's own view (the fighter whose sheet is showing, or John Doe; never the
  GM view), Begin Combat for fight ones, *Reset Combat for out-of-fight ones, the right sheet tab, the Inbox for the
  death message, the play clock shown for the clock race. Then it plays exactly as in a campaign.
- *The dice ones (#22 Critical Fail ×5, #23 all 1s) roll a real self-check of the fighter's first Skill.
- *The true ones (✦) use sample hidden information only when the fighter has none: a dealer, Finance 7, a hidden WIL
  (hidden for 3.5 s), a "Sample order" that's a fake, Vector Score 63, next chapter "The Long Night".
- *The ones that wait for something (your turn, your hit, an enemy's hit, a tap) show a magenta line saying what to do.
- *Clear all (reload) ends the long ones (black and white, red tint, shuffled tabs, title).

## 2026-12-07: Clock race fixed in Explore Features; the trial's Purchase goes through
- Jason: "im not seeing the hallucination working where the timer speeds up." Explore Features has no play clock (it
  shows in rooms only), so #8 raced on a hidden clock. Activate now shows the play clock while it races
  (app.previewPlayClock, 9 s). In a room it was already visible.
- Jason: "when you click the trial period hallucination it says 'thank you for your order!' like it was purchased."
  #46: Purchase turns the card into "Thank you for your order!" / *"Your purchase is complete.", gone after 2.5 s.
  Nothing is bought. Not now still just closes it.

## 2026-12-07: Clock race (#8) runs off the screen, then the heat death of the universe
- Jason: "adjust it so the year goes to 9999+ where the 9's spill off the screen. Then after something has been
  clicked, after 2 seconds the timer says 'heat death of the universe' before returning to normal."
- The year and play time race up, then turn into nothing but 9s that grow until they run off the right edge. They
  stay until the player taps; 2 s later the play time reads "heat death of the universe" (*the date line "Year ∞")
  for *3.5 s, then both go back to normal.
- *Name in the GM's Inbox: "The clock races off the screen, then the heat death of the universe".

## 2026-12-07: Trial hallucination (#46): a tap anywhere buys
- Jason (2026-12-07): "make it so clicking anywhere on the trial activates the fake purchase." Any tap on #46 (Not
  now, the card, the dark around it) now gives "Thank you for your order!"; nothing just closes it any more.

## 2026-12-07: Hallucinations stay until a tap (no AFK player misses one)
- Jason: "make things like the inbox showing 99 so that they remain on screen until something is clicked. i don't
  want afk players to miss any hallucinations."
- Nothing ends on a timer any more while nobody has touched the screen:
  - Held until a tap, then they end as before: #13 red tint (at full), #16 Yomi/Karma at 0 (then count up), #17
    badge at 99 (then clears), #22 Critical Fail ×5, #25/#26 the "Pathetic!" and 7-digit numbers, #27 phantom enemy,
    #29/#30/#33/#34/#36 the true sheet lines, #31/#37 the tags over tokens, #35 Vector Score title, #40 chapter
    banner, #43 bobbing hexes, #44 reformatting (at 100%), #45 each fake ad, #42 Wobble Toast's title screen.
  - *Long ones start their countdown at the first tap: #9 black and white (8 min), #11 tabs (15 min), #12 title
    (1 h), #20 "you have no skill" (60 s).
  - *Sounds repeat until a tap: #5 whispers, #14 the intro blips, #28 the whisper in the fight music.
- Already waited for a tap: #1, #2, #3, #4, #6, #7, #8, #10, #15 (a scroll), #18, #19, #21, #24, #32, #46, #48,
  #49, #50. *#47 (the skull bite) is a short animation in a fight and still plays once.
- Jason (2026-12-07): "8 minutes is too long for black and white. change it to 2 minutes." #9 now lasts 2 minutes
  (counted from the first tap).

## 2026-12-07: #15 shows someone else's whole character sheet
- Jason: "the hallucination 'someone elses name on your sheet until you scroll' doesn't seem to work. change it so
  you see someone elses character sheet and stats for 15 seconds until you scroll/change tabs."
- *(Likely why it seemed broken, not confirmed: the sheet opening resets its own scroll, which counted as a scroll.)
- Now another player's whole Stats tab (name, Attributes, dice, Skills) shows as yours (app.ghostSheet in
  fight/sheet.js). It ends on a real scroll, a tab change or the sheet closing, or 15 s after the first tap
  (*counted from the tap, like the other hallucinations, so a player away from the screen still sees it).

## 2026-12-07: Signal Hunter: hack other players' Inboxes (draft, in the Sheet, not built)
- Jason: "Add a new signal hunter ability where you can hack into the inboxes of other players."
- Added to the Class Abilities Sheet (Signal Hunter tab, row 28; now 23 Abilities):
  *Read Receipts · *In between · *balls from Computers, *Start 3 · *needs Computers 3 and Deep Profile ·
  *"Hack into another player's Inbox: read every message between them and the GM, old and new, as it arrives.
  They aren't told." (*Not "Wiretap": Jason removed an Ability by that name on 2026-12-06.)
- Jason: "Everyones inbox for a period of 1 hour per session." Effect now: "Once per session, hack into every
  other player's Inbox for 1 hour: read every message between them and the GM, old and new, as it arrives. They
  aren't told." (*1 hour of play time, from when the Signal Hunter switches it on.)
- Still open: whether the other player ever finds out, and whether the GM can keep a message out of it.

## 2026-12-07: Signal Hunter: Leaked Script (draft, in the Sheet, not built)
- Jason: "how about an ability that lets signal hunter get glitchy patches of the gms script?" Claude suggested the
  details; Jason: "add as described".
- Sheet row 29 (now 24 Abilities): Leaked Script · In between · balls from Computers, Start 4 · needs Computers 4
  and Read Receipts. Once per session, a glitchy patch of the GM's notes for the current chapter appears on the
  player's phone: a few lines, most words scrambled into static. Each point of Computers makes 10% of the words
  readable (all at Computers 10). Planned check chips in the patch leak too if readable. The GM gets a quiet Inbox
  line: "Script leaked to [name]".
- Not the same as Ghost Eyes #40 (a vision of the next chapter's title): this is the current chapter's notes, a
  hack the player chooses to use.

## 2026-12-07: Snow Screen moves from the Chaos Engineer to the Signal Hunter
- Jason: "so the signal hunter is the hacker class, basically, and the chaos engineer is the dice cheater and math
  nerd" ... "I think we should move the chaos engineers abilities to snow out cameras to the signal hunter."
- Snow Screen ("Once per session, every camera in one building records static for 10 minutes.") was the Chaos
  Engineer's only camera Ability. It's out of the game's Chaos Engineer list (now 25) and is row 30 of the Signal
  Hunter's Sheet tab (now 25 Abilities): *Roleplay, balls from Technology, Start 1, needs nothing (as before).
  Blackout stays with the Chaos Engineer (power, traffic lights, sprinklers: breaking things).
- Lanes as Jason put it: the Signal Hunter is the hacker class (reading and spying); the Chaos Engineer is the dice
  cheater and odds nerd. This also settles the camera part of the open hacking-Abilities note above.

## 2026-12-07: "Chaos breaks, hunter gathers intel": Abilities swapped to match
- Jason: "i still dont know what class best fits the ability to hack traffic lights and cause chaos. im leaning
  towards the chaos engineer" ... "i agree. chaos breaks, hunter gathers intel. please swap around abilities to
  match this logic."
- Traffic-light hacking and city chaos belong to the Chaos Engineer (Blackout already turns every light green).
- *Moved to the Signal Hunter (intel): Weak Point (the GM says what would wreck a plan) and Outcome Foresight
  (see the next two tasks of a Network chain). Out of the game's Chaos Engineer list (now 24); Sheet rows 29-30
  of the Signal Hunter tab (*balls Psychology from 1 and Computers from 3, needs Own 4 / Own 5 Class Abilities, as
  before). Outcome Foresight's Network code now checks sh:outcome-foresight (the old ce: id still works).
- *Moved to the Chaos Engineer (breaking): Snow Screen comes back (cameras recording static is breaking, so this
  undoes today's earlier move), and Signal Jam (enemy Lock-On, scopes and Aim stop working for 15 s; *needs
  Technology 3 now, not Triangulate). Signal Jam is in the Sheet only: not built in the game yet.
- Both Sheet tabs still have 25 Abilities. *Left alone: False Trail, Hard to Read, Lost in a Crowd, Flash Crowd
  (hiding from being read: chaos), Network Discount (neither), and the Signal Hunter's reading-people Abilities.

## 2026-12-07: Jason's Signal Hunter handoff notes: ideas added, removal candidates marked (Sheet only)
- Jason pasted his earlier Signal Hunter handoff notes, then: "add them all, respecting the logic of classes. mark
  abilities that are candidates for removal. id like 25 abilities per class."
- Notes already settled: Network chain detection was the Chaos Engineer's Outcome Foresight (now Signal Hunter);
  every Skill named (Psychology, Deceive, Composure, Intimidate...) exists in the game.
- Signal Hunter tab, new rows 31-34 (*numbers mine):
  - Provenance · Roleplay · Investigate from 2 · needs Investigate 2. Once per scene, study an object: where it was
    made, roughly where it's been, one fact about the last person who held it; never what the Network wanted it for.
  - *Background Check (Jason's "resume lookup") · In between · Computers from 3 · needs Computers 3, Deep Profile.
    Once per person: work history (where, for whom, how long) plus exact Attributes and Skills (Jason: DECIDED).
  - Plate Reader · Roleplay · Technology from 2 · needs Technology 2, Triangulate. Vehicles and people (everyone
    carries a phone: DECIDED): where they've been in the last day and where they're headed; a dead battery, burner,
    jamming or a Ghostwalker breaks the trail; manual cars are harder.
  - Replay · Roleplay · Technology from 3 · needs Technology 3, Signal Map. Camera footage up to *24 hours back;
    some corporate ground refuses.
- Drone Shepherd tab, row 31: Wireless Takeover (idea E: Drone Shepherd, as the notes leaned) · In between · INT ·
  Technology from 3 · needs Relay Chain, Technology 3 · Mid. *Once per scene, control one nearby device for 1 min
  (10 s in a fight); a mech needs INT + Technology vs its pilot's, then stops 10 s or makes one Move. Not traffic
  lights (those are the Chaos Engineer's).
- *Text fixes from the notes: Talk Them Through now says "give an ally 1 Poise point"; Full Picture says "every
  enemy's Decision meter and what's left of each layer: Armor, Stability and Core" (Vector has no HP).
- *Candidates for removal (new "Candidate for removal" column), to reach 25:
  - Signal Hunter (29 → 25): Tells (overlaps Cold Read), Regulars (overlaps Face in the Crowd, Footprints), Hard
    Questions (overlaps Weak Point), Predictive Model (balance: a guaranteed miss every fight). *Kept the Poise
    Abilities (Composed, Talk Them Through, Nerve Read) because Jason asked for them on 2026-12-06.
  - Drone Shepherd (27 → 25): Birds Aren't Real (overlaps Chameleon Shell and Hush Rotors), Flight Recorder
    (overlaps Eye in the Sky and Replay). Both are built in the game; nothing removed there yet.
- Chaos Engineer and Black Courier are at 25 already. Cyborg Ninja has 5 and Ghostwalker 16 (Ghost Eyes): short of 25.
- Not added: the notes' "other ideas" (Off the Model, Dead Reckoning, Pattern Break, Borrowed Face), unreviewed.

## 2026-12-07: Merges instead of cuts: Signal Hunter and Drone Shepherd at 25
- Jason: "footprints is too similar to the object history ability. those could be combined. find other abilities
  that could combine with others to force the classes to 25 abilities, minus the Cyborg ninja and ghostwalker."
- Signal Hunter (29 → 25, Sheet only):
  - Footprints + Provenance (Jason's pick) → Footprints: who's been at a place in the last day, and once per scene
    an object's history. Keeps Footprints' numbers (Investigate from 1, needs nothing).
  - *Cold Read + Tells → Cold Read (one thing they're hiding, and the GM says when someone lies to you).
  - *Face in the Crowd + Regulars → Face in the Crowd (Mark still needs it).
  - *Hard Questions + Weak Point → Hard Questions: once per session, one true answer, either a yes-or-no question
    about someone you're questioning or "what one thing would wreck this plan?" (Hard Questions' numbers).
  - Removal-candidate column is now "Notes"; Predictive Model keeps a balance warning.
- Drone Shepherd (27 → 25, Sheet; the game list goes 26 → 24, Wireless Takeover not built yet):
  - *Chameleon Shell + Birds Aren't Real → Chameleon Shell (colour of the sky, and flies and chirps like a bird).
    Drone Shield still needs it.
  - *Eye in the Sky + Flight Recorder → Eye in the Sky (also once per session: what the flock saw anywhere
    outdoors in the last 24 hours). Flock+ and Spotter Drone still need it.
- Now: Drone Shepherd 25, Signal Hunter 25, Chaos Engineer 25, Black Courier 25 in the Sheet. Cyborg Ninja (5) and
  Ghostwalker (16) left out on purpose.

## Class Ability gating evened out (2026-12-07)

Jason asked whether the Classes' balls were equally rare, then: "can you split the difference?" Total balls at the
same stat levels were already within ~10%; what differed was how many Abilities are open from the start (start 1, no
prerequisite, no Attribute or "own N" gate): Drone Shepherd 12, Chaos Engineer 11, Signal Hunter 8, Black Courier 6.
Every Class now has 10 (game and Sheet):
- *Drone Shepherd −2: Fetch now needs Advanced Lift; Smoke Drop now needs Distractions.
- *Chaos Engineer −1: Lucky 7's now needs Coin Flip ("Early").
- *Signal Hunter +2 (Sheet only): Triangulate (Technology) and Talk Them Through (Psychology) start at 1, need nothing.
- *Black Courier +4: Off the Books, Express Lane, Loyalty Card and Smuggler's Pockets need nothing ("From the start").
- Left alone: the late tiers (Chaos Engineer's INT 8 / REA 8 and Signal Hunter's INT 8 stay the rarest), and the
  Signal Hunter Sheet's 0 balls below a start of 2+ (the game gives the +4 Class bonus there).

## Class Abilities final for now (2026-12-07)

Jason: "im probably going to tweek abilities as i push forward and finish the app, but for now finalize the
classes and push." The four Class lists in the Sheet (25 each) are the current final versions. Still Sheet-only:
the Signal Hunter (none coded), Signal Jam (Chaos Engineer) and Wireless Takeover (Drone Shepherd). Cyborg Ninja and
Ghostwalker keep their current lists.

## 2026-12-07: Signal Hunter, built into Vector
Jason: "can you build the signal hunter now?" All 25 Abilities from the Sheet's "Signal Hunter" tab are in the game
(`SIGNAL_HUNTER` in engine/classabilities.js), drawn in the Milestone lottery like the other Classes (+4 Class bonus,
balls from one Skill or Attribute). Skill levels in the Sheet's Needs column are enforced (`skills`)*.
- GM-run (text only, like the other Classes' roleplay Abilities): Cold Read, Footprints, Paper Trail, Face in the
  Crowd, Signal Map, Hard Questions, Deep Profile, Triangulate, Plate Reader, Replay, Background Check. Outcome
  Foresight was already built (chain teasers on Network Tasks).
- Fight (engine/huntercombat.js + engine/fightabilities.js + hooks in engine/combat.js):
  - Passives: Composed (Poise without Poise Under Pressure, then doubled), Habits (+1 Dodge per attack that enemy
    made on you, max +5; shows as "Habits" in the roll's modifiers), Counter-Read (the Dodge against you drops its
    highest die), Tell-Tale (a "👁 ACTION" callout over an enemy when they pick an action, on the screen of whoever
    controls the Tell-Tale owner).
  - Buttons under the action box (none costs a turn): Mark, Call Out, The Opening, Predictive Model, Talk Them
    Through (give 1 Poise, any number of times) and Talk Them Through: Refill (1 Reverence, once per fight).
  - *Mark and Call Out roll at once: the Attribute's dice, keep 2, + the Skill, no Exertion. Success = higher than
    the other side; critical = at least double. Mark is spent by the party's next hit on them (shown as "Mark" ×2 or
    ×2.5 in the damage show).
  - *Call Out: a target with Poise left spends 1 to ignore the Stagger (as NPCs always do). Nerve Read takes 1 Poise
    first (a critical: all of it), so the Stagger usually lands. A critical Call Out Staggers 4 s.
  - *Predictive Model: pick the enemy any time in the fight, as long as they haven't attacked you yet; their attack
    misses with no Dodge. The Opening: armed with a button, the next hit becomes a critical.
  - *Talk Them Through can take an ally past their Poise maximum for the fight; the Refill brings them back to at
    least full.
  - Full Picture: nothing extra yet. Everyone at the table already sees every fighter's Decision meter and Armor,
    Stability and Core on the ring, so there is nothing hidden to reveal (question for Jason).
- Phone hacks (engine/signalhunter.js, ui/signalhunter.js, css/signalhunter.css, LobbyHost in net/lobby.js): two
  buttons at the top of the player's Inbox panel, each asking "are you sure?" first*.
  - Read Receipts: for 1 hour of play time (it freezes while the clock is paused, and ends at a new session*) the
    player reads every other player's messages with the GM, old and new, live. *Only what's in the GM Inbox: messages
    the GM sent to everyone are left out (the hacker already got them), and so are automatic notices; each thread
    shows its last 40 messages; a picture or PDF shows as "[file: name]". The others get no sign; the GM's Inbox gets
    a quiet "hack" line (no Reply).
  - Leaked Script: *up to 4 consecutive lines of the active chapter's notes (60 words at most), from a random spot.
    round(words × Computers ÷ 10) words are readable; only those leave the GM's computer, the rest is static of the
    same length. A readable check chip shows its check ("PER + Awareness / 14"); a keyword chip shows that keyword's
    check, never its reward*. No notes: nothing leaks and the use isn't spent. The leak never names the chapter*; the
    GM's line does: "Script leaked to Kai (Chapter 2, 24 of 40 words readable)." A new hacked message doesn't light
    the Inbox dot*.

## 2026-12-07: Kill Window replaces Full Picture (Signal Hunter)
Full Picture did nothing in Vector (everyone already sees every fighter's Decision meter and Armor, Stability and Core).
Jason: "A new ability: When you attack a Staggered character or a character in Recovery, double your multipliers."
- *It takes Full Picture's slot: combat, balls from INT from 8, needs INT 8 and Deep Profile. *Name: Kill Window.
- *"Double your multipliers" = an Amp ×2 on the hit (the game's Amp rule: every multiplier above ×1 counts twice, and
  so does the Attribute multiplier). It stacks with other Amps (Cybernetic Arms, Black Market Amp) by multiplying. The
  damage show's AMPLIFIED moment says "Kill Window". Example: STR ×2 and Recovery ×2 become ×4 and ×4.
- *Recovery is the target's real phase, even when they spent Poise to cancel the phase multiplier. Staggered = their
  Stagger hasn't ended yet (Call Out sets this up). Attacks only: not Special Delivery or other area damage.

## 2026-12-07: Every non-roleplay Class Ability coded
Jason: "can you code the abilities that are not roleplay abilities?" Built by three helpers in parallel, merged.
Still GM-run on purpose (the GM supplies the information): Spotter Drone, Heat Count, Triangulate, Background Check.
- Signal Jam (Chaos Engineer) and Wireless Takeover (Drone Shepherd) joined the game lists: every Class but the
  Cyborg Ninja and Ghostwalker now has 25 in the game.
- Fight tricks (engine/fighttricks.js):
  - Return to Sender: *automatic (like Afterimage), the first enemy grenade or rocket aimed at you (your hex, a
    Sticky Bomb's target or a Lock-On target) lands exactly on the thrower's hex; a Lock-On rocket loses its lock;
    Triple Rockets and Hornet Swarm centre on the thrower. *Not spent if the thrower is on your hex; a sent-back
    rocket keeps the thrower's critical.
  - Unobserved: *when no living enemy can see you (walls, height, smoke; Heat Vision still sees), +Null is saved for
    your next Dodge, even if they see you again first. Shown as "Unobserved" in the roll. Outside fights: GM-run.
  - Static Touch: *once per fight, an enemy on your hex or next to it: their guns can't fire for Null × 3 s (EMP
    Burst's timer, so the greyed actions read "EMP Ns"), or a Mech stops (pilot Stunned) for Null × 3 s; Poise can't
    cancel it. 3 s of fight time stands in for each 30 s. Not from inside a Mech.
  - Signal Jam: *once per fight, 15 s: enemies get nothing from Aim, the Scope attachment, the X-Ray Scope, the
    Homing Launcher's lock or the Leash. Guns with a built-in scope keep their stats.
  - Wireless Takeover: *once per fight, an enemy Mech within 10 hexes (no line of sight needed): INT + Technology vs
    the pilot's, success stops it 10 s. "One Move where you say" is left to the GM.
- Courier tricks (engine/couriertricks.js, fight/courier.js):
  - Hot Delivery: a button with a picker of Cart Mart items with 1 Minute or less delivery; Karma comes off at once
    (Loyalty Card applies, *birthday/Coupon don't in fights); *the listed time (no Prime or Express Lane); it lands on
    you ("DROP!") wherever you are. *Reset Combat refunds drops in the air; leaving the fight lands them.
  - Care Package: *"an item you own" = one of your Cart Mart orders still on the way (no extra cost), or buy one (500
    Karma or less, 1 Minute or less delivery); it lands at once. Once per fight.
  - Smuggler's Pockets: *two "Hidden pockets" in Equipment, one hip-holster/sheath weapon each (no long guns, bag
    weapons or Akimbo pairs); Loot skips them unless the weapon is in your hand; drawing from one takes half the time.
  - Fetch: at Begin Session, each Drone that isn't broken brings one random Cart Mart item (wearables, everyday,
    medical; no weapons, ammo, grenades, attachments or Mechs) of 10 Karma or less (35 with Advanced Lift). The player
    gets a notice; the GM's Inbox a quiet line. *An offline player still gets the items.
- Dice tricks (engine/dicetricks.js, fight/dicetricks.js, ui/dicetricks.js; fights and GM checks, phones too):
  - Weighted Dice and Probability Bend: magenta buttons on the confirm row after you see your dice*; Weighted Dice on
    the first throw only*; Probability Bend opens a die/face picker, *your own rolls only.
  - Lucky Glitch: a free reroll on your own roll, or "roll it again" in your Dodge window while an enemy's To-Hit
    waits. Second Guess: the same Dodge-window button, once per fight; *that second To-Hit can't be changed again by
    anyone (not even with Reverence). *A rerolled To-Hit undoes the first one's gun jam and Targeting Eye count.
    *Not offered on damage against you, attacks with no Dodge, shared To-Hits or typed physical dice.
  - Inverted Outcome: *in fights, To-Hit vs Dodge criticals only: the fight pauses (the red waiting style, like
    Counterattack) and every owner with a use and 1 Reverence gets "Spend 1 Reverence / Let it stand"; the first yes
    flips it. On your own GM check it's a confirm-row button; on another player's check owners get a magenta offer
    card for 3 minutes. *A flipped GM check: a critical success becomes half the Difficulty, a critical failure
    double it; a Keyword reward already given stays.
  - *Once-per-session uses live on the character (the GM's computer counts them, reset each session like Coin Flip;
    per page load in Explore Features). A phone claiming a used trick still sends its result, marked "unchecked".
- Not tried yet: a real room with phones (every path is covered by tests and code review only).

## 2026-12-07: Map objects, built into Vector
Jason: "map objects placeable while adding walls. super simple interface"; approved from objects-preview.html.
- The GM's setup tools have an Objects row (5 types, Jason: "no more than 5"): Car · Explosive · Furniture · Camera
  · Crate, plus Remove and Clear objects. Explosive places a Red Barrel and Furniture a Table; tapping the placed
  one again swaps it (Propane Tank, Chair) and back (Jason: "table/chairs and barrels/propane will place one or the
  other. click again to change"). Cars, cameras and crates turn 60° on a second tap.
- Car: 2 hexes, hood height 1, roof height 2; 2 △ Triangles at Threshold 30 ("30t means triangle armor with a
  threshold of 30"; "the car has two hits"); both broken: explodes, 3d12. Red Barrel / Propane Tank: 1 △ 35;
  explodes, 6d12. Table height 1 and Chair: scenery ("cosmetic only"). Crate: "decorative, destroyable" (*height 1,
  1 △ 10, leaves planks). Security Camera: "animates looking back and forth slightly while atb is active, and its
  view cone turns red if a pc is in view" (*60° wide, 6 hexes long, ±20° every 6 s of fight time, 1 △ 10; red is
  Jason's own ask, the exception to "red is for pauses").
- Cars, Red Barrels and Propane Tanks take ×2 damage from explosions (Jason). Chain explosions follow the fight
  clock: whatever a blast sets off goes up 0.5 s of fight time later (Jason: "it should follow atb time", ".5
  works"); a paused fight pauses the chain.
- *Blasts from objects: full on the object's hexes, half 1 hex away; no Dodge, no Attribute multiplier, the
  fighter's phase multiplier applies; pushed back like any blast; walls round it open. The dice roll themselves
  (nobody's attack) and show in the log. Grenade and rocket blasts hit objects in their reach with what a fighter in
  Decision would take (×2 for the three above).
- *Triangles work like armor Shields: one hit at or above the Threshold breaks one △; hits don't add up.
- *Heights: objects add their height to the hex (terrain.js heightOf), so climbing, punches, high ground and line
  of sight treat a car's roof like a raised hex; fighters can stand on them and share a hex with one. One object
  per hex. A car leaves a wreck with the same heights; barrels and tanks leave a flat scorch mark; a crate planks.
- *Hitting an object in a fight: the GM taps it (when nobody is aiming) and uses the Hit buttons in the GM bar
  (5/10/20/30/35/50 or any number). Reset Combat puts every object back whole.
- Fighters can target objects (Jason: "make sure characters can target objects"): a **Hit Object** action
  (engine/objectcombat.js) whenever something breakable is on the map. Tap it, then tap the object. *What they hit
  with: a gun in hand shoots (any object in line of sight; with only a holstered gun they draw it first, like Shoot
  Drone); else a drawn melee weapon (its reach); else a Punch (next to them). Timing as that weapon's attack.
  *An object can't Dodge: the To-Hit needs 6+ (as a rocket landing on its hex), 12+ a critical. *On a hit the damage
  rolls itself (as on a Drone): the weapon's dice × its Attribute, ×2 critical, no phase multiplier; then the △
  Triangles take it. A gun uses its round. The GM's Hit bar stays for anything else.
- Cameras sweep with ATB time (Jason: "make sure cameras rotate with atb time as well"): the fight clock, so they
  hold still in setup and while paused and move faster at a faster clock speed.

## 2026-12-07: What's left, and the lore video handoff
- Jason: "i only have two more things to add besides tweeking numbers. Tiktok lore videos, and an easter egg title
  song." The easter egg title song's setup is still to come.
- The lore video handoff is saved word for word in
  `../03 Other Resources/Lore Videos/Vector Lore Video Series Handoff r12072026.txt`. It replaces the video sections
  of the older `Vector_Handoff_Lore_Videos_Marketing_Awards.txt`. The key points:
  - 16 to 19 episodes, narrated from 2081, in the app's terminal look.
  - There is a timeline strip at the top of each video.
  - The first animation test is episode 12, the map shift.
  - Its open questions are in section 6.

## 2026-12-07: Jason's answers to the "what's left" list
- **Race Abilities (Jason):** "instead of balls abilities lets add some 'starting abilities' which are available from the
  start." Races get starting Abilities, available from creation, instead of Abilities drawn from the Milestone lottery.
  The design is still to come: how many per Race, and who writes them.
- **Called Shot (Jason):** "we need to add a called shot option that unlocks at melee 3 or Firearms 3. it allows you to
  target specific armor or an exposed area. doing so eliminates all multipliers and requires a critical success."
  Not built yet; the details are still to settle, and it needs a preview first.
- **More holsters from clothing:** dropped. Jason: "we can ignore. we already have various items and abilities that do
  similar things."
- **Hallucinations:** Jason: "we should have all 50 finished already." The numbers run 1 to 50, but 38, 39 and 41 were
  cut on 2026-12-06 (Jason: "too difficult"), so 47 exist.
- **Creation's "Silhouette — placeholder art for now":** the "placeholder art for now" note is gone. Jason asked me to fix
  it using common sense; it hinted at future art in player text.
- Everything else on the list waits (Jason: "everything else we will work on later").
- **Called Shot, more (Jason):** "called shots also double preparation time." That replaces my suggested "same time as the
  normal attack". The rest of my suggestions stand, because Jason skipped them:
  - *Melee 3 opens it for melee attacks and Punches; Firearms 3 opens it for gun shots. Each comes with an unlock card.
  - *You pick one armor piece (Chest, Arms, Legs, Head), and the hit goes only into it. "Exposed area" shows only when a
    slot has no armor, or that armor is all broken; a hit there goes straight to the body.
  - *Only a critical To-Hit hits. The damage is the plain dice, with no multipliers at all (no Attribute, phase,
    critical ×2 or Amp).
  - *No Called Shots on Mechs.

## 2026-12-07: Race starting Abilities (Jason; not built)
Each playable Race has one starting Ability, which every character of that Race has from creation:
- **Draco Prime:** "Players can shapeshift to look like other characters. allow them to change their character icons at
  any time."
- **Nordic Flaxen:** "double stability and core thresholds."
- **Grey:** "reduce INT PER REA and WIL dice costs by 1. Reduce Core Threshold by half."
- **Human:** "Start with 20 experience."
How this fits the code: today one Threshold (HTH Rating × its largest die) covers both Stability and Core marks.
Attribute dice cost 4 XP to add a d4, then 6/8/10 to grow it. New characters start with 0 XP.
- **Built 2026-12-07** (Jason: "these work", so my suggested details stand). Names marked * are mine; rename any:
  - *Human, **Head Start**: new Humans start with 20 XP, on top of any starting XP the GM sets. A Human made earlier
    gets the 20 once, when their room or campaign loads (`raceStart` flag; creation.js `applyRaceStart`).
  - *Nordic Flaxen, **Sturdy Frame**: `hpThreshold` ×2, after everything else. With HTH hidden, a mark takes 2
    points instead of 1.
  - *Grey, **Engineered Mind**: INT/PER/REA/WIL dice cost 3 XP for a new d4 and 5/7/9 to grow one
    (advancement.js). The new `coreThreshold` is half the Threshold, rounded up, never below 1. `applyDamage` takes
    the Core Threshold as a 4th argument, and the hit log shows "T4/2✕".
  - Draco Prime, **Shapeshift**:
    - In a fight it's a free button that copies any fighter's icon, or "Yourself" to go back, as often as they like
      (engine/fightabilities.js).
    - The sheet's Race card has "Change your look", which offers every icon in the game, Xithx's included*.
    - Only the icon changes. *The log just says "X shapeshifts.", so nobody can read whose look they took.
    - *The look stays after the fight: the GM's computer writes it to the party roster. `trueSprite` keeps their
      own icon.
  - Races left the Milestone draws (`heritagePools`). The blank Race cards are removed from sheets when the room
    loads. Level Up Endless says "Placeholder Class".
  - The Abilities tab has a Race card with the starting Ability. Creation's Race text ends with "Starting Ability,
    <name>: <text>".

## 2026-12-07: Race and Class panels in creation (preview: public/creation-preview.html; built in)
Jason: "For character creation, when races and classes are selected, a new window will expand showing the lore,
mechanics, and an image. I don't have the images yet. Use placeholders for now. Tell me the ideal dimensions."
- Picking a Race or Class unfolds a panel under the choices. It shows the picture, then LORE, then MECHANICS.
- *Pictures are 1200 × 900 (4:3), JPG or PNG, saved in `public/assets/creation/` as `race-<name>` and `class-<name>`
  (for example `race-draco-prime.jpg`, `class-black-courier.png`). The panel shows them at about 340-560 px wide.
  Until a picture exists, a green placeholder with the name shows.
- Race lore is RACE_TEXT. The mechanics are the Race's starting Ability (in general terms; see below).
- *Class lore is my draft (js/ui/creationpanel.js CLASS_LORE). The mechanics say only what is true at the start:
  the Drone Shepherd's 1 Drone, the Ghostwalker's Ghost Eyes and Null, and the Cyborg Ninja's 3 Cybernetics. Every
  Class also gets the line about its Abilities being offered after an award.
- Jason: "Make the borders look a bit more interesting, and color the background a slightly different color for each
  race and class."
  - *Each one has its own colour, used for the tinted background, the frame, the selected button and the headings:
    Human amber, Nordic Flaxen pale gold, Draco Prime teal, Grey blue-grey, Drone Shepherd lime, Ghostwalker pale
    blue, Signal Hunter yellow, Cyborg Ninja violet, Chaos Engineer magenta, Black Courier orange. No red.
  - *The frame is a double line with two notched corners, glowing corner brackets, faint scanlines and a
    "NETWORK FILE · RACE/CLASS" strip with a blinking light.
- Jason approved the preview; built in 2026-12-07.
  - The panel lives in `js/ui/creationpanel.js` (CSS in terminal.css); the preview page uses the same code.
  - Race step: the panel replaces the old lore line ("CHOOSE RACE" and the fixed-height area are gone). Class step:
    the panel sits under the choices, with the Ghost Eyes/Karma notes after it.
  - *A new pick unfolds the panel, retypes its lore and scrolls it into view. A redraw of the same pick shows it open.
  - *The choice buttons take each Race's and Class's colour.
- Jason: "make sure when you describe the Grey, you say 'mental attributes are slightly cheaper, and you are slightly
  more vulnerable to damage' rather than give any extra details. do this for all races. Classes with abilities should
  describe the theme of their future abilities without mentioning specifics."
  - The panels' Race lines (ui/creationpanel.js RACE_PANEL_TEXT): Grey as quoted; *Human "You start with a little extra
    experience."; *Nordic Flaxen "You are much harder to hurt than most."; *Draco Prime "You can change how you look
    whenever you like." The exact rules stay on the sheet's Race card.
  - *Classes keep what they start with (1 Drone, Ghost Eyes and Null, 3 Cybernetics) and add one line on the theme of
    their Abilities (Drone Shepherd, Signal Hunter, Cyborg Ninja, Chaos Engineer, Black Courier). Ghostwalker has no
    Class Abilities, so it has no theme line. The generic "offered after an award" line is gone from the panels.

## 2026-12-07: Balance fixes after the review
After a balance review (Races, Classes, weapons, Ability combos), Jason: "i want to fix 1, 2, greys, and buff the rocket
launcher. everything else can remain unchanged."
- Coupon Exploit (fix 1, the resale loop: 85% off a 20 × 99 order, then selling at half price):
  - *Its 85% now covers one item: the most expensive one in the order. Everything else pays the usual price (a
    birthday discount and Loyalty Card still apply). The cart shows which item it covers.
  - *That item can't be sold back to Cart Mart or Fenced (`couponed` on the item). A second copy bought in the same
    order can. Stackable items (ammo, grenades) aren't marked; one cheap item a session isn't worth stopping.
- Superior Reverence (fix 2, unlimited Milestones with Luck Snowball): *once per session (the Black Market session,
  like Read Receipts). The button says "used this session".
- Grey: *INT, PER, REA and WIL dice now cost 2 XP less (was 1): a new d4 2 XP, growing one 4/6/8. The half Core
  Threshold stays, matching the panel's "slightly more vulnerable to damage".
- Rocket Launcher: Jason, "the rocket launcher can just get more damage dice": *5d12 → 10d12. Range, speed and price
  (5,000) as before. The Homing Launcher (it had the same problem) gets the same +5 dice: 4d12 → 9d12 (Jason: "9d12").
  It stays the accurate, lighter-hitting one.
- Jason confirmed Superior Reverence once per session.
- Unchanged, as asked: Human 20 XP, Cyborg Ninja's 3 Cybernetics, Ghostwalker, Kill Window, the Tier 1 shotguns and
  Bullwhip, Coin Flip on the phone, drone swarms, the 1-mark minimum per hit.

## 2026-12-07: Easter egg title song, part 1: the blips play the tune (preview: public/titlesong-preview.html; not built in yet)
Jason sent "Half-Time Pulse" (Suno, 3:25; saved as public/assets/music/half-time-pulse.m4a): "this is the beginning of
the easter egg title song. I want the background blips to start to play the tune using blips after about 30 seconds
after the logo finished appearing."
- Measured from the recording: 144 BPM felt in half time, D minor (harmonic: C# and G#), a one-bar Dm / A7-over-C#
  vamp. The hook, heard 8+ times (0:03, 0:18, 1:23, 1:30, 1:51...), in eighth notes:
  Dm: D5 (4), A4 (4) | A7: A4, G#4 (5), B4 (2) | Dm: B4, A#4, A4, A#4, A4 (4) | A7: A4, G#4 (7).
  *My transcription from the mixed recording (no stems); the preview's A/B button plays the real bars to compare.
- 30 s after the VECTOR logo locks in, the background alerts stop being random: each alert is the next bar of the
  hook, squeezed into an alert, at the alerts' usual random gaps (3.5-6.5 s*). The random alerts pause meanwhile.
- *After all four, the blips lock into 144 BPM and loop the hook.
- Jason: "i only want the melody to play. no drums or base." Melody only: one blip per note, held for its length.
  (The bass blips and the soft pulsing repeats on held notes are gone.)
- It stops, and the normal alerts come back, when the title screen goes away.
- Code: ui/titlesong.js; terminal.js gained `logoCanvas(onDone)` and `muteAlerts()` (no change to current behaviour).
- Jason: "the first two notes sound right, but something is a bit off." He asked for a way to give me the notes:
  public/tune-keyboard.html (type notes on the computer keyboard; tap the timing with Space, no music playing; copy
  the result). Jason's chorus: "D4 - A4 (pause) A4 - C5 - B4 - A#4 - A4 - A4 ... It just repeats." He tapped it
  twice back to back and both matched, so the hook is now (eighths): D4 (1), rest 3, A4 (1), rest 3 |
  rest 4, A4 (1.5), C5 (1), B4 (1.5) | A#4 (1), A4 (1), rest 1, A4 (1), rest 4 | rest 8.
  *Repeats every 4 bars (his second set came about 4 bars after the first). The "pieces" before it locks in are
  the three bars with notes.
- Jason, on the tapped chorus in the preview: "Sounds right."

## 2026-12-07: Easter egg title song, part 2: the alerts morph into the chorus, then the full song (preview only)
Jason: "I want the blips and chirps that are already in the background menu to slowly morph from the way they
currently sound to the new sound you created. Then, I want to add an audio file (full song) that starts playing
after the notes repeat at the true rhythm about 4 times."
- 30 s after the VECTOR logo (unchanged), *8 morphing alerts. The first is an ordinary background alert; each one
  after plays the next piece of the chorus a little more like the chorus: pitches slide from the alerts' high
  chirps down to the chorus notes, notes stretch to their real lengths, and the gaps shrink from the usual 5-12 s
  to about 2 s. (About a minute in all.)
- Then the blips play the chorus in tempo, 4 times round (about 27 s).
- *Then the full song (public/assets/music/half-time-pulse.m4a) starts from the top on the next bar line, in time
  with the blips, and the blips stop: they hand over to it. *It plays on the Music volume.
- *When the song ends the normal alerts come back; it doesn't play again until the title screen is reached again.
  Leaving the title screen stops everything (the song fades out in under a second).
- The 26 Letter Publishing mark is now in the preview too (Jason noticed it was missing); the panel can be hidden.

## 2026-12-07: Easter egg title song, part 3: the Vector Theme, the fade-in and the red (preview only)
Jason: "After the logo forms wait 8 seconds instead of 30. I want the song file I give you to fade into full volume
over the course of 15 seconds. After the song plays for 1 minute and 11 seconds, the screen starts to fade slowly from
green to red, and then at 1:20 there's a sharp shift in the color to be a bright red. If possible I'd like the red to
pulsate with the sound of the music. The timing is critical so I may have multiple fine adjustments." And: "I want
the actual song to start playing in the middle of the 4th set."
- The song is now "Vector Theme song.m4a" (03 Other Resources/Music; copied to public/assets/music/vector-theme.m4a).
  Measured: 3:59, about 143.5 BPM, bar 1 right at 0:00.
- 8 s wait after the logo, then the 8 morphing alerts, then the blips in tempo.
- The song starts from 0:00 on bar 3 of the 4th time round, fading from silence to full over 15 s. *The blips finish
  that round, then stop.
- At song time 1:11 the whole screen fades from green toward a *dim red; at 1:20 it snaps to bright red that pulses
  with the bass (*dimmer between hits, with a red glow over the whole screen on each hit). Jason's own exception to
  "red is reserved for game-wide pauses": this is his easter egg.
- *When the song ends (or the title screen goes away) the green comes back over 1.5 s and the normal alerts return.
- Every timing is in TIMING in ui/titlesong.js; the preview has boxes to try changes, plus "Jump to just before the red".

## 2026-12-07: Easter egg title song, part 4: glitches, a 5th round, the 1:20 craziness, the way back (preview only)
Jason's notes, in his words, and what they became:
- "Have the logo appear 8 seconds sooner." The VECTOR logo's slowest cells now lock in by 6 s (they took up to
  14 s). *Preview only so far (logoCanvas's new `late` option); the real menu gets it when this is built in.
- "Each time there's a note you created, have one of the background random glitch characters appear in a random
  location. Have them just a tiny bit brighter than the rest." Every chorus blip, and every morphing alert after
  the first, drops one glitch glyph (class `hot`: #3fc173 instead of #2b9958).
- "Have the notes you created play one more time (a 5th time) but have them get a bit slower near the end as they
  finish." The blips play 5 times round in all; the last round's eighths stretch more and more (squared), *up to
  60% longer by its last note.
- "Around 1 minute, have more background glitches start to appear (slowly double them)." *1:00 to 1:20: once to
  twice as many.
- "At the 1:20 mark I want it to really go crazy. Have everything briefly flash red. Add some of your own effects."
  The whole screen flashes solid red and fades into the pulsing red over 0.6 s. *Mine: the page shakes (1.4 s),
  70 big glitch glyphs burst over most of a second, the static flares to 10x and settles over 2.5 s, the logo
  tears sideways a few times; afterwards the hardest bass hits give a small shake and three big glyphs.
- Jason: "As the screen is red, have the title Vector slightly glitch, similar to how it was formed. Nothing too
  drastic, just visually messy." *A few of its cells flicker to gibberish or angled shapes: up to 4% during the
  fade to red, 6-14% (with the bass) in bright red, clean again by the end.
- "At 2:40, have the glitches start to go back to normal, slowly, but then go back to doubled within about 30
  seconds." *2:40 to 2:55 down to normal, 2:55 to 3:10 back to doubled.
- "At 3:43 they start to fade back to normal again." *Normal by 3:53.
- "At 3:49 the screen starts to fade back to green slowly and 1 second after the song is over it's back to the
  normal title screen. Do not loop this." The song is 3:59; the green is complete, and the normal alerts are back,
  1 s after it ends. It doesn't play again.
- "Keep the name zombiemouse in red. Don't have it fade back to green at the end." From 3:49 ZOMBIEMOUSE is red
  (#ff3b3b) and stays red until the page is reloaded (Jason: "should start off green. Only after it becomes red
  does it stay").
- Every timing is in TIMING (ui/titlesong.js) and has a box in the preview, which also has "Jump to" any song time.
- Jason: "Make sure the scroll bar on the right doesn't appear when the screen shakes." While the page shakes or the
  logo tears, the page's overflow is hidden (only if it wasn't scrollable anyway), then put back.

## 2026-12-07: Easter egg title song, part 5 (preview only)
- "Make it so that the random blips that follow the music can't appear behind any other text on screen": the
  music's glitches (one per note, the beat ones, the big ones on hard hits) pick a spot clear of all text, the logo,
  the 26 mark, buttons and boxes (up to 30 tries; none free, no glyph). The 1:20 burst still goes anywhere.
- "As the song fades in, have the background blips use the same logic as the beat and have them appear to the beat
  of the playing song." From the song's start the random background glitches pause; they come on the song's beat
  instead (*143.5 BPM from 0:00, nudged into line by its bass hits; one beat in two at the normal rate, every beat
  when doubled). When it's over the random ones come back.
- "Have the single red flash just a tiny bit less pure red. Like 10%." *The flash now adds 10% green and blue.
- The 1:20 shake again at 1:27, 1:33, 1:41, 1:47, 1:54, then "slightly more subtle" (*60%: 10 px, 1.2 s) at 3:01,
  3:04, 3:05, 3:08, 3:10, 3:11, 3:15, 3:22, 3:28, 3:32 (TIMING.shakes).
- "At 3:05 change that graphic from the pixel version used currently to a clean vector version and have it stay
  that way." Traced from img/26-letter-publishing.jpg into a vector outline (img/26-letter-mark.svg); at 3:05 the
  mark flickers between the two a few times and stays clean until the page reloads.
- Jason: "When I said to double the background glitches, that wasn't enough. Try quadrupling instead." Every
  "doubled" point is now four times as many (TIMING.glitchMax = 4): on the beat that's two glitches a beat.
- "After the red flash, have the red background a bit brighter so you can see the static more. Keep it that way
  until around 3:30 and have it slowly fade back as the song ends." *From 1:20 a little red is added everywhere (5%)
  and the static is 3.5x as strong; from 3:30 both fade out by 1 s after the song ends.
- Shakes moved "about 3/4ths of a second": *his "140" taken as the 1:41 shake, now 1:40.25; 1:33, 3:01, 3:08 and
  3:28 now 0.75 s later.
- Jason: "by 109 I want the background glitches to be x6 as plentiful as they were at the start of the song. Have them
  slowly spike. Then they slowly start to calm down around 3:38 and are back to normal by 3:48." 1:00 to 1:09 they
  rise to 6x (*eased in: slow, then steep); 3:38 to 3:48 back to normal. *The 2:40 dip (to normal and back by
  3:10) is kept, now back up to 6x.
- "1:46 too early by .25 seconds": *the 1:47 shake, now 1:47.25. "3:03 too late by 1 second": *the 3:04 shake,
  now 3:03.
- Jason: "Keep the dip" (the 2:40 glitch dip stays).
- Jason (at 1:16): "I figured by this point the screen would be absolutely full of them, but I only see 3 total."
  *As the glitch rate climbs, each beat drops more glitches (0.5 x rate^1.5: about 7 a beat at 6x) and they last
  longer (0.4 s at normal, 1.4 s at 6x; long-lived ones hold, then fade). About 25-30 on screen at 6x.
- "There's too many shakes that are off beat." *Every listed shake now lands on the song beat nearest its time
  (one a beat). The small shakes on hard bass hits after 1:20 now come only on a beat, at most one a second, and
  not right after a listed shake (they used to come on every hard hit).
- "the shake at 304 should be at 303" and "The shake at 3:09 should be at 3:08": those two shakes 1 s earlier
  (3:02 and 3:07.75 in the list, landing on the beats at 3:02.3 and 3:07.7).
- Jason found Jump to, so no "skip to 2:55" button.
- Jason: "Each time the screen shakes, enlarge the VECTOR 26 letterpublishing logo by 15% and have it slowly go
  back to it's standard size within 2 seconds." Then: "No not the VECTOR logo, the vector 26letterpublishing logo."
  Only the clean 26 Letter Publishing mark, so only from 3:05 (Jason: "Only after 3:05"), grows to 115% at once on every shake (the listed ones, the 1:20 one and the small bass-hit ones), easing back over 2 s.
- A vector VECTOR logo (options page: public/vector-logo-options.html). Jason picked the jagged, hand-cut "A": solid
  green on black, no outlines, no gradients, no arrows. Then: no serifs on the E or C, a bigger V that leans hard and
  sticks out, a solid perfectly round O, a thin line joining the V's top tips (meeting them cleanly) and a thin cut
  from the bottom of the V's centre gap down to its point ("A7").
- "Have the pixel logo change to vector during the red flash ... Hide the transition during the shake." At 1:20,
  *about a quarter second into the logo tear and the big shake, the pixel logo is swapped for A7 (same size, so
  nothing moves). *While red it is "visually messy" too: now and then a letter jumps a few pixels.
- "once the logo changes it doesn't change back": it stays vector (kept in memory like the red ZOMBIEMOUSE; *a page
  reload starts it as pixels again). Jason may change his mind after seeing it.
- "When I click reset in the preview the logo doesn't change back to the pixel version": the preview's Restart now
  starts over with the pixel logo (in the game it still never changes back).
- "Yes, green too": the preview's Restart also turns ZOMBIEMOUSE green again.
- "When the logo first changes to the new one, don't have it glitch for about 4 seconds. It draws too much attention
  to it. I want it to be a bit more surprising." The vector logo holds still (no messy jumps) for 4 s after the swap.
- "Stop it at the swap": the 1:20 sideways tear stops the moment the logo turns vector, so the new one arrives still.
- "It's fine to have it occur after 4 seconds though" (the messy jumps after the first 4 s stay). "Also make sure the
  new logo doesn't glitch anymore after the song ends": the jumps fade out from 3:49 and stop by the moment the music
  ends; after that the logo stays still.
- "the 26letterpublishing logo appears as it's vector version after reset": the preview's Restart now brings back
  the pixel 26 mark too (in the game the clean one still stays).
- Jason: if "back" or "Main menu" is clicked (e.g. Join a Room, then Back), "it takes you back to the screen totally
  reset, so the song and sequence will play again". So "stays" (vector VECTOR, clean 26 mark, red ZOMBIEMOUSE) means
  only while the player stays on the title screen: leaving it stops the song, and coming back starts the title
  screen over (pixel logo forming, green, the wait, the blips, the song). terminal.js resetTitleLooks() does the
  reset; the preview's menu items open a stand-in screen with BACK and MAIN MENU to try it. *The real menu gets this
  when the title song is wired in (not yet: it needs Jason's go-ahead).
- "3:11 shake remove. Add shake at 3:03": the 3:11 shake is gone; a new one at 3:03 (on the beat at 3:03.1).
- "3:01.5 Shake, 3:03 Shake, 3:07 move to 3:08. Remove 3:11 shake." Around 3:00 the shakes are now 3:01.5, 3:03,
  3:05, 3:08, 3:10 (each on its nearest beat); none at 3:11 (Jason's tab still had the old build).
- "At 3:42 stop all Vector Logo glitches immediately": from 3:42 the VECTOR logo is still (no messy jumps).
- Jason: "I think it's finished!" (pushed), then "Yes, wire it in": the title song now plays on the real main menu
  (menu.js). The logo forms with the song's quicker timing, the 8 s wait starts once it is in, and the whole sequence
  runs. Leaving the title screen (Host, Join, Explore) stops it; Back / Main menu brings the title screen back totally
  reset (pixel VECTOR and 26 mark, green ZOMBIEMOUSE) and it all plays again. *Not in the GM menu hidden inside the
  fight page. A redraw of the same title screen keeps whichever logo is showing (pixel or vector).
- Jason (iPhone, live site): "the background turns redish, but all the text and everything else is green." Safari's
  engine (every iPhone/iPad browser, and Safari on a Mac) doesn't apply the SVG colour filter to the text and logo.
  *There the red now comes from three see-through layers over the page (colour, multiply, screen blending) tuned to
  look like the filter; other browsers keep the filter. ?redlayers=1 forces the layers for testing.
- Jason (iPhone): "it doesn't fade right ... It flashes pure red then goes to mostly red, then normal", "durring the
  shakes only". The shakes move <body>, which dragged the red layers with it; they now sit outside <body> and stay put.
  *Also: the colour layer is never part see-through (Safari would show it as a red veil); its colour slides from the
  page's green to red instead, hurrying past yellow, with a darker middle so the fade passes through red-brown.

## 2026-12-08: Mark is its own multiplier (late-game damage stacking)
- Jason asked to verify that Amps stack in the way that deals the most damage. They do: every Amp (weapon, Black
  Market Arsenal, Amp rounds, Cybernetic Arms, Kill Window) multiplies into one Amp, and that Amp scales each multiplier
  above ×1 (and the Attribute's) separately, so damage = dice × multipliers × Amp^(how many count), then Joker.
- The one gap: Mark shared a slot with Backstab, Lucky 6, Whip crack and Detain, so those merged into one multiplier and
  the Amp counted them once (Mark + Detain's 25% fell under ×1 and got no Amp at all). Jason: "fix it". Mark is now its
  own multiplier, its own "Mark" chip in the damage show and "MARK" in the fight log.
- Trade-off Jason was told about: with Joker, Backstab and an Amp under ×1.5 (early game), the merged ×5 was a bigger
  Joker target, so that case is a little lower now; with any late-game Amp, the split is always higher (often 2–6×).

## 2026-12-08: Damage is two things, multipliers and Amp (cleanup)
Jason: "I want to make sure there are mainly two aspects to damage. multipliers, and Amp. Right now it seems there's
too many edge cases." Approved list ("I like this"; my suggested answers, Kill Window stays off area damage):
- Rule: damage = dice × every multiplier, and the Amp (every Amp multiplied together) boosts each multiplier above ×1.
  Penalties (×0.5, ÷3, Detain 25%) stay penalties. Joker is one more multiplier; Core still comes off last.
- Backstab, Lucky 6, Whip crack (3 hexes) and Detain are each their own multiplier (no merged "share" slot).
- Black Market Arsenal is Amp ×1.5 (multiplied, like every Amp), not +0.5: ×1.3 becomes ×1.95.
- The Attribute follows the same rule: at ×1 (rating 1) the Amp leaves it alone.
- A burst halves every multiplier the same way (Mark, Redline, Backstab, Custom Strike too).
- Blasts, Thunder Maul's Shockwave and Special Delivery get Redline and use up a Mark like any hit. Not Kill Window.
- Next (Jason): color-code numbers, one color for multipliers and another for Amp; preview first.

## 2026-12-08: Multipliers gold, Amp magenta (color coding)
- Jason: "I want abilities that say they add multipliers to damage to have those numbers be one color, and amp
  abilities that multiply your multipliers to be a different color numbers." Preview: damagecolors-preview.html.
  Jason picked "A with badge": multipliers gold (#ffc23d), Amp on a magenta badge (#ff2bd6).
- Text: ui/attrcolors.js tints it with the Attributes, everywhere they're tinted. "Amp ×N" / "Amp rounds ×N" / "AMP ×N"
  get the badge; a "×N" is gold only in text about damage*, and never a speed, a time, an Aim or a count*.
- Damage show: every multiplier chip is gold (Recovery, Momentum, Strength, Power, Showstopper lost their own colors*;
  the Critical rainbow and the Joker card keep theirs*); a chip the Amp touched gets a magenta edge; AMPLIFIED is a
  magenta badge.
- Reworded so the colors read cleanly: Kill Window "Amp ×2 (every multiplier on the hit counts double)"; Momentum
  Attack "+0.25 for each hex (×1.25 for 1 hex, ×2 for 4)"; Cybernetic Arms "Amp ×1, +0.1 per Milestone"; Black
  Market Arsenal "(Amp ×1.3 becomes Amp ×1.95)".

## 2026-12-08: Overwrite (Ghost Eyes, built)
- Jason: "New Ghostwalker ability: Spend 1 Reverence to add 'Null roll' x 0.1 Amp to your damage." "a null roll of 3
  would increase your amp by 1.3"; it multiplies with the other Amps (the most damage); name: "Overwrite".
- My suggested answers stand (Jason didn't change them)*: a Ghost Eyes Ability at Null 9 (combat); a fight button that costs no turn; 1 Reverence each time, any number of times, one readied
  at a time; the Null roll is its dice, keep 2, Core counts; Amp ×(1 + 0.1 per point) on the next hit (guns, melee,
  a whole blast, a Shockwave rides on its hit); a miss doesn't use it up. Not Special Delivery (not an attack).
- The damage show's AMPLIFIED names it ("Overwrite", "Kill Window + Overwrite"). engine/fighttricks.js
  (rollOverwrite, takeOverwrite, withOverwrite), fightabilities.js (the button), combat.js hooks. tests/overwrite.test.js.
- Balls (Jason: "Give Overwrite 1 Ball for every 10 milestones that have been awarded"): floor(Milestones ÷ 10),
  counting the Milestones that character has been awarded; none before 10, so it can't be drawn until then.
- Jason: "it unlocks only for the ghostwalker class": other Classes with Ghost Eyes (bought on the Black Market)
  never draw it. It still needs Ghost Eyes and Null 9 too.
- Jason: "remove the null 9 requirement": Overwrite needs the Ghostwalker Class, Ghost Eyes and 10+ Milestones (its
  balls), any Null.

## 2026-12-08: Ability combos in Explore Features
- Jason: "update the damage preview in explore features to simulate actual abilities being used ... how it would look
  irl rather than just big numbers." The GM's Animations tab gets "Ability combos" (fight/animtab.js DAMAGE_COMBOS),
  under the old damage presets (kept). Each plays its abilities' callouts over the fighters (MARKED ×2.5, KILL WINDOW,
  OVERWRITE ×2.3, REDLINE!…), the attack (pistol, sniper, beam, katana, thrown grenade), then the damage show with the
  real math (computeDamage), so the chips, the Amp and the number are what a fight would show.
- *The 7: Mark + The Opening (105), Call Out → Kill Window (680), Black Market gunner (187,945), Cyborg haymaker
  (219,648), Ghostwalker Overwrite (12,089; 2,628 after the Joker nerf), Marked grenade (1,224), The whole table (about 2.3
  billion; 139 million after the Joker nerf).

## 2026-12-08: Joker nerf
- Jason: "We need to nerf joker then. 'Double your biggest multiplier' was my intention." It used to apply the biggest
  multiplier twice (a ×25 Strength hit became ×625). Now it doubles it: ×25 becomes ×50, a ×2 on the hit whenever some
  multiplier is above ×1. *The Amp scales the multiplier, not the doubling (×25 doubled, Amp ×2: ×100).
- Card: "Your biggest damage multiplier is doubled." (art: "×3 Strength becomes ×6"). The damage show's Joker card
  reads ×2 with the biggest one's name, e.g. "Joker (Strength)".

## 2026-12-08: Damage ceilings reviewed, nothing changed
- Jason, on the uncapped Milestone Amps (Cybernetic Arms, Milestone Black Market weapons): "that all sounds intended.
  dont adjust. high attributes and milestones should be the only way to get quadrillions of damage."
- Before Milestone 10 the best hit is about 18,000 without the Black Market; with Erasure Beam + Amp rounds + Kill
  Window (Amps that ignore Milestones) it can reach 42–70 million, but only if the party opens the Black Market early
  (Computers × Milestones ≥ 25 per PC: average Computers 3 at Milestone 9) and the GM hands out 350+ Yomi. Jason:
  "Yeah don't change anything. this all feels fine."

## 2026-12-08: Chaos Engineer: Double or Nothing and Critical Mass
- Jason: the Chaos Engineer is "good at high damage but its randomly not that high". Two late-game fight actions,
  Chaos Engineer only, each needing 5 Chaos Engineer Abilities owned, standard balls (+4 Class bonus).
- Double or Nothing (balls from Gambling, CHA): an action, 0.5 s Preparation / 1 s Execution / 0.5 s Recovery,
  shrinking with speed. When its Execution ends, every hit by anyone (allies, enemies, the Chaos Engineer) gets a ×2
  multiplier (gold chip) for the rest of the fight. Once per Chaos Engineer; they stack (two: ×4).
- Critical Mass (balls from Mathematics, INT): an action, 5 s Preparation / 4 s Execution (locked, speed doesn't
  shrink it) / 0.5 s Recovery. During the Execution every hit by anyone, of every kind, gets Amp ×(1 + d20 × 0.1),
  a fresh d20 per hit (1: ×1.1, 20: ×3), multiplied with the other Amps (AMPLIFIED names it). No limit on uses.
  Interrupted, the window ends. Jason: "during the 4 second window for Critical Mass, the chaos engineer cant take
  damage."
- Both reach attacks, blasts, Shockwaves, packages, nanites, Drone shots, hits on Drones and map objects, and fire
  (engine/chaostricks.js; computeDamage keeps its inputs so a hit can be worked out again with them added).
- Claude's suggestions, agreed by Jason ("keep all 5"):
  1. Which Attribute + Skill shorten the phases: now Double or Nothing CHA + Gambling (Preparation, Execution),
     Critical Mass INT + Mathematics (Preparation), both REA + Composure (Recovery).
  2. "Once per engineer" read as once per fight.
  3. On a burst the ×2 is halved like every multiplier (×1.5).
  4. Double or Nothing turns on when its Execution ends (not when it starts).
  5. Fire ticks get the ×2 and the Amp too.

## 2026-12-08: Aftermarket (Black Courier), built (preview public/weaponbuffs-preview.html approved: "it all looks great")
- Jason: an Ability "that applies permanent amp buffs to weapons", unlocking late, for the whole party. Four buffs,
  each its own 1 in 6 roll, so one weapon can get all four: ×1.5 multiplier, Amp ×1.2, twice the damage dice (2d6 →
  4d6), damage dice one size bigger (d4 → d6 → d8 → d10 → d12 → d20, max d20).
- Jason's answers: rolled when the weapon is bought; all weapons, Cart Mart and Black Market ("void any that wouldn't
  make sense": Flashbang/Smoke have no damage; d20 weapons can't get bigger dice; ammo, armor, attachments aren't
  weapons); grenades get no buffs; needs 5 Black Courier Abilities, Mechanics balls; any party member's purchase
  counts; two Black Couriers with it each roll separately (a buff lands if either hits, about 31%); weapons bought
  before it was unlocked stay unbuffed. Name: Aftermarket.
- Jason: "Do not show failed rolls. I want players to be excited to see a surprise buff, not disappointed they rolled
  badly." No rolls on screen; after the delivery, a line says what the weapon got and that it came from Aftermarket,
  in both Cart Mart (the delivery card) and the Black Market (the order, once picked up).
- Built (engine/aftermarket.js): how many Black Couriers in the party have it is noted on the order when it's bought;
  the dice are rolled when it's delivered (Cart Mart) or picked up (Black Market), so a player's phone never holds the
  result early. *A counterfeit Black Market weapon gets no buffs. *The party is the room's characters (GM lobby and
  encounters) or the shopper's side in Explore Features. Buffs follow the weapon into every attack with it (guns,
  melee, rockets and their blasts, a thrown Spear); Weapon Mastery still applies on top.

## 2026-12-08: Critical Mass slows down with use
- Jason: "Critical Mass gets +0.1 preparation and Recovery time for each time used in one session." His answers: the
  +0.1 s is added after speed, so speed never shrinks it (1a); the first use is normal, each later one adds +0.1 s
  (the 3rd use is +0.2 s) (2a); in Explore Features, which has no sessions, it keeps counting until the page reloads (3b).
- Built in engine/chaostricks.js (character.criticalMassUses = { session, n }; back from a fight the roster keeps the
  fight's count). *A use counts when its 4 s window starts.

## 2026-12-08: Explore Features: "Milestone 85: the dream hit"
- Jason: "in a Disneyland magical perfect world where its milestone 85 and a party of 3 helping one character deal the
  most damage, can you add that damage visualization to explore features? i want to see a scripted event that
  outputs insane damage. ill let you decide details."
- *Claude's script (the GM's Animations tab, Ability combos, fight/animtab.js): three allies set up one Black Courier.
  A Signal Hunter lands a critical Mark (×2.5); two Chaos Engineers each use Double or Nothing (×4) and Critical Mass,
  and both roll a natural 20 (Amp ×3 × ×3). The Black Courier fires a Bloodhound Rifle (Milestone 85: Amp ×9.5) with
  all four Aftermarket buffs (2d10 → 4d12, all 12s = 48; ×1.5; Amp ×1.2), Black Market Arsenal, Amp rounds, PER 16
  (×25), Joker, Opportunist (Recovery ×2.25), Redline, Broken Vessel Shot (6 Exertion, ×4), Showstopper ×1.5 and a
  critical. Amp ×192.4 on 12 multipliers: about 6.6 × 10^26 before the cap, so it shows 1 quadrillion (the cap).
- The callouts appear over the other fighters on the map (or around the attacker if there aren't enough).

## 2026-12-08: Damage show: bonuses wrap instead of going off-screen
- Jason: "sometimes the bonuses are getting cropped. can you fix this, and make it so bonuses show up on the next line
  instead of offscreen? a few times i heard a bonus but didn't see anything slam down on screen"
- The multiplier chips now wrap onto new lines, never wider than the screen. *With more than 2 rows they get smaller,
  with more than 3 smaller again, and the whole stack moves down if its top would leave the screen. *The AMPLIFIED
  banner's text shrinks on narrow phones so it fits. The big number still spills past the edges (earlier rule).

## 2026-12-08: No more quadrillion cap: "e" numbers (preview public/etier-preview.html)
- Jason: "instead of capping at a quadrillion, can we add the "e" functions like in balatro once numbers get too high?
  after you remove the cap update the animations". Answers: 1 b, 2 a, 3 a, 4 b.
- Damage reads in full up to 999,999,999,999, then "1.92 TRILLION" / "4.50 QUADRILLION" (unchanged), then from a
  quintillion (1e18) Balatro-style with 2 decimals, rounded down: "6.60e26" (engine/bignum.js; the combat log too).
- The cap is now the biggest number a computer holds (about 1.8e308), shown as "∞ INFINITE" (MAX_DAMAGE in rules.js).
- A new animation tier from 1e18: the spilling digits crunch down into the e form with a flash (it fits the screen
  again so it can be read); the exponent pumps every time it ticks up, and count-ups climb one power of 10 at a time;
  the shake lasts longer the higher the exponent.
- *The tier's new look: two options in the preview, A Fire (burning white-gold number, flames that grow with the
  exponent, rising embers) and B Void (dark starfield, white-hot number, a spinning black hole, sparks pulled in).
- Jason: "add fire for 4b". Fire is the look; Void is gone.
- Explore Features: "Past the cap" became "Into e" and "∞ Infinite"; the number list runs to ∞; the dream hit now
  shows its real damage, 5.26e26.

## 2026-12-08: "e" numbers: sound, and the number catches fire
- Jason: "i noticed when "e" shows up the animation goes silent. also i was expecting the numbers to catch fire".
- The crunch and the climbing exponent had no sounds of their own. *Now: when the number first reaches e it gets an
  implosion suck, a deep boom and a WHOOMPH of flame, then a fire roar and crackles until the show ends; each new
  exponent ticks a semitone higher, with a thump on every e10, e20, … (ui/showaudio.js, timed by eMoments in
  damageshow.js). The preview page plays the real sounds now.
- *The number itself burns: tall flames rise off the digits behind it (taller the higher the exponent) and smaller
  ones lick up over the front; the bonus chips stay on top of the flames.
- Fixed: a faint ghost of the exponent showed behind the number (the mantissa and exponent now each have their own
  fill). Fixed: the music's damage riff read 1e21 and up as a 5-digit number; from a quintillion it now plays the
  biggest riff (tier 18) instead of one that would drone on for minutes near the top.

## 2026-12-08: ∞ INFINITE inverts the whole app
- Jason: "when infinite triggers and the word infinite shows up on screen, invert the colors of the whole app. fade
  them back to normal after the animation finishes".
- The moment the number reads "∞ INFINITE", everything on screen flips to inverted colors at once (an overlay with
  backdrop-filter: invert, over everything, never blocking taps). *When the damage show ends it fades back over 1.3 s.
  (While inverted, cyan reads as red; that's the invert, not a pause.)
- Fixed (it shipped in 26a7dc1): a hit whose dice total was already in "e" range scheduled the catch-fire sound a
  moment in the past; Web Audio threw and the damage show never played. Sounds are now never scheduled before "now",
  and a sound error can no longer stop the show.

## GPT's art, first batch wired in (2026-12-08)
- Jason: "you can start to add them to the app early if you think it'll be fine." Codex saves the pictures in
  `03 Other Resources/Image Assets/GPT Generated Images 1282026/` (left untouched; copies go into public/assets).
- In now: all 150 Ability icons (every Class and Ghost Eyes Ability as `ds-tiny-guns.png` for `ds:tiny-guns`, the 21
  mini Abilities, and 16-bit versions of guard-up, counterattack, rarity-detector and one-free-reroll), tinted as before;
  the Cart Mart category, armor-slot and delivery-drone icons (assets/cartmart/; Home and Cart tabs keep their emoji, no
  art for them); the generic item picture (GM-given and custom items); the app icon (browser tab and phone home screen);
  the first 5 character-creation pictures. *Cart Mart's category-tile corner icons are 30 px so they read.
- Held back: the Network ID pictures (portraits with faces, where the game draws Draco Prime and Ghost Eyes on top of
  flat silhouettes) and the fight-map pieces (walls and doors drawn as whole hexes, where the game draws walls as lines
  along hex edges). Both need a decision before they go in.
- Jason (2026-12-08): the Race pictures should match the character's Sex; Codex is making Male and Ambiguous versions.
- Jason (2026-12-08): "ask for Sex first in character creation." A new first step, Sex (Male, Female, Other), in both
  the story and classic creation; the backstory no longer asks it, and the Network ID's Sex is filled from it and locked.
  The Race and Class panel pictures follow it: `<kind>-<name>-male.jpg`, `-female.jpg`, `-other.jpg` (or `-ambiguous`),
  else the plain file. Codex has made Male versions of the Human, Nordic Flaxen and Draco Prime pictures and an Other Grey.
- Jason (2026-12-08) likes Codex's Network ID portraits better than the drawn silhouettes, but wants at least 3 per Sex
  per Race (Nordic Flaxen tall and blonde; Draco Prime the Human ones with lizard eyes). Asked for in
  `../Network ID Portraits Handoff.md`, with a Ghost Eyes version of each (the drawn glow won't line up on faces).

## Ghost Eyes hallucination: the phone alert (2026-12-08, preview)
- Jason: "These messages pop up with a loud phone ding. they slide down from the top of the phone, and then slide back up
  just like a phone alert." Two messages (LifeLease: "Your latest payment did not go through. Please call us at
  (270) 558-1710"; unknown: "please call me asap..."). Preview: public/alert-preview.html (js/ui/phonealert.js).
- Jason kept (270) 558-1710 when asked about a fictional 555-01xx number instead.
- *Drawn in HTML to match Jason's pictures; *4.5 s down; *a tap sends it up early; *one of the two at random; *in or out
  of a fight. Jason: the second sentence on its own line; the chime "more like Facebooks sound", then "more like a water
  drop" (two rising sine plips). Approved 2026-12-08 ("Approved, add it"): hallucination #51, phone-alert.
- Network ID portraits in (2026-12-08, Jason: "All the images are done. Please add to app"): Codex's 100 portraits
  (50 plus a Ghost Eyes version of each) in assets/portraits/ replace the drawn silhouettes on the Network Profile, the
  printed sheet and the creation picker. The picker shows the Race's portraits for the character's Sex; the profile keeps
  the portrait's name (an older ID's number still maps to one). *The Xithx (NPCs only) use the Human ones. The drawn
  silhouettes stay in the code only for that fallback. Ghost Eyes characters get the "-ghost" version.
- All Race pictures in: Male and Other versions for every Race (the plain file is the Female one).

## NPC gear and Threshold (2026-12-08)
- Jason: "When the GM creates an NPC they need to be able to set the characters Threshold and give them a weapon."
  Then: "1- exact number 2- One weapon per NPC, but allow GMs to equip them with Armor/clothing as well. 3- Let's have it
  so that after an NPC is created, the GM can give the NPCs gear and adjust their threshold. If that character is in the
  middle of combat, it's updated (no additional option in the combat menu, only the GMs NPC tab.)"
- Preview public/npcgear-preview.html; Jason dropped the words "exactly" and "one per NPC" from it, then approved it
  ("Approved, add it"). Code: engine/npcgear.js (applyNpcGear), the NPC editor in gmtools.js, the fight's update in main.js.
- HP Threshold: empty = auto from Health as before; a number is the Threshold. *Race rules don't change a typed number
  (no Nordic ×2), *a Grey's Core is still half of it, *Stims (Patchwork +6, Lazarus Fusion −1) still add.
- Weapon: any Cart Mart weapon or Black Market weapon (not the mine), arriving loaded in its holster. *Guns come with
  2 spare magazines.
- Armor and clothing: one Cart Mart wearable per slot (Head, Chest, Arms, Legs).
- In a fight: saving in the NPCs tab updates every copy of that NPC. *Damage taken stays; *pieces that didn't change keep
  their damage, new ones arrive whole; *a held old weapon is replaced in the hand by the new one; *nothing goes in the
  fight log. *Quick NPCs made in a fight can be edited here once saved to the library.

## More armor and clothing, the Feet slot, footwear Move Speed (2026-12-08)
- Jason: "We need more Arms, Legs, Chest, and Head gear in Cart Mart and maybe even the Black Market. ... each slot has at
  least 8 options? A couple can be cosmetic like the blue hat, but most should add some sort of small buff to Armor. And
  Black Market ones would add Triangle Armor (shields)." Then: "I don't like how you have to take off your pants to put on
  shoes." "Add Feet, but make 50% of footwear adjust your move speed by anywhere from -3 to +4. Make the modifiers a bit
  conservative, and have their armor bonuses compensate for the move speed adjustments. Expand the list so there are at
  least 8 legwear and 8 footwear." "Adjust Combat Boots so they give -2 Move speed. ... List is approved after that change."
- The approved list: `../New Gear Proposal.md`. 22 Cart Mart pieces (shop.js WEAR) and 8 Black Market pieces with Shields
  (blackmarket.js BM_WEAR). *Names, armor, prices, colours and blurbs were my suggestions, approved as listed.
- Feet is a fifth armor slot (armor.js). Combat Boots moved from Legs to Feet; characters already wearing them keep them on
  (shop.js fixMovedSlots, also run by charfile.js). *In a fight Feet armor joins Arms and Legs (Shields first, then
  Shells, highest first). Cart Mart's old Legs icon (boots) is now the Feet icon; Legs shows the Knee Pads picture until a
  pants icon arrives.
- Footwear Move Speed (gearmove.js): Combat Boots −2, Running Shoes +1, Skate Shoes +1, Track Spikes +2, Steel-Toe Work
  Boots −1, Ghoststep Sneakers +2, Iron Tread Boots −2. *Kept within −2..+2 (Move Speed is usually 2 to 6).
- Jason: "Move speed can't go below 1 for *any* reason, btw. Not just the combat boot modifier." moveSpeed() and the
  fight's moveSpeedOf() (carrying a body) both floor at 1.
- *A counterfeit Black Market piece arrives with every armor point already broken, and its Move Speed does nothing.
  *Black Market pieces have no colour choice and can't be sent to Cart Mart for repair (Repair Kit still fixes them).
- *GMs can give the Black Market pieces to NPCs too (NPCs tab).
- Art: `../Art Handoff 3.md` (Jason: "I'll need another image handoff before you add art."): the 22 Cart Mart pictures,
  the Legs icon, and the 8 Black Market text pictures; plus Male and Androgynous Class pictures. Stand-ins until then.

## Ghost Eyes hallucination: the jumpscare (2026-12-08)
- Jason: "The hallucination will turn the screen pure black. When the player taps the screen the jumpscare image will show
  for .35 seconds and then go back to the standard Vector app screen they were on. No sound effects. No transitions. Just
  black>image>vector". The picture: `03 Other Resources/Image Assets/jumpscare image` (2160 × 4800 PNG), copied as a
  1080-wide JPEG to assets/hallucinations/jumpscare.jpg (*made smaller for phones; Jason's file untouched).
- Preview public/jumpscare-preview.html (js/ui/jumpscare.js). Jason asked to see 0.2 s too, then: "0.2 s, add it".
  Hallucination #52, jumpscare. *The picture fits the screen whole (black at the sides on wide screens); *it's loaded
  before the screen goes black; *the tap can't press anything underneath; *in or out of a fight.

## Ghost Eyes timing confirmed (2026-12-08)
- Jason asked whether hallucination timing is random ("I don't want the players to be able to predict the exact time"). The wait
  stays at ±25% around the Null-based time (offered ±50%; Jason: "Keep ±25%").

## Ghost Eyes hallucination: the Deceased ID (2026-12-08)
- Jason: "the next time the player goes to the Network tab, their icon is replaced by this, and their name is replaced with
  DECEASED. Their age number will show "RIP (current date in game)" Their Aliases will change to DEAD. After they change
  tabs it will go back to normal." The picture: Art Handoff 3/network-id-skull.png (assets/hallucinations/).
- Preview public/deceased-preview.html (js/ui/deceased.js); approved ("Approved, add it"): hallucination #53, deceased-id.
  *If they're on the Network tab when it starts, it waits for them to leave and come back; *the date leaves off the weekday
  ("RIP Mar 14, 2082"); *the ID's glitch effect can't bring the real name back while it shows; *in or out of a fight.
  Explore Features (no play clock) uses the campaign's default start date*.

## Art Handoff 3 added (2026-12-08)

Jason: "Yes, add the art". All 43 pictures from `03 Other Resources/Image Assets/GPT Generated Images 1282026/Art Handoff 3/` (the source files are unchanged):
- The 12 Class pictures (Male and Other) are in `public/assets/creation/`; creation picks them by the character's sex, as with the Races.
- The 22 Cart Mart armor and clothing pictures, made 256 px, are in `public/assets/items/` and listed in `ui/itempictures.js`. Colour choices tint their grey parts like the other items.
- The Legs slot in Cart Mart uses the new pants icon (`assets/cartmart/slot-legs-pants.png`) instead of the Knee Pads picture.
- The 8 Black Market armor pictures are in `ui/bmart.js`, copied exactly from `black-market-armor.txt`.

## What each ammo is for (2026-12-08)

Jason bought Warheads for a pistol by mistake: "It should be more clear what ammo is used for in their descriptions so players don't accidently purchase the wrong thing." Every ammo in Cart Mart and on the Black Market (Amp rounds too) now has a line under its description (`engine/ammofor.js`):
- Up to 3 guns take it: they're named ("For the Sunrise Launcher."). Otherwise the kind of gun ("For SMGs.", or "For most pistols." when some pistols take something else).
- *When one of the shopper's guns takes it: "Fits your M2911." in green. When none do: "… None of your weapons use it." in magenta. Nothing stops the purchase.
- Mech Rockets: "For Mechs."

Also from Jason (2026-12-08): the XP to spend number is bigger and fades green → yellow; the Learn a new Skill list scrolls with the sheet (its own 320 px scroll box cut the last row).

## NPC roll speed and Mute NPC dice (2026-12-08)

Jason: "the GM gets the full animations for defense rolls for NPCs. Let's give the GM a x2, x4, and x8 speed toggle for those in combat." Approved on `npc-roll-speed-preview.html`, plus: "there needs to be a 'mute dice animations' toggle in the settings in case GMs don't want the players to know if their NPCs succeed by hearing the sounds."
- While the GM's screen rolls for an NPC, the dice screen shows **NPC speed 1× 2× 4× 8×** in its top-right corner. The whole roll plays that much faster: the dice, the roll reveal, SUCCESS!/FAILURE. *It applies to every NPC roll (defense, To-Hit, damage), from the next roll, and is remembered on the GM's computer. Players' rolls and phones are never sped up.
- Settings > **Mute NPC dice** (GM only, off by default*): NPC rolls on the GM's screen play with no dice sound, no reveal thunks and no SUCCESS!/FAILURE sound.
- `dice-roller.js` `rollPool` takes an optional `speed` (default 1: unchanged); `playRollReveal` and `showResultText` take `speed` and `silent`.

## Computers 5: a clean Black Market (2026-12-08)

Jason: "If a player gets Computers 5, the Black Market is no longer glitchy. Don't add any new card though, just add this silently in the background as an easter egg kind of thing." At Computers 5 or more, the Black Market terminal shows plain letters: no lookalike characters and no dimmed letters, in the boot lines and the listings. Nothing announces it. The noise beside the skull and the ¥ stay*.

## Skip pointless rolls (2026-12-08)

Jason: "If a character 'Can't fail' a defense roll (mathematically it's impossible) allow the GM to have a toggle in settings 'Skip pointless rolls'. When it's on, after a character is targeted and it's impossible for them to fail, that small text appears above their icon that says 'can't fail dodge' and the prompts to roll dice never shows up."
- Settings > **Skip pointless rolls** (GM only, off by default*).
- Can't fail*: even if every Dodge die lands on 1, with no Exertion and the Core penalty counted, the Dodge still beats the To-Hit. A possible tie doesn't count, since the tie rules could go either way.
- Then there is no Exertion prompt and no dice. **CAN'T FAIL DODGE** shows over the fighter, and the log says the Dodge rolled itself.
- *The Dodge is still rolled behind the scenes, so a big enough Dodge is still the attacker's critical fail, and everything after it plays as usual.
- `combat.js` `dodgeCantFail(p)` and `autoDodge(p)`; `combat.skipPointless` is set from the GM's Settings.

## Map floors and the new sniper ammo picture (2026-12-08)

Jason, on the four hex tiles in the art batch (`fight-map/terrain/hex-*.png`): "the GM gets an option when they set up combat to use the asphalt, concrete, industrial, or paving graphics for the hexes." Approved on `hex-floors-preview.html`: "make sure that the setting to change this in Encounter setup is small and tucked away somewhere. Clicking the options will bring up a one-tile preview so the GM can pick."
- Encounter tab, under Arena: a closed **Floor: Default** line. Opening it shows Default / Asphalt / Concrete / Industrial / Paving and one tile of the one picked. The pick is remembered on the GM's computer*.
- Every screen in the fight draws the hexes with that floor (it travels in `combat.state.arena.floor`). Default is the original dark green.
- The tiles are dimmed to 70% ("Dim" in the preview)*. Raised hexes, targets and highlighted hexes keep their colours*.
- Files: `ui/floors.js` (the list and the map's patterns), `img/floors/`.

Jason: the sniper ammo picture "looked like a candybar". `assets/items/ammo-snp.png` is now the new picture ("new sniper ammo icon", shrunk to 256).

## When the GM's room can't be reached (2026-12-08)

Jason: "When the GM cannot be connected to, the players should still be able to use the app to spend experience and buy things, etc. but a yellow 'Caution:  GM Room not connected.  Recent changes may not be saved.' message appears in very small text at the top of the app. It goes away after the GMs room is connected." (He was GM and player on one phone; the GM tab in the background never answered, so XP couldn't be spent.)
- Held changes*: spending XP, Cart Mart orders, and equipment changes (wear, holster, attach, sell, discard, repair). If the GM's computer is offline, or doesn't answer within 4 seconds*, the phone makes the change on its own copy of the character, with the same rules, and keeps it.
- The phone sends kept changes again every few seconds until the GM's computer confirms them. Each one has an id, so the GM's computer applies it once even if it arrives several times (a sleeping GM tab that wakes up). The GM's computer still checks each change; one it refuses doesn't stick ("may not be saved").
- The Black Market, checks, Milestones, messages and everything else still need the GM's computer*.
- The caution line shows on the player's screen while the GM's room can't be reached or a change is still waiting, and only after the GM's room has been reached once (no flash while connecting)*.
- Files: `net/held.js`; `LobbyGuest.sendHeld` / `LobbyHost.fromPlayer` in `net/lobby.js`; the fight page (`main.js`) confirms Cart Mart and equipment changes during a fight.

## Thrown grenades arc; grenade playtest (2026-12-08)

Jason: the Marked grenade demo "shoots a missile" and "I still haven't seen how the grenades function in the app. Can you set up a playtest room so I can look it over?"
- A thrown grenade (in real fights, the Sticky Bomb, and the Animations tab) now flies as that grenade's own picture, tumbling along an arc with a shadow under it*. Before, every throw used the rocket's flight. Rockets are unchanged. (The thrown spear still uses the rocket flight; not changed here.)
- Grenade playtest: `duel.html?playtest=grenades` is Explore Features with two of every grenade already delivered to each PC (John Doe and Jane Doe)*. Nothing reaches a real game.

## Command Window warning, stopwatch ticker and red glow (2026-12-08)

Jason: "4 seconds before a PCs command window expires, there should be a warning noise. After the timer expires and the ATB clock starts to count up slowly, there should be a tick tock sound that plays in the background, and a very very subtle red glow will come from the decision 'puck'." Tuned and approved on `command-window-preview.html`: a stopwatch ticker instead of a tick-tock ("Get rid of the one second tick"), the "Subtle" glow, ticker volume "Soft", and the warning as quiet low buzzes ("two quiet buzz sounds", lower, "split the difference", "faster", "three times in a row with a short pause", "very slightly longer pause"). Then: "when the buzzes play, the command window meter should flash white rapidly."
- 4 seconds left: a quick, low buzz-buzz, three times (`sound.commandWarning`), and the Command Window meter flashes white while it plays.
- Window expired (everyone else at 0.2×): a quiet stopwatch ticker, five small ticks a second (`sound.stopwatch`), until they pick an action, the fight pauses or ends.
- The sounds and the flash only on the device of the player who is choosing*: their phone, or Explore Features when nobody else is connected. The GM's screen stays quiet.
- The decision puck (the ring) glows a subtle, slowly breathing red on any screen showing that fighter. Red here is Jason's call (red is otherwise kept for game-wide pauses).

## Grenade fuses doubled (2026-12-08)

Jason, after watching a throw in the grenade playtest: "Let's double the time it takes for grenades to explode." Then: "*all grenades".
- The fuse from pulling the pin is 10 s (was 5). It still starts at the pin, so the throw's wind-up uses part of it.
- A Sticky Bomb goes off 10 s after it sticks (was 5).
- Cooking: up to 9 s (was 4.5)*, so a fully cooked grenade still has the same share of its fuse left.
- Unchanged: the Impact Grenade has no fuse (it explodes on landing), and the Cluster Grenade's bomblets still pop a moment after they scatter.

## Called Shot built (2026-12-08)

Jason OK'd the details from 2026-12-07 ("Those rules look right"), asked for "a new ability card icon", and added: "make sure that when the player chooses Called Shot they see that their damage gets a huge nerf." Then: "Once this is finished go ahead and push. I don't need to check it." (No preview, at his word.)
- Melee 3 opens it in the Punch and melee weapon windows; Firearms 3 in the Fire Gun window. Each has a CALLED SHOT UNLOCKED! card with a new 16-bit picture (`assets/icons/unlock-called-shot.png`: a helmet with a lock-on bracket, which I drew; Jason can swap in a GPT/Codex version under the same name).
- The window's Called Shot row: Off, each armor piece the target still has intact, and Exposed area when a slot is bare.
- Picking one shows a magenta "HUGE DAMAGE CUT −N%" box: a normal critical hit's dice and multiplier next to the Called Shot's dice × 1 (with rough averages), plus: no multipliers, only a critical hits, Preparation ×2, and where the hit goes. The Damage line also reads "only (Called Shot: no multipliers)".
- Only a critical To-Hit (double their Dodge) hits; otherwise the log says it missed because it needed a critical. The damage is the plain dice.
- Engine: `engine/calledshot.js`; windows: `fight/calledui.js`; tests: `tests/calledshot.test.js`.
- **My calls, still to OK (*):**
  - Damage left over after the chosen piece (a broken Shell's excess) goes on to Stability and Core, skipping every other piece.
  - Feet can be aimed at on its own.
  - Natural Square Armor (Cyborg Ninja skin) still protects against a Called Shot.
  - The Core penalty still comes off (it isn't a multiplier).
  - No Called Shot with Full Auto, bursts, Both Barrels, Fan the Hammer, Suppressing Fire, cones, rail lines, akimbo volleys or Ground Pound (one aimed hit only).
  - Abilities that trigger on a critical (Carnage, Luck Snowball and the like) still trigger, since every Called Shot hit is a critical; only the damage multipliers are gone.

## Called Shot armor map, and NPC custom armor per body part (2026-12-08)

Jason: "I could make an npc with arms, legs, and feet with 99Tx6 armor but their head is exposed, and the players would need to shoot the head. Question: When players choose a body part does it give a preview of what areas have what armor? if not please add. also npcs will need an option for the gm to customize specific body part armor."
- **Called Shot is one compact dropdown** (Jason: "keep the called shot interface very compact and minimal, like 'Arms OOOOO' in a dropdown menu"): Off, then Chest, Arms, Legs, Feet and Head, each followed by the next 5 HP icons a hit there meets, drawn with the game's own coloured icons (Jason sent a picture: "yeah like this but in a dropdown menu"; white □ Shell, orange △ Shield, blue ○ Stability, red ✕ Core; no names or Thresholds; a bare part shows ○○○○○). When one is picked, one magenta line: "⚠ Damage −N%: <dice> × 1, no multipliers · critical only · Prep ×2". The big warning box and the list are gone.
- **NPC custom armor:** each body part in the NPC editor has a "Custom armor…" choice with a box for the points, in the usual armor notation ("99T 99T 5S"), (×N to repeat a point also reads, e.g. "5Sx3"; Jason's "99Tx6" was only an example). The editor shows what it read, or the problem in magenta, and won't save until it reads. Up to 20 points a part, Thresholds up to 999*. An empty box means that part is exposed. It appears in fights as "Custom armor" and updates mid-fight like the other NPC gear.

## Public build: hosting paywall and the Konami code (2026-12-08; a note for later, not built)

Jason: "Explore Features is not going to be in the public build without some hoops. I plan on charging $5 to unlock the ability to host a room. if someone buys it, it unlocks host a game. in the core rulebook, it will tell you gms can enter the classic konami code on a keyboard (up up down down left right left right B A) to have explore features show up."
- Hosting a game: unlocked by a $5 purchase.
- Explore Features: hidden until a GM types the Konami code (↑ ↑ ↓ ↓ ← → ← → B A) on a keyboard. The core rulebook tells GMs; the app never hints at it. Jason: "only gms (people who bought it) can enter the code": without the $5 purchase, the code does nothing.

## NPC damage multipliers set by the GM (2026-12-08)

Jason: "I want the GMs to have the ability to direct modify an NPCs multiplier values for melee and firearms. Add that to the Encounter Control tab when Edit is clicked for an NPC." Then: "It would be a direct + or - modifer to their normal value."
- The NPC editor (NPCs tab → Edit; the only NPC Edit button) has **Damage multipliers: Melee ± and Firearms ±**. The number is added to the normal STR (melee) or PER (guns) multiplier: PER ×25 with +5 is ×30, with −10 is ×15. Blank or 0 = no change. The hint shows "×25 from PER → ×30".
- Criticals (×2 and weapon extras), the target's phase, blast shares and the rest still multiply on top. Called Shot still uses no multipliers.
- * Never below ×0 (a big minus means that kind of attack deals no damage).
- * Melee covers Punch, Tackle and melee weapons; Firearms covers guns and rocket launchers. Grenades and thrown objects keep the plain Attribute multiplier.
- * Allowed range −999 to +999, steps of 0.1.
- The attack windows' Damage line shows it, e.g. "1d8 × 30.0 PER (GM +5)".

## App icon: the logo's V (2026-12-09)

Jason: "Can you recreate this with the 'V' in the vector logo that was made before?", then "skew the new V so that it is centered and symmetrical. Get rid of the outer glow too.", then "Yes, swap it".
- The app icon (public/assets/app-icon, 512/192/180/32) is the A7 VECTOR logo's V, straightened: upright, left and right sides evened out, with its thin top line and the thin cut down to the point. Logo green #4ade80 on black with a faint grid; no glow. The 32 px tab icon has no grid.
- Preview: public/app-icon-preview.html. The PNGs come from tools/make-app-icon.cjs.

## Race and Class pictures: 16-bit versions (2026-12-09)

Jason: "I decided I don't like the images for races and classes. They didn't fit the theme, so I'm having Codex recreate them all as 16 bit versions." Then: "The new art is done. In a folder called 16 bit version."
- All 30 pictures in public/assets/creation (6 Classes, 4 Races, each default, -male and -other) are the 16-bit versions from `03 Other Resources/Image Assets/GPT Generated Images 1282026/16 bit version/`.
- The originals there are 1448 × 1086 PNGs (about 1.9 MB each). The game's copies are scaled to 1200 × 900 JPGs (about 270 KB each, same as the old ones) with the same names, so no code changed.

## 2026-12-11 — Insight gate, Null unlock, creation without the GM
- Jason: "Make sure all the insight cards appear when unlocked. New requirement needed for insight - At least one
  milestone or session must pass before it's unlocked."
  - Each Insight layer opens at the next Milestone or the next session begin after INT reaches it
    (`character.insightUnlocked`, set by the GM's computer; `engine/insight.js`). New characters start at 0.
    Characters made before this keep what they see. Jason confirmed (2026-12-11): "yes, insight waits. and the
    extra data on the sheet also waits": the INT the sheet reveals by (SHEET_REVEAL, ABILITIES_REVEAL; `viewerInt`)
    is held at the same moment (`character.insightInt`, `insightInt()`).
  - Cards: an Insight card is marked seen only when it shows (a reload no longer loses it), and a card that
    fails to open no longer blocks every card behind it (`runCardQueue`).
- Jason: "When Null is unlocked i didn't see a new attribute card appear." Cause: Null had no entry in
  `ATTRIBUTE_INFO`, so its card threw. It now has one, "Unlocked by Ghost Eyes".
- Jason: "When Null is unlocked for a player the GM should get an inbox notification explaining that Null can be
  used to become unseen, take back actions, and even slightly alter reality itself. Each request is up to the GM if
  they decide to offer a difficulty. The player who unlocks Null gets a similar explaination with the unlock card."
  GM inbox kind "unlock" (once per character, `nullNoted`); the same words are on the Null card.
- Jason: "Make sure character creation can be done even if disconnected from the GMs room. I had an issue where the
  app froze just before attributes appear." Create no longer needs the GM online: if the GM's computer is offline
  or doesn't answer in 4 s, the phone builds the character itself (`buildRoomCharacter`, shared with the GM), goes
  home, and holds the Create until the GM's computer confirms (it rebuilds it, keeping the same "made" time). Phones
  keep the room as they last saw it (`vector.guestLobby.CODE.PLAYER`), so setup and the character show while the GM
  is away. Creation still needs the room's setup from the GM once.

## 2026-12-11 — Aliens alive before the disclosure get a hiding-years paragraph
Jason: "add more to the backstory of PCs who are aliens who were around before the disclosure."
The disclosure is the **2058** leak (Jason picked 2058 over 2062). A Nordic Flaxen, Draco Prime or Grey who
was 1 or older in 2058 gets a paragraph after the childhood one (`disclosureText` in `engine/backstory.js`),
in place of the old race line. Three age groups (Jason's): **Young** (1-20 at the leak: remembers it, it
didn't change much), **Middle-aged** (21-60: a major event, glad to stop hiding), **Elder** (61+: has seen
the best and worst of humanity, keeps their head down). Flaxen and Draco blend in normally. Draco Prime who
aren't Elders believed they were humanity's guardians and expected thanks, not a hunt (Jason). The Grey's
childhood follows age (Jason: "You decide how"): Elders were held in government custody; younger Grey grew
up in deep ocean bases (and came up hooded once grown); Elders were taken as small children and sent home
with a handler, so the rest of the story still fits. Characters born after the leak, Humans, and games set before 2058 get nothing extra.
- **Very old aliens' first job** (Jason, 2026-12-11: "Very old aliens should adjust it to a later age"): a character
  older than 70 (only aliens can be) gets their first real job 20 years before the game, worded "At 380, after a
  long life of odd work under borrowed names, you got your first real job, as..." (`firstJobAge`).

## 2026-12-11 — Explore Features sandbox set pieces
Jason: "update Explore Features Sandbox so there is a Mech right next to John Doe. Also add level hexes and a
couple of objects." The small 8 x 4 Explore arena starts with an empty Mech next to John Doe, five raised hexes
(two at level 2, three at level 1), a Crate and a Red Barrel (`exploreSetPieces` in main.js). The GM can move or
remove them before Begin Combat; switching back to Small puts them back. Encounters are unchanged.

## 2026-12-11 — Export and load encounters
Jason: "The GM should be able to set up combat with NPCs only, then go to settings or something and click export
encounter. Then, when the gm goes to set up a combat encounter, they could select all pcs involved and then load the
encounter from a save file."
- The Encounter tab can start a fight with NPCs only (one or more), so the GM can build an encounter to save.
- The fight's setup screen (GM, encounters only) has **⇩ Export Encounter**: it asks for a name and saves a
  "(Vector encounter).json" file with the NPCs and their hexes, arena size, floor, rules, raised hexes, walls,
  objects and parked Mechs (`engine/encounterfile.js`). PCs are never saved in it.
- The Encounter tab has **Saved encounter → ⇧ Load encounter file**. The file's NPCs, arena and map join the PCs
  the GM ticked; its rules and floor are picked for the GM, who can still change them. More NPCs can be added on
  top. The PCs and added NPCs keep their usual spots; one whose spot is taken (a saved NPC, any hex of a car or
  other object, a Mech) moves to the nearest free hex.

## 2026-12-11 — Incoming Drones run on their own timer
Jason: "Drone Shepherd incoming drone timing should be INT + Initiative based and use its own timer, rather than
occur when the pcs turn comes up." Replaces the 2026-12-06 rule "each time the Shepherd starts an action, the next
wave flies in". Each Shepherd's flock now has its own timer from Begin Combat: the Decision meter's formula with
INT in place of REA (INT + Initiative; Reflex Wiring doesn't speed it up), `droneWaveSeconds` in engine/drones.js.
Each time it fills, the next wave flies in (1, then 2 more, then 3 more...) until every Drone is up. Examples:
INT 2 = 16.7 s, INT 4 = 9.1 s, INT 6 + Initiative 2 = 4.5 s. (My call: same wave sizes as before.)

## 2026-12-11 — Death saves (Resist Death)
Jason: "When a character goes below 0 HP they get to roll Willpower + (Resist Death x2). The difficulty is 10 but it
goes up by cumulative 1 every time the death save is rolled (10, 11, 13, 16, etc). If the roll fails, the game over
screen plays and the character dies. The GM is asked if the player should roll a death save first. The attack could
have been non lethal or instant death, so the gm must be contacted. Resist Death 1 unlocks a new ability that reduces
death save difficulties by 5." Answers (2026-12-11):
1. The difficulty never resets (10, 11, 13, 16, 20, 25...).
2. A success: the character stays down until healed.
3. The GM's choices: Death save / Non-lethal (knocked out, no roll) / Instant death.
4. The −5 Ability is in the Milestone draw (Resist Death 1+), 6 balls.
5. PCs only.
6. Game Over plays only on the dying player's screen.
7. Below zero: death save. At zero the character goes down.
- Timing: the death save is rolled after 20 s, minus 1 s for each death save they've rolled before. Healed before then:
  they revive with 1 HP.
- Second new Ability: Resist Death 3+, 4 balls, in the draw: the death save period is 30 s instead of 20.
- Jason (follow-up): "0 hp triggers it then." Shortest timer 1 s. "if fight ends the atb clock keeps going so players
  can rush to save them" (the clock already keeps running after a Victory).
- Built (engine/deathsave.js, fight/deathsave.js): the GM's card (Knocked out / Instant death / Death save) when a PC
  hits 0 Core; the clock waits for the GM's pick and for the roll. A magenta strip on every screen counts down
  ("Jane Doe: death save in 17 s · heal them!"). The dying fighter's own screen rolls (a phone, or the GM's screen
  for a fighter nobody is seated in) and alone sees Game Over. A death is DECEASED, carried to the roster on Back to
  lobby (as Permanently Kill). c.deathSaves is kept on the character. No Core penalty on the death save (the rule
  is Willpower + Resist Death × 2 only).
- Jason: "All good" (the names are kept): "Stubborn Pulse" (−5, Resist Death 1+, 6 balls) and
  "Long Fade" (30 s, Resist Death 3+, 4 balls). Both in the Stamina section.

## 2026-12-11 — Animal Ken Ability: Calm Beast
Jason picked the "animals never attack you" idea: "Let's make it Animal Ken 3, 2 balls. It also says you gain 1
reverence for each new animal you pet." In the Milestone draw at Animal Ken 3+, 2 balls; roleplay (the GM runs it and
gives the Reverence). The name "Calm Beast" is mine (from the idea list).

## 2026-12-11 — Teaching Ability: Mentor
Jason: "Teaching - 4 new ability 1 ball. Each Milestone a random PC gets +1 to a random skill you have higher than
them." Built (engine/teaching.js): when the GM presses Milestone Complete!, each Mentor picks a random living PC
who has at least one Skill lower than the Mentor's, and a random one of those Skills goes up by 1 (on top of the
Milestone choice). The student gets a "+1 SKILL!" card, the Mentor a "MENTOR" card, and the GM Inbox keeps a note.
The name "Mentor" is final (Jason, 2026-12-13: "call it Mentor").
- 16-bit icons (2026-12-11): heart (Stubborn Pulse), hourglass (Long Fade), paw (Calm Beast), graduation cap (Mentor),
  open book (the student's +1 Skill card). Jason: "looks good"; "i liked the old paws" (the first paw is back).
  Source: ../Ability Icons/2026-12-11 new icons/make.cjs.
- Long Fade (2026-12-11): Jason: "increase the death save window for that ability from 30 seconds to 60". Now 60 s
  (still −1 s per death save rolled before).

## 2026-12-12 — Lore Videos in the app
Jason: "after session 1 is finished, when players log in to Vector, after they join the room, it auto-plays this video
in the app? Add a "skip" button ... and then they get a new inbox link that takes them to these videos. Don't add each
video link as a new inbox message. Have a dropdown arrow that shows all the videos they've "unlocked" so far."
Jason approved the preview: "You can add episode 1. I'll give you links to the other episodes later on."
- The GM's setting (Jason, same day): "Add a settings toggle for the GM that says "Show Lore Videos" By default it's on.
  The GM can toggle this to "Each Session" or "Each Milestone". If it's toggled to each Milestone, the video plays first,
  before any awards are given. If the GM switches settings the app will "catch players up" to the setting and play all
  videos not shown to them yet during the next award/session."
- Built: engine/lorevideos.js (the episode list and rules), ui/lorevideos.js, GM Settings tab, saved per room and in
  campaign files. The nth episode goes with the nth session that's over, or the nth Milestone.
- A session is over when the GM taps End Session, or when the next one begins. It plays when the player joins, or at
  Begin Session if they're already in the room. Switching plays nothing until the next session or Milestone.
- Each episode plays once per player. A new character's tutorial and first cards come first; otherwise a video comes
  before waiting award cards. A fight or a GM check closes it. With several waiting there's also "Skip all" (my addition).
- The inbox line is called "Lore Videos", to match the GM's setting.

## 2026-12-12 — A live game's arena starts flat and empty
Jason: "I created a live game but when the arena loaded it showed Explore Features. The default arena should be flat and
empty." A player's screen (duel.html?room=CODE) used to load Explore Features' board first: its John/Jane/OP, Mech, crate
and barrel showed until the GM's room answered, and its raised hexes stayed for the whole fight.
- Explore Features' set pieces and fighters never appear in a room. Until the GM answers, a player sees an empty board
  and "connecting to room CODE" (my wording).
- A GM fight tab that has lost its fight goes back to the menu instead of opening Explore Features.
- The playtest sandbox itself keeps its set pieces.

## 2026-12-12 — Return to room opened a new, empty room
Jason: "As a GM I created a room with code HENJ. I accidentally hit menu, but the return room code was wrong so i lost
everything." Return to room closed the old room first, which forgot its code, so a new room was made. Now it keeps the
code. A room closed while the server was still answering (Host tapped twice) can't replace the saved one either.
- Every room's party, setup and story stay in the GM's browser. `/?reopen=CODE`, opened in that same browser, brings one
  back (same code if it's free; otherwise everything moves to a new code). Nothing in the menu shows this link.

## 2026-12-12 — First Aid Kit on someone who is down
Jason: "The first aid kit should be usable on a downed character, but it would only bring them to 5 Core." Built: on
someone down (0 Core), in a fight or between fights, it brings them back up with 5 Core instead of full; Stability
stays where it was*, and a waiting death save is cancelled. Someone still standing is restored to full, as before. If an
ally goes down while the kit is being used on them, they get 5 Core*. Same timing (1.5 / 4 / 1.5). The shop text says it
and the fight window marks who is "(down)". Saving someone without an item (a Medical roll) was asked, not answered.
- Defibrillator price (Jason, 2026-12-12): "Make it cheaper. 60 karma" (was 120). Nothing else about it changes.

## 2026-12-12 — First Aid on a dying ally
Jason: "make it so an ally can roll INT + First Aid difficulty equal to the targets Death Save. If they succeed, lower the
Death Save difficulty by 1. If its a critical success, by 2, and a critical failure, -1." Answers: the Skill is Medical;
a critical failure makes it 1 harder; it changes this death save only; one try per ally per countdown; 1 / 3 / 1 s.
- Built (engine/deathsave.js, fight/deathsave.js): a First Aid action, offered while an ally on your hex is waiting for a
  death save. DEX + Medical / INT + Medical / REA + Composure shorten it*. At the end of Execution the medic rolls on
  their own screen and the clock waits. Criticals as on GM checks: double or more, half or less. A plain failure: nothing.
- *INT keeps the best two dice; wounds (Core penalty) and Stims count; no Exertion or Reverence reroll. First Aid from a
  second ally rolls against the already changed difficulty. Interrupted before the roll: the try isn't used up. Two
  dying allies on the hex: the one with the least time. The countdown strip shows the difficulty.
- No allies in Explore Features (everyone fights everyone), so it only shows up in real encounters.
- Defibrillator with unlimited uses: Jason dropped the idea (they had read the 3 charges as 3 uses).

## 2026-12-13 — Reverence can reroll a death save
Jason: "if reverence is owned, the player still gets the option to spend to reroll."
- Same cost as any check (2; 1 with Practice Roll or Kismet), again and again while they can pay. The GM's computer
  checks and charges it (`spendReverence`), only while the death save is being rolled.
- *Offered only after a failed roll: rerolling a death save you passed could only kill you.
- The reroll throws the whole death save again*, exploded dice included.
- Die Fusion and Dice Explosions! (Jason: "make sure abilities that add exploding dice or dice fusion are also not
  going to cause issues"): WIL ones now work on death saves and INT ones on First Aid, as on any check (ui/dicerun.js;
  the GM's computer replays the throws). Before, both were ignored there.
- Jason (2026-12-13): "When additional dice are added to the pool you need to be able to see the previous dice still on
  the table." Every roll (To-Hit, Dodge, Brutal damage, checks, First Aid, death saves): the pool so far slides into rows
  under the title, and the exploded dice roll below (rollPool's `table`, from abilities.js tableDice). A waiting die that
  fuses comes down to meet the new one. *With exploded dice the result text shows under the dice, not over them.
- Death save dice are the same size as any other roll's (Jason). Dice only shrink when a big pool wouldn't fit, and no
  roll lets a die land off the screen (phones could before).

## 2026-12-13 — The death save scene is in real fights (Jason: "Yes, add it")
- The dying player's own screen glitches more and more over the whole countdown (20 s, 60 s with Long Fade), melts when
  it's up, and the roll happens in the black: grey slow-motion dice, Reverence reroll, then Game Over or back to normal.
- Nobody else's screen changes. On the GM's computer, for a fighter nobody is seated in, the slow glitch shows only on
  that fighter's own tab*; the melt and the roll play there whichever tab is open*.
- Healed, or the fight reset, before the roll is done: the scene is dropped at once and the screen is normal again*.
- The fight's Game Over waits for the last death save (Jason: "Yes, wait"), and for the GM's choice. Survived or knocked
  out: it shows after that. Died: the Game Over in the scene is the only one on that screen; everyone else gets theirs then.
  Someone back up in the meantime: none. Victory doesn't wait*.
- No glitch once the melt starts: nothing after the skull glitches (Jason). The preview page now plays the fight's own scene
  (it had two glitches running at once).

## 2026-12-13 — Insight: INT 3 to 6 each unlock something, one per session or Milestone
- Jason: "id like INT 3 through 6 to each unlock something. each unlock would get a card. And characters cannot unlock
  more than 1 insight per session and milestone." A session beginning opens one, a Milestone opens one, in order, never
  past the character's INT. The sheet's extra detail follows the opened layer, not the raw INT.
- INT 3 Formulas, INT 4 Foresight, INT 5 *Anatomy (new card: HP, Threshold, Core penalty, armor), INT 6 The timing engine
  (the phase point math and the damage-multiplier formula moved here from INT 4; replaces "by INT4 all the data would be
  shown" for those two).
- Jason: "Insight 8 would no longer unlock something". *Its formulas (Decision speed, Skill prices) come with INT 6.
- *INT 2 Connections stays, and counts as one unlock.
- *Card texts for INT 2 to 5 rewritten to match what the sheet really shows. *Characters who already see more keep it.

## 2026-12-13 — Insight runs from INT 3 to INT 11 (replaces the INT numbers in the entry above)
- Jason: "Lets have INT 7 unlock 1. INT 8 unlocks 2, INT 9 unlocks 3, and INT 10 unlocks 4. But i have a bigger change...
  Everything should be pushed up one rank. So int 2 doesn't do anything, and the final unlock would be INT 11."
- INT 3 Connections, 4 Formulas, 5 Foresight, 6 Anatomy, 7 The timing engine, 8 The odds, 9 Cheating death,
  10 Damage over time, 11 Attack matchups. Still one per session or Milestone, in order, each with a card.
- INT 16 Unlearned Ability number (Jason: "an insight that tells the player the number of different Abilities currently in
  their pool"): on the Abilities card; counts what `lottery()` holds now. *Owned and banned Abilities don't count.
- The odds (Vitals + attack cards): average roll and chance of 10/15/20 per unlocked Attribute, average damage.
  *Dice alone, no Skill. *Damage is a plain hit: no critical, target between actions. Dice Explosions!, Die Fusion and
  Brutal Dice count (`engine/odds.js`).
- Cheating death (Vitals): *the next five death saves: time left, number needed, chance to live (chance only once
  Willpower is unlocked).
- Damage over time (attack cards): *average damage ÷ the attack's full time, if every attack hits.
- Attack matchups (Actions & Abilities): *the target's Dodge modifier and damage multiplier in each phase.
- *Characters saved earlier keep their opened layers as far as their INT still allows under the new numbers; the four
  new layers always come one at a time.

## 2026-12-13 — Insight INT 12 to 15: the Ability pool
- Jason: "Feels odd to have 12-15 without unlocks", "with such high int maybe we can show more Abilitiy info", then
  "Yes, all four" to this list (`engine/abilitypool.js`):
- INT 12 Ability leanings: unlocked Attributes ranked by how many Abilities in the pool are theirs, no numbers.
- INT 13 Ability sources: the pool's share from Class, Race and everything else. *A source at 0% isn't listed.
- INT 14 Milestone forecast: the chance the next Milestone offers at least one Ability of each type (the Abilities
  tab's sections), from the real draw: balls, locked cards, cards still waiting.
- INT 15 Ability growth: "+2 Abilities" beside an Attribute or Skill the player can raise or learn. An agreed exception
  to "never hint at locked things": a number only, never a name. *Nothing shows when a purchase adds none.
- INT 16 stays the Unlearned Ability number. Rarity stays with Rarity Detector.

## 2026-12-13: Ability tweaks from Jason's card review
Full list with every new bullet: doc-updates/batch-2026-12-13-ability-tweaks.txt. Built locally when Jason asked for the updated PDF.
- **Shrapnel**: "Exploding dice on To-Hit rolls increase your damage dice by +1". Needs DEX Dice Explosions! only. Balls: Ordnance 2: 1 · 3: 2 · 4: 4 ·
  5: 8 · 6: 16 · 7+: 32 (over the old cap of 8).
- **Shatterpoint**: needs DEX Die Fusion only, the same balls from Mathematics; still +1d20 per fused pair ("keep the mechanics the same").
- **Brutal Dice**: PER everywhere STR was: needs STR or PER Die Fusion or Dice Explosions!; balls from both Ratings, added up (max 16).
- **Critical Cascade**: the "Added dice included" bullet is gone (they still double).
- **Mastery!**: Rating 14: 1 · 15: 2 · 16: 4.
- **Clearer bullets** on every awkward card (Jason: "Yes, all of them"): each bullet is a plain sentence that reads on its own. No rules changed.
- *Shrapnel's and Shatterpoint's longer descriptions now say the same sentence as their bullet.

## 2026-12-13: Ability tweaks, round two (Jason's "#commit")
Items 7 to 28 of doc-updates/batch-2026-12-13-ability-tweaks.txt.
- **Brutal Dice is now two Abilities**: Brutal Fusion (needs STR or PER Die Fusion) and Brutal Explosions (needs STR or PER Dice Explosions!). Balls for both:
  STR and PER 9: 1 · 11: 2 · 13: 4 · 15+: 8, added up. Anyone who had Brutal Dice gets both (`splitBrutal`, on rooms, campaign files and character files).
- **Balls**: Broken Vessel Shot / Mega-Power Melee 2: 1 · 3: 2 · 4: 4 · 5: 8 · 6+: 16. Joker Gambling 6: 1 · 7+: 2, Null 12: 1 · 14+: 2. Poise Under Pressure adds
  Composure 6+: 32. Sidestep REA 4: 1 · 5: 2 · 6: 4 · 8+: 8. Clear Eyes needs PER 8. Loyalty Card: Persuade as well as Gambling (*the same table, max 36).
- **Numbers**: Coiled +2; Low Guard no penalty; Shrug It Off 1.25 s. **Text**: Pack Mule (no fractions), Stubborn Pulse, Double or Nothing.
- **Adrenaline II** (new, needs Adrenaline): +1 Exertion at the start of each turn. WIL 6: 1 · 8+: 2; Self-Control 2: 1 · 3: 2 · 4+: 4. *Whenever the Decision meter
  fills, not on the go that follows a Move, Kip-Up, Counterattack or Change of Plans; *never past the maximum.
- **Deep Breath** (new effect; the +1 Exertion at the start of a fight is gone): 1 Exertion adds one Aim that takes no time. WIL 4: 1 · 6: 2 · 8+: 4; Firearms
  2: 1 · 3: 2 · 4+: 4. *Once per shot, within the 4-Aim limit, rocket launchers too; *the Exertion is spent even if the shot is interrupted.
- **Vector** (new): all your damage × (1 + Vector Score ÷ 100). 1 ball once 5 Milestones are behind you (*so first possible at the 6th). *Not on a Called Shot
  ("no multipliers at all") or a barrel's or car's own explosion; *fire you start counts.
- **5-second strikes** (`engine/strikes.js`): Special Delivery and the Kamikaze Drone mark a hex for everyone (amber, with a countdown) and land 5 s of fight time later.
  *The hex is fixed when it's sent; *it lands even if the sender goes down; *a diving Drone can't be shot down.
- **Coin Flip**: heads gives +1 Reverence, up to 10. *Coin Flip II's flips too, for the flip that counts.
- **Change of Plans**: the new action has 0 s of Preparation, *whatever is in it (drawing, Aims, Critical Mass). Only that one action.
- **Black Swan**: once per session. **Tiny Guns**: + Computers to the Drones' To-Hit and damage (*joins the dice before the multipliers; *not Kamikaze or Swarm Strike).
- **Replay** (later the same day): the last sentence, about cameras on corporate ground refusing, is gone from the card (Jason).
- **Tell-Tale** (later the same day): needs Intuition 1, not 3 (Jason). *Its balls start there too: Intuition 1: +1 · 2: +2 · 3: +4 · 4: +8 · 5+: +16, over the Class +4.
- **Shop wording** (later the same day; Jason: "fix both to match how the game plays"): Cart Mart and the sheet list a melee weapon's real reach (Spear, Electro-Staff and
  Masterwork Nodachi 2 hexes, Bullwhip 3), and the 10 sniper rifles with a minimum range say "closer than N hexes", not "within". No rules changed.
- **Melee text on the sheet** (later the same day; Jason: "remove to match how they work"): the extra-critical sentence shows only on weapons that have one (Katana, Machete).
  *Two-handed melee weapons say "two hands only" on the sheet and in Cart Mart, instead of listing one-handed damage.

## 2026-12-13: Balance fixes after the item card review
Jason: "Make all fixes except for [First] Aid Kit" (Claude's suggested numbers, approved).
- Damage: Sunrise Launcher 10d12 → 16d12 · Heavy Top Sniper 4d10 → 7d10 · Lance Rail Sniper 4d12 → 6d12 · Elephant Cannon 5d10 → 7d12 · Skyshot Flak Gun 1d10 → 4d10.
- Prices: Combat Boots 37 → 15 Karma · Leather Jacket 18 → 35 Karma. The First Aid Kit stays 25.
- *The Thunderclap .50's blurb says "One of the biggest shots in the game" (it was "The biggest single shot in the game", which wasn't true).

## 2026-12-13: Mechs on the Black Market; nothing for sale is unreachable
Jason: "Lets do #1. Check that there aren't any other 'never show up' items. Also double check that players can 'wear' mechs
and in combat they show up on the combat map." (#1: Black Market, from Milestone 9, 500 Yomi.)
- The Titan Frame Mk I has its own "Mechs" section at the top of the Black Market, always listed once the party has finished
  Milestone 9, outside the 8 rotating listings. Nothing shows before that. Explore Features lists it too.
  - Sold by the usual dealers (a new one if theirs goes offline), so the price runs 350 to 625 Yomi like everything else there.
  - Never a counterfeit: Late, Ghost and Snitch can still happen; the GM isn't offered Fake for it.
  - It comes in Grey, loaded. Cart Mart doesn't buy it back. Cart Mart repairs it (25% of 25,000 = 6,250 Karma, 2 weeks).
  - Jason (2026-12-13) approved these Mech details: "keep all four".
- Fixed: 40 mm Grenades could never be bought in a campaign (only underbarrel guns fire them: Two-Way Grenade Rifle, Hydra).
  Cart Mart now sells ammo for underbarrels too, Fuel for the Hydra, and Rockets to a Rocket Hammer's owner.
- Checked (tests/mechmarket.test.js): every weapon can be drawn, every gun's ammo can be bought, every Black Market item can
  be listed (the second Cybernetic Arm once the first is in).

## 2026-12-13: Jason's answers to the "still unfinished" list
- Mechs: one Mech (the Titan) in the base game; more come in an expansion. This replaces the plan for five.
- "Mentor" (Teaching 4) is the Ability's final name.
- Money: "I decided to only charge for expansions and adventure modules." This replaces the $5 hosting unlock (2026-12-08):
  hosting a game is free. The Konami code for Explore Features is on hold; who may enter it needs a new answer, because the
  old rule was "only people who bought hosting".
- Hosting: a monthly paid Render account until more is needed. The downloadable app waits.
- Captions for the lore videos come from YouTube.
- On hold: the Ability Cards PDF, Episode 20's city clip, the Episode 12 to 21 links, the showcase episodes.
- Back up the whole Vector folder once a week, to a folder on the main drive (not the E: thumb drive).

## 2026-12-14: Milestone 1 pays 4 XP
Jason: "i think Milestone 1 should start off awarding 4 XP instead of 1."
- `milestoneXp(n)` in engine/abilities.js: 4 at Milestone 1, *then 1 more each Milestone as before (4, 5, 6 …; was 1, 2, 3 …).
  Superior Reverence and Well Rounded Master pay the same amounts. *Choices already waiting pay the new amount; XP already
  taken isn't topped up. A player who only takes XP now maxes every Attribute around Milestone 39 (was 42).
- *The card's small line "one XP for every milestone so far" is no longer true: now "to spend on Attributes and Skills".

## 2026-12-14: Website and Patreon
- Jason: "no play button until launch, early access for patreon supporters." The website (`../Vector Website`, preview only, not
  published) has no link to the live game until launch. Patreon supporters get expansions and adventure modules early.
- Draft of the Patreon page: `../Patreon page draft.md` (*the wording, *one $5 tier).

## 2026-12-14: Jason approved 20 of my * choices ("the 20 too")
These are now rulings, even where an older entry above still shows a *:
- **Called Shot:** leftover damage goes on to Stability and Core, skipping other armor; Feet can be targeted on their own;
  Natural Square Armor still protects; the Core penalty still lowers the damage; not with bursts, Full Auto, cones or other
  multi-hit attacks; Abilities that trigger on a critical still trigger; never on Mechs.
- **Class Abilities:** Return to Sender is automatic on the first grenade or rocket aimed at you; Signal Jam 15 s, once per
  fight; Wireless Takeover within 10 hexes, stops a Mech 10 s, once per fight; Static Touch once per fight, Null × 3 s; Talk
  Them Through can go past an ally's Poise maximum.
- **Newer Abilities:** Deep Breath once per shot, its Exertion is lost if interrupted; Vector doesn't boost Called Shots or
  exploding barrels and cars; Special Delivery and Kamikaze Drone land even if the sender goes down, and a diving Drone
  can't be shot down.
- **Everything else:** hitting an object needs 6+, 12+ is a critical; object blasts do half 1 hex away, no Dodge; First Aid on
  a dying ally has no Exertion or Reverence reroll; counterfeit armor arrives broken; a GM's damage modifier stops at ×0.

## 2026-12-14: Milestone rewards ask before they count
- Jason: "Players will probably click an ability assuming it will offer more detailed information, but it would count as
  their selection. Same for XP. Each should have a confirmation/cancel. Abilities should show more details on how they work
  in the confirmation window."
- Tapping a card or the XP opens a window with Cancel and Choose this / Take +N XP (ui/playerui.js `confirmAbility`,
  `confirmXp`). Nothing is sent until that button. *It ignores the first 0.4 s, so a double tap can't choose.
- The window shows the Ability's full text, how you use it, an example, sometimes your own numbers, and the game words it
  uses (`engine/abilitydetails.js`). *The wording is Claude's. Class and Ghost Eyes Abilities keep Jason's full text, plus
  the game words; no invented examples for them.
- Escape closes only the window on top.

## 2026-12-14: The 26 Letter Publishing mark's sound starts with the picture
- Jason: "when the 26letterpublishing logo first appears, the sound of it materializing plays a bit too late." The sound
  only played as each cell locked, about 1.5 s after the first cells showed. Now each cell also sounds as it first shows
  (`early` in terminal.js `formCells`). Jason: "same with the Vector logo itself", so the VECTOR title does it too.

## 2026-12-14: Grey characters see the Grey Class pictures
- Jason: "when the Grey class is chosen, we will use the Grey Class pictures. Otherwise we are using the humans."
  The Class panels in creation show `assets/creation/grey/class-*.jpg` when the Race is Grey (ui/creationpanel.js
  `picture`), falling back to the human picture. Every Grey sees the same Class picture whatever their Sex.
- Jason made the six on Hugging Face; Black Courier uses the Grey reference picture (Jason: "Let's just use that
  image"). Claude greyed the skin the generator left human-coloured. Jason approved the preview (`grey-class-preview.html`).

## 2026-12-14: File Keywords (load a saved file from the script)
- Jason: a GM with a long campaign wants "a keyword in their script to activate a Network chain when they click it",
  with "no check, it would instead give a popup to the gm to activate a chain", and "the GM to load other saveable
  things, like a combat encounter. Clicking the keyword would prompt the user to load a local file", like Spaceship
  Architect's file prompts. Then: "Maybe GMs could also add an option to send a specific image file too?"
- A Keyword's "Clicking it" is either "Sends a check" (as before) or "Opens a file": a Network chain, an Encounter,
  Story chapters, or a Picture or PDF (sent like the Inbox's attachment). The Keyword holds the file name as a reminder
  and an optional note shown in the popup. Purple 📂 chips in the script; the check Keywords stay gold 🔑.
- The popup asks for the file, refuses the wrong kind, warns when the name differs from the one in the script or the
  file was loaded/sent before (the room's story remembers), shows what's inside, then: a chain asks who gets step 1
  and when; an encounter opens the Encounter tab with it loaded; chapters are added and the first opens.
- The Network tab's task form has a name and "💾 Save to file" (a `(Vector chain).json` file). A later step sent to a
  named player is saved as "anyone", since that player may not be in the game that loads it.
- Jason approved the preview (`keyword-files-preview.html`): "That all sounds great!" ... "Yes build it".

## 2026-12-14: In a warning, Cancel is the green button
- Jason (on the "VAN SPOTTED is off. Use it anyway?" window): "in windows like this "cancel" should be highlighted in
  green". A popup that warns (going ahead may be a mistake) makes Cancel the green, focused button and the risky choice
  plain. Done for the File Keyword popups when they warn (a different file, or one used before) and the Switches preview.

## 2026-12-14: Switches
- Jason: "If a task/chain was not stopped by the players, load mech encounter, type of thing. Network tasks and script
  checks would toggle them ... one extra checkbox for a network task, type in a toggle name. One checkbox for a Keyword".
  After the preview (switches-preview.html): "Functionally its good" (asked for toggling on or off), then "Go ahead and
  add it to the app locally".
- Switches are on/off names only the GM sees (engine/switches.js, kept in the room's story). A Network step:
  "When done, turn [on/off] NAME" (an approved Done, or "NPC completed this"). A check Keyword: "On success, turn
  [on/off] NAME". Any Keyword: "Only if switch NAME" (dimmed chip while off; clicking asks "Use it anyway?", Cancel
  green). `::Switch:NAME::` in the script is a toggle chip ("Insert switch" in Write). The Switches line under the
  script flips any switch by hand. Typing a name suggests ones in use; capitals and extra spaces don't matter.
- Flips from tasks and checks leave a read note in the inbox ("Switch X is on: Tess passed SPOT VAN"). Jason:
  "Inbox notes are good." Spaceship Architect's timers and file rules were left out.
- Signal Hunter: "Signal Hunter absolutely should be able to see all of this! That would be so fun." A Leaked Script
  shows readable switch chips with their state right now ("Switch: DOCK BURNED · ON"), and readable Keyword chips show
  the switch they wait for and the one their success turns ("· only if VAN SPOTTED", "· success turns on X").

## 2026-12-14: A Keyword's two ON SUCCESS effects (Toggle Switch, Milestone)
- Jason: "So for the ON SUCCESS dropdown, let's have two dropdowns. Both will show a default of 'No Effect'. But you
  can then add one or two options to keywords. One of those options would be 'Toggle Switch' and then a new required
  box would pop up to have the GM type in a switch. Additionally, I'd like another option for keywords to give a
  Milestone."
- A check Keyword has ON SUCCESS 1 and 2 (`effects` in engine/story.js), each No Effect, Private message, XP, Karma,
  Reverence, Item, Award, Toggle Switch or Milestone, each with only the box its choice needs. Passing the check
  applies both (`applyKeywordEffects`, also after an Inverted Outcome).
- Jason approved the preview (`keyword-effects-preview.html`, "Yes, build it") with Claude's suggested answers:
  - * Milestone: a Milestone of that player's own, like Superior Reverence (three Abilities or the XP). The party's
    Milestone count, Cart Mart's new weapons and Lore Videos don't move. The GM's inbox gets a read note.
  - * Toggle Switch keeps the on/off picker ("turn [on] NAME") from the Switches preview; the name is required.
  - * The old "On success, turn [on/off] SWITCH" line is gone. Older Keywords and story files load with their one
    reward as ON SUCCESS 1 and that switch as ON SUCCESS 2.
  - * Both can stay No Effect, and both can pick the same kind (two switches, say).
- * The Prompt & Give tab's "Prompt a check" and the Quick Check panel have no ON SUCCESS, so they are unchanged.

## 2026-12-14: Choosing your icon is a scrolling strip
- Jason: the icon grid was too small to pick from; "a long horizontal scrollbar that shows the icons larger ... The icon in the
  centermost area would animate." Approved preview: public/icon-carousel-preview.html ("Yes, add it").
- Character creation's icon step (menu.js) shows every player icon in one row (js/ui/iconstrip.js). The icon in the ring
  (the player's Color ID) is the pick and walks in place; others shrink and fade with distance. Name and "N of 45" below.
- Swipe, drag, mouse wheel, arrows, arrow keys or tap. A flick keeps the finger's speed and slows to a stop on an icon, like a
  phone list (Jason: "flow left/right and slow down"); past the ends it gives a little and springs back. A quiet tick as icons pass.
- Icon names (Jason): "Female-Sprites-Transparent" shows as "Incognito Female", "Grey-Female" as "Grey Citizen"
  (sprites.js spriteLabel; files and saved characters keep the old names).
- The GM's NPC editor keeps the grid.

## 2026-12-14: GM Settings tweaks; Explore Features off the Party tab
- The Command Window bonus moved from the Encounter tab to the Settings tab (its own box, under Fight music). Same setting,
  same saved value.
- Fight music: a Preview button under the Song (plays the chosen song on the GM's computer; Stop ends it) and a small
  Level slider under it: the levels a fight climbs through (Lounge, Tension, Combat, Critical, Last Stand), so the GM can hear
  each. The preview stops when the GM leaves the Settings tab. In the GM menu opened from a running fight, Preview is off
  (the fight's music is already playing). *My reading of "level of the songs": the fight's intensity levels, not volume.
- Jason ("That's important"): the Explore Features button is gone from the Party tab. The main menu's Explore Features stays.

## 2026-12-14: Set the session number back (GM Settings → Calendar)
- Jason: "an option for the GM to change the Session number to a previous one, in case they accidentally progressed a session."
  Compact: one line in the Calendar box (only once Session 1 has begun): Session [menu of now…0] Set. Only lower numbers.
- Only the number changes (LobbyHost.setSession). What Begin Session did stays (Vector Score and Credit Score changes, Insight,
  lore videos); the warning says so. Session 0 = not begun: the play clock pauses. The next Begin Session starts N+1.

## 2026-12-14: Rulings for the GM Handbook (Jason answered the outline's open questions)
- Called Shot: Chaos still applies. Double or Nothing and Critical Mass boost a Called Shot; every other multiplier stays off.
- The Vector Ability is a normal multiplier: Amp boosts it and a 3-round burst halves its bonus. Keep it.
- Rocket and grenade blasts use only their own multipliers. They skip Kill Window, Broken Vessel Shot / Mega-Power Melee,
  Momentum, weapon critical extras (Katana, Machete) and burst halving. Intended.
- Begin Session notice: the sign is now "+N%" (the Vector Score rises). Fixed in gmtools.js.
- Campaign start date: the app's default stays 2081-01-01, 8 PM. This replaces the older 2082-01-01 entry.
- Titan Frame Mk I: removed from Cart Mart, Explore Features included (shop.js cartMartSells). Only the Black Market sells it.
  Its catalog entry stays, because Black Market deliveries and Cart Mart repairs (6,250 Karma) use it.
- Class Ability counts stay as they are (Chaos Engineer 27, Black Courier 26); "25 each" is no longer a rule.
- Mini Abilities are labelled "Uncommon" (2 balls), matching the Rarity Detector. Quick Recovery (1 ball) stays "Rare".
- The GM Handbook can run past SCP.2e's ~200 pages ("Bigger is fine").

## 2026-12-14: Live streams are compressed (server.js)
- A 30-player test on the live server (6 tables × 5 players, all in fights, 45 s) lost nothing and kept phones about
  53 ms behind the GM. But each fight update is about 23 KB and went out uncompressed: about 1.6 GB per phone and 8 GB of
  Render bandwidth per table per hour of fighting (Render Hobby includes 5 GB a month, then $0.15 per GB).
- Jason: "Yes, compress them." The server now gzips every live stream (players, GM, whiteboard) when the browser accepts
  it, flushing after each message so nothing waits. Measured: 23 KB → about 0.5 KB per update. Nothing else changes.

## 2026-12-15: Threshold is half the biggest Health die × HTH Rating; new Ability Tanky

Jason: "Lets use the half max die threshold formula. (threshold = half max die x HTH rating)". Every Threshold is
half of the old HTH Rating × largest die (HTH 4: 8, HTH 5: 15, HTH 8: 24, HTH 12: 48, HTH 16: 80). Reason: the
session-5 balance runs had damage PCs needing 9–12 pistol hits on tanks; with half, 5–7 (Jason's 5–6 round target).
Plating, Patchwork and Lazarus still add or take their flat amounts; Nordic ×2 and Grey's half Core still apply.

Tanky (Jason: "an early common Ability that adds half Resilience (rounded down) to the half max die value. ...
more balls with Resilience and WIL"): Threshold = (half die + floor(Resilience ÷ 2)) × HTH Rating.
- Balls (Jason picked the draft): Resilience 1/2/3/4+ → 2/4/6/8, plus WIL 2/3/4+ → +1/+2/+3.
- Offered only from Resilience 2 (Jason: "Resilience 2+"), where it first adds something.
- Nordic Flaxen doubles only the half-die part; Tanky's part is added undoubled (Jason: "Tanky not doubled").
  Grey's Core marks still soak half of the whole Threshold.
Code: rules.js hpThreshold + tankyThreshold, abilities.js SKILL_ABILITIES.tanky, the Vitals what-if and the
Threshold card texts; icon borrows Natural Square Armor's (later the same day Jason: "Make Tanky its own icon": a dented shield with sparks glancing off, assets/icons/tanky.png). Tests: tests/tanky.test.js, old numbers halved.

## 2026-12-15: The Threshold formula waits for the Anatomy Insight

Jason: "This new formula would be shown only after a later insight unlocks it. Early on the game only tells you your
threshold, and later you would see the full complicated formula." Before the Anatomy Insight (INT 6, tier 4, whose card
already promises "how your Threshold is worked out and what would raise it") a player sees only the number: the first
Threshold card and the Vitals tab drop the formula line, and the Vitals "what if" HTH purchases also wait for Anatomy
(they were INT 4 and 5). Tanky's card says only that Resilience raises the Threshold (example: 18 becomes 30), no maths.
The GM and Explore Features still see everything.

## 2026-12-15: Insight formulas are shorthand math with every modifier

Jason: "use shorthand language whenever possible. The formulas should never read like sentences. The sheet should look
borderline confusing to players just starting, but players trying to min/max specific stats should get a general idea
of what they should focus on. Its okay if the formulas are small, colorful, and look like crazy math equations."
Approved from the preview the same day. fight/formulas.js builds every Insight formula line (Threshold and its HTH
what-ifs, Core penalty, Exertion, Decision, Command Window, Move Speed, phase timing, the damage multiplier, Skill
prices): Attributes/Skills in their colour with the value as a subscript (HTH₅), each Ability, item, Cybernetic or Race
that changes the value as a magenta term with a tiny tag (+4ᴾᴸ, ×2ᴺᶠ), result in bold. A term shows only while it
applies, so the sum always matches the rules. The HTH what-ifs now use the real Threshold (Nordic ×2, Plating, stims,
Tanky); they used to show about half for a Nordic Flaxen.

## 2026-12-15: Debt Jail campaigns start at a 300 Credit Score

Jason: "debt prison background option should lower starting credit score by about 500 points." He picked the
campaign setup choice "Debt / Debt Jail Extraction" (every PC broke out of Debt Prison), not the backstory answer
about a family member. 720 − 500 is below the 300 floor, so they start at 300 (Jason: "300 (the floor)").
Code: roomsetup.js applyStart (DEBT_JAIL_CREDIT_DROP); test tests/debtcredit.test.js. Characters made before this keep
their score.

## 2026-12-15: Practice with a Training Dummy

Jason: "Players not in combat should be able to practice their actions. The non-encounter map should have a training
dummy that has 'infinite hp'. The command window would be infinite (show infinity symbol) and players can target the
dummy like an NPC. it would always 'dodge' with a rating of 6. Range modifiers would be standard. While in this
'non-encounter' arena, no actions make sounds." His answers: a flat 6 (no roll), each phone practises alone (no GM),
nothing is spent (ammo, Exertion, items come back; no XP or Karma). Preview approved: "i approve, add it to the home
screen". The home screen (between fights) has a Practice button; practice opens over it in a frame, so the room stays
connected, and it closes by itself when the GM starts a fight. Code: engine/practice.js, combat.js (state.practice,
character.trainingDummy, resolveVsDummy), main.js (duel.html?practice, openPractice), sound.mute; tests/practice.test.js.
The dummy used the Box Utility Robot sprite at first. Same day, Jason approved a scarecrow (straw hat, burlap, red sleeves; assets/sprites/Training-Dummy-256x64.png; frames 2–3 a wobble, 4 knocked flat): "Use it. Move the training dummy to the right side of the map and put the player on the left side." Practice starts with the player in the second column from the left and the dummy in the second from the right, both mid-height (Jason: "Move the dummy one hex left and the player one hex right").
Same day: practice starts with the character's current HP and Exertion, not a refill (Jason: "Have hp and Exertion be
current. it will remind the players they need to rest/heal"). An injured player practises with their Core penalty. HP
also comes back after each action, like everything else (only your own blast could hurt you there).
Same day, checking healing (Jason: "Make sure the players can still use items to heal for real, and it doesn't conflict
anywhere like that"): real healing is unchanged (the home screen's Use button goes to the GM as before). Inside practice,
Use Item is only the motions: nothing is used, nothing heals, and no dose counts. Counterfeits aren't found out in
practice (an item or a Black Market gun would otherwise show it's fake for free). Practice also has no shop (it used to
get Explore's 9,999 Karma).
Also: in practice the Equipment tab warns "Exit practice mode to use or equip items first." (Jason's wording: "exit
practice mode to use/equip items first").

## 2026-12-15: Killing Edge I–V

- Jason: "I want to make Melee very strong." Five Abilities, Killing Edge I–V (his name pick). Each adds its own
  ×1.25 damage multiplier to Punches and melee weapon hits, "each one applied separately", so an Amp scales each one
  (all five with two Cybernetic Arms at Milestone 12, Amp ×2.8: ×3.5 each, ×525 together; Jason kept it after seeing this).
- Balls, rare: Melee 3 gives 1 ball of I, 4 → 2, 5 → 4, 6+ → 8 (max 8). "Brawn would add balls too at the same rate."
  "Each level above would bump each by 1": II starts at Melee/Brawn 4, … V at 7 (8 balls at 10). Melee and Brawn count
  separately (8 each, up to 16 together). Each level needs the one before it, like Quick Aim.
- Card wording approved from killing-edge-preview.html with one change: "Remove 'of their own'". I: "Your Punches and
  melee weapon hits get a ×1.25 damage multiplier"; II–V: "Another ×1.25 damage multiplier on your melee hits" + the
  running total. Offense section. Later the same day Jason: the running total line was "way too confusing"; "Get rid of mentioning
  previous Killing Edge bonuses". II–V now say only "Another ×1.25 damage multiplier on your melee hits"; the examples
  name only that card's own ×1.25. Icon: the default until its 16-bit picture is made.

## 2026-12-15: A Thief's backstory questions

Jason: "When a player chooses a Thief as their job, the rest of the questions feel strange. 'what did your coworkers
call you' 'were you fired or did you quit' Can you reword these? you could even alter the answers, for example ...
'the police knew you by name'". When the first job's Skill is Thievery (engine/backstory.js isThiefJob):
- "What did people on the street start calling you?"; "Did that life end because you got caught, or because you walked
  away?" (Got caught / Walked away; saved as the same fired / quit).
- Got caught: The police knew you by name / A camera caught your face / Your partner sold you out / You robbed the wrong
  person. Walked away: A job went too close / Your fence stopped paying your cut / Something better came along / You got
  hurt on a job.
- The story: "At 19 you started stealing for a living", a thief's nickname origins (a fence, a fake ID, a cop's file...),
  and its own endings and rough-years lead-ins. Other jobs are unchanged.

## 2026-12-15: Hallucinations don't wait for a touch; the Newbie Room is a Ghostwalker

- Jason: "The hallucinations should activate regardless of whether or not the player is actively touching the screen."
  One now starts whenever it comes due and the page is showing (it used to wait for a touch in the last 2 minutes). A
  hidden page still holds them, so none are lost. The away ones (#48/#49) still play when one comes due after 3
  minutes with no touch, out of a fight.
- Jason: "make a newbie character a ghostwalker": the Newbie Room's character is always a Ghostwalker now (Ghost Eyes,
  Null showing), so the hallucinations can be tested there. Race, name and Skills are still random.

## 2026-12-15: The GM's Give: Milestone, and an Award needs a name

Jason, after a blank Award showed "The GM gave you Award": "Add Milestone as its own option in the list. If Award is
chosen, grey out the Give button. If the GM tries to press it, the Item Name or Note box will highlight."
- Milestone (after Reverence): a Milestone of the player's own, like a Keyword's (three Abilities or the XP; the
  party's count, Cart Mart and Lore Videos don't move). Amount = how many, up to 10. Its card is the popup (no gift note).
- Award: while the note box is empty the Give button is greyed out; pressing it lights up the note box (amber) and puts
  the cursor there. Typing a name makes Give work again. The other rewards are unchanged.

## 2026-12-15: The ID picture: two rows of 5

Jason, about the gap under 6 pictures: "Can you make two rows of 5? The androgynous images might be used to fill the
gaps. And if character is androgynous, you could add male/female mixes". Every Race and Sex now offers 10, five per
row on every screen (engine/network.js silhouetteChoices; preview portrait-grid-preview.html):
- Male / Female: your own Sex's pictures, then the androgynous ones, then the other Sex's until there are 10 (a Human
  Male: 6 male, 3 androgynous, 1 female).
- Other: the androgynous ones, then male and female in turn.
- Nordic Flaxen has 9 in all, so it gets one Human androgynous picture too (Jason: "For Nordic Flaxen, just add an
  androgynous human image. its fine if one option has dark hair").

## 2026-12-15: The getaway driver's backstory, like the Thief's

Jason: "Make the Getaway Driver backstory like the Thief one." A first job of Vehicles (a getaway driver) gets the same
questions as a Thief (street nickname; got caught or walked away) with its own answers and story:
- Got caught: The police knew your car / A traffic camera caught your plates / Your crew sold you out / You drove for
  the wrong people. Walked away: A chase went too far / The crew stopped paying your cut / Something better came along /
  You crashed on a job.
- "At 19 you started driving getaway cars", driver nickname origins (a crew boss on the radio, fake plates, police
  scanners...), its own endings and rough-years lead-ins. Both live in engine/backstory.js CRIME_JOBS.

## 2026-12-15: Skills A to Z until they're coloured

Jason: "Until skills are color coded by their attributes, list them alphabetically." On a player's own sheet (Stats tab,
the Skills you have and "Learn a new Skill…") the Skills are plain A to Z until they take their Attribute's colour
(the second Insight layer); after that they're grouped by Attribute as before. The GM's and Explore's sheets always
show the colours, so they keep the groups. Creation's Skill pickers were already A to Z.

## 2026-12-15: Practice: no sheet tabs, and a pill in the top bar

Jason: "Let's make it so you can't open tabs while in practice mode. Also instead of having the practice mode button be
near the bottom just have the toggle be my screenshot." (The screenshot: the top bar in practice, "jamie (newbie)" beside
"↩ leave practice".)
- In practice the character sheet's side tabs (Stats, Vitals, Abilities, Network, Equipment) are gone.
- At home the top bar shows the character's name beside a "🎯 practice" pill, which opens practice; the old
  "Practice on the Training Dummy" row near the bottom is gone. Both pills stay on one line on a phone.
- Hallucinations wait while practice is open and play once the player is back (up to 3), Jason: "2" (hold them).

## 2026-12-15: Pinch-zoom off; a Text size setting instead (replaced the same day: see the magnifier)

Jason (iPhone): pinch-zooming showed Chrome's "Can't open this page" (the page ran out of memory and was killed: zooming
redraws every glow, blur and animation at the bigger size). Jason: "Turn it off, but we will need a way to enlarge
text. Maybe a zoom function in the app?"
- Pinch-zoom is blocked on every page (the viewport tag, plus Safari's gesture events and two-finger moves stopped).
- Settings › Text size: 100% / 115% / 130% / 150%, saved on this device (ui/textsize.js). It enlarges the whole page the
  way a browser's zoom does (laid out narrower, shown bigger), so anything sized to the screen still fits. Phones and
  tablets only; a computer has its own zoom (Ctrl +). On the fight screen's Settings and the GM's Settings tab.
- On a narrow layout the top bar wraps onto a second line.

## 2026-12-15: Pinch to magnify (replaces Text size)

Jason: "if a player tries to pinch zoom, would it be possible to create a circular magnification area?" Then "With
this feature, we wont need your old zoom function", and "I don't want to change font sizes."
- Pinch-zoom stays off. Two fingers down show a round lens (190px) over the spot between them, about 2× bigger;
  spreading the fingers magnifies up to about 3×, pinching in down to about 1.6×; it follows the fingers and closes
  when one lifts. It sits above the fingers (below them near the top of the screen).
- It copies only the small part of the page under the fingers (one card or line), so it can't run an iPhone out of
  memory. ui/magnifier.js, loaded on every page; magnifier-preview.html is the preview.
- The Text size setting is gone; no font sizes changed.
- Changed the same day. Jason: "The circle should zoom x3 the size. Zooming more should increase the area it zooms
  instead. also the zoom area should aim to be between the fingers. Currently it follows the top most finger." Now
  the lens is always 3×; it starts 190px across and spreading the fingers makes it bigger (up to nearly the screen's
  width), pinching in smaller (down to 110px); it is centred on the point between the two fingers.
- Fixed the same day. Jason: "If i try to pinch zoom from a very small start (both my fingers are very close together)
  the phone still pinch zooms as normal, and the app crashes. Also, zooming in on the combat map causes a bug."
  - The browser itself now only lets a page scroll (touch-action: pan-x pan-y on the page, the map, the rings and the
    mini-map; the map used to allow pinch-zoom), and two fingers going down are stopped before the phone can zoom.
  - Over the map the lens showed nothing (it copied one piece of the drawing, which lost its scale). It now copies the
    whole map drawing, again every 0.2 s while it's open, so moving tokens show.
  - Two fingers never count as a tap or a drag (on the map that could move or target), until half a second after
    they lift.
- Fixed again the same day, from Jason's screen recording: "The map keeps trying to animate during the zoom, and ... the
  zoom flickers, and dragging down activates a reload of the app. Pinch zooming from a small zone still triggers
  phone-zoom."
  - Nothing inside the lens animates (each refresh of the copy was replaying its fade-ins), the lens no longer pops in,
    and a new copy goes in before the old one leaves. Only the combat map is refreshed while open (every 0.25 s).
  - Pull-down-to-reload is off for the whole page (overscroll-behavior: none).
  - Fingers that start very close together can count as one finger at first: any touch move that scales the page is
    now stopped too, and if the page gets zoomed anyway it snaps straight back to normal size.
- Jason: "For the most part, I think you fixed it! There's a couple of areas where the text didn't look quite right"
  (the Death saves and The odds tables: in the lens the columns squashed together). The lens now copies a whole table,
  so its columns keep their spacing.
- Jason: "A few animated areas still glitch. Like if you try to zoom in on an ability card." Animations in the lens are
  now frozen where they end instead of switched off (some things, like cards that deal in, are hidden until theirs
  plays, so with it off they showed half-in or not at all).
- Jason: "not the abilities tab. the cards that appear when you unlock something". The spinning 3D die on those cards
  showed as an empty dark circle in the lens. The lens now copies the die's picture every frame (it spins in the lens
  too), and the small 3D views (unlock-card dice, the vending machine) keep their last picture so it can be copied.

## 2026-12-15: Hallucinations once a minute at Null 16

Jason: "im not satisfied with how long it takes for a NULL 16 character to wait before a hallucination occurs. currently
its every 15 minutes. Can we adjust the formula so by 16 hallucinations occur once every minute?"

- The wait is now 90 − 89 × (Null − 1) / 15 play-clock minutes, still ±25% at random: Null 1 = 90 min (unchanged),
  Null 16 = 1 min (was 10; with the ±25% it could reach 12.5). Still a straight line between them (Null 8 ≈ 48.5,
  Null 12 ≈ 30.7, Null 15 ≈ 6.9). Also in the Ghost Eyes preview page.
- Jason, same day: "90 minutes might be too long in practice. lets reduce that to 60 minutes and create a new formula".
  The wait is now 60 − 59 × (Null − 1) / 15 play-clock minutes, ±25%: Null 1 = 60, Null 4 ≈ 48, Null 8 ≈ 32.5,
  Null 12 ≈ 16.7, Null 15 ≈ 4.9, Null 16 = 1.

## 2026-12-15: Players keep going while the GM's computer is away

Jason: "There are a ton of things the players get stuck at while the GM connection is lost. Can you run a test, with
the GM disconnected every other 20 seconds or so, and list everything that "waits" for the GM connection to be
reestablished? Can those things be smoothed over somehow?" Then, of the plan: "Groups 1 and 2".

- The test (GM cut off 20 s, back 20 s, in two tabs): spending XP, equipping and buying already carried on (held
  changes, 2026-12-08). A check rolled while the GM was away was lost (the phone said "Sent to the GM", then "Not
  this time"; the GM's screen said "rolling…" for good), and many other actions failed or stuck.
- Bug fixed: the server's "GM not connected" answer lost its code on the way, so a held change sent just as the GM
  dropped showed an error and was dropped instead of kept.
- Group 1, the phone finishes it and sends it later (net/lobby.js `sendLater`): check results, Reverence spends (they
  used to come back for free), Milestone reward picks (`applyMilestoneChoice`, the same step as the GM's computer),
  Cart Mart Prime, backstory edits, messages to the GM, Exchange Rate, Shapeshift, the GM's hallucination and Lore
  Video notes.
- Group 2, only the GM's computer can do it: it waits in the same queue and the player sees "Waiting for the GM:
  ... goes through as soon as the GM's computer is back." (amber). Self-checks, Network tasks, asking to rest,
  Black Market (open, close, orders, Insight, Burn), using items, Mandela Catalog, Fence, Superior Reverence, the
  Milestone Free Reroll, starting over after a death, Read Receipts, Leaked Script, Inverted Outcome.
- Also: a shop error from the sheet (no shop open) shows a toast instead of nothing; a Free Reroll that really
  can't be sent lets the card open again (it stayed shut until a reload).
- Unchanged: loading a character from a file still waits for the GM to accept (on purpose), and fights still pause
  while the GM's computer is away (it runs the fight).
- Tests: tests/gmoffline.test.js.

## 2026-12-15: Every Milestone award draws from all the balls

Jason: "I just gave a newbie character 20 Milestones. i only chose XP. At a certain point it no longer offered me any
ability choices. Im guessing its because the "balls" didn't reset between awards. If thats the case please fix."
and "check that balls are "reset" each new Milestone award."

- The cause: an award left out every Ability already showing on the character's other unanswered awards. A newbie
  qualifies for few, so with 20 awards waiting, awards 10 to 20 offered none (checked on the old code: 3 3 3 3 3 3 3
  3 3 0 0 0 0 0 0 0 0 0 0 0).
- Now every award draws from all the balls: the GM's Milestone, Superior Reverence, a Keyword's or Give's Milestone,
  and the Free Reroll (which still leaves out its own cards). The same Ability can show on two waiting cards; once
  it's taken, the other cards get a fresh one in its place (`refreshOffers`), or lose it if nothing is left. An
  Ability can't be taken twice.
- Jason also: "as the GM i gave three more milestone awards to the player. but it took a very long time before the
  player received them." Not reproduced: awards reached the player tab within 0.1 s; the card shows once the tab is
  looked at (a browser holds animations in a tab that isn't showing). One real cause found and fixed: while a phone
  had its own changes waiting for the GM's computer to confirm, it ignored the GM's copy of its character, new awards
  included, until all were confirmed. New awards now come through meanwhile.
- Tests: tests/milestoneballs.test.js.

## 2026-12-15: The scarecrow hallucination plays in practice

Jason: "Add the scarecrow hallucination to practice mode" (approved on public/scarecrow-preview.html).

- A hallucination that comes due while the player is practising is the scarecrow: the Training Dummy grows, kills
  the player, then it all glitches back. Nothing real changes. It uses up that one; any others still wait until
  practice is over, as before.
- The home screen keeps the clock (ui/hallucinations.js `playScarecrow`); the practice frame plays it
  (main.js `window.vectorScarecrow`). The GM's Inbox gets the quiet line, as for any hallucination.
- It never comes up outside practice.

## 2026-12-15: The scarecrow is one of the random hallucinations

Jason: "Im a little worried now that the scarecrow hallucination will show up all the time. Can you make it so that a
random hallucination is picked even if the player is testing in practice mode? The hallucination would simply "wait"
for the exit if its not the scarecrow. and if the scarecrow is picked outside of practice, it will simply activate in
the next practice session after the player hits the scarecrow."

- Replaces the entry above (practice always played the scarecrow). The scarecrow is now #54, in the random pool with
  the rest.
- In practice, each one that comes due is picked at random then. The scarecrow plays at once; any other is kept (up
  to 3, `clock.held`) and plays once practice is over and nothing else is in the way.
- Picked anywhere else, the scarecrow is saved (`clock.scarecrow`) and plays in the next practice, just after the
  player's first hit on the Training Dummy. The GM's Inbox line comes when it plays.

## 2026-12-15: Every hallucination equally likely; once picked, it always plays

Jason: "its important that all hallucinations have an equal chance to be selected, and after they've been picked,
they will always activate at some point. It might be wise to extend the queue of effects to more than just 3"
Asked what to do, Jason chose: queue "No limit"; a saved fight one plays "Random, any time" in the next fight;
one that needs something real to show will "Wait until it can"; the two away ones "Join the pool".

- Replaces "up to 3 wait" and the practice holding above. Each one that comes due is picked at once from all of
  them, every one equally likely, wherever the player is, and joins a queue with no limit (the same one can be
  picked twice). Nothing in the queue is dropped.
- Out of a fight (page showing, nothing in the way): they play one at a time, 1.5 s apart, oldest first.
- In a fight: one picked during this fight plays at once. Saved ones (fight-only ones picked outside a fight) play at
  a random moment, about one a minute each; any still waiting when the fight ends carry over to the next fight.
  Out-of-fight ones picked during a fight wait for it to end.
- The away ones (#48 different app, #49 cracked screen) are picked like the rest and play once the player is away
  (no touch for 3 minutes, out of a fight). A due one no longer turns into an away one.
- The scarecrow (#54): picked in practice it plays at once; otherwise on the next practice hit on the Training Dummy.
- Ones that need something real to show (a dealer's honesty, an enemy's Threshold, a task where someone dies...)
  wait in the queue until it's there.
- Code: engine/hallucinations.js `tickGhostQueue`, `pickAny`; ui/hallucinations.js `drain`. Older saved clocks
  keep what was waiting.

## 2026-12-15: Hallucinations count only real play time

Asked whether the GM's Skip ahead should add hallucinations (8 hours skipped at Null 16 would queue about 480),
Jason: "Only real play time counts"

- The play clock now also keeps how much was skipped (`skippedMs`: Skip ahead and the party's rests, both
  `passTime`), sent to players as `skipped`. The hallucination clock runs on play time minus that
  (`realViewMs`, LobbyGuest `realPlayMs`). Play time, the in-game date and Cart Mart drones are unchanged.
- Skips made before today were already counted and stay counted.

## 2026-12-15: Pathetic! (hallucination #25) plays on the damage dice

Jason: "The hallucination should wait until damage is determined, then reduce it to 1. Then while the damage dice
rolled is still on screen, and "1" damage shows, the word "pathetic!" should show up, animated in some way, in
colorful balloon letters"; then "The damage value should move to the center of the screen and the damage number
should look bigger. The damage should quickly reduce, counting down with a decending tick sound. The word pathetic
currently goes off screen. Make the font easier to read."; "Remove the "strings" below the letters";
"its just a fake out. Normal damage is still applied."; "Approved. After confirmation the normal damage animation
plays with actual damage" (public/pathetic-preview.html).

- Armed, it waits for the player's next damage roll on an enemy (their own roll, 3D dice). When the dice settle,
  they stay on the table; the total flies to the middle of the screen, big, and counts down to 1 (every number for
  small totals, about 24 steps for big ones) with a falling tick; "Pathetic!" inflates above it in balloon letters
  (a different colour each, bobbing, fitted to the screen width).
- "Rolled damage 1 · Confirm": the letters float away, the title shows the real total again, and the roll goes on
  as normal (a reroll row if they have one), then the normal damage show with the actual damage.
- Replaces the old version (the damage show's number said 1, then "Pathetic!" over the target).
- Code: ui/pathetic.js; ui/hallucinations.js `patheticNow`; main.js (the dice screen's onSettled).

## 2026-12-16: Nine more Ghost Eyes hallucinations (#55-#63)

Jason: "I want to make more hallucinations. Im afraid repeating hallucinations would get dull fast." Then his list
(approved on public/new-hallucinations-preview.html: "it works now. approved"):

- #55 "Use the death save glitch animation you already created. Activated 12-30 seconds after the settings menu is
  accessed." Picked, it waits for the next time Settings opens; creeps in over ~6 s, holds 1.5 s, snaps back.
- #56 "A tiny bug crawls around the screen. Tapping it kills it and then it vanishes" ("make it look like a squished
  bug"). Left alone 2 minutes, it walks off the edge.
- #57 A message from yourself, three possible: "Don't." / "You shouldn't have done that." / "Avoid the time rift.
  Trust me." "Closing the message deletes it." In the Inbox, from the player's own character, dated tomorrow (the
  game's date).
- #58 A "???" item in Equipment; tapping it, it glitches out of existence.
- #59 A countdown: "instead of just kidding, it says "Times Up!" with no explanation. The timer beeps loud, starting at
  20 seconds, and after it gets to 15 seconds the seconds count down faster and faster." Then: "prevent the time from
  speeding up after 11. i want it longer". "Times Up!" shows on a solid black screen.
- #60 Mirror: "Triggers when inbox is clicked. lasts for 8 seconds."
- #61 "A full screen ad plays like a mobile game. Theres a timer for skipping the ad that starts at 999 seconds. After
  5 seconds a bottom popup shows "OPEN APP STORE AND PURCHASE" Clicking that glitches the screen and returns to
  normal." A parody pull-the-pin game; then "All of them" for: playable (rigged: Pete always gets the lava), the ad's
  frame (made-up name Lava Pete: Pin Panic, rating, progress bar, speaker, ⓘ, an ✕ that runs away), a jingle and coin
  sounds, better graphics, and an end card. Out of fights only (it covers the screen).
- #62 "Vector would like to access your credit card number." with only "Okay", which says "(just kidding)". Out of
  fights only.
- #63 "play this audio clip": Jason's notification sound, once (assets/hallucinations/notification-ping.m4a); it waits
  until the game's sound is on.
- All join the equal-chance pool. Text outlines on these use shadows, not -webkit-text-stroke: the iPhone's fallback font
  has overlapping pieces that a stroke traces (a box in the "e").
- The glitch they borrow has its own level (deathscene.js `setGlitchExtra`), because the fight screen resets the death
  save's level to 0 many times a second.
- Code: ui/hallucinations-extra.js, ui/fakead.js; entries in ui/hallucinations.js.

## 2026-12-16: Null dice are "negative" dice

With Dice colors on, Null's dice no longer use the pale blue. Jason: "Lets make the Null dice color (when dice colors is turned on in settings) look like "negative" dice. They will be black and rapidly pulse a dark purple color". After several rounds ("i was picturing more of a strobe effect with two closly matching colors", "The dice outlines and numbers should be white", "The dice lost their "see through" effect", "can you create a slider for speed and color picker?", "Can you add a subtle electricity effect on the white dice lines?", "The electricity max setting is too subtle"), Jason picked the final values on null-dice-preview.html: "lets do this".

- See-through glass (78% clear) that strobes between #36fffb and #d600a6, 17 switches a second, glow x0.5.
- White edges and numbers; 2 sparks at a time crackle along the edges (size 6, three strands thick, with a fork).
- "No flashing" in Settings holds one colour and turns the sparks off.
- Code: dice-roller.js NEGATIVE_STROBE / NEGATIVE_TINT; ui/dicecolors.js gives "negative" to NUL dice.

## 2026-12-16: Unseen Movement (Ghostwalker)

Jason: "I want to add one more Ghostwalker ability. It unlocks at NUL 13 1 ball. 14 2 balls. 15 4, and 16 8. Unseen Movement: When you use the Move action only you can see where you move to until you take another non - move action. Characters that attack your previous position that hit deal no damage but reveal your true location. Not even the gm can see your real location."

Answers: "1 ghostwalker class only"; "2 you can't get null 17+, right?" (right: 16 is the top Rating); "3 yes if you take damage from anything it goes away (on fire would also reveal)"; "4 not even your allies can see." Plus: "have a fade in/out effect and a new sound plsy when others see you "teleport"". Preview: unseen-movement-preview.html; "if everything goes well push".

- Ghost Eyes Ability ge:unseen-movement, Ghostwalker only, balls by Null: 13 = 1, 14 = 2, 15 = 4, 16 = 8 (ballsByNul).
- A Move (Sprint, Rocket Feet too) hides the real spot; the old spot is where they were when the first hidden Move began. Moving again keeps it.
- Shown again by: choosing any action that isn't a move; a hit on the old spot (no damage); damage from anything; catching fire; someone stopping on their real hex. A miss keeps them hidden.
- Everyone else (GM view, allies, enemies) sees and aims at the old spot; only the Ghostwalker's own screen (their phone, or their PC view on the GM's computer when no phone plays them) shows the real spot, with a dashed "they see you" ring on the old one.
- The reveal on others' screens: the token glitches out at the old spot and fades in at the real one, with a new synth "teleport" sound (ui/unseen.js).
- Code: engine/unseen.js (asSeen, reveal, seenUnits); combat.js wraps availableActions, choose and beginResolution.

## 2026-12-16: Unseen Movement: Hold keeps you hidden

Jason: "If you shoot where they were and hit, you deal "0" damage and their real location is revealed. Also the hold action would not deactivate the cloak".

- A hit on the old spot deals no damage and reveals the real spot (already built).
- Hold and Resume don't reveal; the next action that isn't a move does. Test: tests/unseen.test.js.

## 2026-12-16: Unseen Movement: first hex shown, Null × 1.25 seconds

Jason: "so this thing doesn't become too overpowered... the invisibility doesn't trigger until after the second hex has been moved from... If you move 2 hexes away, it will look like you only moved 1 hex away. And then additional movement after that, you remain invisible." "the amount of seconds that it can last has a maximum equal to your null rating times 1.25."

- Everyone watches the first hex of the Move (no path past it). Leaving the second hex hides them; everyone else sees them 1 hex from where they started. A Move of 1 hex hides nothing.
- The clock starts when they're hidden: Null 13 = 16.25 s, 14 = 17.5 s, 15 = 18.75 s, 16 = 20 s. When it runs out, everyone sees the teleport and the log says it ran out.
- More Moves while hidden don't reset the clock. Once seen again, a new Move can hide them again with a fresh clock.
- engine/unseen.js (UNSEEN_RULES), tests/unseen.test.js.

## 2026-12-16: Hallucination #64, the broken jingle

Jason: "Remember that little jingle we created for the musical easter egg? It played random tones that slowly merged into the tune, while showing those glitch characters? New hallucination. After the Network tab is accessed, wait 30 seconds and play the broken jingle 4 times with the glitch sprites." Preview approved: "approved, add it".

- One jingle = the title song morph: 8 background alerts sliding from random chirps toward the chorus. The gaps are short (0.9 s down to 0.3 s), 1.6 s between plays: about 37 s in all.
- One bright glitch glyph per note, anywhere on the screen.
- Waits for the next visit to the Network tab; the 30 s count only while the page is showing and keep going on other tabs. Waits for the game sound to be on. In or out of a fight.
- ui/brokenjingle.js (JINGLE timings); public/broken-jingle-preview.html.

## 2026-12-16: Hallucination #65, the video app

Jason (with a screenshot of a video app starting up): "Fill the screen with this image. After it is tapped, a grey loading bar shows up small and centered. After it loads to 98% have to unload (backwards) and when its nearly done make the app go to static, look like an old timey tv turning off, then a quick glitchy flash and normal again." Preview approved: "approved, add it".

- The logo is cut from the screenshot (assets/hallucinations/video-app-logo.png) on its dark grey (#1c1c1e).
- After the tap the bar replaces the logo: about 7 s to 98% in spurts, stuck a moment, about 3 s backwards; static at 6%; quiet hiss; the picture squeezes to a line and a dot; black; colour-bar flash (a fade with No flashing). About 14 s.
- Out of fights only (it covers the screen). ui/videoapp.js (VIDEO_APP timings).
- I warned the logo is the real one (trademark); Jason approved it as is.

## 2026-12-16: Hallucination #66, blood

Jason: "photo realistic blood slowly flowing from the top right corner of the screen ... If it looks too cheesy ill cancel this hallucination idea". Then: "When the streaks get close to each other they would merge together. Make it so it starts at the top right, then it slowly merges left, so eventually the whole screen is covered. If the app is tapped 3 times rapidly it will wash away. Otherwise the full animation lasts 60 seconds before it washes away naturally." "get rid of [the popcorn effect] ... Make it flow right to left in a smooth takeover". "These areas in the larger pool would fade away. Make the color red darker". Approved: "lets go 4x speed and add it".

- Drawn with WebGL (ui/bloodflow.js, BLOOD timings at 1x; speed 4): about 13 s to cover the screen, washes away at 15 s. The 3.2 s wash plays at normal speed*.
- 3 quick taps (within 0.9 s) wash it early; taps still reach the game. Out of fights only*: it hides the whole screen. Skipped on a device without WebGL.
- Preview: public/blood-preview.html (1x, with a speed slider).

## 2026-12-16: Hallucination #67, psychedelic colors

Jason: "App starts to show psychedelic colors. Acid trip style." Approved on acid-preview.html: "approved, add it".

- About 30 s (ui/acidtrip.js, ACID): creeps in over 6 s, peaks about 18 s, drains over 6 s*. Colours cycle round the rainbow, oversaturated; a turning rainbow swirl and drifting glowing blobs; the screen breathes and sways*.
- Nothing flashes; with No flashing on it runs at half speed and softer*. Out of fights only*: the wobble moves what you tap.

## 2026-12-16: Hallucinations renumbered into the gaps

Jason: "Can you take 65-67 and relabel them to fill the 38, 39, and 41 gaps?" (38, 39 and 41 were cut on 2026-12-06.)

- Video app #65 is now #38, Blood #66 is now #39, Psychedelic colors #67 is now #41. The list runs 1 to 64 with no gaps.
- Only the numbers changed. Seen hallucinations are saved by name, so nobody sees one again.

## 2026-12-16: Hallucination #65, the centipede

Jason: "Animate a realistic centipede crawling across the screen". Then: "Make the colors darker and desaturated a bit more and increase the speed by 50%", "its too slow" (a speed slider), "x3 speed is perfect", "1.25 is perfect [size]. add it."

- ui/centipede.js: a dark-brown centipede comes in from a random edge, wanders across, stops once for 1.2 to 2.2 s with its antennae twitching*, then hurries off. 3x speed, 1.25x size (Jason).
- Can happen in or out of fights*: it covers only a strip of the screen and taps go through it.
- Preview: public/centipede-preview.html (speed and size sliders).

## 2026-12-16: Hallucination #66, the housefly

Jason: "do the same thing for a housefly" (as the centipede). Then: "Make it's eyes black with a hint of greenish blue. Have the fly linger and pause longer", speed 2.25x and size 2.25x on the sliders, "Give me a darkness slider", "Darkness is 35% Push it".

- ui/housefly.js: seen from above; zips in, lands, sits still, darts about, rubs its front legs, hops to a second spot, then flies off*. 2.25x speed, 2.25x size, 35% darker (Jason).
- Can happen in or out of fights*, like the centipede: small, and taps go through it.
- Preview: public/housefly-preview.html (speed, size and darkness sliders).

## 2026-12-16: Hallucination #67, the head in the lens

Jason: "While zooming with the magnifier, a creepy human head with a creepy smile is hidden somewhere on screen, only findable with the lens. After spotted it sprouts spider legs and runs off." Then: "The movement should match the background as the zoom pans around", "Make the skin black, the eyes red, the legs already there when you find it. After you find it, wait 1 second, then it has a twitchy eye for the rest of the animation. Then 2 seconds later it moves about an inch in a random direction, then it scuttles away." Approved: "approved, add it and push".

- ui/spiderhead.js: the head sits at a random spot and is drawn only inside the magnifier lens (ui/magnifier.js lensHooks), locked to the page however the lens pans. Found once the whole head has been in the lens for about a third of a second*.
- Found: still 1 s, then a twitchy eye; 2 s later about an inch (96px as seen) in a random direction; then it scuttles off the nearest edge. While the lens stays open it all plays in the lens; if the lens closes, it carries on on top of the screen at the size it was seen*.
- Touch screens only*; gone if not found within 20 minutes of play*. In or out of fights. It only hides where the lens can open (never over bare background)*.
- Preview: public/spiderhead-preview.html (face color, size and smile controls; the head is 15px across on the page, smile 1x).

## 2026-12-16: Hallucination #68, the Reverence glitch

Jason: "Hallucination where the next time you spend reverence (and have room) the game glitches and gives you 1 reverence instead. This change is real." Then: "Yes its free, and the reroll still happens." Approved: "then approved".

- engine/revglitch.js: the hallucination arms it on the character (the GM computer does it, from the player's phone); every Reverence spend goes through 'spendReverence' (rerolls in and out of fights, death-save rerolls, Inverted Outcome, Overwrite, Talk Them Through, Superior Reverence).
- Armed and under 10: +1 Reverence instead, and what was bought still happens. At 10 it stays armed for a later spend. Practice Roll is not used up by a glitched reroll*.
- Look (reverence-glitch-preview.html): the Reverence card scrambles and tears in cyan and magenta for about 1.4 s with an 8-bit stutter, then settles on the new count. If no Reverence card is on screen, a copy drops in at the top for it*. Nothing shows when it is armed*.

## 2026-12-16: Hallucination #69, the skull flies past everyone

Jason: "A shared hallucination that can only happen to players who had the sinistar hallucination eat them in the past. The sinistar inspired skull flys past the Ghostwalkers screen, roaring. Then it happens again to each active PC one after another. This would be the only hallucination that affects other players." Then: "make the skull a bit smaller, getting larger as it passes. Have each pass take a tiny bit longer", "increase the overlap to 1.45 seconds", "up the sound effect pitch each time". Approved: "then approved".

- ui/skullflyby.js: #47's skull and roar cross the screen left to right in 3.2 s, small coming in and growing as it passes; it bites no one.
- Only for a Ghostwalker #47 has bitten (the GM computer remembers the bite from #47's Inbox line, including bites from before this). Their screen first; then each other online PC with a character, in the room's player order*, each starting 1.45 s before the last one ends. Each next roar is 3 semitones higher*. In or out of fights*.

- Preview: public/skull-flyby-preview.html (three phones and the timeline).

## 2026-12-16: Hallucinations don't repeat until all have been picked

Jason: "Hallucinations shouldn't repeat. I thought you said a while back the same hallucination won't show twice until all have been activated".

- Replaces "the same one can be picked twice" (2026-12-15). Each pick is random from the ones not picked yet this round (engine/hallucinations.js 'pickFresh', saved in the clock as 'used'); once all 69 have been picked, a new round starts. Every one is still equally likely among those left, and a picked one still always plays.
- Correction: the renumbering entry above said seen ones were saved "so nobody sees one again". Untrue then: only the waiting queue was saved by name.
- *A clock saved before this starts its first round fresh (nothing recorded which ones a player had already seen).

Then: "Have it so that they don't start to repeat until 59 hallucinations happen". A round is now 59 picks ('NO_REPEAT_FOR'): no repeats inside it; then a new round starts in which any of the 69 can come again*, and again none repeats for 59.

## 2026-12-16: Null 16 hallucinations every 3 minutes

Jason: "Lets make the ceiling of NUL 16 have hallucinations occur every 3 minutes instead of 1. Recalculate the formula".

- The wait is now 60 − 57 × (Null − 1) / 15 play-clock minutes (was 60 − 59 × …): Null 1 → 60, Null 16 → 3, still ±25% at random (engine/hallucinations.js GHOST_RULES.fastMinutes).

## 2026-12-16: Hallucination #70, the emergency alert

Jason: "Any time. VERY LOUD ALARM that sounds like a weather emergency alert. An emergency alert pops up on the phone. Reading it the alert describes a zombie outbreak but doesn't mention zombies. Theres a dismiss button that can be clicked to stop the alarm and return to the app." Then: "Lets make the alarm stop after 20 seconds. Change it so its red text on a black background", "Have the top area that says emergency alert civil danger have a flashing white/red background. The text would adjust color to compensate". Approved: "approved, add it and push".

- ui/emergencyalert.js: two tones at 853 and 960 Hz in a long-short-short rhythm, pushed through a limiter as loud as the device goes (Effects volume still applies)*; the phone buzzes along where the browser allows*. The alarm stops after 20 s or at Dismiss; the alert stays until Dismiss.
- A black card with red text and a red border (red here at Jason's word). The top band flashes red on white / white on red twice a second*; with No flashing (or reduce motion) it fades slowly*. The wording* never says zombie. Nothing underneath can be tapped until Dismiss. Nothing real changes. Any time, in or out of fights.
- Preview: public/emergency-alert-preview.html.

## 2026-12-16: Hallucination #71, the fake backstory death

Jason: "A fakeout backstory death. A question pops up just like the backstory questions. "....and then [character name] met (his/her/their) fate. What killed them?" Choices The Final Boss / A bad roll / Pissed off the GM / Went insane. After a choice is clicked the next question is "Now that you're dead, who gets all your loot?" Answers (4 choices. each other pc name. if 4 aren't available use made up names.) Before the second question finishes its loading animation, the "death save" glitch happens for 2 seconds and the app returns to normal." Then: "The loading animation is too fast. Add a short paragraph after each question. Have the glitch occur after the animation is totally finished". Approved: "approved, add it and push".

- ui/fakedeath.js: the backstory page look in green pixel letters, typed at the creation screens' pace (each sentence of a paragraph at once). Pronoun from the character's Sex (Male his, Female her, else their).
- *Mine: whole screen; heading "How it ends"; the two paragraphs' wording; the made-up names; the first question waits for a pick however long; the glitch 0.4 s after the second page has finished typing. Any time*, in or out of fights. Nothing real changes.
- Preview: public/fake-death-preview.html.

## 2026-12-16: Birthday notes to the other PCs

Jason: "This isn't a hallucination, but I want to add it to the app anyways. When a character has a birthday, I want all the other PCs to get an inbox notification if they're playing the same day that that character is active that tells them it's that character's birthday."

- net/lobby.js 'noteBirthdays' (every second on the GM's computer): on the in-game date of a character's birthday*, while that character's player is online, each other online player with a living character gets one inbox message from the Network*: "Today is NAME's birthday."* Once per birthday; someone who comes online later that in-game day gets it then. Sent notes are kept per room ('vector.bdays.CODE').
- Test: tests/birthdays.test.js.

## 2026-12-16: Hallucination #72, the dead battery

Jason: "Another hallucination: Grey screen with a flashing low battery icon for 3 seconds. Screen goes black. Then it goes bright red and digitally glitches back to normal. Activated after combat or practice ends." Then: "wait like 7 seconds longer before the red flash. Keep the screen red for 3 more seconds before the glitch transition. instead of grey, have the screen black with a white battery icon." Approved: "Add it".

- ui/lowbattery.js: a blinking white battery on black (3 s), black (8.2 s), bright red (3.35 s; red at Jason's word), then the red breaks into sideways-jumping bands that drop away (about 1.2 s)*. Taps do nothing while it plays*. With No flashing: a slow pulse, the red fades in, gentler bands*.
- Picked at any time, it waits for a fight or a practice to end (a fight picked during counts*), then for the end-of-fight cards to close*, and plays while the page is showing.
- Preview: public/low-battery-preview.html.

## 2026-12-16: The Network's NEW ACHIEVEMENT card

Jason: "The popup is too bare. This is supposed to be from "The Network". A very central piece to the game. I want a new chime to play once a Task is complete and Karma is awarded. On my PC I have a font called "01 Digit". I want the text "NEW ACHIEVEMENT" to show at the top of the notification in that font. The Task should be displayed in it's full text, as an animated strikethrough goes through the text. The "+X Karma" should look digital, but also very exciting with some sort of animation and/or color changing." Later: "I want to see what it looks like with some type of border around the edges though." Then: "I approve this version, but now we need an "OBJECTIVE FAILED" version."

- public/js/ui/netachievement.js; preview: network-achievement-preview.html. The font is public/fonts/01-digit.ttf (copied from Jason's PC; the file names David Chung, 2002, and carries no licence text).
- Full screen, The Network's look: the top bar, the pin, a glowing frame with corner brackets and a light running round it. NEW ACHIEVEMENT types in (01 Digit), "TASK COMPLETE", the task's full text struck through word by word, "VERIFIED", then +X KARMA counts up in 01 Digit, cycling green/cyan/gold/pink, with a ring, flying 0s/1s/diamonds and a gold flash of the frame. Continue closes it.
- Its own chime (blip, rising arpeggio, held chord, sparkle), ticks while the Karma counts, a "ka-ching" at the end.
- No flashing: no colour cycling, burst or running light.

## 2026-12-16: OBJECTIVE FAILED, and when the two Network cards show

Jason: "I approve this version, but now we need an "OBJECTIVE FAILED" version." Asked when it shows: "GM denies or time runs out".

- The same full-screen card gone wrong, in magenta and amber (red stays for game-wide pauses)*: the frame flickers and its light jerks round, OBJECTIVE FAILED in 01 Digit jitters now and then, "TASK NOT VERIFIED" or "TIME RAN OUT" under it*, each word of the task scrambles into noise and settles greyed out with a magenta slash*, "NOT VERIFIED", then the Karma shows what it would have paid and drains to 0, which crashes and goes grey*. Its own sound: two error blips, a falling four-note line, a sinking buzz*. No flashing: no scrambling, jitter or crash*.
- NEW ACHIEVEMENT shows when the GM approves a finished task. OBJECTIVE FAILED shows when the GM denies it (the task still goes back to Done, so they can try again while there's time) and when the timer runs out on a task they've claimed (not on one they never claimed)*.
- The plain popup is replaced; the inbox still keeps the text ("+X Karma.", "Not verified: ...", "Objective failed: ... Time ran out.")*. Explore Features shows NEW ACHIEVEMENT at once (no GM) and OBJECTIVE FAILED when a claimed timer runs out*. One card at a time*; hallucinations wait while one is up*. The sound goes through the Effects volume*.

## 2026-12-16: Livelier GM awards

Jason: "can we soup up the GM awards a bit? Nothing like the Network popup, but I think when players get a new personal Milestone or the GM gives them reverence or Karma, the popup should be a bit more entertaining." Then: "There's more the GM can give beside those three things. Also, I'm not hearing any sort of audio. Can you add unique audio for each award?" Approved: "Approved, add them".

- public/js/ui/giftcards.js; preview: gm-awards-preview.html. Every GM gift replaces the plain popup with its own card and sound*, in the game's celebration look: Karma (spinning gem, gems raining, count-up, the new total; coin pings, cha-ching), Reverence (the 10 slots fill one by one; choir swell and bells; the cap noted), XP (star, bar; 8-bit power-up), Yomi (Black Market green, the number decodes; modem chirps), Heal (pluses, the HP bar rises; shimmer), Restore (HP and Exertion bars fill; longer shimmer), Revive (flat line to heartbeat; flatline tone, two beats, chime), Item (a present shakes and pops open; rattle, pop, jingle), Award (a medal on a ribbon; a brassy salute).
- A personal Milestone (one the GM gave this player alone, from Give or a Keyword's Milestone effect): spotlight, trophy, A PERSONAL MILESTONE, drum roll and fanfare, then "Open it" goes on to the usual MILESTONE COMPLETE cards. Once per Milestone on each device*.
- One card at a time*; hallucinations wait while one is up*. The sounds go through the Effects volume*. No flashing: no rain, pluses, shaking or confetti*. The side panel in the Claude app can't play sound out loud; the preview says so.

## 2026-12-16: The GM screen's Menu button asks first

Jason: "The Menu button for the GM needs a confirmation popup so the GM doesn't accidently click it."

- "Go to the main menu?" "The room stays open. Use Return to Room on the menu to come back."* Stay (green, focused) or Exit Campaign (Jason: "Change the text from Go to menu to "Exit Campaign""). Then: "Make the "Go to menu" button smaller. Not the text, just the button/outline": a warning's go-ahead button is a smaller box with the same text size. confirmBox has a safe option for warnings like this.

## 2026-12-16: Campaign Ends (the end credits), preview

Jason: "At the very bottom of the GMs settings menu, I'd like a new option to appear called "Campaign Ends" ... It acts as the "End credits" of a campaign. It would play the song you hear as the easter egg in the title screen." Skip, or the song ending, goes back with "no changes made, no campaign deleted. It's just a visual aid."

- Order: ROOM [code] → the cast ("Derek Mercer / played by Jason") → the GM's own NPCs → Directed by the GM → Presented by with the 26 Letter Publishing mark → "Thanks for playing" – Zombiemouse, "now the last line of credits".
- Then "the vector logo shows up but it's the 8 bit version", "escape the network" types out, and at the bass drop "the screen goes red and the vector logo turns into the vector Vector logo like in the easter egg, and does that screen shake thing". The drop is the easter egg's 1:20 (Jason guessed about 1:38).
- "Have their Network ID pictures fade in and fade out next to each of the PCs." "list the credits one after another. Don't have that large gap between names." "about 15 seconds for it to appear from the bottom and leave through the top", and the screen starts blank.
- "Make the white pulsing effect on the logo about 20% more transparent." Failsafe: a long list (lots of NPCs) rolls faster so the drop stays at 1:20 (*up to 2.5 times; past that, the easter egg's next big hit).
- *Mine: glitch characters in the dark on the beat, scanlines and flicker, names decode out of glitch characters, an ID and Vector Score tag under each PC, a CAMPAIGN RECORD block, the logo tears as it settles and pulses on the beat, the easter egg's later shakes after the drop. Jason: "Other than that it's freakin perfect." Preview: end-credits-preview.html.
- In the game: the last card of the GM's Settings tab, "Campaign Ends"*, with an End Campaign button. Jason: "When the GM clicks the End Campaign button, it gives a warning \"are you sure you want to roll credits and end the campaign?\"" (*"Every player sees the credits too. Nothing is changed or deleted."; Cancel green and focused). "the players all see the credits on their phones. This isn't a GM only thing": the GM's computer sends them to every player in the room (in the lobby or in a fight) and shows them itself. The cast comes from the party (character, the player's name, Network ID picture, ID number, Vector Score); NPCs are the GM's own (not the three built-in ones).

## 2026-12-16: Waiting hallucinations play 40 seconds apart

Jason asked whether NUL 16 and 30 minutes away means being "bombarded with halucinations over and over". Missed ones pile up (about 10 for 30 minutes of play at NUL 16) and played 1.5 s apart. Jason: "Space them out about 40 seconds apart." Then: "The timing after a long wait is the 2nd shows up after 5 seconds, then 10, then 20, then 40 for the rest." Every one still plays; the first at once, and each gap counts from when the one before finished*. A run starts over once nothing is left that can play.

## 2026-12-16: Newbie Room: Queue all Hallucinations

Jason: "In the Newbie room, give the GM a new option. "Queue all Hallucinations" for the ghostwalker PC. In the Newbie room only, the timer only waits 5 seconds ever between hallucinations. I want to test this."

- A Newbie Room remembers it is one (on the GM's computer) and tells the players. In the GM's Party tab, a PC with Ghost Eyes gets "👁 Queue all Hallucinations"*: every hallucination not already waiting joins that player's queue in a random order*. Each still plays only where it can (a fight-only one waits for a fight; the scarecrow for practice).
- In a Newbie Room the gap between two hallucinations is always 5 s, counted from when the last one finished. The normal NUL countdown is unchanged*.
- Newbie Rooms made before this don't have the button; start a new Newbie Room.

## 2026-12-17: Hallucinations never overlap

Jason: "in testing, a lot of the hallucinations overlap. I had the countdown timer show and immediately after the emergency alert. The screen said I SEE YOU and then the fake credit card popup was over top of it."

- The next hallucination now waits while any is still on screen: the black/white overlays ("i see you", reformatting, GAME OVER...), the countdown, the credit card popup, the game ad, the bug, the crawling canvases, the upside-down or grey page, and any that runs on its own time until it's over (at most 3 minutes)*. The gap (5 s in the Newbie Room; 5, 10, 20, 40 s elsewhere) counts from when it's gone.

## 2026-12-17: The scarecrow stays on screen; the sound keeps coming back

Jason: "The scarecrow seemed to attack off screen. Audio keeps coming and going. Switching tabs sometimes helps but the audio keeps going away. all of it"

- The scarecrow (#54) first scrolls the Training Dummy into view, and anything still outside the window is pulled inside it.
- The sound wakes itself every second while the page shows (before, only coming back to the tab did that).
- The FATAL ERROR screen (it silences everything until it's tapped 5 times) brings the sound back however it goes away.
- *Not found for certain: what paused the sound in Jason's test. With the GM tab and the player tab in the same window, the hidden one is silent on purpose (Jason, 2026-12-04).

## 2026-12-17: A tiny red icon when the GM's screen stops sending the fight

Jason's recording: the Newbie Room's fight froze on his iPhone with the GM tab in the background (Safari freezes hidden tabs, and the GM's screen runs the fight: a limit of one phone, not a bug). Jason: "Instead of a note, add a very tiny red network icon with a slash through it at the top of the screen."

- On a player's fight screen: a 14 px red Wi-Fi icon with a slash*, top centre, while no fight update has come from the GM's screen for 2.5 s* (while the page shows). It goes as soon as one arrives. Red here is Jason's own choice (red is otherwise for game-wide pauses).

## 2026-12-17: Sounds wait for a paused sound instead of vanishing

Jason: "Can you look for previously resolved audio issues, and how the solutions to those issues were implemented, then look for similar issues and apply the same logic? ... im always finding a random thing without sound, but i can't reproduce it consistently."

Past fixes and the pattern behind each: the iPhone's "interrupted" sound never restarted (2026-11-29: restart on any tap); cards opened before sound could play (tap-to-open); a sound scheduled before "now" threw and killed the damage show (2026-12-08); the blue screen's mute could be left on (2026-12-17); paused sound only woke on a tab switch (2026-12-17).

The same mistake was still in about 40 places: every sound asked "is the sound running this instant?" and quietly dropped itself if not (sound.js ready()). The sound is paused for a moment often: the browser's own pauses, an iPhone after a notification or call, the second before the wake-up restarts it. Fixed:
- A sound that comes while the sound is paused (page showing, and the page has been tapped) wakes it and waits: it plays as soon as the sound runs again, usually a few milliseconds later.
- *If the wait was longer than half a second, the sound is closed for 0.35 s as it comes back, so a pile of stale sounds doesn't burst out at once.
- A new page in the same browser tab (the fight after the lobby) sets its sound up straight away instead of at its first tap; on most computers it then plays before any tap.
- The two scheduling mistakes that throw in Web Audio (a fade to exactly 0, a start time before 0) are made harmless everywhere, so a sound error can't cut off the rest of a show.
- Unseen Movement's sound and the notification-ping hallucination waited for the sound to restart; on a phone that wait could last until the next tap. Now they wait at most 0.8 s.

## 2026-12-17: A stuck sound is rebuilt on the next tap

Jason: "if i click roll credits, then go to a different tab and back again, ill never be able to trigger the audio/music again. Its permanently muted."

- On a computer (Chrome) the sound came back fine after hiding and showing the page, credits or not. The likely cause is a phone (iPhone) leaving the sound stuck after a tab or app switch: paused for good however often it's woken, or "running" with its clock frozen. Waking it, the old fix, can't help either case.
- Once a second, while the page shows and has been tapped, the sound checks itself. *Stuck for 3 s (not running despite being woken, or its clock not moving) counts as broken. The next tap first tries to wake it; if it still won't run 0.3 s later, a fresh one is built and the old one is thrown away.
- Everything that kept pieces of the old sound moves to the new one: the fight music loop starts again, the menu's hum and alerts start again, the end credits pick their song up at the same spot, and the AFK app, phone call and skull sounds make new pieces.
- Tested in the browser by forcing the sound stuck mid-credits: caught in about 3 s, one tap rebuilt it, the credits song played on the new one, and the fight music started on it.
- Not tested on an iPhone.

## 2026-12-17: The credits song is kept, not downloaded again each time

Jason: "Now the credits music pops in way later than normal. I didn't change tabs or anything and the credits song came in way later than it should have."

- The song can't play until its whole file (5.8 MB) has downloaded. The live server took 12 s to start sending it the first time (it was likely still waking up after the push); straight after, it took 0.3 s. The server also told browsers never to keep files, so every roll of the credits downloaded the song again.
- The server now lets the browser keep a copy of every file and asks only "has it changed?" each time (no download when it hasn't). Code changes still show up at once, as before.
- *The song starts downloading as soon as the GM opens the Campaign Ends warning, so it's usually ready by the time they press Roll credits.
- Tested locally: the song starts about 0.3 s after the click, and a second roll doesn't download it again.

## 2026-12-17: A loading screen for the end credits

Jason: "If it helps, add a loading screen for the credits"

- The credits wait for the song, then the song and the credits start together from the beginning (before, the credits rolled at once and the song joined late, partway in).
- *While waiting: a black screen with the drifting glitch characters, "LOADING THE SOUNDTRACK..." and a green bar with a percentage. The words only show if the wait is longer than 0.3 s, so a fast connection never sees them. Skip works while loading.
- *After 20 s, or if the song can't load, or the game's sound is switched off, the credits roll without waiting (the song joins if it arrives later).
- Each screen waits for its own download, so the players' phones may start a few seconds apart.
- Preview: end-credits-preview.html has a "Slow connection" switch that makes the song take about 8 s, to see the loading screen.

## 2026-12-17: The end credits start at the same moment on every screen

Jason: "Can you have the loading screen make a slight attempt to synchronize everyones phones to play at the same time? Don't make the game freeze but use the loading period to try to have everything play simultaneously"

- Every screen asks the server for its clock a few times (it uses the quickest answer), so they all share one clock.
- When the GM presses Roll credits, the credits are sent with a start moment on that clock, *4 s ahead. Every screen loads the song meanwhile.
- A screen that's ready early waits on the loading screen, now reading "SYNCING WITH THE ROOM", and starts at that moment.
- A screen that's late doesn't hold anyone up: it starts as soon as its song is ready, jumping to the spot the others have reached (song and credits alike), so it plays in step from then on.
- Nothing else waits: the loading screen still gives up after 20 s, and the game itself never pauses.
- Tested on one computer: an on-time screen started 0.02 s after the start moment; a slow one started 4.46 s late, 4.46 s into the song (in step). Not tried across real phones.

## 2026-12-17: No loading screen; the song always starts before the credits move

Jason: "Now the loading screen just blocks the view of the credits. Get rid of the loading screen. Make sure the song plays before you see the room code scroll from the bottom." His test: Explore Features, roll the credits; fail if the song fades in late, the credits fade in mid roll, or the song doesn't play.

- The loading screen and the "start together on every screen" wait are gone (the 4 s "SYNCING WITH THE ROOM" was what blocked the view). Each screen starts as soon as its own song is ready.
- The credits now run on the song's own clock: until the song is actually playing, the screen stays black with the drifting glitch characters and the roll waits below the screen. If the sound pauses, the roll waits with it.
- *The song plays 1.5 s before the room code starts rising (the screen's 1.2 s fade-in is over by then). The song starts at full volume (the old 1.5 s fade-in made its start sound late).
- The song starts only while the credits are being drawn (not in a tab in the background).
- *No song (the game's sound off, it can't load in 10 s, or the sound stops for 2 s while the page shows): the credits roll on the page's clock, and the song joins at the right spot if it comes back (one tap rebuilds a stuck sound).
- Also fixed: after a stuck sound was rebuilt, every click sound failed and stopped the button's own action (Roll credits did nothing). Two sound pieces were left on the old sound; they're now built again on the new one.
- Tested (Explore Features → Newbie Room, GM and player screens): song heard at about 0.65 s, room code first seen at about 1.95 s at full fade-in, roll below the screen until the song. Slow download (6–8 s): black until the song, then the room code 1.3 s after it. Leaving and coming back: roll and song paused and resumed together. Stuck sound then a tap: song back at the right spot, Roll credits works again. Not tried on a phone.

## 2026-12-17: The GM's name in the credits; "Created by Zombiemouse"; a quicker start

Jason: "when the gm presses the conformation to end the campaign, another prompt asks the GM what their name is. That name will replace "The GM" in the credits. also before the room Code shows, add a new credit. "created by zombiemouse"" Also: "there's still a bit of a delay before the credits start. if that's required, leave it. but if its a leftover from an earlier fix that isn't needed, remove it. Have the glitch characters in the background start off scarce, and only are at their full twinkle by the time the room code displays"

- After the warning's Roll credits, a second popup asks "What's your name?" (*filled in with the name used last time on that computer; empty means THE GM; Cancel rolls nothing). The name replaces THE GM in "Directed by", on every screen.
- The credits now open with *CREATED BY / ZOMBIEMOUSE (styled like DIRECTED BY), before the room code.
- The delay: half of it was unpacking the song after the click (about 0.4 s), the other half my own head start for the song (1.5 s after a 1.2 s fade-in). The GM's warning now unpacks the song ahead of time, and *the head start is 0.7 s after a 0.6 s fade-in. The song still always starts before anything scrolls. A player's phone still unpacks the song when the credits arrive.
- *The glitch characters start at a tenth as many and build up (faster towards the end) to the full amount when the room code comes up.
- Tested in Explore Features: the song heard 0.3 s after Roll credits (was 0.65 s), Created by Zombiemouse first seen at 0.8 s at full fade-in, the room code at 4.2 s; glitch characters on screen per second: 0, 0, 3, 7, 18, 22 (full). The preview has a GM's name box.

## 2026-12-17: Credits reordered; Vector created by Zombiemouse (j.keech); Highest Damage

Jason: "1 - Remove created by Zombiemouse 2 - Just before the 26letterpublishing logo, add "Vector: Escape the Network created by Zombiemouse (j.keech)" 3 -After the 26letterpublishing add "thanks for playing" (without -Zombiemouse) 4 - Move the Directed by (gm) to the beginning of the credits. 5 - move the room code to just before the game stats portion. 6 - Add a new stat "highest damage achieved" which remembers the highest damage applied through the whole campaign, and who delt it. So in credits it would show Highest Damage: 99999 by (character name)"

- The order now: Directed by (the GM's name), The Cast, Also Starring (NPCs), the room code, Campaign Record, Vector: Escape the Network / created by Zombiemouse (j.keech), Presented by 26 Letter Publishing, Thanks for playing.
- *"VECTOR: ESCAPE THE NETWORK" on its own line, then "CREATED BY" / "ZOMBIEMOUSE (J.KEECH)" set like Directed by, in capitals like the other credits; ZOMBIEMOUSE keeps the title-screen glitch it had on the old last line. It's its own credit just before Presented by (so the logo still sits under PRESENTED BY).
- Highest Damage: the GM's fight screen keeps the campaign's biggest single hit and who dealt it, on the GM's computer per room (engine/topdamage.js). It goes in campaign files and moves with the room. In the Campaign Record: "HIGHEST DAMAGE 99999 by NAME"; not shown until a hit has landed. *Every hit counts, NPCs' too; a tie keeps the first.
- *The glitch characters now reach their full amount when the credit after Directed by comes up (the room code was the first credit when Jason asked for that; it's further down now).
- Tested: in the Newbie Room's fight, hits of 37 (Robin), 12 (Robin), 52 (OP Johnson) left "52 by OP Johnson"; the credits showed the new order with that line. Campaign file round trip in the tests.

## 2026-12-17: Highest Damage is PCs only; Zombiemouse line matches; a wide gap before Thanks for playing

Jason: "I don't like the idea if NPCs holding the highest damage record. Make it PC exclusive. The text "Zombiemouse jkeech should be the same font and size of the text "created by" Theres hardly any gap at all between the 26letterpublishing logo and thanks for playing. (see screenshot). make it a much much wider gap"

- Highest Damage only counts hits by PCs.
- "ZOMBIEMOUSE (J.KEECH)" is now set exactly like "CREATED BY" above it (same font, size, spacing and colour), still on its own line.
- *The gap before Thanks for playing is 70% of the screen's height (568 px on a phone, was 90 px). The logo and the drop still land at the same song times (checked on a phone-sized screen: no speed-up needed).

## Stream overlay: 1 to 6 players, logo and design (2026-12-18)
- Jason: the GM picks 1 to 6 players and the layout adjusts; 6 is two columns of 3; 1 or 2 players get larger windows.
  The VECTOR logo goes above the GM's camera, design elements and the title screen's glitch characters in the green.
- Jason: players don't have to be on camera; the GM switches each one between their camera and their Network ID picture.
- Settings › Stream overlay has both; an open overlay changes at once. Saved on the GM's computer.
- Claude Code's picks (*not yet confirmed by Jason): 4 players and Camera to start; 3 players is one column; 5 is two
  rows of 2 and one centred; the map's hexes, corner brackets and edge marks as the design; a line from each name plate
  to the fight that lights up during that player's roll; title-screen status lines under the GM; about three glitch
  characters a second; the logo flickers every 11 s.

## Stream overlay: skill checks, Attributes, cards and more (2026-12-18)
- Jason: Attribute ratings by the players' windows, achievements and cards over them, "Skill checks should definitely show",
  "If the difficulty is secret it should only show the result", then "Make everything we discussed so far, including all your suggestions."
- Built: skill checks (a party check rolls in every window at once); HP marks and revealed Attributes on the plates (the one
  being rolled lights up); cards over the window for about 5 s; a glow on whoever the fight waits on; critical hits and new
  highest damage; death saves; the party with their Class pictures between fights. Each has a switch in Settings › Stream overlay.
- Secret Difficulty: a switch on Quick Check and Prompt a check. While it's on, players and the stream see the dice, the total
  and SUCCESS!/FAILURE, never the number. An open roll (Difficulty 0) shows only the total on the stream.
- Never on the stream: messages, notes, items, Yomi, a Network task's words, Insight on dealers, Null and its Abilities.
- Claude Code's picks (*not yet confirmed by Jason): Secret Difficulty covers every check sent while it's on (script and
  Keywords too) and hides the number from the player as well; self-checks start off; NEW ACHIEVEMENT shows the Karma but not
  the task; items stay off; the amber glow; a first-ever hit isn't called a new highest damage; DECEASED stays over the window.
- The windows for 2 to 6 players moved a little to fit the taller plates (3 players: also slightly smaller).

## NEW RECORD! in the game (2026-12-19)
- Jason, on the stream's "new highest damage" pop-up: "Have it show in the game too, but label it "new record!" instead".
- When a PC's hit beats the campaign's highest damage, NEW RECORD! stamps over the number in the damage show on every screen
  (the GM marks the damage event with `record`, which travels to the phones); the stream's pop-up says the same.
- Claude Code's picks (*not yet confirmed by Jason): gold lettering, dropped in once the final number lands, with the short
  two-note chime; a Drone's automatic shot (no damage show) gets it as a map callout; a campaign's first hit isn't a record.

## Stream overlay: Attributes are pills over the window (2026-12-19)
- Jason: "Instead of attribute ratings under the screen, i want them very small in a single vertical column overtop the players
  screen itself." Each reads like STR09 in a pill of that Attribute's colour with black letters; room for 9, NUL at the bottom
  once it's unlocked (black pill, white letters); small enough to see the screen between the pills.
- Jason (same day): "the vertical column of pills should be on the right side of the screen".
- So an unlocked Null's rating now shows on the stream. Its card and its checks still don't.
- Claude Code's picks (*not yet confirmed by Jason): only revealed Attributes show, stacked from the
  top; the one being rolled grows a little and flashes; the pills are a third bigger in the large 1- and 2-player windows; the
  name plates are shorter, and the cameras stay exactly where they were.

## Stream overlay: the fight screen starts at the turn ring, with bigger combat text (2026-12-19)
- Jason: "The center display can be cropped so the word vector is no longer showing and the turn puck is at the top. The extra
  space at the bottom can be used for more combat data. For the stream, enlarge the font size of the combat data."
- Stream only (STREAM_CSS in stream-overlay.html); phones and the GM's screen are unchanged. The WAITING line that shares the
  VECTOR spot goes too: the box under the map and the glow already say who is deciding.
- Claude Code's picks (*not yet confirmed by Jason): the combat text is 40% bigger; the running action's stopwatch is drawn
  smaller so the history keeps its room; buttons in that box are hidden on the stream.
- Jason (same day), on the changing lines under the G.M.: "Add the extra lines" (the other menu screens' status lines too).

## 2026-12-20: GM Handbook, chapter order and the year
- Jason approved the 18-chapter order (GM screens first) on 2026-12-19; it is in `../_Vector GM Handbook/Vector GM Handbook outline.docx`.
- Jason: "Keep 2081." Derek's Story keeps its printed date (April 17, 2081). Jason (same day) also dropped the old
  "the book never prints the year" rule: any chapter may print it.
- Same day: Derek's Story moves to the end of the book. New chapters (and each of the story's six parts) start on a left-side page.

## 2026-12-20: Campaign files keep NPC details
Jason: "Yes, fix the campaign file bug". Loading a campaign file kept only an NPC’s name, icon, color, Rating and Skill level. It now also keeps Race, Poise, Threshold, weapon, armor and clothing, and the damage modifiers (`cleanNpc` in engine/npcs.js). Files saved before the fix already held these details, so they load whole too.

## 2026-12-20: Street Thug starts at Threshold 1
Jason: "Just for the Street Thug, let's reduce their default threshold to 1." The built-in Street Thug (`DEFAULT_NPCS` in
engine/npcs.js) now has `threshold: 1` (it was automatic, 4). OP Johnson and the Network Enforcer are unchanged. A GM's saved
NPC library keeps whatever it already holds; only libraries made fresh start with the new number.

## 2026-12-20: The play clock runs at the fight's speed
Jason: "When combat pauses time (while a players combat window is counting down) and when time is slowed down (command
window expires, time-slow effects) the in-game clock should match that speed." During a fight the play clock is held and
the fight's own seconds are added instead (`followFight` in engine/playclock.js, called from main.js once a second): it
stands still while a Command Window counts down, the fight is paused, dice are rolling or a death card waits, and creeps
at 0.2x (Slow Panic 0.1x) after a window runs out. When the fight ends the clock runs in real time again.
- Claude Code's picks (*not yet confirmed by Jason): the playtest Combat clock speed (2x-10x) does not speed up the play
  clock; a GM who stopped the clock before the fight keeps it stopped (nothing is added).

## 2026-12-20: Explore Features is hidden
Jason: "I think it's time to hide the Explore Features option. There are two ways to unlock it. The first is the Konami
Code, typed on a keyboard. Do not mention this one. The second is by tapping on the title "Vector" to spell out the word
"Covert". This will be mentioned in the GM handbook... It is not intended for players." Built in `ui/secretexplore.js`
(title screen only; works on the pixel logo and the vector logo). Never mention the Konami code in player or GM text.
- Claude Code's picks (*not yet confirmed by Jason): the unlock is remembered in that browser; doing either again hides
  it again; a speller who pauses more than 4 seconds between taps starts over; a soft swell plays when it opens.

## Turn Puck (2026-12-20)
Jason: the round display at the top of the fight screen is officially the "Turn Puck". Don't call it the Decision ring, turn ring, tactical ring or decision puck in anything players or GMs read. The "Decision meter" (a fighter's slice filling) and the colored ring around a token on the map keep their names.

## 4-hour rest: 5 Core marks (2026-12-20)
Jason: "Let's update the 4 hour rest restore to '5 Core marks' instead of how it works currently." A 4-hour rest restores all Exertion and up to 5 Core marks. It no longer heals Stability, even when fewer than 5 Core are missing. The 1, 6 and 8 hour rests are unchanged (engine/rest.js).

## Black Market outcome "Ghost" is now "No-show" (2026-12-20)
Jason: "Ghost" is too close to Ghostwalker. The outcome where nobody comes and the Yomi is gone is called **No-show** wherever a GM reads it (the Inbox order menu, the GM Handbook). The code still uses the id `ghost`, so saved orders keep working. Ghost Eyes, Ghostwalker and the Ghost Key item keep their names.

## Leaked Script: the GM knows who, not what (2026-12-20)
Jason: the GM should be told that a PC hacked into the script, but not what they got. The Inbox now says "Alert! Kai has hacked into your script! They were able to see portions of it, but you can't tell what they saw!" and counts as unread. *The chapter's name and the count of readable words are gone from it. Read Receipts keeps its quiet line.

## OP Johnson is maxed out (2026-12-20)
Jason: OP Johnson is "almost a 'joke' character that's way too strong", not a default enemy. "Max out OP Johnson whenever he is mentioned." The built-in one (`DEFAULT_NPCS`) is now Rating 16 and Skill level 6 in everything, and comes last in the list, after the Street Thug and the Network Enforcer. As with the Street Thug, a GM's saved NPC library keeps what it already holds. In Explore Features the Rating 1 opponent is no longer OP Johnson; Jason asked for another name: *Jimmy Doe, to go with John and Jane Doe.

## Milestone rewards: choose later, but in order (2026-12-20)
- Jason: the Milestone window gets an X with "choose later" in very small text at its top right. (Before this only the Escape key closed it, so a phone couldn't.) The reward waits on the home screen until it's chosen.
- Jason: "Players must choose milestones in the order they are received. They can't skip ahead." Only the oldest waiting reward ever opens; a new award opens that one again, and the next follows once it's chosen. The GM's computer refuses a pick or a Free Reroll on any later one. Milestones a player gets alone count in the same order. *The card and the home screen say how many more are waiting.

## Drone Shepherd: +1 Drone every Milestone (2026-12-20)
Jason: "75 Milestones is way too many. Let's allow +1 Drone each Milestone, up to INT." It was every 5th Milestone. The limit is unchanged (INT Rating; Flock+ ×1.25): raising INT every Milestone gives 16 Drones at Milestone 16. As before, a Shepherd already at the limit doesn't get that Milestone's Drone, and it isn't kept for later; only the party's Milestones count, not personal ones.
The +1 DRONE! card now ends with "Raise INT to get more Drones." (left off at INT 16).

## Extra Stability for NPCs (2026-12-20)
Jason: "make it possible for NPCs to have more Stability, in the same way that armor adds it... like adding a third type of armor value", for boss fights: against a 9999 Threshold nobody gets anywhere, but with Stability every hit takes at least one mark. "Try to keep it a clean addition, only adding a small option to NPC stats."
- NPC editor: one box, "Extra Stability", under HP Threshold (blank = none; *up to 90, so 100 with the usual 10). Template field `stability`; saved in campaign and encounter files; works mid-fight like the Threshold (lost marks stay lost).
- In a fight (`engine/extrastability.js`): a layer of ○ under all worn armor and over the usual 10. Each mark uses the NPC's HP Threshold; damage above it carries on. *It is HP, not armor: Called Shots, piercing and Shield-skipping attacks still meet it, and breaking it counts as reaching their HP (interrupts, sedation).
- *Shown as plain ○: the Puck counts it in the total, a raised slice shows the next 3 rows of it and then "+40 ○". It breaks with the Stability sound and pace.
- Players, and NPCs without it: nothing changes.

## The "enemy's Threshold" hallucination is gone (2026-12-20)
Jason: players can already see an enemy's Threshold, so a hallucination that reveals it "should be removed". Checked: the fight's history prints "vs T15" to everyone on each hit. #31 is out (the other numbers stay as they were); a phone that had it waiting drops it.
Jason, same day: "Who acts next" (#37) goes too. Everyone can already watch the Decision meters on the Turn Puck.

## Hallucination #73: the jelly screen (2026-12-20, approved 2026-12-21)
Jason: "The app takes a screenshot of its current state. The next time the player tries to tap or interact with the app, whatever they touch warps like a pond of clear jelly, with slow ripples coming from what they tap or drag. The effect gets the most effect by "scribbling" over everything, which would get rid of the hallucination and reveal the true app underneath." Approved on `jelly-preview.html` ("i approve the jelly"). Code: `ui/jelly.js`.
- Unseen until the next touch; that touch pictures the screen. Buttons work again once it's wiped away; about two thirds wiped, the rest slides off by itself.
- *Out of fights only. A fight that starts before anyone touches it puts it off until after; one that starts during it takes it away.
- *It slides off by itself 60 seconds after the first touch, so nobody is ever stuck. Two fingers scribble too (no magnifier meanwhile).
- The screen picture (`ui/screenpicture.js`, shared with the death save's melt) now draws dice symbols, side tabs, one-sided borders and sliders the way they look.
There are 71 hallucinations now.

## Hallucination #74: "hello?" (2026-12-21)
Jason sent a recording: "Its just an audio of me saying "hello?" It would play at any time out of combat. no visuals". The clip is `public/assets/hallucinations/hello.m4a`: the whole 11.5 s recording (Jason, same day: "For the "hello" clip, play the full audio"), a little louder; `helloVoice()` in `ui/hallucinations-extra.js`.
- It plays once, through the Effects volume, only outside fights (*a fight that starts cuts it off); it waits until the game's sound is on (like #63).

## Hallucination #75: the wheel of misfortune (2026-12-21)
Jason: a small question mark fades in at the bottom right for 5 minutes; tapped, "an elaborate gameshow appears called Wheel of Fortune", with "mis" written in above a "v". A creepy cloaked host, a wheel with four icons, tapped to spin. "Whatever the wheel lands on is a real consequence. Gold Gobblet = + 50 Karma / Heart = +3 Reverence / Skull = +1 Death Save difficulty (perminant) / Dagger" (not real). Approved on `misfortune-preview.html` with changes: a clearer "m"; a popup explaining the result, but none for the dagger; the host says "Spin the wheel."; the dagger flies off the wheel and crashes into the phone's glass, then Game Over, a glitch, back to normal.
- "if 5 minutes pass and the wheel question mark isn't pressed, the hallucination is skipped."
- Code: `ui/misfortune.js` (the show), `ui/misfortune-parts.js` (icons, sounds), `engine/misfortune.js` (the prizes; the GM's computer gives them, message `wheel-prize`; a line in the GM's Inbox). The skull is `c.deathSaveHarder`, added to every death save's difficulty.
- *All four are equally likely. *Reverence still stops at 10. *After 60 s untouched the host spins the wheel. *Popups close by themselves after 45 s. *With No flashing on: no strobing, a softer red.
- *Outside fights only. A fight hides the question mark and stops its 5 minutes; a fight that starts during the show ends it: if the wheel hadn't stopped, the question mark is there again after the fight.
There are 73 hallucinations now.

## Hallucination #76: the extra die (2026-12-21)
Jason: "Make it a D12, with a 25% chance to be a D20. When it appears, have it look like the "Nul" dice. Add a funny gremlin laughing sound effect play when its rolled, and introduce the extra die after the other dice havs settled." The laugh is Jason's imp clip. Approved on `extra-die-preview.html`, with its number really counting ("yes i approve it").
- It waits, unseen, for the player's next check rolled on the 3D dice outside a fight (GM checks, self-checks, Insight). Their dice settle, their total shows, then the die joins the pool (best two are kept).
- *Not in fights and not in death saves. *Typed totals (physical dice) and Coin Flips don't use it up. *It never fuses or explodes. *A reroll throws their own dice again and the die comes back with them. *Probability Bend can set it.
- The GM's computer arms it, picks its size and counts it once (`engine/extradie.js`, message `extra-die-arm`); the check in the GM's list says "(Extra die: d12 rolled 9)".
- *The stream overlay doesn't show it, since hallucinations are private: what it added reads "Other".
There are 74 hallucinations now.

## Hallucination #77: "delete your character" (2026-12-21)
Jason: the next time the player leaves the settings menu, a popup in the app's style asks "Are you sure you want to delete your character permanently?" with yes or no. "Regardless of what is pressed, the screen will say, "Now permanently deleting your character forever," as a bar increases slowly with a trash can icon below it." Then the first "tap" screen, the title screen, a glitch, and the app again. Approved on `fakedelete-preview.html` ("i love it"). Code: `ui/fakedelete.js`; armed in `ui/hallucinations.js` (`checkFakeDelete`).
- Nothing real is touched; it's one layer over the app.
- *The bar takes 14 s and stalls. *The title screen glitches after 7 s, or at once when tapped. *A screen nobody answers moves on after 60 s.
- *Outside fights only: closing Settings in a fight doesn't start it (it keeps waiting), and a fight that starts ends it.
There are 75 hallucinations now.

## Hallucination #78: the cheeseburger puck (2026-12-21)
Jason: after the character tabs are opened and closed, "the turn puck will look like a cheeseburger in the shape of the puck. And if you tap on the cheeseburger, it will take a bite out of it. And if you tap it 5 times, the cheeseburger will be eaten and it will go back to normal. Otherwise, if you open up the character tab or something that hides the cheeseburger, it will go back to normal." Then: "Have the cheeseburger already changed before the tab closes". Approved on `burger-preview.html`. Code: `ui/burger.js`; armed in `ui/hallucinations.js` (`checkBurger`).
- Only a picture over the puck; the puck itself is never touched.
- *Outside fights only (it hides the Decision meters): it waits through a fight, and a fight that starts brings the puck back.
There are 76 hallucinations now.

## Hallucinations renumbered into the gaps again (2026-12-21)
Jason: "Renumber the hallucinations so there are no gaps, and give me the total". As on 2026-12-16, the newest ones move into the empty numbers and every other one keeps its number.
- "Delete your character" #77 is now #31, the cheeseburger puck #78 is now #37 (the old #31 and #37 were removed on 2026-12-20). The list runs 1 to 76 with no gaps: 76 hallucinations.

## Hallucination #77: the helpful bullet (2026-12-21)
Claude's idea, picked by Jason ("you made me laugh while reading #3 so i guess that one has to go in!") and approved on `helper-preview.html` ("yes add the helpful bullet to the app"). A cheerful cartoon bullet: "It looks like you're trying to survive! Would you like help?" Every answer gets terrible advice; closed, it says "I'll remember this." and slowly sinks out of view. Code: `ui/helper.js`.
- Nothing real changes, and the app under it keeps working.
- *Ten tips; "No, thanks" is heard as "yes". *Outside fights only, and a fight that starts sends it away. *It leaves by itself after all ten tips, or a minute without an answer.
There are 77 hallucinations now (1 to 77, no gaps).

## One hallucination at a time, waits included (2026-12-21)
Jason: "Double check that with these hallucinations, where there are timed events (like waiting for more drones) that these periods act as "one currently active hallucination" and they don't overlap with other hallucinations. The only hallucination that should be able to overlap is the one where the screen looses all colors for like 8 minutes". (That one is #9, black and white: 2 minutes from the first tap. Its length wasn't changed.)
Before, only what was on screen counted, plus ones running on their own time for up to 3 minutes. Now one is active from its start until all of it is over (`ui/ghostslot.js`; `activeNow` in `ui/hallucinations.js`): its screens, timers, a tap it waits for, a changed screen. So the title showing your name holds the others for its full hour, the shuffled tabs 15 minutes, a fake Inbox message until it's closed.
- *Ones that wait for the player to do something ("the next time you open Settings") show nothing and don't hold up the others. If their moment comes while another is active, they wait for the next one.
- *The wheel's question mark stands still in a fight and gives up its place meanwhile, so fight hallucinations still play.
- *The shared skull fly-by skips a player whose own hallucination is active.
- Not covered: the Reverence glitch (#68). The GM's computer applies it, and that computer doesn't know what's on the player's screen.

## Effects land exactly on the character (2026-12-21)
Jason, on the drones preview: "The drones kind of have the same issue as the scarecrow. They are close to matching the location of the character but its still off slightly".
- Cause: a token's picture strip has several pictures with one showing, and the browser counted the hidden ones, so its "middle" was about 1.5 pictures to the right. `ui/tokenbox.js` now gives the real place, size and facing; the drones, scarecrow (#54), skull (#47) and the huge damage number use it.
- The scarecrow's hit also threw the player's token off its hex (the fall replaced its place on the map). They now fall where they stand.

## Hallucination #78: the drone swarm (2026-12-21)
Jason: "one drone flys by randomly. And then after 3 minutes 3 drones fly by. And then 2 minutes later a swarm of drones fly by and sweep up the players character"; "use the normal drones' buzz"; "yes add the drone swarm to the app" (approved on `droneraid-preview.html`).
- One hallucination from the first drone to the last: the waits hold the others back.
- *One drone brings the character back after 5 seconds and drops them. *The last of the three stops to look around.
- *Outside fights only. A fight sends the drones away and stops their clock (fight hallucinations can play meanwhile); a pass it cut short starts over afterwards.
- *If the character can't be seen (a tab covers the map), the swarm crosses already carrying them.
There are 78 hallucinations now (1 to 78, no gaps).

## Hallucination #79: it gets out of the lens (2026-12-21)
Jason: "It starts off exactly like the magnify zoom spider thing, but instead of the spider skuttleing away, it jumps towards the "camera" and starts to crawl halfway outside of the zoom lens. Then it crawls out of it (larger now) and walks off screen. This hallucination would only occur after the original has occurred previously." Then: "wait only 2 seconds before it leaps. After it leaps have its legs crawl through the zoom lens ... as if its a hole." Approved on `spider-escape-preview.html`: "yes add the escaping spider to the app".
- Only for a character who has found the original (#67) and seen it run off: *hidden but never found doesn't count. The room's copy of the character remembers it (`lensHeadSeen`, also in character files).
- *Found, it doesn't take the original's small step; there's no time for it. *The lens turns dark inside, won't close until it's out, and reopens by itself if it was closed early. *It climbs out toward the side with the most room.
- Like #67: touch screens only, in or out of fights, gone if not found within 20 minutes of play.
There are 79 hallucinations now (1 to 79, no gaps).

## Hallucination #80: the claw machine, "Grab your balls!" (2026-12-21)
Jason: "the claw grabs ability balls in their current pool. The player gets 3 chances, with a 25% chance of success each time. increase or decrease this chance by 5-10% depending on skill. If a ball is obtained, the player actually gets the new ability! This game is triggered by the same question mark in the bottom right corner as the wheel of misfortune game." Title screen: "Grab your balls!", similar to the wheel's. Approved on `claw-preview.html`: "yes add the claw machine to the app".
- Odds, never shown to the player ("Don't show the odds"). *"Skill" is how well the claw is centred on the ball: +10, +5, 0, -5, -10 points. By try, after several rounds with Jason: -10, +10, +35 points. Fair aim is 15%, 35%, 60%; dead center 25%, 45%, 70%; way off 5%, 25%, 50%.
- "Once the claw starts moving from pushing the stick, start a 20 second timer. Once its up the claw goes down automatically with a -5% penalty. Show the timer somewhere." *A stick nobody touches for 60 s starts the timer too.
- No pop-up text ("Remove the "off center" and "it slipped" text", "and other similar txt"); *only the opening "MOVE THE CLAW" line stays.
- The balls are the character's real pool, in proportion (64 at most, at least one of each Ability). *The ball they grab is the Ability they get.
- Code: `ui/clawmachine.js` (the show, three.js + cannon-es like the vending machine), `engine/clawmachine.js` (odds, balls), `engine/clawprize.js` (gives the Ability; the GM's computer does it, message `claw-prize`, a line in the GM's Inbox, only an Ability in their pool). *An unanswered Milestone offering the same Ability gets another in its place. *The stream overlay shows the new Ability like a Milestone's.
- *Outside fights only, like the wheel: a fight hides the question mark and stops its 5 minutes; one that starts during the game ends it, and the question mark is back after the fight unless a ball was already won. *The Ability card closes by itself after 45 s.
- Physics must move in equal steps (`STEP`): uneven phone frames threw the pile out of the machine.
There are 80 hallucinations now (1 to 80, no gaps).

## An ignored question mark comes back (2026-12-21)
Jason: "Id like for if the question marks are missed from the 5 minute period, the hallucination goes back into the queue 3 times until clicked or ignored 3 times". For the wheel (#75) and the claw machine (#80); replaces "the hallucination is skipped".
- Untapped for its 5 minutes, it goes to the back of that player's queue. Tapped once, it's done; ignored 3 times (3 showings in all), it's done until it's picked again in a later round, with 3 new chances.
- *At least 40 s pass before it shows again (5 s in the Newbie Room), and like the rest of the queue it waits for a touch if the player has been away 3 minutes. *The GM's Inbox reports the question mark only the first time.
- The count is kept on the phone (`clock.ignored`, `markIgnored` in engine/hallucinations.js), so closing the app between showings doesn't reset it.

## Hallucination #81: "You feel the cosmos!" (2026-12-21)
Jason: "it requires a character to have at least 6 Insight unlocks. Next time that character gets a Milestone reward that doesn't include a real insight card, they get a fake one called Insight Unlocked: You feel the cosmos! Its a hallucination that ads WAY too much information all over the screen. Made up stuff, some could be real. It affects every tab. The screen is absolutely overwhelming. Lasts 3 full minutes before glitching with the gremlin laugh and returning to normal." Approved on the cosmos previews: "add it to the app".
- The card: "I want the brain to pulseate and grow until it breaks the box. While that happens text shows up that says you unlocked 3 new info boxes! The number 3 gets bigger as the brain grows. up to 9,999". *A normal-looking card for 2 s, 8 s of growing; Got it only sets it off sooner. *It isn't kept in the Inbox's Tutorial Notifications.
- Popups: none for 10 s, 3 by 1:00, 8 by 2:00, half by 2:30, the rest by 2:50 (Jason). *How many "all" is depends on the screen, about 43 on a phone.
- "The new information in the tabs should be expanded": *11 to 17 made-up pieces in every tab, 5 by 1:00, 10 by 2:00, all by 2:30; from then on the tab never ends. Lines to tap that open more.
- Picked from the queue like any other, it waits there (kept on the phone) until its Milestone. *Only Milestones awarded after it was picked count; every kind does (party, personal, Superior Reverence). It plays once the waiting rewards are chosen or put off, ahead of anything else in the queue. In Explore Features it plays at once.
- *Outside fights only. A fight before the card shows puts it off until after the fight; one that starts during it ends it.
- *No flashing: no shaking, flash or flying pieces.
- An exception to "show only real game data": everything it adds is made up, over the player's own screen. The real buttons keep working under it.
- Code: `ui/cosmos.js` (the 3 minutes), `ui/cosmos-tabs.js` (inside the sheet), `ui/cosmos-card.js` (the card), `watchMilestone` in engine/hallucinations.js, `playCosmos` in ui/hallucinations.js.
There are 81 hallucinations now (1 to 81, no gaps).

## Hallucination #82: Player 2 (2026-12-21)
Jason: "Are you aware of the video game Katamari? What if we did a parody of it? A little man rolls a ball that pickd up the app as he rolls. Then a parody of the King of the Cosmos awards the little man and there's a mini celebration." Then: "Do not let the player steer. It should feel like someone else took over their game." and "Id like the king of the Cosmos to have a "pill" shaped head similar to the video game. That is the onlt change". Approved on the Player 2 previews: "add it to the app".
- A parody: *our own characters (Gary, in a traffic-cone hat; the King of Everything Else, with a crown of dice and a moustache of two arrows), drawings and music. Nothing comes from the real game.
- *"PLAYER 2 PRESSED START"; Gary rolls up the screen, opens the player's character sheet himself and rolls that up too, then the background; the King judges the ball (3 mm to 9.4 km) and gives him the Smallest Trophy in the Cosmos; the ball becomes a star and everything drops back. About 95 s.
- *A tap does nothing but get an answer ("PLAYER 1 IS NOT PLAYING RIGHT NOW"); the King counts the taps.
- Only a picture of the screen is rolled up. Nothing on the sheet changes; it's really opened, then closed.
- *Outside fights, on a bare screen (nothing open). A fight or a GM's check ends it at once, and the player has their screen back; unlock cards wait until it's over.
- *No flashing: no shaking, less confetti.
- Code: `ui/rollup.js` (all of it), `playGary` in ui/hallucinations.js.
There are 82 hallucinations now (1 to 82, no gaps).

## Hallucination #83: the black cat (2026-12-21)
Jason: "Let's do a quick cute one.  A black cat comes on screen (view from above) and starts knocking things off of the map.  Ill let you decide more details, like petting the cat, etc". Then: more frames when the cat looks up; "if the cat is pet 4 times it runs away"; "Remove the text that shows up."; the puck falls along its own outline. Approved on preview 4: "add it to the app".
- *He walks past twice in exactly the same way (deja vu), then knocks up to 5 things off the map (characters, crates, Drones; hexes if there aren't enough), last of all the Turn Puck. Then a nap, and he leaves and everything pops back. About 85 s.
- Every touch is a pet; the 4th makes him run. *One long pet (7 s) puts him to sleep. *A tap on the map: he pounces on it.
- *Opening something, scrolling, any popup or a GM's check scares him off; a fight ends it at once.
- *Outside fights, with nothing open and the map in view. Nothing in the game changes; the rest of the screen works as always. *No flashing: no glitch between the two walks.
- No words. The only letters are the z's while he sleeps.
There are 83 hallucinations now (1 to 83, no gaps).

## Hallucinations make way for dice and fights (2026-12-21)
Jason: "Please check the remaining hallucinations for potential issues with dice prompts, opening tabs, and potential overlapping." I played 80 of the 83 and reported; Jason: "yes please fix and push".
- None starts while a dice window is open or dice are rolling. *Nor during a story video, the end credits or a death save.
- A GM's check or a dice window that opens ends at once whatever covers the screen: #2, #4, #7, #10, #22, #31, #38, #42, #44, #46, #48, #50, #52, #61, #62, #70, #71, #72, #73, #75, #77, #80. The blue screen (#24) stays: covering your turn is its point.
- A fight that starts clears the out-of-fight ones still up: #2, #4, #7, #10, #38, #42, #44, #46, #48, #61, #62; #21 and #40 also close Cart Mart if they opened it.
- *One cut short isn't played again, except the wheel (#75) and the claw machine (#80) before they were over: their question mark comes back.

## "Drop a task now" works with the example words (2026-12-21)
Jason: "Shouldn't the default twenty campaign words work as well?" Yes: since 12-05 blank word boxes use the grey examples and "Drop a task now always works", but the button stayed greyed out until all 20 were filled in. Fixed: it always works. *The note under it now says each player has a 50% chance every 5 minutes (it still said "one player").

## Police scanner, hallucination #84 (2026-12-21)
Jason: a royalty-free police scanner recording starts at a random time and keeps playing until combat begins or
Settings opens; then it stops after 4 seconds with a static glitch. "I'd like it to play quite a long time until the
player clicks settings." Jason's file: "Police Radio Chatter Extended" (13.5 min). Approved on scanner-preview.html
("Add it").
- `ui/scanner.js`; audio in `assets/hallucinations/scanner/01-09.m4a` (90 s each, mono AAC 32k, 3.3 MB in all).
  *Pieces, not one file: the whole recording decoded would take about 150 MB on a phone; only two are held at once.
- *Starts at a random point in the recording and goes on into the next piece (after the 9th, the 1st again).
- Out of fights only (fight: "out"). It holds the one-hallucination slot until it ends, like the others.
- *Dice windows and GM checks don't stop it (it covers nothing). Through Master and Effects volume.
- *Reloading the page ends it.

## Colorblind Options (2026-12-21)
Jason: "I have a friend who is red/green colorblind. Can we add a setting in the PC side to alter colors for him?"
Then: "Change it to 'Colorblind Options' and instead of on/off try to look online for what common correction methods
use. Give at least 4 options, and show 8 colored dots instead of the description." Approved on
colorblind-preview.html ("Go ahead and add them now. After playtesting I'll ask him if they helped.").
- Settings (duel.html), under Dice colors: **Colorblind Options**, 8 dots (STR DEX HTH WIL INT PER CHA REA in the
  picked colors) and a dropdown: Off, Protanopia, Deuteranopia, Tritanopia, *All types. Per device
  (`vector.colorblind`), off by default.
- Games commonly offer Protanopia / Deuteranopia / Tritanopia presets (Overwatch, Life is Strange: True Colors);
  accessibility guidelines prefer per-type colour sets over a whole-screen filter, so that's what this is.
- *Each set was searched so every Attribute (and Null) plus the damage and Exertion dice stay apart for that kind
  of eye, keeping each Attribute's usual hue where it could ("All types" works for all three, a bit less apart).
- It changes the Attribute colours everywhere (text, cards, Skills, dice with Dice colors on) and the damage and
  Exertion dice. Null's dice stay "negative". Nothing else (tabs, gold buttons) changes.
- Code: `ui/attrcolors.js` (`COLORBLIND_SETS`, `setColorblind`, `DIE_COLORS`; `ATTRIBUTE_COLORS` is swapped in
  place), `ui/dicecolors.js` reads `DIE_COLORS`.

## Corporate Soldier replaces OP Johnson in the main game (2026-12-21)
Jason: "OP Johnson belongs in Explore Features, but not the main game. He's a joke character. Instead of having him show up, change the third default NPC to 'Corporate Soldier' and have Every Attribute at 10, and Every skill at 3."
- The third built-in NPC (`DEFAULT_NPCS`) is now the Corporate Soldier: Rating 10, Skill level 3 in everything. *Icon Combat-Specialist (OP Johnson's), *ATB color slate gray #64748b.
- OP Johnson (Rating 16, Skill 6) is `OP_JOHNSON` in engine/npcs.js. He shows only in Explore Features' add-a-fighter list, never in encounters, practice or the GM's NPC library.
- A GM's saved NPC library or campaign file that still holds OP Johnson gets the Corporate Soldier in his place (`retireOpJohnson`); if it already has one, OP Johnson is just dropped.

## Ally NPCs (2026-12-21)
Jason: "Spaceship Architect uses a checkbox to notate an ally NPC... Please create a small checkbox for NPCs that ally them with the players. You can probably guess how that would change things logically." (He asked for it directly, so there was no separate preview.)
- The NPC editor has an **Ally** checkbox under the name ("fights on the players' side"), and so does the Quick NPC card. It is saved with the NPC (`ally: true`; library, campaign files and encounter files keep it).
- An ally is still an NPC: the GM plays it from the GM view, with no Command Window limit, no Reverence, no death saves and NPC Poise. Only its side changes: `fightSide()` in engine/rules.js says "pc" for PCs and allies. Everything that asks "friend or foe?" (`isEnemy`: targeting order, Drones, First Aid, Marker Spotter tags, ability targets) treats it as one of the party.
- Winning: the party side wins when every enemy is down, even if only the ally is left standing. Free-for-all ignores the checkbox (everyone fights everyone).
- It starts on the party's side of the map, gets the party's green ring rim, and is labelled "Ally" (green tag) in the NPC library and Encounter tab, and "Ally NPC" on the setup cards, the ring caption and the sheet title.
- *Mine: the green tag and the wording "fights on the players' side". Spaceship Architect's smiley badge was not copied.

## Stop Combat turns into Back to Lobby (2026-12-21)
Jason: "I'm still a little confused why we need the two buttons. Would it work the same if 'Back to Lobby' appears only after 'Stop Combat' was pressed?" Then: "Would the 'stop combat' button text change to 'back to lobby?'" — "Yes".
- End Combat is renamed **Stop Combat**. It asks first, as a warning (Cancel is the green, focused button): "Nobody can act after this, so nobody can loot a body, give First Aid or carry anyone. Then Back to Lobby saves the fight to every character."
- While a fight runs there is no Back to Lobby: the fight goes on after a win so the winners can loot, give First Aid and carry people, and Stop Combat glows once one side has won.
- Once stopped, the same spot holds **Back to Lobby** (glowing), next to Reset Combat. Before Begin Combat, an encounter's setup screen still offers Back to Lobby (plain), so a GM can leave without fighting.
- Explore Features has no lobby: after Stop Combat it shows only Reset Combat.
- *Mine: the popup's wording and the glow on Stop Combat after a win.

## Reset Combat undoes deaths (2026-12-21)
Jason: "I think resetting combat should restore everything to it's original state... if the GM accidently put in an NPC with too much damage and one shot a PC... they reset combat and removed the overpowered NPC... the PC isn't dead anymore."
- Reset Combat clears DECEASED from anyone who died in that fight (Instant death or a failed death save), and puts their death save count back to what it was when the fight began (each save makes the next one harder).
- A death only sticks once the GM presses Back to Lobby, which writes it to the character.

## Hallucination #85: the stressful turn (2026-12-21)
Jason: "The table is sick of waiting for you to act" (approved on hurryup-preview.html: "Sound works, add it").
- After the player's next action, a quiet "It's about time." at the end of the turn line. On their next turn: +2 s the Command Window timer goes huge with HURRY UP; +4 s very loud ticking and "CHOOSE SOMETHING ALREADY!" plus nagging all over; +9 s red arrows at the action buttons, the timer flashes and grows. Nothing covers the buttons or catches a touch. When the turn ends, it all shrinks away and "Finally!".
- The GM's pause fades it out; resume brings it back at once. Nothing real changes.
- Red arrows as Jason asked (red is otherwise kept for pauses).
- *Mine: the nag lines, every sound (made in code), "TIME'S UP" on the timer once the window has run out, and "Finally!" also when the turn is lost to the clock.

## Two-tap buttons say "Confirm" (2026-12-21)
Jason: "Any button that requires two taps like that should have the text change to 'confirm' and the button should rainbow pulsate."
- Actions done by tapping the same button twice (Prone, Stand Up, Draw, Reload, Carry Body, Put Down, Loot, First Aid, Guard Up, Set Up Tripod, Enter/Exit Mech, Double or Nothing, Critical Mass, and any new one that works this way), and Hold: once tapped, the button reads "Confirm" with the action's name below, and pulses through rainbow colours (magenta in place of red). Hints say "Tap Confirm".
- Actions that open a window or wait for a hex on the first tap are unchanged (`FIRST_TAP_ACTS` in main.js).

## No triangles above map objects (2026-12-21)
Jason: "Can you also remove the yellow arrows on the objects, like crates and barrels? i don't see those as needed."
- The orange △ markers above cars, barrels, crates and the rest are no longer drawn. Objects still have their Triangles and break the same way; the green height bars stay.

## Throw Object (2026-12-21)
Jason: "Let's make a very simple "throw" action for chairs and crates only. If a character is on the same hex as one of those objects, they can throw it on a nearby hex. Characters that get objects thrown at them cannot dodge. The damage would be : Chair: 1D10. Crate: 2D12. After an object is thrown it is removed from the map." Then: "Actually let's allow propane tanks to be thrown as well, but they only deal 1D8 damage, and they are NOT removed from the map."
- A fighter standing on a Chair, Crate or Propane Tank gets a "Throw Chair / Crate / Propane Tank" button. They tap it, then tap a hex. When it lands, everyone on that hex takes one roll (Chair 1d10, Crate 2d12, Propane Tank 1d8). There's no To-Hit and no Dodge. A Chair or Crate leaves the map; a Propane Tank lands on that hex and stays. Reset Combat puts them all back where the GM placed them. Code: `engine/objectcombat.js` (`THROW_OBJECT_RULES`).
- Range (Jason, same day: "Crates are limited to 1 hex. Chairs and Propane tanks can be thrown further based off of STR+BRAWN/5 rounded up. So if your STR was 4 and your Brawn was 2, you could throw a Propane tank or chair two hexes."): a Crate 1 hex; a Chair or Propane Tank ⌈(STR + Brawn) ÷ 5⌉ hexes. *It must land on a hex they can see (not their own).
- *It needs a free hand. They can't throw while prone or inside a Mech.
- *Timing is the same as Throw Grenade (1.5 / 0.5 / 1.5 s before stats).
- *Damage is the dice only, with no Attribute multiplier, like exploding objects. The target's phase multiplier still applies.
- *A Propane Tank can't be thrown onto a hex that already has an object. 1d8 can't break its △35, so it never explodes from the throw.
- No Poise (Jason, same day: "Throwing objects prevents those hits from using Poise points. If you're hit with a chair, your action is always interrupted!"): anyone hit in Preparation or Execution is always interrupted, even when armor takes all the damage. The phase multiplier can't be cancelled either.
- *The thrower is never hit by their own throw. Nothing on the target hex is damaged except the people standing there.

## Five categories of hallucinations (2026-12-22)
Jason: "i want to make sure that some of these hallucinations can "play" even when the app hasn't been interacted with for a while." Then the categories, in Jason's words, and "Go ahead and label the hallucinations with these categories and push" (to the lists below):
- **Free**: "plays shortly after its drawn from the pool". #2 #3 #5 #9 #13 #14 #39 #41 #50 #51 #56 #59 #63 #65 #66 #70 #74 #78 #83 #84.
- **Triggered**: "Needs a condition to be met to trigger (ie when the settings menu is exited, or "during combat")". #22-#28 #31 #37 #43 #47 #54 #55 #60 #64 #68 #72 #76 #81 #85.
- **Waits**: "Will not play/display if the app hasn't been interacted with for a while. Once it detects a tap it will wait a short period and trigger." #4 #6 #7 #8 #10 #11 #12 #17 #35 #38 #42 #44 #45 #46 #61 #62 #69 #71 #75 #77 #80 #82 (Gary: "lets have gary wait until there is activity").
- **Wake**: "activates when the app hasn't been interacted with for a while and triggers immediately upon waking up." #21 #48 #49 #52 #73.
- **Change**: "trigger right away but wont immediately show themselves until the player clicks something (like their inbox)." #1 #15 #16 #18 #19 #20 #29 #30 #32 #33 #34 #36 #40 #53 #57 #58 #67 #79.
Details:
- "A while" is 3 minutes with no touch, out of a fight; the short wait is 5 s after the touch that ends it (both sent to Jason with the lists). The app's own scrolling no longer counts as a touch.
- Change: they no longer open a screen by themselves. One that's hidden doesn't hold up the others; several can be hidden at once; one shows per visit. *Only as the player gets to the screen: if they're already there when it's drawn, it waits for the next visit. The GM's Inbox line comes when it's found. A reload doesn't lose them.
- *#1 and #67/#79 used to give up unseen (after 3 hours / 20 minutes); now they stay until they're found. The two heads never hide at the same time.
- While away, Free ones go before Wake ones*, which then stay until the touch.
- The bugs (#56, #65, #66) are Free and come once each.
- The phone's screen stays on while Vector is showing, for a player with Ghost Eyes in a real room (ui/stayawake.js, the browser's Wake Lock; https only; asked again every 30 s if refused*). The player can still lock it.
- The category shows in Explore Features › Animations, next to each one.
- Code: `KINDS` in engine/hallucinations.js (a test checks every hallucination is in exactly one).

## Hallucination #86: ants (2026-12-22)
Jason: "Ants. Tiny ants. At first one then 3 then dozens. They are small enough that its difficult to tell they have a walking animation." "this would be a free animation, and tapping one kills it". "randomize their sizes from x2 to x.5". Approved on ants-preview.html: "push it".
- Free. *In and out of fights, like the other bugs.
- One ant crosses the screen, then three on the same trail, then 60* walking it both ways. *Some stray; two that meet may stop for a moment. *Silent.
- A tap kills the nearest ant within 22 px*, never more than one; *a smudge stays 6 s; *ants within 70 px run. *The tap still reaches the game underneath.
- About 6.5 px long* (3 to 13 with the random sizes). *On a big computer screen they walk faster, so it lasts about as long as on a phone.

## Hallucination #87: Vector: Escape the Network (2026-12-22)
Jason: "It would trigger at the start if a new session. Vector: The side scrolling video game. A Super Meat Boy inspired game where you are trying to get a Karma point. You need to avoid cameras and drones. There is one level and you get 3 tries. If you win you get 3 karma per remaing life you have. The controls are simple (left/right/jump) and are on screen to use. Theres a time limit of 60 seconds. If time runs out or all three lives are gone the app glitches and returns to the normal app." Approved on escape-preview.html: "add it".
- Triggered. Out of fights. The prizes are real; the GM's computer gives them and the Inbox says so.
- 3 Karma per life left, +3 on the first try: 12, 6 or 3.
- Four secret pockets: +2, +2, +6 Yomi, and a personal Milestone above the Karma. A token taken is gone from the level after a death and is kept even if all three lives are lost.
- After a win: "You escaped the network!" and an animated Karma award.
- *It's drawn from the pool like any other, then waits for the next Begin Session; it isn't at every session start. *It goes ahead of the line, 3 s after the session's Lore Video.
- *The title screen stays until the player taps; it can't be skipped. A fight, a GM's check or a dice window closes the game at once. *It comes back afterwards with the lives, time and pockets it had; the try that was cut short starts over and costs no life. *A reload brings it back too.
- *Award cards (the Milestone's too) and Lore Videos wait until the game is over.
- *In the Newbie Room and Explore Features it plays at once.

## Hallucinations #88 and #89: 096 (2026-12-22)
Jason: "a player sees 096 as thier profile pic. Its crying quietly in their tab. When they view it, it screams and runs away. The text 096 is coming... shows up. Next session, #1 activites. The game tells you to run from [096]. You hear it running around the maze. There is no escape. 096 will always kill the player, but a high score will display for how long you survived." Then: "Avoid using the scp icon. Use a network themed parody." After trying 096-preview.html: a quieter scream in part 1, and it runs away inside the picture box. "push everything".
- #88 is a Change one: very quiet crying in the main menu, louder with the sheet open, loudest on the Network tab. 2 seconds after the picture is on screen it screams and runs off inside the picture; the real picture comes back.
- #89, the maze, is Triggered. *It's never drawn from the pool: it comes at the next Begin Session after #88 was found, 3 s after the session's Lore Video.
- Faster and faster; the gun does nothing; the Network's eye freezes it for 1 second; the leaderboard is made up and the player lands in the hundreds.
- *Up to 5 Karma in the maze, real, paid as each is picked up. *Being caught costs the character nothing. *The gun has 6 shots. *It wakes after 6 seconds. *The GM's Inbox gets the time and the place.
- *A fight, a GM's check, a dice window or a reload closes the maze; it comes back from the start, without the Karma already taken.
- *If Escape the Network is waiting for the same session, that goes first and the maze waits for the session after.
- *The crying stops in fights, during dice, cards and popups, and while another hallucination plays; the longer nobody looks, the longer the pauses.
- Never the word SCP or its icon, in the game or its files.

## Elaborate hallucinations (2026-12-22)
Jason: "75, 80, 82, 87, 88/89, 42, and 69 are elaborate. Prevent those from showing before session 3 and milestone 18".
- Both are needed: the campaign's 3rd session or later, and the player's character has reached Milestone 18. The list: `ELABORATE` in engine/hallucinations.js.
- *Before that they aren't picked at all, so the other 81 fill the turns. One already waiting on a player's phone goes on waiting.
- *#87 and #89 then start at the first Begin Session where both are true (session 3 itself counts).
- *A player's own personal Milestones don't count toward the 18.
- *The skull (#69) flies past the other PCs too, whatever their Milestone.
- *The Newbie Room and Explore Features still play everything.

## Simple, middle and elaborate hallucinations (2026-12-22)
Jason, on my list of simple ones: "all of the fake phone problems should not be considered simple. neither should 71, the cat, or hurry up. Let's make it so non-simple hallucinations require at least 10 milestones or 6 sessions."
- 59 simple (from the start), 21 in the middle (Milestone 10 or session 6, whichever comes first), 8 elaborate (*still session 3 and Milestone 18, both).
- The middle: the fake phone problems (#24, 38, 44, 45, 46, 48, 50, 51, 61, 62, 70, 72), #71, the cat (#83), hurry up (#85), and #31, 54, 73, 77, 78, 79. The list: `MIDDLE` in engine/hallucinations.js.
- *Session 6 counts from its Begin Session. *A player's own personal Milestones don't count. *One already waiting on a phone goes on waiting.
- You feel the cosmos! (#81): "can be left unadjusted". Only its own rule (6 Insight unlocks, then a Milestone).
- **Changed the same day** (Jason: "swap the session requirement for middle and elaborate. thats my mistake"): the middle ones need Milestone 10 or session **3**; the elaborate ones session **6** and Milestone 18. This replaces the session numbers above and in the section before.
- **And again** (Jason: "change the middle and elaborate requirements to either or"): elaborate = session 6 **or** Milestone 18; middle = session 3 or Milestone 10. This is the current rule.
- **Halved** (Jason: "I might have overcompensated with locking off mid and elaborate hallucinations. Lets reduce the milestone and session requirements by half, rounded down."): elaborate = session 3 or Milestone 9; middle = session 1 or Milestone 5. (Hallucinations only come once session 1 has begun, so the middle ones no longer waited at all.)
- Then (Jason: "lets up middle ones to session 2 and elaborate to session 4"): elaborate = session 4 or Milestone 9; middle = session 2 or Milestone 5.
- **The current rule** (Jason: "Let's make middle require 10 milestones and elaborate needs 20"): elaborate = session 4 or Milestone 20; middle = session 2 or Milestone 10. *Still either-or.

## How often hallucinations come, and no repeats between campaigns (2026-12-22)
Jason: "My main goal is that a player who plays two short campaigns as a ghostwalker (5 sessions each, 4 hours a session) isn't going to likely see the same hallucination twice." On 39 in those 40 hours for a player who never raises Null: "Thats way too high". "What if NUL not only determined how often hallucinations occur, but what chance an occurance happens at all?" "Let's have it start at 20% and increase 6%".
- The wait is unchanged (Null 1: 60 minutes, Null 16: 3). When it runs out, a hallucination happens 20% of the time at Null 1, +6% for each point (98% at Null 14, always from 15). When it doesn't, nothing shows and nobody is told, the GM included.
- The phone remembers what it has shown, in every campaign and with every character, and picks at random from the ones shown the least. This replaces "no repeats until 59".
- *It counts when a hallucination shows (a hidden one: when it's found). *The Newbie Room and previews don't count. *New hallucinations added later come first, being the least seen. *What a phone's campaigns already picked before today counts once.
- Another phone or cleared browser data starts over.
- Jason: "Let's add one more rule. Chances of a hallucination showing gets -16%. This percentage goes down by the players NUL each milestone until it reaches zero." *16 points off the chance (Null 1: 20% becomes 4%). Every party Milestone takes the player's Null at that moment off it: gone after 16 Milestones at Null 1, 4 at Null 4. *Personal Milestones don't count. *Ghost Eyes bought later start at -16 then. *A character from before this rule: its Milestones so far count at its Null now. *It goes with the character's file.
- **The current number** (Jason, after seeing 16% and 40% side by side: "let's do 30%"): the penalty starts at **30**, not 16. The rest of the rule is the same. At Null 1 nothing can happen until Milestone 11 (then 1%, 2%...; the full 20% from Milestone 30); at Null 4 it starts at 8% and the penalty is gone after 8 Milestones.

## The screen stays on for everyone (2026-12-22)
Jason: "Is there a way to tell phones not to sleep while Vector is playing?" ... "turn it on for everyone, everywhere in Vector". Every page: the menu, joining, character creation, the lobby, fights, Explore Features, the GM's screens and the stream overlay. No switch for it. It only works while Vector is showing; a phone can refuse (low battery, before iOS 16.4; from the Home Screen before iOS 18.4).

## GM Settings: sections that fold (2026-12-22)
Jason: "each header has a small triangle to the left of the titles. Clicking it would collapse the section to display only the title. The app would remember what sections were open and closed. Rearrange the sections to most used to least. After the gm leaves the settings menu their collapsed sections flow to the bottom."
- Order*: Campaign, Character sheets, Load a character, Fight music, Command Window bonus, Calendar, Lore Videos, Stream overlay, Restore a snapshot, Interface sounds, Campaign Ends.
- Everything starts open*. Remembered per computer (browser), for every room*. The sections only move when the GM comes back to Settings, never while it's open. Among the closed ones the usual order holds*.
- Requests from players (only there when someone waits) stays first and opens again when a new request comes in*.
- Closing Fight music while the preview plays stops the song*.

## Notes from the newbie room (Jason, 2026-12-22; `*` = Claude Code's pick)

- **Milestones are drawn when they're opened**, not when they're awarded: what you buy with the first one changes the
  pool for the ones still waiting. Closing one never rerolls it. The GM's computer draws; a phone that can't reach it
  draws the same three itself (`engine/milestoneoffers.js`, a seed in each award).
- **The last three Milestones' offers aren't in the pool** for the next one. Locked cards (Lock-On) still come back*.
  Too few Abilities left: the oldest Milestone's come back in first*. A Reroll follows the same rule*.
- **Stopwatches** on the Abilities tab for every Ability that takes time in a fight, and for each weapon*
  (`fight/actionwatches.js`). The seconds beside them at INT 3, like Punch. None for "Other actions".
- **No Melee while prone**: fists, blades, and Hit Object with either*. A swing already under way when you're knocked
  down still lands*. Tackle, Detain and Disarm are unchanged*.
- **Showstopper** does nothing in practice.
- **Rarity words** only with Rarity Detector. The small Abilities had "Uncommon" or "Rare" printed as their label for
  everyone; it now says "Every character"* (Joker: "Gambling 6"*).
- The waiting Milestone's button has a moving rainbow glow.
- **Lost connections:** anything from the GM's computer shows the GM online again; a dead connection reconnects itself;
  a check sent while a phone was away is sent again; an answer or roll in a fight that never arrived is asked again
  after 6 seconds*; the Black Market and Cart Mart's stock reach a phone that still has changes waiting.
- Coming (preview first): an XP award at 6 and at 8 Attributes, and the ball machine's flying balls.

## 6 and 8 Attribute awards, and Jidōhanbaiki's flying balls (Jason, 2026-12-22; approved on the preview)
- "When any character unlocks 6 attributes": a new card gives 20 XP, with a short drumroll into a grander chime; 8 gives
  30 XP. Null counts. Once each. Characters already past 6 or 8 in a running campaign get them too (new characters start
  with at most 4). The GM's computer gives the XP; a character file remembers it. Previews are in the Animations tab.
- Jidōhanbaiki: the balls no longer grow and explode. They fly round the screen and land in the top right corner of their
  own Ability card, spinning slowly, with "x8" = how many were in the machine when drawn. "Reduce the time ... by about 1
  second" for back to back Milestones.
- Small text under the cards, only with Jidōhanbaiki: "x8 = 8 balls in your pool. The higher the number, the more common
  the pick! Choose an Ability and all its balls are removed." with 玉 (ball) and 運 (luck)* right beside it.
- Machine tapped away before the balls come out: they're on the cards at once.*

## Vector from Milestone 10, Overwrite every 12 (Jason, 2026-12-22)
- "Let's change Vector to Milestone 10, and Overwrite gets 1 ball every 12 Milestones." Vector's ball can first come up in
  the Milestone 10 award (it was 6). Overwrite: floor(Milestones ÷ 12), so first in the Milestone 13 award; 2 balls after 24.
  Characters who already have either keep it.*

## D8/D10 limit (Jason, 2026-12-22: "let's make the D8/D10 mechanic official")
- "Players can buy up to two D8/D10 per attribute per XP milestone. These do not stack over time". The approved wording:
  each Milestone XP reward lets you buy up to two D8/D10 upgrades per Attribute; rewards add up only if you haven't spent
  any XP in between. Three rewards in a row: 6 in one Attribute. Six rewards spent as they came: 2.
- d6 to d8 and d8 to d10 each count as one. Adding a d4 and d4 to d6 are never limited.
- XP from anywhere else (the 6 / 8 Attribute awards, starting XP, the GM) can be spent but doesn't raise the limit.
- Before their first Milestone XP, and for characters already in a campaign, everyone has the usual two.* Superior
  Reverence's XP and Well Rounded Master's bonus XP count as a Milestone's XP.*

## Ban Hammer balls for passed Abilities (Jason, 2026-12-22: "Yes, build it")
- "Add a Ban Hammer ball each time one Ability is passed on three times", on top of its INT / Self-Control / Disarm balls,
  and without needing any of them. One ball per Ability, on its third pass (not again on the sixth).
- Taking the XP passes on all three. Cards locked with Lock-On don't count; cards swapped away with One Free Reroll do.
- Counting starts from this update (`c.passed`); with the last three Milestones' options left out, the first ball comes
  around Milestone 11, about 6 by Milestone 20.

## Mastery! unlocks d12s (Jason, 2026-12-22; replaces "every die one size bigger")
- "Instead of increasing all die types, let's have it "unlock" the ability to purchase a D12 for 12 XP for dice that are
  currently D10s." Its own Attribute only; four d12s = Rating 20. Rolls top out where the old Mastery did (4d12).
- Balls by that Attribute's Rating: 12: 1 · 13: 2 · 14: 4 · 15: 8 · 16 and up: 16 ("I like your idea of 1, 2, 4, 8 and
  16. It keeps it consistent").
- "D12's could only be purchased once per attribute per Milestone": its own limit beside the two d8/d10s; unspent rewards
  add up the same way. Greys get their usual 2 off (10 XP)*.
- Null has Die Fusion, Dice Explosions! and Mastery! too, with the same ball tables, for characters who have Null. Its
  Fusion and Explosions also work on Overwrite's roll*. None of its Abilities are shown on the stream.
- "Just keep the values so that 16+ is treated as 16": Skill prices, Insight, Ability balls, how often hallucinations come.
  Damage, Threshold, speed, movement, Command Window and Null × seconds keep growing. "The damage is supposed to exceed
  threshold drastically in the late game, that's what armor is for (especially shields)."
- Weapon Mastery is unchanged. NPC Ratings still stop at 16.

## Fresh start (Jason, 2026-12-22: "removes all "old characters" from previous versions")
- `js/freshstart.js`: once per browser, the first time the new version opens, every character and every room's progress goes,
  the automatic backups' characters too. Kept*: story scripts (their room can be reopened, empty), the NPC library,
  settings, and files saved on a computer (an old character file can still be loaded by hand).

## Every Jidōhanbaiki ball is unique (Jason, 2026-12-22: "Add them, then push everything live")
- 186 designs (`ui/ballskins.js`): general Abilities in their Attribute's color, Class ones in colors of their own (they were
  all white), numbered sets (I to V) alike, the icon on every ball. 23 rare ones move* (Vector, Joker, Overwrite...).

## Three types of rolls (Jason, 2026-12-22)
- "To-Hit and dodge rolls are also considered checks. There are basically three types of rolls. Checks, Damage, and misc rule rolls."
  So "Only on checks" on the Die Fusion cards is right (To-Hit and Dodge included, never damage) and stays.

## Vector Score balls (Jason, 2026-12-22: "I agree. Vector stops at 4. Boost these abilities' balls")
- The Vector Score adds balls to 12 Abilities, on top of their usual ones: 1 at 45%, 4 at 60%, 8 at 75%, 16 at 100%.
  Chaos Engineer: Unpredictable, Agent of Chaos, Hard to Read, Too Weird to Doubt, Second Guess, Wildcard, Change of
  Plans, Black Swan. Others: Joker, Off the Books, Unwritten, and Vector (4 at most).
- What an Ability needs is unchanged: Joker still needs Gambling 6 or Null 12, Vector waits for Milestone 10. One
  exception: Unpredictable opens at Reaction 8 or a 60% score.
- Not Pointless Errand: it raises the score, so it would feed itself.

## New Exertion shows at once (Jason, 2026-12-23: "Yes, fix it")
- Buying Willpower raises the maximum on the sheet straight away, and the new point comes filled (it used to wait for the
  next fight or rest). Points already spent stay spent. Same rule as Energy and Synthetic Lungs (`growExertion`, rules.js).
- Maximum Exertion is still WIL ÷ 2, rounded down: four d12s (Rating 20) give 10.

## Exertion on checks (Jason, 2026-12-23: "players can still spend Exertion. At least they should")
- The check window has the same Exertion picker as a fight's rolls: a d12 per point, keep the two highest, and any spend
  ignores the lost Core penalty on that roll. It works for Roll for Me and Roll Manually, on every kind of check outside a
  fight (self-checks, Keywords and Insight too*). A Reverence reroll keeps the Exertion dice. Coin Flip never uses it*.
- The GM's computer takes the points off and writes "(2 Exertion)" on the check. The points come back with a rest.
- A check sent during a fight doesn't offer it*: there Exertion belongs to the fight's own rolls.
- Exertion dice fuse and explode (Jason, same day: "Exertion dice can fuse and explode. Please fix"): with Die Fusion or
  Dice Explosions! for the Attribute being rolled, in fights and on checks. A 12 on an Exertion d12 adds a d20.

## Rare balls you can't miss (Jason, 2026-12-23: "its perfect. push it")
- The old motion was "nearly impossible to notice". 23 rare balls now glow, smoke, flash, burn or change color, each its own
  way, in the machine, in flight and on the Milestone card. They burst with light when they drop and when they land.
- Unseen Movement is a clear glass ball, with a glass ball as its icon (it had none).
- Big flashes stay at 3 a second or fewer*. A phone set to reduce motion gets still balls and nothing flying off*.
- The draw starts once the machine is on screen, so a slow phone doesn't miss it*.

## The bug hunt's rulings (Jason, 2026-12-23: "Lets go one by one on each of these, then fix all bugs")
- **Lucky 7's:** "Each 7 rolled should count. It should work for all checks." +2 for every 7 thrown, fused ones too, on every
  roll that isn't damage, in fights and out. Checks the game rolls by itself in a fight (Mark, Call Out, Wireless Takeover,
  Purge Nanites, a Dodge against a Drone) follow the same rules as hand-rolled ones. Agent of Chaos and Coin Flip stay
  outside fights.
- **Luck Snowball:** "Yes, all of them": every critical success on any check gives +1 Reverence (10 at most).
- **The Opening:** stays as it is. **Carnage with no Dodge:** stays as it is. **A cone on a held pair:** stays as it is.
- **Called Shot:** "They stay ready": Mark and Overwrite aren't used up by one.
- **Mark:** "Party only" (ally NPCs count; in a free-for-all, only whoever marked).
- **Afterimage:** "Avoid the whole attack" (every bullet of a burst).
- **A Network task the GM rejects:** "Give back the time they had". Its timer is hidden while it waits for the GM*.
- **Party rest:** "Skip dead characters".
- **Names:** "Take my name out everywhere. Even the rulebook. Use Grey for the race and Gray for the color, everywhere."
  Item colors are still saved as "Grey" (old characters have them); `colorName` (engine/shop.js) shows "Gray".
- **My picks, not yet approved\*:**
  - Tackling someone in a hold ends the hold. The Training Dummy gets back up in practice.
  - Adrenaline and Repair Kit work once per fight, also for someone who joins in the middle.
  - Reset Combat brings back fighters the GM took out.
  - A check nobody rolled is forgotten after 12 hours. A message or card a phone missed is sent again (12 hours, 5 tries).
  - If the GM's page was closed for more than a minute in a running fight, it comes back paused.
- **Also fixed (not on the first list):** looted, disarmed and grabbed weapons and thrown grenades now change the party's own
  record during the fight; a player who joins in the middle keeps their results; a Concussion Grenade whose thrower had left
  crashed the fight; a grapple could finish on someone who had teleported away.

## The Stats view (Jason, 2026-12-23)
Approved on `03 Other Resources/Stats Spider Chart Preview.html` ("I like all of this"). Between fights only.
- At INT 4 (the Insight that brings Skill colors) a "stats" pill appears right of "practice", and the Stats view is the home screen's new default. It replaces the Turn Puck and the map; the messages (XP, Milestones) stay below. The pill switches back; a fight always has the map.
- One chart, two shapes. Attributes: the rim is Rating 16. Skills: the rim is all of that Attribute's Skills at level 6. Both can go past the rim.
- "Firearms is PER and Melee is STR" on the chart. Their XP prices stay with DEX ("XP prices are accurate").
- Hidden Attributes show only "?". Null gets a corner once it's unlocked; the Skill shape skips it.
- Right now: Stability, Core, Exertion, Reverence (once unlocked). Record: Milestones, XP spent ("total milestones and total xp spent need to be somewhere"), Takedowns, Biggest hit, Critical successes, Deaths cheated.
- My picks, not yet approved*: Takedowns count enemies only (sleep darts too); Biggest hit leaves out hits on yourself; Critical successes are the ones Luck Snowball counts, in fights and on the GM's checks; Reset Combat takes the fight's numbers back; Milestones = the party's plus the character's own (own ones count from today); INT 4's Insight card has one more sentence about it; the tour, the cheeseburger puck, the drones and the black cat bring the map back, because they need it.
- The Network thinks a high Vector Score is bad; players want a high one (Jason, 2026-12-23).

## Hallucination #90: the spider on the Stats web (Jason, 2026-12-23: "add the spider")
- Jason: "its a given we need to use the zoom spider hallucination creature somehow with this new spiderweb stats screen." Approved on `../03 Other Resources/Stats Web Spider Preview.html`.
- "Instead [of] the spider moving closer to the camera, have it lower the players stats and then simply go away. Only after exiting the stats do they return to normal."
- The chart becomes a web, the spider comes down, drags up to four* of the highest Attributes (their Skills too) to the middle and wraps them. Only the chart is wrong: the character, rolls, prices and sheet never change.
- Leaving the Stats view = the stats pill, Practice, a fight, or a reload*. Opening the sheet over it isn't leaving*.
- *A finger on the web brings it running and it drops what it holds; a tap on a wrapped point frees it; three taps on the spider scare it off (what it wrapped stays low).
- *Change category (it plays as they come to the Stats view), only for characters with the view, and one of the middle ones: from session 2 or Milestone 10. A check or a fight ends it at once.

## Hallucination #91: the fly in the Stats web (Jason, 2026-12-23: "yes, add the fly and push it live")
- "The fly returns. This time in the stats screen. It flys around and eventually gets caught in the spiderweb. After a long period of it struggling (20 seconds?) the spider comes down, cocoons it, and drags it away." Approved on `../03 Other Resources/Fly in the Web - slow fade.html`.
- "I want the spiderweb to slowly fade in and out over the course of 15 seconds so the player doesn't notice it showing/going." The fly comes 5 s* into the fade and can't be caught before the web is all there.
- The stats never change in this one*. *A tap on the web shakes it. *Same category, need for the Stats view, and start (session 2 or Milestone 10) as #90.
- Jason, 2026-12-23: "players can't look at the stats screen during combat." The Stats view and its pill are gone while a fight runs; #90 and #91 end when one starts.
- *The black cat, the drones and the cheeseburger puck borrow the map from the Stats view and give the Stats view back when they end. Switching to the Stats view partway ends the cat and the burger.

## The second bug hunt (Jason, 2026-12-23: "keep going until you have trouble finding new bugs")
The list, with the rules questions still open: `../03 Other Resources/Bug Hunt 2 2026-12-23.md`.
My picks, not yet approved\*:
- \*Stop Combat while someone is dying: they are knocked out, no death save (question 1 on the list).
- \*A new character whose color was taken while it waited gets the nearest free one. \*Long lists go on to side 2 of the printed sheet.
- \*A fence pays for ammo by the rounds left. \*Undo works by difference: what happened since stays. \*Courier items nobody can afford are hidden.
- \*Change of Plans drops a live grenade. \*Hit Object gets the usual multipliers. \*A chair doesn't interrupt a hit that was Nullified.
- \*EMP uses the real spot; Special Delivery goes to the seen spot. \*A Concussion Grenade at your own feet pushes a random way.
- \*An Amp round counts for everyone in a cone. \*A Counterattack freeze is lost when its window runs out.
- \*Practice gives a lost Drone back. \*Dead characters start unticked in the Encounter list.
- \*Someone who goes down on their own turn gives it up. \*A phone reloads out of a fight that has ended.
- \*Load requests are kept 12 hours, like checks.
- Round eight (late-game fights): \*someone who joins a running fight wearing a Mech comes in piloting it, unless that Mech still stands on the map.
- \*A move, dash or Sky Lift cut short settles on the hex they're over; if they can't stand there, they step to the nearest hex they can stand on.
- \*Overwrite, a weapon's Amp and Redline count for objects in a blast too.

- Round nine (wild tapping; approved by Jason 2026-12-23, "Push it live"): a new popup ignores taps for its first 0.3 s. A second tap within 0.6 s doesn't count on Fence, Give, Send Check, Message and Pass Time (1 s on the typed-dice reroll).
- \*The whiteboard, Escape the Network, the 096 maze and the claw machine use both fingers themselves, so the magnifier stays away there.

## Two characters per hex (Jason, 2026-12-23)
Jason: "only two characters are allowed per hex. Its an old rule i must have accidentally skipped. If someone is pushed to a full hex they slide to the next left or right hex. if thats not possible they simply don't get pushed".
Jason: "Test issues where three players attempt to enter the same hex at the same time. Make sure there's a way the app handles that".
- Nobody can choose to stop on a full hex (Move, Sprint, Rocket Feet, dash, Sky Lift, Sidestep, the GM's setup). A Mech still fills a hex alone.
- Several arriving at the same moment: the game's usual tie order (PCs first, shorter Execution, shorter Preparation, higher REA, a coin) gives the first two the hex. \*The rest stop on the nearest hex with room, and the history says why.
- Approved by Jason the same day ("Yes"): bodies on the ground or carried don't count. Walking, dashing or flying across a full hex is fine. A push of several hexes can pass over a full hex; with no room at the end, they stop on the last hex that has room.
- \*Left or right: the side nearest to the push's direction first. A Mech in the way still stops a push, no slide (approved).
- Someone who gets back up on a full hex steps aside (approved). \*In a hold, the pair stays and the third steps aside.
- (Approved) A hidden character doesn't make a hex look full to others; whoever walks in finds them and stops next to it.

## The open rules questions, answered (Jason, 2026-12-23)
Jason went through the 35 questions of the second bug hunt: "If I don't address any questions go with your suggestions", then "Go ahead and build the changes". Built the same day. Marked \* = small choices of mine made while building, not discussed.
- **Explosions**: grenades and rockets take no Core penalty on damage ("the character isn't really 'aiming' that attack"). \*The Kamikaze Drone neither; Hurt Me More's bonus stays. A drift stops on the near side of a wall (\*Triple Rockets' own scatter is unchanged). Special Delivery and the Kamikaze Drone set off barrels, tanks and cars.
- **Riot Shield**: a full stop also stops fire, Knockdown, Stagger and the like; a push still lands. It stops explosions from any side ("turning" isn't an action).
- **Connections**: the first roll stands after a phone reload (\*remembered 15 minutes); a paid reroll throws new dice. The GM's computer waits 10 s before rolling for a phone that dropped. The Command Window waits while that player or the GM is disconnected, 30 s at most (\*in all, per turn).
- **Sleep** (Tranquilizer): 30 s at most. An ally on the hex can wake them with a 1 s action, "Wake" (\*it counts as Recovery). Sleep doesn't use up Lazarus.
- **Fight rules**: The Opening isn't used up by a hidden character's old spot. A burst on a hold splits 75% / 25%. Shockwave deals half of the critical's damage and interrupts past armor; fire doesn't interrupt. Drones never shoot anyone they can't see. Stims help death saves (\*an Overclock crash counts there too), and Luck Snowball counts them. Someone else's Inverted Outcome into a critical success counts for your Luck Snowball. Reset Combat gives back Reverence and once-a-session uses.
- **Kept as they were**: 1 (knocked out), 6 (Mandela Teleport during a freeze: "It's not that strong of an ability"), 15 ("let's have that be a Mechs disadvantage. No aid from allies while dying inside"), 25 ("keep the skill cost as if the rating was 16"), 28, 36.
- **Money**: Fence buys weapons, armor and Mechs, 1 Yomi per 500 Karma. Broken gear sells for a quarter of its price (\*and fences for half as much). Nothing bought with a Coupon Exploit can be resold, stacks included (\*the other ones in a stack are used and sold first). No undo of a Coupon Exploit once its discount is spent.
- **Characters**: a dead character stays dead in a file. "All" gifts, "All" checks and Milestones skip the dead; picked by name still works.
- **Play clock**: stops when the GM closes Vector, with a note on return (\*a gap under 2 minutes changes nothing). "By midnight" tasks give at least an hour.
- **Birthdays**: no notes until after session 2 ("The characters wouldn't even know each other session one"); \*"after" = from session 3, or once session 2 was ended. A missed one is told late, up to 2 weeks. Cart Mart's discount is on the day only.
- **Tutorial**: a character still in their first tour can't be added to a fight; the GM sees why. A replay from the inbox closes when they're put in a fight.

## One icon per PC, Flaxen armor, Grey d12s (Jason, 2026-12-23)
Jason: "Let's make it so two PCs cannot use the same character token. Make sure Nordic Flaxen do not double their armor thresholds. Make sure if a Grey has Mastery, that their D12's cost 2 less XP as well."
- **Icons**: in creation a taken icon is dark and says who has it; Create waits for another pick, and the GM's computer checks too (whoever finishes first keeps it). \*A character made while the GM was offline, or loaded from a file, gets a free icon at random if theirs is taken. \*A Draco Prime counts by their own icon: Shapeshift can still copy anyone. \*Two PCs who already share one keep it. NPCs don't count.
- **Nordic Flaxen**: worn armor always had its own Thresholds. Natural Square Armor (Cyborg Ninja) copied the doubled one; it now uses the undoubled one (`armorThreshold`). \*An NPC's Extra Stability is health, so it stays doubled.
- **Grey**: d12s for INT, PER, REA and WIL already cost 10 XP; a test now guards it, and Mastery's details say it to a Grey.

## Digital Invisibility and Reality Bending (Jason, 2026-12-23)
Jason: "These abilities will unlock a new skill at level 1 under the same name, goverened by NUL, and their costs to raise are based on NUL just like other skills. These skills will only aid in NUL rolls, and have no other mechanical use in the app. They are just for roleplay." And: "available to anyone with Ghost Eyes, but the balls are far more rare for non-ghostwalkers who have Ghost Eyes." Approved ("I agree with your balls"): 5 balls each for a Ghostwalker, 1 each for anyone else with Ghost Eyes.
- The Skill comes only with its Ability; it's never in the "learn a new Skill" list, creation, or on NPCs. The GM can pick it for a check like any Skill. \*Teaching can't pass it on.
- \*The Ability texts, one-line Skill texts, icons, and ball designs are mine.

## Give (Jason, 2026-12-23)
Jason: "Let's have Charm 5 unlock the ability to give items to other PCs. It would need a new card. Clicking give will bring up a popup for the player to choose a PC or 'Give to an NPC'. If they give to an NPC the GM gets in inbox notification and that's it. If they give to a PC that PC gets an inbox notification and the new item in their inventory. Give can only happen outside of combat and is instant. The GM will get an inbox notification that the transaction happened as well. Players can also give Karma and Yomi the same way."
- \*Anything worn or holstered has to come off first; a gun goes with its attachments and rounds. For a stack, Karma, and Yomi the popup asks how many. GM Awards can't be given. Dead characters aren't listed.
- \*The other player also sees a short popup, besides the inbox line. Someone who never had Yomi sees their Yomi once they get some.
- \*Coupon Exploit goods stay unsellable after they change hands.

## Distractions: 30% per Drone (Jason, 2026-12-23)
Jason, after seeing the numbers for 50%, 33%, 30%, and 25%: "33%", then "Let's do 30%". Each Drone on Defense now has a 30% chance (was 50%) to take 1 off an enemy Firearms shot: 20 Drones average −6 (was −10).

## The GM takes 1 Exertion (Jason, 2026-12-23)
Jason: "I need to give the GM an option to reduce a players current Exertion by 1." Party tab, under the HP tools: "Exertion 2 / 4" and a −1 Exertion button. Current Exertion only, never below 0; it works between fights and during one.
- \*Between fights the player gets a short GM message ("You lose 1 Exertion (1 of 4 left)."); in a fight the fight history says it instead, so no popup covers the fight. \*Reset Combat gives it back, like everything else in the fight.

## The graveyard (Jason, 2026-12-23)
Jason approved "Death save preview" version 4 ("Add it"). On a player's phone a permanent death now goes: Game Over, a tombstone drops and their name and dates are chiseled in, then the graveyard is their main screen, with the party's other dead beside them. The tabs still open; the Network card is stamped DECEASED and its picture fades into the skull over 8 seconds, once, then stays. The red "Make a new character" asks first (Cancel is green), goes to the main menu, and rejoining the room starts a new character. It replaces the "X is gone" popup.
- \*The GM's Permanently Kill between fights plays the tombstone without Game Over. \*Without a birthday and an age the stone says "Died" and the date. \*Graves are kept per room and go in campaign files. \*Reset Combat takes the graveyard away again. \*A dead player's phone gets no cards or hallucinations. \*A reload goes straight to the graveyard.

## Resilience is a Willpower Skill (Jason, 2026-12-23)
Jason: "Let's change Resilience to a WIL skill, and double check related abilities wording and mechanics." Its XP price, color, and place on the sheet follow Willpower, and learning it unlocks Willpower. What it does is unchanged: each level still cancels 1 point of the lost-Core penalty.
- Tanky and Natural Square Armor still work the same and their words are still right. Both use the Threshold, so \*they stay Health Abilities, and \*they only come up once Health is unlocked (learning Resilience used to unlock it; without it they would do almost nothing).
- \*A character who already had Resilience gets Willpower at Rating 1 if it was hidden, and keeps everything in Health.
- \*In the backstory's Skill suggestions, Resilience moved to the Willpower list and Resist Death took its place under Health.

## Odd Sessions unlock an Attribute (Jason, 2026-12-23)
Jason: "each odd-numbered Session, besides session 1, unlocks a non-NUL hidden attribute at level 1. It will be good for players who are confused on what skills unlock attributes." Begin Session 3, 5, 7... unlocks one for every PC who still has one hidden; the usual card says "Unlocked by Session 3", and the GM sees who got what.
- \*Which one is random. \*Setting the Session number back and beginning it again doesn't give a second one. \*The dead get none.

## Victory in the logo's lettering, and a song for Escape the Network (Jason, 2026-12-24)
Jason: "When combat is over and "victory" shows up on the screen, make the word Victory look very similar to the Vector logo." The card now uses the logo's own V, C, T, O, and R, with an I and a Y drawn to match (`vectorVictory` in ui/terminal.js), in the logo's green.
- \*No exclamation mark and no tilt, like the logo. \*The burst behind it is now dark with a gold edge, because green on gold was hard to read. Game Over is unchanged.

Jason: "I attached a new song for the Vector side scrolling game hallucination." "Boss Stage One" (Suno, 1:19; public/assets/music/boss-stage-one.m4a) replaces the tune made in code.
- \*It starts with the game, not on the title, plays on through lost lives, and stops at the end. \*The volume leaves room for the game's sounds. \*A phone that can't load it plays the old tune.

## "Can be purchased next Milestone" (Jason, 2026-12-24)
Jason: tapping a die that the D8/D10 or D12 limit won't let you buy shows "Can be purchased next Milestone" next to the tap, black text in a yellow box with rounded corners; "This box would fade away after 2 seconds" (`ui/limitnote.js`).
- \*It sits just above the die. The next tap or a scroll clears it sooner. \*It shows even if they couldn't afford the die either. The orange line under the dice is gone (Jason: "this text isnt needed").

## Revered Advancement (Jason, 2026-12-24)
Jason: "Unlocked when a player has earned 100 XP with 2 balls. 150 XP = 4 balls. 200 XP = 8 balls (max). ... You may spend 8 Reverence to gain 1 Milestone." Any character can be offered it. The button is under their Reverence, like Superior Reverence's (3 Reverence, once per session, Null 10), and both can be owned.
- \*Earned XP counts every XP they ever got, spent or not, from anywhere (Milestones, awards, starting XP, the GM). \*No limit per session: Jason's text gives none. \*The Milestone is their own (three Abilities or the XP), worth the party's Milestone; the party's count doesn't move, and the GM gets an inbox line.
- \*No Attribute (gold card). \*Ball: white arrows on gold. \*It borrows Superior Reverence's icon.

## Approving a rest dismisses the other requests it covers (Jason, 2026-12-24)
Jason: "If the GM gets multiple requests for rest, after one is approved, it dismisses all Rest request for an equal or lesser time length." Replaces the old rule, where one approval marked every waiting rest request as approved, longer ones too.
- A longer request keeps waiting for its own answer. \*Dismissed ones leave the inbox; every player already gets "You rested 6 hours". \*Denying one dismisses nothing.

## Two new Insights: INT 18 and INT 20 (Jason, 2026-12-24)
Jason: at INT 18 "show the player the rough % chance to hit, fail, crit success, and crit failure before they roll dice", counting "exploding dice, die fusion, current modifiers"; at INT 20 "'Hits during recovery' or 'hits during execution'. If the NPC/Character is able to take an action before the players action would resolve, this information simply wouldn't show", with "a preview of the enemies stopwatch, with a marker showing at what point the hit lands". A pie chart for the chances; both kept small. Previewed and approved ("Add them"). Rules: `engine/forecast.js`; look: `ui/forecast.js`, `css/forecast.css`.
- They're Insight layers 15 and 16, so they open like the rest: one per session or Milestone. INT stops at 16 without INT Mastery. \*Names: "Rough chances" and "Perfect timing".
- The chances show while choosing a target (Melee, Fire Gun, blades, Tackle, Detain, Disarm, Laser Sword) and again in the To-Hit window, where they follow the Exertion picked. \*Rockets, grenades, objects, and Drones: only in the To-Hit window. \*The Mech's Minigun too (it has up to 3 targets).
- \*With the INT 20 line showing, the chances are for the moment it lands; without it, for what the target is doing now. \*Several shots: the first one.
- \*GM checks with a Difficulty show them too; Secret Difficulty hides them. \*Tackle, Detain, and Disarm say Success and Fail; checks say Pass and Fail.
- \*A hit that lands after their action is over shows a green dial instead: a full circle is their next turn.
- \*Not counted: Exertion on the Dodge, rerolls, and a Signal Hunter's Predictive Model (it would give the surprise away). \*NPCs never show either, on the GM's screen.

## The One and the Magic 8 Ball (Jason, 2026-12-24)
Two extremely rare Abilities, 1 ball each. Look and sounds approved on a preview ("Looks good").
- **The One**: needs Dice Explosions! on 4 Attributes and a Vector Score over 90%. "Exploding dice explode when the number 1 is rolled as well." Brutal Explosions' damage dice too (Jason: yes). \*Null's Dice Explosions! counts as one of the four. \*"Over 90%" is 91 and up.
- **Magic 8 Ball**: needs Null 20 and a Vector Score over 100% (\*101 and up). Once per session, tapped on the Abilities tab; the GM's computer rolls 1 of 8, for the whole party:
  1. every hallucination also gives +10 XP (\*to the player who has it)
  2. Reverence costs halved, rounded up (a 1 stays 1), and Reverence awards doubled. \*A reroll at half price doesn't use up Practice Roll.
  3. a true Milestone every 30 minutes, the first one after 30 minutes (\*on the play clock)
  4. +25 XP each
  5. a ×2 Amp each, multiplied with a hit's other Amps
  6. +100 Karma and +20 Yomi each
  7. +5 to checks, To-Hit, and Dodge, never damage (\*and not to a Drone's own To-Hit)
  8. the Black Market lists every item it can, and no dealer cheats
- \*Awards are random and can repeat; the same lasting one twice doesn't add up. \*NPCs and dead characters get nothing. \*Whoever joins late gets it too. Begin Session ends them.
- The award comes when the ball shows it, not before. What it gives says "From the Magic 8 Ball", not the GM (Jason).
- Attribute cards with 3 or 4 dice show all of them (Jason: 4d12 was cropped).

## The Existential 6 Ball (Jason, 2026-12-24)
The third extremely rare pool ball. Look approved on a preview ("Make it just plain green"; "The preview looks correct").
- 1 ball at Null 16, Perception 16, and a Vector Score over 105% (\*106 and up).
- "After you hit a character, even if it deals no damage, the next HP icon they have that would take damage becomes a 6 Ball icon that is treated as Square armor with threshold of 6." Under 6 damage it absorbs and stays; at 6 or more it breaks with its HP icon, and the rest carries on.
- Jason: it stays the same for targets with a Threshold under 6 ("a late game ability and it won't matter at all"); only one at a time; Core icons turn too; it lasts until the end of the fight.
- Drones count, "intentionally overpowered", but only a Drone Shepherd's.
- \*It's on an HP icon, so piercing and Called Shots can't skip it. \*A boss's extra Stability turns first. \*A hit stopped by a Riot Shield counts; one canceled outright (Nullification, Afterimage, Critical Mass) doesn't. \*Fire, nanites, and exploding map objects don't make one, but their damage meets one that's there.

## A warning before a PC attacks their own side (Jason, 2026-12-24)
Jason: "Is there a warning if a PC shoots another PC in a PC VS NPC fight? I think there should be." There wasn't. Now "Attack Riley? Riley is on your side." comes up first, with Cancel green and focused.
- \*It covers guns, Melee, blades, Tackle, Detain, Disarm, and the Mech's Minigun and Laser Sword. \*Allied NPCs count too. \*Never in a free-for-all, and never for NPCs. \*Not for rockets and grenades: their windows already show who the blast catches.

## Pool balls: a 10-Milestone wait (Jason, 2026-12-24)
Jason: "If a Pool Ball is chosen as a Milestone Award, all pool balls are removed from the gumball machine for the next 10 Milestone awards."
- \*Only from that player's machine. \*An award answered with the XP counts as one of the 10. \*Pool balls they had locked with Lock-On go too. \*One won from the claw machine isn't a Milestone award, so it starts no wait.

## The rest of the pool balls: Cue, 2 to 5, 7, 9 to 16 (Jason, 2026-12-24)
Jason's list, 1 ball each (engine/poolballs.js, engine/poolfight.js). "Higher than" always means the Vector Score itself doesn't count. Names, looks, and the first seven rules below: "Your picks. They look great."
- **Cue, Scratch** (over 190%, or 90% or more for Signal Hunters and Chaos Engineers): "The Network cannot detect you anymore." All five Network settings and Elimination stay at 0; the Vector Score keeps rising.
- **2, Double Tap** (over 122%, raised from 101% for balance; STR or PER 16): "damage twice (applied last...)". The second hit meets armor and HP as its own full hit. \*No second hit if the first took them down. \*Damage over time isn't doubled; a Drone's hits only for a Drone Shepherd, like the 6 Ball.
- **3, Triple Threat** (over 129%): 3-Round Bursts keep the full multipliers.
- **4, The Fourth Wall** (over 139%, CHA 16): ~~always ×1.5, even without Showstopper~~ (changed 2026-12-26: the most Showstopper can give, only if they have Showstopper). The owner picks every NPC's first action and target, allied NPCs too. \*A Hold isn't the action: they choose again after it. \*The GM still rolls for the NPC. \*The owner has to be standing.
- **5, High Five** (over 104%, 8 Attributes at 6+): +1d12 on checks, To-Hit, and Dodge, not damage. \*The d12 counts as that Attribute's die for Die Fusion and Dice Explosions!.
- **7, Seventh Heaven** (over 106%, 7 sessions): every PC down, even if an allied NPC stands; HP, ammo, and used items go back. \*Anyone who died in that fight is back too, as with Reset Combat. \*Not in a free-for-all or practice. \*Once it breaks it's never offered to them again.
- **9, Nine Pins** (over 190%, NUL 10): only enemies its owner defeats, 100 per Rating, armor protects, chain kills count. \*Rating is the NPC's own, or a character's highest Attribute.
- **10, Perfect Ten** (over 109%, another pool ball): no 10-Milestone wait.
- **11, This One Goes to 11** (over 110%; the 1,000 damage record was dropped for balance): the whole party has Amp ×1.1, multiplied with other Amps. \*It lasts while a living PC owns it.
- **12, The Twelfth Hour** (over 111%, 12 in-game days): every 12 in-game hours a random player's random die grows a size. No d10 to d12 without Mastery!. \*Passed time and rests count, but a time skip gives 1 die at most, however long (agreed for balance).
- **13, Unlucky Thirteen** (over 129%, 8 Attributes over Rating 13): "13% chance that enemy NPCs get -13 to their rolls if those rolls score over 14." \*Works while its owner is in the fight and alive.
- **14, Lucky Fourteen** (over 113%; Jason corrected it from 115%): "14% chance that ally PCs get a +14 to their rolls if those rolls score less than 14. Add +5% to this chance for every point below 14." \*The whole party, its owner included, in fights and on GM checks and death saves.
- 13 and 14: \*every check's final total, never damage; \*two owners don't give two chances; \*a reroll is a new chance; \*names and looks are my picks.
- **15, 15 Minutes of Fame** (over 114%, 15 Critical Successes): a button on the Abilities tab, once per session, 15 real minutes. \*It keeps running while the game is paused.
- **16, Sweet Sixteen** (over 115%): Mastery! for every Attribute, whole party. \*They keep it even if the owner dies.

## Fog of war on large maps (Jason, 2026-12-24)
Jason, after the preview: "Add it" (03 Other Resources/Fog of War Preview.html; engine/fog.js). Only on maps bigger than 32 × 16, where hexes can't be raised. "Don't add a bunch of extra details anywhere that explain how it works except for in the GM manual": the app has only the switch, on the fight's setup screen under Arena.
- An NPC no PC has seen waits at 0%, off the players' map and Turn Puck. Their Decision meter starts when a PC first sees them.
- The five rules he approved: the party shares sight; a found NPC who goes out of view fades but keeps taking turns and stays on the puck; any damage wakes an NPC; the GM always sees everyone (the waiting ones dimmed); one switch per map, off by default.
- \*Allied NPCs are never hidden and don't scout for the party. \*Smoke blocks sight here too. \*PCs who are down don't see. \*An encounter file remembers the switch. \*The switch can't be changed mid-fight.
- \*Players can't target an NPC they haven't found, and their history, map effects, sounds, and data line leave out what they can't see. A line about someone out of sight still shows if it names a PC.

## Downed NPCs leave the Turn Puck (Jason, 2026-12-24)
Jason: "After an NPC is downed, does their pie piece stay in the Turn Puck? I don't think it should." Once their hit has been shown, their piece closes and the others fill the gap. Someone revived comes back.
- \*PCs' pieces stay (gray, as before). \*An NPC who is asleep (they can wake up) or waiting on a death save stays until that's settled. \*If nobody would be left, the puck keeps everyone.

## Victory: outline, new burst color, and the red drop (Jason, 2026-12-24)
- Jason on the green word over the yellow burst: "Add a stroke and/or change the yellow color". The word has a dark outline; the burst and rays are \*violet (blue and white were offered). The word also fits a phone now, even as it pumps.
- "Can you change the victory music to when the "red drop" happens in the theme song? ... just a portion", then "I like red drop full", without the "4 tiny beats that lead to the next section". It's assets/music/victory-drop.m4a: 1:19.36 to 1:27.74 of the Vector Theme. VICTORY lands on the drop, and it ends on the next big hit. Closing the card early fades it out\*. The old fanfare plays only if the file can't load\*.
- "The Y in victory is a bit too far away": moved in.

## The drift after a Sprint has no walking animation (Jason, 2026-12-24)
"Sprint causes a drift on their next action. Don't animate the character moving during the drift." They still slide the same distance, but hold their standing picture.

## Failsafe: 10 automatic Reverence per session (Jason, 2026-12-24)
Jason: "Automated Reverence awards cap at 10 per session. GM giving reverence doesn't count towards this limit". Each character has their own count, and a new session starts it over (engine/revglitch.js, `autoReverence`).
- Automatic: Luck Snowball, Coin Flip's heads, the Misfortune wheel's heart, and \*the Reverence glitch's +1 (it waits, still armed, for a later spend).
- Not counted: the GM's gifts, \*a Keyword's Reverence reward (the GM set it), and \*starting Reverence.
- \*Only Reverence they actually got counts: nothing is used up while they already hold 10. \*With the Magic 8 Ball's double Reverence, each award counts as 2.
- Reset Combat and practice put the count back. \*The message for the last one adds "That's the last automatic Reverence this session." \*Luck Snowball's card now says "up to 10 per session".

## Every NPC can Stagger (Jason, 2026-12-24)
Jason: "Let's make it so that all NPCs can cause Stagger." Same rule as the players' Stagger Ability\*: a critical Melee hit (Punch or blade) stops the target's stopwatch or Decision meter for 2 s. Poise and Shrug It Off work as before. \*Allied NPCs have it too. Players still need the Ability.

## NPCs rated 7 or higher Stagger with Firearms (Jason, 2026-12-24)
Jason: "Let's also make it so NPCs with ratings of 7 or higher can Stagger with Firearms." Then, after test fights showed only Full Auto froze people for long: "Lets make it so automatic weapons that cause stagger don't stack with their own hits (2 seconds max)".
- A critical hit\* with a Firearms weapon stops the target for 2 s. \*Not rockets, launchers, or a Mech's weapons (those use Ordnance). \*Allied NPCs too.
- One attack Staggers each target once, however many of its bursts are criticals\* (3-round bursts and other multi-shot attacks too). \*Spending Poise on it covers the whole attack.
- \*Staggers from a different attack, or another NPC, still add up as before.
- \*The Thunderclap Sonic Shotgun already Staggers on every hit, so a critical adds nothing.

## Poise comes back, and the GM's "Turn off Poise" (Jason, 2026-12-24)
- "Poise points recovered for all characters at the rate of 1 per 30 in-game seconds": "Add it". \*In fight time. \*Each fighter's 30 s run while they have a point missing, never past their usual number (a point given by Talk Them Through stays). \*Someone who is down doesn't recover.
- "a veeery tiny toggle the GM can click "Turn off Poise" which would make it so that the NPC doesn't automatically spend poise anymore. That way the GM could tactically spend poise in epic boss battles." It's under HP on that NPC's Vitals, beside their Poise (only the GM sees it). \*While it's off, the GM gets the same Poise question a player gets, the damage multiplier one included. \*It's per NPC, and it stays off after Reset Combat. \*Call Out can't ask, so its Stagger lands while it's off.

## White Phosphorus: a Black Courier endgame Ability (Jason, 2026-12-24)
Jason: "an endgame ability that completely removes the Fire Intensity cap of 5 for all future weapons they purchase." On the fire halving above 5: "Build it that way". (engine/whitephos.js)
- Fire weapons its owner buys after getting it (Cart Mart or Black Market, lasers and the Hydra included) have no Fire Intensity cap. The mark stays on the weapon for good, whoever carries it, through repairs too. Grenades and weapons bought earlier keep the cap.
- While Intensity is above 5 it halves after each burn (rounded down); from 5 down it drops by 1 as before (3 if prone).
- Needs Aftermarket, Black Market Arsenal, Ordnance 5, and 10 other Black Courier Abilities.
- \*Being prone doesn't speed up the halving. \*A normal fire weapon can't take a fire past 5, but doesn't lower a bigger one either. \*Balls come from Ordnance, from level 5. \*A counterfeit doesn't get it.

## Drones can't fly through walls (Jason, 2026-12-24)
Jason: "Can drones fly though walls? I don't think they should be able to." They could: until now the flock ignored walls. (engine/droneflight.js)
- A Drone reaches a hex only if there's an open way to it from its Shepherd: around the wall, or through a doorway, an opened door, or a hole an explosion made. A closed door stops it. People, objects, and high ground don't.
- This covers the Drones' own shots, Swarm Strike, Kamikaze Drone, EMP Burst, and Smoke Drop. \*The Kamikaze Drone's 10 hexes count the way around the walls. \*An EMP Burst still reaches its 3 hexes through a wall once it goes off.
- \*Special Delivery (Black Courier) follows the same rule. \*Cart Mart deliveries onto your own hex don't. Sky Lift is unchanged: its text says it goes over walls.

## Ping: a Signal Hunter Ability (Jason, 2026-12-24)
Jason: "a somewhat uncommon Signal Hunter ability that shows all enemies in a Fog of War", then "Build Ping". (engine/ping.js)
- Once per fight, no time used: for 30 s of fight time the whole party sees where every enemy on the map is, and smoke doesn't block the party's sight (their Drones' neither).
- Enemies nobody has found show as signal dots on the players' map and mini-map only. They aren't found by it: they wait at 0%, stay off the Turn Puck, and can't be targeted.
- A Ghostwalker hidden by Unseen Movement gives no signal. \*Neither does anyone Erased.
- Needs Signal Map and Technology 3; 5 balls to start (the same as Replay). \*The dots blink for the last 5 s.

## Poise stops a thrown Propane Tank's interrupt (Jason, 2026-12-24)
Asked whether Poise should stop it, Jason: "Yes, tanks only". This changes the 2026-12-21 rule for Propane Tanks; a thrown Chair or Crate still always interrupts.
- Someone hit in Preparation or Execution may spend 1 Poise to keep their action going (NPCs do it by themselves, or the GM is asked after "Turn off Poise"). \*The phase multiplier on the tank's damage still can't be cancelled. \*Two people on the hex: each is asked in turn.

## Flyover: a Drone Shepherd Ability (Jason, 2026-12-24)
Jason: "Can you create a Drone Sheppard ability that reveals the Fog of War as well?" The name and every detail here are \*Claude Code's picks. (engine/flyover.js)
- \*While the Drones are on Observe, the whole party sees where every enemy they can fly to is, as Ping's signal dots (nobody is found or woken by it, and they can't be targeted).
- \*10 hexes of flight for each Drone in the air, counted around walls. Walls, closed doors, and smoke stop them. A Ghostwalker hidden by Unseen Movement doesn't show.
- \*Outside a fight, the GM tells them if anyone is lying in wait nearby.
- \*Needs Eye in the Sky and Awareness 3; 5 balls to start (the same as Ping).

## Signal to Noise: a Signal Hunter Ability (Jason, 2026-12-24)
Jason: "we need to give them a new ability that shows Black Market trust levels, but in a totally unique way" separate from Black Couriers. The name, the look, and every detail are \*Claude Code's picks. (engine/dealersignal.js)
- \*Every Black Market dealer has a live wave by their name. Smooth = trustworthy; the more static, the likelier they are to cheat this character. No number, no word, always on, no roll, nothing to spend.
- \*It shows the real chance (honesty, clean deals, Insight), so it clears up as trust builds. It never changes the chance: that stays the Black Courier's side.
- \*Insight still gives the exact honesty and percent, and lowers the chance.
- \*Needs Cold Read and Intuition 2; 5 balls to start.
- Same day, Jason on the first version ("too obvious it's a scribble moving from right to left"): the line is now live, a new shape every frame (`waveAt`), "a tiny bit tricky": for a moment a trustworthy dealer can read as risky, a risky one as trustworthy or a cheat, and a cheat as risky. \*About 0.8-1.6 s at a time, 3 out of 4 stretches of 5 s; never two steps off, and right at least 75% of the time.
- Jason: "Add a static sound that plays quietly while the tab shows the line. The sound should match the line somehow." The sound is set from the drawn line itself (`voiceOf`, ui/dealersound.js): \*a clean signal hums, static hisses and crackles. Effects volume.
- Jason: "you would need to click each dealer to see their line first, otherwise all would play over top of each other." Each dealer has a \*"tune in" / "tune out" button; one line at a time.

## The Eye Ball (2026-12-25)
Jason: "I want another extremely rare Ability added. The Eye Ball. Unlocks after the highest Aim Ability that reduces your aim time and Vector score 100+. One ball only. When using a tripod and maximum aim actions, an eyeball icon can be toggled on. Doing so adds Amp x4 but also +6 seconds of preparation and recovery." Approved from "03 Other Resources/The Eye Ball Preview.html" (look and rules: "1 yes 2 yes 3 yes").
- The highest Aim Ability is Quick Aim V. A Vector Score of exactly 100 is enough. 1 ball.
- The Amp works like every other Amp: it raises each multiplier above ×1 and multiplies with the attacker's other Amps (a critical is 16 times the damage, a critical on a target in Recovery 64 times).
- Preparation and Recovery each get the full 6 seconds; Attributes and Skills never shorten them.
- \*The eye shows in the Fire Gun window once the Tripod is up on that gun and you're prone; it opens at 4 Aims. Held Aim and Deep Breath count as Aims. \*It starts closed for every shot.
- \*Not on a Called Shot or a weapon without multipliers (an Amp would do nothing there).
- \*It is not a pool ball: no 10 Milestone wait. Its card is Perception's gold.
- Files: engine/eyeball.js, EYE_LOOK in ui/ballfx.js (the iris always faces the viewer), tests/eyeball.test.js.

## Base Ball (2026-12-25)
Jason: "Another extremely rare ball. Base Ball. Unlocked at STR 13, and Vector Score 70+. Double your Throw Range and Thrown Weapon/Object damage." Approved from "03 Other Resources/Base Ball Preview.html" ("1 Yes 2 Yes 3 Yes"). 1 ball.
- Range x2 for grenades, throwing one back, the Spear, Chairs, Propane Tanks, and Crates (1 hex becomes 2). Being prone and throwing back still halve it first.
- Damage x2 for the thrown Spear, every grenade, and thrown objects. It is its own multiplier, so an Amp raises it (Amp x2 makes it x4). Thrown objects never use Amps: a plain x2.
- \*A grenade counts as yours even if you drop it. \*Rockets and Drones are not throws. \*The number a throw has to reach still goes up by 1 per 2 hexes. \*Not a pool ball: no 10 Milestone wait.
- Files: engine/baseball.js, `spin` in ui/ballfx.js, `baseball` in ui/ballskins.js, tests/baseball.test.js.

## The Marble (2026-12-25)
Jason: "Simple but effective extremely rare ball. The Marble. Requires Vector Score of 80+. Athletics of 5+. one ball only. Effect: +5 Move Speed". Approved from "03 Other Resources/The Marble Preview.html" ("1 yes 2 yes"). 1 ball.
- Hydraulic Legs double the +5 too (Jason). The Lawnmower Minigun halves it along with the rest.
- It raises the most hexes Momentum Attack can count. A Mech keeps its own speed.
- \*Shown in Dexterity's color. \*Not a pool ball: no 10 Milestone wait.
- Files: engine/marble.js, `moveSpeed` in engine/rules.js, `MARBLE_LOOK` in ui/ballfx.js, tests/marble.test.js.

## The Bowling Ball (2026-12-25)
Jason: "next extremely rare ball: The Bowling Ball. Requires: Momentum Attack, STR 16+, HTH 16+, Vector score 100+. Effect: Momentum Attack movement adds +0.75 per hex instead of +0.25", then "also the bowling ball doubles the drift distance". 1 ball (Jason).
- The hexes that count still stop at the Move Speed.
- The Rocket Hammer's own 2 hexes get +0.75 too (Jason): x1.5 becomes x2.5.
- \*The drift is the slide after a Sprint. The Recovery takes the same time, so the slide is twice as fast. Walls, closed doors, Mechs, and the edge still stop it.
- Look (Jason): "Id rather it be an all black, very shiney/glossy ball", with three finger holes (the preview's red one was turned down). "The bowling ball light reflection should have a curve to it": the window reflection bows with the ball.
- \*Shown in Strength's color. \*Not a pool ball: no 10 Milestone wait.
- Files: engine/bowlingball.js, `BOWLING_LOOK` in ui/ballfx.js, tests/bowlingball.test.js.

## Earth (2026-12-25)
Jason: "Next extremely rare ball: Earth. Requires HTH 10+, Resist Death 3+, Resilience 3+, Navigate 3+, Vector Score 60+. Effect: You heal 1 Stability and 1 Core every second." Then: "For earth, use your defaults. one ball only, and it looks good" (from "03 Other Resources/Earth Preview.html").
- It stops while they're down (0 Core): someone has to get them back up, and the death save still comes.
- It works between fights too. \*That follows the play clock, so passed time counts and nothing heals while the session is paused. It is the only thing that heals by itself.
- \*In a fight it follows the fight's clock, so it waits while anyone rolls. \*Stability and Core only: never armor or an NPC's Extra Stability. \*No line in the fight history for each second.
- \*Shown in Health's color. \*Not a pool ball: no 10 Milestone wait.
- Files: engine/earth.js, `earthTick` in net/lobby.js, ui/earthball.js, tests/earth.test.js.

## The other seven planets (2026-12-25)
Jason asked for ideas with Earth's formula (one Attribute at 10, three Skills at 3, Vector Score 60; 1 ball each), then: "Saturn is a bit strong. Reduce to one ring, but it comes back every 60 seconds. For Jupiter, increase it to 5 hexes, but it doesn't affect movement towards the player. For Uranus, require a Critical hit. For Neptune, lets think of a new ability. The others you made i like", and: "For Mars, lets nerf it to x1.25. all your others use defaults. planets look great. Neptune gets pressure".
- **Mercury** (REA; Dodge, Initiative, Vehicles): the Decision meter fills twice as fast. \*With Reflex Wiring, four times.
- **Venus** (CHA; Persuade, Deceive, Psychology): enemies can't attack you until you attack someone. An explosion aimed at someone else can still hurt you; the last one standing can be attacked. \*Drones that shoot by themselves, marking someone, and smoke don't count as attacking. \*An area attack can't be aimed at your hex unless someone else to attack is on it.
- **Mars** (STR; Melee, Firearms, Intimidate): each enemy you defeat adds +0.25 to your Amp (×1.25, ×1.5, ×1.75...) until the fight ends, times any other Amp.
- **Jupiter** (WIL; Self-Control, Brawn, Intimidate): enemies within 5 hexes move at half speed, unless they're moving toward you. \*Checked all along the way. \*Two Jupiters don't add up.
- **Saturn** (DEX; Composure, Dodge, Athletics): one ring, up at the start of each fight, stops the next hit that would damage you, even a small one; back 60 s later. \*What lands at the same moment (a burst's three) is one hit. \*Fire and nanites go around it.
- **Uranus** (PER; Awareness, Investigate, Technology): critical hits knock people prone, any kind of attack, never a Mech. \*Explosions and Drones too.
- **Neptune** (INT; Mathematics, Investigate, Intuition), Pressure: each hit in a row on the same enemy adds +0.25 to a damage multiplier of its own; it starts over when you attack someone else. \*The first hit is plain, the second ×1.25, the third ×1.5. \*A miss doesn't end it. \*One attack counts once.
- Files: engine/planets.js, engine/planetfight.js, ui/planetballs.js, tests/planets.test.js. Preview: "03 Other Resources/The Planets Preview.html".

## The Golden Token (2026-12-25)
Jason: "The ball would look like two halves of clear plastic, with a gold arcade token that rattles around inside of it." Needs Charm 17 and a
Vector Score of 180, 1 ball. "Use the Golden Token in your ability tab / One time use."
- The next Milestone drawn offers three Abilities that have never been in the character's pool, 1 ball each, even from other Classes: "only those,
  and only once. Its a way to guarantee a choice of 3 never-before-seen abilities." A Milestone whose cards are already drawn doesn't use it up.
- "leave out abilities that could possibly do nothing (assume characters are "naked") ... and leave out the II-V upgrades". The lists, with the
  reason for each, are `TOKEN_LEAVES_OUT` in engine/goldentoken.js: upgrades, needs another Ability, a Skill or Attribute, gear, the Black Market*,
  Cybernetics, Drones, Null*.
- Lock-On: "you could get all three if you used the lock ability on the two you didn't pick". Cards locked earlier wait for the next Milestone, so
  all three offers are new*.
- One Free Reroll at that Milestone draws from the same pool*. The spent token stays on the Abilities tab as "used"*. It asks before it is used*.
- For characters made before this, everything in their pool, offered, passed on, banned, or locked counts as already seen.
- The plastic is "a tiny bit scratched up and a tiny bit foggy".
- Jason said yes to leaving out Black Market Abilities and keeping the Ghost Eyes ones that work without a Null roll.

## Full Moon (2026-12-25)
Jason picked "Moon Phases": the Amp follows the moon, ×1 at the new moon up to ×2 at the full moon. "CHA 10, Self Control 3, Awareness 3, Animal
Ken 3. Vector score 100+", 1 ball*.
- One full cycle every 2 in-game days, by the play clock (Jason chose this over the real 29.5-day moon), so rests and the GM's Pass time move it.
- A campaign starts at a new moon, so it is full at midnight every second night*. The Amp follows how much of the moon is lit (×1.5 at a half moon).
- It multiplies with other Amps. The Ability's card shows the phase and the Amp right now*. The ball shows the phases one after another*.
- Without a play clock (Explore Features) the Amp is ×1*.

## The Soccer Ball (2026-12-25)
Jason: "Requires: Dex 10, Athletics 3, Composure 3, Vector score 50+. Effect: Reduce the time it takes to throw back a grenade by 80%". 1 ball (approved).
- Preparation, Execution, and Recovery each take 80% less. The usual 0.1 s minimum per phase stays (approved).
- Normal throws are not faster. Pulling a Sticky Bomb off (a failed try, 0.5 s) is not changed*.
- The Golden Token can offer it*, like Return to Sender: a character without gear can still throw one back.

## Two secret balls (2026-12-26)
Jason: "After Vector score 70%+, there is a 1% chance one secret ball will be in the pool." Changed the same day: "Lets make the secret balls have a 5%
chance instead (1 in 20)". At each Milestone, one is in that Milestone's pool as 1 ball; it still has to be drawn. "Mention them nowhere": no pool
list, chances, Golden Token, claw machine, Handbook, or GM menu shows them. (Jidōhanbaiki shows the ball itself when it is in the machine.)
- Telepathy (every Race but Human): a new WIL Skill at level 1, raised with XP: "You can communicate non-verbally to others you can see."
  The GM's Skill menus list it only once somebody has it*.
- 26letterpublishing (Humans): tap the logo on the Abilities tab, it vanishes, and the phone rings. Answered: "hello?", then 1,111 Karma and 77 Yomi.
  "They call back again in 15 seconds. If declined again they get nothing." Once per character, and never again.
- Not during a fight*. A call cut off by dice, a check, or a reload rings again and isn't a decline*. The word "hello?" is 5.5 s into the
  recording, so the call skips the first 4 s*. The GM's Inbox says nothing*.
- "The secret balls should have question marks for their descriptions": the card, its details, and the Abilities tab say "???"; the label too*.
  The names still show, and the Telepathy Skill on the sheet still says what it does*.

## Examine Balls in Explore Features (Jason, 2026-12-26)
- "add a big "examine balls" button that opens up a scrollable list of every ability ball. clicking one will bring up how they look in a Milestone." "It should also show the ball requirements."
- The button is at the top of the Animations tab. Every ball, in sections, with its lowest requirements; a tap shows a real Milestone card with that ball. Nothing is given.
- *The number on the card is how many balls it has when its requirements are just met.
- All 91 hallucinations were already listed there. #54 (the Training Dummy) couldn't play; its button now opens practice first.
(* = mine, not confirmed by Jason.)
- The two secret balls: "require the Konami code to be entered while looking at the balls to show them." Keyboard only: "it requires a pc. thats fine". \*They're gone again once the list is closed.
- Order (same day): "rare balls are at the bottom and more common ones are at the top. Base these ratings by the maximum possible balls the ability could have." Sections by that number (`mostBalls`), Vector Score balls included. \*Ban Hammer (its passes) and Overwrite (1 every 12 Milestones) have no top: ranked at 12 and 1. \*Secret ones last.
- The One's ball: "glowing too much. make it way more subtle." One soft light behind it, a rare glint, less shine.

## Solar Eclipse (Jason, 2026-12-26)
- "Requirements: NUL 15+, Vector Score: 120+, One ball. Effect: There is a 50% chance your hallucinations will instead send to another random PC."
- Jason's answers: any other PC whose phone is connected can get one, even without Ghost Eyes. If nobody can, it stays with the owner. Real prizes go to whoever receives it. A received one is never sent on, even by another Solar Eclipse. Only the GM is told, in the Inbox.
- The ball: "have the shine around the eclipse look a bit more radiant and slightly more animated."
- *A PC is passed over, and the next one is asked, when they already have that hallucination waiting, it's too early in the campaign for them, or it needs something of their own they don't have (Ghost Eyes' hidden information, the Stats view, a touch screen).
- *The Newbie Room's "Queue all Hallucinations" is never sent on. #89 is never sent by itself: it follows #88 for whoever saw #88.
(* = mine, not confirmed by Jason.)

## The ball note on Milestone cards (Jason, 2026-12-26)
- The "x8 = 8 balls in your pool." line is gone. The number on each card now has an asterisk ("x4*"), and the text under the cards starts with one: "* The higher the number, the more common the pick! ..."

## A closer look at a ball (Jason, 2026-12-26; approved the same day: "i approve the ball zoom")
- "When a ball is clicked on during a Milestone description, have that ball zoom in close to the camera. the player can rotate it by dragging. clicking away from the ball puts it back. do not add text that explains any of this". No words, labels, or hints anywhere.
- *The number beside the ball counts as the ball. Escape puts it back too. The cards go dark behind it. Let go while dragging and it keeps turning for a moment.
- *Balls that turn by themselves (Base Ball, the Marble, the planets...) keep turning until the player takes hold. The Eye Ball's eye turns with the ball. Solar Eclipse: dragging swings the moon around the sun.
(* = mine, not confirmed by Jason.)

## Ball descriptions leave things to discover (Jason, 2026-12-26)
- "Too many ball descriptions give away too much information. For example i want players to discover that this ability works on drones." (the Existential 6 Ball)
- *The line drawn: a description says what the ball does, what it costs, and its limits. Bonus interactions with other rules are left out, on the card and in the window that opens from it. The rules themselves didn't change.
- *Cut: Drones (6 Ball, Double Tap, Venus), Nine Pins' damage and its chain, Mars with other Amps, rests moving the moon, whose prize it is with Solar Eclipse, an award of the Magic 8 Ball, other Classes in the Golden Token's example.
(* = mine, not confirmed by Jason.)

## The 4 Ball needs Showstopper (Jason, 2026-12-26)
- "the 4 ball shouldnt work if you don't have showstopper. it should just say you get max awards from showstopper"
- Always ×1.5, but only for someone who has Showstopper. Showstopper can now be offered to someone who already has the ball.
- Choosing every NPC's first action still works without Showstopper, and the ball can still be offered without it (Jason chose this).
(* = mine, not confirmed by Jason.)

## Class Ability descriptions leave things to discover too (Jason, 2026-12-26)
- Overwrite: "Another example of too much info. Don't bother mentioning misses don't use it up. Let players discover this."
- *The same kind of line was cut from Mark, EMP Burst, Hunter-Killer, Smoke Drop, Advanced Lift, Fetch, Weighted Dice, Signal to Noise, Ping, Hurt Me More, White Phosphorus, Aftermarket, and Mandela Teleport. No rule changed.
(* = mine, not confirmed by Jason.)

## Shorter Ability descriptions (Jason, 2026-12-26)
- "Less is more with these descriptions." Then: "if those were your suggestions earlier, i approve them all." 23 texts shortened (classabilities.js; Poise Under Pressure, Energy, and Jidōhanbaiki in abilities.js), and the note under the gumball machine is gone. No rule changed: what the old texts said still holds.

## The GM knows about claimed Network tasks (Jason, 2026-12-26)
- "I think the GM needs to know the details of all claimed network tasks, and who claimed them. They should get an inbox notification with minimal info "Player A has accepted "wear a hat"" and the network tab should give the FULL details of the task."
- Claim puts one line in the GM's Inbox (kind "network", so Read Receipts never shows it). The Network tab's "Tasks right now" shows the whole text of every claimed task (gmnetwork.js `taskDetails`), *what they have to report, and *their answer once they tap Done. *Tasks nobody has claimed still show only their short name.
(* = mine, not confirmed by Jason.)

## The Network's logo: the eye (Jason, 2026-12-26)
- Jason picked logo 1 of 6 (the pixel eye from the lore videos, redrawn), animated: "the iris/pupil should go back and forth from their current look to circular". "Maybe we could put the eye icon somewhere small in a corner, both on the phones and in the app itself for Network tasks", then "perfect" to the preview, where top right (in place of the blinking dot) was my pick.
- `ui/networkeye.js`, used by ui/netsection.js and both cards in ui/netachievement.js. It holds still ("see if animating it is perceptable. if not don't animate it": at 30 pixels wide it isn't). *Magenta on OBJECTIVE FAILED. The green pins stay.
(* = mine, not confirmed by Jason.)

## An NPC's damage multiplier never goes below ×1 (Jason, 2026-12-27)
- "Im not a fan of a multiplier being allowed at 0. i think x1 should be the minimum". Melee ± and Firearms ± now stop at ×1 (they stopped at ×0*), in the damage and in the editor's hint. ×1 is the plain damage dice.
- *Penalties from other rules (a blast's ×0.5, the Redline crash's ×0.5) are unchanged.
(* = mine, not confirmed by Jason.)

## A secret 1D4 for the Vector Score at each Milestone (Jason, 2026-12-27)
- "After Milestone 5 each milestone also rolls 1D4 in secret. 1- nothing happens, 2-3 = +1% to Vector score, 4 = +2% to Vector score". engine/network.js `milestoneRise`, called by LobbyHost.milestoneComplete. +1% a Milestone on average.
- *From a character's sixth Milestone on. *Each living character rolls their own. *Nobody is told, the GM included: the score just moves (the GM can see it on the Network tab).
- "A Milestone a character earns alone will count." (Superior Reverence, Revered Advancement, a Keyword's, the GM's Give): it rolls the 1D4 too, *and it counts toward the first five (party + own). *It happens before the Ability choices are drawn, so those use the new score.
(* = mine, not confirmed by Jason.)
- Bug fixed (Jason: "Fix the bug"): undoing any item use cut a Vector Score above 100% down to 100%. It now stops at 200% like everything else.
- "The Handbook should mention it" (the secret 1D4): queued for the next #commit of the book.

## The Network ratings rise by themselves (Jason, 2026-12-27)
- "id like some way that the Network stats raise on their own, based on the characters stats and their Vector score. Never Elimination, but the rest would slooooowly increase by themselves after Vector score 50+ ... around 80 Milestones or 20 sessions before any of them go over 50%." To my suggestion: "i like this. build it".
- engine/networkgrowth.js, at Begin Session, from a Vector Score of 50% (*counted after the session's +3-5%): one of the five is drawn like a ball (1, +1 for every 2 levels in the better of its two Skills), then a secret 1D10 must beat its number for +1. Finance: Gambling, Mathematics. Punctuality: Vehicles, Navigate. Criminality: Thievery, Firearms. Observation: Computers, Awareness. Reputation: Deceive, Intimidate.
- Simulated: the first one over 5 comes around session 21 (a specialist about 17). They never fall by themselves; the GM can still type any number. *The dead don't roll. The Cue Ball keeps all at 0.

## Chaotic Nature (Chaos Engineer; Jason, 2026-12-27)
- "After Milestone 2, it gains 1 Ball. Each additional Milestone doubles its balls, up to 16. Then each milestone halves the balls, down to 1." "Each Milestone gain 1D4 to your Vector score. Completes Network Tasks reduce your Vector score by an additional 2 per task", then "1D6 instead of 1D4". Approved on Chaotic Nature Preview 2.html: ball, icon, card text, and that it needs no Attribute or Skill, starts at the next Milestone, counts Milestones earned alone, and adds to the secret 1D4.
- *Milestones earned alone count for its balls too. *Unwritten still means a task takes nothing at all.
(* = mine, not confirmed by Jason.)

## Black Market tasks on The Network (Jason, 2026-12-27)
- "if the GM makes a task they can check a box that says Black Market. If they do it allows the Task to pay in Karma or Yomi, and the look is red text on a black background. It should glitch just a little bit more than standard Network glitches, and it should have a different font." Red here is his exception to "red is reserved for game-wide pauses".
- Look: Black Market Task Preview 2.html. "i don't like the glitch where the giant skull appears. The font looks too Gothic", then "typed threat is perfect" (Special Elite).
- "doing a Black Market Task should increase yout Vector score by 1D4": in place of the usual drop, when the GM approves it. *Chaotic Nature's extra 2% doesn't apply, and *Unwritten doesn't stop the rise (its card says the score can still go up). *Nobody is told, like the usual drop.
- *Every step of a chain has its own box. *Random tasks are never Black Market. *Yomi pay stays off the stream overlay. *The full-screen cards after the GM's answer keep the Network's look and say YOMI.
(* = mine, not confirmed by Jason.)

## Collapse has no limit (Jason, 2026-12-27)
- "no limit (except when someone is watching. The GM can say the player must spend Exertion for more difficult requests)". The app only shows the card, so nothing changed there; the Handbook paragraph says it. *The card's text stays as it is.
(* = mine, not confirmed by Jason.)

## Mandela Effect's Difficulties are suggestions (Jason, 2026-12-27)
- "Someone has been dead for three years" stays at 20, "but tell the GM this is just a suggestion. If the GM doesn't want to allow the player to 'deathnote' someone at any time just because they got NUL 20 don't allow it. Give more than 3 examples". Handbook only; the app has no table. The five new examples and their numbers: "This is all good!"
(* = mine, not confirmed by Jason.)

## No switch for the next chapter's title (Jason, 2026-12-28)
- "This toggle is not needed. Remove this paragraph and remove the toggle": the Script tab's Ghost Eyes checkbox is gone. *Hallucination #40 stays and is always on, also in rooms where it had been turned off.
(* = mine, not confirmed by Jason.)

## Hallucination #36 is replaced (Jason, 2026-12-28)
- "That hallucination is wildly overcomplex for the effect. Remove it. Change it to a hallucination that creates a new Black Market Task that asks the player to kill another PC. Clicking on it would make it glitch quicky out of existence."
- Preview: `../03 Other Resources/Kill Task Hallucination Preview.html`, approved 2026-12-28 ("put it in"). In the app as #36, ui/killtask.js.
- *In the preview: JUST FOR YOU, "Kill [PC].", 5000 Karma, a tap anywhere on the card (its buttons too) ends it in about 0.8 s with a static burst.
(* = mine, not confirmed by Jason.)

## Hallucination #33 is replaced (Jason, 2026-12-28)
- "The hallucination that shows you a hidden attribute should be removed. Theres too short of a window for it to have any effect. Replace that hallucination with one where all your attributes are renamed for 4 minutes, to similar words (Health becomes Constitution, Dexterity becomes Agility, etc)"
- Preview: `../03 Other Resources/Renamed Attributes Preview 2.html`, approved 2026-12-28, with Charisma for Charm. In the app as #33, ui/renamed.js. *It starts when the player opens the Attributes tab out of a fight, and keeps going through checks and fights.
- "Dont abbreviate the attribute alt names for the hallucination": full names everywhere, also where the app normally shows only STR, DEX, and so on. *The small label under the Rating is hidden meanwhile.
- *The other words: Might, Resolve, Wits, Senses, Charisma (Jason), Reflexes, Void. *Everywhere on that phone, colors and numbers unchanged.
(* = mine, not confirmed by Jason.)

## Hallucination #35 is removed (Jason, 2026-12-28)
- "remove it": the title that turned into the player's exact Vector Score. Players can already see the score on their Network Profile. Replaced the same day (below).
(* = mine, not confirmed by Jason.)

## The new #35: "You are completely predictable" (Jason, 2026-12-28)
- "i like your idea": the Network Profile reads "Vector Score: 0%", "You are completely predictable.", and a NEXT ACTION line. "use the player predictions only, except #4 / After they tap remove #5 and use the rest": seven predictions, four answers (the lists are in the preview).
- Preview: `../03 Other Resources/Predictable Hallucination Preview.html`, approved 2026-12-28 ("yes"). In the app as #35, ui/predictable.js. It starts in the Network tab outside a fight and ends early if they leave the tab. *A tap anywhere on the profile gets the answer; three rounds, none repeated; then the real score is back. *It isn't a true one.
(* = mine, not confirmed by Jason.)

## Black Market dealers can be removed (Jason, 2026-12-28)
- "If a no show happens and a signal hunter tracks them down and kills them as revenge i don't want the same dealer to show up in the future", then "in the gm settings. they can choose from a dropdown list of dealers to remove."
- GM Settings › Black Market dealers. A removed dealer never comes online again in that campaign (kept with the room and in campaign files).
- *If they were online, another dealer comes online at once and takes over their listings. *Paid orders stay open for the GM. *Players aren't told. *"Bring back" puts them in the draw again from the next session on. *The last dealer can't be removed.
(* = mine, not confirmed by Jason.)

## Hallucination #92: "hello, [player name]" (Jason, 2026-12-28: "i love it. #commit")
- The idea: "Similar to the "i see you" hallucination, this one would require that one to have been activated. It triggers on wakeup, already on screen. Its a black screen with green text", three choices, three rounds, "each unique to the previous answers", "two of the branches could give a reward, like karma or a weapon, and if the player is rude a punishment, like -10 Karma or -1 reverence".
- Approved on `../03 Other Resources/Hello Hallucination Preview 5.html`: the lines, the rewards (+20 Karma; a Family Heirloom), the four rude endings (-10 Karma twice, -1 Reverence twice), and "3 as it is now".
- The end: "Random symbols start to overtake all the characters, then every space. Then the symbols start to reveal the app beneath it"; "instead of the symbols looking green at the end just have them reveal the background"; "It should sound more creepy"; red "we will meet someday" that "blinks out character by character"; "Remove the black stroke from the red text".
- *"i see you" (#2) counts if this phone has shown it in any campaign. *It plays from the start (neither elaborate nor in between). *The choices appear after the first touch, so that touch can't pick one. *A fight or a GM's check ends it; cut short before the last answer, it comes back later. *Someone who hasn't found Reverence yet loses 10 Karma instead. *Karma and Reverence never go below 0. *The GM gets one Inbox line saying what it gave or took. *Reduce flashing: the letters are cut out without flickering.
(* = mine, not confirmed by Jason.)

## Hallucination #93: H*xbert, the arcade game that plays itself (Jason, 2026-12-28: "Its perfect")
- The idea: "A Q-Bert parody. Suddenly the map raises segments to look similar to a Q-Bert board. Suddenly the game is playing itself." He lights every hex and it ends; "the player can click hexes or squish enemies to speed up the process"; "Q-Bert dies at least once and his remaining lives goes from 3 to 2"; he can't be squished, "but clicking him will cause "$%#&@!" to show above its head"; "Use his same mouth-look".
- "Hallucination happens at anytime outside of combat, while the stats screen is not showing."
- Preview 1: "its just a tad too similar to Q-Bert. Make him have a bit more fur and have patches of orange and purple furr. Other than that you went above and beyond!" Preview 2 approved: `../03 Other Resources/Hexbert Hallucination Preview 2.html`.
- *He dies exactly once. *One of the elaborate ones (session 4 or Milestone 20), like the other games. *It waits until the player is there (kind "waits") and the whole map is on screen. *It pauses under an open sheet or card. *A fight, a GM's check, a dice window, or switching to the Stats view ends it, and it doesn't come back for the rest. *Every token on the map is thrown off and dropped back. *Reduce flashing: no flashes, and the win colors change slowly.
(* = mine, not confirmed by Jason.)

## Hallucination #94: the Mimic (Jason, 2026-12-28: "one and done, its perfect")
- "The next time the player taps or presses the Turn Puck, inside or outside of combat, it animates into a monster, where the HP icons are its teeth. It acts like it tries to bite the tap. Then spins around 360 and is normal by the time it rotates."
- Approved on the first preview: `../03 Other Resources/Mimic Hallucination Preview.html`, with what it shows: the ten marks on the wall are the top teeth, the next ten the bottom ones, lost HP is missing teeth, armor is teeth too; eyes, a tongue, a second snap, and another tap while it is awake is bitten at too (three bites at most). About 3 seconds.
- It is a simple one, from the start, like the cheeseburger (Jason: "its good as is"). *The tap that wakes it doesn't open a slice. *The fight goes on meanwhile. *A hit shown on the puck, a dice window, a GM's check, an open sheet, or a popup ends it.
(* = mine, not confirmed by Jason.)

## Hallucination #95: the whiteboard impostor (Jason, 2026-12-28: "Its good! push it!")
- "It would need to both be convincing its another player, and then later obvious its not." And: "if you get to a point where it's too complex to code (how would it finish a line the player was drawing?) then simplify it. This hallucination wouldn't even show if the gm never shares an image, so don't strain yourself".
- Approved on the first preview: `../03 Other Resources/Whiteboard Hallucination Preview.html`. It borrows the color of a player who is in the room and hasn't drawn; points things out, circles what this player draws, copies their lines; then "this isn't [name]", the words turn this player's color, "it's you", and all the lines gather into their Network portrait, which blinks. The real player drawing skips to the ending. No sound.
- *A simple one (from the start; pictures are rare enough). *It writes the first word of a long name. *Closed before it gave itself away: it waits for the next picture. *A fight that starts, dice, or a GM's check ends it. *With another hallucination playing, it starts once that is over, if the picture is still open.
(* = mine, not confirmed by Jason.)

## Hallucination #96: the actual glitch (Jason, 2026-12-28: "reduce the volume of the glitch by about 10% and push it")
- "Next time a menu is clicked the previous screen and the new screen get overlapped incorrectly. Such as the combat map or stats screen still displays while the tabs are open. Moving to a different tab still shows the previous tabs data. Scrolling only scrolls portions of things. Triggers when a menu changes the screen in a big way."
- His phone showed the first preview as raw code: "lets take this as a sign. After 5 clicks show the code like in the screenshot i sent. Then have the app glitch back to the app, using the same effect as in the death save."
- "At the very end, just as the static starts to appear, add some crazy unique glitch sound"; then "its great, but the sound starts about 3 seconds too early". The sound plays the code on screen as if it were a sound file.
- Approved: `../03 Other Resources/Glitch Hallucination Preview 5.html`, with the sound at 90%.
- *A simple one (from the start). *Only outside fights; a fight, dice, or a GM check ends it, and if the code had not shown yet it tries again at a later menu. *45 seconds without a menu change shows the code anyway. *The tabs, close buttons, and corner buttons stay clear. *The code names no features.
(* = mine, not confirmed by Jason.)

## NPC Skills have no cap (2026-12-28)
Jason: "I think there shouldn't be a cap, but it's suggested the GM never goes higher than 6."
- The NPC editor takes any whole number from 0 up, and Quick NPC's + no longer stops at 6. Both say "6 or less suggested" (`NPC_SKILL_SUGGESTED`).*
- Unchanged: the Skill level Quick NPC suggests by Milestones still stops at 6.*

## NPC Ratings go to 20 (2026-12-28)
Jason: "We might have to update the NPCs so their attribute ratings can get to 20, using the same dice flow. Longer campaigns will need NPCs rolling D12's to keep up with the players"
- 17 = 1d12 + 3d10, 18 = 2d12 + 2d10, 19 = 3d12 + 1d10, 20 = 4d12 (`dicePoolForRating`, `TOP_RATING` in engine/dice.js). Players still need Mastery! for d12s.
- Quick NPC's suggested Level keeps rising 1 every 5 Milestones: 17 at Milestone 80, 20 at Milestone 95.*
- OP Johnson is maxed out, so he is Rating 20 now.* Explore Features' own Rating menus go to 20 too.*

## Quick NPC gear (2026-12-28)
Jason: "Use that space for a dropdown menu for basic weapons and armor." After the preview: "I like the 8 weapons you mentioned. Let's use those, plus a Katana. For the Armor, let's use the Trench Coat, The Security Vest, and Kevlar Vest."
- `QUICK_WEAPONS` and `QUICK_CHEST` in engine/npcgear.js; menus in ui/quicknpc.js (Encounter tab and + New NPC in a fight). Both start on None.* Every copy in a group gets the same gear.*
- The card in a fight is wider on a computer (740 px) so the menus fit beside the settings.*

## Test all Hallucinations (2026-12-28)
Jason: "I think that button should be renamed to "test all hallucinations" and it will open a tab for a new character that is capable of seeing all the hallucinations. Currently the test character can't see the stats page. Instead of "queueing" them all, have a 0.5 second wait period between hallucinations, and have the most possible "waiting" as the app allows. Make sure that all of them are capable of playing. After 2 seconds, if zero hallucinations are triggered, display a hint on where I should click to trigger the next one." Then: "If all the hallucinations play, have the hint say "all hallucinations have been displayed"" and "Make sure that the hallucinations follow the rules too. Don't have 096 show up until it's allowed to."
- The Newbie Room's Party tab opens a new tab with a new character. Each click makes another one, starting from the first hallucination.*
- Rules kept: #92 after #2, #69 after #47, #79 after #67, #89 after #88 and then Begin Session, #87 at Begin Session, #81 at a Milestone. The session and Milestone waits that hold back elaborate ones stay open, as everywhere in the Newbie Room.*
- The test character has every Attribute at 10, both currencies, and five Network tasks.* Waits longer than 20 seconds become 8.* What the room lacks (another player, a ball, a Black Market task) is a sample.*
- On a computer, holding the right mouse button is the two-finger lens, for this character only.* Unlock cards don't show for them, except Milestones.*
- The hint also shows while one is on screen for 2 seconds and needs a tap to go on.*
- Also fixed for real games: #64 (the broken jingle) was forgotten when a fight ended before it played.

## Why a button is gray, and Put Away (2026-12-28)
Jason: "In a test game, I couldn't figure out why this gun was grayed out, or why I couldn't melee attack. If you click the grayed out button, have the text that explains why you can't press it (in the box) glow rainbow or flash white (randomly) for 3 seconds." Then: "There was no option to holster a gun to get my hands free, or change if I wanted it in one hand or two, so I couldn't Melee attack at all and was defenseless."
- The reason under a grayed-out action glows or flashes for 3 seconds (`ui/whynot.js`). No Flashing Effects always gets the rainbow; reduced effects lights it without moving.* Long reasons wrap instead of being cut off.*
- **Put Away** is an action. Asked how long it takes, Jason picked "Same as Draw": 1 s for most weapons, counted as Recovery, with the same fast-draw and slow-draw changes.
- Two-handed guns always need both hands. Jason picked "Put Away only" over a one-hand switch.
- With more than one weapon in hand, the one that fills the most hands goes first, then an empty one.* A gun that's set up needs Pack Up first.*

## No ammo, pictures that never arrive, and the Explore Features warning (2026-12-28)
- Jason: "Please add "No Ammo"." An empty gun with nothing to reload it says "no ammo"; with spare rounds it still says "empty". Rocket launchers too*; a dead battery stays "empty"*.
- Jason saw "just a box with an X" twice in Examine Balls. All 263 pictures exist and draw; one lost download used to leave a broken picture until the page was reloaded. Now it stays blank and is asked for again (5 more tries over about 23 seconds, then whenever it's shown next), and a ball's card reuses the picture its ball already has.
- The Explore Features screen opens with Jason's DEBUG MODE warning, "You have been warned." in bold red (his wording and color), then one line each for the Playtest Sandbox and the Newbie Room.

## First Aid on anyone, and the claw machine's balls (2026-12-28)
- Jason: "In a Free For All I couldn't use First Aid on someone. That should be an option at all times. Players should be able to use First Aid on an enemy NPC. The GM will decide what happens after."
- The First Aid button is always there, in every mode; it's gray ("no one down here") until someone is down on your hex. Rivals, enemies, NPCs, and people who were knocked out all count; the dead don't.*
- Someone waiting for a death save: the same roll and rules as before (2026-12-12). Anyone else: a plain INT + Medical roll with no Difficulty. The clock waits while the GM sees the total and picks "Back up, 1 Core" or "Stays down".* One try each until they're back up.*
- With several people down on the hex: the ones waiting for a death save first, then your own side, then enemies.*
- The First Aid Kit and Defibrillator work on anyone on your hex too, enemies and rivals included (asked Jason, who said yes). The GM is not asked: the item does what it says. Your own side is listed first.* The Back-Alley Stim is still for allies only; it was not part of the question.
- Jason: "Update the Grab your balls hallucination game with the new balls look." The claw machine shows every ball as the Jidōhanbaiki does, with the rare ones moving.

## The new full name: Vector: DysUtopian Outliers (2026-12-29)
- Jason picked "Vector: DysUtopian Outliers" (VDUO for short) to replace "Escape the Network": players manipulate or stop the Network, they don't escape it. The capital U is on purpose: dystopia and utopia in one word.
- Approved logo for the book cover: all green, with a tall D and U. Most places still just say "Vector"; only the title and a few rare places show the full name.
- The old cover lettering of the word VECTOR is not used anywhere anymore.
- Changed in the app: the end credits (the name line and the line under the logo), the printed character sheet, and one of the random lines on the Join screen. In the app every letter is the same size: the tall D and U are only for the book cover (Jason: "too distracting" in the app).
- The Escape the Network mini-game (#87) keeps its name.*
- The printed character sheet uses the real Vector logo in white (Jason), on both sides; the tagline under it is white, with DYS in the bright pink the old C had (Jason; the printed sheet only).
- The title screen says only "Vector", with no tagline (Jason, 2026-12-29).

## No split words; phones turned sideways (2026-12-30)
- The Network's status lines never break in the middle of a word, and a line that needs two rows splits evenly (Jason).
- Long names on the round fight buttons (Nullification, Overwrite) shrink a little instead of splitting.*
- Phone on its side: text keeps its normal size, and the 26 Letter Publishing mark is hidden so it isn't behind the menu.*
- A website cannot stop an iPhone from turning the screen. Phones held sideways show a small phone turning upright in the bottom left corner, with red arrows during the turn and "TURN YOUR PHONE UPRIGHT" (Jason; approved on preview 4). The app still works behind it. If it is on screen for over 30 seconds in one go, it goes away for good on that device, in case an odd tablet sets it off (Jason).
- The title logo keeps its shape when a phone is turned sideways and back (its height follows its width). Fixed 2026-12-30.

## A thin edge on whiteboard lines (2026-12-30)
- Jason: the GM draws in white, so nobody sees it on a mostly white picture; a red marker is hard to see in a red room. Jason picked the thin edge on the preview ("Map Marker Colors Preview.html", version 3) over shifting the colors.
- Every line keeps its exact color and gets a thin dark edge, for the GM and players. Very dark colors get a light edge.
- Hallucination #95 (the whiteboard impostor) has the same edge on its lines and on the dots at the end, so it can't be told apart (Jason).

## GM tabs: Encounter in two columns, Prompt & Give with "Who" once, and a glow on Begin Session (2026-12-30)
- Jason picked "Two columns" for Encounter and "Pick who once" for Prompt & Give from "GM Tab Layouts Preview.html".
- Encounter: the party and NPCs on the left; the rules, arena, floor, encounter file, and Start Combat on the right, where they stay in sight. On a phone the right side goes underneath.
- Prompt & Give: tap the characters at the top, once. Check, Give, and Message all go to the ones picked, so one check, gift, or message can go to two or three people. Pass time, Milestone Complete!, and the Black Market total are under "For the whole table".
- "Everyone" is the start*. It skips the dead (as before), and a message to Everyone also reaches players who have no character yet (as before). Tapping Everyone while it's on picks nobody*, and the buttons turn off until someone is picked.
- A message to several players is one line in the GM's Inbox, with their names*.
- The longer explanations are behind small "?" buttons*. Check results show in the Rolls box above the tabs only; the second copy on Prompt & Give is gone*.
- Begin Session has the Milestone button's rainbow glow while no session is going: before the first one and after End Session (Jason). On a pause, Resume glows instead*, because Begin Session there would start the next session and raise every Vector Score. Nothing glows while the clock runs or a fight holds it.
- After End Session the clock bar says "session ended"*. Resume and End Session stay there, for a session ended by mistake*.

## Phone icons on the stream overlay (2026-12-30)
- Jason: "a tiny phone icon next to each player that shows what they are looking at", in the camera corner, off by default with a GM switch, "No word on change, just the icon."
- GM Settings › Stream overlay › Phone icons. A small phone in the bottom left corner of each player's camera, in their color.
- Seven icons*: map (a fight), character sheet (Stats, Vitals, Abilities), equipment (and Cart Mart), the Network, dice, a plain phone, and asleep (the phone is off, or Vector isn't open).
- Everything else is the plain phone*: the Black Market, messages, hallucinations that cover the screen, cards, settings, the home page between fights, and private rolls (self-checks, Insight, Null). The player's own phone decides this before it sends anything.
- Phones send one word, only when the screen changes. Only stream overlays get it, never the GM or other players*. A dead character's phone shows a skull (Jason), from when their window says DECEASED; with the Death saves switch off, neither shows*.

## Perfect Ten's description (2026-12-30)
- Jason approved: "You can be offered pool balls more often. Normally, after you take one, you can't be offered another for 10 Milestones." The rule didn't change. The Handbook's entry stays (the Pool Balls section explains the wait).

## Ten Ability descriptions made clearer (2026-12-30)
- Jason: "Change all ten." Wording only, no rules: The Golden Token, The Existential 6 Ball, Triple Threat, White Phosphorus, Jidōhanbaiki, The Fourth Wall, One Free Reroll, Signal Jam, Shrapnel, Well Rounded Master.
- The Golden Token's window and example, and Signal Jam's button and history line, now use the same words.

## Coin Flip and Coin Flip II (2026-12-31)
- Jason: Coin Flip "isn't very good". Now up to 3 times per session (was once). Heads is a critical success (was exactly the Difficulty) and still gives +1 Reverence; tails fails. The player doesn't call it ("no choice").
- Coin Flip II (Jason: "I like this"): up to 5 times per session, and after tails, 2 Reverence to flip again (1 with Kismet).
- Jason: II's coin is "very shiney and gold, with a 1 in 10 chance to get a 2 Headed coin". *A new chance on every toss, the paid one too. *The card doesn't mention it: players find it. *The first Coin Flip's coin is now plain steel, so the gold one stands out.
- Jason (after seeing the first version): "Id rather the effect look much more exciting." A physics-based coin with the Network's eye for tails and the logo's V for heads, heard in the air and landing on a black glossy surface, no text anywhere during the flip, a chance to spin after it lands, a mirror sheen on the silver coin, gold like a polished gold coin and not yellow.
- *About 3 tosses in 10 land on their edge and spin. *The two-headed coin hops up once more at the end and turns over, so both V's show. *A tap closes it once the coin lies still.
- How it stays fair: the toss is decided first (50/50); then a real path is worked out and the face that was tossed is put on the side that lands up.

## Cart Mart unlocks by price up to Milestone 30 (2027-01-01)
- Jason, on Tier 4 opening at Milestone 9: "I think Milestone 30 should open up the full shop, and the weapons should slowly unlock at higher prices up to that Milestone." Then: "When I said "the full shop" I meant that any weapon could be chosen in the lottery." So the number of weapons drawn doesn't change.
- Replaces Tiers 2/3/4 opening at Milestones 3/6/9. *The highest price that can be drawn grows by the same share each Milestone: 200 Karma at 1, 600 at 10, 2,200 at 20, 4,000 at 25, 8,000 at 30 (shown to Jason, who only corrected the meaning of "full shop").
- Jason, on the balls: "Instead of weapons having 0 balls and then jumping to 16 when they unlock, have it so that they slowly approach 16 in halves." A weapon with 16 balls at Milestone 20 has 8 at 19, 4 at 18, 2 at 17, 1 at 16, 15, and 14, and none before that. *Strange weapons do the same up to 8: 4, 2, then 1 for three Milestones.
- So the prices above are where a weapon has its full balls, and it can be drawn a few Milestones earlier: every weapon can be drawn from Milestone 25.
- *After the full Milestone: −1 per Milestone, minimum 1. Before, they started at 1 and grew; with the new unlocks, a weapon of 5,000 Karma or more would have been drawn by Milestone 30 in only about 8% of campaigns (now about 85%, 1,000 test campaigns).
- Unchanged: weapons up to 200 Karma (25 balls, strange 16, fading), the nine standard weapons, and the forced weapon every other Milestone. Tiers now only decide what can be starting gear.

## Ammo names (2027-01-01)
- Jason: "Add the "Uses Pistol Ammo" in the description of the gun when it's clicked on in CartMart. Leave the abbreviations for purchased weapons in the tab. Ammo boxes should show both the abbreviation and the full name."
- Cart Mart: every weapon that takes ammo says so after its description (the Rocket Hammer: "Uses Rockets."). Ammo boxes show both everywhere, Black Market boxes and Amp rounds too. The Equipment tab keeps the abbreviation for guns. Black Market weapon listings are unchanged.

## Delivery times by weight (2027-01-01)
- Jason: "For the most part, I'd like delivery speeds to be left alone, but I'd also like a "weight" factor. Heavy items in Cart Mart would take longer to deliver and lighter ones would take less time (if they aren't guns)." Most already did; Jason agreed to the exceptions:
- 30 Minutes: Standard-Issue Knife, Twin Daggers, Third-Eye Knuckles, Bullwhip, Pistol, Revolver, and SMG Ammo (were 1 Hour), Motorcycle Gloves, Leather Bracers (were 2 Hours).
- 5 Hours: Sledgehammer (was 1 Hour). 2 Hours: Heavy Ammo (was 1 Hour). 1 Hour: Track Spikes (was 5 Hours). 20 Minutes: Construction Helmet (was 5 Minutes).
- New non-gun items: set the time by weight. Keep weapons and ammo above 1 Minute (Hot Delivery and Care Package bring anything of 1 Minute or less into a fight).
