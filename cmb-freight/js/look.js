/* How surfaces look: noise, weathered metal, waves, wet ground, leaves, soft shadows and the X-ray.
   Everything that changes per frame sits in `U`, one set of values shared by every material. */
import * as T from '../vendor/three.min.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const tex = {};
export const U = {
  uN: { value: null }, uTime: { value: 0 }, uRim: { value: new T.Color(0) }, uCau: { value: 0 },
  uMirror: { value: null }, uMirrorM: { value: new T.Matrix4() }, uMirrorOn: { value: 0 },
};
export const textures = base => Promise.all(['grime', 'plate', 'asphalt', 'concrete', 'ply', 'metal-nr', 'asphalt-nr', 'concrete-nr'].map(async n => {
  const t = await new T.TextureLoader().loadAsync(`${base}img/tex/${n}.webp${new URL(import.meta.url).search}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!/plate|-nr/.test(n)) t.colorSpace = T.SRGBColorSpace; tex[n] = t;
}));

/* ---------- procedural noise: a small cube of random values, smoothed and stacked in the shader ---------- */
export function noise() {
  if (U.uN.value) return U.uN.value; const n = 32, d = new Uint8Array(n ** 3); let s = 90210; for (let i = 0; i < d.length; i++) { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); d[i] = (s ^ s >>> 14) & 255; s = s + 0x6D2B79F5 | 0; }
  const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return U.uN.value = t;
}
export const NOISE = `
uniform highp sampler3D uN;
float vn(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uN, (i + f + .5) / 32., 0.).r; }
float fbm(vec3 p){ return vn(p) * .53 + vn(p * 2.03 + 7.1) * .27 + vn(p * 4.1 + 3.7) * .13 + vn(p * 8.3 + 1.3) * .07; }`;
/* light focused by moving water: thin bright lines where two moving noises cross their middle */
const CAUSTIC = `
float caustic(vec2 p, float t){ vec2 w = vec2(vn(vec3(p * .7, t * .22)), vn(vec3(p.yx * .7 + 9., t * .22))) * 1.7;
  float a = 1. - abs(vn(vec3(p + w, t * .42)) * 2. - 1.), b = 1. - abs(vn(vec3(p * 1.7 - w + 4., t * .55 + 5.)) * 2. - 1.);
  return pow(a, 9.) * .9 + pow(b, 10.) * .55 + a * b * .12; }`;
/* long swell to small ripples; gives height and slope */
const WAVES = `
vec3 waves(vec2 p, float t, int n){ float f = .11, a = 1., s = 0., w = 0., sp = .95, g = 1.1; vec2 d = vec2(0.), o = p;
  for (int i = 0; i < n; i++){ vec2 k = vec2(cos(g), sin(g)); float x = dot(o, k) * f + t * sp, e = exp(sin(x) - 1.), c = e * cos(x); s += e * a; d += k * c * f * a; w += a; o -= k * c * a * .9; f *= 1.25; a *= .79; sp *= 1.09; g += 2.13; }
  return vec3(s - .46 * w, d) / w; }`;
const TANGENT = `
mat3 frameOf(vec3 e, vec3 n, vec2 uv){ vec3 a = dFdx(e), b = dFdy(e); vec2 s = dFdx(uv), t = dFdy(uv); vec3 bp = cross(b, n), ap = cross(n, a), X = bp * s.x + ap * t.x, Y = bp * s.y + ap * t.y; float m = max(dot(X, X), dot(Y, Y)), k = m == 0. ? 0. : inversesqrt(m); return mat3(X * k, Y * k, n); }`;
const MIRROR = `
uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn;
vec4 mirrorAt(vec3 w, float blur){ vec4 p = uMirrorM * vec4(w, 1.); vec2 q = p.xy / p.w; vec4 c = textureLod(uMirror, clamp(q, .002, .998), blur); return c * uMirrorOn * step(0., p.w); }`;

/* ---------- soft shadows: sharp where things touch, wider the further the shadow falls ---------- */
export function softShadows(taps) {
  const c = T.ShaderChunk.shadowmap_pars_fragment, at = c.indexOf('#else // SHADOWMAP_TYPE_BASIC'), a = c.indexOf('float getShadow(', at), b = c.indexOf('#endif\n\n\t#if NUM_SUN', a); if (at < 0 || a < 0 || b < 0 || c.includes('blockers')) return;
  T.ShaderChunk.shadowmap_pars_fragment = c.slice(0, a) + `float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    vec3 q = shadowCoord.xyz / shadowCoord.w; q.z += shadowBias; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), wide = shadowRadius * .045, sum = 0., blockers = 0.; vec2 tx = 1. / shadowMapSize, ar = vec2(1., 1.25);
    for (int i = 0; i < 9; i++) { float r = sqrt((float(i) + .5) / 9.), g = float(i) * 2.3999632 + turn, d = textureLod(shadowMap, q.xy + vec2(cos(g), sin(g)) * r * max(wide, tx.x * 2.) * ar, 0.).r; if (d < q.z - r * wide * .12) { sum += d; blockers += 1.; } }
    if (blockers < .5) return 1.; float pen = clamp((q.z - sum / blockers) * shadowRadius, tx.x * 1.1, wide * 1.6), lit = 0.;
    for (int i = 0; i < ${taps}; i++) { float r = sqrt((float(i) + .5) / ${taps}.), g = float(i) * 2.3999632 + turn; lit += step(q.z - r * pen * .12, textureLod(shadowMap, q.xy + vec2(cos(g), sin(g)) * r * pen * ar, 0.).r); }
    return mix(1., lit / ${taps}., shadowIntensity); }
  ` + c.slice(b);
}

/* ---------- where each point sits on its model, so paint and X-ray stay put while the model moves ---------- */
export function tag(o, mx, fix = x => x) { const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); a.set([fix(v.x), v.y, v.z], i * 3); v.fromBufferAttribute(n, i).transformDirection(mx); b.set([v.x, v.y, v.z], i * 3); } o.geometry.setAttribute('aO', new T.BufferAttribute(a, 3)); o.geometry.setAttribute('aN', new T.BufferAttribute(b, 3)); }
/* ---------- one model, one draw: all parts in one mesh, with colour, roughness and metal kept per point ---------- */
export function join(list) { const n = list.reduce((s, g) => s + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3), ix = []; let at = 0; for (const g of list) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { p.set([P.getX(i), P.getY(i), P.getZ(i)], (at + i) * 3); q.set([N.getX(i), N.getY(i), N.getZ(i)], (at + i) * 3); } if (g.index) for (let i = 0; i < g.index.count; i++) ix.push(at + g.index.getX(i)); else for (let i = 0; i < P.count; i++) ix.push(at + i); at += P.count; } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', new T.BufferAttribute(q, 3)); o.setIndex(ix); return o; }
export function fuse(root, tint = {}) {
  const parts = []; root.traverse(o => { if (o.isMesh && o.geometry.attributes.aO) parts.push(o); }); const g = join(parts.map(o => ({ index: o.geometry.index, attributes: { position: o.geometry.attributes.aO, normal: o.geometry.attributes.aN } }))), n = g.attributes.position.count, c = new Float32Array(n * 3), rm = new Float32Array(n * 2), k = new T.Color(); let at = 0;
  for (const o of parts) { const m = o.material, e = at + o.geometry.attributes.position.count; if (tint[m.name]) k.set(tint[m.name]); else k.copy(m.color); for (; at < e; at++) { c.set([k.r, k.g, k.b], at * 3); rm.set([m.roughness, m.metalness], at * 2); } }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('aRM', new T.BufferAttribute(rm, 2)); g.setAttribute('aO', g.attributes.position); g.setAttribute('aN', g.attributes.normal);
  const m = new T.MeshStandardMaterial({ vertexColors: true }); m.defines.FUSED = ''; const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
}
const VARY = 'varying vec3 vO, vA, vB, vW; varying float vR, vL;', VERT = `#include <common>
#ifndef USE_INSTANCING
attribute vec3 aO, aN;
#endif
#ifdef FUSED
attribute vec2 aRM; varying vec2 vRM;
#endif
${VARY}`, PLACE = `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 o3 = instanceMatrix[3].xyz; vB = position; vO = position + o3 * 1.37; vL = o3.x + position.x; vA = normal; vR = fract(sin(dot(o3, vec3(12.9, 78.2, 37.7))) * 4375.5); vW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
#else
vO = aO; vB = aO; vA = aN; vL = aO.x; vR = .5; vW = (modelMatrix * vec4(position, 1.)).xyz;
#endif
#ifdef FUSED
vRM = aRM;
#endif`, WORLD = `#include <begin_vertex>
vW = (modelMatrix * vec4(transformed, 1.)).xyz;`;
export const scanner = () => ({ value: new T.Vector2(1, -1) });
const swap = (s, list) => { for (const [a, b] of list) s = s.replace(`#include <${a}>`, b); return s; };
const patch = (m, key, own, vert, frag) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, own); s.vertexShader = swap(s.vertexShader, vert); s.fragmentShader = swap(s.fragmentShader, frag); }; if (own.uScan) m.uScan = own.uScan; m.customProgramCacheKey = () => key; return m; };

