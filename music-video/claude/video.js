// "It Works On My Machine": kinetic lyric video.
//
// Everything is a pure function of song time `t` (plus the analyser spectrum), so the
// same code drives live playback in the browser and frame-exact offline rendering
// (window.renderFrame(t, freqBytes)). Lyric timing comes from lyrics.js (per-word
// timestamps aligned to the vocal); beat grid + loudness from beats.js.
(() => {
'use strict';
const W = 1920, H = 1080;
// LAYER_MODE: draw lyrics/scenes/chrome on a transparent canvas for the WebGL compositor (claude-3d/).
const LAYER = !!window.LAYER_MODE;
const cv = document.getElementById(LAYER ? 'layer' : 'c');
const ctx = cv.getContext('2d');
const L = window.LYRICS, B = window.BEATS;
const SANS = "'Inter Display', 'Inter', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace";
const SONG_END = 267.9;
const WHITE = '#f4f6fb', DIM = '#7d859b', BG = '#06070b';

// ───────────────────────── math / colour helpers ─────────────────────────
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eo = k => 1 - Math.pow(1 - clamp(k), 3);
const eio = k => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const eback = k => { k = clamp(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ramp = (t, t0, d = 0.25) => eo((t - t0) / d);
const fmtN = n => Math.floor(n).toLocaleString('en-US');
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (h1, h2, k) => { const a = hex2rgb(h1), b = hex2rgb(h2); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => { const c = hex2rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const monoF = (s, w = 700) => `${w} ${s}px ${MONO}`;
const sansF = (s, w = 800) => `${w} ${s}px ${SANS}`;
const blink = (t, hz = 1.6) => Math.floor(t * hz * 2) % 2 === 0;

// ───────────────────────── beats ─────────────────────────
const BT = B.t, BS = B.s;
function bIdx(t) {
  if (t < BT[0]) return -1;
  let lo = 0, hi = BT.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (BT[m] <= t) lo = m; else hi = m - 1; }
  return lo;
}
const beatCount = (t0, t) => Math.max(0, bIdx(t) - bIdx(t0));
const snap = t => { const i = Math.max(0, bIdx(t)); return (i + 1 < BT.length && BT[i + 1] - t < t - BT[i]) ? BT[i + 1] : BT[i]; };
const DOWN = (() => { const s = [0, 0, 0, 0]; BS.forEach((v, i) => { s[i % 4] += v; }); return s.indexOf(Math.max(...s)); })();
function beatInfo(t) {
  const i = bIdx(t);
  if (i < 0) return { i, pulse: 0, down: 0 };
  const dt = t - BT[i];
  return { i, pulse: Math.exp(-dt * 7) * (0.35 + 0.65 * BS[i]), down: (i % 4 === DOWN) ? Math.exp(-dt * 6) : 0 };
}
const envAt = t => B.env[clamp(Math.floor(t * B.envFps), 0, B.env.length - 1)];

// ───────────────────────── sections / palette ─────────────────────────
const SEC_LABEL = { intro: 'intro', verse1: 'verse 1', pre: 'pre-chorus', chorus: 'chorus', verse2: 'verse 2', bridge: 'bridge', final: 'final chorus', outro: 'outro' };
const PAL = { intro: '#3ddc84', verse1: '#5ad1ff', pre: '#ffb547', chorus: '#ff3b4f', verse2: '#c084fc', bridge: '#ffd60a', final: '#ff3b4f', outro: '#3ddc84' };
const CHAOS = { intro: 0, verse1: 0.12, pre: 0.35, chorus: 1, verse2: 0.22, bridge: 0, final: 1.25, outro: 0.1 };
const ACC_OVR = { 27: '#a78bfa', 51: '#a78bfa', 28: '#3ddc84', 29: '#3ddc84', 52: '#3ddc84', 53: '#3ddc84', 57: '#8b93a7', 58: '#ff3b4f', 59: '#ffb547', 60: '#8b93a7' };
const CHAOS_OVR = { 27: 0.35, 51: 0.45, 28: 0.6, 29: 0.6, 52: 0.8, 53: 0.8, 57: 0, 58: 0.55, 60: 0 };
const lineAcc = i => i < 0 ? PAL.intro : (ACC_OVR[i] || PAL[L[i].sec]);
const lineChaos = i => i < 0 ? 0 : (i in CHAOS_OVR ? CHAOS_OVR[i] : CHAOS[L[i].sec]);
function lineAt(t, lead = 0.1) { let k = -1; for (let i = 0; i < L.length; i++) { if (L[i].s - lead <= t) k = i; else break; } return k; }
const SECTION_STARTS = L.map((l, i) => (i === 0 || L[i - 1].sec !== l.sec) ? l.s : null).filter(x => x !== null);

// Scene for each lyric line (index into LYRICS). Consecutive equal ids form one continuous scene.
const SC = [
  'boot', 'push', 'push', 'works', 'works',                                     // 0-4 intro
  'clock', 'gpu', 'code', 'latency', 'react', 'renders', 'console', 'console',  // 5-12
  'sql', 'droptable', 'lint', 'readme',                                         // 13-16
  'diff', 'tabs', 'envs', 'merge',                                              // 17-20 pre
  'alert', 'alert', 'alert', 'alert', 'alert', 'alert', 'sleep', 'commits', 'commits', // 21-29 chorus
  'phone', 'phone', 'phone', 'ssh', 'leak', 'rewrite', 'cors', 'corsfix',      // 30-37 verse 2
  'domains', 'contrib', 'graveyard', 'graveyard',                               // 38-41
  'comma', 'timer', 'docker',                                                   // 42-44 bridge
  'alert', 'alert', 'alert', 'alert', 'alert', 'alert', 'sleep', 'commits', 'commits', // 45-53 final
  'term', 'term', 'passing', 'passing', 'cpu', 'hotfix', 'end',                 // 54-60 outro
];
const GS = [], GE = [];
for (let i = 0; i < L.length; i++) GS[i] = (i > 0 && SC[i] === SC[i - 1]) ? GS[i - 1] : L[i].s - 0.15;
for (let i = L.length - 1; i >= 0; i--) GE[i] = (i < L.length - 1 && SC[i] === SC[i + 1]) ? GE[i + 1] : (i < L.length - 1 ? GS[i + 1] : SONG_END + 1);
const TERM_LINES = new Set([54, 55]);
const firstWordTime = (i, re) => { const w = L[i].w.find(([x]) => re.test(x)); return w ? w[1] : L[i].s; };

// ───────────────────────── drawing primitives ─────────────────────────
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function T(s, x, y, size, color, o = {}) {
  ctx.font = o.mono ? monoF(size, o.w || 600) : sansF(size, o.w || 800);
  ctx.fillStyle = color; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  ctx.fillText(s, x, y);
  return ctx.measureText(s).width;
}
function panel(x, y, w, h, title, o = {}) {
  ctx.save();
  ctx.fillStyle = o.bg || (LAYER ? 'rgba(8,10,18,0.62)' : 'rgba(13,15,22,0.94)'); rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = o.border || 'rgba(255,255,255,0.09)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; rr(x, y, w, 40, [16, 16, 0, 0]); ctx.fill();
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 24 + i * 20, y + 20, 6, 0, 7); ctx.fill(); });
  if (title) T(title, x + w / 2, y + 26, 15, DIM, { mono: true, align: 'center' });
  ctx.restore();
}
function badge(x, y, left, right, col, s = 1, align = 'left') {
  ctx.save();
  ctx.font = sansF(22 * s, 700);
  const lw = ctx.measureText(left).width + 28 * s, rw = ctx.measureText(right).width + 28 * s, h = 40 * s;
  if (align === 'center') x -= (lw + rw) / 2;
  ctx.fillStyle = '#3a3f4b'; rr(x, y, lw + rw, h, 7 * s); ctx.fill();
  ctx.fillStyle = col; rr(x + lw, y, rw, h, [0, 7 * s, 7 * s, 0]); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(left, x + 14 * s, y + h / 2 + 1);
  ctx.fillStyle = '#0b0d12'; ctx.fillText(right, x + lw + 14 * s, y + h / 2 + 1);
  ctx.restore();
  return lw + rw;
}
function progress(x, y, w, h, p, col, bg = 'rgba(255,255,255,0.08)') {
  ctx.fillStyle = bg; rr(x, y, w, h, h / 2); ctx.fill();
  if (p > 0) { ctx.fillStyle = col; rr(x, y, Math.max(h, w * clamp(p)), h, h / 2); ctx.fill(); }
}
function check(x, y, s, col, k = 1) { // animated tick
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const p = [[-0.35, 0.02], [-0.1, 0.27], [0.38, -0.25]];
  const seg1 = clamp(k * 2), seg2 = clamp(k * 2 - 1);
  ctx.beginPath(); ctx.moveTo(x + p[0][0] * s, y + p[0][1] * s);
  ctx.lineTo(x + lerp(p[0][0], p[1][0], seg1) * s, y + lerp(p[0][1], p[1][1], seg1) * s);
  if (seg2 > 0) ctx.lineTo(x + lerp(p[1][0], p[2][0], seg2) * s, y + lerp(p[1][1], p[2][1], seg2) * s);
  ctx.stroke(); ctx.restore();
}
function spinner(x, y, r, t, col) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r, t * 7, t * 7 + 4.2); ctx.stroke(); ctx.restore();
}
// Draw a list of [text, colour] segments on one line; returns end x.
function segs(list, x, y, size, w = 600) {
  ctx.font = monoF(size, w); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const [s, c] of list) { ctx.fillStyle = c; ctx.fillText(s, x, y); x += ctx.measureText(s).width; }
  return x;
}
// Terminal-style typed text: reveal `s` over [t0, t0+d].
const typed = (s, t, t0, d) => s.slice(0, Math.floor(clamp((t - t0) / d) * s.length));

// Offscreen helpers (built once).
const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
const tctx = tmp.getContext('2d');
const grain = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = Math.floor(rnd(i * 1.37) * 255); img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0); return c;
})();
const scan = (() => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 4;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, 4, 1); return c;
})();
let grainPat = null, scanPat = null, vignette = null;

