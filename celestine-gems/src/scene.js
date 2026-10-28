import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createBrilliantGeometry } from './gemGeometry.js';
import { gemState } from './state.js';


const UNHEATED = new THREE.Color('#3d6bff');
const HEATED = new THREE.Color('#2350ff');
const UNHEATED_DEEP = new THREE.Color('#1c3fd6');
const HEATED_DEEP = new THREE.Color('#1030e0');

const sparkleVertex = /* glsl */ `
  attribute float aPhase;
  attribute float aScale;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  varying float vTwinkle;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float t = 0.5 + 0.5 * sin(uTime * (1.2 + aScale) + aPhase);
    vTwinkle = mix(0.6, pow(t, 6.0), uTwinkle);
    gl_PointSize = uSize * aScale * uPixelRatio * (0.35 + vTwinkle) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const sparkleFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = pow(smoothstep(0.5, 0.0, d), 4.0);
    float rays = max(0.0, 1.0 - abs(uv.x * uv.y) * 420.0) * smoothstep(0.5, 0.05, d);
    float a = (core + rays * 0.7) * vTwinkle * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

function createPoints({ count, spread, inner = 0, size, color, twinkle, opacity }) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3().randomDirection();
    const r = inner + Math.random() * (spread - inner);
    positions.set([dir.x * r * 1.6, dir.y * r, dir.z * r - (inner ? 0 : 2)], i * 3);
    phases[i] = Math.random() * Math.PI * 2;
    scales[i] = 0.4 + Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: sparkleVertex,
    fragmentShader: sparkleFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uPixelRatio: { value: 1 },
      uTwinkle: { value: twinkle },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
  });
  return new THREE.Points(geometry, material);
}

// A dark studio with blue and white softboxes — gives the facets sapphire-tinted reflections and crisp glints.
function createEnvironmentScene() {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#0b1650');
  const panel = (color, intensity, w, h, position) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    );
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    env.add(mesh);
  };
  panel('#ffffff', 6, 3, 0.6, [0, 5, 2]);
  panel('#ffffff', 4, 0.5, 4, [-5, 1, 3]);
  panel('#cfe0ff', 3, 0.5, 4, [5, -1, 2]);
  panel('#2f5bff', 2.5, 8, 3, [0, -4, -3]);
  panel('#1d3cff', 2, 6, 6, [0, 0, -6]);
  panel('#7fa2ff', 3, 2, 2, [3, 3, -3]);
  panel('#ffffff', 5, 1, 1, [-2, 2, 5]);
  return env;
}

function createGlowPlane() {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color('#1d3cff') }, uIntensity: { value: 0.55 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uIntensity; varying vec2 vUv;
        void main(){ float d = distance(vUv, vec2(0.5)); float a = pow(smoothstep(0.5, 0.0, d), 2.2) * uIntensity; gl_FragColor = vec4(uColor, a); }
      `,
    }),
  );
}

