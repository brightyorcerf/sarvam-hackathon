import * as sound from './sound.js';
import { createStage as createFlat } from './flat.js';
import { playable, swapped, newLabel, parts, shrinking, scoreCard } from './rules.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(done => setTimeout(done, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = name => {
  document.body.dataset.step = name;
  $('show').inert = $('front').inert = name !== 'play'; // hidden behind a card, so keep the keyboard out too
  stage?.resize();
};

let acts, stage;
let full3d = false;
let running = null; // stops the act that is playing
let tied = null; // what hangs on the stage now, so the flat puppets can take over in the middle of an act

// ---------- getting ready ----------
const played = new Promise(done => $('play').addEventListener('click', done, { once: true }));
async function flat() {
  $('picture').hidden = true;
  return createFlat($('stage'), { calm });
}
async function goFlat() {
  if (!full3d) return;
  full3d = false;
  const old = stage;
  stage = await flat();
  old.dispose();
  if (!tied) return;
  stage.focus(tied.who);
  stage.strings(tied.who, tied.facts);
  for (const key of tied.lost) stage.snap(key);
  if (tied.talking) stage.speak(tied.who);
}
// The full set may use all the time the title card is up, then four seconds more.
async function pickStage() {
  if (new URLSearchParams(location.search).get('flat') === '1') return flat();
  // The labels are painted into the picture, so their fonts have to be here first.
  const fonts = Promise.race([Promise.all([['700 20px Figtree', '5-10'], ['700 20px Mukta', 'रु₹']].map(f => document.fonts.load(...f))), wait(2500)]).catch(() => {});
  const under = () => (document.body.dataset.step === 'play' ? $('front').offsetHeight + $('picture').clientHeight - innerHeight : 0);
  const full = Promise.all([import('./stage.js'), fonts]).then(([m]) => m.createStage($('picture'), { calm, under }));
  try {
    const ready = await Promise.race([full, played.then(() => wait(4000)).then(() => { throw new Error('slow'); })]);
    full3d = true;
    $('picture').addEventListener('webglcontextlost', goFlat);
    return ready;
  } catch {
    full.then(late => late.dispose(), () => {});
    return flat();
  }
}
document.querySelector('h1').append(...[...'Kathputli'].map((letter, i) => {
  const span = document.createElement('span');
  span.textContent = letter;
  span.style.setProperty('--i', i);
  if (i === 8) span.className = 'loose';
  return span;
}));
addEventListener('resize', () => stage?.resize());

const warm = act => act && [act.wrong, act.right, shrinking(act)].forEach(clip => clip?.file && sound.load(clip.file).catch(() => {}));

async function loadShow() {
  const reply = await fetch('show.json');
  if (!reply.ok) throw new Error('No show');
  const show = await reply.json();
  acts = playable(show);
  if (!acts.length) throw new Error('No acts');
  warm(acts[0]);
  const card = scoreCard(show.score);
  $('score').hidden = !card;
  $('score').replaceChildren(...(card ?? []).map(([number, words]) => {
    const row = document.createElement('li'), big = document.createElement('b');
    big.textContent = number;
    row.append(big, ` ${words}`);
    return row;
  }));
}
const loaded = loadShow();
loaded.catch(() => {});
const staged = pickStage().then(ready => { stage = ready; });
staged.catch(() => {});
Promise.all([loaded, staged]).then(() => {
  if (document.body.dataset.step !== 'open') return;
  document.body.classList.add('ready');
  idle(acts.map(act => act.facts.find(fact => fact.key === act.wrong.lost[0]).label), !calm);
}).catch(() => {});

// ---------- playing ----------
const STOPPED = Symbol('stopped');
const seen = () => document.hidden && new Promise(done => document.addEventListener('visibilitychange', done, { once: true })).then(() => wait(300));

// Runs one act. It holds while the tab is hidden, and ends at once when stopShow is called.
async function show(piece) {
  const mine = running = new AbortController();
  const stopped = new Promise((_, stop) => mine.signal.addEventListener('abort', () => stop(STOPPED)));
  stopped.catch(() => {});
  try {
    await piece(promise => Promise.race([stopped, promise.then(seen)]));
  } catch (error) {
    if (error !== STOPPED) throw error;
  } finally {
    if (running === mine) running = null;
  }
}
function stopShow() {
  if (!running) return;
  sound.stop();
  running.abort();
  running = null;
}

// A stage call that is missing, fails or never ends must not stop the show: the captions carry the story.
async function cue(name, ...args) {
  try {
    await Promise.race([stage[name]?.(...args), wait(15000)]);
  } catch (error) {
    console.warn(`stage.${name}`, error);
  }
}
// Effects made while the sound is blocked would all play together later.
const effect = (name, ...args) => sound.on() && sound[name](...args);