// ───────────────────────── lyric layout ─────────────────────────
const CODE = {
  '8080': '#3ddc84', docker: '#2496ed', gpu: '#76b900', go: '#00add8', api: '#5ad1ff', localhost: '#5ad1ff',
  react: '#61dafb', useeffect: '#61dafb', procs: '#c084fc', linter: '#a78bfa', any: '#3178c6', readme: '#e6edf3',
  prod: '#ff6b6b', main: '#ff9f43', '500s': '#ff3b4f', hotfix: '#ff9f43', pagerduty: '#25c151', discord: '#7983f5',
  dms: '#7983f5', cloudflare: '#f38020', dns: '#f38020', "ssh'd": '#3ddc84', root: '#ff6b6b', '.env': '#ecd53f',
  git: '#f05033', cors: '#ff6b6b', cpu: '#ff3b4f', merge: '#a371f7', push: '#f05033', stack: '#f48024', overflow: '#f48024',
};
function splitWord(w) {
  const m = w.match(/^(["“'(]*)(.*?)([,.!?;:"”)…—]*)$/);
  return { pre: m[1], core: m[2], post: m[3] };
}
const styleOf = i => TERM_LINES.has(i) ? 'term' : (L[i].sec === 'chorus' || L[i].sec === 'final') ? 'slam' : L[i].sec === 'bridge' ? 'bridge' : 'normal';
const lyricFont = (size, style) => sansF(size, style === 'slam' ? 900 : 800);
const layoutCache = new Map();
function layout(i) {
  if (layoutCache.has(i)) return layoutCache.get(i);
  const l = L[i], style = styleOf(i);
  // chorus lines that sit under their own scene (moon clock, git graph) slam lower and smaller
  const low = style === 'slam' && SC[i] !== 'alert';
  let size = style === 'slam' ? (low ? 104 : 124) : style === 'bridge' ? 100 : 90;
  const maxW = style === 'slam' ? 1680 : 1600, maxRows = style === 'slam' && !low ? 3 : 2;
  let res;
  for (let iter = 0; iter < 14; iter++) {
    const items = l.w.map(([w, tw], k) => {
      const p = splitWord(w);
      // 'go' is only the language on the backend line (not "go to sleep" / "here we go")
      const code = (p.core.toLowerCase() === 'go' && i !== 7) ? undefined : CODE[p.core.toLowerCase()];
      const core = (style === 'slam' && !code) ? p.core.toUpperCase() : p.core;
      ctx.font = lyricFont(size, style);
      const preW = ctx.measureText(p.pre).width, postW = ctx.measureText(p.post).width;
      let coreW, pad = 0;
      if (code) { ctx.font = monoF(size * 0.74, 800); pad = size * 0.16; coreW = ctx.measureText(core).width + pad * 2; }
      else coreW = ctx.measureText(core).width;
      return { k, tw, pre: p.pre, core, post: p.post, code, preW, coreW, postW, pad, w: preW + coreW + postW };
    });
    ctx.font = lyricFont(size, style);
    const sp = ctx.measureText(' ').width + size * 0.05;
    const total = items.reduce((a, it) => a + it.w, 0) + sp * (items.length - 1);
    // Balanced wrap: smallest row count that fits, with rows of similar width (no orphans).
    let rows = null;
    for (let n = 1; n <= maxRows && !rows; n++) {
      const lim = Math.min(maxW, (total / n) * 1.12 + 1);
      const rs = []; let row = [], rw = 0;
      for (const it of items) {
        const add = (row.length ? sp : 0) + it.w;
        if (row.length && rw + add > lim) { rs.push({ items: row, w: rw }); row = []; rw = 0; }
        rw += (row.length ? sp : 0) + it.w; row.push(it);
      }
      if (row.length) rs.push({ items: row, w: rw });
      if (rs.length <= n && rs.every(r => r.w <= maxW)) rows = rs;
    }
    res = { style, size, sp, rows };
    if (rows) break;
    size *= 0.93;
  }
  res.lh = res.size * (style === 'slam' ? 1.06 : 1.16);
  res.rows.forEach((r, ri) => { let x = (W - r.w) / 2; r.items.forEach(it => { it.x = x; it.ri = ri; x += it.w + res.sp; }); });
  layoutCache.set(i, res);
  return res;
}
const exitEnd = i => i === L.length - 1 ? L[i].e + 1.8 : Math.min(L[i + 1].s + 0.06, L[i].e + 1.0);

