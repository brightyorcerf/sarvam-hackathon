import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shrink } from './shrink.js';

test('finds the smallest failing piece with few questions', async () => {
  const asked = [];
  const { smallest, steps } = await shrink('Take 5-10 ml twice a day.', async (t) => { asked.push(t); return t.includes('5-10'); });
  assert.equal(smallest, '5-10');
  assert.equal(new Set(asked).size, asked.length); // every question costs a clip
  assert.ok(asked.length <= 7, asked.join(' | '));
  assert.deepEqual(steps.map((s) => s.text), asked);
  assert.deepEqual(steps[0], { text: 'Take 5-10 ml twice a day.', fails: true });
});

test('keeps every word the failure needs, wherever it is', async () => {
  const line = 'Hello sir your new cab today is KA 01 MG 1234 and it waits outside the gate';
  assert.equal((await shrink(line, async (t) => t.includes('01 MG'))).smallest, '01 MG');
  assert.equal((await shrink(line, async (t) => t.includes('gate'))).smallest, 'gate');
  assert.equal((await shrink(line, async (t) => t.includes('Hello'))).smallest, 'Hello');
  assert.equal((await shrink('one two', async (t) => t === 'one two')).smallest, 'one two');
});

test('asks once and stops when the line does not fail', async () => {
  let asked = 0;
  const result = await shrink('Yes.', async () => { asked++; return false; });
  assert.deepEqual([result.smallest, asked], [null, 1]);
  assert.deepEqual(await shrink(' ', async () => true), { smallest: null, steps: [] });
});
