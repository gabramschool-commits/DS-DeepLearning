/* ═══════════════════════════════════════════════════════════════════════
   lab-toys.mjs — the interactive bits of the portfolio.

   One file, four toys. Each is a MyST "anywidget": drop this into any
   page or notebook markdown cell and pick the toy with the JSON body.

       :::{anywidget} assets/widgets/lab-toys.mjs
       { "toy": "network" }
       :::

   toy = "network"    Lab 2 + 3: the 3-2-1 network, alive. Flip inputs, train.
   toy = "kernel"     Lab 6: paint pixels, watch a 3×3 kernel read them.
   toy = "smoothing"  Label-smoothing post: turn ε, see the real results.
   toy = "fx"         Site-wide extras (corner buddy, click sparks, progress
                      bar). Lives in footer.md so it loads on every page.

   No dependencies, no build step. Everything draws on a tiny canvas that is
   scaled up by a whole number, so every pixel on the page is the same size.
   ═══════════════════════════════════════════════════════════════════════ */

// ───────────────────────────── theme ──────────────────────────────────
// Colours come from the CSS variables in assets/custom.css, so the toys
// follow the page's light / dark switch. Fallbacks keep them usable alone.
const FALLBACK = {
  ink: '#272052', ink2: '#5B5587', paper: '#F5F3FF', surface: '#FFFFFF',
  line: '#D9D3F7', cool: '#6C7BFF', warm: '#FF6F91', spark: '#FFC857',
  mint: '#2FD6AE', edge: '#272052',
};

function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  const t = {};
  for (const k of Object.keys(FALLBACK)) {
    t[k] = (cs.getPropertyValue('--p-' + k) || '').trim() || FALLBACK[k];
  }
  t.dark = document.documentElement.classList.contains('dark');
  // Creature outline: dark ink by day, pale lavender by night so the curl
  // and feet still read against a dark panel.
  t.outline = t.dark ? '#E4DEFF' : '#2A2156';
  t.face = '#2A2156';
  return t;
}

function watchTheme(cb) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
  return () => mo.disconnect();
}

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────────────────────────── pixel canvas ───────────────────────────
// A canvas drawn at "art" resolution and scaled up with nearest-neighbour.
class Pix {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.w = 0; this.h = 0; this.scale = 1;
  }
  size(w, h, scale) {
    if (this.c.width !== w) this.c.width = w;
    if (this.c.height !== h) this.c.height = h;
    this.c.style.width = w * scale + 'px';
    this.c.style.height = h * scale + 'px';
    this.w = w; this.h = h; this.scale = scale;
  }
  clear() { this.g.clearRect(0, 0, this.w, this.h); }
  rect(x, y, w, h, col) { this.g.fillStyle = col; this.g.fillRect(Math.round(x), Math.round(y), w, h); }
  px(x, y, col) { this.rect(x, y, 1, 1, col); }
  box(x, y, w, h, col) {            // 1px outline rectangle
    this.rect(x, y, w, 1, col); this.rect(x, y + h - 1, w, 1, col);
    this.rect(x, y, 1, h, col); this.rect(x + w - 1, y, 1, h, col);
  }
  line(x0, y0, x1, y1, col, thick = 1, dash = 0) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, i = 0;
    for (;;) {
      if (!dash || (i % (dash * 2)) < dash) this.rect(x0, y0, 1, thick, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      i++;
    }
  }
  // rows: array of strings, one char per pixel; pal: char -> colour
  sprite(rows, x, y, pal) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row[c]];
        if (col) this.px(x + c, y + r, col);
      }
    }
  }
  text(str, x, y, col) {
    let cx = Math.round(x);
    for (const ch of String(str).toUpperCase()) {
      const g = FONT[ch];
      if (!g) { cx += 3; continue; }
      const w = g.length / 5;
      for (let i = 0; i < g.length; i++) {
        if (g[i] === '1') this.px(cx + (i % w), y + ((i / w) | 0), col);
      }
      cx += w + 1;
    }
    return cx - x - 1;
  }
  textW(str) {
    let w = 0;
    for (const ch of String(str).toUpperCase()) { const g = FONT[ch]; w += (g ? g.length / 5 : 2) + 1; }
    return Math.max(0, w - 1);
  }
  textC(str, cx, y, col) { return this.text(str, Math.round(cx - this.textW(str) / 2), y, col); }
}

// 3×5 pixel font (glyph = 5 rows, read left→right, top→bottom).
const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
  '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
  '6': '111100111101111', '7': '111001001010010', '8': '111101111101111',
  '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011',
  D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111',
  J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111',
  V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '.': '00001', ':': '01010', '-': '000000111000000', '+': '000010111010000',
  '=': '000111000111000', '>': '100010001010100', '<': '001010100010001',
  '%': '101001010100101', '^': '010101000000000', '/': '001001010100100',
  ' ': '0000000000',
};

// ───────────────────────────── the neurons ────────────────────────────
// 16×16 blob creatures. State is a palette swap:
//   cool = asleep (z ≤ 0), warm = awake, mint = on target.
// Want your own character? Redraw BODY (k outline, b base, h light,
// s shade) and the face parts below; every toy picks it up.
const RAMP = {
  warm: { h: '#FFC9D6', b: '#FF8FA8', s: '#E3608B', c: '#F7507F' },
  cool: { h: '#CAD1FF', b: '#8E9BFF', s: '#6570E0', c: '#8E9BFF' },
  mint: { h: '#C2F8E8', b: '#62E3C0', s: '#2FB698', c: '#FF8FA8' },
};

const BODY = {
  // rest
  A: { eye: 7, top: 3, rows: [
    '................', '................', '................',
    '.....kkkkkk.....',
    '...kkhhhbbbkk...',
    '..khhbbbbbbbbk..',
    '.khbbbbbbbbbbbk.',
    '.khbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbsk.',
    '.kbbbbbbbbbbbsk.',
    '.kbbbbbbbbbbssk.',
    '..kbsssssssssk..',
    '...kkkkkkkkkk...',
    '....kk....kk....',
    '................'] },
  // breath: head one pixel lower, feet planted
  B: { eye: 8, top: 4, rows: [
    '................', '................', '................', '................',
    '.....kkkkkk.....',
    '...kkhhhbbbkk...',
    '..khhbbbbbbbbk..',
    '.khbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbsk.',
    '.kbbbbbbbbbbbsk.',
    '.kbbbbbbbbbbssk.',
    '..kbsssssssssk..',
    '...kkkkkkkkkk...',
    '....kk....kk....',
    '................'] },
  // squash: wider and lower, for landings and gulps
  C: { eye: 8, top: 5, squash: true, rows: [
    '................', '................', '................', '................', '................',
    '....kkkkkkkk....',
    '..kkhhhbbbbbkk..',
    '.khhbbbbbbbbbbk.',
    'khbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbsk',
    'kbbbbbbbbbbbbssk',
    '.kbbbbbbbbbbssk.',
    '..kssssssssssk..',
    '...kkkkkkkkkk...',
    '....kk....kk....',
    '................'] },
};
// face parts: [dx, dy] from (0, eye row)
const EYES = {
  open:   [[5, 0], [5, 1], [10, 0], [10, 1]],
  closed: [[4, 1], [5, 1], [10, 1], [11, 1]],
  happy:  [[4, 1], [5, 0], [6, 1], [9, 1], [10, 0], [11, 1]],
  squint: [[5, 0], [10, 0]],
  wink:   [[5, 0], [5, 1], [10, 1], [11, 1]],
  worry:  [[5, 1], [4, 0], [10, 1], [11, 0]],
};
const MOUTH = {
  smile: [[7, 3], [8, 3]],
  o:     [[7, 3]],
  open:  [[7, 3], [8, 3], [7, 4], [8, 4]],
  flat:  [[6, 3], [7, 3], [8, 3], [9, 3]],
  smug:  [[7, 3], [8, 3], [9, 2]],
  none:  [],
};
const CHEEKS = [[3, 2], [4, 2], [11, 2], [12, 2]];
// the curl: [dx, dy] from (0, top row)
const AHOGE = {
  up:    [[9, -3], [10, -3], [8, -2], [11, -2], [8, -1]],
  droop: [[9, -2], [10, -2], [8, -1], [11, -1]],
  flat:  [[9, -1], [10, -1], [11, -1]],
};

/** Draw a creature with its 16×16 box at (x, y). Feet sit on row y+14. */
function drawCreature(pix, x, y, th, o = {}) {
  const body = BODY[o.body || 'A'];
  const r = RAMP[o.ramp || 'warm'];
  pix.sprite(body.rows, x, y, { k: th.outline, b: r.b, h: r.h, s: r.s });
  let eyes = o.eyes || 'open';
  if (body.squash && eyes === 'open') eyes = 'squint';
  const md = body.squash ? -1 : 0;
  for (const [dx, dy] of EYES[eyes]) pix.px(x + dx, y + body.eye + dy, th.face);
  for (const [dx, dy] of MOUTH[o.mouth || 'smile']) pix.px(x + dx, y + body.eye + dy + md, th.face);
  if (o.cheeks !== false) for (const [dx, dy] of CHEEKS) pix.px(x + dx, y + body.eye + dy + md, r.c);
  const curl = AHOGE[o.ahoge || (body.squash ? 'flat' : 'up')];
  for (const [dx, dy] of curl) if (body.top + dy >= 0) pix.px(x + dx, y + body.top + dy, th.outline);
}

// hop: integer y offsets for a small jump, then a squash on landing
const HOP = [0, -2, -4, -5, -6, -6, -5, -4, -2, 0];
function hopOffset(t, dur = 340) {
  if (t < 0 || t >= dur) return 0;
  return HOP[Math.min(HOP.length - 1, (t / dur * HOP.length) | 0)];
}

