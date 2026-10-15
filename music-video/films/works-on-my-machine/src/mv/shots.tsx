// The shot list: one (or two) shots per sung line, each a pure function of its local frame.
// Cuts land on the line's first sung word (minus a 6 f lead); extra cuts land on named words.
// Data stays consistent across the night: prod-api, PR #402, prod-01, muhammedh@arch-rig.
import React from 'react';
import { clamp, E, mix, prog } from '../lib/anim';
import { BEATS, LINES } from '../song';
import { GpuScene, ClockScene, Graveyard, ServerRoom } from './three/Props3D';
import { Room } from './three/Room';
import { abs, appear, Browser, caretOn, Code, CodeLine, Editor, mono, prompt, sans, Seg, Shot, Terminal, TLine, typed, UI, Win } from './ui/kit';
import { AppPage, BillingPage, CalendarPage, Chat, CIPage, ContribPage, DevConsole, DocsPage, DomainsPage, GitGraph, Htop, IncidentPage, Phone, PRPage, Profiler, ReadmePage, StatusPage, Swarm, TabsPage } from './ui/scenes';

export type SP = { t: number; d: number; f0: number };
export type LyPos = 'bl' | 'tl' | 'none';
export type ShotDef = { at: number; name: string; C: React.FC<SP>; ly?: LyPos };

/** Sung frame of word k of line i (absolute). */
export const wf = (i: number, k: number) => LINES[i].words[Math.min(k, LINES[i].words.length - 1)][1];
/** Cut frame for line i: its first word minus a lead, never closer than 50 f to the previous cut. */
export const CUT: number[] = [];
LINES.forEach((l, i) => CUT.push(Math.max(l.in - 6, i ? CUT[i - 1] + 50 : 0)));
const beatsIn = (a: number, b: number) => BEATS.filter((x) => x >= a && x < b);

// ── shared bits ─────────────────────────────────────────────────────────────────────────────
const P = (dir?: string): Seg[] => prompt(dir);
const ROOT: Seg[] = [['root@prod-01', UI.red], [':~# ', UI.dim]];
const TermWin: React.FC<{ t: number; lines: TLine[]; title?: string; size?: number; x?: number; y?: number; w?: number; h?: number; maxLines?: number; bg?: string }> = ({ t, lines, title = 'muhammedh@arch-rig: ~/prod-api', size = 34, x = 120, y = 70, w = 1680, h = 820, maxLines, bg }) => (
  <Win x={x} y={y} w={w} h={h} title={title} bg={bg}>
    <Terminal t={t} lines={lines} size={size} maxLines={maxLines ?? Math.floor((h - 100) / (size * 1.5))} />
  </Win>
);
/** A small clock/host HUD for the 3D shots. */
const Hud: React.FC<{ t: number; text: string }> = ({ t, text }) => (
  <div style={{ ...abs(96, 70), font: `500 26px ${mono}`, color: 'rgba(230,234,240,0.75)', letterSpacing: '0.04em', ...appear(t, 8, 14, 0) }}>
    <span style={{ color: UI.red, opacity: caretOn(t) ? 1 : 0.35 }}>●</span> {text}
  </div>
);
/** Room camera lerp. */
type V3 = [number, number, number];
const lerp3 = (a: V3, b: V3, p: number): V3 => [mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p)];
const roomCam = (t: number, d: number, pos0: V3, pos1: V3, look0: V3, look1: V3, fov = 38, ease = E.dolly) => {
  const p = ease(clamp(t / Math.max(1, d)));
  return { pos: lerp3(pos0, pos1, p), look: lerp3(look0, look1, p), fov };
};
const NIGHT_SCREEN = ['muhammedh@arch-rig ~/prod-api $ go run ./cmd/api', 'loading config .env.local', 'postgres connected  12ms', 'listening on :8080', 'GET /health 200 0.4ms', 'GET /v1/items 200 0.4ms'];
const PROCLY = ['procly transpile --from tsql --to plpgsql', '  [37/142] dbo.GetOrders.sql', '  [38/142] dbo.UpsertUser.sql', '!  warn: TOP 10 -> LIMIT 10'];

// syntax helpers
const K = (s: string): Seg => [s, UI.keyword];
const S = (s: string): Seg => [s, UI.string];
const F = (s: string): Seg => [s, UI.func];
const T = (s: string): Seg => [s, UI.text];
const Cm = (s: string): Seg => [s, UI.comment];
const O = (s: string): Seg => [s, UI.orangeCode];
const B = (s: string): Seg => [s, UI.blue];

const GO_FILES = ['cmd/api/main.go', 'internal/server.go', 'internal/handlers.go', 'internal/db.go', 'web/src/App.tsx', 'web/src/useItems.ts', 'config.json', 'Dockerfile', 'README.md'];

// ── shots ───────────────────────────────────────────────────────────────────────────────────
const Intro: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [1.5, 1.75, 3.1], [-0.3, 1.13, 0.5], [0.15, 1.1, 0], [-0.33, 1.1, -0.05], 38, E.cam);
  const n = Math.min(NIGHT_SCREEN.length, Math.floor(t / 70));
  const title = prog(t, 90, 130, E.out) * (1 - prog(t, 430, 470, E.smooth));
  return (
    <>
      <Room f={f} cam={cam} screen={NIGHT_SCREEN.slice(0, Math.max(1, n))} screen2={PROCLY} />
      <Hud t={t} text="01:58 AM · arch-rig · RTX 3090 · 64 GB" />
      <div style={{ ...abs(96, 830), opacity: title, transform: `translateX(${(1 - title) * -20}px)` }}>
        <div style={{ font: `700 112px ${sans}`, letterSpacing: '-0.045em', color: '#fff', lineHeight: 0.95 }}>It works on<br />my machine</div>
        <div style={{ font: `500 26px ${mono}`, color: UI.dim, marginTop: 18 }}>a music video in code · for muhammedh</div>
      </div>
    </>
  );
};

const L0: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(0, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['go run ./cmd/api', UI.text]], type: 40 },
    { at: 40, s: '▸ loading config .env.local', c: UI.dim },
    { at: 62, s: '▸ postgres connected   12ms', c: UI.dim },
    { at: a(1) - 4, s: [['▸ listening on ', UI.text], [':8080', UI.green]] },
    { at: a(1) + 30, s: [['  GET /health      ', UI.dim], ['200', UI.green], ['  0.4ms', UI.dim]] },
    { at: a(1) + 54, s: [['  GET /v1/items    ', UI.dim], ['200', UI.green], ['  0.4ms', UI.dim]] },
    { at: a(1) + 80, s: [['  POST /v1/items   ', UI.dim], ['201', UI.green], ['  0.6ms', UI.dim]] },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [960, 470, 1.0], to: [800, 430, 1.22], ease: E.dolly, tilt: [4, -6, 2, -2] }}>
      <TermWin t={t} lines={lines} size={38} />
    </Shot>
  );
};
const L0b: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + d).map((b) => b - f0);
  return (
    <Shot t={t} d={d} cam={{ from: [900, 420, 1.12], to: [960, 470, 1.0], ease: E.dolly, tilt: [-3, 5, 0, 2] }}>
      <Win x={140} y={70} w={1640} h={820} title="github.com/muhammedh/prod-api/actions" bg="#0D1117">
        <CIPage t={t} doneAt={[0, 1, 2, 3, 4, 5].map((i) => bs[i] ?? i * 12)} />
      </Win>
    </Shot>
  );
};

const L1: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(1, k) - f0;
  const lines: TLine[] = [
    { at: -100, s: [['  POST /v1/items   ', UI.dim], ['201', UI.green]] },
    { at: -100, s: [...P(), ['git add . && git commit -m "ship"', UI.text]] },
    { at: -100, s: '[main 9c8d7e6] ship · 3 files changed', c: UI.dim },
    { at: 0, s: [...P(), ['git push origin main', UI.text]], type: 46 },
    { at: a(2) + 14, s: 'Enumerating objects: 9, done.', c: UI.dim },
    { at: a(2) + 26, s: [['To github.com:muhammedh/prod-api.git', UI.dim]] },
    { at: a(2) + 40, s: [['   4f1e2d3..9c8d7e6  ', UI.text], ['main -> main', UI.green]] },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [700, 520, 1.45], to: [640, 540, 1.62], ease: E.dolly, tilt: [0, -8, 0, -5] }}>
      <TermWin t={t} lines={lines} size={40} />
    </Shot>
  );
};

