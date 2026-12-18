// ÉTER — interface: rack em grid com zoom/pan, seleção múltipla, módulos, knobs, patching, física dos cabos
import { SPECS, CATS, SKINS, normOf, valOf, fmtParam, portLabel } from './modules.js';
import { Rope, CABLE_COLORS } from './cables.js';
import { DEMO, DEMOS } from './demo.js';

const CELL = 120, COLS = 32, ROWS = 16, GAP = 6;
const RW = COLS * CELL, RH = ROWS * CELL;
const ZMAX = 3.5, VPAD = 10;
const $ = (s) => document.querySelector(s);
const stage = $('#stage'), rack = $('#rack'), cablesCv = $('#cables'), dispCv = $('#displays'), band = $('#band');
const cg = cablesCv.getContext('2d');
// todos os displays dos módulos são desenhados num único canvas (um canvas animado por módulo custava
// uma textura GPU + flush por frame cada — com ~10 animando o FPS já caía pela metade)
const dg = dispCv.getContext('2d');
let dispDirty = true, dragGroup = null;
rack.style.width = RW + 'px';
rack.style.height = RH + 'px';

let scale = 1, tx = 0, ty = 0;
const dpr = () => window.devicePixelRatio || 1;
const mods = new Map(), cables = new Map();
const sel = new Set();
let nid = 1, cid = 1, colorIx = 0, modIx = 0;
const viz = {}, pmv = {};
// níveis das saídas: o motor manda um Float32Array [pico, último] por porta + a lista de chaves quando muda
let lvArr = new Float32Array(0);
const lvIx = new Map();
const lvAt = (key) => { const i = lvIx.get(key); return i === undefined ? -1 : i * 2; };
let vizWait = false, vizAsk = 0;
let actx = null, node = null;
const queue = [];
let cableAlpha = 1;
const drops = [];
let patch = null;

/* ------------------------------------------------------------------ áudio */
function send(m) { if (node) node.port.postMessage(m); else queue.push(m); }

async function initAudio() {
  try {
    actx = new AudioContext({ latencyHint: 'interactive' });
    await actx.audioWorklet.addModule('src/engine-worklet.js');
    node = new AudioWorkletNode(actx, 'eter', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    node.port.onmessage = (e) => {
      const d = e.data;
      if (d.t === 'viz') {
        vizWait = false;
        // eventos (gotas) ainda não desenhados não se perdem quando chega um estado novo
        for (const id in d.v) { const o = viz[id], n = d.v[id]; if (o && o.ev && o.ev.length && n.ev) n.ev = o.ev.concat(n.ev).slice(-48); }
        Object.assign(viz, d.v);
        if (d.keys) { lvIx.clear(); d.keys.forEach((k, i) => lvIx.set(k, i)); }
        lvArr = d.lv;
        for (const k in pmv) delete pmv[k];
        Object.assign(pmv, d.pm);
      }
      else if (d.t === 'err') { console.error('[engine]', d.msg); toast('erro no motor: ' + d.msg.split('\n')[0]); }
    };
    node.connect(actx.destination);
    for (const m of queue.splice(0)) node.port.postMessage(m);
    if (actx.state !== 'running') actx.resume().catch(() => {});
    actx.onstatechange = updPower;
    updPower();
  } catch (err) {
    console.error(err);
    toast('erro de áudio: ' + err.message);
  }
}
function updPower() {
  const on = !!actx && actx.state === 'running';
  $('#power').classList.toggle('on', on);
  $('#power').title = (on ? 'Pausar' : 'Tocar') + ' o áudio (Espaço)';
}
async function togglePower() {
  if (!actx) return;
  if (actx.state === 'running') await actx.suspend(); else await actx.resume();
  updPower();
}

/* ------------------------------------------------------------------ util */
function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}
function toRack(e) {
  const r = stage.getBoundingClientRect();
  return { x: (e.clientX - r.left - tx) / scale, y: (e.clientY - r.top - ty) / scale };
}
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function nextColor() { return CABLE_COLORS[colorIx++ % (CABLE_COLORS.length - 1)]; }
const mW = (m) => m.spec.w * CELL - GAP, mH = (m) => m.spec.h * CELL - GAP;

/* ------------------------------------------------------------------ vista: zoom / pan
 * O zoom mínimo é o rack inteiro na tela: só se aproxima, e afastar volta à visão total.
 * O pan é limitado às bordas do rack. */
function zmin() {
  const W = stage.clientWidth, H = stage.clientHeight;
  return Math.min((W - VPAD * 2) / RW, (H - VPAD * 2) / RH);
}
function clampView() {
  const W = stage.clientWidth, H = stage.clientHeight;
  scale = Math.min(ZMAX, Math.max(zmin(), scale));
  const w = RW * scale, h = RH * scale;
  tx = w + VPAD * 2 <= W ? (W - w) / 2 : Math.min(VPAD, Math.max(W - w - VPAD, tx));
  ty = h + VPAD * 2 <= H ? (H - h) / 2 : Math.min(VPAD, Math.max(H - h - VPAD, ty));
}
let viewDirty = true, movingT = 0;
function setTransform() {
  rack.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  viewDirty = true; dispDirty = true;
  // durante a interação o rack vira camada própria (pan/zoom só no compositor); depois volta a rasterizar nítido
  rack.classList.add('moving');
  clearTimeout(movingT);
  movingT = setTimeout(() => rack.classList.remove('moving'), 180);
}
function applyView() {
  clampView();
  setTransform();
  $('#zoom').textContent = Math.round(scale * 100) + '%';
}
function zoomAt(cx, cy, factor) {
  const ns = Math.min(ZMAX, Math.max(zmin(), scale * factor));
  const px = (cx - tx) / scale, py = (cy - ty) / scale;
  scale = ns; tx = cx - px * ns; ty = cy - py * ns;
  applyView();
}
function fullView() { scale = 0; applyView(); }
function fitView() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of mods.values()) {
    x0 = Math.min(x0, m.x * CELL); y0 = Math.min(y0, m.y * CELL);
    x1 = Math.max(x1, (m.x + m.spec.w) * CELL); y1 = Math.max(y1, (m.y + m.spec.h) * CELL);
  }
  if (!isFinite(x0)) { x0 = 0; y0 = 0; x1 = RW; y1 = RH; }
  const W = stage.clientWidth, H = stage.clientHeight, pad = 28;
  const s = Math.min(ZMAX, Math.max(zmin(), Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0))));
  scale = s;
  tx = (W - (x1 - x0) * s) / 2 - x0 * s;
  ty = (H - (y1 - y0) * s) / 2 - y0 * s;
  applyView();
}
function layout() {
  for (const c of [cablesCv, dispCv]) { c.width = Math.round(stage.clientWidth * dpr()); c.height = Math.round(stage.clientHeight * dpr()); }
  clampView(); setTransform();
  $('#zoom').textContent = Math.round(scale * 100) + '%';
  for (const m of mods.values()) measureJacks(m);
}

stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
}, { passive: false });

let suppressMenu = false;
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 1 && e.button !== 2) return;
  if (e.button === 1) e.preventDefault();
  const sx = e.clientX, sy = e.clientY, t0x = tx, t0y = ty, btn = e.button;
  let moved = false;
  const mv = (ev) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved) { moved = true; stage.classList.add('panning'); hideMenu(); }
    tx = t0x + dx; ty = t0y + dy;
    clampView(); setTransform();
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
    stage.classList.remove('panning');
    if (moved && btn === 2) { suppressMenu = true; setTimeout(() => (suppressMenu = false), 400); }
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
});

/* ------------------------------------------------------------------ seleção */
function setSel(list) {
  for (const m of sel) m.el.classList.remove('sel');
  sel.clear();
  for (const m of list) { sel.add(m); m.el.classList.add('sel'); }
  stats();
}
function toggleSel(m) {
  if (sel.has(m)) { sel.delete(m); m.el.classList.remove('sel'); }
  else { sel.add(m); m.el.classList.add('sel'); }
  stats();
}
function startBand(e) {
  const p0 = toRack(e), add = e.shiftKey || e.ctrlKey, base = add ? [...sel] : [];
  let moved = false;
  const mv = (ev) => {
    const p = toRack(ev);
    const x = Math.min(p0.x, p.x), y = Math.min(p0.y, p.y), w = Math.abs(p.x - p0.x), h = Math.abs(p.y - p0.y);
    if (!moved && (w + h) * scale < 5) return;
    moved = true;
    Object.assign(band.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    const hit = [...mods.values()].filter((m) => m.px < x + w && m.px + mW(m) > x && m.py < y + h && m.py + mH(m) > y);
    setSel([...new Set([...base, ...hit])]);
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
    band.style.display = 'none';
    if (!moved && !add) setSel([]);
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
}
function removeSelected() {
  const n = sel.size;
  for (const m of [...sel]) removeModule(m);
  sel.clear(); stats();
  if (n) toast(`${n} módulo${n > 1 ? 's' : ''} removido${n > 1 ? 's' : ''}`);
}
function duplicateSel() {
  const group = [...sel];
  if (!group.length) return;
  const minX = Math.min(...group.map((g) => g.x)), minY = Math.min(...group.map((g) => g.y));
  const fits = (x, y) => group.every((g) => {
    const nx = x + g.x - minX, ny = y + g.y - minY;
    if (nx < 0 || ny < 0 || nx + g.spec.w > COLS || ny + g.spec.h > ROWS) return false;
    for (const o of mods.values()) if (overlaps(o, nx, ny, g.spec.w, g.spec.h)) return false;
    return true;
  });
  const spots = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) spots.push([x, y]);
  spots.sort((a, b) => Math.hypot(a[0] - minX, a[1] - minY) - Math.hypot(b[0] - minX, b[1] - minY));
  const spot = spots.find(([x, y]) => fits(x, y));
  if (!spot) { toast('sem espaço para duplicar'); return; }
  const map = {};
  const made = group.map((g) => {
    const n = createModule(g.type, spot[0] + g.x - minX, spot[1] + g.y - minY, { ...g.params });
    map[g.id] = n.id; return n;
  });
  for (const c of [...cables.values()])
    if (map[c.from.m] && map[c.to.m]) connect({ m: map[c.from.m], p: c.from.p }, { m: map[c.to.m], p: c.to.p }, { color: c.color, amt: c.amt });
  setSel(made); save();
  toast(`${made.length} módulo${made.length > 1 ? 's' : ''} duplicado${made.length > 1 ? 's' : ''}`);
}

/* ------------------------------------------------------------------ módulos */
function createModule(type, x, y, params = {}, id = null) {
  const spec = SPECS[type];
  if (!spec) return null;
  if (!id) id = 'm' + nid++;
  else { const n = parseInt(id.slice(1), 10); if (n >= nid) nid = n + 1; }
  const p = {};
  for (const k in spec.params) p[k] = k in params ? params[k] : spec.params[k].def;
  const m = { id, type, spec, x, y, px: 0, py: 0, params: p, mem: {}, knobs: {}, togs: {}, jacks: {}, outLeds: [], skin: SKINS[spec.skin], ix: modIx++, vis: true };
  buildDom(m);
  mods.set(id, m);
  const defs = {};
  for (const k in spec.params) { const d = spec.params[k]; if (!d.hidden) defs[k] = { min: d.min, max: d.max, c: d.curve === 'exp', s: d.step || 0 }; }
  send({ t: 'add', id, type, ins: spec.ins, outs: spec.outs, params: p, defs });
  stats();
  return m;
}

function place(m) {
  m.px = m.x * CELL + GAP / 2; m.py = m.y * CELL + GAP / 2;
  m.el.style.left = m.px + 'px'; m.el.style.top = m.py + 'px';
  viewDirty = true; dispDirty = true;
}

function buildDom(m) {
  const s = m.spec, sk = m.skin;
  const root = el('div', `mod tex-${s.tex || 'plain'} hd-${s.hd || 'bar'} w${s.w} h${s.h}`, rack);
  for (const k in sk) root.style.setProperty('--' + k, sk[k]);
  root.style.width = mW(m) + 'px';
  root.style.height = mH(m) + 'px';
  m.el = root; place(m);
  const hd = el('div', 'hd', root);
  el('span', 'ttl', hd).textContent = s.title;
  if (s.sub) el('span', 'sub', hd).textContent = s.sub;
  m.hd = hd;
  const bd = el('div', 'bd', root);
  for (const row of s.ui) {
    const r = el('div', 'row', bd);
    for (const it of row) buildItem(m, it, r);
  }
  const jk = el('div', 'jk', root);
  const gi = el('div', 'grp ins', jk);
  for (const p of s.ins) buildJack(m, p, 'in', gi);
  if (s.outs.length) {
    const go = el('div', 'grp outs', jk);
    for (const p of s.outs) buildJack(m, p, 'out', go);
  }
  hd.addEventListener('pointerdown', (e) => startModDrag(e, m));
  measureJacks(m);
}

function buildItem(m, it, parent) {
  if (typeof it === 'object') {
    const c = el('div', 'col', parent);
    for (const x of it.col) buildItem(m, x, c);
    return;
  }
  const [k, a, b] = it.split(':');
  if (k === 'K' || k === 'k') return buildKnob(m, a, parent, k === 'K');
  if (k === 'T') return buildToggle(m, a, parent);
  if (k === 'D') {
    // o display é só um espaço reservado: o desenho vai para o canvas único de displays (ver frame())
    const c = el('div', 'scr', parent);
    c.style.height = a + 'px';
    if (b) c.style.width = b + 'px'; else c.classList.add('full');
    m.scr = c;
    if (m.spec.click) {
      c.classList.add('click');
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const r = c.getBoundingClientRect();
        m.spec.click(m, (e.clientX - r.left) / scale, (e.clientY - r.top) / scale, (k, v) => setParam(m, k, v), e);
      });
    }
  }
}

