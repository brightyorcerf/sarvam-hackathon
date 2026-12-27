import test from 'node:test';
import assert from 'node:assert/strict';
import { lastSound } from './sound.js';

test('the silence after a line is trimmed, quiet endings are not', () => {
  const data = new Float32Array(3000);
  data.fill(0.3, 1000, 2000);
  data.fill(0.02, 2000, 2200);
  assert.equal(lastSound(data, 1000, 1, 3).toFixed(2), '2.26');
  assert.equal(lastSound(data, 1000, 1, 1.5), 1.5);
  assert.equal(lastSound(data, 1000, 2.5, 3), 2.56);
});