function drawWord(it, by, k, act, style, acc, size, t) {
  const a = eo(k);
  let sc = 1, dy = 0;
  if (style === 'slam') sc = lerp(1.9, 1, eo(k));
  else if (style === 'bridge') dy = (1 - a) * 14;
  else { sc = lerp(1.22, 1, eback(k)); dy = (1 - a) * 34; }
  const cx = it.x + it.w / 2, cy = by - size * 0.34;
  ctx.save();
  ctx.globalAlpha *= style === 'slam' ? clamp(k * 2.5) : a;
  ctx.translate(cx, cy + dy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  const col = mix(WHITE, acc, act);
  const sf = lyricFont(size, style);
  const impulse = Math.exp(-Math.max(0, t - it.tw) * 9);
  const txt = (s, x, color) => {
    if (style === 'slam' && act > 0.01) {
      const off = 3 + 10 * impulse;
      ctx.globalAlpha *= 0.75;
      ctx.fillStyle = rgba('#ff1f4b', act); ctx.fillText(s, x - off, by);
      ctx.fillStyle = rgba('#1fe4ff', act); ctx.fillText(s, x + off, by);
      ctx.globalAlpha /= 0.75;
    }
    ctx.fillStyle = color; ctx.fillText(s, x, by);
  };
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let x = it.x;
  if (style === 'slam') { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; }
  if (it.pre) { ctx.font = sf; txt(it.pre, x, col); x += it.preW; }
  if (it.code) {
    ctx.shadowBlur = 0;
    const top = by - size * 0.72, h = size * 0.86;
    ctx.fillStyle = rgba(it.code, 0.13 + 0.17 * act); rr(x, top, it.coreW, h, size * 0.16); ctx.fill();
    ctx.strokeStyle = rgba(it.code, 0.5 + 0.5 * act); ctx.lineWidth = 3; ctx.stroke();
    ctx.font = monoF(size * 0.74, 800); ctx.fillStyle = mix(it.code, '#ffffff', 0.3 + 0.4 * act);
    ctx.fillText(it.core, x + it.pad, by - size * 0.03);
    x += it.coreW;
    if (style === 'slam') ctx.shadowBlur = 30;
  } else {
    ctx.font = sf; txt(it.core, x, col);
    if (style === 'normal' && act > 0.01) {
      ctx.shadowBlur = 0; ctx.fillStyle = rgba(acc, act);
      rr(x, by + size * 0.15, it.coreW * eo(k * 1.4), size * 0.07, size * 0.035); ctx.fill();
    }
    x += it.coreW;
  }
  if (it.post) { ctx.font = sf; txt(it.post, x, col); }
  ctx.restore();
}

function drawLine(i, t) {
  if (TERM_LINES.has(i)) return;
  const lay = layout(i), l = L[i], style = lay.style, acc = lineAcc(i);
  const cy = style === 'slam' && SC[i] === 'alert' ? 560 : 800;
  const top = cy - (lay.rows.length - 1) * lay.lh / 2;
  const xe = exitEnd(i), ex = eio((t - (xe - 0.24)) / 0.24);
  ctx.save();
  ctx.globalAlpha = 1 - ex;
  if (style === 'slam') { const s = 1 + ex * 0.18; ctx.translate(W / 2, cy); ctx.scale(s, s); ctx.translate(-W / 2, -cy); }
  else ctx.translate(0, -ex * 50);
  const dur = style === 'slam' ? 0.13 : style === 'bridge' ? 0.45 : 0.2;
  lay.rows.forEach((r, ri) => {
    const by = top + ri * lay.lh + lay.size * 0.36;
    r.items.forEach(it => {
      const dt = t - it.tw;
      if (dt < -0.02) return;
      const next = it.k + 1 < l.w.length ? l.w[it.k + 1][1] : Math.max(l.e, it.tw + 0.5);
      const act = t < next ? 1 : 1 - clamp((t - next) / 0.18);
      drawWord(it, by, clamp(dt / dur), act, style, acc, lay.size, t);
    });
  });
  ctx.restore();
}

// ───────────────────────── scenes ─────────────────────────
// Each scene gets S = { t, lt (time since scene start), gs, ge, li, a (accent), bp, bi, ch }.
const SCENES = {};

SCENES.title = S => {
  const { t } = S;
  const fade = 1 - clamp((t - 10.3) / 0.7);
  ctx.save(); ctx.globalAlpha = fade;
  const cmd = '$ ./it-works-on-my-machine --env=prod';
  const s = typed(cmd, t, 0.7, 1.9);
  T(s + (blink(t) || s.length < cmd.length ? '█' : ''), 250, 330, 32, '#8b93a7', { mono: true });
  const hits = [[['IT', 'WORKS'], BT[bIdx(4.1)] || 4.07], [['ON', 'MY'], BT[bIdx(5.1)] || 5.06], [['MACHINE'], BT[bIdx(6.1)] || 6.06]];
  ctx.font = sansF(176, 900);
  let x = 250, y = 520;
  hits.forEach(([ws, ht], hi) => {
    ws.forEach(w => {
      const k = clamp((t - ht) / 0.14);
      const ww = ctx.measureText(w + ' ').width;
      if (hi === 2) { x = 250; y = 700; }
      if (k > 0) {
        ctx.save();
        const sc = lerp(1.7, 1, eo(k));
        ctx.translate(x, y); ctx.scale(sc, sc);
        ctx.globalAlpha = fade * clamp(k * 2);
        ctx.font = sansF(176, 900); ctx.textAlign = 'left';
        ctx.fillStyle = hi === 2 ? S.a : WHITE;
        ctx.fillText(w, 0, 0);
        ctx.restore();
      }
      x += ww;
    });
  });
  if (t > 7.1) {
    ctx.font = sansF(176, 900);
    const mw = ctx.measureText('MACHINE').width;
    const k = clamp((t - 7.07) / 0.35);
    ctx.save(); ctx.globalAlpha = fade;
    ctx.fillStyle = rgba(S.a, 0.16); ctx.beginPath(); ctx.arc(250 + mw + 120, 640, 74 * eback(k), 0, 7); ctx.fill();
    check(250 + mw + 120, 640, 100, S.a, clamp((t - 7.15) / 0.4));
    ctx.restore();
  }
  const sub = '✓ build passing   ·   localhost:8080   ·   0 errors   ·   02:00 AM';
  T(typed(sub, t, 8.08, 1.6), 254, 810, 28, S.a, { mono: true });
  ctx.restore();
};

SCENES.boot = S => {
  const { t, gs } = S;
  panel(200, 110, 960, 430, 'zsh — ~/prod-api');
  const logs = [['$ go run ./cmd/api', WHITE], ['loading config  .env.local', DIM], ['postgres connected   12ms', DIM], ['redis connected       3ms', DIM],
    ['▶ listening on :8080', '#3ddc84'], ['GET /health      200   0.4ms', DIM], ['GET /v1/items    200   0.4ms', DIM], ['GET /v1/users    200   0.5ms', DIM],
    ['GET /v1/items    200   0.4ms', DIM], ['POST /v1/items   201   0.9ms', DIM], ['GET /v1/items    200   0.4ms', DIM]];
  const n = Math.min(logs.length, 1 + beatCount(gs, t));
  const first = Math.max(0, n - 9);
  for (let i = first; i < n; i++) {
    const k = ramp(t, BT[bIdx(gs) + i] || gs, 0.15);
    ctx.globalAlpha = k;
    T(logs[i][0], 236, 92 + 50 + (i - first) * 42, 24, logs[i][1], { mono: true });
  }
  ctx.globalAlpha = 1;
  panel(1200, 110, 520, 430, 'ci — checks');
  ['lint', 'typecheck', 'unit  48/48', 'integration', 'build', 'e2e'].forEach((c, i) => {
    const td = gs + 1.0 + i * 0.95, y = 186 + i * 58, done = t > td;
    if (t < gs + 0.3 + i * 0.95) return;
    if (done) { ctx.fillStyle = rgba('#3ddc84', 0.16); ctx.beginPath(); ctx.arc(1250, y - 8, 17, 0, 7); ctx.fill(); check(1250, y - 8, 26, '#3ddc84', clamp((t - td) / 0.3)); }
    else spinner(1250, y - 8, 11, t, '#ffb547');
    T(c, 1285, y, 25, done ? WHITE : DIM, { mono: true });
    if (done) T('✓', 1680, y, 22, '#3ddc84', { mono: true, align: 'right' });
  });
};

SCENES.push = S => {
  const { t, gs } = S;
  panel(360, 110, 1200, 430, 'zsh — ~/prod-api (main)');
  const cmd = 'git push origin main';
  const s = typed(cmd, t, gs + 0.1, 0.8);
  segs([['~/prod-api ', '#5ad1ff'], ['(main) ', '#c084fc'], ['$ ', DIM], [s, WHITE]], 400, 196, 28);
  const t1 = gs + 1.0;
  const out = [['Enumerating objects: 42, done.', DIM], ['Counting objects: 100% (42/42), done.', DIM], ['Writing objects:', DIM], ['To github.com:muhammedh/prod-api.git', DIM], ['   3f2a1b0..9c8d7e6  main -> main', '#3ddc84']];
  out.forEach(([o, c], i) => {
    const ti = t1 + i * 0.45;
    if (t < ti) return;
    T(o, 400, 254 + i * 50, 26, c, { mono: true });
    if (i === 2) { const p = clamp((t - ti) / 0.9); progress(660, 254 + i * 50 - 20, 560, 18, p, '#3ddc84'); T(`${Math.round(p * 100)}% (${Math.round(p * 42)}/42)`, 1240, 254 + i * 50, 24, DIM, { mono: true }); }
  });
};

SCENES.works = S => {
  const { t, gs, a } = S;
  const k = ramp(t, gs, 0.5);
  ctx.save();
  ctx.fillStyle = rgba(a, 0.12 + 0.08 * S.bp); ctx.beginPath(); ctx.arc(640, 330, 150 * eback(k), 0, 7); ctx.fill();
  ctx.strokeStyle = a; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(640, 330, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * eo((t - gs) / 0.8)); ctx.stroke();
  check(640, 335, 190, a, clamp((t - gs - 0.4) / 0.5));
  ctx.restore();
  T('localhost:8080', 860, 250, 34, DIM, { mono: true });
  T('200 OK', 852, 380, 130, WHITE, { w: 900 });
  T('p99 0.4ms   ·   48/48 tests   ·   works on my machine™', 860, 440, 24, a, { mono: true });
  const ship = L[4].s;
  if (t > ship - 0.02) {
    const sk = clamp((t - ship) / 0.18);
    ctx.save(); ctx.translate(1480, 300); ctx.rotate(-0.16); ctx.scale(lerp(2.4, 1, eo(sk)), lerp(2.4, 1, eo(sk)));
    ctx.globalAlpha = clamp(sk * 2);
    ctx.strokeStyle = '#ff3b4f'; ctx.lineWidth = 8; rr(-170, -62, 340, 124, 14); ctx.stroke();
    T('SHIP IT', 0, 24, 66, '#ff3b4f', { w: 900, align: 'center' });
    ctx.restore();
  }
};

function flipCard(x, y, w, h, digits, a) {
  ctx.fillStyle = '#12141d'; rr(x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = rgba(a, 0.5); ctx.lineWidth = 2; ctx.stroke();
  T(digits, x + w / 2, y + h / 2 + 4, h * 0.62, WHITE, { mono: true, w: 800, align: 'center', base: 'middle' });
  ctx.fillStyle = BG; ctx.fillRect(x, y + h / 2 - 2, w, 4);
}
SCENES.clock = S => {
  const { t, gs, a } = S;
  flipCard(260, 150, 270, 300, '02', a);
  ctx.globalAlpha = blink(t, 1) ? 1 : 0.25; T(':', 580, 300, 150, WHITE, { mono: true, align: 'center', base: 'middle' }); ctx.globalAlpha = 1;
  flipCard(630, 150, 270, 300, '00', a);
  T('AM', 920, 440, 34, DIM, { mono: true });
  T('$ docker compose up --scale api=4', 1040, 190, 24, DIM, { mono: true });
  for (let i = 0; i < 4; i++) {
    const x = 1040 + (i % 2) * 330, y = 220 + Math.floor(i / 2) * 150, on = beatCount(gs, t) >= i + 1;
    ctx.fillStyle = on ? rgba('#2496ed', 0.16) : 'rgba(255,255,255,0.04)'; rr(x, y, 310, 130, 14); ctx.fill();
    ctx.strokeStyle = on ? '#2496ed' : 'rgba(255,255,255,0.1)'; ctx.lineWidth = 2; ctx.stroke();
    for (let j = 0; j < 3; j++) { ctx.fillStyle = on ? '#2496ed' : '#2a2e3a'; ctx.fillRect(x + 26 + j * 30, y + 36, 24, 18); }
    ctx.fillRect(x + 56, y + 14, 24, 18);
    T(`api-${i + 1}`, x + 140, y + 54, 28, on ? WHITE : DIM, { mono: true });
    T(on ? '● running' : '○ starting', x + 26, y + 104, 22, on ? '#3ddc84' : DIM, { mono: true });
  }
};

SCENES.gpu = S => {
  const { t, lt, a } = S;
  const temp = lerp(64, 86, eo(lt / 3)) + Math.sin(t * 9) * 0.4;
  const p = (temp - 30) / 70;
  const cx = 640, cy = 380, r = 200, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 30; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0); g.addColorStop(0, '#3ddc84'); g.addColorStop(0.6, '#ffb547'); g.addColorStop(1, '#ff3b4f');
  ctx.strokeStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, a0, lerp(a0, a1, p)); ctx.stroke(); ctx.lineCap = 'butt';
  T(`${temp.toFixed(0)}°C`, cx, cy + 20, 110, WHITE, { w: 900, align: 'center' });
  T('GPU TEMP', cx, cy + 74, 24, DIM, { mono: true, align: 'center' });
  const fx = 1300, fy = 330, fr = 160, ang = t * 11;
  ctx.fillStyle = '#10121a'; ctx.beginPath(); ctx.arc(fx, fy, fr + 18, 0, 7); ctx.fill();
  ctx.strokeStyle = rgba(a, 0.6); ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(ang + i * Math.PI * 2 / 7);
    ctx.fillStyle = rgba(a, 0.55); ctx.beginPath(); ctx.ellipse(fr * 0.52, 0, fr * 0.46, fr * 0.16, 0.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#1b1e29'; ctx.beginPath(); ctx.arc(fx, fy, 38, 0, 7); ctx.fill();
  T('RTX 3090  ·  fan 99%  ·  3100 rpm', fx, 545, 24, DIM, { mono: true, align: 'center' });
};

const GO = [
  [['package ', '#ff7b72'], ['main', '#e6edf3']],
  [],
  [['func ', '#ff7b72'], ['(s *', '#e6edf3'], ['Server', '#ffa657'], [') ', '#e6edf3'], ['routes', '#d2a8ff'], ['() http.', '#e6edf3'], ['Handler', '#ffa657'], [' {', '#e6edf3']],
  [['    mux := http.', '#e6edf3'], ['NewServeMux', '#d2a8ff'], ['()', '#e6edf3']],
  [['    mux.', '#e6edf3'], ['HandleFunc', '#d2a8ff'], ['(', '#e6edf3'], ['"GET /v1/items"', '#a5d6ff'], [', s.listItems)', '#e6edf3']],
  [['    mux.', '#e6edf3'], ['HandleFunc', '#d2a8ff'], ['(', '#e6edf3'], ['"POST /v1/items"', '#a5d6ff'], [', s.createItem)', '#e6edf3']],
  [['    ', '#e6edf3'], ['return ', '#ff7b72'], ['s.', '#e6edf3'], ['withRecover', '#d2a8ff'], ['(mux)  ', '#e6edf3'], ['// zero allocs. pointers clean.', '#8b949e']],
  [['}', '#e6edf3']],
];
function editor(x, y, w, h, title, lines, nShow, size = 25, lh = 40) {
  panel(x, y, w, h, title);
  for (let i = 0; i < Math.min(nShow, lines.length); i++) {
    T(String(i + 1).padStart(2, ' '), x + 26, y + 84 + i * lh, size * 0.85, '#3d4354', { mono: true });
    segs(lines[i], x + 80, y + 84 + i * lh, size);
  }
}
SCENES.code = S => {
  const n = 2 + beatCount(S.gs, S.t);
  editor(200, 110, 1520, 430, 'main.go — prod-api', GO, n);
  const i = Math.min(n, GO.length) - 1;
  if (blink(S.t)) { ctx.font = monoF(25, 600); const w = GO[i].reduce((a, [s]) => a + ctx.measureText(s).width, 0); ctx.fillStyle = S.a; ctx.fillRect(280 + w + 4, 110 + 84 + i * 40 - 24, 13, 30); }
};

SCENES.latency = S => {
  const { t, lt, a } = S;
  panel(200, 110, 980, 430, 'access.log — tail -f');
  const n = Math.floor(lt * 9);
  for (let j = 0; j < 9; j++) {
    const id = n - 8 + j; if (id < 0) continue;
    const ms = (0.31 + rnd(id) * 0.12).toFixed(2);
    const path = ['/v1/items', '/v1/items', '/v1/users', '/v1/items?page=2', '/health'][Math.floor(rnd(id + 9) * 5)];
    segs([['GET  ', DIM], [path.padEnd(18, ' '), WHITE], ['200  ', '#3ddc84'], [`${ms}ms`, a]], 236, 184 + j * 40, 23);
  }
  panel(1220, 110, 500, 430, 'metrics');
  T('p99 latency', 1260, 200, 24, DIM, { mono: true });
  T('380µs', 1256, 310, 104, WHITE, { w: 900 });
  T('req/s', 1260, 390, 24, DIM, { mono: true });
  T(fmtN(42000 + lt * 2400 + rnd(Math.floor(t * 8)) * 900), 1260, 450, 50, a, { mono: true, w: 800 });
  T('● localhost only', 1260, 510, 22, '#ffb547', { mono: true });
};

SCENES.react = S => {
  const { t, a } = S;
  const cx = 520, cy = 330;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.8);
  ctx.strokeStyle = a; ctx.lineWidth = 9;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 0, 190, 72, i * Math.PI / 3, 0, 7); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = a; ctx.beginPath(); ctx.arc(cx, cy, 30 + S.bp * 8, 0, 7); ctx.fill();
  const tree = [['<App />', 0, 0], ['<Dashboard />', 1, 1], ['<ItemList />', 2, 2], ['<Item />', 3, 3], ['<Item />', 3, 4]];
  tree.forEach(([n, d, r], i) => {
    if (beatCount(S.gs, t) < i) return;
    const x = 960 + d * 110, y = 150 + r * 82;
    ctx.fillStyle = rgba(a, 0.1); rr(x, y, 340, 58, 10); ctx.fill(); ctx.strokeStyle = rgba(a, 0.5); ctx.lineWidth = 2; ctx.stroke();
    T(n, x + 20, y + 38, 26, WHITE, { mono: true });
    if (d > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(x - 60, y - 24); ctx.lineTo(x - 60, y + 29); ctx.lineTo(x, y + 29); ctx.stroke(); }
  });
  T('const [items, setItems] = useState([])', 960, 560, 24, DIM, { mono: true });
};