/* knobs */
const A0 = -135, A1 = 135;
function arcPath(a0, a1, r) {
  const p = (a) => { const t = ((a - 90) * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)]; };
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
function buildKnob(m, key, parent, big) {
  const d = m.spec.params[key];
  if (!d) { console.warn('param desconhecido', m.type, key); return; }
  const w = el('div', 'knob ' + (big ? 'big' : 'sm'), parent);
  const sz = big ? 40 : 28;
  w.innerHTML = `<svg viewBox="-20 -20 40 40" width="${sz}" height="${sz}"><path class="trk"/><path class="arc"/><g class="cap"><circle r="12"/><line x1="0" y1="-5" x2="0" y2="-11.5"/></g></svg><div class="kl"></div>`;
  w.querySelector('.trk').setAttribute('d', arcPath(A0, A1, 17.5));
  const k = { w, d, arc: w.querySelector('.arc'), cap: w.querySelector('.cap'), lab: w.querySelector('.kl'), svg: w.querySelector('svg'), cx: 0, cy: 0, r: 0, n: 0, drag: false, hover: false, mod: -1 };
  m.knobs[key] = k;
  buildModJack(m, key, w);
  updKnob(m, key);

  w.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.jack')) return;
    e.preventDefault(); e.stopPropagation();
    w.setPointerCapture(e.pointerId);
    k.drag = true; k.n = normOf(d, m.params[key]);
    let ly = e.clientY;
    const mv = (ev) => {
      const dy = ly - ev.clientY; ly = ev.clientY;
      k.n = Math.min(1, Math.max(0, k.n + dy * (ev.shiftKey ? 0.0012 : 0.006)));
      setParam(m, key, valOf(d, k.n));
    };
    const up = () => {
      k.drag = false;
      w.removeEventListener('pointermove', mv); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up);
      updKnob(m, key);
    };
    w.addEventListener('pointermove', mv); w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
  });
  w.addEventListener('dblclick', (e) => { if (!e.target.closest('.jack')) setParam(m, key, d.def); });
  w.addEventListener('wheel', (e) => {
    if (e.target.closest('.jack')) return;
    e.preventDefault(); e.stopPropagation();
    const st = d.step ? d.step / (d.max - d.min) + 1e-6 : e.shiftKey ? 0.004 : 0.02;
    setParam(m, key, valOf(d, normOf(d, m.params[key]) - Math.sign(e.deltaY) * st));
  }, { passive: false });
  w.addEventListener('pointerenter', () => { k.hover = true; updKnob(m, key); });
  w.addEventListener('pointerleave', () => { k.hover = false; updKnob(m, key); });
}
function updKnob(m, key) {
  const k = m.knobs[key]; if (!k) return;
  const d = k.d, v = m.params[key], n = normOf(d, v);
  const ang = A0 + (A1 - A0) * n;
  const a0 = d.min < 0 && d.max > 0 ? A0 + (A1 - A0) * normOf(d, 0) : A0;
  const lo = Math.min(a0, ang), hi = Math.max(a0, ang);
  k.arc.setAttribute('d', hi - lo < 1 ? '' : arcPath(lo, hi, 17.5));
  k.cap.setAttribute('transform', `rotate(${ang.toFixed(1)})`);
  const show = k.drag || k.hover || d.opts;
  k.lab.textContent = show ? fmtParam(d, v) : d.label;
  k.w.classList.toggle('live', !!(k.drag || k.hover));
}

