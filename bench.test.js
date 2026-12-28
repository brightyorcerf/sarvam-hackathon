import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, beforeEach, test } from 'node:test';
import { compare, headline, judge, main, pile, plantedScore, score, together } from './bench.js';
import { writeWav } from './longread.js';

const MODEL = 'made-up-model', GROUPS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const facts = [{ key: 'amount', label: '1', type: 'number', value: 1 }];
// 42 invented lines, so that 40 go first and 2 stay behind.
const lines = Array.from({ length: 42 }, (_, i) => ({ id: `${GROUPS[i % 8]}-${String(i + 1).padStart(2, '0')}`, group: GROUPS[i % 8], area: i % 2 ? 'other' : 'medicine', harm: 'low', lang: 'en-IN', speaker: 'someone', typed: `typed ${i + 1}`, spelled: `spelled ${i + 1}`, facts }));
const mend = (text) => ({ text: /^typed [1-3]$/.test(text) ? text.replace('typed', 'mended') : text, changes: [] });
const checkFacts = (line, heard) => line.facts.map((f) => ({ key: f.key, label: f.label, ok: heard.some((h) => h.includes('good')) ? true : heard.some((h) => h.includes('bad')) ? false : null, heard: heard[0] }));
const tools = { checkFacts, mend };

const home = process.cwd(), realFetch = globalThis.fetch, realLog = console.log, realTable = console.table;
let dir, sent, printed, answer, says;
const wavOf = (n) => writeWav([Float32Array.from({ length: 800 + n }, (_, i) => Math.sin(i / 5) / 2)], 8000).toString('base64'); // the length says which clip it is
const reply = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'bench-'));
  process.chdir(dir);
  await mkdir('out/hunt', { recursive: true });
  await mkdir('bench');
  await writeFile('bench/lines.json', JSON.stringify(lines));
  await writeFile('bench/RULES.md', `# Rules\n\n## If credits run short\n\n${lines.slice(0, 40).map((l) => l.id).join(', ')}\n\n## Next\n`);
  Object.assign(process.env, { SARVAM_API_KEY: 'fake', TTS_MODEL: MODEL, PUBLIC_MODEL: 'other-model' });
  sent = []; printed = []; answer = () => null; says = () => 'good';
  const made = [];
  globalThis.fetch = async (url, options) => { // no test may reach the network
    const speech = String(url).endsWith('/text-to-speech'), clip = speech ? null : made[(options.body.get('file').size - 44) / 2 - 800];
    sent.push(speech ? { speech, text: JSON.parse(options.body).text } : { speech, ...clip });
    const other = answer(sent.at(-1), sent.length);
    if (other) return other;
    if (!speech) return reply({ transcript: says(clip.text, options.body.get('mode'), clip.take) });
    const { text } = sent.at(-1);
    made.push({ text, take: made.filter((m) => m.text === text).length + 1 });
    return reply({ audios: [wavOf(made.length - 1)], request_id: `r${made.length}` });
  };
  console.log = (line) => printed.push(line);
  console.table = () => {};
});
afterEach(async () => { console.log = realLog; console.table = realTable; process.chdir(home); await rm(dir, { recursive: true, force: true }); });
after(() => { globalThis.fetch = realFetch; });
const speeches = () => sent.filter((s) => s.speech).length;

test('without --spend nothing is sent and the cost is printed', async () => {
  assert.equal(await main(['typed', '--first40'], tools), 0);
  assert.equal(sent.length, 0);
  assert.match(printed[0], /80 clips, \d+ characters, 80 speech and 80 listening requests, 160 in all/);
  await assert.rejects(main(['typed', '--spend', 'lots'], tools), /Usage/);
});

test('stops at the limit, the 40 lines go first, and carrying on pays for nothing twice', async () => {
  assert.equal(await main(['typed', '--spend', '7'], tools), 1);
  assert.equal(sent.length, 7);
  assert.equal(await main(['typed', '--spend', '1000'], tools), 0);
  assert.equal(speeches(), 84);
  assert.equal(sent.length, 168);
  assert.deepEqual(sent.filter((s) => s.speech).slice(-4).map((s) => s.text), ['typed 41', 'typed 41', 'typed 42', 'typed 42']);
  assert.equal(await main(['typed', '--spend', '1000'], tools), 0);
  assert.equal(sent.length, 168);
});

test('the caps of hunt.js hold for this script too', async () => {
  await writeFile('out/hunt/requests.log', 'words x\n'.repeat(450) + 'acting x\n'.repeat(450) + 'late x\n'.repeat(450) + 'more x\n'.repeat(148));
  assert.equal(await main(['typed', '--spend', '1000'], tools), 1);
  assert.equal(speeches(), 2);
  assert.match(printed.join('\n'), /Room left: 2 speech/);
  assert.match(printed.join('\n'), /budget in hunt.js is used up/);
});

