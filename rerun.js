// Makes every test clip again, twice, on the model in TTS_MODEL. Prints how often the cut worked and how much a repeat changes.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { findCut } from './cut.js';
import * as episode from './episode.js';
import { measure, median, readWav, speak } from './longread.js';
import { wilson } from './study/analyse.js';

const LANGUAGE = 'hi-IN', TAKES = 2, AT_ONCE = 3;

// A: the line with its emotion tag. B: a fitting secret, then the line. C: the opposite secret, then the line.
export const requests = (lines) => lines.flatMap(({ id, who, tag, line, fits, opposite }) => [
  ...(tag ? [{ id, version: 'A', who, line: line.hindi, text: `<${tag}>${line.hindi}` }] : []),
  { id, version: 'B', who, line: line.hindi, text: `${fits.hindi}\n\n${line.hindi}` },
  { id, version: 'C', who, line: line.hindi, text: `${opposite.hindi}\n\n${line.hindi}` },
]);

async function record(job, take, { say, cut }) {
  const { wav, request_id } = await say(job, take);
  const clip = readWav(wav);
  if (job.version === 'A') return { request_id, ...measure(clip, job.line) };
  const found = await cut(wav, job.line, LANGUAGE);
  if (!found.ok) return { request_id, ok: false };
  const samples = clip.samples.subarray(Math.round(found.cut * clip.rate), Math.round(found.end * clip.rate));
  return { request_id, ok: true, cut: found.cut, ...measure({ rate: clip.rate, samples }, job.line) };
}

function change([a, b]) {
  const gap = (key) => (Number.isFinite(a[key]) && Number.isFinite(b[key]) ? Math.abs(a[key] - b[key]) : null);
  const pace = gap('pace');
  return { pitch: gap('pitch'), loudness: gap('loudness'), pace: pace === null ? null : 100 * pace / ((a.pace + b.pace) / 2) };
}

// shortcut: 1 semitone, 1 dB and 10% pace count as equally bad. That is a guess, set it from listening results.
const badness = ({ takes, change: c }) => 1000 * takes.filter((t) => t.error || t.ok === false).length + Math.max(c.pitch ?? 0, c.loudness ?? 0, (c.pace ?? 0) / 10);

export async function rerun(jobs, tools, onDone = () => {}) {
  const rows = jobs.map((job) => ({ ...job, takes: [] }));
  const queue = rows.flatMap((row) => Array.from({ length: TAKES }, (_, i) => ({ row, take: i + 1 })));
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next; (next = queue.shift());) {
      const { row, take } = next;
      // One failed clip is a result too, so the rest still run.
      row.takes[take - 1] = await record(row, take, tools).catch((error) => ({ error: error.message.slice(0, 200) }));
      onDone();
    }
  }));
  for (const row of rows) row.change = change(row.takes);
  rows.sort((a, b) => badness(b) - badness(a));
  const tried = rows.flatMap((r) => r.takes).filter((t) => 'ok' in t);
  const middle = (key) => { const known = rows.map((r) => r.change[key]).filter((v) => v !== null); return known.length ? median(known) : null; };
  return {
    cuts: tried.length ? wilson(tried.filter((t) => t.ok).length, tried.length) : null,
    failed: rows.flatMap((r) => r.takes).filter((t) => t.error).length,
    typical: { pitch: middle('pitch'), loudness: middle('loudness'), pace: middle('pace') },
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });
  const { CAST } = episode, lines = episode.TEST ?? episode.PILOT;
  if (!episode.TEST) console.warn('episode.js has no TEST lines yet, so these are the pilot lines.');
  const jobs = requests(lines);
  const total = jobs.length * TAKES, letters = TAKES * jobs.reduce((n, j) => n + j.text.length, 0);
  console.log(`${jobs.length} requests, each sent ${TAKES} times: ${total} speech requests, ${letters} characters, plus up to ${6 * TAKES * jobs.filter((j) => j.version !== 'A').length} short listens by Saaras to find the cuts.`);
  if (values['dry-run']) {
    for (const j of jobs) console.log(`\n${j.id} ${j.version}, ${CAST[j.who].speaker}\n${j.text}`);
    console.log('\nDry run: nothing was sent.');
    process.exit();
  }
  const { TTS_MODEL: model, SARVAM_API_KEY: key } = process.env;
  if (!model || !key) {
    console.error('Usage: node --env-file=.env rerun.js [--dry-run]   (needs SARVAM_API_KEY and TTS_MODEL)');
    process.exit(1);
  }
  // A folder for each day: a run that stops carries on without paying twice, and a later day records everything again.
  const dir = `out/rerun-${new Date().toISOString().slice(0, 10)}`;
  await mkdir(dir, { recursive: true });
  let done = 0;
  const result = await rerun(jobs, {
    say: (job, take) => speak(job.text, { model, ...CAST[job.who], language: LANGUAGE, take, dir }),
    cut: findCut,
  }, () => console.log(`${++done}/${total}`));
  await writeFile(`${dir}/report.json`, JSON.stringify(result, null, 1));
  const round = (n) => (n === null ? null : Number(n.toFixed(1)));
  console.table(result.rows.map(({ id, version, takes, change: c }) => ({
    line: id, version, cut: version === 'A' ? '-' : takes.map((t) => (t.error ? 'error' : t.ok ? 'ok' : 'failed')).join(', '),
    semitones: round(c.pitch), dB: round(c.loudness), 'pace %': round(c.pace), 'request ids': takes.map((t) => t.request_id ?? t.error?.slice(0, 40) ?? '?').join(' '),
  })));
  if (result.cuts) console.log(`The cut worked in ${result.cuts.hits} of ${result.cuts.n} clips (95% range ${result.cuts.low.toFixed(0)}% to ${result.cuts.high.toFixed(0)}%).`);
  console.log(`Sending the same request twice typically changed pitch by ${round(result.typical.pitch)} semitones, loudness by ${round(result.typical.loudness)} dB and pace by ${round(result.typical.pace)}%.`);
  if (result.failed) console.log(`${result.failed} clips could not be made. Run it again today to fill them in.`);
  console.log(`Everything is in ${dir}/report.json. Change here means different, not worse: only listening can say that.`);
}
