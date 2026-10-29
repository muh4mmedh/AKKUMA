import '../style.css';
import gsap from 'gsap';
import { initCardTilt, initPage, initReveals, initSplitHeadings, reducedMotion, whatsappUrl } from '../common.js';
import { site } from '../config.js';
import { findStone, formatCarat, similarStones, statusLabel } from '../stones.js';
import { accent, stoneCard, stoneVisual } from '../stoneCard.js';

// /stones/<slug> (Netlify rewrite) or /stone.html?s=<slug>
const slug = location.pathname.match(/\/stones\/([^/]+)/)?.[1] || new URLSearchParams(location.search).get('s');
const stone = slug && findStone(decodeURIComponent(slug));
const $ = (sel) => document.querySelector(sel);
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

if (!stone) {
  $('[data-pdp]').hidden = true;
  $('[data-related-section]').hidden = true;
  $('[data-missing]').hidden = false;
  document.title = 'Stone not found — CelestineGems';
} else {
  render(stone);
}

initPage();
initSplitHeadings();
initReveals();

function render(stone) {
  const title = `${formatCarat(stone.carat)} ${stone.name}`;
  document.title = `${title} — CelestineGems`;
  document.querySelector('meta[name="description"]').content = `${title}, ${stone.treatment.toLowerCase()}, ${stone.cut.toLowerCase()}. Natural Ceylon sapphire from CelestineGems — ${stone.description}`;
  document.querySelector('meta[property="og:title"]').content = `${title} — CelestineGems`;

  const pdp = $('[data-pdp]');
  pdp.setAttribute('style', accent(stone));
  $('[data-crumb]').textContent = stone.name;
  $('[data-title]').textContent = stone.name;
  $('[data-carat]').textContent = `${formatCarat(stone.carat)} · ${stone.cut} · Ceylon`;
  $('[data-desc]').textContent = stone.description;
  $('[data-sample]').hidden = !stone.sample;

  $('[data-tags]').innerHTML = `
    <span class="tag tag--${stone.status}">${statusLabel[stone.status]}</span>
    <span class="tag">${stone.treatment}</span>
    <span class="tag">${stone.family}</span>`;

  const specs = [
    ['Weight', formatCarat(stone.carat)],
    ['Shape & cut', stone.cut],
    ['Colour', stone.family],
    ['Dimensions', stone.dimensions],
    ['Clarity', stone.clarity],
    ['Treatment', stone.treatment],
    ['Origin', 'Sri Lanka (Ceylon)'],
    ['Certificate', 'Available on request'],
  ];
  $('[data-specs]').innerHTML = specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  // Gallery: real photos if provided, otherwise the drawn artwork.
  const stage = $('[data-stage]');
  if (stone.images?.length) {
    const show = (i) => {
      stage.innerHTML = `<img src="${stone.images[i]}" alt="${stone.photo ? `Representative photo of a ${stone.name.toLowerCase()}` : `${title} — photo ${i + 1}`}" />`;
      thumbs.querySelectorAll('button').forEach((b, j) => b.classList.toggle('is-active', i === j));
      if (!reducedMotion) gsap.from(stage.firstElementChild, { autoAlpha: 0, scale: 1.04, duration: 0.6, ease: 'expo.out' });
    };
    const thumbs = $('[data-thumbs]');
    thumbs.hidden = stone.images.length < 2;
    thumbs.innerHTML = stone.images
      .map((src, i) => `<button type="button" aria-label="Photo ${i + 1}"><img src="${src}" alt="" loading="lazy" /></button>`)
      .join('');
    thumbs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) show([...thumbs.children].indexOf(b));
    });
    show(0);
    if (stone.photo) {
      const credit = $('[data-credit]');
      credit.hidden = false;
      credit.innerHTML = `Representative photo · ${escapeHtml(stone.photo.author)} · <a href="${stone.photo.source}" target="_blank" rel="noopener">${escapeHtml(stone.photo.license)}</a>`;
    }
  } else {
    stage.innerHTML = stoneVisual(stone);
    stage.insertAdjacentHTML('beforeend', '<span class="pdp__hint">Illustration</span>');
  }

  // Actions
  const message = `Hi ${site.brand}, I'm interested in the ${title} (${stone.treatment.toLowerCase()}). Is it available? ${location.href}`;
  const wa = $('[data-stone-whatsapp]');
  wa.href = whatsappUrl(message);
  wa.target = '_blank';
  wa.rel = 'noopener';

  $('[data-stone-inquire]').addEventListener('click', () => {
    $('#f-interest').value = 'A specific stone';
    $('#f-message').focus({ preventScroll: true });
  });
  $('#f-stone').value = `${title} (${stone.slug})`;
  $('#f-interest').value = 'A specific stone';
  $('[data-contact-eyebrow]').textContent = 'Interested?';
  $('[data-contact-title]').innerHTML = 'Ask about <em>this stone</em>';
  $('[data-contact-lead]').textContent =
    "We'll reply with more photos, a video and the price. Questions about certification or shipping are welcome too.";

  const shareStatus = $('.pdp__share-status');
  $('[data-share]').addEventListener('click', async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} — CelestineGems`, url: location.href });
      } else {
        await navigator.clipboard.writeText(location.href);
        shareStatus.textContent = 'Link copied.';
        setTimeout(() => (shareStatus.textContent = ''), 2500);
      }
    } catch {}
  });

  const related = similarStones(stone);
  $('[data-related]').innerHTML = related.map(stoneCard).join('');
  initCardTilt([...document.querySelectorAll('[data-related] .stone')]);

  if (!reducedMotion) {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.25 });
    tl.from('.pdp__stage', { autoAlpha: 0, scale: 0.94, duration: 1.4 })
      .from('.pdp__stage .gem-art', { rotate: -12, scale: 0.8, duration: 1.8 }, 0)
      .from('.pdp__info > *', { autoAlpha: 0, y: 30, duration: 1, stagger: 0.06 }, 0.2)
      .from('.crumbs', { autoAlpha: 0, y: -10, duration: 0.8 }, 0.1);
    gsap.to('.pdp__stage .gem-art', { y: -12, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }
}
