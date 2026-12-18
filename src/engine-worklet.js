/* ÉTER — motor de áudio.
 * Roda na thread de áudio (AudioWorklet). Cada módulo é DSP próprio processado em blocos de 128 amostras.
 * Cabos = referências a buffers. Laços de feedback funcionam com 1 bloco de atraso (2.7ms).
 * Convenções de sinal: áudio ±1 · CV ±1 · gate 0/1 · pitch: 1.0 = 1 oitava (V/oct).
 */
const SR = sampleRate;
const N = 128;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
// soft clip (aproximação de Padé da tanh)
const sc = (x) => (x < -3 ? -1 : x > 3 ? 1 : (x * (27 + x * x)) / (27 + 9 * x * x));

const SCALES = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 2, 4, 7, 9],
  [0, 3, 5, 7, 10],
  [0, 2, 4, 6, 7, 9, 11],
  [0, 2, 4, 6, 8, 10],
  [0, 2, 3, 7, 8],
];
function quantize(oct, si) {
  const s = SCALES[si | 0] || SCALES[0];
  const semi = oct * 12;
  const o = Math.floor(semi / 12);
  const r = semi - o * 12;
  let best = 0, bd = 99;
  for (let i = 0; i < s.length; i++) {
    const n = s[i];
    let d = Math.abs(r - n); if (d < bd) { bd = d; best = n; }
    d = Math.abs(r - n - 12); if (d < bd) { bd = d; best = n + 12; }
  }
  return (o * 12 + best) / 12;
}

class Trig {
  constructor() { this.s = false; }
  tick(x) {
    if (!this.s) { if (x > 0.5) { this.s = true; return true; } }
    else if (x < 0.25) this.s = false;
    return false;
  }
}

function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// filtro state-variable (TPT / Zavalishin)
class SVF {
  constructor() { this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(1000, 0); }
  set(fc, res) { this.setK(fc, 2 - 1.96 * clamp(res, 0, 1)); }
  setK(fc, k) {
    const g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.45)) / SR);
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  tick(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2;
    return v2;
  }
}

// linha de atraso com leitura interpolada
class DL {
  constructor(len) { this.b = new Float32Array(len); this.n = len; this.w = 0; }
  write(x) { this.b[this.w] = x; if (++this.w >= this.n) this.w = 0; }
  read(d) { // d amostras atrás (>=1)
    let r = this.w - d; while (r < 0) r += this.n;
    const i = r | 0, f = r - i;
    const a = this.b[i], b = this.b[i + 1 < this.n ? i + 1 : 0];
    return a + (b - a) * f;
  }
}

class AP {
  constructor(n, g) { this.b = new Float32Array(n); this.n = n; this.i = 0; this.g = g; }
  tick(x) {
    const d = this.b[this.i];
    const y = -this.g * x + d;
    this.b[this.i] = x + this.g * y;
    if (++this.i >= this.n) this.i = 0;
    return y;
  }
}

function had8(o) {
  for (let h = 1; h < 8; h <<= 1)
    for (let i = 0; i < 8; i += h * 2)
      for (let j = i; j < i + h; j++) { const a = o[j], b = o[j + h]; o[j] = a + b; o[j + h] = a - b; }
  for (let i = 0; i < 8; i++) o[i] *= 0.35355339;
}

// mapeamento normalizado dos parâmetros (para modulação por CV de qualquer knob)
function normOf(d, v) {
  if (d.c) return clamp(Math.log(v / d.min) / Math.log(d.max / d.min), 0, 1);
  return clamp((v - d.min) / (d.max - d.min), 0, 1);
}
function valOf(d, n) {
  let v = d.c ? d.min * Math.pow(d.max / d.min, n) : d.min + (d.max - d.min) * n;
  if (d.s) v = Math.round((v - d.min) / d.s) * d.s + d.min;
  return v;
}

/* ------------------------------------------------------------------ módulos */
class Mod {
  constructor(d) {
    this.id = d.id;
    this.p = Object.assign({}, d.params);
    this.base = Object.assign({}, d.params);
    this.defs = d.defs || {};
    this.pm = null; this.pmv = null;
    this.outNames = d.outs.slice();
    this.outs = {}; this.pk = {};
    for (const o of d.outs) { this.outs[o] = new Float32Array(N); this.pk[o] = 0; }
    this.ins = {}; this.src = {}; this.sum = {};
    this.viz = {};
    this.init();
  }
  init() {}
  snap() { return this.viz; }
}
const T = {};

T.CLOCK = class extends Mod {
  init() { this.b = 0; this.r = new Trig(); }
  process() {
    const o = this.outs, run = this.p.run > 0.5, inc = this.p.bpm / 60 / SR, rst = this.ins.rst;
    for (let i = 0; i < N; i++) {
      if (rst && this.r.tick(rst[i])) this.b = 0;
      if (!run) { o.x4[i] = o.x2[i] = o.x1[i] = o.d2[i] = o.d4[i] = 0; continue; }
      this.b += inc;
      const b = this.b;
      o.x4[i] = (b * 4) % 1 < 0.5 ? 1 : 0;
      o.x2[i] = (b * 2) % 1 < 0.5 ? 1 : 0;
      o.x1[i] = b % 1 < 0.5 ? 1 : 0;
      o.d2[i] = (b * 0.5) % 1 < 0.5 ? 1 : 0;
      o.d4[i] = (b * 0.25) % 1 < 0.5 ? 1 : 0;
    }
    this.viz.b = this.b; this.viz.run = run;
  }
};

T.EUCLID = class extends Mod {
  init() { this.step = -1; this.t = new Trig(); this.r = new Trig(); this.hit = false; this.off = false; this.viz.hits = 0; }
  on(i) {
    const n = Math.max(1, this.p.steps | 0), k = Math.min(this.p.fill | 0, n);
    return ((i + (this.p.rot | 0)) * k) % n < k;
  }
  process() {
    const c = this.ins.clk, r = this.ins.rst, o = this.outs;
    const n = Math.max(1, this.p.steps | 0);
    for (let i = 0; i < N; i++) {
      if (r && this.r.tick(r[i])) this.step = -1;
      const x = c ? c[i] : 0;
      if (this.t.tick(x)) {
        this.step = (this.step + 1) % n;
        const on = this.on(this.step);
        this.hit = on && Math.random() < this.p.prob;
        this.off = !on;
        if (this.hit) this.viz.hits++;
      }
      const hi = this.t.s;
      o.gate[i] = hi && this.hit ? 1 : 0;
      o.inv[i] = hi && this.off ? 1 : 0;
    }
    this.viz.step = this.step;
  }
};

T.SEQ = class extends Mod {
  init() { this.step = -1; this.d = 1; this.t = new Trig(); this.r = new Trig(); this.cur = 0; this.tg = 0; this.g = false; }
  adv() {
    const L = Math.max(1, this.p.len | 0), dir = this.p.dir | 0;
    let s = this.step;
    if (dir === 0) s = (s + 1) % L;
    else if (dir === 1) s = s <= 0 || s >= L ? L - 1 : s - 1;
    else if (dir === 2) {
      if (L === 1) s = 0;
      else { s += this.d; if (s >= L) { this.d = -1; s = L - 2; } else if (s < 0) { this.d = 1; s = 1; } }
    } else s = (Math.random() * L) | 0;
    this.step = s;
    this.g = this.p['g' + s] > 0.5;
  }
  process() {
    const c = this.ins.clk, r = this.ins.rst, tr = this.ins.trans, o = this.outs;
    const gl = this.p.glide;
    const k = gl < 0.001 ? 1 : 1 - Math.exp(-1 / (gl * gl * 1.5 * SR));
    for (let i = 0; i < N; i++) {
      if (r && this.r.tick(r[i])) { this.step = -1; this.d = 1; }
      if (this.t.tick(c ? c[i] : 0)) this.adv();
      if (i === 0 || this.t.s) {
        const s = this.step < 0 ? 0 : this.step;
        this.tg = quantize(this.p['s' + s] * this.p.range, this.p.scale);
      }
      const tgt = this.tg + (tr ? tr[i] : 0);
      this.cur += (tgt - this.cur) * k;
      o.pitch[i] = this.cur;
      o.gate[i] = this.t.s && this.g ? 1 : 0;
    }
    this.viz.step = this.step; this.viz.n = this.tg;
  }
};

T.TURING = class extends Mod {
  init() { this.reg = (Math.random() * 65536) | 0; this.t = new Trig(); this.cv = 0; this.bit = false; }
  process() {
    const c = this.ins.clk, o = this.outs;
    for (let i = 0; i < N; i++) {
      if (this.t.tick(c ? c[i] : 0)) {
        const L = clamp(this.p.len | 0, 2, 16);
        let b = (this.reg >> (L - 1)) & 1;
        if (Math.random() < this.p.change) b ^= 1;
        this.reg = ((this.reg << 1) | b) & 0xffff;
        this.cv = quantize(((this.reg & 0xff) / 255) * this.p.range, this.p.scale);
        this.bit = (this.reg & 1) === 1;
      }
      o.cv[i] = this.cv;
      o.gate[i] = this.t.s && this.bit ? 1 : 0;
    }
    this.viz.reg = this.reg; this.viz.cv = this.cv;
  }
};