/* ---------- weathered metal: noise decides where rust, streaks and dull patches go; photographs give them detail.
   Relief and roughness come from a packed map, the rim is a Fresnel term, and water throws its caustics on hulls. ---------- */
export function weather(m, rust = .5, size = .16, scan = scanner(), wet = 0) {
  return patch(m, 'weather', { uG: { value: tex.grime }, uP: { value: tex.plate }, uNR: { value: tex['metal-nr'] }, uW: { value: V(rust, size, wet) }, uScan: scan }, [['common', VERT], ['begin_vertex', PLACE]], [
    ['common', `#include <common>
uniform sampler2D uG, uP, uNR; uniform vec3 uW, uRim; uniform vec2 uScan; uniform float uTime, uCau; ${VARY}
#ifdef FUSED
varying vec2 vRM;
#endif${NOISE}${CAUSTIC}${TANGENT}`],
    ['color_fragment', `#include <color_fragment>
if (vL > uScan.x && vL < uScan.y) discard;
vec3 an = abs(vA); vec2 wc = (an.y > max(an.x, an.z) ? vO.xz : an.x > an.z ? vO.zy : vO.xy) * uW.y + vR * 7.;
vec3 np = vO * uW.y * 6. + vR * 19.; float cloudy = fbm(np * .35), fine = fbm(np * 1.9);
vec3 gr = texture2D(uG, wc).rgb; vec3 nr = texture2D(uNR, wc * 1.3).xyz; float st = texture2D(uP, wc * vec2(2.3, .21)).r, pl = texture2D(uP, wc * .8).r;
float ru = smoothstep(.1, .42, gr.r - gr.b) * smoothstep(.5, .68, cloudy + vR * .12 + fine * .1) * uW.x;
float drip = smoothstep(.52, .8, vn(vec3(np.x * 3.1, np.y * .22, np.z * 3.1))) * (1. - an.y) * uW.x;
diffuseColor.rgb *= mix(1., (.66 + .42 * pl) * (.76 + .36 * st) * (.8 + .42 * cloudy), min(1., uW.x * 1.25 + .1)) * (.88 + .24 * vR);
diffuseColor.rgb = mix(diffuseColor.rgb, gr * vec3(.5, .34, .26), max(ru, drip * .28));`],
    ['roughnessmap_fragment', `#include <roughnessmap_fragment>
#ifdef FUSED
roughnessFactor = vRM.x;
#endif
roughnessFactor = clamp(roughnessFactor + ru * .5 + (nr.z - .5) * .5 + (fine - .5) * .3, .07, 1.);`],
    ['metalnessmap_fragment', `#include <metalnessmap_fragment>
#ifdef FUSED
metalnessFactor = vRM.y;
#endif`],
    ['normal_fragment_maps', `#include <normal_fragment_maps>
{ vec2 b = (nr.xy * 2. - 1.) * (.35 + ru * 1.6 + uW.x * .6) * (1. - smoothstep(.05, .3, length(fwidth(wc)))); normal = normalize(frameOf(-vViewPosition, normal, wc) * vec3(b, 1.)); }`],
    ['emissivemap_fragment', `#include <emissivemap_fragment>
if (uScan.y > uScan.x) totalEmissiveRadiance += vec3(.35, .9, 1.) * exp(-min(abs(vL - uScan.x), abs(vL - uScan.y)) * 4.) * 1.6;`],
    ['aomap_fragment', `#include <aomap_fragment>
{ vec3 nw = inverseTransformDirection(normal, viewMatrix); float rf = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2); totalEmissiveRadiance += uRim * rf * (.3 + .7 * saturate(nw.y * .8 + .45));
if (uCau * uW.z > .001) { float up = max(vW.y, 0.); totalEmissiveRadiance += (diffuseColor.rgb * .8 + .1) * vec3(.5, .95, 1.) * caustic(vec2(vW.x + vW.y * .35, vW.z * .4 + vW.y * 1.25) * .42, uTime * 1.5) * .8 * exp(-up * .17) * (1. - abs(nw.y) * .7) * uCau * uW.z; } }`]]);
}

