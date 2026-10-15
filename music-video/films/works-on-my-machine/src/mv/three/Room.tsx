import { ThreeCanvas } from '@remotion/three';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { rand } from '../../lib/anim';

// The night room: muhammedh's desk at 2 AM. Procedural geometry only (boxes, cylinders,
// capsules) lit by the monitors, a desk lamp and the city through the window. Every surface
// is code; screens are canvas textures redrawn from props.

export type RoomCam = { pos: [number, number, number]; look: [number, number, number]; fov?: number };
export type RoomProps = {
  f: number; // absolute frame (for blinking, typing)
  cam: RoomCam;
  screen: string[]; // terminal lines on the main monitor
  screen2?: string[]; // second monitor
  dawn?: number; // 0 night .. 1 sunrise through the window
  alarm?: number; // 0..1 red alert light
  lid?: number; // unused for desk rig; kept for laptop shots
  width?: number;
  height?: number;
  noFigure?: boolean;
};

const W = 1920, H = 1080;

/** A canvas texture with monospace terminal text. Cached per content string. */
const texCache = new Map<string, THREE.CanvasTexture>();
const termTexture = (lines: string[], tint = '#C9D1D9', bg = '#0B0E14', accent = '#FF655A') => {
  const key = lines.join('\n') + tint + bg;
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 576;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.font = '600 34px "JetBrains Mono Variable", monospace';
  lines.slice(-13).forEach((l, i) => {
    g.fillStyle = l.startsWith('!') ? accent : l.startsWith('$') || l.startsWith('muhammedh') ? '#7EE787' : tint;
    g.fillText(l.replace(/^!/, ''), 30, 56 + i * 41);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (texCache.size > 400) texCache.clear();
  texCache.set(key, t);
  return t;
};

/** The city through the window: dark towers with a seeded scatter of lit windows. */
let cityTex: THREE.CanvasTexture | null = null;
const cityTexture = () => {
  if (cityTex) return cityTex;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#05070D'); sky.addColorStop(1, '#141A2A');
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 640);
  let x = 0, k = 0;
  while (x < 1024) {
    const w = 50 + rand(`bw${k}`) * 90, h = 160 + rand(`bh${k}`) * 380;
    g.fillStyle = '#080A10'; g.fillRect(x, 640 - h, w, h);
    for (let wy = 640 - h + 12; wy < 630; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) {
      if (rand(`w${k}.${wx}.${wy}`) > 0.78) { g.fillStyle = rand(`c${wx}${wy}`) > 0.5 ? '#E8C27A' : '#9DB8E8'; g.globalAlpha = 0.5 + rand(`a${wx}${wy}`) * 0.5; g.fillRect(wx, wy, 5, 7); g.globalAlpha = 1; }
    }
    x += w + 4; k++;
  }
  cityTex = new THREE.CanvasTexture(c);
  cityTex.colorSpace = THREE.SRGBColorSpace;
  return cityTex;
};

const Box: React.FC<{ p: [number, number, number]; s: [number, number, number]; c: string; r?: number; m?: number; e?: string; ei?: number }> = ({ p, s, c, r = 0.7, m = 0.1, e, ei = 0 }) => (
  <mesh position={p}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={r} metalness={m} emissive={e ?? '#000000'} emissiveIntensity={ei} />
  </mesh>
);

const Keyboard: React.FC<{ f: number }> = ({ f }) => {
  const keys = useMemo(() => {
    const out: [number, number][] = [];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) out.push([k, r]);
    return out;
  }, []);
  return (
    <group position={[0, 0.775, 0.32]} rotation={[-0.05, 0, 0]}>
      <Box p={[0, 0, 0]} s={[0.46, 0.018, 0.15]} c="#16181D" r={0.5} />
      {keys.map(([k, r], i) => {
        const down = rand(`key${i}.${Math.floor(f / 4)}`) > 0.93 ? -0.004 : 0; // someone is typing
        return <Box key={i} p={[-0.205 + k * 0.0293, 0.014 + down, -0.055 + r * 0.0275]} s={[0.024, 0.01, 0.022]} c="#24272E" r={0.6} />;
      })}
    </group>
  );
};

const Monitor: React.FC<{ x: number; rotY: number; tex: THREE.Texture; glow: number }> = ({ x, rotY, tex, glow }) => (
  <group position={[x, 1.1, -0.05]} rotation={[0, rotY, 0]}>
    <Box p={[0, 0, 0]} s={[0.62, 0.37, 0.025]} c="#0C0D10" r={0.4} m={0.3} />
    <mesh position={[0, 0, 0.0135]}>
      <planeGeometry args={[0.59, 0.34]} />
      <meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(glow, glow, glow)} />
    </mesh>
    <Box p={[0, -0.25, -0.03]} s={[0.04, 0.16, 0.04]} c="#0C0D10" m={0.4} />
    <Box p={[0, -0.33, -0.03]} s={[0.22, 0.012, 0.14]} c="#0C0D10" m={0.4} />
  </group>
);

