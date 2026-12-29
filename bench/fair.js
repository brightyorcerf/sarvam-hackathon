// Records the 13 lines the new voice got wrong on Sarvam's two public voices, with the text clean-up switch (enable_preprocessing) on and off.
// Usage: node --env-file=.env bench/fair.js [how many lines]   Clips are cached, so a rerun only pays for new ones. Any error stops the run.
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { judge } from './bench.js';
import { checkFacts } from '../lib/facts.js';
import { mayAsk } from '../hunt/hunt.js';
import { readWav } from '../lib/longread.js';
import { sarvam } from '../lib/talk.js';
import { transcribe } from '../lib/words.js';

const DIR = 'out/fair', BOOK = `${DIR}/clips.json`, LEDGER = 'out/hunt/requests.log', MOST = 45, LISTENS = 2;
export const SETTINGS = {
  'v4-flash-on': { model: 'bulbul:v4-flash', enable_preprocessing: true },
  'v3-off': { model: 'bulbul:v3', enable_preprocessing: false },
  'v3-on': { model: 'bulbul:v3', enable_preprocessing: true },
};
// bulbul:v3 has its own speakers: the same name where it exists, else the one its docs recommend for the language.
const V3 = { ishita_en_customer: 'ishita', aparna_en_companion: 'ishita', neha_en_customer: 'neha', aarti_hi_customer: 'priya', ritu_hi_banking: 'ritu', mohit_hi_conversational: 'mohit', roopa_hi_narration: 'roopa' };
// On these two our listener overruled the code: "रु" and "एल" are not the full word. Without that word, a "right" from the code stays open.
const FULL_WORD = { 'short-06': /र[ुू]प/, 'unit-06': /लीटर/ };

export const mayBuy = (log) => log.split('\n').filter((r) => r.startsWith('fair ')).length < MOST && mayAsk(log, 'fair');

export const requestFor = (line, setting) => ({
  ...SETTINGS[setting], text: line.typed, language_code: line.lang, speaker: SETTINGS[setting].model === 'bulbul:v3' ? V3[line.speaker] : line.speaker,
  temperature: 0.01, output_audio_codec: 'wav',
});

export function verdict(line, heard) {
  const { state, again, facts, heard: transcripts } = judge(line, heard, checkFacts);
  const open = state === 'right' && FULL_WORD[line.id]?.test(heard.verbatim) === false;
  return { state: open ? 'unsure' : state, again, facts: open ? facts.map((f) => ({ ...f, ok: null })) : facts, heard: transcripts };
}

export const tally = (clips) => Object.fromEntries(Object.keys(SETTINGS).map((s) => [s, Object.fromEntries(['right', 'wrong', 'unsure'].map((v) => [v, clips.filter((c) => c.setting === s && c.state === v).map((c) => c.line)]))]));

const json = async (path, otherwise) => JSON.parse(await readFile(path, 'utf8').catch((error) => { if (error.code !== 'ENOENT' || !otherwise) throw error; return otherwise; }));
const save = async (path, value) => { await writeFile(`${path}.part`, JSON.stringify(value, null, 1)); await rename(`${path}.part`, path); };

async function main(most = Infinity) {
  await mkdir(DIR, { recursive: true });
  const all = await json('bench/lines.json'), lines = (await json('bench/results/new-voice.json')).score.wrong.map((id) => all.find((l) => l.id === id));
  const book = await json(BOOK, '{}'), clips = [], real = globalThis.fetch;
  let now; // the clip being worked on
  // Every request passes here, retries inside the helpers too, so the limits hold.
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/text-to-speech')) {
      if (!mayBuy(await readFile(LEDGER, 'utf8'))) throw new Error('The speech limit is reached');
      await appendFile(LEDGER, `fair ${new Date().toISOString()}\n`);
    } else {
      if ((now.listens ?? 0) >= LISTENS) throw new Error('The listening limit for this clip is reached');
      now.listens = (now.listens ?? 0) + 1;
      await save(BOOK, book);
    }
    return real(url, options);
  };
  for (const line of lines.slice(0, most)) for (const setting of Object.keys(SETTINGS)) {
    const name = `${setting}-${line.id}`, path = `${DIR}/${name}.wav`, request = requestFor(line, setting);
    if (JSON.stringify(book[name]?.request) !== JSON.stringify(request)) {
      const { audios, warnings = [], request_id } = await sarvam('/text-to-speech', request);
      const wav = Buffer.from(audios[0], 'base64');
      readWav(wav); // never keep a broken clip
      await writeFile(path, wav);
      book[name] = { request, request_id, warnings, heard: {} };
      await save(BOOK, book);
    }
    now = book[name];
    const listen = async (mode) => {
      if (typeof now.heard[mode] === 'string') return;
      now.heard[mode] = await transcribe(await readFile(path), line.lang, mode);
      await save(BOOK, book);
    };
    await listen('verbatim');
    if (verdict(line, now.heard).again) await listen('transcribe'); // same rule as bench.js: a second listen only when the first is not clearly right
    const { again, ...said } = verdict(line, now.heard);
    clips.push({ line: line.id, setting, request, request_id: now.request_id, warnings: now.warnings, ...said });
    console.log(`${line.id} ${setting}: ${said.state} | ${said.heard.join(' | ')}`);
  }
  const score = tally(clips), used = (await readFile(LEDGER, 'utf8')).split('\n').filter((r) => r.startsWith('fair ')).length;
  for (const [s, v] of Object.entries(score)) console.log(`${s}: ${v.right.length} right, ${v.wrong.length} wrong, ${v.unsure.length} unsure`);
  console.log(`${used} of ${MOST} speech requests used.`);
  if (clips.length < lines.length * Object.keys(SETTINGS).length) return;
  await save('bench/results/fair.json', { made: 'One recording each, checked by code from transcripts. Nobody has listened to these clips.', speechRequests: used, score, clips });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.argv[2] && Number(process.argv[2])); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
