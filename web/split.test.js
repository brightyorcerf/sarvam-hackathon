import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { broke, langOf, split } from './split.js';

test('finds the words that differ', () => {
  assert.deepEqual(split('Take 5-10 ml now.', 'Take five one zero ml now'), ['Take', '5-10', 'ml now.']);
  assert.deepEqual(split('Take tablet at night.', 'Take ½ tablet at night.'), ['Take', '', 'tablet at night.']);
});

test('every bug on the page has a broken part to show, and the two parts differ', () => {
  for (const bug of JSON.parse(readFileSync('web/bugs/bugs.json'))) {
    const [sent, said] = broke(bug);
    assert.ok(sent && said && sent !== said, bug.id);
    assert.ok(PLAIN(bug.request.text).includes(PLAIN(sent)), bug.id);
  }
});
const PLAIN = (s) => s.replace(/<[^>]*>/g, '');

test('Odia gets the code browsers know', () => {
  assert.deepEqual(['od', 'od-IN', 'hi-IN', 'en'].map(langOf), ['or', 'or', 'hi', 'en']);
});
