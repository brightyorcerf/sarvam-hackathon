import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanSecret, readSecret, secretApi } from './_secret.js';
import { voteApi } from './_vote.js';

// Just enough Redis for these handlers.
function fakeRedis() {
  const counts = {}, votes = new Map();
  const run = ([name, key, field, value]) => ({
    INCR: () => (counts[key] = (counts[key] ?? 0) + 1),
    EXPIRE: () => 1,
    HLEN: () => votes.size,
    HSETNX: () => (votes.has(field) ? 0 : (votes.set(field, value), 1)),
    HGET: () => votes.get(field) ?? null,
  })[name]();
  return Object.assign(async (commands) => commands.map(run), { counts, votes });
}
const post = (body, ip = '1.1.1.1', type = 'application/json') => new Request('http://x/api', {
  method: 'POST', headers: { 'content-type': type, 'x-real-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body),
});

const line = (n, last = '2') => `CUT1 ${String(n).padStart(32, '0')} 3 aaaaaaaa:12 bbbbbbbb:21 cccccccc:10 dddddddd:22 eeeeeeee:1${last}`;

test('a vote is saved once, and sending it again is fine', async () => {
  const redis = fakeRedis(), api = voteApi({ redis, ready: () => true });
  assert.equal((await api.POST(post({ vote: line(1) }))).status, 200);
  assert.equal((await api.POST(post({ vote: line(1) }))).status, 200);
  assert.equal((await api.POST(post({ vote: line(1, '1') }))).status, 409);
  assert.equal(redis.votes.size, 1);
  assert.match([...redis.votes.values()][0], /^\d{4}-\S+Z CUT1 .*:12$/);
  assert.ok(!JSON.stringify([...redis.votes, redis.counts]).includes('1.1.1.1'), 'no address is stored');
});

test('bad votes, floods and a dead database are turned away', async () => {
  const redis = fakeRedis(), api = voteApi({ redis, ready: () => true });
  for (const body of [{}, { vote: 5 }, { vote: `${line(1)} and more` }, { vote: line(1).slice(0, -5) }, { vote: line(1), junk: 'x'.repeat(3000) }, 'not json', 'null']) {
    assert.equal((await api.POST(post(body))).status, 400);
  }
  assert.equal((await api.POST(post({ vote: line(1) }, '1.1.1.1', 'text/plain'))).status, 400);
  for (let i = 0; i < 30; i++) assert.equal((await api.POST(post({ vote: line(i) }))).status, 200);
  assert.equal((await api.POST(post({ vote: line(99) }))).status, 429);
  assert.equal((await api.POST(post({ vote: line(99) }, '2.2.2.2'))).status, 200);
  const dead = voteApi({ redis: async () => { throw new Error('token abc'); }, ready: () => true });
  const res = await dead.POST(post({ vote: line(1) }));
  assert.equal(res.status, 503);
  assert.ok(!(await res.text()).includes('abc'));
  assert.equal((await dead.GET(post({}))).status, 503);
  assert.deepEqual(await (await api.GET(post({}))).json(), { set: 1 });
});

test('typed secrets are cleaned and limited', () => {
  assert.equal(cleanSecret('  I ate\n the   ladoo '), 'I ate the ladoo');
  assert.equal(cleanSecret('मैंने पिया 🥛'), 'मैंने पिया 🥛');
  for (const bad of ['', '   ', '!!!', 'x'.repeat(121), '<shout>hi', '[LAUGH] hi', 'a\u202eb', 'a\u0000b', null, 5, { a: 1 }]) assert.equal(cleanSecret(bad), null);
  assert.equal(cleanSecret('x'.repeat(120)).length, 120);
});

test('the text model is not trusted', () => {
  const good = { allowed: true, hindi: 'मैंने पिया।', roman: 'Maine piya.', english: 'I drank it.' };
  assert.equal(readSecret(JSON.stringify(good)).roman, 'Maine piya.');
  assert.deepEqual(readSecret(JSON.stringify({ ...good, allowed: false })), { refused: true });
  for (const bad of ['oops', 'null', '{}', ...[{ hindi: '<shout>मैं' }, { hindi: 'I drank' }, { hindi: 'मैं'.repeat(100) }, { allowed: 'yes' }, { english: 5 }].map((x) => JSON.stringify({ ...good, ...x }))]) assert.equal(readSecret(bad), null);
});

const ON = { SECRETS_ON: '1', SARVAM_API_KEY: 'k', TTS_MODEL: 'new' };
const THOUGHT = { allowed: true, hindi: 'मैंने पिया।', roman: 'Maine piya.', english: 'I drank it.' };
function stage({ env = ON, thought = THOUGHT, broken = {}, redis = fakeRedis(), ok = true } = {}) {
  const calls = [];
  const sarvam = async (path, body) => {
    calls.push({ path, body });
    if (path.includes('chat')) return { choices: [{ message: { content: JSON.stringify(thought) } }] };
    if (broken[body.model]) throw new Error(`Sarvam ${path} returned ${broken[body.model]}: {"secret detail": "k"}`);
    return { audios: [Buffer.from('wav!').toString('base64')] };
  };
  const api = secretApi({
    cast: { dadi: { speaker: 'd', pitch: -0.15 } }, lines: [{ id: 'l3', who: 'dadi', hindi: 'बेटा।' }],
    findCut: async () => (ok ? { cut: 1.5, end: 3, ok } : { cut: null, end: 3, ok }), sarvam, redis, hasRedis: () => true, env,
  });
  return { api, calls };
}
const ASK = { lineId: 'l3', who: 'dadi', secret: 'I drank it' };

test('a secret becomes speech with the line after it', async () => {
  const { api, calls } = stage();
  assert.equal((await api.GET()).status, 200);
  const res = await api.POST(post(ASK));
  const { allowed, ...secret } = THOUGHT;
  assert.deepEqual(await res.json(), { wav: Buffer.from('wav!').toString('base64'), cut: 1.5, end: 3, secret });
  assert.deepEqual(calls[1].body, { model: 'new', text: 'मैंने पिया।\n\nबेटा।', language_code: 'hi-IN', output_audio_codec: 'wav', speaker: 'd', pitch: -0.15 });
});

test('the backup voice steps in only when the first model is refused', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const status of [400, 401, 403, 404]) {
    const { api, calls } = stage({ broken: { new: status } });
    assert.equal((await api.POST(post(ASK))).status, 200);
    assert.deepEqual([calls.at(-1).body.model, calls.at(-1).body.speaker], ['bulbul:v4-flash', 'd']);
  }
  const { api, calls } = stage({ broken: { new: 402 } });
  const res = await api.POST(post(ASK));
  assert.equal(res.status, 502);
  assert.equal(calls.length, 2);
  assert.ok(!/detail|402|new/.test(await res.text()));
  assert.ok(!/detail/.test(JSON.stringify(console.error.mock.calls.map((c) => c.arguments))));
});

