"use strict";
// Each scene uses the same force law. Preview time is measured in ticks.
const scenes = {
  ribbons: [
    "Ribbons",
    0.08,
    5,
    "Each color follows the next and flees the one behind. Watch a ribbon fold back on itself.",
  ],
  pearls: [
    "Pearls",
    0.105,
    6,
    "Look for a pink ring around a bright center. Rose particles push each other apart as they gather around other colors.",
  ],
  islands: [
    "Islands",
    0.085,
    4,
    "Like colors draw together. A gap opens between groups as they push other colors away.",
  ],
  drift: [
    "Drift",
    0.085,
    6,
    "Jade spreads into loose threads. Small groups of blue and rose travel along their edges.",
  ],
  colonies: [
    "Colonies",
    0.075,
    5,
    "Jade moves toward Rose. Rose pulls away from Jade and follows Blue. Watch which groups travel together.",
  ],
  orbit: [
    "Chasing cycles",
    0.085,
    4,
    "Amber follows Jade, Jade follows Rose and Rose follows Amber. Blue gathers in separate groups.",
  ],
  neutral: [
    "Neutral",
    0.085,
    4,
    "Only the short push remains. Particles slow down as they find space.",
  ],
};
const colors = ["#ffb652", "#54e5c4", "#ff6285", "#82a6ff"];
const names = ["Amber", "Jade", "Rose", "Blue"];
const ink = "#05070b";

class Field {
  constructor(canvas) {
    this.canvas = canvas;
    this.size = canvas.width;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.history = document.createElement("canvas");
    this.history.width = this.history.height = this.size;
    this.pen = this.history.getContext("2d", { alpha: false });
    this.trails = true;
  }
  clear() {
    this.pen.fillStyle = ink;
    this.pen.fillRect(0, 0, this.size, this.size);
  }
  advance(w, count, budget = Infinity) {
    if (!count) return;
    if (this.trails) {
      if (this.x?.length !== w.n) {
        this.x = new Float32Array(w.n);
        this.y = new Float32Array(w.n);
      }
      this.x.set(w.x);
      this.y.set(w.y);
    }
    const start = performance.now();
    let taken = 0;
    do {
      w.step();
      taken++;
    } while (taken < count && performance.now() - start < budget);
    count = taken;
    if (!this.trails) return;
    const c = this.pen,
      s = this.size;
    c.fillStyle = ink;
    c.globalAlpha = 1 - Math.pow(0.949, count);
    c.fillRect(0, 0, s, s);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineWidth = s * 0.0019;
    c.globalAlpha = 0.32;
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.strokeStyle = colors[j];
      for (let i = j; i < w.n; i += 4) {
        const dx = this.x[i] - w.x[i],
          dy = this.y[i] - w.y[i];
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || dx * dx + dy * dy < 1e-8) continue;
        c.moveTo(this.x[i] * s, this.y[i] * s);
        c.lineTo(w.x[i] * s, w.y[i] * s);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  draw(w) {
    const c = this.ctx,
      s = this.size;
    c.drawImage(this.history, 0, 0);
    c.globalCompositeOperation = "lighter";
    for (const [radius, a] of [
      [0.01, 0.036],
      [0.005, 0.115],
      [0.00255, 0.94],
    ]) {
      const r = radius * s;
      c.globalAlpha = a;
      for (let j = 0; j < 4; j++) {
        c.fillStyle = colors[j];
        c.beginPath();
        for (let i = j; i < w.n; i += 4) {
          const x = w.x[i] * s,
            y = w.y[i] * s;
          c.moveTo(x + r, y);
          c.arc(x, y, r, 0, 2 * Math.PI);
        }
        c.fill();
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
}
function makeWorld(key, n = 1500, seed = 47, dish = true) {
  const w = new ParticleLife.World(n, seed, dish);
  w.matrix = ParticleLife.presets[key].map((r) => r.slice());
  w.radius = scenes[key][1];
  w.drag = scenes[key][2];
  return w;
}
