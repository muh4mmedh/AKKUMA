// The music video's 2D scenes: each one a real-looking tool or page, animated on the shot-local
// frame `t` (60 fps). Data is specific and consistent across shots (prod-api, PR #402, prod-01).
import React from 'react';
import { BEATS } from '../../song';
import { clamp, E, lmix, mix, prog } from '../../lib/anim';
import { abs, appear, caretOn, sans, mono, Seg, Segs, typed, UI } from './kit';

const beatsIn = (a: number, b: number) => BEATS.filter((x) => x >= a && x < b);

// ── Pages inside the browser ────────────────────────────────────────────────────────────────
export const AppPage: React.FC<{ t: number; broken?: number }> = ({ t, broken = 0 }) => {
  const cards = [['Requests / s', '48,210'], ['p99 latency', '0.38 ms'], ['Error rate', '0.00%'], ['Uptime', '99.99%']];
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#F6F8FA', fontFamily: sans }}>
      <div style={{ ...abs(0, 0, 2000, 70), background: '#0F1218' }}>
        <div style={{ ...abs(40, 18), font: `700 28px ${sans}`, color: '#fff' }}>prod-api <span style={{ color: UI.green, fontSize: 20 }}>● all systems go</span></div>
      </div>
      {broken < 1 && cards.map(([k, v], i) => (
        <div key={k} style={{ ...abs(40 + i * 420, 110, 390, 170), background: '#fff', borderRadius: 16, border: '1px solid #D0D7DE', opacity: 1 - broken, ...appear(t, 6 + i * 5) }}>
          <div style={{ ...abs(28, 26), font: `500 22px ${sans}`, color: '#57606A' }}>{k}</div>
          <div style={{ ...abs(28, 70), font: `700 54px ${sans}`, color: '#1F2328' }}>{v}</div>
        </div>
      ))}
      {broken < 1 && (
        <svg style={{ ...abs(40, 320, 1640, 300), opacity: 1 - broken }} viewBox="0 0 1640 300">
          <rect width="1640" height="300" rx="16" fill="#fff" stroke="#D0D7DE" />
          <path d={Array.from({ length: 82 }, (_, i) => `${i ? 'L' : 'M'}${20 + i * 20} ${200 - 60 * Math.sin(i / 6) - 30 * Math.sin(i / 2.3) * 0.4}`).join(' ')} fill="none" stroke={UI.green} strokeWidth="4" strokeDasharray="2400" strokeDashoffset={2400 * (1 - prog(t, 10, 60, E.out))} />
        </svg>
      )}
      {broken > 0 && <div style={{ ...abs(0, 70, 2000, 1100), background: '#FFFFFF', opacity: broken }} />}
    </div>
  );
};

export const DocsPage: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff' }}>
    <div style={{ ...abs(0, 160), width: 1700, textAlign: 'center', font: `700 220px ${sans}`, color: '#1F2328', ...appear(t, 4, 14, 20) }}>404</div>
    <div style={{ ...abs(0, 430), width: 1700, textAlign: 'center', font: `500 40px ${mono}`, color: '#57606A', ...appear(t, 14) }}>docs/how-it-works.md</div>
    <div style={{ ...abs(0, 500), width: 1700, textAlign: 'center', font: `500 32px ${sans}`, color: '#8C959F', ...appear(t, 22) }}>This file does not exist. It never did.</div>
  </div>
);

export const ReadmePage: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const badges: [string, string, string][] = [['build', 'passing', '#2DA44E'], ['coverage', '100%', '#2DA44E'], ['uptime', '99.999%', '#2DA44E'], ['go', '1.23', '#0969DA'], ['license', 'MIT', '#0969DA'], ['architecture', 'enterprise', '#8250DF'], ['tests', 'trust me', '#6E7781'], ['vibes', 'immaculate', '#BF8700']];
  const bs = beatsIn(t0, t0 + 400).map((b) => b - t0);
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', padding: 60 }}>
      <div style={{ font: `700 64px ${sans}`, color: '#1F2328' }}>prod-api</div>
      <div style={{ font: `500 30px ${sans}`, color: '#57606A', margin: '10px 0 34px' }}>Enterprise-grade. Blazingly fast. Production ready (on my machine).</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, width: 1500 }}>
        {badges.map(([l, r, c], i) => (
          <div key={l} style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', font: `600 26px ${sans}`, ...appear(t, bs[i] ?? i * 20, 8, 8) }}>
            <span style={{ background: '#555', color: '#fff', padding: '8px 16px' }}>{l}</span>
            <span style={{ background: c, color: '#fff', padding: '8px 16px' }}>{r}</span>
          </div>
        ))}
      </div>
      <div style={{ font: `600 38px ${sans}`, color: '#1F2328', marginTop: 50 }}>Quick start</div>
      <div style={{ font: `500 30px ${mono}`, background: '#F6F8FA', padding: 24, borderRadius: 10, marginTop: 14, width: 900, color: '#1F2328' }}>go run ./cmd/api   # works on my machine</div>
    </div>
  );
};

