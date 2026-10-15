import { ThreeCanvas } from '@remotion/three';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { clamp, E, prog } from '../../lib/anim';
import { rand } from '../../lib/anim';
import type { RoomCam } from './Room';

// The other code-built sets: the RTX 3090 on the bench, the flip clock, the server aisle at
// SEV-0, and the graveyard of private repos. Same rules as Room: primitives, canvas textures,
// every value a function of the frame.

const W = 1920, H = 1080;

const useCam = (cam: RoomCam) => {
  const camera = useMemo(() => new THREE.PerspectiveCamera(cam.fov ?? 38, W / H, 0.05, 80), [cam.fov]);
  camera.position.set(...cam.pos);
  camera.lookAt(new THREE.Vector3(...cam.look));
  camera.updateProjectionMatrix();
  return camera;
};

const Canvas3D: React.FC<{ cam: RoomCam; bg: string; fog?: [number, number]; exposure?: number; children: React.ReactNode }> = ({ cam, bg, fog, exposure = 1.5, children }) => {
  const camera = useCam(cam);
  return (
    <ThreeCanvas width={W} height={H} camera={camera} gl={{ antialias: true, preserveDrawingBuffer: true, toneMappingExposure: exposure }} style={{ background: bg }}>
      <color attach="background" args={[bg]} />
      {fog && <fog attach="fog" args={[bg, fog[0], fog[1]]} />}
      {children}
    </ThreeCanvas>
  );
};

/** Text drawn into a canvas texture, cached by content. */
const txCache = new Map<string, THREE.CanvasTexture>();
const textTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const hit = txCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  txCache.set(key, t);
  return t;
};

const Std: React.FC<{ c: string; r?: number; m?: number; e?: string; ei?: number }> = ({ c, r = 0.6, m = 0.2, e, ei = 0 }) => (
  <meshStandardMaterial color={c} roughness={r} metalness={m} emissive={e ?? '#000000'} emissiveIntensity={ei} />
);

// ── GPU ─────────────────────────────────────────────────────────────────────────────────────
const Fan: React.FC<{ x: number; spin: number }> = ({ x, spin }) => (
  <group position={[x, 0, 0.09]}>
    <mesh>
      <torusGeometry args={[0.43, 0.025, 10, 48]} />
      <Std c="#5A606B" m={0.3} r={0.35} />
    </mesh>
    <group rotation={[0, 0, spin]}>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} rotation={[0.35, 0, (i / 9) * Math.PI * 2]} position={[0, 0, 0]}>
          <boxGeometry args={[0.07, 0.8, 0.012]} />
          <Std c="#2E333C" r={0.45} m={0.1} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.05, 32]} />
        <Std c="#4A505A" m={0.3} r={0.3} />
      </mesh>
    </group>
  </group>
);

