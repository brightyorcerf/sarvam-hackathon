import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { measure, median, readWav } from '../lib/longread.js';

// The limits and the reasons for them are in PLAN.md. They were set before the results.
const FLOOR = { loudness: 0.5, pitch: 0.3, pace: 3 }; // dB, semitones, percent
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

export function wilson(hits, n, z = 1.96) {
  const p = hits / n, d = 1 + z * z / n;
  const mid = (p + z * z / (2 * n)) / d, half = z / d * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return { hits, n, percent: 100 * p, low: 100 * Math.max(0, mid - half), high: 100 * Math.min(1, mid + half) };
}

export function inspect({ rate, samples }) {
  const size = Math.round(rate * 0.01), powers = [];
  for (let at = 0; at + size <= samples.length; at += size) powers.push(mean(samples.subarray(at, at + size).map((s) => s * s)));
  const peak = powers.reduce((a, b) => Math.max(a, b), 0);
  const loud = powers.flatMap((p, i) => (p > peak / 1e4 ? [i] : [])); // within 40 dB of the loudest moment
  let flat = 0, run = 0;
  for (const s of samples) { run = Math.abs(s) >= 0.999 ? run + 1 : 0; flat = Math.max(flat, run); }
  const speech = mean(powers.filter((p) => p > peak / 1000));
  return {
    seconds: samples.length / rate,
    pause: loud.slice(1).reduce((most, at, i) => Math.max(most, (at - loud[i] - 1) * 0.01), 0),
    flat,
    ending: 10 * Math.log10(mean(samples.subarray(-2 * size).map((s) => s * s)) / speech + 1e-10), // dB against the speech
  };
}

// clips: [{ piece, loudness, pitch, pace, seconds, pause, flat, ending }]. Adds away, broken and odd to each.
export function judge(clips) {
  const others = (clip, key) => clips.filter((c) => c.piece === clip.piece && c !== clip && c[key] !== null).map((c) => c[key]);
  for (const clip of clips) {
    const away = (key) => {
      const rest = others(clip, key);
      if (clip[key] === null || !rest.length) return null;
      return key === 'pace' || key === 'seconds' ? 100 * (clip[key] / median(rest) - 1) : clip[key] - median(rest);
    };
    clip.away = { loudness: away('loudness'), pitch: away('pitch'), pace: away('pace') };
    clip.broken = [
      clip.pause >= 2 && away('pause') >= 1 && 'silence',
      clip.flat >= 4 && 'clipped',
      clip.ending > -20 && 'cut off',
      Math.abs(away('seconds')) > 25 && 'length',
    ].filter(Boolean);
    clip.odd = [];
  }
  const spread = {};
  for (const key of Object.keys(FLOOR)) {
    const known = clips.filter((c) => c.away[key] !== null);
    const robust = Math.max(1.4826 * median(known.map((c) => Math.abs(c.away[key]))), FLOOR[key]);
    for (const c of known) if (Math.abs(c.away[key]) > 3.5 * robust) c.odd.push(key);
    const groups = Object.values(Object.groupBy(clips.filter((c) => c[key] !== null), (c) => c.piece)).filter((g) => g.length > 1);
    const variances = groups.map((g) => {
      const values = g.map((c) => c[key]), mid = mean(values);
      return values.reduce((sum, v) => sum + (v - mid) ** 2, 0) / (values.length - 1) * (key === 'pace' ? (100 / mid) ** 2 : 1);
    });
    spread[key] = { typical: Math.sqrt(mean(variances)), robust, furthest: Math.max(...known.map((c) => Math.abs(c.away[key]))) };
  }
  return spread;
}

export async function analyse(dir) {
  const { clips, ...about } = JSON.parse(await readFile(join(dir, 'report.json'), 'utf8'));
  const seen = new Map();
  for (const clip of clips) {
    const wav = await readFile(join(dir, basename(clip.file))), audio = readWav(wav);
    Object.assign(clip, measure(audio, clip.text), inspect(audio));
    const print = createHash('sha256').update(wav).digest('hex');
    clip.sameAs = seen.get(print) ?? null;
    if (!clip.sameAs) seen.set(print, clip.file);
  }
  const spread = judge(clips);
  const rate = (test) => wilson(clips.filter(test).length, clips.length);
  const rates = { 'broken, any kind': rate((c) => c.broken.length) };
  for (const kind of ['silence', 'clipped', 'cut off', 'length']) rates[`  ${kind}`] = rate((c) => c.broken.includes(kind));
  rates['odd, any kind'] = rate((c) => c.odd.length);
  for (const kind of Object.keys(FLOOR)) rates[`  ${kind}`] = rate((c) => c.odd.includes(kind));
  rates['broken or odd'] = rate((c) => c.broken.length || c.odd.length);
  rates['API warning'] = rate((c) => c.warnings?.length);
  rates['same audio as another take'] = rate((c) => c.sameAs);
  const result = { ...about, spread, rates, clips };
  await writeFile(join(dir, 'analysis.json'), JSON.stringify(result, null, 2));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length < 3) { console.error('Usage: node study/analyse.js <folder with report.json> ...'); process.exit(1); }
  const round = (n) => (n === null ? null : Number(n.toFixed(2)));
  for (const dir of process.argv.slice(2)) {
    const { speaker, spread, rates, clips } = await analyse(dir);
    console.log(`\n${basename(dir)}: ${speaker}, ${new Set(clips.map((c) => c.piece)).size} pieces, ${clips.length} clips`);
    console.table(Object.fromEntries(Object.entries(rates).map(([k, r]) => [k, { clips: `${r.hits} of ${r.n}`, 'out of 100': round(r.percent), '95% interval': `${r.low.toFixed(1)} to ${r.high.toFixed(1)}` }])));
    console.table(Object.fromEntries(Object.entries(spread).map(([k, s]) => [`${k} (${{ loudness: 'dB', pitch: 'semitones', pace: '%' }[k]})`, { typical: round(s.typical), robust: round(s.robust), furthest: round(s.furthest) }])));
    const bad = clips.filter((c) => c.broken.length || c.odd.length || c.warnings?.length);
    if (bad.length) console.table(bad.map((c) => ({ piece: c.piece, take: c.take, broken: c.broken.join(', '), odd: c.odd.join(', '), dB: round(c.away.loudness), semitones: round(c.away.pitch), 'pace %': round(c.away.pace), warnings: JSON.stringify(c.warnings ?? []) })));
  }
}
