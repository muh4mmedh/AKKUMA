import React from 'react';
import { useCurrentFrame } from 'remotion';
import { E, mix, prog } from '../lib/anim';
import { FontGate } from '../lib/FontGate';
import { Room } from './three/Room';

export const Test3D: React.FC = () => {
  const f = useCurrentFrame();
  const t = prog(f, 0, 240, E.cam);
  return (
    <FontGate>
      <Room
        f={f}
        cam={{ pos: [mix(1.25, 0.62, t), mix(1.6, 1.42, t), mix(2.7, 1.7, t)], look: [mix(0.1, -0.05, t), 1.08, 0] }}
        screen={['muhammedh@arch-rig ~/prod-api $ go run ./cmd/api', 'loading config .env.local', 'postgres connected  12ms', 'listening on :8080', 'GET /health 200 0.4ms', 'GET /v1/items 200 0.4ms']}
        screen2={['procly transpile --from tsql --to plpgsql', '  [37/142] dbo.GetOrders.sql', '  [38/142] dbo.UpsertUser.sql', '!  warn: TOP 10 -> LIMIT 10']}
      />
    </FontGate>
  );
};