for (const [name, body, status] of [['402', 'pay', 402], ['429 insufficient_quota', '{"error":{"code":"insufficient_quota"}}', 429]]) {
  test(`stops at once on ${name} and carries on later`, { timeout: 20_000 }, async () => {
    answer = (_, n) => (n === 5 ? reply(body, status) : null);
    assert.equal(await main(['typed', '--spend', '1000'], tools), 1);
    assert.equal(sent.length, 5);
    assert.match(printed.join('\n'), /out of credits/);
    assert.deepEqual((await readdir('out/lines')).filter((f) => f === 'lock'), []);
    assert.equal(await main(['typed', '--spend', '1000'], tools), 0);
    assert.equal(sent.length, 169); // 168 and the refused one
  });
}

test('a request is sent four times at most, then its line is left out and named', async () => {
  answer = ({ speech, text }) => (speech && text === 'typed 1' ? reply('no', 400) : null);
  for (let i = 0; i < 6; i++) await main(['typed', '--first40', '--spend', '1000'], tools);
  // Both recordings of the line fail in a row, which stops the run, so each run sends one try of each.
  assert.equal(sent.filter((s) => s.text === 'typed 1').length, 8);
  await main(['spelled', '--first40', '--spend', '1000'], tools);
  await main(['mended', '--first40', '--spend', '1000'], tools);
  await main(['report', '--first40'], tools);
  assert.match(printed.join('\n'), /0 of 39 lines[^]*Left out \(1\): one-01 \(a request kept failing\)/);
});

test('the whole loop: record, check, sheet, listen, report', async () => {
  // 1 is wrong and the fixer repairs it, 2 is right and the fixer breaks one recording, 4 is one mishearing.
  says = (text, mode, take) => (text === 'typed 1' || (text === 'typed 4' && mode === 'verbatim') || (text === 'mended 2' && take === 1) ? 'bad' : 'good');
  for (const stage of ['typed', 'spelled', 'mended']) assert.equal(await main([stage, '--first40', '--spend', '1000'], tools), 0);
  assert.equal(await main(['sheet', '--first40'], tools), 1, 'no sheet before the check');
  const before = sent.length;
  await main(['check', '--first40'], tools);
  assert.equal(sent.length, before, 'check does not spend without the flag');
  await main(['check', '--first40', '--spend', '1000'], tools);
  assert.equal(speeches(), 40 * 4 + 3 * 2);
  assert.equal(sent.length - before, 5);
  await main(['report', '--first40'], tools);
  assert.ok(printed.includes('1 of 40 lines changed meaning with no warning. 1 were right when spelled out. Our fixer repaired 1 and broke 1.'));
  const saved = await readFile('out/lines/new-results.json', 'utf8');
  assert.ok(!saved.includes(MODEL) && !saved.includes('.wav'));

  assert.equal(await main(['sheet', '--first40'], tools), 0);
  const page = await readFile('out/lines/new-listener-1.html', 'utf8');
  for (const word of ['mended', 'spelled 1', 'wrong"', 'code"']) assert.ok(!page.includes(word), word);
  const { results } = JSON.parse(saved), typed = results[0].recordings.filter((r) => r.variant === 'typed');
  await writeFile('a.json', JSON.stringify({ [typed[0].request_id]: { amount: true } }));
  await writeFile('b.json', JSON.stringify({ [typed[0].request_id]: { amount: false } }));
  await main(['report', '--first40', '--ears', 'a.json'], tools);
  assert.match(printed.join('\n'), /Unsteady, one right and one wrong \(1\): one-01/, 'the listener wins');
  await main(['report', '--first40', '--ears', 'a.json', '--ears', 'b.json'], tools);
  assert.match(printed.join('\n'), /0 of 39 lines[^]*one-01 \(unsure typed\)[^]*disagreed on 1/, 'two listeners who disagree leave the line out');
});

test('the public voice gets one recording of each version, its own table and another model', async () => {
  assert.equal(await main(['public', '--first40', '--spend', '1000'], tools), 0);
  assert.equal(speeches(), 80);
  await main(['report', '--run', 'public', '--first40'], tools);
  assert.match(printed.join('\n'), /Public voice, one recording of each: 0 of 40/);
  process.env.PUBLIC_MODEL = MODEL;
  await assert.rejects(main(['public', '--spend', '9'], tools), /another model|same model/);
});

test('two models never mix in one run, and errors do not show the name', async () => {
  answer = () => reply(`${MODEL} is not enabled`, 400);
  await main(['typed', '--spend', '9'], tools);
  assert.ok(!printed.join('\n').includes(MODEL));
  await assert.rejects(main(['typed', '--spend', '9', '--model', 'next-model'], tools), /another model/);
});

