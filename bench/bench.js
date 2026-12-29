// Records the 60 lines, listens back and scores them by bench/RULES.md. The commands are in bench/FORMAT.md.
import { createHash } from 'node:crypto';
import { appendFile, mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { mayAsk } from '../hunt/hunt.js';
import { speak } from '../lib/longread.js';
import { transcribe } from '../lib/words.js';

const CLIPS = 'out/hunt', LEDGER = `${CLIPS}/requests.log`; // shared with hunt.js, so old clips are reused and its caps count our requests too
const OUT = 'out/lines', LISTENS = `${OUT}/listens.log`, MAX_LISTENS = 600; // listening requests, all runs together
const SENDS = 4; // a request and three more tries
const PASSES = 30, SECOND = 40; // recordings that passed for the first listener, all recordings for the second
const careful = (line) => ['medicine', 'money'].includes(line.area);

const read = (path, otherwise) => readFile(path, 'utf8').catch((error) => { if (error.code !== 'ENOENT' || otherwise === undefined) throw error; return otherwise; });
const json = async (path, otherwise) => JSON.parse(await read(path, otherwise && JSON.stringify(otherwise)));
const save = async (path, text) => { await writeFile(`${path}.part`, text); await rename(`${path}.part`, path); };
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
const rows = (log) => log.split('\n').filter(Boolean).length;

// Every request of speak and transcribe, retries too, passes here. So the caps hold whatever those helpers do.
function guard(most) {
  const real = globalThis.fetch, state = { used: 0, failures: 0, stop: null };
  const halt = (why) => { state.stop ??= why; throw new Error(state.stop); };
  globalThis.fetch = async (url, options) => {
    const speech = String(url).endsWith('/text-to-speech');
    if (state.stop) halt();
    if (state.used >= most) halt(`the limit of ${most} requests for this command is reached`);
    if (speech && state.failures >= SENDS) throw new Error(`failed ${SENDS} times`);
    if (speech ? !mayAsk(await read(LEDGER, ''), 'bench') : rows(await read(LISTENS, '')) >= MAX_LISTENS) halt(speech ? 'the speech budget in hunt.js is used up' : `the budget of ${MAX_LISTENS} listening requests is used up`);
    await appendFile(speech ? LEDGER : LISTENS, `bench ${new Date().toISOString()}\n`);
    state.used++;
    const res = await real(url, options).catch((error) => { if (speech) state.failures++; throw error; });
    if (res.status === 402 || (res.status === 429 && (await res.clone().text()).includes('insufficient_quota'))) state.stop = 'the account is out of credits';
    else if (speech && !res.ok) state.failures++;
    return res;
  };
  state.release = () => { globalThis.fetch = real; };
  return state;
}

// Two paid commands at once could buy the same clip twice.
async function lock() {
  const path = `${OUT}/lock`;
  try {
    const file = await open(path, 'wx');
    await file.writeFile(String(process.pid));
    await file.close();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const pid = Number(await read(path, '0'));
    let alive = true;
    try { process.kill(pid, 0); } catch (e) { alive = e.code === 'EPERM'; }
    if (alive) throw new Error(`Another paid command is running (process ${pid || 'unknown'}). If not, delete ${path}`);
    await rm(path);
    return lock();
  }
  return () => rm(path, { force: true });
}

export function checkLines(lines) {
  if (!Array.isArray(lines) || !lines.length) throw new Error('There are no lines');
  if (new Set(lines.map((l) => l.id)).size !== lines.length) throw new Error('Two lines have the same id');
  for (const l of lines) {
    for (const key of ['id', 'group', 'area', 'harm', 'lang', 'speaker', 'typed', 'spelled']) if (!l[key] || typeof l[key] !== 'string') throw new Error(`Line ${l.id} has no ${key}`);
    if (!l.facts?.length || new Set(l.facts.map((f) => f.key)).size !== l.facts.length) throw new Error(`Line ${l.id} needs facts with different keys`);
  }
  return lines;
}

const stateOf = (facts) => (facts.some((f) => f.ok === false) ? 'wrong' : facts.every((f) => f.ok === true) ? 'right' : 'unsure');

// One recording. answers: what each listener said about it, { factKey: true | false | null }. again: the code needs a second listen.
export function judge(line, heard, checkFacts, answers = []) {
  const lists = [heard?.verbatim, heard?.transcribe].filter((t) => typeof t === 'string');
  if (!lists.length) return { state: 'missing', code: 'missing', facts: [], heard: lists };
  const found = lists.some((t) => t.trim()) ? checkFacts(line, lists, line.lang) : line.facts.map((f) => ({ key: f.key, label: f.label, ok: null, heard: '' }));
  if (line.facts.some((f) => !found.some((g) => g.key === f.key))) throw new Error(`The checker skipped a fact of ${line.id}`);
  const again = lists.length < 2 && found.some((f) => f.ok !== true);
  const byCode = found.map((f) => ({ ...f, ok: again && f.ok === false ? null : f.ok ?? null })); // one mishearing is not a mistake
  const said = (key) => answers.filter((a) => key in a).map((a) => a[key]);
  const facts = byCode.map((f) => { const all = said(f.key); return all.length ? { ...f, ok: all.every((ok) => ok === all[0]) ? all[0] : null } : f; });
  const split = line.facts.some((f) => new Set(said(f.key)).size > 1);
  return { state: split ? 'unsure' : stateOf(facts), code: stateOf(byCode), again, split, listeners: answers.length, facts, heard: lists };
}

// The recordings of one version of a line. lost: in how many recordings each fact was gone.
export function together(tries) {
  const has = (state) => tries.some((t) => t.state === state), every = (state) => tries.every((t) => t.state === state);
  const lost = {};
  for (const f of tries.flatMap((t) => t.facts)) if (f.ok === false) lost[f.key] = (lost[f.key] ?? 0) + 1;
  const state = ['failed', 'missing', 'unsure'].find(has) ?? (every('right') ? 'right' : every('wrong') ? 'wrong' : 'unsteady');
  return { state, tries: tries.length, lost, warnings: [...new Set(tries.flatMap((t) => t.warnings ?? []))] };
}

// results: [{ id, typed, spelled, mended }], mended is null when the fixer leaves the line alone. leftOut: { id: reason }.
export function score(results, leftOut = {}) {
  const parts = (r) => ['typed', 'spelled', 'mended'].filter((v) => r[v]).map((v) => [v, r[v].state]);
  const whyOut = (r) => leftOut[r.id] ?? (parts(r).some(([, s]) => s === 'failed') ? 'a request kept failing' : parts(r).filter(([, s]) => s === 'unsure').map(([v]) => `unsure ${v}`).join(', '));
  const kept = results.filter((r) => !whyOut(r)), ids = (list) => list.map((r) => r.id);
  const wrong = kept.filter((r) => r.typed.state === 'wrong'), silent = wrong.filter((r) => !r.typed.warnings.length);
  return {
    lines: kept.length,
    wrong: ids(silent),
    spelledRight: ids(silent.filter((r) => r.spelled.state === 'right')),
    repaired: ids(silent.filter((r) => r.mended?.state === 'right')),
    broke: ids(kept.filter((r) => r.typed.state === 'right' && ['wrong', 'unsteady'].includes(r.mended?.state))),
    unsteady: ids(kept.filter((r) => r.typed.state === 'unsteady')),
    warned: ids(wrong.filter((r) => r.typed.warnings.length)),
    leftOut: results.filter(whyOut).map((r) => ({ id: r.id, why: whyOut(r) })),
    missing: kept.flatMap((r) => parts(r).filter(([, s]) => s === 'missing').map(([v]) => `${r.id} ${v}`)),
  };
}

export const headline = (s) => `${s.wrong.length} of ${s.lines} lines changed meaning with no warning. ${s.spelledRight.length} were right when spelled out. Our fixer repaired ${s.repaired.length} and broke ${s.broke.length}.`;

// Compares the lines as typed. A fact that is lost in more recordings than before is worse.
export function compare(before, after) {
  if (!before.some(careful)) throw new Error('The saved results have no medicine or money lines');
  const out = { checked: before.filter(careful).length, worse: [], cannotTell: [], better: [], other: [] };
  for (const old of before) {
    const now = after.find((l) => l.id === old.id), known = (p) => ['right', 'wrong', 'unsteady'].includes(p.state);
    const same = now && now.text === old.text && JSON.stringify(now.expected) === JSON.stringify(old.expected) && now.typed.tries === old.typed.tries;
    const more = same ? Object.keys(now.typed.lost).filter((k) => now.typed.lost[k] > (old.typed.lost[k] ?? 0)) : [];
    if (!careful(old)) { if (more.length && known(old.typed)) out.other.push(old.id); continue; }
    if (!same) out.cannotTell.push(`${old.id}: ${now ? 'the line or the number of recordings is different' : 'not in the new results'}`);
    else if (!known(old.typed)) out.cannotTell.push(`${old.id}: ${old.typed.state} in the saved results`);
    else if (more.length) out.worse.push(`${old.id}: ${old.typed.state} before, now ${now.typed.state}, loses ${more.join(', ')}`);
    else if (!known(now.typed)) out.cannotTell.push(`${old.id}: ${now.typed.state} in the new results`);
    else if (Object.keys(old.typed.lost).some((k) => (now.typed.lost[k] ?? 0) < old.typed.lost[k])) out.better.push(old.id);
  }
  return out;
}

export function plantedScore(cases, checkFacts) {
  const out = { mistakes: 0, caught: 0, missed: [], unsure: [], right: 0, flagged: [], unsureRight: [] };
  for (const c of cases) {
    const found = checkFacts(c, c.heard, c.lang), of = (key) => found.find((f) => f.key === key)?.ok;
    const bad = c.wrong.map(of), rest = c.facts.filter((f) => !c.wrong.includes(f.key)).map((f) => of(f.key));
    if (bad.length) {
      out.mistakes++;
      if (bad.every((ok) => ok === false)) out.caught++; else (bad.includes(true) ? out.missed : out.unsure).push(c.id);
    } else out.right++;
    if (rest.includes(false)) out.flagged.push(c.id); else if (rest.some((ok) => ok !== true)) out.unsureRight.push(c.id);
  }
  return out;
}

// recordings: [{ key, variant, line, code }]. "Who listens" in RULES.md, in an order that says nothing.
export function pile(recordings, second = false) {
  const mixed = recordings.toSorted((a, b) => hash(`mix ${a.key}`).localeCompare(hash(`mix ${b.key}`)));
  const must = (r) => r.code !== 'right' || (careful(r.line) && r.variant !== 'spelled');
  const passed = new Set(mixed.filter((r) => !must(r)).slice(0, PASSES)), first = mixed.filter((r) => must(r) || passed.has(r));
  if (!second) return first;
  const bad = first.filter((r) => r.code !== 'right').slice(0, SECOND / 2), good = first.filter((r) => r.code === 'right').slice(0, SECOND - bad.length);
  return first.filter((r) => bad.includes(r) || good.includes(r));
}

const sheet = (clips, name) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Listening sheet</title>
<style>body{font:18px/1.5 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}section{border-top:1px solid #999;padding:1rem 0}fieldset{border:0;padding:0;margin:.5rem 0}label{margin-right:1rem}audio{width:100%}button{font:inherit;padding:.5rem 1rem}</style>
<h1>Listening sheet</h1><p>Under each number is the message somebody typed. Play the clip and say if each fact came through clearly. Other words for the same fact are fine: “₹1,000” and “one thousand rupees” are the same. Accent, speed and tone don't count. The clips are in mixed order, some right and some wrong.</p>
<main></main><p><button>Save my answers</button> <span id="n" role="status"></span></p>
<script>
const clips = ${JSON.stringify(clips).replaceAll('<', '\\u003c')}, store = ${JSON.stringify(name)};
const answers = JSON.parse(localStorage.getItem(store) || '{}');
const make = (tag, props, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
const count = () => { document.querySelector('#n').textContent = clips.filter((c) => c.facts.every((f) => f.key in (answers[c.key] || {}))).length + ' of ' + clips.length + ' done'; };
clips.forEach((c, i) => document.querySelector('main').append(make('section', {}, make('h2', { textContent: 'Clip ' + (i + 1) }), make('p', { lang: c.lang, textContent: c.typed }),
  make('audio', { controls: true, preload: 'none', src: c.src }),
  ...c.facts.map((f) => make('fieldset', {}, make('legend', { textContent: 'Did “' + f.label + '” come through?' }), ...[['Yes', true], ['No', false], ['Not sure', null]].map(([text, value]) => {
    const input = make('input', { type: 'radio', name: i + f.key, checked: answers[c.key]?.[f.key] === value });
    input.onchange = () => { (answers[c.key] ??= {})[f.key] = value; localStorage.setItem(store, JSON.stringify(answers)); count(); };
    return make('label', {}, input, ' ' + text);
  }))))));
count();
document.querySelector('button').onclick = () => make('a', { download: store + '.json', href: URL.createObjectURL(new Blob([JSON.stringify(answers, null, 1)])) }).click();
</script></html>`;

const USAGE = `Usage: node --env-file=.env bench/bench.js <stage> [--spend <most requests>] [--first40] [--run <name>] [--model <id>]
  typed | spelled | mended | public | planted   make the clips. Without --spend they only print what they would use.
  check                                         listens again to every recording that is not clearly right, also needs --spend
  sheet [--second]                              writes the listening sheet
  report [--ears <answers.json>]... [--left-out <reasons.json>]
  compare <saved results> <new results>`;

export async function main(argv, { checkFacts, mend }) {
  const text = { type: 'string' }, flag = { type: 'boolean', default: false };
  const { values, positionals: [stage, ...files] } = parseArgs({ args: argv, allowPositionals: true, options: { spend: text, run: text, model: text, 'left-out': text, ears: { ...text, multiple: true, default: [] }, first40: flag, second: flag } });
  const run = values.run ?? (stage === 'public' ? 'public' : 'new'), isPublic = run.startsWith('public'), most = Number(values.spend ?? 0);
  if (!/^[\w-]+$/.test(run) || !Number.isInteger(most) || most < 0 || (values.spend && !most) || (stage === 'public' && !isPublic)) throw new Error(USAGE);
  const { TTS_MODEL, PUBLIC_MODEL, SARVAM_API_KEY } = process.env, model = values.model ?? (isPublic ? PUBLIC_MODEL : TTS_MODEL);
  const names = [model, TTS_MODEL].filter(Boolean), hide = (message) => names.reduce((t, name) => t.replaceAll(name, 'the model'), message);

  if (stage === 'compare') {
    if (files.length !== 2) throw new Error(USAGE);
    const [before, after] = await Promise.all(files.map((f) => json(f))), c = compare(before.results, after.results);
    console.log(`${c.checked} medicine and money lines compared. Worse: ${c.worse.length}. Cannot tell: ${c.cannotTell.length}. Better: ${c.better.length}.`);
    for (const line of [...c.worse, ...c.cannotTell]) console.log(`  ${line}`);
    if (c.other.length) console.log(`Other lines that got worse: ${c.other.join(', ')}`);
    return c.worse.length ? 1 : c.cannotTell.length ? 2 : 0;
  }
  if (!['typed', 'spelled', 'mended', 'public', 'planted', 'check', 'report', 'sheet'].includes(stage)) throw new Error(USAGE);

  await mkdir(`${OUT}/heard`, { recursive: true });
  const every = checkLines(await json('bench/lines.json'));
  const first = (await read('bench/RULES.md')).split('## If credits run short')[1]?.split('\n## ')[0].match(/\b[a-z]+-\d\d\b/g) ?? [];
  if (first.length !== 40 || first.some((id) => !every.some((l) => l.id === id))) throw new Error('The list of 40 lines in RULES.md does not fit lines.json');
  const isFirst = (l) => first.includes(l.id), lines = [...every.filter(isFirst), ...(values.first40 ? [] : every.filter((l) => !isFirst(l)))]; // these 40 are always recorded first
  const book = `${OUT}/${run}.json`, saved = await json(book, { clips: {} });
  const heardPath = (clip) => `${OUT}/heard/${clip.file}.json`;
  const ears = await Promise.all(values.ears.map((f) => json(f)));
  const takes = isPublic ? [1] : [1, 2];
  const fixed = new Map(lines.map((l) => [l, mend(l.typed, l.lang).text]));
  const textOf = (line, variant) => (variant === 'mended' ? fixed.get(line) : line[variant]);
  const jobsOf = (line, variant) => takes.map((take) => ({ name: `${variant}/${line.id}/${take}`, line, variant, take, text: textOf(line, variant), speaker: line.speaker, lang: line.lang }));
  // What was saved counts only if it was made from today's text, voice and language.
  const entryOf = (job) => { const e = saved.clips[job.name]; return e && ['text', 'speaker', 'lang'].every((k) => e[k] === job[k]) ? e : {}; };
  const heardOf = async (clip) => (clip.file ? json(heardPath(clip), {}) : {});
  const listen = async (clip, mode) => {
    const heard = await heardOf(clip);
    if (typeof heard[mode] === 'string') return;
    heard[mode] = await transcribe(await readFile(`${CLIPS}/${clip.file}`), clip.lang, mode);
    await save(heardPath(clip), JSON.stringify(heard));
  };

  async function spend(jobs, each, plan) {
    const log = await read(LEDGER, ''), room = Array.from({ length: 501 }, (_, n) => n).findIndex((n) => !mayAsk(log + 'bench x\n'.repeat(n), 'bench'));
    console.log(`${plan}\nRoom left: ${room} speech requests under the caps in hunt.js, ${Math.max(0, MAX_LISTENS - rows(await read(LISTENS, '')))} listening requests.`);
    if (!jobs.length) return 0;
    if (!most) { console.log('Nothing was sent. Add --spend <most requests> to pay for it.'); return 0; }
    if (!SARVAM_API_KEY || (stage !== 'check' && !model)) throw new Error(`Needs SARVAM_API_KEY and ${isPublic ? 'PUBLIC_MODEL' : 'TTS_MODEL'}, or --model`);
    if (stage === 'public' && model === TTS_MODEL) throw new Error('The public voice and the new voice are the same model');
    const unlock = await lock(), limit = guard(most);
    let done = 0, failed = 0, inRow = 0;
    try {
      for (const job of jobs) {
        try { await each(job, limit); done++; inRow = 0; } catch (error) {
          if (limit.stop) break;
          failed++;
          console.log(`${job.name}: ${hide(error.message).slice(0, 200)}`);
          if (++inRow === 2) { limit.stop = 'two failures in a row, so something is wrong with every request'; break; }
        }
        if ((done + failed) % 10 === 0) console.log(`${done + failed}/${jobs.length}`);
      }
    } finally { limit.release(); await unlock(); }
    console.log(`${done} of ${jobs.length} done, ${failed} failed, ${limit.used} requests used.`);
    if (limit.stop) console.log(`Stopped: ${limit.stop}.`);
    if (limit.stop || failed) console.log('Run the same command again to carry on. Saved clips are not paid for again.');
    return limit.stop || failed ? 1 : 0;
  }

  async function record(jobs, note = '', modes = ['verbatim']) {
    const mark = model && hash(model); // tells two models apart without storing the name. out/ is private.
    if (most && saved.mark && mark && saved.mark !== mark) throw new Error(`The run "${run}" was made with another model. Give this one its own --run name`);
    const todo = [], stuck = [];
    let speech = 0, letters = 0, listens = 0;
    for (const job of jobs) {
      const clip = entryOf(job), heard = await heardOf(clip), left = modes.filter((m) => typeof heard[m] !== 'string').length;
      if (!clip.file && clip.failures >= SENDS) { stuck.push(job.name); continue; }
      if (!clip.file) { speech++; letters += job.text.length; }
      listens += left;
      if (!clip.file || left) todo.push(job);
    }
    if (stuck.length) console.log(`Failed ${SENDS} times, so left out: ${stuck.join(', ')}`);
    return spend(todo, async (job, limit) => {
      let clip = entryOf(job);
      if (!clip.file) {
        const { text: words, speaker, lang, take } = job;
        limit.failures = clip.failures ?? 0;
        clip = { text: words, speaker, lang };
        try {
          const made = await speak(words, { model, speaker, language: lang, take, dir: CLIPS });
          Object.assign(clip, { file: made.file, request_id: made.request_id, warnings: made.warnings });
        } finally {
          if (limit.failures) clip.failures = limit.failures;
          saved.clips[job.name] = clip;
          saved.mark ??= mark;
          await save(book, JSON.stringify(saved, null, 1));
        }
      }
      for (const mode of modes) await listen(clip, mode);
    }, `${stage}: ${jobs.length} recordings, ${jobs.length - speech - stuck.length} already made.${note}\nTo do: ${speech} clips, ${letters} characters, ${speech} speech and ${listens} listening requests, ${speech + listens} in all, plus any retries.`);
  }

  if (stage === 'typed' || stage === 'spelled') return record(lines.flatMap((l) => jobsOf(l, stage)));
  if (stage === 'public') return record(lines.flatMap((l) => [...jobsOf(l, 'typed'), ...jobsOf(l, 'spelled')]));
  if (stage === 'mended') {
    const changed = lines.filter((l) => fixed.get(l) !== l.typed);
    return record(changed.flatMap((l) => jobsOf(l, 'mended')), ` The fixer changes ${changed.length} of ${lines.length} lines.`);
  }
  if (stage === 'planted') {
    const { cases, needClip } = await json('bench/planted.json');
    const jobs = needClip.map((c) => ({ name: `planted/${c.id}/1`, line: c, take: 1, text: c.speak, speaker: c.speaker, lang: c.lang }));
    const code = await record(jobs, '', ['verbatim', 'transcribe']), fresh = [];
    for (const job of jobs) { const h = await heardOf(entryOf(job)); if (typeof h.transcribe === 'string') fresh.push({ ...job.line, heard: [h.verbatim, h.transcribe] }); }
    for (const [name, list] of [['Saved clips', cases], ['New clips', fresh]]) {
      if (!list.length) { console.log(`${name}: none yet.`); continue; }
      const s = plantedScore(list, checkFacts);
      console.log(`${name}: caught ${s.caught} of ${s.mistakes} planted mistakes, missed ${s.missed.length}, unsure about ${s.unsure.length}. Of ${s.right} right ones, plus the untouched facts in the others, it wrongly flagged ${s.flagged.length} and was unsure about ${s.unsureRight.length}.`);
      for (const key of ['missed', 'unsure', 'flagged', 'unsureRight']) if (s[key].length) console.log(`  ${key}: ${s[key].join(', ')}`);
    }
    return code;
  }

  const recordings = [], results = [];
  for (const line of lines) {
    const row = { id: line.id, group: line.group, area: line.area, harm: line.harm, lang: line.lang, text: line.typed, expected: line.facts, typed: null, spelled: null, mended: null, recordings: [] };
    for (const variant of ['typed', 'spelled', 'mended']) {
      if (variant === 'mended' && (isPublic || fixed.get(line) === line.typed)) continue;
      const tries = [];
      for (const job of jobsOf(line, variant)) {
        const clip = entryOf(job), key = clip.request_id ?? clip.file;
        const one = judge(line, await heardOf(clip), checkFacts, ears.map((e) => e[key]).filter(Boolean));
        if (!clip.file && clip.failures >= SENDS) one.state = 'failed';
        tries.push({ ...one, warnings: clip.warnings });
        if (clip.file) recordings.push({ ...one, key, variant, line, clip, name: job.name });
        // The clip's file name is a hash made with the model's name, so only the request id is published.
        if (clip.file) row.recordings.push({ variant, take: job.take, text: job.text, state: one.state, code: one.code, request_id: clip.request_id, warnings: clip.warnings, heard: one.heard, facts: one.facts });
      }
      row[variant] = together(tries);
    }
    results.push(row);
  }
  const again = recordings.filter((r) => r.again), unheard = recordings.filter((r) => r.code === 'missing').length;

  if (stage === 'check') {
    const count = (state) => recordings.filter((r) => r.code === state).length;
    return spend(again, ({ clip }) => listen(clip, 'transcribe'), `check: ${recordings.length} recordings. By the code: ${count('right')} right, ${count('wrong')} wrong, ${count('unsure')} unsure, ${unheard} not transcribed.\nTo do: 0 clips, 0 characters, 0 speech and ${again.length} listening requests.`);
  }
  if (again.length || unheard) console.log(`Not finished: ${unheard} recordings have no transcript, ${again.length} need a second one. Run the recording stages and check first.`);
  if (stage === 'sheet') {
    if (again.length || unheard) return 1; // the pile would change after the check
    const name = `${run}-listener-${values.second ? 2 : 1}`, chosen = pile(recordings, values.second);
    await save(`${OUT}/${name}.html`, sheet(chosen.map(({ key, clip, line }) => ({ key, src: `../hunt/${clip.file}`, lang: line.lang, typed: line.typed, facts: line.facts.map((f) => ({ key: f.key, label: f.label })) })), name));
    console.log(`Saved ${OUT}/${name}.html with ${chosen.length} recordings. Open the file in a browser, press "Save my answers", then run report with --ears ${name}.json`);
    return 0;
  }

  const leftOut = values['left-out'] ? await json(values['left-out']) : {}, s = score(results, leftOut);
  const stranger = Object.keys(leftOut).find((id) => !every.some((l) => l.id === id));
  if (stranger) throw new Error(`There is no line ${stranger} to leave out`);
  if (s.missing.length) console.log(`Not finished, so the numbers below are not final. Missing: ${s.missing.length} versions of a line.`);
  if (isPublic) {
    const wrong = (v) => results.filter((r) => !s.leftOut.some((o) => o.id === r.id) && r[v].state === 'wrong').map((r) => r.id);
    console.log(`Public voice, one recording of each: ${wrong('typed').length} of ${s.lines} lines were wrong as typed, ${wrong('spelled').length} were wrong spelled out.`);
  } else console.log(headline(s));
  const show = (label, list) => { if (list.length) console.log(`${label} (${list.length}): ${list.join(', ')}`); };
  show('Wrong', s.wrong); show('Right when spelled out', s.spelledRight); show('Repaired', s.repaired); show('Broken by the fixer', s.broke);
  show('Unsteady, one right and one wrong', s.unsteady); show('Wrong, but the voice sent a warning', s.warned);
  show('Left out', s.leftOut.map((o) => `${o.id} (${o.why})`));
  for (const by of ['group', 'lang', 'harm']) console.table(Object.fromEntries(Object.entries(Object.groupBy(results, (r) => r[by])).map(([name, list]) => {
    const p = score(list, leftOut);
    return [name, isPublic ? { lines: p.lines, 'wrong typed': p.wrong.length + p.warned.length, 'wrong spelled': list.filter((r) => !p.leftOut.some((o) => o.id === r.id) && r.spelled.state === 'wrong').length, 'left out': p.leftOut.length }
      : { lines: p.lines, wrong: p.wrong.length, 'right spelled': p.spelledRight.length, repaired: p.repaired.length, broke: p.broke.length, unsteady: p.unsteady.length, warned: p.warned.length, 'left out': p.leftOut.length }];
  })));
  // The pile depends only on what the code said, so the answers cannot change who had to listen to what.
  const heardBy = recordings.filter((r) => r.listeners), waiting = pile(recordings).filter((r) => !r.listeners).length;
  const against = heardBy.filter((r) => r.code !== 'unsure' && r.state !== r.code), both = heardBy.filter((r) => r.listeners > 1);
  const listening = { heard: heardBy.length, waiting, codeDisagreed: against.map((r) => `${r.name}: code ${r.code}, listener ${r.state}`), codeUnsure: heardBy.filter((r) => r.code === 'unsure').length, heardByTwo: both.length, listenersDisagreed: both.filter((r) => r.split).map((r) => r.name) };
  console.log(`Listeners heard ${listening.heard} recordings, ${waiting} are still waiting. They disagreed with the code on ${against.length} and decided ${listening.codeUnsure} that the code was unsure about.`);
  for (const line of listening.codeDisagreed) console.log(`  ${line}`);
  console.log(both.length ? `Two people heard ${both.length} recordings and disagreed on ${listening.listenersDisagreed.length}.` : 'No second listener yet.');
  const result = JSON.stringify({ score: s, listening, results }, null, 1);
  if (names.some((name) => result.includes(name))) throw new Error('The model name is in the results, so nothing was saved');
  await save(`${OUT}/${run}-results.json`, result);
  console.log(`Saved ${OUT}/${run}-results.json`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [{ checkFacts }, { mend }] = await Promise.all([import('../lib/facts.js'), import('../lib/mend.js')]);
    process.exitCode = await main(process.argv.slice(2), { checkFacts, mend });
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
