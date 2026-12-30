/* The port in the shape of the wordmark. One scene, one camera, driven by a single number `u`:
   0 hero from above, 1 ocean, 2 air, 3 land, 4 to 8 the port and its four services. */
import * as T from '../vendor/three.min.js';
import logo from './logo.js';

const V = (x, y, z) => new T.Vector3(x, y, z), { clamp, lerp, smoothstep, damp } = T.MathUtils;
export const INK = '#231f20', NAVY = '#004185', CYAN = '#00aeef', RED = '#ce171e';
const rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, s | 1)) ^ (s += Math.imul(s ^ s >>> 7, s | 61)), ((s ^ s >>> 14) >>> 0) / 4294967296))(4711);
const step = (a, b, x) => smoothstep(x, a, b), band = (a, b, c, d, x) => step(a, b, x) * (1 - step(c, d, x));

export async function fleet(url) { const g = await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).loadAsync(url), m = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; tag(o, o.matrixWorld); } }); for (const o of [...g.scene.children]) { const w = new T.Group(); w.add(o); m[o.name] = w; } return m; }

/* Remember where each point sits on its model, so paint and X-ray stay put while the model moves. */
export function tag(o, mx, fix = x => x) { const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3), v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); a.set([fix(v.x), v.y, v.z], i * 3); v.fromBufferAttribute(n, i).transformDirection(mx); b.set([v.x, v.y, v.z], i * 3); } o.geometry.setAttribute('aO', new T.BufferAttribute(a, 3)); o.geometry.setAttribute('aN', new T.BufferAttribute(b, 3)); }
const tex = {}, textures = base => Promise.all(['grime', 'plate', 'asphalt', 'concrete', 'ply'].map(async n => { const t = await new T.TextureLoader().loadAsync(`${base}img/tex/${n}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (n !== 'plate') t.colorSpace = T.SRGBColorSpace; tex[n] = t; }));
const VERT = `#include <common>
#ifndef USE_INSTANCING
attribute vec3 aO, aN;
#endif
varying vec3 vO, vA, vB; varying float vR, vL;`, PLACE = `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 o3 = instanceMatrix[3].xyz; vB = position; vO = position + o3 * 1.37; vL = o3.x + position.x; vA = normal; vR = fract(sin(dot(o3, vec3(12.9, 78.2, 37.7))) * 4375.5);
#else
vO = aO; vB = aO; vA = aN; vL = aO.x; vR = .5;
#endif`;
export const scanner = () => ({ value: new T.Vector2(1, -1) });
/* Weathered paint: rust, streaks and dents from photographs. Between scan.x and scan.y the skin is cut away for the X-ray. */
function weather(m, rust = .5, size = .16, scan = scanner()) {
  const U = { uG: { value: tex.grime }, uP: { value: tex.plate }, uW: { value: new T.Vector2(rust, size) }, uScan: scan };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', VERT).replace('#include <begin_vertex>', PLACE);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uG, uP; uniform vec2 uW, uScan; varying vec3 vO, vA, vB; varying float vR, vL;`).replace('#include <color_fragment>', `#include <color_fragment>
if (vL > uScan.x && vL < uScan.y) discard;
vec3 an = abs(vA); vec2 wc = (an.y > max(an.x, an.z) ? vO.xz : an.x > an.z ? vO.zy : vO.xy) * uW.y + vR * 7.;
vec3 gr = texture2D(uG, wc).rgb; float st = texture2D(uP, wc * vec2(2.3, .21)).r, pl = texture2D(uP, wc * .8).r;
float ru = smoothstep(.12, .45, gr.r - gr.b) * smoothstep(.4, .8, texture2D(uP, wc * .37 + .21).r + vR * .3) * uW.x;
diffuseColor.rgb *= mix(1., (.6 + .55 * pl) * (.7 + .5 * st), min(1., uW.x + .3)) * (.86 + .28 * vR);
diffuseColor.rgb = mix(diffuseColor.rgb, gr * vec3(.5, .34, .26), ru);`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + ru * .5 + (pl - .5) * .35, .08, 1.);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uScan.y > uScan.x) totalEmissiveRadiance += vec3(.35, .9, 1.) * exp(-min(abs(vL - uScan.x), abs(vL - uScan.y)) * 4.) * 1.6;`); };
  m.customProgramCacheKey = () => 'weather'; return m;
}
/* What the X-ray leaves of the skin: edges, ribs and a faint film. */
function ghost(scan, half = [0, 0, 0], mid = [0, 0, 0], rib = 0) {
  const m = new T.MeshBasicMaterial({ color: '#e4faff', transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }), U = { uScan: scan, uHalf: { value: V(...half) }, uMid: { value: V(...mid) }, uRib: { value: rib } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', VERT + ' varying float vF;').replace('#include <begin_vertex>', PLACE).replace('#include <project_vertex>', `#include <project_vertex>
vF = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec2 uScan; uniform vec3 uHalf, uMid; uniform float uRib; varying vec3 vO, vA, vB; varying float vR, vL, vF;`).replace('#include <color_fragment>', `#include <color_fragment>
if (vL < uScan.x || vL > uScan.y) discard;
vec3 d = abs(uHalf - abs(vB - uMid)); float md = d.x + d.y + d.z - max(d.x, max(d.y, d.z)) - min(d.x, min(d.y, d.z));
float ln = uRib > 0. ? (1. - smoothstep(.03, .09, abs(fract(vB.x / uRib) - .5) * uRib)) * .5 : 1. - smoothstep(.05, .15, md);
diffuseColor.a = .05 + .5 * ln + (uRib > 0. ? .6 : .12) * pow(vF, 3.);`); };
  m.customProgramCacheKey = () => 'ghost'; return m;
}
const sweep = (scan, u, [a, b, c, d], lo, hi) => { scan.value.set(lerp(hi, lo, step(a, b, u)), lerp(hi, lo, step(c, d, u))); return scan.value.y - scan.value.x > .02; };

/* Soft studio light to reflect in paint and glass. */
export function studio(r) {
  const s = new T.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
  s.background = new T.Color('#aebccb'); box('#ffffff', 5, 0, 12, 0, 14, .2, 9); box('#ffffff', 2.6, -12, 4, 0, .2, 7, 14); box('#dfeeff', 1.6, 12, 3, 4, .2, 6, 10); box('#5d6670', 1, 0, -8, 0, 40, .2, 40);
  const p = new T.PMREMGenerator(r), t = p.fromScene(s, .05).texture; p.dispose(); return t;
}

/* One texture for the thousands of boxes in the yard: corrugated sides, a door end and a roof, as light and as relief. */
function boxSkin() {
  const W = 512, c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = h.width = W; c.height = h.height = 256; const g = c.getContext('2d'), n = h.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, 256); n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, W, 256);
  for (let y = 0; y < 2; y++) for (let x = 6; x < 378; x += 16) { const t = y * 128 + 7, e = 114; n.fillStyle = 'rgb(62,128,220)'; n.fillRect(x, t, 4, e); n.fillStyle = 'rgb(194,128,220)'; n.fillRect(x + 8, t, 4, e); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 4, t, 4, e); }
  for (let y = 0; y < 2; y++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y * 128, 384, 3); g.fillRect(0, y * 128 + 123, 384, 5); g.fillRect(0, y * 128, 4, 128); g.fillRect(380, y * 128, 4, 128); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(446, 6, 3, 244); for (const x of [402, 424, 468, 490]) { g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(x, 8, 3, 240); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 3, 8, 2, 240); g.fillRect(x - 5, 120, 13, 5); }
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(384, 0, 128, 4); g.fillRect(384, 250, 128, 6); g.fillRect(384, 0, 4, 256); g.fillRect(508, 0, 4, 256);
  const a = new T.CanvasTexture(c), b = new T.CanvasTexture(h); a.colorSpace = T.SRGBColorSpace; a.anisotropy = b.anisotropy = 8; return [a, b];
}
export function boxGeometry() {      // sides use the left part of the texture, ends the right part
  const g = new T.BoxGeometry(6.06, 2.59, 2.44), uv = g.attributes.uv, put = (f, x0, x1, y0, y1) => { for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, lerp(x0, x1, uv.getX(k)), lerp(y0, y1, uv.getY(k))); } };
  put(0, .75, 1, 0, 1); put(1, .75, 1, 0, 1); put(2, 0, .75, .5, 1); put(3, 0, .75, .5, 1); put(4, 0, .75, 0, .5); put(5, 0, .75, 0, .5); return g;
}
let skin; export const boxMaterial = () => { skin ||= boxSkin(); return new T.MeshStandardMaterial({ map: skin[0], normalMap: skin[1], roughness: .55 }); };

/* The logo as paint for the side of a box. */
export async function decal(src, w, h, pad = .1) {
  const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'), k = Math.min(c.width * (1 - pad) / 745, c.height * (1 - pad) / 220);
  g.drawImage(i, (c.width - 745 * k) / 2, (c.height - 220 * k) / 2, 745 * k, 220 * k); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
}
const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const shape = subs => { const l = [...subs].sort((a, b) => b.length - a.length), big = l.reduce((m, s) => { const w = Math.max(...s.map(p => p[0])) - Math.min(...s.map(p => p[0])); return w > m[1] ? [s, w] : m; }, [l[0], 0])[0], s = new T.Shape(big.map(([x, y]) => new T.Vector2(x, -y))); s.holes = subs.filter(x => x !== big).map(h => new T.Path(h.map(([x, y]) => new T.Vector2(x, -y)))); return s; };

const water = color => { const m = new T.MeshStandardMaterial({ color, roughness: .13, metalness: 0, envMapIntensity: .6 }); m.userData.t = { value: 0 }; m.userData.f = { value: 0 };
  m.onBeforeCompile = s => { s.uniforms.uT = m.userData.t; s.uniforms.uF = m.userData.f; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform float uT, uF;
vec2 wv(vec2 p, vec2 d, float f, float s){ float a = dot(p, d) * f + uT * s; return d * cos(a + .6 * sin(dot(p, d.yx) * f * .43 + uT * s * .3)); }`).replace('#include <normal_fragment_maps>', `
vec2 q = vW.xz + vec2(uF, 0.); vec2 n = wv(q, vec2(.8,.6), .32, 1.1)*.5 + wv(q, vec2(-.5,.86), .55, 1.5)*.4 + wv(q, vec2(.96,-.26), .93, 2.1)*.3 + wv(q, vec2(.2,.98), 1.7, 2.6)*.34 + wv(q, vec2(-.9,.43), 2.9, 3.4)*.3 + wv(q, vec2(.6,-.8), 4.7, 4.1)*.2;
float far = length(vViewPosition); n *= .16 / (1. + far * .0042); normal = normalize(normal + (viewMatrix * vec4(n.x, 0., n.y, 0.)).xyz);`); }; return m; };

export async function build(canvas, { low = false, still = false, base = '' } = {}) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 9000), [M] = await Promise.all([fleet(`${base}models/fleet.glb`), textures(base)]); s.environment = studio(r); s.environmentIntensity = .84; s.background = new T.Color('#fff'); s.fog = new T.Fog('#fff', 700, 2200);
  const sun = new T.DirectionalLight('#fff6ea', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .12; s.add(sun, sun.target);
  const xs = scanner(), xp = scanner(), xt = scanner(), dress = (root, rust, size, scan) => { const seen = new Map(); root.traverse(o => { if (!o.isMesh) return; if (!seen.has(o.material)) seen.set(o.material, weather(o.material.clone(), rust, size, scan)); o.material = seen.get(o.material); }); };
  for (const [k, a, z] of [['ship', .3, .07], ['crane', .5, .09], ['trolley', .5, .09], ['spreader', .5, .2], ['rtg', .5, .09], ['cfs', .35, .06], ['gate', .35, .07], ['tower', .25, .06], ['truck', .12, .3], ['box20', .6, .2]]) if (M[k]) dress(M[k], a, z);
  dress(M.plane, .05, .11, xp); dress(M.box40, .5, .17, xt);
  M.palm.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(/leaf|green|white/.test(o.material.name) ? '#2f7d3a' : '#7a5738'); weather(o.material, .1, .5); } });
  /* cargo you only see in the X-ray: orange for goods, blue for metal, as on a customs scanner */
  const lit = new T.MeshStandardMaterial({ map: tex.ply, roughness: .7 }); lit.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .42;'); };
  const goods = (list, geo = new T.BoxGeometry(1, 1, 1)) => { const m = new T.InstancedMesh(geo, lit, list.length), t = new T.Matrix4(), c = new T.Color(); list.forEach(([x, y, z, a, b, d, k], i) => { m.setMatrixAt(i, t.makeScale(a, b, d).setPosition(x, y, z)); m.setColorAt(i, c.set(k)); }); m.frustumCulled = false; m.visible = false; return m; };
  const sheet = (h, w) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: '#8feaff', transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false, toneMapped: false })); m.rotation.y = Math.PI / 2; return m; };
  const add = (o, x, y, z, k = 1, ry = 0) => { const g = new T.Group(); g.add(o); g.position.set(x, y, z); g.scale.setScalar(k); g.rotation.y = ry; s.add(g); return g; };
  const flat = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m; };

  /* ground */
  const paper = new T.MeshBasicMaterial({ color: '#fff', toneMapped: false }), ground = flat(new T.PlaneGeometry(9000, 9000), paper, -.2); ground.receiveShadow = false;
  const shade = flat(new T.PlaneGeometry(2400, 2400), new T.ShadowMaterial({ opacity: .26, color: '#0a1a30' }), .02); s.add(ground, shade);
  const paint = new T.MeshBasicMaterial({ color: '#8f9195', transparent: true, toneMapped: false }); for (const l of logo.freight) { const m = flat(new T.ShapeGeometry(shape(l)), paint, .5); s.add(m); }

  /* the letters: a slab with a container yard on it */
  const yard = new T.Group(); s.add(yard); tex.asphalt.repeat.set(.045, .045); const ink = new T.MeshStandardMaterial({ color: '#8a8586', map: tex.asphalt, roughness: .85 }), slots = [];
  for (const l of logo.letters) {
    const e = new T.Mesh(new T.ExtrudeGeometry(shape(l), { depth: 2.4, bevelEnabled: true, bevelSize: .5, bevelThickness: .4, bevelSegments: 2 }), ink); e.rotation.x = -Math.PI / 2; e.castShadow = e.receiveShadow = true; yard.add(e);
    const xs = l.flatMap(p => p.map(q => q[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), ok = (x, z) => l.reduce((c, p) => c ^ inside(x, z, p), 0);
    for (let x = x0 + 4.1; x < x1 - 2; x += 6.5) for (let z = -43; z < 45; z += 2.72) if ([[-3.3, -1.4], [3.3, -1.4], [-3.3, 1.4], [3.3, 1.4], [0, 0]].every(([a, b]) => ok(x + a, z + b))) { const n = 1 + Math.floor(2.1 + 1.5 * Math.sin(x * .11 + z * .06) + rnd() * 1.7); for (let k = 0; k < n; k++) slots.push([x, 2.85 + 1.3 + k * 2.62, z]); }
  }
  const boxes = (list, pick, scan, cast = true) => { const m = new T.InstancedMesh(boxGeometry(), weather(boxMaterial(), scan ? .6 : .3, .2, scan), list.length), t = new T.Matrix4(), c = new T.Color(); list.forEach((p, i) => { m.setMatrixAt(i, t.makeTranslation(...p)); m.setColorAt(i, c.set(pick(p, i))); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m; };
  const dark = ['#2b2728', '#332f30', '#242021', '#3a3637', '#2b2728', '#3f4348'], loud = [NAVY, CYAN, RED, '#e9ecef', NAVY, RED]; yard.add(boxes(slots, () => rnd() < .84 ? dark[rnd() * dark.length | 0] : loud[rnd() * loud.length | 0]));

  /* the three O's; each one can flood the whole ground */
  const O = logo.o.map(o => o[0]), circle = new T.CircleGeometry(50, 96), sea = water(NAVY), pool = flat(circle, sea, .1), sky = flat(circle, new T.MeshBasicMaterial({ color: CYAN, toneMapped: false }), .1), red = flat(circle, new T.MeshBasicMaterial({ color: RED, toneMapped: false }), .1);
  [pool, sky, red].forEach((d, i) => { d.position.x = O[i]; s.add(d); }); const cast = [sky, red].map((d, i) => { const m = flat(circle, new T.ShadowMaterial({ opacity: .3, color: '#02101f' }), .16); m.position.x = O[i + 1]; s.add(m); return m; });
  const rim = new T.MeshStandardMaterial({ color: '#f4f6f8', roughness: .5 }), rims = O.map((x, i) => { const m = new T.Mesh(new T.TorusGeometry(50.4, .8, 8, 120), rim); m.rotation.x = Math.PI / 2; m.position.set(x, .2, 0); m.visible = i === 0; s.add(m); return m; });

  /* ship */
  const ship = add(M.ship, O[0], 0, 0), load = []; for (let b = 0; b < 8; b++) for (let w = 0; w < 6; w++) { const n = 3 + (b > 1) + (b < 6 && (w * 7 + b * 3) % 4 > 0); for (let k = 0; k < n; k++) load.push([-19 + b * 6.75, 8.65 + k * 2.6, (w - 2.5) * 2.42]); }
  const gay = [RED, CYAN, NAVY, '#f2f4f6', '#f2f4f6', '#8e959c', RED, '#1b5fa8']; const stack = boxes(load, () => gay[rnd() * gay.length | 0], xs), husk = new T.InstancedMesh(stack.geometry, ghost(xs, [3.03, 1.295, 1.22]), load.length); husk.instanceMatrix = stack.instanceMatrix; husk.frustumCulled = false; husk.renderOrder = 2;
  const inS = [], inD = []; for (const [x, y, z] of load) { const kind = rnd(); if (kind < .3) for (let i = 0; i < 5; i++) for (const e of [-.5, .5]) inD.push([x - 2.2 + i * 1.1, y - .55, z + e, .84, 1.2, .84, rnd() < .5 ? '#2f8fe0' : '#58c4ff']); else for (let i = 0; i < 4; i++) { const h = .7 + rnd() * 1.4; inS.push([x - 2.15 + i * 1.43, y - 1.2 + h / 2, z, 1.2, h, 1.85, ['#ff9b2e', '#ffb648', '#ff7a1c', '#ffd27a'][rnd() * 4 | 0]]); } }
  const crates = goods(inS), drums = goods(inD, new T.CylinderGeometry(.5, .5, 1, 14)), beam = sheet(25, 20); beam.position.y = 14; ship.add(stack, husk, crates, drums, beam);
  const wk = document.createElement('canvas'); wk.width = 512; wk.height = 256; { const g = wk.getContext('2d'); for (let i = 0; i < 900; i++) { const x = rnd(), e = .1 + .36 * x, side = rnd() < .5 ? -1 : 1, y = .5 + side * (rnd() < .6 ? e * (.82 + rnd() * .2) : e * rnd() * .8), a = (1 - x) * .5 * (.3 + rnd()); g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.beginPath(); g.ellipse(x * 512, y * 256, 5 + rnd() * 22, 1 + rnd() * 2.2, side * .22, 0, 7); g.fill(); } }
  const wt = new T.CanvasTexture(wk); wt.colorSpace = T.SRGBColorSpace; const wake = flat(new T.PlaneGeometry(170, 52), new T.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false }), .3); wake.rotation.z = Math.PI; wake.position.x = -47; ship.add(wake); const wash = wake.clone(); wash.scale.set(.52, .42, 1); wash.position.set(-1, .32, 0); ship.add(wash);

  /* plane, clouds */
  const plane = add(M.plane, O[1], 6.4, 0, 1.42); plane.add(M.gear); const lp = await decal(`${base}img/logo.svg`, 13, 3.9, 0); for (const k of [1, -1]) { const d = lp.clone(); d.position.set(9.5, .55, k * 2.79); d.rotation.set(-.17 * 1, k < 0 ? Math.PI : 0, 0); if (k < 0) d.rotation.set(.17, Math.PI, 0); plane.add(d); }
  const skin2 = [], pc = []; { const l = []; plane.traverse(o => { if (o.isMesh && !o.material.map) l.push(o); }); const film = ghost(xp, undefined, undefined, 1.5); for (const o of l) { const g = new T.Mesh(o.geometry, film); g.renderOrder = 2; o.add(g); skin2.push(g); } }
  for (const d of plane.children.filter(o => o.isMesh)) { d.geometry = d.geometry.clone(); d.updateMatrix(); tag(d, d.matrix); d.material = weather(d.material.clone(), 0, .1, xp); }
  for (let i = 0; i < 9; i++) for (const y of [-1.15, .75]) pc.push([-9 + i * 2.25, y, 0, 1.9, 1.6, y < 0 ? 2.5 : 3.6, y < 0 ? ['#2f8fe0', '#58c4ff'][i % 2] : ['#ff9b2e', '#ffb648', '#ff7a1c'][i % 3]]); const hold = goods(pc), beamP = sheet(9, 9); plane.add(hold, beamP);
  const puff = new T.InstancedMesh(new T.IcosahedronGeometry(1, 3), new T.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#bfeaff', emissiveIntensity: .35 }), 150), puffs = []; { const m = new T.Matrix4(); for (let c = 0, i = 0; c < 25; c++) { const x = -520 + rnd() * 1040, y = 62 + rnd() * 120, z = (rnd() < .5 ? -1 : 1) * (70 + rnd() * 300), k = 10 + rnd() * 16; for (let j = 0; j < 6; j++, i++) puffs.push([x + (j - 2.5) * k * .85, y + rnd() * k * .3 - (j % 2) * k * .1, z + (rnd() - .5) * k, k * (.55 + .5 * Math.sin((j + .6) / 6 * Math.PI))]); } } puff.frustumCulled = false; s.add(puff);
  const pad = new T.Group(), white = new T.MeshBasicMaterial({ color: '#fff', toneMapped: false }); pad.position.set(O[1], 0, 0); for (let i = 0; i < 9; i++) { const m = flat(new T.PlaneGeometry(5.6, 1), white, .2); m.position.x = -44 + i * 11; pad.add(m); } { const m = flat(new T.RingGeometry(46.4, 47.2, 96), white, .2); pad.add(m); } s.add(pad);

  /* truck and its road */
  const lorry = new T.Group(); lorry.position.set(O[2], 0, 0); lorry.scale.setScalar(4.1); s.add(lorry); const tr = new T.Group(); tr.position.x = 4.6; tr.add(M.truck); const box = M.box40; box.position.set(-6.6, 1.32, 0); box.rotation.y = Math.PI; tr.add(box); lorry.add(tr);
  const big = await decal(`${base}img/logo.svg`, 7.2, 2.12, 0); for (const k of [1, -1]) { const d = big.clone(); d.position.set(-6.6, 2.62, k * 1.245); d.rotation.y = k < 0 ? Math.PI : 0; tr.add(d); }
  for (const d of tr.children.filter(o => o.isMesh)) { d.geometry = d.geometry.clone(); d.updateMatrix(); tag(d, d.matrix, x => -(x + 6.6)); d.material = weather(d.material.clone(), 0, .1, xt); }
  const film = new T.Mesh(new T.BoxGeometry(12.19, 2.59, 2.44).translate(0, 1.3, 0), ghost(xt, [6.095, 1.295, 1.22], [0, 1.3, 0])), tc = [], td = []; tag(film, new T.Matrix4()); film.renderOrder = 2; for (let i = 0; i < 9; i++) for (const z of [-.56, .56]) { const x = -5.2 + i * 1.3; tc.push([x, .24, z, 1.15, .12, 1, '#c98a4a']); if (i % 3 === 1) for (const a of [-.27, .27]) for (const b of [-.25, .25]) for (const y of [.75, 1.62]) td.push([x + a, y, z + b, .5, .84, .48, y < 1 ? '#2f8fe0' : '#58c4ff']); else for (const a of [-.28, .28]) for (const b of [-.25, .25]) for (let k = 0; k < 2 + (i * 5 + (z > 0)) % 3; k++) tc.push([x + a, .55 + k * .49, z + b, .53, .46, .47, ['#ff9b2e', '#ffb648', '#ff7a1c', '#ffd27a'][rnd() * 4 | 0]]); }
  const cartons = goods(tc), tins = goods(td, new T.CylinderGeometry(.5, .5, 1, 16)), beamT = sheet(3.6, 3.4); beamT.position.y = 1.5; box.add(film, cartons, tins, beamT);
  const road = flat(circle, new T.MeshBasicMaterial({ color: '#fff', toneMapped: false }), .14), rg = new T.Group(), tarmac = tex.asphalt.clone(); tarmac.repeat.set(48, 1); const tar = flat(new T.PlaneGeometry(400, 8.2), new T.MeshStandardMaterial({ color: '#8d8a8c', map: tarmac, roughness: .9 }), .06), short = flat(new T.PlaneGeometry(23, 8.2), new T.MeshBasicMaterial({ color: '#a50f16', toneMapped: false }), .06); lorry.add(tar, short); const dashes = []; for (let i = 0; i < 44; i++) { const m = flat(new T.PlaneGeometry(2.6, .16), white, .09); m.position.z = -1.95; dashes.push(m); lorry.add(m); } for (const z of [-3.9, 3.9]) { const m = flat(new T.PlaneGeometry(400, .14), white, .09); m.position.z = z; m.userData.edge = 1; dashes.push(m); lorry.add(m); }
  const palms = []; for (let i = 0; i < 26; i++) { const p = M.palm.clone(); p.scale.setScalar(.85 + rnd() * .5); p.rotation.y = rnd() * 6.3; p.position.set(0, 0, -(6.8 + (i % 3) * 5.4 + rnd() * 3)); p.userData.x = i * 7.1; palms.push(p); lorry.add(p); }
  const lotus = add(M.lotus, O[2] + 260, 0, -420, 1.5);

  /* the working port: quay crane, yard gantry, freight station, customs gate, tower */
  const crane = add(M.crane, -143.6, 0, -6, .74, Math.PI); crane.add(M.trolley, M.spreader); const lift = boxes([[0, 0, 0]], () => CYAN); lift.rotation.y = Math.PI / 2; lift.scale.setScalar(1.3); crane.add(lift); M.crane.position.set(0, 0, 0);
  const rtg = add(M.rtg, -123, 2.8, -12, .92), hung = boxes([[0, 0, 0]], () => RED); rtg.add(hung);
  const hub = new T.Group(); s.add(hub); { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 30, 128, 128, 128); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#bbb'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); tex.concrete.repeat.set(26, 18); const m = flat(new T.PlaneGeometry(760, 520), new T.MeshStandardMaterial({ map: tex.concrete, color: '#e3e8ee', alphaMap: new T.CanvasTexture(c), transparent: true, roughness: .95, depthWrite: false }), -.05); m.position.set(0, -.05, -40); hub.add(m); } const at = (o, x, z, k = 1, ry = 0) => { const g = new T.Group(); g.add(o); g.position.set(x, 0, z); g.scale.setScalar(k); g.rotation.y = ry; hub.add(g); return g; };
  at(M.cfs, -14, -92, 1.15); at(M.gate, 112, -92, 1.05); at(M.tower, -84, -122, 1); const docks = boxes([0, 1, 2, 3, 5].map(i => [-14 + (-18 + i * 6) * 1.15, 2.2, 0]), (p, i) => [CYAN, '#f2f4f6', RED, NAVY, '#f2f4f6'][i]); docks.count = 0; hub.add(docks);
  const small = []; for (let i = 0; i < 5; i++) { const t = new T.Group(), k = M.truck.clone(), b = M.box40.clone(); b.position.set(-6.6, 1.32, 0); b.rotation.y = Math.PI; const [shell, fl, ca, ti, be] = b.children, sc = scanner(); be.removeFromParent(); fl.material = ghost(sc, [6.095, 1.295, 1.22], [0, 1.3, 0]); shell.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.name === 'white') o.material.color.set([RED, '#ffffff', CYAN, NAVY, '#ffffff'][i]); weather(o.material, .4, .17, sc); } }); t.userData.scan = on => { sc.value.set(on - 6.5, on + 6.5); fl.visible = ca.visible = ti.visible = Math.abs(on) < 12.5; }; t.add(k, b); hub.add(t); small.push(t); }
  for (let i = 0; i < 4; i++) { const b = M.box20.clone(); b.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.name === 'white') o.material.color.set([CYAN, RED, NAVY, '#ffffff'][i]); weather(o.material, .6, .2); } }); b.rotation.y = -Math.PI / 2; b.position.set(-14 - 13.8 + i * 13.8 - 6.9, 1, -92 + 17.6); hub.add(b); }

  /* ---------- camera: [u, position, target] ---------- */
  const X = O[0], Y = O[1], Z = O[2]; let keys = [], wide = 1, W = 1, H = 1;
  const plan = () => { const a = W / H, tall = a < .95, tan = Math.tan(15 * Math.PI / 180), k = tall ? 1.95 : a < 1.35 ? 1.2 : 1, sh = tall ? 0 : 1;   // sh: room for the words beside the subject
    const d = Math.max(372 / (tan * a), H < 560 ? 1060 : 780), lift = H < 720 ? .64 : .47, el = 66 * Math.PI / 180, tz = 45 + d * tan * (H < 560 && !tall ? .3 : .27), hero = tall ? [V(0, d * .84, 45 + d * tan * lift + d * .54), V(0, 0, 45 + d * tan * lift)] : [V(0, d * Math.sin(el), tz + d * Math.cos(el)), V(0, 0, tz)];
    const f = (c, dx, dy, dz, t = V(0, 0, 0), side = 0) => { const p = V(c.x + dx * k, c.y + dy * k, c.z + dz * k), q = c.clone().add(t), dir = q.clone().sub(p), right = V(-dir.z, 0, dir.x).normalize().multiplyScalar(-side * sh * dir.length() * tan * a); if (tall) { const dn = dir.length() * tan * .42; q.y -= dn; } return [p, q.add(right)]; };
    const S = V(X, 6, 0), P = V(Y, 128, 0), L = V(Z, 9, 0);
    keys = [[0, ...hero], [.3, ...hero], [.72, ...f(V(X, 0, 0), 70, 190, 150)], [1.12, ...f(S, 128, 24, 86, V(0, 6, 0), .34)], [1.45, ...f(S, 90, 16, 162, V(2, 9, 0), .37)], [1.72, ...f(S, -100, 70, 112, V(0, 4, 0), .34)], [1.92, ...f(V((X + Y) / 2, 10, 0), -40, 190, 190)],
      [2.14, ...f(V(Y, 30, 0), 110, 34, 92, V(0, 0, 0), -.4)], [2.5, ...f(P, 118, -28, 108, V(0, 2, 0), -.5)], [2.78, ...f(P, -84, 52, 96, V(4, -6, 0), -.38)], [2.95, ...f(V((Y + Z) / 2, 30, 0), -60, 190, 210)],
      [3.14, ...f(L, 112, 15, 84, V(0, 3, 0), .34)], [3.5, ...f(L, 72, 9, 126, V(0, 6, 0), .36)], [3.76, ...f(L, -96, 48, 96, V(4, 0, 0), .34)], [3.96, ...f(V(60, 0, -20), 0, 300, 330)],
      [4.2, ...f(V(-14, 8, -86), 52, 42, 92, V(0, 0, 0), -.5)], [4.75, ...f(V(-14, 8, -86), -22, 38, 98, V(0, 0, 0), -.5)], [5.2, ...f(V(-112, 10, 6), 58, 56, 66, V(0, 0, 0), -.4)], [5.75, ...f(V(-112, 10, 6), 20, 48, 84, V(0, 0, 0), -.4)],
      [6.2, ...f(V(-158, 14, -4), -46, 52, 122, V(0, 0, 0), -.46)], [6.75, ...f(V(-158, 14, -4), -108, 58, 78, V(0, 0, 0), -.46)], [7.2, ...f(V(112, 7, -92), 60, 24, 52, V(0, 0, 0), -.42)], [7.75, ...f(V(112, 7, -92), 72, 30, 14, V(0, 0, 0), -.42)], [8, ...f(V(40, 0, -30), 40, 330, 360)]]; };
  const pose = u => { let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; const [a, p, t] = keys[i], [b, q, w] = keys[i + 1], k = clamp((u - a) / (b - a), 0, 1), e = k * k * (3 - 2 * k); return [p.clone().lerp(q, e), t.clone().lerp(w, e)]; };

  const col = new T.Color(), cW = new T.Color('#ffffff'), cN = new T.Color('#0b4a90'), cC = new T.Color(CYAN), cR = new T.Color(RED), cH = new T.Color('#dde5ed'), mtx = new T.Matrix4(), mouse = { x: 0, y: 0, a: 0, b: 0 }; let last = 0;
  function frame(u, t) {
    const dt = Math.min(.1, t - last); last = t; const tm = still ? 2 : t;
    const oc = band(.55, 1.02, 1.74, 1.93, u), ai = band(2.02, 2.34, 2.8, 2.96, u), la = band(2.9, 3.02, 3.78, 3.95, u), hb = step(3.82, 4.08, u);
    col.copy(cW).lerp(cH, hb).lerp(cN, oc).lerp(cC, ai).lerp(cR, la); s.background.copy(col); s.fog.color.copy(col); paper.color.copy(col); const near = Math.max(oc, la), any = Math.max(near, ai); s.fog.near = lerp(900, 190, any); s.fog.far = lerp(2600, ai > .01 ? 900 : 620, any); shade.material.opacity = .26 * (1 - Math.max(oc, la * .1)); paint.opacity = 1 - any;
    for (const [d, k] of [[pool, oc], [sky, ai], [red, la]]) { const v = 1 + k * k * 24; d.scale.set(v, v, 1); d.visible = !(any > .02 && k < .02); } cast[0].scale.setScalar(1 + ai * 3); cast[1].scale.setScalar(1 + la * 8); cast[0].visible = la < .02 && oc < .02; cast[1].visible = ai < .02 && oc < .02; rims[0].visible = near < .02 && ai < .02; pad.visible = near < .4;
    yard.position.y = -34 * Math.max(oc, la); yard.visible = yard.position.y > -33.5; crane.visible = rtg.visible = Math.max(oc, la) < .6; crane.position.y = -44 * Math.max(oc, la); rtg.position.y = 2.8 - 34 * Math.max(oc, la);
    /* ship: across its O, at sea, then alongside the crane */
    const dock = hb; ship.visible = la < .5 && ai < .9; ship.position.set(lerp(X, X + 34.6, dock), Math.sin(tm * .7) * .22, 0); ship.rotation.set(Math.sin(tm * .55) * .012, lerp(lerp(.36, 0, step(.3, 1, u)), Math.PI / 2, dock), Math.sin(tm * .8) * .008); sea.userData.t.value = tm; if (!still) sea.userData.f.value += dt * 9 * oc; wake.material.opacity = oc; wake.visible = oc > .02; wash.visible = wake.visible;
    { const on = sweep(xs, u, [1.02, 1.34, 1.52, 1.74], -23, 32); husk.visible = crates.visible = drums.visible = beam.visible = on; beam.position.x = xs.value.x > -22.9 ? xs.value.x : xs.value.y; }
    { const on = sweep(xp, u, [2.26, 2.48, 2.6, 2.8], -24, 24); hold.visible = beamP.visible = on; for (const g of skin2) g.visible = on; beamP.position.x = xp.value.x > -23.9 ? xp.value.x : xp.value.y; }
    { const on = sweep(xt, u, [3.1, 3.4, 3.58, 3.76], -6.2, 6.2); film.visible = cartons.visible = tins.visible = beamT.visible = on; beamT.position.x = xt.value.x > -6.19 ? xt.value.x : xt.value.y; tarmac.offset.x = tm * 11 * la / (400 / 48) % 1; }
    /* plane */
    const up = step(2.1, 2.5, u) * (1 - step(2.84, 2.99, u)); plane.visible = near < .5; plane.position.set(Y, lerp(6.4, 128, up) + Math.sin(tm * .9) * 1.2 * up, 0); plane.rotation.set(Math.sin(tm * .5) * .05 * up - .06 * up, lerp(.2, 0, step(1.9, 2.1, u)), Math.sin(up * Math.PI) * .2 + .03 * up); M.gear.visible = up < .3; puff.visible = ai > .03;
    if (puff.visible) { for (let i = 0; i < puffs.length; i++) { const p = puffs[i], x = ((p[0] - tm * 26) % 1040 - 1040 * 1.5) % 1040 + 520; mtx.makeScale(p[3] * ai, p[3] * .62 * ai, p[3] * ai).setPosition(Y + x, p[1], p[2]); puff.setMatrixAt(i, mtx); } puff.instanceMatrix.needsUpdate = true; }
    /* truck */
    lorry.visible = oc < .5 && ai < .5; tar.visible = la > .3; short.visible = !tar.visible; const run = tm * 11 * la; dashes.forEach((m, i) => { if (m.userData.edge) { m.visible = la > .3; return; } const x = ((i * 6 - run) % 264 + 264) % 264 - 132; m.position.x = x; m.visible = la > .3 || Math.abs(x) < 9.6; }); palms.forEach(p => { p.position.x = ((p.userData.x - run) % 184.6 + 184.6) % 184.6 - 92; p.visible = la > .25; p.position.y = -9 * (1 - la); }); tr.position.y = Math.sin(tm * 9) * .008 * la; lotus.visible = la > .1; lotus.position.y = -300 * (1 - la);
    /* on arrival the flat wordmark grows into a port */
    const grow = d => still || u > .6 ? 1 : 1 - (1 - clamp((t - d) / 1.5, 0, 1)) ** 4; yard.scale.y = Math.max(.03, grow(.35)); ship.scale.setScalar(Math.max(.02, grow(.7))); plane.scale.setScalar(1.42 * Math.max(.02, grow(.95))); lorry.scale.setScalar(4.1 * Math.max(.02, grow(1.2))); crane.scale.setScalar(.74 * Math.max(.02, grow(1.5))); rtg.scale.setScalar(.92 * Math.max(.02, grow(1.6)));
    /* port */
    hub.position.y = -60 * (1 - hb); hub.visible = hb > .01; const c = tm * .16 % 1, go = step(.1, .42, c) - step(.6, .92, c), dn = 1 - Math.max(step(0, .09, c) * (1 - step(.43, .52, c)), step(.6, .68, c) * (1 - step(.92, 1, c))); M.trolley.position.x = lerp(28, -1, go); M.spreader.position.set(M.trolley.position.x, lerp(25.5, 16, dn), 0); lift.position.copy(M.spreader.position); lift.position.y -= 1.9; lift.visible = c < .5; M.spreader.rotation.y = 0;
    const g = Math.sin(tm * .22) * .5 + .5; rtg.position.z = lerp(-26, 14, g); hung.position.set(0, 11.5 + Math.sin(tm * .5) * 1.5, 4 + 0); small.forEach((v, i) => { const x = ((tm * 5 + i * 34) % 170); v.position.set(112 + 75 - x, 0, -92 + (i % 3 - 1) * 9.45 + 1.6); v.rotation.y = Math.PI; v.userData.scan(112 - v.position.x - 6.6); });
    mouse.a = damp(mouse.a, mouse.x, 3, dt); mouse.b = damp(mouse.b, mouse.y, 3, dt); const [p, q] = pose(u), h = 1 - step(.2, .9, u), far = p.distanceTo(q); p.x += mouse.a * far * lerp(.03, .11, h); p.y -= mouse.b * far * .035; if (h) p.z += mouse.b * far * .04 * h; cam.position.copy(p); cam.lookAt(q); cam.near = Math.max(1, far * .04); cam.updateProjectionMatrix(); if (h) { s.fog.near = Math.max(s.fog.near, far * 1.15 * h * (1 - any)); s.fog.far = Math.max(s.fog.far, far * 2 * h * (1 - any)); }
    const w = clamp(far * .62, 75, 470); sun.target.position.copy(q); if (h > .5) sun.target.position.set(0, 0, 20); sun.position.copy(sun.target.position).add(V(-.42, .78, .34).multiplyScalar(700)); const sc = sun.shadow.camera; sc.left = -w; sc.right = w; sc.top = w * .8; sc.bottom = -w * .8; sc.near = 100; sc.far = 1400; sc.updateProjectionMatrix();
    r.render(s, cam);
  }
  return { frame, mouse, r, cam, size(w, h, dpr) { W = w; H = h; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); plan(); }, at(v) { const p = v.clone().project(cam); return [p.x, p.y]; } };
}
