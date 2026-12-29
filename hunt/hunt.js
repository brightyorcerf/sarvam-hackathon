// Runs voice test cases, listens back and measures the sound. Clips are cached, so a rerun only pays for new ones.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { measure, readWav, speak } from '../lib/longread.js';
import { inspect } from '../study/analyse.js';
import { compareWords, transcribe } from '../lib/words.js';

const DIR = 'out/hunt', LEDGER = `${DIR}/requests.log`;
const EACH = 450, ALL = 1500, AT_ONCE = 2; // speech requests for each hunter, for everyone, and at the same time

export function mayAsk(log, hunter) {
  const rows = log.split('\n').filter(Boolean);
  return rows.length < ALL && rows.filter((r) => r.split(' ')[0] === hunter).length < EACH;
}

export function wrongWords(heard) {
  // A mistake counts only if both ways of listening agree that words are off, so one mishearing is not a bug.
  return heard.every((h) => h.missed.length + h.added.length + h.changed.length > 0);
}

async function run(hunter, cases) {
  const rows = [], queue = cases.flatMap((c) => Array.from({ length: c.repeats ?? 1 }, (_, i) => ({ ...c, take: i + 1 })));
  const onRequest = async () => {
    const log = await readFile(LEDGER, 'utf8').catch(() => '');
    if (!mayAsk(log, hunter)) throw new Error('budget reached');
    await appendFile(LEDGER, `${hunter} ${new Date().toISOString()}\n`);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let c; (c = queue.shift());) {
      const { id, text, say, speaker, lang = 'hi-IN', pace, pitch, take } = c;
      try {
        const made = await speak(text, { model: process.env.TTS_MODEL, speaker, language: lang, pace, pitch, take, dir: DIR, onRequest });
        const clip = readWav(made.wav), heard = [compareWords(say, await transcribe(made.wav, lang), lang)];
        if (wrongWords(heard)) heard.push(compareWords(say, await transcribe(made.wav, lang, 'transcribe'), lang));
        rows.push({ id, take, text, say, speaker, lang, file: made.file, request_id: made.request_id, warnings: made.warnings, wrong: wrongWords(heard), heard: heard.map((h) => h.heard), diff: heard[0], ...inspect(clip), ...measure(clip, say) });
      } catch (error) { rows.push({ id, take, text, error: error.message.replaceAll(process.env.TTS_MODEL, 'the latest model').slice(0, 300) }); }
    }
  }));
  return rows.sort((a, b) => cases.findIndex((c) => c.id === a.id) - cases.findIndex((c) => c.id === b.id) || a.take - b.take);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [hunter, file] = process.argv.slice(2);
  if (!/^\w+$/.test(hunter ?? '') || !file || !process.env.SARVAM_API_KEY || !process.env.TTS_MODEL) {
    console.error('Usage: node --env-file=.env hunt/hunt.js <hunter name> <cases.json>   cases: [{ id, text, say, speaker, lang, repeats, pace, pitch }]');
    process.exit(1);
  }
  await mkdir(DIR, { recursive: true });
  const rows = await run(hunter, JSON.parse(await readFile(file, 'utf8')));
  const out = `${DIR}/${hunter}-${basename(file, '.json')}.results.json`;
  await writeFile(out, JSON.stringify(rows, null, 1));
  const n = (x, d = 1) => (typeof x === 'number' ? +x.toFixed(d) : x);
  console.table(rows.map((r) => (r.error ? { id: r.id, take: r.take, error: r.error.slice(0, 70) } : { id: r.id, take: r.take, WRONG: r.wrong ? 'yes' : '', heard: r.heard[0].slice(0, 60), sec: n(r.seconds, 2), pause: n(r.pause, 2), clipped: r.flat, pace: n(r.pace), pitch: n(r.pitch), loud: n(r.loudness), warn: r.warnings?.length || '' })));
  console.log(`Saved ${out}. Requests used by ${hunter}: ${(await readFile(LEDGER, 'utf8')).split('\n').filter((l) => l.startsWith(`${hunter} `)).length} of ${EACH}`);
}