async function hear({ file, end }) {
  const mine = running;
  const buffer = await Promise.race([sound.load(file), wait(6000)]).catch(() => {});
  if (running !== mine) return;
  $('lost').hidden = Boolean(buffer);
  const seconds = end ?? buffer?.duration ?? 3;
  await (buffer && sound.on() ? sound.play(buffer, 0, seconds) : wait(Math.max(2, seconds) * 1000));
}

// Moves the mouths, and swaps in the flat puppets if the full set crawls for four seconds.
let frames = 0, since = 0, slow = 0;
requestAnimationFrame(function talk(now) {
  if (running) stage?.level(sound.level());
  $('tap').hidden = !running || sound.on();
  frames++;
  if (now - since > 2000) {
    slow = running && frames / (now - since) < 0.014 ? slow + 1 : 0;
    if (slow === 2) goFlat();
    frames = 0;
    since = now;
  }
  requestAnimationFrame(talk);
});

// ---------- the words in front of the stage ----------
// The same four chapters in every act, so the viewer always knows what is being shown.
const chapter = n => [...$('rail').children].forEach((li, i) => { li.className = i === n ? 'now' : i < n ? 'done' : ''; if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
function tell(words, look = '', more = '') {
  const line = $('tell');
  line.className = look;
  line.textContent = words;
  line.style.animation = 'none'; line.offsetWidth; line.style.animation = '';
  if (!more) return;
  const small = document.createElement('small');
  small.textContent = more;
  line.append(' ', small);
}
// gloss: the same line in English, for a line that isn't.
function row(id, label, text, marks = [], look = '', gloss = '') {
  $(id).hidden = !text;
  if (!text) return;
  $(id).className = look;
  const [name, line] = $(id).children;
  name.textContent = label;
  line.replaceChildren(...parts(text, marks).map(part => {
    if (!part.look) return part.text;
    const mark = document.createElement(part.look === 'lost' ? 's' : 'mark');
    mark.className = part.look;
    mark.textContent = part.text;
    return mark;
  }), gloss && Object.assign(document.createElement('small'), { textContent: gloss, lang: 'en' }));
}
const quote = facts => facts.map(fact => `“${fact.label}”`).join(' and ');

// ---------- one act ----------
async function perform(act, live, number) {
  const english = act.english ?? {}, lost = act.facts.filter(fact => act.wrong.lost.includes(fact.key));
  const speak = async clip => {
    tied.talking = true;
    stage.speak(act.who, 'plain');
    await live(hear(clip));
    tied.talking = false;
    stage.quiet();
  };
  const facts = look => act.facts.map(({ key, label }) => ({ label, look: tied.lost.has(key) ? 'lost' : look }));

  tied = null;
  $('lost').hidden = true;
  $('lines').lang = act.lang;
  $('count').textContent = `Bug ${number} of ${acts.length}`;
  row('typed');
  row('heard');
  stage.quiet();
  cue('clearStrings');
  stage.focus(null); // everyone first, then closer
  chapter(0);
  tell(act.scene);
  await live(wait(1200 + act.scene.length * 45));

  tied = { who: act.who, facts: act.facts, lost: new Set() };
  tell(act.facts.length > 1 ? 'Each string holds one fact the listener needs.' : 'The string holds the one fact the listener needs.');
  row('typed', 'App sends', act.typed, facts('fact'), '', english.typed);
  act.facts.forEach((_, i) => effect('twang', 1 + i * 0.25, i * 0.18));
  stage.focus(act.who);
  cue('strings', act.who, act.facts);
  await live(wait(3000));

  chapter(1);
  tell('Listen to what comes out.');
  row('heard', 'Voice says', act.wrong.heard, [], '', english.wrong);
  await speak(act.wrong);
  await live(wait(350));

  for (const { key } of lost) {
    tied.lost.add(key);
    row('typed', 'App sends', act.typed, facts('fact'), '', english.typed);
    row('heard', 'Voice says', act.wrong.heard, lost.map(fact => ({ label: swapped(fact.label, act.typed, act.wrong.heard), look: 'bad' })), '', english.wrong);
    tell(act.slip ?? `It got ${quote(lost.filter(fact => tied.lost.has(fact.key)))} wrong.`, 'bad', act.often && `Same mistake in ${act.often} tries`);
    effect('snap');
    await live(cue('snap', key));
  }
  await live(wait(2300));

  chapter(2);
  const shrink = shrinking(act);
  if (shrink) {
    tell('Which part trips it? We remove words until only the mistake is left.');
    row('heard');
    await live(cue('shrink', shrink.texts));
    tell('This part alone goes wrong.', 'bad');
    row('typed', 'App sends', shrink.texts.at(-1), [{ label: shrink.texts.at(-1), look: 'bad' }], 'piece');
    if (shrink.file) await speak({ file: shrink.file });
    await live(wait(1300));
  }

  const labels = new Map(lost.map(fact => [fact.key, newLabel(fact.label, act.typed, act.mended)]));
  const good = [...labels.values()].map(label => ({ label, look: 'good' }));
  tell('Can the voice say it at all? We spell it out.');
  row('typed', 'App sends', act.mended, good, '', english.mended);
  cue('spell', good[0].label);
  row('heard');
  await live(wait(2600));

  tell('Listen again.');
  row('heard', 'Voice says', act.right.heard, [], '', english.right);
  await speak(act.right);

  tell('It can. It only misread the symbol.', 'good');
  row('heard', 'Voice says', act.right.heard, lost.map(({ key, label }) => ({ label: swapped(label, act.typed, act.right.heard) || labels.get(key), look: 'good' })), '', english.right);
  for (const [key, label] of labels) {
    tied.lost.delete(key);
    tied.facts = tied.facts.map(fact => (fact.key === key ? { key, label } : fact));
    effect('twang', 1.5);
    await live(cue('tie', key, label));
  }
  await live(wait(1100));

  if (act.ask) {
    chapter(3);
    row('typed');
    row('heard');
    tell(act.ask, 'ask');
    $('tell').prepend(Object.assign(document.createElement('small'), { textContent: 'Our request to Sarvam' }));
  }
  await live(cue('bow', act.who));
  await live(wait(act.ask ? 2600 : 1800));
}

// ---------- the title and the last page ----------
// Behind the title, one puppet holds the three facts of the show, and now and then one snaps and is tied again.
let idling = 0;
async function idle(labels, snaps) {
  const mine = ++idling, on = () => mine === idling;
  stage.focus(null);
  stage.title?.(true);
  cue('clearStrings');
  if (snaps || innerWidth > innerHeight) stage.strings('papa', labels.map((label, key) => ({ key, label })));
  for (let i = 0; snaps; i++) {
    await wait(i ? 3600 : 2600);
    if (!on()) return;
    await cue('snap', i % labels.length);
    await wait(2200);
    if (!on()) return;
    await cue('tie', i % labels.length, labels[i % labels.length]);
  }
}

let again = false;
$('tap').onclick = () => sound.unlock().catch(() => {});
$('skip').onclick = stopShow;
$('replay').onclick = () => { again = true; stopShow(); };

async function start() {
  idling++;
  stage.title?.(false);
  step('play');
  $('replay').focus({ focusVisible: false });
  for (let i = 0; i < acts.length; i += again ? 0 : 1) {
    again = false;
    warm(acts[i + 1]);
    $('skip').textContent = i < acts.length - 1 ? 'Next bug' : 'Finish';
    await show(live => perform(acts[i], live, i + 1));
  }
  tied = null;
  stage.quiet();
  cue('clearStrings');
  $('asks').replaceChildren(...acts.filter(act => act.ask).map(act => {
    const li = document.createElement('li'), mark = document.createElement('mark');
    mark.textContent = shrinking(act)?.texts.at(-1) ?? act.typed;
    li.append(mark, act.ask);
    return li;
  }));
  step('end');
  idle(acts.map(act => newLabel(act.facts.find(fact => fact.key === act.wrong.lost[0]).label, act.typed, act.mended)), false);
  $('again').focus({ focusVisible: false });
}

$('play').onclick = async () => {
  const button = $('play');
  button.disabled = true;
  button.textContent = 'Opening…';
  const unlocked = sound.unlock().catch(() => {}); // blocked sound: the captions play, with a button to turn it on
  try {
    await Promise.all([loaded, staged]);
  } catch {
    $('trouble').textContent = 'The show did not load. Check your connection, then try again.';
    button.disabled = false;
    button.textContent = 'Try again';
    button.onclick = () => location.reload();
    return;
  }
  await unlocked;
  start();
};
$('again').onclick = start;

// For whoever goes looking: type the word "sarvam" and the whole company takes a bow.
let keys = '';
addEventListener('keydown', event => {
  keys = (keys + event.key).slice(-6).toLowerCase();
  if (keys === 'sarvam' && stage && document.body.dataset.step !== 'play') for (const who of ['mummy', 'papa', 'dadi']) cue('bow', who);
});
