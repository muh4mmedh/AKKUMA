import '../style.css';
import { initPage, reducedMotion } from '../common.js';
import { gemState } from '../state.js';
import { initMotion } from '../motion.js';
import { stones } from '../stones.js';
import { stoneCard } from '../stoneCard.js';

const lowPower = window.matchMedia('(max-width: 767px)').matches || (navigator.hardwareConcurrency || 8) <= 4;

// Featured stones (before motion init so cards get their scroll animations)
document.querySelector('[data-featured]').innerHTML = stones
  .filter((s) => s.featured)
  .slice(0, 6)
  .map(stoneCard)
  .join('');

// 3D scene is loaded lazily so the page paints first.
async function startScene() {
  const canvas = document.getElementById('webgl');
  try {
    const { createScene } = await import('../scene.js');
    const { ready } = createScene(canvas, { lowPower });
    await ready;
  } catch (err) {
    console.warn('WebGL unavailable, using static background.', err);
    document.body.classList.add('no-webgl');
  }
}

async function boot() {
  const { lenis } = initPage();
  const motion = initMotion({ gemState, reducedMotion, lenis });

  // Coming from another page the curtain covers the load, so the preloader can be brief.
  const arriving = document.documentElement.classList.contains('is-arriving');
  const minDelay = new Promise((r) => setTimeout(r, reducedMotion || arriving ? 0 : 1400));
  const maxDelay = new Promise((r) => setTimeout(r, 4000));
  await Promise.race([Promise.all([startScene(), document.fonts.ready, minDelay]), maxDelay]);

  document.body.classList.remove('is-loading');
  motion.playIntro();
}

boot();
