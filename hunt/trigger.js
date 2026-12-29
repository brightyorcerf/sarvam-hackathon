// Finds the piece of a line that breaks the voice: words fall away while a listed fact is still lost.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { checkFacts } from '../lib/facts.js';
import { mayAsk } from './hunt.js';
import { readWav, speak } from '../lib/longread.js';
import { shrink } from './shrink.js';
import { inspect } from '../study/analyse.js';
import { transcribe } from '../lib/words.js';

const DIR = 'out/hunt', LEDGER = `${DIR}/requests.log`, WHO = 'trigger';
const [file] = process.argv.slice(2);
if (!file || !process.env.SARVAM_API_KEY || !process.env.TTS_MODEL) {
  console.error('Usage: node --env-file=.env hunt/trigger.js <lines.json>   lines: [{ id, typed, lang, speaker, facts }], each with the one fact that gets lost');
  process.exit(1);
}
await mkdir(DIR, { recursive: true });
const onRequest = async () => {
  if (!mayAsk(await readFile(LEDGER, 'utf8').catch(() => ''), WHO)) throw new Error('budget reached');
  await appendFile(LEDGER, `${WHO} ${new Date().toISOString()}\n`);
};
const out = [];
for (const line of JSON.parse(await readFile(file, 'utf8'))) {
  const clips = {}, [fact] = line.facts;
  const found = await shrink(line.typed, async (text) => {
    if (!text.includes(fact.label)) return false; // the fact is not in this piece, so there is nothing to lose
    const made = await speak(text, { model: process.env.TTS_MODEL, speaker: line.speaker, language: line.lang, take: 1, dir: DIR, onRequest });
    const heard = [await transcribe(made.wav, line.lang), await transcribe(made.wav, line.lang, 'transcribe')];
    const [result] = checkFacts({ ...line, typed: text, facts: [fact] }, heard, line.lang);
    clips[text] = { file: made.file, heard, ok: result.ok, seconds: inspect(readWav(made.wav)).seconds };
    return result.ok === false;
  });
  out.push({ id: line.id, smallest: found.smallest, steps: found.steps.map((s) => ({ ...s, ...clips[s.text] })) });
  console.log(line.id, '->', found.smallest);
  for (const s of out.at(-1).steps) console.log('  ', s.fails ? 'LOST' : s.ok === null ? 'unsure' : 'kept', '|', s.text, '|', s.heard?.join(' / ') ?? '(no clip needed)');
}
await writeFile(`${DIR}/triggers.json`, JSON.stringify(out, null, 1));
