import test from 'node:test';
import assert from 'node:assert/strict';
import { playable, change, swapped, newLabel, parts, shrinking, scoreCard } from './rules.js';

const act = {
  id: 'dose', who: 'papa', typed: 'Take 5-10 ml twice a day.', mended: 'Take 5 to 10 ml twice a day.',
  facts: [{ key: 'amount', label: '5-10 ml' }, { key: 'often', label: 'twice a day' }],
  wrong: { file: 'a.flac', heard: 'Take five one zero ml twice a day.', lost: ['amount'], end: 2 },
  right: { file: 'b.flac', heard: 'Take five to ten ml twice a day.', end: 2 }, steps: [], often: '5 of 5',
};

test('an act plays only with a real failure and both recordings', () => {
  const bad = [
    { ...act, wrong: { ...act.wrong, lost: [] } }, { ...act, wrong: { ...act.wrong, lost: ['price'] } },
    { ...act, right: { heard: 'x' } }, { ...act, who: 'uncle' }, { ...act, facts: [] },
  ];
  assert.deepEqual(playable({ acts: [act, ...bad] }), [act]);
  assert.deepEqual(playable({}), []);
});

test('the change between two lines is the smallest run of words', () => {
  assert.deepEqual(change(act.typed, act.wrong.heard), { from: '5-10', to: 'five one zero' });
  assert.deepEqual(change('a a', 'a a a'), { from: '', to: 'a' });
  assert.deepEqual(change('same', 'same'), { from: '', to: '' });
});

test('words are only blamed when nothing else in the line differs', () => {
  assert.equal(swapped('5-10 ml', act.typed, act.wrong.heard), 'five one zero');
  assert.equal(swapped('-₹500', 'आपका बैलेंस -₹500 है।', 'आपका बैलेंस माइनस पाँच सौ रुपये है।'), 'माइनस पाँच सौ रुपये');
  assert.equal(swapped('PM', 'Pay ₹500 at 8 PM', 'Pay five hundred rupees at eight'), '');
});

test('the new string carries the mended words', () => {
  assert.equal(newLabel('5-10 ml', act.typed, act.mended), '5 to 10 ml');
  assert.equal(newLabel('-₹500', 'आपका बैलेंस -₹500 है।', 'आपका बैलेंस माइनस ₹500 है।'), 'माइनस ₹500');
  assert.equal(newLabel('8:30 AM', 'दवा 8:30 AM और 8:30 PM पर लें।', 'दवा सुबह 8:30 बजे और रात 8:30 बजे लें।'), '8:30 AM');
});

test('a line is cut into marked parts without losing a letter', () => {
  const cut = parts('At 8:30 or 8:30 now', [{ label: '8:30', look: 'lost' }, { label: '8:30', look: 'fact' }, { label: 'gone', look: 'fact' }]);
  assert.equal(cut.map(p => p.text).join(''), 'At 8:30 or 8:30 now');
  assert.deepEqual(cut.map(p => p.look), [undefined, 'lost', undefined, 'fact', undefined]);
});

test('shrinking keeps only pieces that still failed, and is skipped without any', () => {
  assert.equal(shrinking(act), null);
  assert.equal(shrinking({ ...act, steps: [{ text: act.typed, fails: true }, { text: 'Take', fails: false }] }), null);
  const steps = [{ text: 'Take', fails: false }, { text: '5-10 ml', fails: true }, { text: '5-10', fails: true, file: 'c.flac' }];
  assert.deepEqual(shrinking({ ...act, steps }), { texts: [act.typed, '5-10 ml', '5-10'], file: 'c.flac' });
});

test('the score card never appears without every real number', () => {
  for (const score of [null, undefined, {}, { lines: 60, wrong: 20, mended: 15 }, { lines: 0, wrong: 0, mended: 0, broken: 0 }, { lines: 60, wrong: null, mended: 0, broken: 0 }]) {
    assert.equal(scoreCard(score), null);
  }
  assert.deepEqual(scoreCard({ lines: 60, wrong: 0, spelled: 0, mended: 0, broken: 0 }).map(([n]) => n), ['0 of 60', '0 of 0', '0 of 0']);
});