SCENES.renders = S => {
  const { t, lt } = S;
  const n = Math.min(9.99e9, Math.exp(lt * 4.1) * 3);
  const col = mix('#ffd60a', '#ff3b4f', clamp(lt / 4));
  T('useEffect renders', 960, 170, 28, DIM, { mono: true, align: 'center' });
  const s = 1 + 0.04 * S.bp;
  ctx.save(); ctx.translate(960, 330); ctx.scale(s, s);
  T(fmtN(n), 0, 0, 170, col, { mono: true, w: 800, align: 'center', base: 'middle' });
  ctx.restore();
  const on = blink(t, 2.4);
  ctx.save();
  ctx.fillStyle = on ? 'rgba(255,214,10,0.16)' : 'rgba(255,214,10,0.08)'; rr(360, 440, 1200, 76, 12); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2; ctx.stroke();
  T('⚠  Warning: Maximum update depth exceeded.  useEffect(() => setItems([...items]))', 960, 488, 24, '#ffd60a', { mono: true, align: 'center' });
  ctx.restore();
};

const SPAM = [['here', 'log'], ['why', 'log'], ['here', 'log'], ['here', 'log'], ['why', 'log'], ['undefined', 'warn'], ['here', 'log'], ['WHY', 'log'], ['here??', 'log'],
  ['why is this undefined', 'warn'], ['here', 'log'], ['please', 'err'], ['please just work', 'err'], ['before I start to cry', 'err'], ['TypeError: items.map is not a function', 'err']];
SCENES.console = S => {
  const { t, gs } = S;
  panel(200, 110, 1520, 430, 'DevTools — Console');
  const second = S.li >= 12;
  const n = Math.floor((t - gs) * (second ? 4.5 : 3.2));
  const rows = 8;
  for (let j = 0; j < rows; j++) {
    const id = n - rows + 1 + j; if (id < 0) continue;
    let [msg, kind] = SPAM[id % 11];
    if (second && rnd(id) > 0.35) [msg, kind] = SPAM[11 + (id % 4)];
    const y = 160 + j * 46;
    const col = kind === 'err' ? '#ff6b6b' : kind === 'warn' ? '#ffd60a' : WHITE;
    if (kind !== 'log') { ctx.fillStyle = kind === 'err' ? 'rgba(255,59,79,0.1)' : 'rgba(255,214,10,0.08)'; ctx.fillRect(202, y - 30, 1516, 44); }
    T(kind === 'err' ? '✖' : kind === 'warn' ? '⚠' : '›', 230, y, 22, col, { mono: true });
    T(`console.log("${msg}")`, 270, y, 24, col, { mono: true });
    T(`App.jsx:${42 + (id % 7) * 3}`, 1690, y, 20, DIM, { mono: true, align: 'right' });
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(202, y + 14, 1516, 1);
  }
  const count = 48 + n * 7;
  ctx.fillStyle = '#ff3b4f'; rr(1580, 56 + 76, 120, 30, 15); ctx.fill();
  T(`${count}`, 1640, 154, 18, '#fff', { mono: true, align: 'center' });
};

SCENES.sql = S => {
  const { t, lt, a } = S;
  const L1 = ['CREATE PROCEDURE dbo.GetOrders', '  @CustomerId INT', 'AS BEGIN', '  SELECT TOP 10 *', '  FROM Orders WITH (NOLOCK)', '  WHERE CustomerId = @CustomerId', 'END'];
  const R1 = ['CREATE FUNCTION get_orders(', '  p_customer_id int)', 'RETURNS SETOF orders AS $$', '  SELECT * FROM orders', '  WHERE customer_id = p_customer_id', '  LIMIT 10;', '$$ LANGUAGE sql;'];
  panel(200, 110, 680, 430, 'GetOrders.sql — T-SQL');
  L1.forEach((s, i) => T(s, 230, 190 + i * 44, 23, i % 3 === 0 ? '#ff7b72' : WHITE, { mono: true }));
  panel(1040, 110, 680, 430, 'get_orders.sql — PL/pgSQL');
  const total = R1.join('\n');
  const shown = typed(total, t, S.gs + 0.4, 3.0).split('\n');
  shown.forEach((s, i) => T(s, 1070, 190 + i * 44, 23, i % 3 === 0 ? '#c084fc' : WHITE, { mono: true }));
  ctx.save(); ctx.translate(960, 300); const k = (t * 1.5) % 1;
  ctx.fillStyle = rgba(a, 0.3 + 0.7 * (1 - k)); ctx.beginPath(); ctx.moveTo(-40 + k * 30, -30); ctx.lineTo(10 + k * 30, 0); ctx.lineTo(-40 + k * 30, 30); ctx.fill();
  ctx.restore();
  const p = clamp(lt / 3.8);
  T(`transpiling procs  ${Math.round(p * 142)}/142`, 960, 380, 20, DIM, { mono: true, align: 'center' });
  progress(890, 400, 140, 10, p, a);
};

SCENES.droptable = S => {
  const { t, gs } = S;
  panel(200, 110, 1520, 430, 'psql — prod (customers)');
  const cols = [['id', 230], ['name', 360], ['email', 700], ['plan', 1220], ['mrr', 1460]];
  cols.forEach(([c, x]) => T(c, x, 180, 22, DIM, { mono: true }));
  const names = ['Ada Lovelace', 'Linus T.', 'Grace Hopper', 'Ken Thompson', 'Margaret H.', 'Dennis R.'];
  const nb = beatCount(gs, t);
  names.forEach((n, i) => {
    const gone = nb - 1 >= names.length - 1 - i;
    const tg = BT[bIdx(gs) + (names.length - i)] || gs;
    const k = gone ? clamp((t - tg) / 0.3) : 0;
    const y = 230 + i * 46;
    ctx.save(); ctx.globalAlpha = 1 - k;
    if (gone) { ctx.fillStyle = 'rgba(255,59,79,0.25)'; ctx.fillRect(210, y - 30, 1500, 42); }
    const row = [String(1000 + i), n, n.toLowerCase().replace(/[^a-z]/g, '') + '@corp.io', i % 2 ? 'enterprise' : 'pro', `$${(i * 731 + 499) % 5000}`];
    row.forEach((v, j) => T(v, cols[j][1] + (gone ? (rnd(i + Math.floor(t * 20)) - 0.5) * 12 : 0), y, 23, WHITE, { mono: true }));
    if (gone) { ctx.fillStyle = '#ff3b4f'; ctx.fillRect(220, y - 9, 1480 * eo(k * 2), 3); }
    ctx.restore();
  });
  T('prod=# DROP TABLE customers CASCADE;   -- 142,000 rows deleted', 230, 520, 23, '#ff6b6b', { mono: true });
  // "in the dark": a flashlight sweeping over the table
  const fx = 960 + Math.sin(t * 1.3) * 560, fy = 330 + Math.cos(t * 0.9) * 90;
  const g = ctx.createRadialGradient(fx, fy, 60, fx, fy, 520);
  g.addColorStop(0, 'rgba(6,7,11,0)'); g.addColorStop(1, 'rgba(6,7,11,0.72)');
  ctx.fillStyle = g; ctx.fillRect(195, 105, 1530, 440);
};

SCENES.lint = S => {
  const { t, li } = S;
  const fixT = firstWordTime(li, /^any$/i) + 0.1;
  const fixed = t > fixT;
  const lines = [
    fixed ? [['// eslint-disable-next-line', '#8b949e']] : [],
    [['const ', '#ff7b72'], ['payload', '#e6edf3'], [': ', '#e6edf3'], ['any', '#79c0ff'], [' = req.body ', '#e6edf3'], ['as ', '#ff7b72'], ['any', '#79c0ff'], [';', '#e6edf3']],
    [['// TODO: types later (never)', '#8b949e']],
  ].filter((l, i) => i > 0 || fixed);
  editor(200, 110, 1520, 300, 'handler.ts', lines, lines.length, 30, 52);
  if (!fixed) {
    ctx.strokeStyle = '#ff3b4f'; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 400; x < 1060; x += 12) { ctx.lineTo(x, 202 + ((x / 12) % 2 ? 5 : -1)); }
    ctx.stroke();
  }
  panel(200, 430, 1520, 110, null);
  T(fixed ? '✔ 0 problems   (lint: passing)' : '✖ 47 problems (47 errors, 0 warnings)', 236, 500, 28, fixed ? '#3ddc84' : '#ff6b6b', { mono: true });
};

SCENES.readme = S => {
  const { t, gs } = S;
  panel(200, 110, 1520, 430, 'README.md — preview');
  T('prod-api', 250, 220, 64, WHITE, { w: 900 });
  T('⚡ Enterprise-grade. Blazingly fast. Production ready.™', 250, 268, 24, DIM, { mono: true });
  const bs = [['build', 'passing', '#3ddc84'], ['coverage', '100%', '#3ddc84'], ['uptime', '99.999%', '#3ddc84'], ['license', 'MIT', '#5ad1ff'],
    ['architecture', 'enterprise', '#c084fc'], ['AI', 'powered', '#ffb547'], ['speed', 'blazing 🔥', '#ff6b6b'], ['tests', 'trust me', '#8b93a7']];
  const n = 1 + beatCount(gs, t);
  let x = 250, y = 320;
  bs.forEach(([l, r, c], i) => {
    if (i >= n) return;
    const k = ramp(t, BT[bIdx(gs) + i] || gs, 0.2);
    ctx.save(); ctx.globalAlpha = k;
    ctx.font = sansF(26, 700);
    const w = ctx.measureText(l).width + ctx.measureText(r).width + 70;
    if (x + w > 1680) { x = 250; y += 72; }
    ctx.translate(0, (1 - k) * 18);
    badge(x, y, l, r, c, 1.18);
    ctx.restore();
    x += w + 18;
  });
};

SCENES.diff = S => {
  const { t, lt, li } = S;
  panel(200, 110, 1520, 430, 'Pull request #402');
  const rw = firstWordTime(li, /^rewrote$/i);
  const k = clamp((t - rw) / 0.4);
  T('fix: typo in auth middleware', 250, 210, 44, k > 0 ? DIM : WHITE, { w: 800 });
  if (k > 0) { ctx.font = sansF(44, 800); const w = ctx.measureText('fix: typo in auth middleware').width; ctx.fillStyle = '#ff6b6b'; ctx.fillRect(250, 194, w * eo(k), 5); }
  if (t > rw) T('refactor!: rewrite the entire core', 250, 280, 50, '#ffb547', { w: 900 });
  const p = eo(lt / 3.6);
  T(`+${fmtN(lerp(3, 14820, p))}`, 250, 400, 72, '#3ddc84', { mono: true, w: 800 });
  T(`−${fmtN(lerp(1, 9410, p))}`, 720, 400, 72, '#ff6b6b', { mono: true, w: 800 });
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i < 3 ? '#3ddc84' : '#ff6b6b'; rr(1140 + i * 46, 350, 38, 38, 6); ctx.fill(); }
  T(`${Math.round(lerp(1, 214, p))} files changed   ·   1 commit: "small fix"`, 250, 480, 26, DIM, { mono: true });
};