/* mini-portas de CV: todo knob/toggle aceita cabo (roda do mouse na porta = profundidade) */
function buildModJack(m, key, parent) {
  const d = m.spec.params[key];
  const j = el('div', 'jack in pm', parent);
  const h = el('div', 'hole mini', j);
  j.dataset.m = m.id; j.dataset.p = '@' + key; j.dataset.d = 'in';
  j.title = 'CV → ' + (d.label || key);
  m.jacks['in:@' + key] = { el: j, h, x: 0, y: 0 };
  j.addEventListener('dblclick', (e) => e.stopPropagation());
  j.addEventListener('wheel', (e) => {
    e.preventDefault(); e.stopPropagation();
    const list = [...cables.values()].filter((c) => c.to.m === m.id && c.to.p === '@' + key);
    if (!list.length) { toast('conecte um cabo aqui para modular ' + (d.label || key)); return; }
    for (const c of list) {
      c.amt = Math.round(Math.max(-1, Math.min(1, (c.amt ?? 0.5) - Math.sign(e.deltaY) * (e.shiftKey ? 0.01 : 0.05))) * 100) / 100;
      send({ t: 'amt', id: c.id, amt: c.amt });
    }
    updModJack(m.id, '@' + key);
    toast('profundidade CV → ' + (d.label || key) + ': ' + Math.round(list[0].amt * 100) + '%');
    save();
  }, { passive: false });
}
function updModJack(mid, port) {
  if (!port || port[0] !== '@') return;
  const m = mods.get(mid); if (!m) return;
  const J = m.jacks['in:' + port]; if (!J) return;
  const list = [...cables.values()].filter((c) => c.to.m === mid && c.to.p === port);
  const lab = m.spec.params[port.slice(1)].label || port.slice(1);
  J.el.classList.toggle('used', list.length > 0);
  if (list.length) {
    const a = list[0].amt ?? 0.5;
    J.el.classList.toggle('neg', a < 0);
    J.el.title = 'CV → ' + lab + ' · profundidade ' + Math.round(a * 100) + '% (roda do mouse ajusta)';
  } else J.el.title = 'CV → ' + lab;
}

/* toggles */
function buildToggle(m, key, parent) {
  const d = m.spec.params[key];
  const w = el('div', 'tog', parent);
  el('i', '', w);
  if (d.label) el('span', 'tl', w).textContent = d.label;
  buildModJack(m, key, w);
  w.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.jack')) return;
    e.stopPropagation();
    setParam(m, key, m.params[key] > 0.5 ? 0 : 1);
  });
  m.togs[key] = w;
  w.classList.toggle('on', m.params[key] > 0.5);
}

function setParam(m, key, v) {
  if (m.params[key] === v) return;
  m.params[key] = v;
  updKnob(m, key);
  if (m.togs[key]) m.togs[key].classList.toggle('on', v > 0.5);
  send({ t: 'param', id: m.id, k: key, v });
  save();
}

/* jacks */
function buildJack(m, port, dir, parent) {
  const j = el('div', 'jack ' + dir, parent);
  const h = el('div', 'hole', j);
  el('span', 'jl', j).textContent = portLabel(m.spec, port);
  j.dataset.m = m.id; j.dataset.p = port; j.dataset.d = dir;
  const J = { el: j, h, x: 0, y: 0 };
  m.jacks[dir + ':' + port] = J;
  // LED da saída: desenhado no canvas de overlay (mudar opacidade de dezenas de elementos DOM por frame
  // obrigava o navegador a re-rasterizar o rack inteiro — era o maior gargalo de FPS)
  if (dir === 'out') m.outLeds.push({ J, key: m.id + '.' + port });
}
function measureJacks(m) {
  const mr = m.el.getBoundingClientRect();
  for (const k in m.jacks) {
    const J = m.jacks[k], r = J.h.getBoundingClientRect();
    J.x = (r.left + r.width / 2 - mr.left) / scale;
    J.y = (r.top + r.height / 2 - mr.top) / scale;
    J.lx = J.x + 12; J.ly = J.y - 9;
  }
  if (m.scr) {
    const r = m.scr.getBoundingClientRect();
    m.sx = (r.left - mr.left) / scale; m.sy = (r.top - mr.top) / scale;
    m.cw = m.scr.clientWidth; m.ch = m.scr.clientHeight;
  }
  dispDirty = true;
  for (const key in m.knobs) {
    const K = m.knobs[key], r = K.svg.getBoundingClientRect();
    K.cx = (r.left + r.width / 2 - mr.left) / scale;
    K.cy = (r.top + r.height / 2 - mr.top) / scale;
    K.r = (r.width / scale) * (17.5 / 40);
  }
}
function jackPos(mid, dir, port) {
  const m = mods.get(mid); if (!m) return null;
  const J = m.jacks[dir + ':' + port]; if (!J) return null;
  return { x: m.px + J.x, y: m.py + J.y };
}

function removeModule(m) {
  for (const c of [...cables.values()]) if (c.from.m === m.id || c.to.m === m.id) removeCable(c.id, true);
  send({ t: 'remove', id: m.id });
  m.el.remove();
  mods.delete(m.id);
  sel.delete(m);
  delete viz[m.id];
  viewDirty = true; dispDirty = true;
  save(); stats();
}

/* ------------------------------------------------------------------ cabos */
function connect(from, to, o = {}) {
  for (const c of cables.values())
    if (c.from.m === from.m && c.from.p === from.p && c.to.m === to.m && c.to.p === to.p) return null;
  const a = jackPos(from.m, 'out', from.p), b = jackPos(to.m, 'in', to.p);
  if (!a || !b) return null;
  let id = o.id;
  if (!id) id = 'c' + cid++;
  else { const n = parseInt(id.slice(1), 10); if (n >= cid) cid = n + 1; }
  const rope = o.rope || new Rope(a.x, a.y, b.x, b.y);
  rope.setLength(a.x, a.y, b.x, b.y);
  const amt = to.p[0] === '@' ? (o.amt ?? 0.5) : undefined;
  const c = { id, from: { ...from }, to: { ...to }, key: from.m + '.' + from.p, color: o.color || nextColor(), rope, pulses: [], lastV: 0, amt };
  cables.set(id, c);
  send({ t: 'connect', id, fm: from.m, fp: from.p, tm: to.m, tp: to.p, amt });
  updModJack(to.m, to.p);
  save(); stats();
  return c;
}
function removeCable(id, silent) {
  if (!cables.has(id)) return;
  const c = cables.get(id);
  cables.delete(id);
  send({ t: 'disconnect', id });
  updModJack(c.to.m, c.to.p);
  if (!silent) save();
  stats();
}
function dropRope(rope, color) { drops.push({ rope, color, life: 1.4 }); }

