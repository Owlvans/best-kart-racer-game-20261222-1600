// Item boxes, roulette weighted by race position (comeback design),
// boost / shield / slick / homing firefly, boost pads.
import { ITEMS } from './config.js';
import { spinKart } from './kart-physics.js';

export function rollItem(position, total) {
  // Leaders get defence, trailers get firepower: races stay alive to the line.
  const r = Math.random();
  if (position <= 2) return ITEMS[r < 0.4 ? 1 : r < 0.7 ? 2 : 0];
  if (position >= total - 1) return ITEMS[r < 0.35 ? 4 : r < 0.65 ? 3 : 0];
  return ITEMS[Math.floor(r * ITEMS.length)];
}

export function updateItems(race, dt, fx, audio) {
  const { track, karts } = race;
  for (const row of track.itemRows) for (const box of row) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of karts) {
      if (k.item || k.itemRoll > 0 || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.taken = 6; k.itemRoll = 0.85; k.pendingItem = rollItem(k.position || 4, karts.length);
        fx.pickup(box); if (k === race.player) audio?.pickup();
        break;
      }
    }
  }
  for (const k of karts) if (k.itemRoll > 0) {
    k.itemRoll -= dt;
    if (k.itemRoll <= 0) { k.item = k.pendingItem; k.pendingItem = null; }
  }
  for (const pad of track.boostPads) for (const k of karts) {
    if (Math.hypot(k.x - pad.x, k.y - pad.y) < 52 && k.boost < 0.4) {
      k.boost = 0.75; k.boostTier = 2; fx.boost(k, 2);
      if (k === race.player) audio?.boost();
    }
  }
  // Dropped slicks: spin exactly once, then gone.
  race.slicks = race.slicks.filter(s => (s.life -= dt) > 0);
  for (const s of race.slicks) for (const k of karts) {
    if (k === s.owner && s.age < 1.2) continue;
    if (Math.hypot(k.x - s.x, k.y - s.y) < 34 && k.spin <= 0) {
      if (spinKart(k, fx)) { s.life = 0; race.banner = `${k.name.split(' ')[0]} SPUN OUT!`; race.bannerT = 1.6; }
    }
  }
  for (const s of race.slicks) s.age += dt;
  // Homing fireflies chase the kart ahead of their owner.
  race.fireflies = race.fireflies.filter(f => (f.life -= dt) > 0);
  for (const f of race.fireflies) {
    const t = f.target;
    if (!t || t.finished) { f.life = 0; continue; }
    const want = Math.atan2(t.y - f.y, t.x - f.x);
    let d = want - f.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    f.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
    f.x += Math.cos(f.angle) * 640 * dt; f.y += Math.sin(f.angle) * 640 * dt;
    fx.trail(f.x, f.y, '#f2e14c');
    if (Math.hypot(t.x - f.x, t.y - f.y) < 36) {
      f.life = 0;
      if (spinKart(t, fx)) { race.banner = `FIREFLY HIT ${t.name.split(' ')[0]}!`; race.bannerT = 1.6; }
    }
  }
}

export function useItem(race, k, fx, audio) {
  if (!k.item || k.spin > 0) return false;
  const item = k.item; k.item = null;
  if (item.id === 'boost') { k.boost = Math.max(k.boost, 1.0); k.boostTier = 2; fx.boost(k, 2); }
  if (item.id === 'triple') { k.boost = Math.max(k.boost, 2.3); k.boostTier = 3; fx.boost(k, 3); }
  if (item.id === 'shield') { k.shield = 9; fx.shieldPop(k); }
  if (item.id === 'slick') race.slicks.push({
    x: k.x - Math.cos(k.angle) * 46, y: k.y - Math.sin(k.angle) * 46,
    owner: k, life: 22, age: 0 });
  if (item.id === 'firefly') {
    const ahead = race.karts.filter(o => o !== k && !o.finished && o.progress > k.progress)
      .sort((a, b) => a.progress - b.progress)[0]
      || race.karts.filter(o => o !== k).sort((a, b) => b.progress - a.progress)[0];
    race.fireflies.push({ x: k.x, y: k.y, angle: k.angle, target: ahead, life: 7 });
  }
  if (k === race.player) audio?.useItem(item.id);
  return true;
}
