/* What lies between the camera and the port: a mirror for wet surfaces, then ambient occlusion, volumetric fog and clouds.
   Fog and occlusion are worked out in a small picture and laid over the finished frame, so the frame itself keeps its sharp edges. */
import * as T from '../vendor/three.min.js';
import { U, NOISE } from './look.js';

/* ---------- the port seen from below the ground, for water and puddles ---------- */
export function mirror(r, scene, hide) {
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), c = new T.PerspectiveCamera(), up = new T.Vector3(), at = new T.Vector3(), q = new T.Vector4(), pl = new T.Vector4(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); U.uMirror.value = rt.texture;
  c.layers.enable(2); return { rt, size(w, h) { rt.setSize(Math.max(8, w | 0), Math.max(8, h | 0)); },
    render(cam, h = .1) {
      cam.updateMatrixWorld(); c.position.copy(cam.position); c.position.y = 2 * h - c.position.y; up.set(0, 1, 0).transformDirection(cam.matrixWorld); up.y *= -1; cam.getWorldDirection(at); at.y *= -1; c.up.copy(up); c.lookAt(at.add(c.position)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
      U.uMirrorM.value.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      /* cut away everything below the surface */
      const e = c.projectionMatrix.elements, v = c.matrixWorldInverse.elements; pl.set(v[4], v[5], v[6], 0); pl.w = -(pl.x * (v[4] * h + v[12]) + pl.y * (v[5] * h + v[13]) + pl.z * (v[6] * h + v[14]));
      q.set((Math.sign(pl.x) + e[8]) / e[0], (Math.sign(pl.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); pl.multiplyScalar(2 / pl.dot(q)); e[2] = pl.x; e[6] = pl.y; e[10] = pl.z + 1; e[14] = pl.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      const bg = scene.background, on = U.uMirrorOn.value, seen = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); scene.background = null; U.uMirrorOn.value = 0; U.uMirror.value = null; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, c); r.setRenderTarget(null); U.uMirror.value = rt.texture; U.uMirrorOn.value = on; scene.background = bg; hide.forEach((o, i) => { o.visible = seen[i]; });
    } };
}