T.NOISE = class extends Mod {
  init() { this.b = new Float64Array(7); this.red = 0; this.sh = 0; this.st = 0; this.t = new Trig(); this.ic = 0; }
  process() {
    const o = this.outs, c = this.ins.clk, b = this.b, sl = this.p.slew;
    const k = sl < 0.001 ? 1 : 1 - Math.exp(-1 / (sl * sl * 2 * SR));
    for (let i = 0; i < N; i++) {
      const w = Math.random() * 2 - 1;
      o.white[i] = w * 0.7;
      b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759;
      b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856;
      b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898;
      o.pink[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11;
      b[6] = w * 0.115926;
      this.red = (this.red + w * 0.02) * 0.998;
      o.red[i] = this.red * 3;
      let fire = false;
      if (c) fire = this.t.tick(c[i]);
      else if (++this.ic >= SR) { this.ic = 0; fire = true; }
      if (fire) this.st = Math.random() * 2 - 1;
      this.sh += (this.st - this.sh) * k;
      o.sh[i] = this.sh;
    }
    this.viz.sh = this.sh;
  }
};

T.LFO = class extends Mod {
  init() { this.ph = 0; this.r0 = 0; this.r1 = Math.random() * 2 - 1; this.t = new Trig(); }
  process() {
    const o = this.outs, fm = this.ins.fm, sy = this.ins.sync, sh = this.p.shape | 0, base = this.p.rate / SR;
    for (let i = 0; i < N; i++) {
      if (sy && this.t.tick(sy[i])) this.ph = 0;
      this.ph += fm ? base * Math.pow(2, fm[i] * 3) : base;
      if (this.ph >= 1) { this.ph -= Math.floor(this.ph); this.r0 = this.r1; this.r1 = Math.random() * 2 - 1; }
      const p = this.ph;
      let y;
      if (sh === 0) y = Math.sin(TAU * p);
      else if (sh === 1) y = 1 - 4 * Math.abs(p - 0.5);
      else if (sh === 2) y = 1 - 2 * p;
      else if (sh === 3) y = p < 0.5 ? 1 : -1;
      else y = this.r0;
      o.bi[i] = y;
      o.uni[i] = (y + 1) * 0.5;
      o.rnd[i] = this.r0 + (this.r1 - this.r0) * (0.5 - 0.5 * Math.cos(Math.PI * p));
    }
    this.viz.v = o.bi[N - 1]; this.viz.r = o.rnd[N - 1];
  }
};

T.ENV = class extends Mod {
  init() { this.v = 0; this.st = 0; this.t = new Trig(); this.eoc = 0; }
  process() {
    const o = this.outs, tr = this.ins.trig, asr = (this.p.mode | 0) === 1, loop = this.p.loop > 0.5;
    const ai = 1 / (Math.max(0.001, this.p.atk) * SR);
    const rc = 1 - Math.exp(-6.9 / (Math.max(0.005, this.p.rel) * SR));
    for (let i = 0; i < N; i++) {
      const x = tr ? tr[i] : 0;
      if (this.t.tick(x)) this.st = 1;
      const held = this.t.s;
      if (this.st === 0 && loop) this.st = 1;
      if (this.st === 1) {
        this.v += ai;
        if (this.v >= 1) { this.v = 1; this.st = asr && held ? 2 : 3; }
        else if (asr && tr && !held) this.st = 3;
      } else if (this.st === 2) {
        if (!held) this.st = 3;
      } else if (this.st === 3) {
        this.v -= this.v * rc;
        if (this.v < 0.0005) { this.v = 0; this.st = 0; this.eoc = (0.004 * SR) | 0; }
      }
      o.env[i] = this.v;
      if (this.eoc > 0) { this.eoc--; o.eoc[i] = 1; } else o.eoc[i] = 0;
    }
    this.viz.v = this.v; this.viz.st = this.st;
  }
};

T.VCO = class extends Mod {
  init() { this.ph = 0; this.sub = 1; }
  process() {
    const p = this.p, o = this.outs, pi = this.ins.pitch, fi = this.ins.fm, si = this.ins.shape;
    const base = 261.6256 * Math.pow(2, p.tune + p.fine / 1200);
    let f = base, le = NaN;
    const fk = p.fm * 3;
    for (let i = 0; i < N; i++) {
      // pitch costuma ficar parado por muitas amostras: só recalcula a exponencial quando muda
      if (pi || fi) { const e = (pi ? pi[i] : 0) + (fi ? fi[i] * fk : 0); if (e !== le) { le = e; f = base * Math.pow(2, e); } }
      const dt = Math.min(f / SR, 0.45);
      this.ph += dt;
      if (this.ph >= 1) { this.ph -= 1; this.sub = -this.sub; }
      const t = this.ph;
      const sine = Math.sin(TAU * t);
      const tri = 1 - 4 * Math.abs(t - 0.5);
      const saw = 2 * t - 1 - blep(t, dt);
      let t2 = t + 0.5; if (t2 >= 1) t2 -= 1;
      const sq = (t < 0.5 ? 1 : -1) + blep(t, dt) - blep(t2, dt);
      const s = clamp(p.shape + (si ? si[i] * 1.5 : 0), 0, 3);
      let y;
      if (s < 1) y = sine + (tri - sine) * s;
      else if (s < 2) y = tri + (saw - tri) * (s - 1);
      else y = saw + (sq - saw) * (s - 2);
      o.out[i] = y * 0.8; o.sine[i] = sine * 0.8; o.sub[i] = this.sub * 0.6;
    }
    this.viz.f = f;
  }
};

const CHORDS = [
  [0, 0, 0, 0, 0, 0], [0, 7, 12, 19, -12, 24], [0, 4, 7, 11, 14, 19], [0, 3, 7, 10, 14, -12],
  [0, 5, 7, 12, 17, -5], [0, 2, 3, 7, 12, 14], [0, 5, 10, 15, 20, -7],
];
const DPAN = [-0.9, 0.9, -0.5, 0.5, -0.15, 0.15];
T.DRONE = class extends Mod {
  init() {
    this.ph = new Float64Array(6); this.off = new Float64Array(6); this.dr = new Float64Array(6);
    this.dt = new Float64Array(6); this.inc = new Float64Array(6); this.gl = new Float64Array(6);
    this.gr = new Float64Array(6); this.cents = new Float64Array(6);
    for (let v = 0; v < 6; v++) {
      this.ph[v] = Math.random(); this.off[v] = Math.random() * 2 - 1; this.dt[v] = Math.random() * 2 - 1;
      const a = ((DPAN[v] + 1) * Math.PI) / 4; this.gl[v] = Math.cos(a); this.gr[v] = Math.sin(a);
    }
    this.l1 = this.l2 = this.r1 = this.r2 = 0;
  }
  process() {
    const p = this.p, o = this.outs, pin = this.ins.pitch;
    const ch = CHORDS[clamp(p.chord | 0, 0, CHORDS.length - 1)];
    const base = 130.8128 * Math.pow(2, p.tune + (pin ? pin[0] : 0));
    for (let v = 0; v < 6; v++) {
      if (Math.random() < 0.003) this.dt[v] = Math.random() * 2 - 1;
      this.dr[v] += (this.dt[v] - this.dr[v]) * 0.003;
      const c = ch[v] * 100 + this.off[v] * p.detune * 35 + this.dr[v] * p.drift * 30;
      this.cents[v] = c;
      this.inc[v] = Math.min(0.45, (base * Math.pow(2, c / 1200)) / SR);
    }
    const fc = Math.min(120 * Math.pow(2, p.tone * 7), SR * 0.45);
    const a = 1 - Math.exp((-TAU * fc) / SR);
    for (let i = 0; i < N; i++) {
      let L = 0, R = 0;
      for (let v = 0; v < 6; v++) {
        let ph = this.ph[v] + this.inc[v]; if (ph >= 1) ph -= 1; this.ph[v] = ph;
        const s = 2 * ph - 1 - blep(ph, this.inc[v]);
        L += s * this.gl[v]; R += s * this.gr[v];
      }
      this.l1 += (L - this.l1) * a; this.l2 += (this.l1 - this.l2) * a;
      this.r1 += (R - this.r1) * a; this.r2 += (this.r1 - this.r2) * a;
      o.L[i] = this.l2 * 0.28; o.R[i] = this.r2 * 0.28;
    }
    this.viz.f = base;
  }
  snap() { this.viz.c = Array.from(this.cents); return this.viz; }
};

T.VCF = class extends Mod {
  init() { this.f = new SVF(); }
  process() {
    const p = this.p, o = this.outs.out, x = this.ins.in, cv = this.ins.cv, f = this.f;
    const m = p.mode, amt = p.amt * 5;
    let fc = p.cut;
    if (!x) { o.fill(0); this.viz.fc = fc; return; }
    for (let i = 0; i < N; i++) {
      if ((i & 7) === 0) { fc = p.cut * (cv ? Math.pow(2, cv[i] * amt) : 1); f.set(fc, p.res); }
      f.tick(sc(x[i] * 1.3));
      o[i] = m < 1 ? f.lp + (f.bp - f.lp) * m : f.bp + (f.hp - f.bp) * (m - 1);
    }
    this.viz.fc = fc;
  }
};

T.VCA = class extends Mod {
  init() { this.g = 0; }
  process() {
    const o = this.outs.out, x = this.ins.in, cv = this.ins.cv, gain = this.p.gain;
    for (let i = 0; i < N; i++) {
      const t = gain * (cv ? (cv[i] > 0 ? cv[i] : 0) : 1);
      this.g += (t - this.g) * 0.02;
      o[i] = x ? x[i] * this.g : 0;
    }
    this.viz.g = this.g;
  }
};

T.LPG = class extends Mod {
  init() { this.f = new SVF(); this.v = 0; this.t = new Trig(); this.hold = 0; }
  process() {
    const p = this.p, o = this.outs.out, x = this.ins.in, pg = this.ins.ping, md = p.mode | 0;
    const ka = 1 - Math.exp(-1 / (0.0025 * SR));
    const kd = 1 - Math.exp(-1 / (p.decay * 0.35 * SR));
    for (let i = 0; i < N; i++) {
      if (pg && this.t.tick(pg[i])) this.hold = (0.004 * SR) | 0;
      let tgt = p.level;
      if (this.hold > 0) { this.hold--; tgt = 1; }
      if (tgt > this.v) this.v += (tgt - this.v) * ka;
      else this.v += (tgt - this.v) * kd * (0.25 + 0.75 * this.v);
      if ((i & 3) === 0) this.f.set(35 * Math.pow(2, this.v * 9.2), p.res * 0.92);
      const xi = x ? x[i] : 0;
      const lp = this.f.tick(xi);
      o[i] = md === 0 ? lp : md === 1 ? lp * this.v : xi * this.v;
    }
    this.viz.v = this.v;
  }
};

T.MIX = class extends Mod {
  init() { this.viz.lv = [0, 0, 0, 0]; this.viz.L = 0; this.viz.R = 0; }
  process() {
    const p = this.p, L = this.outs.L, R = this.outs.R;
    L.fill(0); R.fill(0);
    for (let c = 1; c <= 4; c++) {
      const x = this.ins['i' + c];
      let pk = 0;
      if (x) {
        const g = p['l' + c], a = ((p['p' + c] + 1) * Math.PI) / 4;
        const gl = Math.cos(a) * g * 1.2, gr = Math.sin(a) * g * 1.2;
        for (let i = 0; i < N; i++) {
          const v = x[i]; L[i] += v * gl; R[i] += v * gr;
          const av = v < 0 ? -v : v; if (av > pk) pk = av;
        }
        pk *= g;
      }
      this.viz.lv[c - 1] = pk;
    }
    const m = p.master;
    let pl = 0, pr = 0;
    for (let i = 0; i < N; i++) {
      L[i] *= m; R[i] *= m;
      const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > pl) pl = a; if (b > pr) pr = b;
    }
    this.viz.L = pl; this.viz.R = pr;
  }
};

const DIVS = [0.25, 1 / 3, 0.5, 0.75, 1, 1.5, 2];
T.DELAY = class extends Mod {
  init() {
    this.n = Math.ceil(SR * 3.4);
    this.dl = new DL(this.n); this.dr = new DL(this.n);
    this.d = (this.p.time || 0.4) * SR;
    this.lL = this.lR = this.hL = this.hR = 0; this.w1 = 0; this.w2 = 0;
    this.t = new Trig(); this.cnt = 0; this.per = 0; this.since = 0;
    this.viz.taps = 0; this.viz.amp = 0;
  }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, tc = this.ins.time, ck = this.ins.clk;
    const oL = this.outs.L, oR = this.outs.R;
    const fb = p.fb, mix = p.mix, s = p.spread, wow = p.wow;
    const a = 1 - Math.exp((-TAU * (250 * Math.pow(2, p.tone * 6))) / SR);
    let sec = p.time;
    if (ck) {
      for (let i = 0; i < N; i++) {
        this.cnt++;
        if (this.t.tick(ck[i])) { if (this.cnt > 16) this.per = this.cnt; this.cnt = 0; }
      }
      if (this.per > 0) sec = (this.per / SR) * DIVS[clamp(p.div | 0, 0, 6)];
    }
    if (tc) sec *= Math.pow(2, tc[0]);
    const tgt = clamp(sec * SR, 8, this.n - SR * 0.02 - 8);
    let pk = 0;
    for (let i = 0; i < N; i++) {
      this.d += (tgt - this.d) * 0.00012;
      this.w1 += 0.53 / SR; if (this.w1 >= 1) this.w1 -= 1;
      this.w2 += 6.1 / SR; if (this.w2 >= 1) this.w2 -= 1;
      const dd = this.d + wow * (SR * 0.0035 * (1 + Math.sin(TAU * this.w1)) + SR * 0.0003 * (1 + Math.sin(TAU * this.w2)));
      const yl = this.dl.read(dd), yr = this.dr.read(dd);
      this.lL += (yl - this.lL) * a; this.lR += (yr - this.lR) * a;
      this.hL += (this.lL - this.hL) * 0.002; this.hR += (this.lR - this.hR) * 0.002;
      const fl = this.lL - this.hL, fr = this.lR - this.hR;
      const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
      this.dl.write(sc(xl + fb * ((1 - s) * fl + s * fr)));
      this.dr.write(sc(xr * (1 - s) + fb * ((1 - s) * fr + s * fl)));
      oL[i] = xl * (1 - mix) + yl * mix;
      oR[i] = xr * (1 - mix) + yr * mix;
      const ay = Math.abs(yl) + Math.abs(yr); if (ay > pk) pk = ay;
      if (++this.since >= this.d) { this.since = 0; this.viz.taps++; }
    }
    this.viz.amp = pk * 0.5; this.viz.t = this.d / SR;
  }
};

const RL = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116];
const RAP = [142, 107, 379, 277];
const RRATE = [0.11, 0.13, 0.17, 0.19, 0.23, 0.29, 0.31, 0.37];
T.REVERB = class extends Mod {
  init() {
    const k = SR / 44100; this.k = k;
    this.lines = RL.map((l) => new DL(Math.ceil(l * k * 4.1 + SR * 0.006 + 16)));
    this.apL = RAP.map((l) => new AP(Math.round(l * k), 0.7));
    this.apR = RAP.map((l) => new AP(Math.round(l * k * 1.07), 0.7));
    this.lp = new Float64Array(8); this.o = new Float64Array(8); this.h = new Float64Array(8);
    this.mph = new Float64Array(8).map(() => Math.random());
    this.m0 = new Float64Array(8); this.ms = new Float64Array(8);
    this.g = new Float64Array(8); this.len = new Float64Array(8);
    this.sz = this.p.size ?? 0.5;
    this.ps = new DL(Math.ceil(SR * 0.12)); this.pph = 0; this.shl = 0;
  }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, fz = this.ins.freeze;
    const oL = this.outs.L, oR = this.outs.R;
    this.sz += (p.size - this.sz) * 0.03;
    const sf = 0.35 + this.sz * 3.7;
    const frz = p.freeze > 0.5 || !!(fz && fz[0] > 0.5);
    for (let k = 0; k < 8; k++) {
      this.len[k] = RL[k] * this.k * sf;
      this.g[k] = frz ? 1 : Math.pow(10, (-3 * this.len[k]) / SR / p.decay);
      // LFOs de modulação (0.1–0.4 Hz): 2 senos por bloco + interpolação linear, em vez de 1 seno por amostra
      const a = Math.sin(TAU * this.mph[k]);
      let ph = this.mph[k] + (RRATE[k] * N) / SR; if (ph >= 1) ph -= 1; this.mph[k] = ph;
      this.m0[k] = a; this.ms[k] = (Math.sin(TAU * ph) - a) / N;
    }
    const c = frz ? 1 : 1 - p.damp * 0.8;
    const md = p.mod * SR * 0.002;
    const sh = frz ? 0 : p.shimmer;
    const mix = p.mix;
    const W = SR * 0.1, pinc = 1 / W;
    const o = this.o, h = this.h, L = this.lines;
    let ip = 0, op = 0;
    for (let i = 0; i < N; i++) {
      const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
      const al = Math.abs(xl) + Math.abs(xr); if (al > ip) ip = al;
      let dl = 0, dr = 0;
      if (!frz) {
        dl = xl; dr = xr;
        for (let j = 0; j < 4; j++) { dl = this.apL[j].tick(dl); dr = this.apR[j].tick(dr); }
      }
      for (let k = 0; k < 8; k++) {
        const y = L[k].read(this.len[k] + md * (1 + this.m0[k] + this.ms[k] * i) + 1);
        this.lp[k] += (y - this.lp[k]) * c;
        o[k] = this.lp[k]; h[k] = o[k];
      }
      had8(h);
      let sv = 0;
      if (sh > 0.001) {
        this.ps.write((o[0] + o[1] + o[2] + o[3]) * 0.25);
        this.pph += pinc; if (this.pph >= 1) this.pph -= 1;
        let p2 = this.pph + 0.5; if (p2 >= 1) p2 -= 1;
        const w1 = Math.sin(Math.PI * this.pph), w2 = Math.sin(Math.PI * p2);
        const y = this.ps.read((1 - this.pph) * W + 2) * w1 * w1 + this.ps.read((1 - p2) * W + 2) * w2 * w2;
        this.shl += (y - this.shl) * 0.25;
        sv = this.shl * sh * 0.9;
      }
      for (let k = 0; k < 8; k++) {
        const inj = (k & 1 ? dr : dl) * (k & 2 ? -0.35 : 0.35);
        L[k].write(2 * sc(0.5 * (h[k] * this.g[k] + inj + sv * (k & 1 ? -0.5 : 0.5))));
      }
      const wl = (o[0] + o[2] + o[4] + o[6]) * 0.42, wr = (o[1] + o[3] + o[5] + o[7]) * 0.42;
      oL[i] = xl * (1 - mix) + wl * mix;
      oR[i] = xr * (1 - mix) + wr * mix;
      const aw = Math.abs(wl) + Math.abs(wr); if (aw > op) op = aw;
    }
    this.viz.inp = ip * 0.5; this.viz.out = op * 0.5; this.viz.fz = frz;
  }
};

// janela de Hann tabelada (o granular chamava um cosseno por grão por amostra)
const HANN = new Float32Array(1026);
for (let i = 0; i < 1026; i++) HANN[i] = 0.5 - 0.5 * Math.cos((TAU * Math.min(i, 1024)) / 1024);

