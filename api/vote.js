import { hasRedis, redis } from './_redis.js';
import { voteApi } from './_vote.js';

export const { GET, POST } = voteApi({ redis, ready: hasRedis });