// ───────────────────────────── small helpers ──────────────────────────
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 2) => {
  const s = Math.abs(v) < 0.5 * Math.pow(10, -d) ? (0).toFixed(d) : v.toFixed(d);
  return s.replace('-', '−');
};
const signed = (v, d = 2) => (v < 0 ? '− ' : '+ ') + Math.abs(v).toFixed(d);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) e.append(kid);
  return e;
}

/** Run `frame(dt, now)` only while the element is on screen and the tab is visible. */
function loop(el, frame) {
  let raf = 0, last = 0, visible = true, alive = true;
  const tick = (now) => {
    raf = 0;
    if (!alive) return;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    frame(dt, now);
    if (visible && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (alive && !raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); kick(); }, { rootMargin: '80px' });
  io.observe(el);
  document.addEventListener('visibilitychange', kick);
  kick();
  return { kick, stop() { alive = false; if (raf) cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', kick); } };
}

// ───────────────────────────── shared styles ──────────────────────────
// Lives inside each widget's shadow root. Reads the page's CSS variables.
const TOY_CSS = `
:host { display: block; }
* { box-sizing: border-box; }
.toy {
  --ink: var(--p-ink, #272052); --ink2: var(--p-ink2, #5B5587);
  --surface: var(--p-surface, #fff); --paper: var(--p-paper, #F5F3FF);
  --line: var(--p-line, #D9D3F7); --edge: var(--p-edge, #272052);
  --cool: var(--p-cool, #6C7BFF); --warm: var(--p-warm, #FF6F91);
  --spark: var(--p-spark, #FFC857); --mint: var(--p-mint, #2FD6AE);
  --cool-ink: var(--p-cool-ink, #4347D6); --warm-ink: var(--p-warm-ink, #C2255C);
  --u: var(--p-u, 3px);
  --display: var(--p-font-display, 'Pixelify Sans', ui-monospace, monospace);
  --body: var(--p-font-body, 'Nunito', system-ui, sans-serif);
  --mono: var(--p-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-family: var(--body); color: var(--ink); font-size: 15px; line-height: 1.5;
  margin: calc(var(--u) * 2) calc(var(--u) * 3) calc(var(--u) * 3) var(--u);
}
.stage {
  position: relative; background-color: var(--surface);
  background-image: radial-gradient(var(--line) 1.5px, transparent 1.6px);
  background-size: 24px 24px; background-position: 12px 12px;
  padding: 12px;
  box-shadow:
    calc(var(--u) * -1) 0 0 0 var(--edge), var(--u) 0 0 0 var(--edge),
    0 calc(var(--u) * -1) 0 0 var(--edge), 0 var(--u) 0 0 var(--edge),
    calc(var(--u) * 3) calc(var(--u) * 2) 0 0 var(--p-shadow, rgba(39,32,82,.9)),
    calc(var(--u) * 2) calc(var(--u) * 3) 0 0 var(--p-shadow, rgba(39,32,82,.9));
}
.screen { display: flex; justify-content: center; min-height: 120px; }
canvas { display: block; image-rendering: pixelated; image-rendering: crisp-edges; touch-action: manipulation; }
canvas.paint { touch-action: none; cursor: crosshair; }
.row { display: flex; flex-wrap: wrap; gap: 10px 12px; align-items: center; margin-top: 12px; }
.row.tight { gap: 8px; }
.grow { flex: 1 1 auto; }
.label {
  font-family: var(--display); font-size: 14px; letter-spacing: .04em; text-transform: uppercase; color: var(--ink2);
}
.label.raw { text-transform: none; font-size: 15px; }
button, .seg label {
  font-family: var(--display); font-size: 16px; line-height: 1; color: var(--ink);
  background: var(--surface); border: 0; padding: 9px 12px 8px; cursor: pointer;
  margin: var(--u);
  box-shadow:
    calc(var(--u) * -1) 0 0 0 var(--edge), var(--u) 0 0 0 var(--edge),
    0 calc(var(--u) * -1) 0 0 var(--edge), 0 var(--u) 0 0 var(--edge),
    0 calc(var(--u) * 2) 0 0 var(--edge);
  transition: transform .06s steps(2), box-shadow .06s steps(2), background-color .12s;
  -webkit-tap-highlight-color: transparent; user-select: none;
}
button:hover, .seg label:hover { background: var(--paper); }
button:active, button.down {
  transform: translateY(var(--u));
  box-shadow:
    calc(var(--u) * -1) 0 0 0 var(--edge), var(--u) 0 0 0 var(--edge),
    0 calc(var(--u) * -1) 0 0 var(--edge), 0 var(--u) 0 0 var(--edge),
    0 var(--u) 0 0 var(--edge);
}
button:focus-visible, input:focus-visible + label, input[type=range]:focus-visible {
  outline: 3px solid var(--cool); outline-offset: 4px;
}
button[disabled] { opacity: .55; cursor: default; }
button.go { background: var(--spark); color: #272052; }
button.go:hover { background: #FFD884; }
button.on { background: var(--spark); color: #272052; }
button.bit { min-width: 62px; display: inline-flex; gap: 8px; align-items: baseline; justify-content: center; }
button.bit b { font-weight: 700; font-size: 18px; }
button.bit i { font-style: normal; opacity: .7; font-size: 13px; }
.seg { display: inline-flex; align-items: center; }
.seg input { position: absolute; opacity: 0; pointer-events: none; }
.seg label { margin-right: 0; font-size: 14px; padding: 8px 9px 7px; }
.seg input:checked + label { background: var(--ink); color: var(--surface); }
.readout {
  font-family: var(--mono); font-size: 12.5px; line-height: 1.55; color: var(--ink);
  background: var(--paper); padding: 8px 10px; margin-top: 12px; min-height: 3.6em;
  border-left: var(--u) solid var(--cool); overflow-wrap: anywhere;
}
.readout b { font-weight: 700; }
.readout .w { color: var(--warm-ink); } .readout .c { color: var(--cool-ink); }
.status { font-size: 14.5px; margin-top: 10px; min-height: 2.9em; color: var(--ink); }
.status b { font-family: var(--display); font-weight: 500; letter-spacing: .02em; }
.chips { display: flex; flex-wrap: wrap; gap: 6px 14px; font-family: var(--mono); font-size: 12.5px; color: var(--ink2); }
.chips b { color: var(--ink); font-weight: 700; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 520px) {
  .toy { font-size: 14px; }
  button, .seg label { font-size: 15px; padding: 9px 10px 8px; }
  .readout { font-size: 11.5px; }
}
@media (prefers-reduced-motion: reduce) { button { transition: none; } }
`;

// MyST re-mounts widgets when the theme flips or you come back to a page.
// Each toy parks its state here on the way out and picks it up on the way in.
const MEMORY = {};

function mount(el, cls = '') {
  const style = h('style', { text: TOY_CSS });
  const root = h('div', { class: 'toy ' + cls });
  el.append(style, root);
  return root;
}

let segId = 0;
/** Pixel segmented control (radio group). opts: [[value, label], ...] */
function segmented(label, opts, current, onChange) {
  const name = 'seg' + (++segId);
  return h('span', { class: 'seg', role: 'radiogroup', 'aria-label': label },
    opts.flatMap(([value, text]) => {
      const id = name + '-' + String(value).replace(/\W/g, '');
      const inp = h('input', { type: 'radio', name, id, value: String(value), checked: value === current });
      inp.addEventListener('change', () => onChange(value));
      return [inp, h('label', { for: id, text })];
    }));
}
function mix(a, b, t) {
  const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// ══════════════════════════ toy: network ═════════════════════════════
// The exact 3-2-1 ReLU network from Lab 2, trained the way Lab 3 does it
// (half-squared error, plain gradient descent). Same numbers, alive.
const NET_INIT = {
  w11: 0.2, w12: -0.3, w13: 0.4, w14: 0.1, w15: -0.5, w16: 0.2,
  w21: -0.3, w22: -0.2, t1: -0.4, t2: 0.2, t3: 0.1,
};
const NET_X = [1, 0, 1];
const NET_TARGET = 1;
const NET_DONE = 0.005;                       // |error| below this counts as on target
const NET_SPEED = { '0.001': 560, '0.01': 90, '0.1': 12 };   // iterations per second on screen

function netForward(W, x) {
  const z1 = W.w11 * x[0] + W.w13 * x[1] + W.w15 * x[2] + W.t1;
  const z2 = W.w12 * x[0] + W.w14 * x[1] + W.w16 * x[2] + W.t2;
  const h1 = Math.max(0, z1), h2 = Math.max(0, z2);
  const z3 = W.w21 * h1 + W.w22 * h2 + W.t3;
  const y = Math.max(0, z3);
  const err = y - NET_TARGET;
  return { z1, z2, h1, h2, z3, y, err, loss: 0.5 * err * err };
}
/** One gradient-descent step, written the way the Lab 3 notebook writes it. */
function netStep(W, x, lr) {
  const f = netForward(W, x);
  const d3 = f.err * (f.z3 > 0 ? 1 : 0);
  if (d3 === 0) return false;                 // ReLU blocked the whole gradient
  const d1 = d3 * W.w21 * (f.z1 > 0 ? 1 : 0);
  const d2 = d3 * W.w22 * (f.z2 > 0 ? 1 : 0);
  W.w21 -= lr * d3 * f.h1; W.w22 -= lr * d3 * f.h2; W.t3 -= lr * d3;
  W.w11 -= lr * d1 * x[0]; W.w13 -= lr * d1 * x[1]; W.w15 -= lr * d1 * x[2]; W.t1 -= lr * d1;
  W.w12 -= lr * d2 * x[0]; W.w14 -= lr * d2 * x[1]; W.w16 -= lr * d2 * x[2]; W.t2 -= lr * d2;
  return true;
}

function networkToy(model, el) {
  const root = mount(el, 'net');
  const still = reducedMotion();
  let th = readTheme();

  // ── state ──
  const kept = MEMORY.network || {};
  let W = { ...(kept.W || NET_INIT) };
  let x = [...(kept.x || NET_X)];
  let lr = kept.lr || 0.001, iter = kept.iter || 0, training = false, acc = 0, pristine = kept.pristine !== false;
  let f = netForward(W, x);
  // what the creatures currently *show* (lags the maths while a signal travels)
  const shown = { h1: f.h1, h2: f.h2, z1: f.z1, z2: f.z2, y: f.y, z3: f.z3 };
  let gaugeY = f.y, celebrated = Math.abs(f.err) < NET_DONE, hover = 'y', pointed = null;
  const anim = { h1: {}, h2: {}, y: {} };       // per-creature timers
  const pulses = [], bits = [], zeds = [];
  let note = null, noteUntil = 0, clock = 0, backClock = 0, ambientClock = 0;

  // ── DOM ──
  const canvas = h('canvas', { role: 'img', 'aria-label': 'A small neural network with three inputs, two hidden neurons and one output.' });
  const pix = new Pix(canvas);
  const stage = h('div', { class: 'stage' }, h('div', { class: 'screen' }, canvas));
  const status = h('div', { class: 'status', 'aria-live': 'polite' });
  const readout = h('div', { class: 'readout' });
  const bitBtns = x.map((_, i) => h('button', {
    class: 'bit', type: 'button', 'aria-pressed': 'false',
    onclick: () => flip(i),
  }));
  const trainBtn = h('button', { class: 'go', type: 'button', onclick: () => toggleTrain() });
  const resetBtn = h('button', { type: 'button', text: '↺ Reset', onclick: () => reset() });
  const seg = h('span', { class: 'seg', role: 'radiogroup', 'aria-label': 'Learning rate' },
    ['0.001', '0.01', '0.1'].flatMap((v, i) => {
      const id = 'lr' + i + Math.random().toString(36).slice(2, 7);
      const inp = h('input', { type: 'radio', name: 'lr', id, value: v, checked: parseFloat(v) === lr });
      inp.addEventListener('change', () => { lr = parseFloat(v); acc = 0; say(null); refresh(); });
      return [inp, h('label', { for: id, text: v })];
    }));
  const chips = h('div', { class: 'chips' });
  root.append(
    stage,
    h('div', { class: 'row' },
      h('span', { class: 'label', text: 'inputs' }), ...bitBtns,
      h('span', { class: 'grow' }),
      h('span', { class: 'label raw', text: 'rate α' }), seg),
    h('div', { class: 'row' }, trainBtn, resetBtn, h('span', { class: 'grow' }), chips),
    status, readout,
  );

  // ── layout (art pixels) ──
  let L = null;
  function layout() {
    const avail = Math.max(240, stage.clientWidth - 24);
    const scale = avail >= 540 ? 3 : 2;
    const LW = clamp(Math.floor(avail / scale), 150, 230), LH = 126;
    pix.size(LW, LH, scale);
    const xi = 19, xh = Math.round(LW * 0.47), xo = Math.round(LW * 0.76);
    L = {
      LW, LH, xi, xh, xo,
      yi: [28, 62, 96], yh: [38, 92], yo: 64,
      gx: LW - 15, gTop: 22, gBot: 102,
    };
    L.edges = [
      { id: 'w11', a: [xi + 8, L.yi[0]], b: [xh - 10, L.yh[0] - 2], src: 0, dst: 'h1' },
      { id: 'w13', a: [xi + 8, L.yi[1]], b: [xh - 10, L.yh[0] + 1], src: 1, dst: 'h1' },
      { id: 'w15', a: [xi + 8, L.yi[2]], b: [xh - 10, L.yh[0] + 4], src: 2, dst: 'h1' },
      { id: 'w12', a: [xi + 8, L.yi[0]], b: [xh - 10, L.yh[1] - 4], src: 0, dst: 'h2' },
      { id: 'w14', a: [xi + 8, L.yi[1]], b: [xh - 10, L.yh[1] - 1], src: 1, dst: 'h2' },
      { id: 'w16', a: [xi + 8, L.yi[2]], b: [xh - 10, L.yh[1] + 2], src: 2, dst: 'h2' },
      { id: 'w21', a: [xh + 10, L.yh[0]], b: [xo - 10, L.yo - 2], src: 'h1', dst: 'y' },
      { id: 'w22', a: [xh + 10, L.yh[1]], b: [xo - 10, L.yo + 2], src: 'h2', dst: 'y' },
    ];
  }

  // ── behaviour ──
  const awake = (k) => shown[k] > 0;
  function say(html, ms = 2600) { note = html; noteUntil = html ? performance.now() + ms : 0; }
  function poke(k, kind = 'gulp') { anim[k][kind] = performance.now(); }

  function sendWave(from) {
    // forward propagation, shown as actual propagation
    const now = performance.now();
    if (still) { syncShown(); return; }
    const first = L.edges.filter((e) => (from == null ? typeof e.src === 'number' : e.src === from));
    first.forEach((e) => pulses.push({ e, t: 0, dir: 1, wave: true, born: now }));
  }
  function syncShown(keys = ['h1', 'h2', 'y']) {
    f = netForward(W, x);
    for (const k of keys) {
      const before = shown[k] > 0;
      if (k === 'h1') { shown.h1 = f.h1; shown.z1 = f.z1; }
      if (k === 'h2') { shown.h2 = f.h2; shown.z2 = f.z2; }
      if (k === 'y') { shown.y = f.y; shown.z3 = f.z3; }
      const after = shown[k] > 0;
      if (before !== after) poke(k, after ? 'hop' : 'gulp');
    }
  }
  function flip(i) {
    x[i] = x[i] ? 0 : 1;
    pristine = false; celebrated = false;
    f = netForward(W, x);
    say(null);
    sendWave(i);
    refresh();
    kick();
  }
  function reset() {
    W = { ...NET_INIT }; x = [...NET_X]; iter = 0; training = false; acc = 0; pristine = true; celebrated = false;
    pulses.length = 0; bits.length = 0;
    f = netForward(W, x); syncShown(); gaugeY = f.y;
    say(null); refresh(); kick();
  }
  function stuck() { return f.z3 <= 0; }
  function done() { return Math.abs(f.err) < NET_DONE; }
  function toggleTrain() {
    if (training) { training = false; refresh(); return; }
    if (done() || stuck()) return;
    pulses.length = 0; syncShown();
    if (still) {                               // no animation: jump to the answer
      while (!done() && iter < 200000 && netStep(W, x, lr)) iter++;
      f = netForward(W, x); syncShown(); gaugeY = f.y; finish(); refresh(); return;
    }
    training = true; acc = 0; backClock = 0; pristine = pristine && iter === 0;
    refresh(); kick();
  }
  function finish() {
    training = false; celebrated = true;
    ['h1', 'h2', 'y'].forEach((k, i) => { if (k === 'y' || awake(k)) anim[k].party = performance.now() + i * 90; });
    if (!still) for (let i = 0; i < 26; i++) {
      bits.push({ x: L.gx + 2, y: L.gTop, vx: -0.25 - Math.random() * 1.1, vy: -1.6 - Math.random() * 1.4, life: 900 + Math.random() * 900, col: [th.warm, th.cool, th.spark, th.mint][i % 4] });
    }
    const extra = lr === 0.001 && x.join('') === '101'
      ? ' Lab 3 stops at iteration 1,000, where ŷ is still 0.6695.' : '';
    say(`<b>On target.</b> ŷ = ${fmt(f.y, 4)} after ${iter.toLocaleString('en-US')} iterations at α = ${lr}.${extra}`, 1e9);
  }
  function trainTick(dt) {
    acc += dt / 1000 * NET_SPEED[String(lr)];
    let guard = 0;
    while (acc >= 1 && guard++ < 400) {
      acc -= 1;
      const before = { h1: f.h1 > 0, h2: f.h2 > 0 };
      if (!netStep(W, x, lr)) { training = false; break; }
      iter++;
      f = netForward(W, x);
      for (const k of ['h1', 'h2']) {
        if (before[k] && !(f[k] > 0)) {
          const w = k === 'h1' ? W.w21 : W.w22;
          say(`<b>${k.toUpperCase()} dozed off</b> at iteration ${iter.toLocaleString('en-US')}.` +
            (w < 0 ? ` Its weight to ŷ is negative (${fmt(w)}), so backprop kept turning it down.` : ''), 4200);
        }
      }
      if (pristine && lr === 0.001 && iter === 1000) {
        say(`<b>Iteration 1,000:</b> ŷ = ${f.y.toFixed(6)}, loss ${f.loss.toFixed(6)}. The same numbers Lab 3 prints.`, 4200);
      }
      if (done()) { syncShown(); finish(); break; }
    }
    syncShown();
  }

  // ── text ──
  const num = (v) => fmt(v, Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 3 : 2);
  const term = (w, v, name) => `<span class="${w < 0 ? 'c' : 'w'}">(${num(w)})</span>(${name ? name + ' ' : ''}${num(v)})`;
  function story() {
    if (note && performance.now() < noteUntil) return note;
    if (training) return `<b>Training.</b> Backprop walks the error backwards and nudges every weight on an awake path.`;
    if (done()) return `<b>On target.</b> ŷ = ${fmt(f.y, 4)}. Flip an input to see how the trained network handles something new.`;
    if (stuck()) return `<b>Stuck.</b> ŷ itself is asleep (z₃ = ${fmt(f.z3)}), so ReLU blocks every gradient and training has nothing to work with. Flip an input.`;
    const s1 = f.h1 > 0, s2 = f.h2 > 0;
    const lead = iter === 0 && pristine ? `<b>Lab 2, exactly.</b> ` : '';
    if (!s1 && !s2) return `${lead}Both hidden neurons are asleep, so ŷ is just the output bias: ${fmt(f.y)}.`;
    if (s1 && s2) return `${lead}Both hidden neurons are awake. Their weights to ŷ are negative, so more signal means a smaller ŷ.`;
    const a = s1 ? 'H1' : 'H2', z = s1 ? 'H2' : 'H1', zz = s1 ? f.z2 : f.z1;
    return `${lead}${z} is asleep: its weighted sum is ${fmt(zz)}, and ReLU turns anything ≤ 0 into 0. Only ${a} is passing signal.`;
  }
  function explain() {
    if (hover === 'h1' || hover === 'h2') {
      const one = hover === 'h1';
      const ws = one ? [W.w11, W.w13, W.w15] : [W.w12, W.w14, W.w16];
      const b = one ? W.t1 : W.t2, z = one ? f.z1 : f.z2, a = one ? f.h1 : f.h2, n = one ? '1' : '2';
      return `<b>z${n}</b> = ${ws.map((w, i) => term(w, x[i])).join(' + ')} + (${num(b)}) = <b>${fmt(z, 3)}</b><br>` +
        `<b>H${n}</b> = max(0, z${n}) = <b>${fmt(a, 3)}</b> → ${a > 0 ? 'awake' : 'asleep'}`;
    }
    if (typeof hover === 'number') {
      return `<b>x${hover + 1}</b> = ${x[hover]}. It feeds H1 through a weight of ${num([W.w11, W.w13, W.w15][hover])} and H2 through ${num([W.w12, W.w14, W.w16][hover])}.`;
    }
    return `<b>z3</b> = ${term(W.w21, f.h1, 'H1')} + ${term(W.w22, f.h2, 'H2')} + (${num(W.t3)}) = <b>${fmt(f.z3, 3)}</b><br>` +
      `<b>ŷ</b> = max(0, z3) = <b>${fmt(f.y, 4)}</b> · error ŷ − y = <b>${fmt(f.err, 4)}</b>`;
  }
  const cache = new WeakMap();
  const set = (node, html) => { if (cache.get(node) !== html) { node.innerHTML = html; cache.set(node, html); } };
  function refresh() {
    bitBtns.forEach((b, i) => {
      set(b, `<i>x${i + 1}</i><b>${x[i]}</b>`);
      b.classList.toggle('on', !!x[i]);
      b.setAttribute('aria-pressed', x[i] ? 'true' : 'false');
      b.setAttribute('aria-label', `Input x${i + 1}, currently ${x[i]}. Flip it.`);
    });
    set(trainBtn, training ? '❚❚ Pause' : done() ? '✓ Trained' : iter > 0 ? '▶ Keep training' : '▶ Train');
    trainBtn.disabled = !training && (done() || stuck());
    set(chips, `<span>iteration <b>${iter.toLocaleString('en-US')}</b></span><span>ŷ <b>${fmt(f.y, 4)}</b></span><span>loss <b>${f.loss.toFixed(4)}</b></span>`);
    set(status, story());
    set(readout, explain());
    const label = `Neural network. Inputs ${x.join(', ')}. H1 is ${f.h1 > 0 ? 'awake' : 'asleep'}, H2 is ${f.h2 > 0 ? 'awake' : 'asleep'}. Output ${f.y.toFixed(3)}, target 1.`;
    if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
  }

  // ── drawing ──
  function edgeLive(e) { return typeof e.src === 'number' ? x[e.src] === 1 : awake(e.src); }
  function creatureLook(k, now) {
    const a = anim[k], up = awake(k);
    const ramp = !up ? 'cool' : (k === 'y' && Math.abs(shown.y - NET_TARGET) < NET_DONE) ? 'mint' : 'warm';
    const o = { ramp, eyes: up ? 'open' : 'closed', mouth: up ? 'smile' : 'o', cheeks: up, ahoge: up ? 'up' : 'droop' };
    let dy = 0;
    if (!still) {
      const period = up ? 900 : 1700, ph = (now + (k === 'h2' ? 300 : k === 'y' ? 600 : 0)) % period;
      o.body = ph > period / 2 ? 'B' : 'A';
      if (up && (now + (k === 'h1' ? 1300 : 0)) % 3400 < 130) o.eyes = 'closed';       // blink
      if (a.gulp && now - a.gulp < 110) { o.body = 'C'; }
      if (a.hop != null) { const t = now - a.hop; if (t >= 0 && t < 340) { dy = hopOffset(t); o.body = 'A'; } else if (t >= 340 && t < 430) o.body = 'C'; }
      if (a.party != null) {
        const t = now - a.party;
        if (t >= 0 && t < 1500) { const tt = t % 500; dy = hopOffset(tt); o.body = tt >= 340 && tt < 430 ? 'C' : 'A'; o.eyes = 'happy'; o.mouth = 'open'; }
      }
      if (a.peek && now - a.peek < 520 && !up) { o.eyes = 'wink'; o.ahoge = 'up'; }
    }
    if (celebrated && k === 'y' && up) { o.eyes = o.eyes === 'closed' ? 'closed' : 'happy'; }
    return { o, dy };
  }
  function drawEdge(e) {
    const w = W[e.id], live = edgeLive(e);
    const col = Math.abs(w) < 0.02 ? th.line : (w > 0 ? th.warm : th.cool);
    pix.line(e.a[0], e.a[1], e.b[0], e.b[1], col, Math.abs(w) >= 0.3 ? 2 : 1, live ? 0 : 2);
  }
  function drawInput(i, now) {
    const cx = L.xi, cy = L.yi[i], on = x[i] === 1, hot = pointed === i;
    const x0 = cx - 6, y0 = cy - 6 + (on ? 1 : 0);
    const face = on ? th.spark : (th.dark ? '#3A3570' : '#E4E0F8');
    const lip = on ? '#E0A53A' : (th.dark ? '#2B2760' : '#BDB6E6');
    pix.rect(x0 + 1, y0, 10, 12, th.outline); pix.rect(x0, y0 + 1, 12, 10, th.outline);
    pix.rect(x0 + 1, y0 + 1, 10, 10, face);
    pix.rect(x0 + 1, y0 + 9, 10, 2, lip);
    if (!on) pix.rect(x0 + 1, cy + 6, 10, 1, th.outline);          // raised key shows its side
    pix.text(String(x[i]), x0 + 5, y0 + 3, on ? '#272052' : th.ink2);
    pix.text('X' + (i + 1), 1, cy - 2, hot ? th.warm : th.ink2);
  }
  function drawGauge() {
    const { gx, gTop, gBot } = L, hgt = gBot - gTop;
    const lvl = Math.round(clamp(gaugeY, 0, 1.04) * (hgt - 2));
    pix.rect(gx, gTop, 6, hgt + 1, th.outline);
    pix.rect(gx + 1, gTop + 1, 4, hgt - 1, th.dark ? '#2B2760' : '#ECE8FF');
    const col = Math.abs(gaugeY - NET_TARGET) < NET_DONE ? th.mint : th.warm;
    if (lvl > 0) pix.rect(gx + 1, gBot - lvl, 4, lvl, col);
    // target flag at y = 1
    pix.rect(gx - 3, gTop, 3, 1, th.outline);
    pix.text('1', gx + 8, gTop - 2, th.ink2);
    pix.text('0', gx + 8, gBot - 3, th.ink2);
    pix.textC('Y', gx + 3, gTop - 9, th.ink2);
    // pointer from the output creature's level
    const py = gBot - Math.max(lvl, 1);
    pix.px(gx - 2, py, th.ink); pix.px(gx - 3, py - 1, th.ink); pix.px(gx - 3, py + 1, th.ink); pix.px(gx - 3, py, th.ink);
  }
  function draw(now) {
    th = th || readTheme();
    pix.clear();
    L.edges.forEach(drawEdge);
    // pulses
    for (const p of pulses) {
      const [ax, ay] = p.e.a, [bx, by] = p.e.b;
      const t = p.dir > 0 ? p.t : 1 - p.t;
      const px = Math.round(ax + (bx - ax) * t), py = Math.round(ay + (by - ay) * t);
      if (p.dir > 0) pix.rect(px - 1, py - 1, 2, 2, p.wave ? th.ink : th.ink2);
      else { pix.box(px - 1, py - 1, 3, 3, th.ink); }
    }
    [0, 1, 2].forEach((i) => drawInput(i, now));
    const spots = { h1: [L.xh, L.yh[0]], h2: [L.xh, L.yh[1]], y: [L.xo, L.yo] };
    for (const k of ['h1', 'h2', 'y']) {
      const [cx, cy] = spots[k];
      const { o, dy } = creatureLook(k, now);
      drawCreature(pix, cx - 8, cy - 9 + dy, th, o);
      const hot = pointed === k;
      if (k === 'y') {
        pix.textC('^', cx, cy + 7, hot ? th.warm : th.ink2);
        pix.textC('Y', cx, cy + 10, hot ? th.warm : th.ink2);
        pix.textC(shown.y.toFixed(2), cx, cy + 18, th.ink);
      } else {
        const z = k === 'h1' ? shown.z1 : shown.z2;
        pix.textC(k.toUpperCase(), cx, cy + 9, hot ? th.warm : th.ink2);
        pix.textC('Z' + (z <= -0.005 ? '-' : ' ') + Math.abs(z).toFixed(2), cx - 1, cy + 16, th.ink);
      }
    }
    drawGauge();
    for (const z of zeds) {
      const big = z.age > 700;
      const zx = Math.round(z.x + z.age / 420), zy = Math.round(z.y - z.age / 150);
      if (big) { pix.rect(zx, zy, 4, 1, th.cool); pix.px(zx + 2, zy + 1, th.cool); pix.px(zx + 1, zy + 2, th.cool); pix.rect(zx, zy + 3, 4, 1, th.cool); }
      else { pix.rect(zx, zy, 3, 1, th.cool); pix.px(zx + 1, zy + 1, th.cool); pix.rect(zx, zy + 2, 3, 1, th.cool); }
    }
    for (const b of bits) pix.rect(b.x, b.y, b.big ? 2 : 1, b.big ? 2 : 1, b.col);
  }

  function frame(dt, now) {
    if (!L) return;
    if (training) trainTick(dt);
    // gauge eases toward the shown output in whole pixels
    const target = shown.y;
    gaugeY += (target - gaugeY) * Math.min(1, dt / 120);
    if (Math.abs(target - gaugeY) < 0.002) gaugeY = target;

    if (!still) {
      // travelling signals
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += dt / (p.wave ? 430 : p.dir > 0 ? 1100 : 620);
        if (p.t < 1) continue;
        pulses.splice(i, 1);
        if (p.wave) {
          const dst = p.e.dst;
          if (dst === 'y') { syncShown(['y']); poke('y'); }
          else if (!pulses.some((q) => q.wave && q.e.dst === dst)) {
            syncShown([dst]); poke(dst);
            if (!pulses.some((q) => q.wave && typeof q.e.src === 'number')) {
              L.edges.filter((e) => e.dst === 'y').forEach((e) => pulses.push({ e, t: 0, dir: 1, wave: true }));
            }
          }
        } else if (p.dir < 0) {
          const src = p.e.src;                 // a gradient arriving at a hidden neuron
          if (src === 'h1' || src === 'h2') {
            if (awake(src)) {
              L.edges.filter((e) => e.dst === src && x[e.src] === 1).forEach((e) => pulses.push({ e, t: 0, dir: -1 }));
            } else {                            // asleep: ReLU' = 0, the gradient stops here
              const [cx, cy] = src === 'h1' ? [L.xh, L.yh[0]] : [L.xh, L.yh[1]];
              for (let n = 0; n < 4; n++) bits.push({ x: cx + 9, y: cy, vx: 0.4 + Math.random() * 0.6, vy: -0.8 + n * 0.5, life: 260, col: th.ink2 });
            }
          }
        }
      }
      // ambient trickle on live wires, gradients while training
      ambientClock += dt;
      if (ambientClock > 520 && !training && !pulses.some((p) => p.wave)) {
        ambientClock = 0;
        const live = L.edges.filter(edgeLive);
        if (live.length) pulses.push({ e: live[(Math.random() * live.length) | 0], t: 0, dir: 1 });
      }
      if (training) {
        backClock += dt;
        if (backClock > 420) {
          backClock = 0;
          L.edges.filter((e) => e.dst === 'y').forEach((e) => pulses.push({ e, t: 0, dir: -1 }));
        }
      }
      // z z z
      clock += dt;
      if (clock > 1150) {
        clock = 0;
        for (const [k, cx, cy] of [['h1', L.xh, L.yh[0]], ['h2', L.xh, L.yh[1]], ['y', L.xo, L.yo]]) {
          if (!awake(k)) zeds.push({ x: cx + 5, y: cy - 9, age: Math.random() * 200 });
        }
      }
      for (let i = zeds.length - 1; i >= 0; i--) { zeds[i].age += dt; if (zeds[i].age > 1500) zeds.splice(i, 1); }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.x += b.vx * dt / 16; b.y += b.vy * dt / 16; b.vy += 0.09 * dt / 16; b.life -= dt;
        if (b.life <= 0 || b.y > L.LH) bits.splice(i, 1);
      }
    }
    draw(now);
    refresh();
  }

  // ── pointer ──
  function hit(ev) {
    const r = canvas.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width * L.LW, py = (ev.clientY - r.top) / r.height * L.LH;
    for (let i = 0; i < 3; i++) if (Math.abs(px - L.xi + 4) < 14 && Math.abs(py - L.yi[i]) < 10) return i;
    if (Math.abs(px - L.xh) < 13 && Math.abs(py - L.yh[0]) < 15) return 'h1';
    if (Math.abs(px - L.xh) < 13 && Math.abs(py - L.yh[1]) < 15) return 'h2';
    if (Math.abs(px - L.xo) < 13 && Math.abs(py - L.yo) < 16) return 'y';
    return null;
  }
  canvas.addEventListener('pointermove', (ev) => {
    const k = hit(ev);
    canvas.style.cursor = k == null ? '' : 'pointer';
    pointed = k;
    hover = k == null ? 'y' : k;
    refresh();
    if (still) draw(performance.now());
  });
  canvas.addEventListener('pointerleave', () => { hover = 'y'; pointed = null; canvas.style.cursor = ''; refresh(); if (still) draw(performance.now()); });
  canvas.addEventListener('pointerdown', (ev) => {
    const k = hit(ev);
    if (typeof k === 'number') flip(k);
    else if (k) { hover = k; poke(k, awake(k) ? 'hop' : 'peek'); refresh(); kick(); }
  });

  // ── lifecycle ──
  const run = loop(root, frame);
  const kick = () => { run.kick(); if (still) draw(performance.now()); };
  const ro = new ResizeObserver(() => { layout(); draw(performance.now()); });
  ro.observe(stage);
  const unwatch = watchTheme(() => { th = readTheme(); draw(performance.now()); });
  layout(); refresh(); draw(performance.now());
  return () => {
    MEMORY.network = { W: { ...W }, x: [...x], lr, iter, pristine };
    run.stop(); ro.disconnect(); unwatch();
  };
}

// ══════════════════════════ toy: kernel ══════════════════════════════
// Lab 6 in miniature: a 3×3 kernel slides over a 12×12 image you can
// paint. Output size follows the lab's formula, O = (W − K + 2P) / S + 1.
const K_N = 12;
const K_SPRITE = [
  '......##....', '.....#......', '...######...', '..########..',
  '.##########.', '.##.####.##.', '.##.####.##.', '.##########.',
  '.####..####.', '.##########.', '..########..', '..##....##..',
];
const KERNELS = {
  outline: { name: 'Outline', k: [[0, -1, 0], [-1, 4, -1], [0, -1, 0]], div: 1,
    say: 'Centre minus its four neighbours: flat areas cancel to 0, edges light up.' },
  sides: { name: 'Sides', k: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], div: 1,
    say: 'Right column minus left column: it fires where the picture changes left-to-right.' },
  tops: { name: 'Tops', k: [[-1, -2, -1], [0, 0, 0], [1, 2, 1]], div: 1,
    say: 'Bottom row minus top row: it fires where the picture changes top-to-bottom.' },
  blur: { name: 'Blur', k: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], div: 9,
    say: 'The average of all nine pixels: hard edges turn soft.' },
};

