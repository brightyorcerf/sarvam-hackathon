// The 11-language test: ten everyday lines in each language, judged by plain rules from transcripts.
// Usage: node --env-file=.env bench/langs.js [how many cells]   Clips are cached, so a rerun only pays for new ones. A full run writes the result files.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { mayAsk } from '../hunt/hunt.js';
import { readWav, speak } from '../lib/longread.js';
import { sarvam } from '../lib/talk.js';
import { transcribe } from '../lib/words.js';

const DIR = 'out/hunt', LEDGER = `${DIR}/requests.log`, HEARD = 'out/langs.heard.json', MOST = 350, AT_ONCE = 2;

// All Indian scripts share one layout, so each letter is moved to Devanagari and one list of English loan words serves every language.
export const fold = (text) => text.normalize('NFC').toLowerCase()
  .replace(/[\u0980-\u0d7f]/g, (c) => ({ ൻ: 'न', ർ: 'र', ൽ: 'ल', ൾ: 'ळ', ൺ: 'ण', '\u0a70': '\u0902', '\u0a71': '', '\u0b83': '' })[c] ?? String.fromCharCode(0x900 + (c.charCodeAt(0) & 0x7f)))
  .replace(/\u0929/g, 'न').replace(/\u0931/g, 'र') // Tamil and Malayalam have second letters for n and r
  .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966)
  .replace(/[\u093c\u094d\u200b-\u200d'’]/g, '') // nukta, virama, joiners
  .replace(/\u0901/g, '\u0902').replace(/[ङञणनम](?=[क-न])/g, '\u0902') // one sign for every nasal before a consonant
  .replace(/[\u0940\u0942\u0946\u0948\u094a\u0949\u094c\u0945ईऊऎऐऒऑऔवय]/g, (c) => ({ '\u0940': '\u093f', '\u0942': '\u0941', '\u0946': '\u0947', '\u0948': '\u0947', '\u0945': '\u0947', '\u094a': '\u094b', '\u0949': '\u094b', '\u094c': '\u094b', ई: 'इ', ऊ: 'उ', ऎ: 'ए', ऐ: 'ए', ऒ: 'ओ', ऑ: 'ओ', औ: 'ओ', व: 'ब', य: 'इ' })[c]);
const plain = (text) => ` ${fold(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;

// English words written in an Indian script.
const LOAN = {
  zero: '0$|जीरो|जिरो|झिरो|चीरो|सीरो', one: '1$|वन$|वान$|ओयान$|ओन$', two: '2$|टू$', four: 'फोर$|फ़ोर$|पोर$', five: 'फाइव|फाइभ|फैव|पैव|पाइव', eight: 'एट$|एइट$', ten: 'टेन$', thirty: 'थर्टी|तर्टी',
  minus: 'माइनस|माइनास|माइनॉस|मायनस|मैनस', negative: 'नेगेटि|नेगटि|नेगाटि|निगेटि|नेगॅटि|नेगेटी|नेगट्टि|नेकट्टि|नेकटि|नेगररि|नेगरि', percent: 'परसेंट|पर्सेंट|पार्सेंट|परसेन्ट|पर्सेन्ट|पेर्सेंट', half: 'हाफ|हाप',
  evening: 'पीएम$|पी एम$|ईवनिंग', lakh: 'लाख|लख|लाक|लक्ष|लक्क|लट्च|इलट्च|lakh|lac', ell: 'एल$|l$', litre: 'लीटर|लिट्टर|लिट्र|litre|liter', letters: 'एमजी|एम जी|एम गि|m g$', blood: 'ब्लड', thousand: 'थाउज|थौज', hundred: 'हंड्रेड|हन्ड्रेड',
};

// Is each line's fact in this transcript? true = heard, false = we heard it lost or changed, null = we can't tell.
export function check(trigger, text, words) {
  const all = plain(text), digits = fold(text).replace(/(\d),(?=\d)/g, '$1');
  const source = (key) => [words[key], LOAN[key]].filter(Boolean).join('|').split('|').map((w) => fold(w.replace('$', '')).trim() + (w.endsWith('$') ? '(?= )' : '')).join('|');
  const has = (key) => new RegExp(` (?:${source(key)})`).test(all);
  const run = (...keys) => new RegExp(` ${keys.map((key) => `(?:${source(key)})\\S*`).join('(?: \\S+){0,2}? ')}`).test(all); // in this order, at most two words apart
  const verdict = (right, wrong) => (right && !wrong ? true : wrong && !right ? false : null);
  const minus = has('minus') || has('negative'), five = has('five') || /(?<!\d)5(?!\d)/.test(digits), fiveHundred = has('fivehundred') || run('five', 'hundred') || /(?<!\d)500(?!\d)/.test(digits);
  return {
    range: () => verdict(has('five') && has('ten') && !run('one', 'zero') && !minus, run('one', 'zero') || /(?<!\d)510(?!\d)/.test(digits) || (minus && has('ten'))),
    lakh: () => verdict(five && has('lakh'), five && !has('lakh')),
    debt: () => verdict(minus, !minus && fiveHundred && !/[-−–]\s*₹?\s*500/.test(digits)),
    blood: () => verdict(minus, !minus && has('blood') && has('o') && !/(?:^|\s)[oओ]\s?[-−–]/.test(digits)),
    time: () => verdict(has('evening'), !has('evening') && (has('eight') || /(?<!\d)8(?!\d)/.test(digits))),
    half: () => verdict(has('half'), !has('half') && run('one', 'two')),
    money: () => verdict((has('thousand') && has('fifty')) || /(?<!\d)1250(?!\d)/.test(digits), (has('thousand') && !has('fifty')) || /(?<!\d)1200(?!\d)/.test(digits)),
    percent: () => verdict((has('twentyfive') || /(?<!\d)25(?!\d)/.test(digits)) && (has('percent') || digits.includes('%')), !has('twentyfive') && run('two', 'five')),
    otp: () => verdict(run('four', 'zero', 'eight', 'two') && !has('thousand'), has('thousand')),
    mg: () => verdict(fiveHundred && has('milligram'), fiveHundred && has('letters')),
  }[trigger]();
}

// One recording: heard in either listen = right; lost needs every listen to agree, so one mishearing is not a mistake.
export const judgeTake = (heard) => (heard.includes(true) ? 'right' : heard.length > 1 && heard.every((h) => h === false) ? 'wrong' : 'unsure');
export const judgeCell = ([a, b]) => (a === b ? a : [a, b].includes('unsure') ? 'unsure' : 'unsteady');

// What a recording says, in English. "text" is the exact transcript, for the slips that vary.
export function inEnglish({ id, english }, state, text) {
  if (state === 'right') return english;
  if (state !== 'wrong') return 'Not clear';
  const words = plain(text), ell = new RegExp(` (?:${LOAN.ell.split('|').map((w) => fold(w.replace('$', '')) + (w.endsWith('$') ? '(?= )' : '')).join('|')})`);
  return {
    range: /(?:माइनस|मेनस|minus)/.test(words) ? '"five minus ten"' : '"five one zero ml"', lakh: ell.test(words) ? '"five rupees L"' : '"five rupees"', debt: '"five hundred rupees", no minus',
    blood: '"O blood", no negative', time: '"eight thirty", no AM or PM', half: '"one by two"', money: '"one thousand two hundred rupees"', percent: '"two five"', otp: '"four thousand and eighty-two"', mg: '"five hundred m g"',
  }[id];
}

const NOTE = 'Judged by code from two Saaras v4 transcripts. Nobody has listened to all of these clips. A cell is wrong only if two recordings are both wrong, and a recording is wrong only if both transcripts show it. Cells that were clearly right the first time were recorded once. The older voices were recorded once each, only on the cells the new voice got wrong (v4 Flash only for ranges, lakhs and negative balances). A missing older voice was not recorded. So this does not show that an older voice is better overall.';
const CHANGED = ['After the first three cells: the second transcript writes "five one zero" as 510, so 510 now counts as that mistake. Before, those cells were unsure.',
  'After the full run: ₹1,250 heard as a thousand and something without the fifty now counts as wrong (Kannada, was unsure). In Punjabi, ਉਹ, which sounds like the letter O, counts as the O of O- (was unsure). In Odia, "two" may run into the next word (half a tablet, was unsure).',
  'For half a tablet, the second transcript often writes "one by two" as 1/2. That counts as agreeing with the first, because the first transcript says "one by two" in words.'];

async function publish(bench, jobs) {
  await rm('web/langs', { recursive: true, force: true });
  await mkdir('web/langs', { recursive: true });
  const queue = [], clip = (take, name) => { if (!take) return null; const path = `langs/${name}.mp3`; queue.push([`${DIR}/${take.file}`, `web/${path}`]); return path; };
  const cells = {}, results = [];
  for (const { t, l, typed, spelled, takes, spell, state, older } of jobs) {
    const name = `${t.id}-${l.code}`, [first] = takes, was = state === 'right';
    const shown = state === 'unsteady' ? takes.find((x) => x.state === 'wrong') : first;
    (cells[t.id] ??= {})[l.code] = {
      state, typed, spelled, said: shown.heard[0], english: inEnglish(t, state === 'unsteady' ? 'wrong' : state, shown.heard[0]),
      bad: was ? null : clip(shown, `${name}-bad`), good: was ? clip(first, `${name}-good`) : spell.state === 'right' ? clip(spell, `${name}-good`) : null,
      spelledState: spell?.state ?? null, takes: takes.length, wrong: takes.filter((x) => x.state === 'wrong').length, warned: takes.filter((x) => x.warnings?.length).length, ids: takes.map((x) => x.id),
      ...(older && { older: Object.fromEntries(Object.entries(older).map(([v, x]) => [v, { state: x.state, said: x.heard[0], english: inEnglish(t, x.state, x.heard[0]), audio: clip(x, `${name}-${v}`), ids: [x.id] }])) }),
    };
    results.push({ trigger: t.id, lang: l.code, speaker: l.speaker, state, typed, spelled, takes, spell, older });
  }
  await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = queue.shift());) await promisify(execFile)('ffmpeg', ['-v', 'error', '-y', '-i', job[0], '-ac', '1', '-b:a', '40k', job[1]]); }));
  await save('web/langs.json', { note: NOTE, languages: bench.languages.map(({ code, name, native }) => ({ code, name, native })), triggers: bench.triggers, cells });
  await save('bench/results/langs.json', { note: NOTE, rulesChangedAfterHearing: CHANGED, results });
  console.table(Object.fromEntries(bench.triggers.map((t) => [t.id, Object.fromEntries(bench.languages.map((l) => [l.code, cells[t.id][l.code].state]))])));
}
const read = async (path) => JSON.parse(await readFile(path, 'utf8'));
const save = async (path, value) => { await writeFile(`${path}.part`, `${JSON.stringify(value, null, 1)}\n`); await rename(`${path}.part`, path); };
const OLDER = { v3: { model: 'bulbul:v3', speaker: 'ishita', temperature: 0.01 }, flash: { model: 'bulbul:v4-flash', enable_preprocessing: true, temperature: 0.01 } };

// Same cache idea as speak(), for the settings it doesn't take.
async function speakOlder(settings, onRequest) {
  const request = { ...settings, output_audio_codec: 'wav' }, path = `${DIR}/older-${createHash('sha256').update(JSON.stringify(request)).digest('hex').slice(0, 16)}.wav`;
  const saved = await readFile(path).catch((e) => { if (e.code !== 'ENOENT') throw e; });
  if (saved) return { ...await read(`${path}.json`), wav: saved, file: path.slice(DIR.length + 1) };
  await onRequest();
  const { audios, request_id } = await sarvam('/text-to-speech', request), wav = Buffer.from(audios[0], 'base64');
  readWav(wav); // never keep a broken clip
  await save(`${path}.json`, { request_id });
  await writeFile(`${path}.part`, wav);
  await rename(`${path}.part`, path);
  return { request_id, wav, file: path.slice(DIR.length + 1) };
}

async function main(most = Infinity) {
  const bench = await read('bench/langs.json'), heard = await read(HEARD).catch((e) => { if (e.code !== 'ENOENT') throw e; return {}; });
  const jobs = bench.triggers.flatMap((t) => bench.languages.map((l) => ({ t, l, ...bench.cells[t.id][l.code] }))).slice(0, most);
  let asked = 0, stop, last = Promise.resolve();
  const saving = () => (last = last.then(() => save(HEARD, heard)));
  const onRequest = async () => {
    const log = await readFile(LEDGER, 'utf8');
    if (log.split('\n').filter((r) => r.startsWith('langs ')).length >= MOST || !mayAsk(log, 'langs')) throw new Error('The speech limit is reached');
    await appendFile(LEDGER, `langs ${new Date().toISOString()}\n`);
    asked++;
  };
  async function record({ t, l }, label, made) {
    const said = heard[made.file] ??= {}, checks = [];
    for (const mode of ['verbatim', 'transcribe']) {
      if (typeof said[mode] !== 'string') { said[mode] = await transcribe(made.wav, `${l.code}-IN`, mode); await saving(); }
      checks.push(check(t.id, said[mode], bench.words[l.code]));
      if (checks[0] === true) break;
    }
    const take = { file: made.file, id: made.request_id, warnings: made.warnings, heard: [said.verbatim, said.transcribe].slice(0, checks.length), checks, state: judgeTake(checks) };
    console.log(`${t.id} ${l.code} ${label}: ${take.state} | ${take.heard.join(' | ')}`);
    return take;
  }
  const each = async (list, work) => {
    const queue = [...list];
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let job; !stop && (job = queue.shift());) {
        try { await work(job); } catch (error) { stop ??= new Error(`${job.t.id} ${job.l.code}: ${error.message.replaceAll(process.env.TTS_MODEL, 'the latest model')}`); }
      }
    }));
  };
  const say = (job, text, take = 1) => speak(text, { model: process.env.TTS_MODEL, speaker: job.l.speaker, language: `${job.l.code}-IN`, take, dir: DIR, onRequest });
  // A second take and the spelled-out version are only bought where the first take is not clearly right.
  await each(jobs, async (job) => {
    job.takes = [await record(job, 'typed 1', await say(job, job.typed))];
    if (job.takes[0].state !== 'right') {
      job.takes.push(await record(job, 'typed 2', await say(job, job.typed, 2)));
      job.spell = await record(job, 'spelled', await say(job, job.spelled));
    }
    job.state = job.takes.length < 2 ? 'right' : judgeCell(job.takes.map((x) => x.state));
  });
  for (const name of Object.keys(OLDER)) await each(jobs.filter((j) => j.state === 'wrong' && (name !== 'flash' || ['range', 'lakh', 'debt'].includes(j.t.id))), async (job) => {
    const { model, ...rest } = OLDER[name];
    const made = await speakOlder({ model, text: job.typed, language_code: `${job.l.code}-IN`, speaker: job.l.speaker, ...rest }, onRequest).catch((error) => { if (!/limit is reached/.test(error.message)) throw error; });
    if (made) (job.older ??= {})[name] = await record(job, name, made); else console.log(`${job.t.id} ${job.l.code} ${name}: not recorded, the speech limit is reached`);
  });
  console.log(`${asked} new speech requests.`);
  if (stop) throw stop;
  if (jobs.length < bench.triggers.length * bench.languages.length) return;
  await publish(bench, jobs);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.argv[2] && Number(process.argv[2])); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
