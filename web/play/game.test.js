import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { deal, readNumber, readClock, fooled, amount, meant, inWords, tricky, verdict, short, buildVote, tally, others, summary, shareText } from './game.js';

const rounds = JSON.parse(readFileSync(new URL('./rounds.json', import.meta.url), 'utf8'));
const find = id => rounds.find(round => round.id === id);

test('a game has every line of one language once, two of them broken', () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const orders = new Set(), mixes = new Set();
  for (let i = 0; i < 200; i++) {
    const game = deal(rounds, 'hi-IN', random);
    assert.deepEqual(game.map(turn => turn.round.id).sort(), ['bus', 'course', 'insulin', 'station']);
    assert.equal(game.filter(turn => turn.version === 'broken').length, 2);
    orders.add(game.map(turn => turn.round.id).join());
    mixes.add(game.filter(turn => turn.version === 'broken').map(turn => turn.round.id).sort().join());
  }
  assert.equal(orders.size, 24);
  assert.equal(mixes.size, 6);
});

test('every clip exists', () => {
  for (const round of rounds) for (const clip of [round.broken, round.repaired]) assert.ok(existsSync(new URL(clip.file, import.meta.url)), clip.file);
});

test('numbers are read with commas, Indian grouping and Hindi digits', () => {
  for (const [typed, value] of [['510', 510], [' 1,200 ', 1200], ['2,50,000', 250000], ['250,000', 250000], ['₹2.5', 2.5], ['०', 0], ['७१०', 710], ['2.5 lakh', 250000], ['2.5L', 250000], ['1.1 लाख', 110000], ['9999999', 9999999]]) assert.deepEqual(readNumber(typed), { value }, typed);
  for (const typed of ['', '  ', 'five', '-5', '5-10', '5 to 10', '1,2,3', '25,00', '10000000', '1e5', '0x10', '1.234', '.', '. lakh', '200 lakh']) assert.ok(readNumber(typed).error, typed);
});

test('a time needs its half of the day', () => {
  for (const [typed, half, value] of [['5:50', 'am', 350], ['550', 'pm', 1070], ['5.50', 'am', 350], ['12:05', 'am', 5], ['12', 'pm', 720], ['17:50', undefined, 1070], ['1750', 'am', 1070], ['', 'unsaid', null], ['5:50', 'unsaid', null]]) assert.deepEqual(readClock(typed, half), { value }, typed);
  for (const [typed, half] of [['5:50'], ['', 'am'], ['5:75', 'am'], ['25:00', 'am'], ['5:5', 'am'], ['x', 'pm']]) assert.ok(readClock(typed, half).error, typed);
});

test('wrong and not sure both count as fooled', () => {
  const round = find('syrup');
  assert.deepEqual([4, 5, 10, 11, null].map(answer => fooled({ round, answer })), [true, false, false, true, true]);
});

test('amounts read the way people write them', () => {
  assert.deepEqual([amount('rupees', 250000), amount('clock', 350), amount('clock', 0), amount('minutes', 1), amount('ml', 510), amount('days', null)], ['₹2,50,000', '5:50 AM', '12:00 AM', '1 minute', '510 ml', 'Not sure']);
  assert.deepEqual(rounds.map(meant).slice(0, 4), ['5 to 10 ml', '30 to 45 minutes', '₹2,50,000', '₹800 to ₹1,200']);
  assert.deepEqual([250000, 2.5, 800120].map(inWords), ['That is ₹2,50,000, or 2.5 lakh.', 'That is ₹2.5.', 'That is ₹8,00,120.']);
});

test('the tricky part is really in the text', () => {
  for (const round of rounds) for (const version of ['broken', 'repaired']) assert.ok(tricky(round, version) && round[version].text.includes(tricky(round, version)), round.id);
  assert.equal(tricky(find('flat'), 'broken'), '₹2.5L');
});

test('the reveal blames the voice only for clips it read wrong', () => {
  const round = find('syrup');
  assert.match(verdict({ round, version: 'broken', answer: 510 }).more, /5 to 10 ml.*lost/);
  for (const answer of [510, null]) assert.match(verdict({ round, version: 'repaired', answer }).more, /voice was right/);
  assert.match(verdict({ round, version: 'broken', answer: 7 }).more, /slipped/);
  for (const answer of [350, null]) assert.match(verdict({ round: find('bus'), version: 'broken', answer }).more, /never said morning/);
  assert.deepEqual([['broken', 510], ['broken', null], ['repaired', 510], ['broken', 7]].map(([version, answer]) => short({ round, version, answer })), ['Fooled you', 'Left you guessing', 'You missed it', 'You got it']);
});

test('the vote, the score and the sharing text say what happened', () => {
  const game = deal(rounds, 'en-IN', () => 0);
  game.forEach((turn, i) => { turn.answer = i ? turn.round.low : null; });
  const vote = buildVote('x', 'en-IN', game);
  assert.deepEqual(vote.rounds[0], { line: game[0].round.id, version: game[0].version, answer: null, replays: 0 });
  assert.equal(vote.rounds.length, 4);
  assert.equal(tally(game).all.fooled, 1);
  assert.equal(tally(game).broken.n + tally(game).repaired.n, 4);
  assert.match(summary(tally(game).all), /1 time out of 4/);
  assert.match(shareText({ fooled: 0, n: 4 }), /all 4 right/);
});

test('others show only with five plays or more', () => {
  const turn = { round: find('syrup'), version: 'broken' }, stats = broken => ({ lines: { syrup: { broken } } });
  assert.deepEqual(others(stats({ n: 5, fooled: 4 }), turn), { n: 5, fooled: 4 });
  for (const bad of [null, {}, stats({ n: 4, fooled: 4 }), stats({ n: 5 }), stats({ n: 5, fooled: 9 })]) assert.equal(others(bad, turn), null);
});