export const PRPage: React.FC<{ t: number; rewroteAt: number; mergeAt?: number; stats?: boolean }> = ({ t, rewroteAt, mergeAt, stats = true }) => {
  const rw = prog(t, rewroteAt, rewroteAt + 40, E.out);
  const p = prog(t, rewroteAt, rewroteAt + 120, E.out);
  const merged = mergeAt !== undefined && t >= mergeAt;
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', padding: '50px 70px', fontFamily: sans }}>
      <div style={{ font: `600 54px ${sans}`, color: '#1F2328' }}>
        {rw < 0.5 ? 'fix: typo in auth middleware' : 'refactor!: rewrite the entire core'} <span style={{ color: '#8C959F', fontWeight: 400 }}>#402</span>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', margin: '22px 0 34px' }}>
        <span style={{ background: merged ? '#8250DF' : '#1F883D', color: '#fff', borderRadius: 30, padding: '8px 22px', font: `600 26px ${sans}` }}>{merged ? 'Merged' : 'Open'}</span>
        <span style={{ font: `500 28px ${sans}`, color: '#57606A' }}>muhammedh wants to merge 1 commit into <span style={{ fontFamily: mono, background: '#DDF4FF', padding: '2px 10px', borderRadius: 6 }}>main</span></span>
      </div>
      {stats && (
        <div style={{ display: 'flex', gap: 40, alignItems: 'baseline', font: `700 84px ${mono}` }}>
          <span style={{ color: '#1A7F37' }}>+{Math.round(mix(3, 14820, p)).toLocaleString('en-US')}</span>
          <span style={{ color: '#CF222E' }}>−{Math.round(mix(1, 9410, p)).toLocaleString('en-US')}</span>
          <span style={{ font: `500 32px ${sans}`, color: '#57606A' }}>{Math.round(mix(1, 214, p))} files changed</span>
        </div>
      )}
      {mergeAt !== undefined && (
        <div style={{ marginTop: 60, border: '1px solid #D0D7DE', borderRadius: 14, padding: 36, width: 1300 }}>
          <div style={{ font: `600 32px ${sans}`, color: merged ? '#8250DF' : '#9A6700' }}>{merged ? 'Pull request successfully merged and closed' : '3 checks skipped · 0 approvals · "LGTM" (me)'}</div>
          <div style={{ marginTop: 26, display: 'inline-block', background: merged ? '#8250DF' : '#1F883D', color: '#fff', borderRadius: 12, padding: '22px 44px', font: `700 40px ${sans}`, transform: `scale(${1 - 0.04 * clamp(1 - Math.abs(t - mergeAt) / 6)})` }}>
            {merged ? '✓ Merged' : 'Merge pull request'}
          </div>
        </div>
      )}
    </div>
  );
};

