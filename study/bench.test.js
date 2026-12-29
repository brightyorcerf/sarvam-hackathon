import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { writeWav } from '../lib/longread.js';
import { analyse, inspect, judge, wilson } from './analyse.js';
import { runTakes } from './run.js';

const RATE = 8000;
const tone = (seconds, level = 0.2, hz = 150) => Float32Array.from({ length: RATE * seconds }, (_, i) => level * Math.sin(2 * Math.PI * hz * i / RATE));
const join2 = (...parts) => Float32Array.from(parts.flatMap((p) => [...p]));
const folder = async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'bench-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
};

test('Wilson interval matches known values', () => {
  const none = wilson(0, 72), some = wilson(5, 50);
  assert.ok(none.low === 0 && Math.abs(none.high - 5.07) < 0.01);
  assert.ok(Math.abs(some.low - 4.35) < 0.01 && Math.abs(some.high - 21.36) < 0.01);
});

test('sees a long pause, flat peaks and a cut-off ending', () => {
  const quiet = new Float32Array(RATE / 2);
  const good = inspect({ rate: RATE, samples: join2(tone(1), quiet, tone(1), quiet) });
  assert.ok(Math.abs(good.pause - 0.5) < 0.03 && good.flat === 0 && good.ending < -60 && good.seconds === 3);
  assert.ok(inspect({ rate: RATE, samples: tone(1) }).ending > -3);
  assert.ok(inspect({ rate: RATE, samples: tone(1, 3).map((s) => Math.max(-1, Math.min(1, s))) }).flat >= 4);
});

test('judges a take only against the same piece', () => {
  const clips = [1, 2].flatMap((piece) => [0, 0.1, -0.1, 0.2, 0, -0.2].map((d) => ({
    piece, loudness: -20 * piece + d, pitch: 5 * piece + d, pace: 10 * piece, seconds: 10 * piece, pause: 0.5, flat: 0, ending: -60,
  })));
  judge(clips);
  assert.ok(clips.every((c) => !c.odd.length && !c.broken.length)); // the two pieces differ a lot, and that is fine
  Object.assign(clips[8], { pitch: 14, seconds: 30, pause: 4 });
  Object.assign(clips[2], { ending: -5, flat: 9, pitch: null });
  judge(clips);
  assert.deepEqual([clips[8].odd, clips[8].broken], [['pitch'], ['silence', 'length']]);
  assert.deepEqual([clips[2].odd, clips[2].broken], [[], ['clipped', 'cut off']]);
  assert.equal(clips.filter((c) => c.odd.length || c.broken.length).length, 2);
});

test('records every take once, keeps what it has when stopped, and analyses it', async (t) => {
  t.mock.method(console, 'log', () => {});
  const dir = await folder(t), order = [];
  const pieces = [{ piece: 2, text: 'one' }, { piece: 5, text: 'two' }];
  let busy = 0, most = 0;
  const record = async ({ piece, take }) => {
    order.push(`${piece}-${take}`);
    most = Math.max(most, ++busy);
    await new Promise((done) => setTimeout(done, 5));
    busy--;
    await writeFile(join(dir, `${piece}-${take}.wav`), writeWav([tone(1, 0.2, 150 + piece * 10 + take)], RATE));
    return { wav: 'not for the report', file: `${piece}-${take}.wav`, started: 'now', warnings: take === 3 ? ['tag changed'] : [] };
  };
  await runTakes({ pieces, takes: 6, dir, record, about: { speaker: 's' } });
  assert.equal(new Set(order).size, 12);
  assert.equal(most, 3);
  const { clips } = JSON.parse(await readFile(join(dir, 'report.json'), 'utf8'));
  assert.deepEqual(clips[0], { piece: 2, text: 'one', take: 1, file: '2-1.wav', started: 'now', warnings: [] });
  const { rates } = await analyse(dir);
  assert.equal(rates['API warning'].hits, 2);
  assert.equal(rates['same audio as another take'].hits, 0);

  let left = 4;
  await assert.rejects(runTakes({ pieces, takes: 6, dir, record: async (job) => { if (!left--) throw new Error('402'); return { file: `${job.piece}` }; } }), /402/);
  assert.ok(JSON.parse(await readFile(join(dir, 'report.json'), 'utf8')).clips.length >= 4);
});
