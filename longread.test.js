import assert from 'node:assert/strict';
import test from 'node:test';
import { findOddClips, measure, readWav, splitScript, writeWav } from './longread.js';

const RATE = 22050;
const tone = (hz, level, seconds = 1) =>
  Float32Array.from({ length: RATE * seconds }, (_, i) => level * (Math.sin(2 * Math.PI * hz * i / RATE) + 0.5 * Math.sin(4 * Math.PI * hz * i / RATE)));

test('splits between sentences, keeps every word and stays under the limit', () => {
  const script = 'The sea was calm. Nobody spoke! '.repeat(40) + 'वह घर गया। फिर सो गया। '.repeat(40);
  const parts = splitScript(script);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((p) => p.length <= 500 && /[.!।]$/.test(p)));
  assert.equal(parts.join(' ').split(/\s+/).join(' '), script.trim().split(/\s+/).join(' '));
});

test('splits a sentence that is too long between words', () => {
  const parts = splitScript('word '.repeat(300));
  assert.ok(parts.every((p) => p.length <= 500));
  assert.equal(parts.join(' ').split(' ').length, 300);
  assert.throws(() => splitScript('x'.repeat(501)), /One word/);
});

test('measures pitch and loudness after a round trip through WAV', () => {
  for (const hz of [110, 220]) {
    const { pitch } = measure(readWav(writeWav([tone(hz, 0.3)], RATE)), 'hello');
    assert.ok(Math.abs(pitch - 12 * Math.log2(hz / 100)) < 0.3, `${hz} Hz gave ${pitch}`);
  }
  const quiet = measure({ rate: RATE, samples: tone(110, 0.1) }, 'hello');
  const loud = measure({ rate: RATE, samples: tone(110, 0.2) }, 'hello');
  assert.ok(Math.abs(loud.loudness - quiet.loudness - 6.02) < 0.1);
});

test('rejects silence and files that are not WAV', () => {
  assert.throws(() => measure({ rate: RATE, samples: new Float32Array(RATE) }, 'hello'), /silent/);
  assert.throws(() => readWav(Buffer.from('{"error":"not audio at all"}')), /Not a WAV/);
});

test('flags only the clip that changed, and says what changed', () => {
  const clips = [0, 0.1, -0.1, 0.2, 0, -0.2].map((d) => ({ loudness: -20 + d, pitch: 5 + d, pace: 14 + d }));
  clips[3].loudness = -12;
  assert.deepEqual(findOddClips(clips), [[], [], [], ['loudness'], [], []]);
});

test('leaves emotion and sound tags out of the pace', () => {
  const clip = { rate: RATE, samples: tone(110, 0.2) };
  assert.equal(measure(clip, '<whisper>hello [LAUGH]').pace, measure(clip, 'hello').pace);
});