const L2: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0.5, 1.02, 0.78], [0.4, 0.95, 0.62], [0.05, 0.78, 0.3], [0.05, 0.78, 0.31], 34);
  return <Room f={f} cam={cam} noFigure screen={NIGHT_SCREEN} screen2={['git push origin main', '   main -> main', '', 'yeah.']} />;
};

const L3: React.FC<SP> = ({ t, d, f0 }) => {
  const stamp = prog(t, wf(3, 4) - f0 - 2, wf(3, 4) - f0 + 10, E.out);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 500, 1.0], to: [1010, 480, 1.12], ease: E.dolly, tilt: [3, 6, 1, 2] }}>
      <Browser x={100} y={60} w={1720} h={880} url="localhost:8080" tabs={['prod-api · dashboard']}>
        <AppPage t={t} />
      </Browser>
      <div style={{ ...abs(1240, 640), transform: `rotate(-8deg) scale(${mix(1.6, 1, stamp)})`, opacity: stamp, border: `6px solid ${UI.green}`, borderRadius: 16, padding: '14px 26px', font: `700 46px ${sans}`, color: UI.green, background: 'rgba(15,18,24,0.9)' }}>
        ✓ WORKS ON MY MACHINE
      </div>
    </Shot>
  );
};

const L4: React.FC<SP> = ({ t, d }) => {
  const p = prog(t, 10, d, E.linear);
  const bar = Math.round(p * 36);
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['make deploy ENV=prod', UI.text]], type: 60 },
    { at: 22, s: [['deploying prod-api → prod  ', UI.dim], ['█'.repeat(bar), UI.green], ['░'.repeat(36 - bar), UI.faint]] },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [760, 330, 1.5], to: [820, 330, 1.7], ease: E.dolly }}>
      <TermWin t={t} lines={lines} size={40} />
    </Shot>
  );
};

const L5: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0.3, 0.4, 5.6], [0.1, 0.25, 4.7], [0, 0, 0], [0, 0, 0], 32);
  return (
    <>
      <ClockScene f={f} t={t} cam={cam} from="01:59" to="02:00" at={wf(5, 1) - f0 - 12} />
    </>
  );
};
const L5b: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 430, 1.0], to: [960, 420, 1.1], ease: E.dolly, tilt: [6, 0, 3, 0] }} bg={UI.stage}>
    <Swarm t={t + 40} t0={f0 - 40} />
  </Shot>
);

const L6: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [-1.2, 0.5, 3.6], [-0.4, 0.25, 2.6], [0, 0, 0], [0.2, 0, 0], 36);
  const temp = Math.round(mix(71, 87, prog(t, 0, d, E.linear)));
  return (
    <>
      <GpuScene f={f} cam={cam} rpm={1.2} heat={prog(t, 0, d, E.linear)} />
      <div style={{ ...abs(1260, 90, 560), font: `500 26px ${mono}`, color: UI.text, background: 'rgba(10,12,16,0.72)', border: `1px solid ${UI.border}`, borderRadius: 12, padding: '20px 26px', lineHeight: 1.6, ...appear(t, 6) }}>
        <div style={{ color: UI.dim }}>$ nvidia-smi</div>
        <div>RTX 3090 · 24 GB</div>
        <div>temp <span style={{ color: temp > 82 ? UI.red : UI.yellow }}>{temp}°C</span> · fan <span style={{ color: UI.yellow }}>100%</span></div>
        <div>power 350W / 350W</div>
        <div style={{ color: UI.dim }}>bedroom: {Math.round(mix(22, 29, prog(t, 0, d, E.linear)))}°C</div>
      </div>
    </>
  );
};

const MAIN_GO: CodeLine[] = [
  [K('package'), T(' main')],
  [],
  [K('import'), T(' ('), S('"net/http"'), T(' ; '), S('"github.com/go-chi/chi/v5"'), T(')')],
  [],
  [K('type'), T(' '), B('Server'), T(' '), K('struct'), T(' { db '), O('*pgxpool.Pool'), T(' }')],
  [],
  [K('func'), T(' (s '), O('*Server'), T(') '), F('items'), T('(w http.ResponseWriter, r '), O('*http.Request'), T(') {')],
  [T('    rows, _ := s.db.'), F('Query'), T('(r.'), F('Context'), T('(), '), S('"SELECT * FROM items"'), T(')')],
  [T('    '), F('writeJSON'), T('(w, rows)')],
  [T('}')],
  [],
  [K('func'), T(' '), F('main'), T('() {')],
  [T('    r := chi.'), F('NewRouter'), T('()')],
  [T('    r.'), F('Get'), T('('), S('"/v1/items"'), T(', srv.items)')],
  [T('    http.'), F('ListenAndServe'), T('('), S('":8080"'), T(', r)')],
  [T('}')],
];
const L7: React.FC<SP> = ({ t, d, f0 }) => {
  const ptr = wf(7, 7) - f0;
  const reveal = MAIN_GO.map((_, i) => i * 7);
  return (
    <Shot t={t} d={d} cam={{ from: [900, 470, 1.05], to: [1040, 520, 1.2], ease: E.dolly, tilt: [2, -7, 1, -3] }}>
      <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="cmd/api/main.go" tabs={['main.go', 'server.go']}>
        <Code t={t} lines={MAIN_GO} reveal={reveal} size={27} hl={t > ptr ? 6 : undefined} cursor={{ line: Math.min(15, Math.floor(t / 7)), col: 4 }} />
      </Editor>
    </Shot>
  );
};

const L8: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(8, k) - f0;
  const rps = Math.round(mix(0, 48210, prog(t, a(1), a(1) + 90, E.out)));
  return (
    <Shot t={t} d={d} cam={{ from: [960, 450, 1.0], to: [900, 430, 1.14], ease: E.dolly, tilt: [-4, 4, -2, 1] }}>
      <TermWin t={t} size={32} lines={[{ at: 0, s: [...P(), ['hey -z 30s -c 256 http://localhost:8080/v1/items', UI.text]], type: 80 }, { at: 40, s: 'Summary:', c: UI.dim }]} />
      <div style={{ ...abs(200, 330), font: `700 210px ${mono}`, color: UI.green, letterSpacing: '-0.04em', ...appear(t, a(1) - 4, 10, 20) }}>{rps.toLocaleString('en-US')}</div>
      <div style={{ ...abs(210, 580), font: `500 40px ${mono}`, color: UI.dim, ...appear(t, a(1) + 10) }}>requests/sec · p99 <span style={{ color: UI.text }}>0.38 ms</span> · errors <span style={{ color: UI.green }}>0</span></div>
      <div style={{ ...abs(210, 660), display: 'flex', gap: 8, alignItems: 'flex-end', height: 140 }}>
        {Array.from({ length: 40 }, (_, i) => <div key={i} style={{ width: 24, height: 140 * Math.exp(-((i - 8) ** 2) / 30) * prog(t, a(4) + i, a(4) + i + 14, E.out) + 3, background: UI.green, opacity: 0.8 }} />)}
      </div>
    </Shot>
  );
};

const APP_TSX: CodeLine[] = [
  [K('export function'), T(' '), F('ItemList'), T('() {')],
  [T('  '), K('const'), T(' [items, setItems] = '), F('useState'), T('<'), B('Item'), T('[]>([])')],
  [T('  '), K('const'), T(' [query, setQuery] = '), F('useState'), T('('), S("''"), T(')')],
  [],
  [T('  '), F('useEffect'), T('(() => {')],
  [T('    '), F('setItems'), T('([...items])  '), Cm('// keep it fresh')],
  [T('  })  '), Cm('// deps? never heard of them')],
  [],
  [T('  '), K('return'), T(' <'), B('List'), T(' items={items} />')],
  [T('}')],
];
const L9: React.FC<SP> = ({ t, d }) => (
  <Shot t={t} d={d} cam={{ from: [1100, 420, 1.15], to: [1000, 460, 1.04], ease: E.dolly, tilt: [3, 7, 1, 3] }}>
    <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="web/src/App.tsx" tabs={['App.tsx', 'useItems.ts']} status="  main   ⟳  TypeScript React   UTF-8">
      <Code t={t} lines={APP_TSX} reveal={APP_TSX.map((_, i) => (i < 4 ? i * 8 : 9999))} size={30} />
    </Editor>
  </Shot>
);
const L10: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(10, k) - f0;
  return (
    <Shot t={t} d={d} cam={{ from: [960, 500, 1.04], to: [880, 400, 1.42], ease: E.dolly, tilt: [2, -4, 2, -2] }}>
      <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="web/src/App.tsx" tabs={['App.tsx', 'useItems.ts']} status="  main   ⟳  TypeScript React   UTF-8">
        <Code t={t} lines={APP_TSX} reveal={APP_TSX.map((_, i) => (i < 4 ? -99 : a(2) - 10 + (i - 4) * 5))} size={30} hl={t > a(2) ? 4 : undefined} squiggle={[{ line: 6, from: 0, to: 4, on: t > a(3) }]} />
      </Editor>
    </Shot>
  );
};
const L10b: React.FC<SP> = ({ t, d }) => (
  <Shot t={t} d={d} cam={{ from: [900, 330, 1.05], to: [760, 300, 1.25], ease: E.dolly, tilt: [-3, 5, -1, 2] }} bg="#202124">
    <Profiler t={t + 40} />
  </Shot>
);

