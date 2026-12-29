import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readWav, writeWav } from '../lib/longread.js';
import { makeSnippets } from './snippets.js';

const RATE = 8000;

test('cuts balanced, anonymous snippets that span the right join', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'snippets-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const clips = [];
  for (let i = 0; i < 12; i++) {
    const seconds = i === 11 ? 5 : 15; // the last clip is too short to use
    await writeFile(join(dir, `c${i}.wav`), writeWav([new Float32Array(seconds * RATE).fill((i + 1) / 20)], RATE)); // level identifies the clip
    clips.push({ file: `c${i}.wav`, odd: i === 3 || i === 11 ? ['pitch'] : [] });
  }
  const report = join(dir, 'report.json');
  await writeFile(report, JSON.stringify({ clips }));

  const key = await makeSnippets(report);
  assert.deepEqual(key.filter((k) => k.flagged).map((k) => k.pieces.join()).sort(), ['3,4', '4,5']);
  assert.equal(key.filter((k) => !k.flagged).length, 2);
  for (const { file, pieces, joinAt } of key) {
    const { rate, samples } = readWav(await readFile(join(dir, 'snippets', file)));
    assert.equal(samples.length, 12 * rate);
    const at = Math.round(joinAt * rate);
    assert.ok(Math.abs(samples[at - 1] - pieces[0] / 20) < 0.001 && Math.abs(samples[at] - pieces[1] / 20) < 0.001);
  }
  const shared = await readdir(join(dir, 'snippets'));
  assert.equal(shared.length, 6);
  assert.ok(shared.every((f) => /^([0-9a-f]{8}\.wav|snippets\.json|listen\.html)$/.test(f)));
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'snippets', 'snippets.json'), 'utf8')), key.map((k) => k.file));
  await assert.rejects(makeSnippets(report), { code: 'EEXIST' });

  delete clips[0].file;
  await writeFile(report, JSON.stringify({ clips }));
  await assert.rejects(makeSnippets(report), /"file"/);
});
