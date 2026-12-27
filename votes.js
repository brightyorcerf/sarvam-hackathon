// Counts the listening test by the rules in TEST-RULES.md.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { hasRedis, redis } from './api/_redis.js';
import { sha256 } from './pairs.js';
import { wilson } from './study/analyse.js';
import { readVotes } from './web/listen/line.js';

const FEWEST = 15;
// How many must agree: 12 of 15 up to 29 people, then 20 of 30.
export const needed = (people) => (people < FEWEST ? null : Math.ceil(people < 30 ? people * 12 / 15 : people * 20 / 30));

// Keeps the first vote of each random id, if it is complete, for a real set and in time. Lines sent by hand have no time.
export function sortVotes(votes, { closes, sets }) {
  const kept = new Map(), late = new Set(), left = { again: 0, late: 0, broken: 0 };
  for (const vote of votes) {
    const mine = vote.answers.map((a) => a.pair).sort().join();
    if (mine !== sets[vote.set]?.toSorted().join()) left.broken++;
    else if (late.has(vote.id) || (vote.time && Date.parse(vote.time) > Date.parse(closes))) { late.add(vote.id); left.late++; } // copying a late line by hand does not make it early
    else if (kept.has(vote.id)) left.again++;
    else kept.set(vote.id, vote);
  }
  return { people: [...kept.values()], left };
}

export function count(people, key) {
  const answers = people.flatMap((person) => person.answers.map(({ pair, pick }) => {
    const { question, line, size, clips } = key.pairs[pair];
    return { person, pair, question, line, size, picked: pick ? clips[pick - 1] : 'same' };
  }));
  // One person is one point: 1 if they mostly picked B, 0 if they mostly picked the other, half for a tie.
  const score = (question) => wilson(people.reduce((sum, person) => {
    const mine = answers.filter((a) => a.person === person && a.question === question);
    const lead = mine.reduce((n, a) => n + (a.picked === 'B' ? 1 : a.picked === 'same' ? 0 : -1), 0);
    return sum + (Math.sign(lead) + 1) / 2;
  }, 0), people.length);
  const tally = (list) => ({ B: list.filter((a) => a.picked === 'B').length, other: list.filter((a) => !['B', 'same'].includes(a.picked)).length, same: list.filter((a) => a.picked === 'same').length });
  // The share of answers that went to the more popular clip of each pair. Fair to compare, because makeSets gives luck and main pairs equally many listeners.
  const agreement = (question) => {
    const list = answers.filter((a) => a.question === question);
    const top = Object.values(Object.groupBy(list, (a) => a.pair)).map(tally).reduce((sum, t) => sum + Math.max(t.B, t.other), 0);
    return 100 * top / list.length;
  };
  const split = (by) => Object.entries(Object.groupBy(answers, by)).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([name, list]) => ({ name, ...tally(list) }));
  return {
    main: score('main'), tag: score('tag'), luck: score('luck'),
    agreement: { main: agreement('main'), luck: agreement('luck') },
    sizes: split((a) => `${a.question} ${a.size}`),
    lines: split((a) => `${a.question} ${a.line} (${a.size})`),
  };
}

export function sentences({ main, tag, agreement }) {
  const need = needed(main.n);
  if (!need) return [`People who finished: ${main.n}. We said we need ${FEWEST}, so this test shows nothing either way.`];
  const said = ({ hits, n }, won, lost) => (hits >= need ? won : n - hits >= need ? lost : null);
  const mainClaim = said(main, 'People could tell which actor was thinking the secret.', 'People picked the actor with the opposite secret. The hidden secret worked against us.');
  const tagClaim = said(tag, 'The secret beat the closest emotion tag.', 'The closest emotion tag beat the secret.');
  const none = (what) => `${what} It needed ${need} of ${main.n}, so we claim nothing.`;
  // If one request made twice splits people just as strongly, any difference could be luck.
  if (agreement.luck >= agreement.main) return ['People agreed just as strongly on two takes of the same request, so the difference could be luck. We claim nothing.'];
  return [mainClaim ?? none('People did not clearly hear the secret.'), tagClaim ?? none('Neither the secret nor the tag clearly won.')];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals: [keyFile, ...files] } = parseArgs({ allowPositionals: true, options: { save: { type: 'string' } } });
  if (!keyFile) {
    console.error('Usage: node --env-file-if-exists=.env votes.js <key file> [text with copied lines ...] [--save votes.txt]   (reads the database if KV_REST_API_URL and KV_REST_API_TOKEN are set)');
    process.exit(1);
  }
  const listen = new URL('./web/listen/', import.meta.url);
  const test = JSON.parse(await readFile(new URL('pairs.json', listen), 'utf8'));
  const keyText = await readFile(keyFile, 'utf8');
  if (sha256(keyText) !== (await readFile(new URL('key.sha256', listen), 'utf8')).trim()) throw new Error('This key does not match key.sha256');
  if (!hasRedis()) console.warn('No database settings, so only the given files are counted.');
  const saved = hasRedis() ? (await redis([['HVALS', 'cut:votes']]))[0] : [];
  const texts = [...saved, ...await Promise.all(files.map((f) => readFile(f, 'utf8')))];
  const { people, left } = sortVotes(texts.flatMap(readVotes), test);
  console.log(`${people.length} people counted. Left out: ${left.again} sent twice, ${left.late} late, ${left.broken} that do not fit the test.`);
  if (Date.now() < Date.parse(test.closes)) console.log(`Voting is open until ${test.closes}. Results stay hidden until then.`);
  else if (people.length) {
    const result = count(people, JSON.parse(keyText));
    const row = ({ hits, n, percent, low, high }) => ({ people: `${hits} of ${n}`, percent: percent.toFixed(0), '95% range': `${low.toFixed(0)} to ${high.toFixed(0)}` });
    console.table({ 'Main: secret over opposite secret': row(result.main), 'Second: secret over emotion tag': row(result.tag), 'Luck: first take over second take': row(result.luck) });
    console.log(`How strongly people agreed on a pair: ${result.agreement.main.toFixed(0)}% on the main question, ${result.agreement.luck.toFixed(0)}% on the luck check.`);
    console.log('\nAnswers, tiny replies and full lines apart:');
    console.table(Object.fromEntries(result.sizes.map(({ name, ...r }) => [name, r])));
    console.log('Answers for each line:');
    console.table(Object.fromEntries(result.lines.map(({ name, ...r }) => [name, r])));
    console.log(sentences(result).join('\n'));
    if (values.save) await writeFile(values.save, `${people.map((p) => (p.time ? `${p.time} ${p.line}` : p.line)).sort().join('\n')}\n`);
  }
}
