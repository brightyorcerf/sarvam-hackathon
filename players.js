// Counts the game by the rules in web/play/RULES.md.
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { CLOSES, countPlays, isFooled, sortPlays } from './api/_play.js';
import { hasRedis, redis } from './api/_redis.js';
import { wilson } from './study/analyse.js';

const FEWEST = 15;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const rate = (hits, n) => (n ? wilson(hits, n) : null);

// Newcombe's range for the gap between two separate groups, in points out of 100.
export function gap(a, b) {
  if (!a || !b) return null;
  const points = a.percent - b.percent;
  return { points, low: points - Math.hypot(a.percent - a.low, b.high - b.percent), high: points + Math.hypot(a.high - a.percent, b.percent - b.low) };
}

export function results(games) {
  const n = games.length;
  // Two answers from one person are not independent, so a person is one point: 0, half or 1. That makes these ranges a bit too wide, never too narrow.
  const share = (game, version) => game.rounds.filter((r) => r.version === version && isFooled(r)).length / 2;
  const all = (version) => rate(sum(games.map((g) => share(g, version))), n);
  const more = rate(sum(games.map((g) => (Math.sign(share(g, 'broken') - share(g, 'repaired')) + 1) / 2)), n);
  // One answer per person, so here the plain range is right.
  const opening = countPlays(games.map((g) => ({ rounds: g.rounds.slice(0, 1) }))).lines;
  const first = (version) => { const c = Object.values(opening).map((l) => l[version]); return rate(sum(c.map((x) => x.fooled)), sum(c.map((x) => x.n))); };
  const [broken, repaired] = [first('broken'), first('repaired')];
  const lines = Object.entries(countPlays(games).lines).flatMap(([line, versions]) => Object.entries(versions).map(([version, { n: heard, fooled }]) => {
    const wrong = Object.entries(Object.groupBy(games.flatMap((g) => g.rounds).filter((r) => r.line === line && r.version === version && isFooled(r)), (r) => r.answer ?? 'not sure'));
    const common = wrong.sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([answer, list]) => `${answer} (${list.length})`).join(', ');
    return { name: `${line} ${version}`, rate: rate(fooled, heard), common };
  }));
  return { people: n, broken: all('broken'), repaired: all('repaired'), more, first: { broken, repaired, gap: gap(broken, repaired) }, lines };
}

export function sentences({ people, more, first }) {
  if (people < FEWEST) return [`Finished games: ${people}. We said we need ${FEWEST}, so we claim nothing.`];
  const main = more.low > 50 ? 'Broken clips fooled people more often than repaired clips.' : more.high < 50 ? 'Repaired clips fooled people more often than broken clips.' : 'There was no clear difference between broken and repaired clips, so we claim nothing.';
  const fair = !first.gap ? 'The first round had only one kind of clip, so it can\'t be compared.'
    : first.gap.low > 0 ? 'In the first round alone, broken clips fooled more people.' : first.gap.high < 0 ? 'In the first round alone, repaired clips fooled more people.' : 'The first round alone shows no clear difference.';
  return [main, fair];
}

// No ids and no times, in an order that says nothing about who played when.
export const anonymous = (games) => `${games.map(({ lang, rounds }) => JSON.stringify({ lang, rounds })).sort().join('\n')}\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { save: { type: 'string' } } });
  if (!hasRedis()) {
    console.error('Usage: node --env-file=<file with KV_REST_API_URL and KV_REST_API_TOKEN> players.js [--save players.jsonl]');
    process.exit(1);
  }
  const [saved] = await redis([['HVALS', 'play:votes']]);
  const { games, late } = sortPlays(saved);
  console.log(`${games.length} finished games counted, one person each. Left out: ${late} late.`);
  if (Date.now() < Date.parse(CLOSES)) console.log(`Not final: voting is open until ${CLOSES}.`);
  const result = results(games);
  const row = (r) => (r ? { fooled: `${r.hits} of ${r.n}`, percent: r.percent.toFixed(0), '95% range': `${r.low.toFixed(0)} to ${r.high.toFixed(0)}` } : { fooled: 'nobody yet' });
  if (games.length) {
    console.log('\nAll four rounds. One person is one point, so half points are possible:');
    console.table({ 'Broken clips': row(result.broken), 'Repaired clips': row(result.repaired) });
    console.log(`Fooled more by broken clips than by repaired ones, ties as half: ${result.more.hits} of ${result.more.n} people, ${result.more.percent.toFixed(0)}% (95% range ${result.more.low.toFixed(0)} to ${result.more.high.toFixed(0)}, 50 means no difference).`);
    console.log('\nFirst round only, before anyone knew the trick:');
    console.table({ 'Broken clips': row(result.first.broken), 'Repaired clips': row(result.first.repaired) });
    if (result.first.gap) console.log(`Gap: ${result.first.gap.points.toFixed(0)} points (95% range ${result.first.gap.low.toFixed(0)} to ${result.first.gap.high.toFixed(0)}).`);
    console.log('\nEach line. Too few people for claims. Clock answers are minutes after midnight:');
    console.table(Object.fromEntries(result.lines.map(({ name, rate: r, common }) => [name, { ...row(r), 'common wrong answers': common }])));
  }
  console.log(sentences(result).join('\n'));
  if (values.save) await writeFile(values.save, anonymous(games));
}
