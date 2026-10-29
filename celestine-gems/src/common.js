// Behaviour shared by every page: smooth scroll, nav, cursor, page transitions,
// reveals, contact links and the Netlify inquiry form.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { site } from './config.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isFinePointer = () => window.matchMedia('(pointer: fine)').matches;

// ── Contact links ────────────────────────────────────────────
export const instagramUrl = `https://instagram.com/${site.instagram}`;
const instagramDm = `https://ig.me/m/${site.instagram}`;

export function whatsappUrl(message = `Hi ${site.brand}, I'm interested in your gemstones.`) {
  if (!site.whatsappNumber) return instagramDm;
  return `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function wireContactLinks(root = document) {
  root.querySelectorAll('[data-whatsapp]').forEach((a) => {
    a.href = whatsappUrl(a.dataset.whatsapp || undefined);
    a.target = '_blank';
    a.rel = 'noopener';
  });
  root.querySelectorAll('[data-instagram]').forEach((a) => (a.href = instagramUrl));
  root.querySelectorAll('[data-facebook]').forEach((a) => (a.href = site.facebookUrl));
  root.querySelectorAll('[data-email]').forEach((a) => {
    if (site.email) a.href = `mailto:${site.email}`;
    else a.remove();
  });
  root.querySelectorAll('[data-email-label]').forEach((el) => (el.textContent = site.email));
  root.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
}

// ── Inquiry form (Netlify Forms, AJAX) ───────────────────────
export function initInquiryForms() {
  document.querySelectorAll('form[name="inquiry"]').forEach((form) => {
    const status = form.querySelector('.inquiry__status');
    const button = form.querySelector('[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      button.disabled = true;
      status.textContent = 'Sending…';
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        if (!res.ok) throw new Error(res.statusText);
        form.reset();
        form.classList.add('is-sent');
        status.textContent = 'Thank you — we will reply within one business day.';
      } catch {
        const data = Object.fromEntries(new FormData(form));
        const text = `Hi ${site.brand}, I'm ${data.name}. ${data.stone ? `Stone: ${data.stone}. ` : ''}${data.message}`;
        status.innerHTML = `Couldn't send right now. <a href="${whatsappUrl(text)}" target="_blank" rel="noopener">Send it on WhatsApp instead →</a>`;
      } finally {
        button.disabled = false;
      }
    });
  });
}

// ── Smooth scroll ────────────────────────────────────────────
let lenis = null;
export const getLenis = () => lenis;

export function initSmoothScroll() {
  if (!reducedMotion) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // In-page anchors ("#faq", or "/#faq" while already on the home page) scroll smoothly.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = document.querySelector(url.hash);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView();
  });

  // Arriving from another page with a hash: wait for layout, then scroll.
  if (location.hash) {
    window.addEventListener('load', () => {
      const target = document.querySelector(location.hash);
      if (target) setTimeout(() => (lenis ? lenis.scrollTo(target, { immediate: true }) : target.scrollIntoView()), 300);
    });
  }
  return lenis;
}

// ── Page transitions ─────────────────────────────────────────
export function initPageTransitions() {
  const curtain = document.querySelector('.curtain');
  if (!curtain) return;

  if (document.documentElement.classList.contains('is-arriving')) {
    gsap.fromTo(
      curtain,
      { yPercent: 0 },
      {
        yPercent: -100,
        duration: 1,
        delay: 0.15,
        ease: 'expo.inOut',
        onComplete: () => document.documentElement.classList.remove('is-arriving'),
      },
    );
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    e.preventDefault();
    try {
      sessionStorage.setItem('cg-transition', '1');
    } catch {}
    if (reducedMotion) {
      location.href = url.href;
      return;
    }
    gsap.fromTo(curtain, { yPercent: 100 }, { yPercent: 0, duration: 0.7, ease: 'expo.inOut', onComplete: () => (location.href = url.href) });
  });

  // Back/forward cache: never come back to a covered page.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) gsap.set(curtain, { yPercent: 100 });
  });
}

