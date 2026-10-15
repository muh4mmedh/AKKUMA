// WebGL compositor for the 3D cut of "It Works On My Machine".
//
// Per frame:
//   1. ../claude/video.js draws lyrics, scenes and chrome on a transparent 2D canvas.
//   2. A ray-marched / procedural "world" shader is drawn at half resolution:
//      synthwave night, neon city flyover, server-rack corridor, hyperspace tunnel,
//      nebula, spotlight void, synthwave sunrise. It cross-fades between worlds.
//   3. The 2D layer is composited over it with a slight floating 3D tilt.
//   4. Bloom (two blur levels), chromatic aberration, glitch slices, vignette,
//      scanlines and film grain are applied.
// Like the 2D engine, everything is a pure function of song time.
(() => {
'use strict';
const W = 1920, H = 1080, BW = 960, BH = 540;
const L = window.LYRICS, B = window.BEATS;
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
const layer = document.getElementById('layer');

// ───────── world schedule ─────────
// 0 synth night · 1 city · 2 corridor · 3 tunnel · 4 nebula · 5 void · 6 synth sunrise
const WORLD = [
  0, 0, 0, 0, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  2, 2, 2, 2,
  3, 3, 3, 3, 3, 3, 4, 3, 3,
  4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
  5, 5, 5,
  3, 3, 3, 3, 3, 3, 4, 3, 3,
  6, 6, 6, 6, 2, 6, 6,
];
const EVENTS = [{ t: -10, w: 0 }];
L.forEach((l, i) => { if (WORLD[i] !== EVENTS[EVENTS.length - 1].w) EVENTS.push({ t: l.s - 0.15, w: WORLD[i] }); });
const XFADE = 0.7;

// Camera travel = integral of a per-section speed (precomputed so it is deterministic).
const secAt = t => { let s = 'intro'; for (const l of L) { if (l.s - 0.15 <= t) s = l.sec; else break; } return s; };
const SPEED = { intro: 0.45, verse1: 1.0, pre: 1.6, chorus: 4.2, verse2: 0.55, bridge: 0.12, final: 5.5, outro: 0.5 };
const TRAVEL = new Float32Array(270 * 60 + 2);
for (let i = 1; i < TRAVEL.length; i++) {
  const t = i / 60, sec = secAt(t);
  let sp = SPEED[sec];
  if (sec === 'pre') sp = 1.4 + 2.2 * Math.min(1, Math.max(0, (t - 75.6) / 15.6));
  TRAVEL[i] = TRAVEL[i - 1] + sp / 60;
}
const travelAt = t => { const x = Math.max(0, Math.min(TRAVEL.length - 2, t * 60)), i = Math.floor(x); return TRAVEL[i] + (TRAVEL[i + 1] - TRAVEL[i]) * (x - i); };

// Beats (same grid the 2D engine uses).
const BT = B.t, BS = B.s;
const bIdx = t => { if (t < BT[0]) return -1; let lo = 0, hi = BT.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (BT[m] <= t) lo = m; else hi = m - 1; } return lo; };
const DOWN = (() => { const s = [0, 0, 0, 0]; BS.forEach((v, i) => { s[i % 4] += v; }); return s.indexOf(Math.max(...s)); })();
function lastDown(t) { let i = bIdx(t); while (i >= 0 && i % 4 !== DOWN) i--; return i < 0 ? -10 : BT[i]; }
const COMMA_T = [L[42].w[L[42].w.length - 1][1], L[43].w[L[43].w.length - 1][1]];

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ───────── shaders ─────────
const VS = `#version 300 es
layout(location=0) in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const COMMON = `#version 300 es
precision highp float;
out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h11(float p){ return fract(sin(p * 127.1) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
`;

const WORLD_FS = COMMON + `
uniform vec2 uRes, uShake;
uniform float uT, uTravel, uBeat, uBass, uChaos, uDawn, uSun, uFlash, uRing, uFire;
uniform vec3 uAcc;
uniform int uW0, uW1; uniform float uMix;

vec3 stars(vec2 uv, float dens, float tw){
  vec3 c = vec3(0);
  for (int l = 0; l < 2; l++){
    float sc = 60. + float(l) * 70.; vec2 g = uv * sc, id = floor(g); float r = h21(id + float(l) * 17.);
    if (r > 1. - dens){ vec2 f = fract(g) - .5 - (vec2(h21(id + 3.), h21(id + 7.)) - .5) * .6;
      c += vec3(smoothstep(.07, 0., length(f))) * (.6 + .4 * sin(uT * tw * (1. + r * 3.) + r * 40.)); }
  }
  return c;
}

// 0 / 6: synthwave horizon, neon grid floor, striped sun, mountains
vec3 synth(vec2 uv, float dawn){
  float hy = -0.02;
  float sunY = hy + mix(-0.28, 0.2, uSun) + 0.1 * dawn;
  vec2 sc = vec2(0., sunY);
  vec3 skyTop = mix(vec3(.012, .006, .04), vec3(.12, .08, .32), dawn);
  vec3 skyHor = mix(vec3(.30, .04, .34), vec3(.78, .32, .22), dawn);
  vec3 col;
  if (uv.y > hy){
    float h = uv.y - hy;
    col = mix(skyHor, skyTop, smoothstep(0., .55, h));
    col += stars(uv, .022, 2.) * (1. - dawn) * smoothstep(.05, .3, h);
    float R = .24, r = length(uv - sc);
    vec3 sunCol = mix(mix(uAcc, vec3(1., .2, .55), .55), vec3(1., .88, .35), smoothstep(-R, R, uv.y - sc.y));
    float sy = (uv.y - sc.y) / R, stripe = 1.;
    if (sy < .25){ float k = fract(sy * 7. + uT * .35); stripe = step(clamp((.25 - sy) * .45, 0., .6), k); }
    float disc = smoothstep(R, R - .004, r) * stripe;
    col = mix(col, sunCol * mix(.95, .8, dawn), disc);
    col += sunCol * .2 * exp(-max(r - R, 0.) * 7.) * (1. + .6 * uBeat);
    float m = hy + .02 + .13 * fbm(vec2(uv.x * 2.2 + 3., 1.)) * smoothstep(.05, .9, abs(uv.x) + .1);
    if (uv.y < m){ col = mix(vec3(.025, .008, .05), skyHor * .22, smoothstep(m - .06, m, uv.y));
      col += mix(uAcc, vec3(1., .3, .8), .4) * .8 * smoothstep(.005, 0., abs(uv.y - m)); }
  } else {
    float d = hy - uv.y, z = .32 / d;
    vec2 g = vec2(uv.x * z * .9, z + uTravel * 2.);
    vec2 gd = .5 - abs(fract(g) - .5), w = fwidth(g) * 1.3;
    float line = max(1. - smoothstep(0., w.x, gd.x), 1. - smoothstep(0., w.y, gd.y));
    vec3 gc = mix(uAcc, vec3(1., .25, .8), .35);
    col = vec3(.02, .0, .035) + gc * line * exp(-z * .05) * (1.25 + 1.4 * uBeat);
    col += skyHor * .55 * exp(-d * 14.);
    col += mix(uAcc, vec3(1., .6, .3), dawn) * .3 * exp(-abs(uv.x) * 5.) * exp(-d * 4.) * uSun;
  }
  return col;
}

// 1: neon city flyover (ray-marched box field with a clear avenue)
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float cityH(vec2 id){ float r = h21(id); return 1.5 + 10. * r * r; }
float cityMap(vec3 p, out vec2 cid){
  vec2 id = floor((p.xz + vec2(2.5, 0.)) / 5.);
  vec2 q = mod(p.xz + vec2(2.5, 0.), 5.) - 2.5;
  cid = id;
  float h = cityH(id);
  float d = sdBox(vec3(q.x, p.y - h * .5, q.y), vec3(1.6, h * .5, 1.6));
  if (id.x == 0.) d = 3.3 - abs(p.x);
  return min(d, p.y);
}
vec3 city(vec2 uv){
  vec3 ro = vec3(0., 4.0 + sin(uT * .25) * .8, uTravel * 9.);
  vec3 rd = normalize(vec3(uv.x, uv.y - .14, 1.1));
  float rl = sin(uT * .2) * .07; rd.xy = mat2(cos(rl), -sin(rl), sin(rl), cos(rl)) * rd.xy;
  float dist = 0.; vec2 cid; bool hit = false;
  for (int i = 0; i < 64; i++){ float hh = cityMap(ro + rd * dist, cid); if (hh < .01){ hit = true; break; } dist += min(hh * .8, 2.5); if (dist > 95.) break; }
  vec3 sky = mix(vec3(.008, .015, .05), uAcc * .3, exp(-max(uv.y + .05, 0.) * 5.)) + stars(uv, .015, 1.5) * .6;
  if (!hit) return sky;
  vec3 p = ro + rd * dist, col;
  if (p.y < .02){
    vec2 g = abs(fract(p.xz * .2) - .5);
    col = vec3(.008, .01, .02) + uAcc * smoothstep(.485, .5, max(g.x, g.y)) * .5;
    col += uAcc * 1.2 * step(abs(p.x), .07) * step(.5, fract(p.z * .25));
    col += uAcc * .12 * exp(-abs(p.x) * .6);
  } else {
    vec2 wc = floor(vec2((p.x + p.z) * 3.4, p.y * 4.)), wf = fract(vec2((p.x + p.z) * 3.4, p.y * 4.));
    float lit = step(.58, h21(wc + cid * 13.)) * step(.2, wf.x) * step(wf.x, .8) * step(.25, wf.y) * step(wf.y, .75);
    col = vec3(.012, .016, .03) + lit * mix(uAcc, vec3(1., .85, .6), h21(wc)) * .75;
    col += uAcc * smoothstep(.12, 0., abs(p.y - cityH(cid))) * .85 * (1. + .6 * uBeat);
  }
  return mix(sky * .7 + uAcc * .1, col, exp(-dist * .032));
}

// 2: server-rack corridor with blinking LEDs
vec3 corridor(vec2 uv){
  vec3 ro = vec3(0., 1.6, uTravel * 9.);
  vec3 rd = normalize(vec3(uv.x, uv.y, 1.0));
  float tx = abs(rd.x) > 1e-4 ? (sign(rd.x) * 2.2 - ro.x) / rd.x : 1e9;
  float ty = rd.y > 0. ? (3.2 - ro.y) / rd.y : -ro.y / rd.y;
  bool wall = tx < ty; float tt = min(tx, ty);
  vec3 p = ro + rd * tt, col;
  if (wall){
    vec2 w = vec2(p.z, p.y);
    float gap = step(.93, fract(w.x / 1.4));
    vec2 led = vec2(floor(w.x * 10.), floor(w.y * 8.)), lf = fract(vec2(w.x * 10., w.y * 8.));
    float on = step(.55, h21(led)) * step(0., sin(uT * (2. + h21(led + 2.) * 9.) + h21(led) * 30.));
    vec3 ledc = mix(uAcc, vec3(.25, 1., .45), step(.7, h21(led + 5.)));
    col = vec3(.035, .035, .045) * (1. - gap) + ledc * smoothstep(.28, .08, length(lf - .5)) * on * 1.7 * (1. + uBeat);
    col *= step(.3, p.y) * step(p.y, 2.9) * .85 + .15;
  } else if (rd.y > 0.){
    col = vec3(.02) + vec3(1., .92, .78) * step(abs(p.x), .32) * step(.4, fract(p.z / 3.)) * 1.5;
  } else {
    vec2 g = abs(fract(p.xz * vec2(1., .5)) - .5);
    col = vec3(.012) + uAcc * .28 * smoothstep(.47, .5, max(g.x, g.y)) + uAcc * .16 * exp(-abs(p.x) * 1.5);
  }
  col = mix(uAcc * .14, col, exp(-tt * .045));
  col += vec3(1., .05, .1) * uChaos * .14 * (.5 + .5 * sin(uT * 6.));
  return col;
}

// 3: hyperspace tunnel with shockwave rings
vec3 tunnel(vec2 uv){
  float r = length(uv), a = atan(uv.y, uv.x);
  float z = .35 / max(r, .001) + uTravel * 3.;
  float u = a / 6.2831853 * 24.;
  vec2 g = vec2(u, z * 2.), gf = abs(fract(g) - .5);
  float edge = smoothstep(.42, .5, max(gf.x, gf.y));
  float cellOn = step(.75, h21(floor(g))) * (.5 + .5 * sin(uT * 4. + h21(floor(g)) * 20.));
  vec3 base = uAcc * (edge * 1.25 + cellOn * .55);
  float st = h21(vec2(floor(u * 2.), 3.));
  base += vec3(1.) * smoothstep(.95, 1., st) * pow(fract(z * .5 + st * 10.), 3.) * 1.8;
  if (uFire > 0.) base += uFire * fbm(vec2(a * 3., z * .8 - uT * 2.)) * vec3(1., .42, .1) * 1.4;
  vec3 col = base * smoothstep(0., .45, r);
  col += mix(uAcc, vec3(1.), .4) * .28 * exp(-r * 8.) * (1. + 1.4 * uBass);
  col += mix(uAcc, vec3(1.), .6) * exp(-abs(r - uRing) * 30.) * (1. - smoothstep(0., 1.3, uRing)) * 1.5;
  return col;
}

// 4: domain-warped nebula with drifting bokeh
vec3 nebula(vec2 uv){
  vec2 p = uv * 1.6 + vec2(uTravel * .15, uT * .02);
  vec2 q = vec2(fbm(p), fbm(p + 5.2));
  float f = fbm(p + 3. * q + vec2(uT * .03, 0.));
  vec3 c1 = vec3(.05, .015, .12), c2 = mix(uAcc, vec3(.9, .3, .8), .4), c3 = vec3(.2, .5, 1.);
  vec3 col = mix(c1, c2 * .9, smoothstep(.35, .85, f));
  col = mix(col, c3 * .6, smoothstep(.6, .95, q.x) * .45);
  col += stars(uv + vec2(uTravel * .02, 0.), .03, 2.);
  for (int i = 0; i < 12; i++){
    float fi = float(i);
    vec2 bp = vec2(mod(h11(fi) * 3.6 - uT * .03 * (1. + h11(fi + 3.)), 3.6) - 1.8, h11(fi + 7.) * 1.1 - .55);
    float s = .02 + .05 * h11(fi + 9.);
    col += c2 * .3 * smoothstep(s, s * .6, length(uv - bp));
  }
  return col;
}

// 5: black void, spotlight cone, dust, golden burst on "comma"
vec3 voidW(vec2 uv){
  vec3 col = vec3(.004);
  float cw = .07 + (.5 - uv.y) * .33;
  col += vec3(1., .95, .82) * smoothstep(cw, cw * .25, abs(uv.x)) * smoothstep(-.6, .5, uv.y) * .11;
  for (int i = 0; i < 40; i++){
    float fi = float(i);
    vec2 dp = vec2((h11(fi) - .5) * .7, fract(h11(fi + 1.) - uT * .02 * (.5 + h11(fi + 2.))) * 1.2 - .6);
    float s = .003 + .004 * h11(fi + 5.);
    col += vec3(1., .9, .6) * .7 * smoothstep(s, 0., length(uv - dp)) * smoothstep(cw * 1.3, 0., abs(dp.x));
  }
  vec2 c = uv - vec2(-.02, .1);
  float rays = pow(.5 + .5 * sin(atan(c.y, c.x) * 14. + uT * .7), 6.);
  col += vec3(1., .78, .2) * uFlash * (exp(-length(c) * 5.) * .9 + rays * exp(-length(c) * 2.2) * .5);
  return col;
}

vec3 world(int id, vec2 uv){
  if (id == 0) return synth(uv, 0.);
  if (id == 1) return city(uv);
  if (id == 2) return corridor(uv);
  if (id == 3) return tunnel(uv);
  if (id == 4) return nebula(uv);
  if (id == 5) return voidW(uv);
  return synth(uv, uDawn);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y + uShake;
  vec3 c = world(uW1, uv);
  if (uMix < 1.) c = mix(world(uW0, uv), c, uMix);
  o = vec4(c, 1.);
}`;

const COMP_FS = COMMON + `
uniform vec2 uRes, uTilt; uniform float uZoom, uCA;
uniform sampler2D uBg, uUI;
vec4 ui(vec2 uu){ return (uu.x < 0. || uu.x > 1. || uu.y < 0. || uu.y > 1.) ? vec4(0) : texture(uUI, uu); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 bg = texture(uBg, uv).rgb;
  vec2 p = uv - .5;
  float w = 1. + p.x * uTilt.x + p.y * uTilt.y;
  vec2 uu = .5 + p / w * uZoom;
  vec4 u = ui(uu);
  float halo = 0.;
  for (int i = 0; i < 8; i++){ float a = float(i) * .785398 + .39; vec2 dv = vec2(cos(a), sin(a)) / uRes;
    halo += ui(uu + dv * 16.).a + .6 * ui(uu + dv * 38.).a; }
  bg *= 1. - .62 * clamp(halo / 5., 0., 1.);
  if (uCA > 0.){ vec2 d = (uu - .5) * uCA; vec4 ur = ui(uu + d), ub = ui(uu - d);
    u.rgb = vec3(ur.r * ur.a, u.g * u.a, ub.b * ub.a) / max(max(ur.a, max(u.a, ub.a)), 1e-4); u.a = max(u.a, max(ur.a, ub.a)); }
  o = vec4(mix(bg, u.rgb, u.a), 1.);
}`;

const BRIGHT_FS = COMMON + `
uniform vec2 uRes; uniform sampler2D uSrc; uniform float uThr;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes, px = .5 / uRes;
  vec3 c = (texture(uSrc, uv + vec2(-px.x, -px.y)).rgb + texture(uSrc, uv + vec2(px.x, -px.y)).rgb
          + texture(uSrc, uv + vec2(-px.x, px.y)).rgb + texture(uSrc, uv + vec2(px.x, px.y)).rgb) * .25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(uThr, uThr + .35, l), 1.);
}`;

const BLUR_FS = COMMON + `
uniform vec2 uRes, uDir; uniform sampler2D uSrc;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes, d = uDir / uRes;
  vec3 c = texture(uSrc, uv).rgb * .227027;
  c += (texture(uSrc, uv + d * 1.384615).rgb + texture(uSrc, uv - d * 1.384615).rgb) * .316216;
  c += (texture(uSrc, uv + d * 3.230769).rgb + texture(uSrc, uv - d * 3.230769).rgb) * .070270;
  o = vec4(c, 1.);
}`;

const FINAL_FS = COMMON + `
uniform vec2 uRes; uniform sampler2D uComp, uB1, uB2;
uniform float uBloom, uGlitch, uGSeed, uFade, uGrain, uCA, uScan, uFlashW;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  if (uGlitch > 0.){ float sl = floor(uv.y * 22.); if (h11(sl + uGSeed) > .5) uv.x += (h11(sl * 3.1 + uGSeed) - .5) * .14 * uGlitch; }
  vec2 d = (uv - .5) * uCA;
  vec3 c = vec3(texture(uComp, uv + d).r, texture(uComp, uv).g, texture(uComp, uv - d).b);
  c += (texture(uB1, uv).rgb * .8 + texture(uB2, uv).rgb * 1.2) * uBloom;
  float v = smoothstep(1.2, .35, length((uv - .5) * vec2(1.55, 1.)));
  c *= mix(.5, 1., v);
  c *= 1. - .05 * uScan * step(.5, fract(gl_FragCoord.y * .25));
  c += (h21(gl_FragCoord.xy + uGrain) - .5) * .045;
  c += uFlashW;
  o = vec4(c * (1. - uFade), 1.);
}`;

// ───────── GL plumbing ─────────
function prog(fs) {
  const mk = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const loc = {};
  return { p, u(name) { if (!(name in loc)) loc[name] = gl.getUniformLocation(p, name); return loc[name]; } };
}
function target(w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h };
}
const P = { world: prog(WORLD_FS), comp: prog(COMP_FS), bright: prog(BRIGHT_FS), blur: prog(BLUR_FS), final: prog(FINAL_FS) };
const T = { bg: target(BW, BH), comp: target(W, H), b1: target(480, 270), b1t: target(480, 270), b2: target(240, 135), b2t: target(240, 135) };
const uiTex = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, uiTex);
[[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

function pass(pr, dst, uniforms, texs = []) {
  gl.useProgram(pr.p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
  gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H);
  texs.forEach(([name, tex], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u(name), i); });
  for (const [k, v] of Object.entries(uniforms)) {
    const l = pr.u(k); if (l === null) continue;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (v.i !== undefined) gl.uniform1i(l, v.i);
    else if (v.length === 2) gl.uniform2fv(l, v);
    else gl.uniform3fv(l, v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function blur(src, tmp, spread) {
  pass(P.blur, tmp, { uRes: [tmp.w, tmp.h], uDir: [spread, 0] }, [['uSrc', src.tex]]);
  pass(P.blur, src, { uRes: [src.w, src.h], uDir: [0, spread] }, [['uSrc', tmp.tex]]);
}

// ───────── frame ─────────
window.renderFrame = (t, freq) => {
  t = Math.max(0, t);
  const info = window.renderLayer(t, freq);

  let k = 0; for (let i = 0; i < EVENTS.length; i++) if (EVENTS[i].t <= t) k = i;
  const w1 = EVENTS[k].w, w0 = k > 0 ? EVENTS[k - 1].w : w1, mixK = k > 0 ? clamp((t - EVENTS[k].t) / XFADE) : 1;
  let bass = 0; if (freq) { for (let i = 1; i < 9; i++) bass += freq[i]; bass /= 8 * 255; }
  const flash = COMMA_T.reduce((a, tc) => a + (t >= tc ? Math.exp(-(t - tc) * 1.3) : 0), 0);
  const fadeIn = 1 - clamp(t / 0.8), fadeOut = clamp((t - 265.6) / 2.0);
  const chaos = info.ch;

  pass(P.world, T.bg, {
    uRes: [BW, BH], uShake: [info.sx / H * 0.6, -info.sy / H * 0.6], uT: t, uTravel: travelAt(t),
    uBeat: info.bp, uBass: bass, uChaos: chaos, uAcc: hex(info.a),
    uDawn: clamp((t - 232) / 16), uSun: (w1 === 6 || w0 === 6) ? 1 : clamp((t - 0.5) / 9),
    uFlash: Math.min(1.2, flash), uRing: (t - lastDown(t)) * 1.7, uFire: info.sec === 'final' ? 1 : 0,
    uW0: { i: w0 }, uW1: { i: w1 }, uMix: mixK,
  });

  gl.bindTexture(gl.TEXTURE_2D, uiTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const calm = info.sec === 'bridge' ? 0.35 : 1;
  pass(P.comp, T.comp, {
    uRes: [W, H], uTilt: [Math.sin(t * 0.21) * 0.05 * calm, Math.cos(t * 0.16) * 0.035 * calm],
    uZoom: 1 - 0.014 * info.bp * (0.3 + chaos), uCA: 0.006 * chaos * info.bp + 0.02 * info.glitch,
  }, [['uBg', T.bg.tex], ['uUI', uiTex]]);

  pass(P.bright, T.b1, { uRes: [480, 270], uThr: 0.5 }, [['uSrc', T.comp.tex]]);
  blur(T.b1, T.b1t, 1.6);
  pass(P.bright, T.b2, { uRes: [240, 135], uThr: 0.0 }, [['uSrc', T.b1.tex]]);
  blur(T.b2, T.b2t, 2.2);
  blur(T.b2, T.b2t, 3.4);

  pass(P.final, null, {
    uRes: [W, H], uBloom: info.sec === 'bridge' ? 1.2 : 0.8, uGlitch: info.glitch, uGSeed: info.glitchSeed % 1000,
    uFade: Math.max(fadeIn, fadeOut), uGrain: Math.round(t * 60) % 997, uCA: 0.0012 + 0.0045 * chaos * info.bp,
    uScan: 0.4 + chaos, uFlashW: 0.1 * info.glitch,
  }, [['uComp', T.comp.tex], ['uB1', T.b1.tex], ['uB2', T.b2.tex]]);
  return info;
};
})();