const part = (state, extra) => ({ state, tries: 2, lost: {}, warnings: [], ...extra });
test('scores by RULES.md', () => {
  const [right, wrong, unsteady, unsure] = ['right', 'wrong', 'unsteady', 'unsure'].map((s) => part(s));
  const s = score([
    { id: 'a', typed: wrong, spelled: right, mended: right },
    { id: 'b', typed: wrong, spelled: unsteady, mended: unsteady },
    { id: 'c', typed: unsteady, spelled: right, mended: right },
    { id: 'd', typed: right, spelled: right, mended: unsteady },
    { id: 'e', typed: part('wrong', { warnings: ['w'] }), spelled: right, mended: null },
    { id: 'f', typed: wrong, spelled: right, mended: unsure },
    { id: 'g', typed: wrong, spelled: right, mended: right },
  ], { g: 'our mistake' });
  assert.equal(headline(s), '2 of 5 lines changed meaning with no warning. 1 were right when spelled out. Our fixer repaired 1 and broke 1.');
  assert.deepEqual([s.unsteady, s.warned, s.leftOut], [['c'], ['e'], [{ id: 'f', why: 'unsure mended' }, { id: 'g', why: 'our mistake' }]]);
});

test('one mishearing, silence and no transcript are never called wrong', () => {
  const state = (heard) => judge(lines[0], heard, checkFacts).state;
  assert.deepEqual([{ verbatim: 'bad' }, { verbatim: 'bad', transcribe: 'bad' }, { verbatim: 'bad', transcribe: 'good' }, { verbatim: '', transcribe: ' ' }, {}].map(state), ['unsure', 'wrong', 'right', 'unsure', 'missing']);
  assert.equal(together([{ state: 'wrong', facts: [] }, { state: 'right', facts: [] }]).state, 'unsteady');
  assert.throws(() => judge(lines[0], { verbatim: 'x' }, () => []), /skipped a fact/);
});

test('compare fails on a worse medicine or money line and when it cannot tell', async () => {
  const row = (id, area, state, lost = {}) => ({ id, area, text: id, expected: [], typed: part(state, { lost }) });
  const old = [row('a', 'medicine', 'unsteady', { x: 1 }), row('b', 'money', 'right'), row('c', 'other', 'right')];
  const exit = async (now) => { await writeFile('old', JSON.stringify({ results: old })); await writeFile('now', JSON.stringify({ results: now })); return main(['compare', 'old', 'now'], tools); };
  assert.equal(await exit(old), 0);
  assert.equal(await exit([row('a', 'medicine', 'right'), old[1], row('c', 'other', 'wrong', { x: 2 })]), 0);
  assert.equal(await exit([row('a', 'medicine', 'wrong', { x: 2 }), old[1], old[2]]), 1);
  assert.equal(await exit([old[0], row('b', 'money', 'unsure'), old[2]]), 2);
  assert.equal(await exit([old[0], old[2]]), 2);
  assert.throws(() => compare([old[2]], old), /no medicine or money/);
});

test('the pile has every failure, the typed and fixed careful lines and 30 passes', () => {
  const make = (n, code, area, variant) => Array.from({ length: n }, (_, i) => ({ key: `${code}${area}${variant}${i}`, code, line: { area }, variant }));
  const all = [...make(5, 'wrong', 'other', 'typed'), ...make(6, 'right', 'money', 'mended'), ...make(50, 'right', 'money', 'spelled'), ...make(50, 'right', 'other', 'typed')];
  const first = pile(all), second = pile(all, true);
  assert.equal(first.length, 5 + 6 + 30);
  assert.equal(second.length, 40);
  assert.equal(second.filter((r) => r.code === 'wrong').length, 5);
  assert.ok(second.every((r) => first.includes(r)));
});

test('planted.json holds 30 mistakes and right clips, and the score counts misses and false alarms', async () => {
  const { cases, needClip } = JSON.parse(await readFile(new URL('./bench/planted.json', import.meta.url), 'utf8'));
  assert.equal(cases.filter((c) => c.wrong.length).length, 30);
  assert.ok(cases.filter((c) => !c.wrong.length).length >= 20 && needClip.length <= 5);
  assert.equal(new Set([...cases, ...needClip].map((c) => c.id)).size, cases.length + needClip.length);
  for (const c of [...cases, ...needClip]) assert.ok(c.wrong.every((k) => c.facts.some((f) => f.key === k)) && (c.speak || c.heard.length));
  const blind = plantedScore(cases, (c) => c.facts.map((f) => ({ key: f.key, ok: true }))), harsh = plantedScore(cases, (c) => c.facts.map((f) => ({ key: f.key, ok: false })));
  assert.deepEqual([blind.caught, blind.missed.length, blind.flagged.length], [0, 30, 0]);
  assert.equal(harsh.caught, 30);
  assert.ok(harsh.flagged.length >= harsh.right);
});