const consoleRows = (f0: number, line: number, extra: { text: string; kind?: 'log' | 'warn' | 'err' }[]) => {
  const rows: { at: number; text: string; kind?: 'log' | 'warn' | 'err'; count?: number }[] = [];
  const ws = LINES[line].words;
  ws.forEach(([w, fr], k) => {
    if (/here|why|please|work|cry/i.test(w)) rows.push({ at: fr - f0, text: `console.log(${w.replace(/[“”]/g, '"').replace(/^"?/, '"').replace(/"?,?$/, '"')})`, kind: 'log', count: 3 + k * 17 });
  });
  extra.forEach((e, i) => rows.push({ at: 12 + i * 22, ...e }));
  return rows.sort((a, b) => a.at - b.at);
};
const L11: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [800, 380, 1.18], to: [760, 360, 1.3], ease: E.dolly, tilt: [3, -6, 2, -3] }} bg="#202124">
    <DevConsole t={t} rows={consoleRows(f0, 11, [{ text: 'here', kind: 'log' }, { text: 'here', kind: 'log' }, { text: 'items: undefined', kind: 'warn' }, { text: 'here', kind: 'log' }, { text: 'why', kind: 'log' }, { text: 'items: Array(0)', kind: 'log' }, { text: 'items: Array(0)', kind: 'log' }])} />
  </Shot>
);
const L12: React.FC<SP> = ({ t, d, f0 }) => {
  const flood = beatsIn(f0, f0 + d).map((b, i) => ({ at: b - f0 + 4, text: ['Uncaught TypeError: Cannot read properties of undefined (reading \'map\')', 'Warning: Maximum update depth exceeded', 'Failed to fetch', 'Uncaught (in promise) Error: 500'][i % 4], kind: 'err' as const }));
  return (
    <Shot t={t} d={d} cam={{ from: [960, 420, 1.0], to: [980, 400, 1.08], ease: E.dolly, tilt: [-2, 6, -1, 3] }} bg="#202124">
      <DevConsole t={t} rows={[...consoleRows(f0, 12, []), ...flood].sort((a, b) => a.at - b.at)} />
    </Shot>
  );
};

const TSQL: CodeLine[] = [
  [K('CREATE PROCEDURE'), T(' dbo.GetOrders @uid '), B('INT')],
  [K('AS BEGIN')],
  [T('  '), K('SELECT TOP'), O(' 10'), T(' * '), K('FROM'), T(' Orders')],
  [T('  '), K('WHERE'), T(' UserId = @uid')],
  [T('  '), K('ORDER BY'), T(' CreatedAt '), K('DESC')],
  [K('END')],
];
const PLPG: CodeLine[] = [
  [K('CREATE FUNCTION'), T(' get_orders(p_uid '), B('int'), T(')')],
  [K('RETURNS SETOF'), T(' orders '), K('AS'), S(' $$')],
  [K('BEGIN'), T('  '), K('RETURN QUERY')],
  [T('  '), K('SELECT'), T(' * '), K('FROM'), T(' orders')],
  [T('  '), K('WHERE'), T(' user_id = p_uid')],
  [T('  '), K('ORDER BY'), T(' created_at '), K('DESC LIMIT'), O(' 10'), T(';')],
  [K('END'), S(' $$'), K(' LANGUAGE'), T(' plpgsql;')],
];
const L13: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(13, k) - f0;
  const n = Math.round(mix(36, 142, prog(t, a(2), d, E.linear)));
  return (
    <Shot t={t} d={d} cam={{ from: [960, 460, 1.0], to: [960, 440, 1.08], ease: E.dolly, tilt: [5, 0, 2, 0] }}>
      <Win x={90} y={80} w={850} h={560} title="dbo.GetOrders.sql · T-SQL">
        <Code t={t} lines={TSQL} reveal={TSQL.map((_, i) => i * 4)} size={26} />
      </Win>
      <Win x={980} y={80} w={850} h={560} title="get_orders.sql · PL/pgSQL">
        <Code t={t} lines={PLPG} reveal={PLPG.map((_, i) => a(2) + i * 6)} size={26} />
      </Win>
      <div style={{ ...abs(90, 680, 1740), font: `500 30px ${mono}`, color: UI.text }}>
        <span style={{ color: UI.purple }}>procly</span> transpile --from tsql --to plpgsql ./procs <span style={{ float: 'right', color: UI.dim }}>{n}/142 procs</span>
        <div style={{ height: 14, background: UI.border, borderRadius: 7, marginTop: 18 }}><div style={{ width: `${(n / 142) * 100}%`, height: 14, background: UI.purple, borderRadius: 7 }} /></div>
        <div style={{ marginTop: 16, color: UI.yellow, fontSize: 24, ...appear(t, a(3)) }}>warn  dbo.GetOrders: TOP 10 → LIMIT 10 (auto)</div>
      </div>
    </Shot>
  );
};

const L14: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(14, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [['prod=# ', UI.blue], ['DROP TABLE users_old;', UI.text]], type: 50 },
    { at: a(1) + 6, s: 'DROP TABLE', c: UI.dim },
    { at: a(2), s: [['prod=# ', UI.blue], ['DROP TABLE users;', UI.text]], type: 60 },
    { at: a(6) - 4, s: 'ERROR:  cannot drop table users because other objects depend on it', c: UI.red },
    { at: a(6) + 8, s: 'HINT:  Use DROP ... CASCADE to drop the dependent objects too.', c: UI.dim },
    { at: a(7), s: [['prod=# ', UI.blue], ['DROP TABLE users CASCADE;', UI.text]], type: 70 },
    { at: a(8) + 8, s: 'DROP TABLE', c: UI.dim },
  ];
  // a flashlight in the dark: a soft circle drifting across the terminal
  const lx = mix(500, 1300, prog(t, 0, d, E.smooth)), ly = 380 + 80 * Math.sin(t / 40);
  return (
    <Shot t={t} d={d} cam={{ from: [900, 420, 1.1], to: [1000, 440, 1.2], ease: E.dolly, tilt: [3, 3, 1, 1] }}>
      <TermWin t={t} lines={lines} size={32} title="psql · prod-db (production)" />
      <div style={{ ...abs(0, 0, 1920, 1080), background: `radial-gradient(circle 520px at ${lx}px ${ly}px, rgba(0,0,0,0) 0%, rgba(0,0,0,0.25) 45%, rgba(3,4,6,0.94) 100%)` }} />
    </Shot>
  );
};

const LINT_TS: CodeLine[] = [
  [K('export async function'), T(' '), F('getItems'), T('(q) {')],
  [T('  '), K('const'), T(' res = '), K('await'), T(' '), F('fetch'), T('(API + q)')],
  [T('  '), K('const'), T(' data = '), K('await'), T(' res.'), F('json'), T('()')],
  [T('  '), K('return'), T(' data.items.'), F('map'), T('(i => i.value)')],
  [T('}')],
];
const LINT_ANY: CodeLine[] = [
  [Cm('// eslint-disable-next-line')],
  [K('export async function'), T(' '), F('getItems'), T('(q: '), O('any'), T('): '), O('any'), T(' {')],
  [T('  '), K('const'), T(' res: '), O('any'), T(' = '), K('await'), T(' '), F('fetch'), T('(API + q)')],
  [T('  '), K('const'), T(' data: '), O('any'), T(' = '), K('await'), T(' res.'), F('json'), T('()')],
  [T('  '), K('return'), T(' (data '), K('as'), T(' '), O('any'), T(').items.'), F('map'), T('((i: '), O('any'), T(') => i.value)')],
  [T('}')],
];
const L15: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(15, k) - f0;
  const fixed = t >= a(4) - 2;
  const lines = fixed ? LINT_ANY : LINT_TS;
  return (
    <Shot t={t} d={d} cam={{ from: [960, 430, 1.1], to: [900, 410, 1.26], ease: E.dolly, tilt: [-3, -5, -1, -2] }}>
      <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="web/src/useItems.ts" tabs={['useItems.ts']} status={fixed ? '  main   ✓ 0 problems   TypeScript' : `  main   ✗ ${t > a(2) ? 0 : 7} problems   TypeScript`}>
        <Code t={t} lines={lines} size={30} squiggle={fixed ? [] : [{ line: 0, from: 33, to: 34, on: true }, { line: 2, from: 9, to: 13, on: true }, { line: 3, from: 9, to: 19, on: true }]} />
      </Editor>
      {!fixed && <div style={{ ...abs(900, 330, 760), background: '#1C2128', border: `1px solid ${UI.border}`, borderRadius: 10, padding: '16px 22px', font: `500 22px ${mono}`, color: UI.text, ...appear(t, 10) }}>
        <span style={{ color: UI.red }}>✗</span> Parameter 'q' implicitly has an 'any' type. ts(7006)
      </div>}
    </Shot>
  );
};

