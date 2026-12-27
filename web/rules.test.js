import test from 'node:test';
import assert from 'node:assert/strict';
import { nameOf, playable, choices, takeFor, shouldPoint, reactions, question, shareText } from './rules.js';

const take = (roman, mood = 'plain') => ({ file: 'a.wav', cut: 1, end: 2, mood, secret: { roman } });
const line = (id, who, takes = {}) => ({ id, who, takes: { base: take(`${id} truth`), ...takes } });
const lines = [
  line('l1', 'mummy', { guilty: take('l1 guilty'), furious: {} }),
  line('l2', 'papa'),
  line('l3', 'dadi', { innocent: take('l3 innocent'), guilty: take('l3 truth') }),
];

test('missing takes are hidden, and a line without a base is dropped', () => {
  assert.deepEqual(choices(lines[0]), ['guilty']);
  assert.deepEqual(choices(lines[1]), []);
  assert.equal(playable({ lines: [...lines, { id: 'x', who: 'papa', takes: { base: {} } }] }).length, 3);
});

test('the chosen take wins over the base', () => {
  assert.equal(takeFor(lines[0], {}).secret.roman, 'l1 truth');
  assert.equal(takeFor(lines[0], { l1: { name: 'guilty', take: lines[0].takes.guilty } }).secret.roman, 'l1 guilty');
});

test('it points at the button once, and only if nobody has cut', () => {
  assert.deepEqual([0, 1, 2].map(i => shouldPoint(i, 0)), [false, true, false]);
  assert.equal(shouldPoint(1, 1), false);
});

test('only an angry line and the last line get shocked faces', () => {
  assert.deepEqual(reactions(lines, 0, take('', 'angry')), ['papa', 'dadi']);
  assert.deepEqual(reactions(lines, 0, take('')), []);
  assert.deepEqual(reactions(lines, 2, take('')), ['mummy', 'papa']);
});

const full = (id, who) => line(id, who, Object.fromEntries(['guilty', 'furious', 'heartbroken', 'innocent'].map(name => [name, take(`${id} ${name}`)])));
const cast = [full('a', 'mummy'), full('b', 'papa'), full('c', 'dadi')];

test('it asks about an actor the player left alone, with one true and one false secret', () => {
  for (let i = 0; i < 200; i++) {
    const q = question(cast, {}, new Set(['mummy', 'dadi']));
    assert.equal(q.line.who, 'papa');
    assert.equal(q.options[q.answer], q.take.secret);
    assert.notEqual(q.options[0].roman, q.options[1].roman);
    assert.ok(q.options.every(o => o.roman !== 'b truth'), 'the base secret was already heard');
  }
});

test('when everyone was directed it picks an unchanged line, and never the take the player kept', () => {
  const everyone = new Set(['mummy', 'papa', 'dadi']), kept = l => ({ name: 'guilty', take: l.takes.guilty });
  const picks = { a: kept(cast[0]), c: kept(cast[2]) };
  assert.equal(question(cast, picks, everyone).line.id, 'b');
  for (let i = 0; i < 50; i++) assert.ok(question(cast, { ...picks, b: kept(cast[1]) }, everyone).options.every(o => !o.roman.endsWith('guilty')));
});

test('with too few takes there is no question', () => {
  assert.equal(question(lines.slice(0, 2), {}, new Set()), null);
});

test('the episode can plan the question, unless that actor was directed', () => {
  const quiz = { line: 'b', truth: 'furious', lie: 'innocent', question: 'And Papa?' };
  const q = question(cast, {}, new Set(), quiz, () => 0);
  assert.deepEqual([q.text, q.options.map(o => o.roman)], ['And Papa?', ['b furious', 'b innocent']]);
  assert.notEqual(question(cast, {}, new Set(['papa']), quiz).line.id, 'b');
});

test('a line can rename its actor', () => {
  assert.deepEqual([nameOf(lines[2]), nameOf({ who: 'dadi', name: 'Bua' })], ['Dadi', 'Bua']);
});

test('the invitation names the last thing the player changed', () => {
  assert.match(shareText(lines, { l1: { name: 'guilty' } }), /Mummy is guilty/);
  assert.match(shareText(lines, { l1: { name: 'own' } }), /^Everyone/);
  assert.match(shareText(lines, {}, 'Who did it?'), /^Who did it\? Everyone/);
});