export const TabsPage: React.FC<{ t: number }> = ({ t }) => {
  const ram = mix(9.2, 58.4, prog(t, 0, 200, E.linear));
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', padding: 60, fontFamily: sans }}>
      <div style={{ font: `500 30px ${sans}`, color: '#6A737C' }}>Questions › javascript › undefined</div>
      <div style={{ font: `600 52px ${sans}`, color: '#0C0D0E', margin: '18px 0' }}>Why is my variable undefined even though I literally just defined it?</div>
      <div style={{ font: `500 28px ${sans}`, color: '#6A737C' }}>Asked 11 years ago · Modified today · Viewed 2.1m times</div>
      <div style={{ marginTop: 40, font: `500 32px ${sans}`, color: '#232629', width: 1500, lineHeight: 1.5 }}>Closed as duplicate of “Why is my variable undefined”, which is closed as a duplicate of this question.</div>
      <div style={{ position: 'absolute', right: 80, top: 60, width: 420, border: '1px solid #ddd', borderRadius: 12, padding: 24 }}>
        <div style={{ font: `600 24px ${sans}`, color: '#555' }}>Chrome memory</div>
        <div style={{ font: `700 54px ${mono}`, color: ram > 50 ? '#CF222E' : '#1F2328' }}>{ram.toFixed(1)} GB</div>
        <div style={{ height: 14, background: '#eee', borderRadius: 7, marginTop: 10 }}><div style={{ width: `${(ram / 64) * 100}%`, height: 14, background: ram > 50 ? '#CF222E' : '#BF8700', borderRadius: 7 }} /></div>
      </div>
    </div>
  );
};

export const CIPage: React.FC<{ t: number; doneAt: number[]; names?: string[]; undoLastAt?: number; title?: string }> = ({ t, doneAt, names = ['lint', 'typecheck', 'unit  48/48', 'integration', 'build', 'deploy'], undoLastAt, title = 'CI · main · prod-api' }) => (
  <div style={{ ...abs(0, 0, 2000, 1200), background: '#0D1117', padding: 60, fontFamily: sans }}>
    <div style={{ font: `600 40px ${sans}`, color: UI.text, marginBottom: 30 }}>{title}</div>
    {names.map((n, i) => {
      const done = t >= doneAt[i] && !(undoLastAt !== undefined && i === names.length - 1 && t >= undoLastAt);
      const running = !done && (i === 0 || t >= doneAt[i - 1]);
      const p = prog(t, doneAt[i], doneAt[i] + 8, E.out);
      return (
        <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 24, height: 86, borderBottom: `1px solid ${UI.border}` }}>
          <svg width="44" height="44" viewBox="-22 -22 44 44">
            {done ? (
              <g transform={`scale(${mix(0.6, 1, p)})`}><circle r="19" fill={UI.green} /><path d="M-9 0 L-3 7 L10 -7" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
            ) : running ? (
              <circle r="16" fill="none" stroke={UI.yellow} strokeWidth="4" strokeDasharray="70 30" transform={`rotate(${t * 7.5})`} />
            ) : (
              <circle r="16" fill="none" stroke={UI.faint} strokeWidth="3" />
            )}
          </svg>
          <span style={{ font: `500 34px ${mono}`, color: done ? UI.text : UI.dim }}>{n}</span>
          <span style={{ marginLeft: 'auto', font: `500 26px ${mono}`, color: UI.dim }}>{done ? `${(3 + i * 7) % 40}s` : running ? 'running…' : 'queued'}</span>
        </div>
      );
    })}
  </div>
);

export const CalendarPage: React.FC<{ t: number; again?: boolean }> = ({ t, again }) => {
  const days = ['Mon 12', 'Tue 13', 'Wed 14', 'Thu 15', 'Fri 16'];
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', fontFamily: sans }}>
      <div style={{ ...abs(50, 30), font: `700 50px ${sans}`, color: '#1F2328' }}>October 2026</div>
      {days.map((d, i) => (
        <div key={d} style={{ ...abs(150 + i * 330, 120, 320, 900), borderLeft: '1px solid #E1E4E8' }}>
          <div style={{ font: `600 30px ${sans}`, color: i === 4 ? '#CF222E' : '#57606A', padding: 14 }}>{d}</div>
        </div>
      ))}
      {[9, 11, 13, 15, 17].map((h, i) => <div key={h} style={{ ...abs(60, 200 + i * 120), font: `500 24px ${sans}`, color: '#8C959F' }}>{h > 12 ? h - 12 : h} {h >= 12 ? 'PM' : 'AM'}</div>)}
      {[[0, 230, 'Standup'], [1, 350, 'Sprint planning'], [2, 230, 'Standup'], [3, 470, '1:1']].map(([d, y, n], i) => (
        <div key={i} style={{ ...abs(160 + (d as number) * 330, y as number, 300, 70), background: '#DDF4FF', borderRadius: 10, font: `500 24px ${sans}`, color: '#0969DA', padding: 14 }}>{n}</div>
      ))}
      <div style={{ ...abs(160 + 4 * 330, 680, 300, 140), background: '#FFEBE9', border: '3px solid #CF222E', borderRadius: 12, padding: 16, ...appear(t, 14, 12, 30) }}>
        <div style={{ font: `700 28px ${sans}`, color: '#CF222E' }}>4:59 PM</div>
        <div style={{ font: `700 32px ${sans}`, color: '#1F2328' }}>Deploy to prod{again ? ' (again)' : ''}</div>
        <div style={{ font: `500 22px ${sans}`, color: '#57606A' }}>Rollback plan: none</div>
      </div>
    </div>
  );
};

