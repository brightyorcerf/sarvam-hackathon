import assert from 'node:assert/strict';
import test from 'node:test';
import { splitScript } from './longread.js';
import { direct, stripTags, translate } from './prepare.js';

const STORY = `The house was quiet, and the rain had stopped at last. Mina put the lamp on the table, sat down by the window and listened to the drip of the gutter, as she did on most nights before going up to bed.

"Who's there?" she asked. Nobody answered. * * *

"Run!" shouted Dr. Rao. "Run now! Do not look back!"

Then it was over. She laughed until she cried.`;
// Numbered as the model sees them: 1 The house, 2 Mina, 3 "Who's there?" she asked., 4 Nobody, 5 "Run!" shouted Dr.,
// 6 Rao., 7 "Run now!, 8 Do not look back!", 9 Then, 10 She laughed

const words = (text) => text.split(/\s+/).filter(Boolean).join(' ');
const take = (start, extra) => ({ start, happens: '', feeling: 'none', sound: 'none', words: '', from: 0, to: 0, ...extra });
const plan = (...takes) => JSON.stringify({ takes });

function stub(t, ...replies) {
  const sent = [];
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    sent.push(JSON.parse(body));
    const reply = replies[Math.min(sent.length, replies.length) - 1];
    if (reply instanceof Response) return reply;
    return Response.json(typeof reply === 'function' ? { translated_text: reply(sent.at(-1).input) } : { choices: [{ message: { content: reply } }] });
  });
  return sent;
}

test('builds pieces from the original sentences, with tags opened, closed and carried on', async (t) => {
  const sent = stub(t, plan(
    take(1),
    take(3, { feeling: 'fear', words: "Who's there she", from: 3, to: 5 }),
    take(5),
    take(9, { feeling: 'happy', sound: 'LAUGH', words: 'She laughed until', from: 10, to: 10 }),
  ));
  const pieces = await direct(STORY);
  assert.equal(sent.length, 1);
  assert.deepEqual(pieces.map((p) => p.slice(0, 20)), ['The house was quiet, ', '<fear>"Who\'s there?"', '<fear>"Run!" shouted', 'Then it was over. <h'].map((p) => p.slice(0, 20)));
  assert.match(pieces[2], /shouted Dr\.<\/fear> Rao\./);
  assert.match(pieces[3], /over\. <happy>\[LAUGH\] She laughed until she cried\.$/);
  assert.equal(words(stripTags(pieces.join(' '))), words(STORY));
});

test('never changes a word, whatever the model asks for', async (t) => {
  const tags = ['happy', 'whisper', 'none', 'yawn', 'LAUGH', null];
  const script = `${STORY}\n\n${'वह घर गया। फिर सो गया। '.repeat(30)}\n\n${'word '.repeat(150)}end.`;
  const count = 100;
  for (let round = 0; round < 50; round++) {
    const pick = (n) => Math.floor(Math.random() * n);
    const takes = Array.from({ length: count }, (_, i) => i + 1).filter(() => pick(3)).map((start) => {
      const from = pick(count + 20) - 5;
      return take(start, { feeling: tags[pick(6)], sound: ['SIGH', 'YAWN', 'none'][pick(3)], words: ['वह', 'फिर', 'word', 'the'][pick(4)], from, to: from + pick(6) - 1 });
    });
    t.mock.restoreAll();
    stub(t, plan(...takes));
    const pieces = await direct(script);
    assert.ok(pieces.every((p) => p && p.length <= 500), 'too long');
    assert.ok(!/yawn/i.test(pieces.join()), 'unknown tag');
    assert.equal(words(stripTags(pieces.join(' '))), words(script));
  }
});

