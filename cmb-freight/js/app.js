/* Colombo Freight: ties the page to the 3D port, the load planner, the globe and the message to the desk. */
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const flight = $('.flight'), top = $('.top'), chapters = $$('.ch'), rail = $$('.rail a'), root = document.documentElement;

/* ---------- where the page is, as one number ---------- */
let marks = []; const measure = () => { marks = chapters.map(c => [c.offsetTop + flight.offsetTop, c.offsetHeight]); };
const where = () => { const y = scrollY; let u = 0; marks.forEach(([t, h], i) => { if (y >= t) u = i + clamp((y - t) / h, 0, 1); }); return u; };
const settle = u => { const i = Math.round(u - .3); return i <= 0 ? 0 : Math.min(7, i) + (i > 3 ? .4 : .45); };
const was = {}, put = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v); } };      // touch the page only when something changed
function dress(u) {
  const out = scrollY > marks.at(-1)[0] + marks.at(-1)[1] - 90, hero = u < .5; put('hero', hero, v => { top.classList.toggle('hero', v); top.classList.toggle('solid', !v); });
  chapters.forEach((c, i) => { const o = Math.round((i ? clamp((u - i + (i < 5 ? 0 : .06)) / .1, 0, 1) * clamp((i + (i < 4 ? .67 : .7) - u) / .1, 0, 1) : clamp((.34 - u) / .14, 0, 1)) * 100) / 100; put(i, o, v => { c.firstElementChild.style.opacity = v; c.classList.toggle('hush', v < .4); }); });
  put('now', u < .8 ? -1 : Math.min(3, Math.floor(u + .15) - 1), v => rail.forEach((a, i) => i === v ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); return out;
}
measure(); dress(where());

/* ---------- the flight ---------- */
const ahead = [];      // the planner and the globe, started early once the flight is ready and the page is at rest
const canvas = $('.stage canvas'), box = $('.stage'), seen = $('.stills'), small = innerWidth < 800;
/* a photograph of every chapter: shown while its scene is still being prepared, and all the way where 3D does not run */
const shots = [], NAMES = ['hero', 'ocean', 'air', 'land', 'consolidation', 'mcc', 'transshipment', 'customs'];
function shot(i) {
  if (shots[i]) return shots[i]; const v = new URL(import.meta.url).search, p = document.createElement('picture');
  p.innerHTML = `<source media="(max-aspect-ratio: 95/100)" srcset="img/tall-${NAMES[i]}.webp${v}"><img src="img/still-${NAMES[i]}.webp${v}" alt="" decoding="async" fetchpriority="high">`; $('.stills').append(p); const done = () => { p.done = true; before(); }; p.lastElementChild.decode().then(done, done); return shots[i] = p;      // shown only when it has fully arrived
}
const which = u => u < .8 ? 0 : Math.min(7, Math.floor(u + .15)), cover = i => put('cover', i, () => { if (i > 0) shot(i).offsetWidth;      // 0 is the opening, whose picture is part of the page
  shots.forEach((m, k) => m.lastElementChild.classList.toggle('on', k === i)); });
let early = true; const before = () => { if (!early) return; const u = where(), i = which(u); dress(u); if (!i || shot(i).done) cover(i); };
addEventListener('scroll', before, { passive: true }); before();
const stills = () => { early = false; root.classList.remove('live', 'hold'); root.classList.add('stilled'); for (let i = 1; i < 8; i++) shot(i); const go = () => { const u = where(); dress(u); cover(which(u)); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { measure(); go(); }); go(); };
(async () => {
  let w; try { if (new URLSearchParams(location.search).has('flat')) throw 0; const m = await import('./world.js'); w = await m.build(canvas, { low: small, still: calm }); } catch (e) { if (e) console.warn('3D is not available here, showing pictures instead.', e.message); return stills(); }
  /* quality steps, best first: [sharpness, effects]. The page times itself, starts on the best step this device can hold, and steps down if it slips. The picture itself stays sharp: the mirror in the sea and the shadow detail give way first. */
  const lock = new URLSearchParams(location.search).get('fx'), most = Math.min(devicePixelRatio, 2), steps = [[2, 3], [2, 2], [1.75, 2], [1.5, 2], [1.5, 1]].map(([d, q]) => [Math.min(d, most), q]).filter(([d, q], i, a) => i === a.length - 1 || !(a[i + 1][0] === d && a[i + 1][1] === q)).filter(([, q]) => lock !== null ? q === Math.max(1, Math.min(3, +lock)) : !small || q < 3);
  let step = 0, dpr = steps[0][0], W = 0, H = 0, V = 0, low = 0, u = calm ? settle(where()) : where(), drawn = -1, away = 0; /* the canvas has the height of the screen without the browser's bars, so it never changes size while they slide; V is the part that can be seen right now */
  const fit = () => { measure(); if (away > 1) return; low = seen.clientHeight; if (box.clientWidth === W && box.clientHeight === H) return; W = box.clientWidth; H = box.clientHeight; V = low; w.size(W, H, dpr, V); drawn = -1; }, set = i => { step = Math.min(steps.length - 1, i); dpr = steps[step][0]; w.tier = steps[step][1]; w.size(W, H, dpr, V); drawn = -1; root.dataset.fx = w.tier; }; fit(); set(0); let warming = true; const pump = () => { if (warming) { w.work(12); requestAnimationFrame(pump); } }; pump(); try { await w.warm(); } catch (e) { console.warn('3D is not available here, showing pictures instead.', e.message); return stills(); } finally { warming = false; } let gone = false; canvas.addEventListener('webglcontextlost', () => { gone = true; stills(); }); const rest = () => new Promise(f => requestAnimationFrame(f));
  if (!calm && lock === null) { set(steps.length - 1); await rest(); if (w.clock(.3) > 70) { gone = true; return stills(); } set(0); }      // no real graphics chip: pictures are the smoother choice
  if (!calm && lock === null) for (let k = 0; k < 4 && step < steps.length - 1; k++) { await rest(); const ms = w.clock(.3); if (ms < 11) break; set(step + (ms > 26 ? 2 : 1)); }
  const eye = new ResizeObserver(fit); eye.observe(box); eye.observe(seen);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !calm) { w.mouse.x = e.clientX / innerWidth * 2 - 1; w.mouse.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  const gaps = []; let last = performance.now(), t = 0, line = scrollY, moved = 0, held = -1e4, spare = 0;
  const loop = now => {
    if (gone) return; requestAnimationFrame(loop); const gap = now - last, dt = Math.min(.1, gap / 1000), to = where(), hold = root.classList.contains('hold'); last = now; dress(to); if (scrollY !== line) { line = scrollY; moved = now; }
    const past = scrollY - marks.at(-1)[0] - marks.at(-1)[1]; if (past > innerHeight) { if (away <= 1 && (away += dt) > 1) w.sleep(); return; }
    if (away) { const slept = away > 1; away = 0; if (slept) { W = 0; fit(); u = calm ? settle(to) : to; if (w.has(u)) w.frame(u, t); } }
    if (past > 0) { if (w.work(4)) drawn = -1; return; } t += dt; if (V !== low) { V = calm || Math.abs(low - V) < .5 ? low : V + (low - V) * (1 - Math.exp(-dt * 12)); w.see(V); drawn = -1; }
    if (calm) { u = settle(to); if (u === drawn) return; } else u += (to - u) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - u) > 1.6 && !calm) u = to - Math.sign(to - u) * 1.6; if (Math.abs(to - u) < 1e-4) u = to;
    /* a scene that is not ready yet: its photograph stands in, and the time goes into getting it ready */
    if (!w.has(u) || hold && !w.has(to)) { u = to; w.ask(u); const i = Math.max(1, which(u)); if (shot(i).done) cover(i); else if (!hold) return; if (!hold) { root.classList.add('hold'); held = now; } if (now - held > 450) w.work(10); return; }
    if (!w.busy && ahead.length && now - moved > 500 && ++spare % 100 === 0) ahead.shift()();
    const more = w.work(now - moved > 200 ? 6 : 2.5); if (!calm && u === drawn && w.quiet(u) && !more && !hold) return; w.frame(u, t); drawn = u;
    if (hold) { root.classList.remove('hold'); held = now; } else if (now - held > 1000) cover(-1);
    if (w.busy) { if (now - moved > 400 && ++spare % 20 === 0) for (const i of [1, 2, 3, 4]) if (!shots[i] && !w.has(i + .3)) { shot(i); break; } return; }      // fetch the stand-ins one by one while there is time
    if (!calm && lock === null && gap < 250) { gaps.push(gap); if (gaps.length === 48) { const mid = gaps.sort((a, b) => a - b)[24]; gaps.length = 0; if (mid > 21 && step < steps.length - 1) set(step + (mid > 40 ? 2 : 1)); } }
  };
  early = false; u = calm ? settle(where()) : where(); if (w.has(u)) w.frame(u, 0); else root.classList.add('hold'); root.classList.add('live'); requestAnimationFrame(loop);
})();
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => { const el = $(a.getAttribute('href')); if (!el) return; root.classList.remove('menu'); $('.burger').setAttribute('aria-expanded', 'false'); if (el.classList.contains('ch') && el.id !== 'hero') { e.preventDefault(); measure(); const i = chapters.indexOf(el); scrollTo({ top: marks[i][0] + marks[i][1] * .16, behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); el.tabIndex = -1; el.focus({ preventScroll: true }); } });
$('.burger').addEventListener('click', e => { const o = root.classList.toggle('menu'); e.currentTarget.setAttribute('aria-expanded', String(o)); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu')) { root.classList.remove('menu'); $('.burger').setAttribute('aria-expanded', 'false'); $('.burger').focus(); } });

/* ---------- planner and globe wake up when they come near ---------- */
const near = (el, go) => { let done = false; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) start(); }, { rootMargin: '900px' }), start = () => { if (!done) { done = true; o.disconnect(); go(); } }; o.observe(el); ahead.push(start); };
const planner = import('./planner.js').then(m => { const p = m.setup($('.load'), calm); near($('.bay'), p.show); return p; });
import('./globe.js').then(m => { const g = m.setup($('.net'), calm); near($('.globe'), g.show); $('#useport').addEventListener('click', () => { const r = g.now(); form.to.value = r.place; form.mode.value = r.by === 'air' ? 'Air' : 'Sea'; write(); }); });

