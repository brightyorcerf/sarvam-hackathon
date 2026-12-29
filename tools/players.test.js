import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOf, sortPlays } from '../api/_play.js';
import { anonymous, gap, results, sentences } from './players.js';
import { wilson } from '../study/analyse.js';

const round = (line, version, answer) => ({ line, version, answer, replays: 0 });
// wrong: how many of the two broken and the two repaired clips fool this person
const person = (broken, repaired, opens = 'broken') => {
  const rounds = [round('syrup', 'broken', broken > 0 ? 510 : 5), round('flat', 'repaired', repaired > 0 ? null : 250000), round('delivery', 'broken', broken > 1 ? 3045 : 30), round('repair', 'repaired', repaired > 1 ? 2 : 800)];
  return { lang: 'en-IN', rounds: opens === 'broken' ? rounds : [rounds[1], rounds[0], rounds[2], rounds[3]] };
};
const crowd = (n, make) => Array.from({ length: n }, (_, i) => make(i));

test('a person is one point, and the first round stands alone', () => {
  const r = results([person(2, 0), person(1, 1), person(0, 1, 'repaired'), person(1, 0, 'repaired')]);
  assert.deepEqual([r.broken.hits, r.repaired.hits, r.more.hits, r.more.n], [2, 1, 2.5, 4]);
  assert.deepEqual([r.first.broken.hits, r.first.broken.n, r.first.repaired.hits, r.first.repaired.n], [2, 2, 1, 2]);
  const syrup = r.lines.find((l) => l.name === 'syrup broken');
  assert.deepEqual([syrup.rate.hits, syrup.rate.n, syrup.common], [3, 4, '510 (3)']);
  assert.equal(r.lines.find((l) => l.name === 'flat repaired').common, 'not sure (2)');
  assert.equal(r.lines.find((l) => l.name === 'bus broken').rate, null);
});

test('the gap matches the published example', () => { // Newcombe 1998: 56 of 70 against 48 of 80
  const g = gap(wilson(56, 70), wilson(48, 80));
  assert.deepEqual([g.points, g.low, g.high].map((x) => x.toFixed(1)), ['20.0', '5.2', '33.4']);
});

test('claims follow the rules', () => {
  const says = (n, make) => sentences(results(crowd(n, make))).join(' ');
  const side = (i) => (i % 2 ? 'broken' : 'repaired');
  assert.match(says(0, () => null), /games: 0\..*claim nothing/);
  assert.match(says(14, (i) => person(2, 0, side(i))), /claim nothing/);
  assert.match(says(15, (i) => person(2, 0, side(i))), /^Broken clips fooled.*alone, broken/);
  assert.match(says(15, (i) => person(0, 2, side(i))), /^Repaired clips fooled.*alone, repaired/);
  assert.match(says(15, (i) => person(1, 1, side(i))), /no clear difference.*claim nothing.*no clear difference/);
  assert.match(says(15, () => person(2, 0)), /can't be compared/);
});

test('late votes are left out and the saved file has no ids or times', () => {
  const vote = (n, uploadedAt) => ({ pathname: nameOf({ id: `00000000-0000-4000-8000-00000000000${n}`, game: person(1, 0) }), uploadedAt });
  const { games, late } = sortPlays([vote(1, '2026-12-29T09:30:00.000Z'), vote(2, '2026-12-29T09:30:00.001Z')]);
  assert.deepEqual([games.length, late], [1, 1]);
  assert.equal(anonymous(games), `${JSON.stringify(person(1, 0))}\n`);
});