test('drops tags that are unknown, out of range or on the wrong sentence', async (t) => {
  stub(t, plan(
    take(1, { feeling: 'yawn', words: 'The house was', from: 1, to: 1 }),
    take(3, { feeling: 'fear', words: 'Nobody answered', from: 99, to: 99 }),
    take(5, { feeling: 'shout', words: 'Run now', from: 4, to: 4 }),
    take(77),
  ));
  assert.equal((await direct(STORY)).join().match(/<|\[/), null);
});

test('does not cut inside speech or leave calm scraps alone', async (t) => {
  stub(t, plan(take(1), take(4), take(8), take(9), take(10)));
  const pieces = await direct(STORY);
  assert.ok(pieces.every((p) => p.split('"').length % 2 === 1));
  assert.ok(!pieces.includes('Then it was over.'));
});

test('a take that is too long is cut between sentences and keeps its feeling', async (t) => {
  const script = 'She ran and ran in the dark. '.repeat(30).trim();
  stub(t, plan(take(1, { feeling: 'fear', words: 'She ran and', from: 1, to: 30 }), take(29)));
  const pieces = await direct(script);
  assert.ok(pieces.length > 2 && pieces.every((p) => p.length <= 500 && p.startsWith('<fear>She') && p.endsWith('.')));
});

test('asks twice, then falls back to the plain split', async (t) => {
  const long = STORY.repeat(3);
  for (const bad of ['', null, '{"takes": [{"start": 1', '{}', plan(take(1)), plan(take(1), take(5), take(3), take(4))]) {
    t.mock.restoreAll();
    const sent = stub(t, bad);
    assert.deepEqual(await direct(long), splitScript(long));
    assert.equal(sent.length, 2);
  }
});

test('keeps the good start of a reply that loops until it is cut off', async (t) => {
  const looping = plan(take(1), take(5, { feeling: 'shout', words: 'Run', from: 5, to: 8 }), take(9), take(3), take(4)).slice(0, -20);
  const sent = stub(t, looping);
  assert.deepEqual((await direct(STORY)).map((p) => p.slice(0, 9)), ['The house', '<shout>"R', 'Then it w']);
  assert.equal(sent.length, 1);
});

test('stops at once when the credits run out', async (t) => {
  for (const [body, status] of [['no credits', 402], ['insufficient_quota_error', 429]]) {
    t.mock.restoreAll();
    const sent = stub(t, new Response(body, { status }));
    await assert.rejects(direct(STORY), new RegExp(status));
    assert.equal(sent.length, 1);
  }
});

test('can split without tags', async (t) => {
  stub(t, plan(take(1), take(5, { feeling: 'shout', words: 'Run', from: 5, to: 5 })));
  assert.equal(stripTags((await direct(STORY, { tags: false })).join()).length, (await direct(STORY, { tags: false })).join().length);
});

test('translates in order within the limit, keeps paragraphs and never sends tags', async (t) => {
  const sent = stub(t, (input) => input.toUpperCase());
  const script = `<fear>Who is it?</fear> [SIGH] ${'The sea was calm that day. '.repeat(100)}\n\n${'Nobody spoke at all. '.repeat(100)}`.trim();
  const result = await translate(script, 'en-IN', 'hi-IN');
  assert.ok(sent.length > 2 && sent.every((b) => b.input.length <= 2000 && b.input.endsWith('.') && !/[<[]/.test(b.input)));
  assert.deepEqual([sent[0].model, sent[0].source_language_code, sent[0].target_language_code], ['sarvam-translate:v1', 'en-IN', 'hi-IN']);
  assert.equal(result.replace(/ +\n/g, '\n'), stripTags(script).toUpperCase().replace(/ +\n/g, '\n'));
});

test('refuses an empty translation', async (t) => {
  stub(t, () => '');
  await assert.rejects(translate('Hello.', 'en-IN', 'hi-IN'), /returned nothing/);
});

test('waits and tries again when the API is busy', async (t) => {
  const sent = stub(t, new Response('slow down', { status: 429 }), (input) => input);
  assert.equal(await translate('Hello.', 'en-IN', 'hi-IN'), 'Hello.');
  assert.equal(sent.length, 2);
});
