import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPieces, speak } from '../lib/longread.js';
import { shuffle } from './snippets.js';

const BUDGET = 200; // requests over all runs, retries included
const LEDGER = 'out/bench/requests.log';

// pieces: [{ piece, text }]. Saves what it has even when it stops early. Run it again to carry on.
export async function runTakes({ pieces, takes, dir, record, about = {}, atOnce = 3 }) {
  const jobs = shuffle(pieces.flatMap((p) => Array.from({ length: takes }, (_, i) => ({ ...p, take: i + 1 }))));
  const total = jobs.length, clips = [];
  let failed;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (jobs.length && !failed) {
      const job = jobs.pop();
      try {
        const { wav, ...saved } = await record(job);
        clips.push({ ...job, ...saved });
        console.log(`${clips.length}/${total}  piece ${job.piece}, take ${job.take}`);
      } catch (error) { failed ??= error; }
    }
  }));
  clips.sort((a, b) => a.piece - b.piece || a.take - b.take);
  await writeFile(join(dir, 'report.json'), JSON.stringify({ ...about, clips }, null, 2));
  if (failed) throw failed;
  return clips;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, file, speaker, language, takes, only] = process.argv.slice(2);
  const { SARVAM_API_KEY: key, TTS_MODEL: model } = process.env;
  if (!/^[\w-]+$/.test(name ?? '') || !(takes > 0) || !key || !model) {
    console.error('Usage: node --env-file=.env study/run.js <name> <script.txt or pieces.json> <speaker> <language> <takes> [pieces, such as 1,2,5]');
    process.exit(1);
  }
  const dir = `out/bench/${name}`;
  await mkdir(dir, { recursive: true });
  const all = (await readPieces(file)).map((text, i) => ({ piece: i + 1, text }));
  const pieces = only ? only.split(',').map((n) => all[n - 1]) : all;
  if (pieces.some((p) => !p)) throw new Error(`${file} has only ${all.length} pieces`);

  let used = (await readFile(LEDGER, 'utf8').catch(() => '')).split('\n').filter(Boolean).length;
  const record = ({ text, take }) => speak(text, {
    model, speaker, language, take, dir,
    onRequest: () => {
      if (used >= BUDGET) throw new Error(`Stopped: the budget of ${BUDGET} requests is used up`);
      used++;
      return appendFile(LEDGER, `${new Date().toISOString()} ${name} ${text.length}\n`);
    },
  });
  try {
    await runTakes({ pieces, takes: Number(takes), dir, record, about: { speaker, language } });
  } finally { console.log(`${used} of ${BUDGET} requests used. Clips are in ${dir}`); }
}
