// Render Film frames as PNG stills from one bundle: node data/stills.mjs out/dir f1 f2 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [outDir, ...frames] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const browserExecutable = process.env.REMOTION_BROWSER || '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell';
const composition = await selectComposition({ serveUrl, id: process.env.COMP || 'Film', browserExecutable, chromiumOptions: { gl: 'angle' } });
for (const f of frames.map(Number)) {
  const output = path.join(outDir, `f${String(f).padStart(5, '0')}.png`);
  await renderStill({ composition, serveUrl, frame: f, output, browserExecutable, chromiumOptions: { gl: 'angle' }, imageFormat: 'png' });
  process.stdout.write(`${f} `);
}
console.log('done');