SCENES.tabs = S => {
  const { lt, t } = S;
  panel(200, 110, 1520, 430, null);
  const n = Math.min(27, 1 + Math.floor(lt * 7.5));
  const tw = Math.min(260, 1460 / n);
  const titles = ['Stack Overflow', 'javascript - why is this undefined', 'useEffect infinite loop', 'docker compose networking', 'CORS error fix', 'go nil pointer'];
  for (let i = 0; i < n; i++) {
    const x = 230 + i * tw, active = i === n - 1;
    ctx.fillStyle = active ? '#232737' : '#161925'; rr(x, 130, tw - 4, 44, [10, 10, 0, 0]); ctx.fill();
    ctx.fillStyle = '#f48024'; ctx.fillRect(x + 10, 146, Math.min(12, tw - 14), 12);
    if (tw > 70) { ctx.save(); ctx.beginPath(); ctx.rect(x + 28, 130, tw - 40, 44); ctx.clip(); T(titles[i % titles.length], x + 30, 159, 16, active ? WHITE : DIM, { w: 600 }); ctx.restore(); }
  }
  T(`${n}`, 560, 380, 190, WHITE, { w: 900, align: 'center' });
  T('tabs open', 560, 450, 30, DIM, { mono: true, align: 'center' });
  const ram = lerp(9.2, 58.4, n / 27);
  T('Chrome memory', 900, 300, 26, DIM, { mono: true });
  T(`${ram.toFixed(1)} GB / 64 GB`, 900, 370, 56, ram > 50 ? '#ff6b6b' : WHITE, { mono: true, w: 800 });
  progress(900, 400, 760, 20, ram / 64, ram > 50 ? '#ff3b4f' : '#ffb547');
  if (blink(t, 2) && ram > 50) T('⚠ swap: 22 GB', 900, 460, 24, '#ffb547', { mono: true });
};

SCENES.envs = S => {
  const { t, gs, a } = S;
  const boxes = [['dev', '#3ddc84', '✓ works'], ['staging', '#5c6375', 'a myth'], ['prod', '#ff3b4f', '🔥 live']];
  boxes.forEach(([n, c, sub], i) => {
    const x = 260 + i * 520, y = 230;
    const k = ramp(t, gs + i * 0.4, 0.3);
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = rgba(c, i === 2 ? 0.14 + 0.12 * S.bp : 0.1); rr(x, y, 360, 200, 20); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.setLineDash(i === 1 ? [12, 10] : []); ctx.stroke(); ctx.setLineDash([]);
    T(n, x + 180, y + 100, 60, i === 1 ? DIM : WHITE, { w: 900, align: 'center' });
    T(sub, x + 180, y + 156, 26, c, { mono: true, align: 'center' });
    if (i === 1 && t > gs + 1.4) { ctx.strokeStyle = '#ff3b4f'; ctx.lineWidth = 8; const p = eo((t - gs - 1.4) / 0.3); ctx.beginPath(); ctx.moveTo(x + 20, y + 20); ctx.lineTo(x + 20 + 320 * p, y + 20 + 160 * p); ctx.stroke(); }
    ctx.restore();
  });
  const p = eo((t - gs - 1.8) / 0.8);
  if (p > 0) {
    ctx.strokeStyle = a; ctx.lineWidth = 6; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(440, 220);
    const steps = 30;
    for (let i = 1; i <= steps * p; i++) { const u = i / steps; ctx.lineTo(lerp(440, 1480, u), 220 - Math.sin(u * Math.PI) * 120); }
    ctx.stroke(); ctx.setLineDash([]);
    T('git push --force  (skip staging)', 960, 120, 24, a, { mono: true, align: 'center' });
  }
};

SCENES.merge = S => {
  const { t, li, a } = S;
  panel(200, 110, 1520, 430, 'Pull request #402 — ready to merge?');
  T('⚠ 3 checks skipped   ·   0 approvals   ·   "LGTM" (me)', 250, 190, 24, '#ffb547', { mono: true });
  const ct = firstWordTime(li, /^merge/i);
  const clicked = t > ct;
  const bx = 250, by = 230, bw = 420, bh = 84;
  const flash = clicked ? Math.exp(-(t - ct) * 6) : 0;
  ctx.fillStyle = mix('#238636', '#ffffff', flash * 0.5); rr(bx, by, bw, bh, 12); ctx.fill();
  T(clicked ? '✓ Merged' : 'Merge pull request', bx + bw / 2, by + 54, 32, '#fff', { w: 800, align: 'center' });
  // cursor gliding to the button
  const ck = eio((t - (ct - 1.2)) / 1.1);
  const cx = lerp(1300, bx + bw * 0.7, ck), cy = lerp(500, by + bh * 0.6, ck);
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 40); ctx.lineTo(11, 30); ctx.lineTo(20, 48); ctx.lineTo(27, 44); ctx.lineTo(18, 27); ctx.lineTo(32, 27); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const stages = ['build', 'test', 'deploy → prod'];
  stages.forEach((s, i) => {
    const x = 250 + i * 480, y = 420, ts = ct + 0.5 + i * 0.9;
    if (!clicked) return;
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; rr(x, y - 50, 440, 90, 14); ctx.fill();
    if (t > ts + 0.7) check(x + 50, y - 5, 40, '#3ddc84', clamp((t - ts - 0.7) / 0.3)); else if (t > ts) spinner(x + 50, y - 5, 16, t, '#ffb547');
    T(s, x + 90, y + 6, 28, t > ts ? WHITE : DIM, { mono: true });
    if (i < 2) T('→', x + 455, y + 6, 28, DIM, { mono: true });
  });
  if (clicked) T('🙏 pray', 1600, 190, 26, a, { mono: true, align: 'right' });
};

const ALERT_V = {
  21: ['main', 'git push --force origin main'], 22: ['FRI 4:59', 'deploy window: friday 16:59 · rollback plan: none'], 23: ['404', 'GET /docs/how-it-works.md → 404 not found'],
  24: ['500', 'HTTP 500 · 502 · 503 · 504 · cluster: 0/12 pods ready'], 25: ['UNDO', 'kubectl rollout undo deployment/prod-api'], 26: ['$$$', 'AWS cost anomaly detected'],
};
SCENES.alert = S => {
  const { t, li, bp } = S;
  const v = ALERT_V[li >= 45 ? li - 24 : li] || ALERT_V[24];
  const fin = li >= 45;
  // falling status codes
  ctx.save(); ctx.font = monoF(26, 700); ctx.textAlign = 'center';
  const ncol = fin ? 30 : 22;
  for (let c = 0; c < ncol; c++) {
    const sp = 120 + rnd(c) * 260, x = (c + 0.5) * W / ncol;
    for (let j = 0; j < 7; j++) {
      const y = ((t * sp + rnd(c * 7 + j) * H * 1.5) % (H + 200)) - 100;
      ctx.fillStyle = `rgba(255,59,79,${0.06 + 0.1 * rnd(c + j * 3)})`;
      ctx.fillText(['500', '502', '503', '504', 'ERR'][(c + j) % 5], x, y);
    }
  }
  ctx.restore();
  // giant outlined backdrop word
  ctx.save();
  ctx.font = sansF(v[0].length > 4 ? 300 : 420, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = rgba('#ff3b4f', 0.2 + 0.25 * bp); ctx.lineWidth = 4;
  const jx = (rnd(Math.floor(t * 12)) - 0.5) * 16 * S.ch;
  let word = v[0];
  if (li === 26 || li === 50) word = '$' + fmtN(lerp(fin ? 9000 : 3890, fin ? 14890 : 9000, clamp((t - L[li].s) / 3.8)));
  if (li === 26 || li === 50) ctx.font = sansF(260, 900);
  ctx.strokeText(word, W / 2 + jx, 560);
  ctx.restore();
  // incident banner
  const bk = ramp(t, S.gs, 0.2);
  ctx.save(); ctx.globalAlpha = bk;
  ctx.fillStyle = blink(t, 2) ? '#ff3b4f' : '#c4162a'; ctx.fillRect(0, 92, W, 54);
  ctx.beginPath(); ctx.rect(0, 92, W, 54); ctx.clip();
  const msg = `● ${fin ? 'SEV-0' : 'SEV-1'} INCIDENT   ·   prod-api   ·   error rate ${fin ? '100' : '98.2'}%   ·   p99 31,000ms   ·   ${v[1]}   ·   `;
  ctx.font = monoF(24, 800); const mw = ctx.measureText(msg).width;
  const off = (t * 260) % mw;
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  for (let x = -off; x < W; x += mw) ctx.fillText(msg, x, 120);
  ctx.restore();
  T(v[1], W / 2, 860, 30, '#ffb3bd', { mono: true, align: 'center' });
};

SCENES.sleep = S => {
  const { t, li, a } = S;
  const late = li >= 45;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(708, 290); ctx.arc(588, 290, 120, 0, Math.PI * 2, true); ctx.clip('evenodd');
  ctx.fillStyle = a; ctx.beginPath(); ctx.arc(540, 320, 130, 0, 7); ctx.fill();
  ctx.restore();
  ['z', 'z', 'Z'].forEach((z, i) => {
    const k = ((t * 0.6 + i * 0.33) % 1);
    ctx.globalAlpha = Math.sin(k * Math.PI);
    T(z, 720 + i * 40 + k * 40, 260 - k * 120 - i * 30, 40 + i * 14, a, { w: 800 });
  });
  ctx.globalAlpha = 1;
  T(late ? '05:59' : '04:00', 1380, 360, 200, WHITE, { mono: true, w: 800, align: 'center' });
  T(late ? 'AM  ·  birds are chirping' : 'AM  ·  0 hours of sleep', 1380, 430, 28, DIM, { mono: true, align: 'center' });
  T('🔋 3%   ·   lid: open', 1380, 490, 24, '#ff6b6b', { mono: true, align: 'center' });
};

SCENES.commits = S => {
  const { t, gs, a } = S;
  const n = Math.min(10, 1 + beatCount(gs, t));
  const y = 300, x0 = 260, dx = 150;
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0 - 60, y); ctx.lineTo(x0, y); ctx.stroke();
  T('origin/main', x0 - 60, y + 70, 22, DIM, { mono: true });
  for (let i = 0; i < n; i++) {
    const x = x0 + i * dx, tb = BT[bIdx(gs) + i] || gs;
    const k = ramp(t, tb, 0.2);
    if (i > 0) { ctx.strokeStyle = a; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - dx, y); ctx.lineTo(x - dx + dx * k, y); ctx.stroke(); }
    ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(x, y, 22 * eback(k), 0, 7); ctx.fill();
    ctx.strokeStyle = a; ctx.lineWidth = 6; ctx.stroke();
    ctx.globalAlpha = k; T(Math.floor(rnd(i + 3) * 0xfffffff).toString(16).slice(0, 7), x, y - 44, 20, DIM, { mono: true, align: 'center' }); ctx.globalAlpha = 1;
    if (i === n - 1) { ctx.fillStyle = a; rr(x - 54, y + 40, 108, 36, 8); ctx.fill(); T('HEAD', x, y + 66, 20, '#0b0d12', { mono: true, w: 800, align: 'center' }); }
  }
  T(`↑ ${n} commit${n > 1 ? 's' : ''} ahead of origin/main`, 260, 470, 40, WHITE, { mono: true, w: 800 });
};

