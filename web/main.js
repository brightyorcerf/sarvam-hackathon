import * as sound from './sound.js';
import { createStage as createFlat, portrait } from './flat.js';
import { NAMES, playable, swapped, newLabel, parts, shrinking, scoreCard } from './rules.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(done => setTimeout(done, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = name => {
  document.body.dataset.step = name;
  $('show').inert = $('front').inert = name !== 'play'; // hidden behind a card, so keep the keyboard out too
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
  const full = import('./stage.js').then(m => m.createStage($('picture'), { calm }));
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
addEventListener('resize', () => stage?.resize());

document.querySelector('#poster .faces').append(portrait('mummy', 'angry', 1), portrait('dadi', 'proud', -0.2), portrait('papa', 'fear', -1));
document.querySelector('#end .faces').append(portrait('mummy', 'proud', 1), portrait('dadi', 'proud', 0), portrait('papa', 'proud', -1));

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
function tell(words, look = '', more = '') {
  $('tell').className = look;
  $('tell').textContent = words;
  if (!more) return;
  const small = document.createElement('small');
  small.textContent = more;
  $('tell').append(' ', small);
}
function row(id, label, text, marks = [], look = '') {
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
  }));
}

// ---------- one act ----------
async function perform(act, live) {
  const name = NAMES[act.who], lost = act.facts.filter(fact => act.wrong.lost.includes(fact.key));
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
  row('typed');
  row('heard');
  stage.quiet();
  cue('clearStrings');
  stage.focus(act.who);
  tell(act.scene);
  await live(wait(1200 + act.scene.length * 45));

  tied = { who: act.who, facts: act.facts, lost: new Set() };
  tell('Each string is a fact the voice must get right.');
  row('typed', 'Typed', act.typed, facts('fact'));
  act.facts.forEach((_, i) => effect('twang', 1 + i * 0.25, i * 0.18));
  cue('strings', act.who, act.facts);
  await live(wait(3000));

  tell(`${name} reads it out.`, '', act.wrong.english);
  row('heard', 'Heard', act.wrong.heard);
  await speak(act.wrong);
  await live(wait(350));

  for (const { key } of lost) {
    tied.lost.add(key);
    row('typed', 'Typed', act.typed, facts('fact'));
    row('heard', 'Heard', act.wrong.heard, lost.map(fact => ({ label: swapped(fact.label, act.typed, act.wrong.heard), look: 'bad' })));
    tell(`Lost: ${lost.filter(fact => tied.lost.has(fact.key)).map(fact => fact.label).join(', ')}`, 'bad', act.often && `Wrong in ${act.often} tries`);
    effect('snap');
    await live(cue('snap', key));
  }
  if (lost.length === act.facts.length) await live(cue('fall', act.who));
  await live(wait(2300));

  const shrink = shrinking(act);
  if (shrink) {
    tell('Which words break it?');
    row('heard');
    await live(cue('shrink', shrink.texts));
    tell('This piece alone breaks it.', 'bad');
    row('typed', 'Typed', shrink.texts.at(-1), [{ label: shrink.texts.at(-1), look: 'bad' }], 'piece');
    if (shrink.file) await speak({ file: shrink.file });
    await live(wait(1300));
  }

  const labels = new Map(lost.map(fact => [fact.key, newLabel(fact.label, act.typed, act.mended)]));
  const good = [...labels.values()].map(label => ({ label, look: 'good' }));
  tell('Can the voice say it at all? We gave it the words.');
  row('typed', 'Given', act.mended, good);
  row('heard');
  await live(wait(2600));

  tell(`${name} reads it again.`, '', act.right.english);
  row('heard', 'Heard', act.right.heard);
  await speak(act.right);

  tell('It can. The mistake is in how the text gets read.', 'good');
  row('heard', 'Heard', act.right.heard, lost.map(({ key, label }) => ({ label: swapped(label, act.typed, act.right.heard) || labels.get(key), look: 'good' })));
  for (const [key, label] of labels) {
    tied.lost.delete(key);
    tied.facts = tied.facts.map(fact => (fact.key === key ? { key, label } : fact));
    effect('twang', 1.5);
    await live(cue('tie', key, label));
  }
  await live(wait(1500));
  if (act.ask) tell(`For Sarvam: ${act.ask}`);
  await live(cue('bow', act.who));
  await live(wait(act.ask ? 3200 : 1800));
}

let again = false;
$('tap').onclick = () => sound.unlock().catch(() => {});
$('skip').onclick = stopShow;
$('replay').onclick = () => { again = true; stopShow(); };

async function start() {
  step('play');
  $('replay').focus({ focusVisible: false });
  for (let i = 0; i < acts.length; i += again ? 0 : 1) {
    again = false;
    warm(acts[i + 1]);
    $('skip').textContent = i < acts.length - 1 ? 'Next' : 'Skip';
    await show(live => perform(acts[i], live));
  }
  tied = null;
  stage.quiet();
  cue('clearStrings');
  $('asks').replaceChildren(...acts.filter(act => act.ask).map(act => Object.assign(document.createElement('li'), { textContent: act.ask })));
  step('end');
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