const L16: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [900, 400, 1.12], to: [960, 470, 1.0], ease: E.dolly, tilt: [2, 6, 0, 2] }}>
    <Browser x={100} y={60} w={1720} h={880} url="github.com/muhammedh/prod-api" tabs={['muhammedh/prod-api']}>
      <ReadmePage t={t} t0={f0} />
    </Browser>
  </Shot>
);

const L17: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 420, 1.06], to: [800, 380, 1.2], ease: E.dolly, tilt: [3, -5, 1, -2] }}>
    <Browser x={100} y={60} w={1720} h={880} url="github.com/muhammedh/prod-api/pull/402" tabs={['refactor!: rewrite… #402']}>
      <PRPage t={t} rewroteAt={wf(17, 8) - f0 - 4} />
    </Browser>
  </Shot>
);

const L18: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + d);
  const n = Math.min(27, 3 + Math.round(24 * prog(t, 0, wf(18, 1) - f0 + 10, E.out)) + 0 * bs.length);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 300, 1.15], to: [900, 420, 1.02], ease: E.dolly, tilt: [-3, 4, -1, 1] }}>
      <Browser x={60} y={50} w={1800} h={900} url="stackoverflow.com/questions/1000001/why-is-my-variable-undefined" tabs={['Why is my variable undefined…', 'useEffect infinite loop…', 'go pointer nil…', 'CORS error localhost…']} tabCount={n} active={n - 1}>
        <TabsPage t={t} />
      </Browser>
      <div style={{ ...abs(1500, 140), font: `700 30px ${mono}`, color: n >= 27 ? UI.red : UI.text, background: '#0F1218', padding: '6px 14px', borderRadius: 8 }}>{n} tabs</div>
    </Shot>
  );
};

const L19: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(19, k) - f0;
  const stages = ['build', 'test', 'staging', 'prod'];
  const skip = prog(t, a(3) - 2, a(3) + 10, E.out);
  const prodOn = prog(t, a(7) - 2, a(7) + 10, E.out);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 450, 1.0], to: [1100, 450, 1.12], ease: E.dolly, tilt: [8, 0, 4, -3] }}>
      <div style={{ ...abs(120, 120), font: `600 40px ${sans}`, color: UI.text }}>deploy pipeline · prod-api</div>
      {stages.map((s, i) => {
        const isStage = s === 'staging', isProd = s === 'prod';
        const col = isStage ? (skip > 0.5 ? UI.faint : UI.green) : isProd ? (prodOn > 0.5 ? UI.yellow : UI.faint) : UI.green;
        return (
          <React.Fragment key={s}>
            <div style={{ ...abs(120 + i * 430, 300, 340, 240), borderRadius: 24, border: `3px ${isStage && skip > 0.5 ? 'dashed' : 'solid'} ${col}`, background: 'rgba(255,255,255,0.03)', opacity: isStage ? 1 - 0.55 * skip : 1, ...appear(t, i * 8) }}>
              <div style={{ ...abs(34, 40), font: `700 48px ${mono}`, color: UI.text, textDecoration: isStage && skip > 0.5 ? 'line-through' : undefined }}>{s}</div>
              <div style={{ ...abs(34, 130), font: `500 28px ${mono}`, color: col }}>{isStage ? (skip > 0.5 ? 'skipped (myth)' : 'pending') : isProd ? (prodOn > 0.5 ? '● testing in prod' : 'waiting') : '✓ passed'}</div>
            </div>
            {i < 3 && <div style={{ ...abs(460 + i * 430, 412, 90, 4), background: UI.faint }} />}
          </React.Fragment>
        );
      })}
      <svg style={abs(0, 0, 1920, 1080)} viewBox="0 0 1920 1080">
        <path d="M 805 300 C 900 150, 1300 150, 1420 300" fill="none" stroke={UI.yellow} strokeWidth="5" strokeDasharray="900" strokeDashoffset={900 * (1 - skip)} />
      </svg>
      <div style={{ ...abs(1410, 600), font: `500 30px ${mono}`, color: UI.yellow, ...appear(t, a(8)) }}>tonight · 2:47 AM</div>
    </Shot>
  );
};

const L20: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(20, k) - f0;
  const lid = prog(t, a(2) - 8, a(2) + 8, E.smooth) * (1 - prog(t, a(5) + 2, a(5) + 14, E.out));
  return (
    <>
      <Shot t={t} d={d} cam={{ from: [960, 480, 1.0], to: [520, 600, 1.4], ease: E.dolly, tilt: [2, -3, 0, 0] }}>
        <Browser x={100} y={60} w={1720} h={880} url="github.com/muhammedh/prod-api/pull/402" tabs={['refactor!: rewrite… #402']}>
          <PRPage t={t} rewroteAt={-500} mergeAt={a(5)} stats={false} />
        </Browser>
      </Shot>
      <div style={{ ...abs(0, 0, 1920, 540 * lid), background: '#000' }} />
      <div style={{ ...abs(0, 1080 - 540 * lid, 1920, 540 * lid), background: '#000' }} />
    </>
  );
};
const L20b: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + 600).map((b) => b - f0);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 420, 1.1], to: [960, 440, 1.16], ease: E.dolly }}>
      <Win x={140} y={70} w={1640} h={820} title="CI · main · prod-api" bg="#0D1117">
        <CIPage t={t} doneAt={[bs[0] ?? 10, bs[1] ?? 30, 9e9, 9e9, 9e9, 9e9]} names={['lint (skipped)', 'typecheck (skipped)', 'unit  0/0', 'integration', 'build', 'deploy → prod']} />
      </Win>
    </Shot>
  );
};

// chorus
const PushForce: React.FC<SP & { line: number; big?: boolean }> = ({ t, d, f0, line }) => {
  const a = (k: number) => wf(line, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['git push --force origin main', UI.text]], type: 30 },
    { at: a(6), s: 'Total 214 (delta 97), reused 0 (delta 0)', c: UI.dim },
    { at: a(9) - 6, s: [['To github.com:muhammedh/prod-api.git', UI.dim]] },
    { at: a(10) - 2, s: [[' + 9c8d7e6...a1b2c3d ', UI.text], ['main -> main (forced update)', UI.red]] },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [760, 330, 1.6], to: [900, 420, 1.12], ease: E.cam, tilt: [0, -10, 0, -3] }}>
      <TermWin t={t} lines={lines} size={40} />
    </Shot>
  );
};
const L21: React.FC<SP> = (p) => <PushForce {...p} line={21} />;

