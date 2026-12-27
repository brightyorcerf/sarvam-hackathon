import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isInside, makeTest } from './pairs.js';
import { count, needed, sentences, sortVotes } from './votes.js';
import { readVotes, writeVote } from './web/listen/line.js';

const CLOSES = '2026-12-29T14:00:00+05:30';
const lines = Array.from({ length: 12 }, (_, i) => ({ id: `t${i + 1}`, size: i < 6 ? 'tiny' : 'full', fits: { english: `e${i}`, roman: `r${i}` } }));
const clips = lines.map((l, i) => ({ line: l.id, A: `${l.id}-A`, B: `${l.id}-B`, C: `${l.id}-C`, ...(i % 3 === 0 && { B2: `${l.id}-B2` }) }));
const made = makeTest(clips, lines, CLOSES);
const { pairs, key, files } = made;

test('every set is fair and nothing public gives the versions away', () => {
  assert.equal(pairs.sets.length, 12);
  for (const set of pairs.sets) {
    const kinds = Object.groupBy(set, (id) => key.pairs[id].question);
    assert.deepEqual([kinds.main.length, kinds.tag.length, kinds.luck.length], [3, 1, 1]);
    assert.equal(new Set(set.map((id) => key.pairs[id].line)).size, 5);
  }
  for (const [id, p] of Object.entries(key.pairs)) assert.equal(pairs.sets.flat().filter((x) => x === id).length, p.question === 'tag' ? 1 : 3);
  assert.equal(new Set(files.map((f) => f.file)).size, 2 * 28);
  assert.ok(!/"(main|tag|luck|tiny|full|t\d+|A|B|B2|C)"|-[ABC]/.test(JSON.stringify(pairs)));
  for (const [id, p] of Object.entries(key.pairs)) p.clips.forEach((v, i) => assert.equal(files.find((f) => f.file === pairs.pairs[id].clips[i]).from, `${p.line}-${v}`));
  assert.throws(() => makeTest(clips, lines, '2026-12-29 14:00'), /time zone/);
  assert.throws(() => makeTest([{ ...clips[0], C: undefined }], lines, CLOSES), /no clip C/);
});

test('the key may not be written inside the repo', () => {
  assert.equal(isInside(process.cwd(), 'key.json'), true);
  assert.equal(isInside(process.cwd(), join('out', 'key.json')), true);
  assert.equal(isInside(process.cwd(), join('..', 'key.json')), false);
  assert.equal(isInside(process.cwd(), join(tmpdir(), 'key.json')), false);
});

// want: which version this person picks for each kind of question
const person = (n, want, set = n % 12) => ({
  id: n.toString(16).padStart(32, '0'), set,
  answers: pairs.sets[set].map((pair) => {
    const pick = want[key.pairs[pair].question];
    return { pair, first: 1, pick: pick === 'same' ? 0 : key.pairs[pair].clips.indexOf(pick) + 1 };
  }),
});
const crowd = (n, forB) => Array.from({ length: n }, (_, i) => person(i, { main: i < forB ? 'B' : 'C', tag: 'same', luck: ['B', 'B2', 'same'][Math.floor(i / 4) % 3] }));

test('a vote survives being written, pasted into a chat and read back', () => {
  const vote = person(7, { main: 'B', tag: 'A', luck: 'same' });
  const [read] = readVotes(`[29/12, 1:02 pm] Friend: here you go\n${writeVote(vote)}\nthanks`);
  assert.deepEqual([read.id, read.set, read.answers, read.time], [vote.id, vote.set, vote.answers, undefined]);
  assert.equal(readVotes(`2026-12-29T08:00:00.000Z ${writeVote(vote)}`)[0].time, '2026-12-29T08:00:00.000Z');
  assert.deepEqual(readVotes(writeVote(vote).slice(0, -1)), []);
});

test('only complete, timely, first votes count', () => {
  const good = person(1, { main: 'B', tag: 'B', luck: 'B' });
  const { people, left } = sortVotes([
    { ...good, time: '2026-12-29T08:29:59.000Z' }, good, { ...person(2, {}), set: 99 }, { ...person(3, {}), set: 4 },
    { ...person(4, {}), time: '2026-12-29T08:30:01.000Z' }, person(4, {}),
  ], pairs);
  assert.deepEqual([people.length, left], [1, { again: 1, late: 2, broken: 2 }]);
});

test('counts people, with ties as half', () => {
  const tie = person(0, { main: 'same', tag: 'A', luck: 'B' });
  const mains = tie.answers.filter((a) => key.pairs[a.pair].question === 'main');
  mains[0].pick = key.pairs[mains[0].pair].clips.indexOf('B') + 1;
  mains[1].pick = key.pairs[mains[1].pair].clips.indexOf('C') + 1;
  const result = count([tie, person(1, { main: 'B', tag: 'B', luck: 'B2' })], key);
  assert.deepEqual([result.main.hits, result.tag.hits, result.luck.hits], [1.5, 1, 1]);
  assert.equal(result.lines.reduce((n, l) => n + l.B + l.other + l.same, 0), 10);
});

test('claims nothing below 15 people and follows the limits above', () => {
  assert.deepEqual([14, 15, 16, 29, 30, 31].map(needed), [null, 12, 13, 24, 20, 21]);
  // The luck check depends on how the random sets fall, so it is held still here and tested by itself below.
  const says = (n, forB) => sentences({ ...count(crowd(n, forB), key), agreement: { main: 70, luck: 50 } }).join(' ');
  assert.match(says(14, 14), /shows nothing/);
  assert.match(says(15, 12), /People could tell/);
  assert.match(says(15, 11), /did not clearly hear.*12 of 15/);
  assert.match(says(30, 20), /People could tell/);
  assert.match(says(30, 19), /did not clearly hear/);
  assert.match(says(30, 10), /worked against us/);
  const allTheSame = crowd(30, 20).map((p, i) => person(i, { main: i < 20 ? 'B' : 'C', tag: 'B', luck: 'B' }));
  assert.match(sentences(count(allTheSame, key)).join(' '), /could be luck/);
});
