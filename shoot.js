// Records the episode or the pilot. Clips are cached in out/cut, so a second run only pays for what is missing.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { findCut } from './cut.js';
import { CAST, DIRECTIONS, LINES, PILOT, TITLE } from './episode.js';
import { measure, readWav, speak, writeWav } from './longread.js';

const TAKES = 4, AT_ONCE = 3, DIR = 'out/cut';
const { TTS_MODEL: model, SARVAM_API_KEY: key } = process.env;
const what = process.argv[2];
if (!key || !model || !['episode', 'pilot'].includes(what)) {
  console.error('Usage: node --env-file=.env shoot.js episode|pilot   (needs SARVAM_API_KEY and TTS_MODEL in .env)');
  process.exit(1);
}

const jobs = what === 'pilot'
  ? PILOT.flatMap((p) => ['fits', 'opposite'].map((name) => ({ id: p.id, name, who: p.who, line: p.line.hindi, text: `${p[name].hindi}\n\n${p.line.hindi}` })))
  : LINES.flatMap((l) => Object.entries(l.secrets).map(([name, secret]) => ({
    id: l.id, name, who: l.who, line: l.hindi, secret, mood: DIRECTIONS[name]?.mood ?? l.mood,
    // In the first version the secret has its own emotion and the line stays polite. A directed one carries a single emotion through both.
    text: name === 'base' ? `<${l.secretTag}>${secret.hindi}</${l.secretTag}>\n\n<${l.tag}>${l.hindi}` : `<${DIRECTIONS[name].tag}>${secret.hindi}\n\n${l.hindi}`,
  })));

let requests = 0;
async function record(job) {
  for (let take = 1; take <= TAKES; take++) { // the first take that cuts cleanly, never the best sounding one
    const { wav, request_id } = await speak(job.text, { model, ...CAST[job.who], language: 'hi-IN', take, dir: DIR, onRequest: () => { requests++; } });
    const found = await findCut(wav, job.line, 'hi-IN');
    if (!found.ok) continue;
    const { rate, samples } = readWav(wav);
    const line = { rate, samples: samples.subarray(Math.round(found.cut * rate)) };
    const { loudness, pace, pitch } = measure(line, job.line);
    const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    const gain = Math.min(10 ** ((-20 - loudness) / 20), 0.97 / peak); // every line equally loud
    return { ...job, take, request_id, ...found, pace, pitch, rate, samples: samples.map((x) => x * gain) };
  }
  return { ...job, ok: false };
}

await mkdir(DIR, { recursive: true });
const done = [], queue = [...jobs];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job; (job = queue.shift());) {
    done.push(await record(job).catch((error) => ({ ...job, ok: false, error: error.message.slice(0, 160) })));
    console.log(`${done.length}/${jobs.length}`);
  }
}));

const out = what === 'pilot' ? 'out/pilot' : 'web/audio';
await mkdir(out, { recursive: true });
for (const clip of done.filter((c) => c.ok)) {
  const from = what === 'pilot' ? Math.round(clip.cut * clip.rate) : 0; // listeners never get the secret
  clip.name_ = createHash('sha256').update(`${clip.request_id}${from}`).digest('hex').slice(0, 12);
  const wav = `${DIR}/${clip.name_}.tmp.wav`;
  await writeFile(wav, writeWav([clip.samples.subarray(from)], clip.rate));
  await promisify(execFile)('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'flac', `${out}/${clip.name_}.flac`]); // flac keeps the cut exact, mp3 shifts it
}
const round = (n) => Math.round(n * 1000) / 1000;
if (what === 'episode') {
  const lost = LINES.filter((l) => !done.some((c) => c.ok && c.id === l.id && c.name === 'base')).map((l) => l.id);
  if (lost.length) throw new Error(`No clean clip for ${lost.join(', ')}, so web/episode.json was left as it was: ${done.find((c) => c.error)?.error ?? 'the cut failed'}`);
  await writeFile('web/episode.json', JSON.stringify({
    title: TITLE,
    lines: LINES.map(({ id, who, name, hindi, roman, english }) => ({
      id, who, name, hindi, roman, english,
      takes: Object.fromEntries(done.filter((c) => c.ok && c.id === id).map((c) => [c.name, { file: `audio/${c.name_}.flac`, cut: round(c.cut), end: round(c.end), mood: c.mood, secret: c.secret }])),
    })),
  }, null, 1));
}
await writeFile(`out/${what}.json`, JSON.stringify(done.map(({ samples, ...c }) => c), null, 1));
console.table(done.sort((a, b) => (a.id + a.name).localeCompare(b.id + b.name)).map((c) => ({ id: c.id, name: c.name, ok: c.ok, take: c.take, cut: c.cut?.toFixed(2), line: c.ok ? (c.end - c.cut).toFixed(2) : '', pace: c.pace?.toFixed(1), pitch: c.pitch?.toFixed(1), error: c.error })));
console.log(`Speech requests sent, retries included: ${requests}`);
