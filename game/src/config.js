// Lantern Drift GP — palette, racers, items and tuning in one place.
export const PALETTE = {
  ink: '#06222b', deep: '#0a3542', teal: '#0e6b6e', mint: '#7fe7c4',
  amber: '#ffb340', ember: '#ff7a45', coral: '#ff5d73', cream: '#fff3d6',
  violet: '#b388ff', sky: '#8fe3ff', asphalt: '#2b3a4a', asphalt2: '#33465a',
};
export const RACERS = [
  { name: 'YOU · OWL', color: '#ffb340', trim: '#ff5d73', helmet: '#fff3d6' },
  { name: 'MIRA', color: '#ff5d73', trim: '#fff3d6', helmet: '#8fe3ff' },
  { name: 'JUNIPER', color: '#35d99a', trim: '#06222b', helmet: '#ffb340' },
  { name: 'COSMO', color: '#7c6cff', trim: '#8fe3ff', helmet: '#fff3d6' },
  { name: 'PEPPER', color: '#ff7a45', trim: '#7fe7c4', helmet: '#06222b' },
  { name: 'WREN', color: '#38b6ff', trim: '#ffb340', helmet: '#ff5d73' },
  { name: 'SABLE', color: '#f2e14c', trim: '#ff5d73', helmet: '#0e6b6e' },
  { name: 'NOVA', color: '#ff8fd6', trim: '#7c6cff', helmet: '#fff3d6' },
];
export const ITEMS = [
  { id: 'boost', label: 'EMBER BOOST', icon: '»', color: '#ffb340', blurb: 'A burst of lantern fire' },
  { id: 'shield', label: 'BUBBLE SHIELD', icon: '◎', color: '#8fe3ff', blurb: 'Blocks one hit' },
  { id: 'slick', label: 'SOAP SLICK', icon: '◍', color: '#7fe7c4', blurb: 'Drop it behind you' },
  { id: 'firefly', label: 'FIREFLY', icon: '✦', color: '#f2e14c', blurb: 'Homes to the kart ahead' },
  { id: 'triple', label: 'TRIPLE EMBER', icon: '»»', color: '#ff7a45', blurb: 'Three boosts in a row' },
];
export const KART_CLASSES = [
  { id: 'owl', label: 'OWL · BALANCED', top: 1, steer: 1, accel: 1 },
  { id: 'falcon', label: 'FALCON · TOP SPEED', top: 1.07, steer: 0.9, accel: 0.94 },
  { id: 'fox', label: 'FOX · DRIFT HANDLING', top: 0.97, steer: 1.14, accel: 1.08 },
];
export const DIFFICULTIES = [
  { label: 'ROOKIE', scale: 0.92 }, { label: 'PRO', scale: 1.0 }, { label: 'LEGEND', scale: 1.06 },
];
export const TUNING = {
  fixedStep: 1 / 120, laps: 3, kartRadius: 22,
  engine: 430, topSpeed: 505, boostSpeed: 690, reverseSpeed: 150,
  grip: 9.5, driftGrip: 2.1, steering: 2.55, driftSteering: 3.35,
};
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.---';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
