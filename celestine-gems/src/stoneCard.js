import { gemSvg } from './gemSvg.js';
import { formatCarat, statusLabel } from './stones.js';

let uid = 0;

export function stoneVisual(stone, { alt = true } = {}) {
  if (stone.images?.length) {
    return `<img src="${stone.images[0]}" alt="${alt ? `${formatCarat(stone.carat)} ${stone.name}` : ''}" loading="lazy" />`;
  }
  return gemSvg(stone, `g${uid++}`);
}

const accent = (stone) => `--c1:${stone.colors[0]};--c2:${stone.colors[1]};--c3:${stone.colors[2]}`;

export function stoneCard(stone) {
  return `
  <a class="stone is-${stone.status}" href="/stones/${stone.slug}" style="${accent(stone)}"
     data-family="${stone.family}" data-treatment="${stone.treatment}" data-shape="${stone.shape}" data-status="${stone.status}">
    <div class="stone__visual">
      ${stoneVisual(stone)}
      <span class="stone__badge">${stone.treatment}</span>
      ${stone.status !== 'available' ? `<span class="stone__status">${statusLabel[stone.status]}</span>` : ''}
      ${stone.sample ? '<span class="stone__sample">Sample listing</span>' : ''}
      ${stone.photo ? '<span class="stone__photo-note">Representative photo</span>' : ''}
    </div>
    <div class="stone__body">
      <h3>${stone.name}</h3>
      <dl>
        <div><dt>Weight</dt><dd>${formatCarat(stone.carat)}</dd></div>
        <div><dt>Cut</dt><dd>${stone.cut}</dd></div>
        <div><dt>Origin</dt><dd>Ceylon</dd></div>
      </dl>
      <span class="stone__cta">View stone <span aria-hidden="true">→</span></span>
    </div>
  </a>`;
}

export { accent };
