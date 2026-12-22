// Lantern Drift GP — race state machine, fixed-timestep loop, camera,
// laps/positions, time-trial ghost, menu and results flow.
import { RACERS, TUNING, KART_CLASSES, DIFFICULTIES, clamp, lerp, angleLerp } from './config.js';
import { TRACKS, buildTrack } from './track.js';
import { makeKart, stepKart, collideKarts, forwardSpeed } from './kart-physics.js';
import { aiControls } from './ai-racers.js';
import { updateItems, useItem } from './items.js';
import { drawWorld } from './render-world.js';
import { Effects, drawKart } from './render-karts.js';
import { drawHud, drawMenu, drawResults } from './hud.js';
import { Input } from './input.js';
import { AudioSynth } from './audio-synth.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new AudioSynth();
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

class Race {
  constructor() {
    this.tracks = TRACKS;
    this.sel = { mode: 0, track: 0, klass: 0, diff: 1 };
    this.cup = null;
    this.mode = 'gp';
    this.fx = new Effects();
    this.setup(0, 'gp');
    this.state = 'menu';
    this.menuTime = 0;
  }
  setup(trackIdx, mode) {
    this.mode = mode;
    this.track = buildTrack(TRACKS[trackIdx]);
    const racers = mode === 'tt' ? RACERS.slice(0, 1) : RACERS;
    this.karts = racers.map((r, i) => makeKart(r, i, this.track));
    this.player = this.karts[0];
    const cls = KART_CLASSES[this.sel.klass];
    this.player.classTop = cls.top; this.player.classSteer = cls.steer; this.player.classAccel = cls.accel;
    this.diffScale = DIFFICULTIES[this.sel.diff].scale;
    this.playerProgress = 0;
    this.time = 0; this.countdown = 3.2; this.goFlash = 0; this.lastCount = 4;
    this.slicks = []; this.fireflies = [];
    this.banner = ''; this.bannerT = 0;
    this.cam = { x: this.player.x, y: this.player.y, zoom: 0.85, angle: this.player.angle };
    this.camZoom = null;
    this.ghost = JSON.parse(localStorage.getItem(`ldgp-ghost-${TRACKS[trackIdx].id}`) || 'null');
    this.ghostRec = []; this.ghostT = 0;
    this.driftTierSeen = 0;
    this.updateStandings();
    this.snapCamera();
  }
  start() {
    audio.ensure();
    const mode = ['gp', 'tt', 'cup'][this.sel.mode];
    if (mode === 'cup') this.cup = { round: 0, points: {} };
    this.setup(this.sel.track, mode === 'tt' ? 'tt' : 'gp');
    this.mode = mode;
    this.state = 'race';
  }
  nextCupRace() {
    // Cup: points for every finisher, then the next circuit in the set.
    const pts = [10, 8, 6, 5, 4, 3, 2, 1];
    this.standings.forEach((k, i) => { this.cup.points[k.name] = (this.cup.points[k.name] || 0) + (pts[i] || 0); });
    this.cup.round++;
    if (this.cup.round >= TRACKS.length) {
      const champ = Object.entries(this.cup.points).sort((a, b) => b[1] - a[1])[0];
      this.banner = `CUP CHAMPION: ${champ[0].split(' ')[0]} · ${champ[1]} PTS`;
      this.bannerT = 4; this.cup = null; this.state = 'menu';
      this.setup(this.sel.track, 'gp'); this.state = 'menu';
      return;
    }
    this.sel.track = (this.sel.track + 1) % TRACKS.length;
    this.setup(this.sel.track, 'gp'); this.mode = 'cup'; this.state = 'race';
  }
  snapCamera() {
    this.cam.x = this.player.x; this.cam.y = this.player.y;
    this.cam.zoom = this.camZoom || 0.85;
  }
  updateStandings() {
    this.standings = [...this.karts].sort((a, b) =>
      (b.finished - a.finished) || (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
    this.standings.forEach((k, i) => k.position = i + 1);
    this.playerProgress = this.player.progress;
  }
  step(dt) {
    if (this.bannerT > 0) this.bannerT -= dt;
    if (this.state === 'menu') {
      this.menuTime += dt;
      // Attract mode: rivals cruise the circuit behind the menu.
      for (const k of this.karts.slice(1)) stepKart(k, aiControls(k, this.track, this, dt), dt, this.track, this.fx);
      const focus = this.karts[1] || this.player;
      this.cam.x = lerp(this.cam.x, focus.x, dt * 2); this.cam.y = lerp(this.cam.y, focus.y, dt * 2);
      this.cam.zoom = lerp(this.cam.zoom, 0.62, dt * 2);
      this.time += dt;
      return;
    }
    if (this.state !== 'race') { this.fx.update(dt); return; }
    if (this.countdown > 0) {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n >= 1) { this.lastCount = n; audio.count(false); }
      if (this.countdown <= 0) { this.goFlash = 0.8; audio.count(true); this.banner = 'GO!'; this.bannerT = 0.9; }
      return;
    }
    if (this.goFlash > 0) this.goFlash -= dt;
    this.time += dt;
    // Player controls: keyboard, or hold mouse to steer toward the pointer.
    const controls = {
      steer: input.steerAxis,
      throttle: input.down('w', 'arrowup') || !!input.pointer,
      brake: input.down('s', 'arrowdown'),
      drift: input.down('shift', ' '),
    };
    if (!this.player.finished) stepKart(this.player, controls, dt, this.track, this.fx);
    else stepKart(this.player, aiControls(this.player, this.track, this, dt), dt, this.track, this.fx);
    const tier = this.player.driftCharge > 1.55 ? 3 : this.player.driftCharge > 0.95 ? 2 : this.player.driftCharge > 0.45 ? 1 : 0;
    if (tier > this.driftTierSeen) audio.driftTier(tier);
    this.driftTierSeen = tier;
    for (const k of this.karts.slice(1)) {
      stepKart(k, aiControls(k, this.track, this, dt), dt, this.track, this.fx);
      // AI item use: boosts on straights, defence when chased, firefly when behind.
      if (k.item && Math.random() < dt * 0.55) useItem(this, k, this.fx, null);
    }
    collideKarts(this.karts);
    updateItems(this, dt, this.fx, audio);
    this.fx.update(dt);
    // Laps from unwrapped progress; ghost recorded every 0.1 s in time trial.
    for (const k of this.karts) {
      const lapNow = Math.floor(Math.max(0, k.progress) / this.track.length) + 1;
      if (lapNow > k.lap && !k.finished) {
        const lapTime = this.time - k.lapStart;
        if (k.lap >= 1 && k.progress > this.track.length * 0.9) {
          k.lastLap = lapTime;
          if (!k.bestLap || lapTime < k.bestLap) {
            k.bestLap = lapTime;
            if (k === this.player && this.mode === 'tt' && this.ghostRec.length > 40) {
              this.ghost = this.ghostRec;
              try { localStorage.setItem(`ldgp-ghost-${this.track.def.id}`, JSON.stringify(this.ghost)); } catch { /* private mode */ }
            }
          }
        }
        k.lap = lapNow; k.lapStart = this.time;
        if (k === this.player) {
          if (k.lap === TUNING.laps) { this.banner = '🏁 FINAL LAP!'; this.bannerT = 2; audio.lap(false); }
          else if (k.lap < TUNING.laps) { this.banner = `LAP ${k.lap} / ${TUNING.laps}`; this.bannerT = 1.6; audio.lap(false); }
        }
        if (this.mode === 'tt') this.ghostRec = [];
      }
      if (!k.finished && k.progress >= TUNING.laps * this.track.length) {
        k.finished = true; k.finishTime = this.time;
        if (k === this.player) {
          this.updateStandings();
          this.fx.confetti(k.x, k.y);
          audio.fanfare();
          setTimeout(() => { if (this.state === 'race') this.state = 'results'; }, 1600);
        }
      }
    }
    if (this.mode === 'tt') {
      this.ghostT += dt;
      if (this.ghostT > 0.1) { this.ghostT = 0; this.ghostRec.push([+this.player.x.toFixed(1), +this.player.y.toFixed(1), +this.player.angle.toFixed(3)]); }
    }
    this.updateStandings();
    // Camera: lead the kart, widen with speed, shake a touch on boost.
    const p = this.player, spd = Math.abs(forwardSpeed(p));
    const lead = clamp(spd * 0.16, 0, 90);
    this.cam.x = lerp(this.cam.x, p.x + Math.cos(p.angle) * lead, 1 - Math.exp(-5 * dt));
    this.cam.y = lerp(this.cam.y, p.y + Math.sin(p.angle) * lead, 1 - Math.exp(-5 * dt));
    const targetZoom = this.camZoom || clamp(1.02 - spd / 2600, 0.78, 1.02) * Math.min(W / 1280, H / 720) ** 0.35;
    this.cam.zoom = lerp(this.cam.zoom, targetZoom, 1 - Math.exp(-3 * dt));
  }
  ghostPose() {
    if (this.mode !== 'tt' || !this.ghost?.length) return null;
    const lapTime = this.time - this.player.lapStart;
    const i = Math.min(this.ghost.length - 1, Math.floor(lapTime / 0.1));
    const g = this.ghost[i];
    return g ? { x: g[0], y: g[1], angle: g[2], racer: RACERS[0], slot: 0, steer: 0, boost: 0, shield: 0, spin: 0 } : null;
  }
  draw() {
    ctx.fillStyle = '#06222b'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);
    drawWorld(ctx, this, this.cam, { w: W, h: H });
    const ghost = this.ghostPose();
    if (ghost) drawKart(ctx, ghost, false, this.time, true);
    for (const k of this.karts) if (k !== this.player) drawKart(ctx, k, false, this.time);
    drawKart(ctx, this.player, true, this.time);
    this.fx.draw(ctx);
    ctx.restore();
    if (this.state === 'menu') drawMenu(ctx, this, W, H, this.sel);
    else {
      drawHud(ctx, this, W, H);
      if (this.state === 'results') drawResults(ctx, this, W, H);
    }
  }
  handleKeys() {
    if (input.justPressed('m')) { audio.muted = !audio.muted; this.banner = audio.muted ? 'SOUND OFF' : 'SOUND ON'; this.bannerT = 1.2; }
    if (this.state === 'menu') {
      if (input.justPressed('arrowleft', 'a')) this.sel.mode = (this.sel.mode + 2) % 3;
      if (input.justPressed('arrowright', 'd')) this.sel.mode = (this.sel.mode + 1) % 3;
      if (input.justPressed('arrowdown', 's')) this.sel.track = (this.sel.track + 1) % TRACKS.length;
      if (input.justPressed('arrowup', 'w')) this.sel.track = (this.sel.track + TRACKS.length - 1) % TRACKS.length;
      if (input.justPressed('q')) this.sel.klass = (this.sel.klass + 1) % KART_CLASSES.length;
      if (input.justPressed('z')) this.sel.diff = (this.sel.diff + 1) % DIFFICULTIES.length;
      if (input.justPressed('enter', ' ')) this.start();
      if (input.justPressed('click') && input.pointer) {
        const x = input.pointer.x, y = input.pointer.y;
        if (y > 168 && y < 262) this.sel.mode = Math.min(2, Math.floor(x / (W / 3)));
        else if (y > 282 && y < 392) this.sel.track = Math.min(5, Math.floor(x / (W / 6)));
        else if (y > 404 && y < 466) { if (x < W / 2) this.sel.klass = (this.sel.klass + 1) % 3; else this.sel.diff = (this.sel.diff + 1) % 3; }
        else if (y > 478 && y < 554) this.start();
      }
      if (this.sel.track !== this.trackIdxShown) { this.trackIdxShown = this.sel.track; this.setup(this.sel.track, 'gp'); this.state = 'menu'; }
    } else {
      if (input.justPressed('e', 'f') || (input.justPressed('click') && this.state === 'race'))
        useItem(this, this.player, this.fx, audio);
      if (input.justPressed('r')) { if (this.mode === 'cup' && this.state === 'results' && this.cup) this.nextCupRace(); else this.start(); }
      if (input.justPressed('escape')) { this.setup(this.sel.track, 'gp'); this.state = 'menu'; }
    }
  }
}

const race = new Race();
race.trackIdxShown = 0;
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  race.sel = { mode: 0, track: shot === 'items' ? 1 : 0, klass: 0, diff: 1 };
  race.setup(race.sel.track, 'gp');
  stageShot(race, shot);
  // Settle particles so staged frames show sparks / confetti mid-flight.
  for (let i = 0; i < 14; i++) race.fx.update(1 / 60);
  race.draw();
} else {
  let last = performance.now(), acc = 0;
  const frame = now => {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    input.update(dt, W);
    race.handleKeys();
    acc += dt;
    // Fixed timestep: identical feel at 60 Hz, 120 Hz or a stuttering tab.
    while (acc >= TUNING.fixedStep) { race.step(TUNING.fixedStep); acc -= TUNING.fixedStep; }
    race.draw();
    input.endFrame();
  };
  requestAnimationFrame(frame);
}
window.__race = race;
document.getElementById('status').textContent = 'Lantern Drift GP loaded. Press Enter to race.';