const FULL = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FX = `
varying vec2 vUv; uniform sampler2D tN, tD, tS; uniform mat4 uIP, uIV, uSM; uniform vec3 uCam, uSun, uA, uB, uKeep; uniform vec2 uProj; uniform int uSteps, uDots;
uniform float uTime, uAO, uR, uMist, uFall, uTop, uReach, uCloud, uShaft, uNear;${NOISE}
vec3 vp(vec2 uv){ float d = textureLod(tD, uv, 0.).r; vec4 p = uIP * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
float sunAt(vec3 p){ vec3 q = (uSM * vec4(p, 1.)).xyz; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.; return step(q.z - .0006, textureLod(tS, q.xy, 0.).r); }
float cloud(vec3 p, bool fine){ float h = (p.y - 6.) / 150.; if (h < 0. || h > 1.) return 0.; vec3 q = p + vec3(uTime * 26., 0., uTime * 2.); float c = vn(vec3(q.xz * .0085, 1.5)) * .65 + vn(vec3(q.xz * .021, 7.)) * .35, body = smoothstep(0., .1, h) * (1. - smoothstep(.05 + 1.25 * c * c, .16 + 1.5 * c * c, h));
  float d = c * 1.3 - .62 + (fine ? fbm(q * vec3(.03, .038, .03)) * 1.2 - .6 + (vn(q * .17) - .5) * .3 + (vn(q * .41) - .5) * .12 : vn(q * vec3(.03, .038, .03)) * .7 - .35); vec3 k = (p - uKeep) * vec3(.0075, .02, .011); d -= .9 * exp(-dot(k, k)); return clamp((d * 3. + .1) * body, 0., 1.); }
void main(){
  float d0 = textureLod(tD, vUv, 0.).r; bool sky = d0 > .99999; vec3 P = vp(vUv), n = normalize(textureLod(tN, vUv, 0.).xyz * 2. - 1.); ivec2 bp = ivec2(gl_FragCoord.xy) & 3; int bx = bp.x ^ bp.y; float turn = (float(((bx & 1) << 3) | ((bp.y & 1) << 2) | (bx & 2) | ((bp.y & 2) >> 1)) + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) / 16., ao = 1.;
  /* ambient occlusion: how much of the open sky above this point is hidden by its neighbours */
  if (!sky && uAO > .01) { vec2 rad = uProj * uR * .5 / -P.z; rad *= min(1., .12 / max(rad.y, 1e-4)); float s = 0., R2 = uR * uR; for (int i = 0; i < 16; i++) { if (i >= uDots) break; float a = (float(i) + .5) / float(uDots), g = float(i) * 2.3999632 + turn * 6.2831853; vec2 at = vUv + vec2(cos(g), sin(g)) * a * rad; if (at.x < 0. || at.x > 1. || at.y < 0. || at.y > 1.) continue; vec3 v = vp(at) - P; float vv = dot(v, v), f = max(R2 - vv, 0.); s += f * f * f * max((dot(v, n) - .004 * -P.z * .3 - .05) / (vv + .02), 0.); }
    ao = max(0., 1. - s * uR * 5. / (R2 * R2 * R2 * float(uDots)) * uAO); ao = mix(.34, 1., pow(ao, .85)); }
  vec3 W = (uIV * vec4(P, 1.)).xyz, dir = W - uCam; float len = length(dir); dir /= len; if (sky) len = 4000.; vec3 sum = vec3(0.); float T = 1., cs = dot(dir, uSun), dy = abs(dir.y) < 1e-4 ? 1e-4 : dir.y;
  if (uMist > .001) { float a = (0. - uCam.y) / dy, b = (uTop - uCam.y) / dy, t0 = max(min(a, b), 0.), t1 = min(min(max(a, b), len), uReach); if (t1 > t0) { float dt = (t1 - t0) / float(uSteps), ph = .55 + .75 * pow(max(cs, 0.), 6.);
    for (int i = 0; i < 48; i++) { if (i >= uSteps || T < .03) break; vec3 p = uCam + dir * (t0 + (float(i) + turn) * dt); float q = uMist * exp(-max(p.y, 0.) * uFall) * (.25 + 1.5 * smoothstep(.34, .68, fbm(p * vec3(.018, .034, .018) + vec3(uTime * .05, -uTime * .02, uTime * .03)))) * (1. - smoothstep(uTop * .6, uTop, p.y)) * smoothstep(uNear * .35, uNear * .9, t0 + float(i) * dt), al = 1. - exp(-q * dt); float lt = mix(1., sunAt(p), uShaft); sum += T * al * mix(uA, uB, lt * ph); T *= 1. - al; } } }
  if (uCloud > .01) { float a = (6. - uCam.y) / dy, b = (156. - uCam.y) / dy, t0 = max(min(a, b), 0.), t1 = min(min(max(a, b), len), 1000.); if (t1 > t0) { float hg = .75 + .9 * pow(max(cs, 0.), 5.);
    for (int i = 0; i < 48; i++) { if (i >= uSteps || T < .03) break; float s0 = float(i) / float(uSteps), s1 = float(i + 1) / float(uSteps), a0 = pow(s0, 1.7), dt = (pow(s1, 1.7) - a0) * (t1 - t0), t = t0 + a0 * (t1 - t0) + turn * dt; vec3 p = uCam + dir * t; float q = cloud(p, true) * uCloud * smoothstep(uNear * .55, uNear * 1.05, t) * (1. - smoothstep(450., 1000., t)); if (q < .01) continue; float al = 1. - exp(-q * dt * .11);
      /* sunlight that still gets through towards the sun, plus light scattered inside the cloud */
      float o = cloud(p + uSun * 9., false) * 9. + cloud(p + uSun * 26., false) * 20.; float lt = exp(-o * .085) * .85 + exp(-o * .02) * .25, h = p.y / 150.; vec3 c = mix(vec3(.38, .69, .9), vec3(1.), clamp(lt * hg * (1. - .3 * exp(-q * 5.)) + h * .3 - .08, 0., 1.)); sum += T * al * c; T *= 1. - al; } } }
  gl_FragColor = vec4(sum, T * ao); }`;
