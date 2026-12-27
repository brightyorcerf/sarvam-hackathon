import { readVotes } from '../web/listen/line.js';
import { readBody, reply, visitor, within } from './_redis.js';

const PER_VISITOR = 30; // a day. Friends on one wifi, or one phone company, can share an address
const MOST = 5000; // votes kept in all, far above what we expect

export function voteApi({ redis, ready }) {
  return {
    // Hands out the question sets in turn, so every line gets about the same number of listeners.
    async GET(request) {
      try {
        if (!ready() || !await within(redis, `set:${visitor(request)}`, 100)) return reply(503, { error: 'No set' });
        const [n] = await redis([['INCR', 'cut:sets']]);
        return reply(200, { set: n });
      } catch {
        return reply(503, { error: 'No set' });
      }
    },
    async POST(request) {
      if (!ready()) return reply(503, { error: 'Votes are not being saved here' });
      const body = await readBody(request);
      const [vote] = typeof body?.vote === 'string' ? readVotes(body.vote) : [];
      if (!vote || vote.line !== body.vote) return reply(400, { error: 'That is not a finished test' });
      try {
        if (!await within(redis, `vote:${visitor(request)}`, PER_VISITOR)) return reply(429, { error: 'Too many votes from here today' });
        const [total] = await redis([['HLEN', 'cut:votes']]);
        if (total >= MOST) return reply(503, { error: 'The vote box is full' });
        // The first answer for an id stays. Sending the same one again is fine: the reply may have been lost.
        const [, saved] = await redis([['HSETNX', 'cut:votes', vote.id, `${new Date().toISOString()} ${vote.line}`], ['HGET', 'cut:votes', vote.id]]);
        return saved.endsWith(vote.line) ? reply(200, { saved: true }) : reply(409, { error: 'This test was already sent' });
      } catch {
        return reply(503, { error: 'The vote could not be saved' });
      }
    },
  };
}
