// ÉTER — definições dos módulos (UI): tamanho no grid, parâmetros, portas, layout e visualização.
// Layout: cada linha é um array de itens:
//   'K:param' knob grande · 'k:param' knob pequeno · 'T:param' toggle · 'D:altura[:largura]' display · {col:[...]} coluna

const TAU = Math.PI * 2;
const MONO = '"Cascadia Mono","Consolas",ui-monospace,monospace';
const NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export const SCALES = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 9, 10],
  [0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 6, 8, 10], [0, 2, 3, 7, 8],
];
export const SCALE_NAMES = ['CROM', 'MAIOR', 'MENOR', 'DÓRICO', 'PENTA', 'PENTA m', 'LÍDIO', 'TONS', 'HIRAJ'];
export const CHORD_NAMES = ['UNÍS', '5ªs', 'MAJ9', 'MIN9', 'SUS', 'CLUST', '4ªs'];

export function noteName(oct) {
  const s = Math.round(oct * 12);
  return NOTE[((s % 12) + 12) % 12] + (4 + Math.floor(s / 12));
}
const fHz = (f) => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1) + 'k' : f >= 100 ? f.toFixed(0) : f >= 10 ? f.toFixed(1) : f.toFixed(2));
const fS = (s) => (s < 1 ? Math.round(s * 1000) + 'ms' : s < 10 ? s.toFixed(2) + 's' : s.toFixed(1) + 's');
const fP = (v) => Math.round(v * 100) + '%';
const fB = (v) => (v > 0 ? '+' : '') + v.toFixed(2);

/* ---------- parâmetros */
const P = (min, max, def, label, o = {}) => ({ min, max, def, label, curve: o.exp ? 'exp' : 'lin', step: o.step || 0, fmt: o.fmt });
const OPT = (opts, def, label) => ({ min: 0, max: opts.length - 1, def, label, curve: 'lin', step: 1, opts });
const TOG = (def, label) => ({ min: 0, max: 1, def, label, toggle: true, step: 1, curve: 'lin' });

const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);
export function normOf(d, v) {
  if (d.curve === 'exp') return clamp01(Math.log(v / d.min) / Math.log(d.max / d.min));
  return clamp01((v - d.min) / (d.max - d.min));
}
export function valOf(d, n) {
  n = clamp01(n);
  let v = d.curve === 'exp' ? d.min * Math.pow(d.max / d.min, n) : d.min + (d.max - d.min) * n;
  if (d.step) v = Math.round((v - d.min) / d.step) * d.step + d.min;
  return +v.toFixed(6);
}
export function fmtParam(d, v) {
  if (d.opts) return d.opts[Math.round(v)] ?? '';
  if (d.fmt) return d.fmt(v);
  return v.toFixed(2);
}

/* ---------- peles */
export const SKINS = {
  cream: { bg: '#ebe4d4', fg: '#2b2925', ac: '#e4572e', scr: '#1b1a18', ink: '#ffb25b', ink2: '#ff6a3d' },
  ink: { bg: '#232836', fg: '#e9e5da', ac: '#7fd6c8', scr: '#0e1118', ink: '#7fd6c8', ink2: '#ff8fa3' },
  mustard: { bg: '#e9b949', fg: '#2b2116', ac: '#2b2116', scr: '#2b2116', ink: '#ffe7a3', ink2: '#ff7a45' },
  teal: { bg: '#2e6e69', fg: '#f2ede1', ac: '#ffd166', scr: '#0f2523', ink: '#ffd166', ink2: '#8ef0dc' },
  coral: { bg: '#ea7357', fg: '#fff6ee', ac: '#2a2a2a', scr: '#2a1714', ink: '#ffe0d1', ink2: '#ffd166' },
  lilac: { bg: '#bdb3e0', fg: '#241f3a', ac: '#ff5f96', scr: '#1d1930', ink: '#d9cbff', ink2: '#ff6fa0' },
  sage: { bg: '#a3b79f', fg: '#1c2a1d', ac: '#f6f2e7', scr: '#162017', ink: '#c9f2a8', ink2: '#fff3c4' },
  steel: { bg: '#8c99a6', fg: '#11161c', ac: '#ffd04f', scr: '#11161c', ink: '#9fe6ff', ink2: '#ffd04f' },
  night: { bg: '#12151b', fg: '#cdd5df', ac: '#6ea8ff', scr: '#07090c', ink: '#6ea8ff', ink2: '#ff9e6e' },
  sand: { bg: '#dbc6a2', fg: '#2d2318', ac: '#2f6db0', scr: '#1d1810', ink: '#9cc8ff', ink2: '#ffb35c' },
  rose: { bg: '#f0c4c4', fg: '#3a1e24', ac: '#3a1e24', scr: '#25141a', ink: '#ffc2d1', ink2: '#ff6b8b' },
  olive: { bg: '#59603f', fg: '#eef0dc', ac: '#f2c14e', scr: '#1c1f12', ink: '#e6f28c', ink2: '#ffb347' },
  sky: { bg: '#9ec9e8', fg: '#10283a', ac: '#10283a', scr: '#0b1a26', ink: '#bfe6ff', ink2: '#ffffff' },
  brown: { bg: '#7a5a44', fg: '#f3e6d6', ac: '#f3b26b', scr: '#1e140e', ink: '#f3b26b', ink2: '#fff1dc' },
  sea: { bg: '#245a7a', fg: '#e8f4fb', ac: '#7ff0e0', scr: '#0a1f2c', ink: '#7ff0e0', ink2: '#ffd08a' },
  plum: { bg: '#5b2f4f', fg: '#f6e4ef', ac: '#ff9ad5', scr: '#1d0f19', ink: '#ff9ad5', ink2: '#ffe29a' },
};