const L22: React.FC<SP & { again?: boolean }> = ({ t, d, again }) => (
  <Shot t={t} d={d} cam={{ from: [960, 500, 1.0], to: [1540, 880, 1.45], ease: E.cam, tilt: [3, 6, 0, 0] }}>
    <Browser x={60} y={50} w={1800} h={940} url="calendar.google.com/calendar/u/0/r/week" tabs={['Calendar · Week of Oct 12']}>
      <CalendarPage t={t} again={again} />
    </Browser>
  </Shot>
);
const L23: React.FC<SP> = ({ t, d }) => (
  <Shot t={t} d={d} cam={{ from: [960, 420, 1.2], to: [960, 470, 1.0], ease: E.dolly, tilt: [-4, 0, -1, 0] }}>
    <Browser x={110} y={60} w={1700} h={880} url="github.com/muhammedh/prod-api/blob/main/docs/how-it-works.md" tabs={['404 · docs']}>
      <DocsPage t={t} />
    </Browser>
  </Shot>
);
const L24: React.FC<SP & { sev0?: boolean }> = ({ t, d, sev0 }) => (
  <Shot t={t} d={d} cam={{ from: [700, 400, 1.2], to: [1000, 480, 1.0], ease: E.cam, tilt: [3, -6, 0, 0] }} bg="#111217">
    <IncidentPage t={t} sev0={sev0} />
    {sev0 && <div style={{ ...abs(0, 0, 1920, 1080), boxShadow: `inset 0 0 ${200 + 80 * Math.sin(t / 6)}px rgba(255,40,40,0.45)` }} />}
  </Shot>
);
const L25: React.FC<SP & { line?: number; fail?: boolean }> = ({ t, d, f0, line = 25, fail }) => {
  const a = (k: number) => wf(line, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['kubectl rollout undo deploy/prod-api', UI.text]], type: 70 },
    { at: a(2) + 4, s: fail ? 'error: no rollout history found for deployment "prod-api"' : 'deployment.apps/prod-api rolled back', c: fail ? UI.red : UI.yellow },
    { at: a(3), s: [...P(), ['kubectl rollout undo deploy/prod-api', UI.text]], type: 80 },
    { at: a(5) + 4, s: fail ? 'error: no rollout history found for deployment "prod-api"' : 'deployment.apps/prod-api rolled back', c: fail ? UI.red : UI.yellow },
    { at: a(6) - 4, s: [...P(), ['git checkout -b hotfix/on-the-fly', UI.text]], type: 60 },
    { at: a(9) - 4, s: [["Switched to a new branch '", UI.dim], ['hotfix/on-the-fly', UI.green], ["'", UI.dim]] },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [800, 380, 1.3], to: [1000, 480, 1.1], ease: E.dolly, tilt: [0, 7, 0, 2] }}>
      <TermWin t={t} lines={lines} size={36} />
    </Shot>
  );
};
const L26: React.FC<SP & { from?: number; to?: number }> = ({ t, d, from = 212.4, to = 4890.17 }) => (
  <Shot t={t} d={d} cam={{ from: [700, 260, 1.4], to: [960, 500, 1.0], ease: E.cam, tilt: [4, -4, 0, 0] }}>
    <Browser x={80} y={50} w={1760} h={920} url="console.aws.amazon.com/costmanagement/home#/cost-explorer" tabs={['Cost Explorer']}>
      <BillingPage t={t} from={from} to={to} />
    </Browser>
  </Shot>
);
const L27: React.FC<SP & { alarm?: number; dawn?: number; clock?: string }> = ({ t, d, f0, alarm = 0, dawn = 0, clock = '04:00 AM' }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [-1.3, 1.5, 2.4], [-0.9, 1.35, 1.9], [0.1, 1.1, 0], [0.05, 1.12, 0], 38);
  return (
    <>
      <Room f={f} cam={cam} screen={NIGHT_SCREEN.concat(['!ERROR 500 /v1/items', '!ERROR 500 /v1/items'])} screen2={['// TODO: sleep', '', 'git log --oneline | wc -l', '10']} alarm={alarm} dawn={dawn} />
      <Hud t={t} text={`${clock} · arch-rig`} />
    </>
  );
};
const L28: React.FC<SP & { n?: number }> = ({ t, d, f0, n = 10 }) => (
  <Shot t={t} d={d} cam={{ from: [800, 300, 1.15], to: [800, 500, 1.0], ease: E.dolly, tilt: [5, -4, 2, -1] }}>
    <Win x={120} y={60} w={1680} h={860} title="git log --oneline --graph">
      <GitGraph t={t} t0={f0} n={n} />
    </Win>
  </Shot>
);
const L29: React.FC<SP & { from?: string; to?: string; k?: number; red?: number }> = ({ t, d, f0, from = '03:59', to = '04:00', k = 2, red = 0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [-0.7, 0.5, 5.4], [0.4, 0.2, 4.6], [0, 0, 0], [0, 0, 0], 32);
  return <ClockScene f={f} t={t} cam={cam} from={from} to={to} at={wf(29, k) - f0} red={red} />;
};