function startPatch(e, j) {
  const { m: mid, p, d } = j.dataset;
  const pt = toRack(e);
  if (d === 'in') {
    const ex = [...cables.values()].filter((c) => c.to.m === mid && c.to.p === p);
    if (ex.length) {
      const c = ex[ex.length - 1];
      removeCable(c.id);
      patch = { fixed: { ...c.from, d: 'out' }, rope: c.rope, color: c.color, free: pt, amt: c.amt };
    }
  }
  if (!patch) {
    const a = jackPos(mid, d, p);
    patch = { fixed: { m: mid, p, d }, rope: new Rope(a.x, a.y, pt.x, pt.y), color: nextColor(), free: pt };
  }
  rack.classList.add('patching', patch.fixed.d === 'out' ? 'want-in' : 'want-out');
  const mv = (ev) => { patch.free = toRack(ev); };
  const up = (ev) => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
    rack.classList.remove('patching', 'want-in', 'want-out');
    const tj = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.jack');
    const P = patch; patch = null;
    if (tj && tj.dataset.d !== P.fixed.d) {
      const t = { m: tj.dataset.m, p: tj.dataset.p };
      if (P.fixed.d === 'out') { if (connect({ m: P.fixed.m, p: P.fixed.p }, t, { rope: P.rope, color: P.color, amt: P.amt })) return; }
      else { P.rope.reverse(); if (connect(t, { m: P.fixed.m, p: P.fixed.p }, { rope: P.rope, color: P.color, amt: P.amt })) return; }
    }
    dropRope(P.rope, P.color);
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
}

/* ------------------------------------------------------------------ mover módulos (individual ou em grupo) */
function overlaps(a, x, y, w, h) { return x < a.x + a.spec.w && x + w > a.x && y < a.y + a.spec.h && y + h > a.y; }
function canPlace(m, gx, gy) {
  const { w, h } = m.spec;
  if (gx < 0 || gy < 0 || gx + w > COLS || gy + h > ROWS) return { ok: false };
  const hit = [...mods.values()].filter((o) => o !== m && overlaps(o, gx, gy, w, h));
  if (!hit.length) return { ok: true };
  if (hit.length === 1) {
    const B = hit[0];
    if (B.spec.w === w && B.spec.h === h && B.x === gx && B.y === gy) return { ok: true, swap: B };
  }
  return { ok: false };
}
function canPlaceGroup(group, dx, dy) {
  if (group.length === 1) { const g = group[0]; return canPlace(g, g.x + dx, g.y + dy); }
  const inG = new Set(group);
  for (const g of group) {
    const x = g.x + dx, y = g.y + dy;
    if (x < 0 || y < 0 || x + g.spec.w > COLS || y + g.spec.h > ROWS) return { ok: false };
    for (const o of mods.values()) if (!inG.has(o) && overlaps(o, x, y, g.spec.w, g.spec.h)) return { ok: false };
  }
  return { ok: true };
}
const ghosts = [];
function ghostEls(n) {
  while (ghosts.length < n) ghosts.push(el('div', 'ghost', rack));
  ghosts.forEach((g, i) => { if (i >= n) g.style.display = 'none'; });
  return ghosts;
}
function startModDrag(e, m) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  if (e.shiftKey || e.ctrlKey) { toggleSel(m); return; }
  if (!sel.has(m)) setSel([m]);
  const group = [...sel];
  const p0 = toRack(e), st = group.map((g) => [g.px, g.py]);
  const gh = ghostEls(group.length);
  let dxC = 0, dyC = 0, res = { ok: true }, moved = false;
  const mv = (ev) => {
    const p = toRack(ev), dx = p.x - p0.x, dy = p.y - p0.y;
    if (!moved && Math.hypot(dx, dy) * scale < 3) return;
    if (!moved) { moved = true; dragGroup = group; rack.classList.add('show-grid'); group.forEach((g) => g.el.classList.add('dragging')); }
    group.forEach((g, i) => { g.px = st[i][0] + dx; g.py = st[i][1] + dy; g.el.style.left = g.px + 'px'; g.el.style.top = g.py + 'px'; });
    dispDirty = true;
    dxC = Math.round(dx / CELL); dyC = Math.round(dy / CELL);
    res = canPlaceGroup(group, dxC, dyC);
    group.forEach((g, i) => {
      const G = gh[i];
      Object.assign(G.style, {
        display: 'block', width: mW(g) + 'px', height: mH(g) + 'px',
        left: (g.x + dxC) * CELL + GAP / 2 + 'px', top: (g.y + dyC) * CELL + GAP / 2 + 'px',
      });
      G.classList.toggle('bad', !res.ok); G.classList.toggle('swap', !!res.swap);
    });
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
    ghostEls(0);
    dragGroup = null; dispDirty = true;
    rack.classList.remove('show-grid');
    group.forEach((g) => g.el.classList.remove('dragging'));
    if (moved && res.ok) {
      if (res.swap) { res.swap.x = m.x; res.swap.y = m.y; place(res.swap); }
      for (const g of group) { g.x += dxC; g.y += dyC; }
    }
    group.forEach(place);
    if (moved) save();
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
}
function findFree(w, h, px = 0, py = 0) {
  const fake = { spec: { w, h } };
  const free = (x, y) => { const r = canPlace(fake, x, y); return r.ok && !r.swap; };
  if (free(px, py)) return [px, py];
  const spots = [];
  for (let y = 0; y <= ROWS - h; y++) for (let x = 0; x <= COLS - w; x++) spots.push([x, y]);
  spots.sort((a, b) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(b[0] - px, b[1] - py));
  return spots.find(([x, y]) => free(x, y)) || null;
}