T.GRAIN = class extends Mod {
  init() {
    this.n = Math.floor(SR * 6); this.b = new Float32Array(this.n); this.w = 0;
    this.gs = []; for (let i = 0; i < 48; i++) this.gs.push({ on: false, pos: 0, rate: 1, age: 0, len: 1, gl: 1, gr: 1 });
    this.acc = 0; this.t = new Trig(); this.envC = 99;
  }
  rd(pos) {
    const n = this.n;
    let x = pos % n; if (x < 0) x += n;
    const i = x | 0, f = x - i;
    const a = this.b[i], b = this.b[i + 1 < n ? i + 1 : 0];
    return a + (b - a) * f;
  }
  spawn(i) {
    const p = this.p;
    let g = null; for (const q of this.gs) if (!q.on) { g = q; break; }
    if (!g) return;
    const len = Math.max(32, p.size * SR);
    const pc = this.ins.pitch, po = this.ins.pos;
    const semi = Math.round(p.pitch) + (pc ? pc[i] * 12 : 0);
    const rate = Math.pow(2, semi / 12);
    const rev = Math.random() < p.rev;
    const pos = clamp(p.pos + (po ? po[i] * 0.5 : 0), 0, 1);
    const span = len * Math.max(rate, 1);
    const minB = span + 64, maxB = this.n - span - SR * 0.05;
    let back = minB + pos * Math.max(0, maxB - minB) + Math.random() * p.spray * SR;
    back = clamp(back, minB, Math.max(minB, maxB));
    g.pos = this.w - back; g.rate = rev ? -rate : rate; g.age = 0; g.len = len; g.il = 1024 / len;
    const a = (((Math.random() * 2 - 1) * p.spread + 1) * Math.PI) / 4;
    g.gl = Math.cos(a); g.gr = Math.sin(a); g.on = true;
  }
  process() {
    const p = this.p, x = this.ins.in, tg = this.ins.trig, fz = this.ins.freeze;
    const oL = this.outs.L, oR = this.outs.R;
    const frz = p.freeze > 0.5 || !!(fz && fz[0] > 0.5);
    const dens = p.dens / SR;
    const norm = 0.85 / Math.sqrt(Math.max(1, p.dens * p.size));
    const mix = p.mix;
    for (let i = 0; i < N; i++) {
      const xi = x ? x[i] : 0;
      if (!frz) { this.b[this.w] = xi; if (++this.w >= this.n) this.w = 0; }
      if (tg) { if (this.t.tick(tg[i])) this.spawn(i); }
      else { this.acc += dens; if (this.acc >= 1) { this.acc = (Math.random() - 0.5) * p.spray; this.spawn(i); } }
      let L = 0, R = 0;
      for (let j = 0; j < 48; j++) {
        const g = this.gs[j]; if (!g.on) continue;
        const ex = g.age * g.il, ei = ex | 0, e = HANN[ei] + (HANN[ei + 1] - HANN[ei]) * (ex - ei);
        const s = this.rd(g.pos) * e;
        L += s * g.gl; R += s * g.gr;
        g.pos += g.rate;
        if (++g.age >= g.len) g.on = false;
      }
      oL[i] = xi * (1 - mix) + L * norm * mix;
      oR[i] = xi * (1 - mix) + R * norm * mix;
    }
    this.viz.fz = frz;
  }
  snap() {
    const n = this.n, v = this.viz;
    v.g = [];
    for (const g of this.gs) if (g.on) {
      let back = (this.w - g.pos) % n; if (back < 0) back += n;
      v.g.push([1 - back / n, Math.sin((Math.PI * g.age) / g.len), g.gr - g.gl]);
    }
    if (++this.envC >= 6) {
      this.envC = 0;
      const bins = 64, step = n / bins, env = [];
      for (let b = 0; b < bins; b++) {
        let pk = 0; const s0 = this.w + b * step;
        for (let j = 0; j < step; j += 41) { const a = Math.abs(this.b[((s0 + j) | 0) % n]); if (a > pk) pk = a; }
        env.push(pk);
      }
      v.env = env;
    } else delete v.env;
    return v;
  }
};

T.SCOPE = class extends Mod {
  init() { this.a = new Float32Array(1024); this.bb = new Float32Array(1024); this.i = 0; this.c = 0; }
  process() {
    const A = this.ins.a, B = this.ins.b;
    const dec = 1 + Math.floor(this.p.time * this.p.time * 80);
    for (let i = 0; i < N; i++) {
      if (++this.c >= dec) {
        this.c = 0;
        this.a[this.i] = A ? A[i] : 0; this.bb[this.i] = B ? B[i] : 0;
        this.i = (this.i + 1) & 1023;
      }
    }
  }
  snap() {
    const a = new Float32Array(512), b = new Float32Array(512);
    for (let j = 0; j < 512; j++) { const k = (this.i - 512 + j + 1024) & 1023; a[j] = this.a[k]; b[j] = this.bb[k]; }
    this.viz.a = a; this.viz.b = b;
    return this.viz;
  }
};

T.OUTPUT = class extends Mod {
  init() { this.g = 0; }
  process(e) {
    const l = this.ins.L, r = this.ins.R || l, v = this.p.vol;
    let pl = 0, pr = 0;
    for (let i = 0; i < N; i++) {
      this.g += (v - this.g) * 0.002;
      const a = (l ? l[i] : 0) * this.g, b = (r ? r[i] : 0) * this.g;
      e.L[i] += a; e.R[i] += b;
      const aa = Math.abs(a), ab = Math.abs(b); if (aa > pl) pl = aa; if (ab > pr) pr = ab;
    }
    this.viz.l = pl; this.viz.r = pr;
  }
};

T.QUANT = class extends Mod {
  init() { this.last = 0; this.tr = 0; }
  process() {
    const x = this.ins.in, o = this.outs.out, t = this.outs.trig;
    for (let i = 0; i < N; i++) {
      const q = quantize(x ? x[i] : 0, this.p.scale);
      if (q !== this.last) { this.last = q; this.tr = (0.005 * SR) | 0; }
      o[i] = q;
      if (this.tr > 0) { this.tr--; t[i] = 1; } else t[i] = 0;
    }
    this.viz.n = this.last;
  }
};

T.ATTEN = class extends Mod {
  process() {
    const x = this.ins.in, o = this.outs.out, a = this.p.amt, b = this.p.off;
    for (let i = 0; i < N; i++) o[i] = (x ? x[i] * a : 0) + b;
    this.viz.v = o[N - 1];
  }
};

/* ------------------------------------------------------------------ módulos v2 */
T.SLEW = class extends Mod {
  init() { this.y = 0; }
  process() {
    const x = this.ins.in, o = this.outs.out;
    const ku = 1 - Math.exp(-1 / (this.p.rise * SR)), kd = 1 - Math.exp(-1 / (this.p.fall * SR));
    for (let i = 0; i < N; i++) {
      const v = x ? x[i] : 0;
      this.y += (v - this.y) * (v > this.y ? ku : kd);
      o[i] = this.y;
    }
  }
};

T.FOLD = class extends Mod {
  process() {
    const x = this.ins.in, cv = this.ins.cv, o = this.outs.out, p = this.p;
    for (let i = 0; i < N; i++) {
      const g = 1 + clamp(p.fold + (cv ? cv[i] * 0.5 : 0), 0, 1.5) * 9;
      let t = (x ? x[i] : 0) * g + p.sym;
      t = t * 0.25 + 0.25; t -= Math.floor(t);
      o[i] = (1 - 4 * Math.abs(t - 0.5)) * 0.8;
    }
    this.viz.x = x ? x[N - 1] : 0;
  }
};

T.RING = class extends Mod {
  init() { this.ph = 0; }
  process() {
    const a = this.ins.a, b = this.ins.b, o = this.outs.out, mix = this.p.mix, inc = this.p.freq / SR;
    for (let i = 0; i < N; i++) {
      let c;
      if (b) c = b[i];
      else { this.ph += inc; if (this.ph >= 1) this.ph -= 1; c = Math.sin(TAU * this.ph); }
      const x = a ? a[i] : 0;
      o[i] = x * c * mix + x * (1 - mix);
    }
  }
};

T.ENSEMBLE = class extends Mod {
  init() { this.dl = new DL(Math.ceil(SR * 0.06)); this.dr = new DL(Math.ceil(SR * 0.06)); this.ph = 0; this.ph2 = 0; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, oL = this.outs.L, oR = this.outs.R;
    const base = SR * 0.012, dep = p.depth * SR * 0.006, dep2 = p.depth * SR * 0.0006, mix = p.mix, sp = Math.PI * p.spread;
    for (let i = 0; i < N; i++) {
      this.ph += p.rate / SR; if (this.ph >= 1) this.ph -= 1;
      this.ph2 += 6.3 / SR; if (this.ph2 >= 1) this.ph2 -= 1;
      const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
      this.dl.write(xl); this.dr.write(xr);
      let wl = 0, wr = 0;
      for (let k = 0; k < 3; k++) {
        const a = TAU * (this.ph + k / 3), b = TAU * (this.ph2 + k / 3);
        wl += this.dl.read(base + dep * (1 + Math.sin(a)) + dep2 * (1 + Math.sin(b)));
        wr += this.dr.read(base + dep * (1 + Math.sin(a + sp)) + dep2 * (1 + Math.sin(b + 1.3)));
      }
      oL[i] = xl * (1 - mix) + wl * 0.4 * mix;
      oR[i] = xr * (1 - mix) + wr * 0.4 * mix;
    }
  }
};

const R_HARM = [1, 2, 3, 4, 5, 6], R_BELL = [1, 2.756, 5.404, 8.933, 13.345, 18.64];
T.RESON = class extends Mod {
  init() {
    this.f = []; for (let j = 0; j < 6; j++) this.f.push(new SVF());
    this.t = new Trig(); this.burst = 0; this.lp = 0;
    this.en = new Float64Array(6); this.amp = new Float64Array(6); this.on = [];
    this.gl = new Float64Array(6); this.gr = new Float64Array(6); this.viz.hits = 0;
  }
  process() {
    const p = this.p, x = this.ins.in, tg = this.ins.trig, pc = this.ins.pitch, oL = this.outs.L, oR = this.outs.R;
    const base = 130.8128 * Math.pow(2, p.tune + (pc ? pc[0] : 0));
    const Q = 12 * Math.pow(70, p.decay);
    for (let j = 0; j < 6; j++) {
      const f = base * (R_HARM[j] + (R_BELL[j] - R_HARM[j]) * p.struct);
      this.on[j] = f < SR * 0.42;
      if (this.on[j]) this.f[j].setK(f, (1 + j * 0.2) / Q);
      this.amp[j] = Math.pow(j + 1, -(1 - p.bright) * 1.3);
      const a = (((j % 2 ? 1 : -1) * p.spread * (0.4 + 0.12 * j) + 1) * Math.PI) / 4;
      this.gl[j] = Math.cos(a); this.gr[j] = Math.sin(a);
    }
    const lpc = 1 - Math.exp((-TAU * Math.min(SR * 0.45, 300 * Math.pow(2, p.bright * 6))) / SR);
    for (let i = 0; i < N; i++) {
      let e = x ? x[i] * 0.08 : 0;
      if (tg && this.t.tick(tg[i])) { this.burst = (0.003 * SR) | 0; this.viz.hits++; }
      if (this.burst > 0) { this.burst--; e += Math.random() * 2 - 1; }
      this.lp += (e - this.lp) * lpc;
      let L = 0, R = 0;
      for (let j = 0; j < 6; j++) {
        if (!this.on[j]) continue;
        const f = this.f[j]; f.tick(this.lp);
        const y = f.bp * this.amp[j];
        L += y * this.gl[j]; R += y * this.gr[j];
        const a = y < 0 ? -y : y; if (a > this.en[j]) this.en[j] = a;
      }
      oL[i] = sc(L * 2); oR[i] = sc(R * 2);
    }
  }
  snap() { this.viz.en = Array.from(this.en); this.en.fill(0); return this.viz; }
};

T.GOTAS = class extends Mod {
  init() {
    this.v = []; for (let i = 0; i < 16; i++) this.v.push({ on: false, ph: 0, inc: 0, env: 0, dec: 0, bend: 0, gl: 1, gr: 1 });
    this.t = new Trig(); this.gate = 0; this.cv = 0; this.ev = [];
  }
  drop(i) {
    const p = this.p;
    let q = null;
    for (const v of this.v) if (!v.on) { q = v; break; }
    if (!q) { q = this.v[0]; for (const v of this.v) if (v.env < q.env) q = v; }
    const pc = this.ins.pitch;
    const oct = quantize(Math.random() * p.range, p.scale);
    q.inc = (261.6256 * Math.pow(2, p.tune + oct + (pc ? pc[i] : 0))) / SR;
    q.ph = 0; q.env = 1; q.bend = 0.04;
    q.dec = Math.exp(-6.9 / (p.decay * SR * (0.5 + Math.random())));
    const pan = (Math.random() * 2 - 1) * p.spread, a = ((pan + 1) * Math.PI) / 4;
    q.gl = Math.cos(a); q.gr = Math.sin(a); q.on = true;
    this.gate = (0.01 * SR) | 0; this.cv = oct;
    if (this.ev.length < 32) this.ev.push([pan, oct / p.range]);
  }
  process() {
    const p = this.p, tg = this.ins.trig, o = this.outs;
    const dens = p.dens / SR;
    for (let i = 0; i < N; i++) {
      if (tg) { if (this.t.tick(tg[i])) this.drop(i); }
      else if (Math.random() < dens) this.drop(i);
      let L = 0, R = 0;
      for (let j = 0; j < 16; j++) {
        const q = this.v[j]; if (!q.on) continue;
        q.ph += q.inc * (1 + q.bend); q.bend *= 0.9993;
        if (q.ph >= 1) q.ph -= 1;
        const s = Math.sin(TAU * q.ph) * q.env;
        q.env *= q.dec; if (q.env < 0.0005) q.on = false;
        L += s * q.gl; R += s * q.gr;
      }
      o.L[i] = L * 0.35; o.R[i] = R * 0.35;
      if (this.gate > 0) { this.gate--; o.gate[i] = 1; } else o.gate[i] = 0;
      o.cv[i] = this.cv;
    }
  }
  snap() { this.viz.ev = this.ev; this.ev = []; return this.viz; }
};