const NOTIFS = [
  [130.8, 'PagerDuty', '#25c151', 'P', '[SEV-1] prod-api — error rate 98%'],
  [132.8, 'Discord · #general', '#5865f2', 'D', '@everyone is the site down??'],
  [134.7, 'Client', '#ff9f43', 'C', 'why is the dashboard gone'],
  [136.7, 'Client', '#ff9f43', 'C', 'hello?? we have a demo at 9am'],
  [138.9, 'You → Client', '#0a84ff', '↗', 'must be cloudflare bro, DNS is slow rn 🙏'],
  [141.0, 'Cloudflare Status', '#f38020', 'C', 'All systems operational ✓'],
];
SCENES.phone = S => {
  const { t } = S;
  const shown = NOTIFS.filter(n => t >= snap(n[0]) - 0.05);
  shown.forEach((n, idx) => {
    const tn = snap(n[0]);
    const k = ramp(t, tn, 0.3);
    let pos = 0; for (let j = idx + 1; j < shown.length; j++) pos += ramp(t, snap(shown[j][0]), 0.3);
    const y = 110 + pos * 106 - (1 - k) * 60;
    if (pos > 3.6) return;
    ctx.save(); ctx.globalAlpha = k * clamp(4 - pos);
    ctx.fillStyle = 'rgba(30,32,42,0.96)'; rr(520, y, 880, 92, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = n[2]; rr(544, y + 18, 56, 56, 14); ctx.fill();
    T(n[3], 572, y + 57, 30, '#fff', { w: 900, align: 'center' });
    T(n[1], 624, y + 38, 22, WHITE, { w: 700 });
    T(n[4], 624, y + 72, 24, '#c9ceda', { w: 500 });
    T('now', 1376, y + 38, 18, DIM, { w: 600, align: 'right' });
    ctx.restore();
  });
};

SCENES.ssh = S => {
  const { t, gs } = S;
  panel(200, 110, 1520, 430, 'ssh root@prod-01');
  const cmd = 'journalctl -xeu api.service';
  segs([['root@prod-01', '#ff6b6b'], [':~# ', DIM], [typed(cmd, t, gs + 0.1, 0.8), WHITE]], 236, 190, 26);
  const logs = [['api[2231]: panic: dial tcp 10.0.0.12:5432: connect: connection refused', '#ff6b6b'], ['systemd[1]: api.service: Main process exited, status=2', DIM],
    ['systemd[1]: api.service: Scheduled restart job, restart counter is at 14.', DIM], ['api[2240]: panic: dial tcp 10.0.0.12:5432: connect: connection refused', '#ff6b6b'],
    ['systemd[1]: api.service: Failed with result \'exit-code\'.', '#ffb547'], ['root@prod-01:~# ls /etc/where-to-go', DIM]];
  const n = beatCount(gs + 1, t);
  logs.slice(0, n).forEach(([s, c], i) => T(s, 236, 246 + i * 46, 21, c, { mono: true }));
};

SCENES.leak = S => {
  const { t, li } = S;
  editor(200, 110, 1520, 330, '.env — github.com/muhammedh/prod-api (PUBLIC)', [
    [['DATABASE_URL', '#79c0ff'], ['=postgres://admin:hunter2@prod-db:5432/app', '#e6edf3']],
    [['AWS_ACCESS_KEY_ID', '#79c0ff'], ['=AKIAEXAMPLEKEY7Q2N9', '#e6edf3']],
    [['AWS_SECRET_ACCESS_KEY', '#79c0ff'], ['=wJalrXUtnFEMI/K7MDENG/bPxEXAMPLEKEY', '#e6edf3']],
    [['STRIPE_SECRET', '#79c0ff'], ['=sk_live_EXAMPLE_do_not_use_123', '#e6edf3']],
  ], 4, 25, 46);
  const wt = firstWordTime(li, /^leaked$/i);
  const k = ramp(t, wt, 0.3);
  if (k > 0) {
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 30);
    ctx.fillStyle = blink(t, 2) ? '#c4162a' : '#ff3b4f'; rr(200, 455, 1520, 86, 14); ctx.fill();
    T('⚠  4 secrets detected in public repository  ·  pushed 3 minutes ago  ·  bots already cloning', 960, 508, 26, '#fff', { mono: true, w: 800, align: 'center' });
    ctx.restore();
  }
};

SCENES.rewrite = S => {
  const { t, gs, a } = S;
  panel(200, 110, 1520, 430, 'git log --oneline  (after push --force)');
  const msgs = ['add .env (oops)', 'remove .env', 'remove .env for real', 'fix', 'fix again', 'final'];
  msgs.forEach((m, i) => {
    const y = 200 + i * 52, tr = gs + 0.5 + i * 0.45;
    let h = Math.floor(rnd(i + 40) * 0xfffffff).toString(16).slice(0, 7);
    if (t > tr) h = (t < tr + 0.45) ? Math.floor(rnd(i + Math.floor(t * 30)) * 0xfffffff).toString(16).slice(0, 7) : Math.floor(rnd(i + 90) * 0xfffffff).toString(16).slice(0, 7);
    T(h, 240, y, 26, t > tr + 0.45 ? a : '#ffb547', { mono: true, w: 700 });
    T(m, 400, y, 26, i === 0 && t > tr ? DIM : WHITE, { mono: true });
    if (t > tr + 0.45) T('rewritten', 1680, y, 20, DIM, { mono: true, align: 'right' });
  });
  T('+ 3f2a1b0...9c8d7e6 main -> main (forced update)', 240, 520, 22, '#ff6b6b', { mono: true });
};

SCENES.cors = S => {
  const { t, gs } = S;
  panel(200, 110, 1520, 430, 'DevTools — Console');
  const sh = (rnd(Math.floor(t * 20)) - 0.5) * 6 * S.bp;
  ctx.save(); ctx.translate(sh, 0);
  ctx.fillStyle = 'rgba(255,59,79,0.12)'; rr(230, 160, 1460, 250, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,59,79,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const msg = ['✖ Access to fetch at \'https://api.prod-api.dev/v1/items\'', '  from origin \'https://app.prod-api.dev\' has been blocked by', '  CORS policy: No \'Access-Control-Allow-Origin\' header is', '  present on the requested resource.'];
  msg.forEach((m, i) => T(m, 260, 216 + i * 50, 27, '#ff8a96', { mono: true }));
  ctx.restore();
  T('GET https://api.prod-api.dev/v1/items  net::ERR_FAILED  (×' + (12 + beatCount(gs, t) * 3) + ')', 260, 480, 22, DIM, { mono: true });
};

SCENES.corsfix = S => {
  const { t, li, a } = S;
  const st = firstWordTime(li, /^star$/i);
  const lines = [
    [['app.', '#e6edf3'], ['use', '#d2a8ff'], ['((req, res, next) => {', '#e6edf3']],
    [['  res.', '#e6edf3'], ['setHeader', '#d2a8ff'], ['(', '#e6edf3'], ["'Access-Control-Allow-Origin'", '#a5d6ff'], [', ', '#e6edf3'], ["'*'", '#ffd60a'], [');', '#e6edf3']],
    [['  res.', '#e6edf3'], ['setHeader', '#d2a8ff'], ['(', '#e6edf3'], ["'Access-Control-Allow-Headers'", '#a5d6ff'], [', ', '#e6edf3'], ["'*'", '#ffd60a'], [');', '#e6edf3']],
    [['  next();  ', '#e6edf3'], ['// security is a state of mind', '#8b949e']],
    [['});', '#e6edf3']],
  ];
  editor(200, 110, 1520, 330, 'server.js', lines, 5, 27, 48);
  if (t > st) {
    const k = clamp((t - st) / 0.5);
    ctx.save(); ctx.globalAlpha = Math.exp(-(t - st) * 1.2) * 0.8 + 0.2;
    ctx.fillStyle = rgba('#ffd60a', 0.25); ctx.beginPath(); ctx.arc(1180, 234, 30 + 90 * eo(k), 0, 7); ctx.fill();
    ctx.restore();
  }
  const ot = firstWordTime(li, /^open$/i);
  if (t > ot) {
    const k = ramp(t, ot, 0.3);
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 20);
    ctx.fillStyle = rgba('#3ddc84', 0.14); rr(200, 455, 1520, 86, 14); ctx.fill(); ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 2; ctx.stroke();
    T('✓ 200 OK  ·  every origin welcome  ·  all the doors are open', 960, 508, 28, '#3ddc84', { mono: true, w: 800, align: 'center' });
    ctx.restore();
  }
  void a;
};

SCENES.domains = S => {
  const { t, gs, a } = S;
  panel(200, 110, 1520, 430, 'domains — checkout');
  const ds = [['shipfast.dev', '$12.98'], ['aiforpets.io', '$39.98'], ['todo-but-ai.app', '$31.04']];
  ds.forEach(([d, p], i) => {
    const td = BT[bIdx(gs) + 1 + i * 2] || gs;
    if (t < td) return;
    const k = ramp(t, td, 0.25), y = 200 + i * 76;
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; rr(240, y - 44, 1440, 62, 10); ctx.fill();
    T(d, 270, y, 32, WHITE, { mono: true, w: 700 });
    T(p, 1460, y, 30, DIM, { mono: true, align: 'right' });
    T('✓ purchased', 1650, y, 22, '#3ddc84', { mono: true, align: 'right' });
    ctx.globalAlpha = 1;
  });
  if (t > gs + 2.4) {
    T('total  $84.00', 270, 470, 34, a, { mono: true, w: 800 });
    T('lines of code written:  0', 1650, 470, 30, '#ff6b6b', { mono: true, w: 700, align: 'right' });
  }
};

SCENES.contrib = S => {
  const { t, lt, li, a } = S;
  panel(200, 110, 1520, 430, 'github.com/muhammedh — contributions');
  const cols = 52, sz = 20, gap = 6, x0 = 290, y0 = 180;
  const lit = clamp(lt / 0.9) * 9;
  for (let c = 0; c < cols; c++) for (let r = 0; r < 7; r++) {
    const idx = c * 7 + r;
    const on = idx < lit && rnd(idx) > 0.25;
    ctx.fillStyle = on ? ['#0e4429', '#006d32', '#26a641', '#39d353'][Math.floor(rnd(idx + 5) * 4)] : '#161b22';
    rr(x0 + c * (sz + gap), y0 + r * (sz + gap), sz, sz, 4); ctx.fill();
  }
  T('Jan', x0, y0 - 14, 18, DIM, { mono: true }); T('Dec', x0 + 51 * (sz + gap), y0 - 14, 18, DIM, { mono: true });
  const dim = firstWordTime(li, /^diminish/i);
  const m = t < dim - 1.5 ? 100 : lerp(100, 3, eo((t - (dim - 1.5)) / 1.6));
  T('motivation', 290, 430, 26, DIM, { mono: true });
  progress(470, 412, 1000, 24, m / 100, m > 50 ? '#3ddc84' : m > 20 ? '#ffb547' : '#ff3b4f');
  T(`${Math.round(m)}%`, 1500, 432, 28, WHITE, { mono: true, w: 800 });
  T('1 contribution in the last year', 290, 500, 24, a, { mono: true });
};