/** Error-rate panel + pod list: the cluster going down. */
export const IncidentPage: React.FC<{ t: number; sev0?: boolean }> = ({ t, sev0 }) => {
  const p = prog(t, 10, 90, E.in);
  const pods = 12, dead = Math.floor(mix(0, 12, prog(t, 20, 150, E.linear)));
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#111217', fontFamily: sans }}>
      <div style={{ ...abs(40, 24), font: `600 34px ${sans}`, color: UI.text }}>prod-api · error rate {sev0 ? '· SEV-0' : '· SEV-1'}</div>
      <svg style={abs(40, 90, 1100, 520)} viewBox="0 0 1100 520">
        <rect width="1100" height="520" rx="10" fill="#181B1F" />
        {[1, 2, 3, 4].map((i) => <line key={i} x1="0" x2="1100" y1={i * 104} y2={i * 104} stroke="#2A2D33" />)}
        <path d={Array.from({ length: 56 }, (_, i) => { const x = i * 20; const k = i / 55; const y = k < 0.6 ? 470 - Math.sin(i) * 4 : 470 - (k - 0.6) / 0.4 * 430 * p; return `${i ? 'L' : 'M'}${x} ${y}`; }).join(' ')} fill="none" stroke={UI.red} strokeWidth="5" />
        <text x="1080" y="60" textAnchor="end" fill={UI.red} fontFamily="JetBrains Mono Variable" fontWeight="700" fontSize="56">{(mix(0.0, sev0 ? 100 : 98.2, p)).toFixed(1)}%</text>
      </svg>
      <div style={{ ...abs(1180, 90, 680, 900) }}>
        <div style={{ font: `500 24px ${mono}`, color: UI.dim, marginBottom: 10 }}>$ kubectl get pods -n prod</div>
        {Array.from({ length: pods }, (_, i) => (
          <div key={i} style={{ font: `500 24px ${mono}`, color: i < dead ? UI.red : UI.green, height: 40 }}>
            prod-api-7f9c{i.toString(16)}  {i < dead ? 'CrashLoopBackOff' : 'Running        '}  {i < dead ? `${3 + (i * 7) % 11}` : '0'}
          </div>
        ))}
      </div>
    </div>
  );
};

export const BillingPage: React.FC<{ t: number; from: number; to: number }> = ({ t, from, to }) => {
  const p = prog(t, 0, 220, E.in);
  const v = mix(from, to, p);
  const bars = 24;
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', fontFamily: sans }}>
      <div style={{ ...abs(50, 30), font: `600 34px ${sans}`, color: '#16191F' }}>Billing · Cost explorer · October</div>
      <div style={{ ...abs(50, 90), font: `700 120px ${mono}`, color: v > 9000 ? '#D13212' : '#16191F' }}>${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
      <div style={{ ...abs(50, 240), font: `600 28px ${sans}`, color: '#D13212', ...appear(t, 30) }}>⚠ Cost anomaly: Lambda recursion (prod-api-hotfix)</div>
      {Array.from({ length: bars }, (_, i) => {
        const h = i < bars - 4 ? 40 + (i % 5) * 8 : 40 + (i - bars + 5) * 120 * p;
        return <div key={i} style={{ ...abs(60 + i * 70, 980 - h, 50, h), background: i >= bars - 4 ? '#D13212' : '#0073BB', borderRadius: 4 }} />;
      })}
    </div>
  );
};