T.MOEDA = class extends Mod {
  init() { this.t = new Trig(); this.side = 0; this.viz.flips = 0; }
  process() {
    const x = this.ins.trig, A = this.outs.a, B = this.outs.b;
    for (let i = 0; i < N; i++) {
      if (this.t.tick(x ? x[i] : 0)) { this.side = Math.random() < this.p.prob ? 0 : 1; this.viz.flips++; }
      const hi = this.t.s;
      A[i] = hi && this.side === 0 ? 1 : 0;
      B[i] = hi && this.side === 1 ? 1 : 0;
    }
    this.viz.side = this.side;
  }
};

T.POEIRA = class extends Mod {
  init() { this.l1 = 0; this.l2 = 0; this.cr = 0; this.hold = 0; this.hc = 0; this.hs = 0; this.viz.pops = 0; }
  process() {
    const p = this.p, x = this.ins.in, o = this.outs.out;
    const fc = 18000 * Math.pow(1500 / 18000, p.warm);
    const a = 1 - Math.exp((-TAU * Math.min(fc, SR * 0.45)) / SR);
    const crushing = p.crush > 0.001;
    const cr = 1 + Math.floor(p.crush * p.crush * 40), steps = Math.pow(2, 16 - p.crush * 12);
    const drv = 1 + p.warm * 1.5, pc = p.crackle * p.crackle * 0.0015;
    for (let i = 0; i < N; i++) {
      let s = sc((x ? x[i] : 0) * drv);
      if (Math.random() < pc) { this.cr = (Math.random() * 2 - 1) * (0.2 + Math.random() * 0.8); this.viz.pops++; }
      s += this.cr * 0.6; this.cr *= 0.55;
      this.hs = 0.97 * this.hs + (Math.random() * 2 - 1) * 0.15;
      s += this.hs * p.hiss * 0.12;
      this.l1 += (s - this.l1) * a; this.l2 += (this.l1 - this.l2) * a;
      s = this.l2;
      if (crushing) {
        if (++this.hc >= cr) { this.hc = 0; this.hold = Math.round(s * steps) / steps; }
        s = this.hold;
      }
      o[i] = s;
    }
  }
};

function mareWave(ph, sh) {
  const s = Math.sin(TAU * ph);
  const t = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4;
  return s + (t - s) * sh;
}
T.MARE = class extends Mod {
  init() { this.ph = 0; this.t = new Trig(); }
  process() {
    const p = this.p, fm = this.ins.fm, sy = this.ins.sync, o = this.outs, base = p.rate / SR, sh = p.shape;
    for (let i = 0; i < N; i++) {
      if (sy && this.t.tick(sy[i])) this.ph = 0;
      this.ph += fm ? base * Math.pow(2, fm[i] * 3) : base;
      if (this.ph >= 1) this.ph -= Math.floor(this.ph);
      const a = mareWave(this.ph, sh), b = mareWave((this.ph + 0.25) % 1, sh);
      o.p0[i] = a; o.p90[i] = b; o.p180[i] = -a; o.p270[i] = -b;
    }
    this.viz.ph = this.ph;
  }
};

/* ================================================================== v3: percussão */
const rnd = () => Math.random() * 2 - 1;
const dbl = (db) => Math.pow(10, db / 20);

class KickV {
  constructor() { this.ph = 0; this.a = 0; this.pe = 0; this.ck = 0; this.set(50, 0.5, 0.6, 0.04, 0.3, 0.2); }
  set(f, dec, punch, sweep, click, drive) {
    this.f = f; this.ak = Math.exp(-6.9 / (Math.max(0.01, dec) * SR)); this.pk = Math.exp(-1 / (Math.max(0.002, sweep) * SR));
    this.punch = punch; this.click = click; this.drv = 1 + drive * 6; this.norm = 1 / (1 + drive * 1.2);
  }
  trig(v) { this.a = v; this.pe = 1; this.ck = 1; this.ph = 0; }
  tick() {
    if (this.a < 1e-5) return 0;
    this.pe *= this.pk;
    this.ph += (this.f * (1 + this.punch * 7 * this.pe)) / SR; if (this.ph >= 1) this.ph -= 1;
    let s = Math.sin(TAU * this.ph) * this.a;
    this.a *= this.ak;
    if (this.ck > 1e-4) { s += this.ck * this.click * (rnd() * 0.6 + 0.8); this.ck *= 0.975; }
    return sc(s * this.drv) * this.norm;
  }
}

class SnareV {
  constructor() { this.ph1 = 0; this.ph2 = 0; this.a = 0; this.n = 0; this.pe = 0; this.f2 = new SVF(); this.set(180, 0.25, 0.6, 0.5); }
  set(f, dec, snappy, tone) {
    this.f = f; this.ak = Math.exp(-6.9 / (Math.max(0.01, dec) * 0.55 * SR)); this.nk = Math.exp(-6.9 / (Math.max(0.01, dec) * SR));
    this.sn = snappy; this.f2.set(1200 * Math.pow(2, tone * 2.8), 0.25);
  }
  trig(v) { this.a = v; this.n = v; this.pe = 1; this.ph1 = 0; this.ph2 = 0; }
  tick() {
    if (this.a < 1e-5 && this.n < 1e-5) return 0;
    this.pe *= 0.9985;
    const f = this.f * (1 + 0.6 * this.pe);
    this.ph1 += f / SR; if (this.ph1 >= 1) this.ph1 -= 1;
    this.ph2 += (f * 1.47) / SR; if (this.ph2 >= 1) this.ph2 -= 1;
    const body = (Math.sin(TAU * this.ph1) + 0.55 * Math.sin(TAU * this.ph2)) * this.a * 0.65;
    this.a *= this.ak;
    const F = this.f2; F.tick(rnd());
    const nz = (F.bp * 0.8 + F.hp * 0.6) * this.n;
    this.n *= this.nk;
    return sc(body * (1 - this.sn * 0.45) + nz * this.sn * 1.3);
  }
}

const HAT_R = [1, 1.483, 1.8, 2.546, 2.63, 3.897];
class HatV {
  constructor() { this.ph = new Float64Array(6).map(() => Math.random()); this.a = 0; this.bp = new SVF(); this.hp = new SVF(); this.set(280, 0.06, 0.6); }
  set(f, dec, tone) {
    this.f = f; this.ak = Math.exp(-6.9 / (Math.max(0.005, dec) * SR));
    this.bp.set(Math.min(SR * 0.4, 7000 + tone * 4000), 0.35); this.hp.set(4000 + tone * 5000, 0.1);
  }
  trig(v) { this.a = v; }
  choke() { this.a *= 0.02; }
  tick() {
    if (this.a < 1e-5) return 0;
    let s = 0;
    for (let k = 0; k < 6; k++) {
      let p = this.ph[k] + (this.f * HAT_R[k]) / SR; if (p >= 1) p -= 1; this.ph[k] = p;
      s += p < 0.5 ? 1 : -1;
    }
    this.bp.tick(s * 0.25); this.hp.tick(this.bp.bp);
    const y = this.hp.hp * this.a * 1.6;
    this.a *= this.ak;
    return y;
  }
}

class ClapV {
  constructor() { this.t = 1e9; this.a = 0; this.f = new SVF(); this.set(1100, 0.2); }
  set(f, dec) { this.f.set(f, 0.45); this.dec = Math.max(0.02, dec); this.per = 0.0105 * SR; }
  trig(v) { this.t = 0; this.a = v; }
  tick() {
    if (this.t > this.per * 3 + this.dec * SR * 1.5) return 0;
    const t = this.t++;
    const e = t < this.per * 3 ? Math.exp(-(t % this.per) / (0.0028 * SR)) : Math.exp(-(t - this.per * 3) / (this.dec * 0.3 * SR));
    this.f.tick(rnd());
    return sc(this.f.bp * e * this.a * 2.2);
  }
}

class FMV { // percussão FM 2-op
  constructor() { this.pc = 0; this.pm = 0; this.a = 0; this.ie = 0; this.pe = 0; this.set(200, 1.41, 3, 0.3, 0.2); }
  set(f, ratio, index, dec, sweep) {
    this.f = f; this.ratio = ratio; this.index = index;
    this.ak = Math.exp(-6.9 / (Math.max(0.01, dec) * SR)); this.ik = Math.exp(-6.9 / (Math.max(0.01, dec) * 0.4 * SR)); this.sw = sweep;
  }
  trig(v) { this.a = v; this.ie = 1; this.pe = 1; this.pc = 0; this.pm = 0; }
  tick() {
    if (this.a < 1e-5) return 0;
    this.pe *= 0.999;
    const f = this.f * (1 + this.sw * 3 * this.pe);
    this.pm += (f * this.ratio) / SR; if (this.pm >= 1) this.pm -= 1;
    this.pc += f / SR; if (this.pc >= 1) this.pc -= 1;
    const m = Math.sin(TAU * this.pm) * this.index * this.ie;
    const y = Math.sin(TAU * this.pc + m) * this.a;
    this.a *= this.ak; this.ie *= this.ik;
    return y;
  }
}

T.KICK = class extends Mod {
  init() { this.v = new KickV(); this.t = new Trig(); this.viz.hits = 0; }
  process() {
    const p = this.p, tg = this.ins.trig, ac = this.ins.accent, pc = this.ins.pitch, o = this.outs.out;
    this.v.set(p.tune * (pc ? Math.pow(2, pc[0]) : 1), p.decay, p.punch, p.sweep, p.click, p.drive);
    for (let i = 0; i < N; i++) {
      if (tg && this.t.tick(tg[i])) { this.v.trig(0.75 + (ac ? clamp(ac[i], 0, 1) * 0.5 : 0.25)); this.viz.hits++; }
      o[i] = this.v.tick() * p.level;
    }
    this.viz.a = this.v.a;
  }
};

T.SNARE = class extends Mod {
  init() { this.v = new SnareV(); this.t = new Trig(); this.viz.hits = 0; }
  process() {
    const p = this.p, tg = this.ins.trig, ac = this.ins.accent, o = this.outs.out;
    this.v.set(p.tune, p.decay, p.snappy, p.tone);
    for (let i = 0; i < N; i++) {
      if (tg && this.t.tick(tg[i])) { this.v.trig(0.75 + (ac ? clamp(ac[i], 0, 1) * 0.5 : 0.25)); this.viz.hits++; }
      o[i] = this.v.tick() * p.level;
    }
    this.viz.a = this.v.n;
  }
};

T.HATS = class extends Mod {
  init() { this.c = new HatV(); this.o = new HatV(); this.tc = new Trig(); this.to = new Trig(); this.viz.hc = 0; this.viz.ho = 0; }
  process() {
    const p = this.p, ch = this.ins.ch, oh = this.ins.oh, ac = this.ins.accent, out = this.outs.out;
    this.c.set(p.tune, p.cdec, p.tone); this.o.set(p.tune, p.odec, p.tone);
    for (let i = 0; i < N; i++) {
      const v = 0.75 + (ac ? clamp(ac[i], 0, 1) * 0.5 : 0.25);
      if (ch && this.tc.tick(ch[i])) { this.c.trig(v); this.o.choke(); this.viz.hc++; }
      if (oh && this.to.tick(oh[i])) { this.o.trig(v); this.viz.ho++; }
      out[i] = (this.c.tick() + this.o.tick()) * p.level;
    }
  }
};

const FM_RAT = [0.5, 1, 1.41, 1.5, 2, 2.76, 3.5, 5.19, 7.13];
T.METAL = class extends Mod {
  init() { this.v = new FMV(); this.t = new Trig(); this.viz.hits = 0; }
  process() {
    const p = this.p, tg = this.ins.trig, pc = this.ins.pitch, o = this.outs.out;
    this.v.set(p.tune * (pc ? Math.pow(2, pc[0]) : 1), FM_RAT[clamp(p.ratio | 0, 0, 8)], p.index * 10, p.decay, p.sweep);
    for (let i = 0; i < N; i++) {
      if (tg && this.t.tick(tg[i])) { this.v.trig(1); this.viz.hits++; }
      o[i] = this.v.tick() * p.level;
    }
  }
};