// Thin light blades behind the stone — the transmissive material refracts them into caustics.
function createLightBlades() {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color('#9fc0ff') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec2 vUv;
      void main(){ float a = smoothstep(0.5,0.0,abs(vUv.y-0.5)) * smoothstep(0.5,0.1,abs(vUv.x-0.5)); gl_FragColor = vec4(uColor, a * 0.4); }
    `,
  });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.12), material);
    blade.rotation.z = (i / 4) * Math.PI;
    blade.position.z = -1.6;
    group.add(blade);
  }
  return group;
}

export function createScene(canvas, { lowPower = false } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !lowPower,
    powerPreference: 'high-performance',
  });
  const pixelRatio = Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070f');

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(createEnvironmentScene(), 0.02).texture;

  const glow = createGlowPlane();
  glow.position.z = -4;
  scene.add(glow);

  // ── The stone ──────────────────────────────────────────────
  const gem = new THREE.Group();
  const geometry = createBrilliantGeometry();
  const shell = new THREE.MeshPhysicalMaterial({
    color: UNHEATED.clone(),
    metalness: 0,
    roughness: 0,
    transmission: 1,
    thickness: 1.4,
    ior: 1.77, // corundum
    attenuationColor: UNHEATED_DEEP.clone(),
    attenuationDistance: 0.5,
    dispersion: 3,
    iridescence: 0.25,
    clearcoat: 1,
    specularIntensity: 1,
    specularColor: new THREE.Color('#a8bfff'),
    envMapIntensity: 1.1,
    flatShading: true,
  });
  const core = new THREE.MeshStandardMaterial({
    color: UNHEATED_DEEP.clone(),
    emissive: UNHEATED_DEEP.clone(),
    emissiveIntensity: 0.6,
    metalness: 0.75,
    roughness: 0.1,
    flatShading: true,
    envMapIntensity: 1.2,
  });
  const coreMesh = new THREE.Mesh(geometry, core);
  coreMesh.scale.setScalar(0.86);
  coreMesh.rotation.y = Math.PI / 16;
  gem.add(coreMesh, new THREE.Mesh(geometry, shell));
  gem.scale.set(1.22, 1, 0.98); // oval outline, like the logo stone

  const pivot = new THREE.Group();
  const blades = createLightBlades();
  pivot.add(blades, gem);
  scene.add(pivot);

  const sparkles = createPoints({ count: 70, spread: 1.9, inner: 1.15, size: 70, color: '#dfe9ff', twinkle: 1, opacity: 1 });
  pivot.add(sparkles);
  const dust = createPoints({ count: lowPower ? 350 : 800, spread: 9, size: 18, color: '#7f9cff', twinkle: 0.5, opacity: 0.55 });
  scene.add(dust);

  const keyLight = new THREE.PointLight('#ffffff', 40, 20);
  const rimLight = new THREE.PointLight('#6f8cff', 30, 20);
  scene.add(keyLight, rimLight);

  // ── Post ───────────────────────────────────────────────────
  let composer = null;
  let bloom = null;
  if (!lowPower) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.45, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // ── Interaction ────────────────────────────────────────────
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  const current = { ...gemState };
  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const p of [sparkles, dust]) p.material.uniforms.uPixelRatio.value = pixelRatio;
  };
  window.addEventListener('resize', resize);
  resize();

  const timer = new THREE.Timer();
  timer.connect(document);
  let angle = 0;
  let firstFrame = null;
  const ready = new Promise((resolve) => (firstFrame = resolve));

  const damp = (from, to, lambda, dt) => THREE.MathUtils.damp(from, to, lambda, dt);

  function frame() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();

    for (const key of ['x', 'y', 'scale', 'tilt', 'colorMix', 'glow']) {
      current[key] = damp(current[key], gemState[key], 3.2, dt);
    }
    current.spinBoost = damp(current.spinBoost, gemState.spinBoost, 4, dt);
    pointer.x = damp(pointer.x, pointer.tx, 2.5, dt);
    pointer.y = damp(pointer.y, pointer.ty, 2.5, dt);

    angle += (gemState.spin + current.spinBoost) * dt;
    pivot.position.set(current.x + pointer.x * 0.12, current.y + Math.sin(t * 0.9) * 0.06 - pointer.y * 0.08, 0);
    pivot.scale.setScalar(current.scale);
    gem.rotation.set(current.tilt + pointer.y * 0.25, angle + pointer.x * 0.4, Math.sin(t * 0.5) * 0.06);
    blades.rotation.z = t * 0.08;
    sparkles.rotation.y = -angle * 0.3;

    const mix = current.colorMix;
    shell.color.lerpColors(UNHEATED, HEATED, mix);
    shell.attenuationColor.lerpColors(UNHEATED_DEEP, HEATED_DEEP, mix);
    core.color.lerpColors(UNHEATED_DEEP, HEATED_DEEP, mix);
    core.emissive.copy(core.color);

    glow.position.x = damp(glow.position.x, current.x * 0.8, 2, dt);
    glow.position.y = current.y * 0.8;
    glow.material.uniforms.uIntensity.value = 0.55 * current.glow;
    if (bloom) bloom.strength = 0.45 + 0.2 * current.glow;

    keyLight.position.set(Math.cos(t * 0.7) * 4 + current.x, 2.5, 3 + Math.sin(t * 0.7) * 2);
    rimLight.position.set(current.x - 3, -2 + Math.sin(t * 0.4), -1);

    dust.rotation.y = t * 0.01;
    dust.position.y = (t * 0.03) % 1;
    for (const p of [sparkles, dust]) p.material.uniforms.uTime.value = t;

    composer ? composer.render() : renderer.render(scene, camera);
    if (firstFrame) {
      firstFrame();
      firstFrame = null;
    }
  }

  renderer.setAnimationLoop(frame);
  return { ready };
}
