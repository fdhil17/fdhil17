// Shared coordinates drive both the sprite and the per-glyph visibility changes.
export const footerCycle = 19;
export const passes = [
  { start:4.9, end:10.7, from:24, to:810, y:84, direction:1 },
  { start:11.35, end:16.0, from:810, to:110, y:127, direction:-1 },
];
export const footerGameOver = 16.15;
export const footerPower = {
  tear: [17.03, 17.24],
  signalLost: [17.24, 17.77],
  dim: [17.35, 17.95],
  collapse: [17.955, 18.506],
  lineEnds: 18.772,
};

export function biteTime(pass, x) {
  const mouthReach = 12;
  const hit = x - pass.direction * mouthReach;
  const fraction = (hit - pass.from) / (pass.to - pass.from);
  if (fraction < 0 || fraction > 1) throw new Error('Glyph is outside the footer chase route');
  return pass.start + fraction * (pass.end - pass.start);
}