export const GpuScene: React.FC<{ f: number; cam: RoomCam; rpm?: number; heat?: number }> = ({ f, cam, rpm = 1, heat = 0.6 }) => {
  const spin = -f * 0.55 * rpm;
  const label = textTex('gpu-label', 1024, 160, (g) => {
    g.fillStyle = '#0E0F12'; g.fillRect(0, 0, 1024, 160);
    g.font = '700 92px "Space Grotesk Variable", sans-serif'; g.fillStyle = '#D7DAE0';
    g.fillText('GEFORCE RTX 3090', 40, 112);
  });
  return (
    <Canvas3D cam={cam} bg="#06070A" fog={[3, 9]} exposure={1.6}>
      <ambientLight intensity={0.25} color="#8090B0" />
      <directionalLight position={[0.5, 2, 3]} intensity={2.2} color="#DDE6FF" />
      <pointLight position={[-2, 1.5, 2]} intensity={40} distance={8} decay={2} color="#7FA8FF" />
      <pointLight position={[2.4, -0.5, 1.5]} intensity={30 + 40 * heat} distance={8} decay={2} color="#FF6A3D" />
      <pointLight position={[0, 2, -1]} intensity={6} distance={6} decay={2} color="#FFFFFF" />
      <group rotation={[0.12, -0.32, 0]}>
        {/* shroud */}
        <mesh>
          <boxGeometry args={[3.1, 1.15, 0.16]} />
          <Std c="#3A3F48" m={0.3} r={0.35} />
        </mesh>
        <Fan x={-1.02} spin={spin} />
        <Fan x={0} spin={spin * 1.04 + 0.4} />
        <Fan x={1.02} spin={spin * 0.97 + 1.1} />
        {/* backplate + PCB edge */}
        <mesh position={[0, 0, -0.12]}>
          <boxGeometry args={[3.12, 1.17, 0.06]} />
          <Std c="#101114" m={0.5} r={0.4} />
        </mesh>
        <mesh position={[0, -0.62, -0.04]}>
          <boxGeometry args={[2.6, 0.08, 0.04]} />
          <Std c="#B08A2E" m={0.9} r={0.25} />
        </mesh>
        {/* RGB strip and label on the top edge */}
        <mesh position={[0, 0.585, 0.02]}>
          <boxGeometry args={[2.9, 0.02, 0.1]} />
          <meshBasicMaterial color={new THREE.Color().setHSL(((f / 240) % 1 + 1) % 1, 0.8, 0.55)} toneMapped={false} />
        </mesh>
        <mesh position={[0.4, 0.586, -0.06]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.6, 0.25]} />
          <meshBasicMaterial map={label} transparent toneMapped={false} />
        </mesh>
      </group>
      {/* the bench */}
      <mesh position={[0, -1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <Std c="#0B0C0F" r={0.9} m={0} />
      </mesh>
    </Canvas3D>
  );
};

// ── Flip clock ──────────────────────────────────────────────────────────────────────────────
const digitTex = (d: string, half: 'top' | 'bot') =>
  textTex(`dig${d}${half}`, 256, 192, (g) => {
    g.fillStyle = '#16171B'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ECEEF2';
    g.font = '700 300px "Space Grotesk Variable", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(d, 128, half === 'top' ? 192 + 8 : 8);
  });

const Tile: React.FC<{ x: number; from: string; to: string; p: number }> = ({ x, from, to, p }) => {
  // p 0..1: the leaf falls from the top (old top half) to the bottom (new bottom half)
  const a = p * Math.PI;
  const showOld = a < Math.PI / 2;
  const mat = (tex: THREE.Texture) => <meshStandardMaterial map={tex} roughness={0.45} metalness={0.1} side={THREE.DoubleSide} />;
  const hw = 0.5, hh = 0.375;
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, hh / 2 + 0.006, 0]}><planeGeometry args={[hw * 2 * 0.98, hh]} />{mat(digitTex(to, 'top'))}</mesh>
      <mesh position={[0, -hh / 2 - 0.006, 0]}><planeGeometry args={[hw * 2 * 0.98, hh]} />{mat(digitTex(p >= 1 ? to : from, 'bot'))}</mesh>
      {p > 0 && p < 1 && (
        <group position={[0, 0, 0.004]} rotation={[a, 0, 0]}>
          <mesh position={[0, hh / 2 + 0.006, 0]} rotation={showOld ? [0, 0, 0] : [Math.PI, 0, 0]}>
            <planeGeometry args={[hw * 2 * 0.98, hh]} />
            {mat(showOld ? digitTex(from, 'top') : digitTex(to, 'bot'))}
          </mesh>
        </group>
      )}
      <mesh position={[0, 0, -0.06]}><boxGeometry args={[hw * 2 + 0.04, hh * 2 + 0.06, 0.1]} /><Std c="#0C0D10" r={0.5} /></mesh>
    </group>
  );
};

