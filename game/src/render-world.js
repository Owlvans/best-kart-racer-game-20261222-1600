// World rendering: ground, shortcut, kerbed track, finish line, scenery,
// item boxes, boost pads, slicks and fireflies. One amber/teal palette.
import { PALETTE } from './config.js';

function pathOf(ctx, samples, step = 3) {
  ctx.beginPath();
  samples.forEach((p, i) => { if (i % step) return; i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
  ctx.closePath();
}

export function drawWorld(ctx, race, cam, view) {
  const { track } = race, def = track.def, t = race.time;
  ctx.fillStyle = def.ground; ctx.fillRect(cam.x - view.w / 2 / cam.zoom - 60, cam.y - view.h / 2 / cam.zoom - 60, view.w / cam.zoom + 120, view.h / cam.zoom + 120);
  // Ground texture: soft checker of mown / packed-earth bands.
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = def.ground2;
  const cell = 190, x0 = Math.floor((cam.x - 900) / cell) * cell, y0 = Math.floor((cam.y - 700) / cell) * cell;
  for (let x = x0; x < cam.x + 1000; x += cell) for (let y = y0; y < cam.y + 800; y += cell)
    if (((x / cell + y / cell) & 1) === 0) ctx.fillRect(x, y, cell, cell);
  ctx.restore();
  if (def.decor === 'lantern') { // bay water glow at the edges
    const g = ctx.createRadialGradient(0, 0, 700, 0, 0, 1900);
    g.addColorStop(0, 'rgba(11,127,158,0)'); g.addColorStop(1, 'rgba(11,127,158,0.55)');
    ctx.fillStyle = g; ctx.fillRect(cam.x - 1400, cam.y - 1100, 2800, 2200);
  }
  // Shortcut surface first, so it reads as a tempting dirt / pier cut.
  const s = track.shortcut;
  ctx.lineCap = 'round';
  ctx.strokeStyle = def.decor === 'lantern' ? '#8a6a45' : '#a9713f'; ctx.lineWidth = s.width + 22;
  ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
  ctx.strokeStyle = def.decor === 'lantern' ? '#c9a166' : '#c98d52'; ctx.lineWidth = s.width;
  ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
  ctx.save(); ctx.strokeStyle = 'rgba(255,243,214,0.5)'; ctx.lineWidth = 5; ctx.setLineDash([26, 30]);
  ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke(); ctx.restore();

  // Track: shadow, kerbs (alternating coral/cream), asphalt, centre dashes.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = def.width + 34;
  ctx.save(); ctx.translate(10, 16); pathOf(ctx, track.samples); ctx.stroke(); ctx.restore();
  for (let i = 0; i < track.N; i += 8) {
    const a = track.samples[i], b = track.samples[(i + 8) % track.N];
    ctx.strokeStyle = (i / 8) % 2 ? PALETTE.coral : PALETTE.cream;
    ctx.lineWidth = def.width + 26;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.asphalt; ctx.lineWidth = def.width;
  pathOf(ctx, track.samples); ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt2; ctx.lineWidth = def.width - 46;
  pathOf(ctx, track.samples); ctx.stroke();
  ctx.save(); ctx.strokeStyle = 'rgba(255,243,214,0.55)'; ctx.lineWidth = 6; ctx.setLineDash([34, 42]);
  pathOf(ctx, track.samples); ctx.stroke(); ctx.restore();
  // Edge glow lines so the road edge is unmistakable at a glance.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = side < 0 ? 'rgba(127,231,196,0.75)' : 'rgba(255,179,64,0.75)'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < track.N; i += 4) {
      const p = track.samples[i], tg = track.tangent[i];
      const x = p[0] - tg[1] * side * (def.width / 2 - 4), y = p[1] + tg[0] * side * (def.width / 2 - 4);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
  }
  drawFinishLine(ctx, track);
  drawScenery(ctx, race, cam);
  // Boost pads: amber chevrons.
  for (const pad of track.boostPads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,122,69,0.9)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 26 - 12, -34); ctx.lineTo(i * 26 + 14, 0); ctx.lineTo(i * 26 - 12, 34);
      ctx.lineTo(i * 26 - 26, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Slicks.
  for (const sl of race.slicks) {
    ctx.save(); ctx.translate(sl.x, sl.y);
    ctx.fillStyle = 'rgba(127,231,196,0.75)';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, 0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-9, -6, 12, 6, 0.5, 0, 6.29); ctx.fill(); ctx.restore();
  }
  // Item boxes: glowing amber cubes with a ? — readable before you hit them.
  for (const row of track.itemRows) for (const box of row) {
    if (box.taken > 0) continue;
    const bob = Math.sin(t * 3 + box.phase) * 5, pulse = 1 + Math.sin(t * 5 + box.phase) * 0.08;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(t * 2 + box.phase) * 0.22); ctx.scale(pulse, pulse);
    ctx.shadowColor = PALETTE.amber; ctx.shadowBlur = 22;
    ctx.fillStyle = PALETTE.amber; roundRect(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 3.5;
    roundRect(ctx, -21, -21, 42, 42, 9); ctx.stroke();
    ctx.fillStyle = PALETTE.ink; ctx.font = '900 30px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2); ctx.restore();
  }
  // Fireflies.
  for (const f of race.fireflies) {
    ctx.save(); ctx.translate(f.x, f.y);
    ctx.shadowColor = '#f2e14c'; ctx.shadowBlur = 26;
    ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const flap = Math.sin(t * 40) * 10;
    ctx.beginPath(); ctx.ellipse(-4, -13 - flap * 0.3, 13, 5, -0.7, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, 13 + flap * 0.3, 13, 5, 0.7, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

function drawFinishLine(ctx, track) {
  const p = track.samples[0], tg = track.tangent[0], w = track.def.width;
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.atan2(tg[1], tg[0]));
  const cols = 8, rows = 3, cw = w / cols, ch = 15;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#101820' : '#fff8e8';
    ctx.fillRect(-rows * ch / 2 + r * ch, -w / 2 + c * cw, ch, cw);
  }
  // Gantry posts + banner so the finish reads from far away.
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-8, -w / 2 - 66, 16, 66); ctx.fillRect(-8, w / 2, 16, 66);
  ctx.fillStyle = PALETTE.amber; roundRect(ctx, -19, -w / 2 - 78, 38, w + 156, 10); ctx.fill();
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 30px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.rotate(Math.PI / 2); ctx.fillText('★ FINISH ★', 0, 0); ctx.restore();
  ctx.restore();
}

function drawScenery(ctx, race, cam) {
  const { track } = race, t = race.time;
  for (const d of track.decor) {
    if (Math.abs(d.x - cam.x) > 1050 || Math.abs(d.y - cam.y) > 820) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
    if (track.def.decor === 'lantern') {
      if (d.kind < 0.45) { // pine
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(6, 8, 30, 13, 0, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#0b4f46'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#127a63'; ctx.beginPath(); ctx.arc(-7, -8, 20, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#1b9e7d'; ctx.beginPath(); ctx.arc(6, -13, 12, 0, 6.29); ctx.fill();
      } else if (d.kind < 0.8) { // paper lantern on a pole
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -26); ctx.stroke();
        const glow = 0.75 + Math.sin(t * 2.4 + d.phase) * 0.25;
        ctx.shadowColor = PALETTE.amber; ctx.shadowBlur = 26 * glow;
        ctx.fillStyle = d.kind < 0.62 ? PALETTE.amber : PALETTE.coral;
        ctx.beginPath(); ctx.ellipse(0, -34, 15, 19, 0, 0, 6.29); ctx.fill();
        ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(6,34,43,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -34, 8, 19, 0, 0, 6.29); ctx.stroke();
      } else { // rock
        ctx.fillStyle = '#5d7484'; ctx.beginPath();
        ctx.moveTo(-24, 12); ctx.lineTo(-10, -16); ctx.lineTo(14, -20); ctx.lineTo(26, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7d97a8'; ctx.beginPath();
        ctx.moveTo(-10, -16); ctx.lineTo(14, -20); ctx.lineTo(8, 2); ctx.lineTo(-14, 2); ctx.closePath(); ctx.fill();
      }
    } else {
      if (d.kind < 0.4) { // cactus
        ctx.fillStyle = '#2e7d4f';
        roundRect(ctx, -8, -38, 16, 62, 8); ctx.fill();
        roundRect(ctx, -26, -18, 12, 30, 6); ctx.fill(); roundRect(ctx, 14, -28, 12, 34, 6); ctx.fill();
        ctx.fillStyle = PALETTE.coral; ctx.beginPath(); ctx.arc(0, -42, 7, 0, 6.29); ctx.fill();
      } else if (d.kind < 0.75) { // mesa rock
        ctx.fillStyle = '#9c5636'; ctx.beginPath();
        ctx.moveTo(-38, 18); ctx.lineTo(-24, -24); ctx.lineTo(26, -24); ctx.lineTo(40, 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c47a4a'; ctx.fillRect(-24, -24, 50, 10);
      } else { // ember lantern
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -24); ctx.stroke();
        ctx.shadowColor = PALETTE.ember; ctx.shadowBlur = 24;
        ctx.fillStyle = PALETTE.ember; ctx.beginPath(); ctx.ellipse(0, -32, 14, 18, 0, 0, 6.29); ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