// BATERIA — 6 vozes + sequenciador de 16 passos
const DR_PAN = [0, 0.1, -0.18, 0.3, -0.3, 0.2];
const DR_OUT = ['bd', 'sd', 'cp', 'ch', 'oh', 'tm'];
T.DRUMS = class extends Mod {
  init() {
    this.bd = new KickV(); this.sd = new SnareV(); this.cp = new ClapV(); this.ch = new HatV(); this.oh = new HatV(); this.tm = new KickV();
    this.vs = [this.bd, this.sd, this.cp, this.ch, this.oh, this.tm];
    this.step = -1; this.acc = 0; this.t = new Trig(); this.r = new Trig(); this.cnt = 0; this.per = SR * 0.125;
    this.pend = -1; this.pstep = 0; this.gt = new Int32Array(6);
    this.viz.step = -1; this.viz.h = [0, 0, 0, 0, 0, 0];
    this.gl = DR_PAN.map((x) => Math.cos(((x + 1) * Math.PI) / 4)); this.gr = DR_PAN.map((x) => Math.sin(((x + 1) * Math.PI) / 4));
    // buffers de saída cacheados (antes: concatenação de string + busca de propriedade por amostra)
    this.ob = DR_OUT.map((k) => this.outs[k]); this.og = DR_OUT.map((k) => this.outs['g' + k]);
    this.lv = new Float64Array(6);
  }
  fire(s) {
    const p = this.p, ch = p.chance;
    this.viz.step = s;
    for (let v = 0; v < 6; v++) {
      let on = ((p['pat' + v] | 0) >> s) & 1;
      if (ch > 0) { if (on && Math.random() < ch * 0.3) on = 0; else if (!on && Math.random() < ch * 0.12) on = 2; }
      if (!on) continue;
      const vel = on === 2 ? 0.45 : (s & 3) === 0 ? 1 : 0.85;
      if (v === 3) this.oh.choke();
      this.vs[v].trig(vel);
      this.gt[v] = (0.006 * SR) | 0; this.viz.h[v]++;
    }
  }
  process() {
    const p = this.p, ck = this.ins.clk, rs = this.ins.rst, o = this.outs;
    const t = (k) => p['t' + k], d = (k) => p['d' + k];
    this.bd.set(35 * Math.pow(2, t(0) * 1.6), 0.08 * Math.pow(2, d(0) * 4.5), 0.7, 0.03, 0.35, 0.25);
    this.sd.set(120 * Math.pow(2, t(1) * 1.7), 0.07 * Math.pow(2, d(1) * 3.3), 0.65, 0.5);
    this.cp.set(700 * Math.pow(2, t(2) * 2), 0.06 * Math.pow(2, d(2) * 3.5));
    this.ch.set(220 * Math.pow(2, t(3) * 1.3), 0.02 * Math.pow(2, d(3) * 2.6), 0.6);
    this.oh.set(220 * Math.pow(2, t(3) * 1.3), 0.12 * Math.pow(2, d(4) * 3.2), 0.6);
    this.tm.set(70 * Math.pow(2, t(5) * 2), 0.1 * Math.pow(2, d(5) * 3.5), 0.35, 0.06, 0.08, 0.1);
    const L = Math.max(1, Math.min(16, p.len | 0)), run = p.run > 0.5;
    const lv = this.lv, ob = this.ob, og = this.og, gt = this.gt, vs = this.vs;
    for (let v = 0; v < 6; v++) lv[v] = p['l' + v];
    for (let i = 0; i < N; i++) {
      if (rs && this.r.tick(rs[i])) { this.step = -1; this.acc = 0; this.pend = -1; }
      let adv = false;
      if (ck) { this.cnt++; if (this.t.tick(ck[i])) { if (this.cnt > 16) this.per = this.cnt; this.cnt = 0; adv = true; } }
      else if (run) { this.acc += (p.bpm * 4) / 60 / SR; if (this.acc >= 1) { this.acc -= 1; this.per = (SR * 60) / (p.bpm * 4); adv = true; } }
      if (adv && run) {
        this.step = (this.step + 1) % L;
        if (this.step & 1 && p.swing > 0.001) { this.pend = (p.swing * 0.5 * this.per) | 0; this.pstep = this.step; }
        else this.fire(this.step);
      }
      if (this.pend >= 0 && this.pend-- === 0) this.fire(this.pstep);
      let ML = 0, MR = 0;
      for (let v = 0; v < 6; v++) {
        const y = vs[v].tick() * lv[v];
        ob[v][i] = y; ML += y * this.gl[v]; MR += y * this.gr[v];
        if (gt[v] > 0) { gt[v]--; og[v][i] = 1; } else og[v][i] = 0;
      }
      o.L[i] = sc(ML * p.vol); o.R[i] = sc(MR * p.vol);
    }
  }
};

// TOPO — gerador de padrões de bateria por mapa (x/y) com densidades
const TOPO = [
  [[255, 0, 0, 0, 200, 0, 0, 0, 230, 0, 0, 0, 200, 0, 0, 40], [0, 0, 0, 0, 255, 0, 0, 30, 0, 0, 0, 0, 255, 0, 40, 0], [120, 0, 255, 0, 120, 0, 255, 0, 120, 0, 255, 0, 120, 0, 255, 60]],
  [[255, 0, 0, 0, 0, 0, 0, 180, 0, 0, 230, 0, 0, 60, 0, 0], [0, 0, 0, 0, 255, 0, 0, 0, 0, 80, 0, 0, 255, 0, 0, 120], [255, 90, 200, 90, 255, 90, 200, 90, 255, 90, 200, 90, 255, 90, 200, 140]],
  [[255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 200, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0], [0, 0, 200, 0, 0, 0, 200, 0, 0, 0, 200, 0, 0, 0, 200, 120]],
  [[255, 0, 120, 0, 60, 200, 0, 90, 180, 0, 140, 0, 70, 0, 220, 0], [0, 140, 0, 0, 255, 0, 90, 0, 30, 160, 0, 110, 255, 0, 60, 200], [255, 200, 140, 220, 255, 180, 160, 240, 255, 200, 140, 220, 255, 180, 230, 250]],
];
T.TOPO = class extends Mod {
  init() { this.step = -1; this.t = new Trig(); this.r = new Trig(); this.hit = [0, 0, 0]; this.acc = false; this.jit = new Float64Array(3); }
  w(v, s) {
    const x = this.p.x, y = this.p.y;
    const a = TOPO[0][v][s], b = TOPO[1][v][s], c = TOPO[2][v][s], d = TOPO[3][v][s];
    return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y;
  }
  process() {
    const p = this.p, ck = this.ins.clk, rs = this.ins.rst, o = this.outs, dn = [p.dbd, p.dsd, p.dhh];
    for (let i = 0; i < N; i++) {
      if (rs && this.r.tick(rs[i])) this.step = -1;
      if (this.t.tick(ck ? ck[i] : 0)) {
        this.step = (this.step + 1) & 15;
        this.acc = false;
        for (let v = 0; v < 3; v++) {
          const w = this.w(v, this.step) + rnd() * p.chaos * 120;
          this.hit[v] = w > (1 - dn[v]) * 255 ? 1 : 0;
          if (this.hit[v] && w > 200) this.acc = true;
        }
      }
      const hi = this.t.s;
      o.bd[i] = hi && this.hit[0] ? 1 : 0; o.sd[i] = hi && this.hit[1] ? 1 : 0; o.hh[i] = hi && this.hit[2] ? 1 : 0;
      o.acc[i] = hi && this.acc ? 1 : 0;
    }
    this.viz.step = this.step;
  }
  snap() {
    const m = [];
    for (let v = 0; v < 3; v++) { const r = []; for (let s = 0; s < 16; s++) r.push(this.w(v, s)); m.push(r); }
    this.viz.m = m; return this.viz;
  }
};

/* ================================================================== v3: mixagem */
// biquad RBJ (TDF-II). tipos: 0 pico · 1 shelf grave · 2 shelf agudo · 3 HP · 4 LP · 5 BP
class BQ {
  constructor() { this.z1 = 0; this.z2 = 0; this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; }
  set(type, f, q, db) {
    const A = Math.pow(10, db / 40), w = (TAU * clamp(f, 10, SR * 0.45)) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 0) { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
    else if (type === 1) { const s = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 - (A - 1) * cs + s); b1 = 2 * A * (A - 1 - (A + 1) * cs); b2 = A * (A + 1 - (A - 1) * cs - s); a0 = A + 1 + (A - 1) * cs + s; a1 = -2 * (A - 1 + (A + 1) * cs); a2 = A + 1 + (A - 1) * cs - s; }
    else if (type === 2) { const s = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * cs + s); b1 = -2 * A * (A - 1 + (A + 1) * cs); b2 = A * (A + 1 + (A - 1) * cs - s); a0 = A + 1 - (A - 1) * cs + s; a1 = 2 * (A - 1 - (A + 1) * cs); a2 = A + 1 - (A - 1) * cs - s; }
    else if (type === 3) { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 4) { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  tick(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

T.CONSOLE = class extends Mod {
  init() { this.g = new Float64Array(6); this.viz.lv = [0, 0, 0, 0, 0, 0]; this.viz.L = 0; this.viz.R = 0; }
  process() {
    const p = this.p, L = this.outs.L, R = this.outs.R, S = this.outs.send;
    L.fill(0); R.fill(0); S.fill(0);
    for (let c = 0; c < 6; c++) {
      const x = this.ins['i' + (c + 1)];
      const tg = p['m' + c] > 0.5 ? 0 : p['v' + c];
      const g0 = this.g[c];
      this.g[c] = tg;
      if (!x) { this.viz.lv[c] = 0; continue; }
      const a = ((p['p' + c] + 1) * Math.PI) / 4, cl = Math.cos(a) * 1.41, cr = Math.sin(a) * 1.41, sd = p['s' + c];
      let pk = 0;
      for (let i = 0; i < N; i++) {
        const g = g0 + ((tg - g0) * i) / N, v = x[i] * g;
        L[i] += v * cl; R[i] += v * cr; S[i] += v * sd;
        const av = v < 0 ? -v : v; if (av > pk) pk = av;
      }
      this.viz.lv[c] = pk;
    }
    const rl = this.ins.retL, rr = this.ins.retR || rl, rt = p.ret, m = p.master;
    let pl = 0, pr = 0;
    for (let i = 0; i < N; i++) {
      const l = (L[i] + (rl ? rl[i] * rt : 0)) * m, r = (R[i] + (rr ? rr[i] * rt : 0)) * m;
      L[i] = l; R[i] = r;
      const a = Math.abs(l), b = Math.abs(r); if (a > pl) pl = a; if (b > pr) pr = b;
    }
    this.viz.L = pl; this.viz.R = pr;
  }
};

T.EQ = class extends Mod {
  init() {
    this.f = []; for (let i = 0; i < 8; i++) this.f.push(new BQ());
    this.k = '';
  }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, oL = this.outs.L, oR = this.outs.R, f = this.f;
    const key = [p.lg, p.lf, p.mg, p.mf, p.mq, p.hg, p.hf, p.hp].join();
    if (key !== this.k) {
      this.k = key;
      for (let s = 0; s < 2; s++) {
        f[s * 4].set(3, p.hp, 0.707, 0); f[s * 4 + 1].set(1, p.lf, 0.707, p.lg);
        f[s * 4 + 2].set(0, p.mf, p.mq, p.mg); f[s * 4 + 3].set(2, p.hf, 0.707, p.hg);
      }
    }
    const hpOn = p.hp > 21;
    let pk = 0;
    for (let i = 0; i < N; i++) {
      let l = iL ? iL[i] : 0, r = iR ? iR[i] : 0;
      if (hpOn) { l = f[0].tick(l); r = f[4].tick(r); }
      l = f[3].tick(f[2].tick(f[1].tick(l))); r = f[7].tick(f[6].tick(f[5].tick(r)));
      oL[i] = l; oR[i] = r;
      const a = Math.abs(l); if (a > pk) pk = a;
    }
    this.viz.pk = pk;
  }
};

T.COMP = class extends Mod {
  init() { this.env = 0; this.viz.gr = 0; this.viz.in = 0; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, sc_ = this.ins.sc, oL = this.outs.L, oR = this.outs.R, G = this.outs.gr;
    const ka = 1 - Math.exp(-1 / (p.atk * SR)), kr = 1 - Math.exp(-1 / (p.rel * SR));
    const thr = p.thr, r = p.ratio, kn = p.knee, sl = 1 - 1 / r, mk = dbl(p.makeup), mix = p.mix;
    let gmax = 0, pin = 0;
    for (let i = 0; i < N; i++) {
      const l = iL ? iL[i] : 0, rr = iR ? iR[i] : 0;
      const det = sc_ ? Math.abs(sc_[i]) : Math.max(Math.abs(l), Math.abs(rr));
      if (det > pin) pin = det;
      const ov = 20 * Math.log10(det + 1e-9) - thr;
      let gr = 0;
      if (ov > kn / 2) gr = sl * ov;
      else if (kn > 0 && ov > -kn / 2) gr = (sl * (ov + kn / 2) * (ov + kn / 2)) / (2 * kn);
      this.env += (gr - this.env) * (gr > this.env ? ka : kr);
      const g = Math.pow(10, -this.env / 20) * mk;
      oL[i] = l * (1 - mix) + l * g * mix; oR[i] = rr * (1 - mix) + rr * g * mix;
      G[i] = clamp(this.env / 24, 0, 1);
      if (this.env > gmax) gmax = this.env;
    }
    this.viz.gr = gmax; this.viz.in = pin;
  }
};

T.DUCK = class extends Mod {
  init() { this.e = 0; this.hold = 0; this.t = new Trig(); this.f = 0; this.viz.e = 0; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, tg = this.ins.trig, sci = this.ins.sc, o = this.outs;
    const kr = 1 - Math.exp(-1 / (p.rel * 0.35 * SR)), ka = 1 - Math.exp(-1 / (0.0015 * SR));
    const kf = 1 - Math.exp(-1 / (0.004 * SR)), thr = p.thr, ex = 0.4 + p.shape * 2.6, hs = (p.hold * SR) | 0;
    let mx = 0;
    for (let i = 0; i < N; i++) {
      let tgt = 0;
      if (tg && this.t.tick(tg[i])) this.hold = hs + 1;
      if (sci) { const a = Math.abs(sci[i]); this.f += (a - this.f) * (a > this.f ? 0.5 : kf); if (this.f > thr) { tgt = 1; this.hold = Math.max(this.hold, 1); } }
      if (this.hold > 0) { this.hold--; tgt = 1; }
      this.e += (tgt - this.e) * (tgt > this.e ? ka : kr);
      const d = p.depth * Math.pow(this.e, ex), g = 1 - d;
      o.L[i] = (iL ? iL[i] : 0) * g; o.R[i] = (iR ? iR[i] : 0) * g;
      o.env[i] = d; o.gain[i] = g;
      if (d > mx) mx = d;
    }
    this.viz.e = mx;
  }
};

T.LIMIT = class extends Mod {
  init() { this.la = Math.max(8, (0.0015 * SR) | 0); this.dl = new DL(this.la + 4); this.dr = new DL(this.la + 4); this.g = 1; this.viz.gr = 0; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, oL = this.outs.L, oR = this.outs.R;
    const pre = dbl(p.gain), ceil = dbl(p.ceil), kr = 1 - Math.exp(-1 / (p.rel * SR));
    let gmin = 1;
    for (let i = 0; i < N; i++) {
      const l = (iL ? iL[i] : 0) * pre, r = (iR ? iR[i] : 0) * pre;
      this.dl.write(l); this.dr.write(r);
      const pk = Math.max(Math.abs(l), Math.abs(r));
      const tg = pk > ceil ? ceil / pk : 1;
      if (tg < this.g) this.g += (tg - this.g) * 0.35; else this.g += (tg - this.g) * kr;
      const yl = this.dl.read(this.la) * this.g, yr = this.dr.read(this.la) * this.g;
      oL[i] = clamp(yl, -ceil, ceil); oR[i] = clamp(yr, -ceil, ceil);
      if (this.g < gmin) gmin = this.g;
    }
    this.viz.gr = -20 * Math.log10(gmin);
  }
};

T.DRIVE = class extends Mod {
  init() { this.lp = 0; this.dc = 0; this.dx = 0; this.prev = 0; }
  process() {
    const p = this.p, x = this.ins.in, o = this.outs.out, ty = p.type | 0;
    const g = 1 + p.drive * p.drive * 30, mix = p.mix, comp = 1 / (1 + p.drive * 1.5);
    const a = 1 - Math.exp((-TAU * Math.min(SR * 0.45, 600 * Math.pow(2, p.tone * 5))) / SR);
    for (let i = 0; i < N; i++) {
      const xi = x ? x[i] : 0, u = xi * g;
      let y;
      if (ty === 0) { y = sc(u + this.prev * 0.15); this.prev = y; }
      else if (ty === 1) y = sc(u + 0.35 * u * u * (u > 0 ? 0.3 : 1)) ;
      else if (ty === 2) y = u / (1 + Math.abs(u));
      else if (ty === 3) y = clamp(Math.sign(u) * (1 - Math.exp(-Math.abs(u) * 2)) * 1.3, -0.9, 0.9);
      else y = Math.sin(u * Math.PI * 0.5);
      this.lp += (y - this.lp) * a;
      const yy = this.lp - this.dc; this.dc += (this.lp - this.dc) * 0.0015;
      o[i] = xi * (1 - mix) + yy * mix * (ty === 4 ? 0.8 : comp * 1.4);
    }
    this.viz.x = x ? x[N - 1] : 0;
  }
};

T.WIDTH = class extends Mod {
  init() { this.lp = 0; this.sc = new Float32Array(64); this.sd = new Float32Array(64); }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, oL = this.outs.L, oR = this.outs.R;
    const a = 1 - Math.exp((-TAU * p.bass) / SR), w = p.width, bl = Math.min(1, 1 - p.bal), br = Math.min(1, 1 + p.bal);
    for (let i = 0; i < N; i++) {
      const l = iL ? iL[i] : 0, r = iR ? iR[i] : 0;
      const M = (l + r) * 0.5; let S = (l - r) * 0.5;
      this.lp += (S - this.lp) * a;
      S = (S - (p.bass > 21 ? this.lp : 0)) * w;
      oL[i] = (M + S) * bl; oR[i] = (M - S) * br;
      if ((i & 1) === 0) { this.sc[i >> 1] = M; this.sd[i >> 1] = S; }
    }
  }
  snap() { this.viz.m = Array.from(this.sc); this.viz.s = Array.from(this.sd); return this.viz; }
};