export const DomainsPage: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const rows: [string, string][] = [['shipfast.dev', '$12.98'], ['aiforpets.io', '$39.98'], ['todo-but-ai.app', '$31.04']];
  const bs = beatsIn(t0, t0 + 400).map((b) => b - t0);
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', padding: 60, fontFamily: sans }}>
      <div style={{ font: `700 50px ${sans}`, color: '#1F2328', marginBottom: 30 }}>Your cart</div>
      {rows.map(([d, p], i) => (
        <div key={d} style={{ display: 'flex', alignItems: 'center', height: 110, borderBottom: '1px solid #E1E4E8', ...appear(t, bs[1 + i * 2] ?? i * 40, 10, 12) }}>
          <span style={{ font: `600 46px ${mono}`, color: '#1F2328' }}>{d}</span>
          <span style={{ marginLeft: 'auto', font: `500 38px ${mono}`, color: '#57606A' }}>{p}</span>
          <span style={{ marginLeft: 40, font: `600 30px ${sans}`, color: '#1A7F37' }}>✓ purchased</span>
        </div>
      ))}
      <div style={{ display: 'flex', marginTop: 40, font: `700 44px ${mono}`, ...appear(t, bs[7] ?? 150) }}>
        <span style={{ color: '#1F2328' }}>total $84.00</span>
        <span style={{ marginLeft: 'auto', color: '#CF222E', fontFamily: sans, fontSize: 36 }}>lines of code written: 0</span>
      </div>
    </div>
  );
};

export const ContribPage: React.FC<{ t: number; fadeAt: number }> = ({ t, fadeAt }) => {
  const m = t < fadeAt ? 100 : mix(100, 3, prog(t, fadeAt, fadeAt + 90, E.out));
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#0D1117', padding: 60, fontFamily: sans }}>
      <div style={{ font: `600 40px ${sans}`, color: UI.text }}>muhammedh <span style={{ color: UI.dim, fontWeight: 400 }}>· 1 contribution in the last year</span></div>
      <svg style={{ marginTop: 30 }} width="1640" height="230" viewBox="0 0 1640 230">
        {Array.from({ length: 52 * 7 }, (_, k) => {
          const c = Math.floor(k / 7), r = k % 7;
          const lit = k === 9 || (c < 2 && t > 4 && ((k * 7) % 5 === 0));
          return <rect key={k} x={c * 31} y={r * 31} width="26" height="26" rx="5" fill={lit ? (k === 9 ? '#39D353' : '#0E4429') : '#161B22'} />;
        })}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 30, marginTop: 70 }}>
        <span style={{ font: `500 36px ${mono}`, color: UI.dim }}>motivation</span>
        <div style={{ width: 1100, height: 30, background: '#21262D', borderRadius: 15 }}>
          <div style={{ width: `${m}%`, height: 30, borderRadius: 15, background: m > 50 ? UI.green : m > 20 ? UI.yellow : UI.red }} />
        </div>
        <span style={{ font: `700 44px ${mono}`, color: UI.text }}>{Math.round(m)}%</span>
      </div>
    </div>
  );
};

export const StatusPage: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ ...abs(0, 0, 2000, 1200), background: '#fff', padding: 70, fontFamily: sans }}>
    <div style={{ font: `700 46px ${sans}`, color: '#1F2328' }}>Cloudflare System Status</div>
    <div style={{ marginTop: 40, background: '#2DA44E', color: '#fff', borderRadius: 14, padding: '36px 44px', font: `700 52px ${sans}`, ...appear(t, 4) }}>All Systems Operational</div>
    {['CDN / Cache', 'DNS', 'Workers', 'Dashboard'].map((s, i) => (
      <div key={s} style={{ display: 'flex', height: 90, alignItems: 'center', borderBottom: '1px solid #E1E4E8', font: `500 36px ${sans}`, color: '#1F2328', ...appear(t, 10 + i * 4) }}>
        {s}<span style={{ marginLeft: 'auto', color: '#2DA44E' }}>Operational</span>
      </div>
    ))}
  </div>
);

