import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { mayBuy, requestFor, SETTINGS, tally, verdict } from './fair.js';

const lines = JSON.parse(await readFile('bench/lines.json', 'utf8')), line = (id) => lines.find((l) => l.id === id);

test('buying stops at 45 requests, and other hunters do not count', () => {
  assert.equal(mayBuy('bench x\n'.repeat(100) + 'fair x\n'.repeat(44)), true);
  assert.equal(mayBuy('fair x\n'.repeat(45)), false);
  assert.equal(mayBuy('bench x\n'.repeat(1500)), false);
});

test('each of the 13 lines is sent as typed, with a speaker in every setting', async () => {
  const { score } = JSON.parse(await readFile('bench/results/new-voice.json', 'utf8'));
  assert.equal(score.wrong.length, 13);
  for (const id of score.wrong) for (const s of Object.keys(SETTINGS)) {
    const r = requestFor(line(id), s);
    assert.deepEqual([r.text, r.enable_preprocessing, typeof r.speaker, r.speaker.includes('_')], [line(id).typed, s.endsWith('on'), 'string', s.startsWith('v4')]);
  }
});

test('a verdict needs the full word where the listener overruled the code', () => {
  assert.equal(verdict(line('unit-06'), { verbatim: 'दिन में तीन एल पानी पिएं।' }).state, 'unsure');
  assert.equal(verdict(line('unit-06'), { verbatim: 'दिन में तीन लीटर पानी पिएं।' }).state, 'right');
  assert.equal(verdict(line('short-06'), { verbatim: 'कुल रू छह सौ पचास जमा हुए।' }).state, 'unsure');
  assert.equal(verdict(line('short-06'), { verbatim: 'कुल छह सौ पचास रुपये जमा हुए।' }).state, 'right');
  assert.equal(verdict(line('range-05'), { verbatim: 'यह सिरप सात एक शून्य दिन तक ले।' }).again, true); // one mishearing is not a mistake
  assert.equal(verdict(line('range-05'), { verbatim: 'यह सिरप सात एक शून्य दिन तक ले।', transcribe: 'यह सिरप 710 दिन तक ले।' }).state, 'wrong');
});

test('the tally sorts lines by setting', () => {
  assert.deepEqual(tally([{ line: 'a', setting: 'v3-on', state: 'right' }])['v3-on'], { right: ['a'], wrong: [], unsure: [] });
});
