/* The printed barcodes must be ones a real scanner can read. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { widths } from '../code128.js';

const symbols = w => w.join('').match(/.{1,6}/g);

/* A symbol is 11 modules wide and its bars add up to an even number; the stop is 13 wide. */
test('every symbol has the right shape', () => {
  for (const t of ['AF-1001', 'INV-10201', 'x', 'Ab 9~!']) {
    const w = widths(t), n = [...t].length + 2, s = symbols(w).slice(0, n);
    assert.equal(w.length, n * 6 + 7); assert.equal(w.reduce((a, b) => a + b), n * 11 + 13);
    assert.equal(s[0], '211214', 'starts with Start B'); assert.equal(w.slice(-7).join(''), '2331112', 'ends with Stop');
    for (const x of s) { const [a, , b, , c] = [...x].map(Number); assert.equal((a + b + c) % 2, 0); }
  }
});
/* The worked example most articles use. In set B the check symbol is (104 + 48 + 84 + 126 + 68 + 90 + 114 + 245) mod 103 = 55. */
test('the check symbol is right', () => {
  assert.deepEqual(symbols(widths('PJJ123C')), ['211214', '313121', '112133', '112133', '123221', '223211', '221132', '131321', '311321', '233111', '2']);
});
test('letters a scanner cannot carry are left out', () => { assert.deepEqual(widths('AF\n1ස'), widths('AF1')); });
