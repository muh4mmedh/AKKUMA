import '../style.css';
import { initPage, initReveals, initSplitHeadings } from '../common.js';
import { stones } from '../stones.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const credited = stones.filter((s) => s.photo);
document.querySelector('[data-credits]').innerHTML = credited.length
  ? credited
      .map(
        (s) => `<li>
          <img src="${s.images[0]}" alt="" loading="lazy" />
          <div>
            <a href="/stones/${s.slug}">${esc(s.name)}</a>
            <p>${esc(s.photo.author)} · <a href="${s.photo.source}" target="_blank" rel="noopener">${esc(s.photo.license)}</a></p>
          </div>
        </li>`,
      )
      .join('')
  : '<li><p>All photos on this site are our own.</p></li>';

initPage();
initSplitHeadings();
initReveals();
