import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { splitScript } from './longread.js';
import { sarvam } from './talk.js';

const LIMIT = 500; // characters per speech request, tags included
const TRANSLATE_LIMIT = 2000; // characters per request for sarvam-translate:v1
const SCENE_LIMIT = 3000; // longer scripts are directed in stretches, so one bad reply spoils only one stretch

const EMOTIONS = ['happy', 'sad', 'angry', 'fear', 'confused', 'lust', 'whisper', 'shout'];
const SOUNDS = ['LAUGH', 'CRY', 'SIGH', 'COUGH'];
const TAG = new RegExp(`</?(?:${EMOTIONS.join('|')})>|\\[(?:${SOUNDS.join('|')})\\] ?`, 'g');

export const stripTags = (text) => text.replace(TAG, '');

const PROMPT = `You direct a voice actor who records a script in separate takes.
The script comes as numbered sentences: number, length in characters, text. Blank lines are paragraph breaks.
Reply only with JSON, one entry per take, in order.

start: number of the take's first sentence. Start a take where the scene, time, speaker or thought changes.
Keep a question with its answer and speech with its "she said". Add up the lengths: a take is usually 200 to 400 characters and never over 450. A turning point may be a short take of its own.
happens: what happens in the take, in at most eight English words.
feeling: the one strong feeling the actor must play, or "none". Calm narration, description and small pleasures are "none", so a script without drama is "none" throughout.
Choose from happy (joy, good news), sad (grief, a goodbye), angry (a confrontation), fear (panic, suspense), confused (doubt), lust (romance between adults), whisper (secrets), shout (warnings, calling out).
sound: "none" nearly always. LAUGH, CRY, SIGH or COUGH only when the speaker of that very sentence makes the sound.
from, to: the sentences where the feeling is strongest, often just one or two. Use 0 when feeling and sound are "none".
words: the first three words of sentence "from", copied exactly.`;

const TAKE = {
  start: { type: 'integer' },
  happens: { type: 'string' }, // not used, but the choices are better when the model says this first
  feeling: { type: 'string', enum: ['none', ...EMOTIONS] },
  sound: { type: 'string', enum: ['none', ...SOUNDS] },
  words: { type: 'string' },
  from: { type: 'integer' },
  to: { type: 'integer' },
};
const SCHEMA = {
  type: 'object',
  properties: { takes: { type: 'array', items: { type: 'object', properties: TAKE, required: Object.keys(TAKE), additionalProperties: false } } },
  required: ['takes'],
  additionalProperties: false,
};

const letters = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

async function ask(path, body) {
  for (let pause = 2000; ; pause *= 2) {
    try { return await sarvam(path, body); } catch (error) {
      if (pause > 16_000 || /insufficient_quota/.test(error.message) || !/ returned (429|5\d\d):/.test(error.message)) throw error; // no credits can also come back as 429
      await wait(pause);
    }
  }
}

function sentencesOf(text) {
  const list = [];
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) {
    // Blank lines, "* * *" and the "she said" after "Who?" are not sentences of their own.
    const joins = /^\p{Ll}/u.test(segment) || !/[\p{L}\p{N}]/u.test(segment);
    if (list.length && joins) list[list.length - 1] += segment;
    else list.push(segment);
  }
  return list;
}

// Emotions are closed when the feeling ends inside a piece, and repeated when it carries on into the next one.
function render(run) {
  let out = '', open = '';
  for (const { text, emotion = '', sound } of run) {
    if (emotion !== open) {
      if (open && !emotion) out = out.replace(/\s*$/, (space) => `</${open}>${space}`);
      if (emotion) out += `<${emotion}>`;
      open = emotion;
    }
    out += (sound ? `[${sound}] ` : '') + text;
  }
  return out.trim();
}

function fit(run) {
  const piece = render(run);
  if (piece.length <= LIMIT) return [piece];
  if (run.length === 1) return splitScript(run[0].text, LIMIT);
  const middle = run.length >> 1;
  return [...fit(run.slice(0, middle)), ...fit(run.slice(middle))];
}

// The model often plans well, then loops back to an earlier sentence until it is cut off. The good start is kept.
// Too few takes to fit the limit means it did not really plan.
function readPlan(reply, text) {
  const takes = [];
  try {
    for (const [entry] of String(reply).matchAll(/\{[^{}]*\}/g)) {
      const take = JSON.parse(entry);
      if (!(take.start > (takes.at(-1)?.start ?? 0))) break;
      takes.push(take);
    }
  } catch { /* keep what came before the broken entry */ }
  return takes.length >= text.length / LIMIT ? takes : null;
}