// ── Nav ──────────────────────────────────────────────────────
export function initNav() {
  const nav = document.querySelector('.nav');
  let last = 0;
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > 300 && y > last && !document.body.classList.contains('menu-open'));
      last = y;
    },
  });
  nav.classList.toggle('is-scrolled', window.scrollY > 40);

  const path = location.pathname.replace(/\/$/, '') || '/';
  nav.querySelectorAll('[data-nav]').forEach((a) => {
    const active = a.dataset.nav === path || (a.dataset.nav === '/collection' && path.startsWith('/stones'));
    a.classList.toggle('is-active', active);
  });

  const toggle = nav.querySelector('.nav__toggle');
  toggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', open);
    open ? lenis?.stop() : lenis?.start();
  });
  nav.querySelectorAll('.nav__links a').forEach((a) =>
    a.addEventListener('click', () => {
      document.body.classList.remove('menu-open');
      toggle?.setAttribute('aria-expanded', 'false');
      lenis?.start();
    }),
  );
}

// ── Cursor & magnetic buttons (desktop only) ─────────────────
export function initCursor() {
  if (!isFinePointer() || reducedMotion) return;
  const cursor = document.querySelector('.cursor');
  if (!cursor) return;
  cursor.classList.add('is-on');
  const x = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
  const y = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => {
    x(e.clientX);
    y(e.clientY);
  });
  document.addEventListener('pointerover', (e) => {
    cursor.classList.toggle('is-hover', !!e.target.closest('a, button, .stone, select, input, textarea, summary'));
  });
}

export function initMagnetic(root = document) {
  if (!isFinePointer() || reducedMotion) return;
  root.querySelectorAll('[data-magnetic]').forEach((el) => {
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

// ── Text & reveals ───────────────────────────────────────────
export function initSplitHeadings(root = document) {
  if (reducedMotion) return;
  root.querySelectorAll('[data-split]').forEach((el) => {
    const split = SplitText.create(el, { type: 'words', mask: 'words' });
    gsap.from(split.words, {
      yPercent: 115,
      duration: 1.2,
      stagger: 0.06,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });
}

export function initReveals(root = document) {
  if (reducedMotion) return;
  const els = root.querySelectorAll('[data-reveal]');
  gsap.set(els, { autoAlpha: 0, y: 40 });
  ScrollTrigger.batch(els, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.1, ease: 'expo.out' }),
  });
}

// ── Stone cards: 3D tilt + spotlight ─────────────────────────
export function initCardTilt(cards) {
  if (!isFinePointer() || reducedMotion) return;
  cards.forEach((card) => {
    if (card.dataset.tilt) return;
    card.dataset.tilt = '1';
    const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      rx((0.5 - py) * 10);
      ry((px - 0.5) * 10);
      card.style.setProperty('--mx', `${px * 100}%`);
      card.style.setProperty('--my', `${py * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      rx(0);
      ry(0);
    });
  });
}

// ── FAQ accordion with animated height ───────────────────────
export function initFaq(root = document) {
  root.querySelectorAll('.faq details').forEach((item) => {
    const summary = item.querySelector('summary');
    const body = item.querySelector('.faq__answer');
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      if (item.open) {
        gsap.to(body, {
          height: 0,
          duration: 0.5,
          ease: 'expo.inOut',
          onComplete: () => {
            item.open = false;
            ScrollTrigger.refresh();
          },
        });
      } else {
        item.open = true;
        gsap.fromTo(body, { height: 0 }, { height: 'auto', duration: 0.6, ease: 'expo.out', onComplete: () => ScrollTrigger.refresh() });
      }
    });
  });
}

/** Everything a page needs before its own code runs. */
export function initPage() {
  document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  wireContactLinks();
  initInquiryForms();
  initSmoothScroll();
  initPageTransitions();
  initNav();
  initCursor();
  initMagnetic();
  initFaq();
  return { lenis };
}