test('nothing is spent when it is off, refused, over a limit or not counted', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const env of [{ ...ON, SECRETS_ON: '0' }, { ...ON, SECRETS_ON: undefined }, { ...ON, SARVAM_API_KEY: '' }]) {
    const { api, calls } = stage({ env });
    assert.deepEqual([(await api.GET()).status, (await api.POST(post(ASK))).status, calls.length], [503, 503, 0]);
  }
  for (const body of [{ ...ASK, who: 'papa' }, { ...ASK, lineId: '__proto__' }, { ...ASK, secret: '<b>' }, 'null']) {
    const { api, calls } = stage();
    assert.deepEqual([(await api.POST(post(body))).status, calls.length], [400, 0]);
  }
  const no = stage({ thought: { allowed: false, hindi: '', roman: '', english: '' } });
  assert.deepEqual([(await no.api.POST(post(ASK))).status, no.calls.length], [422, 1]);
  assert.equal((await stage({ ok: false }).api.POST(post(ASK))).status, 502);

  const redis = fakeRedis(), day = stage({ redis, env: { ...ON, SECRETS_PER_DAY: '9' } }), other = stage({ redis, env: { ...ON, SECRETS_PER_DAY: '9' } });
  for (let i = 0; i < 8; i++) assert.equal((await day.api.POST(post(ASK))).status, 200);
  assert.equal((await day.api.POST(post(ASK))).status, 429, 'one visitor');
  assert.equal((await other.api.POST(post(ASK, '2.2.2.2'))).status, 200);
  assert.equal((await other.api.POST(post(ASK, '3.3.3.3'))).status, 429, 'everyone, on another instance');
  const zero = stage({ env: { ...ON, SECRETS_PER_DAY: '0' } });
  assert.deepEqual([(await zero.api.POST(post(ASK))).status, zero.calls.length], [429, 0]);
  const dead = stage({ redis: async () => { throw new Error('down'); } });
  assert.deepEqual([(await dead.api.POST(post(ASK))).status, dead.calls.length], [502, 0]);
});
