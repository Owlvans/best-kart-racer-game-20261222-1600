// Kart rendering: distinct colours, driver, spoiler, exhaust flame,
// drift sparks, shield bubble, ghost, and particle effects.
import { PALETTE } from './config.js';
import { roundRect } from './render-world.js';

export class Effects {
  constructor() { this.parts = []; }
  add(x, y, vx, vy, life, color, size, grav = 0) {
    if (this.parts.length < 700) this.parts.push({ x, y, vx, vy, life, max: life, color, size, grav });
  }
  drift(k) {
    const tier = k.driftCharge > 1.55 ? '#b388ff' : k.driftCharge > 0.95 ? '#ffb340' : '#8fe3ff';
    const bx = k.x - Math.cos(k.angle) * 26, by = k.y - Math.sin(k.angle) * 26;
    this.add(bx, by, -k.vx * 0.15 + (Math.random() - 0.5) * 90, -k.vy * 0.15 + (Math.random() - 0.5) * 90,
      0.45, tier, 4 + Math.random() * 4);
    this.add(bx, by, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.7, 'rgba(255,255,255,0.55)', 8);
  }
  flame(k) {
    const bx = k.x - Math.cos(k.angle) * 34, by = k.y - Math.sin(k.angle) * 34;
    this.add(bx, by, -Math.cos(k.angle) * 260, -Math.sin(k.angle) * 260, 0.28,
      Math.random() < 0.5 ? '#ff7a45' : '#ffb340', 6 + Math.random() * 5);
  }
  boost(k, tier) { for (let i = 0; i < 16 + tier * 8; i++) this.flame(k); }
  pickup(box) { for (let i = 0; i < 18; i++) {
    const a = Math.random() * 6.28;
    this.add(box.x, box.y, Math.cos(a) * 190, Math.sin(a) * 190, 0.5, PALETTE.amber, 5);
  } }
  spin(k) { for (let i = 0; i < 14; i++) this.add(k.x, k.y - 18, (Math.random() - 0.5) * 160, -60 - Math.random() * 80, 0.7, '#f2e14c', 5); }
  shieldPop(k) { for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.28;
    this.add(k.x + Math.cos(a) * 42, k.y + Math.sin(a) * 42, Math.cos(a) * 120, Math.sin(a) * 120, 0.4, '#8fe3ff', 5);
  } }
  trail(x, y, color) { this.add(x, y, 0, 0, 0.35, color, 6); }
  confetti(x, y) { for (let i = 0; i < 90; i++)
    this.add(x + (Math.random() - 0.5) * 300, y - 60, (Math.random() - 0.5) * 260, -Math.random() * 260,
      1.6, [PALETTE.amber, PALETTE.coral, PALETTE.mint, PALETTE.sky, PALETTE.violet][i % 5], 6, 300); }
  update(dt) {
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; }
    this.parts = this.parts.filter(p => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.parts) {
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill(); ctx.restore();
    }
  }
}

export function drawKart(ctx, k, isPlayer, time, ghost = false) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.angle);
  if (ghost) ctx.globalAlpha = 0.42;
  // Shadow + boost flame behind the kart.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(4, 7, 36, 24, 0, 0, 6.29); ctx.fill();
  if (k.boost > 0 && !ghost) {
    const fl = 34 + Math.sin(time * 42 + k.slot) * 10;
    const g = ctx.createLinearGradient(-30, 0, -30 - fl, 0);
    g.addColorStop(0, '#fff3d6'); g.addColorStop(0.4, '#ffb340'); g.addColorStop(1, 'rgba(255,93,115,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(-28, -11); ctx.lineTo(-30 - fl, 0); ctx.lineTo(-28, 11); ctx.closePath(); ctx.fill();
  }
  // Tyres.
  ctx.fillStyle = '#141c24';
  for (const [tx, ty] of [[20, -23], [20, 23], [-20, -24], [-20, 24]]) {
    ctx.save(); ctx.translate(tx, ty); if (tx > 0) ctx.rotate(k.steer * 0.42);
    roundRect(ctx, -11, -7, 22, 14, 5); ctx.fill();
    ctx.fillStyle = '#3d4c5c'; roundRect(ctx, -6, -4, 12, 8, 3); ctx.fill(); ctx.restore(); ctx.fillStyle = '#141c24';
  }
  // Body: nose, side pods, seat, spoiler — colour is the racer's identity.
  ctx.fillStyle = k.racer.color;
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.quadraticCurveTo(34, -17, 12, -19);
  ctx.lineTo(-24, -19); ctx.quadraticCurveTo(-34, -19, -34, -8);
  ctx.lineTo(-34, 8); ctx.quadraticCurveTo(-34, 19, -24, 19);
  ctx.lineTo(12, 19); ctx.quadraticCurveTo(34, 17, 38, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(6,34,43,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = k.racer.trim;
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.quadraticCurveTo(30, -9, 14, -10);
  ctx.lineTo(14, 10); ctx.quadraticCurveTo(30, 9, 38, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 17px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.slot + 1), 22, 1);
  // Spoiler.
  ctx.fillStyle = PALETTE.ink; roundRect(ctx, -40, -27, 10, 54, 4); ctx.fill();
  ctx.fillStyle = k.racer.trim; roundRect(ctx, -40, -27, 4, 54, 2); ctx.fill();
  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = k.racer.trim; ctx.beginPath(); ctx.arc(-6, 0, 14, 0, 6.29); ctx.fill();
  ctx.strokeStyle = k.racer.trim; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -11); ctx.lineTo(11, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 11); ctx.lineTo(11, 7); ctx.stroke();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(13, 0, 8, 0, 6.29); ctx.stroke();
  ctx.fillStyle = k.racer.helmet; ctx.beginPath(); ctx.arc(-8, 0, 11.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(6,34,43,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.ink; roundRect(ctx, -3, -8, 7, 16, 3); ctx.fill();
  ctx.fillStyle = k.racer.color; roundRect(ctx, -19, -3.5, 22, 7, 3); ctx.fill();
  ctx.restore();
  if (k.shield > 0 && !ghost) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.strokeStyle = 'rgba(143,227,255,0.9)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(143,227,255,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 50 + Math.sin(time * 6) * 3, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (k.spin > 0 && !ghost) {
    ctx.save(); ctx.translate(k.x, k.y - 46); ctx.fillStyle = '#f2e14c';
    ctx.font = '900 22px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('✦ ✦ ✦', Math.sin(time * 18) * 6, 0); ctx.restore();
  }
  if (isPlayer && !ghost) {
    ctx.save(); ctx.translate(k.x, k.y - 58 + Math.sin(time * 5) * 4);
    ctx.fillStyle = PALETTE.amber; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(-13, -7); ctx.lineTo(13, -7); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
}
