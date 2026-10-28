import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Where the 3D stone sits while each section is in view (world units, camera at z=7).
const GEM_PRESETS = {
  desktop: {
    hero: { x: 1.75, y: -0.05, scale: 1, tilt: 0.45, glow: 1 },
    intro: { x: 2.9, y: -1.15, scale: 0.5, tilt: 1.1, glow: 0.45 },
    treatment: { x: 0, y: -0.15, scale: 0.88, tilt: 0.35, glow: 1 },
    journey: { x: 3.0, y: -1.8, scale: 0.34, tilt: 0.9, glow: 0.6 },
    stones: { x: 0, y: 3.9, scale: 0.4, tilt: 1.4, glow: 0.2 },
    trust: { x: 2.6, y: 0.5, scale: 0.75, tilt: 0.6, glow: 0.65 },
    contact: { x: 0.15, y: -0.1, scale: 1.3, tilt: 0.5, glow: 0.85 },
  },
  mobile: {
    hero: { x: 0, y: 1.05, scale: 0.6, tilt: 0.45, glow: 1 },
    intro: { x: 0.6, y: -1.6, scale: 0.32, tilt: 1.1, glow: 0.4 },
    treatment: { x: 0, y: 0.45, scale: 0.55, tilt: 0.35, glow: 1 },
    journey: { x: 0.55, y: -1.85, scale: 0.28, tilt: 0.9, glow: 0.5 },
    stones: { x: 0, y: 3.9, scale: 0.3, tilt: 1.4, glow: 0.2 },
    trust: { x: 0.6, y: -1.75, scale: 0.32, tilt: 0.6, glow: 0.5 },
    contact: { x: 0.55, y: 1.45, scale: 0.32, tilt: 0.5, glow: 0.6 },
  },
};

const isFinePointer = () => window.matchMedia('(pointer: fine)').matches;
const smoothstep = (t) => t * t * (3 - 2 * t);

export function initMotion({ gemState, reducedMotion }) {
  document.documentElement.classList.toggle('reduced-motion', reducedMotion);

  // ── Smooth scroll ──────────────────────────────────────────
  let lenis = null;
  if (!reducedMotion) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop(); // released after the preloader
  }

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6 });
      else target.scrollIntoView();
    });
  });

  initNav();

  if (reducedMotion) {
    initGemChoreography(gemState, { pins: [] });
    gemState.scale = GEM_PRESETS.desktop.hero.scale;
    return { playIntro() {} };
  }

  // Pinned sections first, so later triggers measure positions with pin spacing included.
  const treatmentPin = initTreatment(gemState);
  const journeyPin = initJourney();

  initSplitHeadings();
  initScrubText();
  initReveals();
  initStones();
  initMarquee();
  initCursor();
  initMagnetic();

  const choreography = initGemChoreography(gemState, { pins: [treatmentPin, journeyPin] });

  return {
    playIntro() {
      lenis?.start();
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.to(choreography.intro, { v: 1, duration: 2.4, ease: 'expo.out' }, 0)
        .from('.hero__title .line > *', { yPercent: 115, rotate: 3, duration: 1.4, stagger: 0.12 }, 0.15)
        .from('.hero__eyebrow', { autoAlpha: 0, y: 20, duration: 1 }, 0.3)
        .from('.hero__lead', { autoAlpha: 0, y: 30, duration: 1.2 }, 0.45)
        .from('.hero__ctas > *', { autoAlpha: 0, y: 30, duration: 1.1, stagger: 0.1 }, 0.55)
        .from('.hero__meta > *', { autoAlpha: 0, y: 12, duration: 0.8, stagger: 0.05 }, 0.8)
        .from('.nav', { autoAlpha: 0, y: -30, duration: 1.2 }, 0.2)
        .from('.scroll-cue', { autoAlpha: 0, duration: 1 }, 1.1);
      ScrollTrigger.refresh();
    },
  };
}

// ── 3D stone choreography ────────────────────────────────────
function initGemChoreography(gemState, { pins }) {
  const intro = { v: pins.length ? 0 : 1 };
  const marks = [];

  document.querySelectorAll('[data-gem]').forEach((el) => {
    const name = el.dataset.gem;
    const st = ScrollTrigger.create({ trigger: el, start: name === 'hero' ? 'top top' : 'top 55%' });
    marks.push({ name, pos: () => st.start });
    // Hold the pose for the whole length of a pinned section.
    const pin = pins.find((p) => p && p.trigger === el);
    if (pin) marks.push({ name, pos: () => pin.end });
  });

  let lastY = window.scrollY;
  const keys = ['x', 'y', 'scale', 'tilt', 'glow'];

  gsap.ticker.add(() => {
    const presets = window.innerWidth < 768 ? GEM_PRESETS.mobile : GEM_PRESETS.desktop;
    const y = window.scrollY;
    const sorted = marks.map((m) => ({ name: m.name, at: m.pos() })).sort((a, b) => a.at - b.at);

    let from = sorted[0];
    let to = sorted[0];
    let t = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      if (y >= sorted[i].at) {
        from = sorted[i];
        to = sorted[i + 1];
        t = gsap.utils.clamp(0, 1, (y - from.at) / Math.max(1, to.at - from.at));
      }
    }
    const a = presets[from.name];
    const b = presets[to.name];
    const k = smoothstep(t);
    for (const key of keys) gemState[key] = a[key] + (b[key] - a[key]) * k;
    gemState.scale *= intro.v;

    const delta = y - lastY;
    lastY = y;
    gemState.spinBoost = gsap.utils.clamp(-6, 6, delta * 0.12);
  });

  return { intro };
}