/** HH:MM flip clock. `from` -> `to` flips at local frame `at` (digits that change only). */
export const ClockScene: React.FC<{ f: number; t: number; cam: RoomCam; from: string; to: string; at: number; red?: number }> = ({ f, t, cam, from, to, at, red = 0 }) => {
  const xs = [-1.7, -0.62, 0.62, 1.7];
  const fd = from.replace(':', ''), td = to.replace(':', '');
  return (
    <Canvas3D cam={cam} bg="#050608" fog={[4, 10]} exposure={1.5}>
      <ambientLight intensity={0.3} color="#8899BB" />
      <spotLight position={[0, 3, 3]} angle={0.6} penumbra={0.9} intensity={30} distance={10} decay={2} color="#FFE2C0" />
      <pointLight position={[-3, 0, 2]} intensity={6} distance={8} decay={2} color="#5B7FD0" />
      {red > 0 && <pointLight position={[0, 0.5, 2]} intensity={14 * red} distance={8} decay={2} color="#FF2D2D" />}
      <group rotation={[0, -0.18, 0]}>
        {xs.map((x, i) => (
          <Tile key={i} x={x} from={fd[i]} to={td[i]} p={fd[i] === td[i] ? 1 : prog(t, at + i * 3, at + i * 3 + 16, E.contact)} />
        ))}
        {[0.14, -0.14].map((y) => (
          <mesh key={y} position={[0, y, 0.02]}><sphereGeometry args={[0.05, 16, 12]} /><Std c="#ECEEF2" e="#ECEEF2" ei={0.4 + 0.4 * (Math.floor(f / 30) % 2)} /></mesh>
        ))}
      </group>
      <mesh position={[0, -0.47, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><Std c="#0A0B0E" r={0.35} m={0.3} /></mesh>
    </Canvas3D>
  );
};

// ── Server aisle ────────────────────────────────────────────────────────────────────────────
export const ServerRoom: React.FC<{ f: number; cam: RoomCam; alarm?: number }> = ({ f, cam, alarm = 1 }) => {
  const racks = useMemo(() => {
    const out: [number, number][] = [];
    for (let side = -1; side <= 1; side += 2) for (let k = 0; k < 7; k++) out.push([side, k]);
    return out;
  }, []);
  const beacon = f * 0.12;
  return (
    <Canvas3D cam={cam} bg="#050304" fog={[2, 13]} exposure={1.4}>
      <ambientLight intensity={0.12} color="#806070" />
      {[0, 3, 6, 9].map((z) => (
        <pointLight key={z} position={[Math.cos(beacon + z) * 0.6, 2.6, -z + Math.sin(beacon + z) * 0.6]} intensity={9 * alarm * (0.55 + 0.45 * Math.max(0, Math.cos(beacon * 2 + z)))} distance={6} decay={2} color="#FF2A2A" />
      ))}
      <pointLight position={[0, 1.5, 2]} intensity={3} distance={6} decay={2} color="#4060A0" />
      {racks.map(([side, k], i) => (
        <group key={i} position={[side * 1.05, 1.1, -k * 1.4]}>
          <mesh><boxGeometry args={[0.6, 2.2, 1.2]} /><Std c="#121318" m={0.6} r={0.4} /></mesh>
          {Array.from({ length: 14 }, (_, r) => {
            const on = rand(`led${i}.${r}.${Math.floor(f / (5 + (r % 4)))}`) > 0.35;
            const red = rand(`ledc${i}.${r}`) > 0.45 * (1 - alarm) + 0.3;
            return (
              <mesh key={r} position={[-side * 0.305, 0.95 - r * 0.14, 0.4 - (r % 3) * 0.05]}>
                <boxGeometry args={[0.01, 0.025, 0.05]} />
                <meshBasicMaterial color={red ? (on ? '#FF3B30' : '#3A0B0A') : on ? '#3FE07A' : '#0B2A16'} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]}><planeGeometry args={[6, 20]} /><Std c="#0E0E12" r={0.3} m={0.5} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.8, -4]}><planeGeometry args={[6, 20]} /><Std c="#08080A" /></mesh>
    </Canvas3D>
  );
};

// ── Graveyard of repos ──────────────────────────────────────────────────────────────────────
export const GRAVES: [string, string][] = [
  ['AKKUMA', 'snake_game.py'],
  ['procly-v0', 'T-SQL → PL/pgSQL'],
  ['todo-app-v3', '2023 – 2023'],
  ['my-saas', '0 users'],
  ['dotfiles-final', 'arch btw'],
  ['blockchain-thing', '2021 – 2021'],
  ['portfolio-2024', 'coming soon'],
  ['discord-bot', 'offline'],
  ['react-starter', 'npx create-…'],
];
const graveTex = (name: string, sub: string) =>
  textTex(`grave${name}`, 512, 640, (g) => {
    g.fillStyle = '#7C818B'; g.fillRect(0, 0, 512, 640);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${(rand(`gn${name}${i}`) * 0.18).toFixed(3)})`; g.fillRect(rand(`gx${name}${i}`) * 512, rand(`gy${name}${i}`) * 640, 3, 3); }
    g.textAlign = 'center';
    g.fillStyle = '#16171A';
    g.font = '500 44px "JetBrains Mono Variable", monospace'; g.fillText('RIP', 256, 150);
    let size = 76; g.font = `700 ${size}px "Space Grotesk Variable", sans-serif`;
    while (g.measureText(name).width > 460) { size -= 4; g.font = `700 ${size}px "Space Grotesk Variable", sans-serif`; }
    g.fillText(name, 256, 290);
    g.font = '500 34px "JetBrains Mono Variable", monospace'; g.fillText(sub, 256, 370);
    g.font = '500 28px "JetBrains Mono Variable", monospace'; g.fillStyle = '#25272C'; g.fillText('private', 256, 470);
  });

export const Graveyard: React.FC<{ f: number; t: number; cam: RoomCam }> = ({ f, t, cam }) => {
  const spots: [number, number, number][] = [[0, 0, 0], [-1.4, -1.2, 0.12], [1.5, -1.0, -0.1], [-0.6, -2.6, -0.05], [0.9, -2.9, 0.15], [-2.2, -3.4, 0.2], [2.4, -3.8, -0.2], [-0.3, -4.6, 0.08], [1.6, -5.2, -0.06]];
  return (
    <Canvas3D cam={cam} bg="#06080C" fog={[2.5, 10]} exposure={1.6}>
      <ambientLight intensity={0.45} color="#7A8CB0" />
      <directionalLight position={[-3, 5, 4]} intensity={3.2} color="#AFC3FF" />
      <pointLight position={[0.3, 0.6, 1.4]} intensity={4} distance={4} decay={2} color="#7FA8FF" />
      {GRAVES.map(([name, sub], i) => {
        const [x, z, ry] = spots[i];
        const rise = clamp((t - i * 6) / 30);
        return (
          <group key={name} position={[x, -0.9 + 0.9 * E.out(rise), z]} rotation={[0.04 * Math.sin(i * 3), ry, 0.03 * Math.cos(i * 2)]}>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[0.8, 1.0, 0.16]} />
              <meshStandardMaterial map={graveTex(name, sub)} roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.4, 0.4, 0.16, 32, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color="#7C818B" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
      {/* ground mist: soft rising grain of light */}
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} position={[(rand(`m${i}`) - 0.5) * 7, 0.05 + ((f * 0.002 + rand(`my${i}`)) % 1) * 0.6, -rand(`mz${i}`) * 6]}>
          <sphereGeometry args={[0.012, 6, 6]} />
          <meshBasicMaterial color="#9DB0D8" transparent opacity={0.5} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><Std c="#0C0F12" r={1} m={0} /></mesh>
    </Canvas3D>
  );
};