/** The person at the desk, seen from behind: a soft silhouette built from capsules and a sphere. */
const Figure: React.FC<{ f: number }> = ({ f }) => {
  const breathe = Math.sin(f / 52) * 0.006;
  const mat = <meshStandardMaterial color="#2A2D36" roughness={0.65} />;
  return (
    <group position={[0.02, 0, 0.78]}>
      <mesh position={[0, 1.02 + breathe, 0]} scale={[1.3, 1, 0.85]}>
        <capsuleGeometry args={[0.17, 0.3, 6, 16]} />
        {mat}
      </mesh>
      <mesh position={[0, 1.34 + breathe, -0.02]}>
        <sphereGeometry args={[0.105, 24, 18]} />
        {mat}
      </mesh>
      {/* forearms reach forward to the keyboard, hidden by the body from behind */}
      <mesh position={[-0.17, 0.92, -0.2]} rotation={[1.45, 0, 0.12]}>
        <capsuleGeometry args={[0.042, 0.3, 4, 10]} />
        {mat}
      </mesh>
      <mesh position={[0.17, 0.92, -0.2]} rotation={[1.45, 0, -0.12]}>
        <capsuleGeometry args={[0.042, 0.3, 4, 10]} />
        {mat}
      </mesh>
      {/* chair back */}
      <Box p={[0, 0.85, 0.2]} s={[0.5, 0.6, 0.06]} c="#0F1014" r={0.8} />
    </group>
  );
};

export const Room: React.FC<RoomProps> = ({ f, cam, screen, screen2, dawn = 0, alarm = 0, width = W, height = H, noFigure = false }) => {
  const tex = termTexture(screen);
  const tex2 = termTexture(screen2 ?? ['', '  // TODO: sleep', '']);
  const glow = 1.0 + 0.04 * Math.sin(f / 7);
  const windowLight = new THREE.Color('#6E8FD0').lerp(new THREE.Color('#FFB08A'), dawn);
  const camera = useMemo(() => new THREE.PerspectiveCamera(cam.fov ?? 38, width / height, 0.05, 60), [cam.fov, width, height]);
  camera.position.set(...cam.pos);
  camera.lookAt(new THREE.Vector3(...cam.look));
  camera.updateProjectionMatrix();
  return (
    <ThreeCanvas width={width} height={height} camera={camera} gl={{ antialias: true, preserveDrawingBuffer: true, toneMappingExposure: 1.7 }} style={{ background: '#050608' }}>
      <color attach="background" args={['#050608']} />
      <fog attach="fog" args={['#050608', 2.5, 9]} />
      <ambientLight intensity={0.22 + 0.3 * dawn} color="#8899BB" />
      {/* rim light from behind the window side: outlines the head and shoulders */}
      <pointLight position={[1.2, 1.9, -0.2]} intensity={5 + 4 * dawn} distance={4} decay={2} color={windowLight} />
      <pointLight position={[-1.4, 1.6, 2.2]} intensity={1.2} distance={5} decay={2} color="#3A4A70" />
      {/* monitor glow */}
      <pointLight position={[0, 1.15, 0.35]} intensity={4.5} distance={3.5} decay={2} color="#7FA8FF" />
      {/* desk lamp */}
      <spotLight position={[-0.85, 1.75, 0.2]} angle={0.55} penumbra={0.8} intensity={6} distance={4} decay={2} color="#FFD9A8" />
      {/* city / dawn through the window */}
      <pointLight position={[1.6, 1.6, -0.9]} intensity={1.4 + 3 * dawn} distance={6} decay={2} color={windowLight} />
      {alarm > 0 && <pointLight position={[0, 2.2, 1.0]} intensity={6 * alarm} distance={6} decay={2} color="#FF2D2D" />}

      {/* room */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#0E0F12" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2, -0.6]}>
        <planeGeometry args={[12, 4]} />
        <meshStandardMaterial color="#101217" roughness={0.95} />
      </mesh>
      {/* window with the city (dawn tints it) */}
      <group position={[1.55, 1.45, -0.58]}>
        <mesh>
          <planeGeometry args={[1.5, 1.1]} />
          <meshBasicMaterial map={cityTexture()} toneMapped={false} color={new THREE.Color('#FFFFFF').lerp(new THREE.Color('#FFC7A0'), dawn * 0.8)} />
        </mesh>
        <Box p={[0, 0, 0.01]} s={[0.03, 1.1, 0.03]} c="#1A1C22" />
        <Box p={[0, 0.56, 0.01]} s={[1.56, 0.04, 0.04]} c="#1A1C22" />
        <Box p={[0, -0.56, 0.01]} s={[1.56, 0.04, 0.04]} c="#1A1C22" />
      </group>

      {/* desk */}
      <Box p={[0, 0.74, 0.1]} s={[1.8, 0.04, 0.8]} c="#1B1A1A" r={0.55} />
      <Box p={[-0.85, 0.37, 0.1]} s={[0.04, 0.74, 0.74]} c="#121214" />
      <Box p={[0.85, 0.37, 0.1]} s={[0.04, 0.74, 0.74]} c="#121214" />
      <Monitor x={-0.34} rotY={0.18} tex={tex} glow={glow} />
      <Monitor x={0.34} rotY={-0.18} tex={tex2} glow={glow * 0.85} />
      <Keyboard f={f} />
      {/* mug */}
      <mesh position={[0.58, 0.81, 0.3]}>
        <cylinderGeometry args={[0.04, 0.036, 0.1, 24]} />
        <meshStandardMaterial color="#2A2E38" roughness={0.4} />
      </mesh>
      {/* lamp */}
      <Box p={[-0.78, 0.78, 0.15]} s={[0.12, 0.02, 0.12]} c="#202227" m={0.5} />
      <Box p={[-0.78, 1.15, 0.12]} s={[0.015, 0.74, 0.015]} c="#202227" m={0.5} />
      <mesh position={[-0.76, 1.5, 0.2]} rotation={[Math.PI - 0.5, 0, 0]}>
        <coneGeometry args={[0.07, 0.12, 20, 1, true]} />
        <meshStandardMaterial color="#26282E" side={THREE.DoubleSide} />
      </mesh>
      {!noFigure && <Figure f={f} />}
    </ThreeCanvas>
  );
};