T.FOLLOW = class extends Mod {
  init() { this.e = 0; this.g = false; }
  process() {
    const p = this.p, x = this.ins.in, o = this.outs;
    const ka = 1 - Math.exp(-1 / (p.atk * SR)), kr = 1 - Math.exp(-1 / (p.rel * SR));
    for (let i = 0; i < N; i++) {
      const a = x ? Math.abs(x[i]) * 2 : 0;
      this.e += (a - this.e) * (a > this.e ? ka : kr);
      if (this.e > p.thr) this.g = true; else if (this.e < p.thr * 0.7) this.g = false;
      o.env[i] = clamp(this.e, 0, 1.5); o.gate[i] = this.g ? 1 : 0;
    }
    this.viz.e = this.e; this.viz.g = this.g;
  }
};

T.XFADE = class extends Mod {
  process() {
    const a = this.ins.a, b = this.ins.b, o = this.outs.out, f = clamp(this.p.fade, 0, 1);
    const ga = Math.cos((f * Math.PI) / 2), gb = Math.sin((f * Math.PI) / 2);
    for (let i = 0; i < N; i++) o[i] = (a ? a[i] : 0) * ga + (b ? b[i] : 0) * gb;
  }
};

/* ================================================================== v3: clássicos */
T.ADSR = class extends Mod {
  init() { this.v = 0; this.st = 0; this.t = new Trig(); this.r = new Trig(); this.eoc = 0; }
  process() {
    const p = this.p, g = this.ins.gate, rt = this.ins.retrig, o = this.outs;
    const ka = 1 - Math.exp(-1 / (p.atk * SR * 0.45)), kd = 1 - Math.exp(-1 / (p.dec * SR * 0.3)), kr = 1 - Math.exp(-1 / (p.rel * SR * 0.3));
    for (let i = 0; i < N; i++) {
      if (this.t.tick(g ? g[i] : 0)) this.st = 1;
      if (rt && this.r.tick(rt[i]) && this.t.s) this.st = 1;
      const held = this.t.s;
      if (!held && (this.st === 1 || this.st === 2)) this.st = 3;
      if (this.st === 1) { this.v += (1.25 - this.v) * ka; if (this.v >= 1) { this.v = 1; this.st = 2; } }
      else if (this.st === 2) this.v += (p.sus - this.v) * kd;
      else if (this.st === 3) { this.v -= this.v * kr; if (this.v < 0.0005) { this.v = 0; this.st = 0; this.eoc = (0.005 * SR) | 0; } }
      o.env[i] = this.v; o.inv[i] = -this.v;
      if (this.eoc > 0) { this.eoc--; o.eoc[i] = 1; } else o.eoc[i] = 0;
    }
    this.viz.v = this.v; this.viz.st = this.st;
  }
};

T.LADDER = class extends Mod {
  init() { this.y = new Float64Array(4); this.fb = 0; }
  process() {
    const p = this.p, x = this.ins.in, cv = this.ins.cv, o = this.outs, y = this.y;
    const k = p.res * 4.1, drv = 1 + p.drive * 5, comp = 1 + p.res * 1.6;
    let fc = p.cut, g = 0;
    for (let i = 0; i < N; i++) {
      if ((i & 7) === 0) { fc = clamp(p.cut * (cv ? Math.pow(2, cv[i] * p.amt * 5) : 1), 20, SR * 0.4); g = 1 - Math.exp((-TAU * fc) / (SR * 2)); }
      const xi = x ? x[i] : 0;
      let inp = 0;
      for (let os = 0; os < 2; os++) {
        inp = sc(xi * drv - k * y[3]);
        y[0] += g * (inp - sc(y[0]));
        y[1] += g * (sc(y[0]) - sc(y[1]));
        y[2] += g * (sc(y[1]) - sc(y[2]));
        y[3] += g * (sc(y[2]) - sc(y[3]));
      }
      o.lp[i] = (y[3] * comp) / Math.sqrt(drv);
      o.bp[i] = ((y[1] - y[3]) * 2 * comp) / Math.sqrt(drv);
      o.hp[i] = (inp - 4 * y[0] + 6 * y[1] - 4 * y[2] + y[3]) / Math.sqrt(drv);
    }
    this.viz.fc = fc;
  }
};

const DIVN = [2, 3, 4, 5, 6, 8, 16];
const DIVO = ['d2', 'd3', 'd4', 'd5', 'd6', 'd8', 'd16'];
T.DIVIDER = class extends Mod {
  init() { this.c = -1; this.t = new Trig(); this.r = new Trig(); }
  process() {
    const p = this.p, ck = this.ins.clk, rs = this.ins.rst, o = this.outs, sh = p.shift | 0, pulse = p.pulse > 0.5;
    for (let i = 0; i < N; i++) {
      if (rs && this.r.tick(rs[i])) this.c = -1;
      if (this.t.tick(ck ? ck[i] : 0)) this.c++;
      const hi = this.t.s;
      for (let k = 0; k < 7; k++) {
        const d = DIVN[k];
        let v = 0;
        if (this.c >= 0) {
          const ph = (this.c + sh) % d;
          v = pulse ? (ph === 0 && hi ? 1 : 0) : ph < d / 2 ? 1 : 0;
        }
        o[DIVO[k]][i] = v;
      }
    }
    this.viz.c = this.c;
  }
};

T.LOGIC = class extends Mod {
  process() {
    const a = this.ins.a, b = this.ins.b, o = this.outs, th = this.p.thr;
    for (let i = 0; i < N; i++) {
      const x = a ? a[i] : 0, y = b ? b[i] : 0, A = x > th, B = y > th;
      o.and[i] = A && B ? 1 : 0; o.or[i] = A || B ? 1 : 0; o.xor[i] = A !== B ? 1 : 0;
      o.not[i] = A ? 0 : 1; o.max[i] = x > y ? x : y; o.min[i] = x < y ? x : y;
    }
    this.viz.a = a ? a[N - 1] > th : false; this.viz.b = b ? b[N - 1] > th : false;
  }
};

function curveF(p, c) {
  if (c > 0.02) { const k = c * 6; return (Math.exp(k * p) - 1) / (Math.exp(k) - 1); }
  if (c < -0.02) { const k = -c * 6; return 1 - (Math.exp(k * (1 - p)) - 1) / (Math.exp(k) - 1); }
  return p;
}
T.FUNC = class extends Mod {
  init() { this.st = 0; this.ph = 0; this.v = 0; this.from = 0; this.t = new Trig(); this.eoc = 0; }
  process() {
    const p = this.p, tg = this.ins.trig, x = this.ins.in, o = this.outs, cyc = p.cycle > 0.5;
    const ri = 1 / (p.rise * SR), fi = 1 / (p.fall * SR);
    for (let i = 0; i < N; i++) {
      if ((tg && this.t.tick(tg[i])) || (cyc && this.st === 0)) { this.st = 1; this.from = this.v; this.ph = 0; }
      if (this.st === 1) {
        this.ph += ri;
        if (this.ph >= 1) { this.ph = 0; this.st = 2; this.v = 1; }
        else this.v = this.from + (1 - this.from) * curveF(this.ph, p.curve);
      } else if (this.st === 2) {
        this.ph += fi;
        if (this.ph >= 1) { this.ph = 0; this.st = 0; this.v = 0; this.eoc = (0.005 * SR) | 0; }
        else this.v = 1 - curveF(this.ph, p.curve);
      } else if (x) { // modo slew linear sobre a entrada
        const d = x[i] - this.v;
        this.v += d > 0 ? Math.min(d, ri * 2) : Math.max(d, -fi * 2);
      }
      const out = this.v * p.lvl;
      o.out[i] = out; o.inv[i] = -out;
      o.eor[i] = this.st === 2 ? 1 : 0;
      if (this.eoc > 0) { this.eoc--; o.eoc[i] = 1; } else o.eoc[i] = 0;
    }
    this.viz.v = this.v; this.viz.st = this.st;
  }
};

T.SWITCH = class extends Mod {
  init() { this.step = 0; this.t = new Trig(); this.r = new Trig(); this.d = 1; }
  process() {
    const p = this.p, ck = this.ins.clk, rs = this.ins.rst, o = this.outs;
    const L = clamp(p.len | 0, 1, 4), md = p.mode | 0;
    for (let i = 0; i < N; i++) {
      if (rs && this.r.tick(rs[i])) this.step = 0;
      if (ck && this.t.tick(ck[i])) {
        if (md === 0) this.step = (this.step + 1) % L;
        else if (md === 1) this.step = (this.step - 1 + L) % L;
        else this.step = (Math.random() * L) | 0;
      }
      const k = (this.step + (p.sel | 0)) % 4, x = this.ins['i' + (k + 1)];
      o.out[i] = x ? x[i] : 0; o.cv[i] = k / 3;
    }
    this.viz.k = (this.step + (p.sel | 0)) % 4;
  }
};

T.SH = class extends Mod {
  init() { this.t = new Trig(); this.h = 0; this.y = 0; this.th = 0; }
  process() {
    const x = this.ins.in, tg = this.ins.trig, o = this.outs, gl = this.p.glide;
    const k = gl < 0.001 ? 1 : 1 - Math.exp(-1 / (gl * gl * 2 * SR));
    for (let i = 0; i < N; i++) {
      const v = x ? x[i] : rnd();
      if (tg && this.t.tick(tg[i])) this.h = v;
      if (this.t.s) this.th = v;
      this.y += (this.h - this.y) * k;
      o.sh[i] = this.y; o.th[i] = this.th;
    }
    this.viz.v = this.y;
  }
};

class AP1 {
  constructor() { this.z = 0; }
  tick(x, a) { const y = a * x + this.z; this.z = x - a * y; return y; }
}
T.PHASER = class extends Mod {
  init() { this.l = []; this.r = []; for (let i = 0; i < 12; i++) { this.l.push(new AP1()); this.r.push(new AP1()); } this.ph = 0; this.fl = 0; this.fr = 0; this.al = 0; this.ar = 0; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, oL = this.outs.L, oR = this.outs.R;
    const ns = [4, 6, 8, 12][clamp(p.stages | 0, 0, 3)], fb = p.fb, mix = p.mix;
    const coef = (f) => { const t = Math.tan((Math.PI * clamp(f, 20, SR * 0.45)) / SR); return (t - 1) / (t + 1); };
    for (let i = 0; i < N; i++) {
      this.ph += p.rate / SR; if (this.ph >= 1) this.ph -= 1;
      if ((i & 7) === 0) {
        this.al = coef(p.center * Math.pow(2, Math.sin(TAU * this.ph) * p.depth * 2.5));
        this.ar = coef(p.center * Math.pow(2, Math.sin(TAU * this.ph + Math.PI * 0.5 * p.spread * 2) * p.depth * 2.5));
      }
      const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
      let yl = xl + this.fl * fb, yr = xr + this.fr * fb;
      for (let s = 0; s < ns; s++) { yl = this.l[s].tick(yl, this.al); yr = this.r[s].tick(yr, this.ar); }
      this.fl = sc(yl); this.fr = sc(yr);
      oL[i] = xl * (1 - mix * 0.5) + yl * mix * 0.5 * 1.4; oR[i] = xr * (1 - mix * 0.5) + yr * mix * 0.5 * 1.4;
    }
    this.viz.ph = this.ph;
  }
};

