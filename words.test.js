import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { writeWav } from './longread.js';
import { checkWords, compareWords, cutAtQuiet, toWords } from './words.js';

const RATE = 8000;
const say = (text, language = 'en-IN') => toWords(text, language).join(' ');
const diff = (text, heard, language = 'en-IN') => {
  const { missed, added, changed } = compareWords(text, heard, language);
  return { missed, added, changed };
};
const SAME = { missed: [], added: [], changed: [] };

test('finds skipped, extra and swapped words', () => {
  assert.deepEqual(diff('The fox did not run home', 'the fox did run home'), { ...SAME, missed: ['not'] });
  assert.deepEqual(diff('the most sweet society', 'the most sweet most sweet society').added.sort(), ['most', 'sweet']);
  assert.deepEqual(diff('the fox ran', 'The rabbit ran.'), { ...SAME, changed: [['fox', 'rabbit']] });
  assert.equal(compareWords('one two three four', 'one three five', 'en-IN').wrong, 0.5);
  assert.equal(compareWords('one two', '', 'en-IN').wrong, 1);
});

test('does not count writing style as a mistake', () => {
  assert.deepEqual(diff('<whisper>To-day, I don’t “travel” [LAUGH] by rail-road', "Today I don't travel by railroad"), SAME);
  assert.deepEqual(diff('The colour was grey; the theatre realised it', 'the color was gray the theater realized it'), SAME);
  assert.deepEqual(diff("I'm sure I didn’t, can't and won't", 'I am sure I did not, cannot and will not'), SAME);
  assert.deepEqual(diff('whippoorwill', 'whip-poor-will'), SAME);
  assert.deepEqual(diff('our boat', 'or boat').changed, [['our', 'or']]);
});

test('reads numbers the way they are spoken', () => {
  assert.equal(say('In 1845 and 1905 and 2006'), 'in eighteen forty five and nineteen oh five and two thousand six');
  assert.equal(say('₹1,250.50, 5% of 1,00,000'), 'one thousand two hundred fifty point five zero rupees five percent of one hundred thousand');
  assert.equal(say('the 21st, 20th and 3rd'), 'the twenty first twentieth and third');
  assert.deepEqual(diff('105 men', 'one hundred and five men'), SAME);
});

test('compares Hindi fairly', () => {
  assert.deepEqual(diff('ज़रूर, माँ घर गई।', 'जरूर मां घर गई', 'hi-IN'), SAME);
  assert.deepEqual(diff('\u095bरूर १२', 'ज\u093cरूर 12', 'hi-IN'), SAME); // two ways to store the same letter
  assert.deepEqual(diff('आनन्द जङ्गल कन्यायें गडरिये जगत् सूर्य्य', 'आनंद जंगल कन्याएं गडरिए जगत सूर्य', 'hi-IN'), SAME);
  assert.deepEqual(diff('वह घर नहीं गया।', 'वह घर गया।', 'hi-IN'), { ...SAME, missed: ['नहीं'] });
});

test('cuts long audio in the pause and loses nothing', () => {
  const samples = Float32Array.from({ length: RATE * 40 }, (_, i) => (i > RATE * 22 && i < RATE * 22.5 ? 0 : 0.3 * Math.sin(i / 5)));
  const parts = cutAtQuiet({ rate: RATE, samples });
  assert.equal(parts.length, 2);
  assert.ok(parts[0].length > RATE * 22 && parts[0].length < RATE * 22.5);
  assert.equal(parts[0].length + parts[1].length, samples.length);
});

test('joins the parts of a long clip, retries when busy and stops when credits run out', async (t) => {
  const replies = [[429, { error: { code: 'rate_limit_exceeded_error' } }], [200, { transcript: 'The sea' }], [200, { transcript: 'was calm.' }]];
  const forms = [];
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    forms.push(body);
    const [status, json] = replies.shift();
    return new Response(JSON.stringify(json), { status });
  });
  const wav = writeWav([new Float32Array(RATE * 40)], RATE);
  const result = await checkWords(wav, 'The sea was calm.', 'en-IN');
  assert.equal(result.heard, 'The sea was calm.');
  assert.equal(result.wrong, 0);
  assert.equal(forms.length, 3);
  assert.equal(forms[0].get('mode'), 'verbatim');

  replies.push([429, { error: { code: 'insufficient_quota_error' } }]);
  await assert.rejects(checkWords(wav, 'x', 'en-IN'), /insufficient_quota/);
  assert.equal(forms.length, 4);
});

test('the command skips clips that are already checked', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'words-'));
  try {
    const report = join(dir, 'report.json'), stub = join(dir, 'stub.mjs');
    await writeFile(stub, "globalThis.fetch = async () => Response.json({ transcript: 'hello there' });");
    await writeFile(join(dir, 'a.wav'), writeWav([new Float32Array(RATE)], RATE));
    const done = { heard: 'kept', missed: [], added: [], changed: [], wrong: 0 };
    await writeFile(report, JSON.stringify({ language: 'en-IN', clips: [{ text: 'x', file: 'none.wav', words: done }, { text: 'hello', file: 'a.wav' }] }));
    await promisify(execFile)(process.execPath, ['--import', `data:text/javascript,import ${JSON.stringify(new URL(`file:///${stub.replaceAll('\\', '/')}`).href)}`,
      fileURLToPath(new URL('./words.js', import.meta.url)), report], { env: { ...process.env, SARVAM_API_KEY: 'fake' } });
    const { clips } = JSON.parse(await readFile(report, 'utf8'));
    assert.deepEqual(clips[0].words, done);
    assert.deepEqual(clips[1].words.added, ['there']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
