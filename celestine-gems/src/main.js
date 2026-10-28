import './style.css';
import { site, stones } from './config.js';
import { gemSvg } from './gemSvg.js';
import { gemState } from './state.js';
import { initMotion } from './motion.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = window.matchMedia('(max-width: 767px)').matches || (navigator.hardwareConcurrency || 8) <= 4;

// ── Contact links ────────────────────────────────────────────
const instagramUrl = `https://instagram.com/${site.instagram}`;
const instagramDm = `https://ig.me/m/${site.instagram}`;

function whatsappUrl(message = `Hi ${site.brand}, I'm interested in your gemstones.`) {
  if (!site.whatsappNumber) return instagramDm;
  return `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

function wireLinks() {
  document.querySelectorAll('[data-whatsapp]').forEach((a) => {
    a.href = whatsappUrl();
    a.target = '_blank';
    a.rel = 'noopener';
  });
  document.querySelectorAll('[data-instagram]').forEach((a) => (a.href = instagramUrl));
  document.querySelectorAll('[data-facebook]').forEach((a) => (a.href = site.facebookUrl));
  document.querySelectorAll('[data-email]').forEach((a) => {
    if (site.email) a.href = `mailto:${site.email}`;
    else a.remove();
  });
  document.querySelectorAll('[data-email-label]').forEach((el) => (el.textContent = site.email));
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
}

// ── Stones grid ──────────────────────────────────────────────
function renderStones() {
  const grid = document.querySelector('[data-stones]');
  grid.innerHTML = stones
    .map((stone, i) => {
      const visual = stone.image
        ? `<img src="${stone.image}" alt="${stone.carat}ct ${stone.name}" loading="lazy" />`
        : gemSvg(stone, i);
      const message = `Hi ${site.brand}, I'm interested in the ${stone.carat}ct ${stone.treatment.toLowerCase()} ${stone.name}. Is it available?`;
      return `
      <article class="stone" style="--c1:${stone.colors[0]};--c2:${stone.colors[1]};--c3:${stone.colors[2]}">
        <div class="stone__visual">
          ${visual}
          <span class="stone__badge">${stone.treatment}</span>
          ${stone.sample ? '<span class="stone__sample">Sample listing</span>' : ''}
        </div>
        <div class="stone__body">
          <h3>${stone.name}</h3>
          <dl>
            <div><dt>Weight</dt><dd>${stone.carat} ct</dd></div>
            <div><dt>Cut</dt><dd>${stone.cut}</dd></div>
            <div><dt>Origin</dt><dd>Ceylon</dd></div>
          </dl>
          <a class="stone__cta" href="${whatsappUrl(message)}" target="_blank" rel="noopener">
            Price on request <span aria-hidden="true">→</span>
          </a>
        </div>
      </article>`;
    })
    .join('');
}

// ── Inquiry form ─────────────────────────────────────────────
function wireForm() {
  const form = document.querySelector('.inquiry');
  const status = form.querySelector('.inquiry__status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const text = `Name: ${data.name}\nEmail: ${data.email}\nInterested in: ${data.interest}\n\n${data.message}`;

    if (site.formEndpoint) {
      status.textContent = 'Sending…';
      try {
        const res = await fetch(site.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(res.statusText);
        form.reset();
        status.textContent = 'Thank you — we will get back to you shortly.';
      } catch {
        status.textContent = 'Something went wrong. Please message us on WhatsApp or Instagram instead.';
      }
      return;
    }

    if (site.email) {
      window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(`Gemstone inquiry — ${data.interest}`)}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(whatsappUrl(text), '_blank', 'noopener');
    }
    status.textContent = 'Opening your message…';
  });
}

// ── 3D scene (loaded lazily so the page paints first) ────────
async function startScene() {
  const canvas = document.getElementById('webgl');
  try {
    const { createScene } = await import('./scene.js');
    const { ready } = createScene(canvas, { lowPower });
    await ready;
  } catch (err) {
    console.warn('WebGL unavailable, using static background.', err);
    document.body.classList.add('no-webgl');
  }
}

async function boot() {
  wireLinks();
  renderStones();
  wireForm();

  const motion = initMotion({ gemState, reducedMotion });

  const minDelay = new Promise((r) => setTimeout(r, reducedMotion ? 0 : 1400));
  const maxDelay = new Promise((r) => setTimeout(r, 4000));
  await Promise.race([Promise.all([startScene(), document.fonts.ready, minDelay]), maxDelay]);

  document.body.classList.remove('is-loading');
  motion.playIntro();
}

boot();
