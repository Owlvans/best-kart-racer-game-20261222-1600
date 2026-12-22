// Rival AI: racing-line following, corner braking, drifting, item use,
// mild rubber-banding so comebacks stay possible but never gifted.
import { clamp } from './config.js';
import { forwardSpeed } from './kart-physics.js';

export function aiControls(k, track, race, dt) {
  const look = 130 + forwardSpeed(k) * 0.42;
  const aheadFrac = ((k.index + look / track.length * track.N) % track.N) / track.N;
  // Racing line: swing wide before a bend, clip the inside through it.
  const curveAhead = track.curvature[Math.floor(aheadFrac * track.N) % track.N];
  const bendDir = bendSign(track, k.index);
  k.aiOffset += ((bendDir * clamp(curveAhead * 260, 0, 62) + Math.sin(race.time * 0.35 + k.slot * 2.1) * 22) - k.aiOffset) * dt * 0.8;
  const target = track.at(aheadFrac, clamp(k.aiOffset, -74, 74));
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = want - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = clamp(diff * 2.4, -1, 1);
  // Corner speed from curvature further ahead; skill scales the ceiling.
  const farCurve = Math.max(
    track.curvature[(k.index + 40) % track.N],
    track.curvature[(k.index + 80) % track.N]);
  const gap = race.playerProgress - k.progress; // rubber-band, capped hard
  const band = clamp(gap / 5200, -0.045, 0.06);
  k.aiTop = (race.diffScale || 1) * (0.90 + k.aiSkill * 0.085 + band) * (farCurve > 0.55 ? 0.80 : farCurve > 0.32 ? 0.90 : 1);
  const drift = farCurve > 0.42 && Math.abs(diff) > 0.30 && forwardSpeed(k) > 260;
  return { steer, throttle: true, brake: farCurve > 0.72 && forwardSpeed(k) > 400, drift };
}

function bendSign(track, index) {
  const a = track.tangent[index], b = track.tangent[(index + 46) % track.N];
  return Math.sign(a[0] * b[1] - a[1] * b[0]) || 1;
}