/* What the X-ray leaves of the skin: edges, ribs and a faint film. */
export function ghost(scan, half = [0, 0, 0], mid = [0, 0, 0], rib = 0) {
  return patch(new T.MeshBasicMaterial({ color: '#e4faff', transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }), 'ghost', { uScan: scan, uHalf: { value: V(...half) }, uMid: { value: V(...mid) }, uRib: { value: rib } }, [['common', VERT + ' varying float vF;'], ['begin_vertex', PLACE], ['project_vertex', `#include <project_vertex>
vF = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));`]], [['common', `#include <common>
uniform vec2 uScan; uniform vec3 uHalf, uMid; uniform float uRib; ${VARY} varying float vF;`], ['color_fragment', `#include <color_fragment>
if (vL < uScan.x || vL > uScan.y) discard;
vec3 d = abs(uHalf - abs(vB - uMid)); float md = d.x + d.y + d.z - max(d.x, max(d.y, d.z)) - min(d.x, min(d.y, d.z));
float ln = uRib > 0. ? (1. - smoothstep(.03, .09, abs(fract(vB.x / uRib) - .5) * uRib)) * .5 : 1. - smoothstep(.05, .15, md);
diffuseColor.a = .05 + .5 * ln + (uRib > 0. ? .6 : .12) * pow(vF, 3.);`]]);
}
/* Normals and depth for the shading passes in air.js; honours the X-ray cut. */
export const shell = scan => patch(new T.MeshNormalMaterial(), 'shell', { uScan: scan }, [['common', VERT], ['begin_vertex', PLACE]], [['packing', '#include <packing>'], ['normal_pars_fragment', `#include <normal_pars_fragment>
uniform vec2 uScan; ${VARY}`], ['logdepthbuf_fragment', '#include <logdepthbuf_fragment>\nif (vL > uScan.x && vL < uScan.y) discard;']]);