function kernelToy(model, el) {
  const root = mount(el, 'kern');
  const still = reducedMotion();
  let th = readTheme();

  const kept = MEMORY.kernel || {};
  let img = kept.img ? kept.img.map((r) => [...r]) : K_SPRITE.map((r) => [...r].map((c) => (c === '#' ? 1 : 0)));
  let kind = kept.kind || 'outline', pad = kept.pad != null ? kept.pad : 1, stride = kept.stride || 1, relu = kept.relu !== false;
  let out = [], outN = 0, vmax = 1, scan = Infinity, hoverCell = null, painting = null, seen = false;

  const canvas = h('canvas', { class: 'paint', role: 'img' });
  const pix = new Pix(canvas);
  const stage = h('div', { class: 'stage' }, h('div', { class: 'screen' }, canvas));
  const readout = h('div', { class: 'readout' });
  const reluBtn = h('button', { type: 'button', onclick: () => { relu = !relu; compute(true); } });
  root.append(
    stage,
    h('div', { class: 'row' },
      h('span', { class: 'label', text: 'kernel' }),
      segmented('Kernel', Object.entries(KERNELS).map(([k, v]) => [k, v.name]), kind, (v) => { kind = v; compute(true); })),
    h('div', { class: 'row' },
      h('span', { class: 'label', text: 'padding' }),
      segmented('Padding', [[0, '0'], [1, '1']], pad, (v) => { pad = v; compute(true); }),
      h('span', { class: 'label', text: 'stride' }),
      segmented('Stride', [[1, '1'], [2, '2']], stride, (v) => { stride = v; compute(true); }),
      reluBtn,
      h('span', { class: 'grow' }),
      h('button', { type: 'button', text: 'Clear', onclick: () => { img = img.map((r) => r.map(() => 0)); compute(false); } }),
      h('button', { type: 'button', text: '↺ Buddy', 'aria-label': 'Redraw the creature', onclick: () => { img = K_SPRITE.map((r) => [...r].map((c) => (c === '#' ? 1 : 0))); compute(true); } })),
    readout,
  );

  let G = null;
  function layout() {
    const avail = Math.max(240, stage.clientWidth - 24);
    const scale = avail >= 540 ? 3 : 2;
    const LW = clamp(Math.floor(avail / scale), 150, 216);
    const cell = clamp(Math.floor((LW - 34) / 26), 4, 6);
    const LH = 14 * cell + 16;
    pix.size(LW, LH, scale);
    const inX = 2 + cell, top = 11 + cell;
    const outBlock = K_N * cell + 1;
    const outX0 = LW - 2 - outBlock;
    const midL = inX + (K_N + 1) * cell + 1, midR = outX0;
    const kc = (midR - midL) >= 33 ? 9 : 8;
    G = { LW, LH, cell, inX, top, outX0, outBlock, kc, kx: Math.round((midL + midR) / 2 - (kc * 3) / 2), ky: Math.round(top + (K_N * cell) / 2 - (kc * 3) / 2) };
  }

  function compute(sweep) {
    const K = KERNELS[kind];
    outN = Math.floor((K_N - 3 + 2 * pad) / stride) + 1;
    out = []; vmax = 0;
    for (let i = 0; i < outN; i++) {
      const row = [];
      for (let j = 0; j < outN; j++) {
        let s = 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          const r = i * stride + a - pad, c = j * stride + b - pad;
          if (r >= 0 && r < K_N && c >= 0 && c < K_N) s += K.k[a][b] * img[r][c];
        }
        s /= K.div;
        row.push(s); vmax = Math.max(vmax, Math.abs(s));
      }
      out.push(row);
    }
    vmax = vmax || 1;
    scan = sweep && !still ? 0 : Infinity;
    reluBtn.textContent = relu ? 'ReLU: on' : 'ReLU: off';
    reluBtn.classList.toggle('on', relu);
    reluBtn.setAttribute('aria-pressed', relu ? 'true' : 'false');
    say(); run.kick(); if (still) draw();
  }

  function say() {
    const K = KERNELS[kind];
    const size = `<b>O</b> = (${K_N} − 3 + 2·${pad}) / ${stride} + 1 = <b>${outN}</b> → a ${outN}×${outN} feature map.`;
    if (hoverCell) {
      const [i, j] = hoverCell, v = out[i][j];
      const shown = relu ? Math.max(0, v) : v;
      readout.innerHTML = `Feature map row ${i + 1}, column ${j + 1}: the window's weighted sum is <b>${fmt(v, K.div > 1 ? 2 : 0)}</b>` +
        (relu ? ` → ReLU → <b>${fmt(shown, K.div > 1 ? 2 : 0)}</b>${v < 0 ? ' (asleep)' : ''}` : '') + `<br>${size}`;
      return;
    }
    const why = pad === 1 && stride === 1 ? 'Padding 1 with stride 1 keeps the size, the same recipe as Conv1 in Lab 6.'
      : stride === 2 ? 'Stride 2 makes the window jump two pixels at a time, so the map shrinks by about half.'
      : 'With no padding the window cannot hang off the edge, so the map loses a pixel on every side.';
    readout.innerHTML = `${size} ${why}<br>${K.say}`;
  }

  function cellColor(v) {
    if (relu && v < 0) return null;
    const t = Math.abs(v) / vmax;
    if (t < 0.04) return null;
    const lvl = t > 0.75 ? 1 : t > 0.5 ? 0.78 : t > 0.25 ? 0.55 : 0.32;
    return mix(th.surface.length === 7 ? th.surface : '#ffffff', v > 0 ? th.warm : th.cool, lvl);
  }
  function draw() {
    if (!G) return;
    const { cell, inX, top, outX0, kc, kx, ky } = G;
    const K = KERNELS[kind];
    pix.clear();
    const soft = th.line, ink = th.ink;
    // input
    pix.text(`IN ${K_N}X${K_N}`, inX, 2, th.ink2);
    if (pad) pix.box(inX - cell, top - cell, (K_N + 2) * cell + 1, (K_N + 2) * cell + 1, soft);
    pix.rect(inX, top, K_N * cell + 1, K_N * cell + 1, soft);
    for (let r = 0; r < K_N; r++) for (let c = 0; c < K_N; c++) {
      pix.rect(inX + c * cell + 1, top + r * cell + 1, cell - 1, cell - 1, img[r][c] ? ink : th.surface);
    }
    // kernel
    pix.textC('3X3', kx + (kc * 3) / 2, ky - 8, th.ink2);
    pix.rect(kx, ky, kc * 3 + 1, kc * 3 + 1, ink);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const v = K.k[a][b];
      const col = v === 0 ? th.surface : mix(th.surface.length === 7 ? th.surface : '#ffffff', v > 0 ? th.warm : th.cool, K.div > 1 ? 0.35 : Math.abs(v) >= 2 ? 0.95 : 0.6);
      pix.rect(kx + b * kc + 1, ky + a * kc + 1, kc - 1, kc - 1, col);
      const s = String(v);
      pix.text(s, kx + b * kc + 1 + Math.floor((kc - 1 - pix.textW(s)) / 2), ky + a * kc + 1 + Math.floor((kc - 6) / 2), v === 0 ? th.ink2 : th.ink);
    }
    if (K.div > 1) pix.textC('/' + K.div, kx + (kc * 3) / 2, ky + kc * 3 + 4, th.ink2);
    // arrows
    // image ∗ kernel = feature map
    const ay = ky + Math.floor((kc * 3) / 2), sx = kx - 6, ex = kx + kc * 3 + 4;
    for (const [dx, dy] of [[0, -1], [2, -1], [1, 0], [0, 1], [2, 1]]) pix.px(sx + dx, ay + dy, th.ink2);
    pix.rect(ex, ay - 1, 3, 1, th.ink2); pix.rect(ex, ay + 1, 3, 1, th.ink2);
    // output
    const oSize = outN * cell + 1;
    const ox = outX0 + Math.floor((G.outBlock - oSize) / 2), oy = top + Math.floor((K_N * cell + 1 - oSize) / 2);
    pix.text(`OUT ${outN}X${outN}`, outX0 + Math.max(0, G.outBlock - pix.textW(`OUT ${outN}X${outN}`)), 2, th.ink2);
    pix.rect(ox, oy, oSize, oSize, soft);
    const total = outN * outN, upto = Math.min(total, Math.floor(scan));
    for (let n = 0; n < total; n++) {
      const i = (n / outN) | 0, j = n % outN;
      const col = n < upto ? cellColor(out[i][j]) : null;
      pix.rect(ox + j * cell + 1, oy + i * cell + 1, cell - 1, cell - 1, col || th.surface);
      if (n < upto && !col && relu && out[i][j] < 0 && cell >= 5) pix.px(ox + j * cell + (cell >> 1), oy + i * cell + (cell >> 1), soft);
    }
    // the sliding window
    let at = null;
    if (upto < total) at = [(upto / outN) | 0, upto % outN];
    else if (hoverCell) at = hoverCell;
    if (at) {
      const [i, j] = at;
      const wx = inX + (j * stride - pad) * cell, wy = top + (i * stride - pad) * cell;
      pix.box(wx, wy, 3 * cell + 1, 3 * cell + 1, th.warm);
      pix.box(wx - 1, wy - 1, 3 * cell + 3, 3 * cell + 3, th.warm);
      pix.box(ox + j * cell, oy + i * cell, cell + 1, cell + 1, th.warm);
    }
    G.ox = ox; G.oy = oy;
    canvas.setAttribute('aria-label', `A ${K_N} by ${K_N} pixel drawing, a 3 by 3 ${K.name.toLowerCase()} kernel, and its ${outN} by ${outN} feature map.`);
  }

  function frame(dt) {
    const total = outN * outN;
    if (scan < total) { scan += dt / 1000 * Math.max(90, total / 0.95); if (scan >= total) scan = Infinity; }
    draw();
  }

  // pointer: paint on the input, inspect the output
  function where(ev) {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width * G.LW, y = (ev.clientY - r.top) / r.height * G.LH;
    const c = Math.floor((x - G.inX) / G.cell), rr = Math.floor((y - G.top) / G.cell);
    if (c >= 0 && c < K_N && rr >= 0 && rr < K_N) return { in: [rr, c] };
    const j = Math.floor((x - G.ox) / G.cell), i = Math.floor((y - G.oy) / G.cell);
    if (i >= 0 && i < outN && j >= 0 && j < outN) return { out: [i, j] };
    return {};
  }
  canvas.addEventListener('pointerdown', (ev) => {
    const w = where(ev);
    if (!w.in) return;
    ev.preventDefault();
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    painting = img[w.in[0]][w.in[1]] ? 0 : 1;
    img[w.in[0]][w.in[1]] = painting; compute(false);
  });
  canvas.addEventListener('pointermove', (ev) => {
    const w = where(ev);
    if (painting != null && w.in) {
      if (img[w.in[0]][w.in[1]] !== painting) { img[w.in[0]][w.in[1]] = painting; compute(false); }
      return;
    }
    const next = w.out || null;
    canvas.style.cursor = w.out ? 'help' : w.in ? 'crosshair' : 'default';
    if (String(next) !== String(hoverCell)) { hoverCell = next; say(); run.kick(); if (still) draw(); }
  });
  const stop = () => { painting = null; };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('pointerleave', () => { if (painting == null && hoverCell) { hoverCell = null; say(); if (still) draw(); } });

  const run = loop(root, frame);
  const io = new IntersectionObserver((es) => {
    if (!seen && es.some((e) => e.isIntersecting)) { seen = true; compute(true); }
  }, { threshold: 0.4 });
  io.observe(stage);
  const ro = new ResizeObserver(() => { layout(); draw(); });
  ro.observe(stage);
  const unwatch = watchTheme(() => { th = readTheme(); draw(); });
  layout(); compute(false);
  return () => {
    MEMORY.kernel = { img: img.map((r) => [...r]), kind, pad, stride, relu };
    run.stop(); io.disconnect(); ro.disconnect(); unwatch();
  };
}