const CH_DEG = [[0, 2, 4, 6], [0, 1, 4, 6], [0, 3, 4, 7], [0, 3, 6, 9], [0, 4, 8, 12], [0, 1, 2, 3]];
T.CHORD = class extends Mod {
  init() { this.n = [0, 0, 0, 0]; }
  process() {
    const p = this.p, x = this.ins.in, o = this.outs, sc_ = SCALES[p.scale | 0] || SCALES[0];
    const degs = CH_DEG[clamp(p.type | 0, 0, CH_DEG.length - 1)], inv = p.inv | 0, L = sc_.length;
    const q = quantize(x ? x[0] : 0, p.scale), semi = Math.round(q * 12), oct = Math.floor(semi / 12), r = semi - oct * 12;
    let idx = sc_.indexOf(r); if (idx < 0) idx = 0;
    const ns = degs.map((d, j) => {
      const dd = idx + d, s = sc_[dd % L] + 12 * (oct + Math.floor(dd / L));
      return (s + (j < inv ? 12 : 0)) / 12;
    });
    for (let j = 0; j < 4; j++) { o['n' + (j + 1)].fill(ns[j]); this.n[j] = ns[j]; }
    this.viz.n = this.n;
  }
};

/* ================================================================== v3: experimentais */
const VOW = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]];
function vowel(v, j) { const a = clamp(Math.floor(v), 0, 3), f = clamp(v - a, 0, 1); return VOW[a][j] + (VOW[a + 1][j] - VOW[a][j]) * f; }

T.MACRO = class extends Mod {
  init() {
    this.ph = 0; this.ph2 = 0; this.pm = 0; this.mfb = 0; this.sub = 1; this.env = 1; this.t = new Trig();
    this.kl = new Float32Array(Math.ceil(SR / 20) + 4); this.kw = 0; this.klp = 0; this.lastP = -99;
    this.fm = [new SVF(), new SVF(), new SVF()]; this.nf = new SVF(); this.hold = 0; this.hc = 0;
    this.wave = new Float32Array(N); this.exc = 0; this.trigK = true;
  }
  process() {
    const p = this.p, pc = this.ins.pitch, tg = this.ins.trig, o = this.outs.out, a = this.outs.aux, md = p.model | 0;
    const pin = pc ? pc[0] : 0;
    const f = clamp(261.6256 * Math.pow(2, p.tune + pin), 15, SR * 0.4), dt = f / SR;
    const ed = Math.exp(-6.9 / (p.decay * SR));
    const H = p.harm, Tm = p.timbre, M = p.morph;
    if (md === 3) for (let j = 0; j < 3; j++) this.fm[j].setK(vowel(Tm * 4, j) * Math.pow(2, (H - 0.5) * 1.2), 0.08 + (1 - M) * 0.1);
    if (md === 7) this.nf.set(f, Tm * 0.97);
    if (md === 5 && !tg && Math.abs(pin - this.lastP) > 0.01) { this.lastP = pin; this.trigK = true; }
    for (let i = 0; i < N; i++) {
      if (tg && this.t.tick(tg[i])) { this.env = 1; this.trigK = true; }
      if (tg) this.env *= ed;
      this.ph += dt; let wrap = false;
      if (this.ph >= 1) { this.ph -= 1; this.sub = -this.sub; wrap = true; }
      const t = this.ph;
      let y = 0, x = 0;
      switch (md) {
        case 0: { // VA: serras desafinadas + pulso
          const d2 = dt * Math.pow(2, H * 0.05 + 0.003);
          this.ph2 += d2; if (this.ph2 >= 1) this.ph2 -= 1;
          const s1 = 2 * t - 1 - blep(t, dt), s2 = 2 * this.ph2 - 1 - blep(this.ph2, d2);
          const pw = 0.5 - Tm * 0.45; let t2 = t + 1 - pw; if (t2 >= 1) t2 -= 1;
          const pu = (t < pw ? 1 : -1) + blep(t, dt) - blep(t2, dt);
          y = ((s1 + s2) * 0.5) * (1 - M) + pu * M; x = this.sub * 0.7; break;
        }
        case 1: { // dobra senoidal
          const s = Math.sin(TAU * t) + H * 0.6 * Math.sin(TAU * 2 * t);
          let u = s * (1 + Tm * 8) * 0.5 + M * 0.5; u = u * 0.25 + 0.25; u -= Math.floor(u);
          y = 1 - 4 * Math.abs(u - 0.5); x = Math.sin(TAU * t); break;
        }
        case 2: { // FM 2-op com feedback
          const ratio = FM_RAT[clamp(Math.round(H * 8), 0, 8)];
          this.pm += dt * ratio; if (this.pm >= 1) this.pm -= 1;
          const m = Math.sin(TAU * this.pm + this.mfb * M * 2.5); this.mfb = m;
          y = Math.sin(TAU * t + m * Tm * 7); x = m; break;
        }
        case 3: { // formante (vogais)
          const ex = (2 * t - 1 - blep(t, dt)) * (1 - M * 0.8) + rnd() * M * 0.6;
          let s = 0; const gn = [1, 0.6, 0.35];
          for (let j = 0; j < 3; j++) { this.fm[j].tick(ex); s += this.fm[j].bp * gn[j]; }
          y = s * 1.3; x = ex * 0.5; break;
        }
        case 4: { // aditivo
          const tilt = 0.6 + (1 - Tm) * 2.2, ctr = 1 + M * 15;
          let s = 0, nrm = 0;
          for (let k = 1; k <= 16; k++) {
            if (k * f > SR * 0.45) break;
            let amp = Math.pow(k, -tilt) * (1 + 3 * Math.exp(-((k - ctr) * (k - ctr)) / 3));
            if ((k & 1) === 0) amp *= 1 - clamp((H - 0.5) * 2, 0, 1);
            else if (k > 1) amp *= 1 - clamp((0.5 - H) * 2, 0, 1) * 0.9;
            s += Math.sin(TAU * t * k) * amp; nrm += amp;
          }
          y = s / Math.max(1, nrm * 0.7); x = Math.sin(TAU * t); break;
        }
        case 5: { // corda (Karplus-Strong)
          const len = clamp(SR / f, 2, this.kl.length - 3);
          if (this.trigK) { this.trigK = false; this.exc = (len * (0.3 + H * 0.7)) | 0; }
          let e = 0;
          if (this.exc > 0) { this.exc--; e = rnd() * (0.3 + Tm * 0.7); }
          let r = this.kw - len; while (r < 0) r += this.kl.length;
          const i0 = r | 0, fr = r - i0, n = this.kl.length;
          const d = this.kl[i0 % n] + (this.kl[(i0 + 1) % n] - this.kl[i0 % n]) * fr;
          const br = 0.2 + Tm * 0.75;
          this.klp += (d - this.klp) * br;
          const fbk = 0.95 + M * 0.0499;
          this.kl[this.kw] = e + this.klp * fbk;
          if (++this.kw >= n) this.kw = 0;
          y = d * 1.4; x = e; break;
        }
        case 6: { // distorção de fase (Casio CZ)
          const dd = 0.5 - Tm * 0.48;
          const pp = t < dd ? (t * 0.5) / dd : 0.5 + ((t - dd) * 0.5) / (1 - dd);
          const saw = -Math.cos(TAU * pp);
          const reso = (1 - t) * Math.sin(TAU * t * (1 + H * 10));
          y = saw * (1 - M) + reso * M * 1.5; x = -Math.cos(TAU * t); break;
        }
        default: { // ruído ressonante com redução de taxa
          const hold = 1 + Math.floor(H * H * 60);
          if (++this.hc >= hold) { this.hc = 0; this.hold = rnd(); }
          this.nf.tick(this.hold);
          const F = this.nf;
          y = (M < 0.5 ? F.lp + (F.bp - F.lp) * M * 2 : F.bp + (F.hp - F.bp) * (M - 0.5) * 2) * 0.9; x = this.hold * 0.5;
        }
      }
      const e = tg ? this.env : 1;
      o[i] = sc(y * 0.8) * e; a[i] = x * e;
      this.wave[i] = o[i];
    }
  }
  snap() { this.viz.w = Array.from(this.wave); return this.viz; }
};

