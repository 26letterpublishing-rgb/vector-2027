// Icons for Ability cards: simple line drawings in the card's colour
// (currentColor). One per kind of Ability.
const svg = (body) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  // Two dice merging into one bright gem.
  fusion: svg(`<rect x="5" y="20" width="18" height="18" rx="3" transform="rotate(-12 14 29)"/><rect x="41" y="20" width="18" height="18" rx="3" transform="rotate(12 50 29)"/>
    <path d="M24 30h5M35 30h5" opacity=".7"/><path d="M32 18l8 9-8 19-8-19z" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="27" r="1.6" fill="currentColor"/><circle cx="16" cy="31" r="1.6" fill="currentColor"/><circle cx="50" cy="29" r="1.6" fill="currentColor"/>`),
  // A die bursting, with a bigger one popping out.
  explode: svg(`<path d="M32 4l4 9 9-5-2 10 10 1-8 6 7 7-10 1 2 10-8-5-4 9-4-9-8 5 2-10-10-1 7-7-8-6 10-1-2-10 9 5z" fill="currentColor" fill-opacity=".18"/>
    <path d="M32 22l9 6v10l-9 6-9-6V28z"/><path d="M23 28l9 5 9-5M32 33v11" opacity=".7"/>`),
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
  // A charging fist with speed lines and hex trail.
  momentum: svg(`<path d="M30 26h16c4 0 7 3 7 7v6c0 7-6 13-13 13h-4c-6 0-10-5-10-11v-8c0-4 2-7 4-7z" fill="currentColor" fill-opacity=".2"/>
    <path d="M36 26v-5c0-2 2-3 3.5-3s3.5 1 3.5 3v5M43 26v-4c0-2 2-3 3.5-3s3.5 1 3.5 3v8"/>
    <path d="M4 30h14M8 38h12M4 46h14" stroke-width="2.5"/><path d="M6 14l4-2.5 4 2.5v4.5l-4 2.5-4-2.5z" stroke-width="2"/>`),
  // A fist with power lines.
  "mega-melee": svg(`<path d="M18 30c0-4 3-6 6-6h18c4 0 7 3 7 7v9c0 9-7 16-16 16h-2c-8 0-13-6-13-14z" fill="currentColor" fill-opacity=".2"/>
    <path d="M24 24v-4c0-2 2-4 4-4s4 2 4 4v4M32 24v-6c0-2 2-4 4-4s4 2 4 4v6M40 24v-3c0-2 2-4 4-4s4 2 4 4v8M18 34c4 0 8 2 8 6"/>
    <path d="M6 14l6 5M4 26h7M10 4l5 7" stroke-width="2.5"/>`),
};

export function abilityIcon(kind) {
  return ICONS[kind] || svg(`<circle cx="32" cy="32" r="20"/><path d="M32 22v14M32 42v1"/>`);
}
