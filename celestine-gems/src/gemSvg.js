// Faceted top-view gem illustrations used as placeholders until real photos are added.

const pt = (x, y) => `${x.toFixed(3)},${y.toFixed(3)}`;
const poly = (points, fill, extra = '') =>
  `<polygon points="${points.map(([x, y]) => pt(x, y)).join(' ')}" fill="${fill}" ${extra}/>`;

function outline(shape, count) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    const c = Math.cos(a);
    const s = Math.sin(a);
    if (shape === 'cushion') {
      // superellipse — rounded square
      const p = 0.55;
      return [Math.sign(c) * Math.abs(c) ** p, Math.sign(s) * Math.abs(s) ** p];
    }
    if (shape === 'oval') return [c * 1.22, s * 0.92];
    return [c, s];
  });
}

function brilliant(shape, [deep, mid, light], id) {
  const outer = outline(shape, 16);
  const table = outline(shape, 8).map(([x, y]) => [x * 0.52, y * 0.52]);
  const shades = [deep, mid, light, mid, deep, light, mid, deep];
  let facets = '';
  for (let i = 0; i < 8; i++) {
    const a = table[i];
    const b = table[(i + 1) % 8];
    const g0 = outer[(2 * i) % 16];
    const g1 = outer[(2 * i + 1) % 16];
    const g2 = outer[(2 * i + 2) % 16];
    facets += poly([a, g0, g1], shades[i]);
    facets += poly([a, g1, g2], shades[(i + 3) % 8]);
    facets += poly([a, g2, b], shades[(i + 5) % 8]);
  }
  return `${facets}${poly(table, `url(#t-${id})`)}`;
}

function emeraldCut([deep, mid, light], id) {
  const rect = (s) => {
    const w = 1.2 * s;
    const h = 0.86 * s;
    const c = 0.28 * s;
    return [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
  };
  const steps = [1, 0.8, 0.6, 0.42].map(rect);
  const shades = [[light, mid, deep, mid, light, mid, deep, mid], [mid, deep, light, deep, mid, deep, light, deep], [deep, light, mid, light, deep, light, mid, light]];
  let out = '';
  for (let s = 0; s < 3; s++) {
    const o = steps[s];
    const n = steps[s + 1];
    for (let i = 0; i < 8; i++) out += poly([o[i], o[(i + 1) % 8], n[(i + 1) % 8], n[i]], shades[s][i]);
  }
  return out + poly(steps[3], `url(#t-${id})`);
}

function rough([deep, mid, light]) {
  const pts = [[-0.9, -0.3], [-0.5, -0.85], [0.2, -0.95], [0.85, -0.5], [1.05, 0.15], [0.7, 0.75], [0, 0.95], [-0.7, 0.7], [-1.05, 0.2]];
  const c = [0.05, -0.05];
  const shades = [mid, light, mid, deep, mid, light, mid, deep, mid];
  return pts.map((p, i) => poly([c, p, pts[(i + 1) % pts.length]], shades[i], 'opacity="0.92"')).join('');
}

export function gemSvg({ shape, colors }, id) {
  const [deep, mid, light] = colors;
  let body;
  if (shape === 'emerald') body = emeraldCut(colors, id);
  else if (shape === 'rough') body = rough(colors);
  else body = brilliant(shape, colors, id);

  return `
  <svg class="gem-art" viewBox="-1.5 -1.5 3 3" aria-hidden="true">
    <defs>
      <radialGradient id="t-${id}" cx="35%" cy="30%" r="80%">
        <stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/>
      </radialGradient>
      <radialGradient id="h-${id}" cx="30%" cy="25%" r="45%">
        <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="s-${id}"><stop offset="0" stop-color="${mid}" stop-opacity=".45"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="0" cy="1.25" rx="1.1" ry="0.16" fill="url(#s-${id})"/>
    <g class="gem-art__body" stroke="${light}" stroke-opacity=".35" stroke-width=".012" stroke-linejoin="round">${body}</g>
    <ellipse cx="-0.35" cy="-0.4" rx="0.7" ry="0.45" fill="url(#h-${id})" style="mix-blend-mode:screen"/>
  </svg>`;
}
