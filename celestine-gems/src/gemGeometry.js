import * as THREE from 'three';

const ring = (count, radius, y, offset = 0) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + offset;
    return new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
  });

/**
 * Procedural brilliant cut: table, crown, girdle, pavilion and culet.
 * Non-indexed so every facet gets its own flat normal — that is what makes it sparkle.
 */
export function createBrilliantGeometry({
  facets = 8,
  table = 0.56,
  crown = 0.34,
  girdle = 0.035,
  pavilion = 0.92,
} = {}) {
  const n = facets;
  const m = facets * 2;
  const step = (Math.PI * 2) / m;
  const at = (arr, i) => arr[(i + arr.length) % arr.length];

  const top = new THREE.Vector3(0, crown, 0);
  const tableRing = ring(n, table, crown, step);
  const upper = ring(m, 1, girdle);
  const lower = ring(m, 1, -girdle);
  const pavRing = ring(n, 0.6, -pavilion * 0.42);
  const culet = new THREE.Vector3(0, -pavilion, 0);

  const tris = [];
  for (let i = 0; i < n; i++) {
    const a = tableRing[i];
    const b = at(tableRing, i + 1);
    tris.push([top, a, b]);
    tris.push([a, at(upper, 2 * i), at(upper, 2 * i + 1)]);
    tris.push([a, at(upper, 2 * i + 1), at(upper, 2 * i + 2)]);
    tris.push([a, at(upper, 2 * i + 2), b]);

    const p = pavRing[i];
    const q = at(pavRing, i + 1);
    tris.push([p, at(lower, 2 * i - 1), at(lower, 2 * i)]);
    tris.push([p, at(lower, 2 * i), at(lower, 2 * i + 1)]);
    tris.push([p, at(lower, 2 * i + 1), q]);
    tris.push([culet, p, q]);
  }
  for (let j = 0; j < m; j++) {
    const a = upper[j];
    const b = at(upper, j + 1);
    const c = lower[j];
    const d = at(lower, j + 1);
    tris.push([a, b, d], [a, d, c]);
  }

  // The stone is convex around the origin, so outward winding = normal pointing away from it.
  const positions = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  for (const [a, b, c] of tris) {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    normal.crossVectors(e1, e2);
    centroid.copy(a).add(b).add(c);
    const ordered = normal.dot(centroid) >= 0 ? [a, b, c] : [a, c, b];
    for (const v of ordered) positions.push(v.x, v.y, v.z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
