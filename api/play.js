import { hasRedis, redis } from './_redis.js';
import { playApi } from './_play.js';

export const { GET, POST } = playApi({ redis, ready: hasRedis });
