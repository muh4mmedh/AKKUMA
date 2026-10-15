// Offline, frame-exact renderer for the lyric-video pages.
// Drives headless Chromium one frame at a time (no real-time capture, so no dropped
// frames or audio drift) and pipes JPEG frames into ffmpeg.
//
//   node render.mjs <page.html> <gemini|native> <freq.bin> <fps> <startFrame> <endFrame> <out.mp4>
//
// freq.bin holds 256 bytes per frame: the AnalyserNode.getByteFrequencyData() output
// the page would have seen live (see analyze.py).
import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

const [page_, mode, freqPath, fpsS, startS, endS, out] = process.argv.slice(2);
const fps = +fpsS, start = +startS, end = +endS;
const WARMUP = Math.round(fps * 1.5); // lets audio smoothing state settle before the chunk begins
const BINS = 256;
const freq = fs.readFileSync(freqPath);
const totalFrames = freq.length / BINS;
const duration = totalFrames / fps;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
// Fonts are installed locally; skip the Google Fonts request.
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
// Take the render loop off requestAnimationFrame so frames are driven explicitly.
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto('file://' + path.resolve(page_));
await page.evaluate(async () => {
  for (const f of ["900 80px Inter", "800 80px Inter", "700 20px 'JetBrains Mono'", "600 20px 'JetBrains Mono'", "800 20px 'JetBrains Mono'", "400 20px 'JetBrains Mono'", "500 20px Inter"])
    await document.fonts.load(f);
});

if (mode === 'gemini') {
  // Feed the page's own globals exactly what a playing <video> + AnalyserNode would provide.
  await page.evaluate((dur) => {
    window.__t = 0; window.__f = new Uint8Array(256);
    Object.defineProperty(media, 'currentTime', { get: () => window.__t, set: v => {}, configurable: true });
    Object.defineProperty(media, 'paused', { get: () => false, configurable: true });
    Object.defineProperty(media, 'duration', { get: () => dur, configurable: true });
    freqData = new Uint8Array(256); timeData = new Uint8Array(256);
    analyser = { getByteFrequencyData: a => a.set(window.__f), getByteTimeDomainData: a => a.fill(128) };
    window.__frame = () => renderLoop();
  }, duration);
} else {
  await page.evaluate(() => {
    window.__t = 0; window.__f = new Uint8Array(256);
    window.__frame = () => window.renderFrame(window.__t, window.__f);
  });
}

const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), out],
  { stdio: ['pipe', 'inherit', 'inherit'] });

const t0 = Date.now();
for (let f = Math.max(0, start - WARMUP); f < end; f++) {
  const bins = Array.from(freq.subarray(f * BINS, (f + 1) * BINS));
  const capture = f >= start;
  const data = await page.evaluate(([t, b, cap]) => {
    window.__t = t; window.__f.set(b);
    window.__frame();
    return cap ? document.getElementById('c').toDataURL('image/jpeg', 0.93).slice(23) : null;
  }, [f / fps, bins, capture]);
  if (capture) {
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - start) % 300 === 0) console.log(`[${path.basename(out)}] frame ${f - start}/${end - start}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
}
ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log(`[${path.basename(out)}] done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