/* ---------- the sea: waves, foam, light through the crests, a mirror, and caustics on the shallow floor ---------- */
export function water(deep) {
  const own = { uFlow: { value: 0 }, uSea: { value: 0 }, uShallow: { value: 0 }, uShip: { value: V() }, uSky: { value: new T.Color('#5fa8e6') }, uDeep: { value: new T.Color(deep) } };
  const m = patch(new T.MeshStandardMaterial({ color: '#fff', roughness: .12, envMapIntensity: 0 }), 'water', own, [['common', `#include <common>
varying vec3 vW; uniform float uTime, uFlow, uSea;${WAVES}`], ['begin_vertex', `#include <begin_vertex>
vec4 w0 = modelMatrix * vec4(position, 1.); if (uSea > .01) transformed.z += waves(w0.xz + vec2(uFlow, 0.), uTime, 5).x * 3.4 * uSea; vW = (modelMatrix * vec4(transformed, 1.)).xyz;`]], [
    ['common', `#include <common>
varying vec3 vW; uniform float uTime, uFlow, uSea, uShallow; uniform vec3 uShip, uSky, uDeep;${NOISE}${CAUSTIC}${WAVES}${MIRROR}`],
    ['normal_fragment_maps', `float far = length(vViewPosition); vec2 sea = vW.xz + vec2(uFlow, 0.); vec3 wv = waves(sea, uTime, far < 260. ? 17 : 11);
float calmK = (.35 + .65 * uSea) * 3.4 / (1. + far * .0035); vec3 nW = normalize(vec3(-wv.y * calmK, 1., -wv.z * calmK));
vec2 rip = vec2(fbm(vec3(sea * .9, uTime * .7)), fbm(vec3(sea.yx * .9 + 31., uTime * .7))) - .5; nW = normalize(nW + vec3(rip.x, 0., rip.y) * .32 / (1. + far * .012)); normal = normalize((viewMatrix * vec4(nW, 0.)).xyz);`],
    ['opaque_fragment', `{ vec3 vw = normalize(cameraPosition - vW), sunW = normalize((vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz);
float nv = max(dot(nW, vw), .001), fr = .02 + .98 * pow(1. - nv, 5.); float crest = smoothstep(-.02, .32, wv.x);
/* light that enters the back of a wave and leaves towards you */
float through = pow(max(dot(vw, -normalize(sunW + nW * .7)), 0.), 2.) * 1.3 + .3; vec3 body = uDeep * (.62 + .5 * crest) + vec3(.0, .34, .42) * crest * through * uSea * .55; body *= .5 + .5 * saturate(reflectedLight.directDiffuse.g * 1.5);
/* the shallow rim of the harbour */
float sh = uShallow * smoothstep(.0, 1., (length(vW.xz - uShip.xz) - 26.) / 22.); if (sh > .003) { vec2 fl = vW.xz - vw.xz / max(vw.y, .25) * 5. + nW.xz * 5.; body = mix(body, vec3(.02, .36, .5) * (.75 + .5 * fbm(vec3(fl * .12, 2.))) + vec3(.35, .85, .8) * caustic(fl * .2, uTime * 1.3) * .85, sh); }
vec4 mr = mirrorAt(vec3(vW.x + nW.x * 7., .1, vW.z + nW.z * 7.), clamp(far * .004, 0., 2.)); vec3 sky = mix(uSky, uDeep * 1.5, saturate(reflect(-vw, nW).y * 1.4)), refl = sky * (1. - mr.a) + mr.rgb;
vec3 col = mix(body, refl, max(fr, mr.a * (.16 + .5 * fr))) + reflectedLight.directSpecular * 1.1;
/* foam: along the hull, off the bow, behind the stern and on the highest crests */
vec2 l = vW.xz - uShip.xz; float az = abs(l.y), hw = 7.2 * (1. - pow(saturate((l.x - 17.) / 25.), 2.2)), aft = max(-40. - l.x, 0.), fwd = max(43. - l.x, 0.);
float churn = fbm(vec3(sea.x * .22, sea.y * .6, uTime * .35)), lace = fbm(vec3(sea.x * .75, sea.y * 1.5, uTime * .5 + 9.));
float edge = l.x > -41. && l.x < 43. ? exp(-max(az - hw, 0.) * .55) : 0., vee = exp(-abs(az - hw - fwd * .2) * (.5 / (1. + fwd * .03))) * exp(-fwd * .016) * step(l.x, 43.), prop = aft > 0. ? exp(-pow(az / (6.5 + aft * .09), 2.) * 1.4) * exp(-aft * .011) : 0.;
float foam = uSea * (edge * .75 + vee * .62 + prop * .85) * smoothstep(.3, .62, churn) + uSea * smoothstep(.3, .44, wv.x) * smoothstep(.5, .7, lace) * .5; foam = saturate(foam * (.45 + 1.2 * smoothstep(.38, .66, lace)));
outgoingLight = mix(col, vec3(.86, .94, 1.), foam * .9); }
#include <opaque_fragment>`]]);
  m.userData = own; return m;
}
/* A denser disc towards its middle, so nearby waves get real height. */
export function disc(radius, rings, turns) { const p = [], n = [], ix = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= turns; j++) { const r = radius * (i / rings) ** 2.2, a = j / turns * Math.PI * 2; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); n.push(0, 0, 1); } for (let i = 0; i < rings; i++) for (let j = 0; j < turns; j++) { const a = i * (turns + 1) + j, b = a + turns + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g; }