// verse 2
const L30: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + d).map((b) => b - f0);
  const n = (i: number) => bs[i] ?? i * 20;
  return (
    <Shot t={t} d={d} cam={{ from: [1280, 560, 0.9], to: [1280, 520, 0.98], ease: E.dolly, tilt: [0, -10, 0, -4] }}>
      <Phone t={t} x={1000} y={0} time="2:41" notifs={[
        { at: n(0), app: 'PagerDuty', color: '#06AC38', letter: 'P', text: '[TRIGGERED] prod-api: error rate 98%' },
        { at: n(1), app: 'Discord', color: '#5865F2', letter: 'D', text: '#prod-alerts: @everyone api is down' },
        { at: n(2), app: 'PagerDuty', color: '#06AC38', letter: 'P', text: '[ESCALATED] prod-api · SEV-1' },
        { at: n(3), app: 'Discord', color: '#5865F2', letter: 'D', text: 'client: hello???' },
        { at: n(4), app: 'Discord', color: '#5865F2', letter: 'D', text: '43 new messages' },
        { at: n(5), app: 'PagerDuty', color: '#06AC38', letter: 'P', text: 'You are on call. You are always on call.' },
        { at: n(6), app: 'Discord', color: '#5865F2', letter: 'D', text: '99+ new messages' },
      ]} />
    </Shot>
  );
};
const L31: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(31, k) - f0;
  return (
    <Shot t={t} d={d} cam={{ from: [900, 400, 1.12], to: [960, 460, 1.02], ease: E.dolly, tilt: [-2, 5, 0, 2] }} bg="#313338">
      <Chat t={t} title="client · Acme Corp" msgs={[
        { at: -60, from: 'Acme Corp', text: 'hey quick question' },
        { at: a(3), from: 'Acme Corp', text: 'why is the dashboard gone??' },
        { at: a(7), from: 'Acme Corp', text: 'it was working yesterday' },
        { at: a(8) + 8, from: 'Acme Corp', text: 'hello?' },
      ]} />
    </Shot>
  );
};
const L32: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 300, 1.15], to: [900, 480, 1.25], ease: E.dolly, tilt: [2, -4, 1, -2] }} bg="#313338">
    <Chat t={t} title="client · Acme Corp" msgs={[
      { at: -200, from: 'Acme Corp', text: 'why is the dashboard gone??' },
      { at: -150, from: 'Acme Corp', text: 'it was working yesterday' },
      { at: 0, from: 'muhammedh', text: 'must be cloudflare bro. DNS is slow tonight', me: true, type: true },
    ]} />
    {void f0}
  </Shot>
);
const L32b: React.FC<SP> = ({ t, d }) => (
  <Shot t={t} d={d} cam={{ from: [960, 470, 1.0], to: [960, 400, 1.12], ease: E.dolly, tilt: [3, 4, 1, 1] }}>
    <Browser x={110} y={60} w={1700} h={880} url="cloudflarestatus.com" tabs={['Cloudflare Status']}>
      <StatusPage t={t} />
    </Browser>
  </Shot>
);
const L33: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(33, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['ssh root@prod-01', UI.text]], type: 50 },
    { at: a(4) - 6, s: [...ROOT, ['journalctl -u prod-api -f', UI.text]], type: 60 },
    ...Array.from({ length: 6 }, (_, i) => ({ at: a(5) + i * 9, s: `Oct 16 02:4${i} prod-01 prod-api[${4410 + i}]: panic: runtime error: invalid memory address or nil pointer dereference`, c: i % 2 ? UI.red : UI.yellow })),
    { at: a(7), s: [...ROOT, ['cd ..', UI.text]], type: 40 },
    { at: a(8), s: [['root@prod-01', UI.red], [':/# ', UI.dim], ['ls', UI.text]], type: 40 },
    { at: a(9), s: 'bin  etc  home  lost+found  prod-api  why', c: UI.blue },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [960, 450, 1.05], to: [860, 520, 1.15], ease: E.dolly, tilt: [-3, -6, -1, -2] }}>
      <TermWin t={t} lines={lines} size={28} title="root@prod-01: ~" bg="#120D0E" />
    </Shot>
  );
};
const L34: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(34, k) - f0;
  const diff: [string, string][] = [['+# prod secrets', UI.green], ['+DATABASE_URL=postgres://prod:••••••••@db.internal/prod', UI.green], ['+STRIPE_SECRET_KEY=sk_live_••••••••••••••••', UI.red], ['+OPENAI_API_KEY=sk-••••••••••••••••••••', UI.red], ['+JWT_SECRET=hunter2', UI.red]];
  return (
    <Shot t={t} d={d} cam={{ from: [800, 380, 1.1], to: [960, 480, 1.0], ease: E.dolly, tilt: [3, 5, 0, 1] }}>
      <TermWin t={t} x={100} y={60} w={900} h={360} size={28} lines={[{ at: 0, s: [...P(), ['cat .env', UI.text]], type: 40 }, { at: 24, s: 'cat: .env: No such file or directory', c: UI.red }]} />
      <Win x={300} y={360} w={1520} h={600} title="commit 3f9a1c2 · “add config” · muhammedh" bg="#0D1117" style={appear(t, a(3) - 6, 10, 20)}>
        <div style={{ ...abs(30, 20), font: `600 26px ${mono}`, color: UI.text }}>.env <span style={{ color: UI.green }}>+5</span> <span style={{ color: UI.dim }}>(new file)</span></div>
        {diff.map(([s, c], i) => (
          <div key={i} style={{ ...abs(30, 80 + i * 52), font: `500 28px ${mono}`, color: c, background: c === UI.red ? 'rgba(248,81,73,0.12)' : 'rgba(63,185,80,0.08)', padding: '4px 12px', ...appear(t, a(3) + i * 5) }}>{s}</div>
        ))}
        <div style={{ ...abs(30, 400, 1440), background: 'rgba(248,81,73,0.15)', border: `2px solid ${UI.red}`, borderRadius: 12, padding: '18px 24px', font: `600 28px ${sans}`, color: '#FFB4AE', ...appear(t, a(7)) }}>
          ⚠ GitGuardian has detected 3 secrets exposed in muhammedh/prod-api (public)
        </div>
      </Win>
    </Shot>
  );
};
const L35: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(35, k) - f0;
  const scr = (i: number) => { const s = Math.floor(Math.max(0, t - a(2)) / 3); return t > a(2) && t < a(2) + 30 + i * 4 ? ((s * 7919 + i * 104729) % 0xfffffff).toString(16).padStart(7, '0').slice(0, 7) : t >= a(2) + 30 + i * 4 ? (0x1a2b3c4 + i * 7777).toString(16) : (0x9c8d7e6 + i * 104729).toString(16).slice(0, 7); };
  return (
    <Shot t={t} d={d} cam={{ from: [960, 420, 1.15], to: [900, 460, 1.05], ease: E.dolly, tilt: [-4, 3, -1, 1] }}>
      <TermWin t={t} lines={[{ at: 0, s: [...P(), ['git filter-repo --invert-paths --path .env --force', UI.text]], type: 70 }, { at: a(1) + 4, s: [...P(), ['git push --force --all', UI.text]], type: 60 }]} y={60} h={300} size={30} />
      <div style={{ ...abs(180, 420) }}>
        {['add config', 'fix', 'wip', 'remove .env (oops)', 'nothing to see here', 'refactor!: rewrite the entire core'].map((m, i) => (
          <div key={i} style={{ display: 'flex', height: 70, alignItems: 'center', font: `500 34px ${mono}` }}>
            <span style={{ color: UI.green, width: 50 }}>*</span>
            <span style={{ color: t > a(2) && t < a(2) + 30 + i * 4 ? UI.red : UI.yellow, width: 210 }}>{scr(i)}</span>
            <span style={{ color: UI.text, textDecoration: i === 0 && t > a(4) ? 'line-through' : undefined, opacity: i === 0 && t > a(4) ? 0.4 : 1 }}>{m}</span>
          </div>
        ))}
      </div>
    </Shot>
  );
};
const L36: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + d).map((b) => b - f0);
  const err = "Access to fetch at 'https://api.prod-api.dev/v1/items' from origin 'http://localhost:3000' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.";
  return (
    <Shot t={t} d={d} cam={{ from: [960, 420, 1.0], to: [960, 380, 1.1], ease: E.dolly, tilt: [3, -5, 1, -2] }} bg="#202124">
      <div style={{ ...abs(0, 0, 1920, 1080), background: '#202124' }}>
        <div style={{ height: 50, background: '#292A2D', display: 'flex', gap: 40, padding: '0 30px', alignItems: 'center', font: `500 22px ${sans}`, color: '#9AA0A6' }}><span>Elements</span><span style={{ color: '#8AB4F8' }}>Console</span><span>Network</span></div>
        {bs.slice(0, 5).map((b, i) => (
          <div key={i} style={{ padding: '18px 30px', borderBottom: '1px solid #3C4043', background: 'rgba(242,139,130,0.10)', font: `500 26px ${mono}`, color: '#F28B82', lineHeight: 1.45, ...appear(t, b + 2, 6, 6) }}>
            ✖ {err}
          </div>
        ))}
      </div>
    </Shot>
  );
};
const CORS_GO: CodeLine[] = [
  [K('func'), T(' '), F('cors'), T('(next http.Handler) http.Handler {')],
  [T('  '), K('return'), T(' http.'), F('HandlerFunc'), T('('), K('func'), T('(w http.ResponseWriter, r '), O('*http.Request'), T(') {')],
  [T('    w.'), F('Header'), T('().'), F('Set'), T('('), S('"Access-Control-Allow-Origin"'), T(', '), S('"*"'), T(')')],
  [T('    w.'), F('Header'), T('().'), F('Set'), T('('), S('"Access-Control-Allow-Headers"'), T(', '), S('"*"'), T(')')],
  [T('    w.'), F('Header'), T('().'), F('Set'), T('('), S('"Access-Control-Allow-Methods"'), T(', '), S('"*"'), T(')')],
  [T('    next.'), F('ServeHTTP'), T('(w, r)  '), Cm('// security is a state of mind')],
  [T('  })')],
  [T('}')],
];
const L37: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(37, k) - f0;
  const star = prog(t, a(3) - 3, a(3) + 12, E.out);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 460, 1.04], to: [1240, 330, 1.7], ease: E.cam, tilt: [2, 5, 0, 2] }}>
      <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="internal/server.go" tabs={['server.go']}>
        <Code t={t} lines={CORS_GO} reveal={CORS_GO.map((_, i) => (i < 2 ? -99 : a(1) + (i - 2) * 9))} size={28} hl={2} />
      </Editor>
      <div style={{ ...abs(1410, 238), font: `700 ${mix(28, 90, star)}px ${mono}`, color: UI.yellow, opacity: star, textShadow: `0 0 ${30 * star}px rgba(210,153,34,0.8)`, transform: 'translate(-50%,-50%)' }}>*</div>
    </Shot>
  );
};
const L38: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 440, 1.08], to: [960, 500, 1.0], ease: E.dolly, tilt: [3, -4, 1, -1] }}>
    <Browser x={110} y={60} w={1700} h={880} url="porkbun.com/checkout" tabs={['Checkout']}>
      <DomainsPage t={t} t0={f0} />
    </Browser>
  </Shot>
);
const L39: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 420, 1.0], to: [1000, 600, 1.2], ease: E.dolly, tilt: [-2, 4, 0, 1] }} bg="#0D1117">
    <Browser x={110} y={60} w={1700} h={880} url="github.com/muhammedh" tabs={['muhammedh (Muhammed)']}>
      <ContribPage t={t} fadeAt={wf(39, 5) - f0} />
    </Browser>
  </Shot>
);
const L40: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0.2, 1.5, 3.8], [0.1, 1.25, 2.7], [0, 0.6, -2], [0, 0.6, -1.5], 38);
  return <Graveyard f={f} t={t} cam={cam} />;
};
const L41: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0.9, 1.1, 2.2], [0.15, 0.85, 1.25], [0, 0.6, 0], [0, 0.62, 0], 34);
  return <Graveyard f={f} t={t + 200} cam={cam} />;
};

