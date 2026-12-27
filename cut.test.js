import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCut, pauses } from './cut.js';
import { readWav, writeWav } from './longread.js';

const RATE = 8000;
const tone = (seconds) => Float32Array.from({ length: seconds * RATE }, (_, i) => 0.5 * Math.sin(i / 3));
const hush = (seconds) => new Float32Array(seconds * RATE);
// secret (1 s), long pause inside the secret, secret (1 s), the join, line (1 s)
const wav = writeWav([tone(1), hush(0.8), tone(1), hush(0.4), tone(1)], RATE);

test('finds the pauses, longest first', () => {
  assert.deepEqual(pauses(readWav(wav)).map((p) => +p.length.toFixed(1)), [0.8, 0.4]);
});

test('cuts where only the line is left, not at the longest pause', async () => {
  const hear = async (rest) => (readWav(rest).samples.length > 1.5 * RATE ? 'तीन गिलास मैं भी नहीं' : 'मैं भी नहीं');
  const { cut, end, ok } = await findCut(wav, 'मैं भी नहीं।', 'hi-IN', hear);
  assert.ok(ok);
  assert.ok(cut > 3.1 && cut < 3.2, `cut at ${cut}`);
  assert.equal(end, 4.2);
});

test('gives up when a word is lost at every pause', async () => {
  assert.equal((await findCut(wav, 'मैं भी नहीं।', 'hi-IN', async () => 'भी नहीं')).ok, false);
});