/* ---------- ground: glossy paint, or tar and concrete with puddles where the noise says so ---------- */
export function gloss(m, k, reach = 90, at = V()) {      // flat colour with a soft mirror in it, fading away from `at`
  const own = { uK: { value: k }, uReach: { value: reach }, uAt: { value: at } }; patch(m, 'gloss', own, [['common', '#include <common>\nvarying vec3 vW;'], ['begin_vertex', WORLD]], [['common', `#include <common>
varying vec3 vW; uniform float uK, uReach; uniform vec3 uAt;${NOISE}${MIRROR}`], ['opaque_fragment', `{ vec3 vw = normalize(cameraPosition - vW); float n = vn(vec3(vW.xz * .9, 3.)) - .5; vec4 mr = mirrorAt(vec3(vW.x + n * .5, .1, vW.z + n * .5), 1.6); float f = uK * (.3 + .7 * pow(1. - max(vw.y, 0.), 2.)) * (1. - smoothstep(uReach * .4, uReach, length(vW.xz - uAt.xz))); outgoingLight = outgoingLight * (1. - mr.a * f) + mr.rgb * f; }
#include <opaque_fragment>`]]); m.userData = own; return m;
}
export function paved(m, name, size, wet, slide = { value: 0 }) {
  return patch(m, 'paved', { uC: { value: tex[name] }, uNR: { value: tex[`${name}-nr`] }, uS: { value: size }, uWet: { value: wet }, uSlide: slide }, [['common', '#include <common>\nvarying vec3 vW;'], ['begin_vertex', WORLD]], [['common', `#include <common>
varying vec3 vW; uniform sampler2D uC, uNR; uniform float uS, uWet, uSlide;${NOISE}${TANGENT}${MIRROR}`], ['color_fragment', `#include <color_fragment>
vec2 gp = vW.xz + vec2(uSlide, 0.), gc = gp * uS; vec3 nr = texture2D(uNR, gc).xyz; float big = fbm(vec3(gp * .035, 1.)), mid = fbm(vec3(gp * .22, 5.));
diffuseColor.rgb *= texture2D(uC, gc).rgb * (.78 + .44 * big) * (.88 + .24 * mid); float pud = uWet * smoothstep(.5, .6, big * .72 + mid * .3), damp = uWet * smoothstep(.36, .6, big * .72 + mid * .3); diffuseColor.rgb *= 1. - .42 * damp;`],
    ['roughnessmap_fragment', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor * (.6 + .6 * nr.z), .07, max(pud, damp * .45)), .05, 1.);'],
    ['normal_fragment_maps', '{ vec2 b = (nr.xy * 2. - 1.) * 1.1 * (1. - pud) * (1. - smoothstep(.08, .5, length(fwidth(gc)))); normal = normalize(frameOf(-vViewPosition, normal, gc) * vec3(b, 1.)); }'],
    ['opaque_fragment', `{ vec3 vw = normalize(cameraPosition - vW); float f = (.05 + .95 * pow(1. - max(vw.y, 0.), 4.)) * max(pud, damp * .35); vec2 b = (nr.xy - .5) * (1. - pud) * 3.; vec4 mr = mirrorAt(vec3(vW.x + b.x, .1, vW.z + b.y), mix(3.2, .4, pud)); f = min(1., f + mr.a * pud * .28); outgoingLight = outgoingLight * (1. - mr.a * f) + mr.rgb * f; }
#include <opaque_fragment>`]]);
}