// bridge
const CONFIG: CodeLine[] = [
  [T('{')],
  [T('  '), B('"port"'), T(': '), O('8080'), T(',')],
  [T('  '), B('"db"'), T(': '), S('"postgres://localhost/prod"')],
  [T('  '), B('"workers"'), T(': '), O('4'), T(',')],
  [T('  '), B('"cache"'), T(': '), K('true')],
  [T('}')],
];
const L42: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(42, k) - f0;
  const p = prog(t, a(3) - 4, a(4) + 40, E.cam);
  // the slot sits right after the db string on line 3
  const sx = 80 + 362 + 70 + 34 * 0.6 * 35, sy = 50 + 46 + 44 + 24 + 34 * 1.6 * 2 + 30;
  return (
    <Shot t={t} d={d} cam={{ from: [960, 500, 1.0], to: [sx, sy, 1.0], ease: (x) => E.cam(clamp(x * 1.8)) }}>
      <div style={{ position: 'absolute', inset: 0, transformOrigin: `${sx}px ${sy}px`, transform: `scale(${mix(1, 4.2, p)})` }}>
        <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="config.json" tabs={['config.json']} status="  main   ✗ 1 problem   JSON">
          <Code t={t} lines={CONFIG} size={34} squiggle={[{ line: 3, from: 2, to: 11, on: t > a(2) }]} />
        </Editor>
        <div style={{ ...abs(sx - 4, sy - 26, 6, 46), background: '#FF655A', opacity: t > a(3) - 4 && caretOn(t) ? 1 : 0.15 }} />
      </div>
    </Shot>
  );
};
const L43: React.FC<SP> = ({ t, d, f0 }) => {
  const a = (k: number) => wf(43, k) - f0;
  const secs = 6 * 3600 - 40 + Math.floor(mix(0, 52, prog(t, 0, a(1) + 20, E.out))) + Math.max(0, Math.floor((t - a(1) - 20) / 60));
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0'), mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0'), ss = String(secs % 60).padStart(2, '0');
  const fix = t >= a(5) - 4;
  return (
    <Shot t={t} d={d} cam={{ from: [960, 460, 1.0], to: [960, 470, 1.06], ease: E.dolly }}>
      <div style={{ ...abs(0, 140, 1920), textAlign: 'center', font: `500 30px ${mono}`, color: UI.dim, letterSpacing: '0.2em' }}>TIME SPENT ON THIS BUG</div>
      <div style={{ ...abs(0, 200, 1920), textAlign: 'center', font: `700 230px ${mono}`, color: UI.text, letterSpacing: '-0.04em' }}>{hh}:{mm}:{ss}</div>
      <div style={{ ...abs(400, 560, 1120), font: `500 36px ${mono}`, background: UI.bg, border: `1px solid ${UI.border}`, borderRadius: 14, padding: '26px 36px', lineHeight: 1.7, ...appear(t, a(2)) }}>
        <div style={{ color: UI.red }}>-  "db": "postgres://localhost/prod"</div>
        <div style={{ color: UI.green }}>+  "db": "postgres://localhost/prod"<span style={{ color: '#FF655A', fontWeight: 700, opacity: fix ? 1 : 0 }}>,</span></div>
        <div style={{ color: UI.dim, fontSize: 26, marginTop: 8, opacity: fix ? 1 : 0 }}>1 file changed, 1 insertion(+), 1 deletion(-)</div>
      </div>
    </Shot>
  );
};
const L44: React.FC<SP> = ({ t, d, f0 }) => {
  const bs = beatsIn(f0, f0 + d).map((b) => b - f0);
  const layers = ['FROM golang:1.23-alpine AS build', 'WORKDIR /src', 'COPY go.mod go.sum ./', 'RUN go mod download', 'COPY . .', 'RUN go build -o /api ./cmd/api', 'FROM gcr.io/distroless/static', 'COPY --from=build /api /api', 'COPY config.json /config.json'];
  const a = (k: number) => wf(44, k) - f0;
  const lines: TLine[] = [
    { at: 0, s: [...P(), ['docker build --no-cache -t prod-api .', UI.text]], type: 70 },
    ...layers.map((l, i) => ({ at: (bs[i + 1] ?? 30 + i * 20) - 0, s: [[` => [${i + 1}/9] `, UI.blue], [l, UI.text], [`   ${(0.3 + i * 1.7).toFixed(1)}s`, UI.dim]] as Seg[] })),
    { at: a(6) - 8, s: [...P(), ['docker compose up -d', UI.text]], type: 60 },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [960, 470, 1.0], to: [900, 560, 1.12], ease: E.dolly, tilt: [5, -5, 2, -2] }}>
      <TermWin t={t} lines={lines} size={30} />
    </Shot>
  );
};

// final chorus: escalated
const L45: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0, 1.6, 3.0], [0, 1.45, 0.8], [0, 1.4, -6], [0, 1.4, -6], 42);
  return (
    <>
      <ServerRoom f={f} cam={cam} alarm={1} />
      <Hud t={t} text="prod-01 · SEV-0 · git push --force origin main" />
    </>
  );
};
const L47: React.FC<SP> = ({ t, d }) => {
  const notes: CodeLine[] = [
    [Cm('// DO NOT TOUCH. I don\'t know why this works.')],
    [Cm('// if you change this the cluster dies')],
    [Cm('// TODO: document this (2024)')],
    [K('const'), T(' MAGIC = '), O('37'), T('  '), Cm('// trust me')],
    [Cm('// the logic is in my head')],
    [Cm('// good luck')],
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [900, 380, 1.25], to: [960, 440, 1.08], ease: E.dolly, tilt: [-3, -6, -1, -2] }}>
      <Editor x={80} y={50} w={1760} h={900} t={t} files={GO_FILES} active="internal/handlers.go" tabs={['handlers.go']}>
        <Code t={t} lines={notes} reveal={notes.map((_, i) => i * 12)} size={34} />
      </Editor>
    </Shot>
  );
};
const L46: React.FC<SP> = (p) => <L22 {...p} again />;
const L48: React.FC<SP> = (p) => <L24 {...p} sev0 />;
const L49: React.FC<SP> = (p) => <L25 {...p} line={49} fail />;
const L50: React.FC<SP> = (p) => <L26 {...p} from={4890.17} to={14890.42} />;
const L51: React.FC<SP> = (p) => <L27 {...p} alarm={0.5} clock="05:58 AM" />;
const L52: React.FC<SP> = (p) => <L28 {...p} n={24} />;
const L52b: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [0.7, 0.4, 5.2], [-0.2, 0.2, 4.5], [0, 0, 0], [0, 0, 0], 32);
  return <ClockScene f={f} t={t} cam={cam} from="05:58" to="05:59" at={wf(52, 7) - f0} red={0.6} />;
};
const L53: React.FC<SP> = (p) => <L27 {...p} dawn={0.25} clock="05:59 AM" />;