const H1 = [0.6923878, 0.9360654322959, 0.988229522686, 0.9987488452737].map((a) => a * a);
const H2 = [0.4021921162426, 0.856171088242, 0.9722909545651, 0.9952884791278].map((a) => a * a);
class HilbAP { constructor(a) { this.a = a; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; } tick(x) { const y = this.a * (x + this.y2) - this.x2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }
T.BODE = class extends Mod {
  init() { this.p1 = H1.map((a) => new HilbAP(a)); this.p2 = H2.map((a) => new HilbAP(a)); this.d = 0; this.ph = 0; this.fb = 0; }
  process() {
    const p = this.p, x = this.ins.in, fm = this.ins.fm, o = this.outs;
    const s = p.shift, base = 2000 * s * s * s, mix = p.mix;
    for (let i = 0; i < N; i++) {
      const xi = (x ? x[i] : 0) + this.fb * p.fb;
      let a = xi, b = xi;
      for (let j = 0; j < 4; j++) { a = this.p1[j].tick(a); b = this.p2[j].tick(b); }
      const I = this.d; this.d = a;
      const hz = base + (fm ? fm[i] * 500 : 0);
      this.ph += hz / SR; this.ph -= Math.floor(this.ph);
      const c = Math.cos(TAU * this.ph), sn = Math.sin(TAU * this.ph);
      const up = I * c - b * sn, dn = I * c + b * sn;
      this.fb = sc(up);
      const dry = x ? x[i] : 0;
      o.up[i] = dry * (1 - mix) + up * mix; o.down[i] = dry * (1 - mix) + dn * mix;
    }
    this.viz.hz = base;
  }
};

T.LORENZ = class extends Mod {
  init() { this.x = 0.1; this.y = 0; this.z = 20; this.t = new Trig(); this.tr = new Float32Array(128); this.tz = new Float32Array(128); this.ti = 0; this.c = 0; }
  process() {
    const p = this.p, k = this.ins.kick, o = this.outs, dt = (p.rate * 12) / SR, sg = p.sigma, rh = p.rho, be = p.beta;
    for (let i = 0; i < N; i++) {
      if (k && this.t.tick(k[i])) { this.x += 6 * rnd(); this.y += 6 * rnd(); }
      const dx = sg * (this.y - this.x), dy = this.x * (rh - this.z) - this.y, dz = this.x * this.y - be * this.z;
      this.x += dx * dt; this.y += dy * dt; this.z += dz * dt;
      if (!(Math.abs(this.x) < 1e3)) { this.x = 0.1; this.y = 0; this.z = 20; }
      o.x[i] = clamp(this.x / 22, -1.5, 1.5); o.y[i] = clamp(this.y / 28, -1.5, 1.5); o.z[i] = clamp((this.z - rh) / 25, -1.5, 1.5);
    }
    this.tr[this.ti] = o.x[N - 1]; this.tz[this.ti] = o.z[N - 1]; this.ti = (this.ti + 1) & 127;
  }
  snap() { this.viz.x = Array.from(this.tr); this.viz.z = Array.from(this.tz); this.viz.i = this.ti; return this.viz; }
};

T.AUTOMATA = class extends Mod {
  init() { this.row = 1 << 8; this.t = new Trig(); this.s = new Trig(); this.hist = []; }
  next() {
    const r = this.p.rule | 0, c = this.row;
    let n = 0;
    for (let b = 0; b < 16; b++) {
      const l = (c >> ((b + 1) & 15)) & 1, m = (c >> b) & 1, rr = (c >> ((b + 15) & 15)) & 1;
      if ((r >> ((l << 2) | (m << 1) | rr)) & 1) n |= 1 << b;
    }
    if (Math.random() < this.p.mut) n ^= 1 << ((Math.random() * 16) | 0);
    this.row = n || 1 << 8;
  }
  process() {
    const ck = this.ins.clk, sd = this.ins.seed, o = this.outs;
    for (let i = 0; i < N; i++) {
      if (sd && this.s.tick(sd[i])) this.row = ((Math.random() * 65535) | 0) || 1;
      if (this.t.tick(ck ? ck[i] : 0)) { this.next(); this.hist.push(this.row); if (this.hist.length > 40) this.hist.shift(); }
      const hi = this.t.s, r = this.row;
      o.g1[i] = hi && r & 1 ? 1 : 0; o.g2[i] = hi && r & 16 ? 1 : 0; o.g3[i] = hi && r & 256 ? 1 : 0; o.g4[i] = hi && r & 4096 ? 1 : 0;
      o.cv[i] = (r & 255) / 255;
    }
    let pc = 0; for (let b = 0; b < 16; b++) pc += (this.row >> b) & 1;
    o.dens.fill(pc / 16);
  }
  snap() { this.viz.h = this.hist.slice(); return this.viz; }
};

T.BOUNCE = class extends Mod {
  init() { this.h = 0; this.v = 0; this.on = false; this.t = new Trig(); this.g = 0; this.eoc = 0; this.viz.b = 0; }
  drop() { this.h = 1; this.v = 0; this.on = true; }
  process() {
    const p = this.p, tg = this.ins.trig, o = this.outs, gr = 2 / (p.grav * p.grav), dt = 1 / SR;
    for (let i = 0; i < N; i++) {
      if (tg && this.t.tick(tg[i])) this.drop();
      if (this.on) {
        this.v -= gr * dt; this.h += this.v * dt;
        if (this.h <= 0) {
          this.h = -this.h; this.v = -this.v * p.elast;
          this.g = (0.005 * SR) | 0; this.viz.b++;
          if (this.v < 0.02 * Math.sqrt(gr)) { this.on = false; this.h = 0; this.eoc = (0.005 * SR) | 0; if (p.cycle > 0.5) this.drop(); }
        }
      }
      o.cv[i] = this.h;
      if (this.g > 0) { this.g--; o.gate[i] = 1; } else o.gate[i] = 0;
      if (this.eoc > 0) { this.eoc--; o.eoc[i] = 1; } else o.eoc[i] = 0;
    }
    this.viz.h = this.h;
  }
};

const REP_DIV = [4, 2, 1, 0.5, 0.25, 0.125];
T.REPEAT = class extends Mod {
  init() {
    this.n = Math.floor(SR * 4); this.bl = new Float32Array(this.n); this.br = new Float32Array(this.n); this.w = 0;
    this.on = false; this.st = 0; this.len = 1; this.pos = 0; this.rate = 1; this.reps = 0;
    this.t = new Trig(); this.cnt = 0; this.per = 0; this.viz.reps = 0;
  }
  rd(b, x) { const n = this.n; x %= n; if (x < 0) x += n; const i = x | 0, f = x - i; return b[i] + (b[(i + 1) % n] - b[i]) * f; }
  process() {
    const p = this.p, iL = this.ins.inL, iR = this.ins.inR || iL, hd = this.ins.hold, ck = this.ins.clk, oL = this.outs.L, oR = this.outs.R;
    if (ck) for (let i = 0; i < N; i++) { this.cnt++; if (this.t.tick(ck[i])) { if (this.cnt > 16) this.per = this.cnt; this.cnt = 0; } }
    const want = p.hold > 0.5 || !!(hd && hd[0] > 0.5);
    if (want && !this.on) {
      this.on = true;
      this.len = clamp(ck && this.per ? this.per * REP_DIV[clamp(p.div | 0, 0, 5)] : p.size * SR, 64, this.n - 64);
      this.st = this.w - this.len; this.pos = 0; this.rate = p.speed; this.reps = 0;
    } else if (!want) this.on = false;
    const mix = p.mix, fade = Math.min(this.len * 0.25, SR * 0.004);
    for (let i = 0; i < N; i++) {
      const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
      if (!this.on) { this.bl[this.w] = xl; this.br[this.w] = xr; if (++this.w >= this.n) this.w = 0; oL[i] = xl; oR[i] = xr; continue; }
      const ap = Math.abs(this.pos);
      const e = Math.min(1, ap / fade, (this.len - ap) / fade);
      const ix = this.st + (this.rate < 0 ? this.len + this.pos : this.pos);
      const yl = this.rd(this.bl, ix) * e, yr = this.rd(this.br, ix) * e;
      this.pos += this.rate;
      if (Math.abs(this.pos) >= this.len) { this.pos = 0; this.reps++; this.viz.reps++; this.rate *= 1 - p.drop * 0.12; if (Math.abs(this.rate) < 0.05) this.rate = 0.05 * Math.sign(this.rate || 1); }
      oL[i] = xl * (1 - mix) + yl * mix; oR[i] = xr * (1 - mix) + yr * mix;
    }
    this.viz.on = this.on; this.viz.ph = this.on ? Math.abs(this.pos) / this.len : 0; this.viz.rate = this.rate;
  }
};

T.VOWEL = class extends Mod {
  init() { this.f = [new SVF(), new SVF(), new SVF()]; }
  process() {
    const p = this.p, x = this.ins.in, o = this.outs.out, sh = Math.pow(2, p.shift), q = 1 / (4 + p.res * 20), mix = p.mix;
    for (let j = 0; j < 3; j++) this.f[j].setK(vowel(p.vowel, j) * sh, q * (1 + j * 0.3));
    for (let i = 0; i < N; i++) {
      const xi = x ? x[i] : 0;
      let s = 0;
      for (let j = 0; j < 3; j++) { this.f[j].tick(xi); s += this.f[j].bp * [1, 0.7, 0.45][j]; }
      o[i] = xi * (1 - mix) + sc(s * 1.6) * mix;
    }
  }
};

T.LOGIST = class extends Mod {
  init() { this.x = 0.37; this.y = 0.37; this.t = new Trig(); this.g = false; this.hist = []; }
  process() {
    const p = this.p, tg = this.ins.trig, o = this.outs;
    const k = p.glide < 0.001 ? 1 : 1 - Math.exp(-1 / (p.glide * p.glide * 2 * SR));
    for (let i = 0; i < N; i++) {
      if (this.t.tick(tg ? tg[i] : 0)) {
        this.x = p.r * this.x * (1 - this.x);
        if (!(this.x > 1e-6 && this.x < 1)) this.x = 0.37 + Math.random() * 0.2;
        this.g = this.x > 0.5; this.hist.push(this.x); if (this.hist.length > 48) this.hist.shift();
      }
      this.y += (this.x - this.y) * k;
      o.cv[i] = this.y; o.gate[i] = this.t.s && this.g ? 1 : 0;
    }
  }
  snap() { this.viz.h = this.hist.slice(); return this.viz; }
};


/* ------------------------------------------------------------------ visualizadores (v4)
 * Só gravam as entradas em anéis; a análise (FFT etc.) e o desenho são feitos na interface,
 * e apenas quando o módulo está visível na tela. */
const RING = 4096;
class Rec extends Mod {
  init() { this.ra = new Float32Array(RING); this.rb = new Float32Array(RING); this.w = 0; }
  rec(A, B) {
    let w = this.w; const ra = this.ra, rb = this.rb;
    for (let i = 0; i < N; i++) { ra[w] = A ? A[i] : 0; rb[w] = B ? B[i] : 0; w = (w + 1) & (RING - 1); }
    this.w = w;
  }
  last(buf, n) {
    const o = new Float32Array(n);
    let k = (this.w - n) & (RING - 1);
    for (let j = 0; j < n; j++) { o[j] = buf[k]; k = (k + 1) & (RING - 1); }
    return o;
  }
}

T.VETOR = class extends Rec {
  init() { super.init(); this.sll = 0; this.srr = 0; this.slr = 0; }
  process() {
    const L = this.ins.inL, R = this.ins.inR || L, oL = this.outs.L, oR = this.outs.R;
    this.rec(L, R);
    let ll = 0, rr = 0, lr = 0;
    for (let i = 0; i < N; i++) {
      const l = L ? L[i] : 0, r = R ? R[i] : 0;
      oL[i] = l; oR[i] = r; ll += l * l; rr += r * r; lr += l * r;
    }
    this.sll += (ll - this.sll) * 0.08; this.srr += (rr - this.srr) * 0.08; this.slr += (lr - this.slr) * 0.08;
  }
  snap() {
    const v = this.viz;
    v.l = this.last(this.ra, 512); v.r = this.last(this.rb, 512);
    v.cor = this.slr / Math.sqrt(this.sll * this.srr + 1e-12);
    v.rl = Math.sqrt(this.sll / N); v.rr = Math.sqrt(this.srr / N);
    return v;
  }
};

T.ESPECTRO = class extends Rec {
  process() { this.rec(this.ins.in, this.ins.b); }
  snap() {
    const v = this.viz;
    v.a = this.last(this.ra, 2048);
    v.b = this.ins.b ? this.last(this.rb, 2048) : null;
    v.sr = SR;
    return v;
  }
};

T.CASCATA = class extends Rec {
  process() { this.rec(this.ins.in, null); }
  snap() { this.viz.a = this.last(this.ra, 2048); this.viz.sr = SR; return this.viz; }
};

T.FASE = class extends Rec {
  process() { this.rec(this.ins.in, null); }
  snap() { this.viz.a = this.last(this.ra, 2048); return this.viz; }
};

T.MANDALA = class extends Rec {
  process() { this.rec(this.ins.a, this.ins.b); }
  snap() { this.viz.a = this.last(this.ra, 1024); this.viz.b = this.ins.b ? this.last(this.rb, 1024) : null; return this.viz; }
};

// FITA: picos (mín/máx) de cada bloco num anel; a UI consome pelo contador, sem perder blocos
T.FITA = class extends Mod {
  init() { this.pk = new Float32Array(1024 * 4); this.cnt = 0; this.sent = 0; }
  process() {
    const L = this.ins.inL, R = this.ins.inR || L;
    let a = 0, b = 0, c = 0, d = 0;
    if (L) for (let i = 0; i < N; i++) { const x = L[i]; if (x < a) a = x; if (x > b) b = x; }
    if (R) for (let i = 0; i < N; i++) { const x = R[i]; if (x < c) c = x; if (x > d) d = x; }
    const j = (this.cnt & 1023) * 4;
    this.pk[j] = a; this.pk[j + 1] = b; this.pk[j + 2] = c; this.pk[j + 3] = d;
    this.cnt++;
  }
  // manda sempre os últimos 256 blocos (~0.7 s) + o contador: a UI pega só os novos, mesmo se perder um pedido
  snap() {
    const v = this.viz, n = Math.min(256, this.cnt);
    const o = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) { const j = ((this.cnt - n + k) & 1023) * 4; o.set(this.pk.subarray(j, j + 4), k * 4); }
    v.pk = o; v.cnt = this.cnt; v.bps = SR / N;
    return v;
  }
};

/* ------------------------------------------------------------------ motor */
class Engine extends AudioWorkletProcessor {
  constructor() {
    super();
    this.mods = new Map(); this.cables = new Map(); this.order = [];
    this.L = new Float32Array(N); this.R = new Float32Array(N);
    this.vis = null; this.want = false; this.keys = []; this.keysDirty = true;
    this.dc = new Float64Array(4);
    this.port.onmessage = (e) => {
      try { this.msg(e.data); }
      catch (err) { this.port.postMessage({ t: 'err', msg: String((err && err.stack) || err) }); }
    };
  }
  msg(m) {
    switch (m.t) {
      case 'req': this.want = true; break;
      case 'vis': this.vis = new Set(m.ids); break;
      case 'add': {
        const C = T[m.type]; if (!C) return;
        this.mods.set(m.id, new C(m)); this.rebuild(); break;
      }
      case 'remove':
        this.mods.delete(m.id);
        for (const [k, c] of this.cables) if (c.fm === m.id || c.tm === m.id) this.cables.delete(k);
        this.rebuild(); break;
      case 'param': { const md = this.mods.get(m.id); if (md) { md.p[m.k] = m.v; md.base[m.k] = m.v; } break; }
      case 'connect': this.cables.set(m.id, m); this.rebuild(); break;
      case 'amt': { const c = this.cables.get(m.id); if (c) { c.amt = m.amt; this.rebuild(); } break; }
      case 'disconnect': this.cables.delete(m.id); this.rebuild(); break;
    }
  }
  rebuild() {
    for (const m of this.mods.values()) { m.src = {}; m.ins = {}; m.pm = null; m.pmv = null; Object.assign(m.p, m.base); }
    for (const c of this.cables.values()) {
      const a = this.mods.get(c.fm), b = this.mods.get(c.tm);
      if (!a || !b || !a.outs[c.fp]) continue;
      if (c.tp[0] === '@') {
        const k = c.tp.slice(1);
        if (!b.defs[k]) continue;
        const pm = b.pm || (b.pm = {});
        (pm[k] || (pm[k] = [])).push({ buf: a.outs[c.fp], mod: a, amt: c.amt ?? 0.5 });
        continue;
      }
      (b.src[c.tp] || (b.src[c.tp] = [])).push({ buf: a.outs[c.fp], mod: a });
    }
    for (const m of this.mods.values())
      for (const k in m.src) if (m.src[k].length > 1 && !m.sum[k]) m.sum[k] = new Float32Array(N);
    const order = [], seen = new Set();
    const visit = (m) => {
      if (seen.has(m)) return; seen.add(m);
      for (const k in m.src) for (const s of m.src[k]) visit(s.mod);
      if (m.pm) for (const k in m.pm) for (const s of m.pm[k]) visit(s.mod);
      order.push(m);
    };
    for (const m of this.mods.values()) visit(m);
    this.order = order;
    const keys = [];
    for (const m of this.mods.values()) for (const o of m.outNames) keys.push(m.id + '.' + o);
    this.keys = keys; this.keysDirty = true;
  }
  process(_inputs, outputs) {
    const out = outputs[0], L = this.L, R = this.R;
    L.fill(0); R.fill(0);
    for (const m of this.order) {
      const ins = m.ins;
      for (const k in m.src) {
        const s = m.src[k];
        if (s.length === 1) ins[k] = s[0].buf;
        else {
          const b = m.sum[k]; b.set(s[0].buf);
          for (let j = 1; j < s.length; j++) { const x = s[j].buf; for (let i = 0; i < N; i++) b[i] += x[i]; }
          ins[k] = b;
        }
      }
      if (m.pm) {
        const pv = m.pmv || (m.pmv = {});
        for (const k in m.pm) {
          const d = m.defs[k], list = m.pm[k];
          let cv = 0;
          for (let j = 0; j < list.length; j++) { const b = list[j].buf; cv += (b[0] + b[N >> 1] + b[N - 1]) * 0.3333 * list[j].amt; }
          if (!(cv === cv)) cv = 0;
          const n = clamp(normOf(d, m.base[k]) + cv, 0, 1);
          m.p[k] = valOf(d, n); pv[k] = n;
        }
      }
      try { m.process(this); }
      catch (err) { if (!m.reported) { m.reported = true; this.port.postMessage({ t: 'err', msg: m.id + ': ' + err }); } }
      const outs = m.outNames;
      for (let q = 0; q < outs.length; q++) {
        const o = outs[q], b = m.outs[o];
        let pk = m.pk[o], bad = false;
        for (let i = 0; i < N; i++) {
          const v = b[i], a = v < 0 ? -v : v;
          if (a > pk) pk = a; else if (!(a <= pk)) bad = true;
        }
        if (bad || pk === Infinity) { b.fill(0); m.init(); pk = 0; }
        m.pk[o] = pk;
      }
    }
    // saída: bloqueio de DC (~5 Hz) + saturação suave
    const oL = out[0], oR = out[1] || out[0], dc = this.dc, kd = 1 - (TAU * 5) / SR;
    for (let i = 0; i < N; i++) {
      let l = L[i], r = R[i];
      if (!(l === l)) l = 0;
      if (!(r === r)) r = 0;
      const yl = l - dc[0] + kd * dc[1]; dc[0] = l; dc[1] = yl;
      const yr = r - dc[2] + kd * dc[3]; dc[2] = r; dc[3] = yr;
      oL[i] = sc(yl); oR[i] = sc(yr);
    }
    if (this.want) { this.want = false; this.sendViz(); }
    return true;
  }
  // estado visual sob demanda (1 pedido por frame da UI) e só dos módulos visíveis
  sendViz() {
    const v = {}, pm = {}, vis = this.vis;
    const lv = new Float32Array(this.keys.length * 2);
    let j = 0;
    for (const m of this.mods.values()) {
      if (!vis || vis.has(m.id)) { v[m.id] = m.snap(); if (m.pmv) pm[m.id] = m.pmv; }
      for (const o of m.outNames) { lv[j++] = m.pk[o]; lv[j++] = m.outs[o][N - 1]; m.pk[o] = 0; }
    }
    const msg = { t: 'viz', v, lv, pm };
    if (this.keysDirty) { msg.keys = this.keys; this.keysDirty = false; }
    this.port.postMessage(msg, [lv.buffer]);
  }
}

registerProcessor('eter', Engine);
