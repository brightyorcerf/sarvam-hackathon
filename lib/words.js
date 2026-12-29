import { readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { readWav, writeWav } from './longread.js';
import { sarvam } from './talk.js';

const LONGEST = 29.5; // seconds per request, the API stops at 30

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const BIG = [[1e9, 'billion'], [1e6, 'million'], [1000, 'thousand'], [100, 'hundred']];
const ORDINALS = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

function sayNumber(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  const [size, name] = BIG.find(([s]) => n >= s);
  return `${sayNumber(Math.floor(n / size))} ${name}${n % size ? ` ${sayNumber(n % size)}` : ''}`;
}

function sayYear(n) {
  const rest = n % 100;
  return `${sayNumber(Math.floor(n / 100))} ${rest === 0 ? 'hundred' : rest < 10 ? `oh ${ONES[rest]}` : sayNumber(rest)}`;
}

// shortcut: English numbers only, and 1845 is always read as a year. Spell numbers out in Hindi scripts, or add a Hindi table here.
const sayNumbers = (text) => text
  .replace(/₹\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 rupees')
  .replace(/%/g, ' percent')
  .replace(/(\d)\.(\d+)/g, (_, a, b) => `${a} point ${[...b].map((d) => ONES[d]).join(' ')}`)
  .replace(/(?<![\d,])(1[1-9]|20[1-9])\d+(?![\d,]*\d|st|nd|rd|th)/g, (y) => (y.length === 4 ? sayYear(+y) : y))
  .replace(/(\d),(?=\d)/g, '$1')
  .replace(/(\d{1,12})(st|nd|rd|th)?/g, (_, n, nth) => {
    const said = ` ${sayNumber(+n)}`;
    return nth ? said.replace(/[a-z]+$/, (w) => ORDINALS[w] ?? `${w.replace(/y$/, 'ie')}th`) : `${said} `;
  })
  .replace(/\b(hundred|thousand) and (?=[a-z]+)/g, (all, big, at, whole) =>
    ([...ONES, ...TENS].includes(whole.slice(at + all.length).match(/^[a-z]+/)[0]) ? `${big} ` : all));

export function toWords(text, language) {
  const plain = text
    .replace(/<[^>]*>|\[[A-Z]+\]/g, ' ') // tags are not read aloud
    .replace(/[’‘ʼ]/g, "'")
    .replace(/\bwon't\b/gi, 'will not').replace(/\bcan't\b/gi, 'cannot').replace(/n't\b/gi, ' not') // Saaras writes contractions out in full
    .replace(/(?<=[a-z])'(m|re|ve|ll)\b/gi, (_, end) => ({ m: ' am', re: ' are', ve: ' have', ll: ' will' })[end.toLowerCase()])
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u093c\u200c\u200d']/g, '') // accents, nukta, joiners, apostrophes
    .replace(/\u0901/g, '\u0902') // chandrabindu and anusvara are used for each other
    .replace(/[ङञणनम]\u094d(?=[क-म])/g, '\u0902').replace(/(?<=[\u093e-\u0940])ये/g, 'ए').replace(/य\u094dय/g, 'य').replace(/\u094d(?![क-ह])/g, '') // old and new Hindi spellings
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966)
    .toLowerCase();
  return (language.startsWith('en') ? sayNumbers(plain) : plain).normalize('NFC').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

// British and American spellings of the same word get the same key.
const spelling = (word) => word
  .replace(/(?<=[a-z]{3})our/, 'or')
  .replace(/(?<=[a-z]{3})is(?=e|ing|ation)/, 'iz')
  .replace(/(?<=[a-z]{4})ll(?=ed|ing|er)/, 'l')
  .replace(/(?<=[a-z]{3})tre$/, 'ter')
  .replace(/^grey/, 'gray');

export function compareWords(text, heard, language) {
  const want = toWords(text, language), got = toWords(heard, language);
  const a = want.map(spelling), b = got.map(spelling);
  const best = a.map(() => []);
  best.push([]);
  for (let i = 0; i <= a.length; i++) for (let j = 0; j <= b.length; j++) {
    const steps = [];
    const step = (di, dj, cost) => { if (i >= di && j >= dj) steps.push({ di, dj, cost: best[i - di][j - dj].cost + cost, bad: cost > 0 }); };
    if (!i && !j) steps.push({ cost: 0 });
    step(1, 1, a[i - 1] === b[j - 1] ? 0 : 1);
    for (const k of [2, 3]) { // "to-day" and "today" are the same word
      if (i >= k && a.slice(i - k, i).join('') === b[j - 1]) step(k, 1, 0);
      if (j >= k && b.slice(j - k, j).join('') === a[i - 1]) step(1, k, 0);
    }
    step(1, 0, 1);
    step(0, 1, 1);
    best[i][j] = steps.reduce((x, y) => (y.cost < x.cost ? y : x));
  }
  const missed = [], added = [], changed = [];
  for (let i = a.length, j = b.length; i || j;) {
    const { di, dj, bad } = best[i][j];
    if (bad && di && dj) changed.unshift([want[i - 1], got[j - 1]]);
    else if (bad && di) missed.unshift(want[i - 1]);
    else if (bad) added.unshift(got[j - 1]);
    i -= di; j -= dj;
  }
  return { heard, missed, added, changed, wrong: want.length ? (missed.length + changed.length) / want.length : 0 };
}

export function cutAtQuiet({ rate, samples }) {
  const parts = [], window = Math.round(rate * 0.2), hop = Math.round(rate * 0.02);
  let from = 0;
  while (samples.length - from > LONGEST * rate) {
    let quietest = Infinity, cut;
    for (let at = from + Math.round(LONGEST * 0.6 * rate); at + window <= from + LONGEST * rate; at += hop) {
      const power = samples.subarray(at, at + window).reduce((sum, s) => sum + s * s, 0);
      if (power < quietest) { quietest = power; cut = at + (window >> 1); }
    }
    parts.push(samples.subarray(from, cut));
    from = cut;
  }
  parts.push(samples.subarray(from));
  return parts;
}

async function listen(form) {
  for (let wait = 2000; ; wait *= 2) {
    try { return await sarvam('/speech-to-text', form); } catch (error) {
      if (!/returned (429|503)/.test(error.message) || /insufficient_quota/.test(error.message) || wait > 32000) throw error;
      await sleep(wait);
    }
  }
}

export async function transcribe(wav, language, mode = 'verbatim') {
  const clip = readWav(wav), heard = [];
  for (const samples of cutAtQuiet(clip)) {
    const form = new FormData();
    form.append('file', new Blob([writeWav([samples], clip.rate)], { type: 'audio/wav' }), 'clip.wav');
    form.append('model', 'saaras:v4');
    form.append('mode', mode);
    form.append('language_code', language);
    heard.push((await listen(form)).transcript ?? '');
  }
  return heard.join(' ').trim();
}

export async function checkWords(wav, text, language) {
  return compareWords(text, await transcribe(wav, language), language);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file || !process.env.SARVAM_API_KEY) {
    console.error('Usage: node --env-file=.env lib/words.js <report.json>   (needs SARVAM_API_KEY in .env)');
    process.exit(1);
  }
  const report = JSON.parse(await readFile(file, 'utf8'));
  for (const [i, clip] of report.clips.entries()) {
    if (clip.words) continue;
    if (!clip.file) throw new Error(`Clip ${i + 1} has no "file" in ${file}`);
    clip.words = await checkWords(await readFile(join(dirname(file), clip.file)), clip.text, report.language);
    await writeFile(`${file}.part`, JSON.stringify(report, null, 2));
    await rename(`${file}.part`, file); // saved after every clip, so a run that stops can carry on
    console.log(`${i + 1}/${report.clips.length}`);
  }
  console.table(report.clips.map(({ words: w }) => ({
    'wrong %': +(w.wrong * 100).toFixed(1),
    missed: w.missed.join(' '),
    added: w.added.join(' '),
    changed: w.changed.map(([from, to]) => `${from} > ${to}`).join(', '),
  })));
}
