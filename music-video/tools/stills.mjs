// Render individual frames at given timestamps to PNG (for review / thumbnails).
//   node tools/stills.mjs <page.html> <freq30.bin> <outDir> t1 t2 ...
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

const [pagePath, freqPath, outDir, ...ts] = process.argv.slice(2);
const freq = fs.readFileSync(freqPath);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto('file://' + path.resolve(pagePath));
for (const ts_ of ts) {
  const t = +ts_, f = Math.min(Math.floor(t * 30), freq.length / 256 - 1);
  const bins = Array.from(freq.subarray(f * 256, f * 256 + 256));
  const data = await page.evaluate(([t, b]) => { window.renderFrame(t, new Uint8Array(b)); return document.getElementById('c').toDataURL('image/png').slice(22); }, [t, bins]);
  fs.writeFileSync(path.join(outDir, `t${t.toFixed(2).padStart(7, '0')}.png`), Buffer.from(data, 'base64'));
}
await browser.close();
