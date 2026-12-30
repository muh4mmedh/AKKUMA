/* Loads boxes into a container: biggest first, against the far wall, never floating, never on top of something that must not carry weight.
   Metres and kilograms. x runs along the container, y is up, z across. */
export const BOXES = { 20: { name: '20 ft', L: 5.9, W: 2.35, H: 2.39, kg: 28000 }, 40: { name: '40 ft', L: 12.03, W: 2.35, H: 2.39, kg: 26500 }, '40hc': { name: '40 ft high cube', L: 12.03, W: 2.35, H: 2.69, kg: 26300 } };
export const volume = p => p.l * p.w * p.h;
const EPS = 1e-6, hit = (a, b) => a.x < b.x + b.l - EPS && b.x < a.x + a.l - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS && a.z < b.z + b.w - EPS && b.z < a.z + a.w - EPS;
const share = (a, b) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.z + a.w, b.z + b.w) - Math.max(a.z, b.z));

export function pack(pieces, box) {
  const list = [...pieces].sort((a, b) => (a.top === false) - (b.top === false) ? (a.top === false ? -1 : 1) : b.l * b.w - a.l * a.w || b.h - a.h), done = [], left = []; let spots = [[0, 0, 0]], kg = 0; const full = new Set();
  for (const p of list) {
    const key = `${p.l},${p.w},${p.h}`; let best = null;
    if (!full.has(key) && kg + p.kg <= box.kg) for (const [x, y, z] of spots) for (const [l, w] of p.l === p.w ? [[p.l, p.w]] : [[p.l, p.w], [p.w, p.l]]) {
      const q = { ...p, x, y, z, l, w }; if (x + l > box.L + EPS || y + p.h > box.H + EPS || z + w > box.W + EPS) continue; const score = x * 100 + y * 10 + z + (x + l) * 4; if (best && score >= best.s) continue;
      if (done.some(d => hit(q, d))) continue; if (y > EPS) { let s = 0, ok = true; for (const d of done) if (Math.abs(d.y + d.h - y) < 1e-4) { const a = share(q, d); if (a > EPS && d.top === false) { ok = false; break; } s += a; } if (!ok || s < l * w * .7) continue; }
      best = { q, s: score };
    }
    if (!best) { if (!full.has(key)) full.add(key); left.push(p); continue; }
    const q = best.q; done.push(q); kg += p.kg; spots = spots.filter(s => !(s[0] === q.x && s[1] === q.y && s[2] === q.z)); for (const s of [[q.x + q.l, q.y, q.z], [q.x, q.y + q.h, q.z], [q.x, q.y, q.z + q.w], [q.x + q.l, 0, 0]]) if (s[0] < box.L - .05 && s[1] < box.H - .05 && s[2] < box.W - .05 && !spots.some(t => t.every((v, i) => Math.abs(v - s[i]) < 1e-4))) spots.push(s);
  }
  return { placed: done, left, kg };
}
/* The smallest container that takes everything; if none does, the largest with what is left over. */
export function choose(pieces) { let r; for (const id of ['20', '40', '40hc']) { r = { id, ...pack(pieces, BOXES[id]) }; if (!r.left.length) return r; } return r; }
/* Below this it is usually cheaper to share a container and pay by volume. */
export const SHARE = 13;