/* ------------------------------------------------------------------ menus */
const menu = $('#menu');
function showMenu(cx, cy, items, wide) {
  menu.innerHTML = '';
  menu.classList.toggle('wide', !!wide);
  for (const it of items) {
    if (it.header) { el('div', 'mh', menu).textContent = it.header; continue; }
    const b = el('div', 'mi', menu);
    if (it.swatch) { const s = el('i', 'sw', b); s.style.background = it.swatch; }
    if (it.key) el('i', 'key', b).textContent = it.key;
    if (!it.fn) b.classList.add('static');
    const t = el('div', 'mt', b);
    el('b', '', t).textContent = it.label;
    if (it.desc) el('span', '', t).textContent = it.desc;
    if (it.hint) el('em', '', b).textContent = it.hint;
    if (it.danger) b.classList.add('danger');
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button !== 0 || !it.fn) return; hideMenu(); it.fn(); });
  }
  menu.style.display = 'block';
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(cx, window.innerWidth - r.width - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(cy, window.innerHeight - r.height - 8)) + 'px';
}
function hideMenu() { menu.style.display = 'none'; }
window.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) hideMenu(); });

rack.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const j = e.target.closest('.jack');
  if (j) { e.preventDefault(); startPatch(e, j); return; }
  if (e.target === rack) { e.preventDefault(); startBand(e); }
});
stage.addEventListener('pointerdown', (e) => {
  if (e.button === 0 && e.target === stage) setSel([]);
});
stage.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (suppressMenu) { suppressMenu = false; return; }
  const j = e.target.closest('.jack');
  if (j) {
    const { m, p, d } = j.dataset;
    for (const c of [...cables.values()]) {
      if ((d === 'in' && c.to.m === m && c.to.p === p) || (d === 'out' && c.from.m === m && c.from.p === p)) {
        removeCable(c.id); dropRope(c.rope, c.color);
      }
    }
    return;
  }
  const mEl = e.target.closest('.mod');
  if (mEl) {
    if (!e.target.closest('.hd')) return;
    const m = [...mods.values()].find((x) => x.el === mEl);
    if (sel.size > 1 && sel.has(m)) {
      showMenu(e.clientX, e.clientY, [
        { label: `Duplicar ${sel.size} módulos`, hint: 'Ctrl+D', fn: duplicateSel },
        { label: `Remover ${sel.size} módulos`, hint: 'Del', danger: true, fn: removeSelected },
      ]);
      return;
    }
    showMenu(e.clientX, e.clientY, [
      { label: 'Duplicar', hint: 'Ctrl+D', fn: () => { setSel([m]); duplicateSel(); } },
      { label: 'Resetar parâmetros', fn: () => { for (const k in m.spec.params) setParam(m, k, m.spec.params[k].def); } },
      { label: 'Desconectar tudo', fn: () => { for (const c of [...cables.values()]) if (c.from.m === m.id || c.to.m === m.id) { removeCable(c.id); dropRope(c.rope, c.color); } } },
      { label: 'Remover ' + m.spec.title, hint: 'Del', danger: true, fn: () => removeModule(m) },
    ]);
    return;
  }
  const p = toRack(e);
  if (p.x < 0 || p.y < 0 || p.x > RW || p.y > RH) return;
  const gx = Math.floor(p.x / CELL), gy = Math.floor(p.y / CELL);
  const items = [];
  for (const [cat, list] of Object.entries(CATS)) {
    items.push({ header: cat });
    for (const t of list) {
      const s = SPECS[t];
      items.push({
        label: s.title, desc: s.desc, hint: `${s.w}×${s.h}`, swatch: SKINS[s.skin].bg,
        fn: () => {
          const pos = findFree(s.w, s.h, Math.min(gx, COLS - s.w), Math.min(gy, ROWS - s.h));
          if (!pos) { toast('sem espaço no rack para ' + s.title + ' (' + s.w + '×' + s.h + ')'); return; }
          setSel([createModule(t, pos[0], pos[1])]); save();
        },
      });
    }
  }
  showMenu(e.clientX, e.clientY, items, true);
});

/* ------------------------------------------------------------------ patches */
let saveT = 0;
function serialize() {
  return {
    v: 1,
    mods: [...mods.values()].map((m) => ({ id: m.id, type: m.type, x: m.x, y: m.y, params: m.params })),
    cables: [...cables.values()].map((c) => ({ id: c.id, from: c.from, to: c.to, color: c.color, amt: c.amt })),
  };
}
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem('eter.patch', JSON.stringify(serialize())); } catch {} }, 400);
}
function clearAll() {
  for (const c of [...cables.values()]) removeCable(c.id, true);
  for (const m of [...mods.values()]) removeModule(m);
  sel.clear();
  nid = 1; cid = 1;
}
function loadPatch(p) {
  clearAll();
  for (const m of p.mods || []) createModule(m.type, m.x, m.y, m.params, m.id);
  for (const c of p.cables || []) if (mods.has(c.from.m) && mods.has(c.to.m)) connect(c.from, c.to, { id: c.id, color: c.color, amt: c.amt });
  save(); stats();
}
function stats() {
  $('#stats').textContent = `${mods.size} módulos · ${cables.size} cabos` + (sel.size ? ` · ${sel.size} selecionado${sel.size > 1 ? 's' : ''}` : '');
}

