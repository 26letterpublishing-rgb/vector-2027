// Icons for Ability cards: simple line drawings in the card's colour
// (currentColor). One per kind of Ability.
import { LOGO_PATH } from "./logoball.js";
const svg = (body) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  // Two dice merging into one bright gem.
  fusion: svg(`<rect x="5" y="20" width="18" height="18" rx="3" transform="rotate(-12 14 29)"/><rect x="41" y="20" width="18" height="18" rx="3" transform="rotate(12 50 29)"/>
    <path d="M24 30h5M35 30h5" opacity=".7"/><path d="M32 18l8 9-8 19-8-19z" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="27" r="1.6" fill="currentColor"/><circle cx="16" cy="31" r="1.6" fill="currentColor"/><circle cx="50" cy="29" r="1.6" fill="currentColor"/>`),
  // A die bursting, with a bigger one popping out.
  explode: svg(`<path d="M32 4l4 9 9-5-2 10 10 1-8 6 7 7-10 1 2 10-8-5-4 9-4-9-8 5 2-10-10-1 7-7-8-6 10-1-2-10 9 5z" fill="currentColor" fill-opacity=".18"/>
    <path d="M32 22l9 6v10l-9 6-9-6V28z"/><path d="M23 28l9 5 9-5M32 33v11" opacity=".7"/>`),
  // The pool balls (the Existential 6 Ball, The One, Magic 8 Ball).
  "existential-6-ball": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><path d="M35 26c-4-2-7 2-7 7M28 34a4 4 0 1 0 8 0 4 4 0 0 0-8 0M28 41h8"/>`),
  mercury: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity="0.12"/><circle cx="24" cy="24" r="6" fill="currentColor" fill-opacity="0.5"/><circle cx="41" cy="29" r="4" fill="currentColor" fill-opacity="0.5"/><circle cx="28" cy="42" r="5" fill="currentColor" fill-opacity="0.5"/><circle cx="43" cy="44" r="3" fill="currentColor" fill-opacity="0.5"/><circle cx="16" cy="35" r="3" fill="currentColor" fill-opacity="0.5"/>`),
  venus: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity="0.12"/><path d="M10 24c12-6 24 6 44 0M8 34c14-6 28 7 48 0M13 45c12-5 24 5 38 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-opacity=".55"/>`),
  mars: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity="0.12"/><path d="M20 10c8-3 16-3 24 0-6 5-18 5-24 0z" fill="currentColor"/><path d="M12 32c8-5 14 2 22-1s12 3 18 0c-2 7-12 6-19 6s-16 3-21-5z" fill="currentColor" fill-opacity=".55"/>`),
  jupiter: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity="0.12"/><path d="M12 20h40M8 29h48M12 47h40" stroke="currentColor" stroke-width="5" stroke-opacity=".45"/><ellipse cx="39" cy="38" rx="8" ry="5" fill="currentColor"/>`),
  saturn: svg(`<circle cx="32" cy="32" r="15" fill="currentColor" fill-opacity="0.45"/><ellipse cx="32" cy="32" rx="29" ry="9" transform="rotate(-20 32 32)" fill="none" stroke="currentColor" stroke-width="4"/>`),
  uranus: svg(`<circle cx="32" cy="32" r="16" fill="currentColor" fill-opacity="0.45"/><ellipse cx="32" cy="32" rx="29" ry="7" transform="rotate(75 32 32)" fill="none" stroke="currentColor" stroke-width="3"/>`),
  neptune: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity="0.12"/><ellipse cx="25" cy="36" rx="8" ry="5" fill="currentColor"/><path d="M30 20c8-3 14 0 20-2M36 47c6-3 9 0 13-3M12 25c5-2 7 0 11-2" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-opacity=".7"/>`),
  "golden-token": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="18.5"/><path d="M23 23l9 19 9-19"/>`),
  telepathy: svg(`<path d="M31 17c-4-6-14-4-15 3-7 1-9 10-4 14-2 7 5 13 11 10 2 5 8 5 8 0zM33 17c4-6 14-4 15 3 7 1 9 10 4 14 2 7-5 13-11 10-2 5-8 5-8 0z" fill="currentColor" fill-opacity=".25"/><path d="M22 25c3 0 4 2 4 4M20 36c3-1 5 0 6 2M42 25c-3 0-4 2-4 4M44 36c-3-1-5 0-6 2"/>`),
  "26letterpublishing": `<svg viewBox="-60 -60 491 494" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO_PATH}"/></svg>`,
  "full-moon": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".3"/><circle cx="24" cy="23" r="6.5"/><circle cx="41" cy="29" r="4.2"/><circle cx="29" cy="43" r="5"/><circle cx="44" cy="43" r="2.6"/>`),
  earth: svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".12"/><path d="M12 22c7-8 15-4 17 1s-5 7-4 12-6 8-7 13c-6-6-9-17-6-26z" fill="currentColor" fill-opacity=".5"/><path d="M37 10c-3 6 4 7 6 11s-5 6-3 12 5 5 5 11c7-3 12-10 11-18-3-9-10-15-19-16z" fill="currentColor" fill-opacity=".5"/>`),
  "the-bowling-ball": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".2"/><circle cx="27" cy="21" r="3.6" fill="currentColor"/><circle cx="39" cy="21" r="3.6" fill="currentColor"/><circle cx="33" cy="33" r="4.4" fill="currentColor"/>`),
  "solar-eclipse": svg(`<circle cx="32" cy="32" r="14" fill="currentColor"/><path d="M32 13V4M32 60v-9M13 32H4M60 32h-9M18.600 18.600l-6.400-6.400M51.800 51.800l-6.400-6.400M18.600 45.400l-6.400 6.400M51.800 12.200l-6.400 6.400"/>`),
  "the-soccer-ball": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".12"/><path d="M32 22l9.5 7-3.6 11.2H26.1L22.5 29z" fill="currentColor"/><path d="M32 22V9M41.500 29l13-4M37.900 40.200l8 11M26.100 40.200l-8 11M22.500 29l-13-4"/>`),
  "the-marble": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".12"/><path d="M27 11c-14 12 12 26-4 41 22-9 0-26 16-37-4-3-8-4-12-4z" fill="currentColor" fill-opacity=".45"/><path d="M45 22c4 5 5 12 3 18"/>`),
  "base-ball": svg(`<circle cx="32" cy="32" r="25" fill="currentColor" fill-opacity=".15"/><path d="M16 13c8 11 8 27 0 38M48 13c-8 11-8 27 0 38"/><path d="M17 23l7-3M18 32h8M17 41l7 3M47 23l-7-3M46 32h-8M47 41l-7 3" stroke-width="2"/>`),
  "eye-ball": svg(`<path d="M4 32Q32 4 60 32Q32 60 4 32Z" fill="currentColor" fill-opacity=".15"/><circle cx="32" cy="32" r="11"/><circle cx="32" cy="32" r="5" fill="currentColor"/>`),
  "pool-cue": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="4" fill="currentColor"/>`),
  "pool-2": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">2</text>`),
  "pool-3": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">3</text>`),
  "pool-4": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">4</text>`),
  "pool-5": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">5</text>`),
  "pool-7": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">7</text>`),
  "pool-9": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="currentColor" stroke="none">9</text>`),
  "pool-10": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">10</text>`),
  "pool-11": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">11</text>`),
  "pool-12": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">12</text>`),
  "pool-13": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">13</text>`),
  "pool-14": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">14</text>`),
  "pool-15": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">15</text>`),
  "pool-16": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".2"/><path d="M10 23h44M10 41h44"/><circle cx="32" cy="32" r="12"/><text x="32" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="900" fill="currentColor" stroke="none">16</text>`),
  "the-one": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".25"/><circle cx="32" cy="32" r="12"/><path d="M28.5 28.5l4-3v13"/>`),
  "magic-8-ball": svg(`<circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".12"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="28.8" r="2.8"/><circle cx="32" cy="35.4" r="3.6"/>`),
  // A die with an arrow up and a crown.
  mastery: svg(`<path d="M14 18l6 6 6-10 6 10 6-6-2 12H16z" fill="currentColor" fill-opacity=".2"/><rect x="18" y="34" width="22" height="22" rx="4"/>
    <circle cx="24" cy="40" r="1.8" fill="currentColor"/><circle cx="34" cy="50" r="1.8" fill="currentColor"/><circle cx="29" cy="45" r="1.8" fill="currentColor"/><path d="M50 56V30M44 36l6-6 6 6"/>`),
  // A cracked vessel with a bullet through it.
  "broken-vessel": svg(`<path d="M22 10h20M24 10v8c-8 4-12 12-12 20 0 12 9 20 20 20s20-8 20-20c0-8-4-16-12-20v-8"/>
    <path d="M28 26l6 8-5 6 6 9" stroke-width="2.5"/><path d="M2 40h18M44 40h18" stroke-width="2"/><path d="M52 36l8 4-8 4z" fill="currentColor"/>`),
  // A stopwatch with dizzy stars.
  stagger: svg(`<circle cx="32" cy="36" r="18" fill="currentColor" fill-opacity=".15"/><path d="M28 12h8M32 12v6M32 36l-7-7"/><path d="M47 20l4-4"/>
    <path d="M10 10l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="currentColor"/><path d="M52 44l1.5 3 3 .5-2 2 .5 3-3-1.5-3 1.5.5-3-2-2 3-.5z" fill="currentColor"/>`),
  // A steady figure balanced on a point, with a shield of calm.
  poise: svg(`<path d="M32 6c10 4 18 4 22 4 0 22-8 38-22 48C18 48 10 32 10 10c4 0 12 0 22-4z" fill="currentColor" fill-opacity=".14"/>
    <circle cx="32" cy="20" r="4"/><path d="M32 24v14M22 30h20M32 38l-6 10M32 38l6 10"/><path d="M20 52h24" stroke-width="2"/>`),
  // Jidōhanbaiki: a vending machine full of balls, three chutes.
  jidohanbaiki: svg(`<rect x="14" y="4" width="36" height="56" rx="5" fill="currentColor" fill-opacity=".15"/><rect x="18" y="12" width="28" height="24" rx="3"/>
    <circle cx="24" cy="30" r="3" fill="currentColor"/><circle cx="32" cy="31" r="3" fill="currentColor"/><circle cx="40" cy="30" r="3" fill="currentColor"/><circle cx="28" cy="24" r="3" fill="currentColor"/><circle cx="36" cy="24" r="3" fill="currentColor"/><circle cx="32" cy="18" r="3" fill="currentColor"/>
    <path d="M18 8h28" stroke-width="2.5"/><path d="M19 44h6M29 44h6M39 44h6" stroke-width="4"/><path d="M18 52h28" stroke-width="2"/>`),
  // Lock-On: a padlock inside a targeting reticle.
  "lock-on": svg(`<circle cx="32" cy="32" r="26" stroke-dasharray="6 5"/><path d="M32 2v8M32 54v8M2 32h8M54 32h8" stroke-width="2.5"/>
    <rect x="20" y="30" width="24" height="18" rx="3" fill="currentColor" fill-opacity=".3"/><path d="M25 30v-6a7 7 0 0 1 14 0v6"/><circle cx="32" cy="38" r="2.5" fill="currentColor"/><path d="M32 40v4"/>`),
  // Custom Strikes: a fist over three slider tracks.
  "custom-strikes": svg(`<path d="M10 44h44M10 52h44M10 60h44" stroke-width="2" opacity=".6"/><circle cx="20" cy="44" r="3" fill="currentColor"/><circle cx="40" cy="52" r="3" fill="currentColor"/><circle cx="30" cy="60" r="3" fill="currentColor"/>
    <path d="M22 30V16a3 3 0 0 1 6 0v10M28 24v-10a3 3 0 0 1 6 0v12M34 24v-8a3 3 0 0 1 6 0v10M40 26v-4a3 3 0 0 1 6 0v8c0 6-4 8-10 8h-6c-5 0-8-3-8-8v-4" fill="currentColor" fill-opacity=".2"/>`),
  // Quick Aim I–V: a crosshair with speed lines, one per level.
  ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`quick-aim-${n}`, svg(`<circle cx="38" cy="32" r="16"/><circle cx="38" cy="32" r="4" fill="currentColor"/><path d="M38 10v8M38 46v8M16 32h8M52 32h8"/>
    ${Array.from({ length: n }, (_, i) => `<path d="M${4} ${18 + i * 7}h${12 - (i % 2) * 4}" stroke-width="2.5"/>`).join("")}`)])),
  // Ban Hammer: a big mallet over a crossed-out card.
  "ban-hammer": svg(`<rect x="8" y="30" width="26" height="30" rx="3" fill="currentColor" fill-opacity=".15"/><path d="M12 34l18 22M30 34L12 56" stroke-width="2.5"/>
    <rect x="30" y="6" width="26" height="14" rx="3" transform="rotate(35 43 13)" fill="currentColor" fill-opacity=".45"/><path d="M38 22L28 40" stroke-width="5" stroke-linecap="round"/><path d="M50 30l6 4M46 36l4 6M54 24l7 1" stroke-width="2"/>`),
  // Rarity Detector: a magnifying glass over a sparkling gem.
  "rarity-detector": svg(`<path d="M20 14h16l6 8-14 16L14 22z" fill="currentColor" fill-opacity=".25"/><path d="M14 22h28M24 14l4 8 4-8M28 22v16"/>
    <circle cx="40" cy="38" r="13"/><path d="M49 47l10 10" stroke-width="5"/><path d="M52 8l1.5 3 3 .5-2 2 .5 3-3-1.5-3 1.5.5-3-2-2 3-.5z" fill="currentColor"/>`),
  // One Free Reroll: two dice tumbling, with a curved arrow.
  "one-free-reroll": svg(`<rect x="8" y="26" width="22" height="22" rx="4" fill="currentColor" fill-opacity=".2" transform="rotate(-12 19 37)"/><circle cx="15" cy="33" r="2" fill="currentColor"/><circle cx="23" cy="41" r="2" fill="currentColor"/>
    <rect x="34" y="30" width="22" height="22" rx="4" fill="currentColor" fill-opacity=".2" transform="rotate(14 45 41)"/><circle cx="40" cy="36" r="2" fill="currentColor"/><circle cx="45" cy="41" r="2" fill="currentColor"/><circle cx="50" cy="46" r="2" fill="currentColor"/>
    <path d="M14 18c8-12 28-12 36 0" /><path d="M50 18l-1-9M50 18l-9-1"/>`),
  // Anticipation: a pie already filling, with an eye.
  anticipation: svg(`<circle cx="32" cy="34" r="22"/><path d="M32 34V12A22 22 0 0 1 52 42z" fill="currentColor" fill-opacity=".35"/><path d="M18 34c4-6 9-9 14-9s10 3 14 9c-4 6-9 9-14 9s-10-3-14-9z"/><circle cx="32" cy="34" r="3" fill="currentColor"/>`),
  // Anticipation II: the pie further along, with a double chevron.
  "anticipation-2": svg(`<circle cx="32" cy="34" r="22"/><path d="M32 34V12A22 22 0 1 1 13 45z" fill="currentColor" fill-opacity=".35"/><path d="M24 26l8 8-8 8M33 26l8 8-8 8" stroke-width="3.5"/>`),
  // Showstopper: a spotlight on a star.
  showstopper: svg(`<path d="M24 6h16l-4 10H28z" fill="currentColor" fill-opacity=".4"/><path d="M28 16L12 56h40L36 16z" fill="currentColor" fill-opacity=".12"/>
    <path d="M32 30l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="currentColor"/><path d="M10 58h44" stroke-width="2"/>`),
  // Quick Change: a vest with a fast-forward arrow.
  "quick-change": svg(`<path d="M20 10l6 4h12l6-4 8 8-6 6v28H18V24l-6-6z" fill="currentColor" fill-opacity=".2"/><path d="M26 14l6 8 6-8"/><path d="M24 34l8 6-8 6zM34 34l8 6-8 6z" fill="currentColor"/>`),
  // Adrenaline: a heart with a jolt through it.
  adrenaline: svg(`<path d="M32 54C14 42 8 32 8 22c0-7 5-12 12-12 5 0 9 3 12 7 3-4 7-7 12-7 7 0 12 5 12 12 0 10-6 20-24 32z" fill="currentColor" fill-opacity=".2"/><path d="M6 32h14l5-10 7 20 6-14 4 4h16" stroke-width="3"/>`),
  // Practice Roll: a die with a curled "again" arrow.
  "practice-roll": svg(`<rect x="10" y="22" width="26" height="26" rx="5" fill="currentColor" fill-opacity=".2"/><circle cx="18" cy="30" r="2" fill="currentColor"/><circle cx="28" cy="40" r="2" fill="currentColor"/>
    <path d="M40 14c8 0 14 6 14 14s-6 14-14 14"/><path d="M36 10l6 4-6 4" fill="currentColor"/>`),
  // Guard Up: a raised shield.
  "guard-up": svg(`<path d="M32 6l20 7v15c0 13-9 22-20 28C21 50 12 41 12 28V13z" fill="currentColor" fill-opacity=".2"/><path d="M32 6l20 7v15c0 13-9 22-20 28C21 50 12 41 12 28V13z"/><path d="M32 14v34M20 24h24" stroke-width="2" opacity=".7"/>`),
  // Counterattack: a shield with a stopped clock and a strike coming off it.
  counterattack: svg(`<path d="M24 10l16 6v12c0 10-7 17-16 22C15 45 8 38 8 28V16z" fill="currentColor" fill-opacity=".2"/><circle cx="24" cy="28" r="8"/><path d="M24 23v5l3 3" stroke-width="2"/><path d="M40 40l16-16M48 24h8v8" stroke-width="3"/>`),
  // Sidestep: a figure hopping aside, with a dodged line.
  sidestep: svg(`<circle cx="40" cy="14" r="5"/><path d="M40 19v14l-6 10M40 33l6 10M32 26h16"/><path d="M6 22h18M6 32h14M6 42h18" stroke-width="2" opacity=".6"/><path d="M24 50l10 0" stroke-width="2"/><path d="M14 8l-6 6 6 6" stroke-width="2.5"/>`),
  // Carnage: a pile of dice spilling out of a slash.
  carnage: svg(`<path d="M8 50L54 8" stroke-width="4"/><rect x="10" y="28" width="14" height="14" rx="3" transform="rotate(-15 17 35)" fill="currentColor" fill-opacity=".2"/>
    <rect x="26" y="40" width="14" height="14" rx="3" transform="rotate(12 33 47)" fill="currentColor" fill-opacity=".2"/><rect x="42" y="30" width="14" height="14" rx="3" transform="rotate(-8 49 37)" fill="currentColor" fill-opacity=".2"/>
    <circle cx="17" cy="35" r="1.6" fill="currentColor"/><circle cx="33" cy="47" r="1.6" fill="currentColor"/><circle cx="49" cy="37" r="1.6" fill="currentColor"/>`),
  // Shrapnel: a bursting die throwing fragments.
  shrapnel: svg(`<path d="M32 22l9 6v10l-9 6-9-6V28z" fill="currentColor" fill-opacity=".2"/><path d="M32 8v8M32 48v8M10 32h8M46 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M15 49l6-6" stroke-width="2.5"/>
    <path d="M52 8l4 2-2 4z M8 52l4-1-1 4z M54 50l2 4-4-1z" fill="currentColor"/>`),
  // Shatterpoint: a cracked gem with a d20 shard.
  shatterpoint: svg(`<path d="M32 6l18 14-6 30H20L14 20z" fill="currentColor" fill-opacity=".18"/><path d="M14 20h36M32 6l-6 14 6 30M32 6l6 14-6 30"/>
    <path d="M24 30l6 4-3 6 5 4" stroke-width="2"/><path d="M50 44l8 4-4 8-8-2z" fill="currentColor" fill-opacity=".4"/>`),
  // Melee Weapon Mastery: a blade with an up arrow.
  "wm-melee": svg(`<path d="M12 52L42 22l6-10-10 6-30 30z" fill="currentColor" fill-opacity=".2"/><path d="M10 44l10 10M16 48l-6 6"/><path d="M50 56V36M44 42l6-6 6 6"/>`),
  // Firearms Weapon Mastery: a bullet with an up arrow.
  "wm-firearms": svg(`<path d="M14 50V26c0-8 5-14 9-16 4 2 9 8 9 16v24z" fill="currentColor" fill-opacity=".2"/><path d="M12 50h22M14 42h18"/><path d="M50 56V36M44 42l6-6 6 6"/>`),
  // Brutal Dice: a spiked die.
  brutal: svg(`<rect x="18" y="18" width="28" height="28" rx="5" fill="currentColor" fill-opacity=".2"/><path d="M32 4l4 14h-8zM32 60l-4-14h8zM4 32l14-4v8zM60 32l-14 4v-8z" fill="currentColor"/>
    <circle cx="26" cy="26" r="2" fill="currentColor"/><circle cx="38" cy="38" r="2" fill="currentColor"/><circle cx="32" cy="32" r="2" fill="currentColor"/>`),
  // Critical Cascade: dice doubling under a star.
  cascade: svg(`<path d="M32 4l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="currentColor"/><rect x="8" y="30" width="20" height="20" rx="4" fill="currentColor" fill-opacity=".2"/>
    <rect x="36" y="30" width="20" height="20" rx="4" fill="currentColor" fill-opacity=".2"/><path d="M28 40h8M33 37l3 3-3 3" stroke-width="2.5"/><circle cx="18" cy="40" r="2" fill="currentColor"/><circle cx="46" cy="40" r="2" fill="currentColor"/>`),
  // A charging fist with speed lines and hex trail.
  momentum: svg(`<path d="M30 26h16c4 0 7 3 7 7v6c0 7-6 13-13 13h-4c-6 0-10-5-10-11v-8c0-4 2-7 4-7z" fill="currentColor" fill-opacity=".2"/>
    <path d="M36 26v-5c0-2 2-3 3.5-3s3.5 1 3.5 3v5M43 26v-4c0-2 2-3 3.5-3s3.5 1 3.5 3v8"/>
    <path d="M4 30h14M8 38h12M4 46h14" stroke-width="2.5"/><path d="M6 14l4-2.5 4 2.5v4.5l-4 2.5-4-2.5z" stroke-width="2"/>`),
  // A fist with power lines.
  "mega-melee": svg(`<path d="M18 30c0-4 3-6 6-6h18c4 0 7 3 7 7v9c0 9-7 16-16 16h-2c-8 0-13-6-13-14z" fill="currentColor" fill-opacity=".2"/>
    <path d="M24 24v-4c0-2 2-4 4-4s4 2 4 4v4M32 24v-6c0-2 2-4 4-4s4 2 4 4v6M40 24v-3c0-2 2-4 4-4s4 2 4 4v8M18 34c4 0 8 2 8 6"/>
    <path d="M6 14l6 5M4 26h7M10 4l5 7" stroke-width="2.5"/>`),
};

