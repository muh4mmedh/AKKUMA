/* Colombo Freight: ties the page to the 3D port, the load planner, the globe and the message to the desk. */
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const flight = $('.flight'), top = $('.top'), chapters = $$('.ch'), rail = $$('.rail a'), root = document.documentElement;

/* ---------- where the page is, as one number ---------- */
let marks = []; const measure = () => { marks = chapters.map(c => [c.offsetTop + flight.offsetTop, c.offsetHeight]); };
const where = () => { const y = scrollY; let u = 0; marks.forEach(([t, h], i) => { if (y >= t) u = i + clamp((y - t) / h, 0, 1); }); return u; };
const TONE = u => u > .8 && u < 1.86 || u > 2.985 && u < 3.86 ? 'white' : 'ink', settle = u => { const i = Math.round(u - .3); return i <= 0 ? 0 : Math.min(7, i) + (i > 3 ? .4 : .45); };
function dress(u) {
  const out = scrollY > marks.at(-1)[0] + marks.at(-1)[1] - 90, tone = TONE(u); flight.dataset.tone = tone; top.dataset.tone = out ? 'ink' : tone; top.classList.toggle('hero', u < .5); top.classList.toggle('solid', out);
  chapters.forEach((c, i) => { const o = i ? clamp((u - i + .06) / .1, 0, 1) * clamp((i + .7 - u) / .1, 0, 1) : clamp((.5 - u) / .15, 0, 1); c.firstElementChild.style.opacity = o; c.classList.toggle('hush', o < .4); });
  const now = u < .8 ? -1 : Math.min(3, Math.floor(u + .15) - 1); rail.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); return out;
}
measure(); dress(where());

/* ---------- the flight ---------- */
const canvas = $('.stage canvas'), box = $('.stage'), small = innerWidth < 800;
const stills = () => { root.classList.add('stilled'); const w = $('.stills'), n = ['hero', 'ocean', 'air', 'land', 'consolidation', 'mcc', 'transshipment', 'customs']; w.innerHTML = n.map(x => `<img src="img/still-${x}.webp" alt="" loading="lazy">`).join(''); const go = () => { const u = where(); dress(u); const i = Math.min(7, Math.round(u - .2)); [...w.children].forEach((m, k) => m.classList.toggle('on', k === Math.max(0, i))); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { measure(); go(); }); go(); };
(async () => {
  let w; try { if (new URLSearchParams(location.search).has('flat')) throw 0; const m = await import('./world.js'); w = await m.build(canvas, { low: small, still: calm }); } catch (e) { if (e) console.warn('3D is not available here, showing pictures instead.', e.message); return stills(); }
  let dpr = Math.min(devicePixelRatio, small ? 1.75 : 2), slow = 0, W = 0, H = 0, u = calm ? settle(where()) : where(), drawn = -1; const fit = () => { measure(); W = box.clientWidth; H = box.clientHeight; w.size(W, H, dpr); drawn = -1; }; fit(); new ResizeObserver(fit).observe(box);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !calm) { w.mouse.x = e.clientX / innerWidth * 2 - 1; w.mouse.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  let last = performance.now(), t = 0; const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); const gap = now - last; last = now; const to = where(), out = dress(to); if (out && scrollY > marks.at(-1)[0] + marks.at(-1)[1]) return; t += dt;
    if (calm) { u = settle(to); if (u === drawn) return; } else u += (to - u) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - u) > 1.6 && !calm) u = to - Math.sign(to - u) * 1.6;
    w.frame(u, t); drawn = u; if (!document.hidden && !calm) { slow = gap > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr * .8); slow = 0; w.size(W, H, dpr); } } }; w.frame(u, 0); root.classList.add('live'); requestAnimationFrame(loop);
})();
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => { const el = $(a.getAttribute('href')); if (!el) return; root.classList.remove('menu'); $('.burger').setAttribute('aria-expanded', 'false'); if (el.classList.contains('ch') && el.id !== 'hero') { e.preventDefault(); measure(); const i = chapters.indexOf(el); scrollTo({ top: marks[i][0] + marks[i][1] * .16, behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); el.tabIndex = -1; el.focus({ preventScroll: true }); } });
$('.burger').addEventListener('click', e => { const o = root.classList.toggle('menu'); e.currentTarget.setAttribute('aria-expanded', String(o)); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu')) { root.classList.remove('menu'); $('.burger').setAttribute('aria-expanded', 'false'); $('.burger').focus(); } });

/* ---------- planner and globe wake up when they come near ---------- */
const near = (el, go) => new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: '900px' }).observe(el);
const planner = import('./planner.js').then(m => { const p = m.setup($('.load'), calm); near($('.bay'), p.show); return p; });
import('./globe.js').then(m => { const g = m.setup($('.net'), calm); near($('.globe'), g.show); $('#useport').addEventListener('click', () => { const r = g.now(); form.to.value = r.place; form.mode.value = r.by === 'air' ? 'Air' : 'Sea'; write(); }); });

/* ---------- the message ---------- */
const form = $('#ask'), err = $('.err', form), slip = $('.slip pre');
const text = () => { const v = k => form[k].value.trim(), d = v('date'); return [`Hello Colombo Freight, I would like a quote.`, '', `By: ${form.mode.value}`, `From: ${v('from') || '...'}`, `To: ${v('to') || '...'}`, `Cargo: ${v('cargo') || '...'}`, d && `Ready on: ${new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, '', v('name') || '...'].filter(x => x !== '' || true).filter(x => x !== false && x !== null && !(x === d && !d)).join('\n'); };
const write = () => { slip.textContent = text(); }; form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); write(); }); write();
for (const a of $$('[data-mode]')) a.addEventListener('click', () => { form.mode.value = a.dataset.mode; write(); });
$('#useload').addEventListener('click', async () => { form.cargo.value = (await planner).words(); write(); });
form.addEventListener('submit', e => { e.preventDefault(); const miss = [['from', 'where it starts'], ['to', 'where it goes'], ['cargo', 'what it is'], ['name', 'your name']].filter(([k]) => { const bad = !form[k].value.trim(); form[k].toggleAttribute('aria-invalid', false); if (bad) form[k].setAttribute('aria-invalid', 'true'); return bad; });
  err.textContent = miss.length ? `Please add ${miss.map(m => m[1]).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : ''; if (miss.length) return form[miss[0][0]].focus(); const m = encodeURIComponent(text());
  if (e.submitter?.value === 'mail') location.href = `mailto:info@cmb-freight.com?subject=${encodeURIComponent(`Quote: ${form.from.value} to ${form.to.value}`)}&body=${m}`; else open(`https://wa.me/94706909070?text=${m}`, '_blank', 'noopener'); });