// ── DevTools ────────────────────────────────────────────────────────────────────────────────
export type ConsoleRow = { at: number; text: string; kind?: 'log' | 'warn' | 'err'; count?: number };
export const DevConsole: React.FC<{ t: number; rows: ConsoleRow[]; maxRows?: number }> = ({ t, rows, maxRows = 11 }) => {
  const vis = rows.filter((r) => t >= r.at).slice(-maxRows);
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#202124', fontFamily: mono }}>
      <div style={{ height: 50, background: '#292A2D', display: 'flex', gap: 40, padding: '0 30px', alignItems: 'center', font: `500 22px ${sans}`, color: '#9AA0A6' }}>
        <span>Elements</span><span style={{ color: '#8AB4F8', borderBottom: '3px solid #8AB4F8', paddingBottom: 8 }}>Console</span><span>Network</span><span>Profiler</span>
      </div>
      {vis.map((r, i) => {
        const c = r.kind === 'err' ? '#F28B82' : r.kind === 'warn' ? '#FDD663' : '#E8EAED';
        const bg = r.kind === 'err' ? 'rgba(242,139,130,0.10)' : r.kind === 'warn' ? 'rgba(253,214,99,0.08)' : undefined;
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', height: 64, padding: '0 30px', borderBottom: '1px solid #3C4043', background: bg, ...appear(t, r.at, 5, 4) }}>
            <span style={{ font: `500 28px ${mono}`, color: c }}>{r.text}</span>
            {r.count && <span style={{ marginLeft: 20, background: '#5F6368', color: '#fff', borderRadius: 14, padding: '2px 12px', font: `600 20px ${mono}` }}>{r.count}</span>}
            <span style={{ marginLeft: 'auto', font: `500 20px ${mono}`, color: '#9AA0A6' }}>App.tsx:{42 + (i * 7) % 30}</span>
          </div>
        );
      })}
    </div>
  );
};

export const Profiler: React.FC<{ t: number }> = ({ t }) => {
  const n = Math.min(9.9e9, Math.exp(t / 14) * 3);
  return (
    <div style={{ ...abs(0, 0, 2000, 1200), background: '#202124' }}>
      <div style={{ ...abs(40, 30), font: `500 30px ${sans}`, color: '#9AA0A6' }}>React Profiler · {'<ItemList />'} renders</div>
      <div style={{ ...abs(40, 80), font: `700 190px ${mono}`, color: mix(0, 1, clamp(t / 200)) > 0.5 ? '#F28B82' : '#FDD663' }}>{Math.floor(n).toLocaleString('en-US')}</div>
      <div style={{ ...abs(40, 330), display: 'flex', gap: 6 }}>
        {Array.from({ length: 90 }, (_, i) => <div key={i} style={{ width: 14, height: 20 + ((i * 37 + Math.floor(t)) % 60) * 2, background: '#FDD663', opacity: i < t / 2 ? 1 : 0.15, alignSelf: 'flex-end' }} />)}
      </div>
      <div style={{ ...abs(40, 520, 1700, 90), background: 'rgba(253,214,99,0.12)', border: '2px solid #FDD663', borderRadius: 12, font: `500 30px ${mono}`, color: '#FDD663', padding: '24px 30px', ...appear(t, 30) }}>
        ⚠ Warning: Maximum update depth exceeded. useEffect(() =&gt; setItems([...items]))
      </div>
    </div>
  );
};