// 16-bit icons (Codex, 2026-11-30): greyscale PNGs in assets/icons/, tinted
// in the Ability's Attribute colour (Jason: "recolor them based off of any
// related attributes when possible ... by recolor i mean tint like you did for
// the weapons"): the same tint as Cart Mart's guns (itemart.js), so the
// icon's mid grey becomes the colour, with its light and dark shades kept.
// An Ability with no Attribute (the Class and Race placeholders) is tinted
// Rainbow; on a Milestone card it also gets the animated rainbow sheen (Jason:
// "a new type of 'rainbow sheen' that animates every 3 seconds or so ... only
// for the ability card"). The line drawings above are the fallback for a kind
// with no PNG.
import { readyTint, tintedImageHTML } from "./itemart.js";
// GPT's icons (2026-12-08): every Class and Ghost Eyes Ability (file "ds-tiny-guns" for the id "ds:tiny-guns"),
// the mini Abilities, and 16-bit versions of the four old line drawings.
export const ICON_PNGS = new Set(["_default","ce-chaotic-nature","ge-digital-invisibility","ge-reality-bending","unlock-give","vector","ge-unseen-movement","adrenaline","anticipation","anticipation-2","ban-hammer","bc-aftermarket","bc-white-phosphorus","sh-ping","sh-signal-to-noise","ds-flyover","bc-back-alleys","bc-black-market-arsenal","bc-bulk-order","bc-care-package","bc-customs-clearance","bc-dead-drops","bc-exchange-rate","bc-express-lane","bc-express-shipping","bc-fence","bc-getaway-driver","bc-hot-delivery","bc-loyalty-card","bc-no-questions-asked","bc-off-the-books","bc-package-sense","bc-prime-perks","bc-repair-kit","bc-return-to-sender","bc-second-opinion","bc-smugglers-pockets","bc-special-delivery","bc-untouchable-cargo","bc-vouched-for","bc-wholesale","broken-vessel","brutal","carnage","calm-beast","cascade","ce-agent-of-chaos","ce-black-swan","ce-blackout","ce-butterfly-effect","ce-change-of-plans","ce-coin-flip","ce-coin-flip-2","ce-critical-mass","ce-double-or-nothing","ce-false-trail","ce-flash-crowd","ce-hard-to-read","ce-inverted-outcome","ce-kismet","ce-lost-in-a-crowd","ce-luck-snowball","ce-lucky-sevens","ce-network-discount","ce-planted-glitch","ce-pointless-errand","ce-second-guess","ce-signal-jam","ce-snow-screen","ce-too-weird-to-doubt","ce-unpredictable","ce-weighted-dice","ce-wildcard","clear-eyes","cn-blade-deflect","cn-heat-vision","cn-hidden-holsters","cn-hurt-me-more","cn-natural-square-armor","coiled","committed","cool-head","counterattack","custom-strikes","deep-breath","door-knocker","ds-advanced-lift","ds-chameleon-shell","ds-distractions","ds-doorstep-delivery","ds-drone-shield","ds-emp-burst","ds-eye-in-the-sky","ds-fetch","ds-flock-plus","ds-gun-drone","ds-heat-count","ds-hunter-killer","ds-hush-rotors","ds-kamikaze-drone","ds-lay-of-the-land","ds-long-leash","ds-messenger","ds-overwatch","ds-relay-chain","ds-sky-lift","ds-smoke-drop","ds-spotter-drone","ds-swarm-strike","ds-tiny-guns","ds-wireless-takeover","energy","explode","first-off-the-line","fusion","ge-afterimage","ge-blind-spot","ge-collapse","ge-door-that-wasnt-there","ge-erase-witness","ge-lucky-glitch","ge-mandela-catalog","ge-mandela-effect","ge-mandela-teleport","ge-nullification","ge-overwrite","ge-probability-bend","ge-retroactive-null","ge-static-touch","ge-superior-reverence","ge-unobserved","ge-unwritten","guard-up","hit-the-deck","jidohanbaiki","joker","killing-edge-1","killing-edge-2","killing-edge-3","killing-edge-4","killing-edge-5","kip-up","lock-on","long-fade","low-guard","mentor","mastery","mega-melee","momentum","one-free-reroll","opportunist","pack-mule","pickpocket","poise","practice-roll","quick-aim-1","quick-aim-2","quick-aim-3","quick-aim-4","quick-aim-5","quick-change","quick-hands","quick-recovery","rarity-detector","sh-background-check","sh-call-out","sh-cold-read","sh-composed","sh-counter-read","sh-deep-profile","sh-face-in-the-crowd","sh-footprints","sh-habits","sh-hard-questions","sh-kill-window","sh-leaked-script","sh-mark","sh-nerve-read","sh-outcome-foresight","sh-paper-trail","sh-plate-reader","sh-predictive-model","sh-read-receipts","sh-replay","sh-signal-map","sh-talk-them-through","sh-tell-tale","sh-the-opening","sh-triangulate","shatterpoint","showstopper","shrapnel","shrug-it-off","sidestep","slow-panic","sprint","stagger","steady-aim","stubborn-pulse","tanky","taught","thick-hide","unlock-aiming","unlock-called-shot","unlock-hold","unlock-insight","unlock-prone","unlock-tackle","well-rounded","wm-firearms","wm-melee"]);
const PNG_ALIAS = { "revered-advancement": "ge-superior-reverence", "energy-2": "energy", "adrenaline-2": "adrenaline", "brutal-fusion": "brutal", "brutal-explosions": "brutal" };
export function abilityIconURL(kind) {
  const file = String(kind).replace(":", "-");
  const name = ICON_PNGS.has(file) ? file : PNG_ALIAS[kind] || (ICONS[kind] ? null : "_default");
  return name ? `assets/icons/${name}.png` : null;
}
// color: the Ability's colour (hex). rainbow: no Attribute. sheen: animate it
// (Milestone cards only).
export function abilityIcon(kind, { color = null, rainbow = false, sheen = false } = {}) {
  const url = abilityIconURL(kind);
  if (!url) return ICONS[kind];
  // Jason (2026-11-30): "Graphics should look like one primary color, and
  // every 3 seconds animate with the rainbow effect": always one colour; the
  // rainbow only sweeps across it (the sheen, Milestone cards).
  const img = tintedImageHTML(url, color || "#f1f5f9", "ab-icon-img");
  const glint = sheen && rainbow, shape = glint && readyTint(url, color || "#f1f5f9");
  return `<span class="ab-icon${glint ? " ab-sheen" : ""}"${glint ? ` style="${shape ? `-webkit-mask-image:url('${shape}');mask-image:url('${shape}')` : ""}"` : ""} aria-hidden="true">${img}</span>`;
}

// Unlock cards (Hold, Tackle, Prone, Aiming, Insight) use the same 16-bit
// look (Jason, 2026-11-30: "i wanted all 'cards' icons to use the 16 bit
// graphics format"): a greyscale PNG in assets/icons/ tinted in the card's
// colour. Until its PNG exists, the card keeps its drawing (fallback).
export function cardIcon(name, color, fallback = "") {
  if (!ICON_PNGS.has(name)) return fallback;
  return `<span class="card-icon" aria-hidden="true">${tintedImageHTML(`assets/icons/${name}.png`, color, "ab-icon-img")}</span>`;
}