/* ---------- the message ---------- */
const form = $('#ask'), err = $('.err', form), slip = $('.slip pre');
const text = () => { const v = k => form[k].value.trim(), d = v('date'); return [`Hello Colombo Freight, I would like a quote.`, '', `By: ${form.mode.value}`, `From: ${v('from') || '...'}`, `To: ${v('to') || '...'}`, `Cargo: ${v('cargo') || '...'}`, !d ? null : `Ready on: ${new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, '', v('name') || '...'].filter(x => x !== null).join('\n'); };
const write = () => { slip.textContent = text(); }; form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); write(); }); write();
for (const a of $$('[data-mode]')) a.addEventListener('click', () => { form.mode.value = a.dataset.mode; write(); });
$('#useload').addEventListener('click', async () => { form.cargo.value = (await planner).words(); write(); });
form.addEventListener('submit', e => { e.preventDefault(); const miss = [['from', 'where it starts'], ['to', 'where it goes'], ['cargo', 'what it is'], ['name', 'your name']].filter(([k]) => { const bad = !form[k].value.trim(); form[k].toggleAttribute('aria-invalid', false); if (bad) form[k].setAttribute('aria-invalid', 'true'); return bad; });
  err.textContent = miss.length ? `Please add ${miss.map(m => m[1]).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : ''; if (miss.length) return form[miss[0][0]].focus(); const m = encodeURIComponent(text());
  if (e.submitter?.value === 'mail') location.href = `mailto:info@cmb-freight.com?subject=${encodeURIComponent(`Quote: ${form.from.value} to ${form.to.value}`)}&body=${m}`; else open(`https://wa.me/94706909070?text=${m}`, '_blank', 'noopener'); });