// ══════════════════════════ toy: smoothing ═══════════════════════════
// The label-smoothing post as one knob. Every number below is copied from
// Table 1 of the post (Fashion-MNIST, seed 42, final epoch).
const LS_CLASSES = ['T-shirt', 'Trouser', 'Pullover', 'Dress', 'Coat', 'Sandal', 'Shirt', 'Sneaker', 'Bag', 'Ankle boot'];
const LS_TRUE = 7;
const LS_RUNS = [
  { eps: 0,    acc: 89.25, ece: 2.9,  gap: 2.9,   loud: 20.5, quote: '100%. Trust me bro.',
    look: { ramp: 'warm', eyes: 'happy', mouth: 'smug' },
    say: 'No smoothing. Confidence runs <b>2.9 points above</b> accuracy, and <b>20.5%</b> of its mistakes came with at least 90% confidence.' },
  { eps: 0.05, acc: 88.87, ece: 2.8,  gap: -2.1,  loud: 9.6,  quote: '95.5%. Pretty sure.',
    look: { ramp: 'mint', eyes: 'open', mouth: 'smile' },
    say: 'The sweet spot in this experiment: calibration error is lowest (<b>2.8%</b>) and mistakes made at 90%+ confidence fall to <b>9.6%</b>.' },
  { eps: 0.1,  acc: 89.93, ece: 7.5,  gap: -7.4,  loud: 3.5,  quote: '91%… probably.',
    look: { ramp: 'warm', eyes: 'open', mouth: 'flat' },
    say: 'Mistakes made at 90%+ confidence drop to <b>3.5%</b>, but the model is now <b>7.4 points under</b>confident. The fix overshot.' },
  { eps: 0.2,  acc: 90.12, ece: 16.7, gap: -16.7, loud: 0.3,  quote: 'uhh… 82%?',
    look: { ramp: 'cool', eyes: 'worry', mouth: 'o', cheeks: false },
    say: 'Overcorrected: <b>16.7 points</b> underconfident. Accuracy barely moved (90.12%).' },
  { eps: 0.3,  acc: 89.98, ece: 25.4, gap: -25.4, loud: 0.0,  quote: 'maybe? 73%?',
    look: { ramp: 'cool', eyes: 'worry', mouth: 'flat', cheeks: false, ahoge: 'droop' },
    say: 'Right about 90% of the time, yet it claims far less: a <b>25.4-point</b> gap. None of its mistakes come with 90% confidence any more.' },
];
const LS_CSS = `
.ls .top { display: flex; gap: 14px; align-items: flex-end; flex-wrap: wrap; }
.ls .who { display: flex; align-items: flex-end; gap: 8px; min-width: 0; }
.ls .quote {
  font-family: var(--display); font-size: 17px; line-height: 1.15; background: var(--paper); color: var(--ink);
  padding: 7px 10px 6px; margin: 0 0 14px var(--u); position: relative;
  box-shadow: calc(var(--u) * -1) 0 0 0 var(--edge), var(--u) 0 0 0 var(--edge), 0 calc(var(--u) * -1) 0 0 var(--edge), 0 var(--u) 0 0 var(--edge);
}
.ls .knob { flex: 1 1 220px; min-width: 200px; padding-bottom: 4px; }
.ls .knob .label { display: block; margin-bottom: 4px; }
.ls input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 30px; background: transparent; margin: 0; cursor: pointer; }
.ls input[type=range]::-webkit-slider-runnable-track { height: 9px; background: var(--line); box-shadow: 0 0 0 var(--u) var(--edge); }
.ls input[type=range]::-moz-range-track { height: 9px; background: var(--line); box-shadow: 0 0 0 var(--u) var(--edge); }
.ls input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 27px; margin-top: -9px; background: var(--spark); border: 0; border-radius: 0; box-shadow: 0 0 0 var(--u) var(--edge); }
.ls input[type=range]::-moz-range-thumb { width: 18px; height: 27px; background: var(--spark); border: 0; border-radius: 0; box-shadow: 0 0 0 var(--u) var(--edge); }
.ls .ticks { display: flex; justify-content: space-between; font-family: var(--mono); font-size: 12px; color: var(--ink2); padding: 0 2px; margin-top: 2px; }
.ls .ticks span { width: 18px; text-align: center; white-space: nowrap; display: flex; justify-content: center; }
.ls .ticks span.at { color: var(--ink); font-weight: 700; }
.ls .bars { margin-top: 14px; display: grid; grid-template-columns: max-content 1fr max-content; gap: 3px 8px; align-items: center; font-size: 12.5px; }
.ls .bars .n { text-align: right; color: var(--ink2); }
.ls .bars .n.t { color: var(--ink); font-weight: 800; }
.ls .bars .track { height: 12px; background: var(--paper); position: relative; }
.ls .bars .fill { position: absolute; inset: 0 auto 0 0; background: var(--cool); transition: width .3s steps(8); min-width: 0; }
.ls .bars .fill.t { background: var(--warm); }
.ls .bars .v { font-family: var(--mono); font-size: 12px; min-width: 4.2em; text-align: right; color: var(--ink2); }
.ls .bars .v.t { color: var(--ink); font-weight: 700; }
.ls .meter { margin-top: 16px; }
.ls .scale { position: relative; height: 15px; margin: 22px var(--u) 0; background: linear-gradient(90deg, var(--cool) 0 75%, var(--warm) 75% 100%); box-shadow: 0 0 0 var(--u) var(--edge); }
.ls .zero { position: absolute; left: 75%; top: -6px; bottom: -6px; width: var(--u); background: var(--edge); transform: translateX(-50%); }
.ls .needle { position: absolute; top: -22px; transform: translateX(-50%); transition: left .35s steps(10); font-family: var(--mono); font-size: 12px; font-weight: 700; white-space: nowrap; text-align: center; color: var(--ink); }
.ls .needle::after { content: ''; display: block; width: 9px; height: 9px; margin: 1px auto 0; background: var(--edge); clip-path: polygon(0 0, 100% 0, 100% 34%, 67% 34%, 67% 67%, 34% 67%, 34% 34%, 0 34%); }
.ls .ends { position: relative; display: flex; justify-content: space-between; margin: 9px var(--u) 0; font-family: var(--display); font-size: 14px; color: var(--ink2); min-height: 2.6em; }
.ls .ends span:nth-child(2) { position: absolute; left: 75%; top: 1.25em; transform: translateX(-50%); color: var(--ink); }
@media (prefers-reduced-motion: reduce) { .ls .fill, .ls .needle { transition: none; } }
`;