SCENES.graveyard = S => {
  const { t, gs, li, a } = S;
  const repos = ['saas-killer', 'crypto-bot-v2', 'todo-in-rust', 'ai-wrapper', 'portfolio-v7'];
  ctx.fillStyle = '#10131b'; ctx.fillRect(160, 470, 1600, 8);
  repos.forEach((r, i) => {
    const tb = BT[bIdx(gs) + 1 + i] || gs, k = eo((t - tb) / 0.4);
    if (k <= 0) return;
    const x = 210 + i * 310, w = 260, h = 300 * k;
    ctx.save(); ctx.beginPath(); ctx.rect(150, 0, 1620, 470); ctx.clip();
    ctx.fillStyle = '#1a1d28'; rr(x, 470 - h, w, 300, [130, 130, 12, 12]); ctx.fill();
    ctx.strokeStyle = '#3a3f4d'; ctx.lineWidth = 3; ctx.stroke();
    const yy = 470 - h;
    T('R.I.P.', x + w / 2, yy + 120, 34, '#8b93a7', { w: 900, align: 'center' });
    T(r, x + w / 2, yy + 172, 23, a, { mono: true, w: 700, align: 'center' });
    T('★ 0  ·  private', x + w / 2, yy + 212, 18, DIM, { mono: true, align: 'center' });
    T('2023 – 2024', x + w / 2, yy + 246, 18, DIM, { mono: true, align: 'center' });
    ctx.restore();
  });
  if (li === 41) T('every single one was "gonna leave a mark"', 960, 540, 24, DIM, { mono: true, align: 'center' });
  else T('48 private repositories  ·  last push 11 months ago', 960, 540, 24, DIM, { mono: true, align: 'center' });
};

SCENES.comma = S => {
  const { t, gs, li } = S;
  const tr = [['panic: invalid character \'"\' after object key:value pair', '#ff6b6b'], ['goroutine 1 [running]:', DIM], ['main.loadConfig(0xc000014090)', DIM], ['    /app/config.go:402 +0x1b4', DIM], ['exit status 2', '#ff6b6b']];
  tr.forEach(([s, c], i) => { const k = ramp(t, gs + 0.2 + i * 0.18, 0.2); ctx.globalAlpha = k * (1 - 0.6 * ramp(t, gs + 2.4, 0.5)); T(s, 300, 160 + i * 34, 22, c, { mono: true }); });
  ctx.globalAlpha = 1;
  const ct = firstWordTime(li, /^comma/i);
  const k = ramp(t, gs + 1.6, 0.5);
  ctx.save(); ctx.globalAlpha = k;
  T('{', 640, 360, 54, DIM, { mono: true });
  const w = T('  "host": "0.0.0.0"', 640, 430, 54, WHITE, { mono: true });
  T('  "port": 8080', 640, 500, 54, WHITE, { mono: true });
  T('}', 640, 570, 54, DIM, { mono: true });
  ctx.restore();
  if (t > ct) {
    const ck = clamp((t - ct) / 0.35);
    ctx.save();
    ctx.translate(640 + w + 8, 416);
    const s = lerp(6, 1, eo(ck));
    ctx.scale(s, s);
    ctx.globalAlpha = clamp(ck * 3);
    ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 30;
    T(',', 0, 0, 110, '#ffd60a', { mono: true, w: 800, base: 'middle' });
    ctx.restore();
    ctx.globalAlpha = ramp(t, ct + 0.3, 0.3);
    T('← one comma', 640 + w + 90, 440, 30, '#ffd60a', { mono: true });
    ctx.globalAlpha = 1;
  }
};

SCENES.timer = S => {
  const { t, li, gs } = S;
  const st = L[li].s, p = eio((t - st) / (L[li].e - st + 0.6));
  const secs = p * (6 * 3600 + 12 * 60 + 44);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0'), mm = String(Math.floor(secs / 60) % 60).padStart(2, '0'), ss = String(Math.floor(secs) % 60).padStart(2, '0');
  ctx.globalAlpha = ramp(t, gs, 0.4);
  T('time spent debugging', 960, 190, 26, DIM, { mono: true, align: 'center' });
  T(`${hh}:${mm}:${ss}`, 960, 380, 200, WHITE, { mono: true, w: 800, align: 'center' });
  T('fix: +1 character', 960, 470, 30, '#ffd60a', { mono: true, align: 'center' });
  ctx.globalAlpha = 1;
};

SCENES.docker = S => {
  const { t, gs, a } = S;
  panel(260, 110, 1400, 430, 'docker build --no-cache -t prod-api:fixed .');
  const steps = ['[1/6] FROM golang:1.23-alpine', '[2/6] WORKDIR /app', '[3/6] COPY go.mod go.sum ./', '[4/6] RUN go mod download', '[5/6] COPY . .', '[6/6] RUN go build -o /api ./cmd/api'];
  steps.forEach((s, i) => {
    const ts = BT[bIdx(gs) + i] || gs, y = 196 + i * 54;
    if (t < ts) return;
    const p = clamp((t - ts) / 0.45);
    T(s, 300, y, 23, p >= 1 ? WHITE : DIM, { mono: true });
    progress(1160, y - 16, 300, 14, p, p >= 1 ? '#3ddc84' : a);
    if (p >= 1) T('✓', 1600, y, 24, '#3ddc84', { mono: true });
  });
};

function terminal(S, lines) { // lines: [{prompt, li?, cmd, out:[[text,col]], at}]
  const { t } = S;
  panel(260, 220, 1400, 560, 'zsh — ~/prod-api');
  let y = 310;
  for (const ln of lines) {
    if (t < ln.at - 0.2) break;
    // reveal command characters in step with the sung words
    let shown = ln.cmd;
    if (ln.li !== undefined) {
      const ws = L[ln.li].w; shown = '';
      ws.forEach(([w, tw], k) => {
        const nx = k + 1 < ws.length ? ws[k + 1][1] : tw + 0.4;
        const n = Math.floor(clamp((t - tw) / Math.min(0.35, nx - tw)) * w.length);
        if (n > 0) shown += (shown ? ' ' : '') + w.slice(0, n);
      });
    }
    const endX = segs([['~/prod-api ', '#5ad1ff'], ['(main) ', '#c084fc'], ['$ ', DIM], [shown, WHITE]], 300, y, 34);
    const done = ln.li === undefined || t > L[ln.li].e + 0.1;
    if (!done && blink(t)) { ctx.fillStyle = S.a; ctx.fillRect(endX + 4, y - 30, 18, 38); }
    y += 56;
    if (done) for (const [o, c, dt] of ln.out) { if (t < (ln.li !== undefined ? L[ln.li].e : ln.at) + (dt || 0.2)) break; T(o, 300, y, 26, c, { mono: true }); y += 44; }
    y += 14;
  }
  return y;
}
SCENES.term = S => {
  const y = terminal(S, [
    { li: 54, at: L[54].s, cmd: '', out: [['[main 9c8d7e6] final fix for real this time', DIM, 0.2], [' 1 file changed, 1 insertion(+)', DIM, 0.5]] },
    { li: 55, at: L[55].s, cmd: '', out: [['Writing objects: 100% (3/3), done.', DIM, 0.1], ['   3f2a1b0..9c8d7e6  main -> main', '#3ddc84', 0.4]] },
  ]);
  if (S.t > L[55].e + 0.8 && blink(S.t)) { segs([['~/prod-api ', '#5ad1ff'], ['(main) ', '#c084fc'], ['$ ', DIM]], 300, y, 34); }
};

SCENES.passing = S => {
  const { t, gs } = S;
  const wait = L[57].s;
  const frozen = t > wait;
  ctx.save();
  const k = ramp(t, gs, 0.4);
  ctx.globalAlpha = k * (frozen && !blink(t, 3) ? 0.55 : 1);
  ctx.translate(W / 2, 300); ctx.scale(lerp(0.7, 1, eback(k)), lerp(0.7, 1, eback(k)));
  badge(0, -60, 'build', 'passing', frozen ? '#8b93a7' : '#3ddc84', 3, 'center');
  ctx.restore();
  ['lint', 'test', 'build', 'deploy'].forEach((s, i) => {
    const x = 560 + i * 220, td = gs + 0.2 + i * 0.25;
    if (t < td) return;
    check(x, 470, 34, frozen ? '#8b93a7' : '#3ddc84', clamp((t - td) / 0.3));
    T(s, x + 30, 482, 26, frozen ? DIM : WHITE, { mono: true });
  });
};

SCENES.cpu = S => {
  const { t, lt } = S;
  panel(200, 110, 1520, 430, 'htop — prod-01');
  for (let i = 0; i < 16; i++) {
    const col = i % 2, row = Math.floor(i / 2), x = 240 + col * 740, y = 170 + row * 40;
    const p = clamp(lerp(0.3 + rnd(i) * 0.3, 1.0, eo((lt - rnd(i + 3) * 0.4) / 1.2)) + (rnd(i + Math.floor(t * 10)) - 0.5) * 0.04);
    T(String(i).padStart(2, ' '), x, y + 6, 20, DIM, { mono: true });
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 40, y - 12, 560, 22);
    ctx.fillStyle = p > 0.9 ? '#ff3b4f' : p > 0.6 ? '#ffb547' : '#3ddc84'; ctx.fillRect(x + 40, y - 12, 560 * p, 22);
    T(`${(p * 100).toFixed(1)}%`, x + 690, y + 6, 20, WHITE, { mono: true, align: 'right' });
  }
  T('Mem 63.9G/64.0G   Load avg 48.21 47.90 39.02   Tasks 1,284', 240, 520, 22, DIM, { mono: true });
  if (blink(t, 2) && lt > 1) T('⚠ memory leak detected (api)', 1680, 520, 22, '#ff3b4f', { mono: true, w: 800, align: 'right' });
};

SCENES.hotfix = S => {
  const { t, gs } = S;
  panel(360, 160, 1200, 300, 'zsh — ~/prod-api');
  const cmd = 'git checkout -b hotfix/one-more-v2';
  const s = typed(cmd, t, gs + 0.2, 1.2);
  const ex = segs([['~/prod-api ', '#5ad1ff'], ['(main) ', '#c084fc'], ['$ ', DIM], [s, WHITE]], 400, 260, 30);
  if (s.length === cmd.length) T("Switched to a new branch 'hotfix/one-more-v2'", 400, 316, 25, DIM, { mono: true });
  if (t > gs + 2.4) {
    const ex2 = segs([['~/prod-api ', '#5ad1ff'], ['(hotfix/one-more-v2) ', '#ffb547'], ['$ ', DIM]], 400, 380, 30);
    if (blink(t)) { ctx.fillStyle = S.a; ctx.fillRect(ex2 + 4, 352, 16, 34); }
  } else if (blink(t)) { ctx.fillStyle = S.a; ctx.fillRect(ex + 4, 232, 16, 34); }
};

