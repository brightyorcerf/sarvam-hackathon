import rounds from '../web/play/rounds.json' with { type: 'json' };
import { readBody, reply, visitor, within } from './_redis.js';

const PER_VISITOR = 30; // a day. Friends on one wifi, or one phone company, can share an address
const MOST = 2000; // votes kept in all. GET reads every one, so this also keeps that reply small
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const CLOSES = '2026-12-29T15:00:00+05:30'; // also written in web/play/RULES.md

const lines = new Map(rounds.map((r) => [r.id, r]));
export const isFooled = ({ line, answer }) => answer === null || answer < lines.get(line).low || answer > lines.get(line).high;

function readRound(round, lang) {
  const { line, version, answer, replays } = round ?? {};
  const about = lines.get(line);
  if (about?.lang !== lang || !['broken', 'repaired'].includes(version) || ![0, 1].includes(replays)) return null;
  if (answer !== null && !(Number.isFinite(answer) && answer >= 0 && answer <= (about.unit === 'clock' ? 1439 : 9_999_999))) return null;
  return { line, version, answer, replays };
}

// Returns only the parts we keep, or null if this is not one finished game.
export function readPlay(body) {
  const { id, lang, rounds: played } = body ?? {};
  if (typeof id !== 'string' || !UUID.test(id) || !['en-IN', 'hi-IN'].includes(lang) || !Array.isArray(played) || played.length !== 4) return null;
  const kept = played.map((r) => readRound(r, lang));
  if (kept.includes(null) || new Set(kept.map((r) => r.line)).size !== 4 || kept.filter((r) => r.version === 'broken').length !== 2) return null;
  return { id, game: { lang, rounds: kept } };
}

// A saved vote is the server time, a space, and the game as JSON. Late votes are saved but never counted.
export function sortPlays(saved) {
  const all = saved.map((text) => ({ time: text.slice(0, text.indexOf(' ')), ...JSON.parse(text.slice(text.indexOf(' ') + 1)) }));
  const games = all.filter((g) => Date.parse(g.time) <= Date.parse(CLOSES));
  return { games, late: all.length - games.length };
}

export function countPlays(games) {
  const counts = Object.fromEntries(rounds.map((r) => [r.id, { broken: { n: 0, fooled: 0 }, repaired: { n: 0, fooled: 0 } }]));
  for (const round of games.flatMap((g) => g.rounds)) {
    const count = counts[round.line][round.version];
    count.n++;
    if (isFooled(round)) count.fooled++;
  }
  return { people: games.length, lines: counts };
}

export function playApi({ redis, ready }) {
  return {
    async GET() {
      if (!ready()) return reply(503, { error: 'No counts here' });
      try {
        const [saved] = await redis([['HVALS', 'play:votes']]);
        return Response.json(countPlays(sortPlays(saved).games), { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=20' } });
      } catch {
        return reply(503, { error: 'No counts right now' });
      }
    },
    async POST(request) {
      if (!ready()) return reply(503, { error: 'Votes are not being saved here' });
      try {
        const play = readPlay(await readBody(request));
        if (!play) return reply(400, { error: 'That is not a finished game' });
        if (!await within(redis, `play:${visitor(request)}`, PER_VISITOR)) return reply(429, { error: 'Too many games from here today' });
        const [total] = await redis([['HLEN', 'play:votes']]);
        if (total >= MOST) return reply(503, { error: 'The vote box is full' });
        // The first vote for an id stays. Sending the same one again is fine: the reply may have been lost.
        const game = JSON.stringify(play.game);
        const [, saved] = await redis([['HSETNX', 'play:votes', play.id, `${new Date().toISOString()} ${game}`], ['HGET', 'play:votes', play.id]]);
        return saved.slice(saved.indexOf(' ') + 1) === game ? reply(200, { saved: true }) : reply(409, { error: 'This game was already sent' });
      } catch {
        return reply(503, { error: 'The vote could not be saved' });
      }
    },
  };
}