/* ---------- palms with real leaflets; sunlight passes through the thin leaves ---------- */
export function palmTree(rnd) {
  const p = [], n = [], c = [], l = [], a = V(), b = V(), tri = (x, y, z, col, leaf) => { const m = a.subVectors(y, x).cross(b.subVectors(z, x)).normalize(); if (leaf && m.y < 0) m.negate(); for (const q of [x, y, z]) { p.push(q.x, q.y, q.z); n.push(m.x, m.y, m.z); c.push(...col); l.push(leaf); } };
  const axis = k => V(1.35 * k * k, 7 * k, .25 * Math.sin(k * 3)), N = 14, S = 8, ring = i => { const k = i / N, o = axis(k), r = (.27 - .12 * k + (i ? 0 : .12)) * (i % 2 ? 1.07 : .95); return Array.from({ length: S + 1 }, (_, j) => V(o.x + Math.cos(j / S * 6.2832) * r, o.y, o.z + Math.sin(j / S * 6.2832) * r)); };
  for (let i = 0; i < N; i++) { const A = ring(i), B = ring(i + 1), t = i % 2 ? .85 : 1.1; for (let j = 0; j < S; j++) { const col = [.3 * t, .2 * t, .13 * t]; tri(A[j], B[j], B[j + 1], col, 0); tri(A[j], B[j + 1], A[j + 1], col, 0); } }
  const top = axis(1), up = V(0, 1, 0); for (let f = 0; f < 15; f++) {
    const az = f * 2.3999 + rnd() * .3, lift = .95 - f / 15 * 1.25 + rnd() * .15, len = 3.5 + rnd() * .9, dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-dir.z, 0, dir.x), at = k => top.clone().addScaledVector(dir, len * k * (1 - .12 * k)).addScaledVector(up, len * (lift * k - (.62 + lift * .45) * k * k)); const M = 24, tint = .8 + rnd() * .45;
    for (let i = 1; i < M; i++) { const k = i / M, o = at(k), q = at(Math.min(1, k + .03)), w = 1.05 * Math.sin(Math.PI * Math.min(1, k * .86 + .12)) ** .7, fw = q.clone().sub(o).normalize();
      if (i < M - 1) { const e = at((i + 1) / M), h = side.clone().multiplyScalar(.035); tri(o.clone().add(h), e.clone().add(h), e.clone().sub(h), [.32, .36, .12], .3); tri(o.clone().add(h), e.clone().sub(h), o.clone().sub(h), [.32, .36, .12], .3); }
      for (const s of [1, -1]) { const tip = o.clone().addScaledVector(side, s * w * .86).addScaledVector(fw, w * .55).addScaledVector(up, -w * (.28 + rnd() * .22)), mid = o.clone().lerp(tip, .45).addScaledVector(up, w * .09), wd = fw.clone().multiplyScalar(.075), y = rnd() * .12, g = [(.1 + y) * tint, (.3 + y * .7) * tint, .07 * tint]; tri(o.clone().add(wd), mid.clone().add(wd), mid.clone().sub(wd), g, 1); tri(o.clone().add(wd), mid.clone().sub(wd), o.clone().sub(wd), g, 1); tri(mid.clone().add(wd), tip, mid.clone().sub(wd), g, 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aLeaf', new T.Float32BufferAttribute(l, 1)); return g;
}
const SWAY = `#include <begin_vertex>
vf = aLeaf; { float ph = instanceMatrix[3].x * .3 + instanceMatrix[3].z; transformed.x += sin(uTime * 1.3 + ph) * .03 * transformed.y * transformed.y * .06; transformed.y += aLeaf * sin(uTime * 2.6 + position.x * 1.7 + position.z * 1.3 + ph) * .05; }`;
export const leafy = () => patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide }), 'leafy', {}, [['common', '#include <common>\nattribute float aLeaf; varying float vf; uniform float uTime;'], ['begin_vertex', SWAY]], [['common', '#include <common>\nvarying float vf; uniform vec3 uRim;'],
  ['aomap_fragment', `#include <aomap_fragment>
{ vec3 L = directionalLights[0].direction, v = normalize(vViewPosition); float back = saturate(-dot(normal, L) * .8 + .25), glow = pow(saturate(dot(v, -normalize(L + normal * .35))), 3.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.2, 1.45, .35) * vf * (back * .5 + glow * 1.5) + uRim * vf * .25 * pow(1. - saturate(abs(dot(normal, v))), 4.); }`]]);
export const leafyShell = () => patch(new T.MeshNormalMaterial({ side: T.DoubleSide }), 'leafyshell', {}, [['common', '#include <common>\nattribute float aLeaf; varying float vf; uniform float uTime;'], ['begin_vertex', SWAY]], []);

/* cargo in the X-ray glows a little by itself */
export const lit = () => patch(new T.MeshStandardMaterial({ map: tex.ply, roughness: .7 }), 'cargo', {}, [], [['emissivemap_fragment', 'totalEmissiveRadiance += diffuseColor.rgb * .42;']]);
