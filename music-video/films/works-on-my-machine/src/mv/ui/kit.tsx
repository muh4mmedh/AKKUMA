// UI kit for the music video: real-looking dev tools built from divs. Everything is a pure
// function of the shot-local frame `t`. Colours here are the products' own UI colours (a
// terminal's green prompt, a CI check's green, an error's red), not the film's brand.
import React from 'react';
import { FONT } from '../../brand/tokens';
import { clamp, E, prog } from '../../lib/anim';

export const UI = {
  stage: '#0A0C10',
  bg: '#0F1218',
  panel: '#141820',
  bar: '#181C25',
  border: '#272C37',
  text: '#D9DEE7',
  dim: '#8B93A1',
  faint: '#4A515E',
  green: '#3FB950',
  red: '#F85149',
  yellow: '#D29922',
  blue: '#58A6FF',
  purple: '#A371F7',
  orangeCode: '#FFA657', // syntax only
  string: '#A5D6FF',
  keyword: '#FF7B72',
  func: '#D2A8FF',
  comment: '#6E7681',
};
export const mono = FONT.mono;
export const sans = FONT.text;

export const css = (o: React.CSSProperties) => o;
export const abs = (x: number, y: number, w?: number, h?: number): React.CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h });

/** Appear at local frame `at`: opacity + small rise, 10 f. */
export const appear = (t: number, at: number, d = 10, rise = 10): React.CSSProperties => {
  const p = prog(t, at, at + d, E.out);
  return { opacity: p, transform: `translateY(${((1 - p) * rise).toFixed(2)}px)` };
};
/** Characters of `s` typed from `at` at `cps` chars per second (60 fps). */
export const typed = (s: string, t: number, at: number, cps = 32) => s.slice(0, Math.max(0, Math.floor(((t - at) / 60) * cps)));
export const caretOn = (t: number) => Math.floor(t / 18) % 2 === 0;

/** A desktop window: title bar with three dots, a title, a body. */
export const Win: React.FC<{ x: number; y: number; w: number; h: number; title?: string; children?: React.ReactNode; bg?: string; style?: React.CSSProperties; bar?: boolean }> = ({ x, y, w, h, title, children, bg = UI.bg, style, bar = true }) => (
  <div style={{ ...abs(x, y, w, h), background: bg, borderRadius: 14, border: `1.5px solid ${UI.border}`, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.08)', ...style }}>
    {bar && (
      <div style={{ ...abs(0, 0, w, 46), background: UI.bar, borderBottom: `1px solid ${UI.border}` }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c, i) => (
          <div key={i} style={{ ...abs(20 + i * 22, 16, 13, 13), borderRadius: 7, background: c }} />
        ))}
        {title && <div style={{ ...abs(0, 12, w), textAlign: 'center', font: `500 18px ${mono}`, color: UI.dim }}>{title}</div>}
      </div>
    )}
    <div style={{ ...abs(0, bar ? 46 : 0, w, h - (bar ? 46 : 0)) }}>{children}</div>
  </div>
);

export type Seg = [string, string?]; // text, colour
export const Segs: React.FC<{ s: Seg[]; size?: number; weight?: number }> = ({ s, size = 28, weight = 500 }) => (
  <span style={{ font: `${weight} ${size}px ${mono}`, whiteSpace: 'pre' }}>
    {s.map(([txt, c], i) => (
      <span key={i} style={{ color: c ?? UI.text }}>{txt}</span>
    ))}
  </span>
);

export type TLine = { at: number; s: Seg[] | string; c?: string; type?: number }; // type: cps to type it out
/** A terminal: lines appear at their local frames (or type out), newest at the bottom, a caret. */
export const Terminal: React.FC<{ t: number; lines: TLine[]; size?: number; lh?: number; pad?: number; maxLines?: number; caret?: boolean }> = ({ t, lines, size = 30, lh = 1.5, pad = 36, maxLines = 16, caret = true }) => {
  const shown = lines.filter((l) => t >= l.at);
  const vis = shown.slice(-maxLines);
  const last = vis[vis.length - 1];
  return (
    <div style={{ ...abs(pad, pad - 6), right: pad }}>
      {vis.map((l, i) => {
        let content: React.ReactNode;
        const full = typeof l.s === 'string' ? l.s : l.s.map((x) => x[0]).join('');
        if (l.type) {
          const n = typed(full, t, l.at, l.type).length;
          // keep segment colours while typing
          const segs: Seg[] = typeof l.s === 'string' ? [[l.s, l.c]] : l.s;
          let left = n;
          content = <Segs size={size} s={segs.map(([txt, c]) => { const k = Math.max(0, Math.min(txt.length, left)); left -= txt.length; return [txt.slice(0, k), c] as Seg; })} />;
        } else content = typeof l.s === 'string' ? <Segs size={size} s={[[l.s, l.c]]} /> : <Segs size={size} s={l.s} />;
        const isLast = l === last;
        const typing = l.type && typed(full, t, l.at, l.type).length < full.length;
        return (
          <div key={i} style={{ height: size * lh, display: 'flex', alignItems: 'center', ...(l.type ? {} : appear(t, l.at, 6, 4)) }}>
            {content}
            {caret && isLast && (typing || caretOn(t)) && <span style={{ display: 'inline-block', width: size * 0.6, height: size * 1.1, background: UI.text, marginLeft: 2 }} />}
          </div>
        );
      })}
    </div>
  );
};
export const prompt = (dir = '~/prod-api', user = 'muhammedh', host = 'arch-rig'): Seg[] => [[`${user}@${host} `, UI.green], [`${dir} `, UI.blue], ['$ ', UI.dim]];

