// Two original circuits built from closed splines: sampled centreline,
// tangents, curvature, item rows, boost pads and a findable shortcut each.
import { seededRandom } from './config.js';

export const TRACKS = [
  {
    id: 'bay', name: 'LANTERN BAY', tag: 'Coast hairpins · pier shortcut',
    width: 215, ground: '#0d5c5c', ground2: '#0a4a52', water: '#0b7f9e',
    decor: 'lantern', seed: 12345,
    points: [[0,-760],[560,-720],[900,-430],[760,-80],[1010,260],[760,620],[260,560],[-60,860],[-620,760],[-920,380],[-700,20],[-980,-360],[-620,-700],[-260,-560]],
    shortcut: { from: 0.565, to: 0.665, label: 'PIER SHORTCUT' },
  },
  {
    id: 'canyon', name: 'EMBER CANYON', tag: 'S-bends · dry-river shortcut',
    width: 205, ground: '#8a4b2d', ground2: '#74401f', water: '#c46a35',
    decor: 'cactus', seed: 98765,
    points: [[0,-800],[640,-640],[520,-260],[920,40],[620,420],[880,760],[220,700],[-180,920],[-760,640],[-560,220],[-940,-120],[-620,-520],[-220,-420]],
    shortcut: { from: 0.30, to: 0.405, label: 'DRY-RIVER SHORTCUT' },
  },
  {
    id: 'frost', name: 'FROST LANTERN', tag: 'Icy sweepers · frozen-lake shortcut',
    width: 220, ground: '#7fb6c9', ground2: '#6aa5ba', water: '#bfe9f5',
    decor: 'lantern', seed: 24680,
    points: [[0,-780],[520,-860],[880,-520],[640,-160],[980,180],[700,560],[180,470],[-140,840],[-680,700],[-900,300],[-640,-80],[-960,-430],[-520,-760],[-200,-580]],
    shortcut: { from: 0.62, to: 0.72, label: 'FROZEN-LAKE SHORTCUT' },
  },
  {
    id: 'sakura', name: 'SAKURA RIDGE', tag: 'Ridge esses · blossom-gully shortcut',
    width: 200, ground: '#3f7d5a', ground2: '#356b4d', water: '#e8a7bf',
    decor: 'lantern', seed: 13579,
    points: [[0,-820],[600,-700],[460,-320],[900,-40],[560,340],[900,720],[240,640],[-220,900],[-800,580],[-540,140],[-940,-220],[-560,-620],[-180,-460]],
    shortcut: { from: 0.18, to: 0.285, label: 'BLOSSOM-GULLY SHORTCUT' },
  },
  {
    id: 'dune', name: 'DUNE MIRAGE', tag: 'Fast bowls · oasis shortcut',
    width: 225, ground: '#c99a55', ground2: '#b88947', water: '#e6c078',
    decor: 'cactus', seed: 11223,
    points: [[0,-760],[660,-780],[940,-380],[720,40],[1020,420],[620,760],[80,600],[-320,880],[-860,620],[-940,120],[-680,-300],[-980,-640],[-420,-700]],
    shortcut: { from: 0.44, to: 0.545, label: 'OASIS SHORTCUT' },
  },
  {
    id: 'harbor', name: 'MIDNIGHT HARBOR', tag: 'Dockyard chicanes · crane-yard shortcut',
    width: 198, ground: '#1d3a4d', ground2: '#17303f', water: '#2b6f8e',
    decor: 'lantern', seed: 99887,
    points: [[0,-800],[580,-660],[420,-280],[880,20],[520,380],[860,740],[200,660],[-240,900],[-780,600],[-500,180],[-920,-180],[-580,-580],[-200,-440]],
    shortcut: { from: 0.74, to: 0.84, label: 'CRANE-YARD SHORTCUT' },
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export function buildTrack(def) {
  const pts = def.points.map(p => [p[0] * 1.55, p[1] * 1.55]), n = pts.length, per = 48, samples = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < per; j++)
      samples.push(catmull(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n], j / per));
  const N = samples.length;
  let length = 0;
  const cum = samples.map((p, i) => {
    const q = samples[(i + 1) % N];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]); length += d; return length;
  });
  const tangent = samples.map((p, i) => {
    const a = samples[(i - 2 + N) % N], b = samples[(i + 2) % N];
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m];
  });
  const curvature = samples.map((_, i) => {
    const a = tangent[(i - 14 + N) % N], b = tangent[(i + 14) % N];
    return Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  });
  const at = (frac, lateral = 0) => {
    const i = ((Math.round(frac * N) % N) + N) % N, p = samples[i], t = tangent[i];
    return { x: p[0] - t[1] * lateral, y: p[1] + t[0] * lateral, angle: Math.atan2(t[1], t[0]), index: i };
  };
  // Item rows: five glowing boxes across the road, three rows a lap.
  const itemRows = [0.085, 0.47, 0.78].map(frac =>
    [-80, -40, 0, 40, 80].map(lat => ({ ...at(frac, lat), taken: 0, phase: frac * 20 + lat })));
  const boostPads = [0.055, 0.34, 0.62, 0.90].map(frac => ({ ...at(frac, frac > 0.5 ? -38 : 38), frac }));
  const sc = def.shortcut;
  const shortcut = { a: at(sc.from, 0), b: at(sc.to, 0), label: sc.label, width: 128 };
  // Deterministic scenery, kept clear of the road.
  const rand = seededRandom(def.seed), decor = [];
  let guard = 0;
  while (decor.length < 240 && guard++ < 6000) {
    const x = (rand() - 0.5) * 4200, y = (rand() - 0.5) * 3600;
    let clear = true;
    for (let i = 0; i < N; i += 6) {
      const dx = samples[i][0] - x, dy = samples[i][1] - y;
      if (dx * dx + dy * dy < 210 * 210) { clear = false; break; }
    }
    if (clear) decor.push({ x, y, s: 0.7 + rand() * 0.9, kind: rand(), phase: rand() * 6.28 });
  }
  return { def, samples, tangent, curvature, cum, length, N, at, itemRows, boostPads, shortcut, decor };
}

export function nearestIndex(track, x, y, hint) {
  const N = track.N; let best = hint, bestD = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = ((hint + k) % N + N) % N, p = track.samples[i];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}

export function onRoad(track, x, y, centreDist) {
  if (centreDist <= track.def.width / 2) return true;
  const s = track.shortcut;
  return distToSegment(x, y, s.a, s.b) <= s.width / 2;
}