// ── Phone + chat ────────────────────────────────────────────────────────────────────────────
export type Notif = { at: number; app: string; color: string; letter: string; text: string };
export const Phone: React.FC<{ t: number; x: number; y: number; notifs: Notif[]; time?: string }> = ({ t, x, y, notifs, time = '2:41' }) => {
  const shown = notifs.filter((n) => t >= n.at);
  return (
    <div style={{ ...abs(x, y, 560, 1140), borderRadius: 80, background: '#0B0B0D', border: '10px solid #2A2B30', overflow: 'hidden', boxShadow: '0 40px 100px rgba(0,0,0,0.22)' }}>
      <div style={{ ...abs(0, 0, 540, 1120), background: 'linear-gradient(#1B2333, #0E1118)' }} />
      <div style={{ ...abs(190, 18, 160, 44), borderRadius: 22, background: '#000' }} />
      <div style={{ ...abs(0, 130, 540), textAlign: 'center', font: `600 150px ${sans}`, color: '#EDEFF3' }}>{time}</div>
      <div style={{ ...abs(0, 300, 540), textAlign: 'center', font: `500 30px ${sans}`, color: '#B8BECB' }}>Friday, October 16</div>
      {shown.map((n, idx) => {
        let pos = 0;
        for (let j = idx + 1; j < shown.length; j++) pos += prog(t, shown[j].at, shown[j].at + 14, E.out);
        const k = prog(t, n.at, n.at + 14, E.out);
        return (
          <div key={idx} style={{ ...abs(24, 380 + pos * 150 - (1 - k) * 60, 492, 136), opacity: k * clamp(4.5 - pos), borderRadius: 30, background: 'rgba(40,44,54,0.96)' }}>
            <div style={{ ...abs(20, 26, 60, 60), borderRadius: 16, background: n.color, font: `700 34px ${sans}`, color: '#fff', textAlign: 'center', lineHeight: '60px' }}>{n.letter}</div>
            <div style={{ ...abs(98, 22), font: `700 24px ${sans}`, color: '#fff' }}>{n.app}</div>
            <div style={{ ...abs(98, 58, 370), font: `500 24px ${sans}`, color: '#D5D9E2', lineHeight: 1.25 }}>{n.text}</div>
            <div style={{ ...abs(420, 22), font: `500 20px ${sans}`, color: '#9AA1AE' }}>now</div>
          </div>
        );
      })}
    </div>
  );
};

