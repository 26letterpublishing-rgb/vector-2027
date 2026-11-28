# VECTOR: Escape the Network (Claude Code build)

Naked-combat playtest: John Doe (PC) vs OP Johnson (NPC), unarmed, on a hex map.

## Play it on this PC

1. Double-click **`Start Vector.cmd`** in this folder.
2. A black window opens and your browser opens the game. **Leave the black window open** while you play.
3. To stop, close the black window.

The first time, Windows may ask whether Node.js can use your network. Click **Allow** (private networks). Without that, phones can't connect.

## Play it on your phone

Your phone needs to be on the **same Wi-Fi** as the PC. The black window lists an address such as `http://192.168.1.25:3000`. Type that address into your phone's browser.

## How a playtest duel works

1. **GM view**: tap a fighter card, then tap a hex to place them. Do this for both. Pick each fighter's Rating (1–16) and icon. Click **Begin Combat**.
2. Both Decision rings fill. When one is full, the game pauses for that character's choice:
   - **John Doe** acts from the **john doe** view. He has a Command Window countdown.
   - **OP Johnson** acts from the **gm view**, with no time limit.
3. Tap an action to preview its stopwatch, then tap it again to confirm. For **Move**, tap a destination hex first.
4. Rolls use the original Vector dice. Before a roll, a fighter with Exertion can spend 1 to add a d12.
5. **End Combat** and **Reset Combat** (GM view) end the fight or set up a rematch.

The **Settings** button (top right) has a playtest clock speed (1×, 2×, 5×, 10×) and a reduced-effects option.

## For developers

- `npm test` runs the rule tests (worked examples from the design documents plus 300 random duels).
- Engine (pure rules, no screen code): `public/js/engine/`. Screen: `public/js/ui/` and `public/js/main.js`.
- Tunable numbers: `public/js/engine/config.js`.
- Rulings and assumptions: `DECISIONS.md`.
