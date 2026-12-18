// ÉTER — cabos de patch com física (Verlet + restrições de distância)
// Desenho flat: um traço sólido + fluxo tracejado (direção do sinal) + pulsos de gate.
// Cabos em repouso "dormem": a física para e o Path2D fica em cache até uma ponta se mover.

const SEGS = 22;

export class Rope {
  constructor(ax, ay, bx, by) {
    this.n = SEGS;
    this.p = [];
    for (let i = 0; i < this.n; i++) {
      const t = i / (this.n - 1);
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t + Math.sin(t * Math.PI) * 20;
      this.p.push({ x, y, px: x, py: y });
    }
    this.setLength(ax, ay, bx, by);
    this.still = 0; this.ends = ''; this.cache = null;
  }
  setLength(ax, ay, bx, by) {
    this.base = Math.hypot(bx - ax, by - ay) * 1.03 + 28;
    this.wake();
  }
  wake() { this.still = 0; this.cache = null; }
  reverse() { this.p.reverse(); this.wake(); }
  get asleep() { return this.still > 40; }

  // a/b: extremidades (null = solta)
  step(a, b, dt, floor) {
    const ends = a && b ? a.x + ',' + a.y + ',' + b.x + ',' + b.y : '';
    if (ends && ends === this.ends && this.asleep) return;
    if (ends !== this.ends) { this.ends = ends; this.still = 0; }
    this.cache = null;
    const P = this.p, n = this.n;
    const sub = 2, k = Math.min(2, (dt * 60) / sub);
    let seg;
    if (a && b) seg = Math.max(this.base, Math.hypot(b.x - a.x, b.y - a.y) * 1.02) / (n - 1);
    else seg = this.base / (n - 1);
    let energy = 0;
    for (let s = 0; s < sub; s++) {
      const g = 0.32 * k * k;
      for (let i = 0; i < n; i++) {
        const q = P[i];
        const vx = (q.x - q.px) * 0.975, vy = (q.y - q.py) * 0.975;
        q.px = q.x; q.py = q.y;
        q.x += vx; q.y += vy + g;
        if (floor !== undefined && q.y > floor) { q.y = floor; q.px = q.x - vx * 0.5; }
      }
      for (let it = 0; it < 10; it++) {
        if (a) { P[0].x = a.x; P[0].y = a.y; }
        if (b) { P[n - 1].x = b.x; P[n - 1].y = b.y; }
        for (let i = 0; i < n - 1; i++) {
          const p1 = P[i], p2 = P[i + 1];
          const dx = p2.x - p1.x, dy = p2.y - p1.y;
          const d = Math.hypot(dx, dy) || 1e-4;
          const w1 = i === 0 && a ? 0 : 1, w2 = i + 1 === n - 1 && b ? 0 : 1;
          const ws = w1 + w2; if (!ws) continue;
          const f = (d - seg) / d / ws;
          p1.x += dx * f * w1; p1.y += dy * f * w1;
          p2.x -= dx * f * w2; p2.y -= dy * f * w2;
        }
      }
      if (a) { P[0].x = P[0].px = a.x; P[0].y = P[0].py = a.y; }
      if (b) { P[n - 1].x = P[n - 1].px = b.x; P[n - 1].y = P[n - 1].py = b.y; }
    }
    for (let i = 0; i < n; i++) { const q = P[i]; energy += Math.abs(q.x - q.px) + Math.abs(q.y - q.py); }
    if (a && b && energy < 0.05) this.still++; else this.still = 0;
  }

  path() {
    if (this.cache) return this.cache;
    const P = this.p, n = this.n, path = new Path2D();
    path.moveTo(P[0].x, P[0].y);
    for (let i = 1; i < n - 1; i++) {
      const xc = (P[i].x + P[i + 1].x) / 2, yc = (P[i].y + P[i + 1].y) / 2;
      path.quadraticCurveTo(P[i].x, P[i].y, xc, yc);
    }
    path.lineTo(P[n - 1].x, P[n - 1].y);
    if (this.asleep) this.cache = path;
    return path;
  }

  pointAt(t) {
    const f = t * (this.n - 1), i = Math.min(this.n - 2, Math.floor(f)), r = f - i;
    const a = this.p[i], b = this.p[i + 1];
    return [a.x + (b.x - a.x) * r, a.y + (b.y - a.y) * r];
  }

  draw(g, color, lvl, time, pulses, plugA = true, plugB = true) {
    const path = this.path();
    g.strokeStyle = color; g.lineWidth = 5; g.stroke(path);
    // fluxo: tracejado andando da saída para a entrada, mais forte quanto maior o nível
    if (lvl > 0.015) {
      g.setLineDash([3, 9]); g.lineDashOffset = -time * 45;
      g.strokeStyle = `rgba(255,255,255,${(Math.min(0.9, 0.2 + lvl * 0.7)).toFixed(2)})`; g.lineWidth = 2;
      g.stroke(path); g.setLineDash([]);
    }
    if (pulses && pulses.length) {
      g.fillStyle = '#ffffff';
      for (const p of pulses) {
        const [x, y] = this.pointAt(p.t);
        g.beginPath(); g.arc(x, y, 5.5 * (1 - p.t * 0.4), 0, Math.PI * 2); g.fill();
      }
    }
    const P = this.p;
    if (plugA) plug(g, P[0].x, P[0].y, color);
    if (plugB) plug(g, P[this.n - 1].x, P[this.n - 1].y, color);
  }
}

function plug(g, x, y, color) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
}

export const CABLE_COLORS = ['#ff5d5d', '#ffb547', '#ffe066', '#6ee7a8', '#4cc9f0', '#7b8cff', '#d27bff', '#ff7ab6', '#f2efe8', '#3b3f48'];
