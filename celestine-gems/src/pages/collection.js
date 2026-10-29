import '../style.css';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initCardTilt, initPage, initReveals, initSplitHeadings, reducedMotion } from '../common.js';
import { stones } from '../stones.js';
import { stoneCard } from '../stoneCard.js';

gsap.registerPlugin(Flip, ScrollTrigger);

initPage();

const grid = document.querySelector('[data-grid]');
const countEl = document.querySelector('[data-count]');
const emptyEl = document.querySelector('[data-empty]');
const resetBtn = document.querySelector('[data-reset]');
const sortEl = document.querySelector('[data-sort]');
const shapeEl = document.querySelector('[data-filter-select="shape"]');
const availableEl = document.querySelector('[data-available]');

const unique = (key) => [...new Set(stones.map((s) => s[key]))];
const state = { family: '', treatment: '', shape: '', sort: 'featured', available: false };

// Chips
for (const key of ['family', 'treatment']) {
  const wrap = document.querySelector(`[data-filter="${key}"]`);
  wrap.innerHTML = ['', ...unique(key)]
    .map((v) => `<button type="button" class="chip" data-value="${v}" aria-pressed="false">${v || 'All'}</button>`)
    .join('');
  wrap.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state[key] = chip.dataset.value;
    update();
  });
}
shapeEl.addEventListener('change', () => ((state.shape = shapeEl.value), update()));
sortEl.addEventListener('change', () => ((state.sort = sortEl.value), update()));
availableEl.addEventListener('change', () => ((state.available = availableEl.checked), update()));
resetBtn.addEventListener('click', () => {
  Object.assign(state, { family: '', treatment: '', shape: '', available: false });
  update();
});

// Render every card once; filtering only shows/hides and reorders them so Flip can animate.
grid.innerHTML = stones.map(stoneCard).join('');
const cards = new Map([...grid.children].map((el, i) => [stones[i].slug, el]));
initCardTilt([...cards.values()]);

const sorters = {
  featured: (a, b) => Number(b.featured) - Number(a.featured) || (a.status === 'sold') - (b.status === 'sold'),
  'carat-desc': (a, b) => b.carat - a.carat,
  'carat-asc': (a, b) => a.carat - b.carat,
  name: (a, b) => a.name.localeCompare(b.name),
};

function readUrl() {
  const p = new URLSearchParams(location.search);
  state.family = p.get('colour') || '';
  state.treatment = p.get('treatment') || '';
  state.shape = p.get('cut') || '';
  state.sort = sorters[p.get('sort')] ? p.get('sort') : 'featured';
  state.available = p.get('available') === '1';
}

function writeUrl() {
  const p = new URLSearchParams();
  if (state.family) p.set('colour', state.family);
  if (state.treatment) p.set('treatment', state.treatment);
  if (state.shape) p.set('cut', state.shape);
  if (state.sort !== 'featured') p.set('sort', state.sort);
  if (state.available) p.set('available', '1');
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

function update({ animate = true } = {}) {
  document.querySelectorAll('[data-filter]').forEach((wrap) => {
    wrap.querySelectorAll('.chip').forEach((chip) => {
      const on = chip.dataset.value === state[wrap.dataset.filter];
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on);
    });
  });
  shapeEl.value = state.shape;
  sortEl.value = state.sort;
  availableEl.checked = state.available;

  const visible = stones
    .filter(
      (s) =>
        (!state.family || s.family === state.family) &&
        (!state.treatment || s.treatment === state.treatment) &&
        (!state.shape || s.shape === state.shape) &&
        (!state.available || s.status === 'available'),
    )
    .sort(sorters[state.sort]);

  const flipState = animate && !reducedMotion ? Flip.getState([...cards.values()]) : null;

  const shown = new Set(visible.map((s) => s.slug));
  visible.forEach((s) => grid.appendChild(cards.get(s.slug)));
  for (const [slug, el] of cards) el.hidden = !shown.has(slug);

  countEl.textContent = visible.length;
  emptyEl.hidden = visible.length > 0;
  resetBtn.hidden = !(state.family || state.treatment || state.shape || state.available);
  writeUrl();

  if (flipState) {
    Flip.from(flipState, {
      duration: 0.7,
      ease: 'expo.inOut',
      stagger: 0.02,
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'expo.out' }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.9, duration: 0.4 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }
}

readUrl();
update({ animate: false });

initSplitHeadings();
initReveals();
if (!reducedMotion) {
  gsap.from('.filters', { autoAlpha: 0, y: 30, duration: 1, delay: 0.3, ease: 'expo.out' });
  gsap.from(grid.querySelectorAll('.stone:not([hidden])'), {
    autoAlpha: 0,
    y: 60,
    duration: 1.1,
    stagger: 0.07,
    delay: 0.4,
    ease: 'expo.out',
    clearProps: 'transform,opacity,visibility',
  });
}
