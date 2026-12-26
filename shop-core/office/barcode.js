/* Real barcodes, drawn as bars. Any shop scanner reads them. */
import { html } from '../ui.js';
import { widths } from '../code128.js';

export function Barcode({ text, height = 40, label = true }) {
  let x = 10; const bars = []; widths(text).forEach((w, i) => { if (i % 2 === 0) bars.push(`M${x} 0h${w}v${height}h-${w}z`); x += w; });
  return html`<figure class="code"><svg viewBox=${`0 0 ${x + 10} ${height}`} preserveAspectRatio="none" role="img" aria-label=${`Barcode ${text}`} shape-rendering="crispEdges"><path d=${bars.join('')}/></svg>${label && html`<figcaption>${text}</figcaption>`}</figure>`;
}