/** Syntax-coloured code, line numbers, optional per-line marks (squiggle, highlight). */
export type CodeLine = Seg[];
export const Code: React.FC<{ t: number; lines: CodeLine[]; reveal?: number[]; size?: number; lh?: number; x?: number; y?: number; hl?: number; squiggle?: { line: number; from: number; to: number; on: boolean }[]; cursor?: { line: number; col: number } }> = ({ t, lines, reveal, size = 28, lh = 1.6, x = 0, y = 24, hl, squiggle = [], cursor }) => {
  const cw = size * 0.6;
  return (
    <div style={{ ...abs(x, y) }}>
      {lines.map((l, i) => {
        const at = reveal?.[i] ?? -1e9;
        if (t < at) return null;
        return (
          <div key={i} style={{ position: 'relative', height: size * lh, display: 'flex', alignItems: 'center', background: hl === i ? 'rgba(88,166,255,0.10)' : undefined, ...appear(t, at, 8, 4) }}>
            <span style={{ width: 70, textAlign: 'right', paddingRight: 26, font: `500 ${size * 0.82}px ${mono}`, color: UI.faint }}>{i + 1}</span>
            <Segs size={size} s={l} />
            {squiggle.filter((q) => q.line === i && q.on).map((q, k) => (
              <svg key={k} style={{ ...abs(70 + q.from * cw, size * lh * 0.82, (q.to - q.from) * cw, 8) }} viewBox={`0 0 ${(q.to - q.from) * cw} 8`}>
                <path d={Array.from({ length: Math.ceil(((q.to - q.from) * cw) / 8) + 1 }, (_, j) => `${j === 0 ? 'M' : 'L'}${j * 8} ${j % 2 ? 1 : 7}`).join(' ')} stroke={UI.red} strokeWidth={2} fill="none" />
              </svg>
            ))}
            {cursor && cursor.line === i && caretOn(t) && <span style={{ ...abs(70 + cursor.col * cw, size * 0.2, 3, size * 1.15), background: UI.text }} />}
          </div>
        );
      })}
    </div>
  );
};

/** A code editor window: activity bar, file tree, tabs, the code. */
export const Editor: React.FC<{ x: number; y: number; w: number; h: number; t: number; files: string[]; active: string; tabs: string[]; children: React.ReactNode; status?: React.ReactNode }> = ({ x, y, w, h, t, files, active, tabs, children, status }) => (
  <Win x={x} y={y} w={w} h={h} title={`${active} — prod-api`}>
    <div style={{ ...abs(0, 0, 62, h - 46), background: '#0C0F14', borderRight: `1px solid ${UI.border}` }}>
      {[0, 1, 2, 3].map((i) => <div key={i} style={{ ...abs(18, 22 + i * 58, 26, 26), borderRadius: 6, border: `2px solid ${i === 0 ? UI.text : UI.faint}` }} />)}
    </div>
    <div style={{ ...abs(62, 0, 300, h - 46), background: '#0E1117', borderRight: `1px solid ${UI.border}`, padding: '18px 0' }}>
      <div style={{ font: `600 15px ${sans}`, color: UI.dim, letterSpacing: '0.08em', padding: '0 22px 12px' }}>PROD-API</div>
      {files.map((fl) => (
        <div key={fl} style={{ font: `500 19px ${mono}`, color: fl === active ? UI.text : UI.dim, background: fl === active ? 'rgba(88,166,255,0.12)' : undefined, padding: '7px 22px', paddingLeft: 22 + (fl.split('/').length - 1) * 18 }}>
          {fl.split('/').pop()}
        </div>
      ))}
    </div>
    <div style={{ ...abs(362, 0, w - 362, 44), background: '#0E1117', borderBottom: `1px solid ${UI.border}`, display: 'flex' }}>
      {tabs.map((tb) => (
        <div key={tb} style={{ padding: '0 26px', lineHeight: '44px', font: `500 18px ${mono}`, color: tb === active ? UI.text : UI.dim, background: tb === active ? UI.bg : undefined, borderRight: `1px solid ${UI.border}`, borderTop: tb === active ? `2px solid ${UI.blue}` : '2px solid transparent' }}>{tb}</div>
      ))}
    </div>
    <div style={{ ...abs(362, 44, w - 362, h - 46 - 44 - 34), overflow: 'hidden' }}>{children}</div>
    <div style={{ ...abs(0, h - 46 - 34, w, 34), background: '#1F6FEB', font: `500 16px ${mono}`, color: '#fff', lineHeight: '34px', paddingLeft: 18 }}>{status ?? '  main   ⟳  Go 1.23   UTF-8'}</div>
    {void t}
  </Win>
);

