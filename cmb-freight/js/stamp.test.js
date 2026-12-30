import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { code, page } from './stamp.mjs';
const html = readFileSync(page, 'utf8');
test('index.html carries the code of the current files (run: node js/stamp.mjs)', () => { const all = [...html.matchAll(/\?v=(\w+)/g)].map(m => m[1]); assert.ok(all.length > 10); assert.deepEqual([...new Set(all)], [code]); });
test('every script is in the list of addresses', () => { const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports; for (const f of readdirSync(new URL('.', import.meta.url))) if (/^\w+\.js$/.test(f) && f !== 'app.js') assert.ok(map[`./js/${f}`]?.startsWith(`./js/${f}?v=`), f); assert.ok(map['./vendor/three.min.js']); });
