import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playApi } from './_play.js';

// Just enough Redis for this handler.
function fakeRedis() {
  const counts = {}, votes = new Map();
  const run = ([name, key, field, value]) => ({
    INCR: () => (counts[key] = (counts[key] ?? 0) + 1),
    EXPIRE: () => 1,
    HLEN: () => votes.size,
    HVALS: () => [...votes.values()],
    HSETNX: () => (votes.has(field) ? 0 : (votes.set(field, value), 1)),
    HGET: () => votes.get(field) ?? null,
  })[name]();
  return Object.assign(async (commands) => commands.map(run), { counts, votes });
}
const start = () => { const redis = fakeRedis(); return { redis, api: playApi({ redis, ready: () => true }) }; };
const post = (body, ip = '1.1.1.1', type = 'application/json') => new Request('http://x/api/play/', {
  method: 'POST', headers: { 'content-type': type, 'x-real-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body),
});

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const round = (line, version, answer, replays = 0) => ({ line, version, answer, replays });
const english = (n = 1) => ({ id: id(n), lang: 'en-IN', rounds: [round('syrup', 'broken', 510), round('flat', 'repaired', 250000, 1), round('delivery', 'broken', 30), round('repair', 'repaired', 1201)] });
const hindi = (n, bus) => ({ id: id(n), lang: 'hi-IN', rounds: [round('bus', 'broken', bus), round('course', 'repaired', 7), round('insulin', 'broken', null), round('station', 'repaired', 50)] });
// A copy of the good vote with some parts of its first round changed.
const first = (change) => { const vote = english(); Object.assign(vote.rounds[0], change); return vote; };

test('a vote is saved once, and sending it again is fine', async () => {
  const { redis, api } = start();
  const res = await api.POST(post({ ...english(), name: 'Asha' }));
  assert.deepEqual([res.status, await res.json()], [200, { saved: true }]);
  assert.equal((await api.POST(post(english()))).status, 200);
  assert.equal((await api.POST(post(first({ answer: 5 })))).status, 409);
  assert.equal(redis.votes.size, 1);
  const saved = redis.votes.get(id(1));
  assert.match(saved, /^\d{4}-\S+Z \{/);
  assert.deepEqual(JSON.parse(saved.slice(saved.indexOf(' '))).rounds, english().rounds);
  assert.ok(!/1\.1\.1\.1|Asha/.test(JSON.stringify([...redis.votes, redis.counts])), 'no address or name is stored');
});

test('only finished, possible games are saved', async () => {
  const { redis, api } = start();
  const good = english(), [a, b, c, d] = good.rounds;
  const bad = {
    'no object': 'null', 'not json': 'oops', 'empty': {}, 'too long': { ...good, junk: 'x'.repeat(3000) },
    'bad id': { ...good, id: 'me' }, 'id in a list': { ...good, id: [good.id] }, 'other language': { ...good, lang: 'hi-IN' }, 'unknown language': { ...good, lang: 'ta-IN' }, 'no language': { ...good, lang: undefined },
    'no rounds': { ...good, rounds: 'four' }, 'three rounds': { ...good, rounds: [a, b, c] }, 'five rounds': { ...good, rounds: [a, b, c, d, a] }, 'empty round': { ...good, rounds: [a, b, c, null] },
    'same line twice': first({ line: 'delivery' }), 'line of the other language': first({ line: 'bus' }), 'unknown line': first({ line: '__proto__' }),
    'one broken': first({ version: 'repaired' }), 'three broken': { ...good, rounds: [a, { ...b, version: 'broken' }, c, d] }, 'unknown version': first({ version: 'other' }),
    'below zero': first({ answer: -1 }), 'too big': first({ answer: 10_000_000 }), 'text': first({ answer: '510' }), 'no answer': first({ answer: undefined }), 'endless': JSON.stringify(good).replace('510', '1e999'),
    'two replays': first({ replays: 2 }), 'replays as yes': first({ replays: true }), 'clock past midnight': hindi(1, 1440),
  };
  for (const [why, body] of Object.entries(bad)) assert.equal((await api.POST(post(body))).status, 400, why);
  assert.equal((await api.POST(post(good, '1.1.1.1', 'text/plain'))).status, 400);
  assert.equal(redis.votes.size, 0);
  for (const [n, body] of [first({ answer: 0 }), first({ answer: 9_999_999 }), hindi(1, 1439), hindi(1, 0)].entries()) assert.equal((await api.POST(post({ ...body, id: id(n) }))).status, 200);
});

test('one visitor and everyone together have a limit', async () => {
  const { redis, api } = start();
  for (let i = 0; i < 30; i++) assert.equal((await api.POST(post(english(i)))).status, 200);
  assert.equal((await api.POST(post(english(99)))).status, 429);
  assert.equal((await api.POST(post(english(99), '2.2.2.2'))).status, 200);
  for (let i = 100; redis.votes.size < 2000; i++) redis.votes.set(id(i), '');
  assert.equal((await api.POST(post(english(5000), '3.3.3.3'))).status, 503);
  assert.equal(redis.votes.size, 2000);
});

test('without a working database everything is a plain 503', async () => {
  const off = playApi({ redis: () => assert.fail('must not be called'), ready: () => false });
  const dead = playApi({ redis: async () => { throw new Error('token abc'); }, ready: () => true });
  for (const api of [off, dead]) {
    for (const res of [await api.GET(), await api.POST(post(english()))]) {
      assert.equal(res.status, 503);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.ok(!(await res.text()).includes('abc'));
    }
  }
});

test('counts wrong, not sure and clock answers', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T09:30:00Z') }); // the last moment that counts
  const { redis, api } = start();
  for (const vote of [english(1), first({ answer: null }), hindi(3, 350), hindi(4, 1070), hindi(5, null)].map((v, i) => ({ ...v, id: id(i) }))) assert.equal((await api.POST(post(vote))).status, 200);
  redis.votes.set(id(9), `2026-12-29T09:30:01.000Z ${JSON.stringify({ lang: 'en-IN', rounds: english().rounds })}`); // one second late
  const res = await api.GET(), { people, lines } = await res.json();
  assert.match(res.headers.get('cache-control'), /s-maxage=20/);
  assert.equal(people, 5);
  assert.deepEqual(lines.syrup, { broken: { n: 2, fooled: 2 }, repaired: { n: 0, fooled: 0 } });
  assert.deepEqual(lines.delivery.broken, { n: 2, fooled: 0 });
  assert.deepEqual(lines.repair.repaired, { n: 2, fooled: 2 });
  assert.deepEqual(lines.bus.broken, { n: 3, fooled: 2 });
  assert.deepEqual(lines.insulin.broken, { n: 3, fooled: 3 });
  assert.deepEqual(lines.station.repaired, { n: 3, fooled: 0 });
});
