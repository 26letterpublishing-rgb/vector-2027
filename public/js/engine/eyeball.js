// The Eye Ball (Jason, 2026-12-25): an extremely rare Ability, 1 ball, after Quick Aim V and at a Vector Score of 100 or more.
// "When using a tripod and maximum aim actions, an eyeball icon can be toggled on. Doing so adds Amp x4 but also +6
// seconds of preparation and recovery." The 6 seconds are always the full 6; the Amp works like every other Amp.
export const EYE_BALL = "eye-ball";
export const EYE = { amp: 4, seconds: 6, score: 100 };
export function eyeTiming(timing) {
  const longer = (p) => ({ ...p, seconds: p.seconds + EYE.seconds, causes: [...(p.causes || []), `The Eye Ball +${EYE.seconds}s`] });
  return { ...timing, preparation: longer(timing.preparation), recovery: longer(timing.recovery), total: timing.total + EYE.seconds * 2 };
}
export function withEyeAmp(pf, own = {}) {
  if (!pf?.eye) return own;
  return { ...own, amp: Math.round((own.amp || 1) * EYE.amp * 10000) / 10000, ampName: [own.ampName, "The Eye Ball"].filter(Boolean).join(" · ") };
}