export type Msg = { at: number; from: string; text: string; me?: boolean; type?: boolean };
export const Chat: React.FC<{ t: number; title: string; msgs: Msg[] }> = ({ t, title, msgs }) => (
  <div style={{ ...abs(0, 0, 2000, 1200), background: '#313338', fontFamily: sans }}>
    <div style={{ height: 80, background: '#2B2D31', borderBottom: '1px solid #1F2023', font: `700 32px ${sans}`, color: '#F2F3F5', padding: '22px 40px' }}>@ {title}</div>
    <div style={{ padding: '30px 40px' }}>
      {msgs.filter((m) => t >= m.at).map((m, i) => {
        const txt = m.type ? typed(m.text, t, m.at, 26) : m.text;
        return (
          <div key={i} style={{ display: 'flex', gap: 24, marginBottom: 34, ...appear(t, m.at, 8, 8) }}>
            <div style={{ width: 70, height: 70, borderRadius: 35, background: m.me ? '#5865F2' : '#F0B232', flexShrink: 0, font: `700 32px ${sans}`, color: '#fff', textAlign: 'center', lineHeight: '70px' }}>{m.from[0]}</div>
            <div>
              <div style={{ font: `700 28px ${sans}`, color: m.me ? '#C9CDFB' : '#F0B232' }}>{m.from} <span style={{ font: `500 20px ${sans}`, color: '#949BA4' }}>Today at 2:4{i} AM</span></div>
              <div style={{ font: `500 38px ${sans}`, color: '#DBDEE1', marginTop: 6 }}>{txt}{m.type && txt.length < m.text.length && caretOn(t) ? '▍' : ''}</div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

// ── Terminal-ish visuals ────────────────────────────────────────────────────────────────────
export const Htop: React.FC<{ t: number; sweepAt: number }> = ({ t, sweepAt }) => (
  <div style={{ ...abs(36, 30), fontFamily: mono }}>
    {Array.from({ length: 16 }, (_, i) => {
      const s = sweepAt + i * 1.6;
      const v = mix(0.18 + 0.22 * Math.abs(Math.sin(i * 1.7)), 1, prog(t, s, s + 12, E.out)) - (t < sweepAt ? 0.05 * Math.abs(Math.sin(t / 9 + i)) : 0);
      const col = i % 2, row = Math.floor(i / 2);
      const bar = Math.round(v * 40);
      return (
        <div key={i} style={{ ...abs(col * 860, row * 50), font: `500 28px ${mono}`, whiteSpace: 'pre' }}>
          <span style={{ color: UI.blue }}>{String(i).padStart(2, ' ')}</span>
          <span style={{ color: UI.dim }}>[</span>
          <span style={{ color: v > 0.9 ? UI.red : v > 0.6 ? UI.yellow : UI.green }}>{'|'.repeat(bar)}</span>
          <span>{' '.repeat(40 - bar)}</span>
          <span style={{ color: UI.text }}>{(v * 100).toFixed(1).padStart(5, ' ')}%</span>
          <span style={{ color: UI.dim }}>]</span>
        </div>
      );
    })}
    <div style={{ ...abs(0, 420), font: `500 28px ${mono}`, color: UI.text, whiteSpace: 'pre' }}>Mem[<span style={{ color: UI.red }}>{'|'.repeat(60)}</span>63.9G/64.0G]   Load average: <span style={{ color: UI.red }}>48.21</span> 47.90 39.02</div>
    <div style={{ ...abs(0, 480), font: `500 28px ${mono}`, color: UI.red, opacity: t > sweepAt + 40 && caretOn(t) ? 1 : 0.0 }}>⚠ prod-api: memory leak detected (heap 61.2 GB)</div>
  </div>
);

export const GitGraph: React.FC<{ t: number; t0: number; n?: number }> = ({ t, t0, n = 10 }) => {
  const bs = beatsIn(t0, t0 + 2000).map((b) => b - t0);
  const count = Math.min(n, 1 + bs.filter((b) => b <= t).length);
  const msgs = ['wip', 'fix', 'fix fix', 'actually fix', 'revert fix', 'revert revert', 'ok now', 'pls', 'final', 'final2'];
  return (
    <div style={{ ...abs(60, 40), fontFamily: mono }}>
      {Array.from({ length: count }, (_, i) => {
        const k = prog(t, bs[i - 1] ?? 0, (bs[i - 1] ?? 0) + 10, E.out);
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', height: 66, opacity: i === 0 ? 1 : k }}>
            <span style={{ font: `700 34px ${mono}`, color: UI.green, width: 60 }}>*</span>
            <span style={{ font: `600 30px ${mono}`, color: UI.yellow, width: 190 }}>{(0x9c8d7e6 + i * 104729).toString(16).slice(0, 7)}</span>
            {i === count - 1 && <span style={{ font: `600 28px ${mono}`, color: UI.blue, marginRight: 16 }}>(HEAD -&gt; main)</span>}
            <span style={{ font: `500 30px ${mono}`, color: UI.text }}>{msgs[(count - 1 - i) % msgs.length]}</span>
          </div>
        );
      }).reverse()}
      <div style={{ font: `600 34px ${mono}`, color: UI.dim, marginTop: 24 }}>Your branch is ahead of 'origin/main' by <span style={{ color: UI.red }}>{count}</span> commit{count > 1 ? 's' : ''}.</div>
    </div>
  );
};

/** docker swarm visualizer: four api containers come up on four beats. */
export const Swarm: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => {
  const bs = beatsIn(t0, t0 + 600).map((b) => b - t0);
  return (
    <div style={{ ...abs(0, 0, 1920, 1080) }}>
      <div style={{ ...abs(160, 120), font: `500 34px ${mono}`, color: UI.dim }}>$ docker compose up --scale api=4</div>
      {Array.from({ length: 4 }, (_, i) => {
        const on = t >= (bs[i + 1] ?? i * 30);
        const k = prog(t, bs[i + 1] ?? i * 30, (bs[i + 1] ?? i * 30) + 14, E.out);
        return (
          <div key={i} style={{ ...abs(160 + i * 410, 260, 380, 300), borderRadius: 24, background: on ? 'rgba(36,150,237,0.14)' : 'rgba(255,255,255,0.03)', border: `2px solid ${on ? '#2496ED' : UI.border}`, transform: `scale(${mix(0.94, 1, k)})` }}>
            <div style={{ ...abs(40, 40), font: `700 50px ${mono}`, color: on ? UI.text : UI.dim }}>api-{i + 1}</div>
            <div style={{ ...abs(40, 120), font: `500 30px ${mono}`, color: on ? UI.green : UI.dim }}>{on ? '● running' : '○ starting'}</div>
            <div style={{ ...abs(40, 180), font: `500 26px ${mono}`, color: UI.dim }}>:{8080 + i}</div>
            <div style={{ ...abs(40, 225, 300, 10), borderRadius: 5, background: UI.border }}><div style={{ width: `${on ? 30 + i * 13 : 0}%`, height: 10, borderRadius: 5, background: '#2496ED' }} /></div>
          </div>
        );
      })}
    </div>
  );
};

export const lerpN = lmix;
export type { Seg };
export { Segs };
