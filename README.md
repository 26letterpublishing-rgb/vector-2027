# VECTOR: DysUtopian Outliers (Claude Code build)

Naked-combat playtest: John Doe (PC) vs OP Johnson (NPC), unarmed, on a hex map.

## Play it on this PC

1. Double-click **`Start Vector.cmd`** in this folder.
2. A black window opens and your browser opens the game. **Leave the black window open** while you play.
3. To stop, close the black window.

The first time, Windows may ask whether Node.js can use your network. Click **Allow** (private networks). Without that, phones can't connect.

## Play it on your phone

Your phone needs to be on the **same Wi-Fi** as the PC. The black window lists an address such as `http://192.168.1.25:3000`. Type that address into your phone's browser.

## Start a game (main menu)

1. On the GM's computer, click **Host a Game**. You get a 4-letter room code and a link.
2. Each player opens the link on their phone (same Wi-Fi), or taps **Join a Game** and types the code.
3. Each player creates **one** character: name and icon, Race, Class, then 4 Skills. The sheet shows what each Skill reveals.
4. The GM sees the party, can open any sheet, and can use **New character** to let a player start over.

**Explore Features** on the menu opens the naked-combat duel playtest (it will be removed before the app goes public).

## Duel playtest on several devices

1. On the GM's screen (usually the PC), open **Settings** (top right) and click **Host room**. You get a 4-letter code and a link.
2. On each phone, open that link (or open the Vector address and type the code under **Settings › Join room**).
3. Enter a name and tap **John Doe** to play him, or **Just watch**.
4. The GM runs the game. The phone player chooses John's actions, answers his red roll windows and rolls his dice on their own phone.
5. The GM can see who joined, and remove someone, under **Settings › Room**.

## How a playtest duel works

1. **GM view**: both fighters start on the map. Drag them to any hex, and pick each fighter's Rating (1–16) and icon. Click **Begin Combat** in the GM row above the ring. Pause, End Combat and Reset Combat live there too.
2. Both Decision rings fill. When one is full, the game pauses for that character's choice:
   - **John Doe** acts from the **john doe** view. He has a Command Window countdown.
   - **OP Johnson** acts from the **gm view**, with no time limit.
3. **Melee** opens a roll window (choose Exertion, then **Roll for Me**). **Move**: tap it, tap a hex, then tap the green **Confirm** hex.
4. When the punch lands, the defender gets a red Dodge window, and on a hit the attacker gets a red damage window. Each waits for **Roll for Me**.
5. **End Combat** and **Reset Combat** (GM row above the ring) end the fight or set up a rematch.

The **Settings** button (top right) has a playtest clock speed (1×, 2×, 5×, 10×) and a reduced-effects option.

## For developers

- `npm test` runs the rule tests (worked examples from the design documents plus 300 random duels).
- Engine (pure rules, no screen code): `public/js/engine/`. Screen: `public/js/ui/` and `public/js/main.js`.
- Tunable numbers: `public/js/engine/config.js`.
- Rulings and assumptions: `DECISIONS.md`.
