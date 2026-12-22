// Kart feel: fixed-step velocity model, steering curve, drift charge tiers,
// release boost, off-road drag, spins and kart-to-kart contact.
import { TUNING, clamp } from './config.js';
import { nearestIndex, onRoad } from './track.js';

export function makeKart(racer, slot, track) {
  // Staggered grid behind the finish line: two columns, four rows.
  const row = Math.floor(slot / 2), col = slot % 2;
  const start = track.at(0, col === 0 ? -46 : 46);
  const back = 70 + row * 92;
  return {
    racer, slot, x: start.x - Math.cos(start.angle) * back,
    y: start.y - Math.sin(start.angle) * back, angle: start.angle,
    vx: 0, vy: 0, steer: 0, drifting: false, driftDir: 0, driftCharge: 0,
    boost: 0, boostTier: 0, spin: 0, shield: 0, item: null, itemRoll: 0,
    lap: 1, index: 0, progress: -back, totalProgress: -back, finished: false,
    finishTime: 0, lapStart: 0, lastLap: null, bestLap: null, offroad: false,
    aiOffset: (slot - 3.5) * 16, aiSkill: 0.94 + slot * 0.008, name: racer.name,
  };
}

export function speedOf(k) { return Math.hypot(k.vx, k.vy); }
export function forwardSpeed(k) { return k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle); }

// controls: {steer -1..1, throttle, brake, drift}
export function stepKart(k, c, dt, track, fx) {
  const near = nearestIndex(track, k.x, k.y, k.index);
  // Lap / progress from centreline index, unwrapped around the start line.
  let delta = near.index - k.index;
  if (delta > track.N / 2) delta -= track.N;
  if (delta < -track.N / 2) delta += track.N;
  if (Math.abs(delta) < 120) k.progress += delta / track.N * track.length;
  k.index = near.index;
  k.offroad = !onRoad(track, k.x, k.y, near.dist);

  if (k.spin > 0) {
    k.spin -= dt; k.angle += dt * 11; k.vx *= Math.exp(-3.2 * dt); k.vy *= Math.exp(-3.2 * dt);
  } else {
    const fwd = forwardSpeed(k);
    const speedFactor = clamp(Math.abs(fwd) / 240, 0, 1);
    // Steering curve: gentle near centre for racing lines, strong at full lock.
    const curve = Math.sign(c.steer) * Math.pow(Math.abs(c.steer), 1.35);
    const wantDrift = c.drift && Math.abs(c.steer) > 0.25 && fwd > 215;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(c.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!c.drift || fwd < 150) {
        // Release: charge tiers pay out as boost — the core skill move.
        if (k.driftCharge > 0.45) {
          k.boostTier = k.driftCharge > 1.55 ? 3 : k.driftCharge > 0.95 ? 2 : 1;
          k.boost = Math.max(k.boost, [0, 0.55, 0.95, 1.45][k.boostTier]);
          fx?.boost(k, k.boostTier);
        }
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge += dt * (0.75 + Math.abs(c.steer) * 0.55);
        if (Math.random() < 0.75) fx?.drift(k);
      }
    }
    const turnRate = (k.drifting ? TUNING.driftSteering : TUNING.steering) * (k.classSteer || 1) *
      (0.35 + 0.65 * speedFactor) * (fwd < 0 ? -1 : 1);
    k.angle += curve * turnRate * dt * (k.drifting ? 1 : 0.92);
    if (k.drifting) k.angle += k.driftDir * 0.55 * dt;
    k.steer = c.steer;

    const top = k.boost > 0 ? TUNING.boostSpeed : TUNING.topSpeed * (k.aiTop || 1) * (k.classTop || 1);
    if (c.throttle && fwd < top) {
      const power = TUNING.engine * (k.classAccel || 1) * (k.boost > 0 ? 1.55 : 1) * (k.offroad ? 0.55 : 1);
      k.vx += Math.cos(k.angle) * power * dt;
      k.vy += Math.sin(k.angle) * power * dt;
    }
    if (c.brake) {
      if (fwd > 25) { k.vx -= Math.cos(k.angle) * 620 * dt; k.vy -= Math.sin(k.angle) * 620 * dt; }
      else if (fwd > -TUNING.reverseSpeed) { k.vx -= Math.cos(k.angle) * 300 * dt; k.vy -= Math.sin(k.angle) * 300 * dt; }
    }
    if (k.boost > 0) {
      k.boost -= dt;
      k.vx += Math.cos(k.angle) * 520 * dt; k.vy += Math.sin(k.angle) * 520 * dt;
      if (Math.random() < 0.9) fx?.flame(k);
    }
  }
  // Grip: kill lateral velocity fast normally, slowly while drifting (slide!).
  const fxv = Math.cos(k.angle), fyv = Math.sin(k.angle);
  const fwd = k.vx * fxv + k.vy * fyv;
  let latX = k.vx - fxv * fwd, latY = k.vy - fyv * fwd;
  const grip = k.drifting ? TUNING.driftGrip : TUNING.grip;
  const keep = Math.exp(-grip * dt);
  latX *= keep; latY *= keep;
  const drag = k.offroad ? 0.85 : 0.16;
  const fwdKept = fwd * Math.exp(-drag * dt);
  k.vx = fxv * fwdKept + latX; k.vy = fyv * fwdKept + latY;
  k.x += k.vx * dt; k.y += k.vy * dt;
  if (k.shield > 0) k.shield -= dt;
}

export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = TUNING.kartRadius * 2;
    if (d > 0.01 && d < min) {
      const push = (min - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) { a.vx += nx * rel * 0.6; a.vy += ny * rel * 0.6; b.vx -= nx * rel * 0.6; b.vy -= ny * rel * 0.6; }
    }
  }
}

export function spinKart(k, fx) {
  if (k.shield > 0) { k.shield = 0; fx?.shieldPop(k); return false; }
  if (k.spin <= 0) { k.spin = 0.85; k.drifting = false; k.driftCharge = 0; fx?.spin(k); return true; }
  return false;
}