/* ---------- helpers de desenho */
// cache de strings de cor (alfa em centésimos): evita gerar milhares de strings por frame
const RGBA = new Map();
function rgba(hex, a) {
  const q = a <= 0 ? 0 : a >= 1 ? 100 : Math.round(a * 100);
  const key = hex + q;
  let s = RGBA.get(key);
  if (s === undefined) {
    const n = parseInt(hex.slice(1), 16);
    s = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${q / 100})`;
    RGBA.set(key, s);
  }
  return s;
}
function scr(g, W, H, c, fade) {
  g.fillStyle = fade ? rgba(c.scr, fade) : c.scr;
  g.fillRect(0, 0, W, H);
}
function txt(g, s, x, y, col, size = 10, align = 'left', weight = 600) {
  g.font = `${weight} ${size}px ${MONO}`;
  g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
function dot(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function hist(mem, key, v, len) {
  const h = mem[key] || (mem[key] = []);
  h.push(v); while (h.length > len) h.shift();
  return h;
}
function meter(g, x, y, w, h, val, c, segs = 12) {
  const sh = h / segs;
  for (let k = 0; k < segs; k++) {
    const on = val * segs * 1.05 > k;
    const col = k >= segs - 2 ? '#ff5a4f' : k >= segs - 4 ? '#ffd04f' : c.ink;
    g.fillStyle = on ? col : rgba(c.ink, 0.1);
    g.fillRect(x, y + h - (k + 1) * sh + 1, w, sh - 2);
  }
}
function morph(ph, s) {
  const sine = Math.sin(TAU * ph), tri = 1 - 4 * Math.abs(ph - 0.5), saw = 2 * ph - 1, sq = ph < 0.5 ? 1 : -1;
  if (s < 1) return sine + (tri - sine) * s;
  if (s < 2) return tri + (saw - tri) * (s - 1);
  return saw + (sq - saw) * (s - 2);
}

/* ---------- módulos */
const seqParams = {};
const seqDefaults = [0.0, 0.4, 0.2, 0.6, 0.0, 0.8, 0.4, 0.3];
const seqGates = [1, 0, 1, 1, 0, 1, 0, 1];
for (let i = 0; i < 8; i++) {
  seqParams['s' + i] = P(0, 1, seqDefaults[i], String(i + 1), { fmt: fP });
  seqParams['g' + i] = TOG(seqGates[i], '');
}

export const SPECS = {
  CLOCK: {
    title: 'CLOCK', sub: 'tempo', w: 1, h: 2, skin: 'mustard', tex: 'dots', hd: 'bar',
    desc: 'Relógio mestre com 5 divisões',
    params: { bpm: P(20, 240, 84, 'BPM', { step: 1, fmt: (v) => v + '' }), run: TOG(1, 'RUN') },
    ins: ['rst'], outs: ['x4', 'x2', 'x1', 'd2', 'd4'], gates: ['x4', 'x2', 'x1', 'd2', 'd4'],
    labels: { x4: '×4', x2: '×2', x1: '×1', d2: '÷2', d4: '÷4' },
    ui: [['D:56'], ['K:bpm', 'T:run']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      txt(g, String(Math.round(m.params.bpm)), W / 2, 15, c.ink, 18, 'center', 700);
      txt(g, 'BPM', W / 2, 29, rgba(c.ink, 0.5), 8, 'center');
      const b = v.b || 0, s16 = Math.floor(b * 4) % 16, cw = (W - 12) / 8;
      for (let i = 0; i < 16; i++) {
        const x = 6 + (i % 8) * cw + cw / 2, y = H - 17 + Math.floor(i / 8) * 9;
        const on = v.run && i === s16;
        dot(g, x, y, on ? 3.3 : 2.2, on ? c.ink2 : rgba(c.ink, i % 4 === 0 ? 0.45 : 0.18));
      }
    },
  },

  EUCLID: {
    title: 'EUCLID', sub: 'ritmo', w: 2, h: 2, skin: 'coral', tex: 'plain', hd: 'line',
    desc: 'Ritmos euclidianos com probabilidade',
    params: {
      steps: P(1, 16, 8, 'PASSOS', { step: 1, fmt: (v) => v + '' }),
      fill: P(0, 16, 3, 'PULSOS', { step: 1, fmt: (v) => v + '' }),
      rot: P(0, 15, 0, 'ROTAÇÃO', { step: 1, fmt: (v) => v + '' }),
      prob: P(0, 1, 1, 'CHANCE', { fmt: fP }),
    },
    ins: ['clk', 'rst'], outs: ['gate', 'inv'], gates: ['gate', 'inv'],
    ui: [['D:122:122', { col: ['K:fill', 'k:steps'] }, { col: ['K:rot', 'k:prob'] }]],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const n = Math.max(1, m.params.steps | 0), k = Math.min(m.params.fill | 0, n), r = m.params.rot | 0;
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 12;
      if (v.hits !== mem.h) { if (mem.h !== undefined) mem.f = 1; mem.h = v.hits; }
      mem.f = (mem.f || 0) * Math.pow(0.015, dt);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n) * TAU;
        pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R, k > 0 && ((i + r) * k) % n < k]);
      }
      g.fillStyle = rgba(c.ink2, mem.f * 0.85);
      g.beginPath(); g.arc(cx, cy, R * (0.25 + 0.3 * mem.f), 0, TAU); g.fill();
      g.strokeStyle = rgba(c.ink, 0.4); g.lineWidth = 1.2; g.beginPath();
      let first = true;
      for (const p of pts) if (p[2]) { first ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); first = false; }
      g.closePath(); g.stroke();
      pts.forEach((p, i) => {
        dot(g, p[0], p[1], p[2] ? 4.5 : 2.4, p[2] ? c.ink : rgba(c.ink, 0.25));
        if (i === v.step) { g.strokeStyle = c.ink2; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 8, 0, TAU); g.stroke(); }
      });
      txt(g, `${k}/${n}`, cx, cy, rgba(c.ink, 0.8), 11, 'center', 700);
    },
  },

  SEQ: {
    title: 'SEQ-8', sub: 'sequenciador', w: 4, h: 2, skin: 'cream', tex: 'lines', hd: 'tab',
    desc: 'Sequenciador de 8 passos com escala, direção e glide',
    params: {
      ...seqParams,
      len: P(1, 8, 8, 'TAM', { step: 1, fmt: (v) => v + '' }),
      range: P(1, 4, 2, 'OITAVAS', { step: 1, fmt: (v) => v + ' oct' }),
      scale: OPT(SCALE_NAMES, 5, 'ESCALA'),
      dir: OPT(['→', '←', '↔', '?'], 0, 'DIREÇÃO'),
      glide: P(0, 1, 0, 'GLIDE', { fmt: fP }),
    },
    ins: ['clk', 'rst', 'trans'], outs: ['pitch', 'gate'], gates: ['gate'],
    ui: [
      ['D:36'],
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ col: ['k:s' + i, 'T:g' + i] })),
      ['k:len', 'k:range', 'k:scale', 'k:dir', 'k:glide'],
    ],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const L = m.params.len | 0, cw = (W - 4) / 8;
      for (let i = 0; i < 8; i++) {
        const on = m.params['g' + i] > 0.5, cur = i === v.step;
        const h = (H - 8) * (0.12 + 0.88 * m.params['s' + i]);
        g.fillStyle = i >= L ? rgba(c.ink, 0.06) : cur ? c.ink2 : on ? rgba(c.ink, 0.55) : rgba(c.ink, 0.16);
        g.fillRect(2 + i * cw + 3, H - 4 - h, cw - 6, h);
      }
      if (v.n !== undefined) txt(g, noteName(v.n), W - 6, 9, c.ink, 10, 'right', 700);
    },
  },

  TURING: {
    title: 'TURING', sub: 'aleatório em loop', w: 2, h: 2, skin: 'ink', tex: 'grid', hd: 'bar',
    desc: 'Registrador de deslocamento: melodias aleatórias que se repetem',
    params: {
      change: P(0, 1, 0.15, 'MUDANÇA', { fmt: fP }),
      len: P(2, 16, 8, 'TAM', { step: 1, fmt: (v) => v + '' }),
      range: P(1, 4, 1, 'OITAVAS', { step: 1, fmt: (v) => v + ' oct' }),
      scale: OPT(SCALE_NAMES, 5, 'ESCALA'),
    },
    ins: ['clk'], outs: ['cv', 'gate'], gates: ['gate'],
    ui: [['D:104'], ['K:change', 'k:len', 'k:range', 'k:scale']],
    draw(g, W, H, m, v) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const reg = v.reg || 0, L = m.params.len | 0, cw = (W - 16) / 8;
      for (let b = 0; b < 16; b++) {
        const on = (reg >> b) & 1, x = 8 + (b % 8) * cw + cw / 2, y = 10 + Math.floor(b / 8) * 12;
        dot(g, x, y, 3.6, b >= L ? rgba(c.ink, 0.05) : on ? (b === 0 ? c.ink2 : c.ink) : rgba(c.ink, 0.15));
      }
      const h = hist(mem, 'h', v.cv || 0, Math.floor(W - 16));
      const top = 32, bot = H - 6, rg = m.params.range || 1;
      g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
      h.forEach((y, i) => { const yy = bot - (bot - top) * Math.min(1, y / rg); i ? g.lineTo(8 + i, yy) : g.moveTo(8, yy); });
      g.stroke();
      txt(g, noteName(v.cv || 0), W - 8, top + 4, c.ink2, 10, 'right', 700);
    },
  },

  NOISE: {
    title: 'NOISE', sub: 'S&H', w: 1, h: 2, skin: 'steel', tex: 'stripes', hd: 'line',
    desc: 'Ruído branco/rosa/vermelho e sample & hold',
    params: { slew: P(0, 1, 0, 'SLEW', { fmt: fP }) },
    ins: ['clk'], outs: ['white', 'pink', 'red', 'sh'],
    labels: { white: 'WHT', pink: 'PNK', red: 'RED', sh: 'S&H' },
    ui: [['D:62'], ['K:slew']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c, 0.55);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = rgba(c.ink, Math.random() * 0.6);
        g.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6);
      }
      const y = H / 2 - (v.sh || 0) * (H / 2 - 6);
      g.fillStyle = c.ink2; g.fillRect(4, y - 1, W - 8, 2);
      dot(g, W - 8, y, 3.5, c.ink2);
    },
  },

  LFO: {
    title: 'LFO', sub: 'lento', w: 1, h: 2, skin: 'lilac', tex: 'plain', hd: 'tab',
    desc: 'Oscilador lento: senoide, triângulo, rampa, quadrada, S&H + aleatório suave',
    params: {
      rate: P(0.005, 20, 0.12, 'TAXA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      shape: OPT(['SEN', 'TRI', 'RAMPA', 'QUAD', 'S&H'], 0, 'FORMA'),
    },
    ins: ['fm', 'sync'], outs: ['bi', 'uni', 'rnd'],
    labels: { bi: '±', uni: '+', rnd: 'RND' },
    ui: [['D:52'], ['K:rate', 'k:shape']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const h = hist(m.mem, 'h', v.v || 0, W - 26);
      g.strokeStyle = c.ink; g.lineWidth = 1.6; g.beginPath();
      h.forEach((y, i) => { const yy = H / 2 - y * (H / 2 - 6); i ? g.lineTo(4 + i, yy) : g.moveTo(4, yy); });
      g.stroke();
      const r = m.mem.h2 = hist(m.mem, 'h2', v.r || 0, W - 26);
      g.strokeStyle = rgba(c.ink2, 0.5); g.lineWidth = 1; g.beginPath();
      r.forEach((y, i) => { const yy = H / 2 - y * (H / 2 - 6); i ? g.lineTo(4 + i, yy) : g.moveTo(4, yy); });
      g.stroke();
      const val = v.v || 0;
      dot(g, W - 12, H / 2, 4, rgba(val >= 0 ? c.ink : c.ink2, 0.3 + 0.7 * Math.abs(val)));
    },
  },

  ENV: {
    title: 'ENV', sub: 'envelope', w: 1, h: 2, skin: 'sage', tex: 'dots', hd: 'bar',
    desc: 'Envelope AD/ASR com loop (vira LFO lento)',
    params: {
      atk: P(0.001, 20, 0.02, 'ATAQUE', { exp: 1, fmt: fS }),
      rel: P(0.01, 30, 1.6, 'SOLTURA', { exp: 1, fmt: fS }),
      mode: OPT(['AD', 'ASR'], 0, 'MODO'),
      loop: TOG(0, 'LOOP'),
    },
    ins: ['trig'], outs: ['env', 'eoc'], gates: ['eoc'],
    ui: [['D:50'], ['k:atk', 'k:rel'], ['k:mode', 'T:loop']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const wa = Math.log1p(m.params.atk * 8), wr = Math.log1p(m.params.rel * 8), tot = wa + wr || 1;
      const x0 = 5, x1 = W - 5, ax = x0 + (x1 - x0) * (wa / tot), base = H - 6, top = 7;
      g.strokeStyle = rgba(c.ink, 0.8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, base); g.lineTo(ax, top);
      for (let s = 0; s <= 1.0001; s += 0.04) g.lineTo(ax + (x1 - ax) * s, base - (base - top) * Math.exp(-6.9 * s));
      g.stroke();
      const vv = v.v || 0;
      let dx = x0;
      if (v.st === 1) dx = x0 + (ax - x0) * vv;
      else if (vv > 0.0005) dx = ax + (x1 - ax) * Math.min(1, -Math.log(vv) / 6.9);
      const dy = base - (base - top) * vv;
      dot(g, dx, dy, 7, rgba(c.ink2, 0.25)); dot(g, dx, dy, 3.2, c.ink2);
    },
  },

  VCO: {
    title: 'VCO', sub: 'oscilador', w: 2, h: 2, skin: 'teal', tex: 'plain', hd: 'tab',
    desc: 'Oscilador com morph seno→tri→serra→quadrada, FM exponencial, sub',
    params: {
      tune: P(-4, 3, -1, 'AFINAÇÃO', { step: 1 / 12, fmt: noteName }),
      fine: P(-100, 100, 0, 'FINO', { fmt: (v) => Math.round(v) + 'ct' }),
      shape: P(0, 3, 1, 'FORMA', { fmt: (v) => ['SEN', 'TRI', 'SERRA', 'QUAD'][Math.round(v)] }),
      fm: P(0, 1, 0, 'FM', { fmt: fP }),
    },
    ins: ['pitch', 'fm', 'shape'], outs: ['out', 'sine', 'sub'],
    labels: { pitch: 'V/OCT', shape: 'FORM' },
    ui: [['D:66'], ['K:tune', 'K:shape', 'k:fine', 'k:fm']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      g.strokeStyle = rgba(c.ink, 0.12); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      g.strokeStyle = c.ink; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= W; x += 1.5) {
        const y = H / 2 - morph(((x / W) * 2) % 1, m.params.shape) * H * 0.3;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      if (v.f) txt(g, `${fHz(v.f)}Hz  ${noteName(Math.log2(v.f / 261.6256))}`, 6, 9, c.ink2, 9, 'left', 700);
    },
  },

  DRONE: {
    title: 'CHOIR', sub: 'drone 6 vozes', w: 2, h: 2, skin: 'night', tex: 'stripes', hd: 'line',
    desc: 'Seis serras desafinadas em acordes, com deriva lenta: a base de uma paisagem',
    params: {
      tune: P(-3, 1, -2, 'AFINAÇÃO', { step: 1 / 12, fmt: (v) => noteName(v - 1) }),
      chord: OPT(CHORD_NAMES, 3, 'ACORDE'),
      detune: P(0, 1, 0.35, 'DESAF', { fmt: fP }),
      drift: P(0, 1, 0.5, 'DERIVA', { fmt: fP }),
      tone: P(0, 1, 0.4, 'TOM', { fmt: fP }),
    },
    ins: ['pitch'], outs: ['L', 'R'],
    labels: { pitch: 'V/OCT' },
    ui: [['D:66'], ['K:tune', 'K:chord', 'k:detune', 'k:drift', 'k:tone']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c, 0.22);
      const cs = v.c || [0, 0, 0, 0, 0, 0];
      mem.a = mem.a || [0, 1, 2, 3, 4, 5];
      const cx = W / 2, cy = H / 2;
      for (let i = 0; i < 6; i++) {
        mem.a[i] += dt * 0.7 * Math.pow(2, cs[i] / 1200) * (i % 2 ? -1 : 1);
        const k = 0.35 + i * 0.12, x = cx + Math.cos(mem.a[i]) * W * 0.42 * k, y = cy + Math.sin(mem.a[i]) * H * 0.42 * k;
        dot(g, x, y, 2.4, i % 2 ? c.ink2 : c.ink);
      }
    },
  },

  VCF: {
    title: 'VCF', sub: 'filtro', w: 1, h: 2, skin: 'sand', tex: 'plain', hd: 'bar',
    desc: 'Filtro state-variable LP→BP→HP com ressonância',
    params: {
      cut: P(20, 18000, 900, 'CORTE', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      res: P(0, 1, 0.3, 'RES', { fmt: fP }),
      mode: P(0, 2, 0, 'MODO', { fmt: (v) => (v < 0.5 ? 'LP' : v < 1.5 ? 'BP' : 'HP') }),
      amt: P(-1, 1, 0.5, 'CV', { fmt: fB }),
    },
    ins: ['in', 'cv'], outs: ['out'],
    ui: [['D:46'], ['K:cut'], ['k:res', 'k:mode', 'k:amt']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const fc = v.fc || m.params.cut, k = 2 - 1.96 * m.params.res, md = m.params.mode;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) {
        const f = 20 * Math.pow(2, (x / W) * 10), r = f / fc;
        const den = Math.sqrt((1 - r * r) ** 2 + (k * r) ** 2);
        const lp = 1 / den, bp = r / den, hp = (r * r) / den;
        const mag = md < 1 ? lp + (bp - lp) * md : bp + (hp - bp) * (md - 1);
        const db = 20 * Math.log10(mag + 1e-6);
        g.lineTo(x, Math.min(H, Math.max(2, H * 0.45 - db * (H / 60))));
      }
      g.lineTo(W, H); g.closePath();
      g.fillStyle = rgba(c.ink, 0.25); g.fill();
      g.strokeStyle = c.ink; g.lineWidth = 1.4; g.stroke();
      const xc = (Math.log2(fc / 20) / 10) * W;
      g.fillStyle = c.ink2; g.fillRect(xc - 0.75, 0, 1.5, H);
    },
  },

  VCA: {
    title: 'VCA', sub: '', w: 1, h: 1, skin: 'rose', tex: 'dots', hd: 'tab',
    desc: 'Amplificador controlado por tensão',
    params: { gain: P(0, 1, 0.8, 'GANHO', { fmt: fP }) },
    ins: ['in', 'cv'], outs: ['out'],
    ui: [['K:gain']],
  },

  LPG: {
    title: 'LPG', sub: 'vactrol', w: 1, h: 2, skin: 'olive', tex: 'plain', hd: 'line',
    desc: 'Low pass gate com vactrol: o "ping" orgânico estilo bongô',
    params: {
      decay: P(0.05, 4, 0.7, 'DECAY', { exp: 1, fmt: fS }),
      level: P(0, 1, 0, 'ABERTO', { fmt: fP }),
      res: P(0, 1, 0.25, 'RES', { fmt: fP }),
      mode: OPT(['LP', 'AMBOS', 'VCA'], 1, 'MODO'),
    },
    ins: ['in', 'ping'], outs: ['out'],
    ui: [['D:52'], ['K:decay', 'k:level'], ['k:res', 'k:mode']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const vv = v.v || 0, cx = W / 2, cy = H / 2;
      dot(g, cx, cy, W * 0.36, rgba('#ff9a3c', 0.5 * vv));
      g.strokeStyle = rgba(c.ink, 0.45); g.lineWidth = 1.2;
      g.beginPath(); g.roundRect(cx - 26, cy - 9, 52, 18, 9); g.stroke();
      dot(g, cx - 12, cy, 5, rgba('#ffc878', 0.15 + 0.85 * vv));
      g.strokeStyle = rgba(c.ink, 0.35 + 0.5 * vv); g.beginPath();
      for (let i = 0; i <= 12; i++) { const x = cx + 2 + i * 1.6, y = cy + (i % 2 ? -4 : 4); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      const h = hist(m.mem, 'h', vv, W);
      g.strokeStyle = rgba(c.ink2, 0.5); g.beginPath();
      h.forEach((y, i) => { const yy = H - 2 - y * 10; i ? g.lineTo(i, yy) : g.moveTo(0, yy); });
      g.stroke();
    },
  },

  MIX: {
    title: 'MIX', sub: '4 → estéreo', w: 2, h: 2, skin: 'cream', tex: 'grid', hd: 'bar',
    desc: 'Mixer de 4 canais com pan e saída estéreo',
    params: {
      l1: P(0, 1, 0.75, 'N1', { fmt: fP }), l2: P(0, 1, 0.75, 'N2', { fmt: fP }),
      l3: P(0, 1, 0.75, 'N3', { fmt: fP }), l4: P(0, 1, 0.75, 'N4', { fmt: fP }),
      p1: P(-1, 1, 0, 'PAN', { fmt: fB }), p2: P(-1, 1, 0, 'PAN', { fmt: fB }),
      p3: P(-1, 1, 0, 'PAN', { fmt: fB }), p4: P(-1, 1, 0, 'PAN', { fmt: fB }),
      master: P(0, 1.5, 1, 'MASTER', { fmt: fP }),
    },
    ins: ['i1', 'i2', 'i3', 'i4'], outs: ['L', 'R'],
    labels: { i1: '1', i2: '2', i3: '3', i4: '4' },
    ui: [['D:40'], [{ col: ['k:l1', 'k:p1'] }, { col: ['k:l2', 'k:p2'] }, { col: ['k:l3', 'k:p3'] }, { col: ['k:l4', 'k:p4'] }, 'K:master']],
    draw(g, W, H, m, v) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.s = mem.s || [0, 0, 0, 0, 0, 0];
      const vals = [...(v.lv || [0, 0, 0, 0]), v.L || 0, v.R || 0];
      const cw = (W - 16) / 7;
      vals.forEach((x, i) => {
        mem.s[i] = Math.max(x, mem.s[i] * 0.9);
        meter(g, 8 + (i < 4 ? i : i + 0.5) * cw + cw * 0.2, 4, cw * 0.6, H - 8, Math.min(1, mem.s[i]), c, 10);
      });
    },
  },

  DELAY: {
    title: 'ECHO', sub: 'delay de fita', w: 2, h: 2, skin: 'lilac', tex: 'lines', hd: 'bar',
    desc: 'Delay estéreo de fita: wow/flutter, ping-pong, sync por clock, auto-oscila',
    params: {
      time: P(0.02, 3, 0.45, 'TEMPO', { exp: 1, fmt: fS }),
      fb: P(0, 1.1, 0.55, 'FEEDBACK', { fmt: fP }),
      mix: P(0, 1, 0.4, 'MIX', { fmt: fP }),
      tone: P(0, 1, 0.55, 'TOM', { fmt: fP }),
      wow: P(0, 1, 0.25, 'WOW', { fmt: fP }),
      spread: P(0, 1, 0.6, 'PINGPONG', { fmt: fP }),
      div: OPT(['1/4', '1/3', '1/2', '3/4', '1', '3/2', '2'], 4, 'DIV CLK'),
    },
    ins: ['inL', 'inR', 'time', 'clk'], outs: ['L', 'R'],
    labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:62'], ['K:time', 'K:fb', 'K:mix'], ['k:tone', 'k:wow', 'k:spread', 'k:div']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.r = mem.r || [];
      if (v.taps !== mem.tp) { if (mem.tp !== undefined) mem.r.push({ r: 2, a: Math.min(1, (v.amp || 0) * 2 + 0.08) }); mem.tp = v.taps; }
      const cx = W * 0.27, cy = H / 2;
      mem.r = mem.r.filter((q) => (q.a -= dt * 0.45) > 0.01);
      for (const q of mem.r) {
        q.r += dt * 55;
        g.strokeStyle = rgba(c.ink, q.a); g.lineWidth = 1.5;
        g.beginPath(); g.arc(cx, cy, q.r, 0, TAU); g.stroke();
      }
      dot(g, cx, cy, 3 + (v.amp || 0) * 6, c.ink2);
      const fb = Math.min(1, m.params.fb), x0 = W * 0.56, bw = (W * 0.4) / 8;
      for (let j = 0; j < 8; j++) {
        const h = (H - 22) * Math.pow(fb, j);
        g.fillStyle = rgba(c.ink, 0.25 + 0.6 * Math.pow(fb, j));
        g.fillRect(x0 + j * bw, H - 6 - h, bw - 3, h);
      }
      txt(g, fS(v.t || m.params.time), W - 6, 9, c.ink2, 10, 'right', 700);
    },
  },

  REVERB: {
    title: 'CATEDRAL', sub: 'reverb FDN + shimmer', w: 3, h: 2, skin: 'ink', tex: 'dots', hd: 'tab',
    desc: 'Reverb gigante de 8 linhas com shimmer (+1 oitava) e congelamento infinito',
    params: {
      size: P(0, 1, 0.75, 'TAMANHO', { fmt: fP }),
      decay: P(0.5, 60, 10, 'DECAY', { exp: 1, fmt: fS }),
      damp: P(0, 1, 0.4, 'ABAFAR', { fmt: fP }),
      shimmer: P(0, 1, 0.3, 'SHIMMER', { fmt: fP }),
      mod: P(0, 1, 0.45, 'MOD', { fmt: fP }),
      mix: P(0, 1, 0.5, 'MIX', { fmt: fP }),
      freeze: TOG(0, 'FREEZE'),
    },
    ins: ['inL', 'inR', 'freeze'], outs: ['L', 'R'],
    labels: { inL: 'IN L', inR: 'IN R', freeze: 'FRZ' },
    ui: [['D:112'], ['K:size', 'K:decay', 'k:damp', 'k:shimmer', 'k:mod', 'K:mix', 'T:freeze']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c, 0.25);
      const ps = mem.p || (mem.p = []);
      const fz = !!v.fz, inl = v.inp || 0, sh = m.params.shimmer, sz = m.params.size;
      const n = Math.min(14, Math.floor(inl * 40 + (Math.random() < inl * 20 ? 1 : 0)));
      for (let i = 0; i < n && ps.length < 900; i++) {
        const a = Math.random() * TAU, sp = (10 + Math.random() * 40) * (0.4 + sz);
        const up = Math.random() < sh * 0.6;
        ps.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * sp, vy: up ? -20 - Math.random() * 30 : Math.sin(a) * sp * 0.6, l: 1, up });
      }
      const dec = 1 / (0.4 + m.params.decay * 0.35);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        if (!fz) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; p.l -= dec * dt; }
        else { p.x += Math.sin(t * 2 + i) * 0.1; }
        if (p.l <= 0 || p.x < 0 || p.x > W || p.y < 0 || p.y > H) { ps.splice(i, 1); continue; }
        g.fillStyle = fz ? `rgba(170,225,255,${p.l})` : rgba(p.up ? c.ink2 : c.ink, p.l);
        g.fillRect(p.x, p.y, 2, 2);
      }
      g.strokeStyle = rgba(c.ink, 0.12); g.lineWidth = 1;
      g.beginPath(); g.ellipse(W / 2, H / 2, W * (0.12 + 0.33 * sz), H * (0.12 + 0.33 * sz), 0, 0, TAU); g.stroke();
      const o = v.out || 0;
      g.fillStyle = rgba(c.ink, 0.6); g.fillRect(6, H - 6, (W - 12) * Math.min(1, o * 2), 2);
      if (fz) txt(g, '❄ FREEZE', W - 8, 10, '#aae1ff', 10, 'right', 700);
    },
  },

  GRAIN: {
    title: 'NÉVOA', sub: 'granular', w: 3, h: 2, skin: 'rose', tex: 'lines', hd: 'bar',
    desc: 'Processador granular: espalha o som em nuvens de grãos (6s de buffer)',
    params: {
      pos: P(0, 1, 0.2, 'POSIÇÃO', { fmt: fP }),
      size: P(0.02, 1, 0.2, 'GRÃO', { exp: 1, fmt: fS }),
      dens: P(0.5, 80, 10, 'DENSID', { exp: 1, fmt: (v) => v.toFixed(1) + '/s' }),
      pitch: P(-24, 24, 0, 'PITCH', { step: 1, fmt: (v) => (v > 0 ? '+' : '') + v + 'st' }),
      spray: P(0, 1, 0.35, 'SPRAY', { fmt: fP }),
      rev: P(0, 1, 0.25, 'REVERSO', { fmt: fP }),
      spread: P(0, 1, 0.8, 'ESTÉREO', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
      freeze: TOG(0, 'FREEZE'),
    },
    ins: ['in', 'pitch', 'pos', 'trig', 'freeze'], outs: ['L', 'R'],
    labels: { freeze: 'FRZ' },
    ui: [['D:74'], ['K:pos', 'K:size', 'K:dens', 'K:pitch', 'T:freeze'], ['k:spray', 'k:rev', 'k:spread', 'k:mix']],
    draw(g, W, H, m, v) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      if (v.env) mem.env = v.env;
      const env = mem.env || [], bw = W / 64;
      env.forEach((e, i) => {
        const h = Math.min(1, e * 1.4) * H * 0.42;
        g.fillStyle = rgba(c.ink, 0.28); g.fillRect(i * bw, H / 2 - h, bw - 1, h * 2);
      });
      const pos = m.params.pos, sp = m.params.spray;
      const xr = W * (1 - 0.03 - pos * 0.9), xl = Math.max(0, xr - (sp / 6) * W);
      g.fillStyle = rgba(c.ink2, 0.12); g.fillRect(xl, 0, Math.max(2, xr - xl), H);
      for (const q of v.g || []) dot(g, q[0] * W, H / 2 - q[2] * H * 0.38, 1.8 + q[1] * 4.5, rgba(c.ink2, 0.25 + 0.75 * q[1]));
      if (v.fz) txt(g, '❄ FREEZE', W - 8, 10, '#aae1ff', 10, 'right', 700);
      else { g.fillStyle = c.ink; g.fillRect(W - 2, 0, 2, H); }
    },
  },

  SCOPE: {
    title: 'SCOPE', sub: 'osciloscópio', w: 2, h: 2, skin: 'night', tex: 'grid', hd: 'tab',
    desc: 'Osciloscópio de 2 canais com modo XY (Lissajous)',
    params: {
      time: P(0, 1, 0.25, 'TEMPO', { fmt: fP }),
      gain: P(0.1, 4, 1, 'GANHO', { exp: 1, fmt: (v) => '×' + v.toFixed(1) }),
      xy: TOG(0, 'XY'),
    },
    ins: ['a', 'b'], outs: [],
    labels: { a: 'A', b: 'B' },
    ui: [['D:136'], ['k:time', 'k:gain', 'T:xy']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      g.strokeStyle = rgba(c.ink, 0.08); g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        g.beginPath(); g.moveTo((W * i) / 4, 0); g.lineTo((W * i) / 4, H); g.stroke();
        g.beginPath(); g.moveTo(0, (H * i) / 4); g.lineTo(W, (H * i) / 4); g.stroke();
      }
      const A = v.a, B = v.b; if (!A) return;
      const k = m.params.gain;
      if (m.params.xy > 0.5) {
        g.strokeStyle = rgba(c.ink, 0.85); g.lineWidth = 1.2; g.beginPath();
        for (let i = 0; i < A.length; i++) {
          const x = W / 2 + A[i] * W * 0.42 * k, y = H / 2 - B[i] * H * 0.42 * k;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke(); return;
      }
      let s = 0;
      for (let j = 1; j < 256; j++) if (A[j - 1] <= 0 && A[j] > 0) { s = j; break; }
      const line = (arr, col) => {
        g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
        for (let i = 0; i < 256; i++) {
          const x = (i / 255) * W, y = H / 2 - arr[s + i] * H * 0.42 * k;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      };
      line(B, rgba(c.ink2, 0.8)); line(A, c.ink);
    },
  },

  OUTPUT: {
    title: 'SAÍDA', sub: 'ferrofluido', w: 2, h: 2, skin: 'steel', tex: 'plain', hd: 'bar',
    desc: 'Saída estéreo com medidor de ferrofluido',
    params: { vol: P(0, 1, 0.7, 'VOLUME', { fmt: fP }) },
    ins: ['L', 'R'], outs: [],
    ui: [['D:126'], ['K:vol']],
    draw(g, W, H, m, v, t) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const lvl = Math.max(v.l || 0, v.r || 0);
      mem.s = mem.s || 0; mem.s += (lvl - mem.s) * (lvl > mem.s ? 0.45 : 0.05);
      mem.vl = Math.max(v.l || 0, (mem.vl || 0) * 0.9); mem.vr = Math.max(v.r || 0, (mem.vr || 0) * 0.9);
      meter(g, 7, 8, 8, H - 16, Math.min(1, mem.vl), c, 14);
      meter(g, W - 15, 8, 8, H - 16, Math.min(1, mem.vr), c, 14);
      const L = Math.min(1.3, Math.sqrt(mem.s) * 1.5), cx = W / 2, cy = H * 0.5;
      g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, 50, 0, TAU); g.stroke();
      g.beginPath(); g.arc(cx, cy, 38, 0, TAU); g.stroke();
      // ferrofluido: espinhos de Rosensweig
      const n = 22, R0 = 22 + 3 * L + Math.sin(t * 5.3) * 0.6;
      const rot = t * 0.12;
      g.save(); g.translate(cx, cy);
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * TAU, da = Math.PI / n;
        const nz = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 2.1) * Math.sin(t * 1.7 + i * 1.3);
        const h = L * (6 + 28 * nz) + 1.5;
        const v0 = [Math.cos(a - da) * R0, Math.sin(a - da) * R0];
        const tip = [Math.cos(a) * (R0 + h), Math.sin(a) * (R0 + h)];
        const v1 = [Math.cos(a + da) * R0, Math.sin(a + da) * R0];
        const c0 = [Math.cos(a - da * 0.25) * (R0 + 2), Math.sin(a - da * 0.25) * (R0 + 2)];
        const c1 = [Math.cos(a + da * 0.25) * (R0 + 2), Math.sin(a + da * 0.25) * (R0 + 2)];
        if (i === 0) g.moveTo(v0[0], v0[1]); else g.lineTo(v0[0], v0[1]);
        g.quadraticCurveTo(c0[0], c0[1], tip[0], tip[1]);
        g.quadraticCurveTo(c1[0], c1[1], v1[0], v1[1]);
      }
      g.closePath();
      g.fillStyle = '#20242c'; g.fill();
      g.strokeStyle = rgba(c.ink, 0.25 + 0.5 * Math.min(1, L)); g.lineWidth = 1.2; g.stroke();
      g.restore();
    },
  },

  QUANT: {
    title: 'QUANT', sub: '', w: 1, h: 1, skin: 'sage', tex: 'plain', hd: 'line',
    desc: 'Quantizador: prende qualquer CV às notas de uma escala',
    params: { scale: OPT(SCALE_NAMES, 4, 'ESCALA') },
    ins: ['in'], outs: ['out', 'trig'], gates: ['trig'],
    ui: [['D:40:56', 'k:scale']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const sc = SCALES[m.params.scale | 0] || SCALES[0];
      const n = (((Math.round((v.n || 0) * 12)) % 12) + 12) % 12;
      const kw = W / 7, wk = [0, 2, 4, 5, 7, 9, 11], bk = [1, 3, -1, 6, 8, 10];
      wk.forEach((s, i) => {
        g.fillStyle = s === n ? c.ink2 : sc.includes(s) ? rgba(c.ink, 0.75) : rgba(c.ink, 0.18);
        g.fillRect(i * kw + 0.5, 3, kw - 1, H - 6);
      });
      bk.forEach((s, i) => {
        if (s < 0) return;
        g.fillStyle = s === n ? c.ink2 : sc.includes(s) ? rgba(c.ink, 0.5) : c.scr;
        g.fillRect((i + 1) * kw - kw * 0.3, 3, kw * 0.6, (H - 6) * 0.58);
      });
    },
  },

  ATTEN: {
    title: 'ATN', sub: '', w: 1, h: 1, skin: 'coral', tex: 'stripes', hd: 'tab',
    desc: 'Atenuversor + offset (sem entrada vira fonte de tensão)',
    params: { amt: P(-1, 1, 1, 'NÍVEL', { fmt: fB }), off: P(-1, 1, 0, 'OFFSET', { fmt: fB }) },
    ins: ['in'], outs: ['out'],
    ui: [['k:amt', 'k:off']],
  },
};

/* ---------- módulos v2 */
Object.assign(SPECS, {
  SLEW: {
    title: 'SLEW', sub: '', w: 1, h: 1, skin: 'sea', tex: 'dots', hd: 'tab',
    desc: 'Limitador de inclinação: suaviza degraus de CV, faz portamento',
    params: { rise: P(0.001, 10, 0.2, 'SOBE', { exp: 1, fmt: fS }), fall: P(0.001, 10, 0.5, 'DESCE', { exp: 1, fmt: fS }) },
    ins: ['in'], outs: ['out'],
    ui: [['k:rise', 'k:fall']],
  },

  FOLD: {
    title: 'DOBRA', sub: 'wavefolder', w: 1, h: 2, skin: 'mustard', tex: 'lines', hd: 'line',
    desc: 'Wavefolder: dobra a onda sobre si mesma, harmônicos metálicos',
    params: { fold: P(0, 1, 0.3, 'DOBRAS', { fmt: fP }), sym: P(-1, 1, 0, 'SIMETRIA', { fmt: fB }) },
    ins: ['in', 'cv'], outs: ['out'],
    ui: [['D:64'], ['K:fold'], ['k:sym']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const gn = 1 + m.params.fold * 9, sym = m.params.sym;
      const f = (x) => { let t = x * gn + sym; t = t * 0.25 + 0.25; t -= Math.floor(t); return 1 - 4 * Math.abs(t - 0.5); };
      g.strokeStyle = rgba(c.ink, 0.15); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
      g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= W; i++) { const x = (i / W) * 2 - 1, y = H / 2 - f(x) * (H / 2 - 5); i ? g.lineTo(i, y) : g.moveTo(i, y); }
      g.stroke();
      const xi = Math.max(-1, Math.min(1, v.x || 0));
      dot(g, ((xi + 1) / 2) * W, H / 2 - f(xi) * (H / 2 - 5), 3.5, c.ink2);
    },
  },

  RING: {
    title: 'RING', sub: '', w: 1, h: 1, skin: 'night', tex: 'grid', hd: 'bar',
    desc: 'Modulador em anel: A × B (sem B usa oscilador interno)',
    params: { mix: P(0, 1, 1, 'MIX', { fmt: fP }), freq: P(20, 2000, 220, 'FREQ', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }) },
    ins: ['a', 'b'], outs: ['out'],
    labels: { a: 'A', b: 'B' },
    ui: [['k:mix', 'k:freq']],
  },

  ENSEMBLE: {
    title: 'ENSEMBLE', sub: 'chorus estéreo', w: 2, h: 2, skin: 'sage', tex: 'stripes', hd: 'bar',
    desc: 'Chorus de 3 vozes estilo string machine: alarga e faz brilhar',
    params: {
      rate: P(0.05, 5, 0.4, 'TAXA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      depth: P(0, 1, 0.5, 'PROFUND', { fmt: fP }),
      mix: P(0, 1, 0.5, 'MIX', { fmt: fP }),
      spread: P(0, 1, 0.7, 'ABERTURA', { fmt: fP }),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'],
    labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:84'], ['K:rate', 'K:depth', 'K:mix', 'k:spread']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.ph = (mem.ph || 0) + dt * m.params.rate;
      const d = m.params.depth;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = rgba(k === 1 ? c.ink2 : c.ink, 0.85 - k * 0.2); g.lineWidth = 1.6; g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const y = H / 2 + Math.sin((x / W) * TAU * 1.5 + TAU * (mem.ph + k / 3)) * (H * 0.36) * (0.2 + 0.8 * d) * (1 - k * 0.12);
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
    },
  },

  RESON: {
    title: 'RESSOA', sub: 'ressonador modal', w: 2, h: 2, skin: 'sand', tex: 'grid', hd: 'tab',
    desc: 'Banco de 6 ressonadores: sinos, cordas e metais a partir de pings ou de qualquer som',
    params: {
      tune: P(-3, 2, -1, 'AFINAÇÃO', { step: 1 / 12, fmt: noteName }),
      struct: P(0, 1, 0.3, 'ESTRUTURA', { fmt: (v) => (v < 0.15 ? 'CORDA' : v > 0.85 ? 'SINO' : fP(v)) }),
      decay: P(0, 1, 0.6, 'DECAY', { fmt: fP }),
      bright: P(0, 1, 0.5, 'BRILHO', { fmt: fP }),
      spread: P(0, 1, 0.7, 'ESTÉREO', { fmt: fP }),
    },
    ins: ['in', 'trig', 'pitch'], outs: ['L', 'R'],
    labels: { pitch: 'V/OCT' },
    ui: [['D:70'], ['K:tune', 'K:struct', 'K:decay', 'k:bright', 'k:spread']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.e = mem.e || [0, 0, 0, 0, 0, 0];
      if (v.hits !== mem.h) { if (mem.h !== undefined) mem.f = 1; mem.h = v.hits; }
      mem.f = (mem.f || 0) * Math.pow(0.01, dt);
      if (mem.f > 0.02) { g.fillStyle = rgba(c.ink2, mem.f * 0.25); g.fillRect(0, 0, W, H); }
      const H2 = [1, 2, 3, 4, 5, 6], B2 = [1, 2.756, 5.404, 8.933, 13.345, 18.64], s = m.params.struct;
      const en = v.en || [];
      for (let j = 0; j < 6; j++) {
        mem.e[j] = Math.max(Math.min(1, (en[j] || 0) * 3), mem.e[j] * 0.92);
        const r = H2[j] + (B2[j] - H2[j]) * s, x = 8 + (Math.log2(r) / Math.log2(19)) * (W - 16);
        const h = 4 + mem.e[j] * (H - 12);
        g.fillStyle = rgba(c.ink, 0.25); g.fillRect(x - 0.5, 4, 1, H - 8);
        g.fillStyle = j === 0 ? c.ink2 : c.ink; g.fillRect(x - 3, H - 4 - h, 6, h);
        dot(g, x, H - 4 - h, 3 + mem.e[j] * 3, rgba(c.ink2, 0.3 + 0.7 * mem.e[j]));
      }
    },
  },

  GOTAS: {
    title: 'GOTAS', sub: 'chuva de notas', w: 2, h: 2, skin: 'sky', tex: 'dots', hd: 'bar',
    desc: 'Gerador de gotas: pings senoidais aleatórios numa escala, com saídas de gate e CV',
    params: {
      dens: P(0.1, 20, 2, 'DENSID', { exp: 1, fmt: (v) => v.toFixed(1) + '/s' }),
      decay: P(0.05, 4, 1.2, 'DECAY', { exp: 1, fmt: fS }),
      range: P(1, 4, 2, 'OITAVAS', { step: 1, fmt: (v) => v + ' oct' }),
      scale: OPT(SCALE_NAMES, 4, 'ESCALA'),
      tune: P(-2, 2, 0, 'AFIN', { step: 1 / 12, fmt: noteName }),
      spread: P(0, 1, 0.8, 'ESTÉR', { fmt: fP }),
    },
    ins: ['trig', 'pitch'], outs: ['L', 'R', 'gate', 'cv'], gates: ['gate'],
    labels: { pitch: 'V/OCT' },
    ui: [['D:72'], ['K:dens', 'K:decay', 'k:range', 'k:scale', 'k:tune', 'k:spread']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c, 0.5);
      const rp = mem.r || (mem.r = []);
      for (const e of v.ev || []) {
        const x = ((e[0] + 1) / 2) * (W - 20) + 10, y = H - 8 - Math.min(1, e[1]) * (H - 18);
        rp.push({ x, y, r: 1, a: 1, f: 1 });
      }
      v.ev = [];
      for (let i = rp.length - 1; i >= 0; i--) {
        const q = rp[i];
        q.r += dt * 26; q.a -= dt * 0.7; q.f -= dt * 6;
        if (q.a <= 0) { rp.splice(i, 1); continue; }
        if (q.f > 0) { g.fillStyle = rgba(c.ink2, q.f); g.fillRect(q.x - 0.75, q.y - 20 * q.f - 4, 1.5, 20 * q.f); }
        g.strokeStyle = rgba(c.ink, q.a); g.lineWidth = 1.3;
        g.beginPath(); g.ellipse(q.x, q.y, q.r, q.r * 0.35, 0, 0, TAU); g.stroke();
      }
    },
  },

  MOEDA: {
    title: 'MOEDA', sub: '', w: 1, h: 1, skin: 'mustard', tex: 'dots', hd: 'bar',
    desc: 'Portão de Bernoulli: cada gatilho vai para A ou B, no cara ou coroa',
    params: { prob: P(0, 1, 0.5, 'CHANCE A', { fmt: fP }) },
    ins: ['trig'], outs: ['a', 'b'], gates: ['a', 'b'],
    labels: { a: 'A', b: 'B' },
    ui: [['D:34:34', 'K:prob']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      if (v.flips !== mem.fl) { if (mem.fl !== undefined) mem.an = 1; mem.fl = v.flips; }
      mem.an = Math.max(0, (mem.an || 0) - dt * 4);
      const sx = Math.abs(Math.cos(mem.an * Math.PI * 3));
      g.save(); g.translate(W / 2, H / 2); g.scale(Math.max(0.08, sx), 1);
      dot(g, 0, 0, W / 2 - 3, v.side ? c.ink2 : c.ink);
      g.restore();
      if (sx > 0.5) txt(g, v.side ? 'B' : 'A', W / 2, H / 2 + 1, c.scr, 13, 'center', 800);
    },
  },

  POEIRA: {
    title: 'POEIRA', sub: 'lo-fi', w: 1, h: 2, skin: 'brown', tex: 'lines', hd: 'tab',
    desc: 'Vinil e fita velha: crackle, chiado, calor e bitcrush (funciona sem entrada)',
    params: {
      crackle: P(0, 1, 0.35, 'CRACKLE', { fmt: fP }),
      hiss: P(0, 1, 0.2, 'CHIADO', { fmt: fP }),
      warm: P(0, 1, 0.4, 'CALOR', { fmt: fP }),
      crush: P(0, 1, 0, 'CRUSH', { fmt: fP }),
    },
    ins: ['in'], outs: ['out'],
    ui: [['D:58'], ['k:crackle', 'k:hiss'], ['k:warm', 'k:crush']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const cx = W / 2, cy = H / 2, R = H / 2 - 3;
      mem.rot = (mem.rot || 0) + dt * 3.49;
      dot(g, cx, cy, R, '#0d0a08');
      g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
      for (let r = R * 0.45; r < R; r += 3) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy, R * 0.8, mem.rot, mem.rot + 0.6); g.stroke();
      dot(g, cx, cy, R * 0.32, c.ink);
      dot(g, cx, cy, 2, c.scr);
      const sp = mem.sp || (mem.sp = []);
      if (v.pops !== mem.pp) {
        if (mem.pp !== undefined) for (let i = 0; i < Math.min(4, v.pops - mem.pp); i++) {
          const a = Math.random() * TAU, r = R * (0.45 + Math.random() * 0.5);
          sp.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, l: 1 });
        }
        mem.pp = v.pops;
      }
      for (let i = sp.length - 1; i >= 0; i--) {
        const q = sp[i]; q.l -= dt * 5;
        if (q.l <= 0) { sp.splice(i, 1); continue; }
        dot(g, q.x, q.y, 1 + q.l * 2, rgba(c.ink2, q.l));
      }
      if (m.params.crush > 0.01) {
        g.fillStyle = rgba(c.ink, 0.15 * m.params.crush);
        const s = 2 + Math.round(m.params.crush * 6);
        for (let x = 0; x < W; x += s * 2) g.fillRect(x, 0, s, H);
      }
    },
  },

  MARE: {
    title: 'MARÉ', sub: '4 fases', w: 1, h: 2, skin: 'plum', tex: 'plain', hd: 'bar',
    desc: 'LFO em quadratura: 4 saídas defasadas 90°, para movimentos circulares',
    params: {
      rate: P(0.005, 10, 0.08, 'TAXA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      shape: P(0, 1, 0, 'FORMA', { fmt: (v) => (v < 0.1 ? 'SEN' : v > 0.9 ? 'TRI' : fP(v)) }),
    },
    ins: ['fm', 'sync'], outs: ['p0', 'p90', 'p180', 'p270'],
    labels: { p0: '0°', p90: '90°', p180: '180°', p270: '270°' },
    ui: [['D:62'], ['K:rate', 'k:shape']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin; scr(g, W, H, c, 0.35);
      const cx = W / 2, cy = H / 2, R = H / 2 - 7, ph = v.ph || 0;
      g.strokeStyle = rgba(c.ink, 0.2); g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      for (let k = 0; k < 4; k++) {
        const a = TAU * ph + (k * Math.PI) / 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        if (k === 0) { g.strokeStyle = rgba(c.ink, 0.6); g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); }
        dot(g, x, y, k === 0 ? 4 : 2.8, k === 0 ? c.ink2 : rgba(c.ink, 0.9 - k * 0.15));
      }
    },
  },
});

/* ================================================================== módulos v3 */
const fDb = (v) => (v > 0 ? '+' : '') + v.toFixed(1) + 'dB';
const fI = (v) => String(Math.round(v));
const SR_UI = 48000;
function bqMag(type, f0, q, db, f) {
  const A = Math.pow(10, db / 40), w = (TAU * Math.min(f0, SR_UI * 0.45)) / SR_UI, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 0) { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
  else if (type === 1) { const s = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 - (A - 1) * cs + s); b1 = 2 * A * (A - 1 - (A + 1) * cs); b2 = A * (A + 1 - (A - 1) * cs - s); a0 = A + 1 + (A - 1) * cs + s; a1 = -2 * (A - 1 + (A + 1) * cs); a2 = A + 1 + (A - 1) * cs - s; }
  else if (type === 2) { const s = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * cs + s); b1 = -2 * A * (A - 1 + (A + 1) * cs); b2 = A * (A + 1 + (A - 1) * cs - s); a0 = A + 1 - (A - 1) * cs + s; a1 = 2 * (A - 1 - (A + 1) * cs); a2 = A + 1 - (A - 1) * cs - s; }
  else { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  const W = (TAU * f) / SR_UI, c1 = Math.cos(W), s1 = Math.sin(W), c2 = Math.cos(2 * W), s2 = Math.sin(2 * W);
  const nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2), dr = a0 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2);
  return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di));
}
function flash(mem, key, val, dt, rate = 0.02) {
  if (val !== mem['_' + key]) { if (mem['_' + key] !== undefined) mem[key] = 1; mem['_' + key] = val; }
  mem[key] = (mem[key] || 0) * Math.pow(rate, dt);
  return mem[key];
}
function hitRing(g, W, H, c, f, label) {
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 6;
  g.strokeStyle = rgba(c.ink, 0.25); g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
  dot(g, cx, cy, R * (0.25 + 0.6 * f), rgba(c.ink2, 0.2 + 0.8 * f));
  if (label) txt(g, label, 6, 9, rgba(c.ink, 0.7), 9, 'left', 700);
}

// padrões iniciais da BATERIA (bit s = passo s)
const bits = (arr) => arr.reduce((a, s) => a | (1 << s), 0);
const DRUM_V = ['BD', 'SD', 'CP', 'CH', 'OH', 'TM'];
const drumParams = {
  bpm: P(40, 220, 120, 'BPM', { step: 1, fmt: fI }),
  swing: P(0, 0.7, 0, 'SWING', { fmt: fP }),
  len: P(1, 16, 16, 'PASSOS', { step: 1, fmt: fI }),
  chance: P(0, 1, 0, 'VARIA', { fmt: fP }),
  vol: P(0, 1.5, 0.9, 'VOLUME', { fmt: fP }),
  run: TOG(1, 'RUN'),
};
const DRUM_DEF_PAT = [bits([0, 4, 8, 12]), bits([4, 12]), bits([12, 15]), bits([0, 2, 4, 6, 8, 10, 12]), bits([14]), bits([7, 10])];
DRUM_V.forEach((n, i) => {
  drumParams['pat' + i] = { min: 0, max: 65535, def: DRUM_DEF_PAT[i], label: n, curve: 'lin', step: 1, hidden: true };
  drumParams['t' + i] = P(0, 1, 0.5, 'TOM ' + n, { fmt: fP });
  drumParams['d' + i] = P(0, 1, 0.5, 'DEC ' + n, { fmt: fP });
  drumParams['l' + i] = P(0, 1, 0.8, 'NÍV ' + n, { fmt: fP });
});

const consoleParams = { master: P(0, 1.5, 1, 'MASTER', { fmt: fP }), ret: P(0, 1, 0.6, 'RETORNO', { fmt: fP }) };
for (let c = 0; c < 6; c++) {
  consoleParams['v' + c] = P(0, 1.2, 0.75, 'CANAL ' + (c + 1), { fmt: fP });
  consoleParams['p' + c] = P(-1, 1, 0, 'PAN', { fmt: fB });
  consoleParams['s' + c] = P(0, 1, 0, 'ENVIO', { fmt: fP });
  consoleParams['m' + c] = TOG(0, 'MUTE');
}

function waveLine(g, W, H, arr, col, k = 0.42, lw = 1.5) {
  g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
  const n = arr.length;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * W, y = H / 2 - arr[i] * H * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
}

Object.assign(SPECS, {
  /* ---------------------------------------------------------------- percussão */
  DRUMS: {
    title: 'BATERIA', sub: 'drum machine 6 vozes · 16 passos', w: 6, h: 3, skin: 'night', tex: 'grid', hd: 'bar',
    desc: 'Drum machine: bumbo, caixa, palma, chimbal fechado/aberto e tom, com sequenciador de 16 passos (clique na grade)',
    params: drumParams,
    ins: ['clk', 'rst'],
    outs: ['bd', 'sd', 'cp', 'ch', 'oh', 'tm', 'gbd', 'gsd', 'gcp', 'gch', 'goh', 'gtm', 'L', 'R'],
    gates: ['gbd', 'gsd', 'gcp', 'gch', 'goh', 'gtm'],
    labels: { bd: 'BD', sd: 'SD', cp: 'CP', ch: 'CH', oh: 'OH', tm: 'TM', gbd: '▸BD', gsd: '▸SD', gcp: '▸CP', gch: '▸CH', goh: '▸OH', gtm: '▸TM', clk: 'CLK ⅙', rst: 'RST' },
    ui: [
      ['D:118'],
      [...[0, 1, 2, 3, 4, 5].map((i) => ({ col: ['k:t' + i, 'k:d' + i, 'k:l' + i] })),
        { col: ['K:bpm', 'k:swing'] }, { col: ['k:len', 'k:chance', 'k:vol'] }, { col: ['T:run'] }],
    ],
    click(m, x, y, set) {
      const W = m.cw, H = m.ch, lw = 26, cw = (W - lw - 4) / 16, rh = (H - 6) / 6;
      const s = Math.floor((x - lw) / cw), v = Math.floor((y - 3) / rh);
      if (s < 0 || s > 15 || v < 0 || v > 5) return;
      set('pat' + v, (m.params['pat' + v] | 0) ^ (1 << s));
    },
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const lw = 26, cw = (W - lw - 4) / 16, rh = (H - 6) / 6, L = m.params.len | 0;
      const h = v.h || [];
      for (let r = 0; r < 6; r++) {
        const f = flash(mem, 'h' + r, h[r], dt, 0.004);
        const y = 3 + r * rh;
        txt(g, DRUM_V[r], 4, y + rh / 2, f > 0.1 ? c.ink2 : rgba(c.ink, 0.75), 9, 'left', 800);
        const pat = m.params['pat' + r] | 0;
        for (let s = 0; s < 16; s++) {
          const x = lw + s * cw, on = (pat >> s) & 1, cur = s === v.step && m.params.run > 0.5;
          g.fillStyle = s >= L ? rgba(c.ink, 0.03) : on ? (cur ? c.ink2 : rgba(c.ink, 0.8)) : rgba(c.ink, s % 4 === 0 ? 0.14 : 0.07);
          g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
          if (cur && !on) { g.fillStyle = rgba(c.ink2, 0.3); g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3); }
        }
      }
    },
  },

  TOPO: {
    title: 'TOPO', sub: 'mapa de padrões', w: 2, h: 2, skin: 'olive', tex: 'dots', hd: 'tab',
    desc: 'Gerador de ritmos por mapa topográfico: navegue X/Y entre estilos, densidade por voz e caos',
    params: {
      x: P(0, 1, 0.2, 'MAPA X', { fmt: fP }), y: P(0, 1, 0.2, 'MAPA Y', { fmt: fP }),
      dbd: P(0, 1, 0.5, 'BD', { fmt: fP }), dsd: P(0, 1, 0.5, 'SD', { fmt: fP }), dhh: P(0, 1, 0.6, 'HH', { fmt: fP }),
      chaos: P(0, 1, 0.1, 'CAOS', { fmt: fP }),
    },
    ins: ['clk', 'rst'], outs: ['bd', 'sd', 'hh', 'acc'], gates: ['bd', 'sd', 'hh', 'acc'],
    labels: { bd: 'BD', sd: 'SD', hh: 'HH', acc: 'ACC' },
    ui: [['D:62'], ['K:x', 'K:y', 'k:dbd', 'k:dsd', 'k:dhh', 'k:chaos']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const M = v.m; if (!M) return;
      const cw = (W - 8) / 16, rh = (H - 6) / 3, dn = [m.params.dbd, m.params.dsd, m.params.dhh];
      for (let r = 0; r < 3; r++) for (let s = 0; s < 16; s++) {
        const w = M[r][s] / 255, on = M[r][s] > (1 - dn[r]) * 255, x = 4 + s * cw, y = 3 + r * rh;
        const hh = (rh - 4) * w;
        g.fillStyle = s === v.step ? c.ink2 : on ? c.ink : rgba(c.ink, 0.18);
        g.fillRect(x + 1, y + rh - 2 - hh, cw - 2, hh);
      }
    },
  },

  KICK: {
    title: 'BUMBO', sub: 'kick', w: 2, h: 2, skin: 'coral', tex: 'plain', hd: 'bar',
    desc: 'Bumbo analógico: queda de pitch, clique, drive e acento',
    params: {
      tune: P(25, 140, 48, 'AFINA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      decay: P(0.05, 2.5, 0.5, 'DECAY', { exp: 1, fmt: fS }),
      punch: P(0, 1, 0.6, 'PUNCH', { fmt: fP }),
      sweep: P(0.004, 0.2, 0.035, 'QUEDA', { exp: 1, fmt: fS }),
      click: P(0, 1, 0.3, 'CLIQUE', { fmt: fP }),
      drive: P(0, 1, 0.25, 'DRIVE', { fmt: fP }),
      level: P(0, 1, 0.9, 'NÍVEL', { fmt: fP }),
    },
    ins: ['trig', 'accent', 'pitch'], outs: ['out'],
    labels: { accent: 'ACC', pitch: 'V/OCT' },
    ui: [['D:52'], ['K:tune', 'K:decay', 'k:punch', 'k:sweep'], ['k:click', 'k:drive', 'k:level']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, f = flash(m.mem, 'f', v.hits, dt, 0.01); scr(g, W, H, c);
      g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
      const p = m.params;
      for (let x = 0; x <= W; x++) {
        const tt = (x / W) * Math.min(1, p.decay * 1.3);
        const ph = p.tune * tt + p.punch * 7 * p.tune * p.sweep * (1 - Math.exp(-tt / p.sweep));
        const y = H / 2 - Math.sin(TAU * ph) * Math.exp((-6.9 * tt) / p.decay) * (H / 2 - 4);
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      dot(g, W - 10, 10, 3 + f * 5, rgba(c.ink2, 0.2 + 0.8 * f));
    },
  },

  SNARE: {
    title: 'CAIXA', sub: 'snare', w: 2, h: 2, skin: 'cream', tex: 'lines', hd: 'tab',
    desc: 'Caixa: corpo tonal + esteira de ruído filtrado',
    params: {
      tune: P(80, 400, 180, 'AFINA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      decay: P(0.04, 1, 0.22, 'DECAY', { exp: 1, fmt: fS }),
      snappy: P(0, 1, 0.6, 'ESTEIRA', { fmt: fP }),
      tone: P(0, 1, 0.5, 'TOM', { fmt: fP }),
      level: P(0, 1, 0.85, 'NÍVEL', { fmt: fP }),
    },
    ins: ['trig', 'accent'], outs: ['out'], labels: { accent: 'ACC' },
    ui: [['D:60'], ['K:tune', 'K:decay', 'k:snappy', 'k:tone', 'k:level']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, f = flash(m.mem, 'f', v.hits, dt, 0.02); scr(g, W, H, c, 0.6);
      const n = Math.floor(10 + f * 140 * m.params.snappy);
      for (let i = 0; i < n; i++) { g.fillStyle = rgba(c.ink, Math.random() * f); g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5); }
      hitRing(g, W, H, c, f);
    },
  },

  HATS: {
    title: 'PRATOS', sub: 'chimbal metálico', w: 2, h: 2, skin: 'mustard', tex: 'stripes', hd: 'line',
    desc: 'Chimbal fechado e aberto com 6 osciladores quadrados (estilo 808), o fechado abafa o aberto',
    params: {
      tune: P(120, 600, 260, 'METAL', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      cdec: P(0.01, 0.3, 0.05, 'FECHADO', { exp: 1, fmt: fS }),
      odec: P(0.08, 2.5, 0.45, 'ABERTO', { exp: 1, fmt: fS }),
      tone: P(0, 1, 0.6, 'BRILHO', { fmt: fP }),
      level: P(0, 1, 0.75, 'NÍVEL', { fmt: fP }),
    },
    ins: ['ch', 'oh', 'accent'], outs: ['out'], labels: { ch: 'FECH', oh: 'ABER', accent: 'ACC' },
    ui: [['D:60'], ['K:tune', 'K:cdec', 'K:odec', 'k:tone', 'k:level']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      const a = flash(mem, 'c', v.hc, dt, 0.0005), b = flash(mem, 'o', v.ho, dt, 0.1);
      for (let k = 0; k < 2; k++) {
        const f = k ? b : a, cx = W * (k ? 0.68 : 0.32), cy = H / 2;
        g.strokeStyle = rgba(k ? c.ink2 : c.ink, 0.35 + 0.65 * f); g.lineWidth = 2;
        g.beginPath(); g.ellipse(cx, cy - f * 4, 26, 6, Math.sin(t * 30) * f * 0.2, 0, TAU); g.stroke();
        g.beginPath(); g.ellipse(cx, cy + 5, 26, 6, 0, 0, TAU); g.stroke();
        txt(g, k ? 'ABERTO' : 'FECHADO', cx, H - 7, rgba(c.ink, 0.6), 8, 'center');
      }
    },
  },

  METAL: {
    title: 'METAL', sub: 'percussão FM', w: 2, h: 2, skin: 'steel', tex: 'grid', hd: 'bar',
    desc: 'Percussão FM de 2 operadores: sinos, cowbells, toms metálicos e pings inarmônicos',
    params: {
      tune: P(40, 2000, 220, 'AFINA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      ratio: OPT(['0.5', '1', '1.41', '1.5', '2', '2.76', '3.5', '5.19', '7.13'], 2, 'RAZÃO'),
      index: P(0, 1, 0.35, 'ÍNDICE', { fmt: fP }),
      decay: P(0.02, 3, 0.4, 'DECAY', { exp: 1, fmt: fS }),
      sweep: P(0, 1, 0.15, 'QUEDA', { fmt: fP }),
      level: P(0, 1, 0.7, 'NÍVEL', { fmt: fP }),
    },
    ins: ['trig', 'pitch'], outs: ['out'], labels: { pitch: 'V/OCT' },
    ui: [['D:60'], ['K:tune', 'K:ratio', 'K:index', 'k:decay', 'k:sweep', 'k:level']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, f = flash(m.mem, 'f', v.hits, dt, 0.03); scr(g, W, H, c);
      const r = [0.5, 1, 1.41, 1.5, 2, 2.76, 3.5, 5.19, 7.13][m.params.ratio | 0], I = m.params.index * 10 * (0.3 + f);
      g.strokeStyle = rgba(c.ink, 0.4 + 0.6 * f); g.lineWidth = 1.4; g.beginPath();
      for (let x = 0; x <= W; x++) { const p = (x / W) * 3, y = H / 2 - Math.sin(TAU * p + Math.sin(TAU * p * r) * I) * (H / 2 - 6); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    },
  },

  /* ---------------------------------------------------------------- mixagem */
  CONSOLE: {
    title: 'MESA', sub: '6 canais · envio/retorno', w: 4, h: 3, skin: 'ink', tex: 'lines', hd: 'bar',
    desc: 'Mesa de mixagem de 6 canais com pan, mute, envio auxiliar (efeitos) e retorno estéreo',
    params: consoleParams,
    ins: ['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'retL', 'retR'], outs: ['send', 'L', 'R'],
    labels: { i1: '1', i2: '2', i3: '3', i4: '4', i5: '5', i6: '6', retL: 'RET L', retR: 'RET R', send: 'ENVIO' },
    ui: [['D:96'], [...[0, 1, 2, 3, 4, 5].map((c) => ({ col: ['K:v' + c, 'k:p' + c, 'k:s' + c, 'T:m' + c] })), { col: ['K:master', 'k:ret'] }]],
    draw(g, W, H, m, v) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.s = mem.s || [0, 0, 0, 0, 0, 0, 0, 0];
      const vals = [...(v.lv || [0, 0, 0, 0, 0, 0]), v.L || 0, v.R || 0], cw = (W - 16) / 9;
      vals.forEach((x, i) => {
        mem.s[i] = Math.max(x, mem.s[i] * 0.9);
        const xx = 8 + (i < 6 ? i : i + 0.8) * cw + cw * 0.25;
        meter(g, xx, 14, cw * 0.5, H - 18, Math.min(1, mem.s[i]), c, 14);
        txt(g, i < 6 ? String(i + 1) : i === 6 ? 'L' : 'R', xx + cw * 0.25, 7, m.params['m' + i] > 0.5 ? c.ink2 : rgba(c.ink, 0.6), 8, 'center', 800);
      });
    },
  },

  EQ: {
    title: 'EQ-3', sub: 'equalizador paramétrico', w: 2, h: 2, skin: 'sea', tex: 'plain', hd: 'tab',
    desc: 'Equalizador estéreo: shelf grave, médio paramétrico, shelf agudo e passa-alta',
    params: {
      lg: P(-18, 18, 0, 'GRAVE', { fmt: fDb }), lf: P(30, 600, 120, 'F GRAVE', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      mg: P(-18, 18, 0, 'MÉDIO', { fmt: fDb }), mf: P(150, 8000, 1000, 'F MÉDIO', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      mq: P(0.3, 8, 0.9, 'Q', { exp: 1, fmt: (v) => v.toFixed(2) }),
      hg: P(-18, 18, 0, 'AGUDO', { fmt: fDb }), hf: P(1500, 16000, 6000, 'F AGUDO', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      hp: P(20, 1000, 20, 'PASSA-ALTA', { exp: 1, fmt: (v) => (v < 21 ? 'DESL' : fHz(v) + 'Hz') }),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:70'], ['K:lg', 'K:mg', 'K:hg', 'k:hp'], ['k:lf', 'k:mf', 'k:mq', 'k:hf']],
    draw(g, W, H, m) {
      const c = m.skin, p = m.params; scr(g, W, H, c);
      g.strokeStyle = rgba(c.ink, 0.12); g.lineWidth = 1; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      g.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const f = 20 * Math.pow(1000, x / W);
        let mag = bqMag(1, p.lf, 0.707, p.lg, f) * bqMag(0, p.mf, p.mq, p.mg, f) * bqMag(2, p.hf, 0.707, p.hg, f);
        if (p.hp > 21) mag *= bqMag(3, p.hp, 0.707, 0, f);
        const db = 20 * Math.log10(mag + 1e-6), y = H / 2 - (db / 20) * (H / 2 - 4);
        x ? g.lineTo(x, Math.max(1, Math.min(H - 1, y))) : g.moveTo(x, y);
      }
      g.strokeStyle = c.ink; g.lineWidth = 1.8; g.stroke();
      [[p.lf, p.lg], [p.mf, p.mg], [p.hf, p.hg]].forEach(([f, db], i) => {
        dot(g, (Math.log(f / 20) / Math.log(1000)) * W, H / 2 - (db / 20) * (H / 2 - 4), 3.2, i === 1 ? c.ink2 : c.ink);
      });
    },
  },

  COMP: {
    title: 'COMPRESSOR', sub: 'com sidechain', w: 2, h: 2, skin: 'brown', tex: 'dots', hd: 'bar',
    desc: 'Compressor estéreo com joelho suave, mix paralelo, entrada de sidechain e saída de redução (CV)',
    params: {
      thr: P(-50, 0, -18, 'LIMIAR', { fmt: fDb }),
      ratio: P(1, 20, 4, 'RAZÃO', { exp: 1, fmt: (v) => v.toFixed(1) + ':1' }),
      atk: P(0.0002, 0.2, 0.008, 'ATAQUE', { exp: 1, fmt: fS }),
      rel: P(0.01, 2, 0.15, 'SOLTURA', { exp: 1, fmt: fS }),
      knee: P(0, 18, 6, 'JOELHO', { fmt: fDb }),
      makeup: P(0, 24, 4, 'GANHO', { fmt: fDb }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
    },
    ins: ['inL', 'inR', 'sc'], outs: ['L', 'R', 'gr'],
    labels: { inL: 'IN L', inR: 'IN R', sc: 'SIDE', gr: 'RED' },
    ui: [['D:64'], ['K:thr', 'K:ratio', 'k:atk', 'k:rel'], ['k:knee', 'k:makeup', 'k:mix']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params, mem = m.mem; scr(g, W, H, c);
      const S = H - 8, x0 = 4, y0 = 4, sl = 1 - 1 / p.ratio;
      g.strokeStyle = rgba(c.ink, 0.15); g.beginPath(); g.moveTo(x0, y0 + S); g.lineTo(x0 + S, y0); g.stroke();
      g.strokeStyle = c.ink; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i <= S; i++) {
        const din = -60 + (i / S) * 60, ov = din - p.thr, kn = p.knee;
        let gr = 0; if (ov > kn / 2) gr = sl * ov; else if (kn > 0 && ov > -kn / 2) gr = (sl * (ov + kn / 2) ** 2) / (2 * kn);
        const y = y0 + S - ((din - gr + 60) / 60) * S;
        i ? g.lineTo(x0 + i, y) : g.moveTo(x0, y);
      }
      g.stroke();
      const lin = Math.max(-60, 20 * Math.log10((v.in || 0) + 1e-6));
      dot(g, x0 + ((lin + 60) / 60) * S, y0 + 2, 3, c.ink2);
      const h = hist(mem, 'h', v.gr || 0, Math.floor(W - S - 18)), bx = S + 12;
      g.fillStyle = rgba(c.ink2, 0.75);
      h.forEach((gr, i) => { const hh = Math.min(1, gr / 24) * (H - 8); g.fillRect(bx + i, 4, 1, hh); });
      txt(g, '-' + (v.gr || 0).toFixed(1) + 'dB', W - 4, H - 8, c.ink, 9, 'right', 700);
    },
  },

  DUCK: {
    title: 'SIDECHAIN', sub: 'ducker / pump', w: 2, h: 2, skin: 'rose', tex: 'plain', hd: 'tab',
    desc: 'Ducking estilo sidechain: um gatilho (ou áudio no SIDE) abaixa o volume e solta — o "pump"',
    params: {
      depth: P(0, 1, 0.85, 'PROFUND', { fmt: fP }),
      rel: P(0.03, 2, 0.3, 'SOLTURA', { exp: 1, fmt: fS }),
      hold: P(0, 0.25, 0.01, 'SEGURA', { fmt: fS }),
      shape: P(0, 1, 0.5, 'CURVA', { fmt: fP }),
      thr: P(0.01, 1, 0.2, 'LIMIAR', { exp: 1, fmt: fP }),
    },
    ins: ['inL', 'inR', 'trig', 'sc'], outs: ['L', 'R', 'env', 'gain'],
    labels: { inL: 'IN L', inR: 'IN R', sc: 'SIDE', gain: 'GANHO' },
    ui: [['D:64'], ['K:depth', 'K:rel', 'k:hold', 'k:shape', 'k:thr']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c);
      const ex = 0.4 + p.shape * 2.6, tot = p.hold + p.rel * 1.6;
      g.strokeStyle = rgba(c.ink, 0.5); g.lineWidth = 1.3; g.beginPath();
      for (let x = 0; x <= W * 0.5; x++) {
        const tt = (x / (W * 0.5)) * tot, e = tt < p.hold ? 1 : Math.exp(-(tt - p.hold) / (p.rel * 0.35));
        const y = 4 + p.depth * Math.pow(e, ex) * (H - 8);
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      const h = hist(m.mem, 'h', v.e || 0, Math.floor(W * 0.5 - 6));
      g.fillStyle = c.ink;
      h.forEach((e, i) => { const hh = (1 - e) * (H - 8); g.fillRect(W * 0.5 + 4 + i, H - 4 - hh, 1, hh); });
    },
  },

  LIMIT: {
    title: 'LIMITER', sub: 'master', w: 2, h: 1, skin: 'night', tex: 'stripes', hd: 'bar',
    desc: 'Limitador com look-ahead: segura os picos e deixa o volume alto',
    params: {
      gain: P(0, 24, 3, 'GANHO', { fmt: fDb }),
      ceil: P(-12, 0, -0.5, 'TETO', { fmt: fDb }),
      rel: P(0.01, 1, 0.08, 'SOLTURA', { exp: 1, fmt: fS }),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['K:gain', 'k:ceil', 'k:rel', 'D:44:56']],
    draw(g, W, H, m, v) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.g = Math.max(v.gr || 0, (mem.g || 0) * 0.92);
      const hh = Math.min(1, mem.g / 12) * (H - 6);
      g.fillStyle = rgba(c.ink, 0.15); g.fillRect(W / 2 - 6, 3, 12, H - 6);
      g.fillStyle = c.ink2; g.fillRect(W / 2 - 6, 3, 12, hh);
      txt(g, mem.g.toFixed(1), W / 2, H - 6, c.ink, 8, 'center', 700);
    },
  },

  DRIVE: {
    title: 'SATURA', sub: 'saturação', w: 1, h: 2, skin: 'coral', tex: 'dots', hd: 'line',
    desc: 'Saturação com 5 caracteres: fita, válvula, diodo, fuzz e dobra',
    params: {
      drive: P(0, 1, 0.35, 'DRIVE', { fmt: fP }),
      type: OPT(['FITA', 'VÁLVULA', 'DIODO', 'FUZZ', 'DOBRA'], 0, 'TIPO'),
      tone: P(0, 1, 0.7, 'TOM', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
    },
    ins: ['in'], outs: ['out'],
    ui: [['D:50'], ['K:drive'], ['k:type', 'k:tone', 'k:mix']],
    draw(g, W, H, m) {
      const c = m.skin, p = m.params, ty = p.type | 0, gn = 1 + p.drive * p.drive * 30; scr(g, W, H, c);
      const scf = (x) => (x < -3 ? -1 : x > 3 ? 1 : (x * (27 + x * x)) / (27 + 9 * x * x));
      const f = (x) => { const u = x * gn; return ty === 0 ? scf(u) : ty === 1 ? scf(u + 0.35 * u * u * (u > 0 ? 0.3 : 1)) : ty === 2 ? u / (1 + Math.abs(u)) : ty === 3 ? Math.max(-0.9, Math.min(0.9, Math.sign(u) * (1 - Math.exp(-Math.abs(u) * 2)) * 1.3)) : Math.sin(u * Math.PI * 0.5); };
      g.strokeStyle = c.ink; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i <= W; i++) { const x = (i / W) * 2 - 1, y = H / 2 - f(Math.sin(x * Math.PI)) * (H / 2 - 4); i ? g.lineTo(i, y) : g.moveTo(i, y); }
      g.stroke();
    },
  },

  WIDTH: {
    title: 'ESTÉREO', sub: 'largura M/S', w: 1, h: 2, skin: 'lilac', tex: 'plain', hd: 'bar',
    desc: 'Imagem estéreo M/S: alarga ou estreita, graves em mono e balanço',
    params: {
      width: P(0, 2, 1, 'LARGURA', { fmt: fP }),
      bass: P(20, 400, 20, 'MONO', { exp: 1, fmt: (v) => (v < 21 ? 'DESL' : fHz(v) + 'Hz') }),
      bal: P(-1, 1, 0, 'BALANÇO', { fmt: fB }),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:40'], ['K:width'], ['k:bass', 'k:bal']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c, 0.3);
      const M = v.m || [], S = v.s || [], cx = W / 2, cy = H / 2;
      g.strokeStyle = rgba(c.ink, 0.15); g.beginPath(); g.moveTo(cx, 2); g.lineTo(cx, H - 2); g.stroke();
      for (let i = 0; i < M.length; i++) dot(g, cx + S[i] * W * 0.8, cy - M[i] * H * 0.8, 1.3, c.ink);
    },
  },

  FOLLOW: {
    title: 'SEGUIDOR', sub: 'de envelope', w: 1, h: 1, skin: 'sage', tex: 'grid', hd: 'tab',
    desc: 'Seguidor de envelope: transforma volume de áudio em CV e gate',
    params: { atk: P(0.001, 0.5, 0.01, 'ATQ', { exp: 1, fmt: fS }), rel: P(0.01, 2, 0.2, 'SOLT', { exp: 1, fmt: fS }), thr: P(0.01, 1, 0.2, 'LIMIAR', { exp: 1, fmt: fP }) },
    ins: ['in'], outs: ['env', 'gate'], gates: ['gate'],
    ui: [['k:atk', 'k:rel', 'k:thr']],
  },

  XFADE: {
    title: 'XFADE', sub: '', w: 1, h: 1, skin: 'sand', tex: 'stripes', hd: 'bar',
    desc: 'Crossfader de potência constante entre A e B',
    params: { fade: P(0, 1, 0.5, 'A ↔ B', { fmt: fP }) },
    ins: ['a', 'b'], outs: ['out'], labels: { a: 'A', b: 'B' },
    ui: [['K:fade']],
  },

  /* ---------------------------------------------------------------- clássicos */
  ADSR: {
    title: 'ADSR', sub: 'envelope', w: 1, h: 2, skin: 'teal', tex: 'dots', hd: 'bar',
    desc: 'Envelope ADSR clássico com retrigger e saída invertida',
    params: {
      atk: P(0.001, 10, 0.01, 'A', { exp: 1, fmt: fS }), dec: P(0.005, 10, 0.3, 'D', { exp: 1, fmt: fS }),
      sus: P(0, 1, 0.6, 'S', { fmt: fP }), rel: P(0.005, 20, 0.8, 'R', { exp: 1, fmt: fS }),
    },
    ins: ['gate', 'retrig'], outs: ['env', 'inv', 'eoc'], gates: ['eoc'], labels: { retrig: 'RTRG' },
    ui: [['D:46'], ['k:atk', 'k:dec'], ['k:sus', 'k:rel']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c);
      const wa = Math.log1p(p.atk * 10), wd = Math.log1p(p.dec * 10), wr = Math.log1p(p.rel * 10), ws = 0.6;
      const tot = wa + wd + wr + ws, sx = (W - 8) / tot, b = H - 5, tp = 5, sy = b - (b - tp) * p.sus;
      const xa = 4 + wa * sx, xd = xa + wd * sx, xs = xd + ws * sx, xr = xs + wr * sx;
      g.strokeStyle = c.ink; g.lineWidth = 1.6; g.beginPath(); g.moveTo(4, b); g.lineTo(xa, tp);
      g.quadraticCurveTo(xa + (xd - xa) * 0.2, sy, xd, sy); g.lineTo(xs, sy); g.quadraticCurveTo(xs + (xr - xs) * 0.15, b, xr, b); g.stroke();
      const vv = v.v || 0, st = v.st || 0;
      const x = st === 1 ? 4 + (xa - 4) * vv : st === 2 ? xd : st === 3 ? xs + (xr - xs) * (1 - vv) : 4;
      dot(g, x, b - (b - tp) * vv, 3.2, c.ink2);
    },
  },

  LADDER: {
    title: 'LADDER', sub: 'filtro 24dB', w: 1, h: 2, skin: 'brown', tex: 'stripes', hd: 'tab',
    desc: 'Filtro ladder de 4 polos com saturação: grave gordo, auto-oscila, saídas LP/BP/HP',
    params: {
      cut: P(20, 18000, 800, 'CORTE', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      res: P(0, 1.1, 0.3, 'RES', { fmt: fP }),
      drive: P(0, 1, 0.2, 'DRIVE', { fmt: fP }),
      amt: P(-1, 1, 0.5, 'CV', { fmt: fB }),
    },
    ins: ['in', 'cv'], outs: ['lp', 'bp', 'hp'], labels: { lp: 'LP', bp: 'BP', hp: 'HP' },
    ui: [['D:44'], ['K:cut'], ['k:res', 'k:drive', 'k:amt']],
    draw(g, W, H, m, v) {
      const c = m.skin, fc = v.fc || m.params.cut, r = m.params.res; scr(g, W, H, c);
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) {
        const f = 20 * Math.pow(2, (x / W) * 10), w = f / fc;
        const peak = 1 + r * 4 * Math.exp(-((Math.log2(w)) ** 2) * 8);
        const db = 20 * Math.log10(Math.min(8, (1 / Math.pow(1 + w * w, 2)) * peak) + 1e-6);
        g.lineTo(x, Math.min(H, Math.max(2, H * 0.4 - db * (H / 60))));
      }
      g.lineTo(W, H); g.closePath(); g.fillStyle = rgba(c.ink, 0.25); g.fill(); g.strokeStyle = c.ink; g.lineWidth = 1.4; g.stroke();
    },
  },

  DIVIDER: {
    title: 'DIVISOR', sub: 'de clock', w: 1, h: 2, skin: 'mustard', tex: 'grid', hd: 'bar',
    desc: 'Divisor de clock: ÷2 ÷3 ÷4 ÷5 ÷6 ÷8 ÷16, com deslocamento e modo pulso',
    params: { shift: P(0, 15, 0, 'DESLOCA', { step: 1, fmt: fI }), pulse: TOG(0, 'PULSO') },
    ins: ['clk', 'rst'], outs: ['d2', 'd3', 'd4', 'd5', 'd6', 'd8', 'd16'],
    gates: ['d2', 'd3', 'd4', 'd5', 'd6', 'd8', 'd16'],
    labels: { d2: '÷2', d3: '÷3', d4: '÷4', d5: '÷5', d6: '÷6', d8: '÷8', d16: '÷16' },
    ui: [['D:30'], ['k:shift', 'T:pulse']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const n = [2, 3, 4, 5, 6, 8, 16], cnt = v.c ?? -1, cw = (W - 8) / 7;
      n.forEach((d, i) => {
        const on = cnt >= 0 && (cnt + (m.params.shift | 0)) % d < d / 2;
        dot(g, 4 + cw * (i + 0.5), H / 2 - 4, 4, on ? c.ink2 : rgba(c.ink, 0.2));
        txt(g, String(d), 4 + cw * (i + 0.5), H - 6, rgba(c.ink, 0.6), 7, 'center');
      });
    },
  },

  LOGIC: {
    title: 'LÓGICA', sub: '', w: 1, h: 2, skin: 'night', tex: 'plain', hd: 'line',
    desc: 'Portas lógicas e comparação: AND, OR, XOR, NOT, MAX e MIN',
    params: { thr: P(0, 1, 0.5, 'LIMIAR', { fmt: fP }) },
    ins: ['a', 'b'], outs: ['and', 'or', 'xor', 'not', 'max', 'min'], gates: ['and', 'or', 'xor', 'not'],
    labels: { a: 'A', b: 'B' },
    ui: [['D:40'], ['k:thr']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const A = !!v.a, B = !!v.b, r = [['A', A], ['B', B], ['&', A && B], ['|', A || B], ['^', A !== B]];
      const cw = (W - 6) / 5;
      r.forEach(([s, on], i) => { dot(g, 3 + cw * (i + 0.5), H / 2 - 5, 5, on ? (i < 2 ? c.ink : c.ink2) : rgba(c.ink, 0.15)); txt(g, s, 3 + cw * (i + 0.5), H - 7, rgba(c.ink, 0.7), 8, 'center', 800); });
    },
  },

  FUNC: {
    title: 'FUNÇÃO', sub: 'gerador de funções', w: 2, h: 2, skin: 'sky', tex: 'lines', hd: 'bar',
    desc: 'Gerador de funções (estilo Maths): envelope, LFO em ciclo, slew e portamento com curva log/exp',
    params: {
      rise: P(0.001, 20, 0.1, 'SUBIDA', { exp: 1, fmt: fS }),
      fall: P(0.001, 20, 0.4, 'DESCIDA', { exp: 1, fmt: fS }),
      curve: P(-1, 1, 0, 'CURVA', { fmt: (v) => (v < -0.05 ? 'LOG ' : v > 0.05 ? 'EXP ' : 'LIN ') + fB(v) }),
      lvl: P(-1, 1, 1, 'NÍVEL', { fmt: fB }),
      cycle: TOG(0, 'CICLO'),
    },
    ins: ['trig', 'in'], outs: ['out', 'inv', 'eor', 'eoc'], gates: ['eor', 'eoc'],
    ui: [['D:64'], ['K:rise', 'K:fall', 'K:curve', 'k:lvl', 'T:cycle']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c);
      const cf = (x, k) => (k > 0.02 ? (Math.exp(k * 6 * x) - 1) / (Math.exp(k * 6) - 1) : k < -0.02 ? 1 - (Math.exp(-k * 6 * (1 - x)) - 1) / (Math.exp(-k * 6) - 1) : x);
      const wr = Math.log1p(p.rise * 10), wf = Math.log1p(p.fall * 10), xr = 4 + ((W - 8) * wr) / (wr + wf), b = H - 5, tp = 5;
      g.strokeStyle = c.ink; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i <= 40; i++) { const x = 4 + ((xr - 4) * i) / 40, y = b - (b - tp) * cf(i / 40, p.curve); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let i = 0; i <= 40; i++) g.lineTo(xr + ((W - 4 - xr) * i) / 40, b - (b - tp) * (1 - cf(i / 40, p.curve)));
      g.stroke();
      const h = hist(m.mem, 'h', v.v || 0, W);
      g.strokeStyle = rgba(c.ink2, 0.6); g.lineWidth = 1; g.beginPath();
      h.forEach((y, i) => { const yy = b - (b - tp) * y; i ? g.lineTo(i, yy) : g.moveTo(0, yy); }); g.stroke();
    },
  },

  SWITCH: {
    title: 'CHAVE', sub: '4 → 1', w: 1, h: 2, skin: 'plum', tex: 'dots', hd: 'tab',
    desc: 'Chave sequencial: um clock alterna entre 4 entradas (para frente, para trás ou aleatório)',
    params: { sel: P(0, 3, 0, 'POSIÇÃO', { step: 1, fmt: (v) => String(v + 1) }), len: P(1, 4, 4, 'TAM', { step: 1, fmt: fI }), mode: OPT(['→', '←', '?'], 0, 'MODO') },
    ins: ['i1', 'i2', 'i3', 'i4', 'clk', 'rst'], outs: ['out', 'cv'],
    labels: { i1: '1', i2: '2', i3: '3', i4: '4' },
    ui: [['D:26'], ['k:sel', 'k:len', 'k:mode']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c); const cw = (W - 8) / 4;
      for (let i = 0; i < 4; i++) { const on = i === v.k; g.fillStyle = on ? c.ink2 : i < (m.params.len | 0) ? rgba(c.ink, 0.35) : rgba(c.ink, 0.08); g.fillRect(4 + i * cw + 2, 4, cw - 4, H - 8); }
    },
  },

  SH: {
    title: 'S&H', sub: 'sample & hold', w: 1, h: 1, skin: 'steel', tex: 'grid', hd: 'line',
    desc: 'Sample & hold e track & hold (sem entrada amostra ruído)',
    params: { glide: P(0, 1, 0, 'GLIDE', { fmt: fP }) },
    ins: ['in', 'trig'], outs: ['sh', 'th'], labels: { sh: 'S&H', th: 'T&H' },
    ui: [['K:glide']],
  },

  PHASER: {
    title: 'FASER', sub: 'phaser estéreo', w: 2, h: 2, skin: 'lilac', tex: 'stripes', hd: 'tab',
    desc: 'Phaser de 4 a 12 estágios com realimentação e LFO estéreo',
    params: {
      rate: P(0.01, 8, 0.25, 'TAXA', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      depth: P(0, 1, 0.6, 'PROFUND', { fmt: fP }),
      center: P(100, 4000, 700, 'CENTRO', { exp: 1, fmt: (v) => fHz(v) + 'Hz' }),
      fb: P(0, 0.95, 0.5, 'FEEDBACK', { fmt: fP }),
      stages: OPT(['4', '6', '8', '12'], 1, 'ESTÁGIOS'),
      spread: P(0, 1, 0.5, 'ESTÉREO', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:64'], ['K:rate', 'K:depth', 'K:center', 'k:fb'], ['k:stages', 'k:spread', 'k:mix']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c);
      const ns = [4, 6, 8, 12][p.stages | 0], fc = p.center * Math.pow(2, Math.sin(TAU * (v.ph || 0)) * p.depth * 2.5);
      g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const f = 20 * Math.pow(1000, x / W), ph = ns * 2 * Math.atan(f / fc);
        const y = H / 2 - Math.cos(ph / 2) * (H / 2 - 6) * (0.5 + p.fb * 0.5);
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    },
  },

  CHORD: {
    title: 'ACORDES', sub: 'harmonizador', w: 1, h: 2, skin: 'sage', tex: 'plain', hd: 'bar',
    desc: 'Transforma um pitch em 4 notas de acorde dentro de uma escala, com inversões',
    params: {
      scale: OPT(SCALE_NAMES, 1, 'ESCALA'),
      type: OPT(['T+7', 'SUS2', 'SUS4', '4ªs', '5ªs', 'CLUST'], 0, 'TIPO'),
      inv: P(0, 3, 0, 'INV', { step: 1, fmt: fI }),
    },
    ins: ['in'], outs: ['n1', 'n2', 'n3', 'n4'], labels: { in: 'V/OCT', n1: '1', n2: '2', n3: '3', n4: '4' },
    ui: [['D:40'], ['k:scale', 'k:type', 'k:inv']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const ns = v.n || [];
      ns.forEach((n, i) => txt(g, noteName(n), 5 + (i % 2) * (W / 2), 11 + Math.floor(i / 2) * 17, i ? c.ink : c.ink2, 10, 'left', 700));
    },
  },

  /* ---------------------------------------------------------------- experimentais */
  MACRO: {
    title: 'MACRO', sub: 'oscilador de 8 modelos', w: 2, h: 2, skin: 'teal', tex: 'grid', hd: 'bar',
    desc: 'Oscilador macro: analógico, dobra, FM, vogais, aditivo, corda (Karplus), distorção de fase e ruído ressonante',
    params: {
      model: OPT(['ANALÓG', 'DOBRA', 'FM', 'VOGAL', 'ADITIVO', 'CORDA', 'FASE', 'RUÍDO'], 0, 'MODELO'),
      tune: P(-4, 3, -1, 'AFINAÇÃO', { step: 1 / 12, fmt: noteName }),
      harm: P(0, 1, 0.5, 'HARMÔN', { fmt: fP }),
      timbre: P(0, 1, 0.5, 'TIMBRE', { fmt: fP }),
      morph: P(0, 1, 0.3, 'MORPH', { fmt: fP }),
      decay: P(0.02, 5, 0.6, 'DECAY', { exp: 1, fmt: fS }),
    },
    ins: ['pitch', 'trig'], outs: ['out', 'aux'], labels: { pitch: 'V/OCT' },
    ui: [['D:62'], ['K:model', 'K:tune', 'K:harm', 'K:timbre'], ['k:morph', 'k:decay']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      if (v.w) waveLine(g, W, H, v.w, c.ink, 0.4, 1.5);
      txt(g, ['ANALÓG', 'DOBRA', 'FM', 'VOGAL', 'ADITIVO', 'CORDA', 'FASE', 'RUÍDO'][m.params.model | 0], 6, 9, c.ink2, 9, 'left', 800);
    },
  },

  BODE: {
    title: 'BODE', sub: 'freq shifter', w: 1, h: 2, skin: 'ink', tex: 'stripes', hd: 'tab',
    desc: 'Deslocador de frequência (Hilbert): som inarmônico, metálico, phasing de barbeiro',
    params: {
      shift: P(-1, 1, 0.1, 'DESLOCA', { fmt: (v) => { const h = 2000 * v * v * v; return (h > 0 ? '+' : '') + (Math.abs(h) < 10 ? h.toFixed(2) : h.toFixed(0)) + 'Hz'; } }),
      fb: P(0, 0.95, 0, 'FEEDBACK', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
    },
    ins: ['in', 'fm'], outs: ['up', 'down'], labels: { up: '↑', down: '↓' },
    ui: [['D:40'], ['K:shift'], ['k:fb', 'k:mix']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, mem = m.mem; scr(g, W, H, c);
      mem.p = (mem.p || 0) + dt * Math.sign(v.hz || 0) * Math.min(3, Math.abs(v.hz || 0) / 20 + 0.2);
      for (let i = 0; i < 6; i++) { const x = (((i / 6 + mem.p * 0.2) % 1) + 1) % 1; g.fillStyle = rgba(i % 2 ? c.ink : c.ink2, 0.6); g.fillRect(x * W, 4, 6, H - 8); }
    },
  },

  LORENZ: {
    title: 'LORENZ', sub: 'atrator caótico', w: 2, h: 2, skin: 'plum', tex: 'dots', hd: 'bar',
    desc: 'Atrator de Lorenz: três CVs caóticos que nunca se repetem (o "efeito borboleta")',
    params: {
      rate: P(0.005, 20, 0.4, 'TAXA', { exp: 1, fmt: (v) => v.toFixed(3) }),
      rho: P(10, 60, 28, 'RHO', { fmt: (v) => v.toFixed(1) }),
      sigma: P(2, 20, 10, 'SIGMA', { fmt: (v) => v.toFixed(1) }),
      beta: P(0.5, 5, 2.667, 'BETA', { fmt: (v) => v.toFixed(2) }),
    },
    ins: ['kick'], outs: ['x', 'y', 'z'], labels: { kick: 'EMPURRA', x: 'X', y: 'Y', z: 'Z' },
    ui: [['D:96'], ['K:rate', 'K:rho', 'k:sigma', 'k:beta']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const X = v.x, Z = v.z; if (!X) return;
      g.lineWidth = 1.2;
      for (let j = 1; j < 128; j++) {
        const a = (v.i + j - 1) & 127, b = (v.i + j) & 127;
        g.strokeStyle = rgba(c.ink, j / 128);
        g.beginPath(); g.moveTo(W / 2 + X[a] * W * 0.38, H / 2 - Z[a] * H * 0.4); g.lineTo(W / 2 + X[b] * W * 0.38, H / 2 - Z[b] * H * 0.4); g.stroke();
      }
      const l = (v.i + 127) & 127;
      dot(g, W / 2 + X[l] * W * 0.38, H / 2 - Z[l] * H * 0.4, 3.5, c.ink2);
    },
  },

  AUTOMATA: {
    title: 'AUTÔMATO', sub: 'autômato celular', w: 2, h: 2, skin: 'cream', tex: 'grid', hd: 'tab',
    desc: 'Autômato celular 1D (regras de Wolfram): padrões que evoluem a cada clock viram gates e CV',
    params: { rule: P(0, 255, 30, 'REGRA', { step: 1, fmt: fI }), mut: P(0, 0.5, 0.02, 'MUTAÇÃO', { fmt: fP }) },
    ins: ['clk', 'seed'], outs: ['g1', 'g2', 'g3', 'g4', 'cv', 'dens'], gates: ['g1', 'g2', 'g3', 'g4'],
    labels: { seed: 'SEMENTE', g1: 'G1', g2: 'G2', g3: 'G3', g4: 'G4', dens: 'DENS' },
    ui: [['D:84'], ['K:rule', 'k:mut']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const h = v.h || [], cw = W / 16, rh = H / 20;
      const s = h.slice(-20);
      s.forEach((row, r) => { for (let b = 0; b < 16; b++) if ((row >> b) & 1) { g.fillStyle = r === s.length - 1 ? c.ink2 : rgba(c.ink, 0.3 + (0.6 * r) / 20); g.fillRect(b * cw + 0.5, r * rh + 0.5, cw - 1, rh - 1); } });
      txt(g, 'R' + (m.params.rule | 0), W - 4, H - 8, c.ink2, 9, 'right', 800);
    },
  },

  BOUNCE: {
    title: 'QUIQUE', sub: 'bola quicando', w: 1, h: 2, skin: 'sky', tex: 'plain', hd: 'bar',
    desc: 'Física de uma bola quicando: rajadas de gatilhos que aceleram (ótimo para percussão)',
    params: { grav: P(0.05, 2, 0.4, 'QUEDA', { exp: 1, fmt: fS }), elast: P(0.3, 0.97, 0.75, 'ELÁST', { fmt: fP }), cycle: TOG(0, 'CICLO') },
    ins: ['trig'], outs: ['gate', 'cv', 'eoc'], gates: ['gate', 'eoc'],
    ui: [['D:44'], ['K:grav'], ['k:elast', 'T:cycle']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, f = flash(m.mem, 'f', v.b, dt, 0.001); scr(g, W, H, c);
      g.fillStyle = rgba(c.ink, 0.3 + f * 0.7); g.fillRect(6, H - 5, W - 12, 2);
      dot(g, W / 2, H - 10 - (v.h || 0) * (H - 18), 5, c.ink2);
    },
  },

  REPEAT: {
    title: 'REPETE', sub: 'stutter / beat repeat', w: 2, h: 2, skin: 'coral', tex: 'lines', hd: 'tab',
    desc: 'Beat repeat: congela um pedaço do áudio e repete (sincroniza com clock), com queda de pitch',
    params: {
      size: P(0.01, 1.5, 0.125, 'TAMANHO', { exp: 1, fmt: fS }),
      div: OPT(['1/1', '1/2', '1/4', '1/8', '1/16', '1/32'], 2, 'DIV CLK'),
      speed: P(-2, 2, 1, 'VELOC', { fmt: (v) => '×' + v.toFixed(2) }),
      drop: P(0, 1, 0, 'QUEDA', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
      hold: TOG(0, 'REPETIR'),
    },
    ins: ['inL', 'inR', 'hold', 'clk'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:60'], ['K:size', 'K:div', 'K:speed', 'T:hold'], ['k:drop', 'k:mix']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const on = !!v.on;
      for (let i = 0; i < 8; i++) { g.fillStyle = on ? rgba(i % 2 ? c.ink : c.ink2, 0.4 + 0.5 * (i === Math.floor((v.ph || 0) * 8))) : rgba(c.ink, 0.1); g.fillRect(6 + (i * (W - 12)) / 8, 8, (W - 12) / 8 - 3, H - 16); }
      txt(g, on ? '↻ ' + (v.reps || 0) : 'PASSANDO', W / 2, H / 2, on ? c.scr : rgba(c.ink, 0.6), 11, 'center', 800);
    },
  },

  VOWEL: {
    title: 'VOGAL', sub: 'filtro formante', w: 1, h: 2, skin: 'rose', tex: 'dots', hd: 'line',
    desc: 'Filtro de formantes: faz qualquer som "falar" A-E-I-O-U',
    params: {
      vowel: P(0, 4, 0, 'VOGAL', { fmt: (v) => 'AEIOU'[Math.round(v)] + ' ' + v.toFixed(1) }),
      shift: P(-1, 1, 0, 'GÊNERO', { fmt: fB }),
      res: P(0, 1, 0.5, 'RES', { fmt: fP }),
      mix: P(0, 1, 1, 'MIX', { fmt: fP }),
    },
    ins: ['in'], outs: ['out'],
    ui: [['D:46'], ['K:vowel'], ['k:shift', 'k:res', 'k:mix']],
    draw(g, W, H, m) {
      const c = m.skin, v = m.params.vowel; scr(g, W, H, c);
      txt(g, 'AEIOU'[Math.round(v)], W / 2, H / 2 + 1, c.ink2, 28, 'center', 800);
      for (let i = 0; i < 5; i++) dot(g, 10 + (i * (W - 20)) / 4, H - 6, 2.5, Math.abs(v - i) < 0.5 ? c.ink2 : rgba(c.ink, 0.3));
    },
  },

  LOGIST: {
    title: 'LOGÍSTICO', sub: 'mapa caótico', w: 1, h: 2, skin: 'olive', tex: 'grid', hd: 'tab',
    desc: 'Mapa logístico x→r·x·(1−x): de ordem a caos a cada gatilho, conforme R',
    params: { r: P(2.5, 4, 3.7, 'R', { fmt: (v) => v.toFixed(3) }), glide: P(0, 1, 0, 'GLIDE', { fmt: fP }) },
    ins: ['trig'], outs: ['cv', 'gate'], gates: ['gate'],
    ui: [['D:56'], ['K:r'], ['k:glide']],
    draw(g, W, H, m, v) {
      const c = m.skin; scr(g, W, H, c);
      const h = v.h || [];
      h.forEach((x, i) => dot(g, 3 + (i / 48) * (W - 6), H - 4 - x * (H - 8), i === h.length - 1 ? 3 : 1.6, i === h.length - 1 ? c.ink2 : rgba(c.ink, 0.7)));
    },
  },
});

/* ================================================================== módulos v4: visualização
 * O motor só grava amostras; FFT e desenho rodam aqui, e só quando o módulo está na tela. */
const FFT = {};
function fftPlan(n) {
  if (FFT[n]) return FFT[n];
  const lg = Math.log2(n), rev = new Uint32Array(n), cs = new Float32Array(n / 2), sn = new Float32Array(n / 2), win = new Float32Array(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < lg; b++) r |= ((i >> b) & 1) << (lg - 1 - b); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos((TAU * i) / n); sn[i] = -Math.sin((TAU * i) / n); }
  for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos((TAU * i) / (n - 1));
  return (FFT[n] = { rev, cs, sn, win, re: new Float32Array(n), im: new Float32Array(n), db: new Float32Array(n / 2) });
}
// espectro em dB (0 dB = senoide de amplitude 1), janela de Hann
function spectrum(x) {
  const n = x.length, P = fftPlan(n), re = P.re, im = P.im;
  for (let i = 0; i < n; i++) { const r = P.rev[i]; re[r] = x[i] * P.win[i]; im[r] = 0; }
  for (let s = 2; s <= n; s <<= 1) {
    const h = s >> 1, st = n / s;
    for (let i = 0; i < n; i += s) for (let j = 0; j < h; j++) {
      const k = j * st, wr = P.cs[k], wi = P.sn[k], a = i + j, b = a + h;
      const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  const db = P.db, k = 4 / n;
  for (let i = 0; i < n / 2; i++) db[i] = 10 * Math.log10((re[i] * re[i] + im[i] * im[i]) * k * k + 1e-12);
  return db;
}
// valor (dB) do espectro na frequência f, interpolando entre bins (ou pegando o máximo numa faixa larga)
function dbAt(db, f0, f1, sr) {
  const n = db.length * 2, b0 = (f0 * n) / sr, b1 = (f1 * n) / sr;
  if (b1 - b0 < 1) { const i = Math.min(db.length - 2, b0 | 0), fr = b0 - i; return db[i] + (db[i + 1] - db[i]) * fr; }
  let mx = -200; for (let i = b0 | 0, e = Math.min(db.length - 1, Math.ceil(b1)); i <= e; i++) if (db[i] > mx) mx = db[i];
  return mx;
}
const LOGF = Math.log(1000);
const fx = (f, W) => (Math.log(f / 20) / LOGF) * W; // 20 Hz → 0 · 20 kHz → W
function freqGrid(g, W, H, c) {
  g.fillStyle = rgba(c.ink, 0.08);
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) g.fillRect(Math.round(fx(f, W)), 0, 1, H);
  for (const [f, s] of [[100, '100'], [1000, '1k'], [10000, '10k']]) txt(g, s, fx(f, W) + 3, H - 6, rgba(c.ink, 0.4), 8);
}
// paletas do espectrograma (tabelas de 256 cores)
function lut(stops) {
  const o = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255; let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, a] = stops[k], [t1, b] = stops[k + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let ch = 0; ch < 3; ch++) o[i * 3 + ch] = a[ch] + (b[ch] - a[ch]) * f;
  }
  return o;
}
const PALS = [
  lut([[0, [10, 6, 12]], [0.35, [120, 20, 60]], [0.65, [240, 110, 30]], [0.88, [255, 210, 90]], [1, [255, 255, 230]]]),
  lut([[0, [6, 10, 20]], [0.4, [20, 60, 140]], [0.7, [60, 190, 220]], [1, [235, 255, 255]]]),
  lut([[0, [12, 12, 12]], [1, [240, 240, 235]]]),
  lut([[0, [8, 8, 16]], [0.2, [70, 30, 150]], [0.4, [30, 120, 220]], [0.6, [40, 200, 120]], [0.8, [240, 210, 40]], [1, [255, 80, 60]]]),
];

Object.assign(SPECS, {
  VETOR: {
    title: 'VETOR', sub: 'estereograma', w: 2, h: 2, skin: 'night', tex: 'plain', hd: 'tab',
    desc: 'Vetorscópio / goniômetro: imagem estéreo L×R, correlação de fase e balanço (passa o sinal adiante)',
    params: {
      gain: P(0.25, 8, 1, 'GANHO', { exp: 1, fmt: (v) => '×' + v.toFixed(1) }),
      trail: P(0, 0.95, 0.55, 'RASTRO', { fmt: fP }),
      mode: OPT(['PONTOS', 'LINHAS'], 0, 'MODO'),
    },
    ins: ['inL', 'inR'], outs: ['L', 'R'], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:136'], ['k:gain', 'k:trail', 'k:mode']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c, 1 - p.trail);
      const cx = W / 2, cy = (H - 12) / 2, R = Math.min(W / 2, cy) - 4;
      g.strokeStyle = rgba(c.ink, 0.12); g.lineWidth = 1; g.beginPath();
      g.moveTo(cx - R, cy - R); g.lineTo(cx + R, cy + R); g.moveTo(cx + R, cy - R); g.lineTo(cx - R, cy + R);
      g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      txt(g, 'L', cx - R * 0.72, cy - R * 0.72, rgba(c.ink, 0.35), 8, 'center'); txt(g, 'R', cx + R * 0.72, cy - R * 0.72, rgba(c.ink, 0.35), 8, 'center');
      const L = v.l, Rr = v.r;
      if (L) {
        const k = p.gain * R * 0.7071;
        g.beginPath();
        if (p.mode < 0.5) {
          for (let i = 0; i < L.length; i++) g.rect(cx + (Rr[i] - L[i]) * k - 0.7, cy - (L[i] + Rr[i]) * k - 0.7, 1.4, 1.4);
          g.fillStyle = c.ink; g.fill();
        } else {
          for (let i = 0; i < L.length; i++) { const x = cx + (Rr[i] - L[i]) * k, y = cy - (L[i] + Rr[i]) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }
          g.strokeStyle = rgba(c.ink, 0.8); g.lineWidth = 1; g.stroke();
        }
      }
      // correlação (−1 fora de fase · 0 largo · +1 mono) e balanço
      const by = H - 6, cor = v.cor === undefined || !isFinite(v.cor) ? 0 : v.cor;
      g.fillStyle = c.scr; g.fillRect(0, by - 6, W, 12);
      g.fillStyle = rgba(c.ink, 0.15); g.fillRect(6, by - 1, W - 12, 2);
      const cxp = 6 + ((cor + 1) / 2) * (W - 12);
      g.fillStyle = cor < 0 ? '#ff6b5b' : c.ink2; g.fillRect(cxp - 2, by - 4, 4, 8);
      const bal = (v.rr || 0) - (v.rl || 0), tot = (v.rr || 0) + (v.rl || 0);
      if (tot > 1e-4) { g.fillStyle = rgba(c.ink, 0.6); g.fillRect(cx + (bal / tot) * (W / 2 - 8) - 1, by - 6, 2, 12); }
      txt(g, '−1', 6, by - 8, rgba(c.ink, 0.35), 7); txt(g, '+1', W - 6, by - 8, rgba(c.ink, 0.35), 7, 'right');
    },
  },

  ESPECTRO: {
    title: 'ESPECTRO', sub: 'analisador FFT', w: 3, h: 2, skin: 'ink', tex: 'plain', hd: 'bar',
    desc: 'Analisador de espectro em tempo real (20 Hz–20 kHz) com pico retido; entrada B compara dois sinais',
    params: {
      gain: P(-24, 24, 0, 'GANHO', { fmt: fDb }),
      smooth: P(0, 0.95, 0.6, 'SUAVIZA', { fmt: fP }),
      tilt: P(0, 6, 3, 'INCLINA', { fmt: (v) => v.toFixed(1) + 'dB/oit' }),
      mode: OPT(['BARRAS', 'LINHA'], 0, 'MODO'),
    },
    ins: ['in', 'b'], outs: [], labels: { in: 'A', b: 'B' },
    ui: [['D:140'], ['k:gain', 'k:smooth', 'k:tilt', 'k:mode']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, p = m.params, mem = m.mem; scr(g, W, H, c);
      freqGrid(g, W, H, c);
      if (!v.a) return;
      const sr = v.sr || 48000, bars = p.mode < 0.5, n = Math.max(8, Math.floor(W / (bars ? 4 : 2)));
      const lo = -84 - p.gain, span = 84;
      const yOf = (d) => H - 2 - Math.max(0, Math.min(1, (d - lo) / span)) * (H - 4);
      const col = (db, i) => {
        const f0 = 20 * Math.pow(1000, i / n), f1 = 20 * Math.pow(1000, (i + 1) / n);
        return dbAt(db, f0, f1, sr) + p.tilt * Math.log2(Math.sqrt(f0 * f1) / 1000);
      };
      if (!mem.s || mem.s.length !== n) { mem.s = new Float32Array(n).fill(-200); mem.pk = new Float32Array(n).fill(-200); }
      const db = spectrum(v.a), s = mem.s, pk = mem.pk, sm = p.smooth;
      for (let i = 0; i < n; i++) {
        const d = col(db, i);
        s[i] = d > s[i] ? d : s[i] + (d - s[i]) * (1 - sm);
        pk[i] = Math.max(s[i], pk[i] - dt * 24);
      }
      const bw = W / n;
      g.beginPath();
      if (bars) { for (let i = 0; i < n; i++) { const y = yOf(s[i]); g.rect(i * bw + 0.5, y, bw - 1, H - 2 - y); } g.fillStyle = rgba(c.ink, 0.8); g.fill(); }
      else {
        g.moveTo(0, H); for (let i = 0; i < n; i++) g.lineTo(i * bw + bw / 2, yOf(s[i])); g.lineTo(W, H); g.closePath();
        g.fillStyle = rgba(c.ink, 0.22); g.fill(); g.strokeStyle = c.ink; g.lineWidth = 1.4; g.stroke();
      }
      g.beginPath(); for (let i = 0; i < n; i++) g.rect(i * bw + 0.5, yOf(pk[i]) - 1, bw - 1, 1.5);
      g.fillStyle = rgba(c.ink2, 0.8); g.fill();
      if (v.b) {
        const db2 = spectrum(v.b);
        if (!mem.s2 || mem.s2.length !== n) mem.s2 = new Float32Array(n).fill(-200);
        const s2 = mem.s2;
        g.beginPath();
        for (let i = 0; i < n; i++) { const d = col(db2, i); s2[i] = d > s2[i] ? d : s2[i] + (d - s2[i]) * (1 - sm); const y = yOf(s2[i]); i ? g.lineTo(i * bw + bw / 2, y) : g.moveTo(bw / 2, y); }
        g.strokeStyle = c.ink2; g.lineWidth = 1.5; g.stroke();
        txt(g, 'B', W - 6, 9, c.ink2, 9, 'right', 800);
      }
      txt(g, 'A', W - (v.b ? 18 : 6), 9, c.ink, 9, 'right', 800);
    },
  },

  CASCATA: {
    title: 'CASCATA', sub: 'espectrograma', w: 3, h: 2, skin: 'brown', tex: 'plain', hd: 'tab',
    desc: 'Espectrograma rolante: o tempo corre para a esquerda, a frequência sobe, a cor é a intensidade',
    params: {
      gain: P(-24, 24, 0, 'GANHO', { fmt: fDb }),
      range: P(30, 110, 72, 'FAIXA', { fmt: (v) => Math.round(v) + 'dB' }),
      speed: P(0.25, 4, 1, 'VELOC', { exp: 1, fmt: (v) => '×' + v.toFixed(2) }),
      pal: OPT(['FOGO', 'GELO', 'MONO', 'ARCO'], 0, 'CORES'),
    },
    ins: ['in'], outs: [],
    ui: [['D:140'], ['k:gain', 'k:range', 'k:speed', 'k:pal']],
    draw(g, W, H, m, v) {
      const p = m.params, mem = m.mem, w = Math.max(1, Math.round(W)), h = Math.max(1, Math.round(H));
      if (!mem.cv || mem.cv.width !== w || mem.cv.height !== h) {
        mem.cv = document.createElement('canvas'); mem.cv.width = w; mem.cv.height = h;
        mem.cx = mem.cv.getContext('2d', { willReadFrequently: true }); mem.cx.fillStyle = '#000'; mem.cx.fillRect(0, 0, w, h); mem.acc = 0;
      }
      if (v.a && v.a !== mem.last) {
        mem.last = v.a;
        mem.acc += p.speed * 1.5;
        const sh = Math.min(w, Math.floor(mem.acc));
        if (sh > 0) {
          mem.acc -= sh;
          const cx = mem.cx, db = spectrum(v.a), sr = v.sr || 48000, pal = PALS[p.pal | 0] || PALS[0];
          cx.drawImage(mem.cv, -sh, 0);
          const img = cx.createImageData(sh, h), d = img.data, lo = -p.range - p.gain;
          for (let y = 0; y < h; y++) {
            const f0 = 20 * Math.pow(1000, 1 - (y + 1) / h), f1 = 20 * Math.pow(1000, 1 - y / h);
            const val = dbAt(db, f0, f1, sr) + 3 * Math.log2(Math.sqrt(f0 * f1) / 1000);
            const q = Math.max(0, Math.min(255, ((val - lo) / p.range) * 255)) | 0;
            for (let x = 0; x < sh; x++) { const o = (y * sh + x) * 4; d[o] = pal[q * 3]; d[o + 1] = pal[q * 3 + 1]; d[o + 2] = pal[q * 3 + 2]; d[o + 3] = 255; }
          }
          cx.putImageData(img, w - sh, 0);
        }
      }
      g.drawImage(mem.cv, 0, 0, W, H);
      for (const [f, s] of [[100, '100'], [1000, '1k'], [10000, '10k']]) txt(g, s, 4, H - fx(f, H), 'rgba(255,255,255,.5)', 8);
    },
  },

  FITA: {
    title: 'FITA', sub: 'forma de onda', w: 3, h: 2, skin: 'sea', tex: 'plain', hd: 'bar',
    desc: 'Histórico da forma de onda estéreo (como numa DAW): até 30 s de dinâmica rolando na tela',
    params: {
      time: P(1, 30, 8, 'JANELA', { exp: 1, fmt: fS }),
      gain: P(0.25, 6, 1, 'GANHO', { exp: 1, fmt: (v) => '×' + v.toFixed(1) }),
    },
    ins: ['inL', 'inR'], outs: [], labels: { inL: 'IN L', inR: 'IN R' },
    ui: [['D:140'], ['k:time', 'k:gain']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params, mem = m.mem; scr(g, W, H, c);
      const n = Math.max(8, Math.floor(W / 1.5));
      if (!mem.cols || mem.n !== n) { mem.n = n; mem.cols = new Float32Array(n * 4); mem.wi = 0; mem.acc = 0; mem.cur = [0, 0, 0, 0]; }
      if (v.pk && v.cnt !== mem.cnt) {
        const nb = mem.cnt === undefined ? 0 : Math.min(v.pk.length / 4, v.cnt - mem.cnt);
        mem.cnt = v.cnt;
        const bpc = (p.time * (v.bps || 375)) / n, cur = mem.cur, pk = v.pk, st = pk.length / 4 - nb;
        for (let b = st; b < st + nb; b++) {
          const j = b * 4;
          if (pk[j] < cur[0]) cur[0] = pk[j]; if (pk[j + 1] > cur[1]) cur[1] = pk[j + 1];
          if (pk[j + 2] < cur[2]) cur[2] = pk[j + 2]; if (pk[j + 3] > cur[3]) cur[3] = pk[j + 3];
          if (++mem.acc >= bpc) {
            mem.acc -= bpc; mem.cols.set(cur, mem.wi * 4); mem.wi = (mem.wi + 1) % n;
            cur[0] = cur[1] = cur[2] = cur[3] = 0;
          }
        }
      }
      const cw = W / n, k = p.gain, hh = H / 4 - 3, yL = H / 4, yR = (3 * H) / 4, cols = mem.cols;
      g.fillStyle = rgba(c.ink, 0.12); g.fillRect(0, H / 2, W, 1);
      for (let ch = 0; ch < 2; ch++) {
        const y0 = ch ? yR : yL;
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const j = ((mem.wi + i) % n) * 4 + ch * 2;
          const a = Math.max(-1, cols[j] * k), b = Math.min(1, cols[j + 1] * k);
          const top = y0 - b * hh, bot = y0 - a * hh;
          g.rect(i * cw, top, Math.max(1, cw - 0.3), Math.max(1, bot - top));
        }
        g.fillStyle = ch ? c.ink2 : c.ink; g.fill();
      }
      txt(g, 'L', 4, 8, rgba(c.ink, 0.6), 8, 'left', 800); txt(g, 'R', 4, H / 2 + 8, rgba(c.ink2, 0.6), 8, 'left', 800);
      txt(g, '−' + fS(p.time), W - 4, H - 6, rgba(c.ink, 0.45), 8, 'right');
    },
  },

  FASE: {
    title: 'FASE', sub: 'retrato de fase', w: 2, h: 2, skin: 'plum', tex: 'plain', hd: 'line',
    desc: 'Espaço de fase: plota x(t) contra x(t−τ) — senoides viram elipses, caos vira atrator, ruído vira nuvem',
    params: {
      tau: P(1, 800, 40, 'ATRASO τ', { exp: 1, step: 1, fmt: (v) => (v / 48).toFixed(v < 480 ? 2 : 1) + 'ms' }),
      gain: P(0.25, 8, 1, 'GANHO', { exp: 1, fmt: (v) => '×' + v.toFixed(1) }),
      trail: P(0, 0.95, 0.5, 'RASTRO', { fmt: fP }),
    },
    ins: ['in'], outs: [],
    ui: [['D:136'], ['k:tau', 'k:gain', 'k:trail']],
    draw(g, W, H, m, v) {
      const c = m.skin, p = m.params; scr(g, W, H, c, 1 - p.trail);
      const A = v.a; if (!A) return;
      const tau = Math.max(1, Math.min(1000, Math.round(p.tau))), k = p.gain * Math.min(W, H) * 0.42, cx = W / 2, cy = H / 2;
      const n = A.length, s0 = Math.max(tau, n - 1024);
      for (let pass = 0; pass < 2; pass++) {
        const a0 = pass ? s0 + ((n - s0) >> 1) : s0, a1 = pass ? n : s0 + ((n - s0) >> 1) + 1;
        g.beginPath();
        for (let i = a0; i < a1; i++) { const x = cx + A[i] * k, y = cy - A[i - tau] * k; i === a0 ? g.moveTo(x, y) : g.lineTo(x, y); }
        g.strokeStyle = pass ? c.ink : rgba(c.ink2, 0.55); g.lineWidth = pass ? 1.2 : 1; g.stroke();
      }
      txt(g, 'τ ' + fmtParam(m.spec.params.tau, tau), 6, 9, rgba(c.ink, 0.5), 8);
    },
  },

  MANDALA: {
    title: 'MANDALA', sub: 'caleidoscópio', w: 2, h: 2, skin: 'lilac', tex: 'plain', hd: 'bar',
    desc: 'A onda enrolada num círculo e espelhada em N simetrias, girando; a entrada B infla o raio',
    params: {
      sym: P(2, 12, 6, 'SIMETRIA', { step: 1, fmt: fI }),
      spin: P(-1, 1, 0.15, 'GIRO', { fmt: fB }),
      gain: P(0.25, 6, 1, 'GANHO', { exp: 1, fmt: (v) => '×' + v.toFixed(1) }),
      trail: P(0, 0.95, 0.6, 'RASTRO', { fmt: fP }),
    },
    ins: ['a', 'b'], outs: [], labels: { a: 'A', b: 'B' },
    ui: [['D:136'], ['k:sym', 'k:spin', 'k:gain', 'k:trail']],
    draw(g, W, H, m, v, t, dt) {
      const c = m.skin, p = m.params, mem = m.mem; scr(g, W, H, c, 1 - p.trail);
      const A = v.a; if (!A) return;
      mem.rot = (mem.rot || 0) + dt * p.spin * 2;
      const S = Math.max(2, Math.round(p.sym)), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 4;
      const B = v.b, np = 128, step = A.length / np, wedge = TAU / S;
      for (let col = 0; col < 2; col++) {
        g.beginPath();
        for (let r = col; r < S; r += 2) {
          const off = mem.rot + r * wedge, dir = r & 1 ? -1 : 1;
          for (let j = 0; j <= np; j++) {
            const ii = Math.min(A.length - 1, (j * step) | 0);
            const rad = R * (0.45 + (B ? 0.25 * B[ii] : 0)) + A[ii] * p.gain * R * 0.5;
            const th = off + dir * (j / np) * wedge;
            const x = cx + Math.cos(th) * rad, y = cy + Math.sin(th) * rad;
            j ? g.lineTo(x, y) : g.moveTo(x, y);
          }
        }
        g.strokeStyle = col ? c.ink2 : c.ink; g.lineWidth = 1.3; g.stroke();
      }
    },
  },
});

export const CATS = {
  RITMO: ['CLOCK', 'EUCLID', 'SEQ', 'TURING', 'MOEDA', 'DIVIDER', 'TOPO'],
  PERCUSSÃO: ['DRUMS', 'KICK', 'SNARE', 'HATS', 'METAL'],
  FONTES: ['VCO', 'MACRO', 'DRONE', 'GOTAS', 'RESON', 'NOISE'],
  MODULAÇÃO: ['LFO', 'MARE', 'ENV', 'ADSR', 'FUNC', 'SLEW', 'SH', 'QUANT', 'CHORD', 'ATTEN', 'LOGIC', 'SWITCH', 'FOLLOW'],
  CAOS: ['LORENZ', 'AUTOMATA', 'LOGIST', 'BOUNCE'],
  SOM: ['VCF', 'LADDER', 'VCA', 'LPG', 'FOLD', 'RING', 'VOWEL', 'BODE'],
  MIXAGEM: ['MIX', 'CONSOLE', 'EQ', 'COMP', 'DUCK', 'LIMIT', 'DRIVE', 'WIDTH', 'XFADE'],
  EFEITOS: ['DELAY', 'REVERB', 'GRAIN', 'ENSEMBLE', 'PHASER', 'REPEAT', 'POEIRA'],
  VISUAL: ['SCOPE', 'VETOR', 'ESPECTRO', 'CASCATA', 'FITA', 'FASE', 'MANDALA'],
  SAÍDA: ['OUTPUT'],
};
export const ORDER = Object.values(CATS).flat();

export function portLabel(spec, p) {
  return (spec.labels && spec.labels[p]) || p.toUpperCase();
}