$('#power').onclick = togglePower;
function loadDemo(d) { loadPatch(d.patch); fitView(); toast(`demo ${d.key} · ${d.name} carregado`); }
$('#demo').onclick = () => {
  const r = $('#demo').getBoundingClientRect();
  showMenu(r.left, r.bottom + 6, [
    { header: 'DEMOS · atalho: Shift + letra' },
    ...DEMOS.map((d) => ({ key: d.key, label: d.name, desc: d.desc, fn: () => loadDemo(d) })),
  ]);
};
function clearRack() {
  for (const c of [...cables.values()]) dropRope(c.rope, c.color);
  clearAll(); createModule('OUTPUT', 15, 7); save(); fullView();
  toast('rack limpo · clique-direito no vazio para adicionar módulos');
}
$('#clear').onclick = clearRack;
function savePatch() {
  const blob = new Blob([JSON.stringify(serialize(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'patch-eter.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#save').onclick = savePatch;
$('#open').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { loadPatch(JSON.parse(await f.text())); fitView(); toast('patch carregado: ' + f.name); }
  catch (err) { toast('arquivo inválido'); }
  e.target.value = '';
};
$('#fit').onclick = fitView;
$('#full').onclick = fullView;
const ALPHAS = [1, 0.55, 0.18];
function cycleCables() {
  cableAlpha = ALPHAS[(ALPHAS.indexOf(cableAlpha) + 1) % ALPHAS.length];
  $('#cab').classList.toggle('dim1', cableAlpha === ALPHAS[1]);
  $('#cab').classList.toggle('dim2', cableAlpha === ALPHAS[2]);
  toast('cabos: ' + Math.round(cableAlpha * 100) + '%');
}
$('#cab').onclick = cycleCables;
const HELP = [
  ['Espaço', 'tocar / pausar'],
  ['roda do mouse', 'zoom (afastar volta ao rack inteiro)'],
  ['botão direito/meio + arrastar', 'mover a vista'],
  ['clique-direito no vazio', 'adicionar módulo'],
  ['clique-direito no título', 'menu do módulo'],
  ['clique-direito na porta', 'desconectar cabos'],
  ['arrastar no vazio', 'selecionar (Shift soma)'],
  ['Del · Ctrl+D · Ctrl+A', 'remover · duplicar · tudo'],
  ['bolinha no knob', 'entrada de CV (roda = profundidade)'],
  ['duplo clique no knob', 'valor padrão (Shift = fino)'],
  ['F · 0 · + / −', 'enquadrar · rack inteiro · zoom'],
  ['C', 'opacidade dos cabos'],
  ['Ctrl+S · Ctrl+O', 'salvar · abrir patch'],
  ['Shift + A…' + DEMOS[DEMOS.length - 1].key, 'carregar demo'],
];
$('#help').onclick = () => {
  const r = $('#help').getBoundingClientRect();
  showMenu(r.right - 440, r.bottom + 6, [{ header: 'ATALHOS' }, ...HELP.map(([k, d]) => ({ label: d.toUpperCase(), hint: k }))]);
};
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'd') { e.preventDefault(); duplicateSel(); return; }
  if (e.ctrlKey && k === 'a') { e.preventDefault(); setSel([...mods.values()]); return; }
  if (e.ctrlKey && k === 's') { e.preventDefault(); savePatch(); return; }
  if (e.ctrlKey && k === 'o') { e.preventDefault(); $('#file').click(); return; }
  if (e.ctrlKey) return;
  if (e.shiftKey && /^[a-z]$/.test(k)) {
    const d = DEMOS.find((x) => x.key.toLowerCase() === k);
    if (d) { loadDemo(d); return; }
  }
  if (k === 'c') cycleCables();
  else if (k === 'f') fitView();
  else if (k === '0') fullView();
  else if (k === 'escape') { setSel([]); hideMenu(); }
  else if (k === 'delete' || k === 'backspace') removeSelected();
  else if (k === '+' || k === '=') zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, 1.2);
  else if (k === '-') zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, 1 / 1.2);
  else if (e.code === 'Space') { e.preventDefault(); togglePower(); }
});

/* ------------------------------------------------------------------ loop de animação
 * Desempenho:
 *  · só desenha módulos visíveis na tela (e só eles são pedidos ao motor);
 *  · se o desenho dos displays passar do orçamento, alterna metade dos módulos por frame;
 *  · o estado visual é pedido ao motor uma vez por frame (sem fila acumulando se a UI atrasar). */
let last = performance.now(), fno = 0, drawMs = 0, cabMs = 0, frameMs = 0, halve = false, visKey = '';
function updVisible() {
  viewDirty = false;
  const W = stage.clientWidth, H = stage.clientHeight, m0 = 40 / scale;
  const x0 = -tx / scale - m0, y0 = -ty / scale - m0, x1 = (W - tx) / scale + m0, y1 = (H - ty) / scale + m0;
  const ids = [];
  for (const m of mods.values()) {
    m.vis = m.px < x1 && m.px + mW(m) > x0 && m.py < y1 && m.py + mH(m) > y0;
    if (m.vis) ids.push(m.id);
  }
  const key = ids.join(',');
  if (key !== visKey) { visKey = key; send({ t: 'vis', ids }); }
}
const hits = (a, b) => a.px < b.px + mW(b) && a.px + mW(a) > b.px && a.py < b.py + mH(b) && a.py + mH(a) > b.py;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  fno++;
  if (viewDirty) updVisible();
  const t0 = performance.now();
  // displays: canvas único; módulos que não redesenham neste frame (modo "metade") mantêm os pixels.
  // Se a vista ou a posição de algum módulo mudou, limpa tudo e redesenha todos.
  const kd = dpr(), all = dispDirty;
  if (all) { dg.setTransform(1, 0, 0, 1, 0, 0); dg.clearRect(0, 0, dispCv.width, dispCv.height); dispDirty = false; }
  // arrastando: o grupo arrastado é desenhado por último e os displays que ele cobre são omitidos
  const order = dragGroup ? [...[...mods.values()].filter((m) => !dragGroup.includes(m) && !dragGroup.some((g) => hits(g, m))), ...dragGroup] : mods.values();
  for (const m of order) {
    if (!m.vis) continue;
    if (m.scr && m.spec.draw && (all || !(halve && (m.ix + fno) & 1))) {
      dg.setTransform(kd * scale, 0, 0, kd * scale, kd * (tx + (m.px + m.sx) * scale), kd * (ty + (m.py + m.sy) * scale));
      dg.save();
      dg.beginPath(); dg.roundRect(0, 0, m.cw, m.ch, 5); dg.clip();
      try { m.spec.draw(dg, m.cw, m.ch, m, viz[m.id] || {}, t, halve ? dt * 2 : dt); }
      catch (err) { if (!m.err) { m.err = true; console.error(m.type, err); } }
      dg.restore();
    }
    const pm = pmv[m.id];
    for (const key in m.togs) {
      const on = pm && key in pm ? pm[key] > 0.5 : null, T = m.togs[key];
      if (on !== T._mod) { T._mod = on; T.classList.toggle('modon', on === true); T.classList.toggle('modoff', on === false); }
    }
  }
  const ms = performance.now() - t0;
  drawMs += (ms - drawMs) * 0.08;
  if (!halve && drawMs > 7) halve = true;
  else if (halve && drawMs < 2.5) halve = false;
  const t1 = performance.now();
  drawCables(t, dt);
  const t2 = performance.now();
  cabMs += (t2 - t1 - cabMs) * 0.08;
  frameMs += (t2 - now - frameMs) * 0.08;
  if (node && (!vizWait || now - vizAsk > 400)) { vizWait = true; vizAsk = now; node.port.postMessage({ t: 'req' }); }
  requestAnimationFrame(frame);
}

