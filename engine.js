(function (root) {
  "use strict";
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  const presets = {
    ribbons: [
      [0.23, 0.8, -0.35, -0.67],
      [-0.67, 0.23, 0.8, -0.35],
      [-0.35, -0.67, 0.23, 0.8],
      [0.8, -0.35, -0.67, 0.23],
    ],
    pearls: [
      [0.04, -0.02, 0.31, 0.38],
      [0.81, -0.1, -1, -0.14],
      [0.74, 0.04, -0.97, 0.3],
      [0.45, 0.42, 0.37, 0.53],
    ],
    drift: [
      [0.43, 0.68, 0.08, 0.21],
      [-0.06, 0.06, -0.48, 0.17],
      [0.65, 0.75, 0.74, 0.18],
      [0.8, -0.82, -0.28, 0.88],
    ],
    colonies: [
      [0.19, -0.7, 0.2, 0.1],
      [-0.4, 0.19, 0.6, -0.2],
      [0.4, -0.5, 0.19, 0.7],
      [-0.5, 0.2, -0.6, 0.19],
    ],
    orbit: [
      [0.3, 0.85, -0.65, 0],
      [-0.75, 0.3, 0.85, 0],
      [0.85, -0.75, 0.3, 0],
      [0.2, 0.2, 0.2, 0.65],
    ],
    islands: [
      [0.85, -0.8, -0.8, -0.8],
      [-0.8, 0.85, -0.8, -0.8],
      [-0.8, -0.8, 0.85, -0.8],
      [-0.8, -0.8, -0.8, 0.85],
    ],
    neutral: Array.from({ length: 4 }, () => [0, 0, 0, 0]),
  };
  class World {
    constructor(n = 1800, seed = 47, dish = false) {
      this.dish = dish;
      this.n = n;
      this.seed = seed;
      this.radius = 0.085;
      this.drag = 4;
      this.force = 0.65;
      this.matrix = presets.colonies.map((r) => r.slice());
      this.reset();
    }
    reset() {
      const r = rng(this.seed);
      this.x = new Float32Array(this.n);
      this.y = new Float32Array(this.n);
      this.vx = new Float32Array(this.n);
      this.vy = new Float32Array(this.n);
      this.type = new Uint8Array(this.n);
      for (let i = 0; i < this.n; i++) {
        do {
          this.x[i] = r();
          this.y[i] = r();
        } while (this.dish && Math.hypot(this.x[i] - 0.5, this.y[i] - 0.5) > 0.477);
        this.type[i] = i % 4;
      }
      this.next = new Int32Array(this.n);
      this.ax = new Float64Array(this.n);
      this.ay = new Float64Array(this.n);
      this.steps = 0;
    }
    step(dt = 1 / 60) {
      const { n, x, y, vx, vy, type, radius: R, matrix, dish, next } = this;
      const k = Math.max(3, Math.floor(1 / R));
      if (this.head?.length !== k * k) this.head = new Int32Array(k * k);
      const head = this.head.fill(-1);
      const ax = this.ax.fill(0),
        ay = this.ay.fill(0);
      const drag = Math.exp(-this.drag * dt);
      // Insert after visiting neighbors. Each pair shares its distance calculation
      // but has two directed responses, which can differ in sign and size.
      for (let i = 0; i < n; i++) {
        const xi = x[i],
          yi = y[i],
          cx = Math.floor(xi * k),
          cy = Math.floor(yi * k),
          ti = type[i],
          row = matrix[ti];
        let fx = 0,
          fy = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const v = cy + dy;
          if (dish && (v < 0 || v >= k)) continue;
          const base = (dish ? v : (v + k) % k) * k;
          for (let dx = -1; dx <= 1; dx++) {
            const u = cx + dx;
            if (dish && (u < 0 || u >= k)) continue;
            const c = base + (dish ? u : (u + k) % k);
            for (let j = head[c]; j !== -1; j = next[j]) {
              let a = x[j] - xi,
                b = y[j] - yi;
              if (!dish) {
                a -= Math.round(a);
                b -= Math.round(b);
              }
              const q = a * a + b * b;
              if (q >= R * R || q < 1e-12) continue;
              const d = Math.sqrt(q),
                t = d / R,
                tj = type[j];
              let f, g;
              if (t < 0.22) f = g = (t / 0.22 - 1) / d;
              else {
                const kernel = (1 - Math.abs(2 * t - 1.22) / 0.78) / d;
                f = row[tj] * kernel;
                g = matrix[tj][ti] * kernel;
              }
              fx += f * a;
              fy += f * b;
              ax[j] -= g * a;
              ay[j] -= g * b;
            }
          }
        }
        ax[i] = fx;
        ay[i] = fy;
        const cell = cx + cy * k;
        next[i] = head[cell];
        head[cell] = i;
      }
      for (let i = 0; i < n; i++) {
        let fx = ax[i],
          fy = ay[i];
        // A soft rim steers particles inward before hard reflection.
        if (dish) {
          const dx = x[i] - 0.5,
            dy = y[i] - 0.5,
            edge = dx * dx + dy * dy;
          if (edge > 0.41 ** 2) {
            const pressure = (edge - 0.41 ** 2) * 510;
            fx -= pressure * dx;
            fy -= pressure * dy;
          }
        }
        vx[i] = (vx[i] + fx * this.force * dt) * drag;
        vy[i] = (vy[i] + fy * this.force * dt) * drag;
        let speed = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
        if (speed > 0.35) {
          vx[i] *= 0.35 / speed;
          vy[i] *= 0.35 / speed;
        }
      }
      for (let i = 0; i < n; i++) {
        let a = x[i] + vx[i] * dt,
          b = y[i] + vy[i] * dt;
        if (dish) {
          const dx = a - 0.5,
            dy = b - 0.5,
            d2 = dx * dx + dy * dy;
          if (d2 > 0.477 ** 2) {
            const d = Math.sqrt(d2),
              nx = dx / d,
              ny = dy / d;
            const outward = Math.max(0, vx[i] * nx + vy[i] * ny);
            vx[i] -= 1.65 * outward * nx;
            vy[i] -= 1.65 * outward * ny;
            a = 0.5 + 0.477 * nx;
            b = 0.5 + 0.477 * ny;
          }
        } else {
          a -= Math.floor(a);
          b -= Math.floor(b);
        }
        x[i] = Math.fround(a) % 1;
        y[i] = Math.fround(b) % 1;
      }
      this.steps++;
    }
    metrics() {
      let speed = 0,
        same = 0,
        total = 0;
      for (let i = 0; i < this.n; i++) {
        speed += Math.hypot(this.vx[i], this.vy[i]);
      }
      for (let i = 0; i < Math.min(120, this.n); i++)
        for (let j = 0; j < this.n; j++) {
          if (i === j) continue;
          let a = this.x[j] - this.x[i],
            b = this.y[j] - this.y[i];
          if (!this.dish) {
            a -= Math.round(a);
            b -= Math.round(b);
          }
          if (a * a + b * b < this.radius * this.radius) {
            total++;
            same += this.type[i] === this.type[j];
          }
        }
      return {
        speed: speed / this.n,
        mixing: total ? 1 - same / total : 0,
        neighbors: total / Math.min(120, this.n),
      };
    }
  }
  const api = { World, presets, rng };
  if (typeof module !== "undefined") module.exports = api;
  else root.ParticleLife = api;
})(globalThis);
