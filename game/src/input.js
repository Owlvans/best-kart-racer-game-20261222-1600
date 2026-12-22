// Keyboard + mouse/touch input with smooth analogue steering.
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.steerAxis = 0; this.pointerSteer = null;
    this.pressed = new Set();
    addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', e => { this.pointer = { x: e.clientX, y: e.clientY }; this.pressed.add('click'); });
    canvas.addEventListener('pointermove', e => { if (this.pointer) this.pointer = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', () => { this.pointer = null; });
  }
  down(...ks) { return ks.some(k => this.keys.has(k)); }
  justPressed(...ks) { return ks.some(k => this.pressed.has(k)); }
  // Steering eases toward the target: precise at centre, full lock quickly.
  update(dt, width) {
    let target = 0;
    if (this.down('a', 'arrowleft')) target -= 1;
    if (this.down('d', 'arrowright')) target += 1;
    if (this.pointer) target = Math.max(-1, Math.min(1, (this.pointer.x / width - 0.5) * 2.4));
    const rate = target === 0 ? 14 : 9;
    this.steerAxis += Math.max(-rate * dt, Math.min(rate * dt, target - this.steerAxis));
  }
  endFrame() { this.pressed.clear(); }
}