// LEDs das saídas (verde = positivo, vermelho = negativo; brilho = nível) e ponto de modulação nos knobs com CV
const LED_A = [], LED_R = [];
for (let q = 0; q <= 10; q++) { LED_A.push(`rgba(125,255,168,${(0.1 + 0.09 * q).toFixed(2)})`); LED_R.push(`rgba(255,122,122,${(0.1 + 0.09 * q).toFixed(2)})`); }
function drawIndicators() {
  for (const m of mods.values()) {
    if (!m.vis) continue;
    for (const o of m.outLeds) {
      const i = lvAt(o.key), a = i >= 0 ? Math.min(1, lvArr[i]) : 0, q = Math.round(a * 10);
      cg.fillStyle = i >= 0 && lvArr[i + 1] < -0.02 ? LED_R[q] : LED_A[q];
      cg.beginPath(); cg.arc(m.px + o.J.lx, m.py + o.J.ly, 2.6, 0, Math.PI * 2); cg.fill();
    }
    const pm = pmv[m.id];
    if (!pm) continue;
    for (const key in pm) {
      const K = m.knobs[key]; if (!K) continue;
      const a = ((A0 + (A1 - A0) * pm[key] - 90) * Math.PI) / 180;
      const x = m.px + K.cx + K.r * Math.cos(a), y = m.py + K.cy + K.r * Math.sin(a);
      cg.beginPath(); cg.arc(x, y, 3.2, 0, Math.PI * 2);
      cg.fillStyle = '#7dffa8'; cg.fill(); cg.strokeStyle = 'rgba(0,0,0,.5)'; cg.lineWidth = 1; cg.stroke();
    }
  }
}

function drawCables(t, dt) {
  const k = dpr();
  cg.setTransform(1, 0, 0, 1, 0, 0);
  cg.clearRect(0, 0, cablesCv.width, cablesCv.height);
  cg.setTransform(k * scale, 0, 0, k * scale, k * tx, k * ty);
  cg.lineCap = 'round'; cg.lineJoin = 'round';
  drawIndicators();
  const floor = RH - 4;
  cg.globalAlpha = cableAlpha;
  for (const c of cables.values()) {
    const a = jackPos(c.from.m, 'out', c.from.p), b = jackPos(c.to.m, 'in', c.to.p);
    if (!a || !b) continue;
    c.rope.step(a, b, dt, floor);
    const i = lvAt(c.key);
    const lvl = i >= 0 ? Math.min(1, lvArr[i]) : 0, val = i >= 0 ? lvArr[i + 1] : 0;
    const fm = mods.get(c.from.m);
    if (fm && fm.spec.gates && fm.spec.gates.includes(c.from.p)) {
      if (val > 0.5 && c.lastV <= 0.5 && c.pulses.length < 6) c.pulses.push({ t: 0 });
      c.lastV = val;
    }
    if (c.pulses.length) {
      for (const p of c.pulses) p.t += dt * 2.2;
      if (c.pulses[0].t >= 1) c.pulses = c.pulses.filter((p) => p.t < 1);
    }
    c.rope.draw(cg, c.color, lvl, t, c.pulses);
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.rope.step(null, null, dt);
    d.life -= dt;
    if (d.life <= 0) { drops.splice(i, 1); continue; }
    cg.globalAlpha = cableAlpha * Math.min(1, d.life);
    d.rope.draw(cg, d.color, 0, t, null);
  }
  cg.globalAlpha = 1;
  if (patch) {
    const a = jackPos(patch.fixed.m, patch.fixed.d, patch.fixed.p);
    if (a) {
      patch.rope.base = Math.hypot(patch.free.x - a.x, patch.free.y - a.y) * 1.05 + 30;
      patch.rope.step(a, patch.free, dt, floor);
      patch.rope.draw(cg, patch.color, 0, t, null);
    }
  }
}

window.__eter = {
  viz, mods, cables, sel, connect, fitView, fullView, loadPatch, DEMOS,
  lv: (key) => { const i = lvAt(key); return i < 0 ? null : [lvArr[i], lvArr[i + 1]]; },
  get perf() { return { drawMs, cabMs, frameMs, halve }; },
  get ctx() { return actx; }, get view() { return { scale, tx, ty }; },
};

/* ------------------------------------------------------------------ boot */
async function boot() {
  layout();
  fullView();
  window.addEventListener('resize', () => { layout(); });
  await initAudio();
  let p = null;
  try { p = JSON.parse(localStorage.getItem('eter.patch') || 'null'); } catch {}
  loadPatch(p && p.mods && p.mods.length ? p : DEMO);
  fitView();
  document.fonts?.ready?.then(layout);
  setTimeout(layout, 400);
  requestAnimationFrame(frame);
}
boot();
