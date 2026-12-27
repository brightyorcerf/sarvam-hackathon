import { findCut } from '../cut.js';
import { CAST, LINES } from '../episode.js';
import { sarvam } from '../talk.js';
import { hasRedis, redis } from './_redis.js';
import { secretApi } from './_secret.js';

export const { GET, POST } = secretApi({ cast: CAST, lines: LINES, findCut, sarvam, redis, hasRedis });
