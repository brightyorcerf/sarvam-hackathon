import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { build } from './site.js';

const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const [bench, fair, planted, page] = await Promise.all(['bench/results/new-voice.json', 'bench/results/fair.json', 'bench/planted.json', 'web/home/lines.json'].map(json));

test('the page shows what the benchmark found, and is up to date', () => {
  const site = build(bench, fair, planted), of = (state) => site.lines.filter((l) => l.state === state);
  assert.deepEqual(site, page);
  assert.equal(of('wrong').length, site.counts.wrong);
  assert.equal(site.lines.length - of('out').length, site.counts.lines);
  assert.equal(of('wrong').filter((l) => l.v3.state === 'right').length, site.counts.v3);
  for (const l of of('wrong')) assert.ok(l.fix && bench.results.find((r) => r.id === l.id).recordings.find((x) => x.request_id === l.typed.id).state === 'wrong');
  for (const l of of('right')) assert.ok(!l.v3 && !l.fix);
});

test('a wrong line without a written fix stops the build', () => {
  assert.throws(() => build({ ...bench, score: { ...bench.score, wrong: [...bench.score.wrong, 'code-01'] } }, fair, planted), /code-01/);
});

test('every clip on the page exists', async () => {
  for (const l of page.lines) for (const x of [l.typed, l.spelled, l.v3]) if (x) await access(`web${x.file}`);
});
