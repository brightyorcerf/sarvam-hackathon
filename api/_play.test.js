import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLOSES, playApi, sortPlays } from './_play.js';

function fakeStore(now) {
  const files = [];
  return { files, lists: 0, save: async (pathname) => { files.push({ pathname, uploadedAt: new Date(now()).toISOString() }); }, async list() { this.lists++; return files; } };
}
const CLOSED = Date.parse(CLOSES), start = (now = () => 0) => { const store = fakeStore(now); return { store, api: playApi({ store, ready: () => true, now }) }; };
const post = (body, ip = '1.1.1.1', type = 'application/json') => new Request('http://x/api/play/', {
  method: 'POST', headers: { 'content-type': type, 'x-real-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body),
});

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const round = (line, version, answer, replays = 0) => ({ line, version, answer, replays });
const english = (n = 1) => ({ id: id(n), lang: 'en-IN', rounds: [round('syrup', 'broken', 510), round('flat', 'repaired', 250000, 1), round('delivery', 'broken', 30), round('repair', 'repaired', 1201)] });
const hindi = (n, bus) => ({ id: id(n), lang: 'hi-IN', rounds: [round('bus', 'broken', bus), round('course', 'repaired', 7), round('insulin', 'broken', null), round('station', 'repaired', 50)] });
// A copy of the good vote with some parts of its first round changed.
const first = (change) => { const vote = english(); Object.assign(vote.rounds[0], change); return vote; };

test('a vote is saved, and only the first one of an id counts', async () => {
  const { store, api } = start();
  const res = await api.POST(post({ ...english(), name: 'Asha' }));
  assert.deepEqual([res.status, await res.json()], [200, { saved: true }]);
  await api.POST(post(english()));
  await api.POST(post(first({ answer: 5 })));
  store.files.push({ pathname: 'play/junk', uploadedAt: '2026-12-28T00:00:00Z' });
  const { games, again } = sortPlays(store.files);
  assert.equal(again, 2);
  assert.deepEqual(games, [{ lang: 'en-IN', rounds: english().rounds }]);
  assert.ok(!/1\.1\.1\.1|Asha/.test(JSON.stringify(store.files)), 'no address or name is stored');
});

test('answers survive the trip through a file name', async () => {
  const { store, api } = start();
  const votes = [first({ answer: 2.5 }), { ...first({ answer: 9_999_999 }), id: id(2) }, hindi(3, null)];
  for (const vote of votes) await api.POST(post(vote));
  assert.deepEqual(sortPlays(store.files).games.map((g) => g.rounds), votes.map((v) => v.rounds));
});

test('only finished, possible games are saved', async () => {
  const { store, api } = start();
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
  assert.equal(store.files.length, 0);
  for (const [n, body] of [first({ answer: 0 }), first({ answer: 9_999_999 }), hindi(1, 1439), hindi(1, 0)].entries()) assert.equal((await api.POST(post({ ...body, id: id(n) }))).status, 200);
});

test('one visitor and everyone together have a limit, and counting asks the store rarely', async () => {
  let clock = 0;
  const { store, api } = start(() => clock);
  for (let i = 0; i < 30; i++) assert.equal((await api.POST(post(english(i)))).status, 200);
  assert.equal((await api.POST(post(english(99)))).status, 429);
  for (let i = 30; i < 700; i++) assert.equal((await api.POST(post(english(i), `ip${i}`))).status, 200);
  assert.equal((await api.POST(post(english(5000), '3.3.3.3'))).status, 429);
  assert.equal(store.files.length, 700);
  for (const time of [1, 1000, 299_000]) { clock = time; await api.GET(); }
  assert.equal(store.lists, 1);
  clock = 400_000; await api.GET();
  assert.equal(store.lists, 2);
});

test('without a working store everything is a plain 503', async () => {
  const off = playApi({ store: {}, ready: () => false });
  const dead = playApi({ now: () => 0, store: { save: async () => { throw new Error('token abc'); }, list: async () => { throw new Error('token abc'); } }, ready: () => true });
  for (const api of [off, dead]) {
    for (const res of [await api.GET(), await api.POST(post(english()))]) {
      assert.equal(res.status, 503);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.ok(!(await res.text()).includes('abc'));
    }
  }
});

test('when voting is over nothing is saved, and the last counts are read once a day', async () => {
  let clock = CLOSED - 60_000;
  const { store, api } = start(() => clock);
  assert.equal((await (await api.GET()).json()).open, true);
  await api.POST(post(english()));
  clock = CLOSED + 1;
  assert.equal((await api.POST(post(english(2)))).status, 410);
  assert.equal(store.files.length, 1);
  const { people, open } = await (await api.GET()).json();
  assert.deepEqual([people, open], [1, false]);
  clock += 3_600_000; await api.GET();
  assert.equal(store.lists, 2);
});

test('counts wrong, not sure and clock answers', async () => {
  const { store, api } = start(() => CLOSED); // the last moment that counts
  for (const vote of [english(1), first({ answer: null }), hindi(3, 350), hindi(4, 1070), hindi(5, null)].map((v, i) => ({ ...v, id: id(i) }))) assert.equal((await api.POST(post(vote))).status, 200);
  store.files.push({ pathname: store.files[0].pathname.replace(id(0), id(9)), uploadedAt: '2026-12-29T09:30:01.000Z' }); // one second late
  const res = await api.GET(), { people, lines } = await res.json();
  assert.match(res.headers.get('cache-control'), /s-maxage=300/);
  assert.equal(people, 5);
  assert.deepEqual(lines.syrup, { broken: { n: 2, fooled: 2 }, repaired: { n: 0, fooled: 0 } });
  assert.deepEqual(lines.delivery.broken, { n: 2, fooled: 0 });
  assert.deepEqual(lines.repair.repaired, { n: 2, fooled: 2 });
  assert.deepEqual(lines.bus.broken, { n: 3, fooled: 2 });
  assert.deepEqual(lines.insulin.broken, { n: 3, fooled: 3 });
  assert.deepEqual(lines.station.repaired, { n: 3, fooled: 0 });
});