function smoothingToy(model, el) {
  const root = mount(el, 'ls');
  root.before(h('style', { text: LS_CSS }));
  const still = reducedMotion();
  let th = readTheme(), at = MEMORY.smoothing || 0, hopAt = -1e9;

  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const pix = new Pix(canvas);
  const quote = h('div', { class: 'quote', 'aria-live': 'polite' });
  const range = h('input', { type: 'range', min: '0', max: '4', step: '1', value: String(at), 'aria-label': 'Label smoothing epsilon' });
  const ticks = h('div', { class: 'ticks', 'aria-hidden': 'true' }, LS_RUNS.map((r) => h('span', { text: String(r.eps) })));
  const rows = LS_CLASSES.map((name, k) => {
    const t = k === LS_TRUE ? ' t' : '';
    const fill = h('span', { class: 'fill' + t }), v = h('span', { class: 'v' + t });
    return { fill, v, els: [h('span', { class: 'n' + t, text: name }), h('span', { class: 'track' }, fill), v] };
  });
  const needle = h('div', { class: 'needle' });
  const chips = h('div', { class: 'chips' });
  const readout = h('div', { class: 'readout' });
  root.append(
    h('div', { class: 'stage' },
      h('div', { class: 'top' },
        h('div', { class: 'who' }, canvas, quote),
        h('div', { class: 'knob' }, h('span', { class: 'label raw', text: 'smoothing ε' }), range, ticks)),
      h('div', { class: 'bars', role: 'img', 'aria-label': 'Training target for one Sneaker image across the ten classes' }, rows.flatMap((r) => r.els)),
      h('div', { class: 'meter' },
        h('span', { class: 'label', text: 'confidence − accuracy' }),
        h('div', { class: 'scale' }, h('span', { class: 'zero' }), needle),
        h('div', { class: 'ends' }, h('span', { text: '“uhh, maybe?”' }), h('span', { text: 'honest' }), h('span', { text: '“trust me bro”' })))),
    h('div', { class: 'row' }, chips),
    readout,
  );

  function drawFace(now) {
    const scale = 3;
    pix.size(22, 24, scale);
    pix.clear();
    const r = LS_RUNS[at];
    const t = now - hopAt;
    const o = { ...r.look };
    let dy = 0;
    if (!still) {
      if (t < 340) dy = hopOffset(t); else if (t < 430) o.body = 'C'; else o.body = now % 1100 > 550 ? 'B' : 'A';
    }
    drawCreature(pix, 3, 8 + dy, th, o);
    if (r.eps >= 0.3) { pix.px(19, 13 + dy, th.cool); pix.px(19, 14 + dy, th.cool); pix.px(20, 15 + dy, th.cool); }   // sweat
  }
  function update(hop = true) {
    const r = LS_RUNS[at];
    const K = LS_CLASSES.length;
    rows.forEach((row, k) => {
      const p = (k === LS_TRUE ? 1 - r.eps : 0) + r.eps / K;
      row.fill.style.width = (p * 100).toFixed(2) + '%';
      const pc = Math.round(p * 1000) / 10;
      row.v.textContent = (Number.isInteger(pc) ? pc.toFixed(0) : pc.toFixed(1)) + '%';
    });
    needle.style.left = ((r.gap + 30) / 40 * 100) + '%';
    needle.textContent = (r.gap > 0 ? '+' : '−') + Math.abs(r.gap).toFixed(1) + ' pts';
    quote.textContent = r.quote;
    [...ticks.children].forEach((t, i) => t.classList.toggle('at', i === at));
    range.setAttribute('aria-valuetext', 'epsilon ' + r.eps);
    chips.innerHTML = `<span>val accuracy <b>${r.acc.toFixed(2)}%</b></span><span>calibration error <b>${r.ece.toFixed(1)}%</b></span><span>mistakes made at 90%+ confidence <b>${r.loud.toFixed(1)}%</b></span>`;
    readout.innerHTML = `<b>ε = ${r.eps}</b>. ${r.say}`;
    if (hop) hopAt = performance.now();
    run.kick(); drawFace(performance.now());
  }
  range.addEventListener('input', () => { at = +range.value; update(); });

  const run = loop(root, (dt, now) => drawFace(now));
  const unwatch = watchTheme(() => { th = readTheme(); drawFace(performance.now()); });
  update(false); drawFace(performance.now());
  return () => { MEMORY.smoothing = at; run.stop(); unwatch(); };
}