const LAY = `
varying vec2 vUv; uniform sampler2D tF, tD; uniform vec2 uPx, uNF;
float z(vec2 u){ return uNF.x * uNF.y / (uNF.y - textureLod(tD, u, 0.).r * (uNF.y - uNF.x)); }
void main(){ float m = z(vUv), w = 0.; vec4 s = vec4(0.); for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { vec2 u = vUv + (vec2(x, y) - .5) * uPx; float k = 1. / (.02 + abs(z(u) - m) / m * 14.); s += textureLod(tF, u, 0.) * k; w += k; } gl_FragColor = s / w; }`;

/* ---------- fog, clouds and occlusion ---------- */
export function atmosphere(r) {
  const G = new T.WebGLRenderTarget(4, 4, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }), F = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
  const u = { uN: U.uN, uTime: U.uTime, tN: { value: G.texture }, tD: { value: G.depthTexture }, tS: { value: null }, uIP: { value: null }, uIV: { value: null }, uSM: { value: null }, uCam: { value: null }, uSun: { value: new T.Vector3(-.42, .78, .34).normalize() }, uProj: { value: new T.Vector2() }, uSteps: { value: 32 }, uDots: { value: 14 }, uAO: { value: 1 }, uR: { value: 6 }, uMist: { value: 0 }, uFall: { value: .05 }, uTop: { value: 60 }, uReach: { value: 700 }, uShaft: { value: 1 }, uNear: { value: 100 }, uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uCloud: { value: 0 }, uKeep: { value: new T.Vector3() } }, l = { tF: { value: F.texture }, tD: u.tD, uPx: { value: new T.Vector2() }, uNF: { value: new T.Vector2() }, uZ: { value: 0 } };
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const fx = new T.ShaderMaterial({ uniforms: u, vertexShader: FULL, fragmentShader: FX, depthTest: false, depthWrite: false }), lay = new T.ShaderMaterial({ uniforms: l, vertexShader: 'uniform float uZ; ' + FULL.replace('0., 1.)', 'uZ, 1.)'), fragmentShader: LAY, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  const warm = compile => [[F, fx], [null, lay]].map(([rt, m]) => { quad.material = m; r.setRenderTarget(rt); const p = compile(qs, qc); r.setRenderTarget(null); return p; });
  return { u, fx, lay, G, F, warm, size(w, h) { w = Math.max(8, w | 0); h = Math.max(8, h | 0); G.setSize(w, h); F.setSize(w, h); l.uPx.value.set(1 / w, 1 / h); },
    render(scene, cam, list, sun, behind = 0) {      // behind: lay the clouds at this distance, so whatever is nearer keeps its own sharp outline
      const bg = scene.background; scene.background = null; for (const o of list) { o.userData.m = o.material; o.material = o.userData.g; } cam.layers.set(1); r.setRenderTarget(G); r.setClearColor(0x8080ff, 1); r.clear(); r.render(scene, cam); cam.layers.set(0); for (const o of list) o.material = o.userData.m; scene.background = bg;
      u.tS.value = sun.shadow.map.depthTexture; u.uSM.value = sun.shadow.matrix; u.uIP.value = cam.projectionMatrixInverse; u.uIV.value = cam.matrixWorld; u.uCam.value = cam.position; u.uProj.value.set(cam.projectionMatrix.elements[0], cam.projectionMatrix.elements[5]); l.uNF.value.set(cam.near, cam.far);
      quad.material = fx; r.setRenderTarget(F); r.render(qs, qc); r.setRenderTarget(null); quad.material = lay; lay.depthTest = behind > 0; l.uZ.value = behind ? new T.Vector3(0, 0, -behind).applyMatrix4(cam.projectionMatrix).z : 0; const a = r.autoClear; r.autoClear = false; r.render(qs, qc); r.autoClear = a;
    } };
}
