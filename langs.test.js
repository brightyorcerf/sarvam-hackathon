import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check, judgeCell, judgeTake } from './langs.js';

const { languages, triggers, words, cells } = JSON.parse(readFileSync('bench/langs.json'));

test('every spelled-out line passes its own rule, in all 11 languages', () => {
  const missed = triggers.flatMap((t) => languages.filter((l) => check(t.id, cells[t.id][l.code].spelled, words[l.code]) !== true).map((l) => `${t.id} ${l.code}`));
  assert.deepEqual(missed, []);
});

test('known mistakes are caught, and unclear text stays open', () => {
  const said = (t, lang, text) => check(t, text, words[lang]);
  assert.equal(said('range', 'en', 'Take five one zero ml twice a day.'), false);
  assert.equal(said('range', 'ta', 'ஐந்து ஒன்று பூஜ்ஜியம் எம்எல்'), false);
  assert.equal(said('lakh', 'hi', 'इस कार की कीमत पाँच रुपये एल है।'), false);
  assert.equal(said('debt', 'te', 'మీ బ్యాలెన్స్ ఐదు వందల రూపాయలు'), false);
  assert.equal(said('blood', 'en', 'The patient needs O blood.'), false);
  assert.equal(said('time', 'hi', 'आपका अपॉइंटमेंट आठ बजकर तीस मिनट पर है।'), false);
  assert.equal(said('half', 'hi', 'रोज़ एक बाय दो गोली लें।'), false);
  assert.equal(said('range', 'en', 'Take 5-10 ml twice a day.'), null);
  assert.equal(said('debt', 'en', 'Your balance is -₹500.'), null);
  assert.equal(said('blood', 'en', 'Hello there.'), null);
});

test('a mistake needs both listens and both takes', () => {
  assert.deepEqual([[false], [false, false], [false, null], [false, true], [true]].map(judgeTake), ['unsure', 'wrong', 'unsure', 'right', 'right']);
  assert.deepEqual([['wrong', 'wrong'], ['wrong', 'right'], ['wrong', 'unsure'], ['right', 'right']].map(judgeCell), ['wrong', 'unsteady', 'unsure', 'right']);
});
