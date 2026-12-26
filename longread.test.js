import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { findOddClips, measure, readPieces, readWav, retryDelay, speak, splitScript, writeWav } from './longread.js';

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

const folder = async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'longread-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
};
const reply = () => Response.json({ audios: [writeWav([tone(110, 0.2)], RATE).toString('base64')], warnings: ['tag changed'], request_id: 'r1' });

test('a new take is a new recording, and no take is paid for twice', async (t) => {
  const dir = await folder(t);
  const { mock } = t.mock.method(globalThis, 'fetch', async () => reply());
  const settings = { model: 'm', speaker: 's', language: 'en-IN', dir };
  const first = await speak('hello', settings);
  const second = await speak('hello', { ...settings, take: 2 });
  const again = await speak('hello', { ...settings, take: 2 });
  assert.equal(mock.callCount(), 2);
  assert.equal(first.file, '53d4923f59167291.wav'); // the name used before takes existed
  assert.notEqual(second.file, first.file);
  assert.deepEqual(again, second);
  assert.deepEqual(again.warnings, ['tag changed']);
  assert.ok(!('take' in JSON.parse(mock.calls[1].arguments[1].body))); // the API does not know about takes
});

test('retries when the service is busy, but not when credits run out', async (t) => {
  const dir = await folder(t);
  const busy = (status) => new Response('', { status, headers: { 'retry-after': '0' } });
  const replies = [busy(429), busy(503), reply(), new Response('no credits', { status: 402 })];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  let requests = 0;
  const settings = { model: 'm', speaker: 's', language: 'en-IN', dir, onRequest: () => { requests++; } };
  await speak('hello', settings);
  assert.equal(requests, 3);
  await assert.rejects(speak('bye', settings), /402: no credits/);
  assert.equal(requests, 4);
});

test('waits as long as Retry-After says, and longer each time without it', () => {
  assert.equal(retryDelay('7', 0), 7000);
  assert.ok(Math.abs(retryDelay(new Date(Date.now() + 9000).toUTCString(), 0) - 9000) < 1100);
  assert.deepEqual([0, 1, 2].map((n) => retryDelay(null, n)), [2000, 4000, 8000]);
});

test('reads ready-made pieces from JSON and rejects bad ones', async (t) => {
  const file = join(await folder(t), 'pieces.json');
  await writeFile(file, '["<sad>One.","Two."]');
  assert.deepEqual(await readPieces(file), ['<sad>One.', 'Two.']);
  for (const bad of ['[]', '["ok", 3]', '[" "]', '{"a":1}', JSON.stringify(['x'.repeat(501)])]) {
    await writeFile(file, bad);
    await assert.rejects(readPieces(file), /JSON array/);
  }
});
