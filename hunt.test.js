import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mayAsk, wrongWords } from './hunt.js';

test('stops one hunter at 450 requests and everyone at 1500', () => {
  const log = (a, b) => 'words x\n'.repeat(a) + 'acting x\n'.repeat(b);
  assert.ok(mayAsk(log(449, 0), 'words'));
  assert.ok(!mayAsk(log(450, 0), 'words'));
  assert.ok(mayAsk(log(450, 0), 'acting'));
  assert.ok(!mayAsk(log(450, 1050), 'late'));
});

test('one mishearing is not a bug', () => {
  const ok = { missed: [], added: [], changed: [] }, bad = { ...ok, missed: ['नहीं'] };
  assert.ok(!wrongWords([bad, ok]));
  assert.ok(wrongWords([bad, bad]));
});