SCENES.end = S => {
  const { t } = S;
  const ex = segs([['~/prod-api ', '#5ad1ff'], ['(hotfix/one-more-v2) ', '#ffb547'], ['$ ', DIM]], 560, 300, 30);
  if (blink(t)) { ctx.fillStyle = '#8b93a7'; ctx.fillRect(ex + 4, 272, 16, 34); }
  const k = ramp(t, 263.2, 0.8);
  if (k > 0) {
    ctx.save(); ctx.globalAlpha = k;
    T('IT WORKS ON MY MACHINE', W / 2, 560, 96, WHITE, { w: 900, align: 'center' });
    T('it works on my machine  ·  2:00 AM – 6:00 AM  ·  10 commits deep', W / 2, 630, 26, DIM, { mono: true, align: 'center' });
    ctx.restore();
  }
};

// ───────────────────────── chrome (status bars) ─────────────────────────
function clockAt(t) {
  const pts = [[0, 118], [28.3, 120], [116.2, 240], [217.1, 359], [SONG_END, 390]];
  let m = 118;
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { m = lerp(pts[i - 1][1], pts[i][1], (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])); break; } else m = pts[i][1];
  const hh = Math.floor(m / 60), mm = Math.floor(m % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} AM`;
}
function chrome(t, sec, a, freq, dim) {
  ctx.save();
  ctx.globalAlpha = dim;
  T('// ' + SEC_LABEL[sec], 64, 62, 22, DIM, { mono: true });
  ctx.fillStyle = a; ctx.beginPath(); ctx.arc(46, 54, 6, 0, 7); ctx.fill();
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  T(`${m}:${String(s).padStart(2, '0')} / 4:27`, W - 64, 62, 22, DIM, { mono: true, align: 'right' });
  // spectrum
  if (freq) {
    const n = 64, bw = 1500 / n;
    ctx.fillStyle = rgba(a, 0.35);
    for (let i = 0; i < n; i++) {
      const v = freq[Math.floor(2 + i * 1.6)] / 255, h = Math.pow(v, 2.2) * 46;
      ctx.fillRect(210 + i * bw + 2, 1024 - h, bw - 4, h);
    }
  }
  // tmux-style bottom bar
  const y = H - 46;
  ctx.fillStyle = LAYER ? 'rgba(6,8,14,0.78)' : '#0d0f15'; ctx.fillRect(0, y, W, 46);
  ctx.fillStyle = rgba(a, 0.9); ctx.fillRect(0, y, W * clamp(t / SONG_END), 3);
  ctx.fillStyle = a; ctx.fillRect(0, y + 3, 190, 43);
  T(' prod-api ', 95, y + 32, 22, '#0b0d12', { mono: true, w: 800, align: 'center' });
  T('0:zsh  1:vim  2:logs*  3:htop', 216, y + 32, 20, '#9aa1b5', { mono: true });
  const temp = Math.round(clamp(58 + 22 * (t / SONG_END) + 12 * envAt(t), 0, 99));
  const li = lineAt(t);
  const cpu = li === 58 || li === 59 || li === 60 ? 100 : Math.round(clamp(18 + 70 * envAt(t) + rnd(Math.floor(t * 4)) * 8, 0, 99));
  T(`cpu ${String(cpu).padStart(3, ' ')}%   ·   ${temp}°C   ·   ${clockAt(t)}`, W - 30, y + 32, 20, cpu > 90 ? '#ff6b6b' : '#9aa1b5', { mono: true, align: 'right' });
  ctx.restore();
}

// ───────────────────────── frame ─────────────────────────
function renderFrame(t, freq) {
  t = Math.max(0, t);
  if (!grainPat) {
    grainPat = ctx.createPattern(grain, 'repeat'); scanPat = ctx.createPattern(scan, 'repeat');
    vignette = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1150);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.7)');
  }
  const li = lineAt(t);                         // most recent lyric line
  const si = lineAt(t, 0.15);                   // line that owns the current scene
  const sec = li < 0 ? 'intro' : L[li].sec;
  const b = beatInfo(t);
  // accent cross-fades between lines
  const prevAcc = lineAcc(li - 1), curAcc = lineAcc(li);
  const a = li < 0 ? curAcc : mix(prevAcc, curAcc, clamp((t - (L[li].s - 0.1)) / 0.45));
  const ch = lineChaos(li);

  // camera shake: word slams in chorus + strong beats, scaled by chaos
  let imp = b.down * 0.6 + b.pulse * 0.3;
  for (let k = Math.max(0, li - 1); k <= li && k >= 0; k++) {
    if (styleOf(k) !== 'slam') continue;
    for (const [, tw] of L[k].w) if (t >= tw && t - tw < 0.4) imp += Math.exp(-(t - tw) * 12);
  }
  for (const ht of [4.07, 5.06, 6.06]) if (t >= ht && t - ht < 0.4) imp += 1.4 * Math.exp(-(t - ht) * 12);
  const fi = Math.round(t * 60);
  const amp = imp * 9 * Math.max(ch, li < 0 ? 0.6 : 0);
  const sx = (rnd(fi * 2) - 0.5) * 2 * amp, sy = (rnd(fi * 2 + 1) - 0.5) * 2 * amp;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
  if (LAYER) ctx.clearRect(0, 0, W, H); else { ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); }
  ctx.translate(sx, sy);

  // background glow + dot grid
  const bridge = sec === 'bridge';
  if (!bridge && !LAYER) {
    const g = ctx.createRadialGradient(W / 2, 640, 40, W / 2, 640, 1000);
    g.addColorStop(0, rgba(a, 0.16 + 0.1 * b.pulse * (0.4 + ch))); g.addColorStop(1, rgba(a, 0));
    ctx.fillStyle = g; ctx.fillRect(-60, -60, W + 120, H + 120);
    if (sec === 'chorus' || sec === 'final') { ctx.fillStyle = rgba('#ff1f3d', 0.05 + 0.16 * b.down * ch); ctx.fillRect(-60, -60, W + 120, H + 120); }
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    const off = (t * 12) % 48;
    for (let y = -48 + off; y < H; y += 48) for (let x = 24; x < W; x += 48) ctx.fillRect(x, y, 2, 2);
  }

  // scene
  const sid = si < 0 ? 'title' : SC[si];
  const gs = si < 0 ? 0 : GS[si], ge = si < 0 ? L[0].s - 0.15 : GE[si];
  const S = { t, lt: t - gs, gs, ge, li: si, a, bp: b.pulse, bi: b.i, ch };
  const inK = sid === 'title' ? 1 : ramp(t, gs, 0.35), outK = 1 - clamp((t - (ge - 0.2)) / 0.2);
  ctx.save();
  ctx.globalAlpha = inK * outK;
  ctx.translate(0, (1 - inK) * 26);
  SCENES[sid](S);
  ctx.restore();
  // a section's opening scene keeps the previous one visible underneath for a beat
  ctx.globalAlpha = 1;

  // lyrics
  for (let k = Math.max(0, li - 1); k <= Math.min(L.length - 1, li + 1); k++) {
    if (t >= L[k].s - 0.08 && t < exitEnd(k)) drawLine(k, t);
  }
  ctx.restore();

  // chrome
  const dimChrome = bridge ? 0.35 : (li === 60 ? clamp(1 - (t - 262) / 2, 0.3, 1) : 1);
  chrome(t, sec, a, freq, dimChrome);

  // post: section-change glitch, scanlines, grain, vignette, fades
  let glitchK = 0, glitchSeed = 0;
  for (const st of SECTION_STARTS) {
    const d0 = t - (st - 0.04);
    if (d0 >= 0 && d0 < 0.3) { glitchK = 1 - d0 / 0.3; glitchSeed = Math.floor(st * 100) + Math.floor(d0 * 30) * 13; }
  }
  const info = { sec, a, ch, bp: b.pulse, down: b.down, li, si, sx, sy, glitch: glitchK, glitchSeed };
  if (LAYER) return info;
  for (const st of SECTION_STARTS) {
    const d = t - (st - 0.04);
    if (d >= 0 && d < 0.3) {
      const k = 1 - d / 0.3;
      tctx.drawImage(cv, 0, 0);
      for (let j = 0; j < 12; j++) {
        const seed = Math.floor(st * 100) + j + Math.floor(d * 30) * 13;
        const y = Math.floor(rnd(seed) * H), h = 8 + rnd(seed + 50) * 90, dx = (rnd(seed + 99) - 0.5) * 220 * k;
        ctx.drawImage(tmp, 0, y, W, h, dx, y, W, h);
      }
      ctx.fillStyle = `rgba(255,255,255,${0.12 * k})`; ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.save();
  ctx.globalAlpha = 0.05 + 0.1 * ch; ctx.fillStyle = scanPat; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.045; ctx.translate(Math.floor(rnd(fi) * 256), Math.floor(rnd(fi + 7) * 256));
  ctx.fillStyle = grainPat; ctx.fillRect(-256, -256, W + 256, H + 256);
  ctx.restore();
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  const fadeIn = 1 - clamp(t / 0.6), fadeOut = clamp((t - 265.8) / 1.8);
  const blackout = Math.max(fadeIn, fadeOut);
  if (blackout > 0) { ctx.fillStyle = `rgba(0,0,0,${blackout})`; ctx.fillRect(0, 0, W, H); }
  return info;
}
window.renderLayer = renderFrame;
if (!LAYER) window.renderFrame = renderFrame;

// ───────────────────────── live player ─────────────────────────
const audio = new Audio();
let actx = null, analyser = null, fbuf = null;
const ui = { file: document.getElementById('file'), play: document.getElementById('play'), time: document.getElementById('time') };
function load(f) {
  audio.src = URL.createObjectURL(f);
  ui.play.disabled = false;
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(audio);
    analyser = actx.createAnalyser(); analyser.fftSize = 512;
    src.connect(analyser); analyser.connect(actx.destination);
    fbuf = new Uint8Array(analyser.frequencyBinCount);
  }
}
function toggle() {
  if (!audio.src) return;
  if (actx.state === 'suspended') actx.resume();
  if (audio.paused) audio.play(); else audio.pause();
}
if (ui.file) {
  ui.file.addEventListener('change', e => e.target.files[0] && load(e.target.files[0]));
  ui.play.addEventListener('click', toggle);
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
  window.addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    if (e.code === 'KeyH') document.body.classList.toggle('clean');
    if (e.code === 'ArrowRight') audio.currentTime += 5;
    if (e.code === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
  });
  audio.addEventListener('play', () => { ui.play.textContent = 'Pause'; });
  audio.addEventListener('pause', () => { ui.play.textContent = 'Play'; });
}
function loop() {
  requestAnimationFrame(loop);
  if (analyser) analyser.getByteFrequencyData(fbuf);
  window.renderFrame(audio.currentTime || 0, fbuf);
  if (ui.time) { const s = audio.currentTime || 0; ui.time.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }
}
document.fonts.ready.then(() => { window.renderFrame(0, null); requestAnimationFrame(loop); });
})();
