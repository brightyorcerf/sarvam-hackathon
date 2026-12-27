import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeWav } from './longread.js';
import { requests, rerun } from './rerun.js';

const RATE = 8000;
const tone = (seconds, hz, level) => Float32Array.from({ length: seconds * RATE }, (_, i) => level * Math.sin(2 * Math.PI * hz * i / RATE));
const words = (hindi) => ({ hindi });
const line = (id, tag) => ({ id, who: 'papa', tag, line: words('मैं? नहीं तो।'), fits: words('पकड़ा गया!'), opposite: words('मज़ेदार!') });

test('A gets the tag, B and C get only their secret', () => {
  assert.deepEqual(requests([line('t1', 'fear')]).map((r) => [r.version, r.text]), [
    ['A', '<fear>मैं? नहीं तो।'], ['B', 'पकड़ा गया!\n\nमैं? नहीं तो।'], ['C', 'मज़ेदार!\n\nमैं? नहीं तो।'],
  ]);
  assert.deepEqual(requests([line('t1')]).map((r) => r.version), ['B', 'C']);
});

test('measures only the line, counts clean cuts and puts the worst first', async () => {
  const say = async (job, take) => {
    if (job.id === 't3' && take === 2) throw new Error('Text to speech returned 500');
    const hz = job.id === 't1' && take === 2 ? 240 : 120; // an octave up
    const wav = writeWav([tone(1, take === 2 ? 300 : 100, 0.9), tone(1, hz, job.id === 't2' && take === 2 ? 0.1 : 0.2)], RATE);
    return { wav, request_id: `${job.id}${job.version}${take}` };
  };
  const cut = async (wav, text) => (text ? { cut: 1, end: 2, ok: true } : { ok: false });
  const jobs = ['t1', 't2', 't3', 't4', 't5'].map((id) => ({ id, version: 'B', who: 'papa', line: id === 't4' ? '' : 'मैं? नहीं तो।', text: 'x' }));
  const { cuts, failed, rows } = await rerun(jobs, { say, cut });
  assert.deepEqual([cuts.hits, cuts.n, failed], [7, 9, 1]);
  assert.deepEqual(rows.map((r) => r.id), ['t4', 't3', 't1', 't2', 't5']);
  assert.ok(Math.abs(rows[2].change.pitch - 12) < 0.3 && rows[2].change.loudness < 0.1);
  assert.ok(Math.abs(rows[3].change.loudness - 6) < 0.1 && rows[3].change.pitch < 0.1);
  assert.deepEqual(rows[2].takes.map((t) => t.request_id), ['t1B1', 't1B2']);
});