// ══════════════════════════ toy: fx (site-wide) ══════════════════════
// Loaded from footer.md, so it runs on every page: a reading-progress
// bar, pixel sparks where you click, and a neuron that keeps you company.
// Everything here is decoration. Delete the widget from footer.md and the
// site works exactly the same.
const FX_LINES = [
  'z ≤ 0? zzz.',
  'Just one more epoch…',
  'Have you tried a smaller learning rate?',
  '100% sure. Don’t trust me, bro.',
  '(3×2)·(3×2)? Shape mismatch.',
  'Loss go down, mood go up.',
  'Psst: ↑ ↑ ↓ ↓ ← → ← → B A',
];
const FX_KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const FX_CSS = `
.toy.fx { margin: 0; }
.progress { position: fixed; left: 0; top: 0; height: var(--u); width: 0; z-index: 50; pointer-events: none;
  background: linear-gradient(90deg, var(--cool), var(--warm) 60%, var(--spark)); }
.sparks { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 60; pointer-events: none; }
.buddy { position: fixed; right: 16px; bottom: 14px; z-index: 25; display: flex; align-items: flex-end; gap: 6px; pointer-events: none; }
.buddy > * { pointer-events: auto; }
.buddy button.pal { all: unset; cursor: pointer; display: block; line-height: 0; -webkit-tap-highlight-color: transparent; }
.buddy button.pal:focus-visible { outline: 3px solid var(--cool); outline-offset: 2px; }
.buddy button.hide {
  all: unset; cursor: pointer; position: absolute; right: -6px; top: -4px; width: 20px; height: 20px;
  font: 700 13px/20px var(--mono); text-align: center; color: var(--surface); background: var(--ink);
  opacity: 0; transition: opacity .15s;
}
.buddy:hover button.hide, .buddy button.hide:focus-visible, .buddy.chatty button.hide { opacity: 1; }
.bubble {
  font-family: var(--display); font-size: 15px; line-height: 1.2; color: var(--ink); background: var(--surface);
  padding: 8px 10px 7px; margin: 0 4px 26px 0; max-width: min(230px, 60vw);
  box-shadow: calc(var(--u) * -1) 0 0 0 var(--edge), var(--u) 0 0 0 var(--edge), 0 calc(var(--u) * -1) 0 0 var(--edge), 0 var(--u) 0 0 var(--edge);
  opacity: 0; transform: translateY(6px); transition: opacity .12s steps(2), transform .12s steps(2); pointer-events: none;
}
.bubble.show { opacity: 1; transform: none; }
@media (max-width: 640px) { .buddy { right: 8px; bottom: 8px; } .bubble { font-size: 14px; } }
@media print { .buddy, .progress, .sparks { display: none; } }
`;

