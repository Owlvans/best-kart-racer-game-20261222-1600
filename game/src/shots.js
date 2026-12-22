// Deterministic screenshot staging (?shot=cover|drift|items|finish):
// real game states posed so each frame sells a different part of the race.
import { ITEMS } from './config.js';

export function stageShot(race, name) {
  const { track, karts, player } = race;
  race.state = 'race'; race.countdown = 0; race.time = 31.382;
  const place = (k, frac, lat, speed = 420) => {
    const p = track.at(frac, lat);
    k.x = p.x; k.y = p.y; k.angle = p.angle; k.index = p.index;
    k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
    k.progress = frac * track.length + (k.lap - 1) * track.length;
  };
  if (name === 'cover') {
    // The grid, just after GO: finish gantry, item row ahead, lap 1/3.
    race.time = 2.4;
    karts.forEach((k, i) => { k.lap = 1; });
    const order = [1, 2, 3, 0, 4, 5, 6, 7];
    order.forEach((ki, slot) => {
      const k = karts[ki], row = Math.floor(slot / 2), col = slot % 2;
      place(k, 0.020 - row * 0.017, col === 0 ? -50 : 50, 300);
      k.progress = -row * 90;
    });
    player.item = ITEMS[3];
    race.camZoom = 0.47; race.banner = 'GO! 8 KARTS · 3 LAPS · 6 TRACKS · CUP'; race.bannerT = 2;
  }
  if (name === 'drift') {
    player.lap = 2; player.bestLap = 21.214; player.lastLap = 21.831;
    place(player, 0.205, 18, 455);
    player.angle += 0.52; player.drifting = true; player.driftDir = 1;
    player.driftCharge = 1.62; player.item = ITEMS[0];
    karts[1].lap = 2; place(karts[1], 0.228, -42, 430);
    karts[2].lap = 2; place(karts[2], 0.188, -58, 410);
    karts[3].lap = 2; place(karts[3], 0.172, 52, 395);
    karts.slice(4).forEach((k, i) => { k.lap = 2; place(k, 0.15 - i * 0.012, i % 2 ? 44 : -44, 380); });
    for (let i = 0; i < 46; i++) race.fx.drift(player);
    race.banner = 'MAX DRIFT — RELEASE FOR BOOST!'; race.bannerT = 2;
    race.camZoom = 0.95;
  }
  if (name === 'items') {
    player.lap = 2; player.bestLap = 20.906; player.shield = 6; player.item = ITEMS[4];
    place(player, 0.452, -16, 470); player.boost = 0.9; player.boostTier = 3;
    karts[1].lap = 2; place(karts[1], 0.478, 30, 420); karts[1].spin = 0.6;
    karts[2].lap = 2; place(karts[2], 0.430, 54, 405);
    karts[3].lap = 2; place(karts[3], 0.415, -56, 390);
    karts.slice(4).forEach((k, i) => { k.lap = 2; place(k, 0.40 - i * 0.013, i % 2 ? -40 : 46, 375); });
    race.slicks.push({ x: player.x - Math.cos(player.angle) * 120, y: player.y - Math.sin(player.angle) * 120, owner: player, life: 20, age: 3 });
    const fp = track.at(0.466, 8);
    race.fireflies.push({ x: fp.x, y: fp.y, angle: fp.angle, target: karts[1], life: 5 });
    race.banner = 'FIREFLY AWAY — SHIELD UP!'; race.bannerT = 2;
    race.camZoom = 0.88;
  }
  if (name === 'finish') {
    player.lap = 3; player.bestLap = 20.731; player.lastLap = 21.102;
    player.finished = true; player.finishTime = 64.516;
    place(player, 0.004, -20, 520); player.boost = 1.0; player.boostTier = 3;
    karts.slice(1).forEach((k, i) => {
      k.lap = 3; place(k, 0.985 - i * 0.014, i % 2 ? 48 : -52, 430 - i * 12);
      k.progress = 2 * track.length + (0.985 - i * 0.014) * track.length;
    });
    player.progress = 3 * track.length + 30;
    race.fx.confetti(player.x, player.y);
    race.state = 'results'; race.camZoom = 0.8; race.time = 64.516;
  }
  race.updateStandings();
  race.snapCamera();
}