// outro
const COMMIT_WORDS = ['git', 'commit', '-m', '"final', 'fix', 'for', 'real', 'this', 'time"'];
const L54: React.FC<SP & { push?: boolean }> = ({ t, d, f0, push }) => {
  // the command types itself word by word on the sung frames
  const shown = COMMIT_WORDS.map((w, k) => ({ w, at: wf(54, k) - f0 }));
  let cmd = '';
  shown.forEach(({ w, at }, k) => { if (t >= at - 2) cmd += (k ? ' ' : '') + typed(w, t, at - 2, 70); });
  const lines: TLine[] = [{ at: -10, s: [...P(), [cmd, UI.text]] }];
  if (push) {
    const a = (k: number) => wf(55, k) - f0;
    lines.push({ at: -10, s: '[main 7e5f4a1] final fix for real this time', c: UI.dim });
    lines.push({ at: -10, s: [...P(), [typed('git push', t, a(0) - 4, 24), UI.text]] });
    lines.push({ at: a(1) + 16, s: [['   a1b2c3d..7e5f4a1  ', UI.text], ['main -> main', UI.green]] });
  }
  return (
    <Shot t={t} d={d} cam={{ from: push ? [900, 380, 1.12] : [960, 330, 1.08], to: push ? [900, 370, 1.2] : [960, 330, 1.16], ease: E.dolly }}>
      <TermWin t={t} lines={lines} size={36} />
    </Shot>
  );
};
const L55: React.FC<SP> = (p) => <L54 {...p} push />;
const L56: React.FC<SP & { undo?: number }> = ({ t, d, f0, undo }) => {
  const bs = beatsIn(f0 - 120, f0 + 200).map((b) => b - f0);
  return (
    <Shot t={t} d={d} cam={{ from: [960, 420, 1.06], to: [960, 440, 1.12], ease: E.dolly, tilt: [2, 0, 1, 0] }}>
      <Win x={140} y={70} w={1640} h={820} title="CI · main · prod-api" bg="#0D1117">
        <CIPage t={t} doneAt={[-60, -40, -20, bs[3] ?? 4, bs[4] ?? 20, wf(56, 1) - f0 - 4]} undoLastAt={undo} />
      </Win>
    </Shot>
  );
};
const L57: React.FC<SP> = (p) => <L56 {...p} undo={wf(57, 0) - p.f0 - 2} />;
const L57b: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [1.0, 1.32, 1.5], [0.85, 1.28, 1.25], [-0.25, 1.1, -0.05], [-0.25, 1.1, -0.05], 36);
  return (
    <>
      <Room f={f} cam={cam} screen={['$ git push', '   main -> main', 'build passing ✓', '', '!deploy: CPU 100%']} screen2={['htop', '!CPU [||||||||||||||||100%]']} dawn={0.5} />
      <Hud t={t} text="06:04 AM · arch-rig" />
    </>
  );
};
const L58: React.FC<SP> = ({ t, d, f0 }) => (
  <Shot t={t} d={d} cam={{ from: [960, 330, 1.0], to: [960, 300, 1.1], ease: E.dolly, tilt: [3, -5, 1, -2] }}>
    <Win x={80} y={50} w={1760} h={760} title="htop · prod-01">
      <Htop t={t} sweepAt={wf(58, 3) - f0 - 4} />
    </Win>
  </Shot>
);
const L59: React.FC<SP> = ({ t, d }) => {
  const lines: TLine[] = [
    { at: -10, s: [...P(), ['git checkout -b hotfix/for-real-v2', UI.text]], type: 40 },
    { at: 70, s: [["Switched to a new branch '", UI.dim], ['hotfix/for-real-v2', UI.green], ["'", UI.dim]] },
    { at: 110, s: [...P(), ['vim internal/handlers.go', UI.text]], type: 40 },
  ];
  return (
    <Shot t={t} d={d} cam={{ from: [940, 330, 1.3], to: [960, 350, 1.38], ease: E.dolly, tilt: [0, -6, 0, -4] }}>
      <TermWin t={t} lines={lines} size={40} />
    </Shot>
  );
};
const Outro: React.FC<SP> = ({ t, d, f0 }) => {
  const f = f0 + t;
  const cam = roomCam(t, d, [-0.35, 1.25, 1.3], [1.6, 1.85, 3.4], [0.0, 1.15, 0], [0.3, 1.25, -0.4], 38, E.cam);
  const credits = prog(t, 170, 220, E.out);
  const dawn = mix(0.6, 1, prog(t, 0, d, E.smooth));
  return (
    <>
      <Room f={f} cam={cam} screen={['$ git checkout -b hotfix/for-real-v2', "Switched to a new branch 'hotfix/for-real-v2'", '$ vim internal/handlers.go']} screen2={['// TODO: sleep', '', '// one more.']} dawn={dawn} />
      <Hud t={t} text="06:12 AM · sunrise · still awake" />
      <div style={{ ...abs(0, 0, 1920, 1080), background: `rgba(5,6,8,${0.55 * credits})` }} />
      <div style={{ ...abs(0, 330, 1920), textAlign: 'center', opacity: credits, transform: `translateY(${(1 - credits) * 16}px)` }}>
        <div style={{ font: `700 150px ${sans}`, letterSpacing: '-0.05em', color: '#fff', lineHeight: 0.95 }}>It works on<br />my machine<span style={{ color: '#FF655A' }}>,</span></div>
        <div style={{ font: `500 34px ${sans}`, color: '#D9DEE7', marginTop: 50, opacity: prog(t, 230, 270, E.out) }}>Lyrics by Gemini · Soundtrack by Suno · Video by Claude (Cinetic skill)</div>
        <div style={{ font: `500 26px ${mono}`, color: UI.dim, marginTop: 22, opacity: prog(t, 270, 310, E.out) }}>every frame is code · made for muhammedh@arch-rig</div>
      </div>
    </>
  );
};

// ── the list ────────────────────────────────────────────────────────────────────────────────
const at = (i: number, k = 0, lead = 6) => (k === 0 ? CUT[i] : wf(i, k) - lead);
export const SHOTS: ShotDef[] = [
  { at: 0, name: 'intro-room', C: Intro, ly: 'none' },
  { at: at(0), name: 'L0 terminal :8080', C: L0 },
  { at: at(0, 2), name: 'L0 green CI', C: L0b },
  { at: at(1), name: 'L1 git push', C: L1 },
  { at: at(2), name: 'L2 enter key 3D', C: L2 },
  { at: at(3), name: 'L3 localhost', C: L3 },
  { at: at(4), name: 'L4 deploy', C: L4 },
  { at: at(5), name: 'L5 clock 2AM', C: L5 },
  { at: at(5, 2), name: 'L5 swarm', C: L5b },
  { at: at(6), name: 'L6 GPU', C: L6 },
  { at: at(7), name: 'L7 main.go', C: L7 },
  { at: at(8), name: 'L8 load test', C: L8 },
  { at: at(9), name: 'L9 App.tsx', C: L9 },
  { at: at(10), name: 'L10 useEffect', C: L10 },
  { at: at(10, 4), name: 'L10 profiler', C: L10b },
  { at: at(11), name: 'L11 console', C: L11 },
  { at: at(12), name: 'L12 console flood', C: L12 },
  { at: at(13), name: 'L13 procly', C: L13 },
  { at: at(14), name: 'L14 drop table', C: L14 },
  { at: at(15), name: 'L15 any', C: L15 },
  { at: at(16), name: 'L16 readme', C: L16 },
  { at: at(17), name: 'L17 PR rewrite', C: L17 },
  { at: at(18), name: 'L18 tabs', C: L18 },
  { at: at(19), name: 'L19 staging myth', C: L19 },
  { at: at(20), name: 'L20 merge', C: L20 },
  { at: at(20, 8), name: 'L20 pipeline', C: L20b },
  { at: at(21), name: 'L21 push force', C: L21 },
  { at: at(22), name: 'L22 friday', C: L22 },
  { at: at(23), name: 'L23 docs 404', C: L23 },
  { at: at(24), name: 'L24 incident', C: L24 },
  { at: at(25), name: 'L25 rollback', C: L25 },
  { at: at(26), name: 'L26 billing', C: L26 },
  { at: at(27), name: 'L27 room 4AM', C: L27 },
  { at: at(28), name: 'L28 git graph', C: L28 },
  { at: at(29), name: 'L29 clock', C: L29 },
  { at: at(30), name: 'L30 phone', C: L30 },
  { at: at(31), name: 'L31 client DM', C: L31 },
  { at: at(32), name: 'L32 cloudflare reply', C: L32 },
  { at: at(32, 6), name: 'L32 status page', C: L32b },
  { at: at(33), name: 'L33 ssh root', C: L33 },
  { at: at(34), name: 'L34 .env leak', C: L34 },
  { at: at(35), name: 'L35 rewrite history', C: L35 },
  { at: at(36), name: 'L36 CORS', C: L36 },
  { at: at(37), name: 'L37 wildcard', C: L37 },
  { at: at(38), name: 'L38 domains', C: L38 },
  { at: at(39), name: 'L39 motivation', C: L39 },
  { at: at(40), name: 'L40 graveyard', C: L40 },
  { at: at(41), name: 'L41 AKKUMA grave', C: L41 },
  { at: CUT[42] - 50, name: 'L42 missing comma', C: L42 },
  { at: at(43), name: 'L43 six hours', C: L43 },
  { at: at(44), name: 'L44 docker build', C: L44 },
  { at: at(45), name: 'L45 server room', C: L45 },
  { at: at(46), name: 'L46 friday again', C: L46 },
  { at: at(47), name: 'L47 no docs', C: L47 },
  { at: at(48), name: 'L48 SEV-0', C: L48 },
  { at: at(49), name: 'L49 no rollback', C: L49 },
  { at: at(50), name: 'L50 billing x3', C: L50 },
  { at: at(51), name: 'L51 room 6AM', C: L51 },
  { at: at(52), name: 'L52 git graph deep', C: L52 },
  { at: at(52, 7), name: 'L52 clock 5:59', C: L52b },
  { at: at(53), name: 'L53 room dawn', C: L53 },
  { at: at(54), name: 'L54 final commit', C: L54 },
  { at: at(55), name: 'L55 push', C: L55 },
  { at: at(56), name: 'L56 build passing', C: L56 },
  { at: at(57), name: 'L57 wait', C: L57 },
  { at: wf(57, 0) + 110, name: 'L57 room', C: L57b, ly: 'none' },
  { at: at(58), name: 'L58 htop', C: L58 },
  { at: at(59), name: 'L59 hotfix v2', C: L59 },
  { at: at(60), name: 'outro sunrise', C: Outro },
];