/** A browser window: tab strip, address bar, page. */
export const Browser: React.FC<{ x: number; y: number; w: number; h: number; url: string; tabs?: string[]; active?: number; children?: React.ReactNode; tabCount?: number }> = ({ x, y, w, h, url, tabs = ['prod-api'], active = 0, children, tabCount }) => {
  const n = tabCount ?? tabs.length;
  const tw = Math.min(260, (w - 160) / n);
  return (
    <Win x={x} y={y} w={w} h={h} bar={false} bg="#FFFFFF">
      <div style={{ ...abs(0, 0, w, 52), background: '#DEE1E6' }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c, i) => <div key={i} style={{ ...abs(20 + i * 22, 20, 13, 13), borderRadius: 7, background: c }} />)}
        {Array.from({ length: n }, (_, i) => (
          <div key={i} style={{ ...abs(100 + i * tw, 8, tw - 2, 44), background: i === active ? '#FFFFFF' : 'transparent', borderRadius: '10px 10px 0 0', overflow: 'hidden', borderRight: i !== active ? '1px solid #BFC3C9' : undefined }}>
            {tw > 60 && <div style={{ ...abs(14, 12), font: `500 17px ${sans}`, color: '#3C4043', whiteSpace: 'nowrap' }}>{tabs[i % tabs.length]}</div>}
          </div>
        ))}
      </div>
      <div style={{ ...abs(0, 52, w, 54), background: '#FFFFFF', borderBottom: '1px solid #DADCE0' }}>
        <div style={{ ...abs(130, 9, w - 260, 36), background: '#F1F3F4', borderRadius: 18, font: `500 19px ${sans}`, color: '#202124', lineHeight: '36px', paddingLeft: 22 }}>{url}</div>
      </div>
      <div style={{ ...abs(0, 106, w, h - 106), overflow: 'hidden', background: '#FFFFFF' }}>{children}</div>
    </Win>
  );
};

/** Shot camera: push / pan of everything inside, about a focus point, over the shot. */
export type Cam = { from: [number, number, number]; to: [number, number, number]; ease?: (x: number) => number; tilt?: [number, number, number, number] };
export const Shot: React.FC<{ t: number; d: number; cam?: Cam; children: React.ReactNode; bg?: string }> = ({ t, d, cam, children, bg = UI.stage }) => {
  const c: Cam = cam ?? { from: [960, 540, 1], to: [960, 540, 1.06] };
  const p = (cam?.ease ?? E.linear)(clamp(t / Math.max(1, d)));
  const [x0, y0, k0] = c.from, [x1, y1, k1] = c.to;
  const fx = x0 + (x1 - x0) * p, fy = y0 + (y1 - y0) * p, k = Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * p);
  // camera frames world point (fx, fy) at the frame centre, scaled by k; an optional tilt (deg) leans the plane in perspective
  const tl = c.tilt;
  const tilt = tl ? `perspective(2200px) rotateX(${(tl[0] + (tl[2] - tl[0]) * p).toFixed(3)}deg) rotateY(${(tl[1] + (tl[3] - tl[1]) * p).toFixed(3)}deg)` : undefined;
  return (
    <div style={{ position: 'absolute', inset: 0, background: bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transformOrigin: '960px 540px', transform: tilt }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0', transform: `translate(${960 - fx * k}px, ${540 - fy * k}px) scale(${k})` }}>{children}</div>
      </div>
    </div>
  );
};