const midSpeech = (text) => text.split('"').length % 2 === 0 || text.split('“').length > text.split('”').length;

// Every cut is a fresh performance that can go wrong, so calm scraps stay with what follows.
const tooSmall = (run, next) => ![...run, next].some((s) => s.emotion || s.sound) && run.reduce((n, s) => n + s.text.length, 0) < 150;

async function directScene(text, tags) {
  const sentences = sentencesOf(text).map((s) => ({ text: s }));
  const list = sentences.map((s, i) => `${i + 1} (${s.text.trim().length}) ${s.text.trim()}${/\n\s*$/.test(s.text) ? '\n' : ''}`).join('\n');
  let takes;
  for (const temperature of [0.2, 0.7]) { // warmer the second time, or it tends to repeat the same mistake
    const { choices } = await ask('/v2/chat/completions', {
      model: 'sarvam-105b',
      max_tokens: 2500,
      temperature,
      messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: `About ${Math.ceil(text.length / 250)} takes.\n\n${list}` }],
      response_format: { type: 'json_schema', json_schema: { name: 'direction', strict: true, schema: SCHEMA } },
    });
    takes = readPlan(choices[0].message.content, text);
    if (takes) break;
  }
  if (!takes) {
    console.warn('Sarvam 105B gave no usable plan for one stretch, so it was split without it');
    return splitScript(text, LIMIT);
  }
  for (const { feeling, sound, words, from, to } of tags ? takes : []) {
    const target = sentences.slice(from - 1, to);
    // The model sometimes miscounts, so a tag only lands if the words it quotes are really there.
    if (!(from >= 1 && to <= sentences.length && target.length) || !letters(words) || !letters(target[0].text).startsWith(letters(words))) continue;
    if (EMOTIONS.includes(feeling)) for (const s of target) s.emotion = feeling;
    if (SOUNDS.includes(sound)) target[0].sound = sound;
  }
  const starts = new Set(takes.map((t) => t.start));
  const runs = [];
  let paragraph = '';
  sentences.forEach((s, i) => {
    if (!i || (starts.has(i + 1) && !midSpeech(paragraph) && !tooSmall(runs.at(-1), s))) runs.push([s]);
    else runs.at(-1).push(s);
    paragraph = /\n\s*$/.test(s.text) ? '' : paragraph + s.text;
  });
  return runs.flatMap(fit);
}

export async function direct(text, { tags = true } = {}) {
  const pieces = [];
  for (const scene of splitScript(text, SCENE_LIMIT)) pieces.push(...await directScene(scene, tags));
  return pieces;
}

export async function translate(text, from, to) {
  const source = stripTags(text);
  let out = '', at = 0;
  for (const chunk of splitScript(source, TRANSLATE_LIMIT)) {
    const { translated_text: translated } = await ask('/translate', {
      model: 'sarvam-translate:v1', input: chunk, source_language_code: from, target_language_code: to,
    });
    if (!translated?.trim()) throw new Error(`Sarvam Translate returned nothing for: ${chunk.slice(0, 60)}`);
    const start = source.indexOf(chunk, at);
    out += source.slice(at, start) + translated.trim(); // keeps the space or paragraph break between chunks
    at = start + chunk.length;
  }
  return out.trim();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals: [file] } = parseArgs({
    allowPositionals: true,
    options: { to: { type: 'string', default: '' }, from: { type: 'string', default: 'en-IN' }, 'no-tags': { type: 'boolean', default: false } },
  });
  if (!file || !process.env.SARVAM_API_KEY) {
    console.error('Usage: node --env-file=.env prepare.js <script.txt> [--to hi-IN,te-IN,ta-IN] [--from en-IN] [--no-tags]   (needs SARVAM_API_KEY in .env)');
    process.exit(1);
  }
  const text = await readFile(file, 'utf8');
  if (!text.trim()) throw new Error(`${file} is empty`);
  for (const language of [values.from, ...values.to.split(',').filter(Boolean)]) {
    const script = language === values.from ? text : await translate(text, values.from, language);
    const pieces = await direct(script, { tags: !values['no-tags'] });
    const out = `${file.replace(/\.txt$/, '')}.${language}.json`;
    await writeFile(out, JSON.stringify(pieces, null, 2));
    console.log(`${out}: ${pieces.length} pieces`);
  }
}