function fxLayer(model, el) {
  const root = mount(el, 'fx');
  root.before(h('style', { text: FX_CSS }));
  const still = reducedMotion();
  let th = readTheme();
  const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

  // ── progress bar ──
  const bar = h('div', { class: 'progress', 'aria-hidden': 'true' });
  // ── sparks (one chunky canvas over the page) ──
  const sparkCanvas = h('canvas', { class: 'sparks', 'aria-hidden': 'true' });
  const sp = new Pix(sparkCanvas);
  const parts = [];
  // ── buddy ──
  const palCanvas = h('canvas');
  const pal = new Pix(palCanvas);
  const bubble = h('div', { class: 'bubble', role: 'status' });
  const palBtn = h('button', { class: 'pal', type: 'button', 'aria-label': 'Poke the neuron' }, palCanvas);
  const hideBtn = h('button', { class: 'hide', type: 'button', 'aria-label': 'Hide the neuron for now', text: '×' });
  const buddy = h('div', { class: 'buddy' }, bubble, h('div', { style: 'position:relative' }, palBtn, hideBtn));
  root.append(bar, sparkCanvas);
  if (store.get('buddy') !== 'off') root.append(buddy);

  const U = () => (innerWidth < 640 ? 2 : 3);
  let lastActive = performance.now(), asleep = false, hopAt = -1e9, partyAt = -1e9, line = (Math.random() * FX_LINES.length) | 0;
  let bubbleTimer = 0, progress = 0, zClock = 0;
  const zeds = [], partied = new Set();

  function sizeSparks() { sp.size(Math.ceil(innerWidth / U()), Math.ceil(innerHeight / U()), U()); sparkCanvas.style.width = '100vw'; sparkCanvas.style.height = '100vh'; }
  function speak(text, ms = 3200) {
    bubble.textContent = text; bubble.classList.add('show'); buddy.classList.add('chatty');
    clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => { bubble.classList.remove('show'); buddy.classList.remove('chatty'); }, ms);
  }
  function burst(cx, cy, n = 7, power = 1) {
    if (still) return;
    const cols = [th.warm, th.cool, th.spark, th.mint];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.6 + Math.random() * 1.5) * power;
      parts.push({ x: cx / U(), y: cy / U(), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8, life: 380 + Math.random() * 260, col: cols[i % 4], big: Math.random() < 0.4 });
    }
    run.kick();
  }
  function confetti() {
    if (still) return;
    const cols = [th.warm, th.cool, th.spark, th.mint];
    for (let i = 0; i < 150; i++) {
      parts.push({ x: Math.random() * sp.w, y: -Math.random() * sp.h * 0.6, vx: (Math.random() - 0.5) * 0.7, vy: 0.9 + Math.random() * 1.4, g: 0.01, life: 2600 + Math.random() * 1600, col: cols[i % 4], big: i % 3 === 0 });
    }
    run.kick();
  }
  function party(text) { partyAt = performance.now(); asleep = false; lastActive = partyAt; speak(text, 4200); confetti(); }

  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress = max > 40 ? clamp(scrollY / max, 0, 1) : 0;
    const u = U();
    bar.style.width = Math.round(progress * innerWidth / (u * 4)) * u * 4 + 'px';
    active();
    const key = location.pathname;
    if (progress > 0.985 && max > innerHeight * 1.2 && !partied.has(key)) {
      partied.add(key);
      hopAt = performance.now(); speak('End of the page. +1 epoch.', 3000);
    }
  }
  function active() {
    lastActive = performance.now();
    if (asleep) { asleep = false; hopAt = lastActive; }
    run.kick();
  }
  function onDown(ev) {
    if (ev.button > 0) return;
    if (ev.composedPath && ev.composedPath().includes(buddy)) return;
    burst(ev.clientX, ev.clientY);
    active();
  }
  let seq = 0;
  function onKey(ev) {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    seq = k === FX_KONAMI[seq] ? seq + 1 : (k === FX_KONAMI[0] ? 1 : 0);
    if (seq === FX_KONAMI.length) { seq = 0; party('Cheat code: every neuron awake.'); }
  }
  palBtn.addEventListener('click', () => {
    hopAt = performance.now(); asleep = false; lastActive = hopAt;
    speak(FX_LINES[line++ % FX_LINES.length]);
    const r = palCanvas.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 5, 0.8);
    run.kick();
  });
  hideBtn.addEventListener('click', () => { store.set('buddy', 'off'); buddy.remove(); });

  function drawPal(now) {
    const u = U();
    pal.size(26, 28, u);
    pal.clear();
    const o = asleep
      ? { ramp: 'cool', eyes: 'closed', mouth: 'o', cheeks: false, ahoge: 'droop' }
      : { ramp: progress > 0.985 ? 'mint' : 'warm' };
    let dy = 0;
    if (!still) {
      const period = asleep ? 1700 : 950;
      o.body = now % period > period / 2 ? 'B' : 'A';
      if (!asleep && now % 3600 < 130) o.eyes = 'closed';
      const t = now - hopAt;
      if (t >= 0 && t < 340) { dy = hopOffset(t); o.body = 'A'; } else if (t >= 340 && t < 430) o.body = 'C';
      const p = now - partyAt;
      if (p >= 0 && p < 2600) { const tt = p % 520; dy = hopOffset(tt); o.body = tt >= 340 && tt < 430 ? 'C' : 'A'; o.eyes = 'happy'; o.mouth = 'open'; o.ramp = 'mint'; }
    }
    drawCreature(pal, 4, 11 + dy, th, o);
    for (const z of zeds) {
      const zx = Math.round(18 + z.age / 400), zy = Math.round(10 - z.age / 170);
      pal.rect(zx, zy, 3, 1, th.cool); pal.px(zx + 1, zy + 1, th.cool); pal.rect(zx, zy + 2, 3, 1, th.cool);
    }
  }
  function frame(dt, now) {
    if (!asleep && now - lastActive > 25000) asleep = true;
    if (asleep && !still) { zClock += dt; if (zClock > 1200) { zClock = 0; zeds.push({ age: 0 }); } }
    for (let i = zeds.length - 1; i >= 0; i--) { zeds[i].age += dt; if (zeds[i].age > 1400 || !asleep) zeds.splice(i, 1); }
    if (buddy.isConnected) drawPal(now);
    if (parts.length || sp.dirty) {
      sp.clear(); sp.dirty = parts.length > 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += (p.g != null ? p.g : 0.12) * dt / 16; p.life -= dt;
        if (p.life <= 0 || p.y > sp.h + 4) { parts.splice(i, 1); continue; }
        sp.rect(p.x, p.y, p.big ? 2 : 1, p.big ? 2 : 1, p.col);
      }
    }
  }

  const run = loop(document.documentElement, frame);
  const onResize = () => { sizeSparks(); onScroll(); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize, { passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true, capture: true });
  document.addEventListener('keydown', onKey);
  const unwatch = watchTheme(() => { th = readTheme(); });
  sizeSparks(); onScroll(); drawPal(performance.now());
  return () => {
    run.stop(); unwatch(); clearTimeout(bubbleTimer);
    removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
    document.removeEventListener('pointerdown', onDown, { capture: true });
    document.removeEventListener('keydown', onKey);
  };
}

// ══════════════════════════ entry point ══════════════════════════════
const TOYS = { network: networkToy, kernel: kernelToy, smoothing: smoothingToy, fx: fxLayer };

export default {
  render({ model, el }) {
    const name = (model && model.get && model.get('toy')) || 'network';
    const toy = TOYS[name];
    if (!toy) {
      el.textContent = `lab-toys: unknown toy "${name}". Try one of: ${Object.keys(TOYS).join(', ')}.`;
      return;
    }
    return toy(model, el);
  },
};
