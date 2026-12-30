/* Run `node js/stamp.mjs` after changing any file here. It writes a short code, made from the files themselves, behind every
   address in index.html, so browsers fetch the new version at once instead of showing a saved one. */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const at = new URL('../', import.meta.url), list = d => readdirSync(new URL(d, at), { withFileTypes: true }).flatMap(e => e.isDirectory() ? list(`${d}${e.name}/`) : [`${d}${e.name}`]);
const files = ['style.css', ...['js/', 'vendor/', 'models/', 'img/', 'fonts/'].flatMap(list)].filter(f => !/\.test\.js$|stamp\.mjs$|LICENSE|OFL/.test(f)).sort(), h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(new URL(f, at)));
export const code = h.digest('hex').slice(0, 8), page = new URL('index.html', at);
if (process.argv[1]?.endsWith('stamp.mjs')) { writeFileSync(page, readFileSync(page, 'utf8').replace(/\?v=\w+/g, `?v=${code}`)); console.log('stamped', code); }