// ── Heated vs unheated (pinned) ──────────────────────────────
function initTreatment(gemState) {
  const section = document.querySelector('.treatment');
  const unheated = section.querySelector('.treatment__panel--unheated');
  const heated = section.querySelector('.treatment__panel--heated');

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: '+=200%',
      pin: true,
      scrub: 1,
      onUpdate: (self) => {
        gemState.colorMix = gsap.utils.clamp(0, 1, (self.progress - 0.35) / 0.3);
      },
    },
  });

  const mobile = window.innerWidth < 768;
  const dim = mobile ? 0 : 0.28;
  tl.fromTo(unheated, { autoAlpha: 0, x: mobile ? 0 : -60, y: mobile ? 40 : 0 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.2 }, 0)
    .to('.treatment__bar i', { scaleX: 1, duration: 0.7 }, 0.15)
    .to(unheated, { autoAlpha: dim, '--active': 0, duration: 0.15 }, 0.42);
  if (mobile) {
    tl.fromTo(heated, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, '--active': 1, duration: 0.15 }, 0.47);
  } else {
    tl.fromTo(heated, { autoAlpha: 0, x: 60 }, { autoAlpha: dim, x: 0, duration: 0.2 }, 0.05)
      .to(heated, { autoAlpha: 1, '--active': 1, duration: 0.15 }, 0.42);
  }
  tl.to({}, { duration: 0.25 });

  return tl.scrollTrigger;
}

// ── Mine to market (pinned horizontal) ───────────────────────
function initJourney() {
  const section = document.querySelector('.journey');
  const track = section.querySelector('.journey__track');
  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + parseFloat(getComputedStyle(track).paddingLeft));

  const tween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance() + window.innerHeight * 0.3}`,
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => gsap.set('.journey__progress i', { scaleX: self.progress }),
    },
  });

  track.querySelectorAll('.step').forEach((step) => {
    gsap.from(step.querySelectorAll('.step__icon, h3, p'), {
      y: 50,
      autoAlpha: 0,
      stagger: 0.08,
      ease: 'power3.out',
      scrollTrigger: { trigger: step, containerAnimation: tween, start: 'left 85%', end: 'left 45%', scrub: 1 },
    });
    gsap.fromTo(
      step.querySelector('.step__num'),
      { xPercent: 40 },
      { xPercent: -40, ease: 'none', scrollTrigger: { trigger: step, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } },
    );
  });

  return tween.scrollTrigger;
}

// ── Text ─────────────────────────────────────────────────────
function initSplitHeadings() {
  document.querySelectorAll('[data-split]').forEach((el) => {
    const split = SplitText.create(el, { type: 'words', mask: 'words' });
    gsap.from(split.words, {
      yPercent: 115,
      duration: 1.2,
      stagger: 0.06,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
}

function initScrubText() {
  document.querySelectorAll('[data-scrub-text]').forEach((el) => {
    const split = SplitText.create(el, { type: 'words' });
    gsap.fromTo(
      split.words,
      { opacity: 0.12 },
      {
        opacity: 1,
        stagger: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: true },
      },
    );
  });
}

function initReveals() {
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.1, ease: 'expo.out' }),
  });
  gsap.set('[data-reveal]', { autoAlpha: 0, y: 40 });
}

// ── Stones ───────────────────────────────────────────────────
function initStones() {
  const cards = gsap.utils.toArray('.stone');
  gsap.set(cards, { autoAlpha: 0, y: 80 });
  ScrollTrigger.batch(cards, {
    start: 'top 90%',
    once: true,
    onEnter: (els) =>
      gsap.to(els, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.12, ease: 'expo.out', clearProps: 'transform' }),
  });

  cards.forEach((card) => {
    const art = card.querySelector('.gem-art');
    if (art) {
      gsap.to(art, {
        yPercent: -10,
        rotate: 8,
        ease: 'none',
        scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }
    if (!isFinePointer()) return;
    const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      rx((0.5 - py) * 12);
      ry((px - 0.5) * 12);
      card.style.setProperty('--mx', `${px * 100}%`);
      card.style.setProperty('--my', `${py * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      rx(0);
      ry(0);
    });
  });
}

// ── Marquee that reacts to scroll direction & speed ──────────
function initMarquee() {
  const loop = gsap.to('.marquee__track', { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
  let direction = 1;
  ScrollTrigger.create({
    trigger: '.marquee',
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => {
      direction = self.direction;
      const speed = 1 + Math.min(Math.abs(self.getVelocity()) / 300, 6);
      gsap.to(loop, { timeScale: direction * speed, duration: 0.2, overwrite: true });
      gsap.to(loop, { timeScale: direction, duration: 1.2, delay: 0.2, ease: 'power2.out' });
    },
  });
  gsap.fromTo('.marquee', { rotate: -2 }, { rotate: 1.5, ease: 'none', scrollTrigger: { trigger: '.marquee', scrub: true } });
}

// ── Nav ──────────────────────────────────────────────────────
function initNav() {
  const nav = document.querySelector('.nav');
  let last = 0;
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > 300 && y > last);
      last = y;
    },
  });
}

// ── Cursor & magnetic buttons (desktop only) ─────────────────
function initCursor() {
  if (!isFinePointer()) return;
  const cursor = document.querySelector('.cursor');
  cursor.classList.add('is-on');
  const x = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
  const y = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => {
    x(e.clientX);
    y(e.clientY);
  });
  document.addEventListener('pointerover', (e) => {
    cursor.classList.toggle('is-hover', !!e.target.closest('a, button, .stone, select, input, textarea'));
  });
}

function initMagnetic() {
  if (!isFinePointer()) return;
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.3);
      y((e.clientY - r.top - r.height / 2) * 0.3);
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
    });
  });
}
