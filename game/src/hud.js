// HUD, menus and results: lap / position / item / drift charge / minimap,
// all readable at contact-sheet size.
import { PALETTE, fmtTime, clamp, KART_CLASSES, DIFFICULTIES } from './config.js';
import { roundRect } from './render-world.js';
import { forwardSpeed } from './kart-physics.js';

function panel(ctx, x, y, w, h, fill = 'rgba(6,34,43,0.82)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,64,0.75)'; ctx.lineWidth = 2.5; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}
function text(ctx, s, x, y, size, color = PALETTE.cream, align = 'left', weight = 900) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px Verdana`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

export function drawHud(ctx, race, W, H) {
  const p = race.player;
  // Top-left: title chip + mode/track.
  panel(ctx, 18, 16, 330, 58);
  text(ctx, '🏮 LANTERN DRIFT GP', 34, 36, 21, PALETTE.amber);
  text(ctx, `${race.track.def.name} · ${race.mode === 'tt' ? 'TIME TRIAL' : race.mode === 'cup' ? `CUP RACE ${(race.cup?.round || 0) + 1}/6` : 'GRAND PRIX'}`, 34, 60, 13, PALETTE.mint, 'left', 700);
  // Top-right: LAP and POS, huge.
  panel(ctx, W - 352, 16, 334, 86);
  text(ctx, `LAP ${Math.min(p.lap, 3)}/3`, W - 332, 46, 34, p.lap >= 3 ? PALETTE.coral : PALETTE.cream);
  text(ctx, race.mode === 'tt' ? 'GHOST' : `POS ${p.position}/8`, W - 36, 46, 34, PALETTE.amber, 'right');
  text(ctx, `TIME ${fmtTime(race.time)}  BEST ${fmtTime(p.bestLap)}`, W - 332, 82, 13, PALETTE.sky, 'left', 700);
  if (p.lastLap) text(ctx, `LAST ${fmtTime(p.lastLap)}`, W - 36, 82, 13, PALETTE.mint, 'right', 700);
  // Item slot, bottom-left.
  panel(ctx, 18, H - 122, 210, 104);
  text(ctx, 'ITEM  [E]', 34, H - 100, 13, PALETTE.mint, 'left', 700);
  if (p.itemRoll > 0) {
    const spin = ['»', '◎', '◍', '✦'][Math.floor(race.time * 14) % 4];
    text(ctx, spin, 70, H - 58, 44, PALETTE.amber, 'center');
    text(ctx, 'ROLLING…', 150, H - 58, 15, PALETTE.cream, 'center', 700);
  } else if (p.item) {
    text(ctx, p.item.icon, 66, H - 58, 42, p.item.color, 'center');
    text(ctx, p.item.label, 196, H - 66, 15, PALETTE.cream, 'right');
    text(ctx, p.item.blurb, 196, H - 44, 11, PALETTE.sky, 'right', 400);
  } else {
    text(ctx, '?', 66, H - 58, 40, 'rgba(255,243,214,0.4)', 'center');
    text(ctx, 'grab a ? box', 196, H - 58, 14, 'rgba(255,243,214,0.65)', 'right', 400);
  }
  // Drift charge + speed, bottom-centre.
  const bw = 420, bx = W / 2 - bw / 2, by = H - 64;
  panel(ctx, bx - 16, by - 34, bw + 32, 82);
  const charge = clamp(p.driftCharge / 1.55, 0, 1);
  const tier = p.driftCharge > 1.55 ? 3 : p.driftCharge > 0.95 ? 2 : p.driftCharge > 0.45 ? 1 : 0;
  text(ctx, p.drifting ? `DRIFT ${['CHARGING…', 'BOOST READY!', 'SUPER BOOST!', 'MAX BOOST!!'][tier]}` : 'HOLD SHIFT IN CORNERS TO DRIFT',
    W / 2, by - 16, 15, [PALETTE.sky, PALETTE.sky, PALETTE.amber, PALETTE.violet][tier], 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(ctx, bx, by, bw, 20, 10); ctx.fill();
  if (charge > 0 || p.boost > 0) {
    ctx.fillStyle = p.boost > 0 ? PALETTE.ember : [PALETTE.sky, PALETTE.sky, PALETTE.amber, PALETTE.violet][tier];
    roundRect(ctx, bx, by, bw * (p.boost > 0 ? clamp(p.boost / 1.4, 0, 1) : charge), 20, 10); ctx.fill();
  }
  for (const f of [0.45 / 1.55, 0.95 / 1.55]) {
    ctx.fillStyle = PALETTE.ink; ctx.fillRect(bx + bw * f - 2, by, 4, 20);
  }
  text(ctx, `${Math.abs(Math.round(forwardSpeed(p) * 0.36))} km/h`, W / 2, by + 34, 15, PALETTE.cream, 'center', 700);
  drawMinimap(ctx, race, W - 196, H - 196, 178, 178);
  // Live standings strip, left edge.
  if (race.mode === 'gp') {
    panel(ctx, 18, 92, 168, 8 * 27 + 34);
    text(ctx, 'STANDINGS', 34, 112, 13, PALETTE.amber, 'left', 700);
    race.standings.forEach((k, i) => {
      const y = 140 + i * 27;
      ctx.fillStyle = k.racer.color; ctx.beginPath(); ctx.arc(42, y, 8, 0, 6.29); ctx.fill();
      text(ctx, `${i + 1} ${k.name.split(' ')[0]}`, 58, y, 14,
        k === p ? PALETTE.amber : PALETTE.cream, 'left', k === p ? 900 : 700);
      if (k.finished) text(ctx, '🏁', 172, y, 14, PALETTE.cream, 'right');
    });
  }
  if (race.bannerT > 0 && race.banner) {
    ctx.save(); ctx.globalAlpha = clamp(race.bannerT, 0, 1);
    panel(ctx, W / 2 - 300, 118, 600, 62, 'rgba(255,93,115,0.92)');
    text(ctx, race.banner, W / 2, 150, 30, '#ffffff', 'center'); ctx.restore();
  }
  if (race.countdown > 0) {
    const n = Math.ceil(race.countdown);
    text(ctx, race.countdown > 0.15 ? String(n) : 'GO!', W / 2, H / 2 - 60, 130,
      race.countdown > 0.15 ? PALETTE.amber : PALETTE.mint, 'center');
    text(ctx, 'W / ↑ accelerate · A D steer · SHIFT drift · E item', W / 2, H / 2 + 30, 19, PALETTE.cream, 'center', 700);
  } else if (race.goFlash > 0) {
    text(ctx, 'GO!', W / 2, H / 2 - 60, 130, PALETTE.mint, 'center');
  }
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const pts = race.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const sc = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const mx = px => x + w / 2 + px * sc, my = py => y + h / 2 + py * sc;
  ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i % 6) return; i === 0 ? ctx.moveTo(mx(p[0]), my(p[1])) : ctx.lineTo(mx(p[0]), my(p[1])); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3;
  const s = race.track.shortcut;
  ctx.beginPath(); ctx.moveTo(mx(s.a.x), my(s.a.y)); ctx.lineTo(mx(s.b.x), my(s.b.y)); ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.racer.color; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx(k.x), my(k.y), k === race.player ? 7 : 5, 0, 6.29); ctx.fill(); ctx.stroke();
  }
}

export function drawMenu(ctx, race, W, H, sel) {
  ctx.fillStyle = 'rgba(6,34,43,0.45)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '🏮 LANTERN DRIFT GP 🏮', W / 2, 72, 54, PALETTE.amber, 'center');
  text(ctx, '6 tracks · 8 karts · 3 kart classes · drift-boost, items, shortcuts, ghost time trial',
    W / 2, 114, 19, PALETTE.cream, 'center', 700);
  const cards = [
    { title: '🏁 GRAND PRIX', body: '8 karts · 3 laps · items' },
    { title: '⏱ TIME TRIAL', body: 'Solo · best-lap ghost' },
    { title: '🏆 LANTERN CUP', body: 'All 6 tracks · points' },
  ];
  cards.forEach((c, i) => {
    const x = W / 2 - 630 + i * 430, y = 140;
    panel(ctx, x, y, 410, 96, sel.mode === i ? 'rgba(255,179,64,0.92)' : 'rgba(6,34,43,0.88)');
    text(ctx, c.title, x + 205, y + 36, 27, sel.mode === i ? PALETTE.ink : PALETTE.amber, 'center');
    text(ctx, c.body, x + 205, y + 70, 15, sel.mode === i ? PALETTE.ink : PALETTE.cream, 'center', 700);
  });
  race.tracks.forEach((t, i) => {
    const x = W / 2 - 630 + (i % 3) * 430, y = 254 + Math.floor(i / 3) * 82;
    panel(ctx, x, y, 410, 70, sel.track === i ? 'rgba(127,231,196,0.92)' : 'rgba(6,34,43,0.88)');
    text(ctx, `${i + 1}. ${t.name}`, x + 205, y + 26, 21, sel.track === i ? PALETTE.ink : PALETTE.mint, 'center');
    text(ctx, t.tag, x + 205, y + 52, 13, sel.track === i ? PALETTE.ink : PALETTE.cream, 'center', 700);
  });
  panel(ctx, W / 2 - 630, 428, 615, 58);
  text(ctx, `KART [Q]: ${KART_CLASSES[sel.klass].label}`, W / 2 - 330, 458, 19, PALETTE.amber, 'center');
  panel(ctx, W / 2 + 15, 428, 615, 58);
  text(ctx, `RIVALS [Z]: ${DIFFICULTIES[sel.diff].label}`, W / 2 + 330, 458, 19, PALETTE.coral, 'center');
  panel(ctx, W / 2 - 240, 502, 480, 68, 'rgba(255,93,115,0.95)');
  text(ctx, '▶  START RACE  (ENTER)', W / 2, 537, 29, '#ffffff', 'center');
  text(ctx, 'W/↑ drive · S/↓ brake · A D steer · SHIFT drift→release boost · E / click item · M mute · R restart',
    W / 2, 598, 16, PALETTE.cream, 'center', 700);
  text(ctx, 'Tip: every track hides a shortcut — the amber line on the minimap. Item boxes favour whoever is losing.',
    W / 2, 628, 15, PALETTE.sky, 'center', 400);
}

export function drawResults(ctx, race, W, H) {
  ctx.fillStyle = 'rgba(6,34,43,0.55)'; ctx.fillRect(0, 0, W, H);
  const p = race.player;
  const title = race.mode === 'tt' ? '⏱ TIME TRIAL COMPLETE'
    : p.position === 1 ? '🏆 YOU WIN!' : `🏁 FINISHED ${ordinal(p.position)}`;
  text(ctx, title, W / 2, 92, 56, PALETTE.amber, 'center');
  text(ctx, `${race.track.def.name} · total ${fmtTime(p.finishTime || race.time)} · best lap ${fmtTime(p.bestLap)}`,
    W / 2, 138, 20, PALETTE.cream, 'center', 700);
  panel(ctx, W / 2 - 320, 168, 640, race.standings.length * 44 + 30);
  race.standings.forEach((k, i) => {
    const y = 202 + i * 44;
    text(ctx, ['🥇', '🥈', '🥉'][i] || `${i + 1}.`, W / 2 - 280, y, 24, PALETTE.cream, 'center');
    ctx.fillStyle = k.racer.color; ctx.beginPath(); ctx.arc(W / 2 - 228, y, 13, 0, 6.29); ctx.fill();
    text(ctx, k.name, W / 2 - 200, y, 21, k === p ? PALETTE.amber : PALETTE.cream, 'left', k === p ? 900 : 700);
    text(ctx, k.finished ? fmtTime(k.finishTime) : `lap ${Math.min(k.lap, 3)}/3`, W / 2 + 280, y, 19, PALETTE.sky, 'right', 700);
  });
  const by = 190 + race.standings.length * 44 + 36;
  panel(ctx, W / 2 - 330, by, 310, 64, 'rgba(255,93,115,0.95)');
  text(ctx, race.mode === 'cup' ? '▶ NEXT CUP RACE (R)' : '↻ RACE AGAIN (R)', W / 2 - 175, by + 33, 22, '#ffffff', 'center');
  panel(ctx, W / 2 + 20, by, 310, 64);
  text(ctx, 'MENU (ESC)', W / 2 + 175, by + 33, 22, PALETTE.cream, 'center');
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][n % 10] && n % 100 < 11 || n % 100 > 13 ? ['th', 'st', 'nd', 'rd'][Math.min(n % 10, 4)] || 'th' : 'th'); }
