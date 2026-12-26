import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { baseline, blend, landOf, pointAt, readReport, safeUrl, score } from './shape.js';
import { findOddClips } from '../longread.js';

const report = readReport(JSON.parse(await readFile(new URL('sample.json', import.meta.url), 'utf8')));
const base = baseline(report.clips);
const before = report.clips.map((c) => landOf(c.before, base));
const after = report.clips.map((c) => landOf(c.after ?? c.before, base));

test('scores agree with the flags longread.js gives', () => {
  const flags = findOddClips(report.clips.map((c) => c.before));
  report.clips.forEach(({ before: take }, i) => {
    assert.deepEqual(take.odd, flags[i]);
    assert.deepEqual(['loudness', 'pitch', 'pace'].filter((k) => Math.abs(score(take, base, k)) > 3.5), flags[i]);
  });
});

test('steady ground is smooth, broken ground is not, and a repair leaves far clips alone', () => {
  const steepest = (lands, i) => {
    let most = 0;
    for (let s = i; s < i + 1; s += 0.05) most = Math.max(most, Math.abs(pointAt(lands, s + 0.05, 8).y - pointAt(lands, s, 8).y));
    return most;
  };
  const odd = report.clips.findIndex((c) => c.before.odd.length);
  assert.ok(steepest(before, odd) > 2);
  assert.ok(steepest(after, odd) < 0.5);
  assert.ok(steepest(before, odd + 3) < 0.5);
  assert.deepEqual(pointAt(before, odd + 3.4, 5), pointAt(after, odd + 3.4, 5));
});

test('blend runs from before to after', () => {
  assert.deepEqual(blend(before[0], after[0], 0), before[0]);
  assert.equal(blend({ lift: 2 }, { lift: 4 }, 0.5).lift, 3);
});

test('a missing pitch is level ground, not zero semitones', () => {
  assert.equal(landOf({ loudness: -20, pitch: null, pace: 14, odd: [] }, base).bend, 0);
});

test('one clip, or no pitch anywhere, still makes land', () => {
  const { clips } = readReport({ clips: [{ text: 'x', loudness: -20, pitch: null, pace: 14, odd: ['loudness'] }] });
  const lands = clips.map((c) => landOf(c.before, baseline(clips)));
  for (const s of [0, 0.5, 1]) assert.ok(Number.isFinite(pointAt(lands, s, 3).y));
});

test('bad reports are refused', () => {
  assert.throws(() => readReport({}), /no clips/);
  assert.throws(() => readReport({ clips: [null] }), /Clip 1: loudness/);
  assert.throws(() => readReport({ clips: [{ text: 'x', loudness: '1', pitch: 1, pace: 1 }] }), /loudness/);
});

test('only relative same-origin paths are loaded', () => {
  const page = 'http://localhost:8000/web/index.html';
  assert.equal(safeUrl('../out/report.json', page), 'http://localhost:8000/out/report.json');
  for (const bad of ['https://evil.test/a.json', '//evil.test/a', '\\\\evil.test/a', '/\\evil.test', 'data:,1', '\t//evil.test/a', '', null]) {
    assert.equal(safeUrl(bad, page), null, String(bad));
  }
});
