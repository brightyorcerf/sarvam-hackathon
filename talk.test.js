import assert from 'node:assert/strict';
import { test } from 'node:test';
import { talk } from './talk.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('passes the transcript to the model and speaks its reply', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    calls.push(body instanceof FormData ? Object.fromEntries(body) : JSON.parse(body));
    if (url.endsWith('/speech-to-text')) return json({ transcript: 'question' });
    if (url.endsWith('/chat/completions')) return json({ choices: [{ message: { content: 'answer' } }] });
    return json({ audios: [Buffer.from('sound').toString('base64')] });
  });
  const result = await talk(new Blob(['x']), 'a.wav', 'te-IN');
  assert.deepEqual(calls.map((c) => c.model), ['saaras:v4', 'sarvam-105b-conversations', 'bulbul:v4-flash']);
  assert.equal(calls[1].messages[1].content, 'question');
  assert.equal(calls[2].text, 'answer');
  assert.equal(result.wav.toString(), 'sound');
});

test('stops on silence before spending credits on a reply', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => json({ transcript: '' }));
  await assert.rejects(talk(new Blob(['x']), 'a.wav', 'hi-IN'), /No speech/);
  assert.equal(mock.mock.callCount(), 1);
});

test('reports API errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => json({ error: 'no credits' }, 402));
  await assert.rejects(talk(new Blob(['x']), 'a.wav', 'hi-IN'), /402.*no credits/);
});
