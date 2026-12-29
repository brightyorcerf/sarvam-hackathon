// Builds the data and the small clips behind the front page (web/home/) from the benchmark results. Spends nothing.
// Usage: node --env-file=.env tools/site.js   (needs ffmpeg and the recordings in out/)
import { execFile } from 'node:child_process';
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { plantedScore } from '../bench/bench.js';
import { checkFacts } from '../lib/facts.js';

const HOME = 'web/home';
// What we ask Sarvam to change, and the benchmark lines each request would repair.
export const FIXES = [
  { id: 'range', ask: 'Read a dash between two numbers as “to”, “से” or the same word in each language.', lines: ['range-03', 'range-04', 'range-05', 'range-06', 'range-07'] },
  { id: 'lakh', ask: 'Read L as lakh after money, and as litre after a volume.', lines: ['lakh-04', 'lakh-07', 'unit-06'] },
  { id: 'half', ask: 'Say morning or evening for AM and PM, such as सुबह or शाम in Hindi.', lines: ['time-05', 'time-06'] },
  { id: 'short', ask: 'Read common short forms in full: Road, tablet, रुपये.', lines: ['short-01', 'short-03', 'short-06'] },
];

export function build(bench, fair, planted) {
  const old = new Map(fair.clips.filter((c) => c.setting === 'v3-off').map((c) => [c.line, c]));
  const { score } = bench, checked = plantedScore(planted.cases, checkFacts);
  if (checked.caught < checked.mistakes) throw new Error('The checker missed a planted mistake, and the page says it caught them all');
  const lines = bench.results.map((r) => {
    const state = score.wrong.includes(r.id) ? 'wrong' : score.warned.includes(r.id) ? 'warned' : score.unsteady.includes(r.id) ? 'unsteady' : score.leftOut.some((l) => l.id === r.id) ? 'out' : 'right';
    // The recording that shows the line's result: for a line that went wrong, one that did.
    const pick = (variant) => { const all = r.recordings.filter((x) => x.variant === variant); return all.find((x) => x.state === 'wrong' && variant === 'typed') ?? all.find((x) => x.state === 'right') ?? all[0]; };
    const show = (x) => ({ text: x.text, said: x.heard[0], id: x.request_id, file: `/home/audio/${r.id}-${x.variant}.mp3` });
    const v3 = old.get(r.id);
    return {
      id: r.id, group: r.group, area: r.area, harm: r.harm, lang: r.lang, state, typed: show(pick('typed')), spelled: show(pick('spelled')),
      ...(v3 && { v3: { state: v3.state, said: v3.heard[0], id: v3.request_id, file: `/home/audio/${r.id}-v3.mp3` } }),
      ...(FIXES.some((f) => f.lines.includes(r.id)) && { fix: FIXES.find((f) => f.lines.includes(r.id)).ask }),
    };
  });
  const loose = score.wrong.filter((id) => !FIXES.some((f) => f.lines.includes(id)));
  if (loose.length) throw new Error(`No fix is written for ${loose.join(', ')}`);
  return {
    lines, fixes: FIXES,
    counts: {
      lines: score.lines, out: score.leftOut.length, wrong: score.wrong.length, spelled: score.spelledRight.length, repaired: score.repaired.length, broke: score.broke.length,
      v3: fair.score['v3-off'].right.length, recordings: bench.results.reduce((n, r) => n + r.recordings.length, 0), heard: bench.listening.heard, planted: checked.mistakes + planted.needClip.reduce((n, c) => n + c.wrong.length, 0),
    },
  };
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'));

async function main() {
  const site = build(await json('bench/results/new-voice.json'), await json('bench/results/fair.json'), await json('bench/planted.json'));
  const text = JSON.stringify(site, null, 1);
  if (!process.env.TTS_MODEL) throw new Error('TTS_MODEL is not set, so the private name cannot be checked. Use --env-file=.env');
  if (text.includes(process.env.TTS_MODEL)) throw new Error('The private model name is in the page data');
  await mkdir(`${HOME}/audio`, { recursive: true });
  const notes = (await readdir('out/hunt')).filter((f) => f.endsWith('.wav.json'));
  const wavs = new Map(await Promise.all(notes.map(async (f) => [(await json(`out/hunt/${f}`)).request_id, `out/hunt/${f.slice(0, -5)}`])));
  const jobs = site.lines.flatMap((l) => [[wavs.get(l.typed.id), l.typed], [wavs.get(l.spelled.id), l.spelled], ...(l.v3 ? [[`out/fair/v3-off-${l.id}.wav`, l.v3]] : [])]);
  const run = promisify(execFile), queue = [...jobs];
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    for (let job; (job = queue.shift());) {
      const [from, { file, id }] = job, to = `web${file}`;
      if (!from) throw new Error(`The recording ${id} is not in out/hunt`);
      if (await access(to).then(() => true, () => false)) continue; // delete a clip to make it again
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', from, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', to]);
    }
  }));
  await writeFile(`${HOME}/lines.json`, text);
  console.log(`${site.lines.length} lines and ${jobs.length} clips`, site.counts);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
